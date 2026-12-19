import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const base = (site?.href ?? 'https://www.brservicenardo.it/').replace(/\/$/, '');
  return new Response(`User-agent: *\nAllow: /\nDisallow: /404/\n\nSitemap: ${base}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
