package xyz.fdt.ciolaflix.catalog;

import java.time.Duration;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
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
        return list("/" + type.getValue() + "/" + name, Map.of(), type, page, locale);
    }

    MediaPage discover(MediaType type, int genreId, int page, Locale locale) {
        return list("/discover/" + type.getValue(), Map.of("with_genres", Integer.toString(genreId)), type, page,
                locale);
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
        return tmdb.get("/tv/" + id + "/season/" + seasonNumber, locale, Map.of(), Tmdb.Season.class, DETAILS)
                .map(TmdbMapper::season).orElseThrow(() -> ApiException.notFound("Unknown season"));
    }

    public boolean exists(MediaType type, long id) {
        return title(type, id, Locale.IT).isPresent();
    }

    /** Metadata of several titles. Those TMDB no longer knows are missing from the result. */
    public Map<MediaKey, MediaSummary> summaries(Collection<MediaKey> keys, Locale locale) {
        Map<MediaKey, Future<Optional<MediaSummary>>> pending = new HashMap<>();
        Map<MediaKey, MediaSummary> found = new HashMap<>();
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            keys.forEach(key -> pending.computeIfAbsent(key, k -> executor.submit(() ->
                    title(k.getMediaType(), k.getTmdbId(), locale).map(title -> TmdbMapper.summary(title,
                            k.getMediaType(), overview(title, k.getMediaType(), locale))))));
        }
        pending.forEach((key, result) -> join(result).ifPresent(summary -> found.put(key, summary)));
        return found;
    }

    /** YouTube key of the official trailer in the requested language, otherwise in English. */
    public Optional<String> trailerKey(MediaType type, long id, Locale locale) {
        Tmdb.Title title = title(type, id, locale).orElseThrow(CatalogService::unknownTitle);
        List<Tmdb.Video> trailers = title.videos() == null ? List.of() : title.videos().results().stream()
                .filter(video -> Boolean.TRUE.equals(video.official()) && "Trailer".equals(video.type()) && "YouTube".equals(video.site()))
                .toList();
        return trailers.stream().filter(video -> locale.getValue().equals(video.language())).findFirst()
                .or(() -> trailers.stream().filter(video -> "en".equals(video.language())).findFirst())
                .map(Tmdb.Video::key);
    }

    private MediaPage list(String path, Map<String, String> params, MediaType type, int page, Locale locale) {
        Map<String, String> query = new HashMap<>(params);
        query.put("page", Integer.toString(page));
        return tmdb.get(path, locale, query, Tmdb.Page.class, LISTS).map(found -> TmdbMapper.page(found, type))
                .orElseThrow(() -> ApiException.notFound("Unknown list"));
    }

    private Optional<Tmdb.Title> title(MediaType type, long id, Locale locale) {
        return tmdb.get("/" + type.getValue() + "/" + id, locale, Map.of(
                "append_to_response", "credits,similar,videos",
                "include_video_language", locale == Locale.EN ? "en" : "it,en"), Tmdb.Title.class, DETAILS);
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
