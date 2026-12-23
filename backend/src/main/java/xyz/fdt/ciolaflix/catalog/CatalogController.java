package xyz.fdt.ciolaflix.catalog;

import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.CatalogApi;
import xyz.fdt.ciolaflix.api.model.CollectionName;
import xyz.fdt.ciolaflix.api.model.Genre;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaPage;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.MovieDetail;
import xyz.fdt.ciolaflix.api.model.SeasonDetail;
import xyz.fdt.ciolaflix.api.model.TvShowDetail;

@RestController
class CatalogController implements CatalogApi {

    private final CatalogService catalog;

    CatalogController(CatalogService catalog) {
        this.catalog = catalog;
    }

    @Override
    public ResponseEntity<MediaPage> getTrending(MediaType mediaType, Integer page, Locale locale) {
        return ResponseEntity.ok(catalog.trending(mediaType, page, locale));
    }

    @Override
    public ResponseEntity<MediaPage> getCollection(CollectionName collection, MediaType mediaType, Integer page,
            Locale locale) {
        return ResponseEntity.ok(catalog.collection(collection, mediaType, page, locale));
    }

    @Override
    public ResponseEntity<List<Genre>> getGenres(MediaType mediaType, Locale locale) {
        return ResponseEntity.ok(catalog.genres(mediaType, locale));
    }

    @Override
    public ResponseEntity<MediaPage> discover(MediaType mediaType, Integer genreId, Integer page, Locale locale) {
        return ResponseEntity.ok(catalog.discover(mediaType, genreId, page, locale));
    }

    @Override
    public ResponseEntity<MediaPage> searchCatalog(String q, Integer page, Locale locale) {
        return ResponseEntity.ok(catalog.search(q, page, locale));
    }

    @Override
    public ResponseEntity<MovieDetail> getMovie(Long tmdbId, Locale locale) {
        return ResponseEntity.ok(catalog.movie(tmdbId, locale));
    }

    @Override
    public ResponseEntity<TvShowDetail> getTvShow(Long tmdbId, Locale locale) {
        return ResponseEntity.ok(catalog.show(tmdbId, locale));
    }

    @Override
    public ResponseEntity<SeasonDetail> getSeason(Long tmdbId, Integer seasonNumber, Locale locale) {
        return ResponseEntity.ok(catalog.season(tmdbId, seasonNumber, locale));
    }
}
