/**
 * LISTINO — prezzi del negozio in centesimi interi.
 *
 * Come cambiare un prezzo (vedi anche docs/MANUTENZIONE.md):
 *   - prezzo fisso:     prezzo: { tipo: 'fisso', centesimi: 12900 }          → 129,00 €
 *   - intervallo:       prezzo: { tipo: 'intervallo', minCentesimi: 3000, maxCentesimi: 6000 }
 *   - non pubblicato:   prezzo: { tipo: 'da-valutare' }
 *   poi imposta verifica: 'approvato', la fonte e la data. Senza 'approvato' il sito mostra
 *   “Prezzo su richiesta” e non somma l’importo.
 *
 * Stato al 19/12/2026: prezzi degli apparecchi comunicati dal titolare (listino del 19/12/2026).
 * VK200 e gli interventi di riparazione non hanno ancora un prezzo: restano “da valutare”.
 */
import type { VoceListino } from '../lib/prezzi';

const NESSUN_PREZZO = {
  prezzo: { tipo: 'da-valutare' },
  verifica: 'da-confermare',
  fonte: 'Nessun prezzo pubblicato dal negozio',
  data: null,
} as const;

const LISTINO_TITOLARE = {
  verifica: 'approvato',
  fonte: 'Listino comunicato dal titolare',
  data: '2026-12-19',
} as const;

/** Prezzo fisso in euro interi → voce approvata. */
const euro = (e: number) => ({ prezzo: { tipo: 'fisso', centesimi: e * 100 }, ...LISTINO_TITOLARE }) as const;
/** Intervallo in euro interi → voce approvata. */
const daA = (min: number, max: number) =>
  ({ prezzo: { tipo: 'intervallo', minCentesimi: min * 100, maxCentesimi: max * 100 }, ...LISTINO_TITOLARE }) as const;

const VOCI: Array<[string, string, Omit<VoceListino, 'id' | 'nome'>]> = [
  // Folletto nuovi
  ['folletto-vk220s-nuovo', 'Folletto VK220S nuovo', euro(790)],
  ['folletto-vk150-nuovo', 'Folletto VK150 nuovo', daA(680, 730)],
  ['folletto-vk140-nuovo', 'Folletto VK140 nuovo', daA(680, 730)],
  // Folletto rigenerati
  ['folletto-vk220s', 'Folletto VK220S rigenerato', daA(600, 650)],
  ['folletto-vk150', 'Folletto VK150 rigenerato', daA(490, 540)],
  ['folletto-vk140', 'Folletto VK140 rigenerato', daA(490, 540)],
  ['folletto-vk135', 'Folletto VK135 rigenerato', euro(390)],
  ['folletto-vk136', 'Folletto VK136 rigenerato', euro(390)],
  ['folletto-vk131', 'Folletto VK131 rigenerato', daA(250, 280)],
  ['folletto-vk121', 'Folletto VK121 rigenerato', euro(195)],
  ['folletto-vk200', 'Folletto VK200 rigenerato', NESSUN_PREZZO],
  // Bimby (solo rigenerati)
  ['bimby-tm5', 'Bimby TM5 rigenerato', euro(650)],
  ['bimby-tm6', 'Bimby TM6 rigenerato', euro(790)],
  ['bimby-tm7', 'Bimby TM7 rigenerato', euro(1200)],
  // Fuori catalogo
  ['bimby-tm31', 'Bimby TM31 rigenerato', NESSUN_PREZZO],
  ['sacchetti-fp140-150', 'Sacchetti filtro Premium FP140/150', NESSUN_PREZZO],
];

/** Prezzi degli articoli a catalogo, per id prodotto. */
export const LISTINO_ARTICOLI: Record<string, VoceListino> = Object.fromEntries(
  VOCI.map(([id, nome, v]) => [id, { id, nome, ...v } as VoceListino]),
);

export type TipoApparecchio = 'folletto' | 'bimby' | 'altro';

export interface Intervento extends VoceListino {
  per: readonly TipoApparecchio[];
  descrizione: string;
}

/** Interventi selezionabili nella richiesta di riparazione. */
export const INTERVENTI: Intervento[] = [
  {
    id: 'diagnosi',
    nome: 'Diagnosi del guasto',
    descrizione: 'Controllo dell’apparecchio per individuare la causa e il costo della riparazione.',
    per: ['folletto', 'bimby', 'altro'],
    ...NESSUN_PREZZO,
    // Se il negozio approva una tariffa di revisione che comprende la diagnosi, la diagnosi
    // non viene sommata due volte.
    inclusaCon: ['revisione-completa'],
  },
  {
    id: 'revisione-completa',
    nome: 'Revisione e pulizia interna',
    descrizione: 'Smontaggio, pulizia, controllo di motore, cablaggi e parti usurate.',
    per: ['folletto', 'bimby'],
    ...NESSUN_PREZZO,
  },
  {
    id: 'cavo',
    nome: 'Sostituzione del cavo di alimentazione',
    descrizione: 'Per cavi tagliati, schiacciati o con contatti intermittenti.',
    per: ['folletto', 'bimby', 'altro'],
    ...NESSUN_PREZZO,
  },
  {
    id: 'spazzole-motore',
    nome: 'Controllo spazzole del motore',
    descrizione: 'Per cali di potenza, scintille o odore di bruciato.',
    per: ['folletto'],
    ...NESSUN_PREZZO,
  },
  {
    id: 'accessorio-folletto',
    nome: 'Riparazione di un accessorio',
    descrizione: 'Battitappeto, lavapavimenti, spazzola o tubo telescopico.',
    per: ['folletto'],
    ...NESSUN_PREZZO,
  },
  {
    id: 'gruppo-lame',
    nome: 'Gruppo lame e guarnizioni',
    descrizione: 'Per perdite dal boccale, rumori o lame che girano male.',
    per: ['bimby'],
    ...NESSUN_PREZZO,
  },
  {
    id: 'bilancia-display',
    nome: 'Bilancia, display o comandi',
    descrizione: 'Per pesate errate, display spento o tasti che non rispondono.',
    per: ['bimby'],
    ...NESSUN_PREZZO,
  },
];
