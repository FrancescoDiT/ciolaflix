package xyz.fdt.ciolaflix.library;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;
import xyz.fdt.ciolaflix.auth.User;

@Entity
@Table(name = "library_entries")
@IdClass(LibraryEntry.Key.class)
class LibraryEntry {

    record Key(UUID user, ListType listType, Title.Id title) implements Serializable {
    }

    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    private User user;
    @Id
    @Enumerated(EnumType.STRING)
    private ListType listType;
    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_type", referencedColumnName = "media_type")
    @JoinColumn(name = "tmdb_id", referencedColumnName = "tmdb_id")
    private Title title;
    private Instant addedAt;

    protected LibraryEntry() {
    }
}
