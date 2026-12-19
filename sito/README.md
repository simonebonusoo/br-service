# BR Service Nardò — sito

Nuovo sito di BR Service, ricambi, assistenza e rigenerati Folletto e Bimby a Nardò. È statico, in italiano e senza servizi a pagamento. Lo genera [Astro](https://astro.build).

## Avvio

```powershell
npm install
npm run dev        # sviluppo → http://127.0.0.1:4321/
npm run build      # build in dist/ + controllo dati riservati
npm run preview    # serve dist/ → http://127.0.0.1:4322/
```

## Pagine

| Percorso | Contenuto |
| --- | --- |
| `/` | Home: percorsi (riparare, ricambio, acquistare), prodotti in evidenza, come funziona, negozio, video, FAQ, visita |
| `/servizi/` | Riparazioni, revisione, ricambi, vendita rigenerati: cosa portare, foto utili, come si valuta |
| `/catalogo/` | Catalogo con ricerca, filtro per linea e stato, ordinamento e URL condivisibile |
| `/catalogo/<modello>/` | Scheda prodotto: quantità, aggiunta al preventivo, compatibilità con fonte |
| `/preventivo/` | Preventivo in due percorsi (riparazione/acquisto), stima in tempo reale, foto locali, riepilogo copiabile (invio WhatsApp quando attivato) |
| `/contatti/` | Indirizzo, link a Google Maps e Apple Mappe, orari con stato “aperto ora”, recapiti |
| `/privacy/` | Informativa |
| `404` | Pagina mancante con ricerca |

## Struttura

```
src/data/        ← TUTTI i dati modificabili: negozio, listino, prodotti, immagini, servizi, FAQ
src/lib/         ← logica pura e testata: prezzi (centesimi), riepilogo WhatsApp, orari, SEO
src/scripts/     ← comportamento lato browser (catalogo, scheda, preventivo, comune)
src/components/  ← intestazione, piè di pagina, schede, orari…
src/pages/       ← pagine
src/styles/      ← design system (token in global.css)
public/          ← favicon, icone, immagine social, video
tests/unit/      ← Vitest
tests/e2e/       ← Playwright + axe
tests/dati/      ← blocco di pubblicazione (npm run dati)
scripts/         ← verifica della build, screenshot, misura prestazioni
docs/            ← documentazione interna (NON pubblicare)
```

## Documentazione

- [docs/MANUTENZIONE.md](docs/MANUTENZIONE.md): cambiare un prezzo, aggiungere una foto, aggiornare orari, attivare WhatsApp
- [docs/decisioni-titolare.md](docs/decisioni-titolare.md): conferme richieste al negozio
- [docs/fonti-e-decisioni.md](docs/fonti-e-decisioni.md): inventario delle fonti, conflitti, decisioni *(riservato)*
- [docs/inventario-materiali.md](docs/inventario-materiali.md): materiali originali e loro uso
- [docs/guida-identita.html](docs/guida-identita.html): guida all’identità visiva
- [docs/report-test.md](docs/report-test.md): esito di test e verifiche
- [docs/screenshot/](docs/screenshot/): 50 screenshot a 360/390/768/1024/1440 px

## Regole del progetto

- **Nessun dato inventato.** Prezzi, garanzie, recensioni e qualifiche compaiono solo se confermati. Ogni dato in `src/data/negozio.ts` riporta fonte e stato di verifica.
- **WhatsApp resta spento** finché il numero non è verificato dal titolare.
- **Le foto del preventivo non lasciano il dispositivo.** Nessun dato personale finisce nell’URL, in log o in analytics (non ce ne sono).
- Si pubblica solo `dist/`. Il controllo `scripts/verifica-build.mjs` blocca la build se contiene recapiti non approvati, bozze o riferimenti ai materiali d’archivio.

## Pubblicazione

Ogni push sul branch `main` viene compilato e pubblicato automaticamente da Vercel (progetto `brservicenardo`, Root Directory `sito`, `npm ci` → `npm run build` → `dist`). Prima del push: `npx astro check`, `npm run build`, `npx vitest run`, `npx playwright test`.
