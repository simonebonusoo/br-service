import { Buffer } from 'node:buffer';
import { expect, test, type Page } from '@playwright/test';
import { scegli, sorvegliaConsole, tendina } from './utili';

const avanti = (page: Page) => page.locator('[data-avanti]').click();

/** Immagine PNG minima valida (1×1). */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

test.describe('Preventivo · acquisto', () => {
  test('selettore articoli: ricerca, linea, stato, azzera e già nel preventivo', async ({ page }) => {
    const c = sorvegliaConsole(page);
    await page.goto('/preventivo/?percorso=acquisto');
    await expect(page.locator('#t-articoli')).toBeVisible();
    const visibili = page.locator('[data-scelta-elenco] .selettore__voce:visible');
    const conteggio = page.locator('[data-scelta-conteggio]');

    // Linea con la stessa tendina del catalogo
    await scegli(page, 'scelta-linea', { valore: 'consumabili' });
    const nConsumabili = await visibili.count();
    expect(nConsumabili).toBeGreaterThan(0);
    await expect(conteggio).toHaveText(`${nConsumabili} articoli`);
    await expect(page.locator('[data-scelta-azzera]')).toBeVisible();

    // Ricerca senza spazi né trattini dentro la linea scelta; Invio non invia nulla
    await page.locator('[data-scelta-cerca]').fill('vk 150');
    await page.locator('[data-scelta-cerca]').press('Enter');
    await expect(page.locator('#t-articoli')).toBeVisible();
    const n = await visibili.count();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(nConsumabili);

    // Nessun risultato: messaggio che rimanda alla richiesta fuori elenco
    await page.locator('[data-scelta-cerca]').fill('zzzz');
    await expect(page.locator('[data-scelta-vuoto]')).toBeVisible();

    // Azzera filtri riporta tutto
    await page.locator('[data-scelta-azzera]').click();
    await expect(page.locator('[data-scelta-cerca]')).toHaveValue('');
    await expect(page.locator('#scelta-linea')).toHaveValue('');
    await expect(page.locator('[data-scelta-azzera]')).toBeHidden();

    // Stato rigenerato: solo apparecchi rigenerati
    await page.locator('.selettore .segmentato label', { hasText: 'Rigenerato' }).click();
    await expect(visibili.first()).toBeVisible();
    expect(await page.locator('[data-scelta-elenco] .selettore__voce:visible[data-stato="nuovo"]').count()).toBe(0);
    await page.locator('.selettore .segmentato label', { hasText: 'Tutti' }).click();

    // Ricerca per modello Bimby, aggiunta con un tocco e segno "nel preventivo"
    await page.locator('[data-scelta-cerca]').fill('TM31');
    const prima = visibili.first();
    await prima.locator('[data-aggiungi-id]').click();
    await prima.locator('[data-aggiungi-id]').click();
    await expect(page.locator('[data-righe] .riga')).toHaveCount(1);
    await expect(prima).toHaveClass(/nel-preventivo/);
    await expect(prima.locator('[data-nel-preventivo]')).toHaveText('Nel preventivo: 2');
    c.verifica();
  });

  test('più articoli, fuori elenco, quantità, rimozione e totale da valutare', async ({ page }) => {
    const c = sorvegliaConsole(page);
    await page.goto('/preventivo/');
    await expect(page.locator('[data-totale-valore]')).toHaveText('—');
    await page.locator('label.grande', { hasText: 'Acquisto' }).click();
    await page.locator('[data-avanti]').click({ timeout: 1500 }).catch(() => {});
    await expect(page.locator('#t-articoli')).toBeVisible();

    // Continuare senza articoli mostra un errore
    await avanti(page);
    await expect(page.locator('#e-articoli')).toContainText('Aggiungi almeno un articolo');

    await page.locator('[data-aggiungi-id="folletto-vk150"]').click();
    await page.locator('[data-aggiungi-id="folletto-vk140"]').click();
    await expect(page.locator('[data-righe] .riga')).toHaveCount(2);

    await page.getByRole('button', { name: /Aumenta quantità di Folletto VK140/ }).click();
    await page.getByRole('button', { name: /Aumenta quantità di Folletto VK140/ }).click();
    await expect(page.getByLabel(/Quantità di Folletto VK140/)).toHaveValue('3');

    await scegli(page, 'fuori-tipo', { valore: 'ricambio' });
    await page.locator('#fuori-desc').fill('Spazzola per VK150');
    await page.locator('[data-aggiungi-fuori]').click();
    await expect(page.locator('[data-righe] .riga')).toHaveCount(3);

    // Prezzi del listino sommati (VK150 540 + 3 × VK140 540); la richiesta fuori elenco resta da valutare
    await expect(page.locator('[data-totale-valore]')).toHaveText('2.160,00 €');
    await expect(page.locator('[data-totale-etichetta]')).toHaveText('Subtotale noto');
    const sommario = await page.locator('[data-sommario]').innerText();
    expect(sommario).not.toMatch(/(^|\s)0(,00)?\s?€/);

    // Rimozione fino all'ultima riga
    await page.getByRole('button', { name: 'Rimuovi Folletto VK150' }).click();
    await page.getByRole('button', { name: /Rimuovi la richiesta/ }).click();
    await page.getByRole('button', { name: /Rimuovi Folletto VK140/ }).click();
    await expect(page.locator('[data-righe] .riga')).toHaveCount(0);
    await expect(page.locator('[data-righe-vuote]')).toBeVisible();
    await expect(page.locator('[data-totale-valore]')).toHaveText('—');

    // Di nuovo un articolo e passaggio all'invio
    await page.locator('[data-aggiungi-id="bimby-tm5"]').click();
    await page.locator('#note').fill('Ritiro sabato mattina');
    await avanti(page);
    await expect(page.locator('#t-invio')).toBeVisible();
    await expect(page.locator('[data-riepilogo-finale]')).toContainText('Bimby TM5');

    await expect(page.locator('[data-wa-motivo]')).toBeHidden();
    await expect(page.locator('[data-conferma]')).toBeHidden();
    c.verifica();
  });

  test('arrivo dal catalogo con articolo e quantità, URL ripulito', async ({ page }) => {
    await page.goto('/preventivo/?articolo=bimby-tm5&quantita=2');
    await expect(page.locator('#t-articoli')).toBeVisible();
    await expect(page.getByLabel(/Quantità di Bimby TM5/)).toHaveValue('2');
    await expect(page).toHaveURL(/\/preventivo\/$/);
  });

  test('scarica il preventivo in PDF con il riepilogo', async ({ page }) => {
    await page.goto('/preventivo/?articolo=folletto-vk150&quantita=2');
    await page.locator('#nome').waitFor({ state: 'attached' });
    await avanti(page);
    await page.locator('#nome').fill('Anna');
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-pdf]').click()]);
    expect(download.suggestedFilename()).toMatch(/^preventivo-br-service-acquisto-\d{4}-\d{2}-\d{2}\.pdf$/);
    const percorso = await download.path();
    const fs = await import('node:fs');
    const pdf = fs.readFileSync(percorso!);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    await expect(page.locator('.notifica')).toContainText('PDF scaricato');
  });

  test('dalla home il preventivo riparte dal primo passaggio e dall’inizio della pagina', async ({ page }) => {
    await page.goto('/preventivo/?articolo=bimby-tm5&quantita=1');
    await avanti(page);
    await expect(page.locator('#t-invio')).toBeVisible();
    await page.goto('/preventivo/?percorso=acquisto&tipo=ricambio');
    await expect(page.locator('#t-articoli')).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await page.goto('/preventivo/?percorso=riparazione');
    await expect(page.locator('[data-pannello]:not([hidden]) .pannello__titolo').first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe('Preventivo · riparazione', () => {
  test('passaggi, validazione, foto valide e non valide, rimozione', async ({ page }) => {
    const c = sorvegliaConsole(page);
    await page.goto('/preventivo/');
    await page.locator('label.grande', { hasText: 'Riparazione' }).click();
    await page.locator('[data-avanti]').click({ timeout: 1500 }).catch(() => {});
    await expect(page.locator('#t-apparecchio')).toBeVisible();

    await avanti(page);
    await expect(page.locator('#e-apparecchio')).toHaveText('Scegli il tipo di apparecchio per continuare.');
    await page.locator('label.scelta', { hasText: 'Folletto' }).first().click();
    await expect(tendina(page, 'modello')).toBeVisible();
    await scegli(page, 'modello', { nome: 'VK150' });
    await expect(page.locator('#modello')).toHaveValue(/vk150/i);
    await avanti(page);

    await expect(page.locator('#t-problema')).toBeVisible();
    await avanti(page);
    await expect(page.locator('#e-problema')).toContainText('Scegli almeno un sintomo');
    await page.locator('#descrizione').fill('Si spegne dopo pochi minuti di utilizzo.');
    await avanti(page);

    await expect(page.locator('#t-foto')).toBeVisible();
    const input = page.locator('[data-foto-input]').first();
    await input.setInputFiles([
      { name: 'etichetta.png', mimeType: 'image/png', buffer: PNG },
      { name: 'guasto.png', mimeType: 'image/png', buffer: Buffer.concat([PNG, Buffer.alloc(10)]) },
      { name: 'enorme.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(10 * 1024 * 1024 + 1, 1) },
      { name: 'documento.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
    ]);
    await expect(page.locator('[data-anteprime] li')).toHaveCount(2);
    await expect(page.locator('[data-foto-errori] li')).toHaveCount(2);
    await expect(page.locator('[data-foto-errori]')).toContainText('il massimo è 10 MB');
    await expect(page.locator('[data-foto-errori]')).toContainText('non è un formato supportato');
    // Le foto non vengono mai inviate in rete
    const richieste: string[] = [];
    page.on('request', (r) => {
      if (r.method() !== 'GET') richieste.push(r.url());
    });
    await page.getByRole('button', { name: /Rimuovi la foto 1/ }).click();
    await expect(page.locator('[data-anteprime] li')).toHaveCount(1);
    await avanti(page);

    await expect(page.locator('#t-invio')).toBeVisible();
    await expect(page.locator('[data-avviso-foto]')).toBeVisible();
    await expect(page.locator('[data-avviso-foto]')).toContainText('la foto');
    await expect(page.locator('[data-riepilogo-finale]')).toContainText('Si spegne');
    await expect(page.locator('[data-whatsapp]')).not.toHaveAttribute('aria-disabled', 'true');
    expect(richieste).toEqual([]);

    // Ritorno indietro conserva i dati
    await page.locator('[data-indietro]').click();
    await page.locator('[data-indietro]').click();
    await expect(page.locator('#descrizione')).toHaveValue('Si spegne dopo pochi minuti di utilizzo.');
    c.verifica();
  });

  test('elimina preventivo chiede conferma, annulla o azzera', async ({ page, isMobile }) => {
    await page.goto('/preventivo/?percorso=riparazione&apparecchio=bimby');
    await expect(page.locator('#t-apparecchio')).toBeVisible();
    if (isMobile) await page.locator('[data-sommario-apri]').click();
    const elimina = page.getByRole('button', { name: 'Elimina preventivo' });
    await elimina.click();
    const dialogo = page.getByRole('dialog', { name: 'Eliminare il preventivo?' });
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Annulla' }).click();
    await expect(dialogo).toBeHidden();
    await expect(page.locator('#t-apparecchio')).toBeVisible();
    await elimina.click();
    await dialogo.getByRole('button', { name: 'Elimina' }).click();
    await expect(page.locator('#t-percorso')).toBeVisible();
    await expect(page.locator('input[name="percorso"]:checked')).toHaveCount(0);
  });
});

test.describe('Preventivo · WhatsApp attivo', () => {
  test('la finestra di conferma mostra messaggio e link coerenti, senza aprire chat', async ({ page }) => {
    await page.route('https://wa.me/**', (r) => r.abort());
    await page.goto('/preventivo/');
    await page.locator('label.grande', { hasText: 'Acquisto' }).click();
    await page.locator('[data-avanti]').click({ timeout: 1500 }).catch(() => {});
    await page.locator('[data-aggiungi-id="folletto-vk140"]').click();
    await avanti(page);
    await expect(page.locator('[data-whatsapp]')).not.toHaveAttribute('aria-disabled', 'true');
    await page.locator('[data-whatsapp]').click();
    const dlg = page.locator('[data-conferma]');
    await expect(dlg).toBeVisible();
    const href = await page.locator('[data-conferma-apri]').getAttribute('href');
    expect(href).toMatch(/^https:\/\/wa\.me\/393498263802\?text=/);
    const testo = decodeURIComponent(href!.split('?text=')[1]);
    expect(testo).toBe(await page.locator('[data-conferma-testo]').innerText());
    expect(testo).toContain('Folletto VK140');
    expect(testo).toContain('Potete confermarmi disponibilità, prezzo e ritiro in negozio?');
    await page.getByRole('button', { name: 'Torna a modificare' }).click();
    await expect(dlg).toBeHidden();
  });
});
