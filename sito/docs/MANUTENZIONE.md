# Manutenzione del sito BR Service

Guida pratica per chi aggiorna il sito. Tutti i dati modificabili stanno in `src/data/`: non serve toccare pagine o stili.

Dopo ogni modifica:

```powershell
npm run build
```

Il comando ricostruisce il sito in `dist/` e lancia un controllo automatico (`scripts/verifica-build.mjs`) che blocca la pubblicazione se nella build finiscono dati riservati o bozze. Per vedere il risultato in locale:

```powershell
npm run preview
```

e apri <http://127.0.0.1:4322/>.

---

## 1. Cambiare un prezzo

File: `src/data/listino.ts`.

Ogni voce ha `prezzo`, `verifica`, `fonte` e `data`. I prezzi sono **in centesimi interi**: 129,00 € si scrive `12900`.

```ts
// prima (nessun prezzo pubblicato)
['folletto-vk150', 'Folletto VK150 rigenerato'],   // usa NESSUN_PREZZO

// dopo: sostituisci la voce nell'oggetto LISTINO_ARTICOLI
'folletto-vk150': {
  id: 'folletto-vk150',
  nome: 'Folletto VK150 rigenerato',
  prezzo: { tipo: 'fisso', centesimi: 12900 },   // 129,00 €
  verifica: 'approvato',
  fonte: 'Listino negozio approvato dal titolare',
  data: '2027-01-10',
},
```

Tipi di prezzo:

| Tipo | Scrittura | Come appare |
| --- | --- | --- |
| Fisso | `{ tipo: 'fisso', centesimi: 2500 }` | 25,00 € |
| Intervallo | `{ tipo: 'intervallo', minCentesimi: 3000, maxCentesimi: 6000 }` | 30,00–60,00 € |
| Non pubblicato | `{ tipo: 'da-valutare' }` | Prezzo su richiesta |

Regole che il sito applica da solo:

- senza `verifica: 'approvato'` il prezzo **non viene mai mostrato né sommato**: compare “Prezzo su richiesta”;
- un prezzo non valido (decimali, negativo, minimo maggiore del massimo) diventa “da valutare”;
- il sito non mostra mai “0 €”: se nessuna voce ha un prezzo approvato, il totale è “Da valutare in negozio”; se solo alcune ce l’hanno compare “Subtotale noto” con l’elenco delle voci da valutare;
- la diagnosi non viene sommata due volte quando è compresa nella revisione completa (`inclusaCon`);
- il prezzo fisso approvato di un prodotto aggiunge automaticamente l’offerta (`offers`) nei dati strutturati Google della scheda. Senza un prezzo certo non viene pubblicata alcuna offerta.

Gli interventi di riparazione (diagnosi, revisione, cavo, spazzole, lame, bilancia…) sono nello stesso file, nell’elenco `INTERVENTI`, con la stessa struttura.

## 2. Aggiungere un prodotto o una foto

### Foto di un prodotto esistente

1. Copia la foto in `src/assets/prodotti/` (JPG o PNG, almeno 900 px di lato, **solo foto di cui il negozio ha i diritti**: scattate in negozio o fornite dal produttore con licenza).
2. In `src/data/immagini.ts` importa il file e collegalo all’id del prodotto, con un testo alternativo che descriva ciò che si vede:

```ts
import vk150Nuova from '../assets/prodotti/folletto-vk150-negozio.jpg';
// …
'folletto-vk150': { src: vk150Nuova, alt: 'Folletto VK150 bianco e grafite sul banco del negozio', scontornata: false },
```

`scontornata: true` va usato solo per foto su fondo bianco (il sito le mostra su fondo chiaro, senza riquadro).
Il sito genera da solo le versioni WebP ridotte (`srcset`), quindi non serve preparare più formati.

### Nuovo prodotto

In `src/data/prodotti.ts` copia un blocco esistente nell’elenco e cambia `id`, `slug`, `nome`, `modello`, `linea`, `stato`, descrizioni e `quantitaMassima`. Poi:

- aggiungi la voce di prezzo in `src/data/listino.ts` (anche solo “da valutare”);
- aggiungi la foto in `src/data/immagini.ts`;
- imposta `pubblicato: true` solo quando i dati sono verificati. Con `pubblicato: false` la scheda resta in bozza: non compare né nel catalogo né nella sitemap.

La compatibilità (`compatibilita`) va indicata solo con una fonte verificabile (URL e data di consultazione), come per i sacchetti FP140/150.

### Ricambi, accessori e consumabili del fornitore

Stanno in `src/data/ricambi.ts`, una voce `ricambio({ … })` per articolo (nome, modelli compatibili, descrizione, cosa è incluso). La foto è in `src/assets/prodotti/ricambi/` con **lo stesso nome dell’`id`** (es. `cavo-di-alimentazione-7-m-per-folletto-vk140.webp`): il collegamento è automatico, non serve toccare `immagini.ts`.

- Per togliere un articolo: cancella la sua voce (e la foto).
- Per nasconderlo senza cancellarlo: in `ricambio()` non c’è il campo `pubblicato`; sposta la voce in un commento.
- **Non scrivere i codici del fornitore** né il suo nome: finirebbero nella ricerca pubblica. La build si blocca se nelle pagine compare il nome del fornitore.
- Il prezzo si aggiunge come per gli altri articoli, con l’`id` della voce in `src/data/listino.ts`; senza prezzo approvato compare “Prezzo su richiesta”.

### Foto del negozio

Le foto di ambiente sono in `src/assets/foto/` e sono usate in `src/pages/index.astro` e nelle altre pagine. Per sostituirne una, tieni lo stesso nome file (e proporzioni simili) oppure aggiorna l’`import` nella pagina.

## 3. Aggiornare gli orari

File: `src/data/negozio.ts`, sezione `orari`.

```ts
settimana: {
  1: [{ da: '08:30', a: '12:45' }, { da: '16:30', a: '19:30' }],  // lunedì
  // … 2 = martedì … 5 = venerdì
  6: [{ da: '08:30', a: '12:45' }],                                // sabato
  7: [],                                                           // domenica: chiuso
},
eccezioni: [
  { data: '2026-12-24', fasce: [{ da: '08:30', a: '12:45' }], nota: 'Vigilia di Natale' },
  { data: '2026-12-25', fasce: [], nota: 'Natale: chiuso' },
],
```

- Le ore si scrivono `HH:MM` (ora italiana).
- Le **eccezioni** (festivi, ferie, aperture straordinarie) hanno la precedenza sull’orario settimanale per quel giorno: l’indicatore “Aperto ora / Chiuso ora” ne tiene conto.
- `mostraStatoApertura: false` nasconde l’indicatore se gli orari non sono affidabili.
- Gli orari compaiono nei dati strutturati Google solo con `verifica: 'confermato'`.

## 4. Attivare WhatsApp

Il pulsante “Continua su WhatsApp” è **disattivato** finché il numero non è verificato. Il negozio deve confermare per iscritto che:

1. il numero è attivo su **WhatsApp** (meglio WhatsApp Business);
2. è il numero ufficiale che vuole ricevere le richieste.

Un numero di telefono, anche cellulare, non basta: deve essere verificato.

Poi in `src/data/negozio.ts`:

```ts
whatsapp: {
  numero: '39XXXXXXXXXX',   // prefisso 39 + numero, solo cifre, senza + né spazi
  verificato: true,
  motivoDisattivo: '…',      // testo mostrato quando il pulsante è disattivato
},
```

Il sito controlla il formato (`^[1-9]\d{7,14}$`): un numero scritto male lascia il pulsante disattivato.

Prova di verifica, **senza inviare messaggi a persone reali**: apri il preventivo, compila una richiesta, premi “Continua su WhatsApp” e controlla nella finestra di conferma che il link inizi con `https://wa.me/39…` e che il testo sia corretto. Il primo invio vero lo fa il titolare dal proprio telefono, verso il numero del negozio.

## 5. Telefono, email, dati societari

Sempre in `src/data/negozio.ts`. Ogni dato ha `verifica`: impostala a `'confermato'` quando il titolare lo conferma.

- **Telefono, email, ragione sociale e partita IVA** entrano nei dati strutturati Google solo se confermati.
- La partita IVA compare nel piè di pagina e nella privacy.

Prima di pubblicare esegui:

```powershell
npm run dati
```

Il test **fallisce finché resta un dato da confermare** ed elenca quali. Va pubblicato solo quando passa.

## 6. Domande frequenti, servizi, testi

- FAQ: `src/data/faq.ts` (domanda, risposta, fonte). Compaiono in home e nei dati strutturati FAQ.
- Servizi: `src/data/servizi.ts` (cosa portare, foto utili, come si valuta).
- Piccoli elettrodomestici e finanziamenti sono **spenti** (`attivo: false` in `negozio.ts`) perché citati solo da fonti 2023. Per riattivarli: `attivo: true` dopo conferma del titolare.

## 7. Comandi utili

| Comando | A cosa serve |
| --- | --- |
| `npm run dev` | sviluppo con aggiornamento automatico, <http://127.0.0.1:4321/> |
| `npm run build` | build di produzione in `dist/` + controllo dati riservati |
| `npm run preview` | serve la build, <http://127.0.0.1:4322/> |
| `npm test` | test unitari (prezzi, riepilogo, orari) |
| `npm run test:e2e` | test nel browser su desktop e mobile (richiede la build) |
| `npm run dati` | blocca la pubblicazione se mancano conferme |
| `npm run check` | controllo dei tipi TypeScript |
| `node scripts/screenshot.mjs` | rigenera gli screenshot in `docs/screenshot/` (con `preview` attivo) |
| `node scripts/prestazioni.mjs` | misura LCP/CLS con rete 4G lenta simulata (con `preview` attivo) |

## 8. Pubblicazione

Si pubblica **solo la cartella `dist/`**. Non vanno mai caricati `docs/`, `src/`, `archivio-2023/`, `materiali-locali/` né i file in radice del repository.

Il sito è statico: qualsiasi hosting che serve file statici va bene (anche l’hosting attuale). Le URL finiscono con `/` (`/catalogo/`): configura l’hosting perché serva `index.html` delle cartelle e `404.html` per le pagine mancanti.
