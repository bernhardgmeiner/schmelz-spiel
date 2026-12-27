// Weitere Frisuren aus den gelieferten Haarnetzen: kürzer, voller, mit Dutt. Einmal je Körper gerechnet.
import * as THREE from 'three';
import type { Leib } from './winterkleid';

type Paar = [THREE.BufferGeometry, THREE.BufferGeometry];
const S = THREE.MathUtils.smoothstep, mische = THREE.MathUtils.lerp;
/** Frisur → Haarnetz, aus dem sie entsteht */
export const VORLAGE: Record<string, string> = { halblang: 'long01', afro: 'afro01', knoten: 'ponytail01', doppel: 'ponytail01', bob: 'bob01', scheitel: 'short03' };

function verschiebe(g: THREE.BufferGeometry, l: Leib, f: (v: THREE.Vector3) => void) {
  const p = g.getAttribute('position'), n = new Float32Array(p.count * 3), v = new THREE.Vector3(), zu = l.raum.clone().invert(), aus = g.clone(); aus.userData = {};
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(l.raum); f(v); v.applyMatrix4(zu).toArray(n, i * 3); }
  aus.setAttribute('position', new THREE.BufferAttribute(n, 3)); return aus;
}
/** Dutt: eine Kugel aus Strähnen, Bildstelle und Gewichte wie beim Kern des Pferdeschwanzes */
function dutt(g: THREE.BufferGeometry, l: Leib, orte: [number, number, number, number][], fern: boolean) {
  const p = g.getAttribute('position'), N = fern ? 8 : 18, R = fern ? 5 : 12, v = new THREE.Vector3(), zu = l.raum.clone().invert(), nz = new THREE.Matrix3().getNormalMatrix(zu), pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], kopf = l.namen.indexOf('Head');
  for (const [ox, oy, oz, r] of orte) { const start = pos.length / 3; for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) {
    const a = (j / R) * Math.PI, w = (i / N) * Math.PI * 2, x = Math.sin(a) * Math.cos(w), y = Math.cos(a), z = Math.sin(a) * Math.sin(w), q = r * (1 + 0.07 * Math.sin(w * 3 + a * 5) + 0.04 * Math.sin(w * 7 - a * 9));
    v.set(ox + x * q, oy + y * q * 0.88, oz + z * q).applyMatrix4(zu); pos.push(v.x, v.y, v.z); v.set(x, y, z).applyMatrix3(nz).normalize(); nor.push(v.x, v.y, v.z); uv.push(0.541 + 0.015 * Math.abs((((i / N) * 4 + j / R) % 1) * 2 - 1), 0.85 + 0.09 * Math.abs((((i / N) * 2 + (j / R) * 1.5) % 2) - 1));
    if (i && j) { const k = start + j * (N + 1) + i, o = k - N - 1; ix.push(o - 1, o, k, o - 1, k, k - 1); }
  } }
  const n0 = p.count, n1 = pos.length / 3, aus = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const s = a.itemSize, w = name === 'skinIndex' ? new Uint8Array((n0 + n1) * s) : new Float32Array((n0 + n1) * s); for (let i = 0; i < n0; i++) for (let c = 0; c < s; c++) w[i * s + c] = a.getComponent(i, c);
    for (let i = 0; i < n1; i++) for (let c = 0; c < s; c++) w[(n0 + i) * s + c] = name === 'position' ? pos[i * 3 + c] : name === 'normal' ? nor[i * 3 + c] : name === 'uv' ? uv[i * 2 + c] : name === 'skinIndex' ? (c ? 0 : kopf) : name === 'skinWeight' ? (c ? 0 : 1) : 0;
    aus.setAttribute(name, new THREE.BufferAttribute(w, s));
  }
  aus.setIndex([...Array.from(g.index!.array), ...ix.map((i) => i + n0)]); return aus;
}
/** Dreiecke weglassen, deren Punkte alle im Bereich liegen */
function ohne(g: THREE.BufferGeometry, l: Leib, weg: (v: THREE.Vector3) => boolean) {
  const p = g.getAttribute('position'), v = new THREE.Vector3(), w = new Uint8Array(p.count), ix = g.index!, neu: number[] = []; for (let i = 0; i < p.count; i++) w[i] = +weg(v.fromBufferAttribute(p, i).applyMatrix4(l.raum));
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(w[a] || w[b] || w[c])) neu.push(a, b, c); }
  const aus = g.clone(); aus.userData = {}; aus.setIndex(neu); return aus;
}
export function frisiere(name: string, h: Paar, l: Leib): Paar {
  const A = l.auge, s = l.schaedel, mz = (s.vorn + s.hinten) / 2;
  const je = (f: (g: THREE.BufferGeometry, fern: boolean) => THREE.BufferGeometry): Paar => [f(h[0], false), f(h[1], true)];
  // Stirnfransen, die über ein Auge hingen, enden an der Braue
  if (name === 'bob' || name === 'scheitel') return je((g) => verschiebe(g, l, (v) => { const vorn = S(v.z, s.vorn - 0.055, s.vorn - 0.02) * (1 - S(Math.abs(v.x), 0.05, 0.068)), y0 = A + 0.034; if (v.y < y0 && vorn > 0) v.y = mische(v.y, y0 - (y0 - v.y) * 0.06, vorn); }));
  if (name === 'halblang') return je((g) => verschiebe(g, l, (v) => { const y0 = A - 0.06; if (v.y < y0) { v.y = y0 - 0.1 * (1 - Math.exp(-(y0 - v.y) / 0.12)); } }));
  if (name === 'afro') return je((g) => verschiebe(g, l, (v) => { const hoch = S(v.y, A - 0.02, A + 0.07), vorn = S(v.z, s.vorn - 0.05, s.vorn), f = 1 + 0.26 * hoch * (1 - 0.75 * vorn); v.x *= f; v.z = mz + (v.z - mz) * f; v.y = A + 0.03 + (v.y - A - 0.03) * (1 + 0.24 * hoch); }));
  if (name === 'knoten' || name === 'doppel') return je((g, fern) => {
    const kahl = ohne(g, l, (v) => v.z < s.hinten - 0.022 || (v.z < s.hinten + 0.02 && v.y < A - 0.09));
    return dutt(kahl, l, name === 'knoten' ? [[0, A + 0.066, s.hinten - 0.012, 0.043]] : [-1, 1].map((x) => [x * 0.052, s.oben + 0.004, mz - 0.025, 0.033] as [number, number, number, number]), fern);
  });
  return h;
}
