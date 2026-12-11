// Menabò, versione 0.2.0 (77b2cb28ed15)
// Tiene una copia dell'app nel browser, così funziona anche senza internet.
// Non tocca mai le immagini: le immagini non passano di qui.
const CASSETTO = 'menabo-77b2cb28ed15';
const FILE_APP = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icone/icona.svg",
  "icone/menabo-180.png",
  "icone/menabo-192.png",
  "icone/menabo-512.png",
  "icone/menabo-maskable-512.png",
  "caratteri/bodoni-moda-latin-400-normal.woff2",
  "caratteri/bodoni-moda-latin-700-normal.woff2",
  "caratteri/libre-franklin-latin-400-normal.woff2",
  "caratteri/libre-franklin-latin-700-normal.woff2",
  "caratteri/oswald-latin-400-normal.woff2",
  "caratteri/oswald-latin-700-normal.woff2",
  "caratteri/licenze/bodoni-moda.txt",
  "caratteri/licenze/libre-franklin.txt",
  "caratteri/licenze/oswald.txt"
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CASSETTO)
      .then((cassetto) => cassetto.addAll(FILE_APP))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(nomi.filter((n) => n.startsWith('menabo-') && n !== CASSETTO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== 'GET') return;
  const url = new URL(richiesta.url);
  if (url.origin !== self.location.origin) return;
  if (richiesta.mode === 'navigate') {
    evento.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((copia) => copia || fetch(richiesta))
    );
    return;
  }
  evento.respondWith(
    caches.match(richiesta, { ignoreSearch: true }).then((copia) => copia || fetch(richiesta))
  );
});
