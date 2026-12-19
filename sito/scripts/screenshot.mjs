// Genera gli screenshot a pagina intera in docs/screenshot/ (richiede `npm run preview` attivo).
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.BASE ?? 'http://127.0.0.1:4322';
const LARGHEZZE = [360, 390, 768, 1024, 1440];
const PAGINE = {
  home: '/',
  servizi: '/servizi/',
  catalogo: '/catalogo/',
  prodotto: '/catalogo/folletto-vk150/',
  preventivo: '/preventivo/',
  contatti: '/contatti/',
  privacy: '/privacy/',
  '404': '/pagina-inesistente/',
};
const solo = process.argv[2];
await mkdir('docs/screenshot', { recursive: true });
const browser = await chromium.launch();

async function scorri(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
}

for (const w of LARGHEZZE) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: w < 768 ? 800 : 900 },
    deviceScaleFactor: 1,
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  for (const [nome, url] of Object.entries(PAGINE)) {
    if (solo && solo !== nome) continue;
    await page.goto(BASE + url);
    await scorri(page);
    await page.screenshot({ path: `docs/screenshot/${nome}-${w}.png`, fullPage: true });
  }
  // Stati del preventivo: acquisto compilato e pannello di invio
  if (!solo || solo === 'flussi') {
    await page.goto(BASE + '/preventivo/?articolo=folletto-vk150&quantita=1');
    await page.locator('#nuovo-articolo').selectOption('folletto-vk140');
    await page.locator('[data-aggiungi-articolo]').click();
    await page.locator('#fuori-desc').fill('Spazzola parquet per VK150');
    await page.locator('[data-aggiungi-fuori]').click();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/screenshot/preventivo-acquisto-${w}.png`, fullPage: true });
    await page.locator('[data-avanti]').click();
    await page.locator('#nome').fill('Anna');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/screenshot/preventivo-invio-${w}.png`, fullPage: true });
    await page.evaluate(() => sessionStorage.clear());
  }
  await ctx.close();
}
await browser.close();
console.log('Screenshot salvati in docs/screenshot/');
