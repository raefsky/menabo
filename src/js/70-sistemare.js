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

// Un orientamento è fatto di quarti di giro a destra (0-3) e di uno specchio (prima si specchia, poi si gira)
const INTATTA = Object.freeze({ quarti: 0, specchio: false });
const lavoro = { storia: [INTATTA], punto: 0, nome: '' };
const attuale = () => lavoro.storia[lavoro.punto];
const eModificata = () => attuale().quarti !== 0 || attuale().specchio;

const PASSI = {
  ruotaDestra: (o) => ({ quarti: (o.quarti + 1) % 4, specchio: o.specchio }),
  ruotaSinistra: (o) => ({ quarti: (o.quarti + 3) % 4, specchio: o.specchio }),
  // Specchiare dopo aver girato equivale a specchiare prima e girare al contrario
  specchia: (o) => ({ quarti: (4 - o.quarti) % 4, specchio: !o.specchio }),
};

// Disegna l'immagine con un orientamento, alla scala data. Servirà anche per salvare.
function disegnaOrientata(sorgente, larghezza, altezza, orientamento, scala = 1) {
  const giraDiLato = orientamento.quarti % 2 === 1;
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round((giraDiLato ? altezza : larghezza) * scala));
  tela.height = Math.max(1, Math.round((giraDiLato ? larghezza : altezza) * scala));
  const g = tela.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.translate(tela.width / 2, tela.height / 2);
  g.rotate(orientamento.quarti * Math.PI / 2);
  if (orientamento.specchio) g.scale(-1, 1);
  g.drawImage(sorgente, -larghezza * scala / 2, -altezza * scala / 2, larghezza * scala, altezza * scala);
  return tela;
}

function disegnaDopo() {
  const o = attuale();
  const w = foto.naturalWidth, h = foto.naturalHeight;
  const giraDiLato = o.quarti % 2 === 1;
  const rw = giraDiLato ? h : w, rh = giraDiLato ? w : h;
  const spazio = dopo.parentElement.getBoundingClientRect();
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
  cmdAnnulla.disabled = lavoro.punto === 0;
  cmdRipeti.disabled = lavoro.punto === lavoro.storia.length - 1;
}

function faiPasso(nome) {
  const nuovo = PASSI[nome](attuale());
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
  nascondiEtichetta();
  svegliaComandi();
  cmdSistema.focus({ focusVisible: false });
}

// Tornare a guardare: se ci sono modifiche, prima si chiede
function tornaAGuardare() {
  if (!eModificata()) { chiudiBanco(); return; }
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
  else if (e.key === 'Escape') { e.preventDefault(); tornaAGuardare(); }
});

window.addEventListener('resize', () => { if (!bancoLavoro.hidden) disegnaDopo(); });
