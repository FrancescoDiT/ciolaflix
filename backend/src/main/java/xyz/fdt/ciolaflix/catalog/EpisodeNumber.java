package xyz.fdt.ciolaflix.catalog;

import java.util.Comparator;

/** As TMDB numbers them: season 0 holds the specials. */
public record EpisodeNumber(int season, int episode) implements Comparable<EpisodeNumber> {

    private static final Comparator<EpisodeNumber> ORDER = Comparator.comparingInt(EpisodeNumber::season)
            .thenComparingInt(EpisodeNumber::episode);

    @Override
    public int compareTo(EpisodeNumber other) {
        return ORDER.compare(this, other);
    }
}
