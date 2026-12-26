// Geschnittene Hecken als durchgehender Körper: gewellte Seiten, runde Schultern, Laub an der Oberfläche, im Winter eine Schneedecke.
import * as THREE from 'three';
import type { Bauer, BauOpt } from './bauer';

const S = THREE.MathUtils.smoothstep;
const h3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const TAFEL = Float32Array.from({ length: 32768 }, (_, i) => h3(i & 31, (i >> 5) & 31, i >> 10));
/** Weiches Rauschen im Raum, -1 bis 1 (aus einer Tafel, wiederholt sich nach 32 Schritten) */
function rausch(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = THREE.MathUtils.lerp;
  const g = (a: number, b: number, c: number) => TAFEL[(a & 31) | ((b & 31) << 5) | ((c & 31) << 10)];
  const e = (k: number) => l(l(g(X, Y, Z + k), g(X + 1, Y, Z + k), u), l(g(X, Y + 1, Z + k), g(X + 1, Y + 1, Z + k), u), v);
  return l(e(0), e(1), w) * 2 - 1;
}
export interface HeckenOpt { /** Blätter je Quadratmeter Oberfläche */ laub: number; schritt: number; winter: boolean; gruen: number; schatten?: boolean }

/** Hecke von a nach e (x, z), Höhe h, Dicke t: fein für die Nähe, grob für die Ferne. Kollision macht der Aufrufer. */
export function heckenzug(b: Bauer, a: number[], e: number[], h: number, t: number, o: HeckenOpt) {
  if (o.schritt < 1) { zug(b, a, e, h, t, o, 'nah'); zug(b, a, e, h, t, { ...o, schritt: 1.6, laub: 0 }, 'fern'); } else zug(b, a, e, h, t, o, '');
}
function zug(b: Bauer, a: number[], e: number[], h: number, t: number, o: HeckenOpt, weite: '' | 'nah' | 'fern') {
  const grob = weite !== 'nah';
  const l = Math.hypot(e[0] - a[0], e[1] - a[1]); if (l < 0.2) return;
  const dx = (e[0] - a[0]) / l, dz = (e[1] - a[1]) / l, n = Math.max(2, Math.round(l / o.schritt)), R = Math.min(0.16, t * 0.3), m = new THREE.Matrix4();
  // Querschnitt: links unten hinauf, über die Schulter, rechts hinunter. [quer, hoch, nach außen quer, nach außen hoch]
  const P: number[][] = [];
  const hoehen = grob ? [0, 1] : [0, 0.33, 0.66, 1];
  for (const k of hoehen) P.push([-t / 2, k * (h - R), -1, 0]);
  P.push([-t / 2 + R * 0.3, h - R * 0.3, -0.7, 0.7], [-t / 2 + R, h, 0, 1], [0, h, 0, 1], [t / 2 - R, h, 0, 1], [t / 2 - R * 0.3, h - R * 0.3, 0.7, 0.7]);
  for (const k of [...hoehen].reverse()) P.push([t / 2, k * (h - R), 1, 0]);
  const K = P.length, welt = (u: number, q: number): [number, number] => [a[0] + dx * u - dz * q, a[1] + dz * u + dx * q];
  // Ein Punkt der Oberfläche, mit Wellen aus der Lage in der Welt: Benachbarte Stücke passen damit zusammen
  const punkt = (u: number, p: number[]) => {
    const [x0, z0] = welt(u, p[0]), y = p[1], w = 0.045 * rausch(x0 * 1.1, y * 1.6, z0 * 1.1) + 0.02 * rausch(x0 * 4.3, y * 4.3, z0 * 4.3), senk = p[3] > 0.5 ? 0.05 * rausch(x0 * 0.5, 7, z0 * 0.5) : 0, d = y < 0.02 ? -0.04 : w;
    const [x, z] = welt(u, p[0] + p[2] * d); return { x, y: y < 0.02 ? -0.06 : y + p[3] * d + senk, z, w };
  };
  const umfang = P.map(() => 0); for (let k = 1; k < K; k++) umfang[k] = umfang[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
  const uv: number[] = [], pos: number[] = [], ix: number[] = [], far: number[] = [], c = new THREE.Color(), basis = new THREE.Color(o.gruen), hell = new THREE.Color(o.gruen).multiplyScalar(1.5), dunkel = new THREE.Color(o.gruen).multiplyScalar(0.5);
  for (let i = 0; i <= n; i++) for (const [k, p] of P.entries()) { const q = punkt((i / n) * l, p); uv.push((i / n) * l + a[0], umfang[k] + a[1]); pos.push(q.x, q.y, q.z); c.copy(basis).lerp(q.w > 0 ? hell : dunkel, Math.min(1, Math.abs(q.w) * 16)).multiplyScalar(0.62 + 0.38 * S(q.y / h, 0, 0.5)); far.push(c.r, c.g, c.b); }
  for (let i = 0; i < n; i++) for (let k = 0; k < K - 1; k++) { const A = i * K + k, B = A + K; ix.push(A, A + 1, B, A + 1, B + 1, B); }
  // Stirnseiten: leicht gewölbte Fläche aus Querreihen, bis zum Boden geschlossen, mit denselben Wellen und Blättern wie die Seiten
  const stirn = (i: number, s: number, y: number): [number, number, number] => {
    const [x0, z0] = welt(i ? l : 0, (s - 0.5) * t), aus = Math.sin(Math.PI * s) * (0.05 + 0.04 * rausch(x0 * 3.1, y * 3.1, z0 * 3.1)) * (y > h - R ? (h - y) / R : 1), [x, z] = welt(i ? l + aus : -aus, 0); return [x - welt(i ? l : 0, 0)[0], y, z - welt(i ? l : 0, 0)[1]];
  };
  for (const i of [0, n]) {
    const Q = grob ? 2 : 6, reihen = (K - 1) >> 1, erste = pos.length / 3;
    for (let k = 0; k <= reihen; k++) for (let q = 0; q <= Q; q++) {
      const L = (i * K + k) * 3, M = (i * K + K - 1 - k) * 3, s = q / Q, y = pos[L + 1] + (pos[M + 1] - pos[L + 1]) * s, [ox, , oz] = stirn(i, s, Math.max(0, y));
      pos.push(pos[L] + (pos[M] - pos[L]) * s + ox, y, pos[L + 2] + (pos[M + 2] - pos[L + 2]) * s + oz); uv.push(s * t + a[0] + (i ? l : 0), y + a[1]);
      c.copy(basis).lerp(rausch(ox * 40 + s * 5, y * 4.3, i) > 0 ? hell : dunkel, 0.25).multiplyScalar(0.62 + 0.38 * S(y / h, 0, 0.5)); far.push(c.r, c.g, c.b);
    }
    for (let k = 0; k < reihen; k++) for (let q = 0; q < Q; q++) { const A = erste + k * (Q + 1) + q, B = A + Q + 1; if (i) ix.push(A, B, A + 1, A + 1, B, B + 1); else ix.push(A, A + 1, B, A + 1, B + 1, B); }
  }
  const g = netz(pos, ix), weg: BauOpt = { kollision: false, verlauf: false, stoff: 'laub', schatten: o.schatten };
  b.form(g, m, 0xffffff, { ...weg, farben: new Float32Array(far), uv }, weite);

  // Laub: kleine Blätter, die aus der Oberfläche stehen und den Umriss auflösen
  const flaeche = l * (2 * h + t), blaetter = Math.round(flaeche * o.laub), lp: number[] = [], li: number[] = [], lf: number[] = [], N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), saat = a[0] * 3.1 + a[1] * 1.7;
  const anStirn = Math.round(t * h * o.laub);
  for (let i = 0; i < blaetter + 2 * anStirn; i++) {
    const r = (k: number) => h3(i * 0.731 + k * 3.17, saat, k), u = r(1) * l, rand = o.laub < 100 && r(13) < 0.62, /* wenige Blätter: die meisten an die Schultern, wo sie den Umriss auflösen */ weit = rand ? (r(2) < 0.5 ? h - R * 0.9 + r(14) * R * 1.8 : h + t + R * 0.9 - r(14) * R * 1.8) : r(2) * (2 * h + t), p = weit < h ? [-t / 2, weit, -1, 0] : weit < h + t ? [weit - h - t / 2, h, 0, 1] : [t / 2, 2 * h + t - weit, 1, 0];
    if (i < blaetter && o.winter && (p[3] || p[1] > h - R * 1.15)) continue; // darüber liegt Schnee
    const kante = p[3] === 0 && p[1] > h - R ? R - Math.sqrt(Math.max(0, R * R - (p[1] - h + R) ** 2)) : 0;
    const ueber = p[3] ? Math.max(0, Math.abs(p[0]) - (t / 2 - R)) : 0, q = punkt(u, [p[0] - p[2] * kante, p[1] - (R - Math.sqrt(Math.max(0, R * R - ueber * ueber))), p[2], p[3]]); // der runden Schulter folgen
    N.set(-dz * p[2], p[3], dx * p[2]);
    if (i >= blaetter) { const e = (i - blaetter) % 2, s = 0.04 + 0.92 * r(1), y = r(2) * (h - (o.winter ? R * 1.1 : R * 0.4)), [ox, , oz] = stirn(e, s, y), [x, z] = welt(e ? l : 0, (s - 0.5) * t); q.x = x + ox; q.y = y; q.z = z + oz; N.set(e ? dx : -dx, 0, e ? dz : -dz); }
    N.add(A.set(r(3) - 0.5, r(4) * 0.7 - 0.1, r(5) - 0.5).multiplyScalar(1.3)).normalize();
    A.set(r(6) - 0.5, r(7) * 0.8, r(8) - 0.5).addScaledVector(N, -A.dot(N)).normalize(); B.crossVectors(N, A);
    const g0 = (0.017 + r(10) * 0.017) * (rand ? 1.15 : 1), br = g0 * (rand ? 0.42 : 0.55), ab = rand ? 0.006 + r(15) * r(15) * 0.034 : 0.012, x = q.x + N.x * ab, y = q.y + N.y * ab, z = q.z + N.z * ab, s = lp.length / 3;
    lp.push(x - A.x * g0, y - A.y * g0, z - A.z * g0, x + B.x * br, y + B.y * br, z + B.z * br, x + A.x * g0, y + A.y * g0, z + A.z * g0, x - B.x * br, y - B.y * br, z - B.z * br); li.push(s, s + 2, s + 1, s, s + 3, s + 2);
    c.copy(basis).multiplyScalar((0.7 + r(11) * 1.1) * (0.6 + 0.4 * S(q.y / h, 0, 0.5))); if (r(12) < (rand ? 0.03 : 0.12)) c.lerp(new THREE.Color(0x7a6a3a), 0.5); for (let k = 0; k < 4; k++) lf.push(c.r, c.g, c.b);
  }
  if (li.length) b.form(netz(lp, li), m, 0xffffff, { ...weg, stoff: 'glatt', schatten: false, farben: new Float32Array(lf) }, 'nah');
  if (!o.winter) return;

  // Schneedecke: liegt oben auf, mit ausgefranstem Rand und wechselnder Dicke, stellenweise abgerutscht
  const Q = grob ? [-1, -0.8, 0.8, 1] : [-1, -0.94, -0.6, 0, 0.6, 0.94, 1], sp: number[] = [], si: number[] = [], sn = Math.max(2, Math.round(l / (grob ? o.schritt : Math.min(o.schritt, 0.4))));
  for (let i = 0; i <= sn; i++) {
    const u = (i / sn) * l, [wx, wz] = welt(u, 0), ende = Math.min(1, Math.min(u, l - u) / 0.12);
    const dick = (0.035 + 0.05 * S(rausch(wx * 0.8, 3, wz * 0.8), -0.7, 0.6)) * (0.3 + 0.7 * ende);
    for (const q of Q) {
      const rand = t / 2 - 0.005 + 0.035 * rausch(wx * 2.7 + (q < 0 ? 40 : 0), 5, wz * 2.7), s0 = q * rand, unten = Math.abs(q) === 1, k = punkt(u, [s0, h, 0, 1]), schulter = Math.max(0, Math.abs(s0) - (t / 2 - R)), [x, z] = welt(u + (i === 0 ? 0.02 : i === sn ? -0.02 : 0), s0);
      sp.push(x, k.y - schulter * schulter * 3.6 + (unten ? -0.045 : dick * (Math.abs(q) > 0.9 ? 0.6 : 1)), z);
    }
  }
  for (let i = 0; i < sn; i++) for (let k = 0; k < Q.length - 1; k++) { const A0 = i * Q.length + k, B0 = A0 + Q.length; si.push(A0, A0 + 1, B0, A0 + 1, B0 + 1, B0); }
  b.form(netz(sp, si), m, 0xf1f4f7, { ...weg, stoff: 'schnee', schatten: false }, weite);
}
/** Netz mit weichen Normalen; dreht die Dreiecke nach außen */
function netz(pos: number[], ix: number[]) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
