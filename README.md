# Ciolaflix

A catalogue of movies and TV shows, in Italian and English: search, favourites, watchlist, and resumable playback via a
configurable external iframe player (with a local manifest-based fallback for files the operator has rights to).

- **Frontend**: Next.js, TypeScript, Tailwind, shadcn/ui
- **Backend**: Spring Boot, Java 25, Spring Security with JWT, MariaDB
- **Contract**: OpenAPI, from which the types of both sides are generated

## Startup

You need Docker with Compose and a free read token from [TMDB](https://www.themoviedb.org/settings/api).

```bash
cp .env.example .env
```

Fill in the values in `.env`, then:

```bash
docker compose up --build --wait
```

The site is on <http://localhost:8088>. Seeing the registered users requires an administrator: set `ADMIN_EMAIL` and
`ADMIN_PASSWORD` before starting, log in and open "Users" from the account menu.

In production, put the site behind a proxy that handles HTTPS: remove `COOKIES_SECURE=false` and set `OUTER_PROXY`.

An installation from before the new data model is updated by following [`docs/UPDATE.md`](docs/UPDATE.md).

### Playback

There are no trailers. Playback works in two modes depending on `NEXT_PUBLIC_STREAMING_DOMAIN` in `.env`:

- **External iframe player** (when `NEXT_PUBLIC_STREAMING_DOMAIN` is set): set it to the bare domain without `https://`, for
  example `player.example.org`, then rebuild the frontend with `docker compose up --build --wait`. Movies load
  `https://<domain>/movie/{id}?lang={locale}` and TV episodes load `https://<domain>/tv/{id}/{season}/{episode}?lang={locale}`
  (with `&startAt={seconds}` when resuming). All movies and aired TV episodes are playable without `PLAYBACK_MANIFEST`, and
  the backend is used only to load and save watch progress. Content Security Policy `frame-src` allows `'self'` and that
  origin; incoming `postMessage` events are accepted only from the player frame, that exact origin, and the matching TMDB
  `video_id`.
- **Local player fallback** (when `NEXT_PUBLIC_STREAMING_DOMAIN` is empty): the site plays only the files listed in your
  manifest, in its own `/embed` player. A title without a file says that it is not available yet.

#### Local player fallback (your own files)

When `NEXT_PUBLIC_STREAMING_DOMAIN` is empty, add only files you have the rights to. Nothing in the code has to change.

The first time:

1. create a folder for the videos, for example `media` next to `compose.yaml`;
2. in `.env` set `MEDIA_DIR=./media` and `PLAYBACK_MANIFEST=/media/playback.yaml`. The first is the folder on your computer:
   without `./` or a full path, Docker looks for one of its volumes instead. The second is the manifest as the backend sees it;
3. create `media/playback.yaml`, the manifest, with the titles as shown below.

To add a movie:

1. copy the video into the folder, for example `media/my-film.mp4`. Every browser plays mp4 files with H.264 video and AAC audio.
   The name must have no spaces and the extension must be in lower case;
2. find its TMDB id: it is the number in the address of its page, such as `775` in `/en/movies/775`;
3. add it to the manifest:

   ```yaml
   titles:
     - mediaType: movie
       tmdbId: 775
       format: mp4
       url: /media/my-film.mp4
       rights: Public domain
   ```

To add an episode, do the same with the id of the show, such as `1396` in `/en/tv/1396`, and say which episode it is. Each
episode is an entry of its own, in the same `titles` list:

```yaml
  - mediaType: tv
    tmdbId: 1396
    season: 1
    episode: 1
    format: hls
    url: /media/my-show/s01e01/index.m3u8
    rights: Own work
```

`format` is `mp4` for a single file, or `hls` for a video cut into pieces: the address is then that of its `.m3u8` playlist, with
the pieces in the same folder. `rights` is required and says why you can show the video.

Then apply the changes: `docker compose up -d` after changing `.env`, `docker compose restart backend` after changing the
manifest. Then open the page of the title and press "Watch". A mistake in the manifest stops the backend, and
`docker compose logs backend` says which title it is in. The manifest must be readable by every user
(`chmod a+r media/playback.yaml`), and visitors cannot download it.

The videos can also be on a separate storage platform with a domain of its own. To use it:

1. upload the videos there with the same path as in the manifest: `/media/my-film.mp4` goes into a folder called `media`;
2. leave only `playback.yaml` in the folder on your computer. It does not change;
3. in `.env` set `MEDIA_DOMAIN` to the domain, without `https://`, such as `media.example.org`, and run `docker compose up -d`.

The video of `/media/my-film.mp4` is then loaded from `https://media.example.org/media/my-film.mp4`. The platform must:

- serve the files over HTTPS to anyone, without a login;
- answer requests for a part of a file (`Range`). Otherwise a video can only be watched from the start, and Safari does not play it;
- send the right `Content-Type`: `video/mp4` for mp4 files, `application/vnd.apple.mpegurl` for `.m3u8` playlists;
- for HLS, also allow requests from the site's address (CORS), with the header
  `Access-Control-Allow-Origin: https://www.example.org`, where the address is that of your site.

A video on yet another domain is listed in the manifest with its complete `https://` address, and `MEDIA_ORIGINS` in `.env` must
contain that domain, this time with `https://`. The same goes for a domain that the platform redirects to. If there is more than
one, separate them with a space.

If the player says that the video is not loading, open the address of the file in the browser. If the browser cannot open it
either, the problem is in the file or in the platform. If it can, its console, on the page of the title, says what is missing:

- `Content Security Policy`: the domain is not in `MEDIA_DOMAIN` or `MEDIA_ORIGINS`;
- `CORS`: the last point of the list above is not done.

[`backend/playback.example.yaml`](backend/playback.example.yaml) lists every field.

## Structure

| Folder | Contents |
| --- | --- |
| [`contracts/`](contracts/README.md) | OpenAPI contract, the single source of truth |
| [`backend/`](backend/README.md) | API |
| [`frontend/`](frontend/README.md) | Interface |
| `infra/` | Reverse proxy |
| `e2e/` | Tests on the full system |

## Tests

```bash
./e2e/run.sh
```

It starts a temporary system with a simulated TMDB, leaves `NEXT_PUBLIC_STREAMING_DOMAIN` unset to exercise the local player
fallback with videos on the site and then on a separate platform, and removes it. Only Docker is needed. The tests for each
side are described in their READMEs.

## Credits and licences

Title data and images come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.

The licences of the components included in the frontend are in
[`frontend/THIRD_PARTY_NOTICES.md`](frontend/THIRD_PARTY_NOTICES.md). The code in this repository has no open licence: all
rights are reserved.
