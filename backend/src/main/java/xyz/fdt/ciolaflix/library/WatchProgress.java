package xyz.fdt.ciolaflix.library;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;

@Entity
@Table(name = "watch_progress")
@IdClass(WatchProgress.Key.class)
class WatchProgress {

    record Key(Long userId, Long mediaId) implements Serializable {
    }

    @Id
    private Long userId;
    @Id
    private Long mediaId;
    private int positionSeconds;
    private int durationSeconds;
    private Integer seasonNumber;
    private Integer episodeNumber;
    private Instant updatedAt;

    protected WatchProgress() {
    }

    WatchProgress(Long userId, Long mediaId, int positionSeconds, int durationSeconds, Integer seasonNumber,
            Integer episodeNumber, Instant updatedAt) {
        this.userId = userId;
        this.mediaId = mediaId;
        this.positionSeconds = positionSeconds;
        this.durationSeconds = durationSeconds;
        this.seasonNumber = seasonNumber;
        this.episodeNumber = episodeNumber;
        this.updatedAt = updatedAt;
    }

    int getPositionSeconds() {
        return positionSeconds;
    }

    int getDurationSeconds() {
        return durationSeconds;
    }

    Integer getSeasonNumber() {
        return seasonNumber;
    }

    Integer getEpisodeNumber() {
        return episodeNumber;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }
}
