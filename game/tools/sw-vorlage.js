// Zwischenspeicher für den zweiten Besuch und für schwaches Netz. Entsteht beim Bau aus tools/sw-vorlage.js.
// Regeln: Die Seite selbst kommt immer zuerst aus dem Netz, damit niemand auf einer alten Fassung sitzen bleibt. Alles andere kommt aus dem Speicher,
// aber nur mit passendem Fingerabdruck und nur für Seiten aus genau diesem Bau. Passt etwas nicht, geht die Anfrage ins Netz, als gäbe es diese Datei nicht.
// Notbremse: eine sw.js veröffentlichen, die nur sich selbst abmeldet (steht in LEHREN.md).
const LISTE = /*LISTE*/{};
const LAGER = 'gangaufsicht-dateien', GAESTE = 'gangaufsicht-gaeste';
const WURZEL = new URL('./', self.location).pathname;
const schluessel = (h) => new Request(new URL('./_lager/' + h, self.location));
const pfad = (url) => { const u = new URL(url); return u.origin === self.location.origin && u.pathname.startsWith(WURZEL) ? decodeURI(u.pathname.slice(WURZEL.length)) : null; };
const seite = (p) => (p === '' ? 'index.html' : p);
const abdruck = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 20);

/** Legt eine Datei ab, wenn sie genau die aus diesem Bau ist */
async function ablegen(p, antwort) {
  const h = LISTE[p]; if (!h || !antwort || antwort.status !== 200) return false;
  const b = await antwort.arrayBuffer(); if ((await abdruck(b)) !== h) return false;
  const k = new Headers(); k.set('content-type', antwort.headers.get('content-type') || 'application/octet-stream'); k.set('content-length', String(b.byteLength));
  try { await (await caches.open(LAGER)).put(schluessel(h), new Response(b, { headers: k })); } catch { /* Speicher voll: dann eben ohne */ } return true;
}
const holen = async (p) => { const h = LISTE[p]; return h ? (await caches.open(LAGER)).match(schluessel(h)) : undefined; };

/** Welche offenen Seiten stammen aus diesem Bau? Das steht im Speicher, weil der Browser diese Datei jederzeit anhält und neu startet */
const eigene = new Set(), BAU = Object.values(LISTE).join('').slice(0, 400);
const gastName = (id) => new Request(new URL('./_gast/' + id, self.location));
async function merkeGast(id) { eigene.add(id); await (await caches.open(GAESTE)).put(gastName(id), new Response(BAU)); }
async function istEigen(id) { if (!id) return false; if (eigene.has(id)) return true; const a = await (await caches.open(GAESTE)).match(gastName(id)); if (a && (await a.text()) === BAU) { eigene.add(id); return true; } return false; }

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const gueltig = new Set(Object.values(LISTE)), l = await caches.open(LAGER); for (const r of await l.keys()) if (!gueltig.has(r.url.split('/').pop())) await l.delete(r);
  const g = await caches.open(GAESTE), offen = new Set((await self.clients.matchAll({ includeUncontrolled: true })).map((c) => c.id)); for (const r of await g.keys()) if (!offen.has(r.url.split('/').pop())) await g.delete(r);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || r.headers.has('range')) return;
  const p = pfad(r.url); if (p === null || p === 'sw.js') return;
  if (r.mode === 'navigate') { if (LISTE[seite(p)]) e.respondWith(seiteHolen(e, seite(p))); return; }
  if (!LISTE[p] || p.endsWith('.html')) return;
  e.respondWith((async () => {
    if (!(await istEigen(e.clientId))) return fetch(r);
    const da = await holen(p); if (da) return da;
    const a = await fetch(r); if (a.status === 200) e.waitUntil(ablegen(p, a.clone())); return a;
  })());
});
async function seiteHolen(e, p) {
  const id = e.resultingClientId, alt = await holen(p);
  // Immer beim Server nachfragen (GitHub erlaubt sonst zehn Minuten lang die alte Seite): So kommt eine neue Fassung beim nächsten Öffnen an
  const netz = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(async (a) => { if (a.status === 200) { const b = await a.clone().arrayBuffer(); if ((await abdruck(b)) === LISTE[p]) { if (id) await merkeGast(id); e.waitUntil(ablegen(p, new Response(b, { headers: a.headers }))); } } return a; });
  if (!alt) return netz;
  // Kommt aus dem Netz vier Sekunden lang nichts, gilt die gespeicherte Seite
  const notfalls = async () => { if (id) await merkeGast(id); return alt; };
  return Promise.race([netz.then((a) => (a.status >= 500 ? notfalls() : a), notfalls), new Promise((f) => setTimeout(f, 4000)).then(notfalls)]);
}
// Beim ersten Besuch lief die Seite noch ohne Zwischenspeicher: Danach nennt sie, was sie geladen hat
self.addEventListener('message', (e) => { const l = e.data?.ablegen; if (!Array.isArray(l)) return; e.waitUntil((async () => { for (const u of l.slice(0, 400)) { const p = pfad(u); if (p === null || !LISTE[seite(p)] || await holen(seite(p))) continue; try { await ablegen(seite(p), await fetch(u, { cache: 'force-cache' })); } catch { return; } } })()); });
