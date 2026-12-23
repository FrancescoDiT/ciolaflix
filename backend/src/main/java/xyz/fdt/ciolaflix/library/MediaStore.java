package xyz.fdt.ciolaflix.library;

import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.catalog.CatalogService;
import xyz.fdt.ciolaflix.shared.ApiException;

/** The only place where a title enters the database. */
@Component
class MediaStore {

    private final MediaRepository media;
    private final CatalogService catalog;

    MediaStore(MediaRepository media, CatalogService catalog) {
        this.media = media;
        this.catalog = catalog;
    }

    /** Queries TMDB only for titles never seen before. To be called outside a transaction. */
    long requireId(MediaType type, long tmdbId) {
        return media.findByMediaTypeAndTmdbId(type, tmdbId).or(() -> {
            if (!catalog.exists(type, tmdbId)) {
                throw ApiException.notFound("Unknown title");
            }
            media.insertIfAbsent(type.name(), tmdbId);
            return media.findByMediaTypeAndTmdbId(type, tmdbId);
        }).orElseThrow().getId();
    }
}
