// Cucire e sfumare il collage (tappa 18c).
// Ogni foto sborda un poco oltre la sua casella: nella fascia dove due foto si sovrappongono
// si cerca, riga per riga, la cucitura che passa dove le due foto si somigliano di più,
// e sempre fuori dai volti e dalle parti importanti.
// Poi le foto sfumano l'una nell'altra in due modi insieme: i colori di fondo si mescolano
// su una fascia larga, i dettagli su una fascia stretta, così restano netti.
// Tutto in un lavoratore a parte: la pagina non si blocca.

function codiceCuciture() {
  // ---------- Una sfocatura a scatola, ripetuta tre volte: quasi una gaussiana ----------
  function sfocaRighe(v, w, h, r, tmp) {
    const n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let s = v[o] * (r + 1);
      for (let x = 1; x <= r; x++) s += v[o + Math.min(w - 1, x)];
      for (let x = 0; x < w; x++) {
        tmp[o + x] = s / n;
        s += v[o + Math.min(w - 1, x + r + 1)] - v[o + Math.max(0, x - r)];
      }
    }
  }
  function sfocaColonne(v, w, h, r, tmp) {
    const n = 2 * r + 1;
    for (let x = 0; x < w; x++) {
      let s = v[x] * (r + 1);
      for (let y = 1; y <= r; y++) s += v[Math.min(h - 1, y) * w + x];
      for (let y = 0; y < h; y++) {
        tmp[y * w + x] = s / n;
        s += v[Math.min(h - 1, y + r + 1) * w + x] - v[Math.max(0, y - r) * w + x];
      }
    }
  }
  function sfoca(v, w, h, r) {
    if (r < 1) return v.slice();
    const a = v.slice(), b = new Float32Array(v.length);
    for (let k = 0; k < 3; k++) { sfocaRighe(a, w, h, r, b); sfocaColonne(b, w, h, r, a); }
    return a;
  }

  self.onmessage = async (e) => {
    const { numero, W, H, scala, posti, tagli } = e.data;
    try {
      const n = posti.length;
      const px = (v) => Math.round(v * scala);
      // ---------- Le foto, ognuna sulla sua parte di foglio ----------
      const strati = [];
      for (const p of posti) {
        const x0 = Math.max(0, px(p.espansa.x)), y0 = Math.max(0, px(p.espansa.y));
        const x1 = Math.min(W, px(p.espansa.x + p.espansa.w)), y1 = Math.min(H, px(p.espansa.y + p.espansa.h));
        const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
        const bitmap = await createImageBitmap(p.immagine);
        const tela = new OffscreenCanvas(w, h);
        const g = tela.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingQuality = 'high';
        g.drawImage(bitmap, p.posa.x * scala - x0, p.posa.y * scala - y0, p.posa.w * scala, p.posa.h * scala);
        bitmap.close();
        const pr = p.protetto;
        strati.push({
          x0, y0, x1, y1, w, h,
          px: g.getImageData(0, 0, w, h).data,
          protetto: { x0: pr.x * scala, y0: pr.y * scala, x1: (pr.x + pr.w) * scala, y1: (pr.y + pr.h) * scala },
          cella: { x0: px(p.cella.x), y0: px(p.cella.y), x1: px(p.cella.x + p.cella.w), y1: px(p.cella.y + p.cella.h) },
        });
      }
      // la fascia più stretta decide quanto larghe sono le sfumature
      let sbordo = Infinity;
      for (const p of posti) sbordo = Math.min(sbordo, 0.08 * Math.min(p.cella.w, p.cella.h) * scala);
      const rLarga = Math.max(2, Math.round(0.35 * sbordo)), rStretta = Math.max(1, Math.round(rLarga / 8));
      const margine = 2 * rLarga; // quanto la cucitura sta lontana dalle parti importanti, se c'è posto

      // ---------- Di chi è ogni punto: all'inizio, della sua casella ----------
      const di = new Int8Array(W * H).fill(-1);
      strati.forEach((s, k) => {
        for (let y = s.cella.y0; y < s.cella.y1; y++) di.fill(k, y * W + s.cella.x0, y * W + s.cella.x1);
      });
      for (let i = 0; i < di.length; i++) if (di[i] < 0) di[i] = 0; // gli arrotondamenti

      const colore = (k, x, y) => {
        const s = strati[k];
        const xx = Math.min(s.w - 1, Math.max(0, x - s.x0)), yy = Math.min(s.h - 1, Math.max(0, y - s.y0));
        return (yy * s.w + xx) * 4;
      };

      // ---------- Le cuciture, lungo i tagli, nell'ordine in cui il foglio è stato tagliato ----------
      const cuciture = [];
      let costoCuciture = 0, puntiCuciture = 0, costoFasce = 0, puntiFasce = 0, costoTaglio = 0, puntiTaglio = 0;
      for (const t of tagli) {
        const vert = t.verticale;
        const linea = px(t.pos), da = Math.max(0, px(t.da)), a = Math.min(vert ? H : W, px(t.a));
        if (a - da < 2 || linea <= 0 || linea >= (vert ? W : H)) continue;
        const indice = (u, v) => (vert ? u * W + v : v * W + u); // u lungo il taglio, v di traverso
        const righe = a - da;
        // le due foto ai lati del taglio, riga per riga, e dove può passare la cucitura
        const prima = new Int8Array(righe), dopo = new Int8Array(righe);
        const minimo = new Int32Array(righe), massimo = new Int32Array(righe);
        let lo = Infinity, hi = -Infinity;
        for (let r = 0; r < righe; r++) {
          const u = da + r;
          const ka = di[indice(u, linea - 1)], kb = di[indice(u, linea)];
          prima[r] = ka; dopo[r] = kb;
          const A = strati[ka], B = strati[kb];
          // la cucitura c sta fra le due foto: prima di c la foto A, da c in poi la foto B
          let m0 = vert ? B.x0 : B.y0, m1 = vert ? A.x1 : A.y1;
          if (ka === kb) { m0 = linea; m1 = linea; }
          // fuori dalle parti importanti: quella di A resta tutta prima, quella di B tutta dopo
          const vincola = (marg) => {
            let c0 = m0, c1 = m1;
            const pa = A.protetto, pb = B.protetto;
            const inRiga = (p) => (vert ? u >= p.y0 - marg && u < p.y1 + marg : u >= p.x0 - marg && u < p.x1 + marg);
            if (inRiga(pa)) c0 = Math.max(c0, Math.ceil((vert ? pa.x1 : pa.y1) + marg));
            if (inRiga(pb)) c1 = Math.min(c1, Math.floor((vert ? pb.x0 : pb.y0) - marg));
            return [c0, c1];
          };
          let [c0, c1] = vincola(margine);
          if (c0 > c1) [c0, c1] = vincola(0);
          if (c0 > c1) { c0 = linea; c1 = linea; } // non c'è posto: si resta sul taglio
          minimo[r] = c0; massimo[r] = c1;
          lo = Math.min(lo, m0); hi = Math.max(hi, m1);
        }
        lo = Math.max(1, Math.min(lo, linea)); hi = Math.min((vert ? W : H) - 1, Math.max(hi, linea));
        const P = hi - lo + 1;
        // il costo di ogni posto: quanto le due foto sono diverse lì, più un poco per allontanarsi dal taglio
        const costo = new Float32Array(righe * P);
        for (let r = 0; r < righe; r++) {
          const u = da + r, ka = prima[r], kb = dopo[r];
          for (let j = 0; j < P; j++) {
            const c = lo + j;
            if (c < minimo[r] || c > massimo[r]) { costo[r * P + j] = 1e6; continue; }
            if (ka === kb) { costo[r * P + j] = 0; continue; }
            const x = vert ? c : u, y = vert ? u : c;
            const ia = colore(ka, x, y), ib = colore(kb, x, y);
            const pa = strati[ka].px, pb = strati[kb].px;
            const diff = Math.abs(pa[ia] - pb[ib]) + Math.abs(pa[ia + 1] - pb[ib + 1]) + Math.abs(pa[ia + 2] - pb[ib + 2]);
            costo[r * P + j] = diff + 0.5 * Math.abs(c - linea);
            costoFasce += diff; puntiFasce++;
            if (c === linea) { costoTaglio += diff; puntiTaglio++; }
          }
        }
        // la strada più economica, da un capo all'altro del taglio, che si sposta al massimo di due punti per riga
        const somma = new Float32Array(righe * P), da2 = new Int16Array(righe * P);
        for (let j = 0; j < P; j++) somma[j] = costo[j];
        for (let r = 1; r < righe; r++) {
          for (let j = 0; j < P; j++) {
            let meglio = Infinity, k = j;
            for (let d = -2; d <= 2; d++) {
              const q = j + d;
              if (q < 0 || q >= P) continue;
              const v = somma[(r - 1) * P + q] + (d ? 1 : 0);
              if (v < meglio) { meglio = v; k = q; }
            }
            somma[r * P + j] = meglio + costo[r * P + j];
            da2[r * P + j] = k;
          }
        }
        let j = 0;
        for (let q = 1; q < P; q++) if (somma[(righe - 1) * P + q] < somma[(righe - 1) * P + j]) j = q;
        const strada = new Int32Array(righe);
        for (let r = righe - 1; r >= 0; r--) { strada[r] = lo + j; if (r) j = da2[r * P + j]; }
        // la cucitura cambia di chi sono i punti fra il taglio e la strada
        const punti = [];
        for (let r = 0; r < righe; r++) {
          const u = da + r, c = strada[r], ka = prima[r], kb = dopo[r];
          if (ka !== kb) {
            if (c > linea) for (let v = linea; v < c; v++) di[indice(u, v)] = ka;
            else for (let v = c; v < linea; v++) di[indice(u, v)] = kb;
            const x = vert ? c : u, y = vert ? u : c;
            const ia = colore(ka, x, y), ib = colore(kb, x, y), pa = strati[ka].px, pb = strati[kb].px;
            costoCuciture += Math.abs(pa[ia] - pb[ib]) + Math.abs(pa[ia + 1] - pb[ib + 1]) + Math.abs(pa[ia + 2] - pb[ib + 2]);
            puntiCuciture++;
          }
          if (r % 4 === 0 || r === righe - 1) punti.push(vert ? [c / W, u / H] : [u / W, c / H]);
        }
        cuciture.push(punti);
      }
      self.postMessage({ numero, fase: 'cuciture', cuciture });

      // ---------- La sfumatura, in due bande ----------
      const fondo = new Float32Array(3 * W * H), pesoFondo = new Float32Array(W * H);
      const dettagli = new Float32Array(3 * W * H), pesoDettagli = new Float32Array(W * H);
      for (let k = 0; k < n; k++) {
        const s = strati[k], m = s.w * s.h;
        // la maschera: 1 dove il punto è di questa foto
        const maschera = new Float32Array(m);
        for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) maschera[y * s.w + x] = di[(s.y0 + y) * W + s.x0 + x] === k ? 1 : 0;
        const larga = sfoca(maschera, s.w, s.h, rLarga), stretta = sfoca(maschera, s.w, s.h, rStretta);
        // verso il bordo della foto il suo peso scende a zero, così non c'è un gradino dove la foto finisce
        const rampa = (x, y) => {
          let d = Infinity;
          if (s.x0 > 0) d = Math.min(d, x); if (s.x1 < W) d = Math.min(d, s.w - 1 - x);
          if (s.y0 > 0) d = Math.min(d, y); if (s.y1 < H) d = Math.min(d, s.h - 1 - y);
          return Math.min(1, (d + 0.5) / rLarga);
        };
        const canali = [0, 1, 2].map((c) => { const v = new Float32Array(m); for (let i = 0; i < m; i++) v[i] = s.px[i * 4 + c]; return v; });
        const bassi = canali.map((v) => sfoca(v, s.w, s.h, rLarga));
        for (let y = 0; y < s.h; y++) {
          for (let x = 0; x < s.w; x++) {
            const i = y * s.w + x, g = (s.y0 + y) * W + s.x0 + x;
            const ra = rampa(x, y), wl = larga[i] * ra, ws = stretta[i] * ra;
            if (wl > 0) { pesoFondo[g] += wl; for (let c = 0; c < 3; c++) fondo[c * W * H + g] += wl * bassi[c][i]; }
            if (ws > 0) { pesoDettagli[g] += ws; for (let c = 0; c < 3; c++) dettagli[c * W * H + g] += ws * (canali[c][i] - bassi[c][i]); }
          }
        }
        s.px = null;
      }
      const uscita = new ImageData(W, H);
      for (let g = 0; g < W * H; g++) {
        const pf = pesoFondo[g] || 1, pd = pesoDettagli[g] || 1;
        for (let c = 0; c < 3; c++) uscita.data[g * 4 + c] = fondo[c * W * H + g] / pf + dettagli[c * W * H + g] / pd;
        uscita.data[g * 4 + 3] = 255;
      }
      const tela = new OffscreenCanvas(W, H);
      tela.getContext('2d').putImageData(uscita, 0, 0);
      const immagine = tela.transferToImageBitmap();
      self.postMessage({
        numero, fase: 'fatto', immagine,
        misure: { costoCuciture: costoCuciture / Math.max(1, puntiCuciture), costoFasce: costoFasce / Math.max(1, puntiFasce), costoTaglio: costoTaglio / Math.max(1, puntiTaglio), rLarga },
      }, [immagine]);
    } catch (errore) {
      self.postMessage({ numero, fase: 'errore', messaggio: String(errore && errore.message) });
    }
  };
}

// Un lavoratore per ogni composizione: se ne parte una nuova, quella vecchia si ferma subito
const cuc = { lavoratore: null };
function cuciCollage(dati, suCuciture) {
  if (cuc.lavoratore) cuc.lavoratore.terminate();
  if (!('OffscreenCanvas' in window)) return Promise.resolve(null);
  const url = URL.createObjectURL(new Blob([`(${codiceCuciture})()`], { type: 'text/javascript' }));
  const l = new Worker(url);
  URL.revokeObjectURL(url);
  cuc.lavoratore = l;
  return new Promise((ok) => {
    l.onmessage = (e) => {
      if (e.data.fase === 'cuciture') { suCuciture(e.data.cuciture); return; }
      l.terminate();
      if (cuc.lavoratore === l) cuc.lavoratore = null;
      ok(e.data.fase === 'fatto' ? e.data : null);
    };
    l.onerror = () => { l.terminate(); ok(null); };
    l.postMessage(dati);
  });
}
function fermaCuciture() {
  if (cuc.lavoratore) cuc.lavoratore.terminate();
  cuc.lavoratore = null;
}
