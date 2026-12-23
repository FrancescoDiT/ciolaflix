package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface WatchProgressRepository extends JpaRepository<WatchProgress, WatchProgress.Key> {

    @Query("""
            select new xyz.fdt.ciolaflix.library.Position(p.title.id, p.seasonNumber, p.episodeNumber,
                p.positionSeconds, p.durationSeconds, p.updatedAt)
            from WatchProgress p where p.user.id = :userId and p.title.id in :titles
            order by p.seasonNumber, p.episodeNumber
            """)
    List<Position> find(UUID userId, Collection<Title.Id> titles);

    /** Last write wins. */
    @Modifying
    @Query("""
            insert into WatchProgress
                (user.id, title.id, seasonNumber, episodeNumber, positionSeconds, durationSeconds, updatedAt)
            values (:userId, :title, :season, :episode, :seconds, :duration, :updatedAt)
            on conflict (user.id, title.id, seasonNumber, episodeNumber) do update
            set positionSeconds = excluded.positionSeconds, durationSeconds = excluded.durationSeconds,
                updatedAt = excluded.updatedAt
            """)
    void save(UUID userId, Title.Id title, int season, int episode, int seconds, int duration, Instant updatedAt);
}
