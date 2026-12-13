// Menabò, versione 0.16.5 (5d7625c05664)
// Tiene una copia dell'app nel browser, così funziona anche senza internet.
// Non tocca mai le immagini: le immagini non passano di qui.
const CASSETTO = 'menabo-5d7625c05664';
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
const CASSETTO_MODELLI = 'modelli-menabo';

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CASSETTO)
      // "reload": i file si prendono dalla rete, mai dalla memoria del browser,
      // che potrebbe dare ancora quelli della versione vecchia
      .then((cassetto) => cassetto.addAll(FILE_APP.map((f) => new Request(f, { cache: 'reload' }))))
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
  // Solo la pagina dell'app viene dalla copia; le altre pagine (per esempio i prototipi) dalla rete
  const paginaApp = /\/(index\.html)?$/.test(url.pathname) && new URL('./', self.location).pathname === url.pathname.replace(/index\.html$/, '');
  if (richiesta.mode === 'navigate' && paginaApp) {
    evento.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((copia) => copia || fetch(richiesta))
    );
    return;
  }
  // Il modello dei volti si scarica la prima volta che serve, e poi resta (D40).
  // Sta in un cassetto suo, che le versioni nuove dell'app non svuotano: il nome del file cambia se cambia il modello.
  if (/\/modelli\//.test(url.pathname)) {
    evento.respondWith(
      caches.open(CASSETTO_MODELLI).then((cassetto) => cassetto.match(richiesta, { ignoreSearch: true }).then((copia) => copia || fetch(richiesta).then((risposta) => {
        if (risposta.ok) cassetto.put(richiesta, risposta.clone());
        return risposta;
      })))
    );
    return;
  }
  evento.respondWith(
    caches.match(richiesta, { ignoreSearch: true }).then((copia) => copia || fetch(richiesta))
  );
});
