// Gemüse und Blumen des Schulgartens aus gebogenen Blattflächen, je Jahreszeit in einem anderen Zustand.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pseudoZufall, type Bauer, type BauOpt } from './bauer';
import type { Jahreszeit } from './jahr';
import { blumen, reisig } from './schmuck';

const o: BauOpt = { kollision: false, verlauf: false, schatten: false }, wirft: BauOpt = { kollision: false, verlauf: false };

/**
 * Ein Blatt, das am Ursprung beginnt und nach +z wächst: Breite, Länge, Steigung am Ansatz und Krümmung (negativ = hängt über), Falte = hochgezogene Ränder.
 * Beide Seiten sind sichtbar und tragen dieselbe, nach oben gemittelte Richtung: Blätter lassen Licht durch, die Unterseite wird sonst schwarz.
 */
function blatt(b: number, l: number, steig: number, krumm: number, falte = 0.25, n = 3, bauch = 0.55): THREE.BufferGeometry {
  const p: number[] = [], ix: number[] = []; let y = 0, z = 0, w = steig;
  for (let i = 0; i <= n; i++) {
    const t = i / n, br = i === n ? 0 : (b / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, Math.log(0.5) / Math.log(bauch)) * 0.92 + 0.08)), 0.75), q = Math.cos(w), h = Math.sin(w);
    for (const s of [-1, 0, 1]) p.push(s * br, y + Math.abs(s) * br * falte * q, z - Math.abs(s) * br * falte * h);
    y += (h * l) / n; z += (q * l) / n; w += krumm / n;
    if (i < n) for (const s of [0, 1]) { const a = i * 3 + s, c = a + 3; ix.push(a, c, a + 1); if (i < n - 1) ix.push(a + 1, c, c + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const k = g.getAttribute('normal'), v = new THREE.Vector3(); for (let i = 0; i < k.count; i++) { v.fromBufferAttribute(k, i); if (v.y < 0) v.negate(); v.y += 0.4; v.normalize(); k.setXYZ(i, v.x, v.y, v.z); }
  const m = p.length / 3, alle = [...ix]; for (let i = 0; i < ix.length; i += 3) alle.push(ix[i] + m, ix[i + 2] + m, ix[i + 1] + m);
  const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...p], 3)); d.setAttribute('normal', new THREE.Float32BufferAttribute([...k.array, ...k.array], 3)); d.setIndex(alle); return d;
}
const setze = (g: THREE.BufferGeometry, x: number, y: number, z: number, dreh: number, kipp = 0, m = 1) => g.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(kipp, dreh, 0, 'YXZ')), new THREE.Vector3(m, m, m)));
const ohneUv = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); return g; };
type Teil = [THREE.BufferGeometry, number]; // Netz und Farbe

/** Blattrosette: Ringe von außen nach innen, jeder steiler als der vorige */
function rosette(r: () => number, ringe: [anzahl: number, breite: number, laenge: number, steig: number, krumm: number, farbe: number][], start = 0.02): Teil[] {
  return ringe.map(([n, b, l, s, k, f], j) => [mergeGeometries(Array.from({ length: n }, (_, i) => { const w = ((i + j * 0.5) / n) * Math.PI * 2 + r() * 0.35, q = 0.9 + r() * 0.2; return setze(blatt(b * q, l * q, s + (r() - 0.5) * 0.2, k, 0.3, 4, 0.66), Math.sin(w) * start, 0, Math.cos(w) * start, w); }))!, f]);
}
/** Kohlkopf (hell oder rot) mit abstehenden Umblättern; jung ist nur die Rosette da */
function kohl(r: () => number, rot: boolean, jung: boolean): Teil[] {
  const [A, M, K] = rot ? [0x5a6470, 0x68516a, 0x74506c] : [0x66866a, 0x86a274, 0xa3b880];
  if (jung) return rosette(r, [[5, 0.10, 0.15, 0.35, -0.5, A], [4, 0.07, 0.10, 0.9, -0.4, M]]);
  const rippen = mergeGeometries(Array.from({ length: 9 }, (_, i) => { const w = (i / 9) * Math.PI * 2 + 0.2; return setze(blatt(0.016, 0.2, 0.42, -0.3, 0, 2, 0.3), Math.sin(w) * 0.05, 0.012, Math.cos(w) * 0.05, w); }))!;
  const kopf = ohneUv(new THREE.SphereGeometry(0.105, 12, 8).scale(1, 0.88, 1).translate(0, 0.115, 0));
  return [...rosette(r, [[7, 0.21, 0.25, 0.30, -0.35, A], [6, 0.19, 0.21, 0.75, 0.15, M], [5, 0.17, 0.215, 1.0, 1.5, K]], 0.035), [kopf, K], [rippen, rot ? 0x9a7f98 : 0xc3cfae]];
}
/** Frucht einer Erdbeere: oben rund, nach unten schmal */
const beere = () => { const g = new THREE.SphereGeometry(0.015, 8, 6), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = p.getY(i) / 0.015, q = k < 0 ? 1 + k * 0.45 : 1; p.setXYZ(i, p.getX(i) * q, p.getY(i) * 1.25, p.getZ(i) * q); } g.computeVertexNormals(); return g; };
/** Erdbeerstaude: dreiteilige Blätter auf dünnen Stielen */
function erdbeere(r: () => number, zeit: Jahreszeit): Teil[] {
  const F = zeit === 'herbst' ? [0x4a6a34, 0x3f5c30, 0x84503a] : zeit === 'fruehling' ? [0x6fa04a, 0x5f9444, 0x7dab54] : [0x3a642b, 0x315728, 0x446f33], je: THREE.BufferGeometry[][] = [[], [], []], stiele: THREE.BufferGeometry[] = [], n = zeit === 'fruehling' ? 9 : 15;
  const teil = blatt(0.056, 0.066, 0.3, -0.8, 0.35, 3, 0.62);
  for (let i = 0; i < n; i++) {
    const w = i * 2.4 + r(), weit = 0.05 + 0.13 * Math.sqrt((i + 0.5) / n), h = 0.15 - weit * 0.42 + r() * 0.03, x = Math.sin(w) * weit, z = Math.cos(w) * weit;
    for (const d of [-1.25, 0, 1.25]) je[i % 3].push(setze(teil, x, h, z, w + d, (r() - 0.4) * 0.5, 0.75 + r() * 0.45));
    stiele.push(setze(blatt(0.012, Math.hypot(weit, h), Math.atan2(h, weit), 0, 0, 1), 0, 0, 0, w));
  }
  const aus: Teil[] = je.map((g, i) => [mergeGeometries(g)!, F[i]]); aus.push([mergeGeometries(stiele)!, zeit === 'herbst' ? 0x8a6a3e : 0x6f9048]);
  if (zeit === 'sommer') aus.push([mergeGeometries(Array.from({ length: 5 }, (_, i) => { const w = i * 1.3 + r(); return ohneUv(beere().rotateX(-0.5).rotateY(w).translate(Math.sin(w) * 0.19, 0.03 + r() * 0.02, Math.cos(w) * 0.19)); }))!, 0xb8322a]);
  if (zeit === 'fruehling') aus.push([mergeGeometries(Array.from({ length: 15 }, (_, i) => { const k = Math.floor(i / 5), w = k * 2.1 + 0.6; return setze(blatt(0.02, 0.018, 0.2, 0, 0, 1), Math.sin(w) * 0.11, 0.17, Math.cos(w) * 0.11, i * 1.257); }))!, 0xf4f1e6]);
  return aus;
}
/** Paradeiserstock: gefiederte, hängende Blätter rund um den Trieb, dazwischen Früchte. h = Höhe */
function paradeiser(r: () => number, zeit: Jahreszeit, h: number): Teil[] {
  const F = zeit === 'herbst' ? [0x7f7f3c, 0x9a8440, 0x66743a] : [0x4c7a3c, 0x3f6b36, 0x5d8a45], je: THREE.BufferGeometry[][] = [[], [], []], reif: THREE.BufferGeometry[] = [], roh: THREE.BufferGeometry[] = [], n = Math.round(h * (zeit === 'herbst' ? 9 : 13)) + 2, teil = blatt(0.062, 0.11, 0, -0.6, 0.3, 2);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.6) / n, w = i * 2.4 + r() * 0.5, l = (0.24 - t * 0.09) * Math.min(1, h * 1.6 + 0.2), y = h * (0.12 + t * 0.84);
    const wedel: THREE.BufferGeometry[] = [setze(blatt(0.012, l, 0.35, -1.1, 0, 2), 0, 0, 0, 0)];
    for (let k = 0; k < 5; k++) { const q = k === 4 ? 1 : 0.45 + Math.floor(k / 2) * 0.32, s = k === 4 ? 0 : k % 2 ? 1 : -1; wedel.push(setze(teil, 0, l * (0.30 * q - 0.42 * q * q), l * 0.93 * q, s * 1.0, 0.35 + q * 0.4, (0.75 + r() * 0.35) * Math.min(1, h + 0.25))); }
    je[i % 3].push(setze(mergeGeometries(wedel)!, 0, y, 0, w));
  }
  if (h > 0.6) for (let i = 0; i < (zeit === 'herbst' ? 5 : 9); i++) { const g = Math.floor(i / 3), w = g * 2.2 + 0.7 + (i % 3) * 0.35; (g < 2 ? reif : roh).push(ohneUv(new THREE.IcosahedronGeometry(0.028 + r() * 0.008, 1).scale(1, 0.88, 1).translate(Math.sin(w) * 0.075, h * (0.24 + g * 0.24) - (i % 3) * 0.045, Math.cos(w) * 0.075))); }
  const aus: Teil[] = je.filter((g) => g.length).map((g, i) => [mergeGeometries(g)!, F[i]]);
  if (reif.length) aus.push([mergeGeometries(reif)!, 0xb83a26]); if (roh.length) aus.push([mergeGeometries(roh)!, zeit === 'herbst' ? 0xc07a35 : 0x8f9c4a]); return aus;
}
/** Tulpen: zwei breite Blätter, Stiel, geschlossener Kelch */
function tulpe(r: () => number, farbe: number): Teil[] {
  const h = 0.26 + r() * 0.08; return [
    [mergeGeometries([setze(blatt(0.055, 0.24, 1.25, -0.6, 0.5, 3, 0.4), 0, 0, 0, r() * 6), setze(blatt(0.05, 0.2, 1.15, -0.7, 0.5, 3, 0.4), 0, 0, 0, r() * 6), setze(blatt(0.012, h, 1.57, 0, 0, 1), 0, 0, 0, 0), setze(blatt(0.012, h, 1.57, 0, 0, 1), 0, 0, 0, 1.57)])!, 0x5f8a4c],
    [mergeGeometries(Array.from({ length: 6 }, (_, i) => setze(blatt(0.042, 0.062, 0.75, 1.3, 0.35, 3, 0.5), 0, h - 0.004, 0, i * 1.047)))!, farbe]];
}

/** Reiht eine Pflanze ein. Jede Sorte wird nur in wenigen Spielarten gerechnet und dann gedreht und verschieden groß gesetzt. */
const pflanze = (b: Bauer, teile: Teil[], x: number, y: number, z: number, w: number, m: number) => { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w), new THREE.Vector3(m, m, m)); for (const [g, f] of teile) b.form(g, M, f, wirft, 'nah'); };
const arten = new Map<string, Teil[][]>();
const vorrat = (name: string, f: (r: () => number) => Teil[], n = 3) => { let l = arten.get(name); if (!l) { const r = pseudoZufall(name.length * 131 + name.charCodeAt(0)); arten.set(name, (l = Array.from({ length: n }, () => f(r)))); } return l; };

/** Bepflanzung eines Hochbeets, 3,2 x 1,2 m. art: 0 Erdbeeren, 1 Kohl, 2 Paradeiser, 3 Blumen */
export function bepflanze(b: Bauer, x: number, y: number, z: number, art: number, zeit: Jahreszeit, saat: number) {
  const r = pseudoZufall(saat * 71 + 3), stab = (px: number, pz: number) => b.stab([px, y, pz], [px + (r() - 0.5) * 0.05, y + 1.12, pz + (r() - 0.5) * 0.05], 0.022, 0xb09468, { ...o, stoff: 'holz', seiten: 5 });
  if (zeit === 'winter') { // abgeräumt und mit Reisig gegen den Frost gedeckt, die Stöcke der Paradeiser bleiben stehen
    if (art !== 2) reisig(b, x, y + 0.045, z, 2.9, 1.05, 48, saat + 60); else for (let i = 0; i < 5; i++) for (const s of [-0.3, 0.3]) if (r() > 0.25) stab(x - 1.3 + i * 0.65, z + s);
    return;
  }
  const reihe = (n: number, reihen: number, f: (px: number, pz: number, i: number) => void) => { for (let i = 0; i < n; i++) for (let k = 0; k < reihen; k++) f(x - 1.4 + ((i + 0.5 + (k % 2) * 0.24 - 0.12) * 2.8) / n + (r() - 0.5) * 0.05, z + (k - (reihen - 1) / 2) * (0.92 / reihen) + (r() - 0.5) * 0.05, i + k); };
  if (art === 0) { const l = vorrat('erdbeere', (q) => erdbeere(q, zeit)); reihe(8, 3, (px, pz, i) => pflanze(b, l[i % 3], px, y, pz, r() * 6.28, 0.9 + r() * 0.3)); }
  if (art === 1) { const jung = zeit === 'fruehling', l = vorrat('kohl', (q) => kohl(q, false, jung), 2), m = vorrat('rotkraut', (q) => kohl(q, true, jung), 2); reihe(7, 2, (px, pz, i) => pflanze(b, (Math.floor((px - x + 1.4) / 0.4) % 2 ? l : m)[i % 2], px, y, pz, r() * 6.28, (zeit === 'herbst' ? 1.02 : 0.88) + r() * 0.16)); }
  if (art === 2) { const l = vorrat('paradeiser', (q) => paradeiser(q, zeit, zeit === 'fruehling' ? 0.3 : 1.02)); reihe(5, 2, (px, pz, i) => { stab(px, pz); pflanze(b, l[i % 3], px + 0.02, y, pz, r() * 6.28, 0.9 + r() * 0.15); }); }
  if (art === 3) {
    if (zeit === 'fruehling') { const T = [0xc4433c, 0xe0b440, 0xe8e2d4, 0xa8567c], l = T.map((f, i) => vorrat('tulpe' + 'x'.repeat(i), (q) => tulpe(q, f), 2)); for (let i = 0; i < 46; i++) { const px = x + (r() - 0.5) * 2.9; pflanze(b, l[Math.floor(((px - x + 1.5) / 3) * 3.99)][i % 2], px, y, z + (r() - 0.5) * 0.95, r() * 6.28, 0.85 + r() * 0.35); } }
    else blumen(b, x, y, z, 2.9, 0.95, 62, false, saat + 20, zeit === 'herbst' ? [0xb8642f, 0xd0a03a, 0x8c4a6a, 0xa8482f, 0xd8c9a0] : undefined);
  }
}
/** Topfpflanze im Glashaus: Jungpflanzen, dann Paradeiser, im Winter Salat */
export function topfpflanze(b: Bauer, x: number, y: number, z: number, zeit: Jahreszeit, i: number) {
  const w = i * 2.1;
  if (zeit === 'winter' || i % 3 === 1) pflanze(b, vorrat('salat', (r) => rosette(r, [[7, 0.13, 0.17, 0.45, -0.5, 0x6f9a4c], [6, 0.11, 0.13, 0.85, -0.1, 0x86ac58], [4, 0.08, 0.10, 1.2, 0.3, 0x9dbb6a]]))[i % 3], x, y, z, w, 1.05);
  else pflanze(b, vorrat('topf', (r) => paradeiser(r, zeit, zeit === 'fruehling' ? 0.34 : 0.72))[i % 3], x, y, z, w, 1);
}
/** Einfache Staude für Beete, die man nur von Weitem sieht */
export function staude(b: Bauer, x: number, y: number, z: number, m: number, farbe: number, w: number) {
  pflanze(b, vorrat('staude', () => [[mergeGeometries(Array.from({ length: 6 }, (_, i) => setze(blatt(0.55, 1, i % 2 ? 1.1 : 0.6, -0.8, 0.3, 1), 0, 0, 0, i * 1.047)))!, 0]], 1)[0].map(([g]) => [g, farbe] as Teil), x, y, z, w, m);
}
