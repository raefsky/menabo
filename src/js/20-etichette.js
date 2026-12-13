// Il nome di ogni comando compare al passaggio del mouse e quando ci si arriva con la tastiera.
const etichetta = document.getElementById('etichetta');
let comandoMostrato = null;
const CON_NOME = '.comando, .miniatura';

function mostraEtichetta(comando) {
  comandoMostrato = comando;
  etichetta.textContent = comando.dataset.nome;
  if (comando.dataset.tasto) {
    const tasto = document.createElement('span');
    tasto.className = 'tasto';
    tasto.textContent = comando.dataset.tasto;
    etichetta.append(tasto);
  }
  etichetta.hidden = false;
  const r = comando.getBoundingClientRect();
  const e = etichetta.getBoundingClientRect();
  const margine = 8;
  let x = r.left + r.width / 2 - e.width / 2;
  x = Math.max(margine, Math.min(x, window.innerWidth - e.width - margine));
  let y = r.bottom + margine;
  if (y + e.height > window.innerHeight - margine) y = r.top - e.height - margine;
  etichetta.style.left = x + 'px';
  etichetta.style.top = y + 'px';
}

function nascondiEtichetta() {
  comandoMostrato = null;
  etichetta.hidden = true;
}

function aggiornaEtichetta(comando) {
  if (comandoMostrato === comando) mostraEtichetta(comando);
}

// Un solo ascoltatore per tutti i comandi, anche quelli che compaiono dopo
document.addEventListener('pointerover', (e) => {
  const comando = e.target.closest?.(CON_NOME);
  if (comando && comando !== comandoMostrato) mostraEtichetta(comando);
});
document.addEventListener('pointerout', (e) => {
  const comando = e.target.closest?.(CON_NOME);
  if (comando && !comando.contains(e.relatedTarget)) nascondiEtichetta();
});
document.addEventListener('focusin', (e) => {
  const comando = e.target.closest?.(CON_NOME);
  if (comando && comando.matches(':focus-visible')) mostraEtichetta(comando);
});
document.addEventListener('focusout', (e) => {
  // Si nasconde solo il nome del comando che perde il fuoco, non quello sotto il mouse
  if (e.target.closest?.(CON_NOME) === comandoMostrato) nascondiEtichetta();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') nascondiEtichetta(); });

// Chi usa la tastiera deve vedere sempre dove sta il fuoco, anche quando l'app lo sposta da sola.
// Chi usa il mouse non vede l'anello: lo vedrebbe comparire su pulsanti che non ha toccato.
let daTastiera = false;
document.addEventListener('keydown', (e) => { if (!['Meta', 'Control', 'Alt', 'Shift'].includes(e.key)) daTastiera = true; }, true);
document.addEventListener('pointerdown', () => { daTastiera = false; }, true);
