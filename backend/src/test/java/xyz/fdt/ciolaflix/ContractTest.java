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

/** Chiama con successo ogni operazione del contratto. ApiClient convalida anche il corpo delle risposte. */
class ContractTest extends IntegrationTest {

    private interface Call {
        ResultActions send(ApiClient client) throws Exception;
    }

    private static final String LIST = """
            {"page":1,"total_pages":1,"total_results":1,"results":[{"id":1,"media_type":"movie","title":"Film"}]}""";

    /** In ordine: ogni chiamata può contare sull'effetto delle precedenti. */
    private Map<String, Call> calls() {
        Map<String, Call> calls = new LinkedHashMap<>();
        calls.put("getCsrf", c -> c.get("/auth/csrf"));
        calls.put("signup", c -> c.post("/auth/signup", """
                {"email":"ada@example.com","password":"correct horse","firstName":"Ada","lastName":"Rossi"}"""));
        calls.put("login", c -> {
            jdbc.update("update users set role = 'ADMIN'");
            return c.post("/auth/login", """
                    {"email":"ada@example.com","password":"correct horse"}""");
        });
        calls.put("getUsers", c -> c.get("/admin/users"));
        calls.put("refreshSession", c -> c.post("/auth/refresh", null));
        calls.put("getMe", c -> c.get("/me"));
        calls.put("updateMe", c -> c.patch("/me", "{\"preferredLocale\":\"en\"}"));
        calls.put("getTrending", c -> c.get("/catalog/trending"));
        calls.put("getCollection", c -> c.get("/catalog/collections/popular?mediaType=movie"));
        calls.put("getGenres", c -> c.get("/catalog/genres?mediaType=movie"));
        calls.put("discover", c -> c.get("/catalog/discover?mediaType=movie&genreId=1"));
        calls.put("searchCatalog", c -> c.get("/catalog/search?q=film"));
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
        calls.put("getProgressList", c -> c.get("/me/progress"));
        calls.put("removeFavorite", c -> c.delete("/me/favorites/movie/1"));
        calls.put("removeFromWatchlist", c -> c.delete("/me/watchlist/tv/1"));
        calls.put("deleteProgress", c -> c.delete("/me/progress/tv/1"));
        calls.put("getPlayback", c -> c.get("/playback/movie/1"));
        calls.put("logout", c -> c.post("/auth/logout", null));
        return calls;
    }

    @Test
    void everyOperationOfTheContractSucceeds() throws Exception {
        for (String path : List.of("/trending/all/week", "/movie/popular", "/discover/movie", "/search/multi")) {
            TmdbStub.json(path, "it-IT", LIST);
        }
        TmdbStub.json("/genre/movie/list", "it-IT", "{\"genres\":[{\"id\":1,\"name\":\"Azione\"}]}");
        TmdbStub.title("movie", 1, "Film");
        TmdbStub.title("tv", 1, "Serie");
        TmdbStub.json("/tv/1/season/1", "it-IT", """
                {"season_number":1,"name":"Prima","episodes":[{"season_number":1,"episode_number":1,"name":"Uno"}]}""");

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
