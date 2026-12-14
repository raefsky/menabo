// Il tavolo luminoso: la stanza del collage (tappa 18, decisioni D36–D42).
// 18a: si entra, si guardano le foto, si scelgono le migliori, si decide la misura.
// 18b: i volti, la parte importante di ogni foto e la disposizione, che si vede comporre.
// 18c: le cuciture e la sfumatura, prima in anteprima e poi alla misura dello schermo.
// 18d: un'altra disposizione e il salvataggio (in 77-stampa.js).
// 18e: togliere una foto direttamente dal collage (in 77-togliere.js).
const luminoso = document.getElementById('luminoso');
const cmdCollage = document.getElementById('cmd-collage');
const vetro = document.getElementById('vetro');
const foglioCollage = document.getElementById('foglio-collage');
const scelteCollage = document.getElementById('scelte-collage');
const statoDiario = document.getElementById('stato-diario');
const selectMisura = document.getElementById('misura-collage');
const misuraLibera = document.getElementById('misura-libera');
const liberaW = document.getElementById('libera-w');
const liberaH = document.getElementById('libera-h');
const quanteCollage = document.getElementById('quante-collage');
const cmdMenoFoto = document.getElementById('cmd-meno-foto');
const cmdPiuFoto = document.getElementById('cmd-piu-foto');
const notaCollage = document.getElementById('nota-collage');
const telaietti = document.getElementById('telaietti');

const SERIE_MASSIMA = 100;   // oltre, si guardano 100 foto prese da tutta la serie
const FOTO_MINIME = 2;
const FOTO_MASSIME = 12;     // D38
const NOTA_SENZA_MODELLO = 'Non riesco a scaricare il modello che trova i volti: per ora cerco solo le parti importanti.';

// Tutto quello che il tavolo luminoso sa, finché è aperto
const lum = {
  aperto: false,
  giro: 0,            // cresce a ogni apertura: i risultati di un giro vecchio si buttano
  voci: [],           // le foto guardate
  esame: [],          // per ogni foto: null finché non è guardata, poi { url, w, h, ... } o { errore }
  fuori: new Set(),   // le foto tenute fuori con un clic
  quante: null,       // null: le sceglie Menabò secondo la misura
  scelte: [],
  misura: [0, 0],
  apertoDa: null,     // da dove si è entrati, per tornarci
  lavoratore: null,
  composizione: 0,    // cresce a ogni nuova composizione: quella vecchia si ferma
  disposizione: 0,    // quale disposizione: «Un'altra disposizione» la cambia
  viste: [],          // le impronte delle disposizioni già mostrate per queste foto
  senzaModello: false,
};

// ---------- Il comando sul tavolo: compare quando il provino ha almeno due foto ----------
function aggiornaCmdCollage() {
  const provinoVisibile = !document.getElementById('provino-zona').hidden;
  cmdCollage.hidden = !(provinoVisibile && stato.voci.length >= FOTO_MINIME && !disponendo);
}

// Il nome della serie, come lo dice il sottotitolo
function nomeDellaSerie() {
  const t = tavoloMostra;
  if (t.tipo === 'cartella') return `Collage dalla cartella «${t.nome}»`;
  if (t.tipo === 'progetto') return `Collage del progetto «${t.oggetto.nome}»`;
  if (t.tipo === 'timbro') return `Collage dal timbro «${t.oggetto.nome}»`;
  if (t.tipo === 'copie') return 'Collage dalle copie';
  return 'Collage';
}

cmdCollage.addEventListener('click', () => apriLuminoso(stato.voci.slice(), nomeDellaSerie(), cmdCollage));

// ---------- Le misure del foglio (D39) ----------
function misureDelCollage() {
  const dpr = window.devicePixelRatio || 1;
  const sw = Math.round(screen.width * dpr), sh = Math.round(screen.height * dpr);
  const stampa = (nome, a, b) => [
    [`${nome}, orizzontale`, b, a],
    [`${nome}, verticale`, a, b],
  ];
  const gruppi = [
    ['Per lo schermo', [['Questo schermo', sw, sh], ['1920 × 1080', 1920, 1080], ['3840 × 2160', 3840, 2160]]],
    // in stampa, 300 punti per pollice
    ['Per stampare', [
      ...stampa('10 × 15 cm', 1181, 1772), ...stampa('13 × 18 cm', 1535, 2126), ...stampa('20 × 30 cm', 2362, 3543),
      ...stampa('A4', 2480, 3508), ...stampa('A3', 3508, 4961),
    ]],
    ['Per il web', [['Quadrata · 2000 × 2000', 2000, 2000], ['Orizzontale · 2400 × 1350', 2400, 1350], ['Verticale · 1600 × 2000', 1600, 2000]]],
  ];
  const dalleForme = [];
  for (const t of timbri) for (const f of t.forme || []) dalleForme.push([`${t.nome} · ${f.nome} · ${f.w} × ${f.h}`, f.w, f.h]);
  if (dalleForme.length) gruppi.push(['Dai timbri', dalleForme]);
  return gruppi;
}

function preparaMisure() {
  selectMisura.textContent = '';
  for (const [etichetta, misure] of misureDelCollage()) {
    const g = document.createElement('optgroup');
    g.label = etichetta;
    for (const [nome, w, h] of misure) g.append(new Option(nome, `${w}x${h}`));
    selectMisura.append(g);
  }
  const altro = document.createElement('optgroup');
  altro.label = 'Altro';
  altro.append(new Option('Libera…', 'libera'));
  selectMisura.append(altro);
  selectMisura.selectedIndex = 0; // si parte dalla misura dello schermo
  misuraLibera.hidden = true;
  lum.misura = selectMisura.value.split('x').map(Number);
}

const limitaLato = (n) => Math.min(12000, Math.max(200, Math.round(Number(n) || 0)));

selectMisura.addEventListener('change', () => {
  if (selectMisura.value === 'libera') {
    misuraLibera.hidden = false;
    liberaW.value = lum.misura[0];
    liberaH.value = lum.misura[1];
    liberaW.focus();
    return;
  }
  misuraLibera.hidden = true;
  cambiaMisura(selectMisura.value.split('x').map(Number));
});
for (const campo of [liberaW, liberaH]) {
  campo.addEventListener('change', () => {
    liberaW.value = limitaLato(liberaW.value);
    liberaH.value = limitaLato(liberaH.value);
    cambiaMisura([Number(liberaW.value), Number(liberaH.value)]);
  });
}

function cambiaMisura(m) {
  lum.misura = m;
  adattaFoglioCollage();
  scegliLeFoto();
}

// Quante foto, se le sceglie Menabò: più grande il foglio, più foto (da 5 a 9, D38)
function quanteAutomatiche() {
  const mp = (lum.misura[0] * lum.misura[1]) / 1e6;
  return Math.min(9, Math.max(5, Math.round(5 + 2 * Math.log2(mp / 1.3))));
}

// Il foglio occupa il vetro, con la sua forma
function adattaFoglioCollage() {
  const r = vetro.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const s = Math.min((r.width - 120) / lum.misura[0], (r.height - 150) / lum.misura[1]);
  foglioCollage.style.width = Math.max(40, lum.misura[0] * s) + 'px';
  foglioCollage.style.height = Math.max(40, lum.misura[1] * s) + 'px';
  document.getElementById('misura-foglio-collage').textContent = `${lum.misura[0]} × ${lum.misura[1]} pixel`;
}

// ---------- Entrare e uscire ----------
function apriLuminoso(voci, sottotitolo, apertoDa) {
  if (lum.aperto || voci.length < FOTO_MINIME) return;
  nascondiEtichetta();
  lum.aperto = true;
  lum.giro++;
  lum.fuori = new Set();
  lum.quante = null;
  lum.scelte = [];
  lum.guardate = false;
  lum.senzaModello = false;
  lum.disponibili = 0;
  lum.disposizione = 0;
  lum.viste = [];
  lum.apertoDa = apertoDa;
  // Una serie molto lunga: si guardano 100 foto, prese a intervalli regolari
  lum.voci = voci.length <= SERIE_MASSIMA ? voci : Array.from({ length: SERIE_MASSIMA }, (_, i) => voci[Math.floor(i * voci.length / SERIE_MASSIMA)]);
  lum.tutte = voci.length;
  lum.esame = lum.voci.map(() => null);
  document.getElementById('luminoso-sotto').textContent = sottotitolo;
  document.getElementById('conta-serie').textContent = voci.length === lum.voci.length ? `${voci.length} foto` : `${lum.voci.length} di ${voci.length} foto`;
  preparaMisure();
  preparaTelaietti();
  faseDiario(0);
  scelteCollage.textContent = '';
  notaCollage.textContent = '';
  // niente del collage di prima: si ricomincia da un foglio bianco
  delete foglioCollage.dataset.composto;
  delete foglioCollage.dataset.affinato;
  document.getElementById('tela-collage').classList.remove('vista');
  foglioCollage.classList.remove('sfumato');
  cmdSalvaCollage.disabled = true;
  cmdAltraDisposizione.disabled = true;
  fattoCollage.textContent = '';
  nascondiTolta();
  aggiornaContatoreCollage();

  document.body.classList.add('luminoso');
  tavolo.inert = true;
  document.getElementById('portatimbri').inert = true;
  luminoso.hidden = false;
  coloreBarra.content = '#1c1714';
  lum.titoloPrima = document.title;
  document.title = 'Tavolo luminoso · Menabò';
  vetro.classList.remove('acceso');
  void vetro.offsetWidth;
  vetro.classList.add('acceso');
  adattaFoglioCollage();
  document.getElementById('cmd-esci-luminoso').focus({ focusVisible: daTastiera });
  annuncio.textContent = `Tavolo luminoso. Guardo ${lum.voci.length} foto per scegliere le migliori.`;
  guardaLeFoto(lum.giro);
}

function chiudiLuminoso() {
  if (!lum.aperto) return;
  lum.aperto = false;
  lum.giro++;
  if (lum.lavoratore) { lum.lavoratore.terminate(); lum.lavoratore = null; }
  chiudiLavoratoreVolti();
  fermaCuciture();
  lum.composizione++;
  for (const e of lum.esame) if (e && e.url) URL.revokeObjectURL(e.url);
  lum.esame = [];
  lum.voci = [];
  telaietti.textContent = '';
  scelteCollage.textContent = '';
  luminoso.hidden = true;
  document.body.classList.remove('luminoso');
  tavolo.inert = false;
  document.getElementById('portatimbri').inert = false;
  coloreBarra.content = '#f1eadb';
  document.title = lum.titoloPrima || 'Menabò';
  annuncio.textContent = 'Di nuovo al tavolo.';
  // il fuoco torna a chi ha aperto: il comando, o il bottone del progetto (il muro può essere stato ridisegnato)
  const da = lum.apertoDa;
  const bersaglio = da && da.isConnected ? da : (da && da.dataset && da.dataset.id ? elencoFogli.querySelector(`.collage-foglio[data-id="${da.dataset.id}"]`) : null);
  (bersaglio && !bersaglio.hidden ? bersaglio : document.getElementById('cmd-apri')).focus({ focusVisible: daTastiera });
}

document.getElementById('cmd-esci-luminoso').addEventListener('click', chiudiLuminoso);

// Finché il tavolo luminoso è aperto, i tasti del tavolo (timbri, progetti, provino) non devono agire di nascosto
document.addEventListener('keydown', (e) => {
  if (!lum.aperto || document.querySelector('dialog[open]')) return;
  e.stopPropagation();
  if (e.key === 'Escape') {
    nascondiEtichetta();
    // Esc in un campo della misura libera chiude solo il campo
    if (!misuraLibera.hidden && misuraLibera.contains(e.target)) { selectMisura.focus(); return; }
    e.preventDefault();
    chiudiLuminoso();
  }
}, true);

window.addEventListener('resize', () => { if (lum.aperto) adattaFoglioCollage(); });

// ---------- Il diario sul bordo del vetro ----------
// Con «ferma» vero le fasi fatte restano segnate, ma nessuna è in corso
function faseDiario(n, ferma = false) {
  document.querySelectorAll('#diario li').forEach((li, i) => {
    li.className = i < n ? 'fatto' : i === n && !ferma ? 'ora' : '';
  });
}

// ---------- Le diapositive della serie ----------
function preparaTelaietti() {
  telaietti.textContent = '';
  lum.voci.forEach((voce, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'telaietto';
    b.dataset.i = i;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', `Tieni fuori ${voce.nome}`);
    b.innerHTML = '<span class="finestra-telaietto" aria-hidden="true"></span><span class="n" aria-hidden="true"></span><span class="spunta" aria-hidden="true">✓</span>';
    b.querySelector('.n').textContent = String(i + 1).padStart(2, '0');
    li.append(b);
    telaietti.append(li);
  });
}
const telaiettoDi = (i) => telaietti.querySelector(`.telaietto[data-i="${i}"]`);

telaietti.addEventListener('click', (e) => {
  const b = e.target.closest('.telaietto');
  if (!b || b.disabled) return;
  const i = Number(b.dataset.i);
  const nome = lum.voci[i].nome;
  nascondiTolta();
  if (lum.fuori.has(i)) { lum.fuori.delete(i); annuncio.textContent = `${nome} torna tra le foto da scegliere.`; }
  else { lum.fuori.add(i); annuncio.textContent = `${nome} resta fuori dal collage.`; }
  b.setAttribute('aria-pressed', String(lum.fuori.has(i)));
  scegliLeFoto();
});

// ---------- Guardare le foto: un lavoratore a parte, così la pagina non si blocca ----------
// Per ogni foto calcola una miniatura e qualche misura semplice:
// la nitidezza (quanto cambiano i pixel vicini), il dettaglio, la luce, e una piccola impronta
// per riconoscere le foto quasi uguali.
function codiceAnalisi() {
  self.onmessage = async (e) => {
    const { id, giro, file } = e.data;
    try {
      const bitmap = await createImageBitmap(file);
      const w = bitmap.width, h = bitmap.height;
      // la miniatura per le diapositive e per il foglio
      const sm = Math.min(1, 480 / Math.max(w, h));
      const tm = new OffscreenCanvas(Math.max(1, Math.round(w * sm)), Math.max(1, Math.round(h * sm)));
      tm.getContext('2d').drawImage(bitmap, 0, 0, tm.width, tm.height);
      // una copia piccola per le misure
      const sa = Math.min(1, 256 / Math.max(w, h));
      const aw = Math.max(3, Math.round(w * sa)), ah = Math.max(3, Math.round(h * sa));
      const ta = new OffscreenCanvas(aw, ah);
      const ga = ta.getContext('2d', { willReadFrequently: true });
      ga.drawImage(bitmap, 0, 0, aw, ah);
      bitmap.close();
      const px = ga.getImageData(0, 0, aw, ah).data;
      const grigio = new Float32Array(aw * ah);
      const colori = new Float32Array(27);
      let somma = 0, buio = 0, bruciato = 0;
      for (let k = 0, p = 0; k < grigio.length; k++, p += 4) {
        const r = px[p], g = px[p + 1], b = px[p + 2];
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        grigio[k] = y;
        somma += y;
        if (y < 8) buio++;
        if (y > 247) bruciato++;
        colori[Math.min(2, (r / 86) | 0) * 9 + Math.min(2, (g / 86) | 0) * 3 + Math.min(2, (b / 86) | 0)]++;
      }
      const n = grigio.length;
      // nitidezza: la varianza del laplaciano; dettaglio: la pendenza media
      let sl = 0, sl2 = 0, sg = 0, m = 0;
      for (let y = 1; y < ah - 1; y++) {
        for (let x = 1; x < aw - 1; x++) {
          const k = y * aw + x;
          const c = grigio[k];
          const l = grigio[k - 1] + grigio[k + 1] + grigio[k - aw] + grigio[k + aw] - 4 * c;
          sl += l; sl2 += l * l;
          sg += Math.abs(grigio[k + 1] - c) + Math.abs(grigio[k + aw] - c);
          m++;
        }
      }
      const media = sl / m;
      // l'impronta: la foto ridotta a 8 × 8 grigi, centrata e normalizzata
      const firma = new Float32Array(64);
      for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) firma[((y * 8 / ah) | 0) * 8 + ((x * 8 / aw) | 0)] += grigio[y * aw + x];
      let mf = 0;
      for (let k = 0; k < 64; k++) mf += firma[k] / 64;
      let nf = 0;
      for (let k = 0; k < 64; k++) { firma[k] -= mf; nf += firma[k] * firma[k]; }
      nf = Math.sqrt(nf) || 1;
      for (let k = 0; k < 64; k++) firma[k] /= nf;
      for (let k = 0; k < 27; k++) colori[k] /= n;
      const blob = await tm.convertToBlob({ type: 'image/webp', quality: 0.82 });
      self.postMessage({
        id, giro, blob, w, h,
        nitidezza: sl2 / m - media * media,
        dettaglio: sg / m,
        luce: somma / n / 255,
        buio: buio / n,
        bruciato: bruciato / n,
        firma, colori,
      });
    } catch {
      self.postMessage({ id, giro, errore: true });
    }
  };
}

function lavoratoreAnalisi() {
  if (lum.lavoratore) return lum.lavoratore;
  if (!('OffscreenCanvas' in window) || !('createImageBitmap' in window)) return null;
  const url = URL.createObjectURL(new Blob([`(${codiceAnalisi})()`], { type: 'text/javascript' }));
  lum.lavoratore = new Worker(url);
  URL.revokeObjectURL(url);
  return lum.lavoratore;
}

// Una foto alla volta: il lavoratore risponde, e si passa alla seguente
function esaminaFoto(l, i, giro) {
  return new Promise((ok) => {
    const voce = lum.voci[i];
    const finito = (r) => { l.removeEventListener('message', risposta); ok(r); };
    const risposta = (e) => { if (e.data.id === i && e.data.giro === giro) finito(e.data); };
    l.addEventListener('message', risposta);
    voce.prendi().then((file) => l.postMessage({ id: i, giro, file }), () => finito({ errore: true }));
  });
}

async function guardaLeFoto(giro) {
  const l = lavoratoreAnalisi();
  const totale = lum.voci.length;
  if (!l) {
    statoDiario.textContent = 'Questo browser non sa guardare le foto per il collage.';
    return;
  }
  if (lum.tutte > totale) notaCollage.textContent = `La serie ha ${lum.tutte} foto: ne guardo ${totale}, prese da tutta la serie.`;
  for (let i = 0; i < totale; i++) {
    statoDiario.textContent = `Guardo le foto: ${i + 1} di ${totale}`;
    const r = await esaminaFoto(l, i, giro);
    if (giro !== lum.giro) return;
    const b = telaiettoDi(i);
    if (r.errore) {
      lum.esame[i] = { errore: true };
      b.disabled = true;
      b.classList.add('illeggibile');
      b.setAttribute('aria-label', `${lum.voci[i].nome}: non si apre`);
      continue;
    }
    const url = URL.createObjectURL(r.blob);
    lum.esame[i] = { ...r, url }; // la miniatura resta anche come blob: serve all'anteprima del collage
    const img = document.createElement('img');
    img.alt = '';
    img.src = url;
    b.querySelector('.finestra-telaietto').append(img);
  }
  if (giro !== lum.giro) return;
  lum.guardate = true;
  scegliLeFoto();
  annuncio.textContent = `Ho scelto ${lum.scelte.length} foto su ${lum.voci.length}.`;
}

// ---------- Scegliere le migliori ----------
// Ogni foto ha un punteggio: nitida e ricca di dettagli sale, troppo buia o bruciata scende.
// Poi si sceglie una alla volta la migliore, ma scartando le quasi uguali
// e preferendo quelle diverse da quelle già prese.
function punteggiCollage(indici) {
  const zeta = (valori) => {
    const m = valori.reduce((a, b) => a + b, 0) / valori.length;
    const d = Math.sqrt(valori.reduce((a, b) => a + (b - m) ** 2, 0) / valori.length) || 1;
    return valori.map((v) => (v - m) / d);
  };
  const es = indici.map((i) => lum.esame[i]);
  const zn = zeta(es.map((e) => Math.log1p(e.nitidezza)));
  const zd = zeta(es.map((e) => e.dettaglio));
  const p = new Map();
  indici.forEach((i, k) => {
    const e = es[k];
    const luce = Math.max(0, Math.abs(e.luce - 0.47) - 0.2) * 4 + (e.buio + e.bruciato) * 3;
    const piccola = Math.max(e.w, e.h) < 800 ? 1 : 0;
    p.set(i, zn[k] + 0.5 * zd[k] - luce - piccola);
  });
  return p;
}

function somiglianza(a, b) {
  const ea = lum.esame[a], eb = lum.esame[b];
  let forma = 0, colore = 0;
  for (let k = 0; k < 64; k++) forma += ea.firma[k] * eb.firma[k];
  for (let k = 0; k < 27; k++) colore += Math.min(ea.colori[k], eb.colori[k]);
  return { forma, colore, quasiUguali: forma > 0.92 && colore > 0.8 };
}

function scegliLeFoto() {
  if (!lum.aperto || !lum.guardate) return;
  const buone = lum.voci.map((_, i) => i).filter((i) => lum.esame[i] && !lum.esame[i].errore);
  const disponibili = buone.filter((i) => !lum.fuori.has(i));
  const massimo = Math.min(FOTO_MASSIME, disponibili.length);
  if (lum.quante !== null) lum.quante = Math.min(Math.max(FOTO_MINIME, lum.quante), Math.max(FOTO_MINIME, massimo));
  const quante = Math.min(lum.quante !== null ? lum.quante : quanteAutomatiche(), massimo);
  const punti = disponibili.length ? punteggiCollage(disponibili) : new Map();
  const scelte = [];
  const restano = new Set(disponibili);
  // Due giri: nel primo le quasi uguali sono escluse; nel secondo, solo se mancano foto, si riprendono
  for (const permetti of [false, true]) {
    while (scelte.length < quante && restano.size) {
      let meglio = -1, valore = -Infinity;
      for (const i of restano) {
        let vicina = 0, doppia = false;
        for (const s of scelte) {
          const sim = somiglianza(i, s);
          if (sim.quasiUguali) doppia = true;
          vicina = Math.max(vicina, 0.6 * Math.max(0, sim.forma) + 0.4 * sim.colore);
        }
        if (doppia && !permetti) continue;
        const v = punti.get(i) - 3 * Math.max(0, vicina - 0.6) / 0.4;
        if (v > valore) { valore = v; meglio = i; }
      }
      if (meglio < 0) break;
      scelte.push(meglio);
      restano.delete(meglio);
    }
  }
  lum.scelte = scelte;
  lum.disponibili = disponibili.length;
  for (const b of telaietti.querySelectorAll('.telaietto')) {
    const i = Number(b.dataset.i);
    b.classList.toggle('tenuta', scelte.includes(i));
    b.classList.toggle('fuori', lum.fuori.has(i));
  }
  const parole = scelte.length === 1 ? 'una' : String(scelte.length);
  notaCollage.textContent = `Menabò ne ha scelte ${parole} su ${disponibili.length}. Un clic su una diapositiva la tiene fuori, o la rimette.`;
  if (lum.tutte > lum.voci.length) notaCollage.textContent += ` La serie ha ${lum.tutte} foto: ne ho guardate ${lum.voci.length}, prese da tutta la serie.`;
  if (lum.senzaModello) notaCollage.textContent += ` ${NOTA_SENZA_MODELLO}`;
  if (disponibili.length < FOTO_MINIME) notaCollage.textContent = 'Per un collage servono almeno due foto. Rimetti dentro qualche diapositiva.';
  aggiornaContatoreCollage();
  componiCollage();
}

function aggiornaContatoreCollage() {
  const n = lum.scelte.length;
  quanteCollage.textContent = String(n);
  const pronte = lum.guardate && lum.aperto;
  cmdMenoFoto.disabled = !pronte || n <= FOTO_MINIME;
  cmdPiuFoto.disabled = !pronte || n >= Math.min(FOTO_MASSIME, lum.disponibili || 0);
}

cmdMenoFoto.addEventListener('click', () => {
  lum.quante = Math.max(FOTO_MINIME, lum.scelte.length - 1);
  scegliLeFoto();
  if (cmdMenoFoto.disabled) cmdPiuFoto.focus({ focusVisible: daTastiera });
});
cmdPiuFoto.addEventListener('click', () => {
  lum.quante = Math.min(FOTO_MASSIME, lum.scelte.length + 1);
  scegliLeFoto();
  if (cmdPiuFoto.disabled) cmdMenoFoto.focus({ focusVisible: daTastiera });
});

// ---------- Comporre sotto gli occhi (18b) ----------
// Prima i volti e la parte importante di ogni foto scelta, poi la disposizione:
// le foto volano dalle diapositive al loro posto, e i volti e le parti importanti si cerchiano.
const calmoCollage = matchMedia('(prefers-reduced-motion: reduce)');
const attesaCollage = (ms) => new Promise((ok) => setTimeout(ok, calmoCollage.matches ? 0 : ms));

async function componiCollage(altra = false) {
  const mio = ++lum.composizione;
  const vivo = () => lum.aperto && mio === lum.composizione;
  const scelte = lum.scelte.slice();
  scelteCollage.textContent = '';
  tolgoCollage.textContent = '';
  delete foglioCollage.dataset.composto;
  delete foglioCollage.dataset.affinato;
  fermaCuciture();
  document.getElementById('tela-collage').classList.remove('vista');
  document.getElementById('cuciture-collage').classList.remove('vista');
  document.getElementById('cuciture-collage').textContent = '';
  foglioCollage.classList.remove('sfumato');
  cmdSalvaCollage.disabled = true;
  fattoCollage.textContent = '';
  cmdAltraDisposizione.disabled = scelte.length < FOTO_MINIME;
  if (scelte.length < FOTO_MINIME) { faseDiario(1, true); statoDiario.textContent = ''; return; }

  // 1. I volti e la parte importante, una foto alla volta, nel lavoratore
  faseDiario(1);
  const da = scelte.filter((i) => !lum.esame[i].parte);
  if (da.length) {
    const l = await lavoratoreVolti();
    if (!vivo()) return;
    if (l && !volt.conModello && !lum.senzaModello) {
      lum.senzaModello = true;
      notaCollage.textContent += ` ${NOTA_SENZA_MODELLO}`;
    }
    for (let k = 0; k < da.length; k++) {
      const i = da[k];
      statoDiario.textContent = `Cerco i volti: ${k + 1} di ${da.length}`;
      const r = l ? await guardaVolti(l, i, lum.giro, lum.voci[i]) : { errore: true };
      if (!vivo()) return;
      lum.esame[i].volti = r.errore ? [] : r.volti;
      lum.esame[i].parte = r.errore ? { x: 0.25, y: 0.25, w: 0.5, h: 0.5 } : r.parte;
    }
  }

  // 2. La disposizione: si provano molte disposizioni e si tiene la migliore
  faseDiario(2);
  statoDiario.textContent = 'Dispongo le foto sul foglio';
  const [W, H] = lum.misura;
  const foto = scelte.map((i) => ({ i, w: lum.esame[i].w, h: lum.esame[i].h, volti: lum.esame[i].volti, parte: lum.esame[i].parte }));
  const { posti, tagli, impronta } = disponiCollage(foto, W, H, 1 + lum.disposizione, altra ? lum.viste : []);
  // le disposizioni già viste si ricordano finché si chiede «Un'altra»; finite quelle diverse, si ricomincia
  lum.viste = altra && !lum.viste.includes(impronta) ? [...lum.viste, impronta] : [impronta];
  lum.posti = posti;
  lum.tagli = tagli;
  const pc = (v, tot) => `${(v / tot) * 100}%`;
  const caselle = posti.map((p) => {
    const li = document.createElement('li');
    li.className = 'casella-collage';
    li.dataset.i = p.i;
    li.dataset.volti = p.volti.length;
    Object.assign(li.style, { left: pc(p.cella.x, W), top: pc(p.cella.y, H), width: pc(p.cella.w, W), height: pc(p.cella.h, H) });
    const img = document.createElement('img');
    img.alt = '';
    img.src = lum.esame[p.i].url;
    // la foto si misura rispetto alla sua casella
    Object.assign(img.style, { left: pc(p.posa.x - p.cella.x, p.cella.w), top: pc(p.posa.y - p.cella.y, p.cella.h), width: pc(p.posa.w, p.cella.w), height: pc(p.posa.h, p.cella.h) });
    li.append(img);
    const segni = p.volti.length ? p.volti.map((v) => ['segno-volto', v]) : [['segno-parte', p.parte]];
    for (const [classe, q] of segni) {
      const s = document.createElement('span');
      s.className = classe;
      s.setAttribute('aria-hidden', 'true');
      Object.assign(s.style, { left: pc(q.x - p.cella.x, p.cella.w), top: pc(q.y - p.cella.y, p.cella.h), width: pc(q.w, p.cella.w), height: pc(q.h, p.cella.h) });
      li.append(s);
    }
    scelteCollage.append(li);
    return li;
  });
  preparaTogli(posti, W, H);

  // 3. Le foto volano dalle diapositive al loro posto
  if (!calmoCollage.matches) {
    for (const li of caselle) {
      const da = telaiettoDi(li.dataset.i).getBoundingClientRect(), a = li.getBoundingClientRect();
      li.style.transform = `translate(${da.left - a.left}px, ${da.top - a.top}px) scale(${da.width / a.width}, ${da.height / a.height})`;
      li.classList.add('in-volo');
    }
    void scelteCollage.offsetWidth;
  }
  for (const li of caselle) {
    li.classList.remove('in-volo');
    li.style.transform = '';
    await attesaCollage(220);
    if (!vivo()) return;
    li.classList.add('posata');
  }
  await attesaCollage(500);
  if (!vivo()) return;
  const volti = posti.reduce((a, p) => a + p.volti.length, 0);
  const frase = `Il collage: ${posti.length} foto${volti ? `, ${volti === 1 ? 'un volto' : volti + ' volti'}` : ''}.`;
  foglioCollage.setAttribute('aria-label', frase);

  // 4. Le cuciture e la sfumatura (18c): prima un'anteprima piccola, poi alla misura dello schermo
  faseDiario(3);
  statoDiario.textContent = 'Cucio dove le foto si sovrappongono';
  const largo = foglioCollage.getBoundingClientRect().width;
  const lavoro = async (larghezza, vera) => {
    const Wpx = Math.max(16, Math.round(larghezza)), scala = Wpx / W;
    const dati = [];
    for (const p of posti) {
      let immagine = lum.esame[p.i].blob;
      if (vera) { try { immagine = await lum.voci[p.i].prendi(); } catch { /* resta la miniatura */ } }
      dati.push({ immagine, posa: p.posa, espansa: p.espansa, protetto: p.protetto, cella: p.cella });
    }
    return { numero: mio, W: Wpx, H: Math.max(16, Math.round(H * scala)), scala, posti: dati, tagli: lum.tagli };
  };
  let quandoCuciture = performance.now();
  const anteprima = await cuciCollage(await lavoro(largo * 0.5, false), (cuciture) => {
    if (!vivo()) return;
    mostraCuciture(cuciture);
    quandoCuciture = performance.now();
  });
  if (!vivo()) return;
  // le cuciture a matita restano in vista almeno un secondo, così si vedono
  await attesaCollage(Math.max(0, 1100 - (performance.now() - quandoCuciture)));
  if (!vivo()) return;
  if (!anteprima) {
    faseDiario(3, true);
    statoDiario.textContent = 'Questo browser non sa sfumare le foto: restano accostate.';
    foglioCollage.dataset.composto = 'si';
    annuncio.textContent = `${frase} Le foto sono al loro posto.`;
    return;
  }
  faseDiario(4);
  statoDiario.textContent = 'Sfumo le cuciture';
  mostraTela(anteprima);
  lum.misureCuciture = anteprima.misure;
  // per le prove: quanto sono diverse le foto lungo le cuciture, e in media nelle fasce
  foglioCollage.dataset.cuciture = [anteprima.misure.costoCuciture, anteprima.misure.costoTaglio, anteprima.misure.costoFasce].map((v) => v.toFixed(1)).join(" ");
  await attesaCollage(1300);
  if (!vivo()) return;
  foglioCollage.dataset.composto = 'si';
  annuncio.textContent = `${frase} Le cuciture sono sfumate: ora lo rifinisco.`;
  // la stessa composizione, alla misura dello schermo e dalle foto vere: si affina
  const dpr = window.devicePixelRatio || 1;
  const datiRifiniti = await lavoro(Math.min(W, largo * dpr, 2400), true);
  const rifinito = await cuciCollage(datiRifiniti, () => {});
  if (!vivo()) return;
  if (rifinito) mostraTela(rifinito);
  lum.larghezzaRifinita = datiRifiniti.W; // il collage salvato avrà le stesse cuciture
  cmdSalvaCollage.disabled = false;
  faseDiario(5);
  statoDiario.textContent = 'Il collage è pronto.';
  foglioCollage.dataset.affinato = 'si';
  annuncio.textContent = 'Il collage è pronto.';
}

// Le cuciture, disegnate a matita rossa sopra le foto accostate
function mostraCuciture(cuciture) {
  const svg = document.getElementById('cuciture-collage');
  svg.textContent = '';
  for (const punti of cuciture) {
    const linea = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    linea.setAttribute('points', punti.map(([x, y]) => `${x},${y}`).join(' '));
    svg.append(linea);
  }
  svg.classList.add('vista');
}

// Il collage sfumato compare sopra le foto accostate, e le cuciture svaniscono
function mostraTela(r) {
  const tela = document.getElementById('tela-collage');
  tela.width = r.immagine.width;
  tela.height = r.immagine.height;
  tela.getContext('2d').drawImage(r.immagine, 0, 0);
  r.immagine.close();
  tela.classList.add('vista');
  document.getElementById('cuciture-collage').classList.remove('vista');
  foglioCollage.classList.add('sfumato');
}
