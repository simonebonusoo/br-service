/**
 * IMPOSTAZIONI DEL NEGOZIO — unico punto da modificare per recapiti, orari e WhatsApp.
 *
 * Ogni dato porta con sé la fonte e lo stato di verifica. Prima della pubblicazione
 * esegui `npm run dati`: elenca i campi ancora da confermare con il titolare.
 * Le note complete sulle fonti sono in docs/fonti-e-decisioni.md (fuori dalla build).
 */

export type Verifica = 'confermato' | 'da-confermare';

export interface Dato<T> {
  valore: T;
  verifica: Verifica;
  fonte: string;
}

/** Fasce orarie in formato 24h "HH:MM". Giorni: 1 = lunedì … 7 = domenica. */
export interface Fascia {
  da: string;
  a: string;
}

export interface Eccezione {
  /** Data ISO "AAAA-MM-GG" (ora di Roma). */
  data: string;
  /** Nessuna fascia = chiuso tutto il giorno. */
  fasce: Fascia[];
  nota: string;
}

export const NEGOZIO = {
  nome: 'BR Service',
  nomeEsteso: 'BR Service — Ricambi e Assistenza',
  ragioneSociale: {
    // Il titolare chiede che nel sito compaia solo il nome dell’attività, mai il nome della persona.
    valore: 'BR Service',
    verifica: 'confermato',
    fonte: 'Richiesta del titolare (21/12/2026)',
  } as Dato<string>,
  partitaIva: {
    valore: '05350060751',
    verifica: 'confermato',
    fonte: 'Conferma del titolare',
  } as Dato<string>,

  indirizzo: {
    via: 'Via Leone Tolstoj, 72',
    cap: '73048',
    citta: 'Nardò',
    provincia: 'LE',
    paese: 'IT',
    verifica: 'confermato' as Verifica,
    fonte: 'Sito 2023, video del negozio (scena “Siamo qui, a Nardò”), Nextdoor, PagineGialle 2026',
  },

  /**
   * Telefono principale mostrato nel sito. Formato e164 senza spazi per i link tel:.
   * Fonti discordanti: vedi docs/fonti-e-decisioni.md, voce “Telefono”.
   */
  telefono: {
    valore: { visualizzato: '0833 170 3864', e164: '+3908331703864' },
    verifica: 'confermato',
    fonte: 'Conferma del titolare',
  } as Dato<{ visualizzato: string; e164: string }>,

  cellulare: { visualizzato: '349 826 3802', e164: '+393498263802' },
  email: {
    valore: 'brservicenardo@gmail.com',
    verifica: 'confermato',
    fonte: 'Conferma del titolare',
  } as Dato<string>,

  /**
   * WHATSAPP — per attivare l’invio:
   *   1. inserisci in `numero` il numero aziendale in formato internazionale, SOLO cifre
   *      (es. 39 + numero, senza +, spazi o zeri iniziali aggiuntivi);
   *   2. imposta `verificato: true` dopo la conferma del titolare.
   * Finché uno dei due manca, il sito calcola la stima e permette di copiare il riepilogo,
   * ma il pulsante “Continua su WhatsApp” resta disattivato con il motivo visibile.
   */
  whatsapp: {
    numero: '393498263802',
    verificato: true,
    motivoDisattivo:
      'Il numero WhatsApp del negozio è in attesa di conferma. Copia il riepilogo e chiamaci, oppure passa in negozio.',
    // Pista da confermare con il titolare: vedi docs/fonti-e-decisioni.md, voce “WhatsApp”.
  },

  orari: {
    settimana: {
      1: [{ da: '08:30', a: '12:45' }, { da: '16:30', a: '19:30' }],
      2: [{ da: '08:30', a: '12:45' }, { da: '16:30', a: '19:30' }],
      3: [{ da: '08:30', a: '12:45' }, { da: '16:30', a: '19:30' }],
      4: [{ da: '08:30', a: '12:45' }, { da: '16:30', a: '19:30' }],
      5: [{ da: '08:30', a: '12:45' }, { da: '16:30', a: '19:30' }],
      6: [{ da: '08:30', a: '12:45' }],
      7: [],
    } as Record<number, Fascia[]>,
    /** Chiusure straordinarie o festività note. Aggiungi qui le date comunicate dal negozio. */
    eccezioni: [
      // Feste 2026/27 comunicate dal titolare il 21/12/2026 (“mezza giornata” = solo mattina).
      { data: '2026-12-24', fasce: [{ da: '08:30', a: '12:45' }], nota: 'Vigilia di Natale: aperto solo la mattina, 8:30–12:45.' },
      { data: '2026-12-25', fasce: [], nota: 'Natale: negozio chiuso.' },
      { data: '2026-12-26', fasce: [], nota: 'Santo Stefano: negozio chiuso.' },
      { data: '2026-12-27', fasce: [], nota: 'Domenica 27 dicembre: negozio chiuso.' },
      { data: '2026-12-31', fasce: [{ da: '08:30', a: '12:45' }], nota: '31 dicembre: aperto solo la mattina, 8:30–12:45.' },
      { data: '2027-01-01', fasce: [], nota: 'Capodanno: negozio chiuso.' },
      { data: '2027-01-02', fasce: [], nota: 'Sabato 2 gennaio: negozio chiuso.' },
    ] as Eccezione[],
    /** Mostra l’indicazione “Aperto ora / Chiuso” calcolata sull’ora di Roma. */
    mostraStatoApertura: true,
    verifica: 'confermato' as Verifica,
    fonte:
      'Concordanti: sito 2023, home indicizzata più recente, Nextdoor 2026. Festività non indicate da nessuna fonte.',
  },

  /** Servizi segnalati nel 2023 ma non riconfermati: restano nascosti finché il titolare non li conferma. */
  piccoliElettrodomestici: {
    attivo: false,
    fonte: 'Pagina Servizi 2023 (macchine da caffè Lavazza e Nespresso, ferri a caldaia, microonde, forni da banco)',
  },
  finanziamenti: {
    attivo: false,
    fonte: 'Sito 2023 e Nextdoor: “finanziamenti personalizzati”. Condizioni e partner non documentati.',
  },

  /**
   * Profilo dell’attività su Google (scheda Maps verificata). Usato nei dati strutturati
   * (`sameAs`, `hasMap`, `geo`) per legare il sito alla scheda. Il CID è l’identificativo
   * stabile della scheda: se la scheda venisse ricreata, aggiornalo da Google Maps.
   */
  google: {
    nomeScheda: 'BR Service - Ricambi e Assistenza Vorwerk',
    cid: '10867112818365158178',
    /** Coordinate del segnaposto sulla scheda Google (gradi decimali, WGS84). */
    geo: { lat: 40.1762232, lng: 18.0402146 },
    fonte: 'Scheda Google Maps, letta il 21/12/2026',
  },

  sito: 'https://www.brservicenardo.it',
} as const;

/** Link stabile alla scheda Google dell’attività. */
export const LINK_SCHEDA_GOOGLE = `https://maps.google.com/?cid=${NEGOZIO.google.cid}`;

export const INDIRIZZO_COMPLETO = `${NEGOZIO.indirizzo.via}, ${NEGOZIO.indirizzo.cap} ${NEGOZIO.indirizzo.citta} (${NEGOZIO.indirizzo.provincia})`;

/** Link alle indicazioni: si apre solo al clic, nessuna mappa incorporata né tracciamento anticipato. */
export const LINK_MAPPA = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `BR Service, ${NEGOZIO.indirizzo.via}, ${NEGOZIO.indirizzo.cap} ${NEGOZIO.indirizzo.citta}`,
)}`;
export const LINK_MAPPA_APPLE = `https://maps.apple.com/?q=${encodeURIComponent('BR Service')}&address=${encodeURIComponent(
  `${NEGOZIO.indirizzo.via}, ${NEGOZIO.indirizzo.cap} ${NEGOZIO.indirizzo.citta}`,
)}`;

export const GIORNI = ['', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

/** Numero WhatsApp utilizzabile, o null se non configurato/verificato. */
export function numeroWhatsApp(): string | null {
  const n = NEGOZIO.whatsapp.numero as string;
  if (!NEGOZIO.whatsapp.verificato) return null;
  if (!/^[1-9]\d{7,14}$/.test(n)) return null;
  return n;
}
