package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import xyz.fdt.ciolaflix.catalog.EpisodeNumber;

/** A row of {@link WatchProgress} as the rules on what to resume need it. */
record Position(Title.Id title, int season, int episode, int seconds, int duration, Instant updatedAt) {

    /** From 95% on, only the credits are left. */
    static boolean isFinished(int seconds, int duration) {
        return seconds * 100L >= duration * 95L;
    }

    EpisodeNumber number() {
        return new EpisodeNumber(season, episode);
    }

    boolean finished() {
        return isFinished(seconds, duration);
    }
}
