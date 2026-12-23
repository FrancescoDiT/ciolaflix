package xyz.fdt.ciolaflix.auth;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("ciolaflix.session")
record SessionProperties(String jwtSecret, Duration accessTtl, Duration refreshTtl, Duration rememberTtl,
        Duration reuseGrace) {

    SessionProperties {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("JWT_SECRET must be at least 32 bytes long");
        }
    }

    /** Evita che la chiave finisca nei log insieme al record. */
    @Override
    public String toString() {
        return "SessionProperties[accessTtl=" + accessTtl + ", refreshTtl=" + refreshTtl + "]";
    }
}
