package xyz.fdt.ciolaflix.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import xyz.fdt.ciolaflix.shared.CurrentUser;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;

class AdminTest extends IntegrationTest {

    @ParameterizedTest
    @ValueSource(strings = {"/admin/users", "/admin/users?q=a", "/admin/users?page=0"})
    void onlyAdministratorsGetIn(String path) throws Exception {
        new ApiClient(mvc).get(path).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        new ApiClient(mvc).signedUp("user@example.com").get(path).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void tamperedRoleIsRejected() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("user@example.com");
        String[] parts = client.cookie(CurrentUser.ACCESS_COOKIE).getValue().split("\\.");
        String claims = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        parts[1] = Base64.getUrlEncoder().withoutPadding().encodeToString(
                claims.replace("\"role\":\"user\"", "\"role\":\"admin\"").getBytes(StandardCharsets.UTF_8));
        client.withCookie(new Cookie(CurrentUser.ACCESS_COOKIE, String.join(".", parts)));
        client.get("/admin/users").andExpect(status().isUnauthorized());
    }

    @Test
    void signupAndProfileCannotGrantTheRole() throws Exception {
        ApiClient client = new ApiClient(mvc);
        client.post("/auth/signup", """
                {"email":"eve@example.com","password":"correct horse","firstName":"Eve","lastName":"X","role":"admin"}""");
        client.signedUp("mallory@example.com").patch("/me", "{\"firstName\":\"M\",\"role\":\"admin\"}");
        client.get("/me").andExpect(jsonPath("$.role").value("user"));
        assertThat(
                jdbc.queryForObject("select count(*) from users where role <> 'USER'", Integer.class)).isZero();
    }

    @Test
    void roleChangesApplyAtTheNextRefresh() throws Exception {
        ApiClient client = admin();
        client.get("/me").andExpect(jsonPath("$.role").value("admin"));
        jdbc.update("update users set role = 'USER'");
        client.post("/auth/refresh", null).andExpect(status().isNoContent());
        client.get("/admin/users").andExpect(status().isForbidden());
    }

    @Test
    void listsUsersFromTheMostRecentWithoutSecrets() throws Exception {
        ApiClient admin = admin();
        new ApiClient(mvc).signedUp("bob@example.com");
        admin.get("/admin/users").andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].email", contains("bob@example.com", "admin@example.com")))
                .andExpect(jsonPath("$.items[*].role", contains("user", "admin")))
                .andExpect(jsonPath("$.items[0].createdAt").isNotEmpty())
                .andExpect(content().string(not(containsString("bcrypt"))));
    }

    @ParameterizedTest
    @CsvSource({"BOB, 1", "bob%40example, 1", "ada%20ros, 2", "%20, 2", "%25, 0", "_, 0", "nobody, 0"})
    void searchIsLiteralAndIgnoresCase(String q, int expected) throws Exception {
        ApiClient admin = admin();
        new ApiClient(mvc).signedUp("bob@example.com");
        admin.get("/admin/users?q=" + q).andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(expected)))
                .andExpect(jsonPath("$.totalItems").value(expected));
    }

    @Test
    void pagesHaveTwentyUsers() throws Exception {
        ApiClient admin = admin();
        for (int i = 0; i < 20; i++) {
            jdbc.update("""
                    insert into users (email, password_hash, first_name, last_name, preferred_locale, created_at, updated_at)
                    values (?, 'x', 'N', 'C', 'IT', now(6), now(6))""", "u" + i + "@example.com");
        }
        admin.get("/admin/users").andExpect(jsonPath("$.items", hasSize(20)))
                .andExpect(jsonPath("$.totalPages").value(2));
        admin.get("/admin/users?page=2").andExpect(jsonPath("$.items[*].email", contains("admin@example.com")));
    }

    private ApiClient admin() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("admin@example.com");
        jdbc.update("update users set role = 'ADMIN'");
        client.post("/auth/refresh", null).andExpect(status().isNoContent());
        return client;
    }
}
