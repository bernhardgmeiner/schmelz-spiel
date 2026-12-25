// Macht aus den Pflanzen-Scans von Poly Haven (CC0) kleine Netze mit Farbe in den Eckpunkten: public/modelle/pflanzen.bin
// Aufruf: node werkzeuge/scans/pflanzen.mjs <Ordner mit potted_plant_01, _02, _04> <ffmpeg>
// Aufbau: Länge des Kopfs (u32), Kopf als JSON, dann je Pflanze Ort (i16 x3), Richtung (i8 x3), Farbe (u8 x3, sRGB), Dreiecke (u16)
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const [Q, FF] = process.argv.slice(2);
// Zieldreiecke je Teil (Name endet auf ...)
const ARTEN = [['potted_plant_01', { stem: 420, pebbles: 200, pot: 520, leaves: 3200 }], ['potted_plant_02', { pot: 520, leaves: 1900, dirt: 160 }], ['potted_plant_04', { ground: 160, dirt: 60, plant: 760, pot: 420 }]];
const kopf = [], teile = [];
/** Gezackte Blattränder bremsen das Vereinfachen: Dann Ecken in ein Raster fassen, dessen Weite zur Zielzahl passt */
function raster(l, pos, soll) {
  let a = 0.001, e = 0.2, best = l;
  for (let k = 0; k < 14; k++) {
    const w = Math.sqrt(a * e), zelle = new Map(), aus = [], wer = (i) => { const q = [0, 1, 2].map((c) => Math.floor(pos[i * 3 + c] / w)).join(); if (!zelle.has(q)) zelle.set(q, i); return zelle.get(q); }, schon = new Set();
    for (let q = 0; q < l.length; q += 3) { const [x, y, z] = [wer(l[q]), wer(l[q + 1]), wer(l[q + 2])]; if (x === y || y === z || x === z) continue; const s = [x, y, z].sort().join(); if (schon.has(s)) continue; schon.add(s); aus.push(x, y, z); }
    if (aus.length / 3 > soll) a = w; else { e = w; if (aus.length) best = aus; }
  }
  return best;
}
for (const [name, ziel] of ARTEN) {
  const j = JSON.parse(readFileSync(`${Q}/${name}/${name}.gltf`)), bin = readFileSync(`${Q}/${name}/${j.buffers[0].uri}`), bilder = new Map();
  const lies = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * T.BYTES_PER_ELEMENT)); };
  const bild = (m) => { const uri = j.images[j.textures[j.materials[m].pbrMetallicRoughness.baseColorTexture.index].source].uri; if (!bilder.has(uri)) bilder.set(uri, spawnSync(FF, ['-v', 'error', '-i', `${Q}/${name}/${uri}`, '-vf', 'scale=256:256:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e8 }).stdout); return bilder.get(uri); };
  const P = [], N = [], C = [], I = [];
  for (const k of j.nodes) {
    if (k.mesh === undefined) continue; const teil = k.name.split('_').pop(), t = k.translation ?? [0, 0, 0], soll = ziel[teil];
    for (const p of j.meshes[k.mesh].primitives) {
      const pos = lies(p.attributes.POSITION), nor = lies(p.attributes.NORMAL), uv = lies(p.attributes.TEXCOORD_0), ix = Uint32Array.from(lies(p.indices)), img = bild(p.material);
      // Ecken nur nach dem Ort verschweißen, sonst halten Nähte der Textur das Vereinfachen auf
      const nr = new Map(), auf = new Uint32Array(pos.length / 3); for (let i = 0; i < auf.length; i++) { const q = [0, 1, 2].map((c) => Math.round(pos[i * 3 + c] * 1e5)).join(); if (!nr.has(q)) nr.set(q, i); auf[i] = nr.get(q); }
      // Jedes zusammenhängende Stück (Blatt, Kiesel) für sich vereinfachen, mit einem Anteil nach seiner Größe
      const ein = ix.map((i) => auf[i]), wurzel = new Uint32Array(auf.length).map((_, i) => i), finde = (i) => { while (wurzel[i] !== i) i = wurzel[i] = wurzel[wurzel[i]]; return i; };
      for (let q = 0; q < ein.length; q += 3) { const w = finde(ein[q]); wurzel[finde(ein[q + 1])] = w; wurzel[finde(ein[q + 2])] = w; }
      const stuecke = new Map(); for (let q = 0; q < ein.length; q += 3) { const w = finde(ein[q]); if (!stuecke.has(w)) stuecke.set(w, []); stuecke.get(w).push(ein[q], ein[q + 1], ein[q + 2]); }
      const flaeche = (l) => { let f = 0; for (let q = 0; q < l.length; q += 3) { const [a, b, c] = [l[q], l[q + 1], l[q + 2]], d = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), e = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]); f += Math.hypot(d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]) / 2; } return f; };
      const streu = stuecke.size > 200, L0 = (streu ? [[...ein]] : [...stuecke.values()]).map((l) => [l, flaeche(l)]).sort((x, y) => y[1] - x[1]), ganz = L0.reduce((x, y) => x + y[1], 0), aus = []; let weg = 0;
      for (const [l, f] of L0) { if (f / ganz < 0.0006) { weg++; continue; } const soll1 = Math.max(6, Math.round(soll * f / ganz)); let [r] = streu ? [l] : S.simplify(Uint32Array.from(l), pos, 3, soll1 * 3, 0.6); if (r.length > soll1 * 4) r = raster(r, pos, soll1); for (const i of r) aus.push(i); }
      const neu = new Map(), laub = teil === 'leaves' || teil === 'plant';
      for (const i of aus) {
        if (!neu.has(i)) { neu.set(i, P.length / 3); for (let c = 0; c < 3; c++) { P.push(pos[i * 3 + c] + t[c]); N.push(nor[i * 3 + c]); } const u = ((uv[i * 2] % 1) + 1) % 1, v = ((uv[i * 2 + 1] % 1) + 1) % 1, o = (Math.min(255, Math.floor(v * 256)) * 256 + Math.min(255, Math.floor(u * 256))) * 3; const f = [img[o], img[o + 1], img[o + 2]], grau = (f[0] + f[1] + f[2]) / 3; C.push(...f.map((w) => (teil === 'pot' && name !== 'potted_plant_04' ? Math.min(255, (grau + (w - grau) * 0.55) * 1.12) : w))); }
        I.push(neu.get(i));
      }
      // Blätter von beiden Seiten sichtbar: Rückseite als eigene Fläche
      if (laub && name !== 'potted_plant_04') { const e = new Map(), L = aus.length, von = I.length - L; for (let q = von; q < von + L; q += 3) for (const w of [0, 2, 1]) { const a = I[q + w]; if (!e.has(a)) { e.set(a, P.length / 3); for (let c = 0; c < 3; c++) { P.push(P[a * 3 + c]); N.push(-N[a * 3 + c]); C.push(C[a * 3 + c]); } } I.push(e.get(a)); } }
      console.log(name, teil, ix.length / 3, '→', aus.length / 3, 'Stücke', L0.length, 'weg', weg);
    }
  }
  const n = P.length / 3, h = Math.max(...P.filter((_, i) => i % 3 === 1)); let m = 0; for (const v of P) m = Math.max(m, Math.abs(v)); if (n > 65535) throw 'zu groß';
  kopf.push({ name, ecken: n, dreiecke: I.length / 3, mass: m, hoehe: +h.toFixed(3) });
  const roh = [Buffer.from(Int16Array.from(P, (v) => Math.round(v / m * 32767)).buffer), Buffer.from(Int8Array.from(N, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)).buffer), Buffer.from(Uint8Array.from(C).buffer), Buffer.from(Uint16Array.from(I).buffer)];
  for (const r of roh) teile.push(r, Buffer.alloc((4 - r.length % 4) % 4));
}
let k = Buffer.from(JSON.stringify(kopf)); k = Buffer.concat([k, Buffer.alloc((4 - k.length % 4) % 4, 32)]); const l = Buffer.alloc(4); l.writeUInt32LE(k.length);
writeFileSync('public/modelle/pflanzen.bin', Buffer.concat([l, k, ...teile])); console.log(kopf);
