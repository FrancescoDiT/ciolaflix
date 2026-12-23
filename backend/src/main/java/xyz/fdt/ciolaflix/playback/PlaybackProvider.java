package xyz.fdt.ciolaflix.playback;

import java.util.Optional;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.PlaybackSource;

/** Provides playable sources. The first one to find a source, in {@code @Order} order, wins. */
interface PlaybackProvider {

    /** Season and episode are null for movies and for a TV show as a whole. */
    record Target(MediaType mediaType, long tmdbId, Integer season, Integer episode) {
    }

    Optional<PlaybackSource> find(Target target, Locale locale);
}
