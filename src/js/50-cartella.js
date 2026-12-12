// Aprire una cartella. Su Chrome ed Edge con la scelta della cartella vera e propria;
// su Safari e Firefox con la scelta di una cartella per "caricarla": i file non vanno
// da nessuna parte, ma il browser chiama il pulsante «Carica», e il banco lo spiega.
const sceltaFile = document.getElementById('scegli-file');
const invito = document.getElementById('invito');
const modoRidotto = !('showDirectoryPicker' in window);
// Ogni foto ricorda la sua cartella, per salvare le copie accanto a lei, e una chiave
// con cui i timbri la ritrovano. Nel modo ridotto la cartella non c'è: le copie vanno nei Download,
// e i timbri valgono finché la pagina resta aperta.
document.getElementById('nota-carica').hidden = !modoRidotto;

async function apriCartella() {
  nascondiEtichetta();
  if (modoRidotto) {
    sceltaFile.value = '';
    sceltaFile.click();
    return;
  }
  let cartella;
  try {
    cartella = await window.showDirectoryPicker({ id: 'menabo', mode: 'read' });
  } catch (errore) {
    if (errore && errore.name === 'AbortError') return; // finestra chiusa senza scegliere: niente da fare
    mostraInvito('Non riesco ad aprire questa cartella. Prova a sceglierne un\'altra.');
    return;
  }
  await leggiCartella(cartella);
}

// Legge le immagini di una cartella e le mette sul provino. Serve anche per le cartelle recenti.
async function leggiCartella(cartella) {
  let voci;
  try {
    const idCartella = await registraCartella(cartella);
    voci = [];
    for await (const elemento of cartella.values()) {
      if (elemento.kind === 'file' && eImmagine(elemento.name)) {
        voci.push({ nome: elemento.name, cartella, chiave: `${idCartella}/${elemento.name}`, prendi: () => elemento.getFile() });
      }
    }
  } catch {
    svuotaTavolo();
    mostraInvito(`Non riesco a leggere la cartella ${cartella.name}. Forse è stata spostata, o non ho il permesso di aprirla.`);
    return;
  }
  caricaVoci(voci, cartella.name);
}

sceltaFile.addEventListener('change', () => {
  const tutti = [...sceltaFile.files];
  if (!tutti.length) return; // finestra chiusa senza scegliere
  // Con una cartella, ogni file ha il suo percorso: "Cartella/foto.jpg", "Cartella/sotto/foto.jpg".
  // Come su Chrome ed Edge, si tengono solo i file che stanno direttamente nella cartella (decisione D13, provvisoria).
  const percorso = (file) => (file.webkitRelativePath || '').split('/');
  const nomeCartella = percorso(tutti[0]).length > 1 ? percorso(tutti[0])[0] : '';
  const voci = tutti
    .filter((file) => percorso(file).length <= 2 && eImmagine(file.name))
    .map((file) => ({ nome: file.name, cartella: null, chiave: `r/${nomeCartella}/${file.name}`, prendi: async () => file }));
  sceltaFile.value = '';
  caricaVoci(voci, nomeCartella);
});

function caricaVoci(voci, nomeCartella) {
  voci.sort((a, b) => confrontaNomi(a.nome, b.nome));
  if (!voci.length) {
    svuotaTavolo();
    mostraInvito(nomeCartella
      ? `Nella cartella ${nomeCartella} non ci sono immagini.\nProva a sceglierne un'altra.`
      : 'Tra i file scelti non ci sono immagini.\nProva a sceglierne altri.');
    return;
  }
  mostraProvino(voci, nomeCartella);
  ricordaVistaCartella(voci, nomeCartella);
}

function mostraInvito(frase) {
  invito.textContent = '';
  frase.split('\n').forEach((riga, i) => {
    if (i) invito.append(document.createElement('br'));
    invito.append(riga);
  });
}

document.getElementById('cmd-apri').addEventListener('click', apriCartella);
document.getElementById('cmd-apri-grande').addEventListener('click', apriCartella);
