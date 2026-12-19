# BR Service — istruzioni per Claude

Sito statico Astro in `sito/`. Dati modificabili in `sito/src/data/` (vedi `sito/docs/MANUTENZIONE.md`).

## Pubblicazione (deploy automatico)

- Repository: https://github.com/simonebonusoo/br-service (**pubblico**).
- Vercel: progetto `brservicenardo`, team `br-service1` — https://vercel.com/br-service1/brservicenardo
- Production Branch `main`, Root Directory `sito`, framework Astro, `npm ci`, `npm run build`, output `dist`
  (comandi anche in `sito/vercel.json`).
- Ogni push su `main` genera da solo il deployment di produzione: nessun caricamento manuale.

Per ogni modifica che l'utente ha autorizzato a pubblicare, in quest'ordine:

1. In `sito/`: `npx astro check`, `npm run build` (include `verifica-build`), `npx vitest run`, `npx playwright test`. Tutto deve passare.
2. Controlla con `git status` / `git diff --cached` che nel commit non entrino file esclusi (vedi sotto).
3. Commit e `git push origin main`. Mai `--force`.
4. Verifica il deployment su Vercel (stato *Ready*, commit giusto) e apri il sito pubblico
   (https://brservicenardo.vercel.app e il dominio) per controllare che la modifica sia online.
5. Riferisci l'esito: se il deployment fallisce, leggi il log di build e correggi prima di chiudere.

Senza un'autorizzazione esplicita a pubblicare: lavora in locale, niente commit né push.

## Cosa non va mai nel repository

Il `.gitignore` alla radice ammette solo `sito/`, `README.md`, `CLAUDE.md`, `.gitignore`. Restano locali:
`archivio-2023/`, `materiali-locali/`, `LEGGIMI.txt`, `SHA256.txt`, `index.html` della radice, `.claude/`,
la documentazione interna in `sito/docs/` (tranne `MANUTENZIONE.md`), credenziali e file `.env`.

## Limiti

- Non toccare domini (`brservicenardo.it`, `www.brservicenardo.it`), DNS, Aruba, Keliweb, fatturazione.
- Non eliminare né ricreare il progetto Vercel; nessun piano a pagamento o prova Pro.
- Non inventare prezzi, recensioni, garanzie o disponibilità: i dati vengono dal titolare.
- WhatsApp resta disattivato finché il numero non è confermato per iscritto.
