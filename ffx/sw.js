// Macht den FFX-Helfer ohne Internet nutzbar. Jede Fassung liegt vollständig in einem eigenen Lager,
// damit nie Dateien aus zwei Fassungen zusammentreffen. Die Kennung hinten ist die Prüfsumme aller Dateien:
// nach jeder Änderung "node _test/ffx/pruefen.mjs --kennung" ausführen, sonst bekommt niemand die neue Fassung.
const KENNUNG = 'ee4267097e';
const LAGER = `ffx-helfer-${KENNUNG}`;
const DATEIEN = [
  './', 'style.css', 'app.js', 'hilfen.js', 'speicher.js', 'basteln.js', 'waffen.js', 'qr.js', 'effekte.js',
  'daten.json', 'mischungen.json', 'waffen.json', 'manifest.webmanifest', 'mortys-welt.svg',
  'icon-180.png', 'icon-192.png', 'icon-512.png',
  'schrift/Inter-Variable.woff', 'schrift/JetBrainsMono-Variable.woff',
  '../sakuga/sakuga-core.js', '../sakuga/mw-sakuga.js',
];

async function fuellen() {
  // Reste eines abgebrochenen Versuchs zuerst weg: Safari meldet sonst Erfolg, obwohl Dateien fehlen.
  await caches.delete(LAGER);
  const lager = await caches.open(LAGER);
  await Promise.all(DATEIEN.map(async (datei) => {
    // Die Kennung in der Adresse umgeht alte Kopien unterwegs, abgelegt wird unter der normalen Adresse.
    const antwort = await fetch(`${datei}?${KENNUNG}`, { cache: 'no-cache' });
    if (!antwort.ok) throw new Error(`${datei}: ${antwort.status}`);
    // Ohne "no-cache" hält Safari einzelne Dateien selbst vor und mischt nach einem Update alte mit neuen.
    const kopf = { 'Content-Type': antwort.headers.get('Content-Type'), 'Cache-Control': 'no-cache' };
    await lager.put(datei, new Response(await antwort.blob(), { headers: kopf }));
  }));
  if ((await lager.keys()).length !== DATEIEN.length) throw new Error('Lager unvollständig');
}
self.addEventListener('install', (e) => e.waitUntil(fuellen()));

self.addEventListener('message', (e) => { if (e.data === 'uebernehmen') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  // Nur eigene alte Lager löschen, andere Seiten von mortys-welt.com teilen sich denselben Speicher.
  e.waitUntil(caches.keys().then((namen) => Promise.all(namen.filter((n) => n.startsWith('ffx-helfer-') && n !== LAGER).map((n) => caches.delete(n)))));
});

const START = new URL('./', location.href).pathname;
self.addEventListener('fetch', (e) => {
  const adresse = new URL(e.request.url);
  if (e.request.method !== 'GET' || adresse.origin !== location.origin) return;
  const datei = [START, `${START}index.html`].includes(adresse.pathname) ? START : e.request;
  e.respondWith(caches.open(LAGER).then((lager) => lager.match(datei, { ignoreSearch: true })).then((kopie) => kopie || fetch(e.request)));
});
