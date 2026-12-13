// I progetti (decisioni D17, D24, D25). Un progetto è un foglio di menabò appeso al muro del tavolo:
// «Episodio 12», «Fumetto, capitolo 3». Un clic lo stacca dal muro e lo apre; le foto si mettono dentro
// trascinandole sul foglio o con il tasto P; un doppio clic mostra tutte le sue foto.
// Come i timbri, i progetti si ricordano nel browser di questo computer; i file non si toccano mai.
const elencoFogli = document.getElementById('fogli');
const notaMuro = document.getElementById('nota-muro');
const schedaProgetto = document.getElementById('scheda-progetto');
const progettoNome = document.getElementById('progetto-nome');
const progettoErrore = document.getElementById('progetto-errore');
const cmdTogliProgetto = document.getElementById('cmd-togli-progetto');
const confermaTogliProgetto = document.getElementById('conferma-togli-progetto');

const CHIAVE_APERTO = 'menabo-progetto-aperto';
let progettoAperto = null;

const fotoDelProgetto = (p) => [...fotoSegnate.values()].filter((s) => s.progetti.includes(p.id)).length;
const quanteFoto = (n) => (n === 0 ? 'vuoto' : n === 1 ? 'una foto' : `${n} foto`);
const stessoId = (a, b) => String(a) === String(b);

function diciMuro(frase) {
  notaMuro.textContent = frase;
  annuncio.textContent = frase;
}

// ---------- Il muro ----------
function disegnaMuro() {
  if (!progettoAperto) {
    let salvato = null;
    try { salvato = localStorage.getItem(CHIAVE_APERTO); } catch { /* niente memoria: nessun progetto aperto */ }
    progettoAperto = progetti.find((p) => stessoId(p.id, salvato)) || null;
  }
  if (progettoAperto && !progetti.includes(progettoAperto)) progettoAperto = null;
  elencoFogli.textContent = '';
  progetti.forEach((p, n) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'foglio';
    b.dataset.id = p.id;
    const aperto = p === progettoAperto;
    b.setAttribute('aria-pressed', String(aperto));
    const quante = quanteFoto(fotoDelProgetto(p));
    b.setAttribute('aria-label', `Progetto ${p.nome}, ${quante}`);
    // ogni foglio è appeso un po' storto, sempre allo stesso modo
    b.style.setProperty('--storto', `${((n * 7 + p.nome.length * 3) % 7) - 3}deg`);
    b.innerHTML = `<span class="puntina-muro" aria-hidden="true"></span>
      <span class="nome-foglio"></span><span class="conta-foglio" aria-hidden="true"></span>
      <svg class="schizzo" viewBox="0 0 60 26" aria-hidden="true" focusable="false"><path d="M2 2 H28 V24 H2 Z M33 2 H58 V11 H33 Z M33 15 H58 V24 H33 Z"/></svg>`;
    b.querySelector('.nome-foglio').textContent = p.nome;
    b.querySelector('.conta-foglio').textContent = quante;
    li.append(b);
    if (aperto) {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'disponi';
      d.dataset.id = p.id;
      d.textContent = 'Disponi';
      d.setAttribute('aria-label', `Disponi le foto del progetto ${p.nome} nei posti`);
      d.setAttribute('aria-expanded', String(disponendo === p));
      const cambia = document.createElement('button');
      cambia.type = 'button';
      cambia.className = 'cambia-foglio';
      cambia.dataset.id = p.id;
      cambia.textContent = 'Cambia';
      cambia.setAttribute('aria-label', `Cambia il nome o togli il progetto ${p.nome}`);
      cambia.addEventListener('click', (e) => { e.stopPropagation(); apriSchedaProgetto(p); });
      // «Collage»: le foto del progetto sul tavolo luminoso (D36)
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'collage-foglio';
      c.dataset.id = p.id;
      c.textContent = 'Collage';
      c.setAttribute('aria-label', `Fai un collage con le foto del progetto ${p.nome}`);
      c.addEventListener('click', (e) => {
        e.stopPropagation();
        const voci = vociDelProgetto(p);
        if (voci.length < 2) { diciMuro(`Per un collage servono almeno due foto nel progetto ${p.nome}.`); return; }
        apriLuminoso(voci, `Collage del progetto «${p.nome}»`, c);
      });
      li.append(cambia, d, c);
    }
    elencoFogli.append(li);
  });
  if (!progetti.length) notaMuro.textContent = 'Un foglio per ogni progetto: un episodio, un articolo, un capitolo.';
  else if (notaMuro.textContent.startsWith('Un foglio per ogni')) notaMuro.textContent = '';
}

function apriSulTavolo(p) {
  progettoAperto = p;
  try {
    if (p) localStorage.setItem(CHIAVE_APERTO, String(p.id)); else localStorage.removeItem(CHIAVE_APERTO);
  } catch { /* vale finché la pagina resta aperta */ }
  if (disponendo && disponendo !== p) { if (p) apriDisponi(p); else chiudiDisponi({ fuoco: false }); }
  disegnaMuro();
  ridisegnaSegniVisibili();
}

let ultimoClicFoglio = null; // come per i timbri: il doppio clic apre sempre il progetto
elencoFogli.addEventListener('click', (e) => {
  const b = e.target.closest('.foglio');
  if (!b) return;
  const p = progetti.find((x) => stessoId(x.id, b.dataset.id));
  if (e.altKey) { apriSchedaProgetto(p); return; }
  if (e.detail > 1 && ultimoClicFoglio && ultimoClicFoglio.p === p) { ultimoClicFoglio.doppio = true; return; }
  ultimoClicFoglio = { p, doppio: false };
  if (progettoAperto === p) {
    apriSulTavolo(null);
    diciMuro(`Il progetto ${p.nome} è tornato sul muro.`);
  } else {
    apriSulTavolo(p);
    diciMuro(`Il progetto ${p.nome} è aperto. Premi P su una foto per metterla dentro, o trascinala sul foglio.`);
  }
  elencoFogli.querySelector(`.foglio[data-id="${p.id}"]`)?.focus({ focusVisible: daTastiera });
});
elencoFogli.addEventListener('dblclick', async (e) => {
  const b = e.target.closest('.foglio');
  if (!b || e.altKey || !ultimoClicFoglio || !ultimoClicFoglio.doppio) return;
  const p = ultimoClicFoglio.p;
  ultimoClicFoglio = null;
  if (!stessoId(p.id, b.dataset.id)) return;
  if (progettoAperto !== p) apriSulTavolo(p);
  if (disponendo) chiudiDisponi({ fuoco: false, ridisegna: false });
  if (await apriRaccolta('progetto', p)) notaMuro.textContent = ''; // la nota del provino dice già tutto
  else diciMuro(`Il progetto ${p.nome} non ha ancora foto.`);
});

// ---------- Mettere una foto nel progetto ----------
// Senza "soloAggiungi" il tasto P mette e toglie; trascinando si mette soltanto.
function mettiNelProgetto(p, indice = indiceScelto(), soloAggiungi = false) {
  const voce = indice >= 0 ? stato.voci[indice] : null;
  if (voce && voce.copia) { diciMuro('Nei progetti vanno le foto originali, non le copie.'); return false; }
  if (!p) { diciMuro('Apri prima un progetto: fai clic su un foglio del muro.'); return false; }
  if (!voce) { diciMuro('Scegli prima una foto sul provino.'); return false; }
  const scheda = schedaDi(voce);
  const c = scheda.progetti.indexOf(p.id);
  if (c >= 0 && soloAggiungi) { diciMuro(`${voce.nome} è già nel progetto ${p.nome}.`); return false; }
  if (c < 0) scheda.progetti.push(p.id); else { scheda.progetti.splice(c, 1); liberaDaiPosti(p, voce.chiave); }
  if (disponendo === p) disegnaDisponi();
  salvaScheda(scheda);
  lasciaSeVuota(scheda);
  const el = trovaFotogramma(indice);
  if (el) disegnaSegni(el, voce);
  disegnaSegniFoto();
  disegnaMuro();
  const foglio = elencoFogli.querySelector(`.foglio[data-id="${p.id}"]`);
  if (foglio && c < 0) { foglio.classList.remove('riceve'); void foglio.offsetWidth; foglio.classList.add('riceve'); }
  diciMuro(c < 0 ? `${voce.nome} è nel progetto ${p.nome}.` : `${voce.nome} è uscita dal progetto ${p.nome}.`);
  return true;
}

// Dal foglio grande a un altro foglio del muro: la foto cambia progetto (D31)
function spostaNelProgetto(chiave, da, a) {
  const scheda = fotoSegnate.get(chiave);
  if (!scheda || !da || !a || da === a || !scheda.progetti.includes(da.id)) return false;
  const nome = scheda.nome;
  scheda.progetti.splice(scheda.progetti.indexOf(da.id), 1);
  liberaDaiPosti(da, chiave);
  const giaLi = scheda.progetti.includes(a.id);
  if (!giaLi) scheda.progetti.push(a.id);
  salvaScheda(scheda);
  if (disponendo === da) disegnaDisponi();
  disegnaMuro();
  ridisegnaSegniVisibili();
  const foglio = elencoFogli.querySelector(`.foglio[data-id="${a.id}"]`);
  if (foglio) { foglio.classList.remove('riceve'); void foglio.offsetWidth; foglio.classList.add('riceve'); }
  const frase = giaLi ? `${nome} era già nel progetto ${a.nome}: è uscita da ${da.nome}.` : `${nome} è passata dal progetto ${da.nome} al progetto ${a.nome}.`;
  if (disponendo) dicaDisponi(frase); else diciMuro(frase);
  return true;
}

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.key.toLowerCase() !== 'p') return;
  if (document.querySelector('dialog[open]') || document.body.classList.contains('sistemando') || disponendo) return;
  if (e.target.closest && e.target.closest('input, textarea')) return;
  if (indiceScelto() < 0 && !progettoAperto) return;
  e.preventDefault();
  mettiNelProgetto(progettoAperto);
});

// La puntina: la foto sta nel progetto aperto
function disegnaPuntina(el, voce) {
  el.querySelector('.puntina')?.remove();
  const scheda = voce && fotoSegnate.get(voce.chiave);
  if (!progettoAperto || !scheda || !scheda.progetti.includes(progettoAperto.id)) return '';
  const puntina = document.createElement('span');
  puntina.className = 'puntina';
  puntina.setAttribute('aria-hidden', 'true');
  el.append(puntina);
  return `, nel progetto ${progettoAperto.nome}`;
}
function nelProgettoAperto(voce) {
  const scheda = voce && fotoSegnate.get(voce.chiave);
  return !!(progettoAperto && scheda && scheda.progetti.includes(progettoAperto.id));
}

// Trascinare un fotogramma su un foglio del muro
binario.addEventListener('dragstart', (e) => {
  const el = e.target.closest && e.target.closest('.miniatura');
  if (!el) return;
  e.dataTransfer.setData('text/x-menabo-foto', el.dataset.indice);
  e.dataTransfer.effectAllowed = 'copy';
  document.body.classList.add('trascina-foto');
});
document.addEventListener('dragend', () => document.body.classList.remove('trascina-foto'));
elencoFogli.addEventListener('dragover', (e) => {
  const b = e.target.closest('.foglio');
  if (!b) return;
  const daFoglio = e.dataTransfer.types.includes('text/x-menabo-posto');
  if (!daFoglio && !e.dataTransfer.types.includes('text/x-menabo-foto')) return;
  if (daFoglio && disponendo && stessoId(disponendo.id, b.dataset.id)) return; // è già lì
  e.preventDefault();
  e.dataTransfer.dropEffect = daFoglio ? 'move' : 'copy';
  b.classList.add('sopra');
});
elencoFogli.addEventListener('dragleave', (e) => {
  const b = e.target.closest('.foglio');
  if (b && !b.contains(e.relatedTarget)) b.classList.remove('sopra');
});
elencoFogli.addEventListener('drop', (e) => {
  const b = e.target.closest('.foglio');
  if (!b) return;
  e.preventDefault();
  b.classList.remove('sopra');
  document.body.classList.remove('trascina-foto');
  const p = progetti.find((x) => stessoId(x.id, b.dataset.id));
  if (e.dataTransfer.types.includes('text/x-menabo-posto')) {
    spostaNelProgetto(e.dataTransfer.getData('text/x-menabo-posto'), disponendo, p);
    return;
  }
  const indice = Number(e.dataTransfer.getData('text/x-menabo-foto'));
  if (!p || Number.isNaN(indice)) return;
  mettiNelProgetto(p, indice, true);
});

// ---------- La scheda di un progetto: crearlo, cambiargli nome, toglierlo ----------
let progettoInScheda = null;
function apriSchedaProgetto(p = null) {
  progettoInScheda = p;
  document.getElementById('progetto-titolo').textContent = p ? `Il progetto ${p.nome}` : 'Nuovo progetto';
  progettoNome.value = p ? p.nome : '';
  progettoErrore.hidden = true;
  cmdTogliProgetto.hidden = !p;
  schedaProgetto.showModal();
  progettoNome.focus();
}

document.getElementById('modulo-progetto').addEventListener('submit', async (e) => {
  if (e.submitter && e.submitter.value === 'lascia') return;
  e.preventDefault();
  const nome = progettoNome.value.replace(/\s+/g, ' ').trim();
  const errore = (frase) => { progettoErrore.textContent = frase; progettoErrore.hidden = false; progettoNome.focus(); };
  if (!nome) { errore('Scrivi un nome per il progetto.'); return; }
  if (progetti.some((p) => p !== progettoInScheda && p.nome.toLocaleLowerCase('it') === nome.toLocaleLowerCase('it'))) {
    errore('C\'è già un progetto con questo nome.');
    return;
  }
  let p = progettoInScheda;
  if (p) {
    p.nome = nome;
    await archivio.metti('progetti', p);
  } else {
    p = { nome, creato: Date.now() };
    const id = await archivio.metti('progetti', p);
    p.id = id !== undefined ? id : `m${++soloInMemoria}`;
    progetti.push(p);
  }
  schedaProgetto.close();
  if (progettoInScheda) {
    if (disponendo === p) disegnaDisponi();
    disegnaMuro();
    ridisegnaSegniVisibili();
    diciMuro(`Il progetto si chiama ${nome}.`);
  } else {
    apriSulTavolo(p);
    diciMuro(`Il progetto ${nome} è aperto. Premi P su una foto per metterla dentro, o trascinala sul foglio.`);
  }
  elencoFogli.querySelector(`.foglio[data-id="${p.id}"]`)?.focus({ focusVisible: daTastiera });
});

cmdTogliProgetto.addEventListener('click', () => {
  const p = progettoInScheda;
  const n = fotoDelProgetto(p);
  document.getElementById('togli-progetto-titolo').textContent = `Togli il progetto ${p.nome}?`;
  document.getElementById('togli-progetto-testo').textContent =
    `${n === 0 ? 'Il progetto è vuoto.' : n === 1 ? 'Dentro c\'è una foto.' : `Dentro ci sono ${n} foto.`} Il foglio sparisce dal muro; le foto e le copie restano dove sono.`;
  confermaTogliProgetto.returnValue = '';
  confermaTogliProgetto.showModal();
});

confermaTogliProgetto.addEventListener('close', async () => {
  if (confermaTogliProgetto.returnValue !== 'togli' || !progettoInScheda) return;
  const p = progettoInScheda;
  schedaProgetto.close();
  if (disponendo === p) chiudiDisponi({ fuoco: false });
  progetti.splice(progetti.indexOf(p), 1);
  await archivio.togli('progetti', p.id);
  for (const s of [...fotoSegnate.values()]) {
    const c = s.progetti.indexOf(p.id);
    if (c >= 0) { s.progetti.splice(c, 1); salvaScheda(s); lasciaSeVuota(s); }
  }
  if (tavoloMostra.tipo === 'progetto' && tavoloMostra.oggetto === p) tornaAllaCartella();
  if (progettoAperto === p) apriSulTavolo(null); else disegnaMuro();
  diciMuro(`Il progetto ${p.nome} è stato tolto. Le foto sono dove erano.`);
});

document.getElementById('cmd-nuovo-progetto').addEventListener('click', () => apriSchedaProgetto());

// ---------- Le cartelle recenti, sul tavolo vuoto ----------
const recenti = document.getElementById('recenti');
const elencoRecenti = document.getElementById('elenco-recenti');
const QUANTE_RECENTI = 5;

function disegnaRecenti() {
  elencoRecenti.textContent = '';
  const ultime = [...cartelleNote.values()].filter((c) => c.aperta).sort((a, b) => b.aperta - a.aperta).slice(0, QUANTE_RECENTI);
  recenti.hidden = modoRidotto || !ultime.length;
  for (const c of ultime) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'recente';
    b.textContent = c.nome;
    b.setAttribute('aria-label', `Riapri la cartella ${c.nome}`);
    b.addEventListener('click', () => riapriCartella(c));
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'dimentica';
    x.textContent = '×';
    x.setAttribute('aria-label', `Dimentica la cartella ${c.nome}`);
    x.title = 'Dimentica';
    x.addEventListener('click', () => dimenticaCartelle([c]));
    li.append(b, x);
    elencoRecenti.append(li);
  }
}

// Dimenticare una cartella recente: sparisce il ricordo. Se timbri o progetti hanno foto di quella
// cartella, Menabò tiene solo quello che serve a ritrovarle; altrimenti la dimentica del tutto.
function dimenticaCartelle(quali) {
  for (const c of quali) {
    const serve = [...fotoSegnate.values()].some((s) => s.cartellaId === c.id);
    if (serve) { c.aperta = 0; archivio.metti('cartelle', c); }
    else { cartelleNote.delete(c.id); archivio.togli('cartelle', c.id); }
  }
  disegnaRecenti();
  const frase = quali.length === 1 ? `Menabò ha dimenticato la cartella ${quali[0].nome}. Sul computer non cambia niente.` : 'Menabò ha dimenticato le cartelle recenti. Sul computer non cambia niente.';
  annuncio.textContent = frase;
  const prossima = elencoRecenti.querySelector('.recente');
  (prossima || document.getElementById('cmd-apri-grande')).focus({ preventScroll: true });
}
document.getElementById('cmd-dimentica-recenti').addEventListener('click', () => dimenticaCartelle([...cartelleNote.values()].filter((c) => c.aperta)));

async function riapriCartella(c) {
  nascondiEtichetta();
  let permesso = 'granted';
  try {
    if (c.handle.queryPermission && (await c.handle.queryPermission({ mode: 'read' })) !== 'granted') {
      permesso = await c.handle.requestPermission({ mode: 'read' });
    }
  } catch { permesso = 'denied'; }
  if (permesso !== 'granted') {
    mostraInvito(`Senza permesso non posso aprire la cartella ${c.nome}.\nRiprova, e rispondi di sì al browser.`);
    return;
  }
  await leggiCartella(c.handle);
}
