# Ciolaflix

A catalogue of movies and TV shows, in Italian and English: search, favourites, watchlist, and resumable playback via a
configurable external iframe player.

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

The site is on <http://localhost:8088>. Without logging in only the login page opens, and there is no sign-up: on the first start
`ADMIN_EMAIL` and `ADMIN_PASSWORD` are required, or nobody can get in. That account is the superadmin. From "Users", in the account
menu, the superadmin creates administrators and users, and the administrators create users.

On an installation that is already running, `ADMIN_EMAIL` must be the email of an existing administrator, who becomes the superadmin
at the next start: without it nobody can create administrators. The other accounts stay as they are.

In production, put the site behind a proxy that handles HTTPS: remove `COOKIES_SECURE=false` and set `OUTER_PROXY`.

An installation from before the new data model is updated by following [`docs/UPDATE.md`](docs/UPDATE.md).

### ZimaOS

At every release GitHub builds the images of the backend, the frontend and the proxy for amd64 and publishes them to ghcr.io.
[`compose.zimaos.yaml`](compose.zimaos.yaml) runs the full system from them, without the source code:

1. Copy the file and replace every `change-me`. The comments say what each value is.
2. In ZimaOS choose **+**, then *Install a customized app*, then *Import*, and paste it.

The site is on port 8088 of the server, with a new and empty database in `/DATA/AppData/ciolaflix/db`. Set
`NEXT_PUBLIC_STREAMING_DOMAIN` under `frontend` to enable playback: see below.

To update, open the settings of the app in ZimaOS and save them: it pulls the images again.

### Playback

There are no trailers. Titles are played by an external iframe player, set with `NEXT_PUBLIC_STREAMING_DOMAIN` in `.env` (or
under `frontend.environment` in `compose.zimaos.yaml`): the bare domain without `https://`, for example `player.example.org`.
It is read at startup, so restarting the frontend (`docker compose up -d`) applies changes without rebuilding. When it is empty
no title can be played, and the pages say that it is not available yet.

Movies load `https://<domain>/movie/{id}?lang={locale}` and TV episodes load
`https://<domain>/tv/{id}/{season}/{episode}?lang={locale}` (with `&startAt={seconds}` when resuming). All movies and aired TV
episodes are playable, and the backend is used only to load and save watch progress. Content Security Policy `frame-src` allows
that origin only; incoming `postMessage` events are accepted only from the player frame and that exact origin.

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

It starts a temporary system with a simulated TMDB and without an external player, and removes it. Only Docker is needed. The
tests for each side are described in their READMEs.

## Credits and licences

The licences of the components included in the frontend are in
[`frontend/THIRD_PARTY_NOTICES.md`](frontend/THIRD_PARTY_NOTICES.md). The code in this repository has no open licence: all
rights are reserved.
