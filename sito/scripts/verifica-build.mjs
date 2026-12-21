// Controlla che la build pubblica non contenga materiali originali, note interne o dati non approvati.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const VIETATI_NEI_NOMI = [/archivio-2023/i, /materiali-locali/i, /LEGGIMI/i, /SHA256/i, /\.test\./, /docs\//, /\.md$/i, /\.env/i];
const VIETATI_NEL_TESTO = [
  { re: /05212980758/, motivo: 'vecchia partita IVA' },
  { re: /brsnc2022@/, motivo: 'email del 2023 non più indicata' },
  { re: /da-confermare/, motivo: 'stato di verifica interno' },
  { re: /Wayback|web\.archive\.org/i, motivo: 'riferimento agli archivi di recupero' },
  { re: /PagineGialle|PagineBianche/i, motivo: 'note interne sulle fonti' },
  { re: /notaBozza|VK220(?!S)/, motivo: 'scheda in bozza' },
  // Il nome del fornitore dei ricambi non deve comparire nemmeno qui (il repository è pubblico).
  { re: new RegExp(Buffer.from('YXNbLVxzXT90cmFkZQ==', 'base64').toString(), 'i'), motivo: 'nome o sito del fornitore dei ricambi' },
];
const TESTUALI = new Set(['.html', '.js', '.css', '.xml', '.txt', '.json', '.webmanifest']);

let errori = 0;
let file = 0;
let byte = 0;
function visita(dir) {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    const st = statSync(p);
    if (st.isDirectory()) {
      visita(p);
      continue;
    }
    file++;
    byte += st.size;
    const rel = p.slice(DIST.length).replace(/\\/g, '/');
    for (const re of VIETATI_NEI_NOMI) if (re.test(rel)) (errori++, console.error(`✗ file non ammesso: ${rel}`));
    if (TESTUALI.has(extname(p))) {
      const testo = readFileSync(p, 'utf8');
      for (const v of VIETATI_NEL_TESTO) if (v.re.test(testo)) (errori++, console.error(`✗ ${rel}: ${v.motivo} (${v.re})`));
    }
  }
}
visita(DIST);
console.log(`verifica-build: ${file} file, ${(byte / 1024 / 1024).toFixed(2)} MB, ${errori} problemi`);
if (errori) process.exit(1);
