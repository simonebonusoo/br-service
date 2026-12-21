import { describe, expect, it } from 'vitest';
import { statoApertura } from '../../src/lib/orari';
import { NEGOZIO } from '../../src/data/negozio';

const S = NEGOZIO.orari.settimana;
// Date in UTC: a dicembre Roma è UTC+1, a luglio UTC+2.
describe('statoApertura (Europe/Rome)', () => {
  it('aperto il martedì mattina', () => {
    expect(statoApertura(new Date('2026-12-15T09:00:00Z'), S).testo).toBe('Aperto ora · chiude alle 12:45');
  });
  it('chiuso nella pausa pranzo', () => {
    const s = statoApertura(new Date('2026-12-15T13:00:00Z'), S);
    expect(s.aperto).toBe(false);
    expect(s.testo).toBe('Chiuso ora · riapre alle 16:30');
  });
  it('alla chiusura esatta risulta chiuso', () => {
    expect(statoApertura(new Date('2026-12-15T11:45:00Z'), S).aperto).toBe(false);
  });
  it('sabato pomeriggio rimanda a lunedì', () => {
    expect(statoApertura(new Date('2026-12-19T16:00:00Z'), S).testo).toBe('Chiuso ora · riapre lunedì alle 08:30');
  });
  it('domenica rimanda a domani', () => {
    expect(statoApertura(new Date('2026-12-20T10:00:00Z'), S).testo).toBe('Chiuso ora · riapre domani alle 08:30');
  });
  it('rispetta l’ora legale', () => {
    expect(statoApertura(new Date('2026-07-14T06:45:00Z'), S).aperto).toBe(true); // 08:45 a Roma
    expect(statoApertura(new Date('2026-07-14T17:20:00Z'), S).aperto).toBe(true); // 19:20 a Roma
    expect(statoApertura(new Date('2026-07-14T17:31:00Z'), S).aperto).toBe(false);
  });
  it('applica le eccezioni note', () => {
    const s = statoApertura(new Date('2026-12-15T09:00:00Z'), S, [{ data: '2026-12-15', fasce: [], nota: 'Chiuso per inventario' }]);
    expect(s.aperto).toBe(false);
    expect(s.eccezione).toBe('Chiuso per inventario');
    expect(s.testo).toBe('Chiuso ora · riapre domani alle 08:30');
  });
});

describe('feste 2026/27 del negozio', () => {
  const E = NEGOZIO.orari.eccezioni;
  it('il 24 dicembre è aperto la mattina e chiuso il pomeriggio, poi riapre lunedì 28', () => {
    expect(statoApertura(new Date('2026-12-24T09:00:00Z'), S, E).aperto).toBe(true); // 10:00 a Roma
    const pomeriggio = statoApertura(new Date('2026-12-24T16:00:00Z'), S, E); // 17:00 a Roma
    expect(pomeriggio.aperto).toBe(false);
    expect(pomeriggio.testo).toBe('Chiuso ora · riapre lunedì alle 08:30');
    expect(pomeriggio.eccezione).toContain('solo la mattina');
  });
  it('Santo Stefano (sabato) è chiuso', () => {
    expect(statoApertura(new Date('2026-12-26T09:00:00Z'), S, E).aperto).toBe(false);
  });
  it('il 31 dicembre pomeriggio rimanda a lunedì 4 gennaio', () => {
    expect(statoApertura(new Date('2026-12-31T15:00:00Z'), S, E).testo).toBe('Chiuso ora · riapre lunedì alle 08:30');
  });
  it('il 2 gennaio (sabato) è chiuso', () => {
    expect(statoApertura(new Date('2027-01-02T09:00:00Z'), S, E).aperto).toBe(false);
  });
});
