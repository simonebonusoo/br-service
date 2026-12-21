/**
 * PDF del preventivo: impaginato con il marchio BR Service, generato nel browser.
 * jsPDF viene caricato solo al clic su “Scarica PDF”; nessun dato lascia il dispositivo.
 */
import type { Riepilogo } from '../lib/riepilogo';
import { etichettaPrezzo, etichettaSubtotale } from '../lib/prezzi';
import logoUrl from '../assets/marchio/lockup-su-chiaro.png?url';

export interface DatiNegozioPdf {
  nome: string;
  indirizzo: string;
  telefono: string;
  cellulare: string;
  email: string;
  partitaIva: string;
  sito: string;
}

export interface DatiPdf {
  percorso: 'riparazione' | 'acquisto';
  nome: string;
  riepilogo: Riepilogo;
  negozio: DatiNegozioPdf;
}

const ARANCIO: [number, number, number] = [232, 145, 46];
const GRAFITE: [number, number, number] = [28, 27, 32];
const GRIGIO: [number, number, number] = [110, 108, 116];
const LINEA: [number, number, number] = [226, 224, 220];
const CARTA: [number, number, number] = [248, 246, 242];

/** I caratteri standard del PDF coprono il latino: tolgo solo ciò che non saprebbero disegnare. */
const t = (s: string) =>
  s
    .replace(/[\u00a0\u202f]/g, ' ')
    // trattini tipografici (es. il trattino non divisibile di “VK130‑131”) → trattino normale
    .replace(/[\u2010\u2011\u2212]/g, '-')
    .replace(/[^\u0000-\u00ff\u20ac\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u2022]/g, '');

async function caricaLogo(): Promise<{ dati: string; l: number; a: number } | null> {
  try {
    const blob = await (await fetch(logoUrl)).blob();
    const dati = await new Promise<string>((ok, ko) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = ko;
      r.readAsDataURL(blob);
    });
    const img = new Image();
    img.src = dati;
    await img.decode();
    return { dati, l: img.naturalWidth, a: img.naturalHeight };
  } catch {
    return null;
  }
}

function dataOggi(): string {
  return new Date().toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' });
}

function nomeFile(percorso: DatiPdf['percorso']): string {
  const d = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  return `preventivo-br-service-${percorso}-${d}.pdf`;
}

export async function scaricaPdf({ percorso, nome, riepilogo, negozio }: DatiPdf): Promise<void> {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), caricaLogo()]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 18;
  const larghezza = W - 2 * M;
  let y = 0;

  const colore = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  const font = (stile: 'normal' | 'bold', pt: number, c: [number, number, number] = GRAFITE) => {
    doc.setFont('helvetica', stile);
    doc.setFontSize(pt);
    colore(c);
  };
  const piede = () => {
    doc.setDrawColor(...LINEA);
    doc.line(M, H - 20, W - M, H - 20);
    font('normal', 8, GRIGIO);
    doc.text(t(`${negozio.nome} · ${negozio.indirizzo} · P. IVA ${negozio.partitaIva}`), M, H - 14);
    doc.text(t(`Tel. ${negozio.telefono} · Cell. ${negozio.cellulare} · ${negozio.email} · ${negozio.sito}`), M, H - 10);
  };
  /** Nuova pagina se lo spazio non basta. */
  const spazio = (h: number) => {
    if (y + h > H - 26) {
      piede();
      doc.addPage();
      y = M;
    }
  };
  const paragrafo = (testo: string, pt = 10, c: [number, number, number] = GRAFITE, stile: 'normal' | 'bold' = 'normal', larg = larghezza, x = M) => {
    font(stile, pt, c);
    const righe = doc.splitTextToSize(t(testo), larg) as string[];
    const passo = pt * 0.45;
    righe.forEach((r) => {
      spazio(passo);
      doc.text(r, x, y);
      y += passo;
    });
  };

  /* Intestazione */
  doc.setFillColor(...ARANCIO);
  doc.rect(0, 0, W, 4, 'F');
  y = 16;
  if (logo) {
    const h = 12;
    doc.addImage(logo.dati, 'PNG', M, y - 4, (logo.l / logo.a) * h, h, 'logo', 'FAST');
  } else {
    font('bold', 18);
    doc.text('BR Service', M, y + 4);
  }
  font('bold', 9, GRIGIO);
  doc.text('PREVENTIVO', W - M, y, { align: 'right' });
  font('normal', 9, GRIGIO);
  doc.text(t(dataOggi()), W - M, y + 5, { align: 'right' });
  y += 18;
  doc.setDrawColor(...LINEA);
  doc.line(M, y, W - M, y);
  y += 11;

  /* Titolo */
  font('bold', 20);
  doc.text(percorso === 'riparazione' ? 'Richiesta di riparazione' : 'Richiesta di acquisto', M, y);
  y += 7;
  paragrafo(nome ? `Per: ${nome}` : 'Riepilogo preparato sul sito brservicenardo.it', 10, GRIGIO);
  y += 5;

  /* Articoli (acquisto) o interventi (riparazione) */
  const righe = riepilogo.calcolo.righe;
  if (righe.length) {
    spazio(16);
    // Colonne a larghezza fissa: ogni cella va a capo dentro la sua colonna, mai sopra la vicina.
    const PAD = 3;
    const SPAZIO_COL = 4;
    const lSub = 34;
    const lPrezzo = 36;
    const lQta = 12;
    const xSubDx = W - M - PAD;
    const xPrezzoDx = xSubDx - lSub - SPAZIO_COL;
    const xQtaCentro = xPrezzoDx - lPrezzo - SPAZIO_COL - lQta / 2;
    const xDesc = M + PAD;
    const lDesc = xQtaCentro - lQta / 2 - SPAZIO_COL - xDesc;
    const INTERLINEA = 4.6;

    doc.setFillColor(...CARTA);
    doc.rect(M, y - 5, larghezza, 8, 'F');
    font('bold', 8.5, GRIGIO);
    doc.text(percorso === 'acquisto' ? 'ARTICOLO' : 'INTERVENTO', xDesc, y);
    doc.text('QTÀ', xQtaCentro, y, { align: 'center' });
    doc.text('PREZZO', xPrezzoDx, y, { align: 'right' });
    doc.text('SUBTOTALE', xSubDx, y, { align: 'right' });
    y += 8;
    righe.forEach((r) => {
      font('normal', 10);
      const desc = doc.splitTextToSize(t(r.descrizione), lDesc) as string[];
      const prezzo = doc.splitTextToSize(t(r.inclusa ? 'incluso' : etichettaPrezzo(r.prezzo)), lPrezzo) as string[];
      font('bold', 10);
      const sub = doc.splitTextToSize(t(r.inclusa ? '—' : etichettaSubtotale(r.subtotale)), lSub) as string[];
      const h = Math.max(desc.length, prezzo.length, sub.length) * INTERLINEA + 4;
      spazio(h);
      font('normal', 10);
      doc.text(desc, xDesc, y, { lineHeightFactor: 1.15 });
      doc.text(String(r.quantita), xQtaCentro, y, { align: 'center' });
      doc.text(prezzo, xPrezzoDx, y, { align: 'right', lineHeightFactor: 1.15 });
      font('bold', 10);
      doc.text(sub, xSubDx, y, { align: 'right', lineHeightFactor: 1.15 });
      y += h;
      doc.setDrawColor(...LINEA);
      doc.line(M, y - 3, W - M, y - 3);
    });
    y += 3;
  }

  /* Totale */
  if (riepilogo.totale.valore && riepilogo.totale.valore !== '—') {
    spazio(20);
    doc.setFillColor(...GRAFITE);
    doc.roundedRect(M, y, larghezza, 15, 2, 2, 'F');
    font('bold', 9, [200, 198, 204]);
    doc.text(t(riepilogo.totale.etichetta.toUpperCase()), M + 5, y + 9.3);
    font('bold', 15, [255, 255, 255]);
    doc.text(t(riepilogo.totale.valore), W - M - 5, y + 9.8, { align: 'right' });
    y += 22;
  }

  /* Dettagli */
  const dettagli = riepilogo.sezioni.filter((s) => s.etichetta !== 'Stima indicativa');
  if (dettagli.length) {
    spazio(12);
    font('bold', 12);
    doc.text('Dettagli', M, y);
    y += 7;
    dettagli.forEach((s) => {
      spazio(10);
      font('bold', 8.5, GRIGIO);
      doc.text(t(s.etichetta.toUpperCase()), M, y);
      y += 4.8;
      paragrafo(s.valore, 10.5);
      y += 3.5;
    });
  }

  /* Come procedere */
  y += 2;
  spazio(30);
  doc.setFillColor(...CARTA);
  const testoProcedi =
    percorso === 'riparazione'
      ? 'Porta l’apparecchio in negozio con il cavo di alimentazione: lo controlliamo e ti confermiamo costo e tempi prima di intervenire.'
      : 'Prezzi indicativi del listino. Ti confermiamo disponibilità e prezzo; pagamento e ritiro si concordano in negozio.';
  font('normal', 9.5);
  const righeProcedi = doc.splitTextToSize(t(testoProcedi), larghezza - 10) as string[];
  const hBox = righeProcedi.length * 4.4 + 13;
  doc.rect(M, y, larghezza, hBox, 'F');
  doc.setFillColor(...ARANCIO);
  doc.rect(M, y, 1.4, hBox, 'F');
  font('bold', 10);
  doc.text('Come procedere', M + 6, y + 7);
  font('normal', 9.5);
  doc.text(righeProcedi, M + 6, y + 12.5);
  y += hBox + 8;

  spazio(18);
  font('bold', 10);
  doc.text(t(`${negozio.nome} — Ricambi e assistenza Folletto e Bimby`), M, y);
  y += 5;
  font('normal', 9.5, GRIGIO);
  doc.text(t(`${negozio.indirizzo} · Tel. ${negozio.telefono}`), M, y);

  piede();
  doc.save(nomeFile(percorso));
}
