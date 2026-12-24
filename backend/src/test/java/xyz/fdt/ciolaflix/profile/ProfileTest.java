package xyz.fdt.ciolaflix.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.support.TransactionTemplate;
import xyz.fdt.ciolaflix.auth.User;
import xyz.fdt.ciolaflix.auth.UserRepository;
import xyz.fdt.ciolaflix.shared.CurrentUser;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;
import xyz.fdt.ciolaflix.support.TmdbStub;

class ProfileTest extends IntegrationTest {

    @Autowired
    UserRepository users;
    @Autowired
    TransactionTemplate transactions;

    @Test
    void patchChangesOnlyTheFieldsSent() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        client.patch("/me", "{\"preferredLocale\":\"en\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.preferredLocale").value("en"))
                .andExpect(jsonPath("$.firstName").value("Ada"));
        client.patch("/me", "{\"firstName\":\" Grace \"}").andExpect(status().isOk());
        client.get("/me").andExpect(jsonPath("$.firstName").value("Grace"))
                .andExpect(jsonPath("$.lastName").value("Rossi"))
                .andExpect(jsonPath("$.preferredLocale").value("en"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"firstName\":\"  \"}", "{\"firstName\":\"\"}", "{\"preferredLocale\":\"fr\"}"})
    void invalidPatchIsRejected(String body) throws Exception {
        new ApiClient(mvc).signedUp("profile@example.com").patch("/me", body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    }

    @Test
    void deletedAccountIsNoLongerAuthenticated() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        jdbc.update("delete from users");
        client.get("/me").andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    void savingTheProfileDoesNotRestoreARemovedRole() throws Exception {
        new ApiClient(mvc).signedUp("profile@example.com");
        jdbc.update("update users set role = 'ADMIN'");
        transactions.executeWithoutResult(tx -> {
            User user = users.findByEmail("profile@example.com").orElseThrow();
            CompletableFuture.runAsync(() -> jdbc.update("update users set role = 'USER'")).join();
            user.setFirstName("Grace");
        });
        assertThat(jdbc.queryForObject("select concat(first_name, ' ', role) from users", String.class))
                .isEqualTo("Grace USER");
    }

    @Test
    void changingThePasswordClosesEveryOtherSession() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        login(client, "correct horse", true).andExpect(status().isOk());
        ApiClient other = new ApiClient(mvc);
        login(other, "correct horse", false).andExpect(status().isOk());
        ApiClient stolen = new ApiClient(mvc).withCookie(client.cookie(CurrentUser.ACCESS_COOKIE));

        client.put("/me/password", password("correct horse", "battery staple")).andExpect(status().isNoContent());

        client.get("/me").andExpect(status().isOk());
        assertThat(client.cookie("ciolaflix_refresh").getMaxAge()).isPositive();
        client.post("/auth/refresh", null).andExpect(status().isNoContent());
        other.get("/me").andExpect(status().isUnauthorized());
        other.post("/auth/refresh", null).andExpect(status().isUnauthorized());
        stolen.get("/me").andExpect(status().isUnauthorized());
        login(new ApiClient(mvc), "correct horse", false).andExpect(status().isUnauthorized());
        login(new ApiClient(mvc), "battery staple", false).andExpect(status().isOk());
    }

    @Test
    void aPasswordAlreadyChangedElsewhereIsNotChangedAgain() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        try (var pool = Executors.newSingleThreadExecutor()) {
            Future<Integer> change = transactions.execute(tx -> {
                jdbc.update("update users set password_hash = 'other'");
                Future<Integer> started = pool.submit(() -> client
                        .put("/me/password", password("correct horse", "battery staple"))
                        .andReturn().getResponse().getStatus());
                // It has confirmed the old password and is waiting for the user
                assertThat(started).failsWithin(Duration.ofSeconds(1));
                return started;
            });
            assertThat(change.get()).isEqualTo(401);
        }
        assertThat(jdbc.queryForObject("select password_hash from users", String.class)).isEqualTo("other");
    }

    @Test
    void theNewPasswordIsValidated() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        for (String invalid : List.of("short", "è".repeat(37))) {
            client.put("/me/password", password("correct horse", invalid)).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].field").value("newPassword"))
                    .andExpect(jsonPath("$.errors[0].rule").value("Size"));
        }
        login(client, "correct horse", false).andExpect(status().isOk());
    }

    @Test
    void guessingTheCurrentPasswordBlocksOnlyThatSession() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        ApiClient other = new ApiClient(mvc);
        login(other, "correct horse", false).andExpect(status().isOk());
        for (int i = 0; i < 5; i++) {
            client.put("/me/password", password("wrong", "battery staple")).andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("BAD_CREDENTIALS"));
            client.post("/me/deletion", "{\"password\":\"wrong\"}").andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("BAD_CREDENTIALS"));
        }
        client.put("/me/password", password("correct horse", "battery staple"))
                .andExpect(status().isTooManyRequests());
        client.post("/me/deletion", "{\"password\":\"correct horse\"}").andExpect(status().isTooManyRequests());
        client.get("/me").andExpect(status().isOk());

        other.put("/me/password", password("correct horse", "battery staple")).andExpect(status().isNoContent());
        client.get("/me").andExpect(status().isUnauthorized());
    }

    @Test
    void closingTheOtherSessionsKeepsThisOneAndThoseOfOtherUsers() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        ApiClient other = new ApiClient(mvc);
        login(other, "correct horse", true).andExpect(status().isOk());
        ApiClient someoneElse = new ApiClient(mvc).signedUp("someone@example.com");

        client.delete("/me/sessions/others").andExpect(status().isNoContent());

        client.get("/me").andExpect(status().isOk());
        other.get("/me").andExpect(status().isUnauthorized());
        someoneElse.get("/me").andExpect(status().isOk());
    }

    @Test
    void deletingTheAccountLeavesNothingOfItBehind() throws Exception {
        TmdbStub.title("movie", 1, "Movie");
        ApiClient someoneElse = new ApiClient(mvc).signedUp("someone@example.com");
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        for (ApiClient user : List.of(client, someoneElse)) {
            user.put("/me/favorites/movie/1", null).andExpect(status().isNoContent());
            user.put("/me/progress/movie/1", "{\"positionSeconds\":1,\"durationSeconds\":9}")
                    .andExpect(status().isNoContent());
        }
        jdbc.update("delete from old_users");
        for (String email : List.of("profile@example.com", "someone@example.com")) {
            jdbc.update("""
                    insert into old_users (email, password_hash, first_name, last_name, preferred_locale, created_at,
                        updated_at) values (?, 'x', 'A', 'B', 'IT', now(6), now(6))""", email);
        }

        client.post("/me/deletion", "{\"password\":\"correct horse\"}").andExpect(status().isNoContent());

        assertThat(client.cookie(CurrentUser.ACCESS_COOKIE)).isNull();
        assertThat(client.cookie("ciolaflix_refresh")).isNull();
        login(new ApiClient(mvc), "correct horse", false).andExpect(status().isUnauthorized());
        for (String table : List.of("users", "sessions", "library_entries", "watch_progress", "continue_watching",
                "old_users")) {
            assertThat(jdbc.queryForObject("select count(*) from " + table, Integer.class)).as(table).isEqualTo(1);
        }
        someoneElse.get("/me/favorites").andExpect(jsonPath("$.items.length()").value(1));
        new ApiClient(mvc).signedUp("profile@example.com");
    }

    @ParameterizedTest
    @ValueSource(strings = {"ADMIN", "SUPERADMIN"})
    void administratorsCannotDeleteTheirAccount(String role) throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        jdbc.update("update users set role = ?", role);
        client.post("/me/deletion", "{\"password\":\"correct horse\"}").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        client.get("/me").andExpect(status().isOk());
    }

    private static ResultActions login(ApiClient client, String password, boolean remember) throws Exception {
        return client.post("/auth/login", """
                {"email":"profile@example.com","password":"%s","rememberMe":%s}""".formatted(password, remember));
    }

    private static String password(String current, String next) {
        return "{\"currentPassword\":\"" + current + "\",\"newPassword\":\"" + next + "\"}";
    }
}
