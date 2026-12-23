package xyz.fdt.ciolaflix.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;

class AuthTest extends IntegrationTest {

    private static final String ACCESS = "ciolaflix_access";
    private static final String REFRESH = "ciolaflix_refresh";

    @Autowired
    RefreshTokens refreshTokens;

    ApiClient client;

    @BeforeEach
    void newClient() {
        client = new ApiClient(mvc);
    }

    @Test
    void fullSessionLifecycle() throws Exception {
        client.get("/me").andExpect(status().isUnauthorized());
        client.signedUp("ada@example.com");
        client.get("/me").andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ada@example.com"))
                .andExpect(jsonPath("$.preferredLocale").value("it"));

        String firstRefresh = client.cookie(REFRESH).getValue();
        client.withoutCookie(ACCESS);
        client.get("/me").andExpect(status().isUnauthorized());
        client.post("/auth/refresh", null).andExpect(status().isNoContent());
        assertThat(client.cookie(REFRESH).getValue()).isNotEqualTo(firstRefresh);
        client.get("/me").andExpect(status().isOk());

        Cookie lastRefresh = client.cookie(REFRESH);
        client.post("/auth/logout", null).andExpect(status().isNoContent());
        assertThat(client.cookie(ACCESS)).isNull();
        assertThat(client.cookie(REFRESH)).isNull();
        client.get("/me").andExpect(status().isUnauthorized());
        client.withCookie(lastRefresh).post("/auth/refresh", null).andExpect(status().isUnauthorized());
        client.withoutCookie(REFRESH).post("/auth/logout", null).andExpect(status().isNoContent());
    }

    @Test
    void cookiesAreProtectedAndTokensStayOutOfTheBody() throws Exception {
        var response = client.post("/auth/signup", signup("ada@example.com", "correct horse"))
                .andExpect(status().isCreated()).andReturn().getResponse();
        for (String name : List.of(ACCESS, REFRESH)) {
            Cookie cookie = response.getCookie(name);
            assertThat(cookie.isHttpOnly()).isTrue();
            assertThat(cookie.getSecure()).isTrue();
            assertThat(cookie.getAttribute("SameSite")).isEqualTo("Lax");
            assertThat(response.getContentAsString()).doesNotContain(cookie.getValue());
        }
        assertThat(response.getCookie(REFRESH).getPath()).isEqualTo("/api/v1/auth");
        assertThat(response.getCookie(REFRESH).getMaxAge()).isEqualTo(-1);
        assertThat(jdbc.queryForObject("select token_hash from refresh_tokens", String.class))
                .isNotEqualTo(response.getCookie(REFRESH).getValue());
        assertThat(jdbc.queryForObject("select password_hash from users", String.class)).startsWith("{bcrypt}");
    }

    @Test
    void rememberMeSurvivesRotation() throws Exception {
        client.signedUp("ada@example.com");
        client.post("/auth/login", login("ada@example.com", "correct horse", true)).andExpect(status().isOk());
        int thirtyDays = (int) Duration.ofDays(30).toSeconds();
        assertThat(client.cookie(REFRESH).getMaxAge()).isEqualTo(thirtyDays);
        client.post("/auth/refresh", null).andExpect(status().isNoContent());
        assertThat(client.cookie(REFRESH).getMaxAge()).isEqualTo(thirtyDays);
    }

    @Test
    void reusedRefreshTokenRevokesTheFamilyOnlyAfterTheGracePeriod() throws Exception {
        client.signedUp("ada@example.com");
        Cookie stolen = client.cookie(REFRESH);
        client.post("/auth/refresh", null).andExpect(status().isNoContent());
        Cookie current = client.cookie(REFRESH);

        ApiClient otherTab = new ApiClient(mvc).withCookie(stolen);
        otherTab.post("/auth/refresh", null).andExpect(status().isNoContent());

        jdbc.update("update refresh_tokens set used_at = used_at - interval 1 minute where used_at is not null");
        new ApiClient(mvc).withCookie(stolen).post("/auth/refresh", null).andExpect(status().isUnauthorized());
        client.withCookie(current).post("/auth/refresh", null).andExpect(status().isUnauthorized());
        otherTab.post("/auth/refresh", null).andExpect(status().isUnauthorized());
    }

    @RepeatedTest(10)
    void simultaneousRefreshesBothSucceed() throws Exception {
        client.signedUp("ada@example.com");
        String token = client.cookie(REFRESH).getValue();
        Callable<Boolean> refresh = () -> refreshTokens.rotate(token).isPresent();
        try (var pool = Executors.newFixedThreadPool(4)) {
            for (var result : pool.invokeAll(List.of(refresh, refresh, refresh, refresh))) {
                assertThat(result.get()).isTrue();
            }
        }
    }

    @Test
    void expiredRefreshTokenIsRejectedAndCleanedUp() throws Exception {
        client.signedUp("ada@example.com");
        jdbc.update("update refresh_tokens set expires_at = expires_at - interval 1 year");
        client.post("/auth/refresh", null).andExpect(status().isUnauthorized());
        refreshTokens.deleteExpired();
        assertThat(jdbc.queryForObject("select count(*) from refresh_tokens", Integer.class)).isZero();
    }

    @Test
    void emailIsCaseInsensitiveAndUnique() throws Exception {
        client.signedUp("Ada@Example.com");
        new ApiClient(mvc).post("/auth/signup", signup("ada@example.COM", "correct horse"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
        new ApiClient(mvc).post("/auth/login", login("ADA@example.com", "correct horse", false))
                .andExpect(status().isOk());
    }

    @RepeatedTest(10)
    void simultaneousSignupsCreateOneAccount() throws Exception {
        Callable<Integer> signup = () -> new ApiClient(mvc)
                .post("/auth/signup", signup("ada@example.com", "correct horse")).andReturn().getResponse().getStatus();
        try (var pool = Executors.newFixedThreadPool(4)) {
            List<Integer> statuses = new java.util.ArrayList<>();
            for (var result : pool.invokeAll(List.of(signup, signup, signup, signup))) {
                statuses.add(result.get());
            }
            assertThat(statuses).containsExactlyInAnyOrder(201, 409, 409, 409);
        }
    }

    @Test
    void passwordLimitCountsBytes() throws Exception {
        client.post("/auth/signup", signup("ada@example.com", "è".repeat(37))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("password"))
                .andExpect(jsonPath("$.errors[0].rule").value("Size"));
        client.post("/auth/signup", signup("ada@example.com", "è".repeat(36))).andExpect(status().isCreated());
    }

    @Test
    void unknownEmailAndWrongPasswordLookTheSame() throws Exception {
        client.signedUp("ada@example.com");
        String pattern = "(?s).*\"code\":\"BAD_CREDENTIALS\".*";
        for (String body : List.of(login("ada@example.com", "wrong", false), login("nobody@example.com", "x", false))) {
            new ApiClient(mvc).post("/auth/login", body).andExpect(status().isUnauthorized())
                    .andExpect(content().string(matchesPattern(pattern)))
                    .andExpect(jsonPath("$.detail").value("Wrong email or password"));
        }
    }

    @Test
    void repeatedFailuresAreLimited() throws Exception {
        client.signedUp("ada@example.com");
        for (int i = 0; i < 10; i++) {
            client.post("/auth/login", login("ada@example.com", "wrong", false)).andExpect(status().isUnauthorized());
        }
        client.post("/auth/login", login("ada@example.com", "correct horse", false))
                .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("RATE_LIMITED"))
                .andExpect(header().string("Retry-After", matchesPattern("[1-9]\\d*")));
        client.post("/auth/login", login("someone@example.com", "wrong", false)).andExpect(status().isUnauthorized());
    }

    @Test
    void forgedAccessTokenIsIgnored() throws Exception {
        client.withCookie(new Cookie(ACCESS, "eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0."));
        client.get("/me").andExpect(status().isUnauthorized());
        client.get("/auth/csrf").andExpect(status().isNoContent());
    }

    @Test
    void shortSecretIsRejected() {
        assertThatThrownBy(() -> new SessionProperties("short", null, null, null, null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static String signup(String email, String password) {
        return """
                {"email":"%s","password":"%s","firstName":"Ada","lastName":"Rossi"}""".formatted(email, password);
    }

    private static String login(String email, String password, boolean remember) {
        return """
                {"email":"%s","password":"%s","rememberMe":%s}""".formatted(email, password, remember);
    }
}
