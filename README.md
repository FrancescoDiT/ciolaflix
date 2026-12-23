# Ciolaflix

A catalogue of movies and TV shows, in Italian and English: search, favourites, watchlist, official trailers, and resumable
playback for the files the operator has rights to.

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

### Your own files

Without configuration only trailers are available. For files you have the rights to:

1. put the videos in a folder and point `MEDIA_DIR` to it;
2. add a `playback.yaml` there, modelled on [`backend/playback.example.yaml`](backend/playback.example.yaml), with
   addresses such as `/media/film.mp4`;
3. set `PLAYBACK_MANIFEST=/media/playback.yaml` and restart.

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

It starts a temporary system with a simulated TMDB, runs the tests twice and removes it. Only Docker is needed. The tests
for each side are described in their READMEs.

## Credits and licences

Title data and images come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.

The licences of the components included in the frontend are in
[`frontend/THIRD_PARTY_NOTICES.md`](frontend/THIRD_PARTY_NOTICES.md). The code in this repository has no open licence: all
rights are reserved.
