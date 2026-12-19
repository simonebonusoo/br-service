// Prezzi SINTETICI usati solo qui, per dimostrare il calcolo: non sono prezzi del negozio.
import { describe, expect, it } from 'vitest';
import {
  calcola, formatEuro, normalizzaQuantita, prezzoEffettivo, risolviInclusioni, sintesiTotale, type VoceListino,
} from '../../src/lib/prezzi';
import { LISTINO_ARTICOLI, INTERVENTI } from '../../src/data/listino';

const fisso = (c: number) => ({ tipo: 'fisso', centesimi: c }) as const;
const ignoto = { tipo: 'da-valutare' } as const;

describe('formatEuro', () => {
  it('usa il formato italiano', () => {
    expect(formatEuro(12950)).toBe('129,50 €');
    expect(formatEuro(123456)).toBe('1.234,56 €');
    expect(formatEuro(5)).toBe('0,05 €');
  });
  it('rifiuta importi non interi', () => expect(() => formatEuro(10.5)).toThrow());
});

describe('calcola', () => {
  it('moltiplica quantità per prezzo e somma i subtotali', () => {
    const r = calcola([
      { id: 'a', descrizione: 'A', quantita: 2, prezzo: fisso(1990) },
      { id: 'b', descrizione: 'B', quantita: 3, prezzo: fisso(10) },
    ]);
    expect(r.righe.map((x) => x.subtotale)).toEqual([fisso(3980), fisso(30)]);
    expect(r.notoMinCentesimi).toBe(4010);
    expect(r.esito).toBe('completo');
    expect(sintesiTotale(r, 'acquisto').valore).toBe('40,10 €');
  });
  it('evita errori di virgola mobile', () => {
    const r = calcola([{ id: 'a', descrizione: 'A', quantita: 3, prezzo: fisso(10) }, { id: 'b', descrizione: 'B', quantita: 1, prezzo: fisso(20) }]);
    expect(sintesiTotale(r, 'acquisto').valore).toBe('0,50 €');
  });
  it('mostra il subtotale noto e le voci da valutare', () => {
    const r = calcola([
      { id: 'a', descrizione: 'Sacchetti', quantita: 2, prezzo: fisso(2500) },
      { id: 'b', descrizione: 'Ricambio X', quantita: 1, prezzo: ignoto },
    ]);
    expect(r.esito).toBe('parziale');
    expect(r.daValutare).toEqual(['Ricambio X']);
    const s = sintesiTotale(r, 'acquisto');
    expect(s.etichetta).toBe('Subtotale noto');
    expect(s.valore).toBe('50,00 €');
  });
  it('non mostra mai 0 € se tutto è ignoto', () => {
    const r = calcola([{ id: 'b', descrizione: 'X', quantita: 4, prezzo: ignoto }]);
    expect(r.esito).toBe('da-valutare');
    const s = sintesiTotale(r, 'riparazione');
    expect(s.valore).toBe('Da valutare in negozio');
    expect(JSON.stringify(s)).not.toContain('0,00');
  });
  it('gestisce gli intervalli documentati', () => {
    const r = calcola([
      { id: 'a', descrizione: 'Diagnosi', quantita: 1, prezzo: { tipo: 'intervallo', minCentesimi: 2000, maxCentesimi: 3500 } },
      { id: 'b', descrizione: 'Cavo', quantita: 1, prezzo: fisso(1500) },
    ]);
    expect(r.esito).toBe('stima');
    expect(sintesiTotale(r, 'riparazione').valore).toBe('35,00 € – 50,00 €');
  });
  it('non somma due volte le prestazioni incluse', () => {
    const r = calcola([
      { id: 'd', descrizione: 'Diagnosi', quantita: 1, prezzo: fisso(2000), inclusa: true },
      { id: 'r', descrizione: 'Revisione', quantita: 1, prezzo: fisso(6000) },
    ]);
    expect(r.notoMinCentesimi).toBe(6000);
    expect(r.righe[0]!.subtotale).toEqual({ tipo: 'incluso' });
  });
  it('rifiuta quantità non valide', () => {
    expect(() => calcola([{ id: 'a', descrizione: 'A', quantita: 0, prezzo: fisso(1) }])).toThrow();
    expect(() => calcola([{ id: 'a', descrizione: 'A', quantita: 1.5, prezzo: fisso(1) }])).toThrow();
  });
  it('restituisce vuoto senza righe', () => expect(calcola([]).esito).toBe('vuoto'));
});

describe('prezzoEffettivo e inclusioni', () => {
  const voce = (id: string, extra: Partial<VoceListino> = {}): VoceListino => ({
    id, nome: id, prezzo: fisso(1000), verifica: 'approvato', fonte: 'test', data: '2026-12-19', ...extra,
  });
  it('ignora i prezzi non approvati', () => {
    expect(prezzoEffettivo(voce('x', { verifica: 'da-confermare' }))).toEqual(ignoto);
    expect(prezzoEffettivo(undefined)).toEqual(ignoto);
  });
  it('scarta importi incoerenti', () => {
    expect(prezzoEffettivo(voce('x', { prezzo: { tipo: 'intervallo', minCentesimi: 500, maxCentesimi: 100 } }))).toEqual(ignoto);
    expect(prezzoEffettivo(voce('x', { prezzo: { tipo: 'fisso', centesimi: -1 } }))).toEqual(ignoto);
  });
  it('risolve le inclusioni solo tra voci approvate', () => {
    const diag = voce('diagnosi', { inclusaCon: ['revisione'] });
    expect([...risolviInclusioni([diag, voce('revisione')])]).toEqual(['diagnosi']);
    expect([...risolviInclusioni([diag, voce('revisione', { verifica: 'da-confermare' })])]).toEqual([]);
    expect([...risolviInclusioni([diag])]).toEqual([]);
  });
  it('il listino reale non contiene prezzi approvati senza fonte e data', () => {
    for (const v of [...Object.values(LISTINO_ARTICOLI), ...INTERVENTI]) {
      if (v.verifica === 'approvato') {
        expect(v.fonte).not.toBe('');
        expect(v.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});

describe('normalizzaQuantita', () => {
  it.each([
    ['3', 3, null],
    ['0', 1, 'La quantità minima è 1.'],
    ['-2', 1, 'La quantità minima è 1.'],
    ['2.5', 3, 'Solo quantità intere.'],
    ['2,4', 2, 'Solo quantità intere.'],
    ['abc', 1, 'Inserisci un numero intero.'],
    ['999', 10, 'Puoi richiederne al massimo 10. Per quantità maggiori scrivilo nelle note.'],
  ])('%s → %s', (input, valore, errore) => {
    const r = normalizzaQuantita(input, 10, 1);
    expect(r.valore).toBe(valore);
    expect(r.errore).toBe(errore);
  });
});
