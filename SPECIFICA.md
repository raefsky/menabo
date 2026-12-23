# Menabò: specifica

Versione di lavoro, dicembre 2026. Questo documento descrive cosa sarà Menabò prima di scriverne il codice. Cambia solo con decisioni prese insieme.

## 1. Cos'è

Menabò è un visualizzatore di immagini da usare nel browser e da installare come un'app. Apri una cartella e vedi subito la prima foto, grande. Passi alle altre con le frecce. Quando serve, la sistemi: la ruoti, la raddrizzi, la salvi in un altro formato. L'originale resta com'era, sempre.

Il nome viene dal menabò delle redazioni: il foglio su cui l'impaginatore disponeva foto e titoli prima della stampa. L'aspetto è quello della camera oscura di un rotocalco degli anni '50.

**L'idea da cui parte** (nata l'11 dicembre 2026). Le immagini non sono file in una cartella: sono pezzi che aspettano il loro posto. Apri la cartella dove sono le immagini, scegli quelle che ti servono e dai a ciascuna un indirizzo, come il timbro che in redazione si metteva sul retro della stampa: «Blog», «Podcast», «Fumetto». Il timbro dice dove andrà l'immagine. Quando è pronta, tagliata e sistemata, finisce nella cartella del suo destino. Tutto questo deve essere gradevole da fare, non solo funzionare.

Menabò è fatto per una persona che usa le immagini per fumetti e disegni, grafica, blog, copertine di podcast e di musica. Non vuole essere un programma di fotoritocco, né competere con le app famose.

## 2. Scelte fatte

- **App web installabile**, pubblicata su GitHub Pages. Si apre da un indirizzo e si può installare sul computer come un'app. Funziona anche senza internet.
- **Le immagini non lasciano mai il computer.** Nessun server, nessun account, nessun invio di dati.
- **Browser:** Chrome ed Edge sono i principali, perché permettono di aprire cartelle intere e di salvare accanto all'originale. Safari funziona in modo ridotto. Sistemi: Mac e Windows.
- **Formati:** JPG, PNG, WebP e BMP in lettura e scrittura. GIF solo in lettura: le copie di una GIF escono in PNG (decisione D10, presa l'11 dicembre 2026). HEIC solo in lettura e solo dove il browser lo sa aprire da solo, cioè su Safari; altrove una scheda lo dice in parole semplici (decisione D2, presa l'11 dicembre 2026). Niente TIFF e niente RAW.
- **Mondo grafico:** la camera oscura di una redazione di rotocalchi anni '50 (vedi sezione 5).
- **Nome:** Menabò.
- **Specchiare** (decisione D16, presa l'11 dicembre 2026): un solo attrezzo, "Specchia", che scambia destra e sinistra; per capovolgere dall'alto in basso si specchia e si ruota due volte.
- **Raddrizzare** (decisione D9, presa l'11 dicembre 2026): la foto si taglia da sola per togliere gli angoli vuoti, tenendo le sue proporzioni; un avviso dice la misura nuova.
- **Dove nasce la copia** (decisione D4, presa l'11 dicembre 2026): in una sottocartella «Menabò» dentro la cartella della foto, creata al primo salvataggio. Menabò propone un nome pronto, per esempio `copertina menabò.jpg`, e prima di salvare lo si può cambiare. Se il nome c'è già, non si sovrascrive mai: si aggiunge un numero.
- **Qualità di JPG e WebP** (decisione D7, presa l'11 dicembre 2026): tre scelte, «Leggera», «Buona» e «Massima», con «Buona» già scelta. Accanto, il peso previsto del file.
- **Annullare un salvataggio** (decisione D5, presa l'11 dicembre 2026): subito dopo il salvataggio il messaggio offre «Annulla il salvataggio», che toglie la copia appena creata, dopo una conferma. Vale solo per le copie fatte in quella sessione: un file che Menabò non ha creato non si cancella mai.
- **Metadati nella copia** (decisione D3, presa l'11 dicembre 2026): la copia non porta nessun metadato, né data di scatto, né fotocamera, né posizione, né altro. La massima riservatezza possibile. L'originale non cambia. L'app lo dice una volta, in parole semplici.
- **Conferme** (decisione D11, presa l'11 dicembre 2026): solo dove si può perdere qualcosa. Prima di lasciare una foto con modifiche non salvate, prima di ricaricare o chiudere la pagina con modifiche non salvate, prima di togliere una copia appena salvata. Salvare non chiede conferma, ma alla fine c'è sempre un messaggio con nome e cartella.
- **Aspetto: due stanze** (decisione D19, presa l'11 dicembre 2026, guardando il prototipo `prototipi/aspetto.html`): il tavolo, di carta chiara, con il muro dei progetti, il provino segnato a matita rossa e i timbri; la camera oscura, buia con la luce rossa, con le squadrette, «Al suo posto» e gli attrezzi come oggetti sul bancone.
- **Aprire una cartella** (decisione D20, presa l'11 dicembre 2026): si vede il provino sul tavolo, con tutte le foto piccole. Un doppio clic porta una foto grande in camera oscura, dove si scorre con le frecce. Prima si sceglie, poi si sistema.
- **Licenza** (decisione D1, presa il 13 dicembre 2026): PolyForm Noncommercial 1.0.0, nel file `LICENSE.md`. Il nome «Menabò» e il logo restano dell'autore: chi modifica l'app e la ridistribuisce usa un altro nome e un altro logo. Lo dicono il README e la scheda «Informazioni».
- **Ordine delle foto** (decisione D12, presa il 13 dicembre 2026): per nome, con i numeri in ordine naturale. Nessun ordine per data, per ora.
- **Sottocartelle** (decisione D13, presa il 13 dicembre 2026): aprendo una cartella si vedono solo le immagini che stanno lì, non quelle delle cartelle interne.
- **Immagini piccole** (decisione D14, presa il 13 dicembre 2026): si ingrandiscono fino a riempire la finestra. Quelle molto piccole, fino a 256 pixel di lato, si ingrandiscono a scatti interi (2, 3, 4 volte…) e restano nitide.
- **Arrivati in fondo** (decisione D15, presa il 13 dicembre 2026): all'ultima foto la freccia destra non fa nulla e la manina destra si ritira. Non si ricomincia dalla prima.
- **Icona dell'app** (scelta il 13 dicembre 2026, tra tre proposte): una striscia di pellicola nel buio, con il fotogramma della M cerchiato a matita rossa, come nel provino. Il file è `icone/icona.svg`; è il logo riservato dalla licenza.
- **Collage** (decisioni da D36 a D42, prese il 13 dicembre 2026): le foto vengono da un progetto, da una cartella o da una periferica; si compone in un ambiente dedicato; Menabò sceglie da 5 a 9 foto, mai più di 12; molte misure pronte e una libera; i volti li trova un'intelligenza artificiale leggera che lavora sul computer; niente griglie per ora; il collage si salva nella cartella da dove vengono le foto. L'aspetto del tavolo luminoso è stato approvato con il prototipo; la regola per le foto da più cartelle è approvata.
- **La prima versione** (decisa il 23 dicembre 2026): con il piano a tappe finito, collage compreso, Menabò diventa la versione 1.0.0 ed è la prima release pubblicata su GitHub. Prima di pubblicarla, tutte le 22 prove sono passate due volte di fila.
- **Caratteri** (decisione D8, presa l'11 dicembre 2026): Bodoni Moda per i titoli, Oswald per i comandi, Libre Franklin per le frasi. Tutti con licenza SIL Open Font License 1.1 e inclusi nell'app.

## 3. Principi

Questi principi vengono dal modo di lavorare di chi userà l'app. Ogni scelta futura si misura su di loro.

1. **Subito la foto.** Apri una cartella e la prima immagine compare grande, senza altri passaggi. Le frecce portano alla successiva e alla precedente.
2. **Mentre guardi, solo la foto.** Nessun pannello fisso intorno. Le informazioni sul file compaiono discrete quando passi il mouse, e spariscono quando lo togli.
3. **L'originale non si tocca.** Ogni modifica si salva come file nuovo. Nessun salvataggio può cancellare o sovrascrivere qualcosa.
4. **Sapere sempre dov'è il file.** Dopo ogni salvataggio, un messaggio chiaro dice il nome del file nuovo e la cartella in cui si trova.
5. **Si può sempre tornare indietro.** Ogni modifica si annulla. Prima delle azioni importanti, una conferma in parole semplici.
6. **Una foto alla volta, con il prima e il dopo.** Quando sistemi un'immagine, vedi l'originale e il risultato affiancati.
7. **Pochi comandi, tutti icone.** Icone belle da guardare, disegnate come attrezzi del mestiere. Al passaggio del mouse compare il nome, in parole semplici. Niente file di pulsanti, niente parole tecniche.
8. **Si impara provando.** Nessun manuale necessario. Quello che si può fare si vede; quello che non si può fare non c'è, oppure dice perché.
9. **Testo più grande con un clic.** Un comando sempre a portata ingrandisce tutte le scritte dell'app.
10. **Caldo, non freddo.** L'app deve avere carattere. Il buio della camera oscura è accogliente, non tetro.
11. **La foto si vede per quello che è.** Il mondo grafico non deve alterare i colori dell'immagine: intorno alla foto i toni sono neutri, la luce rossa resta ai bordi e nei comandi.
12. **Per tutti.** Tutto si fa anche con la sola tastiera, e chi la usa vede sempre dove si trova. Chi usa un lettore di schermo sente il nome della foto, dove si trova e che cosa è appena successo. Le scritte si leggono bene: il contrasto è almeno 4,5 a 1. Chi chiede al sistema meno movimento non vede animazioni.

## 4. Le parti dell'app

L'app ha quattro parti, costruite in quest'ordine: Guardare, Sistemare, Ritrovare e, come tappa a sé, Collage.

### 4.1 Guardare

- **Aprire.** Un solo comando apre una cartella. Le immagini compaiono sul tavolo, nel provino, in ordine di nome, con i numeri in ordine naturale (foto 2 prima di foto 10). I file che non sono immagini vengono ignorati senza avvisi.
- **Il provino.** Sul tavolo, le foto della cartella stanno su un foglio di pellicola nera, piccole e numerate, come un provino a contatto. Le frecce spostano la scelta; un doppio clic o Invio porta la foto in camera oscura (D20).
- **La foto grande.** In camera oscura occupa tutto lo spazio, adattata alla finestra. Le immagini molto piccole si ingrandiscono a scatti interi e restano nitide (D14). Si può ingrandire e spostare; un comando la riporta adattata.
- **Le frecce.** Destra e sinistra passano da una foto all'altra. Inizio e Fine portano alla prima e all'ultima. Esc riporta al tavolo, o esce dallo schermo intero.
- **Il cartellino.** Al passaggio del mouse sulla foto compare un cartellino con nome, formato, misure in pixel, peso del file e data. Niente di più, salvo richiesta.
- **Schermo intero.** Un comando mostra solo la foto, su fondo scuro neutro.
- **GIF animate.** Si guardano in movimento.
- **File che non si aprono.** Se un'immagine è rovinata o in un formato non previsto, al suo posto compare una scheda che lo dice con una frase semplice. La navigazione continua.

### 4.2 Sistemare

Una foto alla volta. Le modifiche previste sono quelle che servono davvero:

- **Ruotare** di un quarto di giro, a destra o a sinistra, e **specchiare** (decisione D16).
- **Raddrizzare** di pochi gradi, per un orizzonte storto o un foglio scansionato di sbieco. Una griglia sottile aiuta a vedere le linee dritte. I bordi vuoti che si creano ruotando vengono tagliati via, e la foto tiene le sue proporzioni (decisione D9).
- **Cambiare formato**, per esempio da PNG a JPG o da WebP a PNG. Per JPG e WebP si sceglie la qualità con tre parole semplici al posto dei numeri (vedi decisione D7).
- **Prima e dopo.** Mentre sistemi, l'originale e il risultato stanno affiancati.
- **Annullare e ripetere**, passo per passo, finché non chiudi la foto.
- **Salvare una copia.** Il file nuovo nasce nella sottocartella «Menabò», con un nome pronto che si può cambiare e che non coincide mai con un file esistente (decisione D4). Poi un messaggio dice nome e cartella.

Cosa succede quando qualcosa va storto nel salvataggio:

- se manca il permesso di scrivere nella cartella, l'app lo chiede in parole semplici e, se non arriva, propone di scegliere un'altra cartella;
- se il disco è pieno o la scrittura si interrompe, non resta nessun file a metà, e un messaggio lo dice;
- se la cartella non esiste più, l'app lo dice e propone di scegliere dove salvare;
- in ogni caso l'originale resta intatto, e le modifiche fatte non si perdono finché la foto è aperta.

Il browser, scrivendo JPG e WebP, aggiunge da solo un profilo colore. Menabò lo toglie, insieme a qualsiasi altro blocco di dati, così la copia porta solo i pixel (decisione D3). Su Safari e Firefox la copia si scarica nella cartella dei Download: lì Menabò non può toglierla, e il messaggio non offre di farlo.

### 4.3 Timbri e destini (proposta, decisione D17)

Il modo di lavorare è questo: prima si sceglie e si timbra, poi si sistema e si manda a destinazione.

- **Progetti.** Come in Pando, si lavora per progetti, e se ne crea uno nuovo quando serve: «Episodio 12», «Fumetto, capitolo 3», «Articolo sul mare». Sul tavolo ogni progetto è un foglio di menabò appeso al muro, con i suoi posti disegnati a matita. Dentro un progetto si mettono le foto scelte, anche da cartelle diverse. Il progetto dice *per cosa* si lavora.

- **Un timbro per ogni destino.** Il timbro dice *dove va* ogni immagine. «Blog», «Podcast», «Fumetto»: i timbri sono gli stessi per tutti i progetti, e ognuno si prepara una volta sola, con il suo nome e la sua cartella sul computer. Più avanti potrà avere anche le sue forme e il suo formato (vedi 4.4).
- **Timbrare.** Mentre guardi le foto, ne timbri una con un gesto. Una foto può avere più timbri, se serve a più destini. Il timbro si vede sulla miniatura del filo, come un segno sul retro della stampa.
- **Aprire un timbro.** Ritrovi tutte le foto con quel timbro, di tutti i progetti. Progetti e timbri insieme prendono il posto delle «buste». I file restano al loro posto: il timbro ricorda solo dove sono.
- **Mandare a destinazione.** Quando salvi una foto timbrata, la copia nasce nella cartella del suo destino. Senza timbro, nasce nella sottocartella «Menabò» (decisione D4).
- **Ritrovare le copie.** Menabò ricorda ogni copia che salva. Sul provino una foto con una copia porta il segno «fatta»; aprendo un timbro si passa da «Da sistemare» a «Copie fatte»; «Copie», sul portatimbri, le mostra tutte (decisione D34).
- **Cartelle recenti.** Le ultime cartelle aperte restano pronte da riaprire con un clic.

Timbri e cartelle recenti si conservano solo nel browser di quel computer. Su Safari il browser non permette di scrivere nelle cartelle dei destini: lì le copie finiscono nei Download, e i timbri valgono solo finché la pagina è aperta.

### 4.4 Le squadrette e le forme (proposta, decisione D18)

Decidere cosa tagliare è la parte più scomoda del lavoro. In redazione si usavano due squadrette di cartone a L, appoggiate sulla stampa.

- **Le squadrette.** Si spostano due angoli di cartone sulla foto; quello che resta fuori si scurisce. Niente maniglie e niente numeri.
- **Le forme del destino.** Ogni timbro può avere le sue forme: la copertina quadrata del podcast, la testata larga del blog. Le squadrette prendono già la forma giusta, e la copia esce alla misura giusta.
- **Proposte di taglio.** Per una forma, Menabò mette sul tavolo tre o quattro tagli possibili, calcolati dal contrasto e dai dettagli della foto, senza servizi esterni. Sono un aiuto: si sceglie e si rifinisce.
- **Al suo posto.** La foto tagliata si vede alla grandezza in cui la vedrà chi la guarda, per esempio piccola come una copertina sul telefono.

### 4.5 Collage (tappa 18, decisioni da D36 a D42)

Il desiderio forte: da una serie di foto, un'unica immagine dove le parti importanti di ciascuna stanno insieme e si fondono, senza bordi netti. Menabò fa quasi tutto da solo; a chi guarda resta il piacere di vederlo comporre e l'ultima parola.

**Il modello (detto il 12 dicembre 2026).** Il comportamento deve essere molto vicino a quello di Microsoft AutoCollage: Menabò sceglie le foto migliori della serie, trova le parti importanti di ciascuna e le fonde in un'unica immagine, senza bordi netti. Piace in particolare il modo in cui il collage si compone sotto gli occhi mentre si aspetta. Il metodo si scrive da zero, partendo dalle idee pubblicate dai ricercatori; non si copiano l'aspetto, il codice o il nome del programma.

**Come si entra (18a).** Dal tavolo, quando il provino mostra almeno due foto, con il comando «Fai un collage» (le forbici e la colla): entrano le foto del provino, che sia una cartella, una periferica aperta come cartella, un timbro o un progetto. Dal muro, con «Collage» sul foglio aperto di un progetto. Una serie di più di 100 foto si guarda a campione: 100 foto prese da tutta la serie, e la nota lo dice. Si esce con «torna al tavolo» o con Esc, e il tavolo è come prima.

**Come lavora, passo per passo.** Le idee vengono dalla ricerca pubblicata sui collage automatici; il codice è nostro.

1. **Scegliere le foto.** Tra le foto della serie Menabò tiene le migliori: quelle con più dettagli, non mosse, e diverse tra loro. Di due foto quasi uguali tiene la più nitida. Il numero di foto da tenere si può cambiare.
2. **Trovare la parte importante.** Per ogni foto cerca la zona che conta: i volti (D40), i dettagli e i colori che si staccano dal fondo, come nelle proposte di taglio.
3. **Disporre.** Sistema le foto sul foglio in modo che le parti importanti si vedano tutte e il foglio sia coperto. Le foto possono sovrapporsi, ma solo nelle parti che contano meno. Prova molte disposizioni e tiene la migliore.
4. **Cucire.** Nelle zone dove due foto si sovrappongono sceglie, pixel per pixel, quale mostrare. Le cuciture passano dove le due foto si somigliano, lontano dalle parti importanti.
5. **Fondere.** Lungo le cuciture le foto sfumano l'una nell'altra, a più scale: i colori di fondo si mescolano piano, i dettagli restano netti.

**Comporre sotto gli occhi.** Mentre lavora, Menabò lo fa vedere sul foglio: le foto scelte arrivano una alla volta, si spostano fino al loro posto, poi i bordi si ammorbidiscono e il collage prende forma. Prima si vede un'anteprima piccola, che si affina. I calcoli lunghi girano in disparte, così la pagina non si blocca. Con il movimento ridotto le foto compaiono già al loro posto.

**Dopo.** Il collage si guarda grande. Si può chiedere un'altra disposizione, togliere una foto che non piace, cambiare il numero delle foto o la misura. Poi si salva come una copia, con le stesse regole di sicurezza di ogni salvataggio. L'originale di ogni foto non cambia.

**Come dispone (18b).** Il foglio si taglia in caselle, come si taglia un foglio di carta. A ogni casella va una foto, ingrandita quanto basta per coprirla, con la parte importante nel mezzo; se la parte importante è piccola la foto si avvicina un poco. Menabò prova 400 disposizioni e tiene quella che non taglia i volti, non taglia le parti importanti e dà a ogni foto una casella della sua forma. Le foto arrivano volando dalle diapositive; i volti si segnano con un riquadro tratteggiato rosso, le parti importanti con un cerchio. Per ora le foto sono solo accostate: le cuciture arrivano con la 18c.

**Come cuce e sfuma (18c).** Dove due foto si sovrappongono, Menabò cerca una cucitura: una linea che va da un capo all'altro della striscia comune e passa dove le due foto si somigliano di più, sempre fuori dai volti e dalle parti importanti. Le cuciture si vedono un momento a matita sul foglio. Poi le foto si sfumano l'una nell'altra lungo le cuciture: i colori larghi si mescolano in una fascia ampia, i dettagli fini in una fascia stretta, così non resta né un gradino né un alone di doppia immagine. Prima arriva un collage leggero fatto con le miniature, poi lo stesso rifatto con le foto vere, alla misura dello schermo. La misura finale piena si calcola quando si salva (18d).

**Un'altra disposizione e il salvataggio (18d).** «Un'altra disposizione» rifà il collage con le stesse foto, disposte in un altro modo: ogni volta una disposizione nuova, finché ce ne sono di buone. Le foto si tolgono e si rimettono con un clic sulle diapositive, come dalla 18a, oppure direttamente sul collage (18e): al passaggio del mouse su una foto compare «togli»; la foto esce e il collage si rifà con una foto in meno, senza metterne un'altra al suo posto. Nel cartellino resta «Rimettila». Con due foto sole non si toglie più niente. «Salva il collage» apre una scheda con il nome, la cartella, il formato (JPG, PNG o WebP) e la qualità. Il nome proposto è «collage» e il nome del progetto o della cartella. Il collage nasce nella sottocartella «Menabò» della cartella da dove vengono le foto; se vengono da più cartelle, la scheda propone quella che ne ha date di più, lo dice, e si può cambiare (D42). Il collage si rifà alla misura piena, con le stesse cuciture viste sullo schermo e i dettagli presi dalle foto vere; la scheda dice a che punto è. «Lascia stare» a metà non lascia nessun file. Un nome già usato non si copre: si aggiunge un numero. Menabò ricorda il collage tra le copie, con l'elenco delle foto da cui nasce.

**Limiti da sapere.** I volti li trova un piccolo modello che lavora sul computer (D40): li trova quasi tutti, non tutti. Una parte importante molto grande, come un prato fiorito o una città che occupa tutta la foto, in una casella di forma diversa può perdere un orlo. La fusione alla misura finale è il calcolo più pesante: con foto grandi può chiedere qualche secondo. Dove si incontrano due foto molto diverse, come il mare e una città, la sfumatura lascia un passaggio morbido e largo di colore: è voluto, al posto di un taglio netto.

### 4.6 Comandi sempre presenti

Pochi e piccoli, nell'angolo, visibili quando si avvicina il mouse:

- aprire una cartella;
- testo più grande;
- schermo intero;
- informazioni sull'app e licenze.

### 4.7 Tastiera

Frecce per scorrere, Inizio e Fine, Esc per uscire, più e meno per ingrandire, zero per adattare. Ctrl o Cmd con Z per annullare. Le scorciatoie compaiono nel nome dei comandi al passaggio del mouse.

## 5. Mondo grafico

La redazione di un rotocalco anni '50, in due stanze (D19). Il tavolo è chiaro come la carta, con segni a matita e disegni a mano: lì si sceglie. La camera oscura è buia, con la lampada rossa: lì si guarda e si sistema una foto alla volta.

- **Colori.** Sul tavolo: carta avorio, grafite per le scritte, rosso della matita grassa per i segni. In camera oscura: nero fumo e grigio antracite per il fondo. Rosso della lampada di sicurezza per gli accenti e per ciò che è attivo. Avorio della carta fotografica per le scritte. Un tocco di seppia e di ottone per le cornici e gli attrezzi.
- **La foto al centro, neutra.** Intorno all'immagine il fondo è grigio scuro neutro, senza riflessi rossi, perché i colori si giudichino bene (principio 11).
- **Il provino.** Le miniature stanno su un foglio di pellicola nera con le perforazioni e i numeri dei fotogrammi in arancio. Quella scelta è cerchiata a matita rossa.
- **Icone come attrezzi.** Ogni comando è un attrezzo del mestiere, disegnato apposta. Alcune idee:
  - aprire una cartella: il cassetto dello schedario;
  - ingrandire: il contafili, la lente dei tipografi;
  - ruotare: una squadra che gira;
  - raddrizzare: la livella;
  - cambiare formato: la taglierina da tavolo;
  - salvare una copia: un timbro "Si stampi";
  - annullare: la gomma;
  - prima e dopo: il provino a contatto;
  - testo più grande: una lettera di piombo grande e una piccola;
  - timbri: un timbro di gomma con il manico di legno;
  - collage: forbici e barattolo di colla.
- **Caratteri d'epoca.** Per i titoli un carattere con contrasti forti tra pieni e filetti, come nelle testate dei rotocalchi. Per i nomi dei comandi un bastoncino stretto, come le didascalie. Tutti con licenza libera e inclusi nell'app, senza scaricarli da internet. La scelta è Bodoni Moda, Oswald e Libre Franklin (vedi le scelte fatte).
- **Il retino.** I puntini del retino tipografico compaiono come trama leggera: nelle ombre dei pannelli, nei passaggi da una vista all'altra, nell'attesa mentre un'immagine si carica.
- **Movimento.** Poco e morbido: le stampe che oscillano appena quando le sfiori, la luce rossa che si accende quando un comando si attiva. Chi preferisce meno movimento lo indica nel sistema, e l'app lo rispetta.
- **Leggibilità.** Il contrasto tra scritte e fondo resta alto. Il rosso non porta mai da solo un'informazione importante.

Tutto è disegnato da zero. Non si imitano riviste vere, né il loro nome né la loro grafica, né l'aspetto di altre app.

## 6. Tecnologia

Questa sezione è per chi sviluppa.

- **Linguaggi.** HTML, CSS e JavaScript, senza framework. Nessun servizio esterno.
- **Installabile e senza rete.** Manifesto dell'app e service worker: dopo la prima apertura tutto funziona offline.
- **Cartelle e salvataggio su Chrome ed Edge.** Con la File System Access API: `showDirectoryPicker` per aprire, permesso di scrittura chiesto solo al primo salvataggio, `createWritable` per scrivere. La scrittura avviene su un file temporaneo e diventa definitiva solo alla chiusura: se si interrompe, non resta un file a metà. Prima di scrivere si controlla che il nome sia libero.
- **Memoria delle cartelle e dei timbri.** In IndexedDB, che può conservare i riferimenti alle cartelle. Al ritorno il browser chiede di nuovo il permesso con un clic.
- **Modo ridotto (Safari e Firefox).** Si sceglie una cartella dalla finestra del sistema (`<input webkitdirectory>`); si tengono solo i file che stanno direttamente lì, come su Chrome ed Edge. Il browser chiama il pulsante «Carica»: il banco spiega che le immagini restano sul computer. Il pizzico del trackpad di Safari arriva come gesto e ingrandisce. Senza lavoratore o tela fuori schermo, il filo mostra carte vuote. Senza schermo intero, il comando non c'è. Più avanti: il salvataggio diventa uno scaricamento con il nome proposto, e il messaggio dice che il file è nella cartella degli scaricamenti; niente cartelle recenti; timbri solo per la sessione.
- **Lettura delle immagini.** JPG, PNG, WebP, GIF e BMP li legge il browser. L'orientamento scritto dalle fotocamere viene rispettato. HEIC si prova ad aprire come le altre: Safari ci riesce da solo, Chrome ed Edge no, e allora compare la scheda (decisione D2). Nessuna libreria aggiunta.
- **Scrittura delle immagini.** JPG, PNG e WebP con `canvas.toBlob` (su Safari la scrittura WebP va verificata). BMP con un piccolo codificatore scritto apposta. Niente scrittura GIF: una GIF sistemata si salva in PNG (decisione D10).
- **Miniature.** Create in un worker, una alla volta, solo per quelle visibili sul filo, e tenute in memoria finché la cartella resta aperta. Una cartella con mille immagini deve restare fluida.
- **Organizzazione.** Sorgenti in `src/`, divisi per argomento. Un piccolo script in Node monta la versione pubblicata. Nessuna dipendenza da installare per montare.
- **Prove.** Playwright con Chromium. Le prove aprono una cartella di immagini generate apposta, una per formato e una per ogni caso difficile (nome con accenti e spazi, file rovinato, file che non è un'immagine, immagine enorme, GIF animata, foto con orientamento da fotocamera). Per il salvataggio si usa lo spazio privato del browser (OPFS) al posto delle finestre di sistema, e si simulano gli errori: permesso negato, nome già esistente, scrittura interrotta, cartella sparita.
- **Pubblicazione.** GitHub Pages dal ramo `main`.

## 7. Cosa resta fuori

- TIFF, RAW e la scrittura in HEIC.
- HEIC su Chrome, Edge e Firefox (decisione D2).
- Ritocco: luci, colori, filtri, pennelli, ritaglio libero, testo sulle immagini.
- Modifiche a molte immagini insieme. Una foto alla volta.
- Spostare, rinominare o cancellare i file originali.
- Account, cloud, condivisione, sincronizzazione tra computer.
- Telefoni e tablet come uso previsto. L'app si apre anche lì, ma non è pensata per loro.
- Firefox come browser principale: funziona in modo ridotto, come Safari.
- Lettura e modifica dei metadati (vedi decisione D3).

## 8. Decisioni aperte

Ogni decisione ha una proposta e una raccomandazione. Nessuna è presa finché non arriva il via libera. Le decisioni prese restano qui con la data, e compaiono anche tra le scelte fatte.

**D1. Licenza.** Decisa il 13 dicembre 2026: PolyForm Noncommercial 1.0.0, con il nome "Menabò" e il logo riservati all'autore. Le uniche cose incluse da altri sono i tre caratteri, con licenza SIL Open Font License 1.1: è compatibile, e i loro testi sono nell'app. Ora è tra le scelte fatte.

**D2. HEIC su Chrome ed Edge.** Decisa l'11 dicembre 2026: nessun lettore aggiunto. HEIC lo usa soprattutto l'iPhone, e per fumetti, disegni, grafica, blog e copertine conta poco. Le foto HEIC si aprono dove il browser sa farlo da solo, cioè su Safari; altrove compare una scheda che lo dice. La tappa 4 è tolta dal piano. Ora è tra le scelte fatte.

**D3. Metadati nella copia.** Decisa l'11 dicembre 2026: la copia non porta nessun metadato (data di scatto, fotocamera, posizione, programmi usati, commenti, profili nascosti). Si vuole la massima riservatezza possibile. Le prove controllano che nelle copie non resti nulla di tutto questo. L'originale non cambia. L'app lo dice una volta, in parole semplici.

**D4. Dove nasce la copia e come si chiama.** Decisa l'11 dicembre 2026: le copie nascono in una sottocartella «Menabò» dentro la cartella della foto. Il nome è pronto, per esempio `copertina menabò.jpg`, ma prima di salvare si può cambiare. Se un file con quel nome esiste già, si aggiunge un numero: `copertina menabò 2.jpg`.

**D5. Annullare un salvataggio.** Decisa l'11 dicembre 2026: subito dopo il salvataggio il messaggio offre «Annulla», che toglie la copia appena creata, dopo una conferma. Vale solo per le copie fatte in quella sessione: un file che Menabò non ha creato non si cancella mai.

**D6. Aiuto a ritrovare.** *Superata in parte dalla proposta D17: le buste diventano timbri.* Proposta di prima: cartelle recenti e buste nella tappa Ritrovare, ricerca per nome nella stessa tappa o subito dopo. *Raccomando* di partire da cartelle recenti e buste, e di aggiungere la ricerca solo se servono davvero. Da decidere anche se una copia salvata entra da sola nella busta da cui proveniva l'originale: *raccomando* di sì.

**D7. Qualità di JPG e WebP.** Decisa l'11 dicembre 2026: tre scelte, «Leggera», «Buona» e «Massima», con «Buona» già scelta. Accanto, il peso previsto del file. Nessun cursore con i numeri.

**D8. Caratteri.** Decisa l'11 dicembre 2026, dopo il confronto in `prototipi/caratteri.html`: abbinamento A, cioè Bodoni Moda, Oswald e Libre Franklin. Ora è tra le scelte fatte.

**D9. Bordi dopo il raddrizzamento.** Decisa l'11 dicembre 2026: opzione A. L'immagine si taglia da sola per togliere gli angoli vuoti, e un avviso dice la misura nuova. Ora è tra le scelte fatte.

**D10. Salvare in GIF.** Decisa l'11 dicembre 2026: Menabò apre e mostra le GIF, ferme e animate, ma non salva in GIF. Se si sistema una GIF, la copia esce in PNG, che tiene tutti i colori e la trasparenza. Le GIF animate si guardano ma non si modificano.

**D11. Conferme.** Decisa l'11 dicembre 2026: si chiede conferma prima di lasciare una foto con modifiche non salvate, prima di ricaricare o chiudere la pagina con modifiche non salvate, e prima di togliere una copia appena salvata (D5). Salvare una copia non chiede conferma, perché non distrugge nulla, ma mostra sempre il messaggio finale con nome e cartella. Le conferme per i timbri si decideranno con la loro tappa.

**D12. Ordine delle immagini.** Decisa il 13 dicembre 2026: per nome, con i numeri in ordine naturale. L'ordine per data si aggiungerà solo se serve. Ora è tra le scelte fatte.

**D13. Sottocartelle.** Decisa il 13 dicembre 2026: opzione A. Si vedono solo le immagini che stanno direttamente nella cartella aperta. Ora è tra le scelte fatte.

**D14. Immagini più piccole della finestra.** Decisa il 13 dicembre 2026: opzione A, con l'eccezione. Le immagini si ingrandiscono fino a riempire la finestra; quelle fino a 256 pixel di lato si ingrandiscono a scatti interi e restano nitide. Ora è tra le scelte fatte.

**D15. Arrivati in fondo.** Decisa il 13 dicembre 2026: opzione A. All'ultima foto la freccia destra non fa nulla. Ora è tra le scelte fatte.

**D16. Capovolgere.** Decisa l'11 dicembre 2026: un solo attrezzo, "Specchia", che scambia destra e sinistra. Il capovolgimento dall'alto in basso si ottiene specchiando e ruotando due volte. Ora è tra le scelte fatte.

Nota sulla D11: la conferma prima di lasciare una foto c'è dalla tappa 6; quella prima di ricaricare o chiudere la pagina è nata provando la tappa 7.

**D17. Progetti, timbri e destini.** Proposta: le buste diventano progetti e timbri, come descritto in 4.3. Progetti e destini sono separati (condiviso l'11 dicembre 2026). Ogni timbro ha nome e cartella; le foto timbrate si ritrovano aprendo il timbro e, salvate, finiscono nella cartella del destino. Prende il posto della D6 per buste e cartelle recenti; la ricerca per nome resta da decidere più avanti. *Raccomando* questa soluzione, perché segue il modo di lavorare di chi userà l'app. Nata l'11 dicembre 2026, l'idea è condivisa; i dettagli si decidono con la sua tappa. Il 12 dicembre 2026 la tappa è stata divisa in due: prima i timbri, poi i progetti.

**D21. Il gesto del timbro.** Decisa il 12 dicembre 2026: i timbri stanno in fila su un portatimbri, sul tavolo e in camera oscura, ognuno con il suo nome. Un clic su un timbro timbra la foto scelta: sul provino quella cerchiata, in camera oscura quella che si guarda. I tasti da 1 a 9 timbrano con il primo timbro, il secondo, e così via. Un clic sullo stesso timbro su una foto già timbrata toglie il segno. Sul provino il segno si vede piccolo nell'angolo del fotogramma, come sul retro di una stampa.

**D22. Creare e sistemare i timbri.** Decisa il 12 dicembre 2026: in fondo al portatimbri c'è sempre un posto vuoto, «Nuovo timbro». Facendo clic si apre una scheda: si scrive il nome e si sceglie la cartella delle copie, e lì il browser chiede una volta il permesso di scriverci. Nome e cartella si cambiano con un clic sul timbro tenendo premuto ⌥ (Alt altrove), oppure dalla voce «Sistema i timbri». Togliere un timbro chiede conferma e toglie solo i segni sulle foto, mai un file. Su Safari non si sceglie la cartella: le copie vanno nei Download.

**D23. Aprire un timbro.** Decisa il 12 dicembre 2026: un doppio clic su un timbro mostra sul tavolo il provino di tutte le foto con quel timbro, anche da cartelle diverse; si guardano e si sistemano come sempre. Se il browser ha dimenticato il permesso su una cartella, il provino lo dice con una frase e un pulsante, uno per cartella. Una foto spostata, rinominata o cancellata fuori da Menabò lascia una scheda che lo dice, da cui si può togliere il timbro; nessun file viene toccato. Un comando riporta al provino della cartella aperta prima.

**D24. Cosa contiene un progetto.** Decisa il 12 dicembre 2026 (opzione B): un progetto è un foglio di menabò appeso al muro del tavolo. Ci si mettono le foto scelte, anche da cartelle diverse. Sul foglio si disegnano a matita dei posti con un nome, per esempio «Copertina», «Apertura», «Galleria», e ogni foto si porta al suo posto. Un posto vuoto resta disegnato a matita, così si vede cosa manca. Le foto scelte ma non ancora sistemate aspettano a lato del foglio. Si costruisce in due tappe: prima i fogli con le foto scelte, poi i posti.

**D25. Mettere una foto in un progetto.** Decisa il 12 dicembre 2026: in alto sul tavolo c'è il muro, una fila di fogli appesi, uno per progetto, con il nome; in fondo un foglio bianco, «Nuovo progetto». Un clic su un foglio lo stacca dal muro e lo appoggia sul tavolo: è il progetto aperto, uno solo alla volta. Una foto si mette nel progetto trascinando il fotogramma sul foglio, oppure con il tasto P sulla foto scelta, anche in camera oscura; il tasto P di nuovo la toglie. Una foto del progetto aperto ha una puntina nell'angolo del fotogramma. Un doppio clic sul foglio mostra sul provino tutte le sue foto.

**D26. Quante foto in un posto.** Decisa il 12 dicembre 2026 (opzione B): quando si crea un posto si sceglie quante foto contiene, per esempio una per «Copertina» e sei per «Galleria». Ogni foto ha la sua casella; le caselle vuote restano disegnate a matita, così si vede quante ne mancano.

**D27. Dove si dispongono le foto.** Decisa il 12 dicembre 2026: sul foglio del progetto aperto c'è «Disponi». Un clic e il foglio si allarga sul tavolo, al posto del provino. Al centro il foglio con i posti a matita, ciascuno con il nome e le sue caselle; a lato una colonna con le foto del progetto che aspettano un posto. In fondo al foglio un riquadro tratteggiato, «Nuovo posto»: si scrivono il nome e quante foto contiene. Una foto si trascina dalla colonna in una casella, da una casella all'altra, o di nuovo nella colonna. «Torna al provino» richiude il foglio.

**D28. Dimenticare le cartelle recenti.** Decisa il 12 dicembre 2026: accanto a ogni cartella recente c'è una piccola ×, e sotto l'elenco «Dimentica tutte». Sparisce solo il ricordo: le cartelle, le foto, i timbri e i progetti restano.

**D29. Uscire da Menabò.** Proposta il 12 dicembre 2026 dopo la richiesta di uscire senza chiudere la pagina: in alto, tra i comandi del tavolo, c'è «Esci». Chiude la cartella, il foglio grande e il progetto aperto, e mostra una pagina di riposo con il nome Menabò e un solo pulsante, «Rientra». Progetti, timbri e posti restano salvati.

**D30. Comandi visibili per progetti e timbri.** Decisa il 12 dicembre 2026: i comandi nascosti dietro ⌥ e clic restano, ma si vedono anche. Sul foglio aperto, accanto a «Disponi», c'è «Cambia», che apre la scheda del progetto (nome, «Togli il progetto»). Su ogni segno di timbro, passando con il mouse, compare una × che toglie il timbro dalla foto, sul provino e in camera oscura. In «Sistema i timbri» ogni timbro ha «Apri», «Cambia» e «Togli».

**D31. Spostare una foto da un progetto all'altro.** Decisa il 12 dicembre 2026: dal foglio grande si trascina una foto su un altro foglio del muro, e la foto passa a quel progetto: esce dal primo, e dal suo posto, ed entra nel secondo. Dal provino invece la foto si aggiunge soltanto, perché una foto può servire a più progetti.

**D32. Le squadrette.** Decisa il 13 dicembre 2026: sul banco di lavoro c'è l'attrezzo «Squadrette», accanto a ruotare e raddrizzare. Due squadre di cartone a L stanno su due angoli opposti della foto: trascinandone una il taglio cambia, trascinando dentro il taglio lo si sposta; fuori la foto si scurisce. Le frecce spostano il taglio, con il tasto delle maiuscole lo allargano o lo stringono. Si annulla come le altre modifiche; l'originale non cambia.

**D33. Le forme dei timbri.** Decisa il 13 dicembre 2026: nella scheda di un timbro si aggiungono una o più forme, con un nome e una misura in pixel, per esempio «Copertina, 1400 × 1400». Sul banco, sotto la foto, c'è una fila di forme: «Libera» e quelle dei timbri della foto. Scelta una forma, le squadrette ne tengono le proporzioni e la copia esce a quella misura. Le proposte di taglio e «Al suo posto» vengono nella tappa dopo.

**D34. Ritrovare le copie.** Decisa il 13 dicembre 2026, dopo la richiesta di un posto che raccolga le copie: Menabò ricorda ogni copia che salva, con la cartella, la foto da cui viene, il timbro, la forma e il giorno. Il file resta dove è nato. Sul provino e in camera oscura una foto con una copia porta il segno «fatta», a matita rossa. Aprendo un timbro ci sono due linguette: «Da sistemare», le foto con quel timbro senza ancora una copia per lui, e «Copie fatte», le sue copie dalla più recente. Sul portatimbri, accanto a «Sistema i timbri», c'è «Copie», con tutte le copie, anche quelle senza timbro. Una copia cancellata o spostata fuori da Menabò lascia una scheda da cui farla dimenticare, senza toccare nessun file. Le copie salvate prima di questa decisione non si ricordano. Le copie non si timbrano e non entrano nei progetti: timbri e progetti sono delle foto originali.

**D35. Proposte di taglio e «Al suo posto».** Decisa il 13 dicembre 2026: con le squadrette aperte, nella fila delle forme ci sono due pulsanti in più. «Proposte» mette sotto la foto tre o quattro tagli piccoli, uno accanto all'altro, con le proporzioni della forma scelta (con «Libera», quelle della foto). Menabò li calcola sul computer, senza servizi esterni: cerca le parti con più dettagli e con i colori che si staccano dal resto, e preferisce i tagli che non passano a metà di quello che conta. Un clic su una proposta la dà alle squadrette, ed è un passo che si annulla. «Al suo posto» mostra la foto tagliata in tre grandezze: alla sua misura vera (ridotta se non sta nello schermo, e lo dice), in una pagina web e nell'elenco di un telefono. Si chiude con Esc o con un clic fuori.

**D36. Da dove vengono le foto del collage.** Decisa il 13 dicembre 2026: da un progetto, da una cartella del computer o da una periferica, per esempio una scheda della macchina fotografica o una chiavetta. Una periferica si apre come una cartella qualsiasi. Il telefono si può usare solo se il computer lo mostra come un disco: l'iPhone di solito no, e le sue foto vanno prima copiate in una cartella.

**D37. Dove si compone.** Decisa il 13 dicembre 2026: in un ambiente dedicato, con un aspetto suo e accattivante. Proposta per l'aspetto: il **tavolo luminoso**, la terza stanza della redazione, quella dove si guardavano le diapositive in controluce. Un piano di vetro che si accende di luce calda; le foto della serie, come diapositive nei loro telaietti, stanno in fila sul bordo; al centro il collage si compone sotto gli occhi. Si entra dal tavolo e se ne esce tornando al tavolo. L'aspetto si prova prima con un prototipo, come è stato per le due stanze. Il prototipo (`prototipi/tavolo-luminoso.html`) è stato approvato il 13 dicembre 2026.

**D38. Quante foto.** Decisa il 13 dicembre 2026: Menabò ne propone da solo un numero adatto alla misura, di solito tra 5 e 9, mai più di 12. «Più foto» e «Meno foto» lo cambiano. Ogni foto della serie si può tenere fuori, o rimettere, con un clic.

**D39. La misura.** Decisa il 13 dicembre 2026: molte misure pronte, divise per uso, più una misura libera. Per lo schermo: la misura dello schermo che si sta usando, 1920 × 1080 e 3840 × 2160. Per stampare, a 300 punti per pollice: 10 × 15, 13 × 18, 20 × 30, A4 e A3, in orizzontale o in verticale. Per il web: quadrata 2000 × 2000, orizzontale 2400 × 1350, verticale 1600 × 2000. Poi le forme dei timbri, e «Libera», dove si scrivono larghezza e altezza. Si parte dalla misura dello schermo.

**D40. I volti.** Decisa il 13 dicembre 2026: un'intelligenza artificiale leggera, che lavora tutta sul computer, senza inviare niente. È un piccolo modello libero, già addestrato a trovare i volti, con una licenza compatibile; il suo nome e la sua licenza stanno nella scheda «Informazioni», come per i caratteri. Si scarica solo la prima volta che si fa un collage, poi resta nell'app e funziona anche senza internet. Il collage non taglia mai un volto, e lo tiene lontano dalle cuciture. Quale modello usare si decide provandone due o tre, misurando peso, velocità e quanti volti trovano.

Scelto il 13 dicembre 2026, dopo la prova: **YuNet** (licenza MIT), con un piccolo motore scritto per Menabò. Pesa circa 0,2 MB e trova anche i volti piccoli e lontani. BlazeFace di Google, con il suo programma, pesava circa 15 MB e nei gruppi trovava un volto su sedici; YuNet con il programma ufficiale pesava altrettanto. Il motore di Menabò dà gli stessi numeri del programma ufficiale. Il modello sta nella cartella `modelli/` dell'app e si scarica dallo stesso indirizzo dell'app, mai da altri siti.

**D41. Griglie pronte.** Decisa il 13 dicembre 2026: per ora solo il collage fuso. Le griglie si aggiungono dopo.

**D42. Dove si salva il collage.** Decisa il 13 dicembre 2026: nella cartella da dove vengono le foto, come le altre copie, nella sua sottocartella «Menabò» (D4). Per i casi misti, approvato il 13 dicembre 2026: se le foto vengono da più cartelle, come in un progetto, si salva nella cartella che ne ha date di più; la scheda del salvataggio lo dice e si può cambiare. Il nome proposto è «collage» seguito dal nome del progetto o della cartella, per esempio `collage episodio uno.jpg`. Menabò lo ricorda tra le copie (D34), con l'elenco delle foto da cui nasce.


**D18. Le squadrette e le forme.** Proposta: il taglio come in 4.4, in una tappa dopo i timbri. *Raccomando* di cominciare dalle squadrette e dalle forme dei timbri, e di aggiungere le proposte di taglio subito dopo.

**D19. Un aspetto più gradevole e più suo.** Decisa l'11 dicembre 2026, guardando il prototipo: due stanze, ognuna con la sua luce. Il tavolo, chiaro come la carta, con segni a matita e disegni a mano, dove si scelgono le foto, si appendono i progetti e si timbra. La camera oscura, buia, dove si guarda e si sistema una foto, con gli attrezzi come oggetti.

**D20. Cosa si vede aprendo una cartella.** Decisa l'11 dicembre 2026: il provino sul tavolo (opzione A), non la prima foto grande. Un doppio clic, o Invio, porta la foto in camera oscura; Esc riporta al tavolo.

## 9. Piano a tappe

Ogni tappa è piccola, ha un suo ramo e una sua pull request. A fine tappa si dice cosa è stato verificato e cosa no, e si aspetta il via libera.

| Tappa | Cosa si fa | Cosa si verifica |
|---|---|---|
| 0. Specifica | Questo documento e le regole per Claude. | Che la specifica descriva l'app voluta. Le decisioni aperte vengono discusse. |
| 1. Il banco | Pagina vuota con il mondo grafico di base: fondo, luce rossa, caratteri, retino, comando "testo più grande". Installabile e senza rete. Prima prova automatica. | Si apre da GitHub Pages; si installa su Chrome ed Edge; funziona senza rete; il testo si ingrandisce e resta grande alla riapertura. Prototipo dei caratteri per D8 (decisa: abbinamento A). |
| 2. La prima foto | Aprire una cartella, vedere la prima foto grande, frecce, Inizio e Fine. JPG, PNG, WebP, GIF, BMP. | Cartella di prova con tutti i formati, nomi con accenti e spazi, ordine naturale, file rovinato, file non immagine, cartella vuota, foto con orientamento da fotocamera, GIF animata. |
| 3. Il filo | Miniature sul filo con le mollette, il cartellino delle informazioni, ingrandire, adattare, schermo intero. | Cartella con mille immagini: l'app resta fluida e la memoria non esplode. Il cartellino compare e sparisce. Tastiera completa. |
| 4. HEIC | Tolta: per la decisione D2 non serve un lettore di HEIC. | La scheda delle foto HEIC dice che su questo browser non si aprono (verificato nella tappa 2). |
| 5. Safari | Modo ridotto per Safari (e Firefox). | Aprire più file, scorrere, messaggi giusti dove una funzione manca. Prova a mano su Safari, perché le prove automatiche usano Chromium. |
| 6. Ruotare | Rotazione di un quarto di giro, capovolgere, prima e dopo affiancati, annullare e ripetere. | Il risultato è corretto in tutte le combinazioni; annulla riporta esattamente all'inizio; l'originale non cambia. |
| 7. Raddrizzare | Raddrizzamento di pochi gradi con griglia e taglio dei bordi (D9). | Misure del risultato corrette; nessun angolo vuoto; prima e dopo coerenti. |
| 8. Le due stanze | Quello che già funziona, con l'aspetto nuovo (D19). Aprendo una cartella si vede il provino sul tavolo; un doppio clic porta la foto in camera oscura, dove si scorre con le frecce e si sistema (D20). | Il provino resta fluido con mille immagini; tastiera completa sul provino e in camera oscura; tutto quello che funzionava prima funziona ancora; le prove precedenti passano, aggiornate al nuovo percorso. |
| 9. Salvare | Cambio di formato, qualità (D7), salvataggio della copia (D4), messaggio con nome e cartella, annulla del salvataggio (D5), conferme (D11). | Tutti i formati in scrittura. Errori provati uno per uno: permesso negato, nome già esistente, scrittura interrotta, cartella sparita, disco pieno simulato. In ogni caso: originale intatto, nessun file a metà, messaggio chiaro. |
| 10. I timbri | Timbri con nome e cartella, timbrare dal provino e dalla camera oscura, aprire un timbro, salvataggio nella cartella del destino (D17). | I timbri sopravvivono alla chiusura del browser; un file spostato o cancellato fuori da Menabò viene segnalato, senza errori; nessun file viene mai toccato. |
| 11. I progetti | Il muro dei progetti, crearne di nuovi, metterci le foto scelte, aprire un progetto, cartelle recenti (D17, D24). | I progetti sopravvivono alla chiusura del browser; una foto può stare in più progetti; nessun file viene mai toccato. |
| 12. I posti | I posti disegnati a matita sul foglio, portare ogni foto al suo posto, le foto che aspettano a lato (D24). | I posti sopravvivono alla chiusura del browser; un posto vuoto si vede; nessun file viene mai toccato. |
| 13. Ritocchi | Dimenticare le cartelle recenti, «Esci», comandi visibili per progetti e timbri, spostare una foto da un progetto all'altro (D28–D31). | Ogni comando nuovo ha la sua prova, anche dopo aver ricaricato la pagina; nessun file viene mai toccato. |
| 14. Squadrette | Taglio con le squadrette e forme dei timbri (D18, D32, D33). | Misure del taglio corrette; la copia esce alla misura della forma; l'originale non cambia. |
| 15. Copie | Menabò ricorda le copie: il segno «fatta», le linguette di un timbro, «Copie» (D34). | Le copie si ritrovano dopo aver ricaricato la pagina; annullare il salvataggio le fa dimenticare; le foto originali non cambiano. |
| 16. Proposte | Proposte di taglio e la foto «Al suo posto» (D18, D35). | Le proposte stanno dentro la foto e rispettano la forma; nessun servizio esterno. |
| 17. Rifinitura | Icone definitive, movimento, accessibilità, finestra delle informazioni e licenze, README. | Prova completa del percorso: aprire, guardare, timbrare, sistemare, salvare. Contrasto delle scritte. Movimento ridotto rispettato. |
| 18. Collage | Prima il prototipo del tavolo luminoso (D37). Poi quattro parti. 18a: il tavolo luminoso, da dove vengono le foto, la scelta delle foto e la misura. 18b: i volti e la parte importante di ogni foto, e la disposizione, che si vede comporre. 18c: cuciture e fusione, prima in anteprima e poi alla misura finale. 18d: un'altra disposizione, togliere e rimettere foto, salvare. | Con foto generate: le foto tenute sono le più nitide e diverse; nessuna parte importante resta coperta; le cuciture passano lontano dalle parti importanti; la pagina non si blocca mentre compone; il collage salvato è una copia nuova e gli originali non cambiano, byte per byte. |

Ogni tappa, prima di chiudersi, fa passare anche tutte le prove delle tappe precedenti.
