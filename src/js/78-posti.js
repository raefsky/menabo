// I posti (decisioni D24, D26, D27). Sul foglio di un progetto si disegnano a matita dei posti con un nome,
// «Copertina», «Galleria», ciascuno con le sue caselle. Con «Disponi» il foglio si allarga sul tavolo:
// le foto del progetto aspettano a lato e si trascinano nelle caselle.
// I posti stanno nel progetto, nel browser di questo computer; i file non si toccano mai.
const disponiZona = document.getElementById('disponi-zona');
const elencoPosti = document.getElementById('posti');
const inAttesa = document.getElementById('in-attesa');
const notaAttesa = document.getElementById('nota-attesa');
const notaDisponi = document.getElementById('nota-disponi');
const schedaPosto = document.getElementById('scheda-posto');
const postoNome = document.getElementById('posto-nome');
const postoCaselle = document.getElementById('posto-caselle');
const postoErrore = document.getElementById('posto-errore');
const cmdTogliPosto = document.getElementById('cmd-togli-posto');

const MAX_CASELLE = 24;
const TIPO_POSTO = 'text/x-menabo-posto';

let disponendo = null;           // il progetto sul foglio grande, o null
let primaDiDisporre = null;      // cosa c'era sul tavolo: si rimette com'era
const piccoleDeiPosti = new Map(); // chiave della foto -> URL della miniatura, oppure 'sparito', 'permesso', 'errore'

// Un posto: { id, nome, foto: [chiave o null, una per casella] }
const postiDi = (p) => (p.posti ||= []);
const casellePiene = (posto) => posto.foto.filter(Boolean).length;
const nelProgetto = (p, chiave) => { const s = fotoSegnate.get(chiave); return !!(s && s.progetti.includes(p.id)); };

function dicaDisponi(frase) {
  notaDisponi.textContent = frase;
  annuncio.textContent = frase;
}

// Le foto del progetto, nell'ordine del provino di un progetto
function vociDelProgetto(p) {
  const voci = [...fotoSegnate.values()].filter((s) => s.progetti.includes(p.id)).map(voceDaScheda).filter(Boolean);
  const nomeCartella = (v) => (v.cartella ? v.cartella.name : '');
  return voci.sort((a, b) => confrontaNomi(nomeCartella(a), nomeCartella(b)) || confrontaNomi(a.nome, b.nome));
}

// Una foto che esce dal progetto esce anche dal suo posto
function liberaDaiPosti(p, chiave) {
  let tolta = false;
  for (const posto of postiDi(p)) {
    posto.foto = posto.foto.map((c) => { if (c === chiave) { tolta = true; return null; } return c; });
  }
  if (tolta) archivio.metti('progetti', p);
  return tolta;
}

// ---------- Aprire e chiudere il foglio grande ----------
function apriDisponi(p) {
  if (!p) return;
  if (!disponendo) {
    primaDiDisporre = {
      provino: !document.getElementById('provino-zona').hidden,
      invito: !document.getElementById('invito-zona').hidden,
      oscura: !cmdOscura.hidden,
    };
  }
  disponendo = p;
  document.getElementById('provino-zona').hidden = true;
  document.getElementById('invito-zona').hidden = true;
  cmdOscura.hidden = true;
  disponiZona.hidden = false;
  document.body.classList.add('disponendo');
  document.getElementById('cmd-chiudi-disponi').textContent = primaDiDisporre.provino ? '← torna al provino' : '← torna al tavolo';
  disegnaDisponi();
  disegnaMuro();
  aggiornaCmdCollage();
  notaDisponi.textContent = '';
  if (progetti.length) notaMuro.textContent = '';
  annuncio.textContent = `Il foglio del progetto ${p.nome} è aperto sul tavolo.`;
  (elencoPosti.querySelector('.nome-posto') || document.getElementById('cmd-nuovo-posto')).focus({ preventScroll: true });
}

// Con «ridisegna» falso il provino non si ridisegna: chi chiama sta per cambiarlo comunque
function chiudiDisponi({ fuoco = true, ridisegna = true } = {}) {
  if (!disponendo) return;
  const p = disponendo;
  disponendo = null;
  disponiZona.hidden = true;
  document.body.classList.remove('disponendo');
  const prima = primaDiDisporre || {};
  document.getElementById('provino-zona').hidden = !prima.provino;
  document.getElementById('invito-zona').hidden = !prima.invito;
  cmdOscura.hidden = !prima.oscura;
  primaDiDisporre = null;
  disegnaMuro();
  aggiornaCmdCollage();
  if (prima.provino && ridisegna) {
    rimisuraProvino();
    ridisegnaSegniVisibili();
    if (fuoco) trovaFotogramma(prov.selezionata)?.focus({ preventScroll: true });
  } else if (fuoco) {
    elencoFogli.querySelector(`.foglio[data-id="${p.id}"]`)?.focus({ preventScroll: true });
  }
}

document.getElementById('cmd-chiudi-disponi').addEventListener('click', () => chiudiDisponi());
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !disponendo || document.querySelector('dialog[open]')) return;
  e.preventDefault();
  chiudiDisponi();
});

// Il bottone «Disponi», sul foglio aperto del muro
elencoFogli.addEventListener('click', (e) => {
  const b = e.target.closest('.disponi');
  if (!b) return;
  e.stopPropagation();
  const p = progetti.find((x) => stessoId(x.id, b.dataset.id));
  if (disponendo === p) chiudiDisponi(); else apriDisponi(p);
}, true);

// ---------- Disegnare il foglio grande ----------
function disegnaDisponi() {
  const p = disponendo;
  if (!p) return;
  document.getElementById('disponi-titolo').textContent = p.nome;
  const voci = vociDelProgetto(p);
  const perChiave = new Map(voci.map((v) => [v.chiave, v]));
  const sistemate = new Set();
  elencoPosti.textContent = '';
  for (const posto of postiDi(p)) {
    const li = document.createElement('li');
    li.className = 'posto';
    li.dataset.posto = posto.id;
    const testa = document.createElement('div');
    testa.className = 'posto-testa';
    const nome = document.createElement('button');
    nome.type = 'button';
    nome.className = 'nome-posto';
    nome.textContent = posto.nome;
    nome.setAttribute('aria-label', `Il posto ${posto.nome}: cambia il nome o le caselle`);
    nome.addEventListener('click', () => apriSchedaPosto(posto));
    const conta = document.createElement('span');
    conta.className = 'conta-posto';
    const caselle = document.createElement('ul');
    caselle.className = 'caselle';
    caselle.setAttribute('aria-label', `Le caselle del posto ${posto.nome}`);
    let piene = 0;
    posto.foto.forEach((chiave, n) => {
      const c = document.createElement('li');
      c.className = 'casella';
      c.dataset.posto = posto.id;
      c.dataset.casella = n;
      const voce = chiave && nelProgetto(p, chiave) ? perChiave.get(chiave) : null;
      if (voce) {
        piene++;
        sistemate.add(chiave);
        c.classList.add('piena');
        c.append(provina(voce, `${voce.nome}, nel posto ${posto.nome}, casella ${n + 1}`));
      } else {
        c.textContent = posto.foto.length > 1 ? String(n + 1) : '';
        c.setAttribute('aria-label', `Casella ${n + 1} del posto ${posto.nome}, vuota`);
      }
      caselle.append(c);
    });
    conta.textContent = piene === posto.foto.length ? (piene === 1 ? 'pieno' : `tutte e ${piene}`) : `${piene} di ${posto.foto.length}`;
    conta.classList.toggle('pieno', piene === posto.foto.length);
    testa.append(nome, conta);
    li.append(testa, caselle);
    elencoPosti.append(li);
  }
  inAttesa.textContent = '';
  const aspettano = voci.filter((v) => !sistemate.has(v.chiave));
  aspettano.forEach((v, n) => {
    const li = document.createElement('li');
    li.style.setProperty('--storto', `${((n * 5 + v.nome.length) % 5) - 2}deg`);
    li.append(provina(v, `${v.nome}, aspetta un posto`));
    inAttesa.append(li);
  });
  if (!voci.length) notaAttesa.textContent = 'Il progetto non ha ancora foto. Torna al provino e premi P su una foto.';
  else if (!aspettano.length) notaAttesa.textContent = 'Tutte le foto hanno un posto.';
  else if (!postiDi(p).length) notaAttesa.textContent = 'Disegna un posto sul foglio, poi trascina le foto nelle sue caselle.';
  else notaAttesa.textContent = '';
}

// Una piccola foto da trascinare
function provina(voce, etichetta) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'provina';
  b.draggable = true;
  b.dataset.chiave = voce.chiave;
  b.setAttribute('aria-label', etichetta);
  b.title = voce.nome;
  mettiPiccola(b, voce);
  return b;
}

function mettiPiccola(b, voce) {
  const valore = piccoleDeiPosti.get(voce.chiave);
  b.textContent = '';
  if (valore && valore.startsWith('blob:')) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = valore;
    b.append(img);
    return;
  }
  const vuota = document.createElement('span');
  vuota.className = 'vuota';
  vuota.textContent = valore === 'sparito' ? 'Non c\'è più' : valore === 'permesso' ? 'Serve il permesso' : valore === 'errore' ? voce.nome : '';
  b.append(vuota);
  if (!valore) preparaPiccola(voce);
}

const piccoleInLavoro = new Set();
async function preparaPiccola(voce) {
  if (piccoleInLavoro.has(voce.chiave)) return;
  piccoleInLavoro.add(voce.chiave);
  let valore;
  try {
    const file = await voce.prendi();
    let bitmap;
    try { bitmap = await createImageBitmap(file, { resizeHeight: ALTEZZA_PICCOLA, resizeQuality: 'medium' }); }
    catch { bitmap = await createImageBitmap(file); }
    const scala = Math.min(1, ALTEZZA_PICCOLA / bitmap.height);
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(bitmap.width * scala));
    tela.height = Math.max(1, Math.round(bitmap.height * scala));
    tela.getContext('2d').drawImage(bitmap, 0, 0, tela.width, tela.height);
    bitmap.close();
    const blob = await new Promise((ok) => tela.toBlob(ok, 'image/webp', 0.8));
    valore = blob ? URL.createObjectURL(blob) : 'errore';
  } catch (errore) {
    valore = errore && errore.message === 'permesso' ? 'permesso' : errore && errore.name === 'NotFoundError' ? 'sparito' : 'errore';
  }
  piccoleInLavoro.delete(voce.chiave);
  piccoleDeiPosti.set(voce.chiave, valore);
  for (const b of disponiZona.querySelectorAll('.provina')) if (b.dataset.chiave === voce.chiave) mettiPiccola(b, voce);
}

// ---------- Trascinare le foto ----------
let inViaggio = null; // { chiave, posto, casella } da dove parte la foto; posto null se aspettava a lato

disponiZona.addEventListener('dragstart', (e) => {
  const b = e.target.closest && e.target.closest('.provina');
  if (!b) return;
  const casella = b.closest('.casella');
  inViaggio = { chiave: b.dataset.chiave, posto: casella ? casella.dataset.posto : null, casella: casella ? Number(casella.dataset.casella) : -1 };
  e.dataTransfer.setData(TIPO_POSTO, b.dataset.chiave);
  e.dataTransfer.effectAllowed = 'move';
  b.classList.add('trascinata');
  document.body.classList.add('trascina-foto'); // i fogli del muro si fanno vedere: ci si può spostare la foto
});
disponiZona.addEventListener('dragend', () => {
  inViaggio = null;
  for (const el of disponiZona.querySelectorAll('.trascinata, .sopra')) el.classList.remove('trascinata', 'sopra');
});

const bersaglio = (e) => (e.target.closest && (e.target.closest('.casella') || e.target.closest('.lato-foglio'))) || null;
disponiZona.addEventListener('dragover', (e) => {
  const b = bersaglio(e);
  if (!b || !e.dataTransfer.types.includes(TIPO_POSTO)) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  for (const el of disponiZona.querySelectorAll('.sopra')) if (el !== b) el.classList.remove('sopra');
  b.classList.add('sopra');
});
disponiZona.addEventListener('dragleave', (e) => {
  const b = bersaglio(e);
  if (b && !b.contains(e.relatedTarget)) b.classList.remove('sopra');
});
disponiZona.addEventListener('drop', (e) => {
  const b = bersaglio(e);
  if (!b || !inViaggio) return;
  e.preventDefault();
  const viaggio = inViaggio;
  inViaggio = null;
  if (b.classList.contains('casella')) portaNellaCasella(viaggio, b.dataset.posto, Number(b.dataset.casella));
  else riportaALato(viaggio);
});

const postoPerId = (p, id) => postiDi(p).find((x) => String(x.id) === String(id));

// La foto va nella casella; se la casella era occupata, chi c'era prende il posto da cui arriva la nuova
function portaNellaCasella(viaggio, idPosto, n) {
  const p = disponendo;
  const posto = postoPerId(p, idPosto);
  if (!posto || n < 0 || n >= posto.foto.length) return;
  const voce = vociDelProgetto(p).find((v) => v.chiave === viaggio.chiave);
  if (!voce) return;
  const prima = posto.foto[n] && nelProgetto(p, posto.foto[n]) ? posto.foto[n] : null;
  if (prima === viaggio.chiave) return;
  const da = viaggio.posto !== null ? postoPerId(p, viaggio.posto) : null;
  if (da) da.foto[viaggio.casella] = prima; // scambio: chi c'era va dove era la nuova
  else liberaDaiPosti(p, viaggio.chiave);
  posto.foto[n] = viaggio.chiave;
  archivio.metti('progetti', p);
  disegnaDisponi();
  const nomePrima = prima ? (vociDelProgetto(p).find((v) => v.chiave === prima) || {}).nome : '';
  dicaDisponi(`${voce.nome} è al posto ${posto.nome}.${prima ? ` ${nomePrima} ${da ? 'si è spostata al suo posto' : 'torna ad aspettare a lato'}.` : ''}`);
  elencoPosti.querySelector(`.casella[data-posto="${posto.id}"][data-casella="${n}"] .provina`)?.focus({ preventScroll: true });
}

function riportaALato(viaggio) {
  if (viaggio.posto === null) return;
  const p = disponendo;
  const voce = vociDelProgetto(p).find((v) => v.chiave === viaggio.chiave);
  liberaDaiPosti(p, viaggio.chiave);
  disegnaDisponi();
  if (voce) dicaDisponi(`${voce.nome} aspetta di nuovo a lato.`);
}

// ---------- La scheda di un posto: crearlo, cambiarlo, toglierlo ----------
let postoInScheda = null;
function apriSchedaPosto(posto = null) {
  postoInScheda = posto;
  document.getElementById('posto-titolo').textContent = posto ? `Il posto ${posto.nome}` : 'Nuovo posto';
  postoNome.value = posto ? posto.nome : '';
  postoCaselle.value = posto ? posto.foto.length : 1;
  postoErrore.hidden = true;
  cmdTogliPosto.hidden = !posto;
  document.getElementById('posto-nota').textContent = posto
    ? 'Una casella per ogni foto. Se le caselle diminuiscono, le foto in più tornano ad aspettare a lato.'
    : 'Una casella per ogni foto. Le caselle vuote restano disegnate a matita.';
  schedaPosto.showModal();
  postoNome.focus();
}

document.getElementById('cmd-nuovo-posto').addEventListener('click', () => apriSchedaPosto());

document.getElementById('modulo-posto').addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'lascia') return;
  e.preventDefault();
  const p = disponendo;
  if (!p) { schedaPosto.close(); return; }
  const nome = postoNome.value.replace(/\s+/g, ' ').trim();
  const quante = Number(postoCaselle.value);
  const errore = (frase, campo = postoNome) => { postoErrore.textContent = frase; postoErrore.hidden = false; campo.focus(); };
  if (!nome) { errore('Scrivi un nome per il posto.'); return; }
  if (postiDi(p).some((x) => x !== postoInScheda && x.nome.toLocaleLowerCase('it') === nome.toLocaleLowerCase('it'))) {
    errore('Su questo foglio c\'è già un posto con questo nome.');
    return;
  }
  if (!Number.isInteger(quante) || quante < 1 || quante > MAX_CASELLE) {
    errore(`Scrivi quante foto, da 1 a ${MAX_CASELLE}.`, postoCaselle);
    return;
  }
  let posto = postoInScheda;
  let frase;
  if (posto) {
    const tornano = posto.foto.slice(quante).filter((c) => c && nelProgetto(p, c)).length;
    posto.nome = nome;
    posto.foto = Array.from({ length: quante }, (_, i) => posto.foto[i] || null);
    frase = `Il posto ${nome} ha ${quante === 1 ? 'una casella' : `${quante} caselle`}.`;
    if (tornano) frase += tornano === 1 ? ' Una foto torna ad aspettare a lato.' : ` ${tornano} foto tornano ad aspettare a lato.`;
  } else {
    const ultimo = postiDi(p).reduce((m, x) => Math.max(m, x.id), 0);
    posto = { id: ultimo + 1, nome, foto: Array(quante).fill(null) };
    postiDi(p).push(posto);
    frase = `Sul foglio c'è il posto ${nome}. Trascina una foto in una casella.`;
  }
  archivio.metti('progetti', p);
  schedaPosto.close();
  disegnaDisponi();
  dicaDisponi(frase);
  elencoPosti.querySelector(`.posto[data-posto="${posto.id}"] .nome-posto`)?.focus({ preventScroll: true });
});

cmdTogliPosto.addEventListener('click', () => {
  const p = disponendo;
  const posto = postoInScheda;
  if (!p || !posto) return;
  const n = posto.foto.filter((c) => c && nelProgetto(p, c)).length;
  postiDi(p).splice(postiDi(p).indexOf(posto), 1);
  archivio.metti('progetti', p);
  schedaPosto.close();
  disegnaDisponi();
  dicaDisponi(`Il posto ${posto.nome} è stato cancellato.${n ? (n === 1 ? ' La sua foto aspetta a lato.' : ` Le sue ${n} foto aspettano a lato.`) : ''}`);
  document.getElementById('cmd-nuovo-posto').focus({ preventScroll: true });
});
