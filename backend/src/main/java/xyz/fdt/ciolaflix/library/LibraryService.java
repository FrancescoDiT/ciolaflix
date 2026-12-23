package xyz.fdt.ciolaflix.library;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import xyz.fdt.ciolaflix.api.model.LibraryStatus;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaKey;
import xyz.fdt.ciolaflix.api.model.MediaPage;
import xyz.fdt.ciolaflix.api.model.MediaSummary;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.catalog.CatalogService;
import xyz.fdt.ciolaflix.shared.RetryOnDeadlock;

/** Favourites and watchlist. */
@Service
@RetryOnDeadlock
class LibraryService {

    static final int PAGE_SIZE = 20;

    private final LibraryEntryRepository entries;
    private final TitleStore titles;
    private final CatalogService catalog;

    LibraryService(LibraryEntryRepository entries, TitleStore titles, CatalogService catalog) {
        this.entries = entries;
        this.titles = titles;
        this.catalog = catalog;
    }

    void add(UUID userId, ListType list, MediaType type, long tmdbId) {
        entries.addIfAbsent(userId, list, titles.require(type, tmdbId), Instant.now());
    }

    void remove(UUID userId, ListType list, MediaType type, long tmdbId) {
        entries.remove(userId, list, Title.Id.of(type, tmdbId));
    }

    MediaPage page(UUID userId, ListType list, int page, Locale locale) {
        Page<Title.Id> found = entries.findTitles(userId, list, PageRequest.of(page - 1, PAGE_SIZE));
        List<MediaKey> keys = found.map(Title.Id::toKey).getContent();
        Map<MediaKey, MediaSummary> summaries = catalog.summaries(keys, locale);
        return new MediaPage(keys.stream().map(summaries::get).filter(Objects::nonNull).toList(), page,
                found.getTotalPages(), Math.toIntExact(found.getTotalElements()));
    }

    LibraryStatus status(UUID userId) {
        List<LibraryEntryRepository.Saved> saved = entries.findAllSaved(userId);
        return new LibraryStatus(keys(saved, ListType.FAVORITE), keys(saved, ListType.WATCHLIST));
    }

    private static List<MediaKey> keys(List<LibraryEntryRepository.Saved> saved, ListType list) {
        return saved.stream().filter(entry -> entry.listType() == list).map(entry -> entry.title().toKey()).toList();
    }
}
