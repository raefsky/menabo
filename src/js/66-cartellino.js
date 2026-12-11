// Il cartellino: nome, formato, misure, peso e data della foto.
// Compare discreto quando il mouse passa sulla foto, e sparisce quando se ne va.
const cartellino = document.getElementById('cartellino-info');
const numero = new Intl.NumberFormat('it', { maximumFractionDigits: 1 });
const giorno = new Intl.DateTimeFormat('it', { dateStyle: 'long', timeStyle: 'short' });

function pesoInParole(byte) {
  if (byte < 1024 * 1024) return `${Math.max(1, Math.round(byte / 1024))} KB`;
  return `${numero.format(byte / (1024 * 1024))} MB`;
}

function riempiCartellino(voce, esito) {
  document.getElementById('info-nome').textContent = voce.nome;
  document.getElementById('info-formato').textContent = formatoDi(voce.nome);
  document.getElementById('info-misure').textContent = `${esito.larghezza} × ${esito.altezza} pixel`;
  document.getElementById('info-peso').textContent = pesoInParole(esito.peso);
  document.getElementById('info-data').textContent = esito.data ? giorno.format(new Date(esito.data)) : '';
}

function nascondiCartellino() {
  cartellino.hidden = true;
}

foto.addEventListener('pointermove', () => {
  if (foto.classList.contains('trascino')) { nascondiCartellino(); return; }
  if (!foto.hidden && foto.dataset.nome) cartellino.hidden = false;
});
foto.addEventListener('pointerleave', nascondiCartellino);
foto.addEventListener('pointerdown', nascondiCartellino);
