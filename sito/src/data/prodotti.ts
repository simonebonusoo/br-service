/**
 * CATALOGO — articoli mostrati nel sito.
 *
 * Regole editoriali (dal brief):
 *  - ogni modello ha una foto propria, mai condivisa con un altro modello (la versione nuova e
 *    quella rigenerata dello stesso modello usano la stessa foto); senza foto di diritti certi
 *    la scheda mostra il segnaposto “Foto in arrivo”;
 *  - compatibilità solo se documentata da una fonte del produttore (campo `compatibilita`);
 *  - prezzo dal listino (src/data/listino.ts): se non approvato appare “Prezzo su richiesta”;
 *  - la presenza a catalogo NON indica disponibilità immediata: la conferma il negozio.
 *
 * Per aggiungere un articolo: aggiungi la voce qui, la foto in src/assets/prodotti/ e
 * collegala in src/data/immagini.ts, poi una riga in LISTINO_ARTICOLI.
 */

import { RICAMBI } from './ricambi';

export type Linea ='folletto' | 'bimby' | 'ricambi' | 'accessori' | 'consumabili';
export type Stato = 'nuovo' | 'rigenerato';

export interface Compatibilita {
  modelli: string[];
  nota: string;
  fonte: { titolo: string; url: string; consultata: string };
}

export interface Prodotto {
  id: string;
  /** Segmento dell’URL /catalogo/<slug>/ */
  slug: string;
  nome: string;
  marca: string;
  modello: string;
  /** Codici e sinonimi utili alla ricerca. */
  codici: string[];
  linea: Linea;
  stato: Stato;
  /** Come è stato stabilito lo stato. */
  statoFonte: string;
  sintesi: string;
  descrizione: string[];
  incluso: string[];
  compatibilita?: Compatibilita;
  /** Id di altri articoli correlati in modo verificato (es. stessi sacchetti). */
  correlati: string[];
  quantitaMassima: number;
  /** Fonte della foto (o motivo per cui manca). */
  fotoFonte: string;
  pubblicato: boolean;
  /** Motivo per cui una scheda resta in bozza privata. */
  notaBozza?: string;
}

const FONTE_VIDEO = 'Fotogramma del video del negozio BR-Service-TV-V3.mp4 (scena “Il nostro catalogo”)';
const STATO_RIGENERATO =
  'Modello presentato nel catalogo del video del negozio; il sito 2023 dichiara la vendita di Folletto e Bimby rigenerati. Stato da riconfermare per ogni pezzo.';

const FP140_150: Compatibilita = {
  modelli: ['VK140', 'VK150'],
  nota: 'Usa i sacchetti filtro Premium FP140/150.',
  fonte: {
    titolo: 'Vorwerk Italia — Sacchetti Filtrello Premium FP140/150',
    url: 'https://www.vorwerk.com/it/it/s/shop/sacchetti-filtrello-premium-fp140-150-conf-12-pz',
    consultata: '2026-12-19',
  },
};
const FP200: Compatibilita = {
  modelli: ['VK200', 'VK220S'],
  nota: 'Usa i sacchetti filtro Premium FP200.',
  fonte: {
    titolo: 'Vorwerk Italia — Sacchetti Filtrello Premium FP200',
    url: 'https://www.vorwerk.com/it/it/s/shop/sacchetti-filtrello-premium-fp200-conf-12-pz',
    consultata: '2026-12-19',
  },
};
const SUPER_FILTRELLO_135: Compatibilita = {
  modelli: ['VK135', 'VK136'],
  nota: 'Usa il Super-Filtrello per VK135/VK136.',
  fonte: {
    titolo: 'Vorwerk Italia — Super-Filtrello per VK135/6',
    url: 'https://www.vorwerk.com/it/it/s/shop/super-filtrello-per-vk135-6-conf-12-pz',
    consultata: '2026-12-19',
  },
};

const STATO_NUOVO = 'Listino del negozio comunicato dal titolare il 19/12/2026 (Folletto nuovi).';
// Dotazioni comunicate dal titolare il 21/12/2026.
const INCLUSO_NUOVO = [
  '2 anni di garanzia, con certificato di garanzia BR Service.',
  '6 profumatori.',
  '6 sacchetti.',
];

const INCLUSO_RIGENERATO = [
  '1 anno di garanzia, con certificato di garanzia BR Service.',
  '6 profumatori.',
  '6 sacchetti.',
];

const INCLUSO_BIMBY_RIGENERATO = [
  '1 anno di garanzia, con certificato di garanzia BR Service.',
  'Ricettario.',
  'Accessori.',
];

function folletto(
  modello: string,
  sintesi: string,
  descrizione: string[],
  extra: Partial<Prodotto> = {},
): Prodotto {
  const m = modello.toLowerCase();
  return {
    id: `folletto-${m}`,
    slug: `folletto-${m}`,
    nome: `Folletto ${modello}`,
    marca: 'Vorwerk Folletto',
    modello,
    codici: [modello, modello.replace('VK', 'VK '), `Kobold ${modello}`],
    linea: 'folletto',
    stato: 'rigenerato',
    statoFonte: STATO_RIGENERATO,
    sintesi,
    descrizione,
    incluso: INCLUSO_RIGENERATO,
    correlati: [],
    quantitaMassima: 3,
    fotoFonte: FONTE_VIDEO,
    pubblicato: true,
    ...extra,
  };
}

/** Versione nuova di un Folletto già a catalogo come rigenerato: stessa foto, scheda propria. */
function follettoNuovo(modello: string, sintesi: string, descrizione: string[], extra: Partial<Prodotto> = {}): Prodotto {
  const base = folletto(modello, sintesi, descrizione, extra);
  return {
    ...base,
    id: `${base.id}-nuovo`,
    slug: `${base.slug}-nuovo`,
    stato: 'nuovo',
    statoFonte: STATO_NUOVO,
    incluso: INCLUSO_NUOVO,
    correlati: [base.id, ...(extra.correlati ?? [])],
  };
}

const FOTO_IN_ARRIVO =
  'Nessuna foto con diritti d’uso commerciale: le immagini stampa Vorwerk sono solo per uso redazionale. Segnaposto finché il negozio non fotografa il pezzo.';

export const PRODOTTI: Prodotto[] = [
  follettoNuovo(
    'VK220S',
    'Il Folletto VK220S nuovo, con sacchetti FP200.',
    [
      'Scopa elettrica con sacchetto della serie 200 nella versione VK220S, nuova.',
      'Usa i sacchetti filtro Premium FP200, gli stessi del VK200.',
    ],
    { compatibilita: FP200 },
  ),
  follettoNuovo(
    'VK150',
    'Il Folletto VK150 nuovo, bianco e grafite.',
    [
      'Scopa elettrica con sacchetto della serie 150, nuova, bianca con dettagli grafite e verdi.',
      'Usa i sacchetti filtro Premium FP140/150, gli stessi del VK140.',
    ],
    { compatibilita: FP140_150 },
  ),
  follettoNuovo(
    'VK140',
    'Il Folletto VK140 nuovo, blu petrolio.',
    [
      'Scopa elettrica con sacchetto della serie 140, nuova, dal colore blu petrolio.',
      'Usa i sacchetti filtro Premium FP140/150, gli stessi del VK150.',
    ],
    { compatibilita: FP140_150 },
  ),
  folletto('VK121', 'Il Folletto verde e crema della serie 120, essenziale e concreto.', [
    'Scopa elettrica con sacchetto della serie storica Folletto, riconoscibile dal corpo verde e crema.',
    'Ideale per chi cerca un apparecchio essenziale a un costo contenuto, o un secondo Folletto per casa o ufficio.',
  ]),
  folletto('VK131', 'Linea sottile e corpo chiaro: il Folletto della serie 130.', [
    'Scopa elettrica con sacchetto, dal profilo slanciato e leggero da manovrare.',
    'Chiedi in negozio quali accessori sono disponibili per questo modello.',
  ]),
  folletto(
    'VK135',
    'Il Folletto verde della serie 135, con Super-Filtrello dedicato.',
    [
      'Scopa elettrica con sacchetto della serie 135, con corpo verde e parte anteriore chiara.',
      'Usa il Super-Filtrello dedicato a VK135 e VK136.',
    ],
    { compatibilita: SUPER_FILTRELLO_135, correlati: ['folletto-vk136'] },
  ),
  folletto(
    'VK136',
    'L’evoluzione della serie 135, con gli stessi sacchetti filtro.',
    [
      'Scopa elettrica con sacchetto della serie 136, corpo verde con frontale chiaro.',
      'Condivide il Super-Filtrello con il VK135: i consumabili si trovano facilmente.',
    ],
    { compatibilita: SUPER_FILTRELLO_135, correlati: ['folletto-vk135'] },
  ),
  folletto(
    'VK140',
    'Il Folletto blu petrolio con sacchetti FP140/150.',
    [
      'Scopa elettrica con sacchetto della serie 140, dal colore blu petrolio.',
      'Usa i sacchetti filtro Premium FP140/150, gli stessi del VK150.',
    ],
    { compatibilita: FP140_150, correlati: ['folletto-vk140-nuovo', 'folletto-vk150'] },
  ),
  folletto(
    'VK150',
    'Bianco e grafite, con sacchetti FP140/150 facili da trovare.',
    [
      'Scopa elettrica con sacchetto della serie 150, bianca con dettagli grafite e verdi.',
      'Usa i sacchetti filtro Premium FP140/150, gli stessi del VK140.',
    ],
    { compatibilita: FP140_150, correlati: ['folletto-vk150-nuovo', 'folletto-vk140'] },
  ),
  folletto(
    'VK200',
    'Il Folletto bianco della serie 200, con sacchetti FP200.',
    [
      'Scopa elettrica con sacchetto della serie 200, bianca con profilo verde.',
      'Usa i sacchetti filtro Premium FP200, gli stessi del VK220S.',
    ],
    { compatibilita: FP200, correlati: ['folletto-vk220s'] },
  ),
  folletto(
    'VK220S',
    'La versione VK220S della serie 200, con sacchetti FP200.',
    [
      'Scopa elettrica con sacchetto della serie 200 nella versione VK220S.',
      'Usa i sacchetti filtro Premium FP200, gli stessi del VK200.',
    ],
    { compatibilita: FP200, correlati: ['folletto-vk220s-nuovo', 'folletto-vk200'] },
  ),
  folletto('VK220', 'Scheda in bozza.', ['Sigla mostrata nel video ma non trovata nelle fonti Vorwerk consultate.'], {
    pubblicato: false,
    notaBozza:
      'Il video mostra sia “VK220” sia “VK220S”. Le fonti Vorwerk citano solo VK220S: confermare la sigla esatta con il negozio prima di pubblicare.',
  }),
  {
    id: 'bimby-tm31',
    slug: 'bimby-tm31',
    nome: 'Bimby TM31',
    marca: 'Vorwerk Bimby',
    modello: 'TM31',
    codici: ['TM31', 'TM 31', 'Thermomix TM31'],
    linea: 'bimby',
    stato: 'rigenerato',
    statoFonte: STATO_RIGENERATO,
    sintesi: 'Il Bimby con display e manopola, bilancia integrata e boccale in acciaio.',
    descrizione: [
      'Robot da cucina Bimby TM31 con boccale in acciaio, bilancia integrata e display con comandi a tasti e manopola.',
      'Una scelta solida per chi vuole un Bimby affidabile senza le funzioni connesse dei modelli recenti.',
    ],
    incluso: INCLUSO_BIMBY_RIGENERATO,
    correlati: ['bimby-tm5'],
    quantitaMassima: 3,
    fotoFonte: 'Fotogramma del video del negozio BR-Service-TV-V3.mp4 (scena “Scopri il catalogo Bimby”)',
    pubblicato: false,
    notaBozza: 'Ritirato dal catalogo su richiesta del titolare (19/12/2026).',
  },
  {
    id: 'bimby-tm5',
    slug: 'bimby-tm5',
    nome: 'Bimby TM5',
    marca: 'Vorwerk Bimby',
    modello: 'TM5',
    codici: ['TM5', 'TM 5', 'Thermomix TM5'],
    linea: 'bimby',
    stato: 'rigenerato',
    statoFonte: STATO_RIGENERATO,
    sintesi: 'Display a sfioramento e ricette guidate, in versione rigenerata.',
    descrizione: [
      'Robot da cucina Bimby TM5 con display a sfioramento e manopola di selezione.',
      'Chiedi in negozio quali accessori e chiavette ricette accompagnano il pezzo disponibile.',
    ],
    incluso: INCLUSO_BIMBY_RIGENERATO,
    correlati: ['bimby-tm6', 'bimby-tm7'],
    quantitaMassima: 3,
    fotoFonte: 'Fotogramma del video del negozio BR-Service-TV-V3.mp4 (scena “Scopri il catalogo Bimby”)',
    pubblicato: true,
  },
  {
    id: 'bimby-tm6',
    slug: 'bimby-tm6',
    nome: 'Bimby TM6',
    marca: 'Vorwerk Bimby',
    modello: 'TM6',
    codici: ['TM6', 'TM 6', 'Thermomix TM6'],
    linea: 'bimby',
    stato: 'rigenerato',
    statoFonte: 'Listino del negozio comunicato dal titolare il 19/12/2026 (Bimby solo rigenerati).',
    sintesi: 'Display grande e ricette guidate connesse, in versione rigenerata.',
    descrizione: [
      'Robot da cucina Bimby TM6 con display a sfioramento e manopola di selezione.',
      'Accessori in dotazione e condizioni del pezzo disponibile li conferma il negozio nel preventivo.',
    ],
    incluso: INCLUSO_BIMBY_RIGENERATO,
    correlati: ['bimby-tm7', 'bimby-tm5'],
    quantitaMassima: 3,
    fotoFonte: 'Foto fornita dal titolare il 21/12/2026',
    pubblicato: true,
  },
  {
    id: 'bimby-tm7',
    slug: 'bimby-tm7',
    nome: 'Bimby TM7',
    marca: 'Vorwerk Bimby',
    modello: 'TM7',
    codici: ['TM7', 'TM 7', 'Thermomix TM7', 'BIMBTM7'],
    linea: 'bimby',
    stato: 'rigenerato',
    statoFonte: 'Listino del negozio comunicato dal titolare il 19/12/2026 (Bimby solo rigenerati).',
    sintesi: 'L’ultima generazione di Bimby, in versione rigenerata.',
    descrizione: [
      'Robot da cucina Bimby TM7, l’ultima generazione, con display a sfioramento.',
      'Accessori in dotazione e condizioni del pezzo disponibile li conferma il negozio nel preventivo.',
    ],
    incluso: INCLUSO_BIMBY_RIGENERATO,
    correlati: ['bimby-tm6', 'bimby-tm5'],
    quantitaMassima: 3,
    fotoFonte: 'Foto fornita dal titolare il 21/12/2026',
    pubblicato: true,
  },
  {
    id: 'sacchetti-fp140-150',
    slug: 'sacchetti-fp140-150',
    nome: 'Sacchetti filtro Premium FP140/150',
    marca: 'Vorwerk Folletto',
    modello: 'FP140/150',
    codici: ['FP140', 'FP150', 'FP140/150', 'filtrello', 'sacchetti', 'VK140', 'VK150'],
    linea: 'consumabili',
    stato: 'nuovo',
    statoFonte: 'Confezioni originali sigillate fotografate in negozio (sito 2023).',
    sintesi: 'Sacchetti originali per Folletto VK140 e VK150.',
    descrizione: [
      'Sacchetti filtro originali Vorwerk per Folletto VK140 e VK150, in confezione sigillata.',
      'Formato della confezione e disponibilità li conferma il negozio: indica nel preventivo quante confezioni ti servono.',
    ],
    incluso: ['Confezione originale di sacchetti FP140/150 (numero di pezzi indicato dal negozio).'],
    compatibilita: FP140_150,
    correlati: ['folletto-vk140', 'folletto-vk150'],
    quantitaMassima: 20,
    fotoFonte: 'Foto del negozio, sito brservicenardo.it (copia del 23/02/2023), file 9-2880w.jpg',
    pubblicato: false, // ritirato dal catalogo su richiesta del titolare (19/12/2026), da reinserire più avanti,
  },
  // Ricambi, accessori e consumabili del fornitore: vedi src/data/ricambi.ts
  ...RICAMBI,
];

export const PRODOTTI_PUBBLICATI = PRODOTTI.filter((p) => p.pubblicato);

export const LINEE: Record<Linea, { nome: string; descrizione: string }> = {
  folletto: { nome: 'Folletto', descrizione: 'Scope elettriche nuove e rigenerate, dalla serie 120 alla 220S.' },
  bimby: { nome: 'Bimby', descrizione: 'Robot da cucina rigenerati.' },
  ricambi: { nome: 'Ricambi', descrizione: 'Ricambi compatibili per Folletto e Bimby; altri pezzi su richiesta con codice o foto.' },
  accessori: { nome: 'Accessori', descrizione: 'Spazzole, tubi, panni pulilava e accessori ricondizionati.' },
  consumabili: { nome: 'Consumabili', descrizione: 'Sacchetti, filtri e granuli profumati.' },
};

export const STATI: Record<Stato, string> = { nuovo: 'Nuovo', rigenerato: 'Rigenerato' };

export function prodottoPerId(id: string): Prodotto | undefined {
  return PRODOTTI_PUBBLICATI.find((p) => p.id === id);
}
