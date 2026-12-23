package xyz.fdt.ciolaflix.library;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.transaction.annotation.Transactional;
import xyz.fdt.ciolaflix.api.model.MediaType;

interface MediaRepository extends JpaRepository<Media, Long> {

    Optional<Media> findByMediaTypeAndTmdbId(MediaType mediaType, Long tmdbId);

    @Transactional
    @Modifying
    @NativeQuery("""
            insert into media (media_type, tmdb_id) values (:mediaType, :tmdbId)
            on duplicate key update tmdb_id = tmdb_id
            """)
    void insertIfAbsent(String mediaType, long tmdbId);
}
