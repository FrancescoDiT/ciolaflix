package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaSummary;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.Progress;
import xyz.fdt.ciolaflix.api.model.ProgressItem;
import xyz.fdt.ciolaflix.api.model.ProgressPage;
import xyz.fdt.ciolaflix.api.model.ProgressStatus;
import xyz.fdt.ciolaflix.api.model.SaveProgressRequest;
import xyz.fdt.ciolaflix.catalog.CatalogService;
import xyz.fdt.ciolaflix.catalog.EpisodeNumber;
import xyz.fdt.ciolaflix.shared.ApiException;
import xyz.fdt.ciolaflix.shared.RetryOnDeadlock;

/** Saves where the user stopped and works out what to offer next. The rules are in the contract. */
@Service
@RetryOnDeadlock
class ProgressService {

    private final WatchProgressRepository progress;
    private final ContinueWatchingRepository cards;
    private final TitleStore titles;
    private final CatalogService catalog;
    private final TransactionTemplate transactions;

    ProgressService(WatchProgressRepository progress, ContinueWatchingRepository cards, TitleStore titles,
            CatalogService catalog, TransactionTemplate transactions) {
        this.progress = progress;
        this.cards = cards;
        this.titles = titles;
        this.catalog = catalog;
        this.transactions = transactions;
    }

    void save(UUID userId, MediaType type, long tmdbId, SaveProgressRequest request) {
        EpisodeNumber episode = episodeOf(type, request);
        Title.Id title = titles.require(type, tmdbId);
        if (title.isShow()) {
            requireEpisode(userId, title, episode);
        }
        int duration = request.getDurationSeconds();
        int seconds = Math.min(request.getPositionSeconds(), duration);
        transactions.executeWithoutResult(tx -> {
            progress.save(userId, title, episode.season(), episode.episode(), seconds, duration, Instant.now());
            if (!title.isShow() && Position.isFinished(seconds, duration)) {
                cards.remove(userId, title);
            } else {
                cards.point(userId, title, episode.season(), episode.episode());
            }
        });
    }

    void remove(UUID userId, MediaType type, long tmdbId) {
        cards.remove(userId, Title.Id.of(type, tmdbId));
    }

    Progress get(UUID userId, MediaType type, long tmdbId) {
        List<Position> watched = progress.find(userId, List.of(Title.Id.of(type, tmdbId)));
        Position last = watched.stream().max(Comparator.comparing(Position::updatedAt))
                .orElseThrow(() -> ApiException.notFound("No progress"));
        return resume(List.of(last), watched).getFirst();
    }

    List<Progress> episodes(UUID userId, long tmdbId) {
        return progress.find(userId, List.of(Title.Id.of(MediaType.TV, tmdbId))).stream()
                .map(position -> toDto(position, position.updatedAt())).toList();
    }

    ProgressPage page(UUID userId, int page, Locale locale) {
        List<Position> last = cards.findRecent(userId);
        List<Title.Id> finishedShows = last.stream().filter(position -> position.finished() && position.title().isShow())
                .map(Position::title).toList();
        List<Position> watched = finishedShows.isEmpty() ? List.of() : progress.find(userId, finishedShows);
        // The site does not play the specials, which are season 0
        List<Progress> toResume = resume(last, watched).stream()
                .filter(item -> item.getStatus() != ProgressStatus.FINISHED
                        && !Integer.valueOf(0).equals(item.getSeasonNumber())).toList();

        List<Progress> shown = toResume.stream().skip((page - 1L) * LibraryService.PAGE_SIZE)
                .limit(LibraryService.PAGE_SIZE).toList();
        Map<MediaKey, MediaSummary> summaries = catalog.summaries(shown.stream().map(ProgressService::keyOf).toList(),
                locale);
        List<ProgressItem> items = shown.stream().filter(item -> summaries.containsKey(keyOf(item)))
                .map(item -> new ProgressItem(summaries.get(keyOf(item)), item)).toList();
        return new ProgressPage(items, page, Math.ceilDiv(toResume.size(), LibraryService.PAGE_SIZE), toResume.size());
    }

    /**
     * What to offer for each title, given the last thing watched in it. {@code watched} must contain every position of the
     * shows whose last episode is finished.
     */
    private List<Progress> resume(List<Position> last, Collection<Position> watched) {
        Map<Title.Id, List<Position>> byTitle = watched.stream().collect(Collectors.groupingBy(Position::title));
        Map<Title.Id, Position> from = new HashMap<>();
        Map<Long, EpisodeNumber> finished = new HashMap<>();
        for (Position position : last) {
            Position start = position.finished() ? backToRegularSeasons(position, byTitle) : position;
            from.put(position.title(), start);
            if (start.finished() && start.title().isShow()) {
                finished.put(start.title().tmdbId(), start.number());
            }
        }
        Map<Long, EpisodeNumber> next = catalog.nextAired(finished);
        return last.stream().map(position -> {
            Position start = from.get(position.title());
            EpisodeNumber following = start.title().isShow() && start.finished()
                    ? next.get(start.title().tmdbId()) : null;
            return following == null ? toDto(start, position.updatedAt())
                    : byTitle.get(start.title()).stream()
                            .filter(other -> other.number().equals(following) && !other.finished())
                            .findFirst().map(started -> toDto(started, position.updatedAt()))
                            .orElseGet(() -> toDto(start.title(), ProgressStatus.NEXT_UP, following, 0, 0,
                                    position.updatedAt()));
        }).toList();
    }

    /** After a special the show goes on from the last regular episode watched, if there is one. */
    private static Position backToRegularSeasons(Position position, Map<Title.Id, List<Position>> watched) {
        if (!position.title().isShow() || position.season() > 0) {
            return position;
        }
        return watched.get(position.title()).stream().filter(other -> other.season() > 0)
                .max(Comparator.comparing(Position::updatedAt)).orElse(position);
    }

    private static EpisodeNumber episodeOf(MediaType type, SaveProgressRequest request) {
        Integer season = request.getSeasonNumber();
        Integer episode = request.getEpisodeNumber();
        boolean valid = type == MediaType.TV ? season != null && episode != null : season == null && episode == null;
        if (!valid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_EPISODE,
                    "Season and episode are required for tv and forbidden for movie");
        }
        return type == MediaType.TV ? new EpisodeNumber(season, episode) : new EpisodeNumber(0, 0);
    }

    /** Checked only at the first save. If TMDB does not answer the position is kept: losing it would be worse. */
    private void requireEpisode(UUID userId, Title.Id title, EpisodeNumber episode) {
        if (progress.existsById(new WatchProgress.Key(userId, title, episode.season(), episode.episode()))) {
            return;
        }
        boolean known;
        try {
            known = catalog.hasEpisode(title.tmdbId(), episode);
        } catch (ApiException e) {
            known = true;
        }
        if (!known) {
            throw ApiException.notFound("Unknown episode");
        }
    }

    private static MediaKey keyOf(Progress item) {
        return new MediaKey(item.getMediaType(), item.getTmdbId());
    }

    private static Progress toDto(Position position, Instant updatedAt) {
        return toDto(position.title(), position.finished() ? ProgressStatus.FINISHED : ProgressStatus.WATCHING,
                position.number(), position.seconds(), position.duration(), updatedAt);
    }

    private static Progress toDto(Title.Id title, ProgressStatus status, EpisodeNumber episode, int seconds,
            int duration, Instant updatedAt) {
        MediaKey key = title.toKey();
        return new Progress(key.getMediaType(), key.getTmdbId(), status, seconds, duration,
                title.isShow() ? episode.season() : null, title.isShow() ? episode.episode() : null,
                updatedAt.atOffset(ZoneOffset.UTC));
    }
}
