/**
 * `npm run dati` — controllo prima della pubblicazione.
 * Fallisce finché restano dati da confermare con il titolare. Non fa parte dei test di sviluppo.
 */
import { describe, expect, it } from 'vitest';
import { NEGOZIO } from '../../src/data/negozio';
import { LISTINO_ARTICOLI, INTERVENTI } from '../../src/data/listino';
import { PRODOTTI } from '../../src/data/prodotti';

describe('Dati pronti per la pubblicazione', () => {
  it.each([
    ['Ragione sociale', NEGOZIO.ragioneSociale.verifica],
    ['Partita IVA', NEGOZIO.partitaIva.verifica],
    ['Indirizzo', NEGOZIO.indirizzo.verifica],
    ['Telefono', NEGOZIO.telefono.verifica],
    ['Email', NEGOZIO.email.verifica],
    ['Orari', NEGOZIO.orari.verifica],
  ])('%s confermato dal titolare', (_campo, verifica) => {
    expect(verifica).toBe('confermato');
  });

  it('WhatsApp configurato e verificato', () => {
    expect(NEGOZIO.whatsapp.verificato).toBe(true);
    expect(NEGOZIO.whatsapp.numero).toMatch(/^[1-9]\d{7,14}$/);
  });

  it('Listino: almeno un prezzo approvato (facoltativo, segnala soltanto)', () => {
    const approvati = [...Object.values(LISTINO_ARTICOLI), ...INTERVENTI].filter((v) => v.verifica === 'approvato');
    if (approvati.length === 0) console.warn('Nessun prezzo approvato: il sito mostrerà “Prezzo su richiesta” ovunque.');
    expect(true).toBe(true);
  });

  it('Schede in bozza elencate', () => {
    const bozze = PRODOTTI.filter((p) => !p.pubblicato).map((p) => `${p.nome}: ${p.notaBozza}`);
    if (bozze.length) console.warn(`Schede in bozza:\n- ${bozze.join('\n- ')}`);
    expect(true).toBe(true);
  });
});
