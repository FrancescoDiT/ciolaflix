package xyz.fdt.ciolaflix.shared;

import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import xyz.fdt.ciolaflix.api.model.ErrorCode;

/** Whoever sent the request, as read from the database for that request. */
public record CurrentUser(UUID id, UUID sessionId, Role role) {

    public static final String ACCESS_COOKIE = "ciolaflix_access";

    public static CurrentUser require() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof CurrentUser user) {
            return user;
        }
        throw unauthenticated();
    }

    public static UUID requireId() {
        return require().id();
    }

    public static ApiException unauthenticated() {
        return new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHENTICATED, "Authentication required");
    }
}
