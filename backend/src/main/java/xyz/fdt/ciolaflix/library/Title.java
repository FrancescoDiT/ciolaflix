package xyz.fdt.ciolaflix.library;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.io.Serializable;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaType;

/** A movie or a TV show known to TMDB, which numbers them separately. The metadata stays in the catalogue. */
@Entity
@Table(name = "titles")
class Title {

    @Embeddable
    record Id(@Column(name = "media_type") @Enumerated(EnumType.STRING) TitleType mediaType,
            @Column(name = "tmdb_id") Long tmdbId) implements Serializable {

        static Id of(MediaType type, long tmdbId) {
            return new Id(TitleType.valueOf(type.name()), tmdbId);
        }

        boolean isShow() {
            return mediaType == TitleType.TV;
        }

        MediaKey toKey() {
            return new MediaKey(MediaType.valueOf(mediaType.name()), tmdbId);
        }
    }

    @EmbeddedId
    private Id id;

    protected Title() {
    }
}
