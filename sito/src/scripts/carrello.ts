/**
 * Stato della richiesta di preventivo, conservato solo in sessionStorage
 * (si cancella chiudendo la scheda). Le foto NON passano mai di qui.
 */
import type { RichiestaLibera } from '../lib/riepilogo';

export const CHIAVE = 'br-preventivo-v1';
export const EVENTO = 'br:preventivo';

export interface StatoRiparazione {
  apparecchio: '' | 'folletto' | 'bimby' | 'altro';
  modello: string;
  modelloLibero: string;
  sintomi: string[];
  descrizione: string;
  interventi: string[];
}

export interface StatoPreventivo {
  percorso: '' | 'riparazione' | 'acquisto';
  passo: number;
  acquisto: { righe: Array<{ id: string; quantita: number }>; richieste: RichiestaLibera[]; note: string };
  riparazione: StatoRiparazione;
  nome: string;
}

export function statoVuoto(): StatoPreventivo {
  return {
    percorso: '',
    passo: 0,
    acquisto: { righe: [], richieste: [], note: '' },
    riparazione: { apparecchio: '', modello: '', modelloLibero: '', sintomi: [], descrizione: '', interventi: [] },
    nome: '',
  };
}

let memoria: StatoPreventivo | null = null;

export function leggi(): StatoPreventivo {
  try {
    const grezzo = sessionStorage.getItem(CHIAVE);
    if (grezzo) {
      const s = JSON.parse(grezzo) as Partial<StatoPreventivo>;
      const base = statoVuoto();
      return {
        ...base,
        ...s,
        acquisto: { ...base.acquisto, ...(s.acquisto ?? {}) },
        riparazione: { ...base.riparazione, ...(s.riparazione ?? {}) },
      };
    }
  } catch {
    /* archiviazione non disponibile: si usa la memoria della pagina */
  }
  return memoria ?? statoVuoto();
}

export function salva(s: StatoPreventivo): void {
  memoria = s;
  try {
    sessionStorage.setItem(CHIAVE, JSON.stringify(s));
  } catch {
    /* ignora */
  }
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: s }));
}

export function svuota(): void {
  memoria = null;
  try {
    sessionStorage.removeItem(CHIAVE);
  } catch {
    /* ignora */
  }
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: statoVuoto() }));
}

export function aggiungiArticolo(id: string, quantita: number, massimo: number): number {
  const s = leggi();
  const riga = s.acquisto.righe.find((r) => r.id === id);
  if (riga) riga.quantita = Math.min(massimo, riga.quantita + quantita);
  else s.acquisto.righe.push({ id, quantita: Math.min(massimo, quantita) });
  s.percorso = 'acquisto';
  salva(s);
  return s.acquisto.righe.find((r) => r.id === id)!.quantita;
}

export function numeroArticoli(s = leggi()): number {
  return s.acquisto.righe.reduce((n, r) => n + r.quantita, 0) + s.acquisto.richieste.reduce((n, r) => n + r.quantita, 0);
}
