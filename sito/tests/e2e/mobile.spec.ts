import { test, expect } from '@playwright/test';

/**
 * Verifiche specifiche per smartphone: nessuno scorrimento orizzontale,
 * aree di tocco adeguate e comportamenti pensati per il mobile.
 */
test.describe('Mobile', () => {
  test.skip(({ isMobile }) => !isMobile, 'solo progetto mobile');

  const PAGINE = [
    '/',
    '/servizi/',
    '/catalogo/',
    '/catalogo/folletto-vk150/',
    '/preventivo/',
    '/preventivo/?percorso=riparazione&apparecchio=bimby',
    '/preventivo/?articolo=folletto-vk121',
    '/contatti/',
    '/privacy/',
  ];

  for (const larghezza of [360, 390]) {
    test(`nessuno scorrimento orizzontale a ${larghezza}px`, async ({ page }) => {
      await page.setViewportSize({ width: larghezza, height: 780 });
      for (const url of PAGINE) {
        await page.goto(url);
        const larga = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(larga, `${url} più larga dello schermo`).toBeLessThanOrEqual(larghezza);
      }
    });
  }

  test('controlli toccabili di almeno 40px di altezza', async ({ page }) => {
    for (const url of ['/', '/servizi/', '/catalogo/', '/catalogo/folletto-vk150/', '/contatti/']) {
      await page.goto(url);
      const piccoli = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('a, button, input, summary')) {
          const s = getComputedStyle(el);
          if (s.visibility === 'hidden' || s.display === 'none') continue;
          // Link dentro al testo corrente: esenti (WCAG 2.5.8, eccezione "inline")
          if (el.closest('[inert], .tendina__nativa, .visualmente-nascosto, p, dd, figcaption')) continue;
          const r = el.getBoundingClientRect();
          if (r.width && r.height < 40) out.push(`${el.tagName}.${el.className} «${el.textContent?.trim().slice(0, 30)}» ${Math.round(r.height)}px`);
        }
        return out;
      });
      expect(piccoli, url).toEqual([]);
    }
  });

  test('scheda prodotto: barra d’acquisto fissa compare dopo il riquadro', async ({ page }) => {
    await page.goto('/catalogo/folletto-vk150/');
    const barra = page.locator('[data-barra-acquisto]');
    await expect(barra).not.toHaveClass(/visibile/);
    await page.locator('.dettagli').scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 600);
    await expect(barra).toHaveClass(/visibile/);
    await barra.getByRole('button', { name: 'Aggiungi' }).click();
    await expect(page.locator('.intestazione [data-contatore]')).toHaveText('1');
  });

  test('preventivo: riepilogo nascosto finché non scegli un percorso', async ({ page }) => {
    await page.goto('/preventivo/');
    await expect(page.locator('[data-sommario-apri]')).toBeHidden();
    await page.locator('input[name="percorso"][value="riparazione"]').check({ force: true });
    await expect(page.locator('[data-sommario-apri]')).toBeVisible();
  });

  test('menu: si apre sotto l’intestazione, entra intero nello schermo, pulsanti allineati', async ({ page }) => {
    await page.goto('/');
    const cta = await page.locator('.intestazione__cta').boundingBox();
    const btn = await page.locator('[data-menu-btn]').boundingBox();
    expect(Math.round(cta!.height)).toBe(Math.round(btn!.height));
    expect(Math.abs(cta!.y - btn!.y)).toBeLessThan(1);
    const logo = await page.locator('.intestazione__marchio .logo').boundingBox();
    await page.locator('[data-menu-btn]').click();
    const menu = page.locator('[data-menu]');
    await expect(menu).toBeVisible();
    await expect(page.locator('[data-menu-btn]')).toHaveAttribute('aria-expanded', 'true');
    // Il logo non si sposta all’apertura
    expect(await page.locator('.intestazione__marchio .logo').boundingBox()).toEqual(logo);
    const { scorre } = await menu.evaluate((m) => ({ scorre: m.scrollHeight > m.clientHeight + 1 }));
    expect(scorre).toBe(false);
    await expect(menu).not.toContainText('Lun');
  });

  test('notifica centrata e sopra la barra del riepilogo', async ({ page }) => {
    await page.goto('/preventivo/?articolo=folletto-vk150&quantita=1');
    await page.locator('[data-sommario-apri]').click();
    await page.getByRole('button', { name: 'Elimina preventivo' }).click();
    await page.locator('dialog[data-elimina] button[value="elimina"]').click();
    const n = page.locator('[data-notifica]');
    await expect(n).toContainText('Preventivo eliminato');
    const box = await n.boundingBox();
    const w = page.viewportSize()!.width;
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(w);
    expect(Math.abs(box!.x - (w - box!.x - box!.width))).toBeLessThan(2);
  });
});
