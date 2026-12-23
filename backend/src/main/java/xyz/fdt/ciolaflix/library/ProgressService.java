package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Service;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaSummary;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.Progress;
import xyz.fdt.ciolaflix.api.model.ProgressItem;
import xyz.fdt.ciolaflix.api.model.ProgressPage;
import xyz.fdt.ciolaflix.api.model.SaveProgressRequest;
import xyz.fdt.ciolaflix.catalog.CatalogService;
import xyz.fdt.ciolaflix.shared.ApiException;

@Service
@Retryable(includes = PessimisticLockingFailureException.class, maxRetries = 4, delay = 20, jitter = 20)
class ProgressService {

    private final WatchProgressRepository progress;
    private final MediaStore media;
    private final CatalogService catalog;

    ProgressService(WatchProgressRepository progress, MediaStore media, CatalogService catalog) {
        this.progress = progress;
        this.media = media;
        this.catalog = catalog;
    }

    void save(long userId, MediaType type, long tmdbId, SaveProgressRequest request) {
        Integer season = request.getSeasonNumber();
        Integer episode = request.getEpisodeNumber();
        boolean valid = type == MediaType.TV ? season != null && episode != null : season == null && episode == null;
        if (!valid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_EPISODE,
                    "Season and episode are required for tv and forbidden for movie");
        }
        progress.upsert(userId, media.requireId(type, tmdbId),
                Math.min(request.getPositionSeconds(), request.getDurationSeconds()), request.getDurationSeconds(),
                season, episode, Instant.now());
    }

    void remove(long userId, MediaType type, long tmdbId) {
        progress.remove(userId, type, tmdbId);
    }

    Progress get(long userId, MediaType type, long tmdbId) {
        return progress.findByTitle(userId, type, tmdbId).map(found -> toDto(new MediaKey(type, tmdbId), found))
                .orElseThrow(() -> ApiException.notFound("No progress"));
    }

    ProgressPage page(long userId, int page, Locale locale) {
        Page<WatchProgressRepository.Watched> found = progress.findUnfinished(userId,
                PageRequest.of(page - 1, LibraryService.PAGE_SIZE));
        Map<MediaKey, MediaSummary> summaries = catalog.summaries(
                found.map(watched -> watched.media().toKey()).getContent(), locale);
        List<ProgressItem> items = found.stream()
                .filter(watched -> summaries.containsKey(watched.media().toKey()))
                .map(watched -> new ProgressItem(summaries.get(watched.media().toKey()),
                        toDto(watched.media().toKey(), watched.progress())))
                .toList();
        return new ProgressPage(items, page, found.getTotalPages(), Math.toIntExact(found.getTotalElements()));
    }

    private static Progress toDto(MediaKey key, WatchProgress progress) {
        return new Progress(key.getMediaType(), key.getTmdbId(), progress.getPositionSeconds(),
                progress.getDurationSeconds(), progress.getSeasonNumber(), progress.getEpisodeNumber(),
                progress.getUpdatedAt().atOffset(ZoneOffset.UTC));
    }
}
