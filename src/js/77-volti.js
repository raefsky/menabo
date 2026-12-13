// I volti e la parte importante di ogni foto del collage (tappa 18b, decisione D40).
// I volti li trova YuNet, un piccolo modello libero (licenza MIT), con un motore scritto qui:
// il modello si scarica la prima volta che si fa un collage, poi resta nel browser.
// Dove non ci sono volti, la parte importante è la zona con più dettagli e colori che si staccano,
// con la stessa idea delle proposte di taglio. Tutto gira in un lavoratore a parte.
const MODELLO_VOLTI = 'modelli/yunet-2023mar';
let modelloVolti = null; // Promise<{ modello, pesi }>, o null finché non serve

function caricaModelloVolti() {
  if (!modelloVolti) {
    modelloVolti = Promise.all([
      fetch(MODELLO_VOLTI + '.json').then((r) => { if (!r.ok) throw new Error('modello'); return r.json(); }),
      fetch(MODELLO_VOLTI + '.bin').then((r) => { if (!r.ok) throw new Error('modello'); return r.arrayBuffer(); }),
    ]).then(([modello, dati]) => ({ modello, pesi: new Float32Array(dati) }));
    modelloVolti.catch(() => { modelloVolti = null; }); // senza rete si riprova la volta dopo
  }
  return modelloVolti;
}

function codiceVolti() {
  let rete = null;

  // ---------- Il motore: solo i passi che servono a YuNet. Tensori in ordine canale, riga, colonna ----------
  function esegui(ingresso, C, H, W) {
    const t = new Map();
    t.set(rete.modello.ingresso, { d: ingresso, c: C, h: H, w: W });
    for (const p of rete.modello.passi) {
      const a = t.get(p.in);
      if (p.op === 'conv') t.set(p.out, conv(a, p));
      else if (p.op === 'relu') { const d = a.d; for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] = 0; t.set(p.out, a); }
      else if (p.op === 'max2') t.set(p.out, max2(a));
      else if (p.op === 'su2') t.set(p.out, su2(a));
      else if (p.op === 'add') { const b = t.get(p.in2), d = new Float32Array(a.d.length); for (let i = 0; i < d.length; i++) d[i] = a.d[i] + b.d[i]; t.set(p.out, { ...a, d }); }
    }
    const uscite = {};
    for (const [nome, da] of Object.entries(rete.modello.teste)) uscite[nome] = t.get(da);
    return uscite;
  }
  function conv(a, p) {
    const { k, s, g, co, ci } = p, pad = p.p;
    const ho = Math.floor((a.h + 2 * pad - k) / s) + 1, wo = Math.floor((a.w + 2 * pad - k) / s) + 1;
    const n = ho * wo, d = new Float32Array(co * n);
    const w = rete.pesi.subarray(p.w[0], p.w[0] + p.w[1]), b = rete.pesi.subarray(p.b[0], p.b[0] + p.b[1]);
    const perGruppo = co / g, ai = a.d, hi = a.h, wi = a.w, ni = hi * wi;
    if (k === 1 && s === 1 && g === 1) {
      for (let o = 0; o < co; o++) {
        const off = o * n;
        d.fill(b[o], off, off + n);
        for (let c = 0; c < ci; c++) {
          const v = w[o * ci + c];
          if (v === 0) continue;
          const ii = c * ni;
          for (let q = 0; q < n; q++) d[off + q] += v * ai[ii + q];
        }
      }
      return { d, c: co, h: ho, w: wo };
    }
    for (let o = 0; o < co; o++) {
      const off = o * n;
      d.fill(b[o], off, off + n);
      const gruppo = Math.floor(o / perGruppo);
      for (let c = 0; c < ci; c++) {
        const ii = (gruppo * ci + c) * ni;
        for (let ky = 0; ky < k; ky++) {
          for (let kx = 0; kx < k; kx++) {
            const v = w[((o * ci + c) * k + ky) * k + kx];
            const x0 = Math.max(0, Math.ceil((pad - kx) / s)), x1 = Math.min(wo, Math.floor((wi - 1 + pad - kx) / s) + 1);
            for (let y = 0; y < ho; y++) {
              const yy = y * s + ky - pad;
              if (yy < 0 || yy >= hi) continue;
              const riga = ii + yy * wi + kx - pad, dst = off + y * wo;
              if (s === 1) for (let x = x0; x < x1; x++) d[dst + x] += v * ai[riga + x];
              else for (let x = x0; x < x1; x++) d[dst + x] += v * ai[riga + x * s];
            }
          }
        }
      }
    }
    return { d, c: co, h: ho, w: wo };
  }
  function max2(a) {
    const ho = a.h >> 1, wo = a.w >> 1, d = new Float32Array(a.c * ho * wo);
    for (let c = 0; c < a.c; c++) for (let y = 0; y < ho; y++) for (let x = 0; x < wo; x++) {
      const i = c * a.h * a.w + 2 * y * a.w + 2 * x;
      d[(c * ho + y) * wo + x] = Math.max(a.d[i], a.d[i + 1], a.d[i + a.w], a.d[i + a.w + 1]);
    }
    return { d, c: a.c, h: ho, w: wo };
  }
  function su2(a) {
    const ho = a.h * 2, wo = a.w * 2, d = new Float32Array(a.c * ho * wo);
    for (let c = 0; c < a.c; c++) for (let y = 0; y < ho; y++) for (let x = 0; x < wo; x++) d[(c * ho + y) * wo + x] = a.d[(c * a.h + (y >> 1)) * a.w + (x >> 1)];
    return { d, c: a.c, h: ho, w: wo };
  }

  // ---------- Dai numeri della rete ai riquadri dei volti ----------
  const sigmoide = (v) => 1 / (1 + Math.exp(-v));
  function cercaVolti(bitmap, lato) {
    const scala = Math.min(1, lato / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scala)), h = Math.max(1, Math.round(bitmap.height * scala));
    const W = Math.ceil(w / 32) * 32, H = Math.ceil(h / 32) * 32;
    const tela = new OffscreenCanvas(W, H);
    const g = tela.getContext('2d', { willReadFrequently: true });
    g.drawImage(bitmap, 0, 0, w, h);
    const px = g.getImageData(0, 0, W, H).data, n = W * H, ingresso = new Float32Array(3 * n);
    // YuNet vuole i colori nell'ordine blu, verde, rosso, da 0 a 255
    for (let i = 0; i < n; i++) { ingresso[i] = px[i * 4 + 2]; ingresso[n + i] = px[i * 4 + 1]; ingresso[2 * n + i] = px[i * 4]; }
    const u = esegui(ingresso, 3, H, W);
    const trovati = [];
    for (const passo of [8, 16, 32]) {
      const colonne = W / passo, righe = H / passo, m = colonne * righe;
      const cls = u['cls_' + passo].d, obj = u['obj_' + passo].d, bb = u['bbox_' + passo].d;
      for (let r = 0; r < righe; r++) {
        for (let c = 0; c < colonne; c++) {
          const i = r * colonne + c;
          const punti = Math.sqrt(sigmoide(cls[i]) * sigmoide(obj[i]));
          if (punti < 0.75) continue;
          const cx = (c + bb[i]) * passo, cy = (r + bb[m + i]) * passo;
          const fw = Math.exp(bb[2 * m + i]) * passo, fh = Math.exp(bb[3 * m + i]) * passo;
          trovati.push({ x: (cx - fw / 2) / w, y: (cy - fh / 2) / h, w: fw / w, h: fh / h, punti });
        }
      }
    }
    // Di più riquadri sullo stesso volto si tiene il più sicuro
    trovati.sort((a, b) => b.punti - a.punti);
    const tenuti = [];
    const comune = (a, b) => {
      const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      return (x * y) / (a.w * a.h + b.w * b.h - x * y);
    };
    for (const f of trovati) if (tenuti.every((t) => comune(t, f) < 0.3)) tenuti.push(f);
    return tenuti.map((f) => {
      const x = Math.max(0, f.x), y = Math.max(0, f.y);
      return { x, y, w: Math.min(1, f.x + f.w) - x, h: Math.min(1, f.y + f.h) - y, punti: +f.punti.toFixed(3) };
    });
  }

  // ---------- La parte importante, dove non ci sono volti ----------
  // Dettagli (quanto cambia la luce) e colori lontani dalla media della foto;
  // poi il rettangolo più piccolo che ne tiene dentro più della metà.
  function parteImportante(bitmap) {
    const scala = Math.min(1, 96 / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(4, Math.round(bitmap.width * scala)), h = Math.max(4, Math.round(bitmap.height * scala));
    const tela = new OffscreenCanvas(w, h);
    const g = tela.getContext('2d', { willReadFrequently: true });
    g.drawImage(bitmap, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data, n = w * h;
    const luce = new Float32Array(n);
    let mr = 0, mg = 0, mb = 0;
    for (let i = 0; i < n; i++) {
      luce[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
      mr += px[i * 4]; mg += px[i * 4 + 1]; mb += px[i * 4 + 2];
    }
    mr /= n; mg /= n; mb /= n;
    // la griglia su cui si cerca: 16 caselle sul lato lungo
    const G = 16, gw = w >= h ? G : Math.max(4, Math.round(G * w / h)), gh = h > w ? G : Math.max(4, Math.round(G * h / w));
    const caselle = new Float64Array(gw * gh);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const dettaglio = (Math.abs(luce[i + 1] - luce[i - 1]) + Math.abs(luce[i + w] - luce[i - w])) / 510;
        const colore = Math.hypot(px[i * 4] - mr, px[i * 4 + 1] - mg, px[i * 4 + 2] - mb) / 441;
        caselle[Math.min(gh - 1, (y * gh / h) | 0) * gw + Math.min(gw - 1, (x * gw / w) | 0)] += dettaglio + 0.6 * colore * colore;
      }
    }
    const somme = new Float64Array((gw + 1) * (gh + 1));
    for (let y = 0; y < gh; y++) {
      let riga = 0;
      for (let x = 0; x < gw; x++) { riga += caselle[y * gw + x]; somme[(y + 1) * (gw + 1) + x + 1] = somme[y * (gw + 1) + x + 1] + riga; }
    }
    const somma = (x0, y0, x1, y1) => somme[y1 * (gw + 1) + x1] - somme[y0 * (gw + 1) + x1] - somme[y1 * (gw + 1) + x0] + somme[y0 * (gw + 1) + x0];
    const tutto = somma(0, 0, gw, gh);
    if (tutto <= 0) return { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    let meglio = null, area = Infinity;
    for (let x0 = 0; x0 < gw; x0++) for (let x1 = x0 + 1; x1 <= gw; x1++) {
      for (let y0 = 0; y0 < gh; y0++) for (let y1 = y0 + 1; y1 <= gh; y1++) {
        const a = (x1 - x0) * (y1 - y0);
        if (a >= area) break;
        if (somma(x0, y0, x1, y1) >= 0.55 * tutto) { area = a; meglio = [x0, y0, x1, y1]; break; }
      }
    }
    const [x0, y0, x1, y1] = meglio;
    return { x: x0 / gw, y: y0 / gh, w: (x1 - x0) / gw, h: (y1 - y0) / gh };
  }

  self.onmessage = async (e) => {
    const m = e.data;
    if (m.tipo === 'modello') { rete = m.rete; return; }
    const { id, giro, file } = m;
    try {
      const bitmap = await createImageBitmap(file);
      let volti = [];
      if (rete) {
        volti = cercaVolti(bitmap, 640);
        // un volto che riempie la foto si vede meglio da lontano
        if (!volti.length) volti = cercaVolti(bitmap, 256);
      }
      const parte = parteImportante(bitmap);
      const w = bitmap.width, h = bitmap.height;
      bitmap.close();
      self.postMessage({ id, giro, volti, parte, w, h });
    } catch {
      self.postMessage({ id, giro, errore: true });
    }
  };
}

// Il lavoratore dei volti vive finché il tavolo luminoso è aperto
const volt = { lavoratore: null, conModello: false };
async function lavoratoreVolti() {
  if (volt.lavoratore) return volt.lavoratore;
  if (!('OffscreenCanvas' in window) || !('createImageBitmap' in window)) return null;
  const url = URL.createObjectURL(new Blob([`(${codiceVolti})()`], { type: 'text/javascript' }));
  volt.lavoratore = new Worker(url);
  URL.revokeObjectURL(url);
  volt.conModello = false;
  try {
    const rete = await caricaModelloVolti();
    if (volt.lavoratore) { volt.lavoratore.postMessage({ tipo: 'modello', rete }); volt.conModello = true; }
  } catch { /* senza modello si cerca solo la parte importante */ }
  return volt.lavoratore;
}
function chiudiLavoratoreVolti() {
  if (volt.lavoratore) volt.lavoratore.terminate();
  volt.lavoratore = null;
}
function guardaVolti(l, i, giro, voce) {
  return new Promise((ok) => {
    const finito = (r) => { l.removeEventListener('message', risposta); ok(r); };
    const risposta = (e) => { if (e.data.id === i && e.data.giro === giro) finito(e.data); };
    l.addEventListener('message', risposta);
    voce.prendi().then((file) => l.postMessage({ id: i, giro, file }), () => finito({ errore: true }));
  });
}
