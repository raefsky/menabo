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
// Cinque scaffali: i timbri, i progetti, le cartelle conosciute, i segni
// (una scheda per ogni foto che ha un timbro o sta in un progetto) e le copie salvate.
// Se il browser non lo permette, tutto vale finché la pagina resta aperta.
const archivio = (() => {
  const apertura = new Promise((ok) => {
    try {
      const r = indexedDB.open('menabo', 3);
      r.onupgradeneeded = () => {
        const d = r.result;
        const scaffali = { timbri: { keyPath: 'id', autoIncrement: true }, cartelle: { keyPath: 'id', autoIncrement: true }, segni: { keyPath: 'chiave' }, progetti: { keyPath: 'id', autoIncrement: true }, copie: { keyPath: 'id', autoIncrement: true } };
        for (const [nome, forma] of Object.entries(scaffali)) if (!d.objectStoreNames.contains(nome)) d.createObjectStore(nome, forma);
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
const fotoSegnate = new Map();     // chiave della foto -> { chiave, cartellaId, nome, timbri: [id], progetti: [id], voce? }
const progetti = [];               // { id, nome } (vedi 76-progetti.js)
let soloInMemoria = 0;             // per gli id quando l'archivio non c'è

const archivioPronto = (async () => {
  for (const t of await archivio.tutti('timbri')) timbri.push(t);
  timbri.sort((a, b) => a.id - b.id);
  for (const c of await archivio.tutti('cartelle')) cartelleNote.set(c.id, c);
  for (const s of await archivio.tutti('segni')) { s.progetti = s.progetti || []; fotoSegnate.set(s.chiave, s); }
  for (const p of await archivio.tutti('progetti')) progetti.push(p);
  progetti.sort((a, b) => a.id - b.id);
  for (const c of await archivio.tutti('copie')) copie.push(c);
  cmdCopie.hidden = !copie.length;
  disegnaPortatimbri();
  disegnaMuro();
  disegnaRecenti();
})();

// La stessa cartella, riaperta, ha sempre lo stesso numero: così i segni la ritrovano
async function registraCartella(handle) {
  await archivioPronto;
  // Ogni apertura la mette in cima alle cartelle recenti
  for (const c of cartelleNote.values()) {
    let stessa = false;
    try { stessa = await c.handle.isSameEntry(handle); } catch { /* cartella non più raggiungibile */ }
    if (!stessa) continue;
    c.aperta = Date.now();
    c.nome = handle.name;
    archivio.metti('cartelle', c);
    disegnaRecenti();
    return c.id;
  }
  const nuova = { handle, nome: handle.name, aperta: Date.now() };
  const id = await archivio.metti('cartelle', nuova);
  nuova.id = id !== undefined ? id : `m${++soloInMemoria}`;
  cartelleNote.set(nuova.id, nuova);
  disegnaRecenti();
  return nuova.id;
}

const daRicordare = (scheda) => typeof scheda.cartellaId === 'number';
function salvaScheda(scheda) {
  if (!daRicordare(scheda)) return;
  const { voce, ...resto } = scheda; // la voce vive solo in memoria
  if (resto.timbri.length || resto.progetti.length) archivio.metti('segni', resto);
  else archivio.togli('segni', resto.chiave);
}
const schedaVuota = (s) => !s.timbri.length && !s.progetti.length;

// La scheda di una foto: si crea la prima volta che riceve un timbro o entra in un progetto
function schedaDi(voce) {
  let scheda = fotoSegnate.get(voce.chiave);
  if (!scheda) {
    const id = voce.chiave.slice(0, voce.chiave.indexOf('/'));
    scheda = { chiave: voce.chiave, cartellaId: /^\d+$/.test(id) ? Number(id) : id, nome: voce.nome, timbri: [], progetti: [] };
    fotoSegnate.set(voce.chiave, scheda);
  }
  scheda.voce = voce;
  return scheda;
}
// Una scheda vuota del modo ridotto non serve più, a meno che la foto sia sul provino di una raccolta
function lasciaSeVuota(scheda) {
  if (schedaVuota(scheda) && !daRicordare(scheda) && !['timbro', 'progetto'].includes(tavoloMostra.tipo)) fotoSegnate.delete(scheda.chiave);
}

function timbriDellaFoto(voce) {
  const scheda = voce && fotoSegnate.get(voce.chiave);
  if (!scheda) return [];
  return timbri.filter((t) => scheda.timbri.includes(t.id));
}

// ---------- Quale foto è scelta ----------
function indiceScelto() {
  if (disponendo) return -1; // sul foglio grande il provino non si vede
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

// Da dove viene una copia: da una foto, o un collage da più foto
const daDove = (c) => (c.collage ? `collage di ${c.nomeOrigine}` : `copia di ${c.nomeOrigine}`);

function disegnaSegni(el, voce, nuovo = null) {
  el.querySelector('.segni')?.remove();
  // Una copia porta il segno del suo timbro, che non si toglie: è la strada che ha fatto
  if (voce.copia) {
    const t = timbri.find((x) => x.id === voce.copia.timbro);
    el.setAttribute('aria-label', `${voce.nome}, ${daDove(voce.copia)}${t ? `, timbro ${t.nome}` : ''}`);
    if (!t) return;
    const box = document.createElement('span');
    box.className = 'segni';
    box.setAttribute('aria-hidden', 'true');
    box.append(impronta(t));
    el.append(box);
    return;
  }
  const ts = timbriDellaFoto(voce);
  const fatta = copieDellaFoto(voce.chiave).length > 0;
  const nelProgetto = disegnaPuntina(el, voce);
  el.setAttribute('aria-label', (ts.length ? `${voce.nome}, timbri: ${ts.map((t) => t.nome).join(', ')}` : voce.nome) + (fatta ? ', copia fatta' : '') + nelProgetto);
  if (!ts.length && !fatta) return;
  const box = document.createElement('span');
  box.className = 'segni';
  box.setAttribute('aria-hidden', 'true');
  for (const t of ts) box.append(conTogli(impronta(t, t.id === nuovo), t));
  if (fatta) box.append(segnoFatta());
  el.append(box);
}
function segnoFatta() {
  const f = document.createElement('span');
  f.className = 'fatta';
  f.textContent = 'fatta';
  return f;
}

function disegnaSegniFoto(nuovo = null) {
  segniFoto.textContent = '';
  const voce = stato.voci[stato.indice];
  if (visore.hidden || !voce) return;
  if (voce.copia) {
    const t = timbri.find((x) => x.id === voce.copia.timbro);
    if (t) segniFoto.append(impronta(t));
    const di = document.createElement('span');
    di.className = 'in-progetto';
    di.textContent = daDove(voce.copia);
    segniFoto.append(di);
    return;
  }
  for (const t of timbriDellaFoto(voce)) segniFoto.append(conTogli(impronta(t, t.id === nuovo), t));
  if (copieDellaFoto(voce.chiave).length) segniFoto.append(segnoFatta());
  if (nelProgettoAperto(voce)) {
    const p = document.createElement('span');
    p.className = 'in-progetto';
    p.textContent = `nel progetto ${progettoAperto.nome}`;
    segniFoto.append(p);
  }
}

// La piccola × che compare sul segno, passando con il mouse: toglie quel timbro dalla foto
function conTogli(segno, t) {
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'togli-impronta';
  x.tabIndex = -1; // dalla tastiera si toglie con il numero del timbro
  x.dataset.timbro = t.id;
  x.textContent = '×';
  x.title = `Togli il timbro ${t.nome}`;
  const s = document.createElement('span');
  s.className = 'segno';
  s.append(segno, x);
  return s;
}
binario.addEventListener('click', (e) => {
  const x = e.target.closest('.togli-impronta');
  if (!x) return;
  e.stopPropagation();
  const indice = Number(x.closest('.miniatura').dataset.indice);
  const t = timbri.find((y) => String(y.id) === x.dataset.timbro);
  if (!t) return;
  selezionaSulProvino(indice, { fuoco: true, mostra: false });
  timbra(t, indice);
}, true);
binario.addEventListener('dblclick', (e) => { if (e.target.closest('.togli-impronta')) e.stopPropagation(); }, true);
segniFoto.addEventListener('click', (e) => {
  const x = e.target.closest('.togli-impronta');
  if (!x) return;
  const t = timbri.find((y) => String(y.id) === x.dataset.timbro);
  if (t) timbra(t, stato.indice);
  visore.focus({ preventScroll: true });
});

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
  if (voce.copia) { dici('Le copie non si timbrano: il timbro va sulla foto originale.'); return false; }
  const scheda = schedaDi(voce);
  const c = scheda.timbri.indexOf(t.id);
  const aggiunto = c < 0;
  if (aggiunto) scheda.timbri.push(t.id); else scheda.timbri.splice(c, 1);
  salvaScheda(scheda);
  lasciaSeVuota(scheda);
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
let formeInScheda = [];     // le forme del timbro, finché si sta cambiando la scheda

// ---------- Le forme di un timbro (D33): un nome e una misura in pixel ----------
const elencoFormeTimbro = document.getElementById('timbro-forme');
function disegnaFormeTimbro() {
  elencoFormeTimbro.textContent = '';
  for (const f of formeInScheda) {
    const li = document.createElement('li');
    const testo = document.createElement('span');
    testo.textContent = `${f.nome}, ${numeroIntero.format(f.w)} × ${numeroIntero.format(f.h)}`;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'dimentica';
    x.textContent = '×';
    x.setAttribute('aria-label', `Togli la forma ${f.nome}`);
    x.addEventListener('click', () => {
      formeInScheda.splice(formeInScheda.indexOf(f), 1);
      disegnaFormeTimbro();
      document.getElementById('forma-nome').focus();
    });
    li.append(testo, x);
    elencoFormeTimbro.append(li);
  }
  elencoFormeTimbro.hidden = !formeInScheda.length;
}
function aggiungiForma() {
  const campoNome = document.getElementById('forma-nome');
  const w = Number(document.getElementById('forma-larghezza').value);
  const h = Number(document.getElementById('forma-altezza').value);
  const buona = (n) => Number.isInteger(n) && n >= 16 && n <= 10000;
  if (!buona(w) || !buona(h)) {
    erroreTimbro('Scrivi la larghezza e l\'altezza della forma, in pixel interi da 16 a 10.000.');
    document.getElementById(buona(w) ? 'forma-altezza' : 'forma-larghezza').focus();
    return false;
  }
  const nome = campoNome.value.replace(/\s+/g, ' ').trim() || `${w} × ${h}`;
  if (formeInScheda.some((f) => f.nome.toLocaleLowerCase('it') === nome.toLocaleLowerCase('it'))) {
    erroreTimbro('Questo timbro ha già una forma con questo nome.');
    campoNome.focus();
    return false;
  }
  formeInScheda.push({ nome, w, h });
  timbroErrore.hidden = true;
  for (const id of ['forma-nome', 'forma-larghezza', 'forma-altezza']) document.getElementById(id).value = '';
  disegnaFormeTimbro();
  campoNome.focus();
  return true;
}
document.getElementById('cmd-aggiungi-forma').addEventListener('click', aggiungiForma);
// Invio in un campo della forma aggiunge la forma, non chiude la scheda
document.querySelector('.nuova-forma').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); aggiungiForma(); }
});

function apriSchedaTimbro(t = null) {
  if (schedaTimbri.open) schedaTimbri.close();
  inScheda = t;
  cartellaInScheda = t ? t.cartella : null;
  formeInScheda = t && t.forme ? t.forme.map((f) => ({ ...f })) : [];
  for (const id of ['forma-nome', 'forma-larghezza', 'forma-altezza']) document.getElementById(id).value = '';
  disegnaFormeTimbro();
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
  // Una forma scritta ma non ancora aggiunta: la si aggiunge, se è giusta
  const scritta = ['forma-nome', 'forma-larghezza', 'forma-altezza'].some((id) => document.getElementById(id).value.trim());
  if (scritta && !aggiungiForma()) return;
  let t = inScheda;
  if (t) {
    t.nome = nome;
    t.cartella = cartellaInScheda;
    t.forme = formeInScheda;
    await archivio.metti('timbri', t);
  } else {
    const usati = new Set(timbri.map((x) => x.inchiostro % INCHIOSTRI.length));
    let inchiostro = 0;
    while (usati.has(inchiostro % INCHIOSTRI.length) && inchiostro < INCHIOSTRI.length) inchiostro++;
    t = { nome, cartella: cartellaInScheda, inchiostro, forme: formeInScheda };
    const id = await archivio.metti('timbri', t);
    t.id = id !== undefined ? id : `m${++soloInMemoria}`;
    timbri.push(t);
  }
  schedaTimbro.close();
  disegnaPortatimbri();
  ridisegnaSegniVisibili();
  dici(inScheda ? `Il timbro ${nome} è aggiornato.` : `Il timbro ${nome} è pronto. Scegli una foto e fai clic sul timbro.`);
  elencoRack.querySelector(`.timbro[data-id="${t.id}"]`)?.focus({ focusVisible: daTastiera });
});

cmdTogliTimbro.addEventListener('click', () => chiediDiTogliereTimbro(inScheda));
function chiediDiTogliereTimbro(t) {
  inScheda = t;
  const quante = [...fotoSegnate.values()].filter((s) => s.timbri.includes(t.id)).length;
  document.getElementById('togli-timbro-testo').textContent =
    `${quante === 0 ? 'Nessuna foto ha questo timbro.' : quante === 1 ? 'Il segno sparisce da una foto.' : `Il segno sparisce da ${quante} foto.`} Le foto e le copie restano dove sono.`;
  document.getElementById('togli-timbro-titolo').textContent = `Togli il timbro ${t.nome}?`;
  confermaTogliTimbro.returnValue = '';
  confermaTogliTimbro.showModal();
}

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
  if (tavoloMostra.tipo === 'timbro' && tavoloMostra.oggetto === t) tornaAllaCartella();
  disegnaPortatimbri();
  ridisegnaSegniVisibili();
  if (schedaTimbri.open) apriElencoTimbri();
  inScheda = null;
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
    const togli = document.createElement('button');
    togli.type = 'button'; togli.className = 'chiudi togli'; togli.textContent = 'Togli';
    togli.setAttribute('aria-label', `Togli il timbro ${t.nome}`);
    togli.addEventListener('click', () => chiediDiTogliereTimbro(t));
    const testo = document.createElement('span');
    testo.append(nome, dove);
    li.append(testo, apri, cambia, togli);
    elencoTimbri.append(li);
  }
  if (!timbri.length) {
    const li = document.createElement('li');
    li.className = 'nessun-timbro';
    li.textContent = 'Non ci sono timbri.';
    elencoTimbri.append(li);
  }
  if (!schedaTimbri.open) schedaTimbri.showModal();
}

document.getElementById('cmd-nuovo-timbro').addEventListener('click', () => apriSchedaTimbro());
document.getElementById('cmd-sistema-timbri').addEventListener('click', apriElencoTimbri);
document.getElementById('cmd-timbri-nuovo').addEventListener('click', () => apriSchedaTimbro());

// ---------- Aprire un timbro: il provino delle sue foto, da tutte le cartelle ----------
// Cosa c'è sul tavolo: niente, una cartella { voci, nome }, oppure una raccolta:
// le foto di un timbro o di un progetto { tipo: 'timbro' | 'progetto', oggetto, ritorno }
let tavoloMostra = { tipo: 'vuota' };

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

const RACCOLTE = {
  timbro: { elenco: 'timbri', parola: 'Il timbro', titolo: 'Timbro', vuota: (o) => `Il timbro ${o.nome} non ha ancora foto.`, colore: (o) => inchiostroDi(o) },
  progetto: { elenco: 'progetti', parola: 'Il progetto', titolo: 'Progetto', vuota: (o) => `Il progetto ${o.nome} non ha ancora foto.`, colore: () => '' },
};

// Il provino di un timbro o di un progetto: le sue foto, da tutte le cartelle.
// Un timbro ha due viste: «da-fare», le foto senza ancora una copia per lui, e «fatte», le sue copie.
async function apriRaccolta(tipo, o, vista = null) {
  const r = RACCOLTE[tipo];
  const schede = [...fotoSegnate.values()].filter((s) => s[r.elenco].includes(o.id));
  let voci = schede.map(voceDaScheda).filter(Boolean);
  const nomeCartella = (v) => (v.cartella ? v.cartella.name : '');
  voci.sort((a, b) => confrontaNomi(nomeCartella(a), nomeCartella(b)) || confrontaNomi(a.nome, b.nome));
  let daFare = voci, fatte = [];
  if (tipo === 'timbro') {
    daFare = voci.filter((v) => !fattaPer(v.chiave, o));
    fatte = copie.filter((c) => c.timbro === o.id).sort(piuRecentiPrima).map(voceDiCopia);
    // Si torna alla vista di prima; altrimenti si parte da quello che c'è da fare
    if (!vista) vista = tavoloMostra.tipo === 'timbro' && tavoloMostra.oggetto === o ? tavoloMostra.vista : null;
    if (vista === 'da-fare' && !daFare.length && fatte.length) vista = 'fatte';
    if (vista === 'fatte' && !fatte.length) vista = 'da-fare';
    if (!vista) vista = daFare.length || !fatte.length ? 'da-fare' : 'fatte';
    voci = vista === 'fatte' ? fatte : daFare;
  }
  if (!voci.length) { dici(r.vuota(o)); return false; }
  // Le cartelle di cui il browser ha dimenticato il permesso
  const senzaPermesso = await cartelleSenzaPermesso(voci);
  const ritorno = tavoloMostra.tipo === 'cartella' ? tavoloMostra : tavoloMostra.ritorno || null;
  const stessa = tavoloMostra.tipo === tipo && tavoloMostra.oggetto === o && tavoloMostra.vista === vista;
  const scelta = stessa ? stato.voci[prov.selezionata] : null;
  mostraProvino(voci, `${r.titolo} ${o.nome}`);
  tavoloMostra = { tipo, oggetto: o, ritorno, vista };
  scriviNotaRaccolta(tipo, o, voci, senzaPermesso, ritorno, { vista, daFare: daFare.length, fatte: fatte.length });
  const i = scelta ? voci.indexOf(scelta) : -1;
  if (i > 0) selezionaSulProvino(i, { fuoco: true });
  aggiornaPortatimbri();
  notaTimbri.textContent = '';
  const quante = voci.length === 1 ? (vista === 'fatte' ? 'una copia' : 'una foto') : `${voci.length} ${vista === 'fatte' ? 'copie' : 'foto'}`;
  annuncio.textContent = `${r.parola} ${o.nome}: ${quante} sul provino.`;
  return true;
}
const apriTimbro = (t) => apriRaccolta('timbro', t);

function scriviNotaRaccolta(tipo, o, voci, senzaPermesso, ritorno, viste = null) {
  const r = RACCOLTE[tipo];
  notaProvino.textContent = '';
  const cartelle = new Set(voci.map((v) => (v.cartella ? v.cartella.name : '')));
  const b = document.createElement('b');
  b.textContent = o.nome;
  b.style.color = r.colore(o);
  const copieFatte = viste && viste.vista === 'fatte';
  const quante = voci.length === 1 ? (copieFatte ? 'una copia' : 'una foto') : `${voci.length} ${copieFatte ? 'copie' : 'foto'}`;
  const da = cartelle.size > 1 ? ` da ${cartelle.size} cartelle` : '';
  const ordine = copieFatte ? ', dalla più recente' : '';
  notaProvino.append(`${r.parola} `, b, `, ${quante}${da}${ordine}. Doppio clic su una ${copieFatte ? 'copia' : 'foto'} per guardarla in camera oscura.`);
  if (viste) notaProvino.append(' ', lingueTimbro(o, viste.daFare, viste.fatte, viste.vista));
  aggiungiRitorno(ritorno);
  aggiungiPermessi(senzaPermesso, () => apriRaccolta(tipo, o, viste && viste.vista));
}

function aggiungiRitorno(ritorno) {
  if (!ritorno) return;
  const torna = document.createElement('button');
  torna.type = 'button';
  torna.className = 'nastro torna-cartella';
  torna.textContent = ritorno.nome ? `← torna alla cartella ${ritorno.nome}` : '← torna alla cartella';
  torna.addEventListener('click', tornaAllaCartella);
  notaProvino.append(' ', torna);
}

function aggiungiPermessi(senzaPermesso, riapri) {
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
      if (p === 'granted') riapri();
      else dici(`Senza permesso non posso mostrare le foto di ${c.name}.`);
    });
    riga.append(`Per vedere le foto di ${c.name} serve il permesso. `, chiedi);
    notaProvino.append(riga);
  }
}

function tornaAllaCartella() {
  const r = tavoloMostra.ritorno;
  if (r && r.voci.length) {
    mostraProvino(r.voci, r.nome);
    tavoloMostra = r;
  } else {
    svuotaTavolo();
    tavoloMostra = { tipo: 'vuota' };
  }
  aggiornaPortatimbri();
}

// In camera oscura, una foto della raccolta che non c'è più: da qui la si toglie dal timbro o dal progetto
function aggiornaCartolinaTimbro(problema) {
  const voce = stato.voci[stato.indice];
  const t = tavoloMostra.tipo;
  const scheda = voce && fotoSegnate.get(voce.chiave);
  if (copiaSparita(voce, problema)) {
    cmdTogliSegno.hidden = false;
    cmdTogliSegno.textContent = 'Dimentica questa copia';
    return;
  }
  const mostra = (t === 'timbro' || t === 'progetto') && problema === 'sparito' && scheda && scheda[RACCOLTE[t].elenco].includes(tavoloMostra.oggetto.id);
  cmdTogliSegno.hidden = !mostra;
  if (mostra) cmdTogliSegno.textContent = t === 'timbro' ? `Togli il timbro ${tavoloMostra.oggetto.nome}` : `Togli dal progetto ${tavoloMostra.oggetto.nome}`;
}
cmdTogliSegno.addEventListener('click', async () => {
  const voce = stato.voci[stato.indice];
  if (voce && voce.copia) {
    cmdTogliSegno.hidden = true;
    await scordaCopia(voce.copia);
    dici(`Menabò non ricorda più la copia ${voce.nome}.`);
    esciDallaCameraOscura({ fuoco: false });
    if (tavoloMostra.tipo === 'copie') { if (!(await apriCopie())) tornaAllaCartella(); }
    else if (tavoloMostra.tipo === 'timbro') { if (!(await apriRaccolta('timbro', tavoloMostra.oggetto))) tornaAllaCartella(); }
    return;
  }
  if (tavoloMostra.tipo === 'timbro') timbra(tavoloMostra.oggetto, stato.indice);
  else if (tavoloMostra.tipo === 'progetto') mettiNelProgetto(tavoloMostra.oggetto, stato.indice);
  cmdTogliSegno.hidden = true;
});
