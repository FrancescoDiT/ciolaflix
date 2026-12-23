package xyz.fdt.ciolaflix.auth;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.time.Instant;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.shared.ApiException;

/** Finestra fissa in memoria: basta per una sola istanza, un riavvio azzera i contatori. */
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

    /** L'account è limitato per coppia email e IP, così un estraneo non può bloccare l'accesso altrui. */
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
