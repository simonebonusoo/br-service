/**
 * Stato di apertura calcolato sull’ora di Roma, qualunque sia il fuso del visitatore.
 * Gestisce intervallo di pranzo, giorni di chiusura ed eccezioni note.
 */
import type { Eccezione, Fascia } from '../data/negozio';

export interface OraRoma {
  /** 1 = lunedì … 7 = domenica */
  giorno: number;
  minuti: number;
  dataIso: string;
}

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Rome',
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const GIORNI_EN: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function oraRoma(d: Date): OraRoma {
  const parti = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  return {
    giorno: GIORNI_EN[parti.weekday as string] ?? 1,
    minuti: Number(parti.hour) * 60 + Number(parti.minute),
    dataIso: `${parti.year}-${parti.month}-${parti.day}`,
  };
}

export const aMinuti = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export interface StatoApertura {
  aperto: boolean;
  /** Frase breve, es. “Aperto · chiude alle 12:45” */
  testo: string;
  eccezione: string | null;
}

function fasceDelGiorno(
  settimana: Record<number, Fascia[]>,
  eccezioni: readonly Eccezione[],
  giorno: number,
  dataIso: string,
): { fasce: Fascia[]; eccezione: Eccezione | null } {
  const ecc = eccezioni.find((e) => e.data === dataIso) ?? null;
  return { fasce: ecc ? ecc.fasce : (settimana[giorno] ?? []), eccezione: ecc };
}

const NOMI = ['', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

function aggiungiGiorni(dataIso: string, n: number): string {
  const d = new Date(`${dataIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function statoApertura(
  adesso: Date,
  settimana: Record<number, Fascia[]>,
  eccezioni: readonly Eccezione[] = [],
): StatoApertura {
  const r = oraRoma(adesso);
  const oggi = fasceDelGiorno(settimana, eccezioni, r.giorno, r.dataIso);
  const ecc = oggi.eccezione?.nota ?? null;

  for (const f of oggi.fasce) {
    if (r.minuti >= aMinuti(f.da) && r.minuti < aMinuti(f.a)) {
      return { aperto: true, testo: `Aperto ora · chiude alle ${f.a}`, eccezione: ecc };
    }
  }
  const prossimaOggi = oggi.fasce.find((f) => aMinuti(f.da) > r.minuti);
  if (prossimaOggi) {
    return { aperto: false, testo: `Chiuso ora · riapre alle ${prossimaOggi.da}`, eccezione: ecc };
  }
  for (let i = 1; i <= 7; i++) {
    const giorno = ((r.giorno - 1 + i) % 7) + 1;
    const g = fasceDelGiorno(settimana, eccezioni, giorno, aggiungiGiorni(r.dataIso, i));
    const prima = g.fasce[0];
    if (prima) {
      const quando = i === 1 ? 'domani' : NOMI[giorno];
      return { aperto: false, testo: `Chiuso ora · riapre ${quando} alle ${prima.da}`, eccezione: ecc };
    }
  }
  return { aperto: false, testo: 'Chiuso ora', eccezione: ecc };
}

export function etichettaFasce(fasce: readonly Fascia[]): string {
  return fasce.length ? fasce.map((f) => `${f.da}–${f.a}`).join(' · ') : 'Chiuso';
}
