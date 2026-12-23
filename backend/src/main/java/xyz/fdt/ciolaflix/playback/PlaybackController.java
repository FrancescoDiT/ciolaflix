package xyz.fdt.ciolaflix.playback;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.PlaybackApi;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.PlaybackSource;
import xyz.fdt.ciolaflix.api.model.PlaybackSource.KindEnum;
import xyz.fdt.ciolaflix.shared.ApiException;

@RestController
class PlaybackController implements PlaybackApi {

    private final List<PlaybackProvider> providers;

    PlaybackController(List<PlaybackProvider> providers) {
        this.providers = providers;
    }

    @Override
    public ResponseEntity<PlaybackSource> getPlayback(MediaType mediaType, Long tmdbId, Integer seasonNumber,
            Integer episodeNumber, Locale locale) {
        boolean incomplete = (seasonNumber == null) != (episodeNumber == null);
        if (incomplete || (mediaType == MediaType.MOVIE && seasonNumber != null)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_EPISODE,
                    "Season and episode go together and only apply to tv");
        }
        PlaybackProvider.Target target = new PlaybackProvider.Target(mediaType, tmdbId, seasonNumber, episodeNumber);
        return ResponseEntity.ok(providers.stream().flatMap(provider -> provider.find(target, locale).stream())
                .findFirst().orElseGet(() -> new PlaybackSource(KindEnum.NONE, null, null)));
    }
}
