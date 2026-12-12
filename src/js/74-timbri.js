// I timbri (decisioni D17, D21, D22, D23). Il timbro dice dove va ogni foto: «Blog», «Podcast».
// Ogni timbro ha un nome e una cartella per le copie. Si timbra la foto scelta con un clic sul timbro,
// o con i tasti da 1 a 9; un doppio clic sul timbro mostra tutte le sue foto.
// I timbri e i segni si ricordano nel browser di questo computer; i file non si toccano mai.
const portatimbri = document.getElementById('portatimbri');
const elencoRack = document.getElementById('timbri');
const notaTimbri = document.getElementById('nota-timbri');
const segniFoto = document.getElementById('segni-foto');
const schedaTimbro = document.getElementById('scheda-timbro');
const timbroNome = document.getElementById('timbro-nome');
const timbroCartella = document.getElementById('timbro-cartella');
const timbroErrore = document.getElementById('timbro-errore');
const cmdTogliTimbro = document.getElementById('cmd-togli-timbro');
const confermaTogliTimbro = document.getElementById('conferma-togli-timbro');
const schedaTimbri = document.getElementById('scheda-timbri');
const elencoTimbri = document.getElementById('elenco-timbri');
const cmdTogliSegno = document.getElementById('cmd-togli-segno');

// Gli inchiostri, uno per timbro, nell'ordine in cui nascono
const INCHIOSTRI = ['#b2392b', '#5b3f8c', '#2c4f86', '#2f6b3f', '#8a5a1e', '#7a2f5c', '#1f6a6a', '#5a5550', '#a0522d'];
const inchiostroDi = (t) => INCHIOSTRI[t.inchiostro % INCHIOSTRI.length];

// ---------- L'archivio nel browser ----------
// Tre scaffali: i timbri, le cartelle conosciute, e i segni (una scheda per ogni foto timbrata).
// Se il browser non lo permette, tutto vale finché la pagina resta aperta.
const archivio = (() => {
  const apertura = new Promise((ok) => {
    try {
      const r = indexedDB.open('menabo', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('timbri', { keyPath: 'id', autoIncrement: true });
        d.createObjectStore('cartelle', { keyPath: 'id', autoIncrement: true });
        d.createObjectStore('segni', { keyPath: 'chiave' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
      r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
  const fai = async (scaffale, modo, azione) => {
    const db = await apertura;
    if (!db) return undefined;
    return new Promise((ok, no) => {
      const tx = db.transaction(scaffale, modo);
      const richiesta = azione(tx.objectStore(scaffale));
      tx.oncomplete = () => ok(richiesta.result);
      tx.onerror = () => no(tx.error);
      tx.onabort = () => no(tx.error);
    });
  };
  return {
    tutti: (s) => fai(s, 'readonly', (o) => o.getAll()).then((r) => r || [], () => []),
    metti: (s, v) => fai(s, 'readwrite', (o) => o.put(v)).catch(() => undefined),
    togli: (s, k) => fai(s, 'readwrite', (o) => o.delete(k)).catch(() => undefined),
  };
})();

const timbri = [];                 // { id, nome, cartella, inchiostro }
const cartelleNote = new Map();    // id -> { id, handle, nome }
const fotoSegnate = new Map();     // chiave della foto -> { chiave, cartellaId, nome, timbri: [id], voce? }
let soloInMemoria = 0;             // per gli id quando l'archivio non c'è

const archivioPronto = (async () => {
  for (const t of await archivio.tutti('timbri')) timbri.push(t);
  timbri.sort((a, b) => a.id - b.id);
  for (const c of await archivio.tutti('cartelle')) cartelleNote.set(c.id, c);
  for (const s of await archivio.tutti('segni')) fotoSegnate.set(s.chiave, s);
  disegnaPortatimbri();
})();

// La stessa cartella, riaperta, ha sempre lo stesso numero: così i segni la ritrovano
async function registraCartella(handle) {
  await archivioPronto;
  for (const c of cartelleNote.values()) {
    try { if (await c.handle.isSameEntry(handle)) return c.id; } catch { /* cartella non più raggiungibile */ }
  }
  const nuova = { handle, nome: handle.name };
  const id = await archivio.metti('cartelle', nuova);
  nuova.id = id !== undefined ? id : `m${++soloInMemoria}`;
  cartelleNote.set(nuova.id, nuova);
  return nuova.id;
}

const daRicordare = (scheda) => typeof scheda.cartellaId === 'number';
function salvaScheda(scheda) {
  if (!daRicordare(scheda)) return;
  const { voce, ...resto } = scheda; // la voce vive solo in memoria
  if (resto.timbri.length) archivio.metti('segni', resto);
  else archivio.togli('segni', resto.chiave);
}

function timbriDellaFoto(voce) {
  const scheda = voce && fotoSegnate.get(voce.chiave);
  if (!scheda) return [];
  return timbri.filter((t) => scheda.timbri.includes(t.id));
}

// ---------- Quale foto è scelta ----------
function indiceScelto() {
  if (!visore.hidden) return stato.indice;
  if (prov.n && prov.selezionata >= 0) return prov.selezionata;
  return -1;
}

// ---------- Il segno sulla foto ----------
function impronta(t, nuova = false) {
  const i = document.createElement('span');
  i.className = nuova ? 'impronta nuova' : 'impronta';
  i.dataset.timbro = t.id;
  i.textContent = t.nome;
  i.style.setProperty('--inchiostro', inchiostroDi(t));
  // un po' storto, ma sempre allo stesso modo per lo stesso timbro
  i.style.rotate = (((t.inchiostro * 37 + t.nome.length * 11) % 13) - 6) + 'deg';
  return i;
}

function disegnaSegni(el, voce, nuovo = null) {
  el.querySelector('.segni')?.remove();
  const ts = timbriDellaFoto(voce);
  el.setAttribute('aria-label', ts.length ? `${voce.nome}, timbri: ${ts.map((t) => t.nome).join(', ')}` : voce.nome);
  if (!ts.length) return;
  const box = document.createElement('span');
  box.className = 'segni';
  box.setAttribute('aria-hidden', 'true');
  for (const t of ts) box.append(impronta(t, t.id === nuovo));
  el.append(box);
}

function disegnaSegniFoto(nuovo = null) {
  segniFoto.textContent = '';
  const voce = stato.voci[stato.indice];
  if (visore.hidden || !voce) return;
  for (const t of timbriDellaFoto(voce)) segniFoto.append(impronta(t, t.id === nuovo));
}

// ---------- Il portatimbri ----------
function aggiornaPortatimbri() {
  const i = indiceScelto();
  const voce = i >= 0 ? stato.voci[i] : null;
  const suFoto = new Set(timbriDellaFoto(voce).map((t) => t.id));
  for (const b of elencoRack.querySelectorAll('.timbro')) {
    b.setAttribute('aria-pressed', String(suFoto.has(Number(b.dataset.id)) || suFoto.has(b.dataset.id)));
  }
  disegnaSegniFoto();
}

function disegnaPortatimbri() {
  elencoRack.textContent = '';
  timbri.forEach((t, n) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'timbro';
    b.dataset.id = t.id;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `Timbro ${t.nome}`);
    if (n < 9) b.setAttribute('aria-keyshortcuts', String(n + 1));
    b.style.setProperty('--inchiostro', inchiostroDi(t));
    b.innerHTML = `<svg viewBox="0 0 40 46" aria-hidden="true" focusable="false">
        <ellipse class="pomo-timbro" cx="20" cy="8" rx="7.5" ry="6.5"/>
        <path class="collo-timbro" d="M16 13.5 H24 L25.5 26 H14.5 Z"/>
        <rect class="zoccolo-timbro" x="4" y="26" width="32" height="9" rx="1.2"/>
        <rect class="gomma-inchiostro" x="5.5" y="35" width="29" height="4.5"/>
      </svg><span class="nome"></span>${n < 9 ? `<span class="tasto" aria-hidden="true">${n + 1}</span>` : ''}`;
    b.querySelector('.nome').textContent = t.nome;
    li.append(b);
    elencoRack.append(li);
  });
  document.getElementById('cmd-sistema-timbri').hidden = !timbri.length;
  if (!timbri.length) notaTimbri.textContent = 'Prepara un timbro per ogni destino: il blog, il podcast, il fumetto.';
  else if (notaTimbri.dataset.fissa !== 'si') notaTimbri.textContent = '';
  aggiornaPortatimbri();
}

function dici(frase) {
  notaTimbri.textContent = frase;
  annuncio.textContent = frase;
}

// Timbrare, o togliere il timbro se c'è già. Restituisce true se ha fatto qualcosa.
function timbra(t, indice = indiceScelto()) {
  const voce = indice >= 0 ? stato.voci[indice] : null;
  if (!voce) { dici('Scegli prima una foto sul provino.'); return false; }
  let scheda = fotoSegnate.get(voce.chiave);
  if (!scheda) {
    const barra = voce.chiave.indexOf('/');
    const id = voce.chiave.slice(0, barra);
    scheda = { chiave: voce.chiave, cartellaId: /^\d+$/.test(id) ? Number(id) : id, nome: voce.nome, timbri: [] };
    fotoSegnate.set(voce.chiave, scheda);
  }
  scheda.voce = voce;
  const c = scheda.timbri.indexOf(t.id);
  const aggiunto = c < 0;
  if (aggiunto) scheda.timbri.push(t.id); else scheda.timbri.splice(c, 1);
  salvaScheda(scheda);
  if (!scheda.timbri.length && !daRicordare(scheda) && tavoloMostra.tipo !== 'timbro') fotoSegnate.delete(voce.chiave);
  const el = trovaFotogramma(indice);
  if (el) disegnaSegni(el, voce, aggiunto ? t.id : null);
  aggiornaPortatimbri();
  if (aggiunto) disegnaSegniFoto(t.id);
  const b = elencoRack.querySelector(`.timbro[data-id="${t.id}"]`);
  if (b && aggiunto) { b.classList.remove('preme'); void b.offsetWidth; b.classList.add('preme'); }
  dici(aggiunto ? `${voce.nome}: timbro ${t.nome}.` : `${voce.nome}: tolto il timbro ${t.nome}.`);
  return true;
}

const timbroDi = (b) => timbri.find((t) => String(t.id) === b.dataset.id);
// Il doppio clic: il primo clic timbra; il secondo, sulla stessa foto e lo stesso timbro,
// rimette com'era e apre il timbro. Se nel frattempo è cambiata la foto, è un clic come un altro.
let ultimoClic = null; // { t, indice, fatto, doppio }
elencoRack.addEventListener('click', (e) => {
  const b = e.target.closest('.timbro');
  if (!b) return;
  const t = timbroDi(b);
  if (e.altKey) { apriSchedaTimbro(t); return; }
  const indice = indiceScelto();
  if (e.detail > 1 && ultimoClic && ultimoClic.t === t && ultimoClic.indice === indice) { ultimoClic.doppio = true; return; }
  ultimoClic = { t, indice, fatto: timbra(t, indice), doppio: false };
  // La tastiera torna alla foto, così le frecce passano subito alla prossima
  if (ultimoClic.fatto && e.detail > 0) {
    if (!visore.hidden) visore.focus({ preventScroll: true });
    else trovaFotogramma(indice)?.focus({ preventScroll: true });
  }
});
elencoRack.addEventListener('dblclick', (e) => {
  const b = e.target.closest('.timbro');
  if (!b || e.altKey || !ultimoClic || !ultimoClic.doppio) return;
  const { t, indice, fatto } = ultimoClic;
  ultimoClic = null;
  if (t !== timbroDi(b)) return;
  if (fatto) timbra(t, indice);
  apriTimbro(t);
});

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || !/^[1-9]$/.test(e.key)) return;
  if (document.querySelector('dialog[open]') || document.body.classList.contains('sistemando')) return;
  if (e.target.closest && e.target.closest('input, textarea')) return;
  const t = timbri[Number(e.key) - 1];
  if (!t || indiceScelto() < 0) return;
  e.preventDefault();
  timbra(t);
});

// ---------- La scheda di un timbro: crearlo, cambiarlo, toglierlo ----------
let inScheda = null;        // il timbro che si sta cambiando, o null per uno nuovo
let cartellaInScheda = null;

function apriSchedaTimbro(t = null) {
  if (schedaTimbri.open) schedaTimbri.close();
  inScheda = t;
  cartellaInScheda = t ? t.cartella : null;
  document.getElementById('timbro-titolo').textContent = t ? `Il timbro ${t.nome}` : 'Nuovo timbro';
  timbroNome.value = t ? t.nome : '';
  timbroErrore.hidden = true;
  cmdTogliTimbro.hidden = !t;
  document.getElementById('scelta-cartella-timbro').hidden = modoRidotto;
  document.getElementById('timbro-nota-ridotto').hidden = !modoRidotto;
  diciCartellaTimbro();
  schedaTimbro.showModal();
  timbroNome.focus();
}

function diciCartellaTimbro() {
  timbroCartella.textContent = cartellaInScheda ? `Le copie vanno nella cartella ${cartellaInScheda.name}.` : 'Nessuna cartella scelta.';
  document.getElementById('cmd-timbro-cartella').textContent = cartellaInScheda ? 'Cambia cartella' : 'Scegli la cartella';
}

function erroreTimbro(frase) {
  timbroErrore.textContent = frase;
  timbroErrore.hidden = false;
}

document.getElementById('cmd-timbro-cartella').addEventListener('click', async () => {
  try {
    cartellaInScheda = await window.showDirectoryPicker({ id: 'menabo-timbro', mode: 'readwrite' });
    timbroErrore.hidden = true;
  } catch (errore) {
    if (!errore || errore.name !== 'AbortError') erroreTimbro('Non riesco ad aprire quella cartella. Prova a sceglierne un\'altra.');
  }
  diciCartellaTimbro();
});

document.getElementById('modulo-timbro').addEventListener('submit', async (e) => {
  if (e.submitter && e.submitter.value === 'lascia') return;
  e.preventDefault();
  const nome = timbroNome.value.replace(/\s+/g, ' ').trim();
  if (!nome) { erroreTimbro('Scrivi un nome per il timbro.'); timbroNome.focus(); return; }
  if (timbri.some((t) => t !== inScheda && t.nome.toLocaleLowerCase('it') === nome.toLocaleLowerCase('it'))) {
    erroreTimbro('C\'è già un timbro con questo nome.');
    timbroNome.focus();
    return;
  }
  if (!modoRidotto && !cartellaInScheda) { erroreTimbro('Scegli la cartella dove andranno le copie.'); return; }
  let t = inScheda;
  if (t) {
    t.nome = nome;
    t.cartella = cartellaInScheda;
    await archivio.metti('timbri', t);
  } else {
    const usati = new Set(timbri.map((x) => x.inchiostro % INCHIOSTRI.length));
    let inchiostro = 0;
    while (usati.has(inchiostro % INCHIOSTRI.length) && inchiostro < INCHIOSTRI.length) inchiostro++;
    t = { nome, cartella: cartellaInScheda, inchiostro };
    const id = await archivio.metti('timbri', t);
    t.id = id !== undefined ? id : `m${++soloInMemoria}`;
    timbri.push(t);
  }
  schedaTimbro.close();
  disegnaPortatimbri();
  ridisegnaSegniVisibili();
  dici(inScheda ? `Il timbro ${nome} è aggiornato.` : `Il timbro ${nome} è pronto. Scegli una foto e fai clic sul timbro.`);
  elencoRack.querySelector(`.timbro[data-id="${t.id}"]`)?.focus({ focusVisible: false });
});

cmdTogliTimbro.addEventListener('click', () => {
  const t = inScheda;
  const quante = [...fotoSegnate.values()].filter((s) => s.timbri.includes(t.id)).length;
  document.getElementById('togli-timbro-testo').textContent =
    `${quante === 0 ? 'Nessuna foto ha questo timbro.' : quante === 1 ? 'Il segno sparisce da una foto.' : `Il segno sparisce da ${quante} foto.`} Le foto e le copie restano dove sono.`;
  document.getElementById('togli-timbro-titolo').textContent = `Togli il timbro ${t.nome}?`;
  confermaTogliTimbro.returnValue = '';
  confermaTogliTimbro.showModal();
});

confermaTogliTimbro.addEventListener('close', async () => {
  if (confermaTogliTimbro.returnValue !== 'togli' || !inScheda) return;
  const t = inScheda;
  schedaTimbro.close();
  timbri.splice(timbri.indexOf(t), 1);
  await archivio.togli('timbri', t.id);
  for (const s of fotoSegnate.values()) {
    const c = s.timbri.indexOf(t.id);
    if (c >= 0) { s.timbri.splice(c, 1); salvaScheda(s); }
  }
  if (tavoloMostra.tipo === 'timbro' && tavoloMostra.timbro === t) tornaAllaCartella();
  disegnaPortatimbri();
  ridisegnaSegniVisibili();
  dici(`Il timbro ${t.nome} è stato tolto. Le foto sono dove erano.`);
});

function ridisegnaSegniVisibili() {
  for (const el of binario.querySelectorAll('.miniatura')) disegnaSegni(el, stato.voci[Number(el.dataset.indice)]);
  disegnaSegniFoto();
}

// ---------- «Sistema i timbri»: l'elenco, da cui si apre o si cambia ogni timbro ----------
function apriElencoTimbri() {
  elencoTimbri.textContent = '';
  for (const t of timbri) {
    const li = document.createElement('li');
    const nome = document.createElement('span');
    nome.className = 'nome';
    nome.style.setProperty('--inchiostro', inchiostroDi(t));
    nome.textContent = t.nome;
    const dove = document.createElement('span');
    dove.className = 'dove';
    dove.textContent = t.cartella ? `va nella cartella ${t.cartella.name}` : 'va nei Download';
    const apri = document.createElement('button');
    apri.type = 'button'; apri.className = 'chiudi'; apri.textContent = 'Apri';
    apri.setAttribute('aria-label', `Apri il timbro ${t.nome}`);
    apri.addEventListener('click', () => { schedaTimbri.close(); apriTimbro(t); });
    const cambia = document.createElement('button');
    cambia.type = 'button'; cambia.className = 'chiudi'; cambia.textContent = 'Cambia';
    cambia.setAttribute('aria-label', `Cambia il timbro ${t.nome}`);
    cambia.addEventListener('click', () => apriSchedaTimbro(t));
    const testo = document.createElement('span');
    testo.append(nome, dove);
    li.append(testo, apri, cambia);
    elencoTimbri.append(li);
  }
  schedaTimbri.showModal();
}

document.getElementById('cmd-nuovo-timbro').addEventListener('click', () => apriSchedaTimbro());
document.getElementById('cmd-sistema-timbri').addEventListener('click', apriElencoTimbri);
document.getElementById('cmd-timbri-nuovo').addEventListener('click', () => apriSchedaTimbro());

// ---------- Aprire un timbro: il provino delle sue foto, da tutte le cartelle ----------
let tavoloMostra = { tipo: 'vuota' }; // 'cartella' { voci, nome } oppure 'timbro' { timbro, ritorno }

function ricordaVistaCartella(voci, nome) {
  tavoloMostra = { tipo: 'cartella', voci, nome };
}

function voceDaScheda(s) {
  if (s.voce) return s.voce;
  const c = cartelleNote.get(s.cartellaId);
  if (!c) return null;
  s.voce = {
    nome: s.nome,
    cartella: c.handle,
    chiave: s.chiave,
    prendi: async () => {
      if (c.handle.queryPermission && (await c.handle.queryPermission({ mode: 'read' })) !== 'granted') throw new Error('permesso');
      return (await c.handle.getFileHandle(s.nome)).getFile();
    },
  };
  return s.voce;
}

async function apriTimbro(t) {
  const schede = [...fotoSegnate.values()].filter((s) => s.timbri.includes(t.id));
  const voci = schede.map(voceDaScheda).filter(Boolean);
  if (!voci.length) { dici(`Il timbro ${t.nome} non ha ancora foto.`); return; }
  const nomeCartella = (v) => (v.cartella ? v.cartella.name : '');
  voci.sort((a, b) => confrontaNomi(nomeCartella(a), nomeCartella(b)) || confrontaNomi(a.nome, b.nome));
  // Le cartelle di cui il browser ha dimenticato il permesso
  const senzaPermesso = [];
  const viste = new Set();
  for (const v of voci) {
    const idCartella = v.chiave.slice(0, v.chiave.indexOf('/'));
    if (!v.cartella || !v.cartella.queryPermission || viste.has(idCartella)) continue;
    viste.add(idCartella);
    let p = 'granted';
    try { p = await v.cartella.queryPermission({ mode: 'read' }); } catch { /* si prova lo stesso */ }
    if (p !== 'granted') senzaPermesso.push(v.cartella);
  }
  const ritorno = tavoloMostra.tipo === 'cartella' ? tavoloMostra : tavoloMostra.tipo === 'timbro' ? tavoloMostra.ritorno : null;
  const scelta = tavoloMostra.tipo === 'timbro' && tavoloMostra.timbro === t ? stato.voci[prov.selezionata] : null;
  mostraProvino(voci, `Timbro ${t.nome}`);
  tavoloMostra = { tipo: 'timbro', timbro: t, ritorno };
  scriviNotaTimbro(t, voci, senzaPermesso, ritorno);
  const i = scelta ? voci.indexOf(scelta) : -1;
  if (i > 0) selezionaSulProvino(i, { fuoco: true });
  aggiornaPortatimbri();
  notaTimbri.textContent = '';
  annuncio.textContent = `Il timbro ${t.nome}: ${voci.length === 1 ? 'una foto' : voci.length + ' foto'} sul provino.`;
}

function scriviNotaTimbro(t, voci, senzaPermesso, ritorno) {
  notaProvino.textContent = '';
  const cartelle = new Set(voci.map((v) => (v.cartella ? v.cartella.name : '')));
  const b = document.createElement('b');
  b.textContent = t.nome;
  b.style.color = inchiostroDi(t);
  const quante = voci.length === 1 ? 'una foto' : `${voci.length} foto`;
  const da = cartelle.size > 1 ? ` da ${cartelle.size} cartelle` : '';
  notaProvino.append('Il timbro ', b, `, ${quante}${da}. Doppio clic su una foto per guardarla in camera oscura.`);
  if (ritorno) {
    const torna = document.createElement('button');
    torna.type = 'button';
    torna.className = 'nastro torna-cartella';
    torna.textContent = ritorno.nome ? `← torna alla cartella ${ritorno.nome}` : '← torna alla cartella';
    torna.addEventListener('click', tornaAllaCartella);
    notaProvino.append(' ', torna);
  }
  for (const c of senzaPermesso) {
    const riga = document.createElement('span');
    riga.className = 'permesso';
    const chiedi = document.createElement('button');
    chiedi.type = 'button';
    chiedi.className = 'chiudi';
    chiedi.textContent = 'Dai il permesso';
    chiedi.setAttribute('aria-label', `Dai il permesso per la cartella ${c.name}`);
    chiedi.addEventListener('click', async () => {
      let p = 'denied';
      try { p = await c.requestPermission({ mode: 'read' }); } catch { /* resta senza */ }
      if (p === 'granted') apriTimbro(t);
      else dici(`Senza permesso non posso mostrare le foto di ${c.name}.`);
    });
    riga.append(`Per vedere le foto di ${c.name} serve il permesso. `, chiedi);
    notaProvino.append(riga);
  }
}

function tornaAllaCartella() {
  const r = tavoloMostra.tipo === 'timbro' ? tavoloMostra.ritorno : null;
  if (r && r.voci.length) {
    mostraProvino(r.voci, r.nome);
    tavoloMostra = r;
  } else {
    svuotaTavolo();
    tavoloMostra = { tipo: 'vuota' };
  }
  aggiornaPortatimbri();
}

// In camera oscura, una foto del timbro che non c'è più: da qui si toglie il timbro
function aggiornaCartolinaTimbro(problema) {
  const voce = stato.voci[stato.indice];
  const mostra = tavoloMostra.tipo === 'timbro' && problema === 'sparito' && voce && timbriDellaFoto(voce).includes(tavoloMostra.timbro);
  cmdTogliSegno.hidden = !mostra;
  if (mostra) cmdTogliSegno.textContent = `Togli il timbro ${tavoloMostra.timbro.nome}`;
}
cmdTogliSegno.addEventListener('click', () => {
  if (tavoloMostra.tipo !== 'timbro') return;
  timbra(tavoloMostra.timbro, stato.indice);
  cmdTogliSegno.hidden = true;
});
