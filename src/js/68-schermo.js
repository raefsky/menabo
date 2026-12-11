// Schermo intero: solo la foto, su fondo scuro neutro. Esc per uscire.
const cmdSchermo = document.getElementById('cmd-schermo');

if (!document.fullscreenEnabled) cmdSchermo.remove();

function aggiornaSchermo() {
  const intero = !!document.fullscreenElement;
  const nome = intero ? 'Esci dallo schermo intero' : 'Schermo intero';
  cmdSchermo.dataset.nome = nome;
  cmdSchermo.setAttribute('aria-label', nome);
  cmdSchermo.setAttribute('aria-pressed', String(intero));
  if (intero) cmdSchermo.dataset.tasto = 'Esc';
  else delete cmdSchermo.dataset.tasto;
  aggiornaEtichetta(cmdSchermo);
}

cmdSchermo.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* il browser non lo permette ora: niente da fare */ }
});
document.addEventListener('fullscreenchange', aggiornaSchermo);
