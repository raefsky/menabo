// Sistemare: una foto alla volta, con il prima e il dopo affiancati.
// Le modifiche sono una storia di passi: si annullano e si ripetono.
// L'originale non si tocca mai: il "dopo" è un disegno nuovo.
const bancoLavoro = document.getElementById('banco-lavoro');
const prima = document.getElementById('prima');
const dopo = document.getElementById('dopo');
const cmdSistema = document.getElementById('cmd-sistema');
const cmdAnnulla = document.getElementById('cmd-annulla');
const cmdRipeti = document.getElementById('cmd-ripeti');
const confermaLascia = document.getElementById('conferma-lascia');
const cmdRaddrizza = document.getElementById('cmd-raddrizza');
const righello = document.getElementById('righello');
const gradi = document.getElementById('gradi');
const gradiDetti = document.getElementById('gradi-detti');
const griglia = document.getElementById('griglia');
const avvisoTaglio = document.getElementById('avviso-taglio');

// Un orientamento è fatto di quarti di giro a destra (0-3), di uno specchio (prima si specchia, poi si gira)
// e di pochi gradi per raddrizzare (positivi in senso orario), applicati alla foto già girata.
const INTATTA = Object.freeze({ quarti: 0, specchio: false, gradi: 0 });
const lavoro = { storia: [INTATTA], punto: 0, nome: '' };
const attuale = () => lavoro.storia[lavoro.punto];
const eModificata = () => attuale().quarti !== 0 || attuale().specchio || attuale().gradi !== 0;
let anteprima = null; // l'orientamento mentre si muove il righello, prima di lasciarlo

// Le rotazioni si possono fare in qualsiasi ordine; lo specchio inverte il verso dei gradi.
const PASSI = {
  ruotaDestra: (o) => ({ ...o, quarti: (o.quarti + 1) % 4 }),
  ruotaSinistra: (o) => ({ ...o, quarti: (o.quarti + 3) % 4 }),
  // Specchiare dopo aver girato equivale a specchiare prima e girare al contrario
  specchia: (o) => ({ quarti: (4 - o.quarti) % 4, specchio: !o.specchio, gradi: o.gradi === 0 ? 0 : -o.gradi }),
  raddrizza: (o, g) => ({ ...o, gradi: g }),
};

// Quanto si rimpicciolisce la foto raddrizzata per non avere angoli vuoti:
// il rettangolo più grande, con le stesse proporzioni, che sta dentro la foto girata.
function fattoreTaglio(larghezza, altezza, gradiDiRotazione) {
  if (!gradiDiRotazione) return 1;
  const a = Math.abs(gradiDiRotazione) * Math.PI / 180;
  const sen = Math.sin(a), cos = Math.cos(a);
  return Math.min(larghezza / (larghezza * cos + altezza * sen), altezza / (larghezza * sen + altezza * cos));
}

// Le misure finali, in pixel, della foto con un orientamento
function misureFinali(larghezza, altezza, o) {
  const giraDiLato = o.quarti % 2 === 1;
  const ow = giraDiLato ? altezza : larghezza, oh = giraDiLato ? larghezza : altezza;
  if (!o.gradi) return { w: ow, h: oh };
  const k = fattoreTaglio(ow, oh, o.gradi);
  // Un pixel in meno per lato, così nemmeno gli angoli sfumati restano vuoti
  return { w: Math.max(1, Math.floor(ow * k) - 1), h: Math.max(1, Math.floor(oh * k) - 1) };
}

// Disegna l'immagine con un orientamento, alla scala data. Servirà anche per salvare.
function disegnaOrientata(sorgente, larghezza, altezza, orientamento, scala = 1) {
  const finali = misureFinali(larghezza, altezza, orientamento);
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(finali.w * scala));
  tela.height = Math.max(1, Math.round(finali.h * scala));
  const g = tela.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.translate(tela.width / 2, tela.height / 2);
  g.rotate(orientamento.gradi * Math.PI / 180);
  g.rotate(orientamento.quarti * Math.PI / 2);
  if (orientamento.specchio) g.scale(-1, 1);
  g.drawImage(sorgente, -larghezza * scala / 2, -altezza * scala / 2, larghezza * scala, altezza * scala);
  return tela;
}

const numeroIntero = new Intl.NumberFormat('it');
const numeroDecimale = new Intl.NumberFormat('it', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function gradiInParole(g) {
  if (!g) return 'Diritta';
  return `${numeroDecimale.format(Math.abs(g))} gradi a ${g > 0 ? 'destra' : 'sinistra'}`;
}

function disegnaDopo() {
  const o = anteprima || attuale();
  const w = foto.naturalWidth, h = foto.naturalHeight;
  const finali = misureFinali(w, h, o);
  const rw = finali.w, rh = finali.h;
  // L'avviso del taglio, con la misura nuova (prima di misurare: occupa una riga)
  avvisoTaglio.hidden = !o.gradi;
  avvisoTaglio.textContent = o.gradi
    ? `Per togliere gli angoli vuoti, i bordi si tagliano un po'. La foto diventa ${numeroIntero.format(rw)} × ${numeroIntero.format(rh)} pixel.`
    : '';
  // Lo spazio è quello della cornice, non della tela: altrimenti la tela si misurerebbe da sola
  const spazio = dopo.closest('.cornice').getBoundingClientRect();
  // Come il "prima": grande quanto lo spazio, ma mai più grande della foto vera
  const scalaVista = Math.min(1, spazio.width / rw, spazio.height / rh);
  const densita = Math.min(window.devicePixelRatio || 1, 1 / scalaVista);
  const tela = disegnaOrientata(foto, w, h, o, scalaVista * densita);
  dopo.width = tela.width;
  dopo.height = tela.height;
  dopo.getContext('2d').drawImage(tela, 0, 0);
  dopo.style.width = rw * scalaVista + 'px';
  dopo.style.height = rh * scalaVista + 'px';
  dopo.dataset.quarti = o.quarti;
  dopo.dataset.specchio = o.specchio ? 'si' : 'no';
  dopo.dataset.gradi = o.gradi;
  dopo.dataset.larghezzaFinale = rw;
  dopo.dataset.altezzaFinale = rh;
  // Il righello segue la storia, anche quando si annulla
  if (!anteprima) gradi.value = o.gradi;
  gradiDetti.textContent = gradiInParole(o.gradi);
  cmdAnnulla.disabled = lavoro.punto === 0;
  cmdRipeti.disabled = lavoro.punto === lavoro.storia.length - 1;
}

function faiPasso(nome, valore) {
  const nuovo = PASSI[nome](attuale(), valore);
  lavoro.storia = lavoro.storia.slice(0, lavoro.punto + 1);
  lavoro.storia.push(nuovo);
  lavoro.punto++;
  disegnaDopo();
}
function annulla() { if (lavoro.punto > 0) { lavoro.punto--; disegnaDopo(); } }
function ripeti() { if (lavoro.punto < lavoro.storia.length - 1) { lavoro.punto++; disegnaDopo(); } }

function apriBanco() {
  if (foto.hidden || !foto.dataset.nome || !foto.complete) return;
  nascondiEtichetta();
  nascondiCartellino();
  lavoro.storia = [INTATTA];
  lavoro.punto = 0;
  lavoro.salvata = null;
  dimenticaCopia();
  anteprima = null;
  nascondiBiglietto();
  apriRighello(false);
  lavoro.nome = foto.dataset.nome;
  prima.src = foto.src;
  prima.alt = `${lavoro.nome}, com'è ora`;
  document.body.classList.add('sistemando');
  document.body.classList.remove('quieto');
  bancoLavoro.hidden = false;
  disegnaDopo();
  annuncio.textContent = `Sistemi ${lavoro.nome}. A sinistra com'è, a destra come diventa.`;
  document.getElementById('cmd-ruota-destra').focus({ focusVisible: false });
}

function chiudiBanco() {
  bancoLavoro.hidden = true;
  document.body.classList.remove('sistemando');
  prima.removeAttribute('src');
  nascondiBiglietto();
  dimenticaCopia(); // la copia a piena misura occupa memoria: si lascia andare
  nascondiEtichetta();
  svegliaComandi();
  cmdSistema.focus({ focusVisible: false });
}

// Tornare a guardare: se ci sono modifiche, prima si chiede
function tornaAGuardare() {
  if (!daSalvare()) { chiudiBanco(); return; }
  confermaLascia.returnValue = '';
  confermaLascia.showModal();
}
confermaLascia.addEventListener('close', () => {
  if (confermaLascia.returnValue === 'lascia') chiudiBanco();
});

// Le scorciatoie: ⌘ sul Mac, Ctrl altrove
const suMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
cmdAnnulla.dataset.tasto = suMac ? '⌘Z' : 'Ctrl+Z';
cmdRipeti.dataset.tasto = suMac ? '⇧⌘Z' : 'Ctrl+Y';

cmdSistema.addEventListener('click', apriBanco);
document.getElementById('cmd-ruota-sinistra').addEventListener('click', () => faiPasso('ruotaSinistra'));
document.getElementById('cmd-ruota-destra').addEventListener('click', () => faiPasso('ruotaDestra'));
document.getElementById('cmd-specchia').addEventListener('click', () => faiPasso('specchia'));
cmdAnnulla.addEventListener('click', annulla);
cmdRipeti.addEventListener('click', ripeti);
document.getElementById('cmd-guarda').addEventListener('click', tornaAGuardare);

document.addEventListener('keydown', (e) => {
  if (bancoLavoro.hidden || document.querySelector('dialog[open]')) return;
  const comando = e.metaKey || e.ctrlKey;
  const tasto = e.key.toLowerCase();
  if (comando && tasto === 'z' && !e.shiftKey) { e.preventDefault(); annulla(); }
  else if (comando && ((tasto === 'z' && e.shiftKey) || tasto === 'y')) { e.preventDefault(); ripeti(); }
  else if (e.key === 'Escape') {
    e.preventDefault();
    // Esc chiude prima il righello, poi riporta a guardare
    if (!righello.hidden) { apriRighello(false); cmdRaddrizza.focus(); } else tornaAGuardare();
  }
});

window.addEventListener('resize', () => { if (!bancoLavoro.hidden) disegnaDopo(); });

// Raddrizzare: la livella apre il righello; mentre lo muovi la griglia aiuta a vedere le linee dritte.
// Lasciando il righello, il nuovo angolo diventa un passo che si può annullare.
function apriRighello(aperto) {
  righello.hidden = !aperto;
  griglia.hidden = !aperto;
  cmdRaddrizza.setAttribute('aria-pressed', String(aperto));
  // Il righello toglie un po' di spazio alle foto: il "dopo" si ridisegna nella misura giusta
  if (!bancoLavoro.hidden) disegnaDopo();
}
cmdRaddrizza.addEventListener('click', () => {
  const apri = righello.hidden;
  apriRighello(apri);
  if (apri) gradi.focus();
});

const valoreRighello = () => Math.round(parseFloat(gradi.value) * 10) / 10;
let disegnoRighello = false;
gradi.addEventListener('input', () => {
  anteprima = { ...attuale(), gradi: valoreRighello() };
  gradiDetti.textContent = gradiInParole(anteprima.gradi);
  if (disegnoRighello) return;
  disegnoRighello = true;
  requestAnimationFrame(() => { disegnoRighello = false; if (anteprima) disegnaDopo(); });
});
gradi.addEventListener('change', () => {
  const g = valoreRighello();
  anteprima = null;
  if (g !== attuale().gradi) faiPasso('raddrizza', g);
  else disegnaDopo();
});
// Doppio clic sul righello: di nuovo diritta
gradi.addEventListener('dblclick', () => {
  anteprima = null;
  if (attuale().gradi !== 0) faiPasso('raddrizza', 0);
});
