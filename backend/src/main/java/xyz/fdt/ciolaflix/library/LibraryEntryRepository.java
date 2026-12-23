package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface LibraryEntryRepository extends JpaRepository<LibraryEntry, LibraryEntry.Key> {

    record Saved(ListType listType, Title.Id title) {
    }

    @Query("""
            select e.title.id from LibraryEntry e
            where e.user.id = :userId and e.listType = :listType
            order by e.addedAt desc, e.title.id.tmdbId desc, e.title.id.mediaType
            """)
    Page<Title.Id> findTitles(UUID userId, ListType listType, Pageable page);

    @Query("""
            select new xyz.fdt.ciolaflix.library.LibraryEntryRepository$Saved(e.listType, e.title.id)
            from LibraryEntry e where e.user.id = :userId
            order by e.addedAt desc, e.title.id.tmdbId desc, e.title.id.mediaType
            """)
    List<Saved> findAllSaved(UUID userId);

    /** If the entry already exists it stays as it is, date included. */
    @Transactional
    @Modifying
    @Query("""
            insert into LibraryEntry (user.id, listType, title.id, addedAt)
            values (:userId, :listType, :title, :addedAt) on conflict do nothing
            """)
    void addIfAbsent(UUID userId, ListType listType, Title.Id title, Instant addedAt);

    @Transactional
    @Modifying
    @Query("delete from LibraryEntry e where e.user.id = :userId and e.listType = :listType and e.title.id = :title")
    void remove(UUID userId, ListType listType, Title.Id title);
}
