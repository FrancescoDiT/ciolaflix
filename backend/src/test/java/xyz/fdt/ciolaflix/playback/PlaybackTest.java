package xyz.fdt.ciolaflix.playback;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.context.TestPropertySource;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;
import xyz.fdt.ciolaflix.support.TmdbStub;

@TestPropertySource(properties = "PLAYBACK_MANIFEST=src/test/resources/playback.yaml")
class PlaybackTest extends IntegrationTest {

    private static final String VIDEOS = """
            {"id":1,"name":"x","title":"x","videos":{"results":[
              {"key":"teaser","site":"YouTube","type":"Teaser","official":true,"iso_639_1":"it"},
              {"key":"fan","site":"YouTube","type":"Trailer","official":false,"iso_639_1":"it"},
              {"key":"vimeo","site":"Vimeo","type":"Trailer","official":true,"iso_639_1":"it"},
              {"key":"english","site":"YouTube","type":"Trailer","official":true,"iso_639_1":"en"}%s]}}""";
    private static final String ITALIAN = """
            ,{"key":"italian","site":"YouTube","type":"Trailer","official":true,"iso_639_1":"it"}""";

    ApiClient client;

    @BeforeEach
    void newClient() {
        client = new ApiClient(mvc);
    }

    @Test
    void authorizedFilesComeFirstAndDoNotNeedTmdb() throws Exception {
        client.get("/playback/movie/1").andExpect(status().isOk())
                .andExpect(jsonPath("$.kind").value("mp4"))
                .andExpect(jsonPath("$.url").value("/media/movie.mp4"))
                .andExpect(jsonPath("$.youtubeKey").value(nullValue()));
        client.get("/playback/tv/1?seasonNumber=1&episodeNumber=2").andExpect(jsonPath("$.kind").value("hls"));
        assertThat(TmdbStub.requests()).isZero();
    }

    @Test
    void otherEpisodesFallBackToTheTrailer() throws Exception {
        TmdbStub.json("/tv/1", "it-IT", VIDEOS.formatted(""));
        client.get("/playback/tv/1?seasonNumber=1&episodeNumber=3")
                .andExpect(jsonPath("$.kind").value("youtube_trailer"));
        client.get("/playback/tv/1").andExpect(jsonPath("$.kind").value("youtube_trailer"));
    }

    @Test
    void trailersPreferTheRequestedLanguage() throws Exception {
        TmdbStub.json("/movie/2", "it-IT", VIDEOS.formatted(ITALIAN));
        TmdbStub.json("/movie/2", "en-US", VIDEOS.formatted(ITALIAN));
        TmdbStub.json("/movie/3", "it-IT", VIDEOS.formatted(""));
        client.get("/playback/movie/2").andExpect(jsonPath("$.youtubeKey").value("italian"))
                .andExpect(jsonPath("$.url").value(nullValue()));
        client.get("/playback/movie/2?locale=en").andExpect(jsonPath("$.youtubeKey").value("english"));
        client.get("/playback/movie/3").andExpect(jsonPath("$.youtubeKey").value("english"));
    }

    @Test
    void missingSourcesAndTitles() throws Exception {
        TmdbStub.title("movie", 4, "Movie");
        client.get("/playback/movie/4").andExpect(status().isOk()).andExpect(jsonPath("$.kind").value("none"));
        client.get("/playback/movie/404").andExpect(status().isNotFound());
        TmdbStub.down();
        client.get("/playback/movie/5").andExpect(status().isBadGateway());
    }

    @ParameterizedTest
    @ValueSource(strings = {"movie/1?seasonNumber=1&episodeNumber=1", "tv/1?seasonNumber=1", "tv/1?episodeNumber=1"})
    void invalidEpisode(String path) throws Exception {
        client.get("/playback/" + path).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_EPISODE"));
    }
}
