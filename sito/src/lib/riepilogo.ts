/**
 * Un’unica funzione ricava dal preventivo:
 *   - il riepilogo visibile (sezioni etichetta/valore),
 *   - il testo copiabile,
 *   - il messaggio e il link WhatsApp (https://wa.me/NUMERO?text=TESTO).
 * Così ciò che il cliente vede è esattamente ciò che invia.
 */
import {
  calcola,
  etichettaPrezzo,
  etichettaSubtotale,
  sintesiTotale,
  type PrezzoVoce,
  type RisultatoCalcolo,
  type SintesiTotale,
} from './prezzi';

export interface RigaAcquisto {
  id: string;
  nome: string;
  stato: string;
  quantita: number;
  prezzo: PrezzoVoce;
}

export interface RichiestaLibera {
  id: string;
  /** nuovo | rigenerato | ricambio | accessorio */
  tipo: string;
  descrizione: string;
  quantita: number;
}

export interface PreventivoRiparazione {
  percorso: 'riparazione';
  apparecchio: string;
  modello: string;
  sintomi: string[];
  descrizione: string;
  interventi: Array<{ id: string; nome: string; prezzo: PrezzoVoce; inclusa?: boolean }>;
  foto: number;
  nome: string;
}

export interface PreventivoAcquisto {
  percorso: 'acquisto';
  righe: RigaAcquisto[];
  richieste: RichiestaLibera[];
  note: string;
  nome: string;
}

export type Preventivo = PreventivoRiparazione | PreventivoAcquisto;

export interface Sezione {
  etichetta: string;
  valore: string;
}

export interface Riepilogo {
  apertura: string;
  sezioni: Sezione[];
  calcolo: RisultatoCalcolo;
  totale: SintesiTotale;
  chiusura: string;
  /** Testo semplice per “Copia riepilogo”. */
  testo: string;
  /** Testo con la formattazione di WhatsApp (*grassetto*). */
  messaggio: string;
  /** Link pronto, oppure null se WhatsApp non è configurato. */
  url: string | null;
  /** Problemi che impediscono l’invio (campi mancanti o numero non configurato). */
  blocchi: string[];
}

export const LUNGHEZZA_MASSIMA_TESTO = 600;

/** Pulisce testo libero: niente caratteri di controllo, spazi compatti, lunghezza limitata. */
export function pulisci(testo: string, max = LUNGHEZZA_MASSIMA_TESTO): string {
  return Array.from(
    testo
      .normalize('NFC')
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028\u2029]/g, '')
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  )
    .slice(0, max)
    .join('')
    .trim();
}

export function linkWhatsApp(numero: string, messaggio: string): string {
  if (!/^[1-9]\d{7,14}$/.test(numero)) throw new Error('Numero WhatsApp non valido: servono solo cifre in formato internazionale.');
  // encodeURIComponent lascia ' ( ) ! * ~: li codifichiamo per un attributo href sempre sicuro.
  const testo = encodeURIComponent(messaggio).replace(/['()!*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `https://wa.me/${numero}?text=${testo}`;
}

function righeCalcoloRiparazione(p: PreventivoRiparazione) {
  return p.interventi.map((i) => ({ id: i.id, descrizione: i.nome, quantita: 1, prezzo: i.prezzo, inclusa: i.inclusa }));
}

function righeCalcoloAcquisto(p: PreventivoAcquisto) {
  return [
    ...p.righe.map((r) => ({ id: r.id, descrizione: `${r.nome} (${r.stato.toLowerCase()})`, quantita: r.quantita, prezzo: r.prezzo })),
    ...p.richieste.map((r) => ({
      id: r.id,
      descrizione: `${etichettaTipoRichiesta(r.tipo)}: ${pulisci(r.descrizione, 120) || 'da specificare'}`,
      quantita: r.quantita,
      prezzo: { tipo: 'da-valutare' } as PrezzoVoce,
    })),
  ];
}

export function etichettaTipoRichiesta(tipo: string): string {
  return (
    { nuovo: 'Apparecchio nuovo', rigenerato: 'Apparecchio rigenerato', ricambio: 'Ricambio', accessorio: 'Accessorio' }[tipo] ??
    'Articolo'
  );
}

export function creaRiepilogo(p: Preventivo, numeroWhatsApp: string | null): Riepilogo {
  const sezioni: Sezione[] = [];
  const blocchi: string[] = [];
  const nome = pulisci(p.nome, 60);
  let apertura: string;
  let chiusura: string;
  let calcolo: RisultatoCalcolo;
  // Righe di dettaglio non usate come sezioni (elenco articoli).
  const elenco: string[] = [];

  if (p.percorso === 'riparazione') {
    apertura = 'Buongiorno BR Service, vorrei un preventivo per una riparazione.';
    const modello = pulisci(p.modello, 60);
    const apparecchio = [p.apparecchio, modello || 'modello da verificare'].filter(Boolean).join(' ');
    if (!p.apparecchio) blocchi.push('Scegli il tipo di apparecchio.');
    sezioni.push({ etichetta: 'Apparecchio', valore: apparecchio });
    const descrizione = pulisci(p.descrizione);
    const problema = [p.sintomi.join(', '), descrizione].filter(Boolean).join('. ');
    if (!problema) blocchi.push('Indica almeno un sintomo o descrivi il problema.');
    sezioni.push({ etichetta: 'Problema', valore: problema });
    sezioni.push({ etichetta: 'Interventi richiesti', valore: p.interventi.map((i) => i.nome).join(', ') });
    calcolo = calcola(righeCalcoloRiparazione(p));
    if (p.foto > 0) sezioni.push({ etichetta: 'Foto', valore: `${p.foto} da allegare in chat` });
    chiusura = `Potete confermarmi il costo e i prossimi passaggi? Grazie${nome ? `, ${nome}` : ''}`;
  } else {
    apertura = 'Buongiorno BR Service, vorrei un preventivo per un acquisto.';
    calcolo = calcola(righeCalcoloAcquisto(p));
    calcolo.righe.forEach((r, i) => {
      const unitario = r.inclusa ? 'incluso' : etichettaPrezzo(r.prezzo).replace('Prezzo su richiesta', 'su richiesta');
      elenco.push(
        `${i + 1}. ${r.descrizione} — Qtà ${r.quantita} — Prezzo unitario: ${unitario} — Subtotale: ${etichettaSubtotale(r.subtotale).toLowerCase()}`,
      );
    });
    if (calcolo.righe.length === 0) blocchi.push('Aggiungi almeno un articolo o una richiesta.');
    if (p.richieste.some((r) => !pulisci(r.descrizione))) blocchi.push('Descrivi ogni articolo fuori elenco.');
    const note = pulisci(p.note);
    if (note) sezioni.push({ etichetta: 'Note', valore: note });
    chiusura = `Potete confermarmi disponibilità, prezzo e ritiro in negozio? Grazie${nome ? `, ${nome}` : ''}`;
  }

  // In riparazione, senza interventi scelti il costo dipende comunque dalla diagnosi.
  const totale = sintesiTotale(
    p.percorso === 'riparazione' && calcolo.esito === 'vuoto' ? { ...calcolo, esito: 'da-valutare' } : calcolo,
    p.percorso,
  );
  const valoreStima = totale.valore === '—' ? '' : `${totale.etichetta === 'Stima' ? '' : `${totale.etichetta}: `}${totale.valore}`;
  sezioni.push({ etichetta: 'Stima indicativa', valore: valoreStima });
  if (calcolo.esito === 'parziale') {
    sezioni.push({ etichetta: 'Da confermare', valore: calcolo.daValutare.join('; ') });
  }

  const visibili = sezioni.filter((s) => s.valore.trim() !== '');

  const costruisci = (grassetto: boolean) => {
    const b = (s: string) => (grassetto ? `*${s}*` : s);
    const corpo: string[] = [];
    if (elenco.length) {
      corpo.push(b('Articoli'));
      corpo.push(...elenco);
      corpo.push('');
    }
    corpo.push(...visibili.map((s) => `${b(s.etichetta)} — ${s.valore}`));
    return [apertura, '', ...corpo, '', chiusura].join('\n').replace(/\n{3,}/g, '\n\n');
  };

  const testo = costruisci(false);
  const messaggio = costruisci(true);

  if (!numeroWhatsApp) blocchi.push('WhatsApp non configurato');
  const url = numeroWhatsApp ? linkWhatsApp(numeroWhatsApp, messaggio) : null;

  return { apertura, sezioni: visibili, calcolo, totale, chiusura, testo, messaggio, url, blocchi };
}
