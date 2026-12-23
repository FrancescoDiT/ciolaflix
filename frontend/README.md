# Ciolaflix frontend

Next.js 16, React 19, Tailwind 4, shadcn/ui and five effects from React Bits. The API types are generated from
`../contracts/openapi.yaml` and are not in the repository.

## Startup

You need Node.js 22 or later.

```bash
npm ci
npm run dev:mock   # interface on http://localhost:3000 with fake data, no backend
npm run dev        # uses the backend set in BACKEND_INTERNAL_URL
```

Change the port with `PORT=3100 npm run dev:mock`. The mock answers on port 4010 (`MOCK_PORT`). The test accounts are in
`src/mocks/accounts.ts`; `limit@example.com` simulates too many attempts, and searching for `error502` simulates a
catalogue failure.

In development `/it/dev/ui` shows every component. The page does not exist in the production build.

## Variables

| Name | Use | Default |
|---|---|---|
| `BACKEND_INTERNAL_URL` | Backend address as seen by the Next.js server | `http://localhost:8080` |
| `MEDIA_ORIGINS` | Space-separated origins, besides the site's own, from which the player may load mp4 and hls files | none |

They are read at startup, so the same image works in every environment. None of them reaches the browser. For
development, copy `.env.example` to `.env.local`.

`API_REWRITE=1` makes Next.js forward `/api/v1` in production too, and is only for the tests: in the full system the
reverse proxy does it.

## Checks

```bash
npm run check                      # lint, types, tests and build
npx playwright install chromium    # only the first time
npm run e2e                        # journeys and accessibility, on the production build with the mock
```

The tests use ports 3210 and 4020 (`E2E_PORT`, `E2E_MOCK_PORT`) and need no Internet access.

## Image

From the repository root:

```bash
docker build -f frontend/Dockerfile -t ciolaflix-frontend .
```

## Structure

| Folder | Contents |
|---|---|
| `messages/` | Italian and English text. A test checks that keys and placeholders match |
| `src/app/[locale]/` | Pages |
| `src/app/embed/` | Player pages, shown in a frame by the title pages |
| `src/features/` | Features: session, catalogue, detail, player, lists, account, administration |
| `src/components/` | Reusable components. `ui/` comes from shadcn/ui, `react-bits/` from React Bits |
| `src/lib/api/` | API client: `browser.ts` for user data, `server.ts` for the public catalogue |
| `src/mocks/` | Fake API, shared by tests and development |

## React Bits

The components in `src/components/react-bits/` are copies, changed to use the colours of the site and no animation library. With
`prefers-reduced-motion` they do not move.

| Component | Where it is |
|---|---|
| PulseHeart | The heart of the favourites |
| DotGrid | Login, sign up, settings, users, empty lists, errors and page not found |
| RubberSegment | The tabs of the profile, and the choice of language and theme in the settings |
| CountUp | How many titles are in each list, and how many users there are |
| PixelTransition | The image of the next episode |

DotGrid draws with WebGL. Its figures are SVG paths in `dot-grid-engine.ts`, which is downloaded after the page. Where WebGL is
missing the dots are not there, and nothing else changes.

## Player

The video is on a page of its own, which the title page shows in a frame:

- `/embed/movie/{id}` for a movie, `/embed/tv/{id}/{season}/{episode}` for an episode, with TMDB ids;
- `?lang=it` or `?lang=en` for the language, `?startAt=` for the second to start from.

These pages play what `GET /playback` answers, that is the files in the operator's manifest, and nothing else. How to add a file
is in the [main README](../README.md#your-own-files). The content security policy allows frames from the same origin only, and only
this site can frame the player pages.

The player page tells the page around it what happens with `postMessage`, only to its own origin:

```json
{ "type": "PLAYER_EVENT", "data": { "event": "timeupdate", "currentTime": 61.2, "duration": 5400, "video_id": 27205 } }
```

| Field | Meaning |
|---|---|
| `event` | `play`, `pause`, `seeked`, `ended`, or `timeupdate`, sent at most once a second while playing |
| `currentTime`, `duration` | Seconds. Nothing is sent until the duration is known |
| `video_id` | TMDB id of the movie or, for an episode, of the show |

At the end only `ended` is sent, without a `pause`. A file that stops well before its declared duration, as after an interrupted
upload, is an error and not an `ended`: it must not count as watched. When the browser wants a click before it plays, a `pause`
is sent without a `play`. Reaching `startAt` does not count as `seeked`.

HLS plays with the quality that suits the connection, without a menu. hls.js is downloaded only for it, except in Safari, which
reads it by itself. Where the storage does not answer `Range` requests the browser cannot jump: the video starts from the
beginning, whatever `startAt` says, and the position bar cannot be moved.

The title page accepts these messages only from its own frame. From them it saves the position: every 15 seconds of playing, on
pause, 2 seconds after the last jump, at the end, and when the page is hidden or closed. If the video starts somewhere else than
asked, or the saved position could not be read, nothing is saved until a minute has been watched or the user jumps. A message above
the video says when the session has ended, and when five saves in a row have failed.

A next episode without a file is not offered: the button of the show says that it is not available yet, and "Continue watching"
leaves the show out until the file is there.

## Session

Tokens are in `HttpOnly` cookies that JavaScript cannot read. `session-fetch.ts` adds the CSRF header to writes and, when
the session expires, asks for a single renewal even if many requests are waiting.

The `/admin/users` page is restricted to the `admin` role. The check that protects the data is the backend's, which
answers 403; the page verifies the role before showing itself, on the server and in the browser.
