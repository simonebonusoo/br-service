/** Scheda prodotto: quantità, aggiunta al preventivo, zoom e ritorno al catalogo. */
import { normalizzaQuantita } from '../lib/prezzi';
import { aggiungiArticolo } from './carrello';

const form = document.querySelector<HTMLFormElement>('[data-aggiungi]');
const input = form?.querySelector<HTMLInputElement>('input[name="quantita"]');
const errore = document.getElementById('quantita-errore');
const meno = form?.querySelector<HTMLButtonElement>('[data-meno]');
const piu = form?.querySelector<HTMLButtonElement>('[data-piu]');
const massimo = Number(form?.dataset.max ?? 10);
let ultimo = 1;

function imposta(grezzo: unknown) {
  if (!input) return;
  const r = normalizzaQuantita(grezzo, massimo, ultimo);
  ultimo = r.valore;
  input.value = String(r.valore);
  input.setAttribute('aria-invalid', r.errore ? 'true' : 'false');
  if (errore) errore.textContent = r.errore ?? '';
  if (meno) meno.disabled = r.valore <= 1;
  if (piu) piu.disabled = r.valore >= massimo;
  return r;
}

if (form && input) {
  imposta(input.value);
  meno?.addEventListener('click', () => imposta(ultimo - 1));
  piu?.addEventListener('click', () => imposta(ultimo + 1));
  input.addEventListener('change', () => imposta(input.value));
  input.addEventListener('input', () => {
    if (errore) errore.textContent = '';
    input.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const r = imposta(input.value);
    if (!r) return;
    const id = form.dataset.id ?? '';
    const totale = aggiungiArticolo(id, r.valore, massimo);
    const btn = form.querySelector<HTMLButtonElement>('[data-aggiungi-btn]');
    const testo = form.querySelector('[data-aggiungi-testo]');
    if (btn && testo) {
      btn.classList.add('fatto');
      testo.textContent = 'Aggiunto al preventivo';
      setTimeout(() => {
        btn.classList.remove('fatto');
        testo.textContent = 'Aggiungi al preventivo';
      }, 1800);
    }
    const nome = form.dataset.nome ?? 'Articolo';
    const raggiunto = totale >= massimo ? ` (massimo ${massimo})` : '';
    (window as unknown as { brNotifica?: (t: string, a?: { href: string; testo: string }) => void }).brNotifica?.(
      `${nome}: ${totale} nel preventivo${raggiunto}.`,
      { href: '/preventivo/', testo: 'Vai al preventivo' },
    );
  });
}

/* Zoom */
const zoom = document.querySelector<HTMLDialogElement>('[data-zoom]');
document.querySelector('[data-apri-zoom]')?.addEventListener('click', () => zoom?.showModal());
zoom?.addEventListener('click', (e) => {
  if (e.target === zoom || (e.target as HTMLElement).tagName === 'IMG') zoom.close();
});

/* Ritorno al catalogo con filtri e posizione */
const ritorno = document.querySelector<HTMLAnchorElement>('[data-ritorno-catalogo]');
try {
  const url = sessionStorage.getItem('br-catalogo-url');
  if (ritorno && url && url.startsWith('/catalogo/')) ritorno.href = url;
} catch {
  /* ignora */
}
ritorno?.addEventListener('click', (e) => {
  // Se si arriva dal catalogo, tornare indietro conserva anche lo scorrimento del browser.
  if (document.referrer && new URL(document.referrer).pathname === '/catalogo/' && history.length > 1) {
    e.preventDefault();
    history.back();
  }
});
