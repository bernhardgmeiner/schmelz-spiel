// Sichtzonen prüfen: Steht hinter jedem Blick aus dem Haus auch etwas, das gerade gezeichnet wird?
// Schickt von Kamerapunkten in allen Räumen Strahlen aus und vergleicht den ersten Treffer mit sichtVon() aus welt/index.ts.
// Aufruf: node tools/haus-sicht.mjs [Strahlen je Punkt]
import { ladeHaus } from './haus-lade.mjs';
import { baum } from './haus-strahl.mjs';
import * as T from 'three';

const JE = +(process.argv[2] ?? 500), teile = [];
const { THREE, server, hol } = await ladeHaus({ beiForm: (b, geo, m, farbe, opt) => {
  const art = opt.art ?? b.standard; if (art === 'glas' ) return;
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); g.computeBoundingBox();
  if (g.boundingBox.getSize(new T.Vector3()).length() < 0.35) return; // Kleinkram ist kein Loch
  teile.push({ p: g.getAttribute('position').array, zone: b.zone.replace('innen-', ''), e: new Error() });
} });
// Die Scheibe des Oberlichts liegt nicht im Bauer. Sie ist nur von oben sichtbar.
const { OG2 } = await hol('/src/welt/masse.ts');
teile.push({ p: new Float32Array([-3.75, OG2 + 1.16, 17.85, -3.75, OG2 + 1.16, 31.15, 3.75, OG2 + 1.16, 31.15, -3.75, OG2 + 1.16, 17.85, 3.75, OG2 + 1.16, 31.15, 3.75, OG2 + 1.16, 17.85]), zone: 'dachhof', e: new Error() });
const ort = (e) => { server.ssrFixStacktrace(e); return e.stack.split('\n').slice(1).map((z) => /(\w+\.ts):(\d+)/.exec(z)).filter((z) => z && z[1] !== 'bauer.ts').slice(0, 2).map((z) => `${z[1]}:${z[2]}`).join('<'); };
const { sichtVon, raumBei } = await hol('/src/welt/index.ts');
// Von der Galerie aus steht der Treppenkopf an Stelle des 2. Stocks
const ganz = baum(teile.map((t) => t.zone === 'kopf' ? { ...t, p: new Float32Array(0) } : t)), unten = baum(teile.map((t) => /stock2|klasse2|klasse3|dachhof/.test(t.zone) ? { ...t, p: new Float32Array(0) } : t));
let strahl = ganz; const jeRaum = new Map();
const v = new THREE.Vector3(), funde = new Map(); let punkte = 0, zahl = 0;
const dirs = Array.from({ length: JE }, (_, i) => { const y = 1 - (2 * i + 1) / JE, r = Math.sqrt(1 - y * y), w = i * 2.39996; return [Math.cos(w) * r, y, Math.sin(w) * r]; });
for (const boden of [-1.1, 0.3, 4.3, 8.3]) for (const h of [0.9, 1.7, 2.6]) for (let x = -20.7; x < 21; x += 0.9) for (let z = 0.6; z < 82.5; z += 0.9) {
  const y = boden + h, raum = raumBei(x, y, z); if (raum === 'aussen') continue;
  if (boden < 0 && !(raum === 'atrium' && Math.abs(x) < 7 && z > 13 && z < 29)) continue;
  strahl = ganz; const u = strahl(x, y, z, 0, -1, 0, 9), o = strahl(x, y, z, 0, 1, 0, 9, true); if (o?.hinten) continue; if (!u || (raum !== 'dachhof' && !o) || Math.abs(u.t - h) > 0.12 || !new Set(sichtVon(raum, v.set(x, y, z))).has(teile[u.teil].zone) || (o && o.t < 0.15)) continue;
  if ([0, 1, 2, 3, 4, 5, 6, 7].some((k) => strahl(x, y, z, Math.cos(k * Math.PI / 4), 0, Math.sin(k * Math.PI / 4), 0.25, true))) continue; // so nahe kommt die Kamera keiner Wand
  punkte++; v.set(x, y, z); const an = new Set(sichtVon(raum, v)); jeRaum.set(raum, (jeRaum.get(raum) ?? 0) + JE);
  strahl = ganz; if (an.has('galerie') && !an.has('stock2')) { an.add('kopf'); strahl = unten; }
  for (const [dx, dy, dz] of dirs) {
    zahl++; let t = strahl(x, y, z, dx, dy, dz, 120);
    if (!t && (raum === 'dachhof' || dy > 0.02) && an.has('dachhof')) continue; // Himmel über dem Dachgarten
    const wo = t ? teile[t.teil].zone : 'nichts'; if (wo === 'nichts' ? an.has('aussen') : an.has(wo)) continue;
    const k = `${raum} → ${wo}${t ? ' ' + (teile[t.teil].ort ??= ort(teile[t.teil].e)) : ''}`, f = funde.get(k); if (f) { f.n++; } else funde.set(k, { n: 1, raum, p: [x, y, z], d: [dx, dy, dz], t: t?.t });
  }
}
console.log(punkte, 'Kamerapunkte,', zahl, 'Strahlen');
// Einzelne Strahlen durch zwei Türen hindurch auf einen fernen Splitter fallen im Spiel nicht auf. Erlaubt ist ein Strahl von 5000.
const schwer = (f) => f.n > jeRaum.get(f.raum) / 5000; let zuViel = 0;
for (const [k, f] of [...funde].sort((a, b) => b[1].n - a[1].n)) { if (schwer(f)) zuViel++; console.log(`${schwer(f) ? 'LÜCKE' : '     '} ${String(f.n).padStart(6)}×  ${k}   z. B. von ${f.p.map((q) => q.toFixed(1))} Richtung ${f.d.map((q) => q.toFixed(2))}, trifft ${f.p.map((q, i) => (q + f.d[i] * (f.t ?? 0)).toFixed(1))}`); }
console.log(zuViel ? `${zuViel} Lücken` : 'Keine Lücken');
await server.close(); process.exit(zuViel ? 1 : 0);
