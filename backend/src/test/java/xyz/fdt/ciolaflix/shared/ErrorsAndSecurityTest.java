package xyz.fdt.ciolaflix.shared;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.Mockito.doThrow;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.LoginRequest;
import xyz.fdt.ciolaflix.support.IntegrationTest;

@Import(ErrorsAndSecurityTest.Probes.class)
class ErrorsAndSecurityTest extends IntegrationTest {

    private static final String BASE = "/api/v1/auth/probe";

    @MockitoSpyBean
    AccessTokenVerifier verifier;

    @ParameterizedTest
    @CsvSource({
        "/not-found,        404, NOT_FOUND",
        "/email-taken,      409, EMAIL_TAKEN",
        "/upstream,         502, UPSTREAM_UNAVAILABLE",
        "/number?page=x,    400, VALIDATION_FAILED",
        "/number?page=0,    400, VALIDATION_FAILED",
        "/number,           400, VALIDATION_FAILED",
        "/validated?page=0, 400, VALIDATION_FAILED",
        "/missing-route,    404, NOT_FOUND",
        "/boom,             500, INTERNAL"
    })
    void errorsFollowTheContract(String path, int status, String code) throws Exception {
        problem(mvc.perform(get(BASE + path)), status, code);
    }

    @Test
    void unexpectedErrorsDoNotLeakTheirMessage() throws Exception {
        mvc.perform(get(BASE + "/boom")).andExpect(content().string(not(containsString("jdbc:secret"))));
    }

    @Test
    void validationNamesFieldAndRuleButNeverTheValue() throws Exception {
        problem(postLogin("{\"email\":\"not-an-email\",\"password\":\"x\"}"), 400, "VALIDATION_FAILED")
                .andExpect(jsonPath("$.errors.length()").value(1))
                .andExpect(jsonPath("$.errors[0].field").value("email"))
                .andExpect(jsonPath("$.errors[0].rule").value("Email"))
                .andExpect(content().string(not(containsString("not-an-email"))));
        problem(postLogin("{broken"), 400, "VALIDATION_FAILED").andExpect(jsonPath("$.errors").doesNotExist());
    }

    @Test
    void unsupportedMethodKeepsItsStatus() throws Exception {
        problem(mvc.perform(put(BASE + "/number").with(user("u")).cookie(csrfCookie()).header("X-XSRF-TOKEN", token())),
                405, "VALIDATION_FAILED");
    }

    @Test
    void publicRoutesDoNotNeedTheDatabaseAndTheOthersReportItsFailures() throws Exception {
        doThrow(new DataAccessResourceFailureException("jdbc:secret")).when(verifier).verify("token");
        Cookie access = new Cookie(CurrentUser.ACCESS_COOKIE, "token");
        mvc.perform(get(BASE + "/ok").cookie(access)).andExpect(status().isOk());
        problem(mvc.perform(get("/api/v1/me").cookie(access)), 500, "INTERNAL")
                .andExpect(content().string(not(containsString("jdbc:secret"))));
    }

    @Test
    void everythingElseRequiresAuthentication() throws Exception {
        problem(mvc.perform(get("/api/v1/me")), 401, "UNAUTHENTICATED");
        problem(mvc.perform(get("/api/v1/catalog/trending")), 401, "UNAUTHENTICATED");
        problem(mvc.perform(get("/api/v1/missing-route")), 401, "UNAUTHENTICATED");
        problem(mvc.perform(get("/actuator/env")), 401, "UNAUTHENTICATED");
        problem(mvc.perform(post("/api/v1/admin/users").cookie(csrfCookie()).header("X-XSRF-TOKEN", token())), 401,
                "UNAUTHENTICATED");
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void thereIsNoSignUp() throws Exception {
        problem(mvc.perform(post("/api/v1/auth/signup").cookie(csrfCookie()).header("X-XSRF-TOKEN", token())
                .contentType(MediaType.APPLICATION_JSON).content("{}")), 404, "NOT_FOUND");
    }

    @Test
    void writesNeedTheRawCsrfCookieValueInTheHeader() throws Exception {
        problem(mvc.perform(post(BASE + "/login").with(user("u"))), 403, "CSRF_INVALID");
        problem(mvc.perform(post(BASE + "/login").with(user("u")).cookie(csrfCookie())
                .header("X-XSRF-TOKEN", "wrong")), 403, "CSRF_INVALID");
        postLogin("{\"email\":\"a@example.com\",\"password\":\"x\"}").andExpect(status().isOk());
    }

    @Test
    void csrfCookieIsReadableAndScopedToTheSite() throws Exception {
        Cookie cookie = mvc.perform(get(BASE + "/ok")).andExpect(status().isOk()).andReturn().getResponse()
                .getCookie("XSRF-TOKEN");
        assertThat(cookie).isNotNull();
        assertThat(cookie.isHttpOnly()).isFalse();
        assertThat(cookie.getSecure()).isTrue();
        assertThat(cookie.getPath()).isEqualTo("/");
        assertThat(cookie.getAttribute("SameSite")).isEqualTo("Lax");
    }

    @Test
    void responsesCarrySecurityHeaders() throws Exception {
        mvc.perform(get(BASE + "/ok"))
                .andExpect(header().string("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"));
    }

    private ResultActions postLogin(String body) throws Exception {
        return mvc.perform(post(BASE + "/login").with(user("u")).cookie(csrfCookie()).header("X-XSRF-TOKEN", token())
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static ResultActions problem(ResultActions result, int status, String code) throws Exception {
        return result.andExpect(status().is(status))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(status))
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.title").isNotEmpty())
                .andExpect(jsonPath("$.traceId").isNotEmpty());
    }

    private static String token() {
        return "3f0c1f6e-6d0c-4f7e-9a59-0d7a1c1f0b11";
    }

    private static Cookie csrfCookie() {
        return new Cookie("XSRF-TOKEN", token());
    }

    @TestConfiguration
    static class Probes {

        @RestController
        static class ProbeController {

            @GetMapping(BASE + "/ok")
            void ok() {
            }

            @GetMapping(BASE + "/not-found")
            void notFound() {
                throw ApiException.notFound("No such title");
            }

            @GetMapping(BASE + "/email-taken")
            void emailTaken() {
                throw new ApiException(HttpStatus.CONFLICT, ErrorCode.EMAIL_TAKEN, "Email already registered");
            }

            @GetMapping(BASE + "/upstream")
            void upstream() {
                throw new ApiException(HttpStatus.BAD_GATEWAY, ErrorCode.UPSTREAM_UNAVAILABLE, "TMDB unavailable");
            }

            @GetMapping(BASE + "/number")
            void number(@RequestParam("page") @Min(1) int page) {
            }

            @GetMapping(BASE + "/boom")
            void boom() {
                throw new IllegalStateException("jdbc:secret");
            }

            @PostMapping(BASE + "/login")
            void login(@Valid @RequestBody LoginRequest request) {
            }
        }

        /** Like the generated interfaces, which carry @Validated on the class. */
        @RestController
        @Validated
        static class ValidatedController {

            @GetMapping(BASE + "/validated")
            void validated(@RequestParam("page") @Min(1) int page) {
            }
        }
    }
}
