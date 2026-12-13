// Otto foto disegnate dal codice per le prove del collage: tre con dei visi (uno, tre, uno vicino al bordo)
// e cinque senza. Si scrivono nello spazio privato del browser (OPFS), nella cartella indicata.
export async function scriviVisi(pagina, nomeCartella = 'Visi') {
  await pagina.evaluate(async (nomeCartella) => {
    const cartella = await (await navigator.storage.getDirectory()).getDirectoryHandle(nomeCartella, { create: true });
    const W = 1000, H = 750;
    // un viso con chiaroscuro: ovale, capelli, sopracciglia, occhi, naso, bocca, collo
    const viso = (g, cx, cy, r, pelle) => {
      g.fillStyle = '#5a4a3a'; g.fillRect(cx - r * 0.45, cy + r * 0.9, r * 0.9, r * 0.8);
      const gr = g.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r * 1.3);
      gr.addColorStop(0, pelle[0]); gr.addColorStop(1, pelle[1]);
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, r * 0.78, r, 0, 0, 7); g.fill();
      g.fillStyle = '#2b1d14'; g.beginPath(); g.ellipse(cx, cy - r * 0.7, r * 0.85, r * 0.5, 0, Math.PI, 0); g.fill();
      g.strokeStyle = '#3a2a20'; g.lineWidth = r * 0.07; g.lineCap = 'round';
      for (const d of [-1, 1]) {
        g.beginPath(); g.moveTo(cx + d * r * 0.15, cy - r * 0.32); g.quadraticCurveTo(cx + d * r * 0.32, cy - r * 0.42, cx + d * r * 0.5, cy - r * 0.3); g.stroke();
        g.fillStyle = '#f4f0ea'; g.beginPath(); g.ellipse(cx + d * r * 0.32, cy - r * 0.12, r * 0.15, r * 0.08, 0, 0, 7); g.fill();
        g.fillStyle = '#3d2b1f'; g.beginPath(); g.arc(cx + d * r * 0.32, cy - r * 0.12, r * 0.065, 0, 7); g.fill();
        g.fillStyle = '#000'; g.beginPath(); g.arc(cx + d * r * 0.32, cy - r * 0.12, r * 0.03, 0, 7); g.fill();
      }
      g.strokeStyle = 'rgba(90,50,30,.5)'; g.lineWidth = r * 0.04;
      g.beginPath(); g.moveTo(cx, cy - r * 0.05); g.lineTo(cx - r * 0.08, cy + r * 0.25); g.lineTo(cx + r * 0.05, cy + r * 0.28); g.stroke();
      g.fillStyle = '#a8453c'; g.beginPath(); g.ellipse(cx, cy + r * 0.5, r * 0.22, r * 0.07, 0, 0, 7); g.fill();
    };
    const scene = {
      ritratto: (g) => { g.fillStyle = '#8aa0b8'; g.fillRect(0, 0, W, H); viso(g, 520, 330, 170, ['#f1c9a5', '#c98f6a']); },
      gruppo: (g) => { g.fillStyle = '#bcc'; g.fillRect(0, 0, W, H); viso(g, 220, 360, 100, ['#f1c9a5', '#c98f6a']); viso(g, 500, 340, 110, ['#8d5a3b', '#5a3822']); viso(g, 780, 380, 95, ['#f5d6b8', '#d2a07d']); },
      // il viso sul bordo: una disposizione distratta lo taglierebbe
      bordo: (g) => { g.fillStyle = '#d9c7a0'; g.fillRect(0, 0, W, H); viso(g, 830, 260, 120, ['#e8b892', '#b57a55']); },
      mare: (g) => {
        g.fillStyle = '#7fb6dc'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f6f8f'; g.fillRect(0, 450, W, 300);
        g.strokeStyle = '#fff'; g.lineWidth = 3;
        for (let y = 470; y < H; y += 18) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 25) g.lineTo(x, y + Math.sin(x / 30 + y) * 5); g.stroke(); }
      },
      citta: (g) => {
        g.fillStyle = '#c9b89a'; g.fillRect(0, 0, W, H);
        for (let k = 0; k < 20; k++) { g.fillStyle = `hsl(${20 + k * 7}, 25%, ${25 + (k % 4) * 9}%)`; g.fillRect(k * 52 - 10, 300 + (k % 5) * 60, 46, 450); }
      },
      fiori: (g) => {
        g.fillStyle = '#4f7d3a'; g.fillRect(0, 0, W, H);
        for (let k = 0; k < 120; k++) { g.fillStyle = `hsl(${[0, 45, 300][k % 3]}, 75%, 60%)`; g.beginPath(); g.arc((k * 97) % W, (k * 61) % H, 14, 0, 7); g.fill(); }
      },
      // un solo punto importante, piccolo, in un angolo: deve restare intero
      faro: (g) => {
        g.fillStyle = '#e9e4da'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#c0392b'; g.fillRect(120, 140, 40, 150); g.fillStyle = '#222'; for (let y = 150; y < 290; y += 30) g.fillRect(120, y, 40, 10);
      },
      strisce: (g) => { for (let x = 0; x < W; x += 30) { g.fillStyle = `hsl(${(x * 7) % 360}, 60%, 55%)`; g.fillRect(x, 0, 30, H); } },
    };
    for (const [nome, scena] of Object.entries(scene)) {
      const t = document.createElement('canvas'); t.width = W; t.height = H;
      scena(t.getContext('2d'));
      const dati = await new Promise((ok) => t.toBlob(ok, 'image/jpeg', 0.9));
      const f = await (await cartella.getFileHandle(`${nome}.jpg`, { create: true })).createWritable();
      await f.write(dati); await f.close();
    }
  }, nomeCartella);
}
