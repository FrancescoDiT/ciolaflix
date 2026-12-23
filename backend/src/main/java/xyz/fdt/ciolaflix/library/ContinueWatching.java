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
import java.util.UUID;
import xyz.fdt.ciolaflix.auth.User;

/**
 * A card in "continue watching": it points to what the user watched last in a title. Removing the card leaves the
 * positions where they are.
 */
@Entity
@Table(name = "continue_watching")
@IdClass(ContinueWatching.Key.class)
class ContinueWatching {

    record Key(UUID user, Title.Id title) implements Serializable {
    }

    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_type", referencedColumnName = "media_type")
    @JoinColumn(name = "tmdb_id", referencedColumnName = "tmdb_id")
    private Title title;
    @Column(name = "season_number")
    private int seasonNumber;
    @Column(name = "episode_number")
    private int episodeNumber;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", referencedColumnName = "user_id", insertable = false, updatable = false)
    @JoinColumn(name = "media_type", referencedColumnName = "media_type", insertable = false, updatable = false)
    @JoinColumn(name = "tmdb_id", referencedColumnName = "tmdb_id", insertable = false, updatable = false)
    @JoinColumn(name = "season_number", referencedColumnName = "season_number", insertable = false, updatable = false)
    @JoinColumn(name = "episode_number", referencedColumnName = "episode_number", insertable = false,
            updatable = false)
    private WatchProgress progress;

    protected ContinueWatching() {
    }
}
