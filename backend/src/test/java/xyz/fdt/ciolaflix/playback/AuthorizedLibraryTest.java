package xyz.fdt.ciolaflix.playback;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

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
        "mediaType: movie, tmdbId: 1, format: embed, url: /a, rights: r                       | 'format' must be",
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

    private void assertStartupFails(String yaml, String message) throws IOException {
        start(Files.writeString(directory.resolve("playback.yaml"), yaml).toString(), message);
    }

    private static void start(String manifest, String expectedError) {
        new ApplicationContextRunner().withUserConfiguration(AuthorizedLibrary.class)
                .withPropertyValues("ciolaflix.playback.manifest=" + manifest)
                .run(context -> {
                    if (expectedError == null) {
                        assertThat(context).hasNotFailed();
                    } else {
                        assertThat(context.getStartupFailure()).hasStackTraceContaining(expectedError);
                    }
                });
    }
}
