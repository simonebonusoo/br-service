import type { APIRoute } from 'astro';
import { PRODOTTI_PUBBLICATI } from '../data/prodotti';

export const GET: APIRoute = ({ site }) => {
  const base = (site?.href ?? 'https://www.brservicenardo.it/').replace(/\/$/, '');
  const percorsi = ['/', '/servizi/', '/catalogo/', '/preventivo/', '/contatti/', '/privacy/', ...PRODOTTI_PUBBLICATI.map((p) => `/catalogo/${p.slug}/`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${percorsi.map((p) => `  <url><loc>${base}${p}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
