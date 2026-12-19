/** SERVIZI — contenuti della pagina /servizi/ e preselezione del preventivo. */

export interface Servizio {
  id: string;
  titolo: string;
  breve: string;
  intro: string;
  cosaPortare: string[];
  fotoUtili: string[];
  valutazione: string[];
  /** Parametri del link al preventivo: percorso e preselezione. */
  preventivo: { percorso: 'riparazione' | 'acquisto'; apparecchio?: 'folletto' | 'bimby'; tipo?: string };
  cta: string;
}

export const SERVIZI: Servizio[] = [
  {
    id: 'riparazioni',
    titolo: 'Riparazioni Folletto e Bimby',
    breve: 'Diagnosi e riparazione di apparecchi Vorwerk fuori garanzia.',
    intro:
      'Si spegne, perde potenza, fa rumore, la bilancia sbaglia? Porta il tuo Folletto o Bimby in negozio: lo controlliamo, ti diciamo cosa serve e quanto costa prima di intervenire.',
    cosaPortare: [
      'L’apparecchio, con il cavo di alimentazione.',
      'Gli accessori coinvolti nel guasto (battitappeto, boccale, lame…).',
      'Lo scontrino o la data d’acquisto, se l’apparecchio è recente.',
    ],
    fotoUtili: [
      'L’etichetta con il modello, sotto o dietro l’apparecchio.',
      'Il punto del guasto: cavo, attacco, guarnizione, display.',
      'Un breve video se il problema è un rumore o un’intermittenza.',
    ],
    valutazione: [
      'Ci descrivi il problema, anche via preventivo online.',
      'Facciamo la diagnosi e ti comunichiamo costo e tempi.',
      'Ripariamo solo dopo la tua conferma.',
    ],
    preventivo: { percorso: 'riparazione' },
    cta: 'Chiedi un preventivo di riparazione',
  },
  {
    id: 'manutenzione',
    titolo: 'Manutenzione e revisione',
    breve: 'Pulizia interna e controllo delle parti che si usurano.',
    intro:
      'Un Folletto che aspira meno o un Bimby che lavora da anni ogni giorno meritano un controllo. La revisione serve a ritrovare le prestazioni e a prevenire guasti più costosi.',
    cosaPortare: [
      'L’apparecchio pulito esternamente e con il sacchetto rimosso (Folletto).',
      'Gli accessori che usi più spesso.',
    ],
    fotoUtili: ['L’etichetta con il modello.', 'Filtri, spazzole o guarnizioni visibilmente consumati.'],
    valutazione: [
      'Controlliamo motore, cablaggi, filtri e guarnizioni.',
      'Ti segnaliamo le parti da sostituire, con il costo.',
      'Decidi tu cosa fare.',
    ],
    preventivo: { percorso: 'riparazione', tipo: 'revisione-completa' },
    cta: 'Richiedi una revisione',
  },
  {
    id: 'ricambi',
    titolo: 'Ricambi originali e compatibili',
    breve: 'Sacchetti, filtri, spazzole, lame, spatole e accessori.',
    intro:
      'Per Folletto e Bimby trovi in negozio sia ricambi originali sia alternative compatibili. Ti aiutiamo a scegliere il pezzo giusto per il tuo modello, senza tentativi.',
    cosaPortare: [
      'Il modello dell’apparecchio (es. VK150, TM5).',
      'Il pezzo vecchio o il suo codice, se lo hai.',
    ],
    fotoUtili: ['Il pezzo da sostituire, da più lati.', 'Il codice stampato sul pezzo o sulla confezione.'],
    valutazione: [
      'Verifichiamo la compatibilità con il tuo modello.',
      'Ti proponiamo originale o compatibile, con prezzo e disponibilità.',
      'Ritiri il pezzo in negozio.',
    ],
    preventivo: { percorso: 'acquisto', tipo: 'ricambio' },
    cta: 'Cerca un ricambio',
  },
  {
    id: 'vendita',
    titolo: 'Vendita di rigenerati e nuovi',
    breve: 'Folletto e Bimby rigenerati, consumabili nuovi.',
    intro:
      'Nel catalogo trovi i modelli Folletto e Bimby che trattiamo in versione rigenerata, insieme ai consumabili. Ti mostriamo l’apparecchio in negozio prima dell’acquisto.',
    cosaPortare: ['Il tuo vecchio apparecchio, se vuoi un confronto o una valutazione.'],
    fotoUtili: ['Nessuna foto necessaria: indica il modello che ti interessa.'],
    valutazione: [
      'Scegli i modelli nel catalogo o descrivi quello che cerchi.',
      'Ti confermiamo disponibilità, condizioni e prezzo.',
      'Vedi l’apparecchio e lo ritiri in negozio.',
    ],
    preventivo: { percorso: 'acquisto' },
    cta: 'Sfoglia il catalogo',
  },
];
