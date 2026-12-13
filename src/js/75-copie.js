// Le copie (decisione D34). Menabò ricorda ogni copia che salva: dove sta, da quale foto viene,
// con quale timbro e quale forma. Il file resta dove è nato; si ricorda solo il suo indirizzo.
// Sul provino una foto che ha già una copia porta il segno «fatta»; aprendo un timbro ci sono
// «Da sistemare» e «Copie fatte»; «Copie», sul portatimbri, le mostra tutte.
const copie = []; // { id, cartella, nome, peso, data, origine, nomeOrigine, timbro, forma, w, h, quando }
const cmdCopie = document.getElementById('cmd-copie');

const copieDellaFoto = (chiave) => copie.filter((c) => c.origine === chiave);
const fattaPer = (chiave, t) => copie.some((c) => c.origine === chiave && c.timbro === t.id);

async function registraCopia(scritta, destino, voce, passo) {
  const finali = misureFinali(foto.naturalWidth, foto.naturalHeight, passo);
  const c = {
    cartella: scritta.cartella,
    nome: scritta.nome,
    peso: scritta.peso,
    data: scritta.data,
    origine: voce ? voce.chiave : null,
    nomeOrigine: voce ? voce.nome : '',
    timbro: destino.timbro === undefined ? null : destino.timbro,
    forma: passo.forma ? { nome: passo.forma.nome, w: passo.forma.w, h: passo.forma.h } : null,
    w: finali.w,
    h: finali.h,
    quando: Date.now(),
  };
  const id = await archivio.metti('copie', c);
  c.id = id !== undefined ? id : `m${++soloInMemoria}`;
  copie.push(c);
  dopoCambioCopie();
  return c;
}

async function scordaCopia(c) {
  const i = copie.indexOf(c);
  if (i < 0) return;
  copie.splice(i, 1);
  await archivio.togli('copie', c.id);
  dopoCambioCopie();
}

function dopoCambioCopie() {
  cmdCopie.hidden = !copie.length;
  ridisegnaSegniVisibili();
}

// Una copia diventa una voce del provino, come una foto qualsiasi
const vociDelleCopie = new Map(); // id della copia -> voce
function voceDiCopia(c) {
  let v = vociDelleCopie.get(c.id);
  if (v) return v;
  v = {
    nome: c.nome,
    cartella: c.cartella,
    chiave: `copia:${c.id}`,
    copia: c,
    prendi: async () => {
      if (c.cartella.queryPermission && (await c.cartella.queryPermission({ mode: 'read' })) !== 'granted') throw new Error('permesso');
      return (await c.cartella.getFileHandle(c.nome)).getFile();
    },
  };
  vociDelleCopie.set(c.id, v);
  return v;
}
const piuRecentiPrima = (a, b) => b.quando - a.quando;

// Le cartelle delle copie a cui il browser ha tolto il permesso, una volta sola per cartella
async function cartelleSenzaPermesso(voci) {
  const viste = [];
  const senza = [];
  for (const v of voci) {
    if (!v.cartella || !v.cartella.queryPermission) continue;
    let gia = false;
    for (const w of viste) {
      try { if (w === v.cartella || await w.isSameEntry(v.cartella)) { gia = true; break; } } catch { /* si conta a parte */ }
    }
    if (gia) continue;
    viste.push(v.cartella);
    let p = 'granted';
    try { p = await v.cartella.queryPermission({ mode: 'read' }); } catch { /* si prova lo stesso */ }
    if (p !== 'granted') senza.push(v.cartella);
  }
  return senza;
}

// ---------- «Copie»: tutte le copie sul tavolo ----------
async function apriCopie() {
  if (!copie.length) { dici('Non ci sono ancora copie. Si fanno sul banco di lavoro, con «Salva una copia».'); return false; }
  const voci = [...copie].sort(piuRecentiPrima).map(voceDiCopia);
  const senzaPermesso = await cartelleSenzaPermesso(voci);
  const ritorno = tavoloMostra.tipo === 'cartella' ? tavoloMostra : tavoloMostra.ritorno || null;
  mostraProvino(voci, 'Copie');
  tavoloMostra = { tipo: 'copie', ritorno };
  notaProvino.textContent = '';
  const quante = voci.length === 1 ? 'Una copia' : `${voci.length} copie`;
  notaProvino.append(`${quante}, dalla più recente. Doppio clic su una copia per guardarla in camera oscura.`);
  aggiungiRitorno(ritorno);
  aggiungiPermessi(senzaPermesso, apriCopie);
  aggiornaPortatimbri();
  notaTimbri.textContent = '';
  annuncio.textContent = `${quante} sul provino.`;
  return true;
}
cmdCopie.addEventListener('click', apriCopie);

// ---------- Aprendo un timbro: «Da sistemare» e «Copie fatte» ----------
function lingueTimbro(t, daFare, fatte, vista) {
  const fila = document.createElement('span');
  fila.className = 'linguette';
  fila.setAttribute('role', 'group');
  fila.setAttribute('aria-label', `Le foto del timbro ${t.nome}`);
  for (const [nome, parola, quante] of [['da-fare', 'Da sistemare', daFare], ['fatte', 'Copie fatte', fatte]]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'linguetta';
    b.dataset.vista = nome;
    b.setAttribute('aria-pressed', String(vista === nome));
    b.disabled = !quante && vista !== nome;
    b.textContent = `${parola} · ${quante}`;
    b.addEventListener('click', () => { if (vista !== nome) apriRaccolta('timbro', t, nome); });
    fila.append(b);
  }
  return fila;
}

// In camera oscura, una copia che non c'è più: da qui la si fa dimenticare
function copiaSparita(voce, problema) {
  return !!(voce && voce.copia && problema === 'sparito');
}
