// Uscire da Menabò senza chiudere la pagina (decisione D29). «Esci» mette in ordine il tavolo:
// chiude la cartella, il foglio grande e il progetto aperto, e lascia una pagina di riposo.
// Progetti, timbri e posti restano salvati nel browser; i file non si toccano.
const riposo = document.getElementById('riposo');

function esci() {
  nascondiEtichetta();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  if (disponendo) chiudiDisponi({ fuoco: false, ridisegna: false });
  if (stato.voci.length || tavoloMostra.tipo !== 'vuota') svuotaTavolo();
  if (progettoAperto) apriSulTavolo(null);
  notaMuro.textContent = '';
  notaTimbri.textContent = '';
  mostraInvito('Il tavolo è pronto.\nApri una cartella per cominciare.');
  document.body.classList.add('a-riposo');
  riposo.hidden = false;
  document.title = 'Menabò';
  document.getElementById('cmd-rientra').focus();
  annuncio.textContent = 'Sei uscito da Menabò. Il lavoro è salvato.';
}

function rientra() {
  riposo.hidden = true;
  document.body.classList.remove('a-riposo');
  disegnaMuro();
  disegnaPortatimbri();
  disegnaRecenti();
  document.getElementById('cmd-apri-grande').focus({ preventScroll: true });
  annuncio.textContent = 'Il tavolo è pronto.';
}

document.getElementById('cmd-esci').addEventListener('click', esci);
document.getElementById('cmd-rientra').addEventListener('click', rientra);
