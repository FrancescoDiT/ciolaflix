package xyz.fdt.ciolaflix.auth;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** A session ends after its TTL without use and in any case after its maximum age. */
@ConfigurationProperties("ciolaflix.session")
record SessionProperties(String jwtSecret, Duration accessTtl, Duration refreshTtl, Duration maxAge,
        Duration rememberTtl, Duration rememberMaxAge, Duration reuseGrace) {

    SessionProperties {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("JWT_SECRET must be at least 32 bytes long");
        }
    }

    /** Keeps the key from ending up in the logs with the record. */
    @Override
    public String toString() {
        return "SessionProperties[accessTtl=" + accessTtl + ", refreshTtl=" + refreshTtl + "]";
    }
}
