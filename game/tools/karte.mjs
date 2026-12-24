// Wandelt offene Geodaten in Spielkoordinaten um: node tools/karte.mjs
// Quellen (liegen in ../werkzeuge/karte): OpenStreetMap (ODbL), Baumkataster der
// Stadt Wien (CC BY 4.0), Orthofoto basemap.at (CC BY 4.0, hier nur stark
// weichgezeichnet als Bodenfarbe und zum Finden von Baumkronen).
// Spielkoordinaten: Ursprung = Haupteingang, +x = Osten, +z = Süden.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const Q = '../werkzeuge/karte/', o = JSON.parse(fs.readFileSync(Q + 'osm.json')), baeume = JSON.parse(fs.readFileSync(Q + 'baeume.json'));
const LAT = 48.2022, LON = 16.3225, MX = 74190, MY = 111200, A = Math.atan2(-6.4, 53.4), c = Math.cos(A), s = Math.sin(A);
const lok = (lon, lat) => { const e = (lon - LON) * MX + 265.9, n = (lat - LAT) * MY + 23.2; return [e * c + n * s, 83.5 - (-e * s + n * c)]; };
const zurueck = (x, z) => { const q = 83.5 - z, e = x * c - q * s, n = x * s + q * c; return [(e - 265.9) / MX + LON, (n - 23.2) / MY + LAT]; };
const r1 = (v) => Math.round(v * 10) / 10, punkt = (p) => lok(p.lon, p.lat).map(r1);
const R = 340, MITTE = [0, 0], nah = (g, r = R) => g.some(([x, z]) => Math.hypot(x - MITTE[0], z - MITTE[1]) < r);
const flaeche = (g) => { let a = 0; for (let i = 0; i < g.length; i++) { const [x, z] = g[i], [u, w] = g[(i + 1) % g.length]; a += x * w - u * z; } return a / 2; };
const drin = (x, z, g) => { let d = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if (g[i][1] > z !== g[j][1] > z && x < ((g[j][0] - g[i][0]) * (z - g[i][1])) / (g[j][1] - g[i][1]) + g[i][0]) d = !d; return d; };
const ringe = (m) => { const teile = m.map((q) => q.geometry.map(punkt)), aus = []; while (teile.length) { let r = teile.shift(), los = true; while (los && r[0].join() !== r.at(-1).join()) { los = false; for (let i = 0; i < teile.length; i++) { const t = teile[i], e = r.at(-1).join(); if (t[0].join() === e) { r = r.concat(t.slice(1)); } else if (t.at(-1).join() === e) { r = r.concat(t.slice().reverse().slice(1)); } else continue; teile.splice(i, 1); los = true; break; } } aus.push(r); } return aus; };
const offen = (g) => (g.length > 1 && g[0].join() === g.at(-1).join() ? g.slice(0, -1) : g);
const haeuser = [], huetten = [], wege = [], plaetze = [], zaeune = [];
const KLEIN = ['bungalow', 'hut', 'shed', 'cabin', 'allotment_house', 'greenhouse', 'garage'];
for (const e of o.elements) {
  const t = e.tags ?? {};
  if (t.building && e.id !== 167541) {
    const rg = e.geometry ? [e.geometry.map(punkt)] : ringe((e.members ?? []).filter((m) => m.role === 'outer' && m.geometry)), loch = e.geometry ? [] : ringe((e.members ?? []).filter((m) => m.role === 'inner' && m.geometry)).map(offen);
    for (const g0 of rg) {
      const g = offen(g0); if (g.length < 3 || !nah(g)) continue; const a = Math.abs(flaeche(g));
      const [mx, mz] = [g.reduce((q, p) => q + p[0], 0) / g.length, g.reduce((q, p) => q + p[1], 0) / g.length];
      if (Math.abs(mx) < 34 && mz > -12 && mz < 84) continue; // Schule selbst
      if (KLEIN.includes(t.building) || a < 60) { // Drehung nach längster Kante
        let l = 0, w = 0; for (let i = 0; i < g.length; i++) { const [p, q] = [g[i], g[(i + 1) % g.length]], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > l) { l = d; w = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
        const u = g.map(([x, z]) => [(x - mx) * Math.cos(w) + (z - mz) * Math.sin(w), -(x - mx) * Math.sin(w) + (z - mz) * Math.cos(w)]), b = Math.max(...u.map((q) => q[0])) - Math.min(...u.map((q) => q[0])), h = Math.max(...u.map((q) => q[1])) - Math.min(...u.map((q) => q[1]));
        if (a > 5) huetten.push([r1(mx), r1(mz), r1(b), r1(h), Math.round(w * 100) / 100]);
      } else {
        const st = parseFloat(t['building:levels']) || (a < 150 ? 2 : ['apartments', 'office', 'residential'].includes(t.building) ? 5 : 3);
        haeuser.push({ g, l: loch, st, art: ['apartments', 'residential', 'office', 'yes'].includes(t.building) && st > 2 ? 'wohn' : 'zweck', id: e.id, n: t.name });
      }
    }
  }
  if (t.highway && e.geometry && !t.building) { const g = e.geometry.map(punkt); if (nah(g) && t.highway !== 'platform' && !(t.indoor || t.level > 0)) { const br = { secondary: 9, residential: 8.5, living_street: 7, service: 4.5, unclassified: 7, pedestrian: 5, footway: 2.6, path: 2, cycleway: 2.4, steps: 2, track: 3 }[t.highway]; if (br && !g.every(([x, z]) => Math.abs(x) < 26 && z > 0 && z < 83)) wege.push({ g, b: br, k: ['secondary', 'residential', 'living_street', 'unclassified', 'service'].includes(t.highway) ? 1 : 0, n: t.name }); } }
  if ((t.barrier === 'hedge' || t.barrier === 'fence' || t.barrier === 'wall') && e.geometry) { const g = e.geometry.map(punkt); if (nah(g, 260)) zaeune.push({ g, k: t.barrier === 'hedge' ? 0 : t.barrier === 'fence' ? 1 : 2 }); }
  if (t.railway === 'tram' && e.geometry) { const g = e.geometry.map(punkt); if (nah(g)) wege.push({ g, b: 2.4, k: 2 }); }
  if ((t.leisure === 'pitch' || t.leisure === 'track' || t.leisure === 'playground' || t.leisure === 'swimming_pool') && e.geometry) { const g = offen(e.geometry.map(punkt)); if (g.length > 2 && nah(g)) plaetze.push({ g, art: t.leisure === 'pitch' ? t.sport ?? 'multi' : t.leisure, belag: t.surface ?? '', n: t.name }); }
}
// ---------- Bäume ----------
const NADEL = /Pinus|Picea|Abies|Taxus|Thuja|Cedrus|Larix|Juniperus|Chamaecyparis|Pseudotsuga/i;
const liste = [];
for (const f of baeume.features) { const p = f.properties, [x, z] = lok(...f.geometry.coordinates).map(r1); if (Math.hypot(x, z) > R) continue; const h = [7, 5, 8, 13, 18, 23, 28, 32][p.BAUMHOEHE] ?? 9; liste.push([x, z, h, NADEL.test(p.GATTUNG_ART) ? 1 : /Betula/i.test(p.GATTUNG_ART) ? 2 : 0]); }
console.log('Kataster', liste.length);
const { chromium } = createRequire('C:/Users/kelle/.remake/node_modules/x.js')('playwright');
const zo = 18, n = 2 ** zo, kx = (lon) => ((lon + 180) / 360) * n, ky = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
const [ml, mb] = zurueck(0, 20), x0 = Math.floor(kx(ml)) - 4, y0 = Math.floor(ky(mb)) - 4, K = 9, bilder = [];
await Promise.all(Array.from({ length: K * K }, async (_, i) => { const p = `${Q}z_${y0 + Math.floor(i / K)}_${x0 + (i % K)}.jpg`; if (!fs.existsSync(p)) { const a = await fetch(`https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${zo}/${y0 + Math.floor(i / K)}/${x0 + (i % K)}.jpeg`); fs.writeFileSync(p, Buffer.from(await a.arrayBuffer())); } bilder[i] = fs.readFileSync(p, 'base64'); }));
const ecke = (x, z) => { const [a, d] = zurueck(x, z); return [(kx(a) - x0) * 256, (ky(d) - y0) * 256]; };
const B = 330, [p0, px, pz] = [ecke(-B, -B), ecke(B, -B), ecke(-B, B)];
const br = await chromium.launch(), s1 = await br.newPage();
const erg = await s1.evaluate(async ({ bilder, K, p0, px, pz }) => {
  const c = new OffscreenCanvas(K * 256, K * 256), g = c.getContext('2d');
  for (let i = 0; i < K * K; i++) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + bilder[i]; await im.decode().catch(() => {}); if (im.width) g.drawImage(im, (i % K) * 256, Math.floor(i / K) * 256); }
  const W = 1320, d = new OffscreenCanvas(W, W), h = d.getContext('2d', { willReadFrequently: true }); // 0,5 m je Bildpunkt
  const a = (px[0] - p0[0]) / W, b = (px[1] - p0[1]) / W, e = (pz[0] - p0[0]) / W, f = (pz[1] - p0[1]) / W, det = a * f - e * b;
  h.setTransform(f / det, -b / det, -e / det, a / det, (e * p0[1] - f * p0[0]) / det, (b * p0[0] - a * p0[1]) / det); h.drawImage(c, 0, 0);
  const D = h.getImageData(0, 0, W, W).data, kr = [];
  for (let y = 5; y < W - 5; y += 9) for (let x = 5; x < W - 5; x += 9) { let gr = 0, hell = 0, m = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const o = ((y + j) * W + x + i) * 4, R = D[o], G = D[o + 1], Bl = D[o + 2]; m++; hell += R + G + Bl; if (G > R * 1.04 && G > Bl * 1.08 && G < 118) gr++; } if (gr / m > 0.72 && hell / m < 285) kr.push([x / 2 - 330, y / 2 - 330, Math.round(hell / m)]); }
  const w = new OffscreenCanvas(660, 660), k = w.getContext('2d'); k.filter = 'blur(3.2px)'; k.drawImage(d, 0, 0, 660, 660);
  const bl = await w.convertToBlob({ type: 'image/jpeg', quality: 0.72 }), bu = new Uint8Array(await bl.arrayBuffer()); let t = ''; for (let i = 0; i < bu.length; i += 8192) t += String.fromCharCode(...bu.subarray(i, i + 8192));
  return { kr, bild: btoa(t) };
}, { bilder, K, p0, px, pz });
await br.close();
fs.writeFileSync('public/daten/boden.jpg', Buffer.from(erg.bild, 'base64'));
let zahl = 7; const zuf = () => (zahl = (zahl * 16807) % 2147483647) / 2147483647;
const frei = (x, z, r) => liste.every(([a, d]) => Math.hypot(a - x, d - z) > r);
let neu = 0;
for (const [x, z] of erg.kr) {
  const u = x + (zuf() - 0.5) * 3, w = z + (zuf() - 0.5) * 3, garten = x > 60 && z > -5 && z < 190;
  if (Math.hypot(u, w) > R || (Math.abs(u) < 36 && w > -14 && w < 86) || !frei(u, w, garten ? 6.5 : 5.2)) continue;
  if (haeuser.some((q) => drin(u, w, q.g)) || plaetze.some((q) => drin(u, w, q.g)) || huetten.some(([a, d, b, t]) => Math.hypot(a - u, d - w) < Math.max(b, t) / 2 + 1)) continue;
  if (wege.some((q) => q.k > 0 && q.g.some((p, i) => { const e = q.g[i + 1]; if (!e) return false; const l = (e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((u - p[0]) * (e[0] - p[0]) + (w - p[1]) * (e[1] - p[1])) / l)); return Math.hypot(u - p[0] - t * (e[0] - p[0]), w - p[1] - t * (e[1] - p[1])) < q.b / 2 + 1; }))) continue;
  liste.push([r1(u), r1(w), garten ? 4 + Math.round(zuf() * 3) : 9 + Math.round(zuf() * 8), zuf() < 0.1 ? 1 : 0]); neu++;
}
console.log({ haeuser: haeuser.length, huetten: huetten.length, wege: wege.length, plaetze: plaetze.length, ausBild: neu, baeume: liste.length });
fs.writeFileSync('public/daten/umgebung.json', JSON.stringify({ quelle: '© OpenStreetMap-Mitwirkende (ODbL); Datenquelle: Stadt Wien – data.wien.gv.at, basemap.at (CC BY 4.0)', haeuser, huetten, wege, plaetze, zaeune, baeume: liste }));
console.log((fs.statSync('public/daten/umgebung.json').size / 1000).toFixed(0), 'kB', (fs.statSync('public/daten/boden.jpg').size / 1000).toFixed(0), 'kB');
for (const p of plaetze) { const X = p.g.map((q) => q[0]), Z = p.g.map((q) => q[1]); console.log(p.art, p.belag, p.n ?? '', Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)); }
