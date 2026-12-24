# Ciolaflix backend

REST API in Spring Boot 4 and Java 25, with MariaDB. The contract is
[`contracts/openapi.yaml`](../contracts/openapi.yaml): on every build Maven generates the controller interfaces and DTOs
from it, and those are never edited by hand.

## Development

You need Java 25, Docker and a TMDB read token.

```bash
cd backend
cp .env.example .env
```

Fill in `JWT_SECRET` and `TMDB_API_TOKEN` in `.env`, then:

```bash
docker compose -f compose.dev.yaml up -d --wait
set -a; . ./.env; set +a
./mvnw spring-boot:run
```

The service answers on `http://localhost:8080/api/v1`; its health is on `/actuator/health`.

## Variables

| Name | Required | Meaning |
| --- | --- | --- |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | yes | MariaDB connection. Flyway creates the schema at startup |
| `JWT_SECRET` | yes | Signs the access tokens, at least 32 random bytes |
| `TMDB_API_TOKEN` | yes | TMDB "API Read Access Token" |
| `TMDB_API_URL` | no | Default `https://api.themoviedb.org/3` |
| `PORT` | no | Default `8080` |
| `COOKIES_SECURE` | no | Default `true`. `false` only in development without HTTPS |
| `ACCESS_TOKEN_TTL` | no | Default `15m` |
| `TRUSTED_PROXIES` | no | Regular expression for the IPs of trusted reverse proxies, default loopback |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | on the first start | The superadmin, created at startup if the email is not registered. At least 12 characters. An administrator who already has that email becomes the superadmin and keeps their password |

## Tests

```bash
./mvnw verify
```

The tests use a real MariaDB, started by Testcontainers, and a simulated TMDB. Without access to Docker you can point them
at an empty database, **which the tests wipe**, with `TEST_DB_URL`, `TEST_DB_USERNAME` and `TEST_DB_PASSWORD`.

Every response received by `ApiClient` is validated against the contract. `ContractTest` fails if the contract declares an
operation that the test does not call successfully.

## Image

From the repository root, because `contracts/` is needed too:

```bash
docker build -f backend/Dockerfile -t ciolaflix-backend .
```

The container runs as a non-root user, writes JSON logs and completes in-flight requests when it shuts down. Give it at
least 30 seconds before forcing it to stop.

## Structure

| Package | Contents |
| --- | --- |
| `auth` | Accounts, sessions, refresh token rotation, attempt limits |
| `profile` | User profile, password change, account deletion |
| `admin` | User list and management, restricted to administrators |
| `catalog` | TMDB client, cache and normalisation |
| `library` | Favourites, watchlist, positions and "continue watching" |
| `shared` | Errors, security and web configuration |

## Good to know

- Only `/auth/**` and the health check answer without a session. There is no sign-up: administrators create the accounts.
- Whoever creates, renames, deletes an account or sets its password must have a higher role (`Role.canManage`): an admin
  acts on users, the superadmin on users and admins. The superadmin comes only from `ADMIN_EMAIL`. Changing that email adds
  another superadmin: the previous one keeps the role until it is changed in the database.
- Role and session are read from the database on every request, so changes take effect at once. An already registered user
  can only be promoted from the database: `update users set role = 'ADMIN' where email = '…'`. To sign someone out
  everywhere, give them a new password or delete their rows from `sessions`.
- `ciolaflix.security` logs the decisions about access, with the user id and the `traceId` of the request.
- Applied migrations are never edited, comments included: Flyway checks them at startup.
- Writes require the `X-XSRF-TOKEN` header with the value of the `XSRF-TOKEN` cookie, which comes from `GET /auth/csrf`.
- Operations that answer 204 declare only `application/problem+json`: a client that sends `Accept: application/json` gets
  a 406. Use `*/*`, as `fetch` does, or list both types.
