package xyz.fdt.ciolaflix.shared;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.UserRole;

public record CurrentUser(Long id, UserRole role) {

    public static final String ACCESS_COOKIE = "ciolaflix_access";

    public static Long requireId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof CurrentUser user) {
            return user.id();
        }
        throw unauthenticated();
    }

    public static ApiException unauthenticated() {
        return new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHENTICATED, "Authentication required");
    }
}
