package xyz.fdt.ciolaflix.auth;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.time.Instant;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.shared.ApiException;

/** Fixed in-memory window: enough for a single instance; a restart resets the counters. */
@Component
public class AttemptLimiter {

    @ConfigurationProperties("ciolaflix.rate-limit")
    record Limits(Duration window, int loginPerAccount, int loginPerIp, int signupPerIp) {
    }

    private record Window(Instant resetsAt, int count) {
    }

    private final Limits limits;
    private final Cache<String, Window> windows;

    AttemptLimiter(Limits limits) {
        this.limits = limits;
        this.windows = Caffeine.newBuilder().expireAfterWrite(limits.window()).maximumSize(100_000).build();
    }

    /** Accounts are limited per email and IP pair, so a stranger cannot lock someone else out. */
    void beforeLogin(String ip, String email) {
        count("login-ip:" + ip, limits.loginPerIp());
        count(accountKey(ip, email), limits.loginPerAccount());
    }

    void loginSucceeded(String ip, String email) {
        windows.invalidate(accountKey(ip, email));
    }

    void beforeSignup(String ip) {
        count("signup-ip:" + ip, limits.signupPerIp());
    }

    public void reset() {
        windows.invalidateAll();
    }

    private void count(String key, int limit) {
        Instant now = Instant.now();
        Window window = windows.asMap().compute(key, (k, current) ->
                current == null || !current.resetsAt().isAfter(now)
                        ? new Window(now.plus(limits.window()), 1)
                        : new Window(current.resetsAt(), current.count() + 1));
        if (window.count() > limit) {
            throw ApiException.rateLimited(Math.max(1, Duration.between(now, window.resetsAt()).toSeconds()));
        }
    }

    private static String accountKey(String ip, String email) {
        return "login-account:" + ip + ":" + email;
    }
}
