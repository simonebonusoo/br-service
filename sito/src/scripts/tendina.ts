/**
 * Tendine su misura per i <select> marcati con data-tendina.
 * Miglioramento progressivo: senza JavaScript resta il select nativo.
 * Il select resta nel modulo come fonte di verità: la tendina ne legge le opzioni
 * a ogni apertura, scrive il valore e propaga gli eventi input e change.
 * Tastiera: frecce, Home/Fine, Invio/Spazio, Esc, Tab e ricerca per iniziale.
 */

const descrittoreValore = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!;
const descrittoreIndice = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex')!;
let progressivo = 0;
let aperta: (() => void) | null = null;
const schermoPiccolo = matchMedia('(max-width: 47.99rem)');

const freccia =
  '<svg class="tendina__freccia" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const spunta =
  '<svg class="tendina__spunta" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function migliora(select: HTMLSelectElement) {
  if (select.dataset.tendinaPronta) return;
  select.dataset.tendinaPronta = '1';
  const id = `tendina-${++progressivo}`;

  const contenitore = document.createElement('div');
  contenitore.className = 'tendina';
  const pulsante = document.createElement('button');
  pulsante.type = 'button';
  pulsante.className = ['tendina__pulsante', select.dataset.tendinaClasse ?? ''].join(' ').trim();
  pulsante.id = `${id}-pulsante`;
  pulsante.setAttribute('aria-haspopup', 'listbox');
  pulsante.setAttribute('aria-expanded', 'false');
  pulsante.setAttribute('aria-controls', `${id}-elenco`);
  const valore = document.createElement('span');
  valore.className = 'tendina__valore';
  valore.id = `${id}-valore`;
  pulsante.append(valore);
  pulsante.insertAdjacentHTML('beforeend', freccia);

  const elenco = document.createElement('ul');
  elenco.className = 'tendina__elenco';
  elenco.id = `${id}-elenco`;
  elenco.setAttribute('role', 'listbox');
  elenco.tabIndex = -1;
  elenco.hidden = true;

  // Etichetta: <label for> o <label> che contiene il select.
  const etichetta = select.labels?.[0];
  let idEtichetta = '';
  if (etichetta) {
    const testo = etichetta.querySelector<HTMLElement>('[data-tendina-etichetta]') ?? etichetta;
    idEtichetta = testo.id || (testo.id = `${id}-etichetta`);
    etichetta.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.tendina')) return;
      e.preventDefault();
      pulsante.focus();
    });
  }
  pulsante.setAttribute('aria-labelledby', [idEtichetta, valore.id].filter(Boolean).join(' '));
  elenco.setAttribute('aria-labelledby', idEtichetta || pulsante.id);

  contenitore.append(pulsante, elenco);
  select.before(contenitore);
  select.classList.add('tendina__nativa');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');

  let opzioni: HTMLLIElement[] = [];
  let attiva = -1;
  let cercato = '';
  let timerCerca = 0;

  function aggiorna() {
    const scelta = select.selectedOptions[0];
    valore.textContent = scelta?.textContent?.trim() || '—';
    pulsante.disabled = select.disabled;
    for (const a of ['aria-describedby', 'aria-invalid', 'aria-required']) {
      const v = select.getAttribute(a);
      if (v === null) pulsante.removeAttribute(a);
      else pulsante.setAttribute(a, v);
    }
  }

  // Le modifiche fatte via codice (select.value = …) aggiornano anche la tendina.
  Object.defineProperty(select, 'value', {
    configurable: true,
    get: () => descrittoreValore.get!.call(select),
    set: (v: string) => {
      descrittoreValore.set!.call(select, v);
      aggiorna();
    },
  });
  Object.defineProperty(select, 'selectedIndex', {
    configurable: true,
    get: () => descrittoreIndice.get!.call(select),
    set: (v: number) => {
      descrittoreIndice.set!.call(select, v);
      aggiorna();
    },
  });
  new MutationObserver(aggiorna).observe(select, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'aria-invalid', 'aria-describedby', 'selected'],
  });
  select.addEventListener('change', aggiorna);
  select.form?.addEventListener('reset', () => setTimeout(aggiorna));

  function costruisci() {
    elenco.textContent = '';
    opzioni = [];
    const aggiungi = (o: HTMLOptionElement, dove: HTMLElement) => {
      if (o.hidden) return;
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.id = `${id}-o${opzioni.length}`;
      li.className = 'tendina__opzione';
      li.dataset.valore = o.value;
      li.setAttribute('aria-selected', String(o.selected));
      if (o.disabled) li.setAttribute('aria-disabled', 'true');
      const t = document.createElement('span');
      t.textContent = o.textContent?.trim() ?? '';
      li.append(t);
      if (o.dataset.nota) {
        const nota = document.createElement('span');
        nota.className = 'tendina__nota';
        nota.textContent = o.dataset.nota;
        li.append(nota);
      }
      li.insertAdjacentHTML('beforeend', spunta);
      dove.append(li);
      opzioni.push(li);
    };
    for (const figlio of Array.from(select.children)) {
      if (figlio instanceof HTMLOptGroupElement) {
        const gruppo = document.createElement('li');
        gruppo.setAttribute('role', 'group');
        gruppo.setAttribute('aria-label', figlio.label);
        const titolo = document.createElement('span');
        titolo.className = 'tendina__gruppo';
        titolo.setAttribute('aria-hidden', 'true');
        titolo.textContent = figlio.label;
        const sotto = document.createElement('ul');
        sotto.setAttribute('role', 'none');
        gruppo.append(titolo, sotto);
        elenco.append(gruppo);
        Array.from(figlio.children).forEach((o) => o instanceof HTMLOptionElement && aggiungi(o, sotto));
      } else if (figlio instanceof HTMLOptionElement) {
        aggiungi(figlio, elenco);
      }
    }
  }

  function evidenzia(i: number) {
    if (!opzioni.length) return;
    attiva = Math.max(0, Math.min(opzioni.length - 1, i));
    opzioni.forEach((o, n) => o.classList.toggle('attiva', n === attiva));
    const o = opzioni[attiva];
    elenco.setAttribute('aria-activedescendant', o.id);
    const { offsetTop: alto, offsetHeight: h } = o;
    if (alto < elenco.scrollTop) elenco.scrollTop = alto - 6;
    else if (alto + h > elenco.scrollTop + elenco.clientHeight) elenco.scrollTop = alto + h - elenco.clientHeight + 6;
  }

  function passo(da: number, verso: 1 | -1) {
    let i = da;
    for (let n = 0; n < opzioni.length; n++) {
      i += verso;
      if (i < 0 || i >= opzioni.length) return da;
      if (opzioni[i].getAttribute('aria-disabled') !== 'true') return i;
    }
    return da;
  }

  const fondale = document.createElement('div');
  fondale.className = 'tendina__fondale';
  fondale.setAttribute('aria-hidden', 'true');
  const titoloFoglio = document.createElement('li');
  titoloFoglio.setAttribute('role', 'none');
  titoloFoglio.className = 'tendina__titolo';
  titoloFoglio.setAttribute('aria-hidden', 'true');
  const dentro = (n: Node | null) => !!n && (contenitore.contains(n) || elenco.contains(n));

  function apri() {
    if (pulsante.disabled) return;
    aperta?.();
    costruisci();
    // Su schermi piccoli l'elenco diventa un foglio dal basso, sopra a tutto.
    if (schermoPiccolo.matches) {
      titoloFoglio.textContent = (idEtichetta && document.getElementById(idEtichetta)?.textContent?.trim()) || '';
      if (titoloFoglio.textContent) elenco.prepend(titoloFoglio);
      elenco.classList.add('tendina__elenco--foglio');
      document.body.append(fondale, elenco);
      document.documentElement.classList.add('tendina-bloccata');
    }
    elenco.hidden = false;
    contenitore.classList.add('aperta');
    pulsante.setAttribute('aria-expanded', 'true');
    // Apre verso l'alto se sotto non c'è spazio.
    const r = pulsante.getBoundingClientRect();
    contenitore.classList.toggle('in-alto', innerHeight - r.bottom < 280 && r.top > innerHeight - r.bottom);
    evidenzia(Math.max(0, opzioni.findIndex((o) => o.getAttribute('aria-selected') === 'true')));
    elenco.focus({ preventScroll: true });
    aperta = () => chiudi(false);
  }

  function chiudi(rifocalizza = true) {
    if (elenco.hidden) return;
    elenco.hidden = true;
    if (elenco.classList.contains('tendina__elenco--foglio')) {
      elenco.classList.remove('tendina__elenco--foglio');
      titoloFoglio.remove();
      fondale.remove();
      contenitore.append(elenco);
      document.documentElement.classList.remove('tendina-bloccata');
    }
    contenitore.classList.remove('aperta');
    pulsante.setAttribute('aria-expanded', 'false');
    elenco.removeAttribute('aria-activedescendant');
    if (aperta) aperta = null;
    if (rifocalizza) pulsante.focus({ preventScroll: true });
  }

  function scegli(i: number) {
    const o = opzioni[i];
    if (!o || o.getAttribute('aria-disabled') === 'true') return;
    const prima = descrittoreValore.get!.call(select);
    descrittoreValore.set!.call(select, o.dataset.valore ?? '');
    aggiorna();
    chiudi();
    if (prima !== o.dataset.valore) {
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function cerca(car: string) {
    clearTimeout(timerCerca);
    cercato += car.toLowerCase();
    timerCerca = window.setTimeout(() => (cercato = ''), 600);
    const i = opzioni.findIndex((o) => o.textContent!.trim().toLowerCase().startsWith(cercato));
    if (i >= 0) evidenzia(i);
  }

  pulsante.addEventListener('click', () => (elenco.hidden ? apri() : chiudi()));
  pulsante.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      apri();
    }
  });
  elenco.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        evidenzia(passo(attiva, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        evidenzia(passo(attiva, -1));
        break;
      case 'Home':
      case 'PageUp':
        e.preventDefault();
        evidenzia(passo(-1, 1));
        break;
      case 'End':
      case 'PageDown':
        e.preventDefault();
        evidenzia(passo(opzioni.length, -1));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        scegli(attiva);
        break;
      case 'Escape':
        e.preventDefault();
        chiudi();
        break;
      case 'Tab':
        chiudi(false);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) cerca(e.key);
    }
  });
  elenco.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLLIElement>('[role="option"]');
    if (li) scegli(opzioni.indexOf(li));
  });
  elenco.addEventListener('pointermove', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLLIElement>('[role="option"]');
    if (li && opzioni.indexOf(li) !== attiva) evidenzia(opzioni.indexOf(li));
  });
  document.addEventListener('pointerdown', (e) => {
    if (!dentro(e.target as Node)) chiudi(false);
  });
  fondale.addEventListener('click', () => chiudi());
  elenco.addEventListener('focusout', (e) => {
    if (!dentro(e.relatedTarget as Node)) chiudi(false);
  });

  aggiorna();
}

export function miglioraTendine(radice: ParentNode = document) {
  radice.querySelectorAll<HTMLSelectElement>('select[data-tendina]').forEach(migliora);
}

miglioraTendine();
