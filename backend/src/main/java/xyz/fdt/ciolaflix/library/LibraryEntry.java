package xyz.fdt.ciolaflix.library;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "library_entries")
@IdClass(LibraryEntry.Key.class)
class LibraryEntry {

    record Key(Long userId, ListType listType, Long mediaId) implements Serializable {
    }

    @Id
    private Long userId;
    @Id
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    private ListType listType;
    @Id
    private Long mediaId;
    private Instant createdAt;

    protected LibraryEntry() {
    }

    LibraryEntry(Long userId, ListType listType, Long mediaId, Instant createdAt) {
        this.userId = userId;
        this.listType = listType;
        this.mediaId = mediaId;
        this.createdAt = createdAt;
    }

    Long getMediaId() {
        return mediaId;
    }
}
