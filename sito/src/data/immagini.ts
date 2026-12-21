/** Collega ogni articolo alla sua foto (una per modello, mai condivisa). */
import type { ImageMetadata } from 'astro';
import vk121 from '../assets/prodotti/vk121.png';
import vk131 from '../assets/prodotti/vk131.png';
import vk135 from '../assets/prodotti/vk135.png';
import vk136 from '../assets/prodotti/vk136.png';
import vk140 from '../assets/prodotti/vk140.png';
import vk150 from '../assets/prodotti/vk150.png';
import vk200 from '../assets/prodotti/vk200.png';
import vk220s from '../assets/prodotti/vk220s.png';
import tm31 from '../assets/prodotti/tm31.png';
import tm5 from '../assets/prodotti/tm5.png';
import tm6 from '../assets/prodotti/tm6.webp';
import tm7 from '../assets/prodotti/tm7.png';
import fp140 from '../assets/foto/sacchetti-fp140-150.jpg';

import { FOTO_NON_SCONTORNATE, RICAMBI } from './ricambi';

type Foto = { src: ImageMetadata; alt: string; scontornata: boolean };

/** Ricambi del fornitore: una foto per articolo in assets/prodotti/ricambi/<id>.<estensione>. */
const fileRicambi = import.meta.glob<{ default: ImageMetadata }>('../assets/prodotti/ricambi/*.{webp,jpg,jpeg,png}', {
  eager: true,
});
const fotoRicambi: Record<string, Foto> = {};
for (const [percorso, modulo] of Object.entries(fileRicambi)) {
  const id = percorso.split('/').pop()!.replace(/\.[^.]+$/, '');
  const ricambio = RICAMBI.find((r) => r.id === id);
  if (!ricambio) continue;
  fotoRicambi[id] = { src: modulo.default, alt: ricambio.nome, scontornata: !FOTO_NON_SCONTORNATE.has(id) };
}

/** Articoli senza voce qui mostrano il segnaposto “Foto in arrivo”. */
export const IMMAGINI_PRODOTTI: Record<string, Foto> = {
  ...fotoRicambi,
  'folletto-vk140-nuovo': { src: vk140, alt: 'Folletto VK140 blu petrolio con frontale bianco', scontornata: true },
  'folletto-vk150-nuovo': { src: vk150, alt: 'Folletto VK150 bianco con dettagli grafite', scontornata: true },
  'folletto-vk220s-nuovo': { src: vk220s, alt: 'Folletto VK220S bianco con base a rulli', scontornata: true },
  'folletto-vk121': { src: vk121, alt: 'Folletto VK121 verde e crema, vista laterale', scontornata: true },
  'folletto-vk131': { src: vk131, alt: 'Folletto VK131 con corpo chiaro e manico scuro', scontornata: true },
  'folletto-vk135': { src: vk135, alt: 'Folletto VK135 verde con frontale crema', scontornata: true },
  'folletto-vk136': { src: vk136, alt: 'Folletto VK136 verde con frontale chiaro', scontornata: true },
  'folletto-vk140': { src: vk140, alt: 'Folletto VK140 blu petrolio con frontale bianco', scontornata: true },
  'folletto-vk150': { src: vk150, alt: 'Folletto VK150 bianco con dettagli grafite', scontornata: true },
  'folletto-vk200': { src: vk200, alt: 'Folletto VK200 bianco con profilo verde', scontornata: true },
  'folletto-vk220s': { src: vk220s, alt: 'Folletto VK220S bianco con base a rulli', scontornata: true },
  'bimby-tm31': { src: tm31, alt: 'Bimby TM31 con boccale in acciaio e display a tasti', scontornata: true },
  'bimby-tm5': { src: tm5, alt: 'Bimby TM5 con display a sfioramento', scontornata: true },
  'bimby-tm6': { src: tm6, alt: 'Bimby TM6 bianco con boccale in acciaio, Varoma e display a sfioramento', scontornata: true },
  'bimby-tm7': { src: tm7, alt: 'Bimby TM7 nero con boccale scuro e grande display a sfioramento', scontornata: true },
  'sacchetti-fp140-150': {
    src: fp140,
    alt: 'Confezioni di sacchetti Vorwerk FP140/150 impilate sugli scaffali del negozio',
    scontornata: false,
  },
};
