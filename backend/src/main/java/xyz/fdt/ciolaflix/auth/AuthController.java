package xyz.fdt.ciolaflix.auth;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.WebUtils;
import xyz.fdt.ciolaflix.api.AuthApi;
import xyz.fdt.ciolaflix.api.model.LoginRequest;
import xyz.fdt.ciolaflix.api.model.SignupRequest;
import xyz.fdt.ciolaflix.api.model.UserProfile;
import xyz.fdt.ciolaflix.shared.CurrentUser;

@RestController
class AuthController implements AuthApi {

    static final String REFRESH_COOKIE = "ciolaflix_refresh";
    private static final String REFRESH_PATH = "/api/v1/auth";

    private final AuthService auth;
    private final RefreshTokens refreshTokens;
    private final AccessTokens accessTokens;
    private final AttemptLimiter limiter;
    private final SessionProperties properties;
    private final HttpServletRequest request;
    private final boolean secureCookies;

    AuthController(AuthService auth, RefreshTokens refreshTokens, AccessTokens accessTokens, AttemptLimiter limiter,
            SessionProperties properties, HttpServletRequest request,
            @Value("${ciolaflix.cookies.secure}") boolean secureCookies) {
        this.auth = auth;
        this.refreshTokens = refreshTokens;
        this.accessTokens = accessTokens;
        this.limiter = limiter;
        this.properties = properties;
        this.request = request;
        this.secureCookies = secureCookies;
    }

    @Override
    public ResponseEntity<Void> getCsrf() {
        // Reading the token causes the cookie to be written
        ((CsrfToken) request.getAttribute(CsrfToken.class.getName())).getToken();
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<UserProfile> signup(String csrf, SignupRequest body) {
        limiter.beforeSignup(request.getRemoteAddr());
        AuthService.Session session = auth.signup(body);
        return ResponseEntity.status(HttpStatus.CREATED).headers(cookies(session.refreshToken()))
                .body(session.user().toProfile());
    }

    @Override
    public ResponseEntity<UserProfile> login(String csrf, LoginRequest body) {
        String ip = request.getRemoteAddr();
        String email = AuthService.normalize(body.getEmail());
        limiter.beforeLogin(ip, email);
        AuthService.Session session = auth.login(body);
        limiter.loginSucceeded(ip, email);
        return ResponseEntity.ok().headers(cookies(session.refreshToken())).body(session.user().toProfile());
    }

    @Override
    public ResponseEntity<Void> refreshSession(String csrf) {
        Cookie cookie = WebUtils.getCookie(request, REFRESH_COOKIE);
        RefreshTokens.Issued next = cookie == null ? null : refreshTokens.rotate(cookie.getValue()).orElse(null);
        if (next == null) {
            throw CurrentUser.unauthenticated();
        }
        return ResponseEntity.noContent().headers(cookies(next)).build();
    }

    @Override
    public ResponseEntity<Void> logout(String csrf) {
        Cookie cookie = WebUtils.getCookie(request, REFRESH_COOKIE);
        if (cookie != null) {
            refreshTokens.revoke(cookie.getValue());
        }
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.SET_COOKIE, cookie(CurrentUser.ACCESS_COOKIE, "", "/", Duration.ZERO));
        headers.add(HttpHeaders.SET_COOKIE, cookie(REFRESH_COOKIE, "", REFRESH_PATH, Duration.ZERO));
        return ResponseEntity.noContent().headers(headers).build();
    }

    private HttpHeaders cookies(RefreshTokens.Issued refresh) {
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.SET_COOKIE, cookie(CurrentUser.ACCESS_COOKIE, accessTokens.issue(refresh.userId()),
                "/", properties.accessTtl()));
        headers.add(HttpHeaders.SET_COOKIE, cookie(REFRESH_COOKIE, refresh.value(), REFRESH_PATH,
                refresh.remember() ? properties.rememberTtl() : null));
        return headers;
    }

    /** Without a lifetime it is a session cookie, which the browser deletes on closing. */
    private String cookie(String name, String value, String path, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder cookie = ResponseCookie.from(name, value).path(path).httpOnly(true)
                .secure(secureCookies).sameSite("Lax");
        return (maxAge == null ? cookie : cookie.maxAge(maxAge)).build().toString();
    }
}
