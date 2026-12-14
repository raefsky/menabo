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

Il montaggio si ferma se lo stesso nome compare in due file di `src/js/`: tutti i file stanno in un'unica funzione, e un nome doppio fermerebbe l'app.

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

Per la tappa 2, aprire una cartella e guardare:

```bash
node strumenti/prova-prima-foto.mjs
```

La finestra "Scegli cartella" del sistema non si può pilotare: la prova la sostituisce con una cartella vera nello spazio privato del browser (OPFS). Le immagini di prova sono generate da `strumenti/prova/genera.js`: colori pieni in ogni formato, un JPG con l'orientamento della fotocamera, una GIF animata, un file rovinato, un HEIC finto, file nascosti e un file che non è un'immagine. La prova controlla ordine dei nomi, frecce, Inizio e Fine, manine, schede per i file che non si aprono, comandi che si ritirano, memoria, e la scelta dei file senza cartella (come su Safari).

Nella prova della scelta dei file, i file si passano già in memoria: passati dal disco, Playwright perde quelli con gli accenti nel nome. È un limite dello strumento di prova, non dell'app.

Per le tappe 3 e 8, il provino, il cartellino, ingrandire e schermo intero:

```bash
node strumenti/prova-provino.mjs
```

Prepara nello spazio privato del browser una cartella di mille immagini, più una da 4000 × 3000 e una rovinata (ci vogliono una ventina di secondi). Controlla che il provino compaia subito, che nella pagina restino solo le strisce visibili, che i fotogrammi restino brevi mentre il provino scorre, la memoria, la tastiera sul provino, il passaggio tra tavolo e camera oscura, la rapidità delle frecce, il cartellino, il contafili, la rotella, il trascinamento, il doppio clic e lo schermo intero.

Le miniature si preparano in un lavoratore a parte (`createImageBitmap` e `OffscreenCanvas`), poche alla volta e partendo da quelle a metà della finestra. Si conservano come piccoli file WebP in memoria finché la cartella resta aperta.

Per la tappa 5, il modo ridotto di Safari e Firefox:

```bash
node strumenti/prova-ridotta.mjs
```

In Chromium toglie le funzioni che Safari e Firefox non hanno (la scelta della cartella vera e propria e, a richiesta, lavoratore, tela fuori schermo e schermo intero) e controlla che l'app se la cavi: scelta della cartella dalla finestra del sistema, sottocartelle e file nascosti ignorati, miniature, pizzico del trackpad, carte vuote, comandi che spariscono dove la funzione manca. Safari vero si prova a mano.

Passando una cartella dal disco, Playwright consegna vuoti i file con gli accenti nel nome: per questo questa prova usa nomi senza accenti. Gli accenti sono provati in `prova-prima-foto.mjs`, dove la cartella sta nello spazio privato del browser.

Per la tappa 6, ruotare e specchiare:

```bash
node strumenti/prova-ruotare.mjs
```

L'immagine di prova ha quattro quadrati di colore diverso. La prova tiene un suo modello degli angoli, indipendente dal codice dell'app, e a ogni passo lo confronta con i colori agli angoli del "dopo": quaranta passi a caso tra ruotare, specchiare, annullare e ripetere. Controlla anche scorciatoie, conferma prima di perdere le modifiche, frecce bloccate mentre si sistema, e che il file originale resti identico byte per byte.

Tappa 7, raddrizzare:

```
node strumenti/prova-raddrizzare.mjs
```

L'immagine di prova ha una linea nera orizzontale. La prova calcola per conto suo, per tentativi, la misura giusta del taglio a vari angoli, fino a 15 gradi in tutti e due i versi, e la confronta con quella dell'app. Controlla anche che gli angoli del "dopo" siano pieni, che la linea scenda dal lato giusto, l'avviso con la misura nuova, il righello con annullare e ripetere, lo specchio, il doppio clic, Esc, che le parti non si sovrappongano, e che il file originale resti identico.

Tappa 9, salvare:

```
node strumenti/prova-salvare.mjs
```

Salva copie in tutti i formati (JPG con le tre qualità, PNG, WebP, BMP) e le riapre per controllare misure e colori. Controlla che il peso previsto sia quello vero, che nelle copie non resti nessun metadato (la foto di prova ha un blocco EXIF e un commento), i nomi con il numero, i caratteri vietati, le GIF che escono in PNG, l'annullamento del salvataggio e la domanda prima di chiudere la pagina. Poi prova gli errori uno per uno, guastando apposta il browser: permesso negato, disco pieno, scrittura interrotta a metà, formato che il browser non sa scrivere, cartella sparita. In ogni caso l'originale resta identico, non resta nessun file a metà e la scheda dice cosa è successo. Infine il modo ridotto, dove la copia si scarica.

Tappa 10, i timbri:

```
node strumenti/prova-timbri.mjs
```

Crea, cambia e toglie i timbri; timbra con il clic e con i tasti da 1 a 9, sul provino e in camera oscura; ricarica la pagina e controlla che timbri e segni siano ancora lì. Salva una foto timbrata e controlla che la copia nasca nella cartella del timbro. Apre un timbro con foto da due cartelle, poi ne cancella una fuori da Menabò e controlla la scheda che lo dice; simula il permesso dimenticato dopo la chiusura del browser. Infine il modo ridotto, dove il timbro non ha cartella e i segni valgono finché la pagina resta aperta. Nessuna foto deve cambiare, byte per byte.

Tappa 11, i progetti:

```
node strumenti/prova-progetti.mjs
```

Crea, apre, cambia e toglie i progetti sul muro; mette le foto con il tasto P e trascinandole sul foglio, e controlla la puntina. Ricarica la pagina e controlla che progetti, foto e progetto aperto siano ancora lì. Apre un progetto con foto da due cartelle, ne cancella una fuori da Menabò e la toglie dal progetto. Riapre una cartella recente, e una che non c'è più. Infine il modo ridotto. Nessuna foto deve cambiare, byte per byte.

Tappa 12, i posti:

```
node strumenti/prova-posti.mjs
```

Apre il foglio grande con «Disponi»; crea, cambia e toglie i posti, con i loro errori. Trascina le foto nelle caselle, da una casella all'altra e di nuovo a lato, e controlla gli scambi. Ricarica la pagina e controlla che tutto sia dove era. Toglie una foto dal progetto e ne cancella una fuori da Menabò. Infine il modo ridotto. Nessuna foto deve cambiare, byte per byte.

Tappa 13, i ritocchi:

```
node strumenti/prova-ritocchi.mjs
```

Dimentica le cartelle recenti, una e tutte, e controlla che i progetti ritrovino ancora le loro foto. Prova «Cambia» sul foglio aperto, lo spostamento di una foto da un progetto all'altro, la × sui segni dei timbri sul provino e in camera oscura, e «Togli» nell'elenco dei timbri. Infine «Esci» e «Rientra». Ricarica la pagina dopo ogni passo. Nessuna foto deve cambiare, byte per byte.

Tappa 14, le squadrette:

```
node strumenti/prova-squadrette.mjs
```

Aggiunge le forme nella scheda di un timbro, con i loro errori. Sul banco trascina le squadre e il taglio, usa le frecce, annulla e ripete. Sceglie una forma, gira la foto, cambia forma. Salva la copia e controlla che abbia la misura della forma e la parte giusta della foto. Nessuna foto deve cambiare, byte per byte.

Tappa 15, le copie:

```
node strumenti/prova-copie.mjs
```

Salva copie con un timbro e senza, e ne toglie una con «Annulla il salvataggio». Controlla il segno «fatta», le linguette «Da sistemare» e «Copie fatte», e «Copie» sul portatimbri, anche dopo aver ricaricato la pagina. Prova una copia cancellata fuori da Menabò e il permesso dimenticato. Le foto originali non devono cambiare, byte per byte.

Tappa 16, le proposte:

```
node strumenti/prova-proposte.mjs
```

Una foto con un fondo uniforme e un soggetto pieno di dettagli in un angolo. Ogni proposta deve contenere il soggetto, con «Libera» e con una forma, anche girando la foto. Controlla che una proposta scelta sia un passo che si annulla, e le tre misure di «Al suo posto». La foto originale non deve cambiare, byte per byte.

Le immagini piccole (decisione D14):

```
node strumenti/prova-nitida.mjs
```

Una scacchiera di 16 × 16 pixel, un disegno di 200 × 100 e una foto di 320 × 240. Le prime due si ingrandiscono a scatti interi e restano nitide: sullo schermo, dentro la scacchiera, non deve esserci nessun grigio. La foto si adatta come prima.

La tastiera, i lettori di schermo, il contrasto e il movimento ridotto:

```
node strumenti/prova-accessibile.mjs
```

Fa tutto il percorso senza mouse: apre una cartella di foto chiare, sceglie una foto, la gira, la taglia e salva una copia. Controlla che il fuoco si veda sempre, anche quando l'app lo sposta da sola, e che il lettore di schermo senta quello che serve. Misura il contrasto delle scritte sui pixel veri dello schermo, anche sopra una foto chiara. Con il movimento ridotto non deve muoversi niente.

Tappa 18a, il tavolo luminoso:

```
node strumenti/prova-collage.mjs
```

Dieci foto disegnate dal codice, fra cui una copia sfocata, una quasi uguale a un'altra e una troppo buia. Entra dal provino e dal foglio di un progetto. Menabò deve scegliere le foto nitide e diverse, e lasciare fuori la sfocata, la buia e i doppioni finché ce ne sono altre. Controlla il numero automatico per ogni misura, «Più foto» e «Meno foto», le diapositive tenute fuori con un clic, la misura libera, Esc e il ritorno al tavolo. Le foto originali non devono cambiare, byte per byte.

Tappa 18b, i volti e la disposizione:

```
node strumenti/prova-composizione.mjs
```

Otto foto disegnate dal codice: tre con dei visi (uno, tre, uno vicino al bordo) e cinque senza. I volti devono trovarsi tutti, e nessuno nelle foto senza persone. Nessun volto deve essere tagliato, una parte importante piccola deve restare intera, e le foto devono coprire tutto il foglio, in tre misure. Mentre compone, la pagina non deve bloccarsi. Il modello dei volti deve arrivare solo da Menabò, restare nel browser e funzionare senza internet. Prova anche il movimento ridotto e un modello che non si scarica.

Il modello dei volti, YuNet, sta in `modelli/`. Viene da [opencv_zoo](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) (licenza MIT, in `modelli/licenze/yunet.txt`). Per rifarlo dal file originale serve Python con il pacchetto `onnx`:

```
python3 strumenti/converti-yunet.py face_detection_yunet_2023mar.onnx modelli/yunet-2023mar
```

Tappa 18c, le cuciture e la sfumatura:

```
node strumenti/prova-cuciture.mjs
```

Le stesse otto foto di `strumenti/visi.mjs`. Le cuciture devono vedersi mentre si fanno e non passare su un volto né sulla parte importante piccola. Devono passare dove le foto si somigliano più che sul taglio dritto. Nel collage finito i volti restano come sono, e dove due foto si incontrano il salto di colore è molto più piccolo che con le foto solo accostate. Prova anche il cambio di misura e l'uscita a metà, e il movimento ridotto.

Tappa 18d, un'altra disposizione e il salvataggio:

```
node strumenti/prova-salva-collage.mjs
```

Le stesse otto foto. «Un'altra disposizione» deve dare ogni volta una disposizione nuova. Il collage si salva alla misura piena nella sottocartella «Menabò», con il nome proposto, ed è lo stesso visto sullo schermo. Un secondo collage non copre il primo, e «Lascia stare» a metà non lascia file. Con un progetto che ha foto da due cartelle, la scheda propone quella che ne ha date di più e si può cambiare. Menabò deve ricordare il collage tra le copie.

Tappa 18e, togliere una foto dal collage:

```
node strumenti/prova-togliere.mjs
```

«Togli» deve comparire solo al passaggio del mouse. La foto tolta esce e il collage si rifà con una foto in meno, senza sostituirla. «Rimettila» deve riportare le stesse foto di prima. Con due foto sole «togli» non c'è.

L'aggiornamento:

```
node strumenti/prova-aggiornamento.mjs
```

Un server che tiene i file nella memoria del browser per 10 minuti, come GitHub Pages, serve prima una versione vecchia e poi quella attuale. Alla seconda apertura deve vedersi la nuova.

Per aprire l'app a mano sul proprio computer:

```bash
node strumenti/servi.mjs
```

## Pubblicare

GitHub Pages pubblica la cartella principale del ramo `main`. Dopo aver montato e provato, `index.html` e `sw.js` vanno salvati nel repository insieme ai sorgenti.
