// Aprire una cartella: su Chrome ed Edge si sceglie la cartella intera,
// altrove si scelgono i file dalla finestra del sistema.
const sceltaFile = document.getElementById('scegli-file');
const invito = document.getElementById('invito');

async function apriCartella() {
  nascondiEtichetta();
  if (!('showDirectoryPicker' in window)) {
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
  let voci;
  try {
    voci = [];
    for await (const elemento of cartella.values()) {
      if (elemento.kind === 'file' && eImmagine(elemento.name)) {
        voci.push({ nome: elemento.name, prendi: () => elemento.getFile() });
      }
    }
  } catch {
    mostraInvito('Non riesco a leggere questa cartella. Forse è stata spostata, o non ho il permesso di aprirla.');
    return;
  }
  caricaVoci(voci, cartella.name);
}

sceltaFile.addEventListener('change', () => {
  const voci = [...sceltaFile.files]
    .filter((file) => eImmagine(file.name))
    .map((file) => ({ nome: file.name, prendi: async () => file }));
  if (sceltaFile.files.length) caricaVoci(voci, '');
});

function caricaVoci(voci, nomeCartella) {
  voci.sort((a, b) => confrontaNomi(a.nome, b.nome));
  if (!voci.length) {
    chiudiVisore();
    mostraInvito(nomeCartella
      ? `Nella cartella ${nomeCartella} non ci sono immagini.\nProva a sceglierne un'altra.`
      : 'Tra i file scelti non ci sono immagini.\nProva a sceglierne altri.');
    return;
  }
  apriVisore(voci, nomeCartella);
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
