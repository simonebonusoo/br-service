import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ROTTE } from './utili';

// Controllo automatico WCAG 2.2 A/AA su tutte le pagine (e sugli stati principali del preventivo).
test.describe('axe-core WCAG AA', () => {
  for (const rotta of [...ROTTE.filter((r) => !r.startsWith('/catalogo/folletto-vk1') || r.endsWith('vk150/')), '/pagina-inesistente/']) {
    test(rotta, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(rotta);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const sintesi = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`);
      expect(sintesi).toEqual([]);
    });
  }

  test('preventivo: pannello di invio e menu', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/preventivo/?articolo=folletto-vk150&quantita=1');
    await page.locator('[data-avanti]').click();
    await expect(page.locator('#t-invio')).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });
});
