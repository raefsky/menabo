// Salvare una copia. L'originale non si tocca mai: la copia è un file nuovo,
// nella sottocartella «Menabò» accanto alla foto, con un nome che non coincide mai
// con un file che c'è già. La copia non porta metadati: nasce da un disegno nuovo.
const schedaSalva = document.getElementById('scheda-salva');
const salvaNome = document.getElementById('salva-nome');
const salvaEstensione = document.getElementById('salva-estensione');
const salvaQualita = document.getElementById('salva-qualita');
const salvaAiuto = document.getElementById('salva-aiuto-formato');
const salvaPeso = document.getElementById('salva-peso');
const salvaDove = document.getElementById('salva-dove');
const salvaErrore = document.getElementById('salva-errore');
const cmdSalvaCopia = document.getElementById('cmd-salva-copia');
const cmdAltraCartella = document.getElementById('cmd-altra-cartella');
const cmdSalva = document.getElementById('cmd-salva');
const biglietto = document.getElementById('biglietto');
const bigliettoTesto = document.getElementById('biglietto-testo');
const cmdTogliCopia = document.getElementById('cmd-togli-copia');
const confermaTogli = document.getElementById('conferma-togli');

const CARTELLA_COPIE = 'Menabò';
const QUALITA = { leggera: 0.6, buona: 0.82, massima: 0.95 };
const USCITE = {
  jpg: { tipo: 'image/jpeg', estensione: 'jpg', qualita: true, sfondo: true, aiuto: 'Per le foto. Pesa poco.' },
  png: { tipo: 'image/png', estensione: 'png', qualita: false, sfondo: false, aiuto: 'Per disegni e scritte. Non perde nulla.' },
  webp: { tipo: 'image/webp', estensione: 'webp', qualita: true, sfondo: false, aiuto: 'Come JPG, ma pesa ancora meno.' },
  bmp: { tipo: 'image/bmp', estensione: 'bmp', qualita: false, sfondo: true, aiuto: 'Senza compressione. Pesa molto.' },
};
// Alcuni browser non sanno scrivere WebP: lì la scelta non c'è
const scriveWebP = (() => {
  const t = document.createElement('canvas');
  t.width = t.height = 1;
  return t.toDataURL('image/webp').startsWith('data:image/webp');
})();
if (!scriveWebP) schedaSalva.querySelector('input[value="webp"]').closest('label').hidden = true;

// Le copie fatte in questa sessione: solo queste si possono togliere (decisione D5)
let ultimaCopia = null; // { cartella, nome, dove, peso, data }
// Dove salvare se la cartella della foto non va: la sceglie chi salva, e vale finché resta aperta la stessa cartella
let altraCartella = null;
let cartellaDiPrima = null;
// I destini possibili per la foto: uno per ogni suo timbro, e la sottocartella «Menabò» (decisione D17)
let destini = [];
const salvaDestino = document.getElementById('salva-destino');
lavoro.salvata = null; // il passo della storia che è già in una copia

const daSalvare = () => eModificata() && attuale() !== lavoro.salvata;

const sceltaDi = (nome) => schedaSalva.querySelector(`input[name="${nome}"]:checked`).value;

function formatoDiPartenza(nome) {
  const f = formatoDi(nome);
  if (f === 'PNG' || f === 'GIF') return 'png'; // le GIF escono in PNG (decisione D10)
  if (f === 'WebP') return scriveWebP ? 'webp' : 'png';
  if (f === 'BMP') return 'bmp';
  return 'jpg';
}

function nomeSenzaEstensione(nome) {
  const punto = nome.lastIndexOf('.');
  return punto > 0 ? nome.slice(0, punto) : nome;
}

// Un nome che va bene come file su tutti i sistemi
function pulisciNome(testo, estensione) {
  let n = testo.normalize('NFC').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (n.toLowerCase().endsWith('.' + estensione)) n = n.slice(0, -estensione.length - 1).trim();
  n = n.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '');
  return n.slice(0, 120);
}

// ---------- Il disegno della copia ----------

let disegnoCopia = null; // la tela della copia a piena misura, per il passo di storia attuale
const pesiPronti = new Map(); // "formato qualità" -> Promise<Blob>

// Quando si apre o si chiude il banco, la copia preparata non serve più
function dimenticaCopia() { disegnoCopia = null; pesiPronti.clear(); }

function telaDellaCopia() {
  if (!disegnoCopia || disegnoCopia.passo !== attuale()) {
    disegnoCopia = { passo: attuale(), tela: disegnaOrientata(foto, foto.naturalWidth, foto.naturalHeight, attuale(), 1) };
    pesiPronti.clear();
  }
  return disegnoCopia.tela;
}

function blobDa(tela, tipo, qualita) {
  return new Promise((ok, no) => tela.toBlob((b) => (b ? ok(b) : no(new Error('codifica'))), tipo, qualita));
}

// JPG e BMP non hanno trasparenza: sotto ci va un foglio bianco, non il nero
function suFoglioBianco(tela) {
  const t = document.createElement('canvas');
  t.width = tela.width; t.height = tela.height;
  const g = t.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, t.width, t.height);
  g.drawImage(tela, 0, 0);
  return t;
}

// BMP a 24 bit, dal basso verso l'alto, ogni riga allineata a 4 byte
function codificaBMP(tela) {
  const w = tela.width, h = tela.height;
  const pixel = tela.getContext('2d').getImageData(0, 0, w, h).data;
  const riga = Math.ceil(w * 3 / 4) * 4;
  const dati = new Uint8Array(54 + riga * h);
  const v = new DataView(dati.buffer);
  dati[0] = 0x42; dati[1] = 0x4d; // "BM"
  v.setUint32(2, dati.length, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, w, true);
  v.setInt32(22, h, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(34, riga * h, true);
  v.setInt32(38, 2835, true); // 72 punti per pollice
  v.setInt32(42, 2835, true);
  for (let y = 0; y < h; y++) {
    let o = 54 + (h - 1 - y) * riga;
    for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
      dati[o++] = pixel[i + 2]; dati[o++] = pixel[i + 1]; dati[o++] = pixel[i];
    }
  }
  return new Blob([dati], { type: 'image/bmp' });
}

// Il browser, scrivendo JPG e WebP, aggiunge da solo un profilo colore. Non dice nulla di chi
// ha scattato, ma la copia non deve portare niente in più dei pixel (decisione D3): si toglie.
// Si toglie anche qualsiasi altro blocco di testo, data, posizione o commento.
async function spoglia(blob, formato) {
  const b = new Uint8Array(await blob.arrayBuffer());
  const pezzi = [];
  if (formato === 'jpg') {
    let i = 2;
    pezzi.push(b.subarray(0, 2));
    while (i + 4 <= b.length && b[i] === 0xff) {
      const m = b[i + 1];
      if (m === 0xda) break; // da qui in poi ci sono i pixel
      const fine = i + 2 + ((b[i + 2] << 8) | b[i + 3]);
      const datiInPiu = (m >= 0xe1 && m <= 0xef) || m === 0xfe; // APP1-APP15 e commenti
      if (!datiInPiu) pezzi.push(b.subarray(i, fine));
      i = fine;
    }
    pezzi.push(b.subarray(i));
  } else if (formato === 'webp') {
    pezzi.push(b.slice(0, 12));
    for (let i = 12; i + 8 <= b.length;) {
      const nome = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
      const misura = b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24);
      const fine = Math.min(b.length, i + 8 + misura + (misura & 1));
      if (nome === 'VP8X') {
        const vp8x = b.slice(i, fine);
        vp8x[8] &= ~(0x20 | 0x08 | 0x04); // niente profilo, niente EXIF, niente XMP
        pezzi.push(vp8x);
      } else if (nome !== 'ICCP' && nome !== 'EXIF' && nome !== 'XMP ') pezzi.push(b.subarray(i, fine));
      i = fine;
    }
    const totale = pezzi.reduce((n, p) => n + p.length, 0);
    new DataView(pezzi[0].buffer).setUint32(4, totale - 8, true);
  } else if (formato === 'png') {
    pezzi.push(b.subarray(0, 8));
    for (let i = 8; i + 12 <= b.length;) {
      const misura = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
      const nome = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
      const fine = i + 12 + misura;
      if (!['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME', 'iCCP'].includes(nome)) pezzi.push(b.subarray(i, fine));
      i = fine;
    }
  } else return blob;
  return new Blob(pezzi, { type: blob.type });
}

function preparaCopia(formato, qualita) {
  const uscita = USCITE[formato];
  const chiave = uscita.qualita ? `${formato} ${qualita}` : formato;
  const tela = telaDellaCopia();
  if (!pesiPronti.has(chiave)) {
    const t = uscita.sfondo ? suFoglioBianco(tela) : tela;
    const lavoroCopia = formato === 'bmp'
      ? Promise.resolve().then(() => codificaBMP(t))
      : blobDa(t, uscita.tipo, uscita.qualita ? QUALITA[qualita] : undefined).then((b) => {
        if (b.type !== uscita.tipo) throw new Error('formato'); // il browser ha scritto un altro formato
        return spoglia(b, formato);
      });
    lavoroCopia.catch(() => pesiPronti.delete(chiave));
    pesiPronti.set(chiave, lavoroCopia);
  }
  return pesiPronti.get(chiave);
}

// ---------- La scheda ----------

let turnoPeso = 0;
async function aggiornaScheda() {
  const formato = sceltaDi('formato');
  const uscita = USCITE[formato];
  salvaEstensione.textContent = '.' + uscita.estensione;
  salvaQualita.hidden = !uscita.qualita;
  const daGif = formatoDi(lavoro.nome) === 'GIF' ? ' Le GIF si salvano in PNG o negli altri formati.' : '';
  salvaAiuto.textContent = uscita.aiuto + daGif;
  const turno = ++turnoPeso;
  salvaPeso.textContent = 'Peso: lo sto calcolando…';
  try {
    const blob = await preparaCopia(formato, sceltaDi('qualita'));
    if (turno === turnoPeso) salvaPeso.textContent = `Peserà ${pesoInParole(blob.size)}.`;
  } catch {
    if (turno === turnoPeso) salvaPeso.textContent = '';
  }
}

// Dove va la copia: { radice: la cartella (o null per i Download), sotto: la sottocartella, o null }
function destinoScelto() {
  if (altraCartella) return { radice: altraCartella, sotto: null };
  const scelta = salvaDestino.querySelector('input:checked');
  return destini[scelta ? Number(scelta.value) : 0] || { radice: null, sotto: null };
}
const doveInParole = (d) => (d.sotto ? `nella cartella «${d.sotto}», dentro ${d.radice.name}` : `nella cartella ${d.radice.name}`);

function diciDove() {
  const d = destinoScelto();
  salvaDove.textContent = d.radice ? `Nasce ${doveInParole(d)}.` : 'Il browser la mette nella cartella dei Download.';
}

function preparaDestini(voce) {
  const daTimbri = timbriDellaFoto(voce).map((t) => ({ radice: t.cartella, sotto: null, nome: t.nome, timbro: t.id }));
  destini = [...daTimbri, { radice: voce.cartella || null, sotto: voce.cartella ? CARTELLA_COPIE : null, nome: 'Menabò' }];
  salvaDestino.querySelectorAll('label').forEach((l) => l.remove());
  destini.forEach((d, i) => {
    const l = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio'; r.name = 'destino'; r.value = i; r.checked = i === 0;
    const parola = document.createElement('span');
    parola.textContent = d.nome;
    l.append(r, parola);
    salvaDestino.append(l);
  });
  // Senza timbri c'è un solo destino: non c'è niente da scegliere
  salvaDestino.hidden = destini.length < 2;
}

function mostraErrore(frase, conAltraCartella) {
  salvaErrore.textContent = frase;
  salvaErrore.hidden = !frase;
  cmdAltraCartella.hidden = !conAltraCartella;
}

function apriSchedaSalva() {
  if (bancoLavoro.hidden || !foto.complete || schedaSalva.open) return;
  const voce = stato.voci[stato.indice];
  if (cartellaDiPrima !== voce.cartella) { altraCartella = null; cartellaDiPrima = voce.cartella; }
  nascondiBiglietto();
  preparaDestini(voce);
  const formato = formatoDiPartenza(lavoro.nome);
  schedaSalva.querySelector(`input[name="formato"][value="${formato}"]`).checked = true;
  salvaNome.value = `${nomeSenzaEstensione(lavoro.nome)} menabò`;
  mostraErrore('', false);
  diciDove();
  cmdSalvaCopia.disabled = false;
  schedaSalva.showModal();
  salvaNome.focus();
  salvaNome.select();
  aggiornaScheda();
}

schedaSalva.addEventListener('change', (e) => {
  if (e.target.name === 'destino') { diciDove(); mostraErrore('', false); } else if (e.target.type === 'radio') aggiornaScheda();
});
schedaSalva.addEventListener('close', () => { if (!bancoLavoro.hidden) cmdSalva.focus({ focusVisible: daTastiera }); });
// «Salva la copia», e anche Invio nel nome: si salva, e la scheda resta aperta finché non è fatto
document.getElementById('modulo-salva').addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'lascia') return;
  e.preventDefault();
  salvaCopia();
});
cmdAltraCartella.addEventListener('click', async () => {
  let scelta;
  try {
    scelta = await window.showDirectoryPicker({ id: 'menabo-copie', mode: 'readwrite' });
  } catch (errore) {
    if (errore && errore.name === 'AbortError') return;
    mostraErrore('Non riesco ad aprire quella cartella. Prova a sceglierne un\'altra.', true);
    return;
  }
  altraCartella = scelta;
  diciDove();
  salvaCopia();
});

// ---------- Scrivere ----------

class ProblemaSalvando extends Error {
  constructor(tipo) { super(tipo); this.tipo = tipo; }
}

async function esiste(cartella, nome) {
  try {
    await cartella.getFileHandle(nome);
    return true;
  } catch (errore) {
    if (errore && errore.name === 'NotFoundError') return false;
    if (errore && errore.name === 'TypeMismatchError') return true; // c'è una cartella con quel nome
    throw errore;
  }
}

async function nomeLibero(cartella, base, estensione) {
  for (let n = 1; n < 10000; n++) {
    const nome = n === 1 ? `${base}.${estensione}` : `${base} ${n}.${estensione}`;
    if (!(await esiste(cartella, nome))) return nome;
  }
  throw new ProblemaSalvando('nomi');
}

async function permessoDiScrivere(cartella) {
  const modo = { mode: 'readwrite' };
  if (!cartella.queryPermission) return true;
  if ((await cartella.queryPermission(modo)) === 'granted') return true;
  return (await cartella.requestPermission(modo)) === 'granted';
}

// Scrive il file. Se qualcosa va storto, toglie quello che ha appena creato:
// non resta nessun file a metà, e nemmeno la cartella «Menabò» se era nuova e vuota.
async function scriviCopia(base, estensione, blob, destino) {
  const radice = destino.radice;
  let consentito;
  try { consentito = await permessoDiScrivere(radice); } catch { consentito = false; }
  if (!consentito) throw new ProblemaSalvando('permesso');

  let cartella = radice, cartellaNuova = false;
  try {
    if (destino.sotto) {
      try {
        cartella = await radice.getDirectoryHandle(CARTELLA_COPIE);
      } catch (errore) {
        if (!errore || errore.name !== 'NotFoundError') throw errore;
        cartella = await radice.getDirectoryHandle(CARTELLA_COPIE, { create: true });
        cartellaNuova = true;
      }
    }
  } catch (errore) {
    if (errore && errore.name === 'NotFoundError') throw new ProblemaSalvando('sparita');
    if (errore && (errore.name === 'NotAllowedError' || errore.name === 'SecurityError')) throw new ProblemaSalvando('permesso');
    if (errore && errore.name === 'QuotaExceededError') throw new ProblemaSalvando('pieno');
    throw new ProblemaSalvando('interrotta');
  }

  let nome = null, scrittura = null;
  try {
    nome = await nomeLibero(cartella, base, estensione);
    const file = await cartella.getFileHandle(nome, { create: true });
    scrittura = await file.createWritable();
    await scrittura.write(blob);
    await scrittura.close();
    scrittura = null;
    const scritto = await file.getFile();
    if (scritto.size !== blob.size) throw new Error('misura');
    return { cartella, nome, peso: scritto.size, data: scritto.lastModified };
  } catch (errore) {
    if (scrittura) { try { await scrittura.abort(); } catch { /* già chiusa */ } }
    if (nome) { try { await cartella.removeEntry(nome); } catch { /* non c'era ancora */ } }
    if (cartellaNuova) { try { await radice.removeEntry(CARTELLA_COPIE); } catch { /* non è vuota: si lascia */ } }
    if (errore instanceof ProblemaSalvando) throw errore;
    if (errore && errore.name === 'NotFoundError') throw new ProblemaSalvando('sparita');
    if (errore && (errore.name === 'NotAllowedError' || errore.name === 'SecurityError')) throw new ProblemaSalvando('permesso');
    if (errore && errore.name === 'QuotaExceededError') throw new ProblemaSalvando('pieno');
    throw new ProblemaSalvando('interrotta');
  }
}

function scarica(nome, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

const FRASI_ERRORE = {
  permesso: (c) => `Il browser non mi ha dato il permesso di scrivere nella cartella ${c}. Puoi salvare di nuovo e rispondere di sì, oppure scegliere un'altra cartella.`,
  sparita: (c) => `La cartella ${c} non c'è più. Forse è stata spostata o rinominata. Puoi scegliere un'altra cartella dove salvare.`,
  pieno: () => 'Sul disco non c\'è più posto. Non è rimasto nessun file a metà. Fai un po\' di spazio e riprova, oppure scegli un\'altra cartella.',
  interrotta: () => 'La scrittura si è interrotta. Non è rimasto nessun file a metà. Puoi riprovare, oppure scegliere un\'altra cartella.',
  nomi: () => 'Con questo nome ci sono già troppe copie. Prova con un altro nome.',
  codifica: () => 'Non riesco a preparare la copia in questo formato. Prova con un altro formato.',
};

let salvando = false;
async function salvaCopia() {
  if (salvando) return;
  const formato = sceltaDi('formato');
  const uscita = USCITE[formato];
  const base = pulisciNome(salvaNome.value, uscita.estensione) || `${pulisciNome(nomeSenzaEstensione(lavoro.nome), uscita.estensione) || 'foto'} menabò`;
  salvaNome.value = base;
  salvando = true;
  cmdSalvaCopia.disabled = true;
  mostraErrore('', false);
  const passo = attuale();
  // Il permesso si chiede subito, finché il clic è fresco
  const destino = destinoScelto();
  const permesso = destino.radice ? permessoDiScrivere(destino.radice).catch(() => false) : null;
  try {
    let blob;
    try { blob = await preparaCopia(formato, sceltaDi('qualita')); } catch { throw new ProblemaSalvando('codifica'); }
    if (permesso && !(await permesso)) throw new ProblemaSalvando('permesso');
    if (!destino.radice) {
      const nome = `${base}.${uscita.estensione}`;
      scarica(nome, blob);
      ultimaCopia = null;
      lavoro.salvata = passo;
      schedaSalva.close();
      mostraBiglietto(`Fatto. La copia ${nome} è nella cartella dei Download.`, false);
      return;
    }
    const copia = await scriviCopia(base, uscita.estensione, blob, destino);
    copia.dove = doveInParole(destino);
    copia.passo = passo;
    copia.registro = await registraCopia(copia, destino, stato.voci[stato.indice], passo);
    ultimaCopia = copia;
    lavoro.salvata = passo;
    schedaSalva.close();
    mostraBiglietto(`Fatto. La copia ${copia.nome} è ${copia.dove}.`, true);
  } catch (errore) {
    const tipo = errore instanceof ProblemaSalvando ? errore.tipo : 'interrotta';
    const nomeCartella = (destino.radice || {}).name || '';
    const puoiScegliere = 'showDirectoryPicker' in window && tipo !== 'nomi' && tipo !== 'codifica';
    mostraErrore(FRASI_ERRORE[tipo](nomeCartella), puoiScegliere);
  } finally {
    salvando = false;
    cmdSalvaCopia.disabled = false;
  }
}

// ---------- Il biglietto finale, e annullare il salvataggio ----------

function mostraBiglietto(frase, conAnnulla) {
  bigliettoTesto.textContent = frase;
  cmdTogliCopia.hidden = !conAnnulla;
  biglietto.hidden = false;
  document.getElementById('cmd-chiudi-biglietto').focus({ focusVisible: daTastiera });
}
function nascondiBiglietto() { biglietto.hidden = true; }

document.getElementById('cmd-chiudi-biglietto').addEventListener('click', () => {
  nascondiBiglietto();
  cmdSalva.focus({ focusVisible: daTastiera });
});

cmdTogliCopia.addEventListener('click', () => {
  if (!ultimaCopia) return;
  document.getElementById('togli-testo').textContent =
    `La copia ${ultimaCopia.nome} viene tolta ${ultimaCopia.dove}. La foto originale resta com'era.`;
  confermaTogli.returnValue = '';
  confermaTogli.showModal();
});

confermaTogli.addEventListener('close', async () => {
  if (confermaTogli.returnValue !== 'togli' || !ultimaCopia) { if (!biglietto.hidden) cmdTogliCopia.focus(); return; }
  const copia = ultimaCopia;
  ultimaCopia = null;
  try {
    // Si toglie solo se è ancora il file che Menabò ha scritto
    const file = await (await copia.cartella.getFileHandle(copia.nome)).getFile();
    if (file.size !== copia.peso || file.lastModified !== copia.data) {
      mostraBiglietto(`La copia ${copia.nome} è cambiata dopo il salvataggio, quindi la lascio dov'è.`, false);
      return;
    }
    await copia.cartella.removeEntry(copia.nome);
  } catch (errore) {
    if (!errore || errore.name !== 'NotFoundError') {
      mostraBiglietto(`Non riesco a togliere la copia ${copia.nome}. È ancora ${copia.dove}.`, false);
      return;
    }
  }
  if (lavoro.salvata === copia.passo) lavoro.salvata = null;
  if (copia.registro) await scordaCopia(copia.registro);
  mostraBiglietto(`La copia ${copia.nome} è stata tolta. Le modifiche sono ancora qui.`, false);
});

cmdSalva.addEventListener('click', apriSchedaSalva);
document.addEventListener('keydown', (e) => {
  if (bancoLavoro.hidden || document.querySelector('dialog[open]')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); apriSchedaSalva(); }
});

// Prima di ricaricare o chiudere la pagina con modifiche non salvate, il browser chiede (decisione D11)
window.addEventListener('beforeunload', (e) => {
  if (!bancoLavoro.hidden && daSalvare()) { e.preventDefault(); e.returnValue = ''; }
});
