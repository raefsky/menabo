# Sviluppare Menabò

L'app pubblicata è `index.html` con accanto `sw.js`, `manifest.webmanifest`, le icone in `icone/` e i caratteri in `caratteri/`. `index.html` e `sw.js` non si modificano a mano: si montano dai sorgenti in `src/`.

## I sorgenti

| Percorso | Cosa contiene |
|---|---|
| `src/index.html` | La pagina, con i segnaposto `@@css@@`, `@@js@@` e `@@versione@@` |
| `src/css/app.css` | L'aspetto |
| `src/js/` | Il codice, un file per argomento, montato in ordine di nome dentro un'unica funzione |
| `src/sw.js` | Il service worker, con l'elenco dei file da conservare per lavorare senza rete |
| `src/versione.txt` | Il numero di versione |
| `caratteri/` | I caratteri inclusi, con le loro licenze in `caratteri/licenze/` |
| `icone/icona.svg` | L'icona dell'app; le PNG si ricavano da qui |
| `prototipi/` | Prove di aspetto, non fanno parte dell'app |

## Montare

```bash
node strumenti/monta.mjs
```

Per controllare che `index.html` e `sw.js` siano aggiornati senza riscriverli:

```bash
node strumenti/monta.mjs --verifica
```

Ogni volta che cambia un file dell'app cambia anche l'impronta in `sw.js`: così chi ha l'app installata riceve la versione nuova.

Dopo aver cambiato `icone/icona.svg`, per ridisegnare le PNG:

```bash
node strumenti/icone.mjs
```

Serve solo Node per montare. Per icone e prove servono Playwright e Chromium.

## Provare

```bash
node strumenti/prova-banco.mjs
```

La prova serve l'app su `127.0.0.1` e la apre in Chromium. Controlla caratteri, testo più grande, nomi dei comandi, scheda delle informazioni, manifesto e icone, funzionamento senza rete, movimento ridotto e contrasto. Blocca e segnala qualsiasi richiesta verso l'esterno. Con una cartella come argomento salva anche alcune fotografie della pagina.

Per aprire l'app a mano sul proprio computer:

```bash
node strumenti/servi.mjs
```

## Pubblicare

GitHub Pages pubblica la cartella principale del ramo `main`. Dopo aver montato e provato, `index.html` e `sw.js` vanno salvati nel repository insieme ai sorgenti.
