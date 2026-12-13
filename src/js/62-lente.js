// Ingrandire e spostare la foto. Di solito è adattata alla finestra;
// con il contafili, la rotella o i tasti + e - si guarda da vicino.
const cmdLente = document.getElementById('cmd-lente');
const MARGINE = 16;
const vista = { w: 0, h: 0, scala: 1, x: 0, y: 0, adattata: true };

// Le immagini molto piccole, come icone e disegni a quadretti, si ingrandiscono
// a scatti interi (2, 3, 4 volte…) e senza sfumare i bordi: così restano nitide.
const LATO_PICCOLO = 256;
const ePiccola = () => Math.max(vista.w, vista.h) <= LATO_PICCOLO;

function scalaAdatta() {
  const s = Math.min((window.innerWidth - 2 * MARGINE) / vista.w, (window.innerHeight - 2 * MARGINE) / vista.h);
  return ePiccola() && s >= 1 ? Math.floor(s) : s;
}
const scalaMinima = () => Math.min(scalaAdatta(), 1);
const scalaMassima = () => Math.max(scalaAdatta(), 8);
const eAdattata = () => Math.abs(vista.scala - scalaAdatta()) < 1e-3;

function applica() {
  if (!vista.w) return;
  foto.style.width = vista.w * vista.scala + 'px';
  foto.style.height = vista.h * vista.scala + 'px';
  foto.style.transform = `translate(${vista.x}px, ${vista.y}px)`;
  const piuGrandeDellaFinestra = vista.w * vista.scala > window.innerWidth || vista.h * vista.scala > window.innerHeight;
  foto.classList.toggle('ingrandita', piuGrandeDellaFinestra);
  foto.classList.toggle('nitida', ePiccola() && vista.scala >= 2);
  const adattata = eAdattata();
  vista.adattata = adattata;
  const nome = adattata ? 'Misura vera' : 'Adatta alla finestra';
  cmdLente.dataset.nome = nome;
  cmdLente.dataset.tasto = adattata ? '+' : '0';
  cmdLente.setAttribute('aria-label', nome);
  cmdLente.setAttribute('aria-pressed', String(!adattata));
  aggiornaEtichetta(cmdLente);
  foto.dataset.scala = vista.scala.toFixed(4);
}

// Su ogni lato: se la foto è più piccola della finestra sta al centro,
// altrimenti non lascia mai vuoti tra il bordo della foto e quello della finestra.
function limita() {
  const lw = vista.w * vista.scala, lh = vista.h * vista.scala;
  vista.x = lw <= window.innerWidth ? (window.innerWidth - lw) / 2 : Math.min(0, Math.max(window.innerWidth - lw, vista.x));
  vista.y = lh <= window.innerHeight ? (window.innerHeight - lh) / 2 : Math.min(0, Math.max(window.innerHeight - lh, vista.y));
}

function nuovaFotoNellaLente(w, h) {
  vista.w = w; vista.h = h;
  if (w) adattaAllaFinestra();
  else cmdLente.hidden = true;
}

function adattaAllaFinestra() {
  if (!vista.w) return;
  cmdLente.hidden = false;
  vista.scala = scalaAdatta();
  limita();
  applica();
}

// Cambia la scala tenendo fermo il punto (cx, cy) della finestra
function ingrandisciA(scala, cx = window.innerWidth / 2, cy = window.innerHeight / 2) {
  if (!vista.w) return;
  const nuova = Math.min(scalaMassima(), Math.max(scalaMinima(), scala));
  vista.x = cx - (cx - vista.x) * (nuova / vista.scala);
  vista.y = cy - (cy - vista.y) * (nuova / vista.scala);
  vista.scala = nuova;
  limita();
  applica();
}
const ingrandisciDi = (fattore, cx, cy) => ingrandisciA(vista.scala * fattore, cx, cy);

// Il contafili: dalla foto adattata alla misura vera, e ritorno
cmdLente.addEventListener('click', () => {
  if (eAdattata()) ingrandisciA(Math.abs(scalaAdatta() - 1) < 1e-3 ? 2 : 1);
  else adattaAllaFinestra();
});

// Doppio clic sulla foto: guardare da vicino quel punto, o tornare a vedere tutto
foto.addEventListener('dblclick', (e) => {
  if (eAdattata()) ingrandisciA(scalaAdatta() < 0.95 ? 1 : scalaAdatta() * 2.5, e.clientX, e.clientY);
  else adattaAllaFinestra();
});

// La rotella (e il pizzico sul trackpad) ingrandisce intorno al puntatore
visore.addEventListener('wheel', (e) => {
  if (!vista.w) return;
  e.preventDefault();
  const passo = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  ingrandisciDi(Math.exp(-passo * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
}, { passive: false });

// Safari non manda il pizzico del trackpad come rotella, ma come "gesto"
let scalaAlGesto = 1;
visore.addEventListener('gesturestart', (e) => { e.preventDefault(); scalaAlGesto = vista.scala; });
visore.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  if (!vista.w) return;
  ingrandisciA(scalaAlGesto * e.scale, e.clientX, e.clientY);
});
visore.addEventListener('gestureend', (e) => e.preventDefault());

// Trascinare una foto ingrandita per spostarla
let presa = null;
foto.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !foto.classList.contains('ingrandita')) return;
  e.preventDefault();
  presa = { id: e.pointerId, px: e.clientX, py: e.clientY, x: vista.x, y: vista.y };
  foto.setPointerCapture(e.pointerId);
  foto.classList.add('trascino');
});
foto.addEventListener('pointermove', (e) => {
  if (!presa || e.pointerId !== presa.id) return;
  vista.x = presa.x + (e.clientX - presa.px);
  vista.y = presa.y + (e.clientY - presa.py);
  limita();
  applica();
});
const lascia = () => { presa = null; foto.classList.remove('trascino'); };
foto.addEventListener('pointerup', lascia);
foto.addEventListener('pointercancel', lascia);

// Se la finestra cambia misura, una foto adattata resta adattata; una ingrandita resta dov'era
window.addEventListener('resize', () => {
  if (!vista.w) return;
  if (vista.adattata) adattaAllaFinestra();
  else { limita(); applica(); }
});
