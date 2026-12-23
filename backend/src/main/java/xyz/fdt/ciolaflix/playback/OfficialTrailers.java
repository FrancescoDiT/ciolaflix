package xyz.fdt.ciolaflix.playback;

import java.util.Optional;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.PlaybackSource;
import xyz.fdt.ciolaflix.api.model.PlaybackSource.KindEnum;
import xyz.fdt.ciolaflix.catalog.CatalogService;

@Component
@Order(2)
class OfficialTrailers implements PlaybackProvider {

    private final CatalogService catalog;

    OfficialTrailers(CatalogService catalog) {
        this.catalog = catalog;
    }

    @Override
    public Optional<PlaybackSource> find(Target target, Locale locale) {
        return catalog.trailerKey(target.mediaType(), target.tmdbId(), locale)
                .map(key -> new PlaybackSource(KindEnum.YOUTUBE_TRAILER, null, key));
    }
}
