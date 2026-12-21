import { expect, test } from '@playwright/test';
import { PRODOTTI_PUBBLICATI } from '../../src/data/prodotti';

test.describe('Accessibilità e robustezza', () => {
  test('skip link porta al contenuto', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: /Vai al contenuto/ });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#contenuto$/);
  });

  test('senza JavaScript i contenuti restano visibili', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    for (const r of ['/', '/servizi/', '/catalogo/', '/contatti/']) {
      await page.goto(r);
      const invisibili = await page.locator('[data-entra]').evaluateAll((els) =>
        els.filter((e) => getComputedStyle(e).opacity === '0' || getComputedStyle(e).visibility === 'hidden').length,
      );
      expect(invisibili, r).toBe(0);
    }
    await page.goto('/catalogo/');
    await expect(page.locator('[data-scheda]:visible')).toHaveCount(PRODOTTI_PUBBLICATI.length);
    await ctx.close();
  });

  test('movimento ridotto: nessuna animazione di entrata', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/');
    const durate = await page.locator('[data-entra]').evaluateAll((els) =>
      els.map((e) => getComputedStyle(e).transitionDuration).filter((d) => d.split(',').some((x) => parseFloat(x) > 0.01)),
    );
    expect(durate).toEqual([]);
    const op = await page.locator('[data-entra]').first().evaluate((e) => getComputedStyle(e).opacity);
    expect(op).toBe('1');
    await ctx.close();
  });

  test('menu mobile da tastiera', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'solo mobile');
    await page.goto('/');
    const apri = page.getByRole('button', { name: /menu/i }).first();
    await apri.click();
    const nav = page.locator('[popover]');
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Catalogo' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(nav).toBeHidden();
    await apri.click();
    await nav.getByRole('link', { name: 'Catalogo' }).click();
    await expect(page).toHaveURL(/\/catalogo\/$/);
  });

  test('barra del riepilogo mobile nel preventivo', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'solo mobile');
    await page.goto('/preventivo/?articolo=bimby-tm5&quantita=1');
    const barra = page.locator('[data-sommario-apri]');
    await expect(barra).toBeVisible();
    await expect(page.locator('[data-totale-valore-mobile]')).not.toHaveText('—');
    await barra.click();
    await expect(barra).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-sommario-righe]')).toContainText('Bimby TM5');
  });

  test('nessuno scorrimento orizzontale', async ({ page }) => {
    for (const r of ['/', '/servizi/', '/catalogo/', '/catalogo/folletto-vk150/', '/preventivo/', '/contatti/', '/privacy/']) {
      await page.goto(r);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(extra, r).toBeLessThanOrEqual(0);
    }
  });

  test('i link interni puntano a pagine esistenti', async ({ page, request }) => {
    const visti = new Set<string>();
    for (const r of ['/', '/servizi/', '/catalogo/', '/contatti/', '/preventivo/', '/privacy/']) {
      await page.goto(r);
      const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!));
      for (const h of hrefs) visti.add(h.split('#')[0]);
    }
    for (const h of visti) {
      if (!h) continue;
      const res = await request.get(h);
      expect(res.status(), h).toBe(200);
    }
  });
});
