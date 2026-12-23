# Ciolaflix

Catalogo di film e serie TV, in italiano e in inglese: ricerca, preferiti, lista da vedere, trailer ufficiali e ripresa
della visione per i file di cui il gestore ha i diritti.

- **Frontend**: Next.js, TypeScript, Tailwind, shadcn/ui
- **Backend**: Spring Boot, Java 25, Spring Security con JWT, MariaDB
- **Contratto**: OpenAPI, da cui si generano i tipi di entrambi

## Avvio

Servono Docker con Compose e un token di lettura gratuito di
[TMDB](https://www.themoviedb.org/settings/api).

```bash
cp .env.example .env
```

Inserire i valori in `.env`, poi:

```bash
docker compose up --build --wait
```

Il sito è su <http://localhost:8088>. Per vedere gli utenti registrati serve un amministratore: impostare
`ADMIN_EMAIL` e `ADMIN_PASSWORD` prima dell'avvio, accedere e aprire "Utenti" dal menu dell'account.

In produzione il sito va messo dietro un proxy che gestisce HTTPS: togliere `COOKIES_SECURE=false` e impostare
`OUTER_PROXY`.

### File propri

Senza configurazione si vedono solo i trailer. Per i file di cui si hanno i diritti:

1. mettere i video in una cartella e indicarla con `MEDIA_DIR`;
2. aggiungervi `playback.yaml`, sul modello di [`backend/playback.example.yaml`](backend/playback.example.yaml), con
   indirizzi come `/media/film.mp4`;
3. impostare `PLAYBACK_MANIFEST=/media/playback.yaml` e riavviare.

## Struttura

| Cartella | Contenuto |
| --- | --- |
| [`contracts/`](contracts/README.md) | Contratto OpenAPI, unica fonte di verità |
| [`backend/`](backend/README.md) | API |
| [`frontend/`](frontend/README.md) | Interfaccia |
| `infra/` | Reverse proxy |
| `e2e/` | Prove sul sistema completo |

## Prove

```bash
./e2e/run.sh
```

Avvia un sistema temporaneo con TMDB simulato, esegue le prove due volte e lo elimina. Serve solo Docker. Le prove di
ciascun lato sono descritte nei rispettivi README.

## Crediti e licenze

Dati e immagini dei titoli provengono da TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.

Le licenze dei componenti inclusi nel frontend sono in
[`frontend/THIRD_PARTY_NOTICES.md`](frontend/THIRD_PARTY_NOTICES.md). Il codice di questo repository non ha una licenza
aperta: tutti i diritti sono riservati.
