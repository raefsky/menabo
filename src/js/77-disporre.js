// Disporre le foto del collage sul foglio (tappa 18b).
// Il foglio si taglia in caselle, come si taglia un foglio di carta: ogni taglio divide una casella in due.
// A ogni casella va una foto, ingrandita quanto basta per coprirla, e spostata
// in modo che la sua parte importante stia nel mezzo. Ogni foto sborda un poco oltre la sua casella:
// lì, più avanti, passeranno le cuciture.
// Si provano molte disposizioni e si tiene quella che non taglia volti né parti importanti
// e dove ogni foto ha una casella della sua forma.

const PROVE_DISPOSIZIONE = 400;

function casoDisposizione(seme) {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Il riquadro da non tagliare: i volti con un po' d'aria intorno (capelli, mento), o la parte importante
function riquadroProtetto(f) {
  if (!f.volti.length) return f.parte;
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const v of f.volti) {
    x0 = Math.min(x0, v.x - v.w * 0.25); x1 = Math.max(x1, v.x + v.w * 1.25);
    y0 = Math.min(y0, v.y - v.h * 0.35); y1 = Math.max(y1, v.y + v.h * 1.2);
  }
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// Restituisce le caselle e i tagli, nell'ordine in cui sono stati fatti: lungo i tagli passeranno le cuciture
function tagliaFoglio(n, W, H, r) {
  const caselle = [{ x: 0, y: 0, w: W, h: H }];
  const tagli = [];
  while (caselle.length < n) {
    // si taglia una delle caselle più grandi, non sempre la più grande
    let k = 0, meglio = -1;
    caselle.forEach((c, j) => { const v = c.w * c.h * (0.7 + 0.6 * r()); if (v > meglio) { meglio = v; k = j; } });
    const c = caselle.splice(k, 1)[0];
    const t = 0.36 + r() * 0.28;
    const perLargo = c.w / c.h > 1 ? r() < 0.85 : r() < 0.15;
    if (perLargo) {
      caselle.push({ x: c.x, y: c.y, w: c.w * t, h: c.h }, { x: c.x + c.w * t, y: c.y, w: c.w * (1 - t), h: c.h });
      tagli.push({ verticale: true, pos: c.x + c.w * t, da: c.y, a: c.y + c.h });
    } else {
      caselle.push({ x: c.x, y: c.y, w: c.w, h: c.h * t }, { x: c.x, y: c.y + c.h * t, w: c.w, h: c.h * (1 - t) });
      tagli.push({ verticale: false, pos: c.y + c.h * t, da: c.x, a: c.x + c.w });
    }
  }
  return { caselle, tagli };
}

const areaComune = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

// Una foto nella sua casella: dove va, e quanto della parte importante resta fuori
function posaNellaCasella(f, c, W, H) {
  const forma = f.w / f.h; // la foto, misurata con l'altezza uguale a 1
  // lo sbordo: un poco oltre la casella, ma non oltre il foglio
  const m = 0.08 * Math.min(c.w, c.h);
  const ex0 = c.x > 0.001 ? c.x - m : 0, ey0 = c.y > 0.001 ? c.y - m : 0;
  const ex1 = c.x + c.w < W - 0.001 ? c.x + c.w + m : W, ey1 = c.y + c.h < H - 0.001 ? c.y + c.h + m : H;
  const ew = ex1 - ex0, eh = ey1 - ey0;
  const p = riquadroProtetto(f);
  const pw = p.w * forma, ph = p.h;
  const copre = Math.max(ew / forma, eh);
  // se la parte importante è piccola, la foto si avvicina un poco (al massimo 1,8 volte)
  const z = Math.min(1.8, Math.max(1, Math.min(0.8 * c.w / (pw * copre), 0.8 * c.h / (ph * copre))));
  const s = copre * z;
  const fw = forma * s, fh = s;
  let ox = c.x + c.w / 2 - (p.x * forma + pw / 2) * s;
  let oy = c.y + c.h / 2 - (p.y + ph / 2) * s;
  ox = Math.min(ex0, Math.max(ex1 - fw, ox));
  oy = Math.min(ey0, Math.max(ey1 - fh, oy));
  const sulFoglio = (q) => ({ x: ox + q.x * fw, y: oy + q.y * fh, w: q.w * fw, h: q.h * fh });
  const protetto = sulFoglio(p);
  const volti = f.volti.map(sulFoglio);
  const fuori = (q) => 1 - areaComune(q, c) / Math.max(1e-9, q.w * q.h);
  return {
    posa: { x: ox, y: oy, w: fw, h: fh },
    espansa: { x: ex0, y: ey0, w: ew, h: eh },
    protetto, volti,
    parte: f.volti.length ? null : protetto,
    tagliato: fuori(protetto),
    voltoTagliato: volti.reduce((a, v) => Math.max(a, fuori(v)), 0),
  };
}

// L'impronta di una disposizione: dove sta ogni foto, a grandi linee. Due disposizioni con la stessa impronta
// si vedono uguali.
function improntaDisposizione(posti, W, H) {
  const q = (v, t) => Math.round((v / t) * 12);
  return posti.map((p) => `${p.i}:${q(p.cella.x, W)},${q(p.cella.y, H)},${q(p.cella.w, W)},${q(p.cella.h, H)}`).sort().join(' ');
}

// «evita»: le impronte delle disposizioni già viste. Se ce n'è una diversa, vince la migliore fra quelle diverse.
function disponiCollage(foto, W, H, seme = 1, evita = []) {
  const r = casoDisposizione(seme);
  const formaFoto = (f) => Math.log(f.w / f.h);
  const ordinate = foto.slice().sort((a, b) => formaFoto(a) - formaFoto(b));
  let meglio = null, meglioNuova = null;
  for (let prova = 0; prova < PROVE_DISPOSIZIONE; prova++) {
    const { caselle, tagli } = tagliaFoglio(foto.length, W, H, r);
    // le foto più larghe nelle caselle più larghe
    const perForma = caselle.slice().sort((a, b) => Math.log(a.w / a.h) - Math.log(b.w / b.h));
    // ogni tanto due foto si scambiano, per provare anche abbinamenti diversi
    if (prova % 3 === 1 && foto.length > 2) {
      const a = Math.floor(r() * foto.length), b = Math.floor(r() * foto.length);
      [perForma[a], perForma[b]] = [perForma[b], perForma[a]];
    }
    let costo = 0;
    const posti = ordinate.map((f, k) => {
      const c = perForma[k];
      const p = posaNellaCasella(f, c, W, H);
      costo += (f.volti.length ? 40 : 14) * p.tagliato + 60 * p.voltoTagliato;
      costo += 0.6 * Math.abs(Math.log(c.w / c.h) - formaFoto(f));
      const allungata = Math.max(c.w / c.h, c.h / c.w);
      if (allungata > 3) costo += 2 * (allungata - 3);
      // un volto troppo piccolo sul foglio si perde
      for (const v of p.volti) if (v.h < 0.07 * H) costo += 3 * (0.07 * H - v.h) / (0.07 * H);
      return { i: f.i, cella: c, ...p };
    });
    // caselle di grandezza simile: nessuna foto sparisce in un angolo
    const aree = caselle.map((c) => Math.log(c.w * c.h));
    const media = aree.reduce((a, b) => a + b, 0) / aree.length;
    costo += 0.8 * Math.sqrt(aree.reduce((a, b) => a + (b - media) ** 2, 0) / aree.length);
    if (!meglio || costo < meglio.costo) meglio = { costo, posti, tagli };
    if (evita.length && (!meglioNuova || costo < meglioNuova.costo) && !evita.includes(improntaDisposizione(posti, W, H))) meglioNuova = { costo, posti, tagli };
  }
  const scelta = evita.length && meglioNuova ? meglioNuova : meglio;
  scelta.impronta = improntaDisposizione(scelta.posti, W, H);
  return scelta;
}
