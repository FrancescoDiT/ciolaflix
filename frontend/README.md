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
| `NEXT_PUBLIC_STREAMING_DOMAIN` | Bare domain of the external iframe player, without `https://` (for example `player.example.org`). When empty no title can be played | none |

`BACKEND_INTERNAL_URL` and `NEXT_PUBLIC_STREAMING_DOMAIN` are both read at server startup, so the same image works in every
environment without rebuilding. `BACKEND_INTERNAL_URL` never reaches the browser; the layout passes the resolved streaming
origin to client components. For development, copy `.env.example` to `.env.local`.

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
| `src/features/` | Features: session, catalogue, detail, player, lists, account, administration |
| `src/components/` | Reusable components. `ui/` comes from shadcn/ui, `react-bits/` from React Bits |
| `src/lib/api/` | API client: `browser.ts` for user data, `server.ts` for the catalogue, with the session of whoever opens the page |
| `src/mocks/` | Fake API, shared by tests and development |

## React Bits

The components in `src/components/react-bits/` are copies, changed to use the colours of the site and no animation library. With
`prefers-reduced-motion` they do not move.

| Component | Where it is |
|---|---|
| PulseHeart | The heart of the favourites |
| DotGrid | Login, settings, users, empty lists, errors and page not found |
| RubberSegment | The tabs of the profile, and the choice of language and theme in the settings |
| CountUp | How many titles are in each list, and how many users there are |
| PixelTransition | The image of the next episode |

DotGrid draws with WebGL. Its figures are SVG paths in `dot-grid-engine.ts`, which is downloaded after the page. Where WebGL is
missing the dots are not there, and nothing else changes.

## Player

The title page displays the external player set with `NEXT_PUBLIC_STREAMING_DOMAIN` inside an `<iframe>`:
`https://<domain>/movie/{id}` for a movie and `https://<domain>/tv/{id}/{season}/{episode}` for an episode, using TMDB ids, with
`?lang=it` or `?lang=en` and optional `&startAt=` (seconds to start from). All movies and aired TV episodes are playable. Content
Security Policy `frame-src` allows that exact origin only, and the host page never accesses the iframe's `contentDocument`.

Without that domain there is no frame: the page says that the title is not available yet, and "Continue watching" leaves out the
shows whose next episode has yet to start.

The player inside the frame reports playback state with `postMessage`:

```json
{ "type": "PLAYER_EVENT", "data": { "event": "timeupdate", "currentTime": 61.2, "duration": 5400, "video_id": 27205 } }
```

| Field | Meaning |
|---|---|
| `event` | `play`, `pause`, `seeked`, `ended`, or `timeupdate` |
| `currentTime`, `duration` | Seconds. Must be finite, with `duration > 0` |
| `video_id` | Positive integer (or numeric string). It may be the provider's own id |

The title page accepts these messages with the payload under either `data` or `event`, only when `event.source` is its
own iframe and the sender origin strictly matches `NEXT_PUBLIC_STREAMING_DOMAIN` using the `Origin` API with a `new URL()`
fallback rejecting opaque `"null"` origins.

From those events it saves progress: every 15 seconds of playing, on pause, 2 seconds after the last jump, at the end, and
when the page is hidden or closed. If the video starts somewhere else than asked, or the saved position could not be read,
nothing is saved until a minute has been watched or the user jumps. A message above the video says when the session has
ended, and when five saves in a row have failed.

It also provides a resume/start-over prompt, a next-episode card 30 seconds before the end (or the last tenth of a short
video) with an 8-second auto-start countdown on `ended`, a "still watching?" prompt after three automatic starts, and a
reload prompt if the frame stays silent for 12 seconds after loading.

## Session

Without a session only the login page opens. `src/proxy.ts` asks the backend whose the access cookie is before every other page,
and leads to `/login?next=…` when it is nobody's. If the backend does not answer the page opens, and says so itself: the catalogue
and the personal data are closed by the backend, not by the proxy.

The access cookie lasts 15 minutes and only the browser can renew it, so the proxy also sends to the login page people who still have
a session. There `GuestOnly` checks it, without showing the form, and leads them back.

Tokens are in `HttpOnly` cookies that JavaScript cannot read. `session-fetch.ts` adds the CSRF header to writes and, when
the session expires, asks for a single renewal even if many requests are waiting.

The `/admin/users` page is restricted to the `admin` and `superadmin` roles. The check that protects the data is the backend's,
which answers 403; the page verifies the role before showing itself, on the server and in the browser. `src/lib/roles.ts` repeats
the backend's rule, a higher role, to show only the actions that will be accepted.
