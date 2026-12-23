package xyz.fdt.ciolaflix.shared;

import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Decisions about access: action, outcome and user id, never emails, passwords or tokens. The trace id comes from the
 * log configuration. The user is null when nobody could be identified.
 */
public final class SecurityLog {

    private static final Logger log = LoggerFactory.getLogger("ciolaflix.security");

    private SecurityLog() {
    }

    public static void allowed(String action, UUID userId) {
        log.info("{} allowed, user {}", action, userId);
    }

    public static void denied(String action, UUID userId) {
        log.warn("{} denied, user {}", action, userId);
    }
}
