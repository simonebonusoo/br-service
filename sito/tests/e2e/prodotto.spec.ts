import { expect, test } from '@playwright/test';
import { sorvegliaConsole } from './utili';

test.describe('Scheda prodotto', () => {
  test('quantità, aggiunta al preventivo e contatore', async ({ page }) => {
    const c = sorvegliaConsole(page);
    await page.goto('/catalogo/folletto-vk140/');
    await expect(page.locator('[data-contatore]').first()).toBeHidden();
    const q = page.locator('#quantita');
    await expect(page.getByRole('button', { name: 'Diminuisci la quantità' })).toBeDisabled();
    await page.getByRole('button', { name: 'Aumenta la quantità' }).click();
    await expect(q).toHaveValue('2');
    await page.getByRole('button', { name: 'Aggiungi al preventivo' }).click();
    await expect(page.locator('.notifica')).toContainText('2 nel preventivo');
    await expect(page.locator('[data-contatore]:visible').first()).toHaveText('2');

    // Quantità non valide: corrette con messaggio chiaro
    await q.fill('0');
    await q.blur();
    await expect(q).toHaveValue('1');
    await expect(page.locator('#quantita-errore')).toHaveText('La quantità minima è 1.');
    await q.fill('99');
    await q.blur();
    await expect(q).toHaveValue('3');
    await expect(page.locator('#quantita-errore')).toContainText('al massimo 3');
    c.verifica();
  });

  test('zoom della foto si apre e si chiude con Esc', async ({ page }) => {
    await page.goto('/catalogo/folletto-vk150/');
    await page.locator('[data-apri-zoom]').click();
    await expect(page.locator('[data-zoom]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-zoom]')).toBeHidden();
  });

  test('prezzi del listino: intervallo e prezzo fisso', async ({ page }) => {
    await page.goto('/catalogo/folletto-vk150/');
    await expect(page.locator('.acquisto__prezzo')).toHaveText('490–540 €');
    await page.goto('/catalogo/bimby-tm7/');
    await expect(page.locator('.acquisto__prezzo')).toHaveText('1.200 €');
    await expect(page.getByRole('img', { name: /TM7 in arrivo/ })).toBeVisible();
  });

  test('prezzo assente: mai 0 €, sempre «su richiesta»', async ({ page }) => {
    await page.goto('/catalogo/folletto-vk200/');
    const testo = await page.locator('main').innerText();
    expect(testo).not.toMatch(/(^|\D)0,00\s?€|(^|\s)0\s?€/);
    await expect(page.locator('main')).toContainText('Prezzo su richiesta');
  });

  test('senza JavaScript il modulo porta comunque al preventivo', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/catalogo/folletto-vk135/');
    // Contenuti visibili anche senza JS
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.info__testa')).toBeVisible();
    await page.locator('#quantita').fill('3');
    await page.getByRole('button', { name: 'Aggiungi al preventivo' }).click();
    await expect(page).toHaveURL(/\/preventivo\/\?articolo=folletto-vk135&quantita=3/);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.body.innerText)).toContain('Il modulo di preventivo richiede JavaScript. Puoi chiamarci al 0833');
    await ctx.close();
  });
});
