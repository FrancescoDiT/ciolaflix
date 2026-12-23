package xyz.fdt.ciolaflix.library;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.auth.User;
import xyz.fdt.ciolaflix.auth.UserRepository;
import xyz.fdt.ciolaflix.support.IntegrationTest;

class PersistenceTest extends IntegrationTest {

    private static final Instant NOW = Instant.parse("2026-01-02T03:04:05.123456Z");

    @Autowired
    MediaRepository media;
    @Autowired
    LibraryEntryRepository entries;
    @Autowired
    WatchProgressRepository progress;
    @Autowired
    UserRepository users;

    @Test
    void movieAndShowWithTheSameTmdbIdAreDistinct() {
        Media movie = media.save(new Media(MediaType.MOVIE, 550L));
        Media show = media.save(new Media(MediaType.TV, 550L));

        assertThat(media.findByMediaTypeAndTmdbId(MediaType.MOVIE, 550L).orElseThrow().getId())
                .isEqualTo(movie.getId());
        assertThat(media.findByMediaTypeAndTmdbId(MediaType.TV, 550L).orElseThrow().getId()).isEqualTo(show.getId());
        assertThatThrownBy(() -> media.save(new Media(MediaType.MOVIE, 550L)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void duplicateLibraryEntryViolatesTheConstraint() {
        Long userId = newUser();
        Long mediaId = media.save(new Media(MediaType.MOVIE, 1L)).getId();
        String insert = "insert into library_entries (user_id, list_type, media_id, created_at) values (?, ?, ?, now(6))";
        jdbc.update(insert, userId, "FAVORITE", mediaId);
        jdbc.update(insert, userId, "WATCHLIST", mediaId);

        assertThatThrownBy(() -> jdbc.update(insert, userId, "FAVORITE", mediaId))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void listsAreOrderedByMostRecent() {
        Long userId = newUser();
        for (long tmdbId = 1; tmdbId <= 3; tmdbId++) {
            Long mediaId = media.save(new Media(MediaType.MOVIE, tmdbId)).getId();
            entries.save(new LibraryEntry(userId, ListType.FAVORITE, mediaId, NOW.plusSeconds(tmdbId)));
        }

        var page = entries.findMedia(userId, ListType.FAVORITE, PageRequest.of(0, 2));

        assertThat(page.getTotalElements()).isEqualTo(3);
        assertThat(page.getContent()).extracting(Media::getTmdbId).containsExactly(3L, 2L);
        assertThat(entries.findMedia(userId, ListType.WATCHLIST, PageRequest.of(0, 2))).isEmpty();
    }

    @Test
    void datesAreStoredInUtcAndUserDeletionCascades() {
        Long userId = newUser();
        Long mediaId = media.save(new Media(MediaType.TV, 1L)).getId();
        progress.save(new WatchProgress(userId, mediaId, 10, 100, 1, 2, NOW));

        assertThat(progress.findById(new WatchProgress.Key(userId, mediaId)).orElseThrow().getUpdatedAt())
                .isEqualTo(NOW);
        assertThat(jdbc.queryForObject("select date_format(updated_at, '%Y-%m-%d %H:%i:%s') from watch_progress",
                String.class)).isEqualTo("2026-01-02 03:04:05");

        users.deleteById(userId);
        assertThat(progress.count()).isZero();
    }

    private Long newUser() {
        return users.save(new User(" Mario@Example.com ", "hash", "Mario", "Rossi", Locale.IT)).getId();
    }
}
