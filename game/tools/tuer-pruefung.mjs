// Geht jede Tür aus raumplan.ts durch: Ist der Boden lückenlos und passt die Figur durch, 1,4 m davor bis 1 m dahinter, Mitte und 0,25 m daneben?
import { ladeHaus } from './haus-lade.mjs';
const { RAPIER, physik, hol, server } = await ladeHaus(), { RAUMPLAN, HOEHE } = await hol('/src/welt/raumplan.ts'), r = (v) => +v.toFixed(2);
const alle = [...RAUMPLAN.filter((q) => q.tuer).map((q) => ({ id: q.id, ...q.tuer, y: HOEHE[q.stock] })), ...[-1, 1].map((s) => ({ id: `turnsaal${s}`, x: s * 10.25, z: 71.7, n: (s * Math.PI) / 2, y: 0.3 })), ...[-1, 1].map((s) => ({ id: `garderobe${s}`, x: s * 2.8, z: 75.4, n: (s * Math.PI) / 2, y: 0.3 })), ...[-1, 1].map((s) => ({ id: `gang zu turnsaal${s}`, x: s * 2.8, z: 71.7, n: (s * Math.PI) / 2, y: 0.3 }))];
let fehler = 0;
for (const t of alle) {
  const aus = new Set(), sx = Math.sin(t.n), sz = Math.cos(t.n);
  for (const q of [0, 0.25, -0.25]) for (let a = -1.4; a <= 1.05; a += 0.05) {
    const x = t.x + sx * a + sz * q, z = t.z + sz * a - sx * q, h = physik.castRay(new RAPIER.Ray({ x, y: t.y + 1, z }, { x: 0, y: -1, z: 0 }), 12, true), b = h ? t.y + 1 - h.timeOfImpact : -99;
    if (Math.abs(b - t.y) > 0.06) aus.add(`Boden ${r(b)} bei ${r(a)} m`);
    physik.intersectionsWithShape({ x, y: t.y + 1.06, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.36, 0.3), (c) => { const m = c.translation(), e = c.halfExtents?.() ?? {}; aus.add(`Körper ${r(m.x)},${r(m.y)},${r(m.z)} Maße ${r(2 * e.x)},${r(2 * e.y)},${r(2 * e.z)} bei ${r(a)} m, ${q}`.replace(/ bei .*/, '')); return true; });
  }
  if (aus.size) { fehler++; console.log(t.id, [...aus].slice(0, 6).join(' | ')); }
}
console.log(`${alle.length} Türen, ${fehler} mit Fehlern`); await server.close(); process.exit(0);
