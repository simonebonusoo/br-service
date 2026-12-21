// Prezzi SINTETICI usati solo qui, per verificare i dati strutturati: non sono prezzi del negozio.
import { describe, expect, it } from 'vitest';
import { datiNegozio, datiProdotto, datiSito, descrizioneMeta, MAX_DESCRIZIONE } from '../../src/lib/seo';
import { NEGOZIO } from '../../src/data/negozio';

describe('descrizioneMeta', () => {
  it('lascia intatte le descrizioni corte, normalizzando gli spazi', () => {
    expect(descrizioneMeta('Ricambi  Folletto\na Nardò.')).toBe('Ricambi Folletto a Nardò.');
  });

  it('taglia a fine frase quando la frase è abbastanza lunga', () => {
    const prima = 'Folletto VK150 rigenerato a Nardò da BR Service con garanzia di prova in negozio e sacchetti facili da trovare.';
    const r = descrizioneMeta(`${prima} Seconda frase che sfora sicuramente il limite dei centosessanta caratteri previsto.`);
    expect(r).toBe(prima);
  });

  it('altrimenti taglia all’ultima parola intera con i puntini', () => {
    const lungo = 'parola '.repeat(40);
    const r = descrizioneMeta(lungo);
    expect(r.length).toBeLessThanOrEqual(MAX_DESCRIZIONE);
    expect(r.endsWith('parola…')).toBe(true);
  });
});

describe('datiNegozio', () => {
  const d = datiNegozio() as Record<string, any>;

  it('collega il sito alla scheda Google con coordinate e mappa', () => {
    const scheda = `https://maps.google.com/?cid=${NEGOZIO.google.cid}`;
    expect(d.sameAs).toContain(scheda);
    expect(d.hasMap).toBe(scheda);
    expect(d.geo).toMatchObject({ '@type': 'GeoCoordinates', latitude: NEGOZIO.google.geo.lat, longitude: NEGOZIO.google.geo.lng });
    expect(d.alternateName).toContain(NEGOZIO.google.nomeScheda);
  });

  it('ha un solo telefono principale e i due numeri tra i contatti', () => {
    expect(d.telephone).toBe(NEGOZIO.telefono.valore.e164);
    expect(d.contactPoint.map((c: any) => c.telephone)).toEqual([NEGOZIO.telefono.valore.e164, NEGOZIO.cellulare.e164]);
  });

  it('riporta gli orari della settimana, domenica esclusa', () => {
    const ordinari = d.openingHoursSpecification.filter((o: any) => o.dayOfWeek);
    const giorni = new Set(ordinari.map((o: any) => o.dayOfWeek));
    expect(giorni.has('Sunday')).toBe(false);
    expect(giorni.size).toBe(6);
  });
});

describe('orari festivi nei dati strutturati', () => {
  const d = datiNegozio() as Record<string, any>;
  const speciali = d.openingHoursSpecification.filter((o: any) => o.validFrom);

  it('ogni eccezione del negozio è dichiarata, con validFrom = validThrough', () => {
    const date = new Set(speciali.map((o: any) => o.validFrom));
    expect([...date].sort()).toEqual(NEGOZIO.orari.eccezioni.map((e) => e.data).sort());
    for (const o of speciali) expect(o.validThrough).toBe(o.validFrom);
  });

  it('chiuso = 00:00–00:00, mezza giornata = solo mattina', () => {
    expect(speciali.find((o: any) => o.validFrom === '2026-12-25')).toMatchObject({ opens: '00:00', closes: '00:00' });
    expect(speciali.filter((o: any) => o.validFrom === '2026-12-24')).toEqual([
      expect.objectContaining({ opens: '08:30', closes: '12:45' }),
    ]);
  });
});

describe('datiSito', () => {
  it('dichiara nome, lingua ed editore', () => {
    expect(datiSito()).toMatchObject({ '@type': 'WebSite', name: 'BR Service', inLanguage: 'it-IT', publisher: { '@id': `${NEGOZIO.sito}/#negozio` } });
  });
});

describe('datiProdotto', () => {
  const base = { nome: 'Articolo di prova', modello: 'X1', marca: 'Marca', descrizione: 'Prova.', percorso: '/catalogo/prova/', rigenerato: true };

  it('senza prezzo non genera alcun Product', () => {
    expect(datiProdotto({ ...base, prezzo: { tipo: 'da-valutare' } })).toBeNull();
  });

  it('con prezzo fisso genera un Offer completo', () => {
    const d = datiProdotto({ ...base, prezzo: { tipo: 'fisso', centesimi: 12345 } }) as Record<string, any>;
    expect(d.offers).toMatchObject({
      '@type': 'Offer',
      price: '123.45',
      priceCurrency: 'EUR',
      itemCondition: 'https://schema.org/RefurbishedCondition',
      url: `${NEGOZIO.sito}/catalogo/prova/`,
    });
    expect(d.offers.availability).toBeUndefined();
  });

  it('con intervallo genera un AggregateOffer', () => {
    const d = datiProdotto({ ...base, rigenerato: false, prezzo: { tipo: 'intervallo', minCentesimi: 1000, maxCentesimi: 2000 } }) as Record<string, any>;
    expect(d.itemCondition).toBe('https://schema.org/NewCondition');
    expect(d.offers).toMatchObject({ '@type': 'AggregateOffer', lowPrice: '10.00', highPrice: '20.00' });
  });
});
