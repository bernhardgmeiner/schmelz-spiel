// Geräte und Kleinkram in den Räumen: Gebäck, Kaffeemaschine, Kassa, Kopierer, Wuzzler, Schlagzeug, Skelett. Gebaut wie in dinge.ts.

import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Bauer, BauOpt } from './bauer';
import { Ding, setze, type P } from './dinge';

type Fertig = ReturnType<Ding['fertig']>;
const lager = new Map<string, Fertig>(), einmal = (k: string, f: () => Ding) => { let r = lager.get(k); if (!r) lager.set(k, (r = f().fertig())); return r; };
const DEKO: BauOpt = { kollision: false };
const SCHWARZ = 0x1c1e21, CHROM = 0xa3aaae, DUNKEL = 0x34383d;
/** Abgerundeter Quader, Bezugspunkt unten in der Mitte */
const kasten = (b: number, h: number, t: number, r = 0.012) => { const s = new THREE.Shape(), e = Math.min(r, b / 2.1, t / 2.1), x = b / 2 - e, z = t / 2 - e, R = Math.max(0.004, Math.min(b, t) * 0.06); s.moveTo(-x + R, -z); s.lineTo(x - R, -z); s.quadraticCurveTo(x, -z, x, -z + R); s.lineTo(x, z - R); s.quadraticCurveTo(x, z, x - R, z); s.lineTo(-x + R, z); s.quadraticCurveTo(-x, z, -x, z - R); s.lineTo(-x, -z + R); s.quadraticCurveTo(-x, -z, -x + R, -z); return new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, h - 2 * e), bevelSize: e, bevelThickness: e, bevelSegments: 2, curveSegments: 4 }).rotateX(Math.PI / 2).translate(0, h - e, 0); };

/** Schlauch mit wechselnder Dicke, für Gebäck und Knochen. r(t) = Halbmesser, t von 0 bis 1 */
function schlauch(linie: THREE.Curve<THREE.Vector3>, r: (t: number, w: number) => number, n: number, m: number, flach = 1) {
  const f = linie.computeFrenetFrames(n), p: number[] = [], ix: number[] = [], o = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const t = i / n; linie.getPointAt(t, o); for (let k = 0; k <= m; k++) { const w = (k / m) * Math.PI * 2, a = r(t, w), c = Math.cos(w) * a, s = Math.sin(w) * a * flach, N = f.normals[i], B = f.binormals[i]; p.push(o.x + N.x * c + B.x * s, o.y + N.y * c + B.y * s, o.z + N.z * c + B.z * s); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k; ix.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const mische = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1));

/** Kipferl: gerollter Teig in Halbmondform, die Wicklungen stufen sich, oben dunkler gebacken */
const kipferl = () => einmal('kipferl', () => {
  const bogen = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const w = -0.12 + (i / 12) * 3.38; return new THREE.Vector3(Math.cos(w) * 0.056, 0.02, 0.022 - Math.sin(w) * 0.06); }));
  const g = schlauch(bogen, (t, w) => { const e = Math.abs(t - 0.5) * 2, s = (e * 4.2) % 1; return (0.0235 * Math.pow(1 - Math.pow(e, 1.7), 0.7) + 0.0002) * (1 + 0.13 * (1 - s) * (1 - e * 0.5)) * (1 + 0.02 * Math.sin(w * 3 + t * 9)); }, 44, 14, 0.88);
  return new Ding().teil(g, (x, y) => mische(0xd9a45c, 0xa8652a, (y - 0.012) / 0.04 + 0.15 * Math.sin(x * 160)), [0, 0, 0]);
});
const semmel = () => einmal('semmel', () => { const g = new THREE.SphereGeometry(1, 30, 16), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = Math.atan2(z, x) + (1 - Math.max(0, y)) * 0.9, k = y > 0 ? Math.pow(Math.abs(Math.sin(w * 2.5)), 0.35) : 1, f = 1 - (1 - k) * 0.2 * Math.min(1, y * 2); p.setXYZ(i, x * 0.052 * f, Math.max(-0.4, y) * 0.036 * f + 0.0145, z * 0.052 * f); } g.computeVertexNormals(); return new Ding().teil(g, (_, y) => mische(0xe2b873, 0xb97a37, (y - 0.01) / 0.035)); });
const breze = () => einmal('breze', () => { const L: P[] = [[0.03, 0.014, 0.042], [0.018, 0.02, 0.02], [-0.018, 0.016, -0.006], [-0.052, 0.014, -0.022], [-0.074, 0.014, 0.0], [-0.062, 0.014, 0.036], [-0.02, 0.014, 0.056], [0, 0.014, 0.058]]; const pts = [...L, ...L.slice(0, -1).reverse().map(([x, y, z]) => [-x, y + 0.0, z] as P)].map((q) => new THREE.Vector3(q[0], q[1], -q[2])); const g = schlauch(new THREE.CatmullRomCurve3(pts), (t) => 0.0075 + 0.0065 * Math.pow(Math.sin(t * Math.PI), 1.6), 72, 10); const d = new Ding().teil(g, (_, y) => mische(0xb5703a, 0x7a3f1c, (y - 0.006) / 0.02)); for (let i = 0; i < 22; i++) { const w = i * 2.4, r = 0.045 + (i % 5) * 0.005; d.teil(new THREE.BoxGeometry(0.0026, 0.0022, 0.0026), 0xf6f2e8, [Math.cos(w) * r, 0.0275, -0.02 + Math.sin(w) * r * 0.62], [0, i, 0]); } return d; });
export type Gebaeck = 'kipferl' | 'semmel' | 'breze';
const backwerk = { kipferl, semmel, breze };
/** Reihen von Gebäck, jedes Stück liegt etwas anders */
export function gebaeck(b: Bauer, art: Gebaeck, x: number, y: number, z: number, spalten: number, reihen: number, dx = 0.15, dz = 0.12) {
  const g = backwerk[art](); for (let i = 0; i < spalten; i++) for (let k = 0; k < reihen; k++) { const q = Math.sin(i * 12.9 + k * 78.2 + x * 7) * 43758.5, r = q - Math.floor(q); setze(b, g, x + (i - (spalten - 1) / 2) * dx + (r - 0.5) * 0.012, y, z + (k - (reihen - 1) / 2) * dz, (r - 0.5) * (art === 'semmel' ? 6 : 0.5)); }
}
/** Glasvitrine auf der Theke, Bedienseite offen (Richtung -z) */
export function vitrine(b: Bauer, x: number, y: number, z: number, br: number, t = 0.42, h = 0.34) {
  const d = new Ding(); d.teil(kasten(br, 0.02, t, 0.004), CHROM, [0, 0, 0]); for (const s of [-1, 1]) for (const q of [-1, 1]) d.rohr([s * (br / 2 - 0.012), 0.02, q * (t / 2 - 0.012)], [s * (br / 2 - 0.012), h, q * (t / 2 - 0.012)], 0.007, CHROM, 10); d.teil(new THREE.BoxGeometry(br - 0.05, 0.006, t - 0.08), 0xdfe5e6, [0, 0.175, -0.01]); setze(b, d.fertig(), x, y, z, 0, { stoff: 'metall' });
  const g = new Ding(); g.teil(new THREE.BoxGeometry(br - 0.02, h - 0.02, 0.006), 0x6f6d66, [0, h / 2 + 0.01, t / 2 - 0.008]).teil(new THREE.BoxGeometry(br, 0.008, t), 0x6f6d66, [0, h, 0]); for (const s of [-1, 1]) g.teil(new THREE.BoxGeometry(0.006, h - 0.02, t - 0.02), 0x6f6d66, [s * (br / 2 - 0.006), h / 2 + 0.01, 0]); setze(b, g.fertig(), x, y, z, 0, { art: 'glas', schatten: false });
}
/** Kassa mit Tasten, Bildschirm Richtung -z, Kundenanzeige Richtung +z */
export function kassa(b: Bauer, x: number, y: number, z: number) {
  const d = new Ding().teil(kasten(0.36, 0.09, 0.36), 0x3a3e43).teil(new THREE.BoxGeometry(0.31, 0.004, 0.002), 0x15171a, [0, 0.048, 0.181]).rohr([0, 0.085, -0.02], [0, 0.17, -0.02], 0.018, DUNKEL, 14);
  d.teil(kasten(0.3, 0.2, 0.026, 0.008), SCHWARZ, [0, 0.16, -0.02], [0.28, 0, 0]).teil(new THREE.BoxGeometry(0.16, 0.05, 0.02), SCHWARZ, [0, 0.3, 0.075], [-0.15, 0, 0]);
  setze(b, d.fertig(), x, y, z); setze(b, new Ding().teil(new THREE.BoxGeometry(0.13, 0.026, 0.002), 0x8fe0c0, [0, 0.302, 0.0862], [-0.15, 0, 0]).fertig(), x, y, z, 0, { art: 'leucht', schatten: false });
}
/** Kaffeevollautomat, Vorderseite Richtung +z (dreh für andere) */
export function kaffeemaschine(b: Bauer, x: number, y: number, z: number, dreh = 0) {
  setze(b, einmal('kaffee', () => {
    const d = new Ding(); d.teil(kasten(0.3, 0.05, 0.42), DUNKEL).teil(kasten(0.3, 0.36, 0.25), SCHWARZ, [0, 0.05, -0.085]).teil(kasten(0.3, 0.13, 0.41), SCHWARZ, [0, 0.285, -0.005]);
    d.teil(new THREE.BoxGeometry(0.24, 0.006, 0.15), 0x7f868a, [0, 0.052, 0.115]); for (let i = 0; i < 11; i++) d.teil(new THREE.BoxGeometry(0.009, 0.004, 0.13), SCHWARZ, [-0.1 + i * 0.02, 0.056, 0.115]);
    d.teil(kasten(0.1, 0.075, 0.07, 0.01), 0x54595d, [0, 0.205, 0.075]); for (const s of [-1, 1]) d.rohr([s * 0.02, 0.21, 0.085], [s * 0.02, 0.18, 0.085], 0.007, CHROM, 12); d.bogen([[0.11, 0.285, 0.12], [0.118, 0.23, 0.13], [0.112, 0.15, 0.135]], 0.006, CHROM, 10, 10).rohr([0.112, 0.165, 0.1345], [0.1115, 0.142, 0.1352], 0.0085, SCHWARZ, 12);
    d.dreh([[0.075, 0.0], [0.085, 0.06], [0.083, 0.062], [0.073, 0.004], [0, 0.004]], 0x5a4030, [-0.04, 0.414, -0.09], 28).dreh([[0.087, 0.06], [0.088, 0.068], [0, 0.074]], DUNKEL, [-0.04, 0.414, -0.09], 28); d.teil(new THREE.CylinderGeometry(0.02, 0.022, 0.02, 24), CHROM, [0.095, 0.35, 0.206], [Math.PI / 2, 0, 0]);
    d.dreh([[0, 0.002], [0.026, 0.002], [0.034, 0.014], [0.039, 0.06], [0.0365, 0.06], [0.031, 0.016], [0, 0.012]], 0xf4f2ec, [0, 0.058, 0.085], 26).teil(new THREE.CylinderGeometry(0.0365, 0.0365, 0.002, 24), 0x5c3a22, [0, 0.107, 0.085]).teil(new THREE.TorusGeometry(0.017, 0.0045, 8, 16, Math.PI), 0xf4f2ec, [0.037, 0.09, 0.085], [0, 0, -Math.PI / 2]);
    return d;
  }), x, y, z, dreh);
  setze(b, einmal('kaffeeAnzeige', () => new Ding().teil(new THREE.BoxGeometry(0.105, 0.05, 0.002), 0x9fc4d4, [-0.045, 0.35, 0.2008])), x, y, z, dreh, { art: 'leucht', schatten: false });
}
/** Büro-Kopierer mit Papierladen, Ausgabefach, Vorlageneinzug und Bedienfeld. Vorderseite Richtung +z */
export function kopierer(b: Bauer, x: number, y: number, z: number, dreh = 0) {
  const HELL = 0xdcdedd, GRAU = 0x8d9497, d = new Ding(); for (const s of [-1, 1]) for (const q of [-1, 1]) d.teil(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 14), SCHWARZ, [s * 0.25, 0.026, q * 0.22], [0, 0, Math.PI / 2]);
  d.teil(kasten(0.62, 0.6, 0.6, 0.012), HELL, [0, 0.045, 0]); for (let i = 0; i < 4; i++) { const h = [0.2, 0.13, 0.105, 0.105][i], y0 = [0.055, 0.265, 0.405, 0.52][i]; d.teil(kasten(0.6, h, 0.02, 0.005), i ? 0xe6e8e7 : 0xd2d5d5, [0, y0, 0.302]).teil(new THREE.BoxGeometry(0.17, 0.02, 0.006), 0x4a4f54, [0, y0 + h - 0.028, 0.312]).teil(new THREE.BoxGeometry(0.03, 0.02, 0.002), GRAU, [0.24, y0 + h - 0.03, 0.3125]); }
  d.teil(new THREE.BoxGeometry(0.12, 0.2, 0.56), HELL, [-0.249, 0.745, -0.02]).teil(new THREE.BoxGeometry(0.6, 0.2, 0.05), GRAU, [0, 0.745, -0.27]).teil(new THREE.BoxGeometry(0.44, 0.008, 0.5), GRAU, [0.05, 0.665, 0], [0, 0, 0.12]); for (let i = 0; i < 4; i++) d.teil(new THREE.BoxGeometry(0.297, 0.0014, 0.21), 0xfbfbf8, [0.055, 0.677 + i * 0.0018, 0.05], [0, i * 0.02 - 0.03, 0.12]);
  d.teil(kasten(0.64, 0.12, 0.6, 0.014), HELL, [0, 0.84, 0]).teil(kasten(0.6, 0.05, 0.52, 0.012), 0xcfd2d2, [0, 0.962, -0.02]).teil(kasten(0.3, 0.075, 0.46, 0.016), DUNKEL, [-0.14, 1.008, -0.02]).teil(new THREE.BoxGeometry(0.3, 0.006, 0.26), 0xc4c8c9, [0.13, 1.055, -0.02], [0, 0, 0.3]); for (let i = 0; i < 5; i++) d.teil(new THREE.BoxGeometry(0.29, 0.0014, 0.21), 0xfbfbf8, [0.128, 1.0615 + i * 0.0016, -0.02], [0, i * 0.012, 0.3]);
  d.teil(kasten(0.36, 0.035, 0.17, 0.008), DUNKEL, [0.12, 0.9, 0.36], [0.42, 0, 0]); d.teil(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 20), 0x4fae6a, [0.262, 0.94, 0.375], [0.42, 0, 0]); for (let i = 0; i < 6; i++) d.teil(new THREE.BoxGeometry(0.014, 0.005, 0.012), 0xaab0b3, [0.2 + (i % 2) * 0.02, 0.944 - Math.floor(i / 2) * 0.008, 0.352 + Math.floor(i / 2) * 0.018], [0.42, 0, 0]);
  setze(b, d.fertig(), x, y, z, dreh); setze(b, new Ding().teil(new THREE.BoxGeometry(0.2, 0.002, 0.11), 0xa9cfe0, [0.06, 0.9395, 0.3735], [0.42, 0, 0]).fertig(), x, y, z, dreh, { art: 'leucht', schatten: false });
}

/** Wuzzler (Tischfußball): Wanne mit Rand, Tore, Stangen mit Figuren und Griffen, Zählwerk */
export function wuzzler(b: Bauer, x: number, y: number, z: number) {
  const holz = new Ding(), H = 0x6f452a; for (const s of [-1, 1]) holz.teil(kasten(0.05, 0.32, 1.46, 0.008), H, [s * 0.375, 0.58, 0]).teil(kasten(0.7, 0.32, 0.05, 0.008), H, [0, 0.58, s * 0.705]); holz.teil(new THREE.BoxGeometry(0.72, 0.03, 1.4), H, [0, 0.6, 0]);
  for (const s of [-1, 1]) for (const q of [-1, 1]) holz.teil(new THREE.CylinderGeometry(0.052, 0.036, 0.58, 4), 0x33261e, [s * 0.32, 0.31, q * 0.62], [0, Math.PI / 4, 0]); setze(b, holz.fertig(), x, y, z, 0, { stoff: 'holz' });
  const d = new Ding(), B = 0.795; d.teil(new THREE.BoxGeometry(0.7, 0.012, 1.36), 0x3f7f4a, [0, B, 0]); const w = 0xe8efe6, linie = (bx: number, bz: number, l: number, t: number) => d.teil(new THREE.BoxGeometry(l, 0.0014, t), w, [bx, B + 0.0066, bz]);
  linie(0, 0, 0.7, 0.007); d.teil(new THREE.RingGeometry(0.095, 0.102, 36), w, [0, B + 0.0074, 0], [-Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { linie(0, s * 0.48, 0.36, 0.007); for (const q of [-1, 1]) linie(q * 0.18, s * 0.58, 0.007, 0.2); d.teil(new THREE.BoxGeometry(0.2, 0.085, 0.004), 0x121316, [0, B + 0.05, s * 0.6785]).teil(new THREE.BoxGeometry(0.035, 0.02, 0.05), SCHWARZ, [0, 0.592, s * 0.36]); d.rohr([-0.13, 0.925, s * 0.705], [0.13, 0.925, s * 0.705], 0.003, CHROM, 8); for (let i = 0; i < 10; i++) d.teil(new THREE.CylinderGeometry(0.0085, 0.0085, 0.013, 14), i < (s > 0 ? 4 : 7) ? 0xc23a30 : 0xe8e4d8, [(i < (s > 0 ? 4 : 7) ? -0.115 : -0.02) + i * 0.0145, 0.925, s * 0.705], [0, 0, Math.PI / 2]); d.rohr([0, 0.9, s * 0.705], [0, 0.925, s * 0.705], 0.004, CHROM, 8); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) d.teil(new THREE.CylinderGeometry(0.03, 0.036, 0.025, 20), SCHWARZ, [s * 0.32, 0.0125, q * 0.62]);
  const N = [1, 2, 3, 5, 5, 3, 2, 1]; for (let k = 0; k < 8; k++) {
    const q = -0.595 + k * 0.17, rot = [0, 1, 3, 5].includes(k), f = rot ? 0xb8332b : 0x2d5896, s = rot ? 1 : -1, SH = 0.925, neig = ((k * 37) % 7 - 3) * 0.11; d.rohr([-0.58, SH, q], [0.58, SH, q], 0.0078, CHROM, 12);
    d.rohr([s * 0.56, SH, q], [s * 0.7, SH, q], 0.0165, SCHWARZ, 16, 0.0185).rohr([s * 0.7, SH, q], [s * 0.708, SH, q], 0.0185, SCHWARZ, 16, 0.012).rohr([-s * 0.58, SH, q], [-s * 0.592, SH, q], 0.011, SCHWARZ, 12); for (const e of [-1, 1]) d.rohr([e * 0.345, SH, q], [e * 0.41, SH, q], 0.0155, SCHWARZ, 14);
    const n = N[k], ab = n === 5 ? 0.118 : n === 3 ? 0.18 : 0.24; for (let i = 0; i < n; i++) { const px = (i - (n - 1) / 2) * ab, c = Math.cos(neig), sn = Math.sin(neig), P = (yy: number, zz = 0): P => [px, SH + yy * c - zz * sn, q + yy * sn + zz * c], R: P = [neig, 0, 0];
      d.teil(kasten(0.031, 0.05, 0.02, 0.006), f, P(-0.018), R).teil(new THREE.SphereGeometry(0.0125, 14, 10), 0xd8a884, P(0.045), R).teil(new THREE.SphereGeometry(0.0132, 14, 6, 0, 6.29, 0, 1.4), 0x2b2019, P(0.0465), R).teil(kasten(0.027, 0.05, 0.016, 0.004), 0xe9e6dc, P(-0.062), R).teil(kasten(0.024, 0.034, 0.021, 0.004), SCHWARZ, P(-0.094, 0.002), R).rohr([px - 0.022, SH, q], [px - 0.017, SH, q], 0.0125, SCHWARZ, 12).rohr([px + 0.017, SH, q], [px + 0.022, SH, q], 0.0125, SCHWARZ, 12); }
  }
  d.teil(new THREE.SphereGeometry(0.017, 16, 12), 0xf3efe2, [0.09, B + 0.023, 0.05]); setze(b, d.fertig(), x, y, z); b.kollision(x, y + 0.45, z, 0.8, 0.9, 1.46, undefined, true);
}

/** Schlagzeug: Kessel mit Spannreifen und Böckchen, Becken mit Kuppe, Hi-Hat, Fußmaschine, Hocker. Sitz auf der Seite +z */
export function schlagzeug(b: Bauer, x: number, y: number, z: number, farbe = 0x8e2028) {
  const d = new Ding(), m = new Ding(), FELL = 0xf1eee4, MESSING = 0xc49a45;
  const kessel = (o: P, r: number, h: number, neig: P, boeck: number) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...neig)), an = (a: P): P => new THREE.Vector3(...a).applyQuaternion(q).add(new THREE.Vector3(...o)).toArray() as P;
    d.dreh([[r, 0], [r, h]], farbe, o, 40, neig).dreh([[r * 0.99, h - 0.012], [r * 0.985, h - 0.002], [0, h - 0.002]], FELL, o, 40, neig).dreh([[0, 0.002], [r * 0.985, 0.002], [r * 0.99, 0.006]], FELL, o, 40, neig);
    for (const e of [0.004, h - 0.004]) m.teil(new THREE.TorusGeometry(r + 0.006, 0.0065, 8, 44), CHROM, an([0, e, 0]), [neig[0] + Math.PI / 2, neig[1], neig[2]]);
    for (let i = 0; i < boeck; i++) { const w = (i / boeck) * 6.283 + 0.3, c = Math.cos(w), s = Math.sin(w); m.rohr(an([c * (r + 0.011), 0.004, s * (r + 0.011)]), an([c * (r + 0.011), h - 0.002, s * (r + 0.011)]), 0.003, CHROM, 6).rohr(an([c * (r + 0.006), h * 0.38, s * (r + 0.006)]), an([c * (r + 0.006), h * 0.62, s * (r + 0.006)]), 0.0085, CHROM, 8); }
  };
  kessel([0, 0.3, -0.21], 0.28, 0.42, [Math.PI / 2, 0, 0], 8); // große Trommel, liegt
  for (const s of [-1, 1]) m.rohr([s * 0.26, 0.24, -0.12], [s * 0.36, 0.01, -0.2], 0.009, CHROM, 10).teil(new THREE.SphereGeometry(0.014, 10, 8), SCHWARZ, [s * 0.36, 0.012, -0.2]);
  m.rohr([0, 0.57, -0.04], [0, 0.72, -0.04], 0.012, CHROM, 12); for (const s of [-1, 1]) { m.rohr([0, 0.7, -0.04], [s * 0.06, 0.7, -0.03], 0.009, CHROM, 10); kessel([s * 0.175, 0.62, -0.06], s < 0 ? 0.13 : 0.15, 0.2, [0.32, 0, s * 0.06], 6); }
  kessel([0.5, 0.29, 0.28], 0.195, 0.36, [0.04, 0, 0.03], 8); for (let i = 0; i < 3; i++) { const w = i * 2.094 + 0.5, c = Math.cos(w), s = Math.sin(w); m.rohr([0.5 + c * 0.215, 0.42, 0.28 + s * 0.215], [0.5 + c * 0.225, 0.02, 0.28 + s * 0.225], 0.0075, CHROM, 10).teil(new THREE.SphereGeometry(0.014, 10, 8), SCHWARZ, [0.5 + c * 0.225, 0.013, 0.28 + s * 0.225]); }
  kessel([-0.34, 0.54, 0.36], 0.178, 0.14, [0.06, 0, -0.04], 8);
  const staender = (o: P, h: number, r = 0.24) => { m.rohr([o[0], 0.1, o[2]], [o[0], h * 0.62, o[2]], 0.0125, CHROM, 12).rohr([o[0], h * 0.6, o[2]], [o[0], h, o[2]], 0.0085, CHROM, 12).rohr([o[0], h * 0.59, o[2]], [o[0], h * 0.62, o[2]], 0.018, DUNKEL, 14); for (let i = 0; i < 3; i++) { const w = i * 2.094 + 0.4, c = Math.cos(w), s = Math.sin(w); for (const u of [-0.007, 0.007]) m.rohr([o[0] + c * 0.012 - s * u, h > 0.6 ? 0.36 : 0.24, o[2] + s * 0.012 + c * u], [o[0] + c * r - s * u, 0.015, o[2] + s * r + c * u], 0.0045, CHROM, 6); m.rohr([o[0], 0.13, o[2]], [o[0] + c * r * 0.55, 0.17, o[2] + s * r * 0.55], 0.0045, CHROM, 6).teil(new THREE.SphereGeometry(0.014, 10, 8), SCHWARZ, [o[0] + c * r, 0.013, o[2] + s * r]); } };
  const becken = (o: P, r: number, neig: P) => { m.dreh([[0.036, 0.0055], [r * 0.6, -0.0015], [r, -0.0135], [r, -0.012], [r * 0.6, 0.0], [0.036, 0.007], [0.03, 0.014], [0.012, 0.022], [0, 0.022]], MESSING, o, 52, neig); for (const k of [0.45, 0.62, 0.8]) m.teil(new THREE.TorusGeometry(r * k, 0.0009, 4, 48), 0x9a7632, [o[0], o[1] + 0.0035 - k * k * 0.012, o[2]], [neig[0] + Math.PI / 2, neig[1], neig[2]]); m.rohr([o[0], o[1] + 0.012, o[2]], [o[0], o[1] + 0.05, o[2]], 0.004, CHROM, 8).teil(new THREE.CylinderGeometry(0.014, 0.016, 0.012, 16), 0x3a3d42, [o[0], o[1] + 0.03, o[2]], neig); };
  staender([-0.52, 0, 0.1], 0.86, 0.22); becken([-0.52, 0.86, 0.1], 0.178, [0, 0, 0]); m.dreh([[0, -0.03], [0.036, -0.018], [0.178, -0.002], [0.178, 0]], MESSING, [-0.52, 0.842, 0.1], 48); m.rohr([-0.52, 0.86, 0.1], [-0.52, 1.0, 0.1], 0.0035, CHROM, 8).teil(new THREE.BoxGeometry(0.085, 0.012, 0.25), DUNKEL, [-0.52, 0.055, 0.235], [0.3, 0, 0]);
  staender([-0.5, 0, -0.3], 1.22); becken([-0.5, 1.22, -0.3], 0.205, [0.24, 0, -0.12]); staender([0.62, 0, -0.22], 1.12); becken([0.62, 1.12, -0.22], 0.255, [0.2, 0, 0.16]);
  m.teil(new THREE.BoxGeometry(0.09, 0.01, 0.27), DUNKEL, [0.03, 0.05, 0.4], [0.24, 0, 0]).teil(new THREE.BoxGeometry(0.12, 0.012, 0.3), CHROM, [0.03, 0.01, 0.4]).rohr([-0.03, 0.02, 0.29], [-0.03, 0.17, 0.29], 0.007, CHROM, 8).rohr([0.09, 0.02, 0.29], [0.09, 0.17, 0.29], 0.007, CHROM, 8).rohr([-0.03, 0.165, 0.29], [0.09, 0.165, 0.29], 0.005, CHROM, 8).rohr([0.03, 0.165, 0.29], [0.03, 0.33, 0.33], 0.0035, CHROM, 8).teil(new THREE.CylinderGeometry(0.024, 0.024, 0.045, 18), 0xe9e4d8, [0.03, 0.335, 0.33], [1.35, 0, 0]);
  d.dreh([[0, 0], [0.14, 0], [0.162, 0.012], [0.168, 0.04], [0.158, 0.062], [0.12, 0.072], [0, 0.068]], SCHWARZ, [0.02, 0.46, 0.74], 36); staender([0.02, 0, 0.74], 0.46, 0.23); d.rohr([-0.4, 0.692, 0.44], [-0.2, 0.7, 0.24], 0.0068, 0xd9b888, 10, 0.004).rohr([-0.37, 0.692, 0.48], [-0.26, 0.7, 0.21], 0.0068, 0xd9b888, 10, 0.004);
  setze(b, d.fertig(), x, y, z); setze(b, m.fertig(), x, y, z, 0, { stoff: 'metall' }); b.kollision(x, y + 0.5, z + 0.1, 1.5, 1, 1.2, undefined, true);
}

/** Schulskelett am Ständer: Schädel mit Augenhöhlen und Zähnen, Rippenbogen bis zum Brustbein, Becken, Hand- und Fußknochen. Blick Richtung -z */
export function knochenmann(b: Bauer, x: number, y: number, z: number, dreh = 0) {
  const d = new Ding(), K = 0xe3d9bd, D = 0x2a2420; d.dreh([[0, 0], [0.27, 0], [0.285, 0.012], [0.28, 0.035], [0.05, 0.05], [0, 0.05]], DUNKEL, [0, 0, 0.03], 40).rohr([0, 0.04, 0.06], [0, 1.6, 0.06], 0.011, 0x8f979b, 12).rohr([0, 1.6, 0.06], [0, 1.79, 0.01], 0.006, 0x8f979b, 10);
  const kn = (a: P, e: P, r: number, kopf = 1.7) => d.teil(schlauch(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...e)), (t) => r * (1 + (kopf - 1) * (Math.pow(Math.abs(t * 2 - 1), 7) + 0.12 * Math.abs(t * 2 - 1))), 18, 10), K).teil(new THREE.SphereGeometry(r * kopf * 1.04, 12, 9), K, a).teil(new THREE.SphereGeometry(r * kopf * 1.04, 12, 9), K, e);
  const sg = new THREE.SphereGeometry(1, 36, 26), p = sg.getAttribute('position'); for (let i = 0; i < p.count; i++) { let sx = p.getX(i) * 0.074, sy = p.getY(i) * 0.082, sz = p.getZ(i) * 0.094; if (sy < 0) { const t = -sy / 0.082; sx *= 1 - 0.3 * t; if (sz < 0) sz *= 1 - 0.12 * t; } for (const s of [-1, 1]) { const e = Math.hypot(sx - s * 0.03, sy + 0.012); if (sz < 0) sz += 0.03 * Math.exp(-((e / 0.019) ** 4)); } if (sz < 0) sz += 0.018 * Math.exp(-((Math.hypot(sx * 1.6, sy + 0.047) / 0.012) ** 4)); p.setXYZ(i, sx, sy, sz); } sg.computeVertexNormals();
  d.teil(sg, (a, h, c) => mische(K, D, c < -0.02 ? Math.max(...[-1, 1].map((s) => 1 - Math.hypot(a - s * 0.03, h + 0.012) / 0.019), 1 - Math.hypot(a * 1.6, h + 0.047) / 0.013) * 2.2 : 0), [0, 1.7, -0.005]);
  for (const s of [-1, 1]) d.bogen([[s * 0.05, 1.672, -0.068], [s * 0.069, 1.67, -0.045], [s * 0.07, 1.672, -0.008]], 0.0055, K, 8, 7).bogen([[s * 0.057, 1.655, 0.002], [s * 0.052, 1.612, -0.022], [s * 0.026, 1.592, -0.07], [0, 1.589, -0.083]], 0.0095, K, 14, 8); d.teil(new THREE.SphereGeometry(1, 16, 10), K, [0, 1.637, -0.062], [0, 0, 0], [0.034, 0.018, 0.026]);
  for (let i = 0; i < 10; i++) { const w = (i - 4.5) * 0.19, a = Math.sin(w) * 0.036, c = -0.05 - Math.cos(w) * 0.036; d.teil(new THREE.BoxGeometry(0.0062, 0.011, 0.005), 0xf4efe0, [a, 1.619, c], [0, -w, 0]).teil(new THREE.BoxGeometry(0.0058, 0.01, 0.005), 0xf4efe0, [a * 0.97, 1.6065, c + 0.002], [0, -w, 0]); }
  const wirbel = (t: number): P => [0, 0.98 + t * 0.62, 0.012 + Math.sin(t * 5.2 + 0.5) * 0.018]; for (let i = 0; i < 23; i++) { const t = i / 22, r = 0.021 - t * 0.0085, o = wirbel(t); d.teil(new THREE.CylinderGeometry(r, r * 1.05, 0.02, 14), K, o).rohr([0, o[1], o[2] + r], [0, o[1] - 0.012, o[2] + r + 0.022], 0.004, K, 6, 0.0025); if (i < 17) d.rohr([-r - 0.016, o[1], o[2] + 0.012], [r + 0.016, o[1], o[2] + 0.012], 0.0035, K, 6); }
  for (let i = 0; i < 12; i++) { const h = 1.455 - i * 0.0265, [, , wz] = wirbel((h - 0.98) / 0.62), br = [0.062, 0.088, 0.106, 0.118, 0.126, 0.131, 0.134, 0.134, 0.13, 0.122, 0.11, 0.092][i], ti = br * 0.82, ab = 0.035 + i * 0.006, frei = i > 9; for (const s of [-1, 1]) { const L: P[] = [[s * 0.018, h, wz + 0.012], [s * br * 0.62, h + 0.004, wz + 0.03], [s * br, h - ab * 0.45, wz - ti * 0.35]]; if (!frei) L.push([s * br * 0.86, h - ab * 0.95, wz - ti * 0.98], [s * 0.05, h - ab * (i > 6 ? 0.55 : 0.98) + (i > 6 ? 0.012 : 0), wz - ti * 1.18], [s * 0.014, Math.max(1.225, h - ab * 0.85), -0.098]); else L.push([s * br * 0.95, h - ab * 0.75, wz - ti * 0.7]); d.bogen(L, 0.0042, K, 18, 6); } }
  d.teil(kasten(0.03, 0.17, 0.011, 0.004), K, [0, 1.235, -0.1], [-0.12, 0, 0]);
  for (const s of [-1, 1]) {
    d.bogen([[s * 0.012, 1.425, -0.095], [s * 0.07, 1.445, -0.085], [s * 0.13, 1.45, -0.03], [s * 0.172, 1.46, 0.005]], 0.0062, K, 12, 8); const sb = new THREE.Shape(); sb.moveTo(0, 0); sb.lineTo(0.09, 0.012); sb.lineTo(0.03, -0.13); sb.closePath(); d.teil(new THREE.ExtrudeGeometry(sb, { depth: 0.004, bevelSize: 0.003, bevelThickness: 0.002, bevelSegments: 1 }), K, [s * 0.085, 1.435, 0.075], [0.1, s > 0 ? -0.3 : Math.PI + 0.3, 0]);
    const E: P = [s * 0.205, 1.15, 0.012], H: P = [s * 0.225, 0.9, -0.03]; kn([s * 0.178, 1.44, 0.008], E, 0.0105, 1.8); kn([E[0] - 0.012, E[1] - 0.012, E[2]], [H[0] - 0.013, H[1], H[2]], 0.0066, 1.55); kn([E[0] + 0.012, E[1] - 0.012, E[2]], [H[0] + 0.013, H[1], H[2]], 0.0062, 1.55);
    for (let i = 0; i < 6; i++) d.teil(new THREE.SphereGeometry(0.0085, 8, 6), K, [H[0] + (i % 3 - 1) * 0.013, H[1] - 0.014 - Math.floor(i / 3) * 0.012, H[2] - 0.002]); for (let f = 0; f < 5; f++) { let q: P = [H[0] + (f - 2) * 0.0115, H[1] - 0.034, H[2] - 0.004]; for (const [k, l] of [0.052, 0.032, 0.021, 0.015].entries()) { if (f === (s > 0 ? 0 : 4) && k === 3) break; const e: P = [q[0] + (f - 2) * 0.0028, q[1] - l * (f === 2 ? 1 : 0.92), q[2] - 0.004 - k * 0.003]; kn(q, e, 0.0031, 1.4); q = e; } }
    const hu: P = [s * 0.098, 0.925, -0.002], kn1: P = [s * 0.078, 0.5, -0.012], fu: P = [s * 0.08, 0.1, 0.012]; kn([s * 0.068, 0.945, -0.004], hu, 0.0095, 1.7); kn(hu, kn1, 0.0142, 1.85); kn([s * 0.074, 0.478, -0.01], fu, 0.0128, 1.75); kn([s * 0.103, 0.462, 0.004], [s * 0.1, 0.1, 0.014], 0.0055, 1.6); d.teil(new THREE.SphereGeometry(1, 14, 10), K, [s * 0.078, 0.5, -0.045], [0, 0, 0], [0.02, 0.023, 0.01]);
    d.teil(new THREE.SphereGeometry(1, 14, 10), K, [s * 0.084, 0.076, 0.035], [0, 0, 0], [0.02, 0.02, 0.035]).teil(new THREE.SphereGeometry(1, 14, 10), K, [s * 0.084, 0.085, -0.012], [0, 0, 0], [0.024, 0.017, 0.032]); for (let f = 0; f < 5; f++) { let q: P = [s * 0.084 + (f - 2) * 0.0115, 0.076, -0.04]; for (const l of [0.062, 0.026, 0.015]) { const e: P = [q[0] + (f - 2) * 0.0028, Math.max(0.058, q[1] - 0.008), q[2] - l]; kn(q, e, 0.0042, 1.4); q = e; } }
    const be = new THREE.SphereGeometry(1, 20, 14, 0, 6.29, 0, 1.9), bp = be.getAttribute('position'); for (let i = 0; i < bp.count; i++) { const a = bp.getX(i), h = bp.getY(i), c = bp.getZ(i); bp.setXYZ(i, a * 0.013 + s * 0.05 * h, h * 0.088, c * 0.066 * (0.75 + 0.35 * h)); } be.computeVertexNormals(); d.teil(be, K, [s * 0.062, 0.965, 0.01], [0, s * 0.5, 0]).teil(new THREE.TorusGeometry(0.031, 0.0095, 8, 20), K, [s * 0.047, 0.9, -0.022], [0.25, s * 0.7, 0]);
  }
  d.teil(new THREE.SphereGeometry(1, 16, 12), K, [0, 0.955, 0.045], [0.3, 0, 0], [0.042, 0.055, 0.014]).rohr([-0.025, 0.91, -0.045], [0.025, 0.91, -0.045], 0.011, K, 10);
  setze(b, d.fertig(), x, y, z, dreh); b.kollisionRund(x, y, z, 0.28, 1.7);
}

/** Regentonne mit Sicken, Spannring und Hahn */
export function regentonne(b: Bauer, x: number, z: number, winter: boolean) {
  const d = new Ding(), G = 0x2f5e48, w: [number, number][] = [[0, 0.01], [0.33, 0.01], [0.345, 0.03]]; for (let i = 0; i <= 30; i++) { const t = i / 30, s = [0.24, 0.5, 0.76].reduce((a, q) => a + Math.exp(-(((t - q) / 0.022) ** 2)), 0); w.push([0.348 + 0.05 * Math.sin(t * Math.PI) + 0.014 * s, 0.04 + t * 0.9]); } w.push([0.375, 0.965], [0.38, 0.985], [0.366, 0.99], [0.352, 0.97], [0.35, 0.86], [0, 0.858]); d.dreh(w, G, [0, 0, 0], 48);
  d.teil(new THREE.TorusGeometry(0.372, 0.012, 8, 48), SCHWARZ, [0, 0.96, 0], [Math.PI / 2, 0, 0]).rohr([-0.36, 0.2, 0], [-0.44, 0.2, 0], 0.014, 0xb08d4a, 12).rohr([-0.425, 0.205, 0], [-0.435, 0.15, 0], 0.011, 0xb08d4a, 12).rohr([-0.41, 0.2, 0], [-0.41, 0.24, 0], 0.005, 0xb08d4a, 8).teil(new THREE.BoxGeometry(0.012, 0.008, 0.055), 0xb23a30, [-0.41, 0.243, 0]); d.teil(new THREE.CircleGeometry(0.35, 40).rotateX(-Math.PI / 2), winter ? 0xdfe7ec : 0x24332f, [0, 0.9, 0]);
  if (winter) d.dreh([[0.386, 0.985], [0.384, 1.0], [0.366, 1.012], [0.352, 0.988]], 0xeef2f6, [0, 0, 0], 40); setze(b, d.fertig(), x, 0, z); b.kollisionRund(x, 0, z, 0.42, 1.05);
}

const quader = (b: number, h: number, t: number) => new THREE.BoxGeometry(b, h, t);
/** Vieleck in der Ebene x/y, dünn */
const platte = (p: [number, number][], d = 0.006) => new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);

export const TISCHHOEHE = 1.08;
/** Glashaus mit Aluprofilen, Sprossen, Lüftungsklappe, Schiebetür nach +x und Pflanztischen. Mitte (x, z), 5 x 6 m. Gibt die Stellplätze der Töpfe zurück */
export function glashaus(b: Bauer, x: number, z: number, winter: boolean): [number, number][] {
  const A = 0xb9c0c2, G = 0xd2e6e6, B = 2.45, L = 2.95, U = 0.4, T = 2.3, F = 3.35, d = new Ding(), g = new Ding(), dach = Math.atan2(F - T, B), dl = Math.hypot(F - T, B);
  b.box(x, 0, z, 5, U, 6, 0xb5b0a6, { stoff: 'beton' }); b.box(x, U, z, 0.9, 0.006, 5.8, 0x8f8b82, { ...DEKO, stoff: 'beton' });
  for (const s of [-1, 1]) {
    d.teil(quader(0.07, 0.05, 2 * L + 0.07), A, [s * B, U + 0.025, 0]).teil(quader(0.07, 0.06, 2 * L + 0.07), A, [s * B, T, 0]).teil(quader(0.1, 0.07, 2 * L + 0.1), 0x9aa2a5, [s * (B + 0.07), T - 0.02, 0]).rohr([s * (B + 0.08), T - 0.04, L - 0.05], [s * (B + 0.08), U, L - 0.05], 0.022, 0x9aa2a5, 10);
    for (let i = 0; i <= 10; i++) { const q = -L + i * (2 * L / 10), e = i % 10 === 0 ? 0.06 : 0.028; if (!(s > 0 && i === 5)) d.teil(quader(0.045, T - U, e), A, [s * B, (T + U) / 2, q]); d.teil(quader(dl, 0.045, e), A, [s * B / 2, (T + F) / 2, q], [0, 0, -s * dach]); }
    d.teil(quader(0.04, 0.03, 2 * L), A, [s * B, 1.35, 0]); g.teil(quader(0.006, T - U, 2 * L), G, [s * B, (T + U) / 2, 0]).teil(quader(dl, 0.006, 2 * L), G, [s * B / 2, (T + F) / 2, 0], [0, 0, -s * dach]);
    // Giebel
    g.teil(platte([[-B, U], [B, U], [B, T], [0, F], [-B, T]]), G, [0, 0, s * L]); d.teil(quader(2 * B, 0.05, 0.06), A, [0, T, s * L]).teil(quader(2 * B, 0.05, 0.06), A, [0, U + 0.025, s * L]); for (let i = -3; i <= 3; i++) { const q = i * 0.7, h = F - Math.abs(q) * (F - T) / B - 0.02; d.teil(quader(i ? 0.028 : 0.05, h - U, 0.045), A, [q, (h + U) / 2, s * L]); }
    d.teil(quader(0.05, 0.05, 0.05), SCHWARZ, [0, F + 0.06, s * L]);
  }
  d.teil(quader(0.12, 0.06, 2 * L + 0.1), A, [0, F + 0.02, 0]); d.teil(quader(1.0, 0.035, 0.03), A, [0.62, F - 0.05, -1.2], [0, 0, -0.12]).teil(quader(1.0, 0.035, 0.03), A, [0.62, F - 0.05, 0], [0, 0, -0.12]).teil(quader(0.03, 0.035, 1.2), A, [1.11, F - 0.11, -0.6]).rohr([1.09, F - 0.12, -0.6], [0.95, 2.93, -0.6], 0.008, 0x7d8589, 8); g.teil(quader(1.0, 0.006, 1.2), G, [0.62, F - 0.045, -0.6], [0, 0, -0.12]);
  // Schiebetür
  for (const q of [-0.55, 0, 0.55]) d.teil(quader(0.05, T - U, 0.06), 0x8f989c, [B + 0.05, (T + U) / 2, q]); for (const h of [U + 0.05, 1.2, T - 0.06]) d.teil(quader(0.05, 0.07, 1.12), 0x8f989c, [B + 0.05, h, 0]); d.teil(quader(0.06, 0.05, 2.4), 0x7d8589, [B + 0.07, T + 0.05, -0.55]).teil(quader(0.03, 0.22, 0.03), SCHWARZ, [B + 0.095, 1.35, 0.47]);
  // Pflanztische mit Rost
  for (const s of [-1, 1]) { const tx = s * 1.45; for (const q of [-2.6, 0, 2.6]) for (const e of [-0.42, 0.42]) d.teil(quader(0.04, TISCHHOEHE - U - 0.03, 0.04), 0x8f989c, [tx + e, (TISCHHOEHE + U) / 2, q]); for (const e of [-0.47, 0.47]) d.teil(quader(0.025, 0.09, 5.4), A, [tx + e, TISCHHOEHE + 0.01, 0]); d.teil(quader(0.94, 0.02, 5.4), 0x767d80, [tx, TISCHHOEHE - 0.02, 0]); }
  // Gießkanne, Säcke, Anzuchtschalen
  d.dreh([[0, 0], [0.13, 0], [0.135, 0.02], [0.125, 0.25], [0.115, 0.255], [0.11, 0.05], [0, 0.05]], 0x3f7d5b, [0.1, U, -2.2], 26).rohr([0.1, U + 0.07, -2.09], [0.1, U + 0.34, -1.82], 0.017, 0x3f7d5b, 12, 0.012).rohr([0.1, U + 0.335, -1.825], [0.1, U + 0.36, -1.79], 0.014, 0x3f7d5b, 14, 0.036).bogen([[0.1, U + 0.22, -2.1], [0.1, U + 0.37, -2.17], [0.1, U + 0.34, -2.34], [0.1, U + 0.1, -2.33]], 0.01, 0x3f7d5b, 14, 8);
  for (let k = 0; k < 2; k++) { d.teil(kasten(0.52, 0.055, 0.34, 0.006), 0x24272a, [-1.45, TISCHHOEHE - 0.01, 2.3 - k * 0.42]).teil(quader(0.48, 0.004, 0.3), 0x4a3626, [-1.45, TISCHHOEHE + 0.045, 2.3 - k * 0.42]); for (let i = 0; i < 28; i++) for (const s of [-1, 1]) d.teil(new THREE.SphereGeometry(1, 6, 4), 0x6f9b45, [-1.45 - 0.2 + (i % 7) * 0.066 + s * 0.007, TISCHHOEHE + 0.068 + (i % 3) * 0.006, 2.3 - k * 0.42 - 0.11 + Math.floor(i / 7) * 0.073], [0, i, s * 0.5], [0.0085, 0.002, 0.005]); }
  setze(b, d.fertig(), x, 0, z, 0, { stoff: 'metall' }); setze(b, g.fertig(), x, 0, z, 0, { art: 'glas', schatten: false }); b.kollision(x, 1.6, z, 5, 2.4, 6, undefined, true);
  if (winter) for (const s of [-1, 1]) b.box(x + s * (B + 0.07), T + 0.012, z, 0.09, 0.03, 2 * L, 0xeef2f6, DEKO);
  const o: [number, number][] = []; for (let i = 0; i < 12; i++) o.push([x + (i % 2 ? 1 : -1) * 1.45 + (i % 4 < 2 ? 0.2 : -0.2), z - 2.45 + Math.floor(i / 2) * (i % 2 ? 0.96 : 0.72)]); return o;
}

/** Gerätehütte mit Stülpschalung, Dachüberstand, Bretterdach, Tür mit Bändern und Fenster. Tür nach -x */
export function geraetehuette(b: Bauer, x: number, z: number, winter: boolean) {
  const h = new Ding(), HB = 1.8, HT = 1.5, H = 2.15, F = 2.95, w = Math.atan2(F - H, HB), N = 15, holz = (i: number) => [0x96694a, 0x8d6243, 0x9c7050, 0x875d40][(i * 7) % 4];
  h.teil(quader(2 * HB - 0.05, H, 2 * HT - 0.05), 0x7b543a, [0, H / 2, 0]);
  for (let i = 0; i < N; i++) { const y = 0.09 + (i + 0.5) * ((H - 0.09) / N); for (const s of [-1, 1]) { h.teil(quader(2 * HB + 0.02, H / N + 0.02, 0.02), holz(i), [0, y, s * HT], [s * 0.1, 0, 0]); h.teil(quader(0.02, H / N + 0.02, 2 * HT + 0.02), holz(i + 1), [s * HB, y, 0], [0, 0, -s * 0.1]); } }
  for (const s of [-1, 1]) { h.teil(platte([[-HB, H - 0.02], [HB, H - 0.02], [0, F]], 0.04), 0x8d6243, [0, 0, s * (HT - 0.01)]); for (let i = -7; i <= 7; i++) { const q = i * 0.235, t = (F - H) * (1 - Math.abs(q) / HB); if (t > 0.05) h.teil(quader(0.045, t, 0.018), 0x7b543a, [q, H + t / 2, s * (HT + 0.015)]); } }
  for (const s of [-1, 1]) for (const q of [-1, 1]) h.teil(quader(0.1, H, 0.1), 0x6f4a32, [s * (HB + 0.01), H / 2, q * (HT + 0.01)]);
  // Tür
  const X = -HB - 0.035; h.teil(quader(0.05, 2.02, 1.06), 0x6f4a32, [X + 0.012, 1.04, 0]); for (let i = 0; i < 7; i++) h.teil(quader(0.03, 1.92, 0.128), i % 2 ? 0x3e6a52 : 0x446f57, [X - 0.02, 1.02, -0.393 + i * 0.131]); for (const y of [0.4, 1.65]) h.teil(quader(0.02, 0.11, 0.88), 0x3a624c, [X - 0.042, y, 0]); h.teil(quader(0.02, 0.1, 1.5), 0x3a624c, [X - 0.041, 1.025, 0], [0.96, 0, 0]);
  setze(b, h.fertig(), x, 0, z, 0, { stoff: 'holz' });
  const m = new Ding(); for (const y of [0.455, 1.705]) m.teil(quader(0.008, 0.045, 0.5), 0x2b2d30, [X - 0.056, y, -0.2]).teil(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 12), 0x2b2d30, [X - 0.05, y, -0.46]); m.teil(quader(0.012, 0.16, 0.045), 0x2b2d30, [X - 0.04, 1.0, 0.36]).rohr([X - 0.05, 1.04, 0.36], [X - 0.1, 1.04, 0.36], 0.009, 0x2b2d30, 10).rohr([X - 0.1, 1.04, 0.37], [X - 0.1, 1.04, 0.25], 0.009, 0x2b2d30, 10);
  // Dach: Dachpappe in Bahnen, Stirnbretter
  for (const s of [-1, 1]) { const l = Math.hypot(HB, F - H) + 0.32, cx = s * (l / 2) * Math.cos(w), cy = F + 0.05 - (l / 2) * Math.sin(w); m.teil(quader(l, 0.05, 2 * HT + 0.5), 0x4b4746, [cx, cy, 0], [0, 0, -s * w]); for (let i = 1; i < 4; i++) m.teil(quader(0.012, 0.012, 2 * HT + 0.5), 0x3f3b3a, [s * (l * i / 4) * Math.cos(w), F + 0.08 - (l * i / 4) * Math.sin(w), 0], [0, 0, -s * w]); for (const q of [-1, 1]) m.teil(quader(l, 0.13, 0.025), 0x6f4a32, [cx, cy - 0.045, q * (HT + 0.26)], [0, 0, -s * w]); if (winter) m.teil(kasten(l - 0.1, 0.1, 2 * HT + 0.42, 0.035), 0xeef2f6, [cx - s * Math.sin(-w) * 0.02, cy + 0.025, 0], [0, 0, -s * w]); }
  setze(b, m.fertig(), x, 0, z);
  // Fenster in der Giebelwand Richtung +z
  const f = new Ding(); for (const s of [-1, 1]) f.teil(quader(0.06, 0.62, 0.05), 0xe9e4d8, [s * 0.4, 1.4, HT + 0.03]).teil(quader(0.86, 0.06, 0.05), 0xe9e4d8, [0, 1.4 + s * 0.29, HT + 0.03]); f.teil(quader(0.03, 0.56, 0.035), 0xe9e4d8, [0, 1.4, HT + 0.03]).teil(quader(0.94, 0.03, 0.12), 0xe9e4d8, [0, 1.08, HT + 0.06]).teil(quader(0.76, 0.54, 0.01), 0x27313a, [0, 1.4, HT + 0.02]); setze(b, f.fertig(), x, 0, z); b.kollision(x, 1.4, z, 2 * HB + 0.1, 2.8, 2 * HT + 0.1);
}

/** Kompost: Lattenkiste mit Lücken, innen Laub und Grünschnitt */
export function kompost(b: Bauer, x: number, z: number, winter: boolean) {
  const d = new Ding(); for (const s of [-1, 1]) for (const q of [-1, 1]) d.teil(quader(0.08, 0.98, 0.08), 0x7a5a3e, [s * 0.72, 0.49, q * 0.72]); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const y = 0.12 + i * 0.185, n = Math.sin(i * 5 + s) * 0.008; d.teil(quader(1.56, 0.12, 0.025), [0x8f6d4c, 0x846345, 0x987554][i % 3], [0, y, s * 0.775], [0, 0, n]).teil(quader(0.025, 0.12, 1.5), [0x846345, 0x987554, 0x8f6d4c][i % 3], [s * 0.775, y, 0], [n, 0, 0]); } setze(b, d.fertig(), x, 0, z, 0, { stoff: 'holz' });
  const g = new THREE.SphereGeometry(1, 28, 12, 0, 6.29, 0, 1.6), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = p.getX(i), c = p.getZ(i), k = Math.max(Math.abs(a), Math.abs(c), 0.001), l = Math.hypot(a, c) / k; p.setXYZ(i, a * l * 0.7, p.getY(i) * 0.3 + 0.03 * Math.sin(a * 11) * Math.cos(c * 9), c * l * 0.7); } g.computeVertexNormals();
  const e = new Ding().teil(g, (a, _, c) => winter ? mische(0xeaeef2, 0xd5dde4, 0.5 + 0.5 * Math.sin(a * 8 + c * 5)) : mische(0x57402b, 0x6d7a3a, 0.5 + 0.5 * Math.sin(a * 19) * Math.cos(c * 23)), [0, 0.6, 0]); for (let i = 0; i < 40; i++) { const w = i * 2.4, r = 0.1 + (i % 9) * 0.062, y = 0.6 + 0.3 * Math.sqrt(Math.max(0, 1 - (r / 0.72) ** 2)) + 0.02; e.teil(new THREE.SphereGeometry(1, 7, 4), (winter ? [0x7a5230, 0x6d4a2c, 0x8a5a35, 0x96703f] : [0x9a6a35, 0x7f8a3c, 0xb2542f, 0xc08a3a])[i % 4], [Math.cos(w) * r, y, Math.sin(w) * r], [0.3, w, 0.2], [0.055, 0.006, 0.035]); } setze(b, e.fertig(), x, 0, z); b.kollision(x, 0.5, z, 1.6, 1, 1.6);
}

/** Lattenzaun: Pfosten, zwei Riegel, Latten mit Spitze */
export function lattenzaun(b: Bauer, x0: number, x1: number, z: number, winter: boolean) {
  const latte = einmal('latte', () => new Ding().teil(platte([[-0.045, 0.08], [0.045, 0.08], [0.045, 0.98], [0, 1.05], [-0.045, 0.98]], 0.022), 0xd9ccb2)), m = (x0 + x1) / 2, l = x1 - x0;
  for (let i = 0; x0 + i * 0.17 <= x1; i++) setze(b, latte, x0 + i * 0.17, Math.sin(i * 7.3) * 0.012, z, Math.sin(i * 3.1) * 0.03, { stoff: 'holz', schatten: false }); for (const y of [0.3, 0.78]) b.box(m, y, z + 0.045, l, 0.08, 0.05, 0xc9bb9e, { ...DEKO, stoff: 'holz' });
  for (let i = 0; i <= Math.round(l / 2.1); i++) { const q = x0 + (i * l) / Math.round(l / 2.1); b.box(q, 0, z + 0.11, 0.1, 1.08, 0.1, 0xb9aa8c, { ...DEKO, stoff: 'holz' }); if (winter) b.box(q, 1.08, z + 0.11, 0.11, 0.035, 0.11, 0xeef2f6, { ...DEKO, rund: 0.015 }); }
}

/** Wartehäuschen: Stahlrahmen, Glasscheiben mit Klemmen, Dach mit Rinne, Holzbank, Mistkübel, Stange mit Schild und Fahrplankasten. Rückwand auf der Seite -z */
export function wartehaus(b: Bauer, x: number, z: number, w: number) {
  const R = 0x3d454b, d = new Ding(), g = new Ding(); for (const p of [-2.1, 0, 2.1]) d.teil(kasten(0.09, 2.34, 0.09, 0.008), R, [p, 0.12, -0.9]).teil(quader(0.16, 0.012, 0.16), R, [p, 0.126, -0.9]).teil(quader(0.07, 0.1, 1.9), R, [p, 2.45, -0.1]); for (const s of [-1, 1]) d.teil(kasten(0.07, 2.34, 0.07, 0.008), R, [s * 2.1, 0.12, 0.3]).teil(quader(0.16, 0.012, 0.16), R, [s * 2.1, 0.126, 0.3]);
  d.teil(kasten(4.7, 0.1, 2.1, 0.02), R, [0, 2.5, -0.1]).teil(quader(4.62, 0.02, 2.02), 0xd3d6d6, [0, 2.492, -0.1]); for (const s of [-1, 1]) { g.teil(quader(1.98, 1.95, 0.012), 0xcfe4ea, [s * 1.05, 1.3, -0.9]).teil(quader(0.012, 1.95, 1.06), 0xcfe4ea, [s * 2.1, 1.3, -0.3]); for (const y of [0.45, 1.3, 2.15]) for (const e of [0.075, 2.02]) d.teil(quader(0.07, 0.06, 0.035), 0x8b9499, [s * e, y, -0.9]); for (let i = 0; i < 22; i++) d.teil(quader(0.045, 0.045, 0.002), 0xe9efef, [s * (0.17 + i * 0.084), 1.45, -0.892]); }
  for (const p of [-1.05, 1.05]) d.teil(quader(0.06, 0.4, 0.06), R, [p, 0.32, -0.6]).teil(quader(0.05, 0.05, 0.44), R, [p, 0.525, -0.6]).teil(quader(0.16, 0.012, 0.16), R, [p, 0.126, -0.6]);
  // Mistkübel am Pfosten, Haltestellenstange
  d.dreh([[0, 0], [0.15, 0], [0.165, 0.02], [0.175, 0.5], [0.18, 0.52], [0.165, 0.52], [0.16, 0.04], [0, 0.04]], 0xd06a2a, [2.55, 0.45, 0.3], 30).rohr([2.55, 0.12, 0.3], [2.55, 0.47, 0.3], 0.03, R, 14).dreh([[0.19, 0.66], [0.19, 0.675], [0, 0.72]], R, [2.55, 0.45, 0.3], 30).rohr([2.7, 0.95, 0.3], [2.7, 1.12, 0.3], 0.01, R, 8).rohr([2.4, 0.95, 0.3], [2.4, 1.12, 0.3], 0.01, R, 8);
  d.rohr([3, 0, 0.6], [3, 2.95, 0.6], 0.032, 0x8f989d, 16).teil(quader(0.66, 0.46, 0.02), 0xdfe2e2, [3.37, 2.6, 0.6]).teil(quader(0.4, 0.62, 0.05), 0x8f989d, [3.24, 1.5, 0.6]);
  setze(b, d.fertig(), x, 0, z, w); setze(b, g.fertig(), x, 0, z, w, { art: 'glas', schatten: false }); const bank = new Ding(); for (let i = 0; i < 4; i++) bank.teil(kasten(2.5, 0.032, 0.095, 0.006), [0xa87647, 0x9c6c40, 0xb07d4c, 0xa27245][i], [0, 0.55, -0.765 + i * 0.11]); setze(b, bank.fertig(), x, 0, z, w, { stoff: 'holz' });
}

/** Garderobenspind mit Tür, Lüftungsschlitzen, Drehschloss und Nummernfeld. Tür nach +z */
export function spind(b: Bauer, x: number, y: number, z: number, dreh: number, farbe: number) {
  setze(b, einmal('spind' + farbe, () => {
    const t = new THREE.Color(farbe), dunkel = t.clone().multiplyScalar(0.55).getHex(), d = new Ding().teil(quader(0.4, 0.08, 0.38), 0x2b2f33, [0, 0.04, -0.02]).teil(quader(0.41, 1.74, 0.42), dunkel, [0, 0.95, -0.005]).teil(kasten(0.385, 1.69, 0.02, 0.005), farbe, [0, 0.105, 0.21]);
    for (const o of [0.24, 1.52]) for (let k = 0; k < 5; k++) d.teil(quader(0.2, 0.007, 0.004), 0x14181c, [0, o + k * 0.03, 0.2205]).teil(quader(0.21, 0.006, 0.012), farbe, [0, o + 0.008 + k * 0.03, 0.223], [0.5, 0, 0]);
    d.teil(quader(0.09, 0.045, 0.004), 0xe9ebea, [0, 1.42, 0.2215]).teil(kasten(0.036, 0.13, 0.014, 0.004), 0x8d9599, [0.145, 0.9, 0.224]).teil(new THREE.CylinderGeometry(0.014, 0.016, 0.022, 20), 0xa9b0b3, [0.145, 0.99, 0.238], [Math.PI / 2, 0, 0]).teil(quader(0.006, 0.02, 0.006), 0x33383c, [0.145, 0.99, 0.25]); for (const h of [0.3, 0.95, 1.6]) d.rohr([-0.198, h, 0.216], [-0.198, h + 0.07, 0.216], 0.0065, 0x8d9599, 10); return d;
  }), x, y, z, dreh, { stoff: 'metall' });
}

/** Häferl mit Henkel */
export function haeferl(b: Bauer, x: number, y: number, z: number, dreh: number, farbe: number) { setze(b, einmal('haeferl' + farbe, () => new Ding().dreh([[0, 0], [0.034, 0], [0.039, 0.006], [0.041, 0.092], [0.0395, 0.094], [0.0375, 0.092], [0.0355, 0.01], [0, 0.008]], farbe, [0, 0, 0], 30).teil(new THREE.TorusGeometry(0.025, 0.0058, 10, 20, Math.PI), farbe, [0.038, 0.048, 0], [0, 0, -Math.PI / 2], [1.1, 0.85, 1])), x, y, z, dreh); }

/** Kühlgefrierkombination mit zwei Türen, Griffleisten und Magneten. Tür nach +z */
export function kuehlschrank(b: Bauer, x: number, y: number, z: number, dreh: number) {
  const W = 0xe9eae7, d = new Ding().teil(quader(0.6, 0.06, 0.54), 0x33373b, [0, 0.03, -0.02]).teil(kasten(0.62, 1.8, 0.56, 0.012), W, [0, 0.05, -0.03]).teil(quader(0.6, 1.76, 0.012), 0x5b6064, [0, 0.95, 0.256]).teil(kasten(0.62, 1.12, 0.05, 0.012), W, [0, 0.73, 0.286]).teil(kasten(0.62, 0.65, 0.05, 0.012), W, [0, 0.065, 0.286]); for (const [y0, h] of [[0.8, 0.42], [0.42, 0.24]]) d.rohr([-0.255, y0, 0.345], [-0.255, y0 + h, 0.345], 0.009, 0xa3aaae, 14).rohr([-0.255, y0 + 0.03, 0.3], [-0.255, y0 + 0.03, 0.345], 0.007, 0xa3aaae, 10).rohr([-0.255, y0 + h - 0.03, 0.3], [-0.255, y0 + h - 0.03, 0.345], 0.007, 0xa3aaae, 10);
  d.teil(quader(0.09, 0.018, 0.002), 0x8d9599, [0, 1.79, 0.312]); [[-0.02, 1.52, 0.1, 0.14, 0xf6f2df], [0.12, 1.44, 0.13, 0.09, 0xdfe9f0], [0.03, 1.29, 0.15, 0.1, 0xf3d9a8], [0.17, 1.24, 0.08, 0.11, 0xf0c6cf]].forEach(([a, h, br, ho, f], i) => { d.teil(quader(br, ho, 0.0015), f, [a, h, 0.3125 + i * 0.0006], [0, 0, (i - 1.5) * 0.07]).teil(new THREE.CylinderGeometry(0.011, 0.011, 0.007, 18), [0xc23a30, 0x2f6fae, 0x3f8f6a, 0xe0a92f][i], [a, h + ho * 0.38, 0.317], [Math.PI / 2, 0, 0]); }); setze(b, d.fertig(), x, y, z, dreh); b.kollision(x, y + 0.93, z, 0.65, 1.86, 0.62, undefined, true);
}

/** Mast der Kugellaterne: Fußplatte mit Schrauben, Türchen, Muffe, Kragen und flacher Hut. Die Kugel (Mitte 3,8 m) kommt aus umgebung.ts */
export function laternenmast(b: Bauer, x: number, z: number, dreh = 0) {
  setze(b, einmal('laterne', () => {
    const F = 0x3a4a56, d = new Ding().dreh([[0.17, 0], [0.17, 0.02], [0.095, 0.035], [0.088, 0.09], [0.082, 0.95], [0.092, 0.97], [0.092, 1.02], [0.062, 1.06], [0.046, 3.5], [0.062, 3.52], [0.062, 3.57], [0.1, 3.6], [0.115, 3.64], [0.1, 3.665], [0, 3.665]], F, [0, 0, 0], 20);
    for (let i = 0; i < 4; i++) { const w = i * 1.571 + 0.785; d.teil(new THREE.CylinderGeometry(0.014, 0.014, 0.025, 6), 0x8b9499, [Math.cos(w) * 0.138, 0.034, Math.sin(w) * 0.138]); } d.teil(quader(0.075, 0.3, 0.012), 0x33424d, [0, 0.62, 0.08]).teil(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 8), 0x9aa3a8, [0, 0.72, 0.088], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) { const w = i * 2.094; d.rohr([Math.cos(w) * 0.095, 3.65, Math.sin(w) * 0.095], [Math.cos(w) * 0.212, 3.83, Math.sin(w) * 0.212], 0.006, F, 6).rohr([Math.cos(w) * 0.212, 3.83, Math.sin(w) * 0.212], [Math.cos(w) * 0.17, 3.965, Math.sin(w) * 0.17], 0.006, F, 6); }
    return d.dreh([[0, 3.955], [0.27, 3.95], [0.285, 3.958], [0.28, 3.975], [0.12, 4.03], [0.03, 4.045], [0.025, 4.075], [0, 4.08]], F, [0, 0, 0], 28);
  }), x, 0, z, dreh); b.kollisionRund(x, 0, z, 0.1, 3.7);
}

/** Tischglocke: schwarzer Fuß, polierte Schale mit Rand, Knopf an der Stange */
export function tischglocke(b: Bauer, x: number, y: number, z: number) {
  setze(b, einmal('tischglocke', () => new Ding().dreh([[0, 0], [0.041, 0], [0.043, 0.003], [0.041, 0.008], [0.03, 0.012], [0.012, 0.014], [0.008, 0.02], [0, 0.02]], 0x1c1d20, [0, 0, 0], 40)
    .dreh([[0.0405, 0.0155], [0.0425, 0.0165], [0.0415, 0.0185], [0.0385, 0.0215], [0.0355, 0.03], [0.029, 0.0395], [0.019, 0.0455], [0.009, 0.048], [0, 0.0485]], 0x8f9497, [0, 0, 0], 48).dreh([[0.0385, 0.018], [0.034, 0.029], [0.02, 0.043], [0, 0.046]].reverse() as [number, number][], 0x6d7072, [0, 0, 0], 32)
    .teil(new THREE.CylinderGeometry(0.003, 0.003, 0.014, 12), 0xb9bec2, [0, 0.053, 0]).dreh([[0, 0.057], [0.0068, 0.0575], [0.0078, 0.06], [0.0068, 0.063], [0.003, 0.0648], [0, 0.065]], 0x8f9497, [0, 0, 0], 24)), x, y, z, 0, { stoff: 'metall' });
}

/** Hängeregistraturschrank mit vier Laden: Schattenfugen, Bügelgriffe, Beschriftung im Rahmen, Schloss. Laden nach +z */
export function registratur(b: Bauer, x: number, y: number, z: number, dreh: number, farbe: number, offen = -1) {
  setze(b, einmal('registratur' + farbe + offen, () => {
    const t = new THREE.Color(farbe), dunkel = t.clone().multiplyScalar(0.42).getHex(), B = 0.84, d = new Ding().teil(quader(B - 0.04, 0.06, 0.38), 0x26292c, [0, 0.03, -0.01]);
    for (const s of [-1, 1]) d.teil(kasten(0.02, 1.39, 0.42, 0.003), farbe, [s * (B / 2 - 0.01), 0.06, 0]); d.teil(kasten(B, 0.022, 0.43, 0.006), farbe, [0, 1.43, 0.003]).teil(quader(B - 0.04, 1.37, 0.38), dunkel, [0, 0.745, -0.012]);
    for (let k = 0; k < 4; k++) {
      const u = 0.068 + k * 0.34, vor = k === offen ? 0.2 : 0, zz = 0.2 + vor; d.teil(kasten(B - 0.05, 0.33, 0.02, 0.005), farbe, [0, u, zz]);
      if (vor) { d.teil(quader(B - 0.1, 0.24, 0.2), dunkel, [0, u + 0.13, 0.1]); for (let i = 0; i < 16; i++) d.teil(quader(0.0022, 0.012 + (i % 3) * 0.002, 0.17), 0xc98f45, [-0.33 + i * 0.044, u + 0.256, 0.105], [0, 0, ((i * 7) % 5 - 2) * 0.03]).teil(quader(0.0035, 0.02, 0.045), [0xe9e4d2, 0xd9573f, 0x4f8fbd, 0xe5b93c][(i * 5) % 4], [-0.33 + i * 0.044, u + 0.27, 0.05 + (i % 4) * 0.03]); }
      d.bogen([[-0.07, u + 0.235, zz + 0.012], [-0.066, u + 0.235, zz + 0.034], [0, u + 0.235, zz + 0.037], [0.066, u + 0.235, zz + 0.034], [0.07, u + 0.235, zz + 0.012]], 0.0048, 0x9aa1a5, 24, 10);
      d.teil(kasten(0.09, 0.036, 0.004, 0.0015), 0x8d9599, [-0.25, u + 0.22, zz + 0.0115]).teil(quader(0.08, 0.026, 0.002), 0xf6f3e6, [-0.25, u + 0.238, zz + 0.0145]).teil(quader(0.038, 0.007, 0.001), 0x33383c, [-0.262, u + 0.24, zz + 0.016]);
    }
    d.teil(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 20), 0xb3b9bc, [0.355, 1.36, 0.213], [Math.PI / 2, 0, 0]).teil(quader(0.0018, 0.009, 0.002), 0x25282b, [0.355, 1.36, 0.218]); return d;
  }), x, y, z, dreh); b.kollision(x, y + 0.73, z, 0.84, 1.46, 0.42, undefined, true);
}

/** Ordner, stehend, Rücken nach +z */
export function ordner(b: Bauer, x: number, y: number, z: number, dreh: number, farbe: number) {
  setze(b, einmal('ordner' + farbe, () => new Ding().teil(kasten(0.076, 0.315, 0.28, 0.004), farbe, [0, 0, 0]).teil(quader(0.066, 0.29, 0.262), 0xf1eee3, [0, 0.162, -0.012]).teil(quader(0.054, 0.15, 0.001), 0xf7f5ee, [0, 0.2, 0.1408]).teil(quader(0.034, 0.008, 0.001), 0x3a3f44, [0, 0.25, 0.1416]).teil(quader(0.034, 0.005, 0.001), 0x7a8086, [0, 0.232, 0.1416]).teil(new THREE.TorusGeometry(0.0115, 0.0022, 8, 24), 0xa9b0b3, [0, 0.06, 0.141])), x, y, z, dreh);
}

/** Ablage aus drei Fächern mit Papier, offen nach -x */
export function ablagen(b: Bauer, x: number, y: number, z: number, dreh: number) {
  setze(b, einmal('ablagen', () => { const d = new Ding(), F = 0x3a3f45;
    for (let i = 0; i < 3; i++) { const u = i * 0.068; d.teil(kasten(0.33, 0.004, 0.255, 0.0015), F, [0, u, 0]).teil(quader(0.004, 0.05, 0.255), F, [0.163, u + 0.027, 0]); for (const s of [-1, 1]) d.teil(quader(0.33, 0.034, 0.004), F, [0, u + 0.019, s * 0.1255]).teil(quader(0.012, 0.066, 0.006), F, [0.1, u + 0.035, s * 0.127]).teil(quader(0.012, 0.066, 0.006), F, [-0.1, u + 0.035, s * 0.127]); for (let k = 0; k < 4 - i; k++) d.teil(quader(0.297, 0.004, 0.21), [0xfbfaf5, 0xf3efe0, 0xe8f0f5, 0xfbfaf5][(k + i) % 4], [-0.006 - k * 0.004, u + 0.007 + k * 0.0042, (k % 2) * 0.006], [0, (k * 1.7 % 1 - 0.5) * 0.05, 0]); }
    return d; }), x, y, z, dreh);
}

/** Anmeldetheke entlang z, Kundenseite nach -x: Sockel, drei Felder mit Fugen, Platte mit Kante, dahinter Arbeitsfläche und Fächer */
export function anmeldung(b: Bauer, x: number, y: number, z: number, lang: number, holz: number) {
  const platte = 0xefeee9, feld = lang / 4;
  b.box(x + 0.1, y, z, 0.3, 0.08, lang - 0.08, 0x2c3034, { kollision: false, moebel: true });
  for (let i = 0; i < 4; i++) b.box(x, y + 0.085, z - lang / 2 + feld * (i + 0.5), 0.032, 0.965, feld - 0.006, holz, { kollision: false, moebel: true, stoff: 'holz', rund: 0.003 });
  b.box(x + 0.028, y + 0.08, z, 0.02, 0.97, lang - 0.02, 0x24211e, { kollision: false, moebel: true });
  for (let i = 0; i <= 4; i++) b.box(x + 0.21, y + 0.08, z - lang / 2 + feld * i + (i === 0 ? 0.012 : i === 4 ? -0.012 : 0), 0.35, 0.97, 0.024, holz, { kollision: false, moebel: true, stoff: 'holz' });
  for (const h of [0.08, 0.4, 0.74]) b.box(x + 0.215, y + h, z, 0.34, 0.02, lang - 0.05, holz, { kollision: false, moebel: true, stoff: 'holz' });
  b.box(x + 0.13, y + 1.05, z, 0.54, 0.03, lang + 0.06, platte, { kollision: false, moebel: true, rund: 0.008 }); b.box(x + 0.13, y + 1.042, z, 0.52, 0.009, lang + 0.04, 0x54585b, { kollision: false, moebel: true });
  b.kollision(x + 0.13, y + 0.54, z, 0.5, 1.08, lang + 0.04, undefined, true);
}

const umriss = (p: [number, number][]) => new THREE.Shape(new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(96).map((v) => new THREE.Vector2(v.x, v.y)));
const spiegelnd = (p: [number, number][]): [number, number][] => [...p, ...p.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number])];
/** Gitarre, Decke nach +z, Hals nach oben. Nullpunkt in Korpusmitte, Mensur 65 cm, zwölfter Bund am Korpusrand */
export function gitarrenkoerper(b: Bauer, art: 'klassisch' | 'e', x: number, y: number, z: number, dreh: number, farbe: number) {
  const k = art === 'klassisch';
  setze(b, einmal('gitarre' + art + farbe, () => {
    const d = new Ding(), steg = -0.105, sattel = steg + 0.65, hals = k ? 0.225 : 0.1, dk = k ? 0.09 : 0.044, decke = dk + 0.004, ROS = 0x2c1a12, brett = k || farbe !== 0xe9d9a8 ? ROS : 0xc99a5c;
    if (k) {
      const s = umriss(spiegelnd([[0, -0.262], [0.095, -0.254], [0.162, -0.206], [0.184, -0.126], [0.168, -0.046], [0.13, 0.014], [0.118, 0.052], [0.126, 0.096], [0.139, 0.144], [0.133, 0.188], [0.1, 0.22], [0.045, 0.232], [0, 0.233]])), dunkel = new THREE.Color(farbe).multiplyScalar(0.42).getHex();
      d.teil(new THREE.ExtrudeGeometry(s, { depth: dk, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 4 }), dunkel).teil(new THREE.ShapeGeometry(s), (u, v) => mische(farbe, 0xe2b877, 0.55 + 0.12 * Math.sin(u * 420) - 0.35 * THREE.MathUtils.smoothstep(Math.hypot(u, v * 0.7), 0.1, 0.2)), [0, 0, decke - 0.0012]);
      const rand = s.getPoints().map((v) => new THREE.Vector3(v.x, v.y, dk + 0.001)); d.teil(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rand, true), 120, 0.0026, 6, true), 0x3a2114);
      d.teil(new THREE.CircleGeometry(0.043, 40), 0x0c0806, [0, 0.075, decke]); for (const [a, e, f] of [[0.043, 0.046, 0xe9d3a4], [0.047, 0.055, 0x7a3020], [0.056, 0.058, 0xe9d3a4], [0.06, 0.062, 0x2c1a12]]) d.teil(new THREE.RingGeometry(a, e, 48), f, [0, 0.075, decke + 0.0003]);
      d.teil(kasten(0.19, 0.028, 0.009, 0.003), ROS, [0, steg - 0.02, decke + 0.004]).teil(quader(0.082, 0.0025, 0.011), 0xf2ecd8, [0, steg, decke + 0.007]);
    } else {
      const s = umriss([[0, -0.202], [0.09, -0.2], [0.152, -0.162], [0.164, -0.095], [0.138, -0.022], [0.117, 0.035], [0.124, 0.092], [0.149, 0.146], [0.147, 0.186], [0.112, 0.182], [0.076, 0.134], [0.042, 0.102], [-0.036, 0.102], [-0.062, 0.14], [-0.086, 0.206], [-0.12, 0.238], [-0.15, 0.206], [-0.15, 0.132], [-0.126, 0.052], [-0.126, -0.002], [-0.155, -0.07], [-0.166, -0.132], [-0.131, -0.186], [-0.062, -0.205]]);
      d.teil(new THREE.ExtrudeGeometry(s, { depth: dk - 0.016, bevelEnabled: true, bevelSize: 0.0085, bevelThickness: 0.008, bevelSegments: 6, curveSegments: 4 }), farbe, [0, 0, 0.008]);
      const schild = umriss([[0.02, -0.092], [0.075, -0.118], [0.112, -0.135], [0.12, -0.09], [0.096, -0.02], [0.088, 0.03], [0.098, 0.1], [0.112, 0.15], [0.09, 0.138], [0.045, 0.098], [-0.03, 0.098], [-0.066, 0.116], [-0.072, 0.07], [-0.05, 0.0], [-0.046, -0.07]]), PG = farbe === 0x17181b ? 0xeeece4 : farbe === 0xe9d9a8 ? 0x1b1c1f : 0xf0eee6;
      d.teil(new THREE.ExtrudeGeometry(schild, { depth: 0.0018, bevelEnabled: false }), PG, [0, 0, decke - 0.0035]);
      for (const [h, w] of [[0.066, 0], [0.008, 0], [-0.054, 0.16]]) { d.teil(kasten(0.084, 0.017, 0.009, 0.003), PG === 0x1b1c1f ? 0x0e0f10 : 0xfaf8f0, [h === -0.054 ? 0.001 : 0, h, decke + 0.001], [0, 0, w]); for (let i = 0; i < 6; i++) d.teil(new THREE.CylinderGeometry(0.0024, 0.0024, 0.002, 10), 0xb9bec2, [-0.026 + i * 0.0104, h + 0.0085 + (-0.026 + i * 0.0104) * w, decke + 0.006], [Math.PI / 2, 0, 0]); }
      d.teil(kasten(0.078, 0.046, 0.005, 0.002), 0xa8aeb2, [0, steg - 0.03, decke - 0.001]); for (let i = 0; i < 6; i++) d.teil(kasten(0.0088, 0.02, 0.006, 0.002), 0xc3c8cb, [-0.026 + i * 0.0104, steg - 0.012, decke + 0.0035]);
      for (const [u, v] of [[0.074, -0.052], [0.092, -0.088], [0.104, -0.122]]) d.teil(new THREE.CylinderGeometry(0.0085, 0.0112, 0.013, 24), PG === 0x1b1c1f ? 0x222326 : 0xfaf8f0, [u, v, decke + 0.004], [Math.PI / 2, 0, 0]); d.rohr([0.055, -0.03, decke], [0.051, -0.024, decke + 0.016], 0.0022, 0xf5f2e8, 8); d.rohr([-0.045, steg - 0.02, decke + 0.004], [-0.052, steg - 0.028, decke + 0.024], 0.0025, 0xb9bec2, 8).bogen([[-0.052, steg - 0.028, decke + 0.024], [-0.075, steg + 0.02, decke + 0.034], [-0.082, steg + 0.13, decke + 0.036]], 0.0025, 0xb9bec2, 14, 8);
    }
    // Hals, Griffbrett, Bünde, Punkte
    const br = k ? 0.054 : 0.043, breit = (h: number) => br + (k ? 0.008 : 0.013) * THREE.MathUtils.clamp((sattel - h) / 0.45, 0, 1), unten = k ? 0.118 : 0.09, gb = decke + 0.0055, form = new THREE.Shape(); form.moveTo(-breit(unten) / 2, unten); form.lineTo(breit(unten) / 2, unten); form.lineTo(br / 2, sattel); form.lineTo(-br / 2, sattel); form.closePath();
    d.teil(new THREE.ExtrudeGeometry(form, { depth: 0.006, bevelEnabled: false }), brett, [0, 0, gb - 0.006]);
    const HALS = k ? 0x7a4a28 : 0xd0a263; { const n = new THREE.CylinderGeometry(br / 2, br / 2 + 0.004, sattel - hals + 0.012, 24, 1, false, Math.PI / 2, Math.PI); n.scale(1, 1, 0.72); d.teil(n, HALS, [0, (sattel + hals) / 2, gb - 0.0058]); }
    for (let i = 1; i < (k ? 20 : 22); i++) { const h = sattel - 0.65 * (1 - Math.pow(2, -i / 12)); if (h > unten + 0.002) d.teil(quader(breit(h) - 0.001, 0.0017, 0.0016), 0xc9ced0, [0, h, gb + 0.0006]); if (!k && [3, 5, 7, 9, 12, 15, 17, 19].includes(i)) { const m = h + 0.65 * Math.pow(2, -i / 12) * 0.0295; for (const q of i === 12 ? [-0.012, 0.012] : [0]) d.teil(new THREE.CircleGeometry(0.0031, 16), brett === ROS ? 0xeee9da : 0x1b1c1f, [q, m, gb + 0.0004]); } }
    d.teil(quader(br, 0.005, 0.0095), 0xf2ecd8, [0, sattel + 0.0025, gb - 0.002]);
    // Kopfplatte, leicht nach hinten geneigt
    const kopf = new THREE.Shape(), neig = k ? -0.24 : -0.05;
    if (k) { kopf.moveTo(-0.027, 0); kopf.lineTo(-0.036, 0.02); kopf.lineTo(-0.037, 0.175); kopf.quadraticCurveTo(-0.02, 0.182, -0.012, 0.194); kopf.quadraticCurveTo(0, 0.2, 0.012, 0.194); kopf.quadraticCurveTo(0.02, 0.182, 0.037, 0.175); kopf.lineTo(0.036, 0.02); kopf.lineTo(0.027, 0); kopf.closePath(); for (const s of [-1, 1]) { const l = new THREE.Path(); l.absellipse(s * 0.018, 0.045, 0.0062, 0.0062, Math.PI, Math.PI * 2, false); l.absellipse(s * 0.018, 0.15, 0.0062, 0.0062, 0, Math.PI, false); l.closePath(); kopf.holes.push(l); } }
    else { kopf.moveTo(-0.0215, 0); kopf.bezierCurveTo(-0.024, 0.02, -0.034, 0.03, -0.034, 0.04); kopf.lineTo(-0.026, 0.165); kopf.bezierCurveTo(-0.024, 0.19, 0.03, 0.2, 0.044, 0.172); kopf.bezierCurveTo(0.052, 0.146, 0.022, 0.146, 0.026, 0.12); kopf.lineTo(0.026, 0.05); kopf.bezierCurveTo(0.03, 0.03, 0.022, 0.02, 0.0215, 0); }
    const kp = (u: number, v: number, w: number): P => [u, sattel + 0.004 + v * Math.cos(neig) - w * Math.sin(neig), gb - 0.012 + v * Math.sin(neig) + w * Math.cos(neig)];
    d.teil(new THREE.ExtrudeGeometry(kopf, { depth: k ? 0.018 : 0.013, bevelEnabled: false, curveSegments: 10 }), k ? 0x3a2114 : HALS, kp(0, 0, k ? -0.012 : -0.008), [neig, 0, 0]);
    const saiten: [P, P, P][] = [];
    for (let i = 0; i < 6; i++) {
      const xs = (-2.5 + i) * (k ? 0.0118 : 0.0104), xn = (-2.5 + i) * (k ? 0.0086 : 0.007), hoehe = gb + 0.0045; let m: P;
      if (k) { const s = i < 3 ? -1 : 1, v = 0.05 + (i < 3 ? i : 5 - i) * 0.045; m = kp(s * 0.018, v, 0.001); d.rohr(kp(s * 0.004, v, -0.002), kp(s * 0.034, v, -0.002), 0.0038, 0xf2ecd8, 12).rohr(kp(s * 0.034, v, -0.002), kp(s * 0.05, v, -0.002), 0.002, 0xb79a55, 8).teil(kasten(0.016, 0.02, 0.008, 0.003), 0xf0ead8, kp(s * 0.056, v - 0.01, -0.002), [neig, 0, 0]); }
      else { const v = 0.036 + i * 0.0245; m = kp(-0.02 + i * 0.0015, v, 0.009); d.rohr(kp(m[0], v, 0.004), kp(m[0], v, 0.014), 0.0032, 0xb9bec2, 12).rohr(kp(-0.03, v, -0.013), kp(-0.05, v, -0.013), 0.002, 0xb9bec2, 8).teil(kasten(0.014, 0.016, 0.006, 0.003), 0xc9ced0, kp(-0.056, v - 0.008, -0.013), [neig, 0, 0]); }
      saiten.push([[xs, steg, decke + 0.0125], [xn, sattel + 0.002, hoehe - 0.0015], m]);
    }
    saiten.forEach(([a, n, m], i) => { const r = 0.00085 - i * 0.00007, f = k ? (i < 3 ? 0xb99a62 : 0xeae6da) : 0xc3c8cb; d.rohr(a, n, r, f, 5).rohr(n, m, r, f, 5); }); return d;
  }), x, y, z, dreh, {}, 'nah');
}

/** Conga: Fass aus Dauben, Stahlreifen, Spannreifen mit Haken, Fell */
export function conga(b: Bauer, x: number, y: number, z: number, farbe: number, r = 1) {
  setze(b, einmal('conga' + farbe, () => {
    const d = new Ding(), prof: [number, number][] = [[0.098, 0], [0.108, 0.002], [0.118, 0.08], [0.137, 0.22], [0.153, 0.36], [0.16, 0.47], [0.158, 0.57], [0.149, 0.67], [0.14, 0.735], [0.134, 0.738]], faerbe = (u: number, _v: number, w: number) => { const a = Math.floor(((Math.atan2(w, u) / 6.2832 + 1.0001) % 1) * 18), t = new THREE.Color(farbe); return t.multiplyScalar(0.82 + ((a * 7) % 5) * 0.075); };
    for (let i = 0; i < 18; i++) d.teil(new THREE.LatheGeometry(prof.map(([q, h]) => new THREE.Vector2(q, h)), 3, i * 0.34907 + 0.004, 0.341), faerbe); d.dreh([[0.1, 0.002], [0.115, 0.08], [0.134, 0.22], [0.15, 0.36], [0.157, 0.47], [0.146, 0.67], [0.137, 0.73]], 0x1c0f08, [0, 0, 0], 36);
    const H = 0xb3b9bc; for (const [h, q] of [[0.03, 0.1135], [0.26, 0.1435], [0.6, 0.158]]) d.dreh([[q - 0.004, h - 0.012], [q + 0.0015, h - 0.0115], [q + 0.0035, h + 0.0115], [q - 0.004, h + 0.012]], H, [0, 0, 0], 48);
    d.teil(new THREE.TorusGeometry(0.146, 0.0055, 10, 48), H, [0, 0.752, 0], [Math.PI / 2, 0, 0]).teil(new THREE.TorusGeometry(0.1455, 0.0042, 8, 48), 0xd9cba8, [0, 0.741, 0], [Math.PI / 2, 0, 0]);
    d.teil(new THREE.LatheGeometry([[0.1435, 0.742], [0.142, 0.757], [0.134, 0.762], [0.07, 0.7625], [0, 0.7625]].map(([q, h]) => new THREE.Vector2(q, h)), 48), (u, _v, w) => mische(0xe9dfc4, 0xc7b48c, 0.75 * THREE.MathUtils.smoothstep(Math.hypot(u, w), 0.03, 0.15) + 0.18 * Math.sin(u * 60 + 2 * Math.sin(w * 47))));
    for (let i = 0; i < 6; i++) { const w = i * 1.0472 + 0.2, c = Math.cos(w), s = Math.sin(w), p = (q: number, h: number): P => [c * q, h, s * q]; d.bogen([p(0.146, 0.757), p(0.158, 0.76), p(0.166, 0.748), p(0.169, 0.7), p(0.17, 0.6)], 0.0036, H, 14, 8).teil(kasten(0.03, 0.036, 0.016, 0.004), H, p(0.164, 0.598), [0, Math.PI / 2 - w, 0]).teil(new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 6), H, p(0.17, 0.592)); } return d;
  }), x, y, z, r); b.kollision(x, y + 0.4, z, 0.3, 0.8, 0.3, undefined, true);
}

/** Sitzsack mit Lehne nach +z: unten breit aufgelaufen, vorn eine Mulde, Falten zu den Nähten hin */
export function sitzsack(b: Bauer, x: number, y: number, z: number, dreh: number, farbe: number) {
  setze(b, einmal('sitzsack' + farbe, () => {
    const g = new THREE.SphereGeometry(1, 72, 48), p = g.getAttribute('position'), hell = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i), w = p.getZ(i), a = Math.atan2(w, u), oben = Math.max(0, v), unten = Math.max(0, -v), naht = Math.pow(Math.abs(Math.cos(a * 3)), 26) * (1 - Math.pow(Math.abs(v), 6));
      const falte = 0.011 * Math.sin(a * 17 + 3 * Math.sin(v * 5)) * Math.exp(-Math.pow((v + 0.05) * 3.4, 2)) + 0.009 * Math.sin(v * 21 + 2.4 * Math.sin(a * 4)) * (1 - oben) * Math.max(0, -Math.sin(a) + 0.4), q = 1 + falte * 2 - naht * 0.03;
      let X = u * 0.45 * q * (1 + 0.1 * unten), Z = w * 0.47 * q * (1 + 0.08 * unten), Yy = v < 0 ? 0.24 + v * 0.24 : 0.24 + oben * 0.26; if (v < -0.55) Yy = 0.24 - 0.55 * 0.24 - (0.108 * (-v - 0.55)) / 0.45;
      const lehne = THREE.MathUtils.smoothstep(w, -0.12, 0.75) * oben; Yy += lehne * 0.44; Z += lehne * 0.05 - oben * Math.max(0, w) * 0.12; X *= 1 - lehne * 0.42; if (v > 0) Yy -= oben * (0.15 * Math.exp(-(u * u * 4.5 + (w + 0.15) * (w + 0.15) * 6)) + 0.13 * THREE.MathUtils.smoothstep(-w, 0.15, 0.8) * (1 - 0.5 * u * u)); /* Mulde, nach vorn fällt der Sack ab */
      p.setXYZ(i, X, Math.max(0, Yy + falte * 0.6), Z); hell[i] = naht;
    }
    g.computeVertexNormals(); const d = new Ding(), ton = new THREE.Color(farbe);
    d.teil(g, (X, Y2, Z) => ton.clone().multiplyScalar(0.62 + 0.42 * THREE.MathUtils.smoothstep(Y2, 0, 0.3) - 0.16 * Math.exp(-(X * X * 22 + (Z + 0.1) * (Z + 0.1) * 26)) * (Y2 > 0.25 ? 1 : 0)));
    for (let i = 0; i < 6; i++) { /* Kedernähte aus den Nahtlinien der Kugel */ const L: THREE.Vector3[] = [], sp = Math.round((i / 6) * 72 + 6) % 72; for (let r = 0; r <= 40; r++) { const n = r * 73 + sp; L.push(new THREE.Vector3(p.getX(n), p.getY(n) + 0.001, p.getZ(n))); } d.teil(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 60, 0.0042, 6), ton.clone().multiplyScalar(0.72).getHex()); }
    let gi = 0; for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(gi)) gi = i; const gy = p.getY(gi), gz = p.getZ(gi);
    d.bogen([[-0.05, gy - 0.035, gz], [-0.045, gy + 0.03, gz + 0.02], [0.045, gy + 0.03, gz + 0.02], [0.05, gy - 0.035, gz]], 0.009, ton.clone().multiplyScalar(0.6).getHex(), 18, 8); return d;
  }), x, y, z, dreh, { stoff: 'gewebe' }); b.kollision(x, y + 0.3, z, 0.75, 0.6, 0.75, undefined, true);
}

/** Bankierlampe: Messingfuß, Bügel, grüner Glasschirm mit weißem Futter, Zugkette */
export function bankierlampe(b: Bauer, x: number, y: number, z: number, dreh: number) {
  setze(b, einmal('bankier', () => {
    const M = 0xb08a3e, d = new Ding().dreh([[0, 0], [0.086, 0], [0.09, 0.005], [0.086, 0.012], [0.06, 0.018], [0.026, 0.024], [0.014, 0.036], [0.0085, 0.05], [0.0085, 0.2], [0.014, 0.206], [0.014, 0.216], [0.0075, 0.222], [0.0065, 0.3], [0.012, 0.306], [0.01, 0.316], [0, 0.32]], M, [0, 0, 0], 36);
    d.bogen([[0, 0.3, 0], [0, 0.33, -0.025], [0, 0.375, -0.02], [0, 0.392, 0.03], [0, 0.386, 0.045]], 0.0055, M, 20, 10); const schirm = (m: number) => { const g = new THREE.SphereGeometry(1, 40, 12, 0, 6.2832, 0, 1.62), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.05 * m + Math.sign(Math.round(p.getX(i) * 1e4)) * 0.085, p.getY(i) * 0.078 * m, p.getZ(i) * 0.066 * m); g.computeVertexNormals(); return g; };
    d.teil(schirm(1), (_u, v) => mische(0x0f5234, 0x2a8a5c, v / 0.08), [0, 0.305, 0.05], [0.22, 0, 0]); const innen = schirm(0.95); { const ix = innen.index!; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } innen.computeVertexNormals(); } d.teil(innen, 0xf6f2e2, [0, 0.305, 0.05], [0.22, 0, 0]);
    d.teil(new THREE.SphereGeometry(0.01, 16, 12), M, [0, 0.39, 0.036]).teil(new THREE.CapsuleGeometry(0.014, 0.05, 6, 16), 0xfff3cf, [0, 0.318, 0.045], [0, 0, Math.PI / 2]); for (let i = 0; i < 12; i++) d.teil(new THREE.SphereGeometry(0.0018, 8, 6), M, [0.055, 0.29 - i * 0.0052, 0.055]); return d.teil(new THREE.SphereGeometry(0.0055, 12, 8), M, [0.055, 0.225, 0.055]);
  }), x, y, z, dreh);
}

/** Bürodrehsessel mit Armlehnen, Lehne nach -z (man schaut nach +z) */
export function drehsessel(b: Bauer, x: number, y: number, z: number, dreh: number, farbe = 0x24282d) {
  setze(b, einmal('drehsessel' + farbe, () => {
    const d = new Ding(), P1 = 0x202225; for (let i = 0; i < 5; i++) { const w = i * 1.25664 + 0.3, c = Math.cos(w), s = Math.sin(w); d.rohr([0, 0.105, 0], [c * 0.3, 0.07, s * 0.3], 0.02, P1, 12, 0.013).rohr([c * 0.295, 0.075, s * 0.295], [c * 0.295, 0.05, s * 0.295], 0.007, 0x8d9599, 8); for (const q of [-0.013, 0.013]) d.teil(new THREE.CylinderGeometry(0.0255, 0.0255, 0.016, 20), 0x2c2e32, [c * 0.295 - s * q, 0.0255, s * 0.295 + c * q], [Math.PI / 2, 0, w + 1.5708], [1, 1, 1]); }
    d.dreh([[0.034, 0.07], [0.036, 0.12], [0.027, 0.13], [0.025, 0.27], [0.014, 0.272], [0.014, 0.39]], P1, [0, 0, 0], 20).teil(kasten(0.2, 0.035, 0.24, 0.008), P1, [0, 0.39, 0]).rohr([0.1, 0.405, 0.03], [0.24, 0.4, 0.03], 0.005, P1, 8).teil(kasten(0.03, 0.012, 0.03, 0.004), P1, [0.245, 0.394, 0.03]);
    const polster = (br: number, h: number, t: number, wölb: (u: number, w: number) => number) => { const g = new THREE.SphereGeometry(1, 48, 32), p = g.getAttribute('position'), e = (v: number, n: number) => Math.sign(v) * Math.pow(Math.abs(v), n); for (let i = 0; i < p.count; i++) { const u = e(p.getX(i), 0.42), v = e(p.getY(i), 0.6), w = e(p.getZ(i), 0.42); p.setXYZ(i, (u * br) / 2, (v * h) / 2 + wölb(u, w), (w * t) / 2); } g.computeVertexNormals(); return g; };
    d.teil(polster(0.5, 0.085, 0.49, (u, w) => 0.014 * u * u - 0.03 * Math.max(0, w) ** 3 - 0.006), farbe, [0, 0.468, 0.01]); d.teil(kasten(0.44, 0.012, 0.42, 0.004), P1, [0, 0.422, 0.01]);
    d.teil(polster(0.46, 0.07, 0.58, (u, w) => 0.03 * u * u - 0.028 * Math.exp(-((w - 0.45) ** 2) * 6)), farbe, [0, 0.83, -0.255], [Math.PI / 2 - 0.12, 0, 0]).bogen([[0, 0.4, -0.08], [0, 0.4, -0.24], [0, 0.47, -0.3], [0, 0.75, -0.295]], 0.016, P1, 20, 10);
    for (const s of [-1, 1]) d.bogen([[s * 0.1, 0.41, 0], [s * 0.27, 0.42, 0], [s * 0.29, 0.47, 0], [s * 0.29, 0.66, -0.01]], 0.012, P1, 20, 10).teil(kasten(0.07, 0.028, 0.25, 0.01), P1, [s * 0.285, 0.655, 0.02]); return d;
  }), x, y, z, dreh, { stoff: 'gewebe' }); b.kollision(x, y + 0.4, z, 0.5, 0.8, 0.5, undefined, true);
}

/** Umriss des Flügels von oben, Bassseite links. v zählt von den Tasten weg. ein: so weit nach innen gerückt */
function fluegelUmriss(vorn: number, ein = 0): THREE.Vector2[] {
  const s = new THREE.Shape(); s.moveTo(-0.75, vorn); s.lineTo(0.75, vorn); s.lineTo(0.75, 0.05); s.bezierCurveTo(0.75, 0.62, 0.2, 0.55, 0.06, 1.0); s.bezierCurveTo(-0.05, 1.33, -0.75, 1.36, -0.75, 0.86); s.closePath();
  const p = s.getPoints(26); if (p[0].distanceTo(p[p.length - 1]) < 1e-5) p.pop(); if (!ein) return p;
  return p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], n1 = new THREE.Vector2(a.y - q.y, q.x - a.x).normalize(), n2 = new THREE.Vector2(q.y - c.y, c.x - q.x).normalize(), m = n1.clone().add(n2).normalize(); return q.clone().addScaledVector(m, ein / Math.max(0.5, m.dot(n1))); });
}
/** Konzertflügel aus schwarzem Lack: 88 Tasten, Gussrahmen, Saiten, Dämpfer, Pedale, zweiteiliger Deckel, Notenpult und Bank. Spielende sitzen bei +z. */
export function fluegel(b: Bauer, x: number, y: number, z: number, dreh: number) {
  const LACK = 0x0d0e10, GOLD = 0xb48a3e, MESSING = 0xc09a4c, FILZ = 0x7a1420, V = -0.78, OBEN = 0.97;
  const flach = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2), form = (p: THREE.Vector2[], loch?: THREE.Vector2[]) => { const s = new THREE.Shape(p); if (loch) s.holes.push(new THREE.Path([...loch].reverse())); return s; };
  const platte = (s: THREE.Shape, dick: number, fase = 0) => flach(new THREE.ExtrudeGeometry(s, fase ? { depth: dick - 2 * fase, bevelEnabled: true, bevelSize: fase, bevelThickness: fase, bevelSegments: 3, bevelOffset: -fase, curveSegments: 1 } : { depth: dick, bevelEnabled: false })).translate(0, fase, 0), weich = (g: THREE.BufferGeometry) => toCreasedNormals(g, 0.6); // die geschwungene Zarge glänzt sonst in Streifen
  const innen = fluegelUmriss(V, 0.045), weit = (u: number) => { let m = 0; for (let i = 0; i < innen.length; i++) { const a = innen[i], c = innen[(i + 1) % innen.length]; if ((a.x - u) * (c.x - u) <= 0 && a.x !== c.x) m = Math.max(m, a.y + (c.y - a.y) * (u - a.x) / (c.x - a.x)); } return m; };
  setze(b, einmal('fluegelLack', () => {
    const d = new Ding();
    d.teil(weich(platte(form(fluegelUmriss(V), innen), OBEN - 0.64, 0.004)), LACK, [0, 0.64, 0]).teil(platte(form(fluegelUmriss(V, 0.02)), 0.03), 0x15120f, [0, 0.645, 0]);
    // Tastenbett, Backen, Leiste davor, Tastenklappe
    d.teil(kasten(1.5, 0.055, 0.34, 0.012), LACK, [0, 0.632, 0.93]); for (const s of [-1, 1]) d.teil(weich(kasten(0.115, 0.15, 0.32, 0.03)), LACK, [s * 0.692, 0.682, 0.925]).teil(kasten(0.03, 0.05, 0.15, 0.004), LACK, [s * 0.626, 0.686, 0.985]);
    d.teil(kasten(1.27, 0.03, 0.022, 0.006), LACK, [0, 0.686, 1.074]).teil(kasten(1.266, 0.125, 0.016, 0.006), LACK, [0, 0.725, 0.862], [-0.16, 0, 0]).teil(new THREE.CylinderGeometry(0.011, 0.011, 1.266, 14), LACK, [0, 0.852, 0.842], [0, 0, Math.PI / 2]);
    // Deckel: hinten aufgestellt, das vordere Stück zurückgeklappt
    const W = 0.66, KANTE = -0.4, um = fluegelUmriss(V, -0.012), hinten = um.filter((p) => p.y > KANTE), auf = (g: THREE.BufferGeometry, h: number) => g.translate(0.762, h, 0).rotateZ(W).translate(-0.762, OBEN + 0.004, 0);
    hinten.unshift(new THREE.Vector2(0.762, KANTE)); hinten.push(new THREE.Vector2(-0.762, KANTE)); d.teil(weich(auf(platte(form(hinten), 0.022, 0.004), 0)), LACK); d.teil(auf(kasten(1.5, 0.02, 0.37, 0.01).translate(0, 0, -KANTE - 0.2), 0.024), LACK);
    for (const q of [0.25, -0.1, -0.7]) d.teil(auf(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 10).rotateX(Math.PI / 2).translate(-0.758, 0.002, q), 0), MESSING);
    { const l = 1.2; d.rohr([0.715, OBEN - 0.01, 0.12], [-0.762 + Math.cos(W) * l, OBEN + Math.sin(W) * l, 0.12], 0.011, LACK, 12); }
    // Notenpult
    d.teil(kasten(0.86, 0.014, 0.2, 0.01), LACK, [0, OBEN - 0.008, 0.72]).teil(kasten(0.8, 0.27, 0.014, 0.01), LACK, [0, 0.98, 0.806], [-0.25, 0, 0]).teil(kasten(0.8, 0.012, 0.035, 0.005), LACK, [0, 0.978, 0.826]);
    // Beine mit Rollen
    for (const [u, w] of [[-0.62, 0.72], [0.62, 0.72], [-0.33, -0.86]] as [number, number][]) d.dreh([[0, 0.085], [0.03, 0.085], [0.034, 0.1], [0.036, 0.12], [0.03, 0.13], [0.045, 0.42], [0.056, 0.52], [0.05, 0.535], [0.05, 0.55], [0.068, 0.565], [0.07, 0.645]], LACK, [u, 0, w], 28).teil(new THREE.CylinderGeometry(0.03, 0.033, 0.03, 20), MESSING, [u, 0.075, w]).teil(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 20), 0x6b5426, [u + 0.012, 0.032, w], [0, 0, Math.PI / 2]).teil(kasten(0.012, 0.045, 0.024, 0.004), MESSING, [u - 0.006, 0.03, w]);
    // Pedale an der Lyra
    for (const s of [-1, 1]) d.dreh([[0, 0.12], [0.014, 0.12], [0.018, 0.2], [0.012, 0.3], [0.018, 0.42], [0.014, 0.52], [0.022, 0.64]], LACK, [s * 0.085, 0, 0.62], 18).rohr([s * 0.05, 0.17, 0.6], [s * 0.05, 0.6, 0.25], 0.006, LACK, 8); d.teil(kasten(0.27, 0.075, 0.11, 0.02), LACK, [0, 0.055, 0.62]).teil(kasten(0.25, 0.02, 0.09, 0.02), LACK, [0, 0.625, 0.62]);
    // Bank
    for (const s of [-1, 1]) for (const w of [-1, 1]) d.dreh([[0, 0], [0.015, 0], [0.017, 0.02], [0.024, 0.34], [0.027, 0.36], [0.027, 0.4]], LACK, [s * 0.31, 0, 1.65 + w * 0.12], 18); d.teil(kasten(0.72, 0.05, 0.33, 0.012), LACK, [0, 0.375, 1.65]); for (const s of [-1, 1]) d.teil(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 20), LACK, [s * 0.375, 0.4, 1.65], [0, 0, Math.PI / 2]);
    return d;
  }), x, y, z, dreh, { ...DEKO, stoff: 'metall' });
  setze(b, einmal('fluegelInnen', () => {
    const d = new Ding(), t = 0.0235, l0 = -26 * t;
    // 52 weiße und 36 schwarze Tasten, A bis C
    for (let i = 0; i < 52; i++) { const u = l0 + (i + 0.5) * t; d.teil(kasten(t - 0.0011, 0.02, 0.15, 0.002), (_x, h, w) => mische(0xf6f3ea, 0xb9b2a2, (0.012 - h) / 0.02 + (w > 0.0749 ? 0.1 : 0)), [u, 0.694, 0.985]); if (i < 51 && [0, 2, 3, 5, 6].includes(i % 7)) d.teil(kasten(0.0105, 0.013, 0.094, 0.003), 0x101113, [u + t / 2, 0.713, 0.957]); }
    d.teil(quader(1.24, 0.008, 0.012), FILZ, [0, 0.716, 0.9]).teil(quader(0.2, 0.0012, 0.001), 0xc9a85c, [0, 0.795, 0.862], [-0.16, 0, 0]);
    // Resonanzboden aus Fichte, darüber der goldene Gussrahmen mit Streben
    d.teil(flach(new THREE.ShapeGeometry(form(innen))), 0xd2a565, [0, 0.8, 0]); const loch = fluegelUmriss(-0.42, 0.13);
    d.teil(platte(form(fluegelUmriss(V, 0.05), loch), 0.02, 0.003), GOLD, [0, 0.842, 0]); for (const [u, k] of [[-0.36, 0.13], [-0.02, 0.06], [0.24, 0.02], [0.47, 0]] as [number, number][]) d.rohr([u, 0.858, 0.44], [u - k, 0.858, -weit(u - k) + 0.1], 0.013, GOLD, 8);
    for (let i = 0; i < 9; i++) { const u = -0.52 + i * 0.125, v = weit(u) - 0.066; if (v > 0) d.teil(new THREE.CylinderGeometry(0.017, 0.017, 0.003, 18), 0x4a3414, [u, 0.8635, -v]); }
    // Stimmwirbel, Filzstreifen, Saiten: Bass kupferumsponnen und schräg darüber, der Rest blank
    d.teil(quader(1.34, 0.004, 0.03), FILZ, [0, 0.864, 0.49]); const N = 74;
    for (let i = 0; i < N; i++) {
      const bass = i < 20, u = bass ? -0.62 + i * 0.0165 : -0.27 + (i - 20) * 0.0172, zu = bass ? u + 0.2 + i * 0.004 : u - 0.1 * (1 - (i - 20) / 54), h = bass ? 0.893 : 0.876, e = weit(zu) - 0.085;
      d.rohr([u, h, 0.56 + (i % 3) * 0.032], [u, h, 0.47], 0.0011, 0xb9bec2, 3).rohr([u, h, 0.47], [zu, h, -e], bass ? 0.0024 - i * 0.00004 : 0.0014, bass ? 0xa8683a : 0xc3c8cb, bass ? 5 : 3); d.teil(new THREE.CylinderGeometry(0.0034, 0.0034, 0.03, 7), 0x8f979c, [u, 0.88, 0.56 + (i % 3) * 0.032]);
      if (i < 62) d.teil(quader(bass ? 0.011 : 0.013, 0.022, 0.05), LACK, [u + (zu - u) * 0.14, h + 0.015, 0.4 - (bass ? 0 : 0.015)]).teil(quader(0.009, 0.004, 0.044), 0xefe9dc, [u + (zu - u) * 0.14, h + 0.002, 0.4 - (bass ? 0 : 0.015)]);
    }
    const steg = [-0.2, 0, 0.2, 0.4, 0.6].map((u) => new THREE.Vector3(u - 0.03, 0.862, -(weit(u) * 0.72 - 0.05))); d.teil(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(steg), 40, 0.01, 6), 0x8a5a30);
    for (const s of [-1, 0, 1]) d.bogen([[s * 0.062, 0.095, 0.66], [s * 0.062, 0.085, 0.72], [s * 0.062, 0.066, 0.77]], 0.006, MESSING, 10, 8).teil(new THREE.SphereGeometry(1, 20, 12), MESSING, [s * 0.062, 0.064, 0.785], [0.2, 0, 0], [0.021, 0.006, 0.036]);
    // Noten: zwei Seiten mit Systemen, Takten und Köpfen
    for (const s of [-1, 1]) {
      const auf = (u: number, v: number, h: number): P => [u, 0.992 + v * Math.cos(0.25) + h * Math.sin(0.25), 0.8175 - v * Math.sin(0.25) + h * Math.cos(0.25)], R: P = [-0.25, 0, 0], m = s * 0.108; d.teil(quader(0.21, 0.29, 0.0012), 0xf7f4ea, auf(m, 0.145, 0), R);
      for (let k = 0; k < 6; k++) { const v0 = 0.034 + k * 0.042; for (let q = 0; q < 5; q++) d.teil(new THREE.PlaneGeometry(0.18, 0.0006), 0x55524c, auf(m, v0 + q * 0.0042, 0.001), R); for (let q = 0; q < 5; q++) d.teil(new THREE.PlaneGeometry(0.0007, 0.0168), 0x3a3834, auf(m - 0.09 + q * 0.045, v0 + 0.0084, 0.0011), R);
        for (let q = 0; q < 12; q++) { const w = Math.sin(q * 2.1 + k * 3.7 + s) * 0.5 + 0.5, v = v0 + Math.round(w * 8) * 0.0021, u = m - 0.082 + q * 0.0146; d.teil(new THREE.CircleGeometry(0.0023, 8), 0x16161a, auf(u, v, 0.0012), R).teil(new THREE.PlaneGeometry(0.0006, 0.012), 0x16161a, auf(u + 0.0021, v + 0.006, 0.0012), R); } }
    }
    return d;
  }), x, y, z, dreh, {}, 'nah');
  // Polster mit Knöpfen
  setze(b, einmal('fluegelPolster', () => {
    const d = new Ding(), g = new THREE.PlaneGeometry(0.7, 0.32, 56, 26).rotateX(-Math.PI / 2), p = g.getAttribute('position'), K: [number, number][] = []; for (let i = 0; i < 5; i++) for (const w of [-0.075, 0.075]) K.push([-0.26 + i * 0.13, w]);
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), w = p.getZ(i), rand = Math.min(1, Math.min(0.35 - Math.abs(u), 0.16 - Math.abs(w)) / 0.04); let h = 0.074 * Math.sqrt(1 - (1 - rand) ** 2); for (const [a, c] of K) h -= 0.02 * Math.exp(-((u - a) ** 2 + (w - c) ** 2) / 0.0006); p.setY(i, Math.max(0, h)); } g.computeVertexNormals();
    d.teil(g, 0x1b1c1f, [0, 0.424, 1.65]); for (const [a, c] of K) d.teil(new THREE.SphereGeometry(0.008, 10, 6), 0x26282c, [a, 0.424 + 0.055, 1.65 + c], [0, 0, 0], [1, 0.5, 1]); return d;
  }), x, y, z, dreh, {});
}

// ---------- Schulsachen auf den Tischen. Alle liegen auf Höhe 0, Leserichtung +z ----------
const STIFTE = [0xc99a2e, 0x2f5f96, 0xa8322c, 0x3c7a52, 0x23262b, 0xc7622c];
/** Bleistift, sechskantig, mit gespitztem Holz und Radierer. Liegt entlang x, Spitze bei +x */
const bleistift = (d: Ding, farbe: number, ort: P, w = 0, l = 0.172, dick = 0.0037) => {
  const p = (u: number, h = 0): P => [ort[0] + Math.cos(w) * u, ort[1] + dick + h, ort[2] - Math.sin(w) * u], a = -l / 2;
  d.rohr(p(a + 0.018), p(a + l - 0.024), dick, farbe, 6).rohr(p(a + 0.008), p(a + 0.018), dick * 1.02, 0xb9b08c, 10).rohr(p(a), p(a + 0.008), dick * 0.94, 0xc98a82, 10).rohr(p(a + l - 0.024), p(a + l - 0.005), dick * 0.98, 0xdcb887, 10, dick * 0.3).rohr(p(a + l - 0.005), p(a + l), dick * 0.3, farbe, 8, 0.0003);
};
/** Kugelschreiber mit Clip */
const kuli = (d: Ding, farbe: number, ort: P, w: number) => { const p = (u: number, h = 0): P => [ort[0] + Math.cos(w) * u, ort[1] + 0.0048 + h, ort[2] - Math.sin(w) * u]; d.rohr(p(-0.066), p(0.05), 0.0048, farbe, 14).rohr(p(0.05), p(0.066), 0.0046, 0xb9bec2, 12, 0.0014).rohr(p(-0.074), p(-0.066), 0.0024, 0xb9bec2, 10).rohr(p(-0.064, 0.0062), p(-0.026, 0.0056), 0.0012, 0xb9bec2, 6); };
/** Heft: aufgeschlagen mit gewölbten Seiten und Schrift oder zu, mit Etikett */
const heft = (offen: boolean, farbe: number, art: number, schrift = false) => einmal(`heft${offen}${schrift ? '' : farbe}${art}${schrift}`, () => {
  const d = new Ding(), B = offen ? 0.148 : 0.205, H = offen ? 0.208 : 0.29; // offen A5, zu A4
  if (!offen) {
    d.teil(kasten(B, 0.0052, H, 0.0008), farbe).teil(quader(B - 0.004, 0.0034, H - 0.006), 0xf1eee4, [0.0036, 0.0026, 0]); d.teil(kasten(0.092, 0.0007, 0.052, 0.0003), 0xf5f2e8, [0.015, 0.0052, -0.07]); for (let i = 0; i < 3; i++) d.teil(quader(0.07 - i * 0.012, 0.0002, 0.0012), i ? 0x33476e : 0x9a978e, [0.012 - i * 0.004, 0.006, -0.085 + i * 0.013]);
    return d;
  }
  const hoch = (u: number) => { const t = Math.min(1, Math.abs(u) / B); return 0.0035 + 0.0105 * Math.sin(Math.min(1, t * 2.6) * Math.PI / 2) * (1 - t * 0.72) - 0.0028 * Math.exp(-t * 26); };
  for (const s of [-1, 1]) {
    if (!schrift) {
    d.teil(quader(B, 0.0016, H + 0.004), farbe, [s * (B / 2 + 0.001), 0.0008, 0]);
    const g = new THREE.PlaneGeometry(B, H, 14, 1).rotateX(-Math.PI / 2), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const u = p.getX(i) + B / 2; p.setXYZ(i, s * u, hoch(u), p.getZ(i)); } if (s < 0) { const x = g.index!; for (let i = 0; i < x.count; i += 3) { const a = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, a); } } g.computeVertexNormals();
    d.teil(g, (u) => mische(0xf6f3ea, 0xcfcabb, Math.exp(-Math.abs(u) * 90)));
    for (const w of [-1, 1]) { const v: number[] = [], ix: number[] = []; for (let i = 0; i <= 14; i++) { const u = (i / 14) * B; v.push(s * u, 0.0016, w * H / 2, s * u, hoch(u), w * H / 2); if (i) { const b = i * 2, f = s * w > 0; ix.push(...(f ? [b - 2, b, b - 1, b, b + 1, b - 1] : [b - 2, b - 1, b, b, b - 1, b + 1])); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(ix); q.computeVertexNormals(); d.teil(q, 0xe2ddd0); }
    d.teil(quader(0.0006, hoch(B) - 0.0016, H), 0xe2ddd0, [s * B, hoch(B) / 2 + 0.0008, 0]);
    continue; }
    // Zeilen folgen der Wölbung; geschrieben ist links alles, rechts nur ein Teil
    const zeile = (z: number, u0: number, u1: number, dick: number, f: number, h: number, krakel = 0) => { const n = krakel ? Math.max(3, Math.round((u1 - u0) / 0.0035)) : 6, v: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * (i / n), k = krakel ? (i % 2 ? 1 : -1) * (0.5 + 0.5 * Math.sin(i * 2.4 + z * 900)) * krakel : 0; v.push(s * u, hoch(u) + h, z + k - dick, s * u, hoch(u) + h, z + k + dick); if (i) { const b = i * 2; ix.push(...(s > 0 ? [b - 2, b - 1, b, b, b - 1, b + 1] : [b - 2, b, b - 1, b, b + 1, b - 1])); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(ix); q.computeVertexNormals(); d.teil(q, f); };
    const bis = s < 0 ? 15 : 4 + ((art * 5) % 7);
    for (let i = 0; i < 16; i++) { const z = -0.084 + i * 0.0116; zeile(z, 0.014, B - 0.006, 0.0002, 0xb4c3d6, 0.0002); if (i < bis && (i * 7 + art) % 9 !== 4) { const a = s > 0 ? 0.024 : 0.018, e = (i * 13 + art * 5) % 6 === 0 ? 0.07 : B - 0.02 - ((i * 29 + art * 3) % 5) * 0.007; let u = a; for (let w = 0; u < e; w++) { const l = 0.012 + ((i * 5 + w * 7 + art) % 5) * 0.0045; zeile(z - 0.0024, u, Math.min(e, u + l), 0.00085, i === 0 ? 0x9c2f2a : 0x2b3f6b, 0.0004, 0.0013); u += l + 0.005; } } }
    zeile(-0.096, 0.014, 0.05, 0.0004, 0x2b3f6b, 0.0004, 0.001);
  }
  return d;
});
/** Schulbuch mit festem Einband, Buchblock und Titelfeld */
const schulbuch = (farbe: number) => einmal('schulbuch' + farbe, () => { const d = new Ding(), hell = new THREE.Color(farbe).lerp(new THREE.Color(0xf4efe2), 0.72).getHex(), dunkel = new THREE.Color(farbe).multiplyScalar(0.6).getHex(); d.teil(kasten(0.18, 0.002, 0.25, 0.0005), farbe).teil(quader(0.17, 0.018, 0.242), (_x, h) => mische(0xf0ebdd, 0xd2cbb8, 0.5 + 0.5 * Math.sin(h * 9000)), [0.0035, 0.011, 0]).teil(kasten(0.18, 0.002, 0.25, 0.0005), farbe, [0, 0.02, 0]).rohr([-0.0895, 0.011, -0.125], [-0.0895, 0.011, 0.125], 0.011, farbe, 14); d.teil(quader(0.13, 0.0004, 0.045), hell, [0.008, 0.0223, -0.07]).teil(quader(0.09, 0.0004, 0.006), dunkel, [0, 0.0227, -0.076]).teil(quader(0.06, 0.0004, 0.004), dunkel, [-0.015, 0.0227, -0.062]).teil(new THREE.CylinderGeometry(0.036, 0.036, 0.0005, 32), hell, [0.03, 0.0223, 0.045]).teil(new THREE.CylinderGeometry(0.02, 0.02, 0.0005, 28), dunkel, [0.012, 0.0227, 0.06]); return d; });
/** Federpenal, Zipp halb offen, Stifte schauen heraus */
const penal = (farbe: number) => einmal('penal' + farbe, () => {
  const d = new Ding(), g = new THREE.CapsuleGeometry(1, 2.4, 7, 22).rotateZ(Math.PI / 2), p = g.getAttribute('position'), dunkel = new THREE.Color(farbe).multiplyScalar(0.62).getHex();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 2.2, h = p.getY(i), w = p.getZ(i), knick = 1 + 0.035 * Math.sin(x * 14 + w * 3) + 0.025 * Math.sin(x * 31 + 2), spalt = x > -0.05 && x < 0.72 ? Math.exp(-((w / 0.2) ** 2)) * Math.max(0, h) * 0.28 * Math.sin(((x + 0.05) / 0.77) * Math.PI) : 0; p.setXYZ(i, x * 0.108, Math.max(0.0005, 0.024 + h * 0.028 * knick - spalt * 0.05), w * 0.034 * knick); } g.computeVertexNormals();
  d.teil(g, (x, h, w) => mische(farbe, 0x0d0e10, x > 0 && x < 0.074 && h > 0.02 && Math.abs(w) < 0.0065 * Math.sin((x / 0.074) * Math.PI) ? 0.85 : 0.16 * Math.sin(x * 300) ** 2 * (h < 0.03 ? 1 : 0.3)));
  const oben = (x: number) => 0.0525 - Math.max(0, Math.abs(x) - 0.06) * 0.35; for (let i = 0; i < 28; i++) { const x = -0.086 + i * 0.0063, offen = x > 0 && x < 0.074 ? 0.0068 * Math.sin((x / 0.074) * Math.PI) : 0; for (const s of [-1, 1]) d.teil(quader(0.0019, 0.0016, 0.0026), 0xb39a5c, [x, oben(x) - (offen ? 0.0035 : 0), s * (0.0012 + offen)]); }
  d.teil(kasten(0.01, 0.004, 0.0075, 0.001), 0xb39a5c, [0.0, 0.0535, 0]).teil(kasten(0.02, 0.0016, 0.005, 0.0006), 0xb39a5c, [-0.013, 0.0565, 0.002], [0, 0.4, 0.1]).teil(quader(0.012, 0.018, 0.0012), dunkel, [-0.1, 0.028, 0.012], [0, 0.6, 0]);
  [[0.02, 0.24, 0], [0.035, 0.38, 4], [0.048, 0.18, 2]].forEach(([x, k, f], i) => d.rohr([x, 0.036, -0.003 + i * 0.003], [x + Math.sin(k) * 0.05 + 0.028, 0.036 + 0.034, -0.004 + i * 0.004], 0.0036, STIFTE[f], 6).rohr([x + Math.sin(k) * 0.05 + 0.028, 0.07, -0.004 + i * 0.004], [x + Math.sin(k) * 0.05 + 0.04, 0.0795, -0.0045 + i * 0.0045], 0.0035, i === 1 ? 0xb9bec2 : 0xdcb887, 10, 0.0007));
  return d;
});
const flasche = (farbe: number) => einmal('trinkflasche' + farbe, () => { const d = new Ding(); d.dreh([[0, 0], [0.031, 0], [0.0335, 0.003], [0.0335, 0.128], [0.0325, 0.142], [0.026, 0.158], [0.0215, 0.166], [0.0215, 0.172]], farbe, [0, 0, 0], 36).dreh([[0.0225, 0.168], [0.0255, 0.17], [0.0255, 0.194], [0.0235, 0.198], [0, 0.199]], 0x25282c, [0, 0, 0], 32).dreh([[0.0342, 0.008], [0.0346, 0.01], [0.0346, 0.014], [0.0336, 0.016]], 0x25282c, [0, 0, 0], 36); d.bogen([[-0.019, 0.194, 0], [-0.016, 0.212, 0], [0, 0.22, 0], [0.016, 0.212, 0], [0.019, 0.194, 0]], 0.003, 0x25282c, 16, 8); return d; });
const lineal = () => einmal('lineal', () => { const d = new Ding().teil(kasten(0.31, 0.0022, 0.032, 0.0006), 0xc8d3d2); for (let i = 0; i <= 60; i++) d.teil(quader(0.0005, 0.0002, i % 10 === 0 ? 0.009 : i % 2 ? 0.0035 : 0.0058), 0x23262b, [-0.15 + i * 0.005, 0.0023, -0.0155 + (i % 10 === 0 ? 0.0045 : i % 2 ? 0.00175 : 0.0029)]); return d; });
const kleber = () => einmal('kleber', () => new Ding().dreh([[0, 0], [0.012, 0], [0.0125, 0.001], [0.0125, 0.056], [0.0118, 0.057]], 0xd8b13a, [0, 0, 0], 26).dreh([[0.0118, 0.057], [0.0128, 0.058], [0.0128, 0.083], [0.0112, 0.086], [0, 0.0863]], 0xa82f28, [0, 0, 0], 26).dreh([[0.01262, 0.014], [0.01262, 0.044]], 0xf1eee4, [0, 0, 0], 26));
const spitzer = () => einmal('spitzer', () => new Ding().teil(kasten(0.025, 0.011, 0.015, 0.0012), 0xb4babd).teil(kasten(0.022, 0.0009, 0.009, 0.0003), 0xd9dde0, [0, 0.0112, 0.0015], [0.12, 0, 0]).teil(new THREE.CylinderGeometry(0.0019, 0.0019, 0.0012, 12), 0x6e757a, [0.002, 0.0126, 0.0015]).teil(kasten(0.044, 0.013, 0.021, 0.004), 0xe9e4d8, [0.052, 0, 0.012], [0, 0.5, 0]).teil(kasten(0.029, 0.0135, 0.0215, 0.003), 0x3b6a9c, [0.0585, 0, 0.0085], [0, 0.5, 0]));
/** Ein Arbeitsplatz: Heft, Stift und je nach Platz Penal, Buch, Flasche, Lineal, Kleinteile. dreh: 0 = wer hier sitzt, sitzt bei +z */
export function schulsachen(b: Bauer, x: number, y: number, z: number, saat: number, dreh = 0) {
  const f = [0x94463c, 0x4a6680, 0xb39a5a, 0x50705f, 0x665a78], w = (((saat * 37) % 100) / 100 - 0.5) * 0.5, C = Math.cos(dreh), D = Math.sin(dreh), lege = (g: Fertig, u: number, v: number, d: number, weite: '' | 'nah' = 'nah', h = 0) => setze(b, g, x + u * C + v * D, y + h, z - u * D + v * C, d + dreh, {}, weite);
  const offen = saat % 4 !== 2; lege(heft(offen, f[(saat * 3 + 1) % 5], saat % 3), 0, 0.03, w, ''); if (offen) lege(heft(true, 0, saat % 3, true), 0, 0.03, w);
  lege(einmal('stift' + (saat % 6), () => { const d = new Ding(); if (saat % 2) kuli(d, STIFTE[saat % 6], [0, 0, 0], 0); else bleistift(d, STIFTE[saat % 6], [0, 0, 0]); return d; }), offen ? 0.075 : 0.04, 0.055, w + 0.5 + (saat % 3) * 0.3, 'nah', offen ? 0.0095 : 0.0056);
  if (saat % 5 === 2) lege(flasche([0x5d7079, 0x7c8a80, 0x3b4550][saat % 3]), -0.255, -0.17, saat, '');
  if (saat % 2) lege(schulbuch(f[saat % 5]), 0.245, 0, -w * 0.5, '');
  if (saat % 3 !== 1) lege(penal(f[(saat + 2) % 5]), -0.03, -0.195, w * 0.6 + 0.08, '');
  if (saat % 4 === 3) lege(lineal(), 0, 0.185, w * 0.3 + 0.04); if (saat % 3 === 1) { lege(spitzer(), 0.05, -0.18, saat); lege(kleber(), -0.02, -0.19, 0); }
}
