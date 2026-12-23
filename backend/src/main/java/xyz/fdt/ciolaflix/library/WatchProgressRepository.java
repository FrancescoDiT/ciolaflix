package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import xyz.fdt.ciolaflix.api.model.MediaType;

interface WatchProgressRepository extends JpaRepository<WatchProgress, WatchProgress.Key> {

    record Watched(Media media, WatchProgress progress) {
    }

    /** Oltre il 95% il titolo si considera finito. */
    @Query("""
            select new xyz.fdt.ciolaflix.library.WatchProgressRepository$Watched(m, p)
            from WatchProgress p join Media m on m.id = p.mediaId
            where p.userId = :userId and p.positionSeconds <= p.durationSeconds * 0.95
            order by p.updatedAt desc, m.id desc
            """)
    Page<Watched> findUnfinished(Long userId, Pageable page);

    @Query("""
            select p from WatchProgress p join Media m on m.id = p.mediaId
            where p.userId = :userId and m.mediaType = :mediaType and m.tmdbId = :tmdbId
            """)
    Optional<WatchProgress> findByTitle(Long userId, MediaType mediaType, Long tmdbId);

    @Transactional
    @Modifying
    @NativeQuery("""
            insert into watch_progress
                (user_id, media_id, position_seconds, duration_seconds, season_number, episode_number, updated_at)
            values (:userId, :mediaId, :position, :duration, :season, :episode, :updatedAt)
            on duplicate key update position_seconds = values(position_seconds),
                duration_seconds = values(duration_seconds), season_number = values(season_number),
                episode_number = values(episode_number), updated_at = values(updated_at)
            """)
    void upsert(long userId, long mediaId, int position, int duration, Integer season, Integer episode,
            Instant updatedAt);

    @Transactional
    @Modifying
    @Query("""
            delete from WatchProgress p where p.userId = :userId
            and p.mediaId in (select m.id from Media m where m.mediaType = :mediaType and m.tmdbId = :tmdbId)
            """)
    void remove(Long userId, MediaType mediaType, Long tmdbId);
}
