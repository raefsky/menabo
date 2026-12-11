// Il nome di ogni comando compare al passaggio del mouse e quando ci si arriva con la tastiera.
const etichetta = document.getElementById('etichetta');
let comandoMostrato = null;

function mostraEtichetta(comando) {
  comandoMostrato = comando;
  etichetta.textContent = comando.dataset.nome;
  etichetta.hidden = false;
  const r = comando.getBoundingClientRect();
  const e = etichetta.getBoundingClientRect();
  const margine = 8;
  let x = r.left + r.width / 2 - e.width / 2;
  x = Math.max(margine, Math.min(x, window.innerWidth - e.width - margine));
  etichetta.style.left = x + 'px';
  etichetta.style.top = (r.bottom + margine) + 'px';
}

function nascondiEtichetta() {
  comandoMostrato = null;
  etichetta.hidden = true;
}

function aggiornaEtichetta(comando) {
  if (comandoMostrato === comando) mostraEtichetta(comando);
}

for (const comando of document.querySelectorAll('.comando')) {
  comando.addEventListener('pointerenter', () => mostraEtichetta(comando));
  comando.addEventListener('pointerleave', nascondiEtichetta);
  comando.addEventListener('focus', () => { if (comando.matches(':focus-visible')) mostraEtichetta(comando); });
  comando.addEventListener('blur', nascondiEtichetta);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') nascondiEtichetta(); });
