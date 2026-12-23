package xyz.fdt.ciolaflix.library;

import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.LibraryApi;
import xyz.fdt.ciolaflix.api.model.LibraryStatus;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaPage;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.Progress;
import xyz.fdt.ciolaflix.api.model.ProgressPage;
import xyz.fdt.ciolaflix.api.model.SaveProgressRequest;
import xyz.fdt.ciolaflix.auth.AttemptLimiter;
import xyz.fdt.ciolaflix.shared.CurrentUser;

@RestController
class LibraryController implements LibraryApi {

    private final LibraryService library;
    private final ProgressService progress;
    private final AttemptLimiter limiter;

    LibraryController(LibraryService library, ProgressService progress, AttemptLimiter limiter) {
        this.library = library;
        this.progress = progress;
        this.limiter = limiter;
    }

    @Override
    public ResponseEntity<LibraryStatus> getLibraryStatus() {
        return ResponseEntity.ok(library.status(CurrentUser.requireId()));
    }

    @Override
    public ResponseEntity<MediaPage> getFavorites(Integer page, Locale locale) {
        return ResponseEntity.ok(library.page(CurrentUser.requireId(), ListType.FAVORITE, page, locale));
    }

    @Override
    public ResponseEntity<Void> addFavorite(MediaType mediaType, Long tmdbId, String csrf) {
        return add(ListType.FAVORITE, mediaType, tmdbId);
    }

    @Override
    public ResponseEntity<Void> removeFavorite(MediaType mediaType, Long tmdbId, String csrf) {
        return remove(ListType.FAVORITE, mediaType, tmdbId);
    }

    @Override
    public ResponseEntity<MediaPage> getWatchlist(Integer page, Locale locale) {
        return ResponseEntity.ok(library.page(CurrentUser.requireId(), ListType.WATCHLIST, page, locale));
    }

    @Override
    public ResponseEntity<Void> addToWatchlist(MediaType mediaType, Long tmdbId, String csrf) {
        return add(ListType.WATCHLIST, mediaType, tmdbId);
    }

    @Override
    public ResponseEntity<Void> removeFromWatchlist(MediaType mediaType, Long tmdbId, String csrf) {
        return remove(ListType.WATCHLIST, mediaType, tmdbId);
    }

    @Override
    public ResponseEntity<ProgressPage> getProgressList(Integer page, Locale locale) {
        return ResponseEntity.ok(progress.page(CurrentUser.requireId(), page, locale));
    }

    @Override
    public ResponseEntity<Progress> getProgress(MediaType mediaType, Long tmdbId) {
        return ResponseEntity.ok(progress.get(CurrentUser.requireId(), mediaType, tmdbId));
    }

    @Override
    public ResponseEntity<Void> saveProgress(MediaType mediaType, Long tmdbId, String csrf, SaveProgressRequest body) {
        UUID userId = CurrentUser.requireId();
        limiter.beforeSavingProgress(userId);
        progress.save(userId, mediaType, tmdbId, body);
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deleteProgress(MediaType mediaType, Long tmdbId, String csrf) {
        progress.remove(CurrentUser.requireId(), mediaType, tmdbId);
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<List<Progress>> getEpisodesProgress(Long tmdbId) {
        return ResponseEntity.ok(progress.episodes(CurrentUser.requireId(), tmdbId));
    }

    private ResponseEntity<Void> add(ListType list, MediaType type, long tmdbId) {
        library.add(CurrentUser.requireId(), list, type, tmdbId);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<Void> remove(ListType list, MediaType type, long tmdbId) {
        library.remove(CurrentUser.requireId(), list, type, tmdbId);
        return ResponseEntity.noContent().build();
    }
}
