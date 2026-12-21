/** Dati strutturati schema.org e metadati: solo informazioni documentate. */
import { LINK_SCHEDA_GOOGLE, NEGOZIO } from '../data/negozio';
import type { PrezzoVoce } from './prezzi';

const GIORNI_SCHEMA = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const ID_NEGOZIO = `${NEGOZIO.sito}/#negozio`;
export const ID_SITO = `${NEGOZIO.sito}/#sito`;

/** Lunghezza oltre la quale Google tronca di solito la meta description nei risultati. */
export const MAX_DESCRIZIONE = 160;

/**
 * Accorcia una meta description entro `max` caratteri, tagliando a fine frase se possibile,
 * altrimenti all’ultima parola intera (con “…”). Spazi multipli normalizzati.
 */
export function descrizioneMeta(testo: string, max = MAX_DESCRIZIONE): string {
  const t = testo.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const taglio = t.slice(0, max);
  const fineFrase = Math.max(taglio.lastIndexOf('. '), taglio.lastIndexOf('! '), taglio.lastIndexOf('? '));
  if (fineFrase >= max * 0.6) return taglio.slice(0, fineFrase + 1);
  const spazio = t.slice(0, max - 1).lastIndexOf(' ');
  return `${t.slice(0, spazio > 0 ? spazio : max - 1).replace(/[\s,;:.–—-]+$/, '')}…`;
}

export function datiNegozio(): Record<string, unknown> {
  const n = NEGOZIO;
  const dati: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    '@id': ID_NEGOZIO,
    name: n.nome,
    // Nome del sito e nome della scheda Google: aiutano Google a riconoscere la stessa attività.
    alternateName: [n.nomeEsteso, n.google.nomeScheda],
    url: `${n.sito}/`,
    image: `${n.sito}/og-image.jpg`,
    logo: `${n.sito}/icon-512.png`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: n.indirizzo.via,
      postalCode: n.indirizzo.cap,
      addressLocality: n.indirizzo.citta,
      addressRegion: n.indirizzo.provincia,
      addressCountry: n.indirizzo.paese,
    },
    geo: { '@type': 'GeoCoordinates', latitude: n.google.geo.lat, longitude: n.google.geo.lng },
    hasMap: LINK_SCHEDA_GOOGLE,
    sameAs: [LINK_SCHEDA_GOOGLE],
    areaServed: [
      { '@type': 'City', name: 'Nardò' },
      { '@type': 'AdministrativeArea', name: 'Provincia di Lecce' },
    ],
    knowsAbout: ['Vorwerk Folletto', 'Vorwerk Bimby', 'Riparazione di elettrodomestici', 'Ricambi per elettrodomestici'],
  };
  if (n.orari.verifica === 'confermato') {
    dati.openingHoursSpecification = Object.entries(n.orari.settimana).flatMap(([g, fasce]) =>
      fasce.map((f) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: GIORNI_SCHEMA[Number(g)], opens: f.da, closes: f.a })),
    );
    // Orari festivi (forma indicata da Google): giorno chiuso = 00:00–00:00 con validFrom/validThrough.
    const speciali = n.orari.eccezioni.flatMap((e) =>
      (e.fasce.length ? e.fasce : [{ da: '00:00', a: '00:00' }]).map((f) => ({
        '@type': 'OpeningHoursSpecification',
        opens: f.da,
        closes: f.a,
        validFrom: e.data,
        validThrough: e.data,
      })),
    );
    // Nello stesso elenco degli orari ordinari, come negli esempi di Google per le attività locali.
    dati.openingHoursSpecification = [...(dati.openingHoursSpecification as unknown[]), ...speciali];
  }
  // Recapiti inclusi solo quando confermati dal titolare. Un solo telefono principale
  // (come vuole schema.org); il cellulare va nei punti di contatto.
  if (n.telefono.verifica === 'confermato') {
    dati.telephone = n.telefono.valore.e164;
    dati.contactPoint = [
      { '@type': 'ContactPoint', contactType: 'customer service', telephone: n.telefono.valore.e164, availableLanguage: 'it' },
      { '@type': 'ContactPoint', contactType: 'customer service', telephone: n.cellulare.e164, availableLanguage: 'it' },
    ];
  }
  if (n.email.verifica === 'confermato') dati.email = n.email.valore;
  if (n.ragioneSociale.verifica === 'confermato') dati.legalName = n.ragioneSociale.valore;
  if (n.partitaIva.verifica === 'confermato') dati.vatID = `IT${n.partitaIva.valore}`;
  return dati;
}

/** Sito web: dà a Google il nome del sito da mostrare nei risultati. Solo in home. */
export function datiSito(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': ID_SITO,
    name: NEGOZIO.nome,
    alternateName: ['BR Service Nardò', 'brservicenardo.it'],
    url: `${NEGOZIO.sito}/`,
    inLanguage: 'it-IT',
    publisher: { '@id': ID_NEGOZIO },
  };
}

export function datiBriciole(voci: Array<{ nome: string; url: string }>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: voci.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.nome, item: `${NEGOZIO.sito}${v.url}` })),
  };
}

export interface DatiProdottoInput {
  nome: string;
  modello: string;
  marca: string;
  descrizione: string;
  /** Percorso della scheda, es. "/catalogo/folletto-vk150/". */
  percorso: string;
  rigenerato: boolean;
  prezzo: PrezzoVoce;
  /** URL assoluto della foto, se c’è. */
  immagine?: string;
}

/**
 * Product con offerta, solo se il listino del negozio ha un prezzo: senza prezzo
 * (né recensioni) Google considera la scheda Product non valida, quindi restituisce null.
 */
export function datiProdotto(p: DatiProdottoInput): Record<string, unknown> | null {
  if (p.prezzo.tipo === 'da-valutare') return null;
  const url = `${NEGOZIO.sito}${p.percorso}`;
  const condizione = p.rigenerato ? 'https://schema.org/RefurbishedCondition' : 'https://schema.org/NewCondition';
  const comune = { priceCurrency: 'EUR', itemCondition: condizione, url, seller: { '@id': ID_NEGOZIO } };
  const offers =
    p.prezzo.tipo === 'fisso'
      ? { '@type': 'Offer', price: (p.prezzo.centesimi / 100).toFixed(2), ...comune }
      : {
          '@type': 'AggregateOffer',
          lowPrice: (p.prezzo.minCentesimi / 100).toFixed(2),
          highPrice: (p.prezzo.maxCentesimi / 100).toFixed(2),
          ...comune,
        };
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#prodotto`,
    name: p.nome,
    model: p.modello,
    brand: { '@type': 'Brand', name: p.marca },
    ...(p.immagine ? { image: p.immagine } : {}),
    description: p.descrizione,
    url,
    itemCondition: condizione,
    offers,
  };
}
