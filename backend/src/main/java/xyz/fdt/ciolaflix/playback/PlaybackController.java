package xyz.fdt.ciolaflix.playback;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.PlaybackApi;
import xyz.fdt.ciolaflix.api.model.ErrorCode;
import xyz.fdt.ciolaflix.api.model.MediaType;
import xyz.fdt.ciolaflix.api.model.PlaybackSource;
import xyz.fdt.ciolaflix.api.model.PlaybackSource.KindEnum;
import xyz.fdt.ciolaflix.shared.ApiException;

@RestController
class PlaybackController implements PlaybackApi {

    private final AuthorizedLibrary library;

    PlaybackController(AuthorizedLibrary library) {
        this.library = library;
    }

    @Override
    public ResponseEntity<PlaybackSource> getPlayback(MediaType mediaType, Long tmdbId, Integer seasonNumber,
            Integer episodeNumber) {
        boolean incomplete = (seasonNumber == null) != (episodeNumber == null);
        if (incomplete || (mediaType == MediaType.MOVIE && seasonNumber != null)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_EPISODE,
                    "Season and episode go together and only apply to tv");
        }
        return ResponseEntity.ok(library
                .find(new AuthorizedLibrary.Target(mediaType, tmdbId, seasonNumber, episodeNumber))
                .orElseGet(() -> new PlaybackSource(KindEnum.NONE, null)));
    }
}
