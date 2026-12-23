package xyz.fdt.ciolaflix.auth;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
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

    private final AuthService auth;
    private final Sessions sessions;
    private final AccessTokens accessTokens;
    private final SessionCookies cookies;
    private final AttemptLimiter limiter;
    private final HttpServletRequest request;

    AuthController(AuthService auth, Sessions sessions, AccessTokens accessTokens, SessionCookies cookies,
            AttemptLimiter limiter, HttpServletRequest request) {
        this.auth = auth;
        this.sessions = sessions;
        this.accessTokens = accessTokens;
        this.cookies = cookies;
        this.limiter = limiter;
        this.request = request;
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
        return signedIn(HttpStatus.CREATED, auth.signup(body));
    }

    @Override
    public ResponseEntity<UserProfile> login(String csrf, LoginRequest body) {
        String ip = request.getRemoteAddr();
        String email = AuthService.normalize(body.getEmail());
        limiter.beforeLogin(ip, email);
        AuthService.SignedIn signedIn = auth.login(body);
        limiter.loginSucceeded(ip, email);
        return signedIn(HttpStatus.OK, signedIn);
    }

    @Override
    public ResponseEntity<Void> refreshSession(String csrf) {
        OpenSession session = cookie(SessionCookies.REFRESH_COOKIE).flatMap(sessions::renew)
                .orElseThrow(CurrentUser::unauthenticated);
        return ResponseEntity.noContent().headers(cookies.open(session)).build();
    }

    /** Either cookie is enough to find the session: the other may already be gone. */
    @Override
    public ResponseEntity<Void> logout(String csrf) {
        Stream.of(cookie(SessionCookies.REFRESH_COOKIE).flatMap(sessions::find),
                        cookie(CurrentUser.ACCESS_COOKIE).flatMap(accessTokens::sessionId))
                .flatMap(Optional::stream).distinct().forEach(sessions::close);
        return ResponseEntity.noContent().headers(cookies.cleared()).build();
    }

    private ResponseEntity<UserProfile> signedIn(HttpStatus status, AuthService.SignedIn signedIn) {
        return ResponseEntity.status(status).headers(cookies.open(signedIn.session()))
                .body(UserMapper.toProfile(signedIn.user()));
    }

    private Optional<String> cookie(String name) {
        return Optional.ofNullable(WebUtils.getCookie(request, name)).map(Cookie::getValue);
    }
}
