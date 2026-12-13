// Il collage si salva (tappa 18d, decisione D42).
// Nella cartella da dove vengono le foto, nella sua sottocartella «Menabò», come le altre copie.
// Se le foto vengono da più cartelle, si propone quella che ne ha date di più: la scheda lo dice e si può cambiare.
// Il collage si rifà alla misura piena, nel lavoratore delle cuciture; poi si scrive, e Menabò lo ricorda tra le copie.
const schedaCollage = document.getElementById('scheda-collage');
const collageNome = document.getElementById('collage-nome');
const collageEstensione = document.getElementById('collage-estensione');
const collageDestino = document.getElementById('collage-destino');
const collageQualita = document.getElementById('collage-qualita');
const collageDove = document.getElementById('collage-dove');
const collageAvanzamento = document.getElementById('collage-avanzamento');
const collageErrore = document.getElementById('collage-errore');
const cmdSalvaCollage = document.getElementById('cmd-salva-collage');
const cmdSalvaCollageOra = document.getElementById('cmd-salva-collage-ora');
const cmdCollageAltraCartella = document.getElementById('cmd-collage-altra-cartella');
const cmdAltraDisposizione = document.getElementById('cmd-altra-disposizione');
const fattoCollage = document.getElementById('fatto-collage');

const stampa = { destini: [], altra: null, salvando: false };

if (!scriveWebP) document.getElementById('collage-webp').closest('label').remove();
const sceltaCollage = (nome) => schedaCollage.querySelector(`input[name="${nome}"]:checked`).value;

// Il nome proposto: «collage» e il nome del progetto o della cartella
function nomeDelCollage() {
  const m = /«(.+)»/.exec(document.getElementById('luminoso-sotto').textContent);
  return m ? `collage ${m[1]}` : 'collage';
}

// Le cartelle da cui vengono le foto del collage, dalla più usata
async function cartelleDelCollage() {
  const gruppi = [];
  for (const p of lum.posti) {
    const c = lum.voci[p.i].cartella;
    if (!c) continue;
    let g = null;
    for (const x of gruppi) {
      try { if (x.radice === c || await x.radice.isSameEntry(c)) { g = x; break; } } catch { /* si conta a parte */ }
    }
    if (g) g.quante++;
    else gruppi.push({ radice: c, sotto: CARTELLA_COPIE, quante: 1 });
  }
  return gruppi.sort((a, b) => b.quante - a.quante);
}

function destinoCollage() {
  if (stampa.altra) return { radice: stampa.altra, sotto: null };
  const r = collageDestino.querySelector('input:checked');
  return stampa.destini[r ? Number(r.value) : 0] || { radice: null, sotto: null };
}

function diciDoveCollage() {
  const d = destinoCollage();
  const [W, H] = lum.misura;
  collageDove.textContent = (d.radice ? `Nasce ${doveInParole(d)}.` : 'Il browser lo mette nella cartella dei Download.') + ` Misura ${W} × ${H} pixel.`;
}

function erroreCollage(frase, conAltraCartella) {
  collageErrore.textContent = frase;
  collageErrore.hidden = !frase;
  cmdCollageAltraCartella.hidden = !conAltraCartella;
}

function aggiornaFormatoCollage() {
  const uscita = USCITE[sceltaCollage('formato-collage')];
  collageEstensione.textContent = '.' + uscita.estensione;
  collageQualita.hidden = !uscita.qualita;
}

async function apriSchedaCollage() {
  if (!lum.aperto || !foglioCollage.dataset.affinato || schedaCollage.open) return;
  stampa.altra = null;
  stampa.destini = await cartelleDelCollage();
  collageDestino.querySelectorAll('label').forEach((l) => l.remove());
  stampa.destini.forEach((d, i) => {
    const l = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio'; r.name = 'destino-collage'; r.value = i; r.checked = i === 0;
    const parola = document.createElement('span');
    parola.textContent = `${d.radice.name} · ${d.quante === 1 ? 'una foto' : `${d.quante} foto`}`;
    l.append(r, parola);
    collageDestino.append(l);
  });
  collageDestino.hidden = stampa.destini.length < 2;
  collageNome.value = nomeDelCollage();
  // si riparte sempre da JPG, buona qualità: per un collage di foto è la scelta giusta
  schedaCollage.querySelector('input[name="formato-collage"][value="jpg"]').checked = true;
  schedaCollage.querySelector('input[name="qualita-collage"][value="buona"]').checked = true;
  aggiornaFormatoCollage();
  diciDoveCollage();
  erroreCollage('', false);
  collageAvanzamento.textContent = '';
  cmdSalvaCollageOra.disabled = false;
  schedaCollage.showModal();
  collageNome.focus();
  collageNome.select();
}
cmdSalvaCollage.addEventListener('click', apriSchedaCollage);

schedaCollage.addEventListener('change', (e) => {
  if (e.target.name === 'destino-collage') { diciDoveCollage(); erroreCollage('', false); }
  if (e.target.name === 'formato-collage') aggiornaFormatoCollage();
});
// Chiudere la scheda ferma il lavoro a metà: non resta nessun file
schedaCollage.addEventListener('close', () => {
  fermaFinale();
  if (lum.aperto) cmdSalvaCollage.focus({ focusVisible: daTastiera });
});
document.getElementById('modulo-collage').addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'lascia') return;
  e.preventDefault();
  salvaCollage();
});
cmdCollageAltraCartella.addEventListener('click', async () => {
  let scelta;
  try {
    scelta = await window.showDirectoryPicker({ id: 'menabo-copie', mode: 'readwrite' });
  } catch (errore) {
    if (errore && errore.name === 'AbortError') return;
    erroreCollage('Non riesco ad aprire quella cartella. Prova a sceglierne un\'altra.', true);
    return;
  }
  stampa.altra = scelta;
  diciDoveCollage();
  salvaCollage();
});

// Il collage alla misura piena: le stesse cuciture viste sullo schermo, e i dettagli dalle foto vere
async function collageAllaMisuraPiena(formato, qualita) {
  const uscita = USCITE[formato];
  const [W, H] = lum.misura;
  const Wl = lum.larghezzaRifinita, scala = Wl / W;
  const posti = [];
  for (const p of lum.posti) posti.push({ immagine: await lum.voci[p.i].prendi(), posa: p.posa, espansa: p.espansa, protetto: p.protetto, cella: p.cella });
  const dati = {
    numero: 0, W: Wl, H: Math.max(16, Math.round(H * scala)), scala, posti, tagli: lum.tagli,
    finale: { W, H, scala: 1, tipo: uscita.tipo, qualita: uscita.qualita ? QUALITA[qualita] : undefined },
  };
  collageAvanzamento.textContent = 'Preparo il collage alla misura piena…';
  const r = await cuciFinale(dati, (quota) => { collageAvanzamento.textContent = `Preparo il collage alla misura piena: ${quota}%`; });
  if (!r || !r.blob) return null;
  if (r.blob.type !== uscita.tipo) throw new ProblemaSalvando('codifica');
  return r.blob; // il collage nasce nuovo dai pixel: non porta dati della fotocamera
}

async function salvaCollage() {
  if (stampa.salvando) return;
  const formato = sceltaCollage('formato-collage');
  const uscita = USCITE[formato];
  const base = pulisciNome(collageNome.value, uscita.estensione) || 'collage';
  collageNome.value = base;
  stampa.salvando = true;
  cmdSalvaCollageOra.disabled = true;
  erroreCollage('', false);
  // il permesso si chiede subito, finché il clic è fresco
  const destino = destinoCollage();
  const permesso = destino.radice ? permessoDiScrivere(destino.radice).catch(() => false) : null;
  try {
    let blob;
    try { blob = await collageAllaMisuraPiena(formato, sceltaCollage('qualita-collage')); } catch (errore) {
      if (errore instanceof ProblemaSalvando) throw errore;
      throw new ProblemaSalvando('codifica');
    }
    if (!schedaCollage.open) return; // «Lascia stare» mentre lavorava
    if (!blob) throw new ProblemaSalvando('grande');
    if (permesso && !(await permesso)) throw new ProblemaSalvando('permesso');
    collageAvanzamento.textContent = '';
    if (!destino.radice) {
      const nome = `${base}.${uscita.estensione}`;
      scarica(nome, blob);
      schedaCollage.close();
      fattoCollage.textContent = `Fatto. Il file ${nome} è nella cartella dei Download.`;
      return;
    }
    const scritta = await scriviCopia(base, uscita.estensione, blob, destino);
    await registraCollage(scritta);
    schedaCollage.close();
    fattoCollage.textContent = `Fatto. Il file ${scritta.nome} è ${doveInParole(destino)}.`;
  } catch (errore) {
    collageAvanzamento.textContent = '';
    const tipo = errore instanceof ProblemaSalvando ? errore.tipo : 'interrotta';
    if (tipo === 'grande') {
      erroreCollage('Il collage a questa misura è troppo grande per questo browser. Prova una misura più piccola.', false);
    } else {
      const puoiScegliere = 'showDirectoryPicker' in window && tipo !== 'nomi' && tipo !== 'codifica';
      erroreCollage(FRASI_ERRORE[tipo]((destino.radice || {}).name || ''), puoiScegliere);
    }
  } finally {
    stampa.salvando = false;
    cmdSalvaCollageOra.disabled = false;
  }
}

// Menabò ricorda il collage tra le copie, con l'elenco delle foto da cui nasce (D34)
async function registraCollage(scritta) {
  const fonti = lum.posti.map((p) => ({ chiave: lum.voci[p.i].chiave, nome: lum.voci[p.i].nome }));
  const c = {
    cartella: scritta.cartella,
    nome: scritta.nome,
    peso: scritta.peso,
    data: scritta.data,
    origine: null,
    nomeOrigine: fonti.length === 1 ? 'una foto' : `${fonti.length} foto`,
    collage: fonti,
    timbro: null,
    forma: null,
    w: lum.misura[0],
    h: lum.misura[1],
    quando: Date.now(),
  };
  const id = await archivio.metti('copie', c);
  c.id = id !== undefined ? id : `m${++soloInMemoria}`;
  copie.push(c);
  dopoCambioCopie();
  return c;
}

// ---------- Un'altra disposizione ----------
cmdAltraDisposizione.addEventListener('click', () => {
  if (!lum.aperto || lum.scelte.length < FOTO_MINIME) return;
  lum.disposizione++;
  fattoCollage.textContent = '';
  annuncio.textContent = 'Provo un\'altra disposizione.';
  componiCollage(true);
});
