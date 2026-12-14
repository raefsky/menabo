// Togliere una foto direttamente dal collage (tappa 18e).
// Su ogni foto del collage, al passaggio del mouse o con la tastiera, compare «togli».
// La foto resta fuori, come con un clic sulla sua diapositiva, e il collage si rifà con una foto in meno.
// Nel cartellino resta «Rimettila», per tornare indietro.
const tolgoCollage = document.getElementById('tolgo-collage');
const toltaCollage = document.getElementById('tolta-collage');
const toltaTesto = document.getElementById('tolta-testo');
const cmdRimettiFoto = document.getElementById('cmd-rimetti-foto');
let ultimaTolta = null; // l'indice della foto tolta dal collage, finché si può rimettere

// Un bottone «togli» per ogni casella, nello stesso posto
function preparaTogli(posti, W, H) {
  tolgoCollage.textContent = '';
  const pochi = posti.length <= FOTO_MINIME;
  const pc = (v, tot) => `${(v / tot) * 100}%`;
  for (const p of posti) {
    const li = document.createElement('li');
    Object.assign(li.style, { left: pc(p.cella.x, W), top: pc(p.cella.y, H), width: pc(p.cella.w, W), height: pc(p.cella.h, H) });
    if (!pochi) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'togli-foto';
      b.dataset.i = p.i;
      b.textContent = 'togli';
      b.setAttribute('aria-label', `Togli ${lum.voci[p.i].nome} dal collage`);
      li.append(b);
    }
    tolgoCollage.append(li);
  }
}

function nascondiTolta() {
  ultimaTolta = null;
  toltaCollage.hidden = true;
}

tolgoCollage.addEventListener('click', (e) => {
  const b = e.target.closest('.togli-foto');
  if (!b || !lum.aperto || lum.scelte.length <= FOTO_MINIME) return;
  const i = Number(b.dataset.i);
  const nome = lum.voci[i].nome;
  // una foto in meno: Menabò non ne mette un'altra al suo posto
  lum.quante = Math.max(FOTO_MINIME, lum.scelte.length - 1);
  lum.fuori.add(i);
  telaiettoDi(i).setAttribute('aria-pressed', 'true');
  ultimaTolta = i;
  toltaTesto.textContent = `${nome} è uscita dal collage.`;
  toltaCollage.hidden = false;
  scegliLeFoto();
  annuncio.textContent = `${nome} è uscita dal collage. Lo rifaccio con ${lum.scelte.length} foto.`;
  cmdRimettiFoto.focus({ focusVisible: daTastiera });
});

cmdRimettiFoto.addEventListener('click', () => {
  if (ultimaTolta === null || !lum.aperto) return;
  const i = ultimaTolta, nome = lum.voci[i].nome;
  lum.fuori.delete(i);
  lum.quante = Math.min(FOTO_MASSIME, lum.scelte.length + 1);
  telaiettoDi(i).setAttribute('aria-pressed', 'false');
  nascondiTolta();
  scegliLeFoto();
  annuncio.textContent = `${nome} torna nel collage.`;
  cmdSalvaCollage.focus({ focusVisible: daTastiera });
});
