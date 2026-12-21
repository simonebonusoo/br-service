/**
 * Catalogo: ricerca, filtri combinabili, ordinamento e conteggio.
 * Lo stato dei filtri vive nell’URL (condivisibile, nessun dato personale) e
 * la posizione di scorrimento viene ripristinata al ritorno da una scheda.
 */
import './tendina';

const CHIAVE_URL = 'br-catalogo-url';
const CHIAVE_SCROLL = 'br-catalogo-scroll';

const form = document.querySelector<HTMLFormElement>('[data-filtri]');
const griglia = document.querySelector<HTMLElement>('[data-griglia]');
const schede = Array.from(document.querySelectorAll<HTMLElement>('[data-scheda]'));
const richiesta = document.querySelector<HTMLElement>('[data-richiesta]');
const vuoto = document.querySelector<HTMLElement>('[data-vuoto]');
const conteggio = document.querySelector<HTMLElement>('[data-conteggio]');
const azzera = document.querySelector<HTMLButtonElement>('[data-azzera]');
const cerca = document.querySelector<HTMLInputElement>('[data-cerca]');
const ordina = document.querySelector<HTMLSelectElement>('[data-ordina]');
const linea = document.querySelector<HTMLSelectElement>('[data-filtro-linea]');
const pulisciRicerca = document.querySelector<HTMLButtonElement>('[data-pulisci]');
const stati = Array.from(document.querySelectorAll<HTMLInputElement>('[data-filtro-stato]'));
const movimentoRidotto = window.matchMedia('(prefers-reduced-motion: reduce)');

const NOMI_LINEA: Record<string, string> = {
  folletto: 'Folletto', bimby: 'Bimby', ricambi: 'ricambi', accessori: 'accessori', consumabili: 'consumabili',
};

/** Normalizza per la ricerca: minuscole, senza accenti né spazi/separatori (VK 150 = vk150). */
const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s\-_/.]+/g, '');

interface Filtri {
  q: string;
  linee: string[];
  stato: string;
  ordina: string;
}

function leggiDaUrl(): Filtri {
  const p = new URLSearchParams(location.search);
  return {
    q: (p.get('q') ?? '').slice(0, 80),
    linee: p.getAll('linea').flatMap((v) => v.split(',')).filter((l) => l in NOMI_LINEA).slice(0, 1),
    stato: ['nuovo', 'rigenerato'].includes(p.get('stato') ?? '') ? (p.get('stato') as string) : '',
    ordina: ['nome', 'nome-desc', 'modello', 'prezzo', 'prezzo-desc'].includes(p.get('ordina') ?? '') ? (p.get('ordina') as string) : '',
  };
}

function leggiDaForm(): Filtri {
  return {
    q: cerca?.value.trim() ?? '',
    linee: linea?.value ? [linea.value] : [],
    stato: stati.find((r) => r.checked)?.value ?? '',
    ordina: ordina?.value ?? '',
  };
}

function scriviForm(f: Filtri) {
  if (cerca) cerca.value = f.q;
  if (linea) linea.value = f.linee[0] ?? '';
  if (pulisciRicerca) pulisciRicerca.hidden = !f.q;
  stati.forEach((r) => (r.checked = r.value === f.stato));
  if (ordina) ordina.value = f.ordina;
}

function url(f: Filtri): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.linee.length) p.set('linea', f.linee.join(','));
  if (f.stato) p.set('stato', f.stato);
  if (f.ordina) p.set('ordina', f.ordina);
  const qs = p.toString();
  return `${location.pathname}${qs ? `?${qs}` : ''}`;
}

const attivi = (f: Filtri) => Boolean(f.q || f.linee.length || f.stato || f.ordina);

function pertinenza(s: HTMLElement, termini: string[]): number {
  const modello = norm(s.dataset.modello ?? '');
  const nome = norm(s.dataset.nome ?? '');
  const unito = termini.join('');
  if (modello && modello.includes(unito)) return 0;
  if (termini.every((t) => nome.includes(t))) return 1;
  return 2;
}

const inVista = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight;
};

function applica(f: Filtri, anima = true) {
  if (!griglia) return;
  const termini = f.q.split(/\s+/).map(norm).filter(Boolean);
  const visibili = schede.filter((s) => {
    if (f.linee.length && !f.linee.includes(s.dataset.linea ?? '')) return false;
    if (f.stato && s.dataset.stato !== f.stato) return false;
    if (termini.length) {
      const testo = norm(s.dataset.cerca ?? '');
      return termini.every((t) => testo.includes(t));
    }
    return true;
  });

  const ordinati = [...visibili].sort((a, b) => {
    const na = a.dataset.nome ?? '';
    const nb = b.dataset.nome ?? '';
    switch (f.ordina) {
      case 'nome':
        return na.localeCompare(nb, 'it', { numeric: true });
      case 'nome-desc':
        return nb.localeCompare(na, 'it', { numeric: true });
      case 'prezzo':
      case 'prezzo-desc': {
        // Gli articoli senza prezzo restano in fondo in entrambi gli ordini.
        const pa = a.dataset.prezzo ? Number(a.dataset.prezzo) : null;
        const pb = b.dataset.prezzo ? Number(b.dataset.prezzo) : null;
        if (pa === null || pb === null) return (pa === null ? 1 : 0) - (pb === null ? 1 : 0);
        return f.ordina === 'prezzo' ? pa - pb : pb - pa;
      }
      case 'modello':
        return (a.dataset.modello ?? '').localeCompare(b.dataset.modello ?? '', 'it', { numeric: true });
      default: {
        // Con una ricerca attiva, prima le corrispondenze sul modello, poi sul nome.
        if (termini.length) {
          const d = pertinenza(a, termini) - pertinenza(b, termini);
          if (d) return d;
        }
        return Number(a.dataset.ordine) - Number(b.dataset.ordine);
      }
    }
  });

  // FLIP: le schede che restano scivolano al nuovo posto, le nuove entrano in dissolvenza.
  // Solo transform e opacity: nessun ricalcolo di layout durante l’animazione.
  const muovi = anima && !movimentoRidotto.matches && 'animate' in Element.prototype;
  const prima = new Map<HTMLElement, DOMRect>();
  if (muovi) {
    schede.forEach((s) => {
      s.getAnimations().forEach((a) => a.cancel());
      if (!s.hidden) prima.set(s, s.getBoundingClientRect());
    });
  }
  schede.forEach((s) => (s.hidden = true));
  ordinati.forEach((s) => {
    s.hidden = false;
    griglia.insertBefore(s, richiesta);
  });
  if (muovi) {
    let nuove = 0;
    ordinati.forEach((s) => {
      const p = prima.get(s);
      if (p) {
        const d = s.getBoundingClientRect();
        const dx = p.left - d.left;
        const dy = p.top - d.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          s.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
            duration: 420,
            easing: 'cubic-bezier(0.2, 0.7, 0.1, 1)',
          });
        }
      } else if (inVista(s)) {
        s.animate(
          [
            { opacity: 0, transform: 'translateY(12px) scale(0.98)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 380, delay: Math.min(nuove++, 6) * 40, easing: 'cubic-bezier(0.2, 0.7, 0.1, 1)', fill: 'backwards' },
        );
      }
    });
  }

  const n = ordinati.length;
  if (conteggio) {
    conteggio.textContent =
      n === 0 ? 'Nessun articolo' : `${n} ${n === 1 ? 'articolo' : 'articoli'}${attivi(f) && n !== schede.length ? ` su ${schede.length}` : ''}`;
  }
  if (azzera) azzera.hidden = !attivi(f);
  if (richiesta) richiesta.hidden = n === 0;
  if (vuoto) {
    vuoto.hidden = n !== 0;
    if (n === 0) aggiornaVuoto(f);
  }
}

function aggiornaVuoto(f: Filtri) {
  const titolo = vuoto?.querySelector('[data-vuoto-titolo]');
  const testo = vuoto?.querySelector('[data-vuoto-testo]');
  const link = vuoto?.querySelector<HTMLAnchorElement>('[data-vuoto-link]');
  const soloSuRichiesta = f.linee.length > 0 && f.linee.every((l) => l === 'ricambi' || l === 'accessori');
  if (titolo) {
    titolo.textContent = soloSuRichiesta
      ? `${f.linee.map((l) => NOMI_LINEA[l]).join(' e ').replace(/^./, (c) => c.toUpperCase())} su richiesta`
      : f.q
        ? `Nessun risultato per “${f.q}”`
        : 'Nessun articolo con questi filtri';
  }
  if (testo) {
    testo.textContent = soloSuRichiesta
      ? 'Non pubblichiamo ancora ricambi e accessori online: li cerchiamo noi, originali o compatibili. Indica il modello del tuo apparecchio, il codice del pezzo o allega una foto.'
      : 'Prova con un altro modello o azzera i filtri. Se il pezzo non è a catalogo, chiedilo al negozio: ti rispondiamo con disponibilità e prezzo.';
  }
  if (link) {
    const tipo = f.linee.includes('accessori') && !f.linee.includes('ricambi') ? 'accessorio' : 'ricambio';
    const p = new URLSearchParams({ percorso: 'acquisto', tipo });
    link.href = `/preventivo/?${p}`;
  }
}

function aggiorna(anima = true) {
  const f = leggiDaForm();
  const nuovo = url(f);
  history.replaceState(history.state, '', nuovo);
  sessionStorage.setItem(CHIAVE_URL, nuovo);
  applica(f, anima);
}

if (form && griglia) {
  const iniziali = leggiDaUrl();
  scriviForm(iniziali);
  applica(iniziali, false);
  try {
    sessionStorage.setItem(CHIAVE_URL, url(iniziali));
  } catch {
    /* ignora */
  }

  let attesa: number | undefined;
  cerca?.addEventListener('input', () => {
    if (pulisciRicerca) pulisciRicerca.hidden = !cerca.value;
    clearTimeout(attesa);
    attesa = window.setTimeout(() => aggiorna(), 140);
  });
  form.addEventListener('change', (e) => {
    if (e.target !== cerca) aggiorna();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    aggiorna();
    cerca?.blur();
  });
  const reset = () => {
    scriviForm({ q: '', linee: [], stato: '', ordina: '' });
    aggiorna();
    cerca?.focus();
  };
  form.addEventListener('reset', (e) => {
    e.preventDefault();
    reset();
  });
  document.querySelector('[data-azzera-vuoto]')?.addEventListener('click', reset);
  pulisciRicerca?.addEventListener('click', () => {
    if (cerca) cerca.value = '';
    pulisciRicerca.hidden = true;
    aggiorna();
    cerca?.focus();
  });
  // Scorciatoia “/” per la ricerca, come nei cataloghi più usati
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    cerca?.focus();
    cerca?.select();
  });

  // Posizione di scorrimento: salvata quando si apre una scheda, ripristinata al ritorno.
  griglia.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-link-prodotto]')) {
      try {
        sessionStorage.setItem(CHIAVE_SCROLL, JSON.stringify({ url: location.pathname + location.search, y: scrollY }));
      } catch {
        /* ignora */
      }
    }
  });
  try {
    const salvato = JSON.parse(sessionStorage.getItem(CHIAVE_SCROLL) ?? 'null') as { url: string; y: number } | null;
    if (salvato && salvato.url === location.pathname + location.search) {
      history.scrollRestoration = 'manual';
      requestAnimationFrame(() => scrollTo({ top: salvato.y, behavior: 'instant' as ScrollBehavior }));
      sessionStorage.removeItem(CHIAVE_SCROLL);
    }
  } catch {
    /* ignora */
  }
}

// Ombra sotto la testata ferma del catalogo quando i prodotti le scorrono sotto.
const testa = document.querySelector<HTMLElement>('[data-testa-catalogo]');
if (testa) {
  const aggiorna = () => {
    const altezzaHeader = parseFloat(getComputedStyle(testa).top) || 0;
    testa.classList.toggle('ferma', getComputedStyle(testa).position === 'sticky' && testa.getBoundingClientRect().top <= altezzaHeader + 0.5 && scrollY > 0);
  };
  addEventListener('scroll', aggiorna, { passive: true });
  addEventListener('resize', aggiorna);
  aggiorna();
}
