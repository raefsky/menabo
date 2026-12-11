// Quali file sono immagini, e in che ordine si mostrano.
const FORMATI = {
  jpg: 'JPG', jpeg: 'JPG', jpe: 'JPG', jfif: 'JPG',
  png: 'PNG', webp: 'WebP', gif: 'GIF', bmp: 'BMP',
  heic: 'HEIC', heif: 'HEIC',
};

function estensione(nome) {
  const punto = nome.lastIndexOf('.');
  return punto > 0 ? nome.slice(punto + 1).toLowerCase() : '';
}

function formatoDi(nome) {
  return FORMATI[estensione(nome)] || null;
}

// I file nascosti (come quelli che il Mac lascia nelle chiavette, "._foto.jpg") non sono immagini da guardare
function eImmagine(nome) {
  return !nome.startsWith('.') && formatoDi(nome) !== null;
}

// Ordine per nome, con i numeri in ordine naturale: foto 2 viene prima di foto 10
const confrontaNomi = new Intl.Collator('it', { numeric: true, sensitivity: 'base' }).compare;
