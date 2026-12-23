# Contratto API

`openapi.yaml` è scritto a mano ed è l'unica fonte di verità. Frontend e backend generano il codice da qui; il
codice generato non si modifica e non si committa.

| Lato | Generatore | Uso |
| --- | --- | --- |
| Frontend | `openapi-typescript` + `openapi-fetch` | tipi e client |
| Backend | `openapi-generator-maven-plugin` (`spring`, `interfaceOnly`) | interfacce dei controller e DTO |

Validazione, dalla radice del repository:

```bash
npx -y @redocly/cli@2.98.0 lint contracts/openapi.yaml --config contracts/redocly.yaml
```

## Modifiche

Si cambia prima il contratto, poi il codice dei due lati. Una modifica va in un commit dedicato (`contract: …`) che tocca
solo `contracts/`. Le aggiunte compatibili sono libere; una modifica incompatibile richiede di aggiornare insieme
frontend e backend.

## Scelte principali

- **Azioni idempotenti con PUT e DELETE sulla risorsa**, al posto di `POST /add` e `DELETE` con body.
- **Liste con metadati inclusi**: `/me/favorites`, `/me/watchlist` e `/me/progress` restituiscono titolo e locandina,
  quindi il client non fa più una richiesta per ogni elemento.
- **Risposte del catalogo tipizzate e normalizzate**, al posto del JSON grezzo di TMDB.
- **OpenAPI 3.0.3** e non 3.1, perché il generatore Spring gestisce meglio `nullable` in questa versione.
