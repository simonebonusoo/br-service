/** Dati strutturati schema.org: solo informazioni documentate. */
import { NEGOZIO } from '../data/negozio';

const GIORNI_SCHEMA = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function datiNegozio(): Record<string, unknown> {
  const n = NEGOZIO;
  const dati: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    '@id': `${n.sito}/#negozio`,
    name: n.nomeEsteso,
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
    areaServed: 'Nardò e provincia di Lecce',
    knowsAbout: ['Vorwerk Folletto', 'Vorwerk Bimby', 'Riparazione di elettrodomestici', 'Ricambi per elettrodomestici'],
  };
  if (n.orari.verifica === 'confermato') {
    dati.openingHoursSpecification = Object.entries(n.orari.settimana).flatMap(([g, fasce]) =>
      fasce.map((f) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: GIORNI_SCHEMA[Number(g)], opens: f.da, closes: f.a })),
    );
  }
  // Recapiti inclusi solo quando confermati dal titolare.
  if (n.telefono.verifica === 'confermato') dati.telephone = [n.telefono.valore.e164, n.cellulare.e164];
  if (n.email.verifica === 'confermato') dati.email = n.email.valore;
  if (n.ragioneSociale.verifica === 'confermato') dati.legalName = n.ragioneSociale.valore;
  if (n.partitaIva.verifica === 'confermato') dati.vatID = `IT${n.partitaIva.valore}`;
  return dati;
}

export function datiBriciole(voci: Array<{ nome: string; url: string }>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: voci.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.nome, item: `${NEGOZIO.sito}${v.url}` })),
  };
}
