package xyz.fdt.ciolaflix.auth;

import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.shared.CurrentUser;

/** The only place where the tokens leave the server. */
@Component
public class SessionCookies {

    static final String REFRESH_COOKIE = "ciolaflix_refresh";
    private static final String REFRESH_PATH = "/api/v1/auth";

    private final AccessTokens accessTokens;
    private final Duration accessTtl;
    private final boolean secure;

    SessionCookies(AccessTokens accessTokens, SessionProperties properties,
            @Value("${ciolaflix.cookies.secure}") boolean secure) {
        this.accessTokens = accessTokens;
        this.accessTtl = properties.accessTtl();
        this.secure = secure;
    }

    /** Without "remember me" both are session cookies, which the browser deletes on closing. */
    public HttpHeaders open(OpenSession session) {
        return headers(accessTokens.issue(session), session.remember() ? accessTtl : null,
                session.refreshToken(), session.remember() ? session.idle() : null);
    }

    public HttpHeaders cleared() {
        return headers("", Duration.ZERO, "", Duration.ZERO);
    }

    private HttpHeaders headers(String access, Duration accessAge, String refresh, Duration refreshAge) {
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.SET_COOKIE, cookie(CurrentUser.ACCESS_COOKIE, access, "/", accessAge));
        headers.add(HttpHeaders.SET_COOKIE, cookie(REFRESH_COOKIE, refresh, REFRESH_PATH, refreshAge));
        return headers;
    }

    private String cookie(String name, String value, String path, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder cookie = ResponseCookie.from(name, value).path(path).httpOnly(true)
                .secure(secure).sameSite("Lax");
        return (maxAge == null ? cookie : cookie.maxAge(maxAge)).build().toString();
    }
}
