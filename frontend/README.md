# Frontend di Ciolaflix

Next.js 16, React 19, Tailwind 4, shadcn/ui e due effetti di React Bits. I tipi dell'API sono generati da
`../contracts/openapi.yaml` e non sono nel repository.

## Avvio

Serve Node.js 22 o successivo.

```bash
npm ci
npm run dev:mock   # interfaccia su http://localhost:3000 con dati finti, senza backend
npm run dev        # usa il backend indicato da BACKEND_INTERNAL_URL
```

La porta si cambia con `PORT=3100 npm run dev:mock`. Il mock risponde sulla porta 4010 (`MOCK_PORT`). Gli account di
prova sono in `src/mocks/accounts.ts`; `limit@example.com` simula troppi tentativi e la ricerca `errore502` simula un
guasto del catalogo.

In sviluppo `/it/dev/ui` mostra tutti i componenti. La pagina non esiste nella build di produzione.

## Variabili

| Nome | Uso | Predefinito |
|---|---|---|
| `BACKEND_INTERNAL_URL` | Indirizzo del backend visto dal server Next.js | `http://localhost:8080` |
| `MEDIA_ORIGINS` | Origini, separate da spazi, da cui il player può caricare file mp4 e hls | nessuna |

Si leggono all'avvio, quindi la stessa immagine vale per ogni ambiente. Nessuna arriva al browser. Per lo sviluppo si
copia `.env.example` in `.env.local`.

`API_REWRITE=1` fa inoltrare `/api/v1` a Next.js anche in produzione e serve solo alle prove: nel sistema completo se ne
occupa il reverse proxy.

## Controlli

```bash
npm run check                      # lint, tipi, test e build
npx playwright install chromium    # solo la prima volta
npm run e2e                        # percorsi e accessibilità, sulla build di produzione con il mock
```

Le prove usano le porte 3210 e 4020 (`E2E_PORT`, `E2E_MOCK_PORT`) e non hanno bisogno di Internet.

## Immagine

Dalla radice del repository:

```bash
docker build -f frontend/Dockerfile -t ciolaflix-frontend .
```

## Struttura

| Cartella | Contenuto |
|---|---|
| `messages/` | Testi in italiano e inglese. Un test controlla che chiavi e segnaposto coincidano |
| `src/app/[locale]/` | Pagine |
| `src/features/` | Funzioni: sessione, catalogo, dettaglio, player, liste, account, amministrazione |
| `src/components/` | Componenti riusabili. `ui/` viene da shadcn/ui, `react-bits/` da React Bits |
| `src/lib/api/` | Client dell'API: `browser.ts` per i dati dell'utente, `server.ts` per il catalogo pubblico |
| `src/mocks/` | API finta, la stessa per test e sviluppo |

## Sessione

I token stanno in cookie `HttpOnly` che JavaScript non legge. `session-fetch.ts` aggiunge l'header CSRF alle scritture e,
quando la sessione scade, chiede un solo rinnovo anche se le richieste in attesa sono molte.

La pagina `/admin/users` è riservata al ruolo `admin`. Il controllo che protegge i dati è quello del backend, che risponde
403; la pagina verifica il ruolo prima di mostrarsi, sul server e nel browser.
