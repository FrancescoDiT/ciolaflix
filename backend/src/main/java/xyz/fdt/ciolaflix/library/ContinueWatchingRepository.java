package xyz.fdt.ciolaflix.library;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface ContinueWatchingRepository extends JpaRepository<ContinueWatching, ContinueWatching.Key> {

    /** The limit bounds the requests to TMDB, which are needed for every show whose last episode is finished. */
    @Query("""
            select new xyz.fdt.ciolaflix.library.Position(p.title.id, p.seasonNumber, p.episodeNumber,
                p.positionSeconds, p.durationSeconds, p.updatedAt)
            from ContinueWatching c join c.progress p where c.user.id = :userId
            order by p.updatedAt desc, p.title.id.tmdbId desc, p.title.id.mediaType limit 100
            """)
    List<Position> findRecent(UUID userId);

    /** The position must already be saved: the database requires it. */
    @Modifying
    @Query("""
            insert into ContinueWatching (user.id, title.id, seasonNumber, episodeNumber)
            values (:userId, :title, :season, :episode)
            on conflict (user.id, title.id) do update
            set seasonNumber = excluded.seasonNumber, episodeNumber = excluded.episodeNumber
            """)
    void point(UUID userId, Title.Id title, int season, int episode);

    @Transactional
    @Modifying
    @Query("delete from ContinueWatching c where c.user.id = :userId and c.title.id = :title")
    void remove(UUID userId, Title.Id title);
}
