// Le squadrette (decisioni D18, D32, D33). Due squadre di cartone a L su due angoli opposti della foto:
// trascinandone una il taglio cambia, trascinando dentro il taglio lo si sposta; fuori la foto si scurisce.
// Le forme dei timbri tengono le proporzioni e danno la misura della copia.
// Il taglio è un passo della storia, come ruotare e raddrizzare: si annulla, e l'originale non cambia.
const cmdSquadrette = document.getElementById('cmd-squadrette');
const squadre = document.getElementById('squadre');
const taglioEl = document.getElementById('taglio');
const formeEl = document.getElementById('forme');
const elencoForme = document.getElementById('elenco-forme');
const misuraTaglio = document.getElementById('misura-taglio');

let squadrando = false;
const INTERA = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });
const MINIMO = 0.04; // il taglio più piccolo, in frazione della foto
const LIBERA = Object.freeze({ nome: 'Libera' });

function apriSquadrette(aperto) {
  if (aperto && !righello.hidden) apriRighello(false);
  if (!aperto && proposteAperte) { proposteAperte = false; cmdProposte.setAttribute('aria-pressed', 'false'); fogliettoProposte.hidden = true; }
  squadrando = aperto;
  squadre.hidden = !aperto;
  formeEl.hidden = !aperto;
  cmdSquadrette.setAttribute('aria-pressed', String(aperto));
  if (aperto) disegnaForme();
  if (!bancoLavoro.hidden) disegnaDopo();
}
cmdSquadrette.addEventListener('click', () => {
  const apri = !squadrando;
  apriSquadrette(apri);
  if (apri) taglioEl.focus({ preventScroll: true });
  annuncio.textContent = apri ? 'Le squadrette sono sulla foto. Trascinale, oppure usa le frecce.' : 'Squadrette messe via.';
});

// Le misure della foto girata e raddrizzata (il taglio si misura su di lei)
const misuraGirata = (o) => misureOrientate(foto.naturalWidth, foto.naturalHeight, o);

function posizionaSquadre(o) {
  const t = o.taglio || INTERA;
  taglioEl.style.left = `${t.x * 100}%`;
  taglioEl.style.top = `${t.y * 100}%`;
  taglioEl.style.width = `${t.w * 100}%`;
  taglioEl.style.height = `${t.h * 100}%`;
  const f = misureFinali(foto.naturalWidth, foto.naturalHeight, o);
  const parole = `${numeroIntero.format(f.w)} × ${numeroIntero.format(f.h)} pixel`;
  misuraTaglio.textContent = parole;
  taglioEl.setAttribute('aria-label', `Taglio della foto: ${parole}${o.forma ? `, forma ${o.forma.nome}` : ''}`);
}

// Il rapporto del taglio in frazioni (w / h) che dà le proporzioni della forma in pixel
function rapportoInFrazioni(o) {
  if (!o.forma) return null;
  const m = misuraGirata(o);
  return (o.forma.w / o.forma.h) / (m.w / m.h);
}

// Un angolo si sposta, quello opposto resta fermo. Con una forma, le proporzioni restano quelle.
function spostaAngolo(t, angolo, dx, dy, k) {
  if (angolo === 'alto') {
    const x2 = t.x + t.w, y2 = t.y + t.h;
    let w = stringi(x2 - (t.x + dx), MINIMO, x2), h = stringi(y2 - (t.y + dy), MINIMO, y2);
    if (k) { w = Math.min(Math.max(w, h * k), x2, y2 * k); w = Math.max(w, MINIMO * Math.max(1, k)); h = w / k; }
    return { x: x2 - w, y: y2 - h, w, h };
  }
  let w = stringi(t.w + dx, MINIMO, 1 - t.x), h = stringi(t.h + dy, MINIMO, 1 - t.y);
  if (k) { w = Math.min(Math.max(w, h * k), 1 - t.x, (1 - t.y) * k); w = Math.max(w, MINIMO * Math.max(1, k)); h = w / k; }
  return { x: t.x, y: t.y, w, h };
}
const spostaTaglio = (t, dx, dy) => ({ ...t, x: stringi(t.x + dx, 0, 1 - t.w), y: stringi(t.y + dy, 0, 1 - t.h) });
const stessoTaglio = (a, b) => ['x', 'y', 'w', 'h'].every((c) => Math.abs((a || INTERA)[c] - (b || INTERA)[c]) < 1e-6);
// Un taglio grande come la foto non è un taglio
const tieni = (t) => (stessoTaglio(t, INTERA) ? null : t);

// ---------- Con il mouse ----------
let presaSquadra = null; // { angolo, inizio: taglio, px, py, w, h, id }
taglioEl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  taglioEl.focus({ preventScroll: true });
  const r = dopo.getBoundingClientRect();
  presaSquadra = { angolo: e.target.dataset.angolo || 'sposta', inizio: attuale().taglio || INTERA, px: e.clientX, py: e.clientY, w: r.width, h: r.height, id: e.pointerId };
  taglioEl.setPointerCapture(e.pointerId);
  document.body.classList.add('squadrando');
});
taglioEl.addEventListener('pointermove', (e) => {
  if (!presaSquadra || e.pointerId !== presaSquadra.id) return;
  const dx = (e.clientX - presaSquadra.px) / presaSquadra.w, dy = (e.clientY - presaSquadra.py) / presaSquadra.h;
  const o = attuale();
  const t = presaSquadra.angolo === 'sposta' ? spostaTaglio(presaSquadra.inizio, dx, dy) : spostaAngolo(presaSquadra.inizio, presaSquadra.angolo, dx, dy, rapportoInFrazioni(o));
  anteprima = { ...o, taglio: t };
  posizionaSquadre(anteprima);
});
function lasciaPresa(e) {
  if (!presaSquadra || e.pointerId !== presaSquadra.id) return;
  presaSquadra = null;
  document.body.classList.remove('squadrando');
  const t = anteprima && anteprima.taglio;
  anteprima = null;
  if (t && !stessoTaglio(t, attuale().taglio)) {
    faiPasso('taglia', { taglio: tieni(t), forma: attuale().forma });
    annuncio.textContent = misuraTaglio.textContent;
  } else disegnaDopo();
}
taglioEl.addEventListener('pointerup', lasciaPresa);
taglioEl.addEventListener('pointercancel', lasciaPresa);

// ---------- Con la tastiera ----------
// Le frecce spostano; con le maiuscole allargano (destra, giù) o stringono (sinistra, su).
// Tenendo premuto, i colpi di seguito fanno un passo solo nella storia.
let ultimoColpo = { t: 0, punto: -1 };
taglioEl.addEventListener('keydown', (e) => {
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!dir || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  e.stopPropagation();
  const o = attuale();
  const passo = e.altKey ? 0.002 : 0.01;
  const t0 = o.taglio || INTERA;
  const k = rapportoInFrazioni(o);
  let t;
  if (e.shiftKey) {
    const cresce = dir[0] + dir[1]; // destra e giù allargano, sinistra e su stringono
    const dx = k ? cresce * passo : dir[0] * passo;
    const dy = k ? cresce * passo / k : dir[1] * passo;
    t = spostaAngolo(t0, 'basso', dx, dy, k);
  } else t = spostaTaglio(t0, dir[0] * passo, dir[1] * passo);
  if (stessoTaglio(t, o.taglio)) return;
  const adesso = performance.now();
  const diSeguito = adesso - ultimoColpo.t < 1000 && ultimoColpo.punto === lavoro.punto;
  faiPasso('taglia', { taglio: tieni(t), forma: o.forma }, diSeguito);
  ultimoColpo = { t: adesso, punto: lavoro.punto };
  annuncio.textContent = misuraTaglio.textContent;
});

// ---------- Le forme ----------
const stessaForma = (a, b) => (!a && !b) || (!!a && !!b && a.nome === b.nome && a.timbro === b.timbro && a.w === b.w && a.h === b.h);

function formeDellaFoto() {
  const voce = stato.voci[stato.indice];
  const elenco = [];
  for (const t of timbriDellaFoto(voce)) for (const f of t.forme || []) elenco.push({ nome: f.nome, timbro: t.nome, w: f.w, h: f.h });
  // Una forma già scelta resta nell'elenco, anche se nel frattempo il timbro è cambiato
  const scelta = attuale().forma;
  if (scelta && !elenco.some((f) => stessaForma(f, scelta))) elenco.push(scelta);
  return elenco;
}

function disegnaForme() {
  elencoForme.textContent = '';
  const scelta = attuale().forma;
  for (const f of [LIBERA, ...formeDellaFoto()]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'forma';
    b.setAttribute('role', 'radio');
    const libera = f === LIBERA;
    b.setAttribute('aria-checked', String(libera ? !scelta : stessaForma(f, scelta)));
    b.textContent = libera ? 'Libera' : `${f.timbro ? `${f.timbro} · ` : ''}${f.nome}`;
    if (!libera) {
      b.title = `${numeroIntero.format(f.w)} × ${numeroIntero.format(f.h)} pixel`;
      b.setAttribute('aria-label', `${b.textContent}, ${b.title}`);
    }
    b.addEventListener('click', () => scegliForma(libera ? null : f));
    elencoForme.append(b);
  }
  if (!elencoForme.children.length || elencoForme.children.length === 1) {
    elencoForme.title = 'Le forme si aggiungono nella scheda di un timbro.';
  }
}

function scegliForma(f) {
  const o = attuale();
  if (stessaForma(f, o.forma)) return;
  let taglio = o.taglio;
  if (f) {
    const m = misuraGirata(o);
    // Senza taglio, il più grande possibile; con un taglio, della stessa grandezza e con lo stesso centro
    taglio = tagliaInForma(o.taglio || INTERA, f.w / f.h, m.w / m.h, !o.taglio);
  }
  faiPasso('taglia', { taglio: tieni(taglio), forma: f ? { nome: f.nome, timbro: f.timbro, w: f.w, h: f.h } : null });
  disegnaForme();
  annuncio.textContent = f ? `Forma ${f.nome}: la copia sarà ${numeroIntero.format(f.w)} × ${numeroIntero.format(f.h)} pixel.` : 'Forma libera.';
  elencoForme.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
}

// Annullando o ripetendo, anche la forma scelta torna com'era
for (const b of [cmdAnnulla, cmdRipeti]) b.addEventListener('click', () => { if (squadrando) disegnaForme(); });
document.addEventListener('keydown', (e) => {
  if (squadrando && (e.metaKey || e.ctrlKey) && ['z', 'y'].includes(e.key.toLowerCase())) requestAnimationFrame(disegnaForme);
});
