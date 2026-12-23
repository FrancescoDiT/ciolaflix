# API contract

`openapi.yaml` is written by hand and is the single source of truth. The frontend and backend generate code from it;
generated code is neither edited nor committed.

| Side | Generator | Use |
| --- | --- | --- |
| Frontend | `openapi-typescript` + `openapi-fetch` | types and client |
| Backend | `openapi-generator-maven-plugin` (`spring`, `interfaceOnly`) | controller interfaces and DTOs |

Validation, from the repository root:

```bash
npx -y @redocly/cli@2.98.0 lint contracts/openapi.yaml --config contracts/redocly.yaml
```

## Changes

Change the contract first, then the code on both sides. A change goes in a dedicated commit (`contract: …`) that touches
only `contracts/`. Compatible additions are free; an incompatible change requires updating the frontend and backend
together.

## Main choices

- **Idempotent actions with PUT and DELETE on the resource**, instead of `POST /add` and `DELETE` with a body.
  Deleting the account is `POST /me/deletion`, because it needs the password and `DELETE` takes no body.
- **The server decides what to resume**: `/me/progress` returns the episode to play, so the client does not work out the
  next one.
- **Lists that include metadata**: `/me/favorites`, `/me/watchlist` and `/me/progress` return title and poster, so the
  client no longer makes one request per item.
- **Typed, normalised catalogue responses**, instead of raw TMDB JSON.
- **OpenAPI 3.0.3** rather than 3.1, because the Spring generator handles `nullable` better in this version.
