package xyz.fdt.ciolaflix.auth;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.shared.ApiException;

/** Fixed in-memory windows: enough for a single instance; a restart resets the counters. */
@Component
public class AttemptLimiter {

    /** Every limit applies to {@code window}, except the saves, which are per minute. */
    @ConfigurationProperties("ciolaflix.rate-limit")
    record Limits(Duration window, int loginPerAccount, int loginPerIp, int signupPerIp, int refreshPerSession,
            int passwordPerSession, int savesPerMinute) {
    }

    private record Window(Instant resetsAt, int count) {
    }

    private static final Duration MINUTE = Duration.ofMinutes(1);

    private final Limits limits;
    private final Cache<String, Window> windows;

    AttemptLimiter(Limits limits) {
        this.limits = limits;
        this.windows = Caffeine.newBuilder().expireAfterWrite(limits.window()).maximumSize(100_000).build();
    }

    /** Accounts are limited per email and network pair, so a stranger cannot lock someone else out. */
    void beforeLogin(String ip, String email) {
        String network = network(ip);
        count("login-ip:" + network, limits.loginPerIp());
        count(accountKey(network, email), limits.loginPerAccount());
    }

    void loginSucceeded(String ip, String email) {
        windows.invalidate(accountKey(network(ip), email));
    }

    void beforeSignup(String ip) {
        count("signup-ip:" + network(ip), limits.signupPerIp());
    }

    /** Within the tolerance for reuse, the same token could otherwise be renewed without end. */
    void beforeRefresh(UUID sessionId) {
        count("refresh:" + sessionId, limits.refreshPerSession());
    }

    /** Not per user: whoever got into a session could otherwise keep the owner from changing the password. */
    public void beforePasswordCheck(UUID sessionId) {
        count("password:" + sessionId, limits.passwordPerSession());
    }

    public void beforeSavingProgress(UUID userId) {
        count("progress:" + userId, limits.savesPerMinute(), MINUTE);
    }

    public void reset() {
        windows.invalidateAll();
    }

    private void count(String key, int limit) {
        count(key, limit, limits.window());
    }

    private void count(String key, int limit, Duration length) {
        Instant now = Instant.now();
        Window window = windows.asMap().compute(key, (k, current) ->
                current == null || !current.resetsAt().isAfter(now)
                        ? new Window(now.plus(length), 1)
                        : new Window(current.resetsAt(), current.count() + 1));
        if (window.count() > limit) {
            throw ApiException.rateLimited(Math.max(1, Duration.between(now, window.resetsAt()).toSeconds()));
        }
    }

    private static String accountKey(String network, String email) {
        return "login-account:" + network + ":" + email;
    }

    /** With IPv6 a single customer has at least a whole /64, so the addresses in it count as one. */
    static String network(String ip) {
        try {
            InetAddress address = InetAddress.ofLiteral(ip);
            return address instanceof Inet6Address
                    ? HexFormat.of().formatHex(address.getAddress(), 0, 8) + "/64" : address.getHostAddress();
        } catch (IllegalArgumentException e) {
            return ip;
        }
    }
}
