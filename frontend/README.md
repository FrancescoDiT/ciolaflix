# Ciolaflix frontend

Next.js 16, React 19, Tailwind 4, shadcn/ui and two React Bits effects. The API types are generated from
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
| `MEDIA_ORIGINS` | Space-separated origins from which the player may load mp4 and hls files | none |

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
| `src/features/` | Features: session, catalogue, detail, player, lists, account, administration |
| `src/components/` | Reusable components. `ui/` comes from shadcn/ui, `react-bits/` from React Bits |
| `src/lib/api/` | API client: `browser.ts` for user data, `server.ts` for the public catalogue |
| `src/mocks/` | Fake API, shared by tests and development |

## Session

Tokens are in `HttpOnly` cookies that JavaScript cannot read. `session-fetch.ts` adds the CSRF header to writes and, when
the session expires, asks for a single renewal even if many requests are waiting.

The `/admin/users` page is restricted to the `admin` role. The check that protects the data is the backend's, which
answers 403; the page verifies the role before showing itself, on the server and in the browser.
