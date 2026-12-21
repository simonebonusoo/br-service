import { expect, test } from '@playwright/test';
import { ROTTE, sorvegliaConsole } from './utili';

test.describe('Rotte, metadati e immagini', () => {
  for (const rotta of ROTTE) {
    test(`${rotta} risponde, ha un h1, metadati unici e nessun errore`, async ({ page }) => {
      const c = sorvegliaConsole(page);
      const r = await page.goto(rotta);
      expect(r?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      const titolo = await page.title();
      expect(titolo.length).toBeGreaterThan(10);
      expect(titolo.length).toBeLessThanOrEqual(70);
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      expect(desc?.length ?? 0).toBeGreaterThan(50);
      expect(desc?.length ?? 0).toBeLessThanOrEqual(160);
      await expect(page.locator('html')).toHaveAttribute('lang', 'it');
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\/www\.brservicenardo\.it\//);
      await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
      const canonico = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonico).toBe(`https://www.brservicenardo.it${rotta}`);
      // Ogni immagine ha un attributo alt e dimensioni esplicite
      const senzaAlt = await page.locator('img:not([alt])').count();
      expect(senzaAlt).toBe(0);
      const senzaDim = await page.locator('img:not([width]), img:not([height])').evaluateAll((els) =>
        els.filter((e) => !(e as HTMLElement).closest('[data-anteprime], .riga')).map((e) => (e as HTMLImageElement).src),
      );
      expect(senzaDim).toEqual([]);
      // Immagini caricate correttamente (dopo lo scorrimento per quelle differite)
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 40));
        }
      });
      await page.waitForLoadState('networkidle');
      const rotte = await page.locator('img').evaluateAll((els) =>
        els.filter((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth === 0).map((e) => (e as HTMLImageElement).src),
      );
      expect(rotte).toEqual([]);
      // Dati strutturati validi in JSON
      for (const s of await page.locator('script[type="application/ld+json"]').allTextContents()) {
        expect(() => JSON.parse(s)).not.toThrow();
      }
      c.verifica();
    });
  }

  test('titoli e descrizioni sono unici tra le pagine', async ({ page }) => {
    const titoli = new Set<string>();
    const descrizioni = new Set<string>();
    for (const rotta of ROTTE) {
      await page.goto(rotta);
      titoli.add(await page.title());
      descrizioni.add((await page.locator('meta[name="description"]').getAttribute('content')) ?? '');
    }
    expect(titoli.size).toBe(ROTTE.length);
    expect(descrizioni.size).toBe(ROTTE.length);
  });

  test('pagina 404 utile', async ({ page }) => {
    const r = await page.goto('/pagina-che-non-esiste/');
    expect(r?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('non c’è');
    await page.getByLabel('Cerca nel catalogo').fill('tm5');
    await page.getByRole('button', { name: 'Cerca' }).click();
    await expect(page).toHaveURL(/\/catalogo\/\?q=tm5/);
    await expect(page.locator('[data-scheda]:visible').first()).toHaveAttribute('data-id', 'bimby-tm5');
  });

  test('il negozio è collegato alla scheda Google', async ({ page }) => {
    await page.goto('/contatti/');
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s));
    const negozio = ld.find((d) => d['@type'] === 'Store');
    expect(negozio.sameAs[0]).toMatch(/^https:\/\/maps\.google\.com\/\?cid=\d+$/);
    expect(negozio.geo['@type']).toBe('GeoCoordinates');
    expect(negozio.telephone).toBe('+3908331703864');
    expect(ld.some((d) => d['@type'] === 'BreadcrumbList')).toBe(true);
  });

  test('home: nome del sito e FAQ', async ({ page }) => {
    await page.goto('/');
    const tipi = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s)['@type']);
    expect(tipi).toEqual(expect.arrayContaining(['Store', 'WebSite', 'FAQPage']));
  });

  test('anteprima social della scheda prodotto usa la sua foto', async ({ page, request }) => {
    await page.goto('/catalogo/folletto-vk150/');
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toMatch(/\/_astro\/vk150\..*\.png$/);
    const larghezza = Number(await page.locator('meta[property="og:image:width"]').getAttribute('content'));
    expect(larghezza).toBeGreaterThan(200);
    const r = await request.get(new URL(og!).pathname);
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toContain('image/png');
  });

  test('orari delle feste: date future visibili, passate nascoste', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00+01:00'));
    await page.goto('/contatti/');
    const box = page.locator('main [data-festivi]');
    await expect(box).toBeVisible();
    await expect(box.locator('li[data-data="2026-12-24"]')).toBeHidden();
    await expect(box.locator('li[data-data="2026-12-27"]')).toBeVisible();
    await expect(box.locator('li[data-data="2026-12-31"]')).toContainText('08:30–12:45');
    await expect(box.locator('li[data-data="2027-01-01"]')).toContainText('Chiuso');
    await expect(page.locator('main [data-apertura-eccezione]')).toContainText('Santo Stefano');

    await page.clock.setFixedTime(new Date('2027-01-05T10:00:00+01:00'));
    await page.reload();
    await expect(box).toBeHidden();
  });

  test('sitemap e robots', async ({ request }) => {
    const s = await (await request.get('/sitemap.xml')).text();
    for (const r of ROTTE) expect(s).toContain(`https://www.brservicenardo.it${r}</loc>`);
    expect(s).not.toContain('folletto-vk220/');
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Sitemap: https://www.brservicenardo.it/sitemap.xml');
  });

  test('la scheda in bozza non è pubblicata', async ({ page }) => {
    const r = await page.goto('/catalogo/folletto-vk220/');
    expect(r?.status()).toBe(404);
    // Sacchetti ritirati dal catalogo per ora
    expect((await page.goto('/catalogo/sacchetti-fp140-150/'))?.status()).toBe(404);
    expect((await page.goto('/catalogo/bimby-tm31/'))?.status()).toBe(404);
  });

  test('offerte Product solo con prezzo del listino', async ({ page }) => {
    const prodotto = async (url: string) => {
      await page.goto(url);
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s));
      return ld.find((d) => d['@type'] === 'Product');
    };
    // Senza prezzo di listino nessun Product: Google lo segnalerebbe come non valido.
    expect(await prodotto('/catalogo/folletto-vk200/')).toBeUndefined();
    const fisso = await prodotto('/catalogo/folletto-vk121/');
    expect(fisso.offers).toMatchObject({ '@type': 'Offer', price: '195.00', priceCurrency: 'EUR' });
    const nuovo = await prodotto('/catalogo/folletto-vk150-nuovo/');
    expect(nuovo.offers).toMatchObject({ '@type': 'Offer', price: '730.00', priceCurrency: 'EUR' });
    expect(nuovo.itemCondition).toBe('https://schema.org/NewCondition');
  });
});
