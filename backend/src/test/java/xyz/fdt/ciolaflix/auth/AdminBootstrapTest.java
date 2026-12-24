package xyz.fdt.ciolaflix.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;

class AdminBootstrapTest extends IntegrationTest {

    private static final String PASSWORD = "a long test password";

    @Autowired
    UserRepository users;
    @Autowired
    AuthService auth;

    @Test
    void createsTheSuperadminOnce() throws Exception {
        start("Root@Example.com", PASSWORD);
        start("root@example.com", "");
        ApiClient client = new ApiClient(mvc);
        client.post("/auth/login", "{\"email\":\"root@example.com\",\"password\":\"" + PASSWORD + "\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("superadmin"));
        client.get("/admin/users").andExpect(status().isOk()).andExpect(jsonPath("$.totalItems").value(1));
    }

    @Test
    void theAdministratorOfThatEmailBecomesTheSuperadminWithTheSamePassword() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("root@example.com");
        ApiClient other = new ApiClient(mvc).signedUp("other@example.com");
        jdbc.update("update users set role = 'ADMIN'");
        start("Root@Example.com", "");
        client.get("/me").andExpect(jsonPath("$.role").value("superadmin"));
        other.get("/me").andExpect(jsonPath("$.role").value("admin"));
        new ApiClient(mvc).post("/auth/login", "{\"email\":\"root@example.com\",\"password\":\"correct horse\"}")
                .andExpect(status().isOk());
    }

    @Test
    void neverPromotesARegularUser() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("root@example.com");
        start("root@example.com", PASSWORD);
        client.get("/me").andExpect(jsonPath("$.role").value("user"));
    }

    @ParameterizedTest
    @CsvSource({"root@example.com, short", "root@example.com, ''", "root, a long test password"})
    void invalidCredentialsPreventStartup(String email, String password) {
        assertThatThrownBy(() -> start(email, password)).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_EMAIL");
    }

    @Test
    void isOptional() {
        start("", "");
        assertThat(users.count()).isZero();
    }

    private void start(String email, String password) {
        new AdminBootstrap(new AdminBootstrap.Credentials(email, password), users, auth).afterSingletonsInstantiated();
    }
}
