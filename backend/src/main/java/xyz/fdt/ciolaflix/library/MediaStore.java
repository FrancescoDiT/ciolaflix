package xyz.fdt.ciolaflix.library;

import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.catalog.CatalogService;
import xyz.fdt.ciolaflix.shared.ApiException;

/** Unico punto in cui un titolo entra nel database. */
@Component
class MediaStore {

    private final MediaRepository media;
    private final CatalogService catalog;

    MediaStore(MediaRepository media, CatalogService catalog) {
        this.media = media;
        this.catalog = catalog;
    }

    /** Interroga TMDB solo per i titoli mai visti. Da chiamare fuori da una transazione. */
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
