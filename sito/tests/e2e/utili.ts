import { expect, type Page } from '@playwright/test';

/** Registra errori di console e di pagina; da verificare a fine test. */
export function sorvegliaConsole(page: Page) {
  const errori: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errori.push(m.text());
  });
  page.on('pageerror', (e) => errori.push(String(e)));
  return {
    errori,
    verifica: () => expect(errori, `Errori in console:\n${errori.join('\n')}`).toEqual([]),
  };
}

export const ROTTE = [
  '/',
  '/servizi/',
  '/catalogo/',
  '/catalogo/folletto-vk121/',
  '/catalogo/folletto-vk131/',
  '/catalogo/folletto-vk135/',
  '/catalogo/folletto-vk136/',
  '/catalogo/folletto-vk140/',
  '/catalogo/folletto-vk150/',
  '/catalogo/folletto-vk200/',
  '/catalogo/folletto-vk220s/',
  '/catalogo/folletto-vk140-nuovo/',
  '/catalogo/folletto-vk150-nuovo/',
  '/catalogo/folletto-vk220s-nuovo/',
  '/catalogo/cavo-alimentazione-7-m-folletto-vk140/',
  '/catalogo/granuli-profumati-lavanda-3-bustine/',
  '/catalogo/bimby-tm5/',
  '/catalogo/bimby-tm6/',
  '/catalogo/bimby-tm7/',
  '/preventivo/',
  '/contatti/',
  '/privacy/',
];

/** Apre la tendina su misura collegata al select `#id` e sceglie un'opzione col mouse. */
export async function scegli(page: Page, id: string, opzione: { valore?: string; nome?: string | RegExp }) {
  await tendina(page, id).click();
  const elenco = page.locator('[role="listbox"]:visible');
  await expect(elenco).toBeVisible();
  const voce = opzione.valore !== undefined ? elenco.locator(`[role="option"][data-valore="${opzione.valore}"]`) : elenco.getByRole('option', { name: opzione.nome! });
  await voce.click();
  await expect(elenco).toBeHidden();
}

/** Pulsante della tendina su misura collegata al select `#id`. */
export const tendina = (page: Page, id: string) => page.locator(`.tendina:has(+ #${id}) > button`);
