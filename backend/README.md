# Backend di Ciolaflix

API REST in Spring Boot 4 e Java 25, con MariaDB. Il contratto è [`contracts/openapi.yaml`](../contracts/openapi.yaml):
a ogni build Maven ne genera le interfacce dei controller e i DTO, che non si modificano a mano.

## Avvio in sviluppo

Servono Java 25, Docker e un token di lettura di TMDB.

```bash
cd backend
cp .env.example .env        # poi inserire JWT_SECRET e TMDB_API_TOKEN
docker compose -f compose.dev.yaml up -d --wait
set -a; . ./.env; set +a
./mvnw spring-boot:run
```

Il servizio risponde su `http://localhost:8080/api/v1`; lo stato è su `/actuator/health`.

## Variabili

| Nome | Obbligatoria | Significato |
| --- | --- | --- |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | sì | Connessione a MariaDB. Flyway crea lo schema all'avvio |
| `JWT_SECRET` | sì | Firma dei token di accesso, almeno 32 byte casuali |
| `TMDB_API_TOKEN` | sì | "API Read Access Token" di TMDB |
| `TMDB_API_URL` | no | Predefinito `https://api.themoviedb.org/3` |
| `PORT` | no | Predefinito `8080` |
| `COOKIES_SECURE` | no | Predefinito `true`. `false` solo in sviluppo senza HTTPS |
| `ACCESS_TOKEN_TTL` | no | Predefinito `15m` |
| `SIGNUP_LIMIT_PER_IP` | no | Registrazioni per IP ogni 15 minuti, predefinito `20` |
| `TRUSTED_PROXIES` | no | Espressione regolare sugli IP dei reverse proxy fidati, predefinito loopback |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | no | Primo amministratore, creato all'avvio se l'email non è registrata. Almeno 12 caratteri |
| `PLAYBACK_MANIFEST` | no | File dei titoli di cui si hanno i diritti, vedi [`playback.example.yaml`](playback.example.yaml) |

## Test

```bash
./mvnw verify
```

I test usano una MariaDB vera, avviata da Testcontainers, e un TMDB simulato. Senza accesso a Docker si può indicare
un database vuoto, **che i test svuotano**, con `TEST_DB_URL`, `TEST_DB_USERNAME` e `TEST_DB_PASSWORD`.

Ogni risposta ricevuta da `ApiClient` è convalidata contro il contratto. `ContractTest` fallisce se il contratto
dichiara un'operazione che il test non chiama con successo.

## Immagine

Dalla radice del repository, perché serve anche `contracts/`:

```bash
docker build -f backend/Dockerfile -t ciolaflix-backend .
```

Il container gira con un utente non root, scrive log JSON e alla chiusura completa le richieste in corso. Dargli almeno
30 secondi prima di forzarne l'arresto.

## Struttura

| Package | Contenuto |
| --- | --- |
| `auth` | Registrazione, accesso, rotazione dei refresh token, limite ai tentativi |
| `profile` | Profilo dell'utente |
| `admin` | Elenco degli utenti, riservato al ruolo `admin` |
| `catalog` | Client TMDB, cache e normalizzazione |
| `library` | Preferiti, lista da vedere e avanzamento |
| `playback` | File autorizzati e trailer ufficiali |
| `shared` | Errori, sicurezza e configurazione web |

## Da sapere

- Il ruolo sta nel token di accesso: togliere `admin` a un utente ha effetto entro 15 minuti. Un utente già registrato si
  promuove solo dal database: `update users set role = 'ADMIN' where email = '…'`.
- Le scritture richiedono l'header `X-XSRF-TOKEN` con il valore del cookie `XSRF-TOKEN`, che si ottiene da
  `GET /auth/csrf`.
- Le operazioni che rispondono 204 dichiarano solo `application/problem+json`: un client che invia
  `Accept: application/json` riceve 406. Usare `*/*`, come fa `fetch`, o elencare entrambi i tipi.
