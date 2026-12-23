package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Service;
import xyz.fdt.ciolaflix.api.model.LibraryStatus;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaPage;
import xyz.fdt.ciolaflix.api.model.MediaSummary;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.catalog.CatalogService;

/** Preferiti e lista da vedere. */
@Service
@Retryable(includes = PessimisticLockingFailureException.class, maxRetries = 4, delay = 20, jitter = 20)
class LibraryService {

    static final int PAGE_SIZE = 20;

    private final LibraryEntryRepository entries;
    private final MediaStore media;
    private final CatalogService catalog;

    LibraryService(LibraryEntryRepository entries, MediaStore media, CatalogService catalog) {
        this.entries = entries;
        this.media = media;
        this.catalog = catalog;
    }

    void add(long userId, ListType list, MediaType type, long tmdbId) {
        entries.insertIfAbsent(userId, list.name(), media.requireId(type, tmdbId), Instant.now());
    }

    void remove(long userId, ListType list, MediaType type, long tmdbId) {
        entries.remove(userId, list, type, tmdbId);
    }

    MediaPage page(long userId, ListType list, int page, Locale locale) {
        Page<Media> found = entries.findMedia(userId, list, PageRequest.of(page - 1, PAGE_SIZE));
        List<MediaKey> keys = found.map(Media::toKey).getContent();
        Map<MediaKey, MediaSummary> summaries = catalog.summaries(keys, locale);
        return new MediaPage(keys.stream().map(summaries::get).filter(Objects::nonNull).toList(), page,
                found.getTotalPages(), Math.toIntExact(found.getTotalElements()));
    }

    LibraryStatus status(long userId) {
        List<LibraryEntryRepository.Saved> saved = entries.findAllSaved(userId);
        return new LibraryStatus(keys(saved, ListType.FAVORITE), keys(saved, ListType.WATCHLIST));
    }

    private static List<MediaKey> keys(List<LibraryEntryRepository.Saved> saved, ListType list) {
        return saved.stream().filter(entry -> entry.listType() == list)
                .map(entry -> new MediaKey(entry.mediaType(), entry.tmdbId())).toList();
    }
}
