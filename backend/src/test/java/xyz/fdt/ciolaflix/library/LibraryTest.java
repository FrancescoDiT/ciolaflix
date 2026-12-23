package xyz.fdt.ciolaflix.library;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManagerFactory;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import xyz.fdt.ciolaflix.shared.CurrentUser;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;
import xyz.fdt.ciolaflix.support.TmdbStub;

class LibraryTest extends IntegrationTest {

    @Autowired
    EntityManagerFactory entityManagers;

    ApiClient ada;

    @BeforeEach
    void signUp() throws Exception {
        ada = new ApiClient(mvc).signedUp("ada@example.com");
        TmdbStub.title("movie", 550, "Movie");
        TmdbStub.title("tv", 550, "Show");
    }

    @ParameterizedTest
    @ValueSource(strings = {"favorites", "watchlist"})
    void addAndRemoveAreIdempotentAndKeepMoviesAndShowsApart(String list) throws Exception {
        for (int i = 0; i < 2; i++) {
            ada.put("/me/" + list + "/movie/550", null).andExpect(status().isNoContent());
        }
        ada.put("/me/" + list + "/tv/550", null).andExpect(status().isNoContent());
        ada.get("/me/" + list + "?locale=en").andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].title", contains("Show", "Movie")))
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.totalPages").value(1));

        TmdbStub.down();
        for (int i = 0; i < 2; i++) {
            ada.delete("/me/" + list + "/movie/550").andExpect(status().isNoContent());
        }
        ada.get("/me/library/status").andExpect(status().isOk())
                .andExpect(jsonPath("$." + list, hasSize(1)))
                .andExpect(jsonPath("$." + list + "[0].mediaType").value("tv"))
                .andExpect(jsonPath("$." + (list.equals("favorites") ? "watchlist" : "favorites"), hasSize(0)));
    }

    @RepeatedTest(10)
    void simultaneousAddsCreateOneEntry() throws Exception {
        List<Integer> statuses = inParallel(10, client ->
                client.put("/me/favorites/movie/550", null).andReturn().getResponse().getStatus());

        assertThat(statuses).containsOnly(204);
        assertThat(jdbc.queryForObject("select count(*) from library_entries", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class)).isEqualTo(1);
    }

    @Test
    void unknownTitlesAndOutages() throws Exception {
        ada.put("/me/favorites/movie/404", null).andExpect(status().isNotFound());
        ada.put("/me/favorites/movie/0", null).andExpect(status().isBadRequest());
        ada.put("/me/favorites/person/1", null).andExpect(status().isBadRequest());
        ada.put("/me/favorites/movie/550", null).andExpect(status().isNoContent());
        TmdbStub.down();
        ada.put("/me/favorites/movie/7", null).andExpect(status().isBadGateway());
        ada.put("/me/watchlist/movie/550", null).andExpect(status().isNoContent());
        ada.get("/me/favorites?locale=en").andExpect(status().isBadGateway());
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class)).isEqualTo(1);
    }

    @Test
    void listsOmitTitlesTmdbNoLongerKnows() throws Exception {
        ada.put("/me/favorites/movie/550", null);
        jdbc.update("insert into media (media_type, tmdb_id) values ('MOVIE', 9)");
        jdbc.update("""
                insert into library_entries select user_id, list_type, (select id from media where tmdb_id = 9), now(6)
                from library_entries""");
        ada.get("/me/favorites").andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.totalItems").value(2));
    }

    @Test
    void listsHaveTwentyItemsPerPageAndAFixedNumberOfQueries() throws Exception {
        for (int id = 1; id <= 21; id++) {
            TmdbStub.title("movie", id, "Movie " + id);
            ada.put("/me/favorites/movie/" + id, null).andExpect(status().isNoContent());
            ada.put("/me/progress/movie/" + id, "{\"positionSeconds\":1,\"durationSeconds\":100}")
                    .andExpect(status().isNoContent());
        }
        ada.get("/me/favorites?page=2").andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].title").value("Movie 1"))
                .andExpect(jsonPath("$.totalPages").value(2));
        ada.get("/me/favorites?page=3").andExpect(status().isOk()).andExpect(jsonPath("$.items", hasSize(0)));

        assertThat(queries("/me/favorites")).isEqualTo(2);
        assertThat(queries("/me/progress")).isEqualTo(2);
        assertThat(queries("/me/library/status")).isEqualTo(1);
    }

    @Test
    void usersOnlySeeAndChangeTheirOwnData() throws Exception {
        ApiClient bob = new ApiClient(mvc).signedUp("bob@example.com");
        ada.put("/me/favorites/movie/550", null);
        ada.put("/me/progress/movie/550", "{\"positionSeconds\":10,\"durationSeconds\":100}");

        bob.get("/me/favorites").andExpect(jsonPath("$.items", hasSize(0)));
        bob.get("/me/library/status").andExpect(jsonPath("$.favorites", hasSize(0)));
        bob.get("/me/progress").andExpect(jsonPath("$.items", hasSize(0)));
        bob.get("/me/progress/movie/550").andExpect(status().isNotFound());
        bob.delete("/me/favorites/movie/550").andExpect(status().isNoContent());
        bob.delete("/me/progress/movie/550").andExpect(status().isNoContent());

        ada.get("/me/favorites").andExpect(jsonPath("$.items", hasSize(1)));
        ada.get("/me/progress/movie/550").andExpect(status().isOk());
        new ApiClient(mvc).get("/me/favorites").andExpect(status().isUnauthorized());
    }

    @Test
    void progressKeepsTheLastWriteAndDistinguishesMoviesFromShows() throws Exception {
        ada.put("/me/progress/movie/550", "{\"positionSeconds\":10,\"durationSeconds\":100}")
                .andExpect(status().isNoContent());
        ada.put("/me/progress/tv/550", """
                {"positionSeconds":5,"durationSeconds":50,"seasonNumber":1,"episodeNumber":1}""")
                .andExpect(status().isNoContent());
        ada.put("/me/progress/tv/550", """
                {"positionSeconds":7,"durationSeconds":60,"seasonNumber":0,"episodeNumber":2}""")
                .andExpect(status().isNoContent());

        ada.get("/me/progress/tv/550").andExpect(jsonPath("$.positionSeconds").value(7))
                .andExpect(jsonPath("$.durationSeconds").value(60))
                .andExpect(jsonPath("$.seasonNumber").value(0))
                .andExpect(jsonPath("$.episodeNumber").value(2));
        ada.get("/me/progress/movie/550").andExpect(jsonPath("$.seasonNumber").value(nullValue()));
        ada.get("/me/progress").andExpect(jsonPath("$.items[*].media.title", contains("Show", "Movie")));

        ada.delete("/me/progress/tv/550").andExpect(status().isNoContent());
        ada.get("/me/progress").andExpect(jsonPath("$.items[*].media.title", contains("Movie")));
    }

    @Test
    void finishedTitlesLeaveTheListAndThePositionIsCapped() throws Exception {
        ada.put("/me/progress/movie/550", "{\"positionSeconds\":95,\"durationSeconds\":100}");
        ada.get("/me/progress").andExpect(jsonPath("$.items", hasSize(1)));
        ada.put("/me/progress/movie/550", "{\"positionSeconds\":2147483647,\"durationSeconds\":100}")
                .andExpect(status().isNoContent());
        ada.get("/me/progress").andExpect(jsonPath("$.items", hasSize(0)));
        ada.get("/me/progress/movie/550").andExpect(jsonPath("$.positionSeconds").value(100));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "movie | {\"positionSeconds\":1,\"durationSeconds\":9,\"seasonNumber\":1,\"episodeNumber\":1} | INVALID_EPISODE",
        "tv    | {\"positionSeconds\":1,\"durationSeconds\":9}                                        | INVALID_EPISODE",
        "tv    | {\"positionSeconds\":1,\"durationSeconds\":9,\"seasonNumber\":1}                     | INVALID_EPISODE",
        "movie | {\"positionSeconds\":-1,\"durationSeconds\":9}                                       | VALIDATION_FAILED",
        "movie | {\"positionSeconds\":1,\"durationSeconds\":0}                                        | VALIDATION_FAILED"
    })
    void invalidProgress(String type, String body, String code) throws Exception {
        ada.put("/me/progress/" + type + "/550", body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(code));
    }

    private long queries(String path) throws Exception {
        Statistics statistics = entityManagers.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        try {
            statistics.clear();
            ada.get(path).andExpect(status().isOk());
            return statistics.getPrepareStatementCount();
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    private interface Action {
        int run(ApiClient client) throws Exception;
    }

    private List<Integer> inParallel(int count, Action action) throws Exception {
        CyclicBarrier start = new CyclicBarrier(count);
        List<Callable<Integer>> tasks = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            ApiClient client = new ApiClient(mvc).withCookie(ada.cookie(CurrentUser.ACCESS_COOKIE))
                    .withCookie(ada.cookie("XSRF-TOKEN"));
            tasks.add(() -> {
                start.await();
                return action.run(client);
            });
        }
        try (var executor = Executors.newFixedThreadPool(count)) {
            List<Integer> results = new ArrayList<>();
            for (var future : executor.invokeAll(tasks)) {
                results.add(future.get());
            }
            return results;
        }
    }
}
