/** Comportamenti comuni a tutte le pagine. Il sito resta utilizzabile anche senza JavaScript. */
import type { Eccezione, Fascia } from '../data/negozio';
import { oraRoma, statoApertura } from '../lib/orari';
import { EVENTO, numeroArticoli } from './carrello';

const movimentoRidotto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Ogni pagina si apre dall’inizio: il browser non ripristina posizioni di scorrimento vecchie.
   Fa eccezione solo un’ancora (#sezione) nell’indirizzo. Il catalogo, tornando da una scheda,
   ripristina da sé la posizione in cui eri. */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
window.addEventListener('pageshow', (e) => {
  if (e.persisted && !location.hash && !location.pathname.startsWith('/catalogo')) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
});

/* Intestazione: ombra quando la pagina scorre */
const intestazione = document.querySelector<HTMLElement>('[data-intestazione]');
if (intestazione) {
  const sentinella = document.createElement('div');
  sentinella.style.cssText = 'position:absolute;top:0;height:1px;width:1px;';
  document.body.prepend(sentinella);
  new IntersectionObserver(([v]) => intestazione.classList.toggle('staccata', !v?.isIntersecting)).observe(sentinella);
}

/* Menu mobile: chiusura al cambio di pagina interna (ancore) */
const menu = document.querySelector<HTMLElement>('[data-menu]');
menu?.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a') && 'hidePopover' in menu) {
    try {
      menu.hidePopover();
    } catch {
      /* già chiuso */
    }
  }
});

// Con il menu aperto la pagina sotto non scorre
menu?.addEventListener('toggle', (e) => {
  const aperto = (e as ToggleEvent).newState === 'open';
  document.documentElement.classList.toggle('menu-aperto', aperto);
  // Stato esplicito per i lettori di schermo e per l’animazione dell’icona (≡ → ×)
  document.querySelector('[data-menu-btn]')?.setAttribute('aria-expanded', String(aperto));
});

/* Contatore del preventivo nell’intestazione */
function aggiornaContatore(animato = false) {
  const n = numeroArticoli();
  document.querySelectorAll<HTMLElement>('[data-contatore]').forEach((el) => {
    el.hidden = n === 0;
    el.textContent = String(n);
    if (animato && !movimentoRidotto()) {
      el.classList.remove('batte');
      void el.offsetWidth;
      el.classList.add('batte');
    }
  });
  document.querySelectorAll<HTMLElement>('[data-contatore-testo]').forEach((el) => {
    el.textContent = n ? `, ${n} ${n === 1 ? 'articolo' : 'articoli'} nella richiesta` : '';
  });
}
aggiornaContatore();
window.addEventListener(EVENTO, () => aggiornaContatore(true));
window.addEventListener('pageshow', () => aggiornaContatore());

/* Stato di apertura (ora di Roma): orari letti dalla pagina, senza includere nel codice le note interne */
const ORARI = JSON.parse(document.getElementById('dati-orari')?.textContent ?? 'null') as {
  settimana: Record<number, Fascia[]>;
  eccezioni: Eccezione[];
  mostra: boolean;
} | null;
function aggiornaApertura() {
  const adesso = new Date();
  const { giorno, dataIso } = oraRoma(adesso);
  document.querySelectorAll(`[data-giorno="${giorno}"]`).forEach((r) => r.classList.add('oggi'));
  // Orari delle feste: nasconde le date passate e il riquadro quando non ne resta nessuna.
  document.querySelectorAll<HTMLElement>('[data-festivi]').forEach((box) => {
    let visibili = 0;
    box.querySelectorAll<HTMLElement>('[data-data]').forEach((li) => {
      li.hidden = (li.dataset.data ?? '') < dataIso;
      if (!li.hidden) visibili++;
    });
    box.hidden = visibili === 0;
  });
  if (!ORARI?.mostra) return;
  const s = statoApertura(adesso, ORARI.settimana, ORARI.eccezioni);
  document.querySelectorAll<HTMLElement>('[data-apertura-stato]').forEach((el) => {
    el.hidden = false;
    el.dataset.stato = s.aperto ? 'aperto' : 'chiuso';
    const t = el.querySelector('[data-apertura-testo]');
    if (t) t.textContent = s.testo;
  });
  if (s.eccezione) {
    document.querySelectorAll<HTMLElement>('[data-apertura-eccezione]').forEach((el) => (el.textContent = s.eccezione));
  }
}
aggiornaApertura();
setInterval(aggiornaApertura, 60_000);

/* Ingressi coordinati: visibili subito se l’osservatore non è disponibile */
const daAnimare = document.querySelectorAll<HTMLElement>('[data-entra]');
if (!('IntersectionObserver' in window) || movimentoRidotto()) {
  daAnimare.forEach((el) => el.classList.add('entrato'));
} else {
  const io = new IntersectionObserver(
    (voci) => {
      for (const v of voci) {
        if (v.isIntersecting) {
          v.target.classList.add('entrato');
          io.unobserve(v.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  daAnimare.forEach((el) => io.observe(el));
  // Sicurezza: nulla resta invisibile dopo il caricamento
  setTimeout(() => daAnimare.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight) el.classList.add('entrato');
  }), 1200);
}

/* Notifiche */
let timer: number | undefined;
export function notifica(testo: string, azione?: { href: string; testo: string }) {
  const box = document.querySelector<HTMLElement>('[data-notifica]');
  if (!box) return;
  box.hidden = false;
  box.innerHTML = '';
  const ic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ic.setAttribute('viewBox', '0 0 24 24');
  ic.setAttribute('class', 'icona');
  ic.setAttribute('aria-hidden', 'true');
  ic.innerHTML = '<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
  const p = document.createElement('p');
  p.textContent = testo;
  box.append(ic, p);
  if (azione) {
    const a = document.createElement('a');
    a.href = azione.href;
    a.textContent = azione.testo;
    box.append(a);
  }
  requestAnimationFrame(() => box.classList.add('visibile'));
  clearTimeout(timer);
  timer = window.setTimeout(() => box.classList.remove('visibile'), 5200);
}
(window as unknown as { brNotifica: typeof notifica }).brNotifica = notifica;
