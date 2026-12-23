package xyz.fdt.ciolaflix.library;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;
import xyz.fdt.ciolaflix.auth.User;

/** Where a user stopped in a movie or an episode. Movies use season 0 and episode 0. */
@Entity
@Table(name = "watch_progress")
@IdClass(WatchProgress.Key.class)
class WatchProgress {

    record Key(UUID user, Title.Id title, int seasonNumber, int episodeNumber) implements Serializable {
    }

    // The column names are explicit because ContinueWatching refers to them
    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_type", referencedColumnName = "media_type")
    @JoinColumn(name = "tmdb_id", referencedColumnName = "tmdb_id")
    private Title title;
    @Id
    @Column(name = "season_number")
    private int seasonNumber;
    @Id
    @Column(name = "episode_number")
    private int episodeNumber;
    private int positionSeconds;
    private int durationSeconds;
    private Instant updatedAt;

    protected WatchProgress() {
    }
}
