// Le proposte di taglio e «Al suo posto» (decisioni D18, D35).
// Menabò guarda la foto girata, piccola, e misura dove ci sono dettagli e colori diversi dal resto.
// Poi cerca tre o quattro tagli con le proporzioni della forma che tengono dentro il più possibile
// di quell'interesse, senza tagliare a metà quello che c'è sui bordi. Tutto qui, nel browser.
// «Al suo posto» mostra la foto tagliata in tre grandezze: vera, in una pagina, su un telefono.
const cmdProposte = document.getElementById('cmd-proposte');
const fogliettoProposte = document.getElementById('proposte');
const elencoProposte = document.getElementById('elenco-proposte');
const cmdAlSuoPosto = document.getElementById('cmd-al-suo-posto');
const schedaAlSuoPosto = document.getElementById('scheda-al-suo-posto');

const LATO_MAPPA = 160;     // il lato lungo della foto piccola su cui si misura l'interesse
const LATO_PROVINI = 420;   // il lato lungo della foto da cui si ritagliano le miniature
let proposteAperte = false;
let proposteDi = null;      // { chiave, tagli: [{ x, y, w, h }] }

// ---------- La mappa dell'interesse ----------
// Per ogni punto: quanto cambia la luce intorno (i dettagli) e quanto il colore si stacca da quello medio.
function mappaInteresse(o) {
  const vista = { ...o, taglio: null, forma: null };
  const m = misureOrientate(foto.naturalWidth, foto.naturalHeight, vista);
  const scala = Math.min(1, LATO_MAPPA / Math.max(m.w, m.h));
  const tela = disegnaGirata(foto, foto.naturalWidth, foto.naturalHeight, vista, scala);
  const w = tela.width, h = tela.height;
  const px = tela.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const luce = new Float32Array(w * h);
  let mr = 0, mg = 0, mb = 0;
  for (let i = 0; i < w * h; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    luce[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    mr += r; mg += g; mb += b;
  }
  mr /= w * h; mg /= w * h; mb /= w * h;
  const interesse = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // I dettagli: la differenza di luce con i vicini (Sobel)
      const l = (dx, dy) => luce[Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))];
      const gx = l(1, -1) + 2 * l(1, 0) + l(1, 1) - l(-1, -1) - 2 * l(-1, 0) - l(-1, 1);
      const gy = l(-1, 1) + 2 * l(0, 1) + l(1, 1) - l(-1, -1) - 2 * l(0, -1) - l(1, -1);
      const dettaglio = Math.hypot(gx, gy) / 1442; // da 0 a 1
      // Il colore che si stacca dalla media della foto
      const r = px[i * 4] - mr, g = px[i * 4 + 1] - mg, b = px[i * 4 + 2] - mb;
      const colore = Math.hypot(r, g, b) / 441;
      interesse[i] = dettaglio + 0.6 * colore * colore;
    }
  }
  const morbido = sfoca(interesse, w, h, Math.max(1, Math.round(Math.min(w, h) / 40)));
  // Anche le somme pesate per x e per y: danno il baricentro dell'interesse dentro un taglio
  const perX = new Float32Array(w * h), perY = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { perX[i] = morbido[i] * ((i % w) + 0.5); perY[i] = morbido[i] * (Math.floor(i / w) + 0.5); }
  return { w, h, somme: sommeCumulate(morbido, w, h), sommeX: sommeCumulate(perX, w, h), sommeY: sommeCumulate(perY, w, h) };
}

// Una sfocatura a scatola, così l'interesse si allarga un poco intorno ai dettagli
function sfoca(v, w, h, raggio) {
  const s = sommeCumulate(v, w, h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - raggio), x1 = Math.min(w, x + raggio + 1);
      const y0 = Math.max(0, y - raggio), y1 = Math.min(h, y + raggio + 1);
      out[y * w + x] = sommaIn(s, w, x0, y0, x1, y1) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}
// Le somme cumulate: la somma di un rettangolo qualsiasi costa quattro letture
function sommeCumulate(v, w, h) {
  const s = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let riga = 0;
    for (let x = 0; x < w; x++) {
      riga += v[y * w + x];
      s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + riga;
    }
  }
  return s;
}
const sommaIn = (s, w, x0, y0, x1, y1) => s[y1 * (w + 1) + x1] - s[y0 * (w + 1) + x1] - s[y1 * (w + 1) + x0] + s[y0 * (w + 1) + x0];

// ---------- I tagli proposti ----------
// k: il rapporto larghezza su altezza del taglio, in frazioni della foto girata
function cercaTagli(mappa, k) {
  const { w, h, somme, sommeX, sommeY } = mappa;
  const tutto = sommaIn(somme, w, 0, 0, w, h) || 1;
  let lw = Math.min(1, k), lh = lw / k;
  if (lh > 1) { lh = 1; lw = k; }
  const intera = lw > 0.999 && lh > 0.999;
  const misure = intera ? [0.84, 0.68, 0.54] : [1, 0.8, 0.62];
  const passo = Math.max(1, Math.round(Math.max(w, h) / 48));
  const candidati = [];
  for (const s of misure) {
    const cw = Math.max(2, Math.round(lw * s * w)), ch = Math.max(2, Math.round(lh * s * h));
    const bordo = Math.max(1, Math.round(Math.min(cw, ch) * 0.06));
    const migliori = [];
    for (let y = 0; y + ch <= h; y += passo) {
      for (let x = 0; x + cw <= w; x += passo) {
        const dentro = sommaIn(somme, w, x, y, x + cw, y + ch);
        const nucleo = sommaIn(somme, w, x + bordo, y + bordo, x + cw - bordo, y + ch - bordo);
        // Dentro tanto interesse; sul bordo poco, così non si taglia a metà quello che conta
        const densitaBordo = (dentro - nucleo) / Math.max(1, cw * ch - (cw - 2 * bordo) * (ch - 2 * bordo));
        const densitaMedia = tutto / (w * h);
        // Quello che conta sta meglio vicino al centro del taglio che schiacciato in un angolo
        const cx = dentro > 0 ? sommaIn(sommeX, w, x, y, x + cw, y + ch) / dentro : x + cw / 2;
        const cy = dentro > 0 ? sommaIn(sommeY, w, x, y, x + cw, y + ch) / dentro : y + ch / 2;
        const fuoriCentro = Math.hypot((cx - (x + cw / 2)) / cw, (cy - (y + ch / 2)) / ch);
        const voto = dentro / tutto - 0.12 * s * (densitaBordo / densitaMedia) - 0.25 * fuoriCentro;
        migliori.push({ x: x / w, y: y / h, w: cw / w, h: ch / h, voto });
      }
    }
    migliori.sort((a, b) => b.voto - a.voto);
    candidati.push(...migliori.slice(0, 12).map((c) => ({ ...c, s })));
  }
  // Tre o quattro tagli diversi tra loro: uno per grandezza, poi il migliore che resta
  const scelti = [];
  for (const s of misure) {
    const c = candidati.find((d) => d.s === s && scelti.every((e) => sovrapposti(d, e) < 0.8));
    if (c) scelti.push(c);
  }
  // Il quarto: della grandezza di mezzo, spostato rispetto agli altri
  const altro = candidati.filter((d) => d.s === misure[1] && scelti.every((e) => sovrapposti(d, e) < 0.7)).sort((a, b) => b.voto - a.voto)[0];
  if (altro) scelti.push(altro);
  // Le frazioni si allineano esattamente alla foto, e alle proporzioni della forma
  return scelti.slice(0, 4).map((c) => {
    const cw = Math.min(1, c.w), ch = Math.min(1, cw / k);
    return { x: stringi(c.x, 0, 1 - cw), y: stringi(c.y, 0, 1 - ch), w: cw, h: ch };
  });
}
// Quanto due tagli si coprono: l'area in comune sull'area che coprono insieme
function sovrapposti(a, b) {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}

// Le proporzioni da tenere: quelle della forma, o con «Libera» quelle della foto
function rapportoDelleProposte(o) {
  return rapportoInFrazioni(o) || 1;
}
const chiaveProposte = (o) => [foto.currentSrc || foto.src, o.quarti, o.specchio, o.gradi, rapportoDelleProposte(o).toFixed(5)].join('|');

// ---------- Il foglietto delle proposte ----------
function apriProposte(aperte) {
  proposteAperte = aperte;
  cmdProposte.setAttribute('aria-pressed', String(aperte));
  fogliettoProposte.hidden = !aperte;
  if (aperte) aggiornaProposte();
  if (!bancoLavoro.hidden) disegnaDopo();
}
cmdProposte.addEventListener('click', () => {
  apriProposte(!proposteAperte);
  if (proposteAperte) {
    const n = proposteDi ? proposteDi.tagli.length : 0;
    annuncio.textContent = n ? `${n === 1 ? 'Una proposta' : `${n} proposte`} di taglio, sotto la foto.` : 'Non trovo tagli da proporre per questa foto.';
  } else annuncio.textContent = 'Proposte messe via.';
});

// Si chiama a ogni disegno del banco: ricalcola solo se è cambiata la foto, il verso o la forma
function aggiornaProposte() {
  if (!proposteAperte || !squadrando || anteprima) return;
  const o = attuale();
  const chiave = chiaveProposte(o);
  if (!proposteDi || proposteDi.chiave !== chiave) {
    const k = rapportoDelleProposte(o);
    proposteDi = { chiave, tagli: cercaTagli(mappaInteresse(o), k) };
    disegnaProposte(o);
  }
  for (const b of elencoProposte.querySelectorAll('.proposta')) {
    b.setAttribute('aria-pressed', String(stessoTaglio(proposteDi.tagli[Number(b.dataset.n)], o.taglio)));
  }
}

function disegnaProposte(o) {
  elencoProposte.textContent = '';
  const vista = { ...o, taglio: null, forma: null };
  const m = misureOrientate(foto.naturalWidth, foto.naturalHeight, vista);
  const sorgente = disegnaGirata(foto, foto.naturalWidth, foto.naturalHeight, vista, Math.min(1, LATO_PROVINI / Math.max(m.w, m.h)));
  const alta = 80 * Math.min(2, window.devicePixelRatio || 1); // le miniature sono alte 5 rem
  proposteDi.tagli.forEach((t, n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'proposta';
    b.dataset.n = n;
    const tela = document.createElement('canvas');
    tela.height = alta;
    tela.width = Math.max(1, Math.round(alta * (t.w * m.w) / (t.h * m.h)));
    const g = tela.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(sorgente, t.x * sorgente.width, t.y * sorgente.height, t.w * sorgente.width, t.h * sorgente.height, 0, 0, tela.width, tela.height);
    const finali = misureFinali(foto.naturalWidth, foto.naturalHeight, { ...o, taglio: t });
    b.setAttribute('aria-label', `Proposta ${n + 1}: ${numeroIntero.format(finali.w)} × ${numeroIntero.format(finali.h)} pixel`);
    b.append(tela);
    b.addEventListener('click', () => scegliProposta(t, n));
    elencoProposte.append(b);
  });
  fogliettoProposte.classList.toggle('vuoto', !proposteDi.tagli.length);
}

function scegliProposta(t, n) {
  const o = attuale();
  if (!stessoTaglio(t, o.taglio)) faiPasso('taglia', { taglio: tieni({ ...t }), forma: o.forma });
  annuncio.textContent = `Proposta ${n + 1}: ${misuraTaglio.textContent}.`;
  elencoProposte.querySelector(`.proposta[data-n="${n}"]`)?.focus({ preventScroll: true });
}

// ---------- Al suo posto ----------
const ALTA_SUL_TELEFONO = 56;   // come una copertina nell'elenco di un telefono
const LARGA_IN_PAGINA = 320;    // come un'immagine nella colonna di una pagina web

function apriAlSuoPosto() {
  const tela = telaDellaCopia();
  const w = tela.width, h = tela.height;
  const parole = `${numeroIntero.format(w)} × ${numeroIntero.format(h)} pixel`;
  // Alla sua misura vera, se ci sta; altrimenti ridotta, e lo dice
  const spazio = { w: window.innerWidth * 0.5, h: window.innerHeight * 0.5 };
  const vera = Math.min(1, spazio.w / w, spazio.h / h);
  const misure = [
    { id: 'al-posto-vera', scala: vera, frase: vera < 1 ? `Alla sua misura, ${parole}: qui ridotta, per stare nello schermo.` : `Alla sua misura, ${parole}.` },
    { id: 'al-posto-pagina', scala: Math.min(1, LARGA_IN_PAGINA / w), frase: 'In una pagina web.' },
    { id: 'al-posto-telefono', scala: Math.min(1, ALTA_SUL_TELEFONO / h), frase: 'Nell\'elenco di un telefono.' },
  ];
  const densita = window.devicePixelRatio || 1;
  for (const m of misure) {
    const fig = document.getElementById(m.id);
    const t = fig.querySelector('canvas');
    t.width = Math.max(1, Math.round(w * m.scala * densita));
    t.height = Math.max(1, Math.round(h * m.scala * densita));
    t.style.width = `${Math.max(1, Math.round(w * m.scala))}px`;
    t.style.height = `${Math.max(1, Math.round(h * m.scala))}px`;
    const g = t.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(tela, 0, 0, t.width, t.height);
    fig.querySelector('figcaption').textContent = m.frase;
  }
  schedaAlSuoPosto.showModal();
  document.getElementById('cmd-chiudi-al-suo-posto').focus({ focusVisible: daTastiera });
}
cmdAlSuoPosto.addEventListener('click', apriAlSuoPosto);
// Un clic fuori dalla scheda la chiude
schedaAlSuoPosto.addEventListener('click', (e) => { if (e.target === schedaAlSuoPosto) schedaAlSuoPosto.close(); });
schedaAlSuoPosto.addEventListener('close', () => cmdAlSuoPosto.focus({ focusVisible: daTastiera }));
