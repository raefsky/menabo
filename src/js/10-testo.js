// Testo più grande: un clic ingrandisce tutte le scritte, e la scelta resta.
const CHIAVE_TESTO = 'menabo.testoGrande';

function leggiTestoGrande() {
  try { return localStorage.getItem(CHIAVE_TESTO) === 'si'; } catch { return false; }
}

function impostaTestoGrande(attivo) {
  document.documentElement.classList.toggle('testo-grande', attivo);
  const pulsante = document.getElementById('cmd-testo');
  pulsante.setAttribute('aria-pressed', String(attivo));
  const nome = attivo ? 'Testo normale' : 'Testo più grande';
  pulsante.setAttribute('aria-label', nome);
  pulsante.dataset.nome = nome;
  try { localStorage.setItem(CHIAVE_TESTO, attivo ? 'si' : 'no'); } catch { /* spazio non disponibile: vale per questa volta */ }
}

impostaTestoGrande(leggiTestoGrande());
document.getElementById('cmd-testo').addEventListener('click', (e) => {
  impostaTestoGrande(!document.documentElement.classList.contains('testo-grande'));
  aggiornaEtichetta(e.currentTarget);
});
