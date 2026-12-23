package xyz.fdt.ciolaflix.playback;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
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

    ApiClient client;

    @BeforeEach
    void newClient() {
        client = new ApiClient(mvc);
    }

    @Test
    void onlyTheFilesInTheManifestCanBePlayed() throws Exception {
        client.get("/playback/movie/1").andExpect(status().isOk())
                .andExpect(jsonPath("$.kind").value("mp4"))
                .andExpect(jsonPath("$.url").value("/media/movie.mp4"));
        client.get("/playback/tv/1?seasonNumber=1&episodeNumber=2").andExpect(jsonPath("$.kind").value("hls"));
        for (String other : List.of("movie/2", "tv/1", "tv/1?seasonNumber=1&episodeNumber=3")) {
            client.get("/playback/" + other).andExpect(status().isOk())
                    .andExpect(jsonPath("$.kind").value("none")).andExpect(jsonPath("$.url").value(nullValue()));
        }
        assertThat(TmdbStub.requests()).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"movie/1?seasonNumber=1&episodeNumber=1", "tv/1?seasonNumber=1", "tv/1?episodeNumber=1"})
    void invalidEpisode(String path) throws Exception {
        client.get("/playback/" + path).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_EPISODE"));
    }
}
