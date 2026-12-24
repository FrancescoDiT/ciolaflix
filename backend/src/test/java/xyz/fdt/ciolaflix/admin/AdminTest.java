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
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;
import xyz.fdt.ciolaflix.shared.CurrentUser;
import xyz.fdt.ciolaflix.shared.Role;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;
import xyz.fdt.ciolaflix.support.TmdbStub;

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
    void tamperedTokenIsRejected() throws Exception {
        ApiClient client = admin();
        String token = client.cookie(CurrentUser.ACCESS_COOKIE).getValue();
        String other = new ApiClient(mvc).signedUp("bob@example.com").cookie(CurrentUser.ACCESS_COOKIE).getValue();
        // The claims are valid: only the signature is not theirs
        client.withCookie(new Cookie(CurrentUser.ACCESS_COOKIE,
                token.substring(0, token.lastIndexOf('.')) + other.substring(other.lastIndexOf('.'))));
        client.get("/admin/users").andExpect(status().isUnauthorized());
    }

    @Test
    void profileCannotGrantTheRole() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("mallory@example.com");
        client.patch("/me", "{\"firstName\":\"M\",\"role\":\"admin\"}");
        client.get("/me").andExpect(jsonPath("$.role").value("user"));
        assertThat(
                jdbc.queryForObject("select count(*) from users where role <> 'USER'", Integer.class)).isZero();
    }

    @Test
    void roleChangesApplyImmediately() throws Exception {
        ApiClient client = admin();
        client.get("/admin/users").andExpect(status().isOk());
        jdbc.update("update users set role = 'USER'");
        client.get("/admin/users").andExpect(status().isForbidden());
        client.get("/me").andExpect(jsonPath("$.role").value("user"));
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
                    insert into users (id, email, password_hash, first_name, last_name, preferred_locale, role,
                        created_at, updated_at)
                    values (uuid_v7(), ?, 'x', 'N', 'C', 'IT', 'USER', utc_timestamp(6) + interval 1 second,
                        utc_timestamp(6))""", "u" + i + "@example.com");
        }
        admin.get("/admin/users").andExpect(jsonPath("$.items", hasSize(20)))
                .andExpect(jsonPath("$.totalPages").value(2));
        admin.get("/admin/users?page=2").andExpect(jsonPath("$.items[*].email", contains("admin@example.com")));
    }

    @ParameterizedTest
    @CsvSource({
        "USER,       user,       403",
        "USER,       admin,      403",
        "ADMIN,      user,       201",
        "ADMIN,      admin,      403",
        "ADMIN,      superadmin, 400",
        "SUPERADMIN, user,       201",
        "SUPERADMIN, admin,      201",
        "SUPERADMIN, superadmin, 400"
    })
    void accountsAreCreatedOnlyByAHigherRole(Role mine, String role, int expected) throws Exception {
        ApiClient client = signedIn("me@example.com", mine);
        client.post("/admin/users", newUser("eve@example.com", "battery staple", role)).andExpect(status().is(expected));
        ResultActions login = login("eve@example.com", "battery staple");
        if (expected == 201) {
            login.andExpect(status().isOk()).andExpect(jsonPath("$.role").value(role));
        } else {
            login.andExpect(status().isUnauthorized());
        }
    }

    @ParameterizedTest
    @CsvSource({
        "USER,       USER,       false",
        "USER,       ADMIN,      false",
        "USER,       SUPERADMIN, false",
        "ADMIN,      USER,       true",
        "ADMIN,      ADMIN,      false",
        "ADMIN,      SUPERADMIN, false",
        "SUPERADMIN, USER,       true",
        "SUPERADMIN, ADMIN,      true",
        "SUPERADMIN, SUPERADMIN, false"
    })
    void accountsAreManagedOnlyByAHigherRole(Role mine, Role other, boolean allowed) throws Exception {
        ApiClient client = signedIn("me@example.com", mine);
        signedIn("eve@example.com", other);
        String eve = "/admin/users/" + id("eve@example.com");

        client.patch(eve, "{\"firstName\":\"Eva\"}").andExpect(status().is(allowed ? 200 : 403));
        client.put(eve + "/password", "{\"password\":\"battery staple\"}").andExpect(status().is(allowed ? 204 : 403));
        assertThat(jdbc.queryForObject("select first_name from users where email = 'eve@example.com'", String.class))
                .isEqualTo(allowed ? "Eva" : "Ada");
        login("eve@example.com", allowed ? "battery staple" : "correct horse").andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value(other.name().toLowerCase(Locale.ROOT)));

        client.delete(eve).andExpect(status().is(allowed ? 204 : 403));
        assertThat(jdbc.queryForObject("select count(*) from users", Integer.class)).isEqualTo(allowed ? 1 : 2);
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"ADMIN", "SUPERADMIN"})
    void nobodyManagesTheirOwnAccountFromHere(Role role) throws Exception {
        ApiClient client = signedIn("me@example.com", role);
        String me = "/admin/users/" + id("me@example.com");
        client.patch(me, "{\"firstName\":\"Eva\"}").andExpect(status().isForbidden());
        client.put(me + "/password", "{\"password\":\"battery staple\"}").andExpect(status().isForbidden());
        client.delete(me).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
        client.get("/me").andExpect(status().isOk()).andExpect(jsonPath("$.firstName").value("Ada"));
    }

    @Test
    void anAccountThatIsNotThereGives404() throws Exception {
        ApiClient admin = admin();
        String nobody = "/admin/users/" + UUID.randomUUID();
        admin.patch(nobody, "{\"firstName\":\"Eva\"}").andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        admin.put(nobody + "/password", "{\"password\":\"battery staple\"}").andExpect(status().isNotFound());
        admin.delete(nobody).andExpect(status().isNotFound());
        admin.delete("/admin/users/1").andExpect(status().isBadRequest());
    }

    @Test
    void aNewAccountIsARegularItalianUserUnlessSaidOtherwise() throws Exception {
        ApiClient admin = admin();
        admin.post("/admin/users", """
                {"email":"Eve@Example.com","password":"battery staple","firstName":" Eve ","lastName":"Bianchi"}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(id("eve@example.com")))
                .andExpect(jsonPath("$.email").value("eve@example.com"))
                .andExpect(jsonPath("$.firstName").value("Eve"))
                .andExpect(jsonPath("$.preferredLocale").value("it"))
                .andExpect(jsonPath("$.role").value("user"))
                .andExpect(content().string(not(containsString("bcrypt"))));
        admin.post("/admin/users", """
                {"email":"bob@example.com","password":"battery staple","firstName":"Bob","lastName":"Bianchi",
                 "preferredLocale":"en"}""")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.preferredLocale").value("en"));
        // The administrator is still the one who is signed in
        admin.get("/me").andExpect(jsonPath("$.email").value("admin@example.com"));
    }

    @ParameterizedTest
    @CsvSource({
        "eve,             battery staple, Eve,  email,     Email",
        "eve@example.com, short,          Eve,  password,  Size",
        "eve@example.com, battery staple, ' ',  firstName, NotBlank"
    })
    void aNewAccountIsValidated(String email, String password, String name, String field, String rule)
            throws Exception {
        admin().post("/admin/users", """
                {"email":"%s","password":"%s","firstName":"%s","lastName":"Bianchi"}""".formatted(email, password, name))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value(field))
                .andExpect(jsonPath("$.errors[0].rule").value(rule));
    }

    @ParameterizedTest
    @ValueSource(strings = {"role", "preferredLocale"})
    void anExplicitNullIsNotAValue(String field) throws Exception {
        admin().post("/admin/users", """
                {"email":"eve@example.com","password":"battery staple","firstName":"Eve","lastName":"Bianchi",
                 "%s":null}""".formatted(field)).andExpect(status().isBadRequest());
    }

    @Test
    void passwordLimitCountsBytes() throws Exception {
        ApiClient admin = admin();
        admin.post("/admin/users", newUser("eve@example.com", "è".repeat(37), "user"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("password"))
                .andExpect(jsonPath("$.errors[0].rule").value("Size"));
        admin.post("/admin/users", newUser("eve@example.com", "è".repeat(36), "user"))
                .andExpect(status().isCreated());
        for (String invalid : List.of("short", "è".repeat(37))) {
            admin.put("/admin/users/" + id("eve@example.com") + "/password", "{\"password\":\"" + invalid + "\"}")
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].field").value("password"))
                    .andExpect(jsonPath("$.errors[0].rule").value("Size"));
        }
        login("eve@example.com", "è".repeat(36)).andExpect(status().isOk());
    }

    @Test
    void anEmailBelongsToOneAccount() throws Exception {
        ApiClient admin = admin();
        new ApiClient(mvc).signedUp("eve@example.com");
        admin.post("/admin/users", newUser("EVE@example.com", "battery staple", "user"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
        login("eve@example.com", "correct horse").andExpect(status().isOk());
    }

    @RepeatedTest(5)
    void simultaneousCreationsMakeOneAccount() throws Exception {
        Cookie access = admin().cookie(CurrentUser.ACCESS_COOKIE);
        Callable<Integer> create = () -> new ApiClient(mvc).withCookie(access)
                .post("/admin/users", newUser("eve@example.com", "battery staple", "user"))
                .andReturn().getResponse().getStatus();
        try (var pool = Executors.newFixedThreadPool(4)) {
            List<Integer> statuses = new ArrayList<>();
            for (var result : pool.invokeAll(List.of(create, create, create, create))) {
                statuses.add(result.get());
            }
            assertThat(statuses).containsExactlyInAnyOrder(201, 409, 409, 409);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"firstName\":\"  \"}", "{\"lastName\":\"\"}"})
    void anEmptyChangeIsRejected(String body) throws Exception {
        ApiClient admin = admin();
        new ApiClient(mvc).signedUp("eve@example.com");
        admin.patch("/admin/users/" + id("eve@example.com"), body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    }

    @Test
    void renamingChangesOnlyTheFieldsSent() throws Exception {
        ApiClient admin = admin();
        ApiClient eve = new ApiClient(mvc).signedUp("eve@example.com");
        admin.patch("/admin/users/" + id("eve@example.com"), """
                {"lastName":" Bianchi ","email":"other@example.com","role":"admin"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Ada")).andExpect(jsonPath("$.lastName").value("Bianchi"));
        eve.get("/me").andExpect(jsonPath("$.lastName").value("Bianchi"))
                .andExpect(jsonPath("$.email").value("eve@example.com")).andExpect(jsonPath("$.role").value("user"));
    }

    @Test
    void aNewPasswordClosesEverySessionOfThatUserOnly() throws Exception {
        ApiClient admin = admin();
        ApiClient eve = new ApiClient(mvc).signedUp("eve@example.com");
        ApiClient bob = new ApiClient(mvc).signedUp("bob@example.com");

        admin.put("/admin/users/" + id("eve@example.com") + "/password", "{\"password\":\"battery staple\"}")
                .andExpect(status().isNoContent());

        eve.get("/me").andExpect(status().isUnauthorized());
        eve.post("/auth/refresh", null).andExpect(status().isUnauthorized());
        login("eve@example.com", "correct horse").andExpect(status().isUnauthorized());
        login("eve@example.com", "battery staple").andExpect(status().isOk());
        bob.get("/me").andExpect(status().isOk());
        admin.get("/me").andExpect(status().isOk());
    }

    @Test
    void deletingAnAccountLeavesNothingOfItBehind() throws Exception {
        TmdbStub.title("movie", 1, "Movie");
        ApiClient admin = admin();
        ApiClient eve = new ApiClient(mvc).signedUp("eve@example.com");
        eve.put("/me/favorites/movie/1", null).andExpect(status().isNoContent());
        eve.put("/me/progress/movie/1", "{\"positionSeconds\":1,\"durationSeconds\":9}")
                .andExpect(status().isNoContent());
        jdbc.update("delete from old_users");
        jdbc.update("""
                insert into old_users (email, password_hash, first_name, last_name, preferred_locale, created_at,
                    updated_at) values ('eve@example.com', 'x', 'A', 'B', 'IT', now(6), now(6))""");

        admin.delete("/admin/users/" + id("eve@example.com")).andExpect(status().isNoContent());

        eve.get("/me").andExpect(status().isUnauthorized());
        login("eve@example.com", "correct horse").andExpect(status().isUnauthorized());
        for (String table : List.of("library_entries", "watch_progress", "continue_watching", "old_users")) {
            assertThat(jdbc.queryForObject("select count(*) from " + table, Integer.class)).as(table).isZero();
        }
        admin.get("/admin/users").andExpect(jsonPath("$.items[*].email", contains("admin@example.com")));
    }

    private ApiClient admin() throws Exception {
        return signedIn("admin@example.com", Role.ADMIN);
    }

    private ApiClient signedIn(String email, Role role) throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp(email);
        jdbc.update("update users set role = ? where email = ?", role.name(), email);
        return client;
    }

    private ResultActions login(String email, String password) throws Exception {
        return new ApiClient(mvc).post("/auth/login",
                "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}");
    }

    private String id(String email) {
        return jdbc.queryForObject("select id from users where email = ?", String.class, email);
    }

    private static String newUser(String email, String password, String role) {
        return """
                {"email":"%s","password":"%s","firstName":"Eve","lastName":"Bianchi","role":"%s"}"""
                .formatted(email, password, role);
    }
}
