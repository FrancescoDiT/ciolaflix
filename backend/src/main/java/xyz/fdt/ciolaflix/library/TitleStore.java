package xyz.fdt.ciolaflix.library;

import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.catalog.CatalogService;
import xyz.fdt.ciolaflix.shared.ApiException;

/** The only place where a title enters the database. */
@Component
class TitleStore {

    private final TitleRepository titles;
    private final CatalogService catalog;

    TitleStore(TitleRepository titles, CatalogService catalog) {
        this.titles = titles;
        this.catalog = catalog;
    }

    /** Queries TMDB only for titles never seen before. To be called outside a transaction. */
    Title.Id require(MediaType type, long tmdbId) {
        Title.Id id = Title.Id.of(type, tmdbId);
        if (!titles.existsById(id)) {
            if (!catalog.exists(type, tmdbId)) {
                throw ApiException.notFound("Unknown title");
            }
            titles.addIfAbsent(id);
        }
        return id;
    }
}
