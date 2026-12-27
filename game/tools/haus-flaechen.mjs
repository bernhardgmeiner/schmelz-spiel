// Sucht deckungsgleiche, verschiedenfarbige Flächen im Haus (Flackern): node tools/haus-flaechen.mjs [mindestfläche in cm²]
import { ladeHaus } from './haus-lade.mjs';
import { baum } from './haus-strahl.mjs';

const MIN = +(process.argv[2] ?? 4) / 1e4, NAH = 0.0007;
const teile = []; let stellen;
const { THREE, server, hol } = await ladeHaus({ vorher: async (hol) => { stellen = await hol('/src/welt/stellen.ts'); }, beiForm: (b, geo, m, farbe, opt) => {
  const art = opt.art ?? b.standard; if (art === 'glas') return;
  if (b.nur === 'form') return; // Möbelsätze: der erste Platz ganz, an den übrigen nur die großen Teile
  const v = stellen.versatzJetzt(), satz = b.nur === 'fest' ? [...b.saetze.values()].find((l) => l.length && l[l.length - 1].m === v.m) : null;
  if (satz && satz.length > 1) { geo.boundingBox ?? geo.computeBoundingBox(); const k = geo.boundingBox.clone().applyMatrix4(m), g = [k.max.x - k.min.x, k.max.y - k.min.y, k.max.z - k.min.z].sort((p, q) => p - q); if (g[1] < 0.5) return; }
  const e = new Error();
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); if (v) g.applyMatrix4(v.m);
  teile.push({ p: g.getAttribute('position').array, farbe, art, stoff: opt.stoff ?? b.stoff, zone: b.zone, e });
} });
console.log(teile.length, 'Teile');

const ebenen = new Map(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
teile.forEach((t, nr) => {
  for (let i = 0; i < t.p.length; i += 9) {
    A.fromArray(t.p, i); B.fromArray(t.p, i + 3); C.fromArray(t.p, i + 6);
    N.crossVectors(B.clone().sub(A), C.clone().sub(A)); const l = N.length(); if (l < 2e-6) continue; N.divideScalar(l);
    const d = N.dot(A), k = `${Math.round(N.x * 200)},${Math.round(N.y * 200)},${Math.round(N.z * 200)}`;
    const u = Math.abs(N.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), v = N.clone().cross(u).normalize(); u.crossVectors(v, N).normalize();
    const q = [A, B, C].map((x) => [x.dot(u), x.dot(v)]);
    let e = ebenen.get(k); if (!e) ebenen.set(k, (e = []));
    e.push({ nr, d, q, u, v, n: N.clone(), x0: Math.min(q[0][0], q[1][0], q[2][0]), x1: Math.max(q[0][0], q[1][0], q[2][0]), y0: Math.min(q[0][1], q[1][1], q[2][1]), y1: Math.max(q[0][1], q[1][1], q[2][1]) });
  }
});
const flaeche = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const schnitt = (p, q) => { // Sutherland-Hodgman, beide gegen den Uhrzeigersinn
  if (flaeche(q) < 0) q = [...q].reverse(); let r = flaeche(p) < 0 ? [...p].reverse() : p;
  for (let i = 0; i < q.length && r.length; i++) { const a = q[i], b = q[(i + 1) % q.length], s = (x) => (b[0] - a[0]) * (x[1] - a[1]) - (b[1] - a[1]) * (x[0] - a[0]), o = [];
    for (let j = 0; j < r.length; j++) { const c = r[j], d = r[(j + 1) % r.length], sc = s(c), sd = s(d); if (sc >= 0) o.push(c); if ((sc >= 0) !== (sd >= 0)) { const t = sc / (sc - sd); o.push([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t]); } }
    r = o; }
  return r;
};
const { sichtVon, raumBei } = await hol('/src/welt/index.ts');
const strahl = baum(teile), dirs = Array.from({ length: 48 }, (_, i) => { const y = 1 - (i + 0.5) / 24, r = Math.sqrt(1 - y * y), w = i * 2.39996; return new THREE.Vector3(Math.cos(w) * r, y, Math.sin(w) * r); });
/** Kann eine Kamera im Haus oder davor diese Stelle sehen, und zwar so, dass beide Zonen gezeichnet werden? Hohlräume in Decken und Wänden zählen nicht. */
const kamera = (p, za, zb) => {
  const raum = raumBei(p.x, p.y, p.z), an = new Set(sichtVon(raum, p)), da = (z) => z === 'innen-kopf' ? an.has('galerie') && !an.has('stock2') : an.has(z.replace('innen-', ''));
  if (!da(za) || !da(zb)) return false;
  const u = strahl(p.x, p.y, p.z, 0, -1, 0, 14, true); if (raum === 'aussen') return p.y > 0.3 && p.y < 13.5 && !u?.hinten && !strahl(p.x, p.y, p.z, 0, 1, 0, 40, true)?.hinten && (p.z < 0 || Math.abs(p.x) > 22.5 || p.z > 44);
  return !!u && !u.hinten && u.t > 0.4 && u.t < (raum === 'atrium' || raum === 'turnsaal' ? 9 : 3.6) && da(teile[u.teil].zone);
};
const offen = (x, n, za, zb) => !strahl(x.x, x.y, x.z, n.x, n.y, n.z, 300, true)?.hinten && dirs.some((d) => {
  if (d.dot(n) < 0.12) return false;
  const h = strahl(x.x, x.y, x.z, d.x, d.y, d.z, 30, true)?.t ?? 30; return [0.7, 1.6, 4, 9, 18].some((t) => t < h - 0.2 && kamera(x.clone().addScaledVector(d, t), za, zb));
});
const funde = new Map();
for (const e of ebenen.values()) {
  e.sort((a, b) => a.d - b.d);
  for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length && e[j].d - e[i].d < NAH; j++) {
    const a = e[i], b = e[j]; if (a.nr === b.nr || a.x0 >= b.x1 || b.x0 >= a.x1 || a.y0 >= b.y1 || b.y0 >= a.y1) continue;
    const s = teile[a.nr], t = teile[b.nr]; if (s.zone !== t.zone && [s.zone, t.zone].includes('innen-kopf') && /stock2|dachhof/.test(s.zone + t.zone)) continue; // nie gleichzeitig im Bild
    if (s.farbe === t.farbe && s.stoff === t.stoff && s.art === t.art) continue;
    const r = schnitt(a.q, b.q), f = r.length > 2 ? Math.abs(flaeche(r)) : 0; if (f < 2e-5) continue;
    const c = r.reduce((q, x) => [q[0] + x[0] / r.length, q[1] + x[1] / r.length], [0, 0]), o = a.u.clone().multiplyScalar(c[0]).addScaledVector(a.v, c[1]).addScaledVector(a.n, a.d);
    
    const k = a.nr < b.nr ? `${a.nr}|${b.nr}` : `${b.nr}|${a.nr}`, x = funde.get(k); if (x) x.f += f; else funde.set(k, { f, o, n: a.n, s, t });
  }
}
const ort = (e) => { server.ssrFixStacktrace(e); return e.stack.split('\n').slice(1).map((z) => /(\w+\.ts):(\d+)/.exec(z)).filter((z) => z && z[1] !== 'bauer.ts').slice(0, 2).map((z) => `${z[1]}:${z[2]}`).join('<'); };
const gruppen = new Map();
for (const x of funde.values()) if (x.f >= MIN && offen(x.o.clone().addScaledVector(x.n, 0.002), x.n, x.s.zone, x.t.zone)) { const k = [ort(x.s.e), ort(x.t.e)].join('  +  '); const g = gruppen.get(k); if (g) { g.n++; g.f += x.f; } else gruppen.set(k, { n: 1, f: x.f, x }); }
const liste = [...gruppen].sort((a, b) => b[1].f - a[1].f);
for (const [k, { n, f, x }] of liste) console.log(`${(f * 1e4).toFixed(0).padStart(7)} cm²  ${String(n).padStart(3)}×  ${k}   bei ${x.o.toArray().map((v) => v.toFixed(2))} n ${x.n.toArray().map((v) => v.toFixed(0))} ${x.s.zone}/${x.t.zone}`);
console.log(liste.length ? `${liste.length} Stellen mit Flackern` : 'Kein Flackern gefunden');
await server.close(); process.exit(liste.length ? 1 : 0);
