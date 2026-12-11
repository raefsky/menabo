// La scheda delle informazioni: versione, privacy, licenze dei caratteri.
const schedaInfo = document.getElementById('scheda-info');
document.getElementById('cmd-info').addEventListener('click', () => {
  nascondiEtichetta();
  schedaInfo.showModal();
});
