// Immagini di prova, generate nel browser: niente foto vere.
// Ogni immagine ha un colore pieno riconoscibile al centro, così la prova sa quale foto vede.
// window.generaImmaginiProva() restituisce [{ nome, bytes: Uint8Array, colore: [r,g,b] | null, misure: 'LxA' | null }]
(() => {
  function tela(larghezza, altezza, colore, scritta) {
    const c = document.createElement('canvas');
    c.width = larghezza; c.height = altezza;
    const g = c.getContext('2d');
    g.fillStyle = `rgb(${colore.join(',')})`;
    g.fillRect(0, 0, larghezza, altezza);
    // Una striscia in alto, per riconoscere l'orientamento a occhio
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, larghezza, Math.max(4, altezza / 12));
    g.fillStyle = '#000000';
    g.font = `${Math.round(altezza / 8)}px sans-serif`;
    g.fillText(scritta, larghezza / 20, altezza - altezza / 10);
    return c;
  }

  const blob = (c, tipo, qualita) => new Promise((ok) => c.toBlob(ok, tipo, qualita));
  const bytesDi = async (b) => new Uint8Array(await b.arrayBuffer());

  // BMP a 24 bit, scritto a mano
  function bmp(c) {
    const { width: w, height: h } = c;
    const dati = c.getContext('2d').getImageData(0, 0, w, h).data;
    const riga = Math.ceil((w * 3) / 4) * 4;
    const dimensione = 54 + riga * h;
    const out = new Uint8Array(dimensione);
    const v = new DataView(out.buffer);
    out[0] = 0x42; out[1] = 0x4d;
    v.setUint32(2, dimensione, true); v.setUint32(10, 54, true);
    v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true);
    v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, riga * h, true);
    for (let y = 0; y < h; y++) {
      const base = 54 + (h - 1 - y) * riga; // le righe vanno dal basso verso l'alto
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        out[base + x * 3] = dati[i + 2]; out[base + x * 3 + 1] = dati[i + 1]; out[base + x * 3 + 2] = dati[i];
      }
    }
    return out;
  }

  // GIF animata a due fotogrammi, quattro colori, scritta a mano.
  // Compressione LZW ridotta all'osso: un codice "azzera" ogni due pixel tiene i codici a 3 bit.
  function gifAnimata(w, h, coloreA, coloreB) {
    const tavolozza = [...coloreA, ...coloreB, 255, 255, 255, 0, 0, 0];
    const byte = [];
    const testo = (s) => { for (const ch of s) byte.push(ch.charCodeAt(0)); };
    const parola = (n) => byte.push(n & 255, n >> 8);
    testo('GIF89a'); parola(w); parola(h); byte.push(0xf1, 0, 0, ...tavolozza);
    byte.push(0x21, 0xff, 0x0b); testo('NETSCAPE2.0'); byte.push(3, 1, 0, 0, 0);
    for (const colore of [0, 1]) {
      byte.push(0x21, 0xf9, 4, 0); parola(40); byte.push(0, 0); // mezzo secondo per fotogramma
      byte.push(0x2c); parola(0); parola(0); parola(w); parola(h); byte.push(0);
      byte.push(2); // dimensione minima dei codici
      const codici = [];
      const n = w * h;
      for (let i = 0; i < n; i += 2) {
        codici.push(4); // azzera
        const pixel = (j) => (j < n && Math.floor(j / w) < h / 12 ? 2 : colore); // striscia bianca in alto
        codici.push(pixel(i));
        if (i + 1 < n) codici.push(pixel(i + 1));
      }
      codici.push(5); // fine
      const compressi = [];
      let accumulo = 0, bit = 0;
      for (const codice of codici) {
        accumulo |= codice << bit; bit += 3;
        while (bit >= 8) { compressi.push(accumulo & 255); accumulo >>= 8; bit -= 8; }
      }
      if (bit) compressi.push(accumulo & 255);
      for (let i = 0; i < compressi.length; i += 255) {
        const pezzo = compressi.slice(i, i + 255);
        byte.push(pezzo.length, ...pezzo);
      }
      byte.push(0);
    }
    byte.push(0x3b);
    return new Uint8Array(byte);
  }

  // Aggiunge a un JPG l'indicazione di orientamento che scrivono le fotocamere (EXIF)
  function conOrientamento(jpg, valore) {
    const exif = [
      0xff, 0xe1, 0, 34,
      0x45, 0x78, 0x69, 0x66, 0, 0, // "Exif"
      0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, // intestazione TIFF, big endian
      0, 1, // una voce
      0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, valore, 0, 0, // orientamento
      0, 0, 0, 0, // nessun'altra sezione
    ];
    const out = new Uint8Array(jpg.length + exif.length);
    out.set(jpg.subarray(0, 2));
    out.set(exif, 2);
    out.set(jpg.subarray(2), 2 + exif.length);
    return out;
  }

  window.generaImmaginiProva = async () => {
    const elenco = [];
    const aggiungi = (nome, bytes, colore, misure) => elenco.push({ nome, bytes: Array.from(bytes), colore, misure });

    aggiungi('foto 1.jpg', await bytesDi(await blob(tela(640, 480, [200, 40, 40], 'foto 1'), 'image/jpeg', 0.95)), [200, 40, 40], '640x480');
    aggiungi('foto 2.png', await bytesDi(await blob(tela(800, 600, [40, 160, 60], 'foto 2'), 'image/png')), [40, 160, 60], '800x600');
    aggiungi('foto 10.webp', await bytesDi(await blob(tela(600, 900, [40, 70, 190], 'foto 10'), 'image/webp', 0.95)), [40, 70, 190], '600x900');
    aggiungi('foto 3 è città.bmp', bmp(tela(300, 200, [220, 180, 30], 'foto 3')), [220, 180, 30], '300x200');
    aggiungi('Àncora animata.gif', gifAnimata(120, 80, [150, 50, 170], [30, 170, 170]), null, '120x80');
    // Scattata "di lato": 400x200 nel file, ma la fotocamera dice di girarla di un quarto di giro
    aggiungi('orientata.jpg', conOrientamento(await bytesDi(await blob(tela(400, 200, [240, 120, 20], 'su'), 'image/jpeg', 0.95)), 6), [240, 120, 20], '200x400');
    aggiungi('rovinata.jpg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), null, null);
    aggiungi('ritratto.HEIC', new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]), null, null);
    // Da ignorare
    aggiungi('note.txt', new TextEncoder().encode('non sono un\'immagine'), null, null);
    aggiungi('._foto 1.jpg', new Uint8Array([0, 5, 22, 7]), null, null);
    aggiungi('.nascosta.png', await bytesDi(await blob(tela(10, 10, [0, 0, 0], ''), 'image/png')), null, null);
    return elenco;
  };
})();
