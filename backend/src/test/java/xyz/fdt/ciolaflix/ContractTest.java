package xyz.fdt.ciolaflix;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;
import xyz.fdt.ciolaflix.support.TmdbStub;

/** Calls every operation of the contract successfully. ApiClient also validates the response bodies. */
class ContractTest extends IntegrationTest {

    private interface Call {
        ResultActions send(ApiClient client) throws Exception;
    }

    private static final String LIST = """
            {"page":1,"total_pages":1,"total_results":1,"results":[{"id":1,"media_type":"movie","title":"Movie"}]}""";

    /** In order: each call can rely on the effect of the previous ones. */
    private Map<String, Call> calls() {
        Map<String, Call> calls = new LinkedHashMap<>();
        calls.put("getCsrf", c -> c.get("/auth/csrf"));
        calls.put("login", c -> {
            c.signedUp("ada@example.com");
            jdbc.update("update users set role = 'ADMIN'");
            return c.post("/auth/login", """
                    {"email":"ada@example.com","password":"correct horse"}""");
        });
        calls.put("createUser", c -> c.post("/admin/users", """
                {"email":"eve@example.com","password":"correct horse","firstName":"Eve","lastName":"Bianchi"}"""));
        calls.put("getUsers", c -> c.get("/admin/users"));
        calls.put("updateUser", c -> c.patch("/admin/users/" + eve(), "{\"firstName\":\"Eva\"}"));
        calls.put("setUserPassword", c -> c.put("/admin/users/" + eve() + "/password", """
                {"password":"battery staple"}"""));
        calls.put("deleteUser", c -> c.delete("/admin/users/" + eve()));
        calls.put("refreshSession", c -> c.post("/auth/refresh", null));
        calls.put("getMe", c -> c.get("/me"));
        calls.put("updateMe", c -> c.patch("/me", "{\"preferredLocale\":\"en\"}"));
        calls.put("getTrending", c -> c.get("/catalog/trending"));
        calls.put("getCollection", c -> c.get("/catalog/collections/popular?mediaType=movie"));
        calls.put("getGenres", c -> c.get("/catalog/genres?mediaType=movie"));
        calls.put("discover", c -> c.get("/catalog/discover?mediaType=movie&genreId=1"));
        calls.put("searchCatalog", c -> c.get("/catalog/search?q=movie"));
        calls.put("getMovie", c -> c.get("/catalog/movies/1"));
        calls.put("getTvShow", c -> c.get("/catalog/tv/1"));
        calls.put("getSeason", c -> c.get("/catalog/tv/1/seasons/1"));
        calls.put("addFavorite", c -> c.put("/me/favorites/movie/1", null));
        calls.put("getFavorites", c -> c.get("/me/favorites"));
        calls.put("addToWatchlist", c -> c.put("/me/watchlist/tv/1", null));
        calls.put("getWatchlist", c -> c.get("/me/watchlist"));
        calls.put("getLibraryStatus", c -> c.get("/me/library/status"));
        calls.put("saveProgress", c -> c.put("/me/progress/tv/1", """
                {"positionSeconds":1,"durationSeconds":9,"seasonNumber":1,"episodeNumber":1}"""));
        calls.put("getProgress", c -> c.get("/me/progress/tv/1"));
        calls.put("getEpisodesProgress", c -> c.get("/me/progress/tv/1/episodes"));
        calls.put("getProgressList", c -> c.get("/me/progress"));
        calls.put("removeFavorite", c -> c.delete("/me/favorites/movie/1"));
        calls.put("removeFromWatchlist", c -> c.delete("/me/watchlist/tv/1"));
        calls.put("deleteProgress", c -> c.delete("/me/progress/tv/1"));
        calls.put("changePassword", c -> c.put("/me/password", """
                {"currentPassword":"correct horse","newPassword":"battery staple"}"""));
        calls.put("closeOtherSessions", c -> c.delete("/me/sessions/others"));
        calls.put("logout", c -> new ApiClient(mvc).signedUp("bob@example.com").post("/auth/logout", null));
        calls.put("deleteAccount", c -> {
            jdbc.update("update users set role = 'USER'");
            return c.post("/me/deletion", "{\"password\":\"battery staple\"}");
        });
        return calls;
    }

    private String eve() {
        return jdbc.queryForObject("select id from users where email = 'eve@example.com'", String.class);
    }

    @Test
    void everyOperationOfTheContractSucceeds() throws Exception {
        for (String path : List.of("/trending/all/week", "/movie/popular", "/discover/movie", "/search/multi")) {
            TmdbStub.json(path, "it-IT", LIST);
        }
        TmdbStub.json("/genre/movie/list", "it-IT", "{\"genres\":[{\"id\":1,\"name\":\"Azione\"}]}");
        TmdbStub.title("movie", 1, "Movie");
        TmdbStub.title("tv", 1, "Show");
        TmdbStub.json("/tv/1/season/1", "it-IT", """
                {"season_number":1,"name":"First","episodes":[{"season_number":1,"episode_number":1,"name":"One"}]}""");

        ApiClient client = new ApiClient(mvc);
        for (Map.Entry<String, Call> call : calls().entrySet()) {
            assertThat(call.getValue().send(client).andReturn().getResponse().getStatus()).as(call.getKey())
                    .isBetween(200, 204);
        }
    }

    @Test
    void noOperationIsLeftOut() throws Exception {
        var ids = Pattern.compile("operationId: (\\w+)").matcher(Files.readString(Path.of("../contracts/openapi.yaml")));
        List<String> declared = new ArrayList<>();
        while (ids.find()) {
            declared.add(ids.group(1));
        }
        assertThat(calls().keySet()).containsExactlyInAnyOrderElementsOf(declared);
    }
}
