import { describe, expect, it } from 'vitest';
import { creaRiepilogo, linkWhatsApp, pulisci, type PreventivoAcquisto, type PreventivoRiparazione } from '../../src/lib/riepilogo';
import { numeroWhatsApp, NEGOZIO } from '../../src/data/negozio';

// Numero fittizio non assegnabile, usato solo per costruire e decodificare il link. Nessun invio.
const FITTIZIO = '390000000000';

const riparazione: PreventivoRiparazione = {
  percorso: 'riparazione',
  apparecchio: 'Folletto',
  modello: 'VK150',
  sintomi: ['Perde potenza'],
  descrizione: "L'apparecchio s'è fermato all'improvviso: perché? Costo ~ 50%? & #ok\nSeconda riga",
  interventi: [{ id: 'diagnosi', nome: 'Diagnosi del guasto', prezzo: { tipo: 'da-valutare' } }],
  foto: 2,
  nome: 'Maria Rosaria',
};

describe('creaRiepilogo — riparazione', () => {
  it('segue il modello di messaggio del brief e omette le righe vuote', () => {
    const r = creaRiepilogo(riparazione, FITTIZIO);
    expect(r.messaggio.split('\n')[0]).toBe('Buongiorno BR Service, vorrei un preventivo per una riparazione.');
    expect(r.messaggio).toContain('*Apparecchio* — Folletto VK150');
    expect(r.messaggio).toContain('*Interventi richiesti* — Diagnosi del guasto');
    expect(r.messaggio).toContain('*Stima indicativa* — Da valutare in negozio');
    expect(r.messaggio).toContain('*Foto* — 2 da allegare in chat');
    expect(r.messaggio.trim().endsWith('Grazie, Maria Rosaria')).toBe(true);
    expect(r.messaggio).not.toContain('0,00');
    const senzaFoto = creaRiepilogo({ ...riparazione, foto: 0, interventi: [] }, FITTIZIO);
    expect(senzaFoto.messaggio).not.toContain('*Foto*');
    expect(senzaFoto.messaggio).not.toContain('*Interventi richiesti*');
  });

  it('il link decodificato è identico al messaggio, con accenti, simboli e a capo', () => {
    const r = creaRiepilogo(riparazione, FITTIZIO);
    const url = new URL(r.url!);
    expect(url.origin + url.pathname).toBe(`https://wa.me/${FITTIZIO}`);
    expect(url.searchParams.get('text')).toBe(r.messaggio);
    expect(r.url).not.toMatch(/[\s'"]/);
    expect(r.messaggio).toContain("perché? Costo ~ 50%? & #ok");
  });

  it('il testo copiabile coincide con il messaggio senza grassetti', () => {
    const r = creaRiepilogo(riparazione, FITTIZIO);
    expect(r.testo).toBe(r.messaggio.replace(/\*(Apparecchio|Problema|Interventi richiesti|Stima indicativa|Foto)\*/g, '$1'));
  });

  it('senza numero configurato non genera link ma mantiene il riepilogo', () => {
    const r = creaRiepilogo(riparazione, null);
    expect(r.url).toBeNull();
    expect(r.blocchi).toContain('WhatsApp non configurato');
    expect(r.testo.length).toBeGreaterThan(50);
  });

  it('segnala i campi mancanti', () => {
    const r = creaRiepilogo({ ...riparazione, apparecchio: '', sintomi: [], descrizione: '' }, FITTIZIO);
    expect(r.blocchi).toEqual(['Scegli il tipo di apparecchio.', 'Indica almeno un sintomo o descrivi il problema.']);
  });
});

describe('creaRiepilogo — acquisto', () => {
  const acquisto: PreventivoAcquisto = {
    percorso: 'acquisto',
    righe: [
      { id: 'a', nome: 'Folletto VK150', stato: 'Rigenerato', quantita: 1, prezzo: { tipo: 'fisso', centesimi: 15000 } },
      { id: 'b', nome: 'Sacchetti FP140/150', stato: 'Nuovo', quantita: 3, prezzo: { tipo: 'fisso', centesimi: 2490 } },
    ],
    richieste: [{ id: 'r1', tipo: 'ricambio', descrizione: 'Spazzola battitappeto EB351', quantita: 1 }],
    note: '',
    nome: '',
  };
  it('riporta stato, quantità, unitario, subtotale e voci da confermare', () => {
    const r = creaRiepilogo(acquisto, FITTIZIO);
    expect(r.messaggio).toContain('1. Folletto VK150 (rigenerato) — Qtà 1 — Prezzo unitario: 150,00 € — Subtotale: 150,00 €');
    expect(r.messaggio).toContain('2. Sacchetti FP140/150 (nuovo) — Qtà 3 — Prezzo unitario: 24,90 € — Subtotale: 74,70 €');
    expect(r.messaggio).toContain('3. Ricambio: Spazzola battitappeto EB351 — Qtà 1 — Prezzo unitario: su richiesta — Subtotale: da valutare');
    expect(r.messaggio).toContain('*Stima indicativa* — Subtotale noto: 224,70 €');
    expect(r.messaggio).toContain('*Da confermare* — Ricambio: Spazzola battitappeto EB351');
    expect(r.messaggio).toContain('disponibilità, prezzo e ritiro in negozio? Grazie');
    expect(r.messaggio.endsWith('Grazie')).toBe(true);
  });
  it('blocca l’invio se non ci sono articoli', () => {
    const r = creaRiepilogo({ ...acquisto, righe: [], richieste: [] }, FITTIZIO);
    expect(r.blocchi).toContain('Aggiungi almeno un articolo o una richiesta.');
  });
  it('gestisce messaggi lunghi in modo sicuro', () => {
    const lunga = 'è'.repeat(5000);
    const r = creaRiepilogo({ ...acquisto, note: lunga }, FITTIZIO);
    expect(r.messaggio.length).toBeLessThan(1500);
    expect(new URL(r.url!).searchParams.get('text')).toBe(r.messaggio);
  });
});

describe('utilità', () => {
  it('pulisci rimuove caratteri di controllo e limita la lunghezza', () => {
    expect(pulisci('  ciao\u0000\u200b  mondo \r\n\r\n\r\nfine ')).toBe('ciao mondo \n\nfine'.replace(' \n', '\n'));
    expect(pulisci('😀'.repeat(10), 3)).toBe('😀😀😀');
  });
  it('linkWhatsApp accetta solo cifre in formato internazionale', () => {
    expect(() => linkWhatsApp('+39 333', 'x')).toThrow();
    expect(() => linkWhatsApp('0039333', 'x')).toThrow();
  });
  it('WhatsApp usa il cellulare confermato', () => {
    expect(NEGOZIO.whatsapp.verificato).toBe(true);
    expect(numeroWhatsApp()).toBe(NEGOZIO.cellulare.e164.slice(1));
  });
});
