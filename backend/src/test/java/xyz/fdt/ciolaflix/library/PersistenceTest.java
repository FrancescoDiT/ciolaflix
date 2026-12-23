package xyz.fdt.ciolaflix.library;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.support.TransactionTemplate;
import xyz.fdt.ciolaflix.auth.Language;
import xyz.fdt.ciolaflix.auth.User;
import xyz.fdt.ciolaflix.auth.UserRepository;
import xyz.fdt.ciolaflix.support.IntegrationTest;

class PersistenceTest extends IntegrationTest {

    private static final Instant NOW = Instant.parse("2026-01-02T03:04:05.123456Z");
    private static final Title.Id MOVIE = new Title.Id(TitleType.MOVIE, 550L);
    private static final Title.Id SHOW = new Title.Id(TitleType.TV, 550L);

    @Autowired
    TitleRepository titles;
    @Autowired
    LibraryEntryRepository entries;
    @Autowired
    WatchProgressRepository progress;
    @Autowired
    ContinueWatchingRepository cards;
    @Autowired
    UserRepository users;
    @Autowired
    TransactionTemplate transactions;

    UUID userId;

    @BeforeEach
    void userAndTitles() {
        userId = users.save(new User(" Mario@Example.com ", "hash", "Mario", "Rossi", Language.IT)).getId();
        titles.addIfAbsent(MOVIE);
        titles.addIfAbsent(SHOW);
    }

    /** What the application never writes must be impossible to write in any other way too. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
        "ck_users_email                | insert into users select uuid_v7(), 'Upper@example.com', 'x', 'A', 'B', 'IT', 'USER', now(6), now(6)",
        "uk_users_email                | insert into users select uuid_v7(), email, 'x', 'A', 'B', 'IT', 'USER', now(6), now(6) from users",
        "ck_users_names                | insert into users select uuid_v7(), 'a@example.com', 'x', ' ', 'B', 'IT', 'USER', now(6), now(6)",
        "preferred_locale              | insert into users select uuid_v7(), 'a@example.com', 'x', 'A', 'B', 'FR', 'USER', now(6), now(6)",
        "role                          | insert into users select uuid_v7(), 'a@example.com', 'x', 'A', 'B', 'IT', 'ROOT', now(6), now(6)",
        "ck_sessions_expiry            | insert into sessions select uuid_v7(), id, false, now(6), now(6) - interval 1 day from users",
        "fk_sessions_owner             | insert into sessions values (uuid_v7(), uuid_v7(), false, now(6), now(6) + interval 1 day)",
        "PRIMARY                       | insert into titles values ('MOVIE', 550)",
        "ck_titles_tmdb_id             | insert into titles values ('MOVIE', 0)",
        "media_type                    | insert into titles values ('PERSON', 1)",
        "fk_library_entries_title      | insert into library_entries select id, 'FAVORITE', 'MOVIE', 1, now(6) from users",
        "list_type                     | insert into library_entries select id, 'SEEN', 'MOVIE', 550, now(6) from users",
        "ck_watch_progress_episode     | insert into watch_progress select id, 'MOVIE', 550, 1, 1, 1, 9, now(6) from users",
        "ck_watch_progress_episode     | insert into watch_progress select id, 'TV', 550, 1, 0, 1, 9, now(6) from users",
        "ck_watch_progress_episode     | insert into watch_progress select id, 'TV', 550, -1, 1, 1, 9, now(6) from users",
        "ck_watch_progress_position    | insert into watch_progress select id, 'TV', 550, 1, 1, 10, 9, now(6) from users",
        "ck_watch_progress_position    | insert into watch_progress select id, 'TV', 550, 1, 1, -1, 9, now(6) from users",
        "ck_watch_progress_position    | insert into watch_progress select id, 'TV', 550, 1, 1, 0, 0, now(6) from users",
        "ck_watch_progress_position    | insert into watch_progress select id, 'TV', 550, 1, 1, 0, 86401, now(6) from users",
        "fk_continue_watching_progress | insert into continue_watching select id, 'TV', 550, 1, 1 from users",
        "fk_library_entries_title      | delete from titles where tmdb_id = 550"
    })
    void theDatabaseRefusesInvalidRows(String reason, String sql) {
        entries.addIfAbsent(userId, ListType.FAVORITE, MOVIE, NOW);
        assertThatThrownBy(() -> jdbc.update(sql)).isInstanceOf(DataAccessException.class).hasMessageContaining(reason);
    }

    @Test
    void listsAreOrderedByMostRecentAndKeepTheFirstDate() {
        entries.addIfAbsent(userId, ListType.FAVORITE, MOVIE, NOW);
        entries.addIfAbsent(userId, ListType.FAVORITE, SHOW, NOW.plusSeconds(1));
        entries.addIfAbsent(userId, ListType.FAVORITE, MOVIE, NOW.plusSeconds(2));

        var page = entries.findTitles(userId, ListType.FAVORITE, PageRequest.of(0, 1));

        assertThat(page.getTotalElements()).isEqualTo(2);
        assertThat(page.getContent()).containsExactly(SHOW);
        assertThat(entries.findTitles(userId, ListType.WATCHLIST, PageRequest.of(0, 1))).isEmpty();
    }

    @Test
    void idsAreTimeOrderedAndDatesAreStoredInUtc() {
        inTransaction(() -> progress.save(userId, SHOW, 1, 2, 10, 100, NOW));

        assertThat(userId.version()).isEqualTo(7);
        assertThat(progress.find(userId, List.of(SHOW))).containsExactly(new Position(SHOW, 1, 2, 10, 100, NOW));
        assertThat(jdbc.queryForObject("select date_format(updated_at, '%Y-%m-%d %H:%i:%s') from watch_progress",
                String.class)).isEqualTo("2026-01-02 03:04:05");
    }

    @Test
    void deletingAUserDeletesEverythingAboutThem() {
        entries.addIfAbsent(userId, ListType.FAVORITE, MOVIE, NOW);
        inTransaction(() -> {
            progress.save(userId, SHOW, 1, 2, 10, 100, NOW);
            cards.point(userId, SHOW, 1, 2);
        });
        inTransaction(() -> users.remove(userId));
        assertThat(entries.count() + progress.count() + cards.count()).isZero();
        assertThat(titles.count()).isEqualTo(2);
    }

    private void inTransaction(Runnable action) {
        transactions.executeWithoutResult(tx -> action.run());
    }
}
