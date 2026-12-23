package xyz.fdt.ciolaflix.playback;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import xyz.fdt.ciolaflix.api.model.MediaType;

class AuthorizedLibraryTest {

    private static final String VALID = "mediaType: movie, tmdbId: 1, format: mp4, url: /a.mp4, rights: mia";

    @TempDir
    Path directory;

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
        "mediaType: movie, tmdbId: 1, format: mp4, url: /a.mp4                                | 'rights' is missing",
        "mediaType: movie, tmdbId: 1, format: mp4, url: /a.mp4, rights: ' '                   | 'rights' is missing",
        "mediaType: movie, tmdbId: 1, format: mp4, url: 'http://example.org/a.mp4', rights: r | 'url' must be HTTPS",
        "mediaType: movie, tmdbId: 1, format: mp4, url: //example.org/a.mp4, rights: r        | 'url' must be HTTPS",
        "mediaType: movie, tmdbId: 1, format: mp4, url: a.mp4, rights: r                      | 'url' must be HTTPS",
        "mediaType: movie, tmdbId: 1, format: mp4, rights: r                                  | 'url' must be HTTPS",
        "mediaType: movie, tmdbId: 1, format: avi, url: /a, rights: r                         | 'format' must be",
        "mediaType: movie, tmdbId: 1, season: 1, episode: 1, format: mp4, url: /a, rights: r  | are only for tv",
        "mediaType: tv, tmdbId: 1, season: 1, format: mp4, url: /a, rights: r                 | are required for tv",
        "mediaType: movie, format: mp4, url: /a, rights: r                                    | 'tmdbId' must be",
        "tmdbId: 1, format: mp4, url: /a, rights: r                                           | 'mediaType' is missing",
        "mediaType: person, tmdbId: 1                                                         | is not valid",
        "mediaType: movie, tmdbId: 1, licence: r                                              | is not valid"
    })
    void invalidTitlePreventsStartup(String title, String message) throws IOException {
        assertStartupFails("titles:\n  - { " + title.strip() + " }\n", message);
    }

    @Test
    void duplicatePreventsStartup() throws IOException {
        assertStartupFails("titles:\n  - { " + VALID + " }\n  - { " + VALID + " }\n", "title 2: is a duplicate");
    }

    @Test
    void emptyManifestPreventsStartup() throws IOException {
        assertStartupFails("", "is not valid");
        assertStartupFails("titles:", "'titles' is missing");
    }

    @Test
    void missingFilePreventsStartup() {
        start(directory.resolve("none.yaml").toString(), "cannot be read");
    }

    @Test
    void manifestIsOptionalAndTheExampleIsValid() {
        start("", null);
        start("playback.example.yaml", null);
    }

    @ParameterizedTest
    @CsvSource({
        "'',                     /media/a.mp4,                    /media/a.mp4",
        "media.example.org,      /media/a.mp4,                    https://media.example.org/media/a.mp4",
        "media.example.org:8443, /a/master.m3u8,                  https://media.example.org:8443/a/master.m3u8",
        "media.example.org,      https://other.example.org/a.mp4, https://other.example.org/a.mp4"
    })
    void pathsAreLookedUpOnTheMediaDomain(String domain, String url, String expected) throws IOException {
        Path manifest = Files.writeString(directory.resolve("playback.yaml"),
                "titles:\n  - { mediaType: movie, tmdbId: 1, format: mp4, url: '" + url + "', rights: r }\n");
        var library = new AuthorizedLibrary(manifest.toString(), domain);
        assertThat(library.find(new AuthorizedLibrary.Target(MediaType.MOVIE, 1, null, null)).orElseThrow().getUrl())
                .isEqualTo(expected);
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://media.example.org", "media.example.org/", "media.example.org/films", "a b", "a@b"})
    void aMediaDomainIsOnlyADomain(String domain) {
        assertThatThrownBy(() -> new AuthorizedLibrary("", domain)).hasMessageContaining("MEDIA_DOMAIN");
    }

    private void assertStartupFails(String yaml, String message) throws IOException {
        start(Files.writeString(directory.resolve("playback.yaml"), yaml).toString(), message);
    }

    private static void start(String manifest, String expectedError) {
        new ApplicationContextRunner().withUserConfiguration(AuthorizedLibrary.class)
                .withPropertyValues("ciolaflix.playback.manifest=" + manifest, "ciolaflix.playback.media-domain=")
                .run(context -> {
                    if (expectedError == null) {
                        assertThat(context).hasNotFailed();
                    } else {
                        assertThat(context.getStartupFailure()).hasStackTraceContaining(expectedError);
                    }
                });
    }
}
