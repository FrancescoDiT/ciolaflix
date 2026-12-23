package xyz.fdt.ciolaflix.playback;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.dataformat.yaml.YAMLMapper;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.PlaybackSource;
import xyz.fdt.ciolaflix.api.model.PlaybackSource.KindEnum;

/** Files the operator has the right to distribute, listed in a manifest. An invalid manifest stops the startup. */
@Component
class AuthorizedLibrary {

    /** Season and episode are null for movies and for a TV show as a whole. */
    record Target(MediaType mediaType, long tmdbId, Integer season, Integer episode) {
    }

    private record Manifest(List<Item> titles) {
    }

    private record Item(MediaType mediaType, Long tmdbId, Integer season, Integer episode, String format, String url,
            String rights) {
    }

    private final Map<Target, PlaybackSource> sources = new HashMap<>();
    /** Put before the addresses that are only a path. Empty means the site itself. */
    private final String storage;

    AuthorizedLibrary(@Value("${ciolaflix.playback.manifest}") String manifest,
            @Value("${ciolaflix.playback.media-domain}") String mediaDomain) {
        if (!mediaDomain.matches("(?i)([a-z0-9.-]+(:\\d+)?)?")) {
            throw new IllegalStateException("MEDIA_DOMAIN must be only a domain, such as media.example.org");
        }
        storage = mediaDomain.isEmpty() ? "" : "https://" + mediaDomain;
        if (manifest.isBlank()) {
            return;
        }
        List<Item> items = read(Path.of(manifest)).titles();
        if (items == null) {
            throw new IllegalStateException("Playback manifest " + manifest + ": 'titles' is missing");
        }
        for (int i = 0; i < items.size(); i++) {
            try {
                add(items.get(i));
            } catch (IllegalArgumentException e) {
                throw new IllegalStateException(
                        "Playback manifest " + manifest + ", title " + (i + 1) + ": " + e.getMessage(), e);
            }
        }
    }

    Optional<PlaybackSource> find(Target target) {
        return Optional.ofNullable(sources.get(target));
    }

    private static Manifest read(Path path) {
        if (!Files.isReadable(path)) {
            throw new IllegalStateException("Playback manifest " + path + " cannot be read");
        }
        try {
            Manifest manifest = YAMLMapper.builder().enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build()
                    .readValue(path.toFile(), Manifest.class);
            return manifest == null ? new Manifest(null) : manifest;
        } catch (JacksonException e) {
            throw new IllegalStateException("Playback manifest " + path + " is not valid: " + e.getMessage(), e);
        }
    }

    private void add(Item item) {
        require(item != null, "is empty");
        require(item.mediaType() != null, "'mediaType' is missing");
        require(item.tmdbId() != null && item.tmdbId() > 0, "'tmdbId' must be a positive number");
        if (item.mediaType() == MediaType.TV) {
            require(item.season() != null && item.episode() != null, "'season' and 'episode' are required for tv");
        } else {
            require(item.season() == null && item.episode() == null, "'season' and 'episode' are only for tv");
        }
        require(item.rights() != null && !item.rights().isBlank(), "'rights' is missing");
        require(isAllowed(item.url()), "'url' must be HTTPS or start with a single '/'");
        PlaybackSource source = new PlaybackSource(kind(item.format()),
                item.url().startsWith("/") ? storage + item.url() : item.url());
        Target target = new Target(item.mediaType(), item.tmdbId(), item.season(), item.episode());
        require(sources.putIfAbsent(target, source) == null, "is a duplicate");
    }

    private static KindEnum kind(String format) {
        return switch (format) {
            case "hls" -> KindEnum.HLS;
            case "mp4" -> KindEnum.MP4;
            case null, default -> throw new IllegalArgumentException("'format' must be hls or mp4");
        };
    }

    private static boolean isAllowed(String url) {
        if (url == null) {
            return false;
        }
        URI uri = URI.create(url);
        return uri.isAbsolute() ? "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null
                : url.startsWith("/") && uri.getRawAuthority() == null && !url.startsWith("//");
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new IllegalArgumentException(message);
        }
    }
}
