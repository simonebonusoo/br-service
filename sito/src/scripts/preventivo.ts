/**
 * Preventivo: percorsi Riparazione e Acquisto, calcolo in tempo reale,
 * foto solo locali, riepilogo unico per schermo, copia e WhatsApp.
 */
import { scaricaPdf, type DatiNegozioPdf } from './pdf';
import './tendina';
import {
  etichettaPrezzo,
  etichettaPrezzoBreve,
  etichettaSubtotale,
  normalizzaQuantita,
  risolviInclusioni,
  type PrezzoVoce,
  type VoceListino,
} from '../lib/prezzi';
import { creaRiepilogo, etichettaTipoRichiesta, pulisci, type Preventivo, type Riepilogo } from '../lib/riepilogo';
import { leggi, salva, statoVuoto, svuota, type StatoPreventivo } from './carrello';

/* ---------- Dati dalla pagina ---------- */
interface Articolo {
  id: string;
  nome: string;
  modello: string;
  linea: string;
  lineaNome: string;
  stato: string;
  max: number;
  prezzo: PrezzoVoce;
  img: string;
  url: string;
}
interface InterventoDati {
  id: string;
  nome: string;
  descrizione: string;
  per: string[];
  prezzo: PrezzoVoce;
  approvato: boolean;
  inclusaCon: string[];
}
interface Dati {
  articoli: Articolo[];
  interventi: InterventoDati[];
  modelli: Record<string, string[]>;
  whatsapp: string | null;
  motivoWhatsApp: string;
  altroAttivo: boolean;
  negozio: DatiNegozioPdf;
}

const DATI = JSON.parse(document.getElementById('dati-preventivo')?.textContent ?? '{}') as Dati;
const articoloPerId = (id: string) => DATI.articoli.find((a) => a.id === id);

const SINTOMI: Record<string, string[]> = {
  folletto: [
    'Non si accende',
    'Aspira poco o perde potenza',
    'Si spegne da solo',
    'Rumore anomalo',
    'Odore di bruciato',
    'Cavo o spina danneggiati',
    'Battitappeto o accessorio non funziona',
  ],
  bimby: [
    'Non si accende',
    'Le lame non girano o girano male',
    'Perdite dal boccale',
    'Non scalda',
    'Bilancia imprecisa',
    'Display o tasti non rispondono',
    'Rumore anomalo',
  ],
  altro: ['Non si accende', 'Non scalda', 'Perdite d’acqua', 'Rumore anomalo', 'Altro'],
};
const NOMI_APPARECCHIO: Record<string, string> = { folletto: 'Folletto', bimby: 'Bimby', altro: 'Piccolo elettrodomestico' };

const PASSI = {
  riparazione: [
    { id: 'apparecchio', nome: 'Apparecchio' },
    { id: 'problema', nome: 'Problema' },
    { id: 'foto', nome: 'Foto' },
    { id: 'invio', nome: 'Invio' },
  ],
  acquisto: [
    { id: 'articoli', nome: 'Articoli' },
    { id: 'invio', nome: 'Invio' },
  ],
} as const;

const FOTO_MAX = 5;
const FOTO_MB = 10;
const FOTO_TIPI = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const FOTO_ESTENSIONI = /\.(jpe?g|png|webp|heic|heif)$/i;

/* ---------- Elementi ---------- */
const $ = <T extends Element = HTMLElement>(sel: string, radice: ParentNode = document) => radice.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, radice: ParentNode = document) =>
  Array.from(radice.querySelectorAll<T>(sel));

const contenitore = $('[data-preventivo]')!;
const modulo = $<HTMLFormElement>('[data-modulo]')!;
const pannelli = $$<HTMLElement>('[data-pannello]');
const nav = $('[data-navigazione]')!;
const btnAvanti = $<HTMLButtonElement>('[data-avanti]')!;
const btnIndietro = $<HTMLButtonElement>('[data-indietro]')!;
const passaggi = $('[data-passaggi]')!;
const passaggiLista = $('[data-passaggi-lista]')!;
const sommario = $('[data-sommario]')!;
const movimentoRidotto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Stato ---------- */
let stato: StatoPreventivo = leggi();
interface Foto {
  id: string;
  file: File;
  url: string;
}
let foto: Foto[] = [];
let riepilogo: Riepilogo | null = null;

function salvaStato() {
  salva(stato);
}

/* ---------- Parametri d’ingresso (nessun dato personale) ---------- */
function leggiParametri() {
  const p = new URLSearchParams(location.search);
  const percorso = p.get('percorso');
  const articolo = p.get('articolo');
  const tipo = p.get('tipo');
  const apparecchio = p.get('apparecchio');
  let cambiato = false;

  if (articolo && articoloPerId(articolo)) {
    const a = articoloPerId(articolo)!;
    const q = normalizzaQuantita(p.get('quantita') ?? '1', a.max).valore;
    const riga = stato.acquisto.righe.find((r) => r.id === a.id);
    // Arrivando da una scheda senza JavaScript la quantità indicata sostituisce, non si somma.
    if (riga) riga.quantita = Math.max(riga.quantita, q);
    else stato.acquisto.righe.push({ id: a.id, quantita: q });
    stato.percorso = 'acquisto';
    stato.passo = 0;
    cambiato = true;
  } else if (percorso === 'riparazione' || percorso === 'acquisto') {
    // Arrivando da un link (home, servizi…) il preventivo riparte sempre dal primo passaggio.
    stato.passo = 0;
    stato.percorso = percorso;
    cambiato = true;
  }
  if (stato.percorso === 'riparazione') {
    if (apparecchio === 'folletto' || apparecchio === 'bimby') stato.riparazione.apparecchio = apparecchio;
    if (tipo && DATI.interventi.some((i) => i.id === tipo) && !stato.riparazione.interventi.includes(tipo)) {
      stato.riparazione.interventi.push(tipo);
    }
  }
  if (stato.percorso === 'acquisto' && (tipo === 'ricambio' || tipo === 'accessorio')) {
    tipoFuoriPreselezionato = tipo;
  }
  if (cambiato || p.toString()) {
    // Pulisce l’indirizzo: la pagina resta condivisibile senza riportare la richiesta.
    history.replaceState(null, '', location.pathname);
  }
}
let tipoFuoriPreselezionato = '';

/* ---------- Navigazione tra i passaggi ---------- */
function passiCorrenti() {
  return stato.percorso ? PASSI[stato.percorso] : [];
}
function pannelloCorrente(): string {
  if (!stato.percorso) return 'percorso';
  const passi = passiCorrenti();
  return passi[Math.min(stato.passo, passi.length - 1)]?.id ?? 'percorso';
}

function mostra(direzione: 'avanti' | 'indietro' | 'nessuna' = 'nessuna', fuoco = true) {
  const id = pannelloCorrente();
  pannelli.forEach((p) => {
    const attivo = p.dataset.pannello === id;
    p.hidden = !attivo;
    p.classList.toggle('indietro', direzione === 'indietro');
    p.classList.remove('anima');
    if (attivo && direzione !== 'nessuna' && !movimentoRidotto()) {
      void p.offsetWidth;
      p.classList.add('anima');
    }
  });
  // Il pannello iniziale resta visibile insieme al primo passo? No: si sceglie il percorso, poi si procede.
  nav.hidden = !stato.percorso;
  btnIndietro.hidden = false;
  const passi = passiCorrenti();
  const ultimo = stato.passo >= passi.length - 1;
  btnAvanti.hidden = !stato.percorso || ultimo;
  const prossimo = passi[stato.passo + 1];
  btnAvanti.innerHTML = `<span class="avanti__testo">Continua${prossimo ? `<span class="avanti__dove">: ${prossimo.nome.toLowerCase()}</span>` : ''}</span> <svg class="icona freccia" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
  $('[data-ricomincia]')!.hidden = !stato.percorso;
  disegnaPassaggi();
  if (id === 'invio') disegnaInvio();
  if (id === 'articoli') disegnaRighe();
  if (fuoco && direzione !== 'nessuna') {
    const titolo = $<HTMLElement>(`[data-pannello="${id}"] .pannello__titolo`);
    titolo?.focus({ preventScroll: true });
    vaiInCima();
  }
}

/** Riporta la vista all’inizio del preventivo (barra dei passaggi o modulo), sotto l’intestazione. */
function vaiInCima() {
  const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) * 16 || 72;
  const ancora = passaggi.hidden ? modulo : passaggi;
  const top = Math.max(0, ancora.getBoundingClientRect().top + scrollY - header - 16);
  if (Math.abs(scrollY - top) > 2) scrollTo({ top, behavior: movimentoRidotto() ? 'auto' : 'smooth' });
}

function disegnaPassaggi() {
  const passi = passiCorrenti();
  passaggi.hidden = passi.length === 0;
  passaggiLista.innerHTML = '';
  const percorsoLi = document.createElement('li');
  const pb = document.createElement('button');
  pb.type = 'button';
  pb.className = 'fatto';
  pb.textContent = stato.percorso === 'riparazione' ? 'Riparazione' : 'Acquisto';
  pb.setAttribute('aria-label', 'Cambia tipo di preventivo');
  pb.addEventListener('click', () => {
    stato.percorso = '';
    stato.passo = 0;
    salvaStato();
    pannelli.forEach((p) => (p.hidden = p.dataset.pannello !== 'percorso'));
    nav.hidden = true;
    passaggi.hidden = true;
    $<HTMLElement>('#t-percorso')?.focus({ preventScroll: true });
    vaiInCima();
    aggiornaSommario();
  });
  percorsoLi.append(pb);
  passaggiLista.append(percorsoLi);
  passi.forEach((p, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${i + 1}. ${p.nome}`;
    if (i === stato.passo) b.setAttribute('aria-current', 'step');
    if (i < stato.passo) b.classList.add('fatto');
    b.disabled = i > stato.passo;
    b.addEventListener('click', () => vaiA(i));
    li.append(b);
    passaggiLista.append(li);
  });
}

function vaiA(indice: number) {
  if (indice === stato.passo) return;
  const direzione = indice > stato.passo ? 'avanti' : 'indietro';
  stato.passo = indice;
  salvaStato();
  mostra(direzione);
}

/* ---------- Validazione ---------- */
function errore(chiave: string, testo: string) {
  const el = $(`[data-errore="${chiave}"]`);
  if (el) el.textContent = testo;
}
function pulisciErrori() {
  $$('[data-errore]').forEach((e) => (e.textContent = ''));
  $$('[aria-invalid="true"]').forEach((e) => e.removeAttribute('aria-invalid'));
}

function validaPasso(): boolean {
  pulisciErrori();
  const id = pannelloCorrente();
  const r = stato.riparazione;
  if (id === 'apparecchio') {
    if (!r.apparecchio) {
      errore('apparecchio', 'Scegli il tipo di apparecchio per continuare.');
      $<HTMLInputElement>('input[name="apparecchio"]')?.focus();
      return false;
    }
    if (r.modello === 'altro' && !pulisci(r.modelloLibero)) {
      errore('modelloLibero', 'Scrivi il modello, oppure scegli “Non lo so”.');
      const i = $<HTMLInputElement>('#modello-libero');
      i?.setAttribute('aria-invalid', 'true');
      i?.focus();
      return false;
    }
  }
  if (id === 'problema') {
    if (r.sintomi.length === 0 && pulisci(r.descrizione).length < 3) {
      errore('problema', 'Scegli almeno un sintomo o descrivi il problema.');
      const t = $<HTMLTextAreaElement>('#descrizione');
      t?.setAttribute('aria-invalid', 'true');
      $<HTMLInputElement>('[data-sintomi] input')?.focus();
      return false;
    }
  }
  if (id === 'articoli') {
    const a = stato.acquisto;
    if (a.righe.length === 0 && a.richieste.length === 0) {
      errore('articoli', 'Aggiungi almeno un articolo dal catalogo o una richiesta fuori elenco.');
      $<HTMLInputElement>('[data-scelta-cerca]')?.focus();
      return false;
    }
    const vuota = a.richieste.find((x) => !pulisci(x.descrizione));
    if (vuota) {
      errore('articoli', 'Descrivi ogni articolo fuori elenco, oppure rimuovilo.');
      $<HTMLInputElement>(`[data-richiesta-desc="${vuota.id}"]`)?.focus();
      return false;
    }
  }
  return true;
}

/* ---------- Pannello percorso ---------- */
$$<HTMLInputElement>('input[name="percorso"]').forEach((r) =>
  r.addEventListener('change', () => {
    stato.percorso = r.value as StatoPreventivo['percorso'];
    stato.passo = 0;
    errore('percorso', '');
    salvaStato();
    mostra('avanti');
    aggiornaSommario();
  }),
);

/* ---------- Riparazione: apparecchio ---------- */
const selModello = $<HTMLSelectElement>('#modello')!;
const inModelloLibero = $<HTMLInputElement>('#modello-libero')!;

function disegnaModelli() {
  const tipo = stato.riparazione.apparecchio;
  $('[data-campo-modello]')!.hidden = !tipo;
  selModello.innerHTML = '';
  const opz = (v: string, t: string) => {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = t;
    return o;
  };
  selModello.append(opz('', 'Scegli il modello…'), opz('non-so', 'Non lo so'));
  (DATI.modelli[tipo] ?? []).forEach((m) => selModello.append(opz(m, m)));
  selModello.append(opz('altro', 'Altro modello (scrivilo)'));
  selModello.value = stato.riparazione.modello;
  $('[data-campo-modello-libero]')!.hidden = stato.riparazione.modello !== 'altro' && tipo !== 'altro';
  if (tipo === 'altro') $('[data-campo-modello]')!.hidden = true;
  inModelloLibero.value = stato.riparazione.modelloLibero;
}

$$<HTMLInputElement>('input[name="apparecchio"]').forEach((r) =>
  r.addEventListener('change', () => {
    if (stato.riparazione.apparecchio !== r.value) {
      stato.riparazione.apparecchio = r.value as StatoPreventivo['riparazione']['apparecchio'];
      stato.riparazione.modello = '';
      stato.riparazione.sintomi = [];
      stato.riparazione.interventi = stato.riparazione.interventi.filter((id) =>
        DATI.interventi.find((i) => i.id === id)?.per.includes(r.value),
      );
    }
    errore('apparecchio', '');
    salvaStato();
    disegnaModelli();
    disegnaSintomi();
    disegnaInterventi();
    aggiornaSommario();
  }),
);
selModello.addEventListener('change', () => {
  stato.riparazione.modello = selModello.value;
  $('[data-campo-modello-libero]')!.hidden = selModello.value !== 'altro';
  if (selModello.value === 'altro') inModelloLibero.focus();
  salvaStato();
  aggiornaSommario();
});
inModelloLibero.addEventListener('input', () => {
  stato.riparazione.modelloLibero = inModelloLibero.value;
  salvaStato();
  aggiornaSommario();
});

/* ---------- Riparazione: problema ---------- */
function casella(nome: string, valore: string, titolo: string, desc: string, selezionata: boolean, extra = '') {
  const l = document.createElement('label');
  l.className = 'scelta';
  const i = document.createElement('input');
  i.type = 'checkbox';
  i.name = nome;
  i.value = valore;
  i.checked = selezionata;
  const t = document.createElement('span');
  t.className = 'scelta__testo';
  const a = document.createElement('span');
  a.className = 'scelta__titolo';
  a.textContent = titolo;
  t.append(a);
  if (desc || extra) {
    const d = document.createElement('span');
    d.className = 'scelta__desc';
    d.textContent = [desc, extra].filter(Boolean).join(' · ');
    t.append(d);
  }
  l.append(i, t);
  return { l, i };
}

function disegnaSintomi() {
  const box = $('[data-sintomi]')!;
  box.innerHTML = '';
  const elenco = SINTOMI[stato.riparazione.apparecchio] ?? SINTOMI.folletto!;
  elenco.forEach((s) => {
    const { l, i } = casella('sintomo', s, s, '', stato.riparazione.sintomi.includes(s));
    i.setAttribute('aria-describedby', 'e-problema');
    i.addEventListener('change', () => {
      const set = new Set(stato.riparazione.sintomi);
      if (i.checked) set.add(s);
      else set.delete(s);
      stato.riparazione.sintomi = elenco.filter((x) => set.has(x));
      errore('problema', '');
      salvaStato();
      aggiornaSommario();
    });
    box.append(l);
  });
}

function disegnaInterventi() {
  const box = $('[data-interventi]')!;
  box.innerHTML = '';
  const tipo = stato.riparazione.apparecchio || 'folletto';
  DATI.interventi
    .filter((x) => x.per.includes(tipo))
    .forEach((x) => {
      const { l, i } = casella('intervento', x.id, x.nome, x.descrizione, stato.riparazione.interventi.includes(x.id), etichettaPrezzo(x.prezzo));
      i.addEventListener('change', () => {
        const set = new Set(stato.riparazione.interventi);
        if (i.checked) set.add(x.id);
        else set.delete(x.id);
        stato.riparazione.interventi = DATI.interventi.filter((v) => set.has(v.id)).map((v) => v.id);
        salvaStato();
        aggiornaSommario();
      });
      box.append(l);
    });
}

const descrizione = $<HTMLTextAreaElement>('#descrizione')!;
descrizione.addEventListener('input', () => {
  stato.riparazione.descrizione = descrizione.value;
  contaCaratteri('descrizione', descrizione);
  if (descrizione.value.trim().length >= 3) {
    errore('problema', '');
    descrizione.removeAttribute('aria-invalid');
  }
  salvaStato();
  aggiornaSommario();
});
function contaCaratteri(chiave: string, el: HTMLTextAreaElement) {
  const c = $(`[data-conta="${chiave}"]`);
  if (c) c.textContent = `${el.value.length} / ${el.maxLength}`;
}

/* ---------- Riparazione: foto (solo locali) ---------- */
const listaAnteprime = $('[data-anteprime]')!;
const erroriFoto = $('[data-foto-errori]')!;
const statoFoto = $('[data-foto-stato]')!;

if (matchMedia('(pointer: coarse)').matches) $('[data-scatta]')!.hidden = false;

function formatoMB(byte: number) {
  return `${(byte / 1024 / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;
}

function aggiungiFoto(files: FileList | null) {
  if (!files) return;
  const errori: string[] = [];
  for (const f of Array.from(files)) {
    const tipoOk = FOTO_TIPI.includes(f.type) || (f.type === '' && FOTO_ESTENSIONI.test(f.name));
    if (!tipoOk) {
      errori.push(`“${f.name}” non è un formato supportato. Usa JPG, PNG, WebP o HEIC.`);
      continue;
    }
    if (f.size > FOTO_MB * 1024 * 1024) {
      errori.push(`“${f.name}” pesa ${formatoMB(f.size)}: il massimo è ${FOTO_MB} MB.`);
      continue;
    }
    if (f.size === 0) {
      errori.push(`“${f.name}” è vuota o non leggibile.`);
      continue;
    }
    if (foto.length >= FOTO_MAX) {
      errori.push(`Hai già ${FOTO_MAX} foto: rimuovine una per aggiungere “${f.name}”.`);
      continue;
    }
    if (foto.some((x) => x.file.name === f.name && x.file.size === f.size && x.file.lastModified === f.lastModified)) {
      errori.push(`“${f.name}” è già tra le foto selezionate.`);
      continue;
    }
    foto.push({ id: crypto.randomUUID?.() ?? String(Date.now() + Math.random()), file: f, url: URL.createObjectURL(f) });
  }
  erroriFoto.innerHTML = '';
  errori.forEach((e) => {
    const li = document.createElement('li');
    li.textContent = e;
    erroriFoto.append(li);
  });
  disegnaFoto();
  aggiornaSommario();
}

function rimuoviFoto(id: string) {
  const f = foto.find((x) => x.id === id);
  if (f) URL.revokeObjectURL(f.url);
  const indice = foto.findIndex((x) => x.id === id);
  foto = foto.filter((x) => x.id !== id);
  erroriFoto.innerHTML = '';
  disegnaFoto();
  aggiornaSommario();
  const pulsanti = $$<HTMLButtonElement>('.rimuovi', listaAnteprime);
  (pulsanti[Math.min(indice, pulsanti.length - 1)] ?? $<HTMLInputElement>('[data-foto-input]'))?.focus();
}

function disegnaFoto() {
  listaAnteprime.innerHTML = '';
  foto.forEach((f, n) => {
    const li = document.createElement('li');
    const img = document.createElement('img');
    img.src = f.url;
    img.alt = `Foto ${n + 1}: ${f.file.name}`;
    img.decoding = 'async';
    img.addEventListener('error', () => {
      // HEIC e simili: il browser potrebbe non mostrarli, ma il file resta valido da allegare.
      const s = document.createElement('span');
      s.className = 'segnaposto';
      s.textContent = `${f.file.name} (anteprima non disponibile)`;
      img.replaceWith(s);
    });
    const peso = document.createElement('span');
    peso.className = 'peso';
    peso.textContent = formatoMB(f.file.size);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rimuovi';
    b.setAttribute('aria-label', `Rimuovi la foto ${n + 1}, ${f.file.name}`);
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    b.addEventListener('click', () => rimuoviFoto(f.id));
    li.append(img, peso, b);
    listaAnteprime.append(li);
  });
  statoFoto.textContent =
    foto.length === 0
      ? 'Nessuna foto selezionata. Puoi proseguire anche senza.'
      : `${foto.length} ${foto.length === 1 ? 'foto selezionata' : 'foto selezionate'} su ${FOTO_MAX}. Le allegherai in WhatsApp.`;
  $$<HTMLInputElement>('[data-foto-input]').forEach((i) => (i.disabled = foto.length >= FOTO_MAX));
}

$$<HTMLInputElement>('[data-foto-input]').forEach((input) =>
  input.addEventListener('change', () => {
    aggiungiFoto(input.files);
    input.value = '';
  }),
);
window.addEventListener('pagehide', () => foto.forEach((f) => URL.revokeObjectURL(f.url)));

/* ---------- Acquisto: righe ---------- */
const listaRighe = $('[data-righe]')!;

function stepper(valore: number, massimo: number, etichetta: string, onCambia: (n: number) => void) {
  const wrap = document.createElement('div');
  wrap.className = 'riga__qta';
  const box = document.createElement('div');
  box.className = 'quantita';
  const meno = document.createElement('button');
  meno.type = 'button';
  meno.setAttribute('aria-label', `Diminuisci quantità di ${etichetta}`);
  meno.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
  const input = document.createElement('input');
  input.type = 'number';
  input.inputMode = 'numeric';
  input.min = '1';
  input.max = String(massimo);
  input.step = '1';
  input.value = String(valore);
  input.setAttribute('aria-label', `Quantità di ${etichetta}`);
  const piu = document.createElement('button');
  piu.type = 'button';
  piu.setAttribute('aria-label', `Aumenta quantità di ${etichetta}`);
  piu.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const err = document.createElement('p');
  err.className = 'errore';
  err.setAttribute('aria-live', 'polite');
  err.id = `err-${Math.random().toString(36).slice(2)}`;
  input.setAttribute('aria-describedby', err.id);
  box.append(meno, input, piu);
  wrap.append(box);
  let attuale = valore;
  const sync = () => {
    meno.disabled = attuale <= 1;
    piu.disabled = attuale >= massimo;
  };
  const imposta = (grezzo: unknown) => {
    const r = normalizzaQuantita(grezzo, massimo, attuale);
    attuale = r.valore;
    input.value = String(r.valore);
    err.textContent = r.errore ?? '';
    if (r.errore) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    sync();
    onCambia(r.valore);
  };
  meno.addEventListener('click', () => imposta(attuale - 1));
  piu.addEventListener('click', () => imposta(attuale + 1));
  input.addEventListener('change', () => imposta(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      imposta(input.value);
    }
  });
  sync();
  return { wrap, err };
}

function rimuoviRiga(li: HTMLElement, azione: () => void, etichetta: string) {
  const tutte = $$<HTMLElement>('.riga', listaRighe);
  const i = tutte.indexOf(li);
  const fatto = () => {
    azione();
    salvaStato();
    disegnaRighe();
    aggiornaSommario();
    const dopo = $$<HTMLButtonElement>('.riga__rimuovi', listaRighe);
    (dopo[Math.min(i, dopo.length - 1)] ?? $<HTMLInputElement>('[data-scelta-cerca]'))?.focus();
    annuncia(`${etichetta} rimosso dal preventivo.`);
  };
  if (movimentoRidotto()) fatto();
  else {
    li.classList.add('esce');
    setTimeout(fatto, 200);
  }
}

function disegnaRighe() {
  listaRighe.innerHTML = '';
  const a = stato.acquisto;
  a.righe = a.righe.filter((r) => articoloPerId(r.id));
  $('[data-righe-vuote]')!.hidden = a.righe.length + a.richieste.length > 0;

  a.righe.forEach((r) => {
    const art = articoloPerId(r.id)!;
    const li = document.createElement('li');
    li.className = 'riga';
    const img = document.createElement('img');
    img.className = 'riga__img';
    img.src = art.img;
    img.alt = '';
    img.width = 56;
    img.height = 70;
    const info = document.createElement('div');
    info.className = 'riga__info';
    const nome = document.createElement('a');
    nome.className = 'riga__nome';
    nome.href = art.url;
    nome.textContent = art.nome;
    const meta = document.createElement('span');
    meta.className = 'riga__meta';
    meta.textContent = `${art.stato} · ${etichettaPrezzoBreve(art.prezzo).replace('Prezzo su richiesta', 'prezzo su richiesta')}${art.prezzo.tipo !== 'da-valutare' ? ' cad.' : ''}`;
    info.append(nome, meta);
    const sub = document.createElement('span');
    sub.className = 'riga__sub';
    const aggiornaSub = () => {
      sub.textContent = sottototaleRiga(art.prezzo, r.quantita);
    };
    aggiornaSub();
    const { wrap, err } = stepper(r.quantita, art.max, art.nome, (n) => {
      r.quantita = n;
      salvaStato();
      aggiornaSub();
      aggiornaSommario();
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'riga__rimuovi';
    del.setAttribute('aria-label', `Rimuovi ${art.nome}`);
    del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.2a1 1 0 0 0 1 .8h8a1 1 0 0 0 1-.8L18 7M9 7V4.5h6V7"/></svg>';
    del.addEventListener('click', () => rimuoviRiga(li, () => (a.righe = a.righe.filter((x) => x.id !== r.id)), art.nome));
    li.append(img, info, del, wrap, sub, err);
    listaRighe.append(li);
  });

  a.richieste.forEach((q) => {
    const li = document.createElement('li');
    li.className = 'riga';
    const ic = document.createElement('span');
    ic.className = 'riga__img riga__img--icona';
    ic.innerHTML = '<svg class="icona" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>';
    const info = document.createElement('div');
    info.className = 'riga__info';
    const meta = document.createElement('span');
    meta.className = 'riga__meta';
    meta.textContent = `${etichettaTipoRichiesta(q.tipo)} · fuori elenco · prezzo su richiesta`;
    const desc = document.createElement('input');
    desc.className = 'input riga__desc';
    desc.value = q.descrizione;
    desc.maxLength = 120;
    desc.dataset.richiestaDesc = q.id;
    desc.setAttribute('aria-label', `Descrizione: ${etichettaTipoRichiesta(q.tipo)}`);
    desc.addEventListener('input', () => {
      q.descrizione = desc.value;
      salvaStato();
      aggiornaSommario();
    });
    info.append(meta, desc);
    const sub = document.createElement('span');
    sub.className = 'riga__sub';
    sub.textContent = 'Da valutare';
    const { wrap, err } = stepper(q.quantita, 20, etichettaTipoRichiesta(q.tipo), (n) => {
      q.quantita = n;
      salvaStato();
      aggiornaSommario();
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'riga__rimuovi';
    del.setAttribute('aria-label', `Rimuovi la richiesta: ${q.descrizione || etichettaTipoRichiesta(q.tipo)}`);
    del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.2a1 1 0 0 0 1 .8h8a1 1 0 0 0 1-.8L18 7M9 7V4.5h6V7"/></svg>';
    del.addEventListener('click', () =>
      rimuoviRiga(li, () => (a.richieste = a.richieste.filter((x) => x.id !== q.id)), etichettaTipoRichiesta(q.tipo)),
    );
    li.append(ic, info, del, wrap, sub, err);
    listaRighe.append(li);
  });
  segnaNelPreventivo();
}

/** Nel selettore evidenzia gli articoli già nel preventivo, con la quantità. */
function segnaNelPreventivo() {
  const quantita = new Map(stato.acquisto.righe.map((r) => [r.id, r.quantita]));
  document.querySelectorAll<HTMLLIElement>('[data-scelta-elenco] .selettore__voce').forEach((li) => {
    const q = quantita.get(li.dataset.id ?? '') ?? 0;
    li.classList.toggle('nel-preventivo', q > 0);
    const nota = li.querySelector<HTMLElement>('[data-nel-preventivo]');
    if (nota) {
      nota.hidden = q === 0;
      nota.textContent = q > 0 ? `Nel preventivo: ${q}` : '';
    }
  });
}

function sottototaleRiga(p: PrezzoVoce, q: number) {
  // Forma compatta (“980–1.080 €”): sta accanto ai pulsanti della quantità anche su telefono
  if (p.tipo === 'fisso') return etichettaPrezzoBreve({ tipo: 'fisso', centesimi: p.centesimi * q });
  if (p.tipo === 'intervallo')
    return etichettaPrezzoBreve({ tipo: 'intervallo', minCentesimi: p.minCentesimi * q, maxCentesimi: p.maxCentesimi * q });
  return 'Da valutare';
}

/* ---------- Selettore articoli: stessi filtri del catalogo, aggiunta con un tocco ---------- */
/** Minuscole, senza accenti né separatori (VK 150 = vk150, VK130‑131 = vk130131). */
const normScelta = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s\-_/.\u2010-\u2015]+/g, '');
const sceltaCerca = $<HTMLInputElement>('[data-scelta-cerca]')!;
const sceltaPulisci = $<HTMLButtonElement>('[data-scelta-pulisci]')!;
const sceltaLinea = $<HTMLSelectElement>('[data-scelta-linea]')!;
const sceltaStati = $$<HTMLInputElement>('[data-scelta-stato]');
const sceltaAzzera = $<HTMLButtonElement>('[data-scelta-azzera]')!;
const sceltaElenco = $<HTMLUListElement>('[data-scelta-elenco]')!;
const sceltaCornice = sceltaElenco.parentElement!;
const sceltaSu = $<HTMLButtonElement>('[data-scelta-su]')!;
const sceltaConteggio = $<HTMLElement>('[data-scelta-conteggio]')!;
const sceltaVuoto = $<HTMLElement>('[data-scelta-vuoto]')!;
const sceltaVoci = $$<HTMLLIElement>('.selettore__voce', sceltaElenco).map((li) => ({
  li,
  linea: li.dataset.linea ?? '',
  stato: li.dataset.stato ?? '',
  testo: normScelta(li.dataset.cerca ?? ''),
}));

function inCimaAllElenco() {
  // Senza animazione: dopo un cambio di filtro l'elenco riparte subito dall'inizio
  sceltaElenco.style.scrollBehavior = 'auto';
  sceltaElenco.scrollTop = 0;
  sceltaElenco.style.scrollBehavior = '';
  sceltaSu.hidden = true;
}

function filtraScelta() {
  const parole = sceltaCerca.value.split(/\s+/).map(normScelta).filter(Boolean);
  const linea = sceltaLinea.value;
  const statoScelto = sceltaStati.find((r) => r.checked)?.value ?? '';
  let n = 0;
  for (const v of sceltaVoci) {
    const ok =
      (!linea || v.linea === linea) && (!statoScelto || v.stato === statoScelto) && parole.every((p) => v.testo.includes(p));
    v.li.hidden = !ok;
    if (ok) n++;
  }
  sceltaConteggio.textContent = n === 1 ? '1 articolo' : `${n} articoli`;
  sceltaVuoto.hidden = n > 0;
  sceltaCornice.hidden = n === 0;
  sceltaPulisci.hidden = !sceltaCerca.value;
  sceltaAzzera.hidden = !(sceltaCerca.value || linea || statoScelto);
  inCimaAllElenco();
}
sceltaCerca.addEventListener('input', filtraScelta);
sceltaCerca.addEventListener('keydown', (e) => {
  // Invio non invia il modulo; Esc svuota la ricerca
  if (e.key === 'Enter') e.preventDefault();
  if (e.key === 'Escape' && sceltaCerca.value) {
    e.preventDefault();
    sceltaCerca.value = '';
    filtraScelta();
  }
});
sceltaPulisci.addEventListener('click', () => {
  sceltaCerca.value = '';
  filtraScelta();
  sceltaCerca.focus();
});
sceltaLinea.addEventListener('change', filtraScelta);
sceltaStati.forEach((r) => r.addEventListener('change', filtraScelta));
sceltaAzzera.addEventListener('click', () => {
  sceltaCerca.value = '';
  sceltaLinea.value = '';
  sceltaLinea.dispatchEvent(new Event('change'));
  sceltaStati.forEach((r) => (r.checked = r.value === ''));
  filtraScelta();
  sceltaCerca.focus();
});
function scegliLinea(linea: string) {
  sceltaLinea.value = linea;
  sceltaLinea.dispatchEvent(new Event('change'));
}

// "Torna su" compare dopo un po' di scorrimento nell'elenco
sceltaElenco.addEventListener(
  'scroll',
  () => {
    sceltaSu.hidden = sceltaElenco.scrollTop < 240;
  },
  { passive: true },
);
sceltaSu.addEventListener('click', () => {
  sceltaElenco.scrollTo({ top: 0, behavior: movimentoRidotto() ? 'auto' : 'smooth' });
  sceltaCerca.focus({ preventScroll: true });
});

function aggiungiArticolo(id: string, pulsante?: HTMLButtonElement) {
  const art = articoloPerId(id);
  if (!art) return;
  // Le righe del preventivo stanno sopra il selettore: compensa l'altezza aggiunta
  // così la pagina non salta e l'elenco resta dov'era sotto il dito.
  const primaTop = sceltaCornice.getBoundingClientRect().top;
  errore('articoli', '');
  const riga = stato.acquisto.righe.find((r) => r.id === art.id);
  if (riga) riga.quantita = Math.min(art.max, riga.quantita + 1);
  else stato.acquisto.righe.push({ id: art.id, quantita: 1 });
  salvaStato();
  disegnaRighe();
  aggiornaSommario();
  const scarto = sceltaCornice.getBoundingClientRect().top - primaTop;
  if (scarto) window.scrollBy({ top: scarto, behavior: 'instant' as ScrollBehavior });
  annuncia(`${art.nome} aggiunto al preventivo.`);
  if (pulsante) {
    const testo = pulsante.querySelector<HTMLElement>('.selettore__aggiungi-testo');
    pulsante.classList.add('aggiunto');
    if (testo) testo.textContent = 'Aggiunto';
    window.setTimeout(() => {
      pulsante.classList.remove('aggiunto');
      if (testo) testo.textContent = 'Aggiungi';
    }, 1600);
  }
}
sceltaElenco.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-aggiungi-id]');
  if (b) aggiungiArticolo(b.dataset.aggiungiId ?? '', b);
});

const fuoriTipo = $<HTMLSelectElement>('[data-fuori-tipo]')!;
const fuoriDesc = $<HTMLInputElement>('[data-fuori-desc]')!;
function aggiungiFuori() {
  const d = pulisci(fuoriDesc.value, 120);
  if (!d) {
    errore('fuori', 'Descrivi l’articolo: modello dell’apparecchio e, se lo hai, codice del pezzo.');
    fuoriDesc.setAttribute('aria-invalid', 'true');
    fuoriDesc.focus();
    return;
  }
  errore('fuori', '');
  errore('articoli', '');
  fuoriDesc.removeAttribute('aria-invalid');
  stato.acquisto.richieste.push({ id: `r${Date.now()}`, tipo: fuoriTipo.value, descrizione: d, quantita: 1 });
  fuoriDesc.value = '';
  salvaStato();
  disegnaRighe();
  aggiornaSommario();
  annuncia(`${etichettaTipoRichiesta(fuoriTipo.value)} aggiunto al preventivo.`);
}
$('[data-aggiungi-fuori]')!.addEventListener('click', aggiungiFuori);
fuoriDesc.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    aggiungiFuori();
  }
});

const note = $<HTMLTextAreaElement>('#note')!;
note.addEventListener('input', () => {
  stato.acquisto.note = note.value;
  contaCaratteri('note', note);
  salvaStato();
});

/* ---------- Costruzione del preventivo ---------- */
function preventivo(): Preventivo | null {
  if (stato.percorso === 'riparazione') {
    const r = stato.riparazione;
    const scelti = DATI.interventi.filter((i) => r.interventi.includes(i.id));
    const voci: VoceListino[] = scelti.map((i) => ({
      id: i.id,
      nome: i.nome,
      prezzo: i.prezzo,
      // Solo le voci approvate possono essere sommate o incluse.
      verifica: (i.approvato ? 'approvato' : 'in-attesa') as VoceListino['verifica'],
      fonte: '',
      data: null,
      inclusaCon: i.inclusaCon,
    }));
    const incluse = risolviInclusioni(voci);
    const modello =
      r.modello === 'altro' || r.apparecchio === 'altro'
        ? pulisci(r.modelloLibero, 60)
        : r.modello === 'non-so' || !r.modello
          ? ''
          : r.modello;
    return {
      percorso: 'riparazione',
      apparecchio: NOMI_APPARECCHIO[r.apparecchio] ?? '',
      modello: modello || (r.apparecchio ? 'modello da verificare' : ''),
      sintomi: r.sintomi,
      descrizione: r.descrizione,
      interventi: scelti.map((i) => ({ id: i.id, nome: i.nome, prezzo: i.prezzo, inclusa: incluse.has(i.id) })),
      foto: foto.length,
      nome: stato.nome,
    };
  }
  if (stato.percorso === 'acquisto') {
    return {
      percorso: 'acquisto',
      righe: stato.acquisto.righe
        .map((r) => {
          const a = articoloPerId(r.id);
          return a ? { id: a.id, nome: a.nome, stato: a.stato, quantita: r.quantita, prezzo: a.prezzo } : null;
        })
        .filter((x) => x !== null),
      richieste: stato.acquisto.richieste,
      note: stato.acquisto.note,
      nome: stato.nome,
    };
  }
  return null;
}

/* ---------- Sommario e totale (aria-live) ---------- */
let ultimoAnnuncio = '';
let timerAnnuncio: number | undefined;
function annuncia(testo: string) {
  const el = $('[data-annuncio]');
  if (!el) return;
  el.textContent = '';
  setTimeout(() => (el.textContent = testo), 30);
}

function aggiornaSommario() {
  sommario.classList.toggle('senza-percorso', !stato.percorso);
  if (!stato.percorso && sommario.classList.contains('aperto')) chiudiSommario(false);
  const p = preventivo();
  const righe = $('[data-sommario-righe]')!;
  const percorsoEl = $('[data-sommario-percorso]')!;
  righe.innerHTML = '';
  const valEl = $('[data-totale-valore]')!;
  const etiEl = $('[data-totale-etichetta]')!;
  const notaEl = $('[data-totale-nota]')!;
  const valutare = $('[data-totale-valutare]')!;
  const valutareLista = $('[data-totale-valutare-lista]')!;

  if (!p) {
    riepilogo = null;
    percorsoEl.textContent = 'Scegli riparazione o acquisto per iniziare.';
    etiEl.textContent = 'Stima';
    valEl.textContent = '—';
    notaEl.textContent = 'Comparirà qui man mano che compili.';
    valutare.hidden = true;
    $('[data-totale-etichetta-mobile]')!.textContent = 'Stima';
    $('[data-totale-valore-mobile]')!.textContent = '—';
    return;
  }
  riepilogo = creaRiepilogo(p, DATI.whatsapp);
  const r = riepilogo;

  if (p.percorso === 'riparazione') {
    percorsoEl.textContent = `Riparazione · ${p.apparecchio ? `${p.apparecchio} ${p.modello}` : 'apparecchio da scegliere'}`;
    const agg = (nome: string, det: string, sub: string) => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="r-nome"></span><span class="r-sub"></span><span class="r-det"></span>';
      li.querySelector('.r-nome')!.textContent = nome;
      li.querySelector('.r-det')!.textContent = det;
      li.querySelector('.r-sub')!.textContent = sub;
      righe.append(li);
    };
    if (p.sintomi.length || pulisci(p.descrizione)) agg('Problema', [p.sintomi.join(', '), pulisci(p.descrizione, 80)].filter(Boolean).join(' · '), '');
    r.calcolo.righe.forEach((x) => agg(x.descrizione, x.inclusa ? 'compreso in un altro intervento' : etichettaPrezzo(x.prezzo), etichettaSubtotale(x.subtotale)));
    if (r.calcolo.righe.length === 0 && p.apparecchio) agg('Diagnosi', 'Interventi da stabilire', 'Da valutare');
    if (p.foto) agg(`Foto: ${p.foto}`, 'da allegare in WhatsApp', '');
  } else {
    const n = r.calcolo.righe.reduce((s, x) => s + x.quantita, 0);
    percorsoEl.textContent = n ? `Acquisto · ${n} ${n === 1 ? 'pezzo' : 'pezzi'}` : 'Acquisto · nessun articolo';
    r.calcolo.righe.forEach((x) => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="r-nome"></span><span class="r-sub"></span><span class="r-det"></span>';
      li.querySelector('.r-nome')!.textContent = x.descrizione;
      li.querySelector('.r-det')!.textContent = `${x.quantita} × ${etichettaPrezzoBreve(x.prezzo).replace('Prezzo su richiesta', 'su richiesta')}`;
      li.querySelector('.r-sub')!.textContent =
        x.subtotale.tipo === 'fisso' || x.subtotale.tipo === 'intervallo' ? etichettaPrezzoBreve(x.subtotale) : etichettaSubtotale(x.subtotale);
      righe.append(li);
    });
  }

  const vecchio = valEl.textContent;
  etiEl.textContent = r.totale.etichetta;
  valEl.textContent = r.totale.valore;
  notaEl.textContent = r.totale.nota;
  $('[data-totale-etichetta-mobile]')!.textContent = r.totale.etichetta;
  $('[data-totale-valore-mobile]')!.textContent = r.totale.valore;
  if (vecchio !== r.totale.valore && !movimentoRidotto()) {
    valEl.classList.remove('cambia');
    void valEl.offsetWidth;
    valEl.classList.add('cambia');
  }
  const daValutare = r.calcolo.esito === 'parziale' ? r.calcolo.daValutare : [];
  valutare.hidden = daValutare.length === 0;
  valutareLista.innerHTML = '';
  daValutare.forEach((d) => {
    const li = document.createElement('li');
    li.textContent = d;
    valutareLista.append(li);
  });

  // Annuncio del totale, senza ripetizioni e con un piccolo ritardo per non disturbare la digitazione.
  const testo = `${r.totale.etichetta}: ${r.totale.valore}`;
  if (testo !== ultimoAnnuncio) {
    clearTimeout(timerAnnuncio);
    timerAnnuncio = window.setTimeout(() => {
      ultimoAnnuncio = testo;
      annuncia(testo);
    }, 700);
  }
  if (pannelloCorrente() === 'invio') disegnaInvio();
}

/* ---------- Pannello invio ---------- */
const btnWa = $<HTMLButtonElement>('[data-whatsapp]')!;
const waMotivo = $('[data-wa-motivo]')!;
const btnCondividi = $<HTMLButtonElement>('[data-condividi]')!;

function sezioneModifica(etichetta: string): number | null {
  const passi = passiCorrenti() as ReadonlyArray<{ id: string }>;
  const mappa: Record<string, string> = {
    Apparecchio: 'apparecchio',
    Problema: 'problema',
    'Interventi richiesti': 'problema',
    Foto: 'foto',
    Articoli: 'articoli',
    Note: 'articoli',
    'Da confermare': 'articoli',
  };
  const id = mappa[etichetta];
  const i = passi.findIndex((p) => p.id === id);
  return i >= 0 ? i : null;
}

function disegnaInvio() {
  const box = $('[data-riepilogo-finale]')!;
  box.innerHTML = '';
  if (!riepilogo) return;
  const dl = document.createElement('dl');
  dl.style.margin = '0';
  const voce = (et: string, val: string | Array<{ nome: string; dettaglio: string }>) => {
    const d = document.createElement('div');
    d.className = 'voce';
    const dt = document.createElement('dt');
    dt.textContent = et;
    const dd = document.createElement('dd');
    if (typeof val === 'string') dd.textContent = val;
    else {
      const ul = document.createElement('ul');
      ul.setAttribute('role', 'list');
      ul.className = 'voce__elenco';
      val.forEach((v) => {
        const li = document.createElement('li');
        const n = document.createElement('span');
        n.className = 'voce__nome';
        n.textContent = v.nome;
        const m = document.createElement('span');
        m.className = 'voce__det';
        m.textContent = v.dettaglio;
        li.append(n, m);
        ul.append(li);
      });
      dd.append(ul);
    }
    d.append(dt, dd);
    const i = sezioneModifica(et);
    if (i !== null) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'modifica';
      b.textContent = 'Modifica';
      b.setAttribute('aria-label', `Modifica: ${et}`);
      b.addEventListener('click', () => vaiA(i));
      dt.append(b);
    }
    dl.append(d);
  };
  if (riepilogo && stato.percorso === 'acquisto') {
    const elenco = riepilogo.calcolo.righe.map((x) => ({
      nome: x.descrizione,
      dettaglio:
        x.subtotale.tipo === 'da-valutare'
          ? `Qtà ${x.quantita} · ${etichettaPrezzo(x.prezzo)}`
          : `Qtà ${x.quantita} × ${etichettaPrezzo(x.prezzo)} · Subtotale ${etichettaSubtotale(x.subtotale)}`,
    }));
    voce('Articoli', elenco.length ? elenco : 'Nessun articolo');
  }
  riepilogo.sezioni.forEach((s) => voce(s.etichetta, s.valore));
  box.append(dl);

  const avvisoFoto = $('[data-avviso-foto]')!;
  avvisoFoto.hidden = foto.length === 0;
  $('[data-numero-foto]')!.textContent = foto.length === 1 ? 'la foto' : `le ${foto.length} foto`;

  // Stato del pulsante WhatsApp
  const problemi = riepilogo.blocchi.filter((b) => b !== 'WhatsApp non configurato');
  if (!DATI.whatsapp) {
    btnWa.setAttribute('aria-disabled', 'true');
    waMotivo.hidden = false;
    waMotivo.textContent = DATI.motivoWhatsApp;
  } else {
    btnWa.removeAttribute('aria-disabled');
    waMotivo.hidden = true;
  }
  errore('invio', problemi.length ? problemi.join(' ') : '');

  // Condivisione nativa delle foto, solo dove supportata
  const puoCondividere =
    foto.length > 0 && 'canShare' in navigator && navigator.canShare?.({ files: foto.map((f) => f.file) });
  btnCondividi.hidden = !puoCondividere;
  $('[data-condividi-nota]')!.hidden = !puoCondividere;
}

const nome = $<HTMLInputElement>('#nome')!;
nome.addEventListener('input', () => {
  stato.nome = nome.value;
  salvaStato();
  aggiornaSommario();
});

/* Conferma prima di aprire WhatsApp */
const dialogo = $<HTMLDialogElement>('[data-conferma]')!;
const linkApri = $<HTMLAnchorElement>('[data-conferma-apri]')!;
btnWa.addEventListener('click', () => {
  if (!riepilogo) return;
  if (!DATI.whatsapp || !riepilogo.url) {
    waMotivo.hidden = false;
    waMotivo.textContent = DATI.motivoWhatsApp;
    $<HTMLButtonElement>('[data-pdf]')?.focus();
    return;
  }
  const problemi = riepilogo.blocchi.filter((b) => b !== 'WhatsApp non configurato');
  if (problemi.length) {
    errore('invio', problemi.join(' '));
    return;
  }
  $('[data-conferma-testo]')!.textContent = riepilogo.messaggio;
  const cf = $('[data-conferma-foto]')!;
  cf.hidden = foto.length === 0;
  cf.querySelector('span')!.textContent = `Dopo aver aperto WhatsApp, allega ${foto.length === 1 ? 'la foto' : `le ${foto.length} foto`} con la graffetta o il pulsante +.`;
  linkApri.href = riepilogo.url;
  dialogo.showModal();
});
linkApri.addEventListener('click', () => {
  setTimeout(() => dialogo.close(), 300);
  notificaGlobale('WhatsApp aperto in una nuova scheda: controlla il testo e premi invio lì.');
});

/* Scarica il preventivo in PDF */
const btnPdf = $<HTMLButtonElement>('[data-pdf]')!;
btnPdf.addEventListener('click', async () => {
  if (!riepilogo || !stato.percorso || btnPdf.disabled) return;
  btnPdf.disabled = true;
  try {
    await scaricaPdf({ percorso: stato.percorso, nome: stato.nome.trim(), riepilogo, negozio: DATI.negozio });
    notificaGlobale('PDF scaricato: lo trovi nei download del dispositivo.');
  } catch {
    notificaGlobale('Non è stato possibile creare il PDF. Riprova o chiamaci.');
  } finally {
    btnPdf.disabled = false;
  }
});

/* Condivisione nativa delle foto */
btnCondividi.addEventListener('click', async () => {
  const files = foto.map((f) => f.file);
  if (!files.length || !navigator.canShare?.({ files })) return;
  try {
    await navigator.share({ files, title: 'Foto per BR Service', text: riepilogo?.testo ?? '' });
    notificaGlobale('Condivisione completata. Le foto restano selezionate qui finché la pagina è aperta.');
  } catch (e) {
    const annullata = e instanceof DOMException && e.name === 'AbortError';
    notificaGlobale(annullata ? 'Condivisione annullata. Le foto sono ancora qui.' : 'Condivisione non riuscita. Allega le foto direttamente in WhatsApp.');
  }
});

function notificaGlobale(t: string) {
  (window as unknown as { brNotifica?: (t: string) => void }).brNotifica?.(t);
}

/* ---------- Avanti / indietro / ricomincia ---------- */
btnAvanti.addEventListener('click', () => {
  if (!validaPasso()) return;
  const passi = passiCorrenti();
  if (stato.passo < passi.length - 1) {
    stato.passo++;
    salvaStato();
    mostra('avanti');
  }
});
btnIndietro.addEventListener('click', () => {
  pulisciErrori();
  if (stato.passo > 0) {
    stato.passo--;
    salvaStato();
    mostra('indietro');
  } else {
    stato.percorso = '';
    salvaStato();
    pannelli.forEach((p) => (p.hidden = p.dataset.pannello !== 'percorso'));
    $$<HTMLInputElement>('input[name="percorso"]').forEach((r) => (r.checked = false));
    nav.hidden = true;
    passaggi.hidden = true;
    $('[data-ricomincia]')!.hidden = true;
    $<HTMLElement>('#t-percorso')?.focus({ preventScroll: true });
    vaiInCima();
    aggiornaSommario();
  }
});
const dialogoElimina = $<HTMLDialogElement>('[data-elimina]')!;
$('[data-ricomincia]')!.addEventListener('click', () => {
  dialogoElimina.returnValue = '';
  dialogoElimina.showModal();
});
dialogoElimina.addEventListener('close', () => {
  if (dialogoElimina.returnValue !== 'elimina') return;
  foto.forEach((f) => URL.revokeObjectURL(f.url));
  foto = [];
  svuota();
  stato = statoVuoto();
  ripristinaCampi();
  pannelli.forEach((p) => (p.hidden = p.dataset.pannello !== 'percorso'));
  nav.hidden = true;
  passaggi.hidden = true;
  $('[data-ricomincia]')!.hidden = true;
  aggiornaSommario();
  $<HTMLElement>('#t-percorso')?.focus({ preventScroll: true });
  vaiInCima();
  notificaGlobale('Preventivo eliminato.');
});
modulo.addEventListener('submit', (e) => e.preventDefault());

/* ---------- Sommario mobile: foglio dal basso, si apre con un tocco o trascinandolo ---------- */
const apri = $<HTMLButtonElement>('[data-sommario-apri]')!;
const velo = $<HTMLElement>('[data-sommario-velo]');
const corpoSommario = $<HTMLElement>('[data-sommario-corpo]')!;
const mobile = window.matchMedia('(max-width: 63.99rem)');

function misuraBarra() {
  const h = apri.getBoundingClientRect().height;
  if (!h) return;
  sommario.style.setProperty('--barra-h', `${Math.ceil(h)}px`);
  document.documentElement.style.setProperty('--barra-sommario', `${Math.ceil(h)}px`);
}
function impostaSommario(aperto: boolean, rifocalizza = false) {
  sommario.classList.toggle('aperto', aperto);
  velo?.classList.toggle('visibile', aperto && mobile.matches);
  apri.setAttribute('aria-expanded', String(aperto));
  $('[data-sommario-apri-testo]')!.textContent = aperto ? 'Chiudi' : 'Dettagli';
  // Da chiuso il contenuto resta fuori schermo: fuori anche da tastiera e lettori di schermo.
  corpoSommario.inert = mobile.matches && !aperto;
  document.documentElement.classList.toggle('menu-aperto', aperto && mobile.matches);
  if (!aperto && rifocalizza) apri.focus();
}
function chiudiSommario(rifocalizza = true) {
  if (sommario.classList.contains('aperto')) impostaSommario(false, rifocalizza);
}
misuraBarra();
impostaSommario(false);
window.addEventListener('resize', misuraBarra);
mobile.addEventListener('change', () => impostaSommario(false));

let trascinato = false;
apri.addEventListener('click', () => {
  if (trascinato) {
    trascinato = false;
    return;
  }
  impostaSommario(!sommario.classList.contains('aperto'));
});
velo?.addEventListener('click', () => chiudiSommario(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') chiudiSommario();
});

// Trascinamento: il foglio segue il dito; al rilascio si apre o si chiude secondo direzione e velocità.
apri.addEventListener('pointerdown', (e) => {
  if (!mobile.matches || e.button !== 0) return;
  const inizioY = e.clientY;
  const eraAperto = sommario.classList.contains('aperto');
  const altezza = sommario.getBoundingClientRect().height;
  const chiuso = altezza - apri.getBoundingClientRect().height;
  const partenza = eraAperto ? 0 : chiuso;
  let ultimoY = inizioY;
  let ultimoT = e.timeStamp;
  let velocita = 0;
  let attivo = false;
  const muovi = (ev: PointerEvent) => {
    const dy = ev.clientY - inizioY;
    if (!attivo && Math.abs(dy) < 6) return;
    if (!attivo) {
      attivo = true;
      sommario.classList.add('trascina');
      apri.setPointerCapture(ev.pointerId);
    }
    const y = Math.min(chiuso, Math.max(0, partenza + dy));
    sommario.style.transform = `translate3d(0, ${y}px, 0)`;
    if (velo) {
      velo.classList.add('visibile');
      velo.style.opacity = String(1 - y / chiuso);
      velo.style.transition = 'none';
    }
    velocita = (ev.clientY - ultimoY) / Math.max(1, ev.timeStamp - ultimoT);
    ultimoY = ev.clientY;
    ultimoT = ev.timeStamp;
  };
  const fine = (ev: PointerEvent) => {
    apri.removeEventListener('pointermove', muovi);
    apri.removeEventListener('pointerup', fine);
    apri.removeEventListener('pointercancel', fine);
    if (!attivo) return;
    trascinato = true;
    const dy = ev.clientY - inizioY;
    sommario.classList.remove('trascina');
    sommario.style.transform = '';
    if (velo) {
      velo.style.opacity = '';
      velo.style.transition = '';
    }
    const apriLo = Math.abs(velocita) > 0.4 ? velocita < 0 : eraAperto ? dy < chiuso / 3 : -dy > chiuso / 3;
    impostaSommario(apriLo);
    // Il click che segue il rilascio non deve invertire la scelta
    setTimeout(() => (trascinato = false), 50);
  };
  apri.addEventListener('pointermove', muovi);
  apri.addEventListener('pointerup', fine);
  apri.addEventListener('pointercancel', fine);
});

/* ---------- Avvio ---------- */
function ripristinaCampi() {
  $$<HTMLInputElement>('input[name="percorso"]').forEach((r) => (r.checked = r.value === stato.percorso));
  $$<HTMLInputElement>('input[name="apparecchio"]').forEach((r) => (r.checked = r.value === stato.riparazione.apparecchio));
  descrizione.value = stato.riparazione.descrizione;
  note.value = stato.acquisto.note;
  nome.value = stato.nome;
  contaCaratteri('descrizione', descrizione);
  contaCaratteri('note', note);
  disegnaModelli();
  disegnaSintomi();
  disegnaInterventi();
  disegnaFoto();
  disegnaRighe();
  if (tipoFuoriPreselezionato) fuoriTipo.value = tipoFuoriPreselezionato;
  // Chi arriva cercando un ricambio o un accessorio trova già filtrata la linea giusta.
  if (tipoFuoriPreselezionato === 'ricambio') scegliLinea('ricambi');
  if (tipoFuoriPreselezionato === 'accessorio') scegliLinea('accessori');
}

leggiParametri();
salvaStato();
contenitore.hidden = false;
ripristinaCampi();
if (stato.percorso) mostra('nessuna', false);
aggiornaSommario();
// La pagina si apre sempre dall’inizio, anche se il preventivo era già avviato.
scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
