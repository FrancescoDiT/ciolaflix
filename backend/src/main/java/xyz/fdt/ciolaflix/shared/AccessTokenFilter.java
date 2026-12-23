package xyz.fdt.ciolaflix.shared;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.util.WebUtils;

/**
 * Authenticates from the access cookie. oauth2ResourceServer is not used because it exempts requests with a token from
 * the CSRF check, and here the token travels in a cookie. An invalid token counts as no token. Public routes do not need
 * the user, so they skip the check and keep working without a database.
 */
class AccessTokenFilter extends OncePerRequestFilter {

    private final AccessTokenVerifier verifier;
    private final RequestMatcher publicRoutes;
    private final HandlerExceptionResolver errors;

    AccessTokenFilter(AccessTokenVerifier verifier, RequestMatcher publicRoutes, HandlerExceptionResolver errors) {
        this.verifier = verifier;
        this.publicRoutes = publicRoutes;
        this.errors = errors;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return publicRoutes.matches(request);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Cookie cookie = WebUtils.getCookie(request, CurrentUser.ACCESS_COOKIE);
        if (cookie != null) {
            Optional<CurrentUser> user;
            try {
                user = verifier.verify(cookie.getValue());
            } catch (RuntimeException e) {
                // Outside Spring MVC: without this, a database failure would not follow the error format
                if (errors.resolveException(request, response, null, e) == null) {
                    throw e;
                }
                return;
            }
            user.ifPresent(AccessTokenFilter::authenticate);
        }
        chain.doFilter(request, response);
    }

    private static void authenticate(CurrentUser user) {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(user, null,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name()))));
        SecurityContextHolder.setContext(context);
    }
}
