// Absturztest: läuft und springt mit der echten Spielfigur gegen jede Kante im Haus, von der man tief fallen könnte.
// Prüft: Niemand kommt über eine Kante, niemand bleibt auf einer Sperre stehen, niemand steckt danach fest.
// Dazu: Sind alle Stationen, Tafeln, Fundstücke und Figuren im Haus zu Fuß erreichbar?
// Aufruf: node tools/haus-kanten.mjs
import { ladeHaus } from './haus-lade.mjs';
// Dauert auf dem Mini-PC gut zehn Minuten. Nur die Wege, ohne Sprünge: node tools/haus-kanten.mjs wege

const { hol, RAPIER, THREE, physik, szene, server } = await ladeHaus();
const { Spieler } = await hol('/src/spieler.ts'), { GRUPPE_MOEBEL, FILTER_KAMERA } = await hol('/src/welt/bauer.ts'), O = await hol('/src/spiel/orte.ts');
const { imHaus, imDachhof } = await hol('/src/welt/masse.ts');
const fest = (c) => c.collisionGroups() !== GRUPPE_MOEBEL;
const RUNTER = { x: 0, y: -1, z: 0 }, ohneDreh = { x: 0, y: 0, z: 0, w: 1 }, kapsel = new RAPIER.Capsule(0.36, 0.3); // unten 0,4 m frei: So hoch steigt die Figur von selbst
const sp = new Spieler(szene, physik, new THREE.PerspectiveCamera(), [0, 0.3, 7.5], 0); sp.kameraFrei = true; sp.innen = true;
const ich = sp.koerper; // eigene Kapsel nie mitzählen
/** Höhe des Bodens unter einem Punkt. nurFest: ohne Möbel und Sperren */
const boden = (x, y, z, nurFest, max = 14) => { const t = physik.castRay(new RAPIER.Ray({ x, y, z }, RUNTER), max, true, undefined, nurFest ? FILTER_KAMERA : undefined, undefined, ich); return t ? y - t.timeOfImpact : -99; };
const frei = (x, y, z) => !physik.intersectionWithShape({ x, y: y + 0.4 + 0.66, z }, ohneDreh, kapsel, undefined, undefined, undefined, ich);

// ---------- Begehbare Fläche ----------
const Z = 0.2, VX = 0.03, VZ = 0.05, // versetzt, damit kein Strahl genau in eine Fuge fällt
  zellen = new Map(), key = (i, k) => (i + 500) * 1000 + k, offen = [], da = (i, k, y) => zellen.get(key(i, k))?.find((c) => Math.abs(c.y - y) < 0.7);
const rein = (i, k, y) => { if (da(i, k, y)) return; const c = { i, k, y, x: i * Z + VX, z: k * Z + VZ }, s = key(i, k); if (zellen.has(s)) zellen.get(s).push(c); else zellen.set(s, [c]); offen.push(c); };
rein(0, Math.round(7.5 / Z), 0.3);
while (offen.length) {
  const c = offen.pop();
  for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const i = c.i + di, k = c.k + dk, x = i * Z + VX, z = k * Z + VZ; if (!imHaus(x, 2, z) || da(i, k, c.y)) continue;
    const y = boden(x, c.y + 0.55, z, false, 1.1); if (Math.abs(y - c.y) > 0.42 || !frei(x, y, z)) continue;
    rein(i, k, y);
  }
}
// Der Lift bringt in jeden Stock, die Treppen aber auch: Alles muss von der Halle aus zu Fuß gehen
const liste = [...zellen.values()].flat(), je = (a, e) => liste.filter((c) => c.y > a && c.y < e).length;
console.log(`${liste.length} begehbare Felder: Erdgeschoß ${je(-2, 2)}, 1. Stock ${je(4, 5)}, 2. Stock und Dachgarten ${je(8, 9)}`);

const raster = new Map(); for (const c of liste) { const s = `${Math.floor(c.x)},${Math.floor(c.z)}`; if (!raster.has(s)) raster.set(s, []); raster.get(s).push(c); }
const naechste = (x, y, z, r) => { let b = r, e = null; const R = Math.ceil(r); for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) for (const c of raster.get(`${Math.floor(x) + i},${Math.floor(z) + k}`) ?? []) { if (Math.abs(c.y - y) > 0.8) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < b) { b = d; e = c; } } return e && { d: b, c: e }; };
let fehler = 0;
const ziele = [...Object.entries(O.PLAETZE), ...O.FUNDE.map((f) => [`Fund ${f.id}`, f.ort]), ...O.TAFELN.map(([id, p]) => [`Tafel ${id}`, p]), ...O.CHARAKTERE.map((c) => [c.name, c.ort]), ...O.BEREICHE.map((b) => [`Reise ${b.id}`, b.reise]), ...O.PUNKTE.lift.map((p, i) => [`Lift ${i}`, p]), ['Klavier', O.PUNKTE.klavier], ['Freiwurf', O.PUNKTE.freiwurf], ['Kapsel', O.PUNKTE.kapsel]].filter(([, [x, y, z]]) => imHaus(x, y + 1, z) || imDachhof(x, y + 1, z));
for (const [n, [x, y, z]] of ziele) { const t = naechste(x, y, z, 2.2); if (!t || t.d > 1.3) { fehler++; console.log(`NICHT ERREICHBAR ${n} bei ${[x, y, z]}: nächstes Feld ${t ? t.d.toFixed(2) + ' m' : 'über 2 m'}`); } }
if (process.argv[3]) for (const s of process.argv[3].split(';')) { const [x, y, z] = s.split(',').map(Number); physik.intersectionsWithShape({ x, y: y + 1.06, z }, ohneDreh, kapsel, (c) => { const t = c.translation(), e = c.halfExtents?.() ?? {}; console.log(s, 'stößt an', [t.x, t.y, t.z].map((v) => v.toFixed(2)), [e.x, e.y, e.z].map((v) => v?.toFixed(2)), fest(c) ? 'Wand' : 'Möbel'); return true; }, undefined, undefined, undefined, ich); }
console.log(`${ziele.length} Orte im Haus geprüft`);

// ---------- Kanten ----------
const R8 = Array.from({ length: 8 }, (_, i) => { const w = (i * Math.PI) / 4; return [Math.sin(w), Math.cos(w)]; }), kanten = [];
for (const c of liste) {
  if (c.y < 1 || (c.i + c.k) % 2) continue;
  for (const d of R8) {
    let ab = 0, vor = c.y; for (let t = 0.15; t <= 1.2; t += 0.15) { const y = boden(c.x + d[0] * t, c.y + 1.2, c.z + d[1] * t, true); if (y > c.y + 0.9) break; if (vor - y > 0.8) { ab = t; break; } vor = y; }
    if (ab) { const s = kanten.find((q) => q.d === d && Math.abs(q.c.y - c.y) < 0.3 && Math.hypot(q.c.x - c.x, q.c.z - c.z) < 0.5); if (s) { if (ab < s.ab) { s.c = c; s.ab = ab; } } else kanten.push({ c, d, ab }); }
  }
}
if (process.argv[2] === 'wege') { await server.close(); process.exit(0); }
console.log(`${kanten.length} Kanten mit Absturz über 0,8 m`);

const taste = { vor: 0, seite: 0, laufen: true, springen: false, blickX: 0, blickY: 0, zoom: 0, touch: false }, dt = 1 / 60; let spruenge = 0; const melde = new Map();
const pruefe = (k, winkel, absprung) => {
  const { c, d, ab } = k; let start = 0; while (start < 2.2) { const x = c.x - d[0] * (start + 0.2), z = c.z - d[1] * (start + 0.2), y = boden(x, c.y + 1.2, z, false); if (Math.abs(y - c.y) > 1.5 || !frei(x, y, z)) break; start += 0.2; }
  const sx = c.x - d[0] * start, sz = c.z - d[1] * start, sy = boden(sx, c.y + 1.2, sz, false), w = Math.atan2(-d[0], -d[1]) + winkel;
  sp.versetze([sx, sy, sz], w); taste.vor = 1; let vor = boden(sx, sy + 0.5, sz, true), p = sp.position, gesprungen = false, hoechst = 0; spruenge++;
  const fehl = (art) => { const s = `${art} im Stock ${c.y > 8 ? 2 : c.y > 4 ? 1 : 0} (Treppe ${Math.abs(c.y - 4.3) > 0.1 && Math.abs(c.y - 8.3) > 0.1 ? 'ja' : 'nein'})`; const m = melde.get(s); if (m) m.n++; else melde.set(s, { n: 1, von: [sx, sy, sz], bis: p.toArray(), d }); };
  for (let i = 0; i < 100; i++) {
    const weg = (p.x - c.x) * d[0] + (p.z - c.z) * d[1]; taste.springen = !gesprungen && (weg > ab - absprung || i > 45); if (taste.springen) gesprungen = true;
    sp.update(dt, taste, i * dt); const n = sp.position; const y = boden(n.x, n.y + 0.5, n.z, true); hoechst = Math.max(hoechst, n.y - vor);
    if (vor - y > 0.8) { p = n; return fehl('ABSTURZ'); } vor = y; p = n;
  }
  if (p.y - vor > 1.05) return fehl('STEHT OBEN');
  const q = p.clone(); taste.springen = false;
  for (const r of [Math.PI, Math.PI / 2, -Math.PI / 2, 2.4, -2.4, 0]) { sp.gierwinkel = w + r; for (let i = 0; i < 20; i++) sp.update(dt, taste, i * dt); if (sp.position.distanceTo(q) > 0.25) return; }
  fehl('STECKT FEST');
};
const [teil, teile] = (process.argv[2] ?? '1/1').split('/').map(Number); // in Teilen nebeneinander: node tools/haus-kanten.mjs 1/3
for (const k of kanten.filter((_, i) => i % teile === teil - 1)) for (const winkel of [0, 0.6, -0.6]) for (const absprung of [1.5, 0.9, 0.45]) pruefe(k, winkel, absprung);
for (const [s, m] of melde) { fehler += m.n; console.log(`${s}: ${m.n}×, z. B. von ${m.von.map((v) => v.toFixed(2))} Richtung ${m.d.map((v) => v.toFixed(1))} bis ${m.bis.map((v) => v.toFixed(2))}`); }
console.log(`${spruenge} Sprünge mit Anlauf`, fehler ? `, ${fehler} Fehler` : ', keiner fällt, keiner steckt fest');
await server.close(); process.exit(fehler ? 1 : 0);
