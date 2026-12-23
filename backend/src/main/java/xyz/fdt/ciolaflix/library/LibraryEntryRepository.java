package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import xyz.fdt.ciolaflix.api.model.MediaType;

interface LibraryEntryRepository extends JpaRepository<LibraryEntry, LibraryEntry.Key> {

    record Saved(ListType listType, MediaType mediaType, Long tmdbId) {
    }

    @Query("""
            select m from LibraryEntry e join Media m on m.id = e.mediaId
            where e.userId = :userId and e.listType = :listType
            order by e.createdAt desc, m.id desc
            """)
    Page<Media> findMedia(Long userId, ListType listType, Pageable page);

    @Query("""
            select new xyz.fdt.ciolaflix.library.LibraryEntryRepository$Saved(e.listType, m.mediaType, m.tmdbId)
            from LibraryEntry e join Media m on m.id = e.mediaId
            where e.userId = :userId
            order by e.createdAt desc, m.id desc
            """)
    List<Saved> findAllSaved(Long userId);

    /** If the entry already exists it stays as it is, date included. */
    @Transactional
    @Modifying
    @NativeQuery("""
            insert into library_entries (user_id, list_type, media_id, created_at)
            values (:userId, :listType, :mediaId, :createdAt)
            on duplicate key update media_id = library_entries.media_id
            """)
    void insertIfAbsent(long userId, String listType, long mediaId, Instant createdAt);

    @Transactional
    @Modifying
    @Query("""
            delete from LibraryEntry e where e.userId = :userId and e.listType = :listType
            and e.mediaId in (select m.id from Media m where m.mediaType = :mediaType and m.tmdbId = :tmdbId)
            """)
    void remove(Long userId, ListType listType, MediaType mediaType, Long tmdbId);
}
