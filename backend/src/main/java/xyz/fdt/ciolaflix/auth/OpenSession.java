package xyz.fdt.ciolaflix.auth;

import java.time.Duration;
import java.util.UUID;

/** A session with the refresh token just issued, which lasts {@code idle} without being used. */
public record OpenSession(UUID id, UUID userId, String refreshToken, boolean remember, Duration idle) {

    @Override
    public String toString() {
        return "OpenSession[id=" + id + "]";
    }
}
