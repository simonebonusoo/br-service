/** FAQ — solo risposte documentate (fonte indicata per la verifica interna). */
export interface Faq {
  domanda: string;
  risposta: string;
  fonte: string;
}

export const FAQ: Faq[] = [
  {
    domanda: 'Riparate anche apparecchi fuori garanzia?',
    risposta:
      'Sì. Il servizio di assistenza è pensato proprio per Folletto e Bimby non più in garanzia: diagnosi, riparazione e revisione.',
    fonte: 'Sito 2023, home: “assistenza tecnica di questi prodotti non più in garanzia”',
  },
  {
    domanda: 'Vendete ricambi originali o compatibili?',
    risposta:
      'Entrambi. Per sacchetti, filtri, spazzole, lame, spatole e altri accessori puoi scegliere tra l’originale e un’alternativa compatibile: ti aiutiamo a capire quale fa al caso tuo.',
    fonte: 'Sito 2023 (home, servizi, contatti) e video del negozio: “Ricambi originali e compatibili”',
  },
  {
    domanda: 'Posso comprare un Folletto o un Bimby rigenerato?',
    risposta:
      'Sì. Nel catalogo trovi i modelli che trattiamo. Disponibilità, condizioni e prezzo del singolo apparecchio te li conferma il negozio.',
    fonte: 'Sito 2023: “Vendita Bimby e Folletto nuovi o rigenerati”; catalogo nel video del negozio',
  },
  {
    domanda: 'Come conosco il costo di una riparazione?',
    risposta:
      'Il costo dipende dal guasto. Puoi descriverlo nel preventivo online, anche con foto: il negozio ti risponde con la valutazione e procede solo dopo la tua conferma.',
    fonte: 'Flusso del sito; nessun listino riparazioni pubblicato',
  },
  {
    domanda: 'Si può acquistare online?',
    risposta:
      'No, il sito non ha un pagamento online. Prepari la richiesta, il negozio ti conferma disponibilità e prezzo e concordi con noi pagamento e ritiro in Via Leone Tolstoj 72.',
    fonte: 'Scelta del progetto: nessun checkout',
  },
  {
    domanda: 'Dove trovo il modello del mio apparecchio?',
    risposta:
      'Sul Folletto la sigla (es. VK150) è sull’etichetta del corpo motore; sul Bimby è sull’etichetta sotto la base (es. TM5, TM6). Se non la trovi, scegli “Non lo so” nel preventivo e allega una foto.',
    fonte: 'Indicazione pratica; nessun dato del negozio coinvolto',
  },
];
