import { expect, test } from '@playwright/test';
import { scegli, sorvegliaConsole, tendina } from './utili';
import { PRODOTTI_PUBBLICATI } from '../../src/data/prodotti';

const TOTALE = PRODOTTI_PUBBLICATI.length;

const visibili = (page: import('@playwright/test').Page) => page.locator('[data-scheda]:visible');

test.describe('Catalogo', () => {
  test('ricerca per nome, codice e modello', async ({ page }) => {
    const c = sorvegliaConsole(page);
    await page.goto('/catalogo/');
    await expect(visibili(page)).toHaveCount(TOTALE);
    await expect(page.locator('[data-conteggio]')).toHaveText(`${TOTALE} articoli`);
    await page.getByLabel('Cerca per nome, modello o codice').fill('vk 150');
    // Il modello esatto per primo, poi gli articoli compatibili
    await expect(visibili(page).first()).toHaveAttribute('data-id', /^folletto-vk150/);
    await page.getByLabel('Cerca per nome, modello o codice').fill('TM5');
    // Prima il Bimby TM5, poi i suoi ricambi
    await expect(visibili(page).first()).toHaveAttribute('data-id', 'bimby-tm5');
    await expect(page.locator('[data-conteggio]')).toContainText(`su ${TOTALE}`);
    await page.getByLabel('Cerca per nome, modello o codice').fill('FP140');
    // I sacchetti sono fuori catalogo: stato vuoto con invito a chiederli al negozio
    await expect(visibili(page)).toHaveCount(0);
    await expect(page.locator('[data-vuoto-link]')).toBeVisible();
    await page.getByLabel('Cerca per nome, modello o codice').fill('thermomix');
    await expect(visibili(page)).toHaveCount(3);
    c.verifica();
  });

  test('linea e stato combinati, URL condivisibile, stato vuoto e azzeramento', async ({ page }) => {
    await page.goto('/catalogo/');
    const linea = page.locator('#linea');
    await scegli(page, 'linea', { valore: 'bimby' });
    await expect(tendina(page, 'linea')).toHaveText('Bimby');
    await expect(visibili(page)).toHaveCount(3);
    await expect(page).toHaveURL(/linea=bimby/);
    await page.locator('.segmentato label', { hasText: 'Nuovo' }).click();
    await expect(visibili(page)).toHaveCount(0);
    await expect(page.locator('[data-vuoto]')).toBeVisible();
    await expect(page.locator('[data-conteggio]')).toHaveText('Nessun articolo');
    await page.locator('.segmentato label', { hasText: 'Rigenerato' }).click();
    await expect(visibili(page)).toHaveCount(3);
    await expect(page).toHaveURL(/linea=bimby.*stato=rigenerato/);
    await page.getByRole('button', { name: 'Azzera filtri', exact: true }).first().click();
    await expect(visibili(page)).toHaveCount(TOTALE);
    await expect(page).toHaveURL(/\/catalogo\/$/);
    await expect(linea).toHaveValue('');
    await expect(tendina(page, 'linea')).toHaveText('Tutte');
  });

  test('tendina su misura: tastiera, Esc e accessibilità', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Interazione da tastiera');
    await page.goto('/catalogo/');
    const pulsante = tendina(page, 'ordina');
    await expect(pulsante).toHaveAccessibleName('Ordina Consigliati');
    await expect(pulsante).toHaveAttribute('aria-expanded', 'false');
    await pulsante.focus();
    await page.keyboard.press('ArrowDown');
    await expect(pulsante).toHaveAttribute('aria-expanded', 'true');
    const elenco = page.getByRole('listbox');
    await expect(elenco).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(elenco).toBeHidden();
    await expect(pulsante).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(pulsante).toHaveText('Prezzo decrescente');
    await expect(page).toHaveURL(/ordina=prezzo-desc/);
    await page.keyboard.press('Space');
    await page.keyboard.press('n');
    await page.keyboard.press('Enter');
    await expect(pulsante).toHaveText('Nome A–Z');
    // Clic fuori chiude senza scegliere.
    await pulsante.click();
    await page.locator('h1').click();
    await expect(elenco).toBeHidden();
    await expect(pulsante).toHaveText('Nome A–Z');
  });

  test('ricerca: pulsante per cancellare e scorciatoia «/»', async ({ page, isMobile }) => {
    await page.goto('/catalogo/');
    const cerca = page.getByLabel('Cerca per nome, modello o codice');
    if (!isMobile) {
      await page.locator('body').click({ position: { x: 5, y: 300 } });
      await page.keyboard.press('/');
      await expect(cerca).toBeFocused();
    }
    await cerca.fill('tm7');
    await expect(visibili(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Cancella la ricerca' }).click();
    await expect(cerca).toHaveValue('');
    await expect(visibili(page)).toHaveCount(TOTALE);
  });

  test('ricambi a catalogo; quelli non trovati portano al preventivo con il tipo giusto', async ({ page }) => {
    await page.goto('/catalogo/?linea=ricambi');
    await expect(visibili(page)).toHaveCount(PRODOTTI_PUBBLICATI.filter((p) => p.linea === 'ricambi').length);
    await page.goto('/catalogo/?linea=ricambi&q=pezzo-inesistente');
    await expect(page.locator('[data-vuoto]')).toBeVisible();
    await expect(page.locator('[data-vuoto-titolo]')).toHaveText('Ricambi su richiesta');
    await expect(page.locator('[data-vuoto-link]')).toHaveAttribute('href', '/preventivo/?percorso=acquisto&tipo=ricambio');
  });

  test('ordinamento', async ({ page }) => {
    await page.goto('/catalogo/?ordina=nome-desc');
    const nomi = await visibili(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.nome ?? ''));
    const attesi = [...nomi].sort((a, b) => b.localeCompare(a, 'it', { numeric: true }));
    expect(nomi).toEqual(attesi);
    // ordinamento numerico: TM7 > TM6 > TM5
    expect(nomi.indexOf('Bimby TM7')).toBeLessThan(nomi.indexOf('Bimby TM5'));
  });

  test('ordinamento per prezzo: gli articoli senza prezzo restano in fondo', async ({ page }) => {
    await page.goto('/catalogo/?ordina=prezzo');
    const leggi = () => visibili(page).evaluateAll((els) => els.map((e) => [(e as HTMLElement).dataset.id, (e as HTMLElement).dataset.prezzo]));
    const senzaPrezzoInFondo = (righe: Array<Array<string | undefined>>) => {
      const primo = righe.findIndex(([, p]) => !p);
      expect(primo).toBeGreaterThan(0);
      expect(righe.slice(primo).every(([, p]) => !p)).toBe(true);
    };
    let righe = await leggi();
    expect(righe[0][0]).toBe('folletto-vk121');
    senzaPrezzoInFondo(righe);
    await page.goto('/catalogo/?ordina=prezzo-desc');
    righe = await leggi();
    expect(righe[0][0]).toBe('bimby-tm7');
    senzaPrezzoInFondo(righe);
  });

  test('Nuovo mostra solo gli articoli nuovi', async ({ page }) => {
    await page.goto('/catalogo/');
    await page.locator('.segmentato label', { hasText: 'Nuovo' }).click();
    await expect(visibili(page)).toHaveCount(PRODOTTI_PUBBLICATI.filter((p) => p.stato === 'nuovo').length);
    await expect(page.locator('[data-scheda][data-stato="rigenerato"]:visible')).toHaveCount(0);
    await expect(page).toHaveURL(/stato=nuovo/);
  });

  test('il ritorno dalla scheda conserva filtri e posizione', async ({ page }) => {
    await page.goto('/catalogo/?linea=folletto');
    await expect(visibili(page)).toHaveCount(11);
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(100);
    const y = await page.evaluate(() => scrollY);
    await page.locator('[data-scheda][data-id="folletto-vk200"] [data-link-prodotto]').click();
    await expect(page).toHaveURL(/folletto-vk200/);
    await page.getByRole('link', { name: 'Torna al catalogo' }).click();
    await expect(page).toHaveURL(/\/catalogo\/\?linea=folletto/);
    await expect(visibili(page)).toHaveCount(11);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y - 120);
  });
});
