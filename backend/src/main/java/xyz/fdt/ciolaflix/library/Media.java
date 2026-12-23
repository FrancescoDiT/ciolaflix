package xyz.fdt.ciolaflix.library;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaType;

@Entity
@Table(name = "media")
class Media {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    private MediaType mediaType;
    private Long tmdbId;

    protected Media() {
    }

    Media(MediaType mediaType, Long tmdbId) {
        this.mediaType = mediaType;
        this.tmdbId = tmdbId;
    }

    Long getId() {
        return id;
    }

    Long getTmdbId() {
        return tmdbId;
    }

    MediaKey toKey() {
        return new MediaKey(mediaType, tmdbId);
    }
}
