package xyz.fdt.ciolaflix.library;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.SaveProgressRequest;
import xyz.fdt.ciolaflix.auth.UserRepository;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;
import xyz.fdt.ciolaflix.support.TmdbStub;

/** What is offered in "continue watching". The show has specials, two seasons and an episode due tomorrow. */
class ProgressTest extends IntegrationTest {

    private static final String PAST = "2020-01-01";
    private static final String SEASONS = """
            "seasons":[{"season_number":2},{"season_number":0},{"season_number":1}]""";

    @Autowired
    ProgressService progress;
    @Autowired
    UserRepository users;

    ApiClient ada;

    @BeforeEach
    void signUp() throws Exception {
        ada = new ApiClient(mvc).signedUp("ada@example.com");
        TmdbStub.title("movie", 550, "Movie");
        TmdbStub.show(550, "Show", SEASONS);
        TmdbStub.season(550, 0, 1, PAST, PAST);
        TmdbStub.season(550, 1, 1, PAST, PAST);
        TmdbStub.season(550, 2, 1, PAST, LocalDate.now(ZoneOffset.UTC).plusDays(1).toString());
    }

    @Test
    void everyEpisodeKeepsItsPosition() throws Exception {
        watch(2, 1, 30);
        watch(1, 1, 96);
        watch(1, 2, 20);

        ada.get("/me/progress/tv/550/episodes").andExpect(status().isOk())
                .andExpect(jsonPath("$[*].seasonNumber", contains(1, 1, 2)))
                .andExpect(jsonPath("$[*].episodeNumber", contains(1, 2, 1)))
                .andExpect(jsonPath("$[*].positionSeconds", contains(96, 20, 30)))
                .andExpect(jsonPath("$[*].status", contains("finished", "watching", "watching")));
        ada.get("/me/progress/tv/551/episodes").andExpect(status().isOk()).andExpect(jsonPath("$", empty()));
    }

    @Test
    void theLastEpisodeWatchedIsResumed() throws Exception {
        watch(1, 2, 20);
        watch(1, 1, 40);
        offers("watching", 1, 1, 40);
        watch(1, 1, 45);
        offers("watching", 1, 1, 45);
    }

    @Test
    void afterAFinishedEpisodeTheNextOneIsOffered() throws Exception {
        watch(1, 1, 94);
        offers("watching", 1, 1, 94);
        watch(1, 1, 95);
        offers("next_up", 1, 2, 0);
        watch(1, 2, 100);
        offers("next_up", 2, 1, 0);
    }

    @Test
    void theNextEpisodeIsResumedIfItWasStartedAndRestartedIfItWasFinished() throws Exception {
        watch(1, 2, 30);
        watch(1, 1, 100);
        offers("watching", 1, 2, 30);
        watch(1, 2, 100);
        watch(1, 1, 100);
        offers("next_up", 1, 2, 0);
    }

    @Test
    void aShowWithNothingNewLeavesTheListUntilAnEpisodeAirs() throws Exception {
        watch(2, 1, 100);
        offersNothing();
        ada.get("/me/progress/tv/550").andExpect(jsonPath("$.status").value("finished"))
                .andExpect(jsonPath("$.episodeNumber").value(1));

        TmdbStub.season(550, 2, 1, PAST, LocalDate.now(ZoneOffset.UTC).toString());
        clearTmdbCache();
        offers("next_up", 2, 2, 0);

        TmdbStub.season(550, 2, 1, PAST, "");
        clearTmdbCache();
        offersNothing();
    }

    @Test
    void seasonsOfAShowTheUserIsUpToDateWithAreNotRead() throws Exception {
        watch(2, 1, 100);
        TmdbStub.show(550, "Show", SEASONS + """
                ,"last_episode_to_air":{"season_number":2,"episode_number":1}""");
        clearTmdbCache();
        int before = TmdbStub.requests("/tv/550/season/2");
        offersNothing();
        assertThat(TmdbStub.requests("/tv/550/season/2")).isEqualTo(before);
    }

    @Test
    void anEpisodeWithoutADateDoesNotHideTheOnesAfterIt() throws Exception {
        TmdbStub.season(550, 1, 1, PAST, "", PAST);
        watch(1, 1, 100);
        offers("next_up", 1, 3, 0);
        TmdbStub.season(550, 1, 1, PAST, "");
        clearTmdbCache();
        offers("next_up", 2, 1, 0);
    }

    @Test
    void episodeNumbersMayContinueFromOneSeasonToTheNext() throws Exception {
        TmdbStub.season(550, 1, 1, PAST, PAST);
        TmdbStub.season(550, 2, 3, PAST, PAST);
        watch(1, 2, 100);
        offers("next_up", 2, 3, 0);
        watch(2, 3, 100);
        offers("next_up", 2, 4, 0);
    }

    @Test
    void afterASpecialTheShowGoesOnFromTheRegularEpisodes() throws Exception {
        watch(0, 1, 100);
        offers("next_up", 1, 1, 0);
        watch(1, 1, 100);
        watch(0, 2, 50);
        offersNothing();
        ada.get("/me/progress/tv/550").andExpect(jsonPath("$.seasonNumber").value(0));
        watch(0, 2, 100);
        offers("next_up", 1, 2, 0);
        String updatedAt = JsonPath.read(ada.get("/me/progress/tv/550").andReturn().getResponse().getContentAsString(),
                "$.updatedAt");
        assertThat(Instant.parse(updatedAt)).isEqualTo(Instant.parse(jdbc.queryForObject("""
                select date_format(updated_at, '%Y-%m-%dT%H:%i:%s.%fZ') from watch_progress
                where season_number = 0 and episode_number = 2""", String.class)));
        watch(1, 2, 60);
        watch(0, 1, 100);
        offers("watching", 1, 2, 60);
    }

    @Test
    void removingTheCardKeepsThePositions() throws Exception {
        watch(1, 1, 40);
        ada.delete("/me/progress/tv/550").andExpect(status().isNoContent());
        ada.get("/me/progress").andExpect(jsonPath("$.items", empty())).andExpect(jsonPath("$.totalItems").value(0));
        ada.get("/me/progress/tv/550").andExpect(status().isOk()).andExpect(jsonPath("$.positionSeconds").value(40));
        watch(1, 1, 41);
        offers("watching", 1, 1, 41);
    }

    @Test
    void moviesLeaveTheListWhenFinishedAndThePositionIsCapped() throws Exception {
        movie(94).andExpect(status().isNoContent());
        ada.get("/me/progress").andExpect(jsonPath("$.items[*].media.title", contains("Movie")))
                .andExpect(jsonPath("$.items[0].progress.status").value("watching"))
                .andExpect(jsonPath("$.items[0].progress.seasonNumber").value(nullValue()))
                .andExpect(jsonPath("$.items[0].progress.episodeNumber").value(nullValue()));
        movie(95).andExpect(status().isNoContent());
        ada.get("/me/progress").andExpect(jsonPath("$.items", empty()));
        movie(Integer.MAX_VALUE).andExpect(status().isNoContent());
        ada.get("/me/progress/movie/550").andExpect(jsonPath("$.positionSeconds").value(100))
                .andExpect(jsonPath("$.status").value("finished"));
        movie(3).andExpect(status().isNoContent());
        ada.get("/me/progress").andExpect(jsonPath("$.items[0].progress.positionSeconds").value(3));
    }

    @Test
    void theListStartsFromTheLastTitleWatchedAndCountsOnlyWhatItShows() throws Exception {
        watch(2, 1, 100);
        for (int id = 1; id <= 21; id++) {
            TmdbStub.title("movie", id, "Movie " + id);
            ada.put("/me/progress/movie/" + id, "{\"positionSeconds\":1,\"durationSeconds\":100}");
        }
        ada.get("/me/progress").andExpect(jsonPath("$.items.length()").value(20))
                .andExpect(jsonPath("$.items[0].media.title").value("Movie 21"))
                .andExpect(jsonPath("$.totalItems").value(21)).andExpect(jsonPath("$.totalPages").value(2));
        ada.get("/me/progress?page=2").andExpect(jsonPath("$.items[*].media.title", contains("Movie 1")));
        ada.get("/me/progress?page=3").andExpect(status().isOk()).andExpect(jsonPath("$.items", empty()));
    }

    @Test
    void onlyTheHundredTitlesWatchedLastAreConsidered() throws Exception {
        jdbc.update("insert into titles select 'MOVIE', seq from seq_1_to_101");
        jdbc.update("""
                insert into watch_progress
                select id, 'MOVIE', seq, 0, 0, 1, 100, utc_timestamp(6) from users, seq_1_to_101""");
        jdbc.update("insert into continue_watching select id, 'MOVIE', seq, 0, 0 from users, seq_1_to_101");
        ada.get("/me/progress").andExpect(jsonPath("$.totalItems").value(100));
    }

    @Test
    void unknownEpisodesAreRefusedButAnOutageDoesNotLoseThePosition() throws Exception {
        save(1, 9, 10).andExpect(status().isNotFound());
        save(9, 1, 10).andExpect(status().isNotFound());
        watch(1, 1, 10);
        TmdbStub.down();
        clearTmdbCache();
        watch(1, 1, 20);
        watch(1, 2, 30);
        assertThat(jdbc.queryForList("select position_seconds from watch_progress order by episode_number",
                Integer.class)).containsExactly(20, 30);
        ada.get("/me/progress/tv/550").andExpect(status().isOk()).andExpect(jsonPath("$.positionSeconds").value(30));
        watch(1, 1, 100);
        ada.get("/me/progress/tv/550").andExpect(status().isBadGateway());
    }

    @Test
    void savesAreLimitedPerUser() throws Exception {
        for (int i = 0; i < 60; i++) {
            movie(i).andExpect(status().isNoContent());
        }
        movie(61).andExpect(status().isTooManyRequests());
        ada.get("/me/progress").andExpect(status().isOk());
    }

    @RepeatedTest(5)
    void simultaneousSavesAndRemovalsAllSucceed() throws Exception {
        var userId = users.findByEmail("ada@example.com").orElseThrow().getId();
        List<Callable<Void>> actions = java.util.stream.IntStream.range(0, 40).<Callable<Void>>mapToObj(i -> () -> {
            if (i % 5 == 0) {
                progress.remove(userId, MediaType.TV, 550);
            } else {
                progress.save(userId, MediaType.TV, 550, new SaveProgressRequest(i, 100).seasonNumber(1 + i % 2)
                        .episodeNumber(1));
            }
            return null;
        }).toList();
        try (var executor = Executors.newFixedThreadPool(8)) {
            for (var result : executor.invokeAll(actions)) {
                result.get();
            }
        }
        assertThat(jdbc.queryForObject("select count(*) from watch_progress", Integer.class)).isEqualTo(2);
    }

    private ResultActions save(int season, int episode, int seconds) throws Exception {
        return ada.put("/me/progress/tv/550", """
                {"positionSeconds":%d,"durationSeconds":100,"seasonNumber":%d,"episodeNumber":%d}"""
                .formatted(seconds, season, episode));
    }

    private void watch(int season, int episode, int seconds) throws Exception {
        save(season, episode, seconds).andExpect(status().isNoContent());
    }

    private ResultActions movie(int seconds) throws Exception {
        return ada.put("/me/progress/movie/550", "{\"positionSeconds\":" + seconds + ",\"durationSeconds\":100}");
    }

    /** The list and the single title must agree. */
    private void offers(String status, int season, int episode, int seconds) throws Exception {
        ada.get("/me/progress").andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].progress.status").value(status))
                .andExpect(jsonPath("$.items[0].progress.seasonNumber").value(season))
                .andExpect(jsonPath("$.items[0].progress.episodeNumber").value(episode))
                .andExpect(jsonPath("$.items[0].progress.positionSeconds").value(seconds));
        ada.get("/me/progress/tv/550").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(status))
                .andExpect(jsonPath("$.seasonNumber").value(season))
                .andExpect(jsonPath("$.episodeNumber").value(episode))
                .andExpect(jsonPath("$.positionSeconds").value(seconds));
    }

    private void offersNothing() throws Exception {
        ada.get("/me/progress").andExpect(status().isOk()).andExpect(jsonPath("$.items", empty()));
    }
}
