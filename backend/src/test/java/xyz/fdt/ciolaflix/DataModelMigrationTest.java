package xyz.fdt.ciolaflix;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import xyz.fdt.ciolaflix.support.TestDatabase;

/** V3 on a database of the previous version with data in it. The schema goes back to the latest version at the end. */
class DataModelMigrationTest {

    private static final JdbcTemplate JDBC = new JdbcTemplate(TestDatabase.dataSource());

    @BeforeEach
    void previousVersion() {
        flyway("2").clean();
        flyway("2").migrate();
        JDBC.update("""
                insert into users (id, email, password_hash, first_name, last_name, preferred_locale, role, created_at,
                    updated_at) values
                (7, 'ada@example.com', 'hash-a', 'Ada', 'Rossi', 'IT', 'USER', '2026-01-01 10:00:00.123456', now(6)),
                (9, 'root@example.com', 'hash-r', 'Root', 'Admin', 'EN', 'ADMIN', '2026-01-02 10:00:00', now(6))""");
        JDBC.update("""
                insert into refresh_tokens (user_id, family_id, token_hash, remember, expires_at)
                values (7, 'family', 'token', true, now(6) + interval 1 day)""");
        JDBC.update("""
                insert into media (id, media_type, tmdb_id) values
                (1, 'MOVIE', 550), (2, 'TV', 550), (3, 'MOVIE', 9), (4, 'TV', 10), (5, 'MOVIE', 11)""");
        JDBC.update("""
                insert into library_entries (user_id, list_type, media_id, created_at) values
                (7, 'FAVORITE', 1, '2026-02-01 10:00:00.5'), (7, 'WATCHLIST', 2, '2026-02-02 10:00:00'),
                (9, 'FAVORITE', 2, '2026-02-03 10:00:00')""");
        JDBC.update("""
                insert into watch_progress (user_id, media_id, position_seconds, duration_seconds, season_number,
                    episode_number, updated_at) values
                (7, 1, 10, 100, null, null, '2026-03-01 10:00:00.25'),
                (7, 2, 500, 100, 2, 3, '2026-03-02 10:00:00'),
                (7, 3, 95, 100, null, null, '2026-03-03 10:00:00'),
                (7, 4, 5, 100, 1, 0, '2026-03-04 10:00:00'),
                (9, 1, 94, 100, null, null, '2026-03-05 10:00:00'),
                (9, 5, 1, 90000, null, null, '2026-03-06 10:00:00')""");
    }

    @AfterAll
    static void latestVersion() {
        flyway("2").clean();
        flyway("latest").migrate();
    }

    @Test
    void keepsAccountsListsAndPositions() {
        flyway("latest").migrate();

        assertThat(rows("select email, password_hash, first_name, last_name, preferred_locale, role, created_at from users order by id"))
                .containsExactly("ada@example.com|hash-a|Ada|Rossi|IT|USER|2026-01-01 10:00:00.123456",
                        "root@example.com|hash-r|Root|Admin|EN|ADMIN|2026-01-02 10:00:00.000000");
        assertThat(rows("""
                select u.email, e.list_type, e.media_type, e.tmdb_id, e.added_at
                from library_entries e join users u on u.id = e.user_id order by e.added_at"""))
                .containsExactly("ada@example.com|FAVORITE|MOVIE|550|2026-02-01 10:00:00.500000",
                        "ada@example.com|WATCHLIST|TV|550|2026-02-02 10:00:00.000000",
                        "root@example.com|FAVORITE|TV|550|2026-02-03 10:00:00.000000");
        // An episode 0 and a duration of 25 hours are not positions a player can have saved
        assertThat(rows("""
                select u.email, p.media_type, p.tmdb_id, p.season_number, p.episode_number, p.position_seconds,
                    p.duration_seconds, p.updated_at
                from watch_progress p join users u on u.id = p.user_id order by p.updated_at"""))
                .containsExactly("ada@example.com|MOVIE|550|0|0|10|100|2026-03-01 10:00:00.250000",
                        "ada@example.com|TV|550|2|3|100|100|2026-03-02 10:00:00.000000",
                        "ada@example.com|MOVIE|9|0|0|95|100|2026-03-03 10:00:00.000000",
                        "root@example.com|MOVIE|550|0|0|94|100|2026-03-05 10:00:00.000000");
        assertThat(rows("""
                select u.email, c.media_type, c.tmdb_id, c.season_number, c.episode_number
                from continue_watching c join users u on u.id = c.user_id order by u.email, c.media_type"""))
                .containsExactly("ada@example.com|MOVIE|550|0|0", "ada@example.com|TV|550|2|3",
                        "root@example.com|MOVIE|550|0|0");
        assertThat(rows("select count(*) from sessions")).containsExactly("0");
        assertThat(rows("select count(*) from old_watch_progress")).containsExactly("6");
    }

    @Test
    void anAttemptThatFailsLeavesTheLiveTablesAloneAndCanBeRepeated() {
        JDBC.update("update users set email = 'Ada@example.com' where id = 7");
        assertThatThrownBy(() -> flyway("latest").migrate()).isInstanceOf(FlywayException.class);

        assertThat(rows("select id, email from users order by id")).containsExactly("7|Ada@example.com",
                "9|root@example.com");
        assertThat(rows("select count(*) from watch_progress where media_id is not null")).containsExactly("6");

        JDBC.update("update users set email = 'ada@example.com' where id = 7");
        JDBC.update("delete from flyway_schema_history where success = 0");
        flyway("latest").migrate();
        assertThat(rows("select count(*) from users")).containsExactly("2");
        assertThat(rows("select count(*) from watch_progress")).containsExactly("4");
    }

    private static Flyway flyway(String target) {
        return Flyway.configure().dataSource(TestDatabase.dataSource()).cleanDisabled(false).target(target).load();
    }

    private static List<String> rows(String sql) {
        return JDBC.query(sql, (row, number) -> {
            StringBuilder line = new StringBuilder(row.getString(1));
            for (int i = 2; i <= row.getMetaData().getColumnCount(); i++) {
                line.append('|').append(row.getString(i));
            }
            return line.toString();
        });
    }
}
