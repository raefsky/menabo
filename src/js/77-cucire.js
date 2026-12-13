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

  // I due pesi di una foto, sulla sua parte di foglio: 1 dove il punto è suo, sfumati in una fascia larga
  // e in una stretta. Verso il bordo della foto il peso scende a zero: dove la foto finisce non c'è un gradino.
  function pesiDello(s, k, di, W, H, rLarga, rStretta) {
    const m = s.w * s.h;
    const maschera = new Float32Array(m);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) maschera[y * s.w + x] = di[(s.y0 + y) * W + s.x0 + x] === k ? 1 : 0;
    const larga = sfoca(maschera, s.w, s.h, rLarga), stretta = sfoca(maschera, s.w, s.h, rStretta);
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        let d = Infinity;
        if (s.x0 > 0) d = Math.min(d, x); if (s.x1 < W) d = Math.min(d, s.w - 1 - x);
        if (s.y0 > 0) d = Math.min(d, y); if (s.y1 < H) d = Math.min(d, s.h - 1 - y);
        const ra = Math.min(1, (d + 0.5) / rLarga), i = y * s.w + x;
        larga[i] *= ra; stretta[i] *= ra;
      }
    }
    return { larga, stretta };
  }

  // Un valore fra quattro punti vicini
  function bilineare(v, w, h, x, y) {
    x = Math.min(w - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y));
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
    const fx = x - x0, fy = y - y0;
    const a = v[y0 * w + x0] + (v[y0 * w + x1] - v[y0 * w + x0]) * fx;
    const b = v[y1 * w + x0] + (v[y1 * w + x1] - v[y1 * w + x0]) * fx;
    return a + (b - a) * fy;
  }

  // Alla misura piena. Le cuciture e tutto quello che cambia piano si calcolano sulla misura di lavoro;
  // alla misura piena servono solo i dettagli fini, presi dalle foto vere.
  // Il collage è: la parte morbida, ingrandita, più i pixel di ogni foto per il suo peso stretto, ingrandito.
  // Si fa a strisce, così la memoria resta poca anche per i fogli grandi.
  async function allaMisuraPiena(strati, di, W, H, rLarga, rStretta, posti, finale, numero) {
    const n = strati.length;
    const pesoFondo = new Float32Array(W * H), pesoDettagli = new Float32Array(W * H);
    const pesi = strati.map((s, k) => {
      const p = pesiDello(s, k, di, W, H, rLarga, rStretta);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const i = y * s.w + x, g = (s.y0 + y) * W + s.x0 + x;
        pesoFondo[g] += p.larga[i]; pesoDettagli[g] += p.stretta[i];
      }
      return p;
    });
    // la parte morbida: per ogni foto, la sua sfocatura per (peso largo − peso stretto)
    const morbida = new Float32Array(3 * W * H);
    const strette = [];
    for (let k = 0; k < n; k++) {
      const s = strati[k], m = s.w * s.h, { larga, stretta } = pesi[k];
      for (let c = 0; c < 3; c++) {
        const v = new Float32Array(m);
        for (let i = 0; i < m; i++) v[i] = s.px[i * 4 + c];
        const basso = sfoca(v, s.w, s.h, rLarga);
        for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
          const i = y * s.w + x, g = (s.y0 + y) * W + s.x0 + x;
          const a = larga[i] / (pesoFondo[g] || 1), b = stretta[i] / (pesoDettagli[g] || 1);
          morbida[c * W * H + g] += (a - b) * basso[i];
        }
      }
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const i = y * s.w + x;
        stretta[i] /= pesoDettagli[(s.y0 + y) * W + s.x0 + x] || 1;
      }
      strette.push(stretta);
      s.px = null;
      pesi[k] = null;
    }
    // le foto vere, già alla misura che serve: ogni striscia ne copia un pezzo
    const Wf = finale.W, Hf = finale.H, fx = Wf / W, fy = Hf / H;
    const foto = [];
    for (let k = 0; k < n; k++) {
      const p = posti[k], s = strati[k];
      const pw = Math.max(1, Math.round(p.posa.w * finale.scala)), ph = Math.max(1, Math.round(p.posa.h * finale.scala));
      const riduci = pw < p.naturale[0] ? { resizeWidth: pw, resizeHeight: ph, resizeQuality: 'high' } : {};
      const bitmap = await createImageBitmap(p.immagine, riduci);
      foto.push({
        bitmap, px: p.posa.x * finale.scala, py: p.posa.y * finale.scala, pw, ph,
        X0: Math.floor(s.x0 * fx), X1: Math.min(Wf, Math.ceil(s.x1 * fx)), Y0: Math.floor(s.y0 * fy), Y1: Math.min(Hf, Math.ceil(s.y1 * fy)),
      });
    }
    const tela = new OffscreenCanvas(Wf, Hf);
    const g = tela.getContext('2d');
    const ALTA = 128;
    const pezzo = new OffscreenCanvas(Wf, ALTA);
    const gp = pezzo.getContext('2d', { willReadFrequently: true });
    gp.imageSmoothingQuality = 'high';
    const canaliMorbidi = [0, 1, 2].map((c) => morbida.subarray(c * W * H, (c + 1) * W * H));
    const colA = new Int32Array(Wf), colB = new Int32Array(Wf), colT = new Float32Array(Wf);
    for (let X = 0; X < Wf; X++) {
      const lx = Math.min(W - 1, Math.max(0, (X + 0.5) / fx - 0.5));
      colA[X] = Math.floor(lx); colB[X] = Math.min(W - 1, colA[X] + 1); colT[X] = lx - colA[X];
    }
    let ultimo = 0;
    for (let Y0 = 0; Y0 < Hf; Y0 += ALTA) {
      const hs = Math.min(ALTA, Hf - Y0);
      const somma = new Float32Array(3 * Wf * hs);
      // la parte morbida, ingrandita
      for (let y = 0; y < hs; y++) {
        const ly = Math.min(H - 1, Math.max(0, (Y0 + y + 0.5) / fy - 0.5));
        const ya = Math.floor(ly), yb = Math.min(H - 1, ya + 1), ty = ly - ya;
        for (let X = 0; X < Wf; X++) {
          const xa = colA[X], xb = colB[X], tx = colT[X], o = y * Wf + X;
          for (let c = 0; c < 3; c++) {
            const v = canaliMorbidi[c];
            const a = v[ya * W + xa] + (v[ya * W + xb] - v[ya * W + xa]) * tx;
            const b = v[yb * W + xa] + (v[yb * W + xb] - v[yb * W + xa]) * tx;
            somma[c * Wf * hs + o] = a + (b - a) * ty;
          }
        }
      }
      // i pixel delle foto, per il loro peso stretto
      for (let k = 0; k < n; k++) {
        const f = foto[k], s = strati[k];
        const ya = Math.max(Y0, f.Y0), yb = Math.min(Y0 + hs, f.Y1);
        if (ya >= yb) continue;
        const rw = f.X1 - f.X0;
        gp.clearRect(0, 0, rw, hs);
        gp.drawImage(f.bitmap, f.px - f.X0, f.py - Y0, f.pw, f.ph);
        const dati = gp.getImageData(0, 0, rw, hs).data;
        for (let Y = ya; Y < yb; Y++) {
          const ly = (Y + 0.5) / fy - 0.5 - s.y0, y = Y - Y0;
          for (let X = f.X0; X < f.X1; X++) {
            const b = bilineare(strette[k], s.w, s.h, (X + 0.5) / fx - 0.5 - s.x0, ly);
            if (b <= 0) continue;
            const q = (y * rw + X - f.X0) * 4, o = y * Wf + X;
            somma[o] += b * dati[q];
            somma[Wf * hs + o] += b * dati[q + 1];
            somma[2 * Wf * hs + o] += b * dati[q + 2];
          }
        }
      }
      const uscita = new ImageData(Wf, hs);
      for (let o = 0; o < Wf * hs; o++) {
        for (let c = 0; c < 3; c++) uscita.data[o * 4 + c] = somma[c * Wf * hs + o];
        uscita.data[o * 4 + 3] = 255;
      }
      g.putImageData(uscita, 0, Y0);
      const quota = Math.floor(((Y0 + hs) / Hf) * 100);
      if (quota >= ultimo + 5 || Y0 + hs >= Hf) { ultimo = quota; self.postMessage({ numero, fase: 'avanzamento', quota }); }
    }
    for (const f of foto) f.bitmap.close();
    return tela;
  }

  self.onmessage = async (e) => {
    const { numero, W, H, scala, posti, tagli, finale } = e.data;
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
        if (finale) p.naturale = [bitmap.width, bitmap.height];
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

      const misure = { costoCuciture: costoCuciture / Math.max(1, puntiCuciture), costoFasce: costoFasce / Math.max(1, puntiFasce), costoTaglio: costoTaglio / Math.max(1, puntiTaglio), rLarga };
      if (finale && finale.W > W) {
        // ---------- Il collage alla misura piena (18d) ----------
        const tela = await allaMisuraPiena(strati, di, W, H, rLarga, rStretta, posti, finale, numero);
        const blob = await tela.convertToBlob({ type: finale.tipo, quality: finale.qualita });
        self.postMessage({ numero, fase: 'fatto', blob, misure });
        return;
      }

      // ---------- La sfumatura, in due bande ----------
      const fondo = new Float32Array(3 * W * H), pesoFondo = new Float32Array(W * H);
      const dettagli = new Float32Array(3 * W * H), pesoDettagli = new Float32Array(W * H);
      for (let k = 0; k < n; k++) {
        const s = strati[k], m = s.w * s.h;
        const { larga, stretta } = pesiDello(s, k, di, W, H, rLarga, rStretta);
        const canali = [0, 1, 2].map((c) => { const v = new Float32Array(m); for (let i = 0; i < m; i++) v[i] = s.px[i * 4 + c]; return v; });
        const bassi = canali.map((v) => sfoca(v, s.w, s.h, rLarga));
        for (let y = 0; y < s.h; y++) {
          for (let x = 0; x < s.w; x++) {
            const i = y * s.w + x, g = (s.y0 + y) * W + s.x0 + x;
            const wl = larga[i], ws = stretta[i];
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
      if (finale) {
        const blob = await tela.convertToBlob({ type: finale.tipo, quality: finale.qualita });
        self.postMessage({ numero, fase: 'fatto', blob, misure });
        return;
      }
      const immagine = tela.transferToImageBitmap();
      self.postMessage({ numero, fase: 'fatto', immagine, misure }, [immagine]);
    } catch (errore) {
      self.postMessage({ numero, fase: 'errore', messaggio: String(errore && errore.message) });
    }
  };
}

// Un lavoratore per ogni composizione: se ne parte una nuova, quella vecchia si ferma subito
const cuc = { lavoratore: null, finale: null, fineFinale: null };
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
// Il collage alla misura piena, per salvarlo: un lavoratore suo, che la composizione non ferma
function cuciFinale(dati, suAvanzamento) {
  if (cuc.finale) cuc.finale.terminate();
  if (!('OffscreenCanvas' in window)) return Promise.resolve(null);
  const url = URL.createObjectURL(new Blob([`(${codiceCuciture})()`], { type: 'text/javascript' }));
  const l = new Worker(url);
  URL.revokeObjectURL(url);
  cuc.finale = l;
  return new Promise((ok) => {
    const fine = (r) => { l.terminate(); if (cuc.finale === l) cuc.finale = null; ok(r); };
    cuc.fineFinale = () => fine(null);
    l.onmessage = (e) => {
      if (e.data.fase === 'avanzamento') { suAvanzamento(e.data.quota); return; }
      if (e.data.fase === 'cuciture') return;
      fine(e.data.fase === 'fatto' ? e.data : null);
    };
    l.onerror = () => fine(null);
    l.postMessage(dati);
  });
}
function fermaFinale() {
  if (cuc.finale && cuc.fineFinale) cuc.fineFinale();
}
function fermaCuciture() {
  if (cuc.lavoratore) cuc.lavoratore.terminate();
  cuc.lavoratore = null;
}
