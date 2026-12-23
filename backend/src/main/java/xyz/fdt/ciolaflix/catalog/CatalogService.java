package xyz.fdt.ciolaflix.catalog;

import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Function;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import xyz.fdt.ciolaflix.api.model.CollectionName;
import xyz.fdt.ciolaflix.api.model.Genre;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaPage;
import xyz.fdt.ciolaflix.api.model.MediaSummary;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.MovieDetail;
import xyz.fdt.ciolaflix.api.model.SeasonDetail;
import xyz.fdt.ciolaflix.api.model.TvShowDetail;
import xyz.fdt.ciolaflix.shared.ApiException;

@Service
public class CatalogService {

    private static final Duration LISTS = Duration.ofMinutes(30);
    private static final Duration DETAILS = Duration.ofHours(6);
    private static final Duration GENRES = Duration.ofHours(24);
    /** With fewer, a genre is full of titles nobody knows and nobody has checked. */
    private static final String MIN_VOTES = "50";

    private final TmdbClient tmdb;

    CatalogService(TmdbClient tmdb) {
        this.tmdb = tmdb;
    }

    MediaPage trending(MediaType type, int page, Locale locale) {
        return list("/trending/" + (type == null ? "all" : type.getValue()) + "/week", Map.of(), type, page, locale);
    }

    MediaPage collection(CollectionName collection, MediaType type, int page, Locale locale) {
        String name = switch (collection) {
            case POPULAR -> "popular";
            case TOP_RATED -> "top_rated";
            case LATEST -> type == MediaType.MOVIE ? "now_playing" : "on_the_air";
        };
        // What is in the cinemas depends on the country. The other lists are the same everywhere
        Map<String, String> params = name.equals("now_playing") ? Map.of("region", locale == Locale.EN ? "US" : "IT")
                : Map.of();
        return list("/" + type.getValue() + "/" + name, params, type, page, locale);
    }

    MediaPage discover(MediaType type, int genreId, int page, Locale locale) {
        return list("/discover/" + type.getValue(),
                Map.of("with_genres", Integer.toString(genreId), "vote_count.gte", MIN_VOTES), type, page, locale);
    }

    MediaPage search(String query, int page, Locale locale) {
        if (query.isBlank()) {
            throw ApiException.invalidField("q", "NotBlank");
        }
        return list("/search/multi", Map.of("query", query.strip()), null, page, locale);
    }

    List<Genre> genres(MediaType type, Locale locale) {
        return tmdb.get("/genre/" + type.getValue() + "/list", locale, Map.of(), Tmdb.Genres.class, GENRES)
                .map(found -> TmdbMapper.genres(found.genres())).orElse(List.of());
    }

    MovieDetail movie(long id, Locale locale) {
        Tmdb.Title title = title(MediaType.MOVIE, id, locale).orElseThrow(CatalogService::unknownTitle);
        return TmdbMapper.movie(title, overview(title, MediaType.MOVIE, locale));
    }

    TvShowDetail show(long id, Locale locale) {
        Tmdb.Title title = title(MediaType.TV, id, locale).orElseThrow(CatalogService::unknownTitle);
        return TmdbMapper.show(title, overview(title, MediaType.TV, locale));
    }

    SeasonDetail season(long id, int seasonNumber, Locale locale) {
        return tmdbSeason(id, seasonNumber, locale).map(TmdbMapper::season)
                .orElseThrow(() -> ApiException.notFound("Unknown season"));
    }

    public boolean exists(MediaType type, long id) {
        return title(type, id, Locale.IT).isPresent();
    }

    /** Each language has its own cache, and only one of them may already know an episode that has just been added. */
    public boolean hasEpisode(long showId, EpisodeNumber episode) {
        return Stream.of(Locale.values()).anyMatch(locale -> tmdbSeason(showId, episode.season(), locale).stream()
                .flatMap(season -> season.episodes().stream())
                .anyMatch(other -> other.episodeNumber() == episode.episode()));
    }

    /**
     * For each show, the first regular episode after the given one that has already aired. Shows without one are
     * missing from the result.
     */
    public Map<Long, EpisodeNumber> nextAired(Map<Long, EpisodeNumber> after) {
        return inParallel(after.keySet(), showId -> nextAired(showId, after.get(showId)));
    }

    /** Metadata of several titles. Those TMDB no longer knows are missing from the result. */
    public Map<MediaKey, MediaSummary> summaries(Collection<MediaKey> keys, Locale locale) {
        return inParallel(keys, key -> title(key.getMediaType(), key.getTmdbId(), locale)
                .map(title -> TmdbMapper.summary(title, key.getMediaType(), overview(title, key.getMediaType(), locale))));
    }

    private MediaPage list(String path, Map<String, String> params, MediaType type, int page, Locale locale) {
        Map<String, String> query = new HashMap<>(params);
        query.put("page", Integer.toString(page));
        return tmdb.get(path, locale, query, Tmdb.Page.class, LISTS).map(found -> TmdbMapper.page(found, type))
                .orElseThrow(() -> ApiException.notFound("Unknown list"));
    }

    /** Episodes are looked up rather than counted: in some shows the numbers do not start again with each season. */
    private Optional<EpisodeNumber> nextAired(long showId, EpisodeNumber after) {
        Tmdb.Title show = title(MediaType.TV, showId, Locale.IT).orElse(null);
        if (show == null || isLastAired(show, after)) {
            return Optional.empty();
        }
        List<Integer> seasons = show.seasons().stream().map(Tmdb.Season::seasonNumber)
                .filter(number -> number > 0 && number >= after.season()).sorted().toList();
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        for (int number : seasons) {
            Optional<EpisodeNumber> next = tmdbSeason(showId, number, Locale.IT).stream()
                    .flatMap(season -> season.episodes().stream())
                    .filter(episode -> episode.airedBy(today)).map(Tmdb.Episode::number)
                    .filter(episode -> episode.compareTo(after) > 0).min(Comparator.naturalOrder());
            if (next.isPresent()) {
                return next;
            }
        }
        return Optional.empty();
    }

    /** Saves reading the seasons of the shows the user is up to date with. */
    private static boolean isLastAired(Tmdb.Title show, EpisodeNumber episode) {
        Tmdb.Episode last = show.lastEpisodeToAir();
        return last != null && last.seasonNumber() > 0 && last.number().compareTo(episode) <= 0;
    }

    private Optional<Tmdb.Season> tmdbSeason(long showId, int number, Locale locale) {
        return tmdb.get("/tv/" + showId + "/season/" + number, locale, Map.of(), Tmdb.Season.class, DETAILS);
    }

    private Optional<Tmdb.Title> title(MediaType type, long id, Locale locale) {
        return tmdb.get("/" + type.getValue() + "/" + id, locale, Map.of("append_to_response", "credits,similar"),
                Tmdb.Title.class, DETAILS);
    }

    /** If the Italian overview is missing the English one is used; if that cannot be obtained either, it stays empty. */
    private String overview(Tmdb.Title title, MediaType type, Locale locale) {
        if (locale == Locale.EN || (title.overview() != null && !title.overview().isBlank())) {
            return title.overview();
        }
        try {
            return title(type, title.id(), Locale.EN).map(Tmdb.Title::overview).orElse("");
        } catch (ApiException e) {
            return "";
        }
    }

    private static <K, V> Map<K, V> inParallel(Collection<K> keys, Function<K, Optional<V>> load) {
        Map<K, Future<Optional<V>>> pending = new HashMap<>();
        Map<K, V> found = new HashMap<>();
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            keys.forEach(key -> pending.computeIfAbsent(key, k -> executor.submit(() -> load.apply(k))));
        }
        pending.forEach((key, result) -> join(result).ifPresent(value -> found.put(key, value)));
        return found;
    }

    private static <T> T join(Future<T> future) {
        try {
            return future.get();
        } catch (ExecutionException e) {
            throw e.getCause() instanceof RuntimeException cause ? cause : new IllegalStateException(e.getCause());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private static ApiException unknownTitle() {
        return ApiException.notFound("Unknown title");
    }
}
