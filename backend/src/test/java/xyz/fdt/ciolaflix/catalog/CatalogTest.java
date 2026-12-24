package xyz.fdt.ciolaflix.catalog;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.github.tomakehurst.wiremock.http.Fault;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;
import xyz.fdt.ciolaflix.support.TmdbStub;

class CatalogTest extends IntegrationTest {

    private static final String MIXED = """
            {"page":1,"total_pages":900,"total_results":18000,"results":[
              {"id":603,"media_type":"movie","title":"Matrix","overview":"o","poster_path":"/p.jpg",
               "backdrop_path":null,"vote_average":8.2,"release_date":"1999-03-31","genre_ids":[28,878]},
              {"id":6384,"media_type":"person","name":"Keanu Reeves"},
              {"id":603,"media_type":"tv","name":"Show","overview":null,"first_air_date":""}]}""";
    private static final String TYPED = """
            {"page":2,"total_pages":3,"total_results":41,"results":[
              {"id":1,"title":"Movie","name":"Show","overview":"o","genre_ids":[1]}]}""";

    @Autowired
    CatalogService catalog;

    ApiClient client;

    @BeforeEach
    void newClient() throws Exception {
        client = new ApiClient(mvc).signedUp("ada@example.com");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/catalog/trending", "/catalog/collections/popular?mediaType=movie",
        "/catalog/genres?mediaType=movie", "/catalog/discover?mediaType=movie&genreId=1", "/catalog/search?q=x",
        "/catalog/movies/603", "/catalog/tv/1", "/catalog/tv/1/seasons/1"})
    void nothingIsShownWithoutASession(String path) throws Exception {
        new ApiClient(mvc).get(path).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        assertThat(TmdbStub.requests()).isZero();
    }

    @ParameterizedTest
    @CsvSource({"it, it-IT", "en, en-US"})
    void trendingNormalizesResultsAndDropsPeople(String locale, String language) throws Exception {
        TmdbStub.json("/trending/all/week", language, MIXED);
        client.get("/catalog/trending?locale=" + locale).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].mediaType", contains("movie", "tv")))
                .andExpect(jsonPath("$.items[0].title").value("Matrix"))
                .andExpect(jsonPath("$.items[0].year").value(1999))
                .andExpect(jsonPath("$.items[0].backdropPath").value(nullValue()))
                .andExpect(jsonPath("$.items[1].year").value(nullValue()))
                .andExpect(jsonPath("$.items[1].overview").value(""))
                .andExpect(jsonPath("$.items[1].voteAverage").value(0.0))
                .andExpect(jsonPath("$.totalPages").value(500));
    }

    @ParameterizedTest
    @CsvSource({
        "/catalog/trending?mediaType=tv&page=2,               /trending/tv/week, tv,    Show",
        "/catalog/collections/popular?mediaType=movie&page=2, /movie/popular,    movie, Movie",
        "/catalog/collections/top-rated?mediaType=tv&page=2,  /tv/top_rated,     tv,    Show",
        "/catalog/collections/latest?mediaType=movie&page=2,  /movie/now_playing, movie, Movie",
        "/catalog/collections/latest?mediaType=tv&page=2,     /tv/on_the_air,    tv,    Show",
        "/catalog/discover?mediaType=movie&genreId=28&page=2, /discover/movie,   movie, Movie"
    })
    void listsMapToTheRightTmdbPath(String path, String upstream, String type, String title) throws Exception {
        TmdbStub.json(upstream, "it-IT", TYPED);
        client.get(path).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].mediaType").value(type))
                .andExpect(jsonPath("$.items[0].title").value(title))
                .andExpect(jsonPath("$.page").value(2));
        assertThat(TmdbStub.query(upstream, "page")).isEqualTo("2");
    }

    @Test
    void genresLeaveOutTitlesWithFewVotes() throws Exception {
        TmdbStub.json("/discover/tv", "it-IT", TYPED);
        client.get("/catalog/discover?mediaType=tv&genreId=99").andExpect(status().isOk());
        assertThat(TmdbStub.query("/discover/tv", "with_genres")).isEqualTo("99");
        assertThat(TmdbStub.query("/discover/tv", "vote_count.gte")).isEqualTo("50");
    }

    @ParameterizedTest
    @CsvSource({"it, it-IT, IT", "en, en-US, US"})
    void cinemasAreThoseOfTheCountry(String locale, String language, String region) throws Exception {
        TmdbStub.json("/movie/now_playing", language, TYPED);
        client.get("/catalog/collections/latest?mediaType=movie&locale=" + locale).andExpect(status().isOk());
        assertThat(TmdbStub.query("/movie/now_playing", "region")).isEqualTo(region);
    }

    @Test
    void searchEncodesTheQueryAndDropsPeople() throws Exception {
        TmdbStub.json("/search/multi", "it-IT", MIXED);
        client.get("/catalog/search?q=caf%C3%A9%20%26%20%7Bme%7D%3F").andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2));
        assertThat(TmdbStub.query("/search/multi", "query")).isEqualTo("café & {me}?");
        client.get("/catalog/search?q=%20").andExpect(status().isBadRequest());
        client.get("/catalog/search?q=x&page=501").andExpect(status().isBadRequest());
    }

    @Test
    void genresAreLocalized() throws Exception {
        TmdbStub.json("/genre/movie/list", "it-IT", "{\"genres\":[{\"id\":28,\"name\":\"Azione\"}]}");
        TmdbStub.json("/genre/movie/list", "en-US", "{\"genres\":[{\"id\":28,\"name\":\"Action\"}]}");
        client.get("/catalog/genres?mediaType=movie").andExpect(jsonPath("$[0].name").value("Azione"));
        client.get("/catalog/genres?mediaType=movie&locale=en").andExpect(jsonPath("$[0].name").value("Action"));
    }

    @Test
    void movieDetailUsesOneCallWhenTheItalianPlotExists() throws Exception {
        TmdbStub.json("/movie/603", "it-IT", """
                {"id":603,"title":"Matrix","overview":"plot","runtime":136,"release_date":"1999-03-31",
                 "genres":[{"id":28,"name":"Azione"}],
                 "credits":{"cast":[{"name":"Keanu Reeves","character":"Neo","profile_path":null}],
                            "crew":[{"name":"Lana Wachowski","job":"Director"},{"name":"X","job":"Editor"}]},
                 "similar":{"page":1,"total_pages":1,"total_results":1,"results":[{"id":604,"title":"Reloaded"}]}}""");
        client.get("/catalog/movies/603").andExpect(status().isOk())
                .andExpect(jsonPath("$.media.overview").value("plot"))
                .andExpect(jsonPath("$.media.genreIds[0]").value(28))
                .andExpect(jsonPath("$.runtimeMinutes").value(136))
                .andExpect(jsonPath("$.directors", contains("Lana Wachowski")))
                .andExpect(jsonPath("$.cast[0].character").value("Neo"))
                .andExpect(jsonPath("$.similar[0].mediaType").value("movie"));
        assertThat(TmdbStub.requests()).isEqualTo(1);
    }

    @Test
    void emptyItalianPlotFallsBackToEnglish() throws Exception {
        TmdbStub.json("/tv/1", "it-IT", """
                {"id":1,"name":"Show","overview":"","created_by":[{"id":9,"name":"Writer"}],
                 "number_of_seasons":3,"number_of_episodes":30,
                 "seasons":[{"season_number":0,"name":"Speciali","episode_count":2}]}""");
        client.get("/catalog/tv/1").andExpect(status().isOk()).andExpect(jsonPath("$.media.overview").value(""))
                .andExpect(jsonPath("$.numberOfSeasons").value(3))
                .andExpect(jsonPath("$.numberOfEpisodes").value(30));

        TmdbStub.json("/tv/2", "it-IT", "{\"id\":2,\"name\":\"Show\",\"overview\":\"\"}");
        TmdbStub.json("/tv/2", "en-US", "{\"id\":2,\"name\":\"Show\",\"overview\":\"plot\"}");
        client.get("/catalog/tv/2").andExpect(jsonPath("$.media.overview").value("plot"))
                .andExpect(jsonPath("$.media.title").value("Show"));
    }

    @Test
    void seasonDetail() throws Exception {
        TmdbStub.json("/tv/1/season/1", "it-IT", """
                {"season_number":1,"name":"Season 1","episodes":[
                  {"season_number":1,"episode_number":1,"name":"Pilot","overview":"","runtime":0,
                   "air_date":"2008-01-20"},
                  {"season_number":1,"episode_number":2,"name":"Next","air_date":""}]}""");
        client.get("/catalog/tv/1/seasons/1").andExpect(status().isOk())
                .andExpect(jsonPath("$.episodes[0].title").value("Pilot"))
                .andExpect(jsonPath("$.episodes[0].runtimeMinutes").value(nullValue()))
                .andExpect(jsonPath("$.episodes[0].airDate").value("2008-01-20"))
                .andExpect(jsonPath("$.episodes[1].airDate").value(nullValue()));
        client.get("/catalog/tv/1/seasons/9").andExpect(status().isNotFound());
    }

    @Test
    void responsesAndMissingTitlesAreCachedButFailuresAreNot() throws Exception {
        TmdbStub.title("movie", 1, "Movie");
        for (int i = 0; i < 2; i++) {
            client.get("/catalog/movies/1").andExpect(status().isOk());
            client.get("/catalog/movies/404").andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        }
        assertThat(TmdbStub.requests("/movie/1")).isEqualTo(1);
        assertThat(TmdbStub.requests("/movie/404")).isEqualTo(1);

        TmdbStub.respond("/movie/2", "it-IT", aResponse().withStatus(500));
        client.get("/catalog/movies/2").andExpect(status().isBadGateway());
        assertThat(TmdbStub.requests("/movie/2")).isEqualTo(2);
        TmdbStub.title("movie", 2, "Movie");
        client.get("/catalog/movies/2").andExpect(status().isOk());
    }

    @Test
    void upstreamProblemsBecome502() throws Exception {
        TmdbStub.respond("/movie/1", "it-IT", okJson("{}").withFixedDelay(1500));
        TmdbStub.respond("/movie/2", "it-IT", aResponse().withStatus(401));
        TmdbStub.respond("/movie/3", "it-IT", aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER));
        TmdbStub.respond("/movie/4", "it-IT", okJson("not json"));
        for (int id = 1; id <= 4; id++) {
            client.get("/catalog/movies/" + id).andExpect(status().isBadGateway())
                    .andExpect(jsonPath("$.code").value("UPSTREAM_UNAVAILABLE"));
        }
        assertThat(TmdbStub.requests("/movie/2")).isEqualTo(1);
    }

    @Test
    void summariesSkipUnknownTitlesButReportOutages() {
        TmdbStub.title("movie", 1, "Movie");
        TmdbStub.title("tv", 1, "Show");
        MediaKey movie = new MediaKey(MediaType.MOVIE, 1L);
        MediaKey show = new MediaKey(MediaType.TV, 1L);
        MediaKey unknown = new MediaKey(MediaType.TV, 2L);

        var found = catalog.summaries(List.of(movie, show, unknown), Locale.EN);

        assertThat(found).containsOnlyKeys(movie, show);
        assertThat(found.get(show).getTitle()).isEqualTo("Show");
        TmdbStub.down();
        MediaKey other = new MediaKey(MediaType.MOVIE, 3L);
        assertThatThrownBy(() -> catalog.summaries(List.of(movie, other), Locale.EN)).isInstanceOf(ApiException.class);
    }
}
