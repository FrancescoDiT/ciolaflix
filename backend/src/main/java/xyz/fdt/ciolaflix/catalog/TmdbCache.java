package xyz.fdt.ciolaflix.catalog;

import com.github.benmanes.caffeine.cache.AsyncCache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Expiry;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/**
 * Cache of the TMDB responses. It is asynchronous so that a slow response does not block other keys. Errors are not
 * cached; titles that do not exist are, briefly.
 */
@Component
public class TmdbCache {

    record Key(String path, Map<String, String> params) {
    }

    private record Entry(Optional<?> value, Duration ttl) {
    }

    private static final Duration MISSING_TTL = Duration.ofMinutes(5);

    private final Executor executor = Executors.newVirtualThreadPerTaskExecutor();
    private final AsyncCache<Key, Entry> cache = Caffeine.newBuilder()
            .maximumSize(3_000)
            .expireAfter(Expiry.<Key, Entry>creating((key, entry) -> entry.ttl()))
            .buildAsync();

    @SuppressWarnings("unchecked") // TmdbClient always associates each key with the same type
    <T> Optional<T> get(Key key, Duration ttl, Supplier<Optional<T>> loader) {
        try {
            return (Optional<T>) cache.get(key, (k, unused) -> CompletableFuture.supplyAsync(() -> {
                Optional<T> value = loader.get();
                return new Entry(value, value.isPresent() ? ttl : MISSING_TTL);
            }, executor)).join().value();
        } catch (CompletionException e) {
            throw e.getCause() instanceof RuntimeException cause ? cause : e;
        }
    }

    public void clear() {
        cache.synchronous().invalidateAll();
    }
}
