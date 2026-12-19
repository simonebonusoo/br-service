/**
 * Motore di calcolo del preventivo. Funzioni pure, senza accesso al DOM:
 * le stesse regole valgono per il riepilogo a schermo, il testo copiabile e WhatsApp.
 *
 * Regole:
 * - tutti gli importi sono centesimi interi (niente virgola mobile nei calcoli);
 * - una voce non approvata conta sempre come “da valutare”, qualunque numero contenga;
 * - una voce inclusa in un’altra selezionata non viene sommata due volte;
 * - niente IVA, sconti o commissioni presunti;
 * - se nulla è noto non si mostra mai 0 €.
 */

export type PrezzoVoce =
  | { tipo: 'fisso'; centesimi: number }
  | { tipo: 'intervallo'; minCentesimi: number; maxCentesimi: number }
  | { tipo: 'da-valutare' };

export type StatoListino = 'approvato' | 'da-confermare';

export interface VoceListino {
  id: string;
  nome: string;
  prezzo: PrezzoVoce;
  verifica: StatoListino;
  /** Da dove viene il prezzo (listino del negozio, scontrino, messaggio del titolare…). */
  fonte: string;
  /** Data della fonte, ISO “AAAA-MM-GG”, o null. */
  data: string | null;
  /** La voce è compresa nel prezzo di una di queste voci, se selezionate insieme. */
  inclusaCon?: readonly string[];
}

export interface RigaCalcolo {
  id: string;
  descrizione: string;
  quantita: number;
  prezzo: PrezzoVoce;
  /** Prezzo compreso in un’altra riga: non si somma. */
  inclusa?: boolean;
}

export type Subtotale =
  | { tipo: 'fisso'; centesimi: number }
  | { tipo: 'intervallo'; minCentesimi: number; maxCentesimi: number }
  | { tipo: 'da-valutare' }
  | { tipo: 'incluso' };

export type Esito = 'vuoto' | 'completo' | 'stima' | 'parziale' | 'da-valutare';

export interface RisultatoCalcolo {
  righe: Array<RigaCalcolo & { subtotale: Subtotale }>;
  esito: Esito;
  /** Somma delle parti note (minimo e massimo coincidono se non ci sono intervalli). */
  notoMinCentesimi: number;
  notoMaxCentesimi: number;
  /** Descrizioni delle righe senza prezzo documentato. */
  daValutare: string[];
}

export const QUANTITA_MASSIMA_PREDEFINITA = 10;

const formatter = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  // In italiano CLDR non raggruppa le migliaia sotto 10.000: “1.234,56 €” è più leggibile.
  useGrouping: 'always',
});

/** Formatta centesimi interi in euro italiani, es. 12950 → “129,50 €”. */
export function formatEuro(centesimi: number): string {
  if (!Number.isInteger(centesimi)) throw new TypeError('Importo non intero in centesimi');
  // Spazi non separabili di Intl sostituiti con spazi normali per testo copiabile e WhatsApp.
  return formatter.format(centesimi / 100).replace(/[\u00a0\u202f]/g, ' ');
}

export function formatIntervallo(min: number, max: number): string {
  return min === max ? formatEuro(min) : `${formatEuro(min)} – ${formatEuro(max)}`;
}

/** Prezzo effettivamente utilizzabile: solo le voci approvate e coerenti hanno un importo. */
export function prezzoEffettivo(voce: Pick<VoceListino, 'prezzo' | 'verifica'> | undefined): PrezzoVoce {
  if (!voce || voce.verifica !== 'approvato') return { tipo: 'da-valutare' };
  const p = voce.prezzo;
  if (p.tipo === 'fisso') {
    return Number.isInteger(p.centesimi) && p.centesimi >= 0 ? p : { tipo: 'da-valutare' };
  }
  if (p.tipo === 'intervallo') {
    const ok =
      Number.isInteger(p.minCentesimi) &&
      Number.isInteger(p.maxCentesimi) &&
      p.minCentesimi >= 0 &&
      p.maxCentesimi >= p.minCentesimi;
    if (!ok) return { tipo: 'da-valutare' };
    return p.minCentesimi === p.maxCentesimi ? { tipo: 'fisso', centesimi: p.minCentesimi } : p;
  }
  return { tipo: 'da-valutare' };
}

export interface EsitoQuantita {
  valore: number;
  errore: string | null;
}

/**
 * Normalizza una quantità inserita dall’utente: solo interi da 1 a `massimo`.
 * Restituisce sempre un valore valido e, se serve, il messaggio da mostrare.
 */
export function normalizzaQuantita(
  grezzo: unknown,
  massimo = QUANTITA_MASSIMA_PREDEFINITA,
  precedente = 1,
): EsitoQuantita {
  const testo = String(grezzo ?? '').trim().replace(',', '.');
  if (testo === '') return { valore: precedente, errore: 'Inserisci una quantità.' };
  const n = Number(testo);
  if (!Number.isFinite(n)) return { valore: precedente, errore: 'Inserisci un numero intero.' };
  if (!Number.isInteger(n)) return { valore: Math.min(Math.max(Math.round(n), 1), massimo), errore: 'Solo quantità intere.' };
  if (n < 1) return { valore: 1, errore: 'La quantità minima è 1.' };
  if (n > massimo) return { valore: massimo, errore: `Puoi richiederne al massimo ${massimo}. Per quantità maggiori scrivilo nelle note.` };
  return { valore: n, errore: null };
}

/** Segna come incluse le voci comprese in un’altra voce selezionata (entrambe approvate). */
export function risolviInclusioni(selezionate: readonly VoceListino[]): Set<string> {
  const ids = new Set(selezionate.filter((v) => v.verifica === 'approvato').map((v) => v.id));
  const incluse = new Set<string>();
  for (const v of selezionate) {
    if (v.verifica !== 'approvato' || !v.inclusaCon) continue;
    if (v.inclusaCon.some((altra) => altra !== v.id && ids.has(altra))) incluse.add(v.id);
  }
  return incluse;
}

export function calcola(righe: readonly RigaCalcolo[]): RisultatoCalcolo {
  let min = 0;
  let max = 0;
  let note = 0;
  let intervalli = 0;
  const daValutare: string[] = [];

  const risultato = righe.map((r) => {
    if (!Number.isInteger(r.quantita) || r.quantita < 1) {
      throw new RangeError(`Quantità non valida per “${r.descrizione}”`);
    }
    let subtotale: Subtotale;
    if (r.inclusa) {
      subtotale = { tipo: 'incluso' };
      note++;
    } else if (r.prezzo.tipo === 'fisso') {
      const c = r.prezzo.centesimi * r.quantita;
      subtotale = { tipo: 'fisso', centesimi: c };
      min += c;
      max += c;
      note++;
    } else if (r.prezzo.tipo === 'intervallo') {
      const a = r.prezzo.minCentesimi * r.quantita;
      const b = r.prezzo.maxCentesimi * r.quantita;
      subtotale = { tipo: 'intervallo', minCentesimi: a, maxCentesimi: b };
      min += a;
      max += b;
      note++;
      intervalli++;
    } else {
      subtotale = { tipo: 'da-valutare' };
      daValutare.push(r.descrizione);
    }
    return { ...r, subtotale };
  });

  let esito: Esito;
  if (righe.length === 0) esito = 'vuoto';
  else if (daValutare.length === righe.length) esito = 'da-valutare';
  else if (daValutare.length > 0) esito = 'parziale';
  else if (intervalli > 0) esito = 'stima';
  else esito = 'completo';

  // Tutte le righe note sono “incluse”: nessun importo reale da mostrare.
  if ((esito === 'completo' || esito === 'stima') && note > 0 && max === 0 && risultato.every((r) => r.subtotale.tipo === 'incluso')) {
    esito = 'da-valutare';
  }

  return { righe: risultato, esito, notoMinCentesimi: min, notoMaxCentesimi: max, daValutare };
}

/** Etichetta del prezzo unitario. */
export function etichettaPrezzo(p: PrezzoVoce): string {
  if (p.tipo === 'fisso') return formatEuro(p.centesimi);
  if (p.tipo === 'intervallo') return `da ${formatEuro(p.minCentesimi)} a ${formatEuro(p.maxCentesimi)}`;
  return 'Prezzo su richiesta';
}

const formatterIntero = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });

/** Euro senza decimali quando l’importo è tondo: 19500 → “195 €”, 12950 → “129,50 €”. */
export function formatEuroBreve(centesimi: number): string {
  if (!Number.isInteger(centesimi)) throw new TypeError('Importo non intero in centesimi');
  if (centesimi % 100 !== 0) return formatEuro(centesimi);
  return `${formatterIntero.format(centesimi / 100).replace(/[\u00a0\u202f]/g, ' ')} €`;
}

/** Etichetta compatta per schede e righe: “195 €”, “490–540 €”, “Prezzo su richiesta”. */
export function etichettaPrezzoBreve(p: PrezzoVoce): string {
  if (p.tipo === 'fisso') return formatEuroBreve(p.centesimi);
  if (p.tipo === 'intervallo') {
    if (p.minCentesimi === p.maxCentesimi) return formatEuroBreve(p.minCentesimi);
    const min = formatEuroBreve(p.minCentesimi).replace(/ €$/, '');
    return `${min}–${formatEuroBreve(p.maxCentesimi)}`;
  }
  return 'Prezzo su richiesta';
}

/** Importo minimo per ordinare per prezzo; null se da valutare. */
export function prezzoMinimo(p: PrezzoVoce): number | null {
  if (p.tipo === 'fisso') return p.centesimi;
  if (p.tipo === 'intervallo') return p.minCentesimi;
  return null;
}

export function etichettaSubtotale(s: Subtotale): string {
  if (s.tipo === 'fisso') return formatEuro(s.centesimi);
  if (s.tipo === 'intervallo') return formatIntervallo(s.minCentesimi, s.maxCentesimi);
  if (s.tipo === 'incluso') return 'Incluso';
  return 'Da valutare';
}

export interface SintesiTotale {
  etichetta: string;
  valore: string;
  nota: string;
}

/** Testo del totale, identico in pagina, nel testo copiato e nel messaggio WhatsApp. */
export function sintesiTotale(r: RisultatoCalcolo, percorso: 'riparazione' | 'acquisto'): SintesiTotale {
  const nota =
    percorso === 'riparazione'
      ? 'Stima indicativa, non vincolante: il costo si conferma dopo la diagnosi.'
      : 'Stima indicativa, non vincolante: prezzo e disponibilità li conferma il negozio.';
  switch (r.esito) {
    case 'vuoto':
      return { etichetta: 'Stima', valore: '—', nota: 'Aggiungi almeno una voce per vedere la stima.' };
    case 'completo':
      return { etichetta: 'Totale indicativo', valore: formatEuro(r.notoMinCentesimi), nota };
    case 'stima':
      return { etichetta: 'Stima indicativa', valore: formatIntervallo(r.notoMinCentesimi, r.notoMaxCentesimi), nota };
    case 'parziale':
      return {
        etichetta: 'Subtotale noto',
        valore: formatIntervallo(r.notoMinCentesimi, r.notoMaxCentesimi),
        nota: `Esclude ${r.daValutare.length === 1 ? '1 voce' : `${r.daValutare.length} voci`} da valutare. ${nota}`,
      };
    case 'da-valutare':
      return {
        etichetta: 'Stima',
        valore: 'Da valutare in negozio',
        nota:
          percorso === 'riparazione'
            ? 'Il costo dipende dalla diagnosi: il negozio ti risponde con l’importo prima di procedere.'
            : 'I prezzi non sono ancora pubblicati: il negozio ti conferma importi e disponibilità.',
      };
  }
}
