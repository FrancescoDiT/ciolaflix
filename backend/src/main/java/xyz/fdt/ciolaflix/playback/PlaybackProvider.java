package xyz.fdt.ciolaflix.playback;

import java.util.Optional;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.PlaybackSource;

/** Origine di sorgenti riproducibili. Vince la prima, in ordine di {@code @Order}, che ne trova una. */
interface PlaybackProvider {

    /** Stagione ed episodio sono null per i film e per una serie nel suo insieme. */
    record Target(MediaType mediaType, long tmdbId, Integer season, Integer episode) {
    }

    Optional<PlaybackSource> find(Target target, Locale locale);
}
