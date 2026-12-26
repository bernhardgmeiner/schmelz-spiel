// Dinge, vor denen man stehen bleibt: Fahrräder, Mülltonne, Globus, Mikroskop, Vogelscheuche.
// Jedes Ding wird aus vielen Teilen zu einem einzigen Netz mit Eckfarben verschmolzen und erst dann dem Bauer gegeben.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bildSpaeter, zaehme, type Bauer, type BauOpt } from './bauer';
import { beleuchte, gemeinsam } from './stoffe';

export type P = [number, number, number];
const V = (p: P) => new THREE.Vector3(...p);
/** Farbe je Eckpunkt aus der Lage vor dem Einbau */
export type Farbwahl = number | ((x: number, y: number, z: number) => THREE.Color);
export class Ding {
  private teile: THREE.BufferGeometry[] = [];
  teil(g: THREE.BufferGeometry, farbe: Farbwahl, ort: P = [0, 0, 0], dreh: P = [0, 0, 0], mass: P = [1, 1, 1]) {
    const q = g.index ? g.clone() : mergeVertices(g.clone()), wahl = typeof farbe === 'function' ? Array.from({ length: q.getAttribute('position').count }, (_, i) => zaehme((farbe as (x: number, y: number, z: number) => THREE.Color)(q.getAttribute('position').getX(i), q.getAttribute('position').getY(i), q.getAttribute('position').getZ(i)))) : null; q.applyMatrix4(new THREE.Matrix4().compose(V(ort), new THREE.Quaternion().setFromEuler(new THREE.Euler(...dreh)), V(mass)));
    for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n);
    const n = q.getAttribute('position').count, eins = wahl ? null : zaehme(new THREE.Color(farbe as number)), f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const c = eins ?? wahl![i]; f[i * 3] = c.r; f[i * 3 + 1] = c.g; f[i * 3 + 2] = c.b; }
    q.setAttribute('color', new THREE.BufferAttribute(f, 3)); this.teile.push(q); return this;
  }
  rohr(a: P, e: P, r: number, farbe: number, seiten = 10, r2 = r) {
    const A = V(a), E = V(e), d = E.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), seiten);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.teil(g, farbe, A.add(E).multiplyScalar(0.5).toArray() as P);
  }
  bogen(p: P[], r: number, farbe: number, stuecke = 14, seiten = 8) { return this.teil(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(V)), stuecke, r, seiten), farbe); }
  dreh(profil: [number, number][], farbe: number, ort: P = [0, 0, 0], seiten = 32, neig: P = [0, 0, 0]) { return this.teil(new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), seiten), farbe, ort, neig); }
  fertig() { const g = mergeGeometries(this.teile)!, farben = g.getAttribute('color').array as Float32Array; return { g, farben }; }
}
export const setze = (b: Bauer, d: { g: THREE.BufferGeometry; farben: Float32Array }, x: number, y: number, z: number, w = 0, opt: BauOpt = {}, weite: '' | 'nah' | 'fern' = '') =>
  b.form(d.g, new THREE.Matrix4().makeRotationY(w).setPosition(x, y, z), 0xffffff, { kollision: false, verlauf: false, ...opt, farben: d.farben }, weite);

const SCHWARZ = 0x1d2024, GUMMI = 0x26282b, SILBER = 0xb9bec2, CHROM = 0xd2d6d8;
/** Stadtrad, Vorderrad Richtung +z. fein: Speichen, Kette, Bremsen */
function rad(farbe: number, fein: boolean, schnee: boolean, lenk: number) {
  const d = new Ding(), H = 0.345, HZ = -0.52, VZ = 0.53, um = fein ? 32 : 14, q = fein ? 6 : 4;
  const laufrad = (z: number, w: number) => {
    const ort: P = [0, H, z], n: P = [0, Math.PI / 2 + w, 0];
    d.teil(new THREE.TorusGeometry(0.325, 0.02, q, um), GUMMI, ort, n); if (!fein) return;
    d.teil(new THREE.TorusGeometry(0.302, 0.0095, 4, um), SILBER, ort, n, [1, 1, 1.5]); d.teil(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 12), SILBER, ort, [0, w, Math.PI / 2]);
    for (let i = 0; i < 20; i++) { const v = (i / 20) * 6.283, s = i % 2 ? 1 : -1, t = v + (i % 4 < 2 ? 0.5 : -0.5), p = (r: number, u: number, x: number): P => { const zz = Math.cos(u) * r; return [x * Math.cos(w) + zz * Math.sin(w), H + Math.sin(u) * r, z + zz * Math.cos(w) - x * Math.sin(w)]; }; d.rohr(p(0.02, t, s * 0.03), p(0.3, v, 0), 0.0013, CHROM, 3); }
  };
  laufrad(HZ, 0); laufrad(VZ, lenk);
  const T: P = [0, 0.31, -0.08], S: P = [0, 0.8, -0.24], KO: P = [0, 0.92, 0.3], KU: P = [0, 0.75, 0.36], r = 0.0165, s = fein ? 8 : 5;
  d.rohr(T, S, r, farbe, s).rohr([0, 0.76, -0.227], [0, 0.87, 0.318], r * 0.95, farbe, s).rohr(T, [0, 0.79, 0.345], r * 1.2, farbe, s).rohr(KU, KO, r * 1.25, farbe, s);
  for (const x of [-0.055, 0.055]) d.rohr([x * 0.6, 0.31, -0.1], [x, H, HZ], 0.009, farbe, s).rohr([x * 0.3, 0.76, -0.227], [x, H, HZ], 0.0075, farbe, s);
  const cs = Math.cos(lenk), sn = Math.sin(lenk), dr = (x: number, y: number, z: number): P => [x * cs + z * sn, y, VZ - 0.1 + z * cs - x * sn]; // alles, was sich mitlenkt
  for (const x of [-0.05, 0.05]) d.bogen([dr(x * 0.6, 0.74, -0.065), dr(x, 0.6, -0.02), dr(x, H, 0.1)], 0.0105, farbe, 8, s);
  d.rohr(dr(0, 0.735, -0.065), dr(0, 0.755, -0.07), 0.034, farbe, s).rohr(KO, dr(0, 1.0, -0.15), 0.013, SILBER, s);
  d.bogen([dr(-0.29, 0.995, -0.28), dr(-0.23, 1.01, -0.17), dr(-0.1, 1.0, -0.13), dr(0.1, 1.0, -0.13), dr(0.23, 1.01, -0.17), dr(0.29, 0.995, -0.28)], 0.011, SILBER, fein ? 26 : 10, s);
  for (const x of [-1, 1]) d.rohr(dr(x * 0.25, 1.005, -0.2), dr(x * 0.297, 0.993, -0.295), 0.0165, SCHWARZ, s);
  d.rohr(S, [0, 0.92, -0.279], 0.0125, SILBER, s); // Stütze und Sattel
  const sattel = new THREE.SphereGeometry(1, fein ? 14 : 8, fein ? 9 : 5), p = sattel.getAttribute('position'); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), b = THREE.MathUtils.lerp(0.085, 0.022, THREE.MathUtils.smoothstep(z, -0.6, 0.75)); p.setXYZ(i, p.getX(i) * b, p.getY(i) * (p.getY(i) > 0 ? 0.028 : 0.04) * (1 - 0.35 * Math.max(0, z)), z * 0.135); } sattel.computeVertexNormals(); d.teil(sattel, SCHWARZ, [0, 0.945, -0.27]);
  for (const [z, von, bis, w] of [[HZ, 0.8, 3.05, 0], [VZ, 0.75, 2.9, lenk]]) d.teil(new THREE.TorusGeometry(0.362, 0.026, fein ? 5 : 4, fein ? 18 : 7, bis - von).rotateZ(von), 0x2b2f33, [0, H, z], [0, -Math.PI / 2 + w, 0], [1, 1, 1]); // Kotflügel
  d.rohr([-0.05, 0.725, -0.36], [-0.05, 0.725, -0.74], 0.006, SCHWARZ, 6).rohr([0.05, 0.725, -0.36], [0.05, 0.725, -0.74], 0.006, SCHWARZ, 6).rohr([-0.05, 0.72, -0.62], [-0.06, H, HZ], 0.005, SCHWARZ, 6).rohr([0.05, 0.72, -0.62], [0.06, H, HZ], 0.005, SCHWARZ, 6);
  if (fein) {
    for (let i = 0; i < 5; i++) d.rohr([-0.05, 0.728, -0.4 - i * 0.08], [0.05, 0.728, -0.4 - i * 0.08], 0.005, SCHWARZ, 6);
    d.teil(new THREE.TorusGeometry(0.085, 0.006, 6, 30), 0x54585c, [0.055, 0.31, -0.08], [0, Math.PI / 2, 0]); for (let i = 0; i < 5; i++) { const v = i * 1.257; d.rohr([0.055, 0.31, -0.08], [0.055, 0.31 + Math.sin(v) * 0.085, -0.08 + Math.cos(v) * 0.085], 0.006, 0x54585c, 6); }
    d.teil(new THREE.TorusGeometry(0.036, 0.007, 6, 18), 0x54585c, [0.05, H, HZ], [0, Math.PI / 2, 0]); d.rohr([0.055, 0.396, -0.09], [0.052, H + 0.037, HZ], 0.0042, 0x3a3d40, 5).rohr([0.055, 0.225, -0.085], [0.052, H - 0.037, HZ], 0.0042, 0x3a3d40, 5);
    d.rohr([-0.075, 0.31, -0.08], [0.075, 0.31, -0.08], 0.012, SILBER, 10); for (const x of [-1, 1]) { const y = 0.31 - x * 0.12, z = -0.08 + x * 0.12; d.rohr([x * 0.075, 0.31, -0.08], [x * 0.085, y, z], 0.0085, SILBER, 8); d.teil(new THREE.BoxGeometry(0.09, 0.02, 0.07), SCHWARZ, [x * 0.135, y, z]); }
    for (const x of [-1, 1]) d.bogen([dr(x * 0.2, 0.995, -0.14), dr(x * 0.24, 0.985, -0.14), dr(x * 0.285, 0.972, -0.23)], 0.004, SILBER, 6, 6).bogen([dr(x * 0.19, 1.0, -0.14), dr(x * 0.1, 1.05, 0.02), dr(x * 0.02, 0.9, 0.02), dr(x * 0.012, 0.75, -0.04)], 0.0024, SCHWARZ, 9, 4);
    d.dreh([[0, 0], [0.03, 0.004], [0.034, 0.03], [0.02, 0.06], [0, 0.065]], SCHWARZ, dr(0, 0.86, 0.01), 16, [-Math.PI / 2, 0, 0]).teil(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 18), 0xe9eef0, dr(0, 0.86, 0.018), [Math.PI / 2, 0, 0]);
    d.teil(new THREE.BoxGeometry(0.075, 0.035, 0.02), 0xb3202a, [0, 0.715, -0.755]); d.rohr([-0.06, 0.3, -0.3], [-0.17, 0.012, -0.24], 0.008, SILBER, 8); // Rücklicht, Ständer
    d.teil(new THREE.SphereGeometry(0.026, 14, 8, 0, 6.29, 0, 1.57), CHROM, dr(-0.14, 1.012, -0.14)); // Klingel
  }
  if (schnee) { const k = new THREE.SphereGeometry(1, fein ? 16 : 6, fein ? 8 : 4, 0, 6.29, 0, Math.PI / 2); d.teil(k, 0xeef2f6, [0, 0.957, -0.3], [0, 0, 0], [0.075, 0.03, 0.09]); d.teil(k, 0xeef2f6, [0, 0.73, -0.55], [0, 0, 0], [0.058, 0.028, 0.19]); }
  return d.fertig();
}
const raeder = new Map<string, ReturnType<typeof rad>>();
export function fahrrad(b: Bauer, x: number, z: number, farbe: number, dreh: number, winter: boolean, lenk = 0.25) {
  const hole = (fein: boolean) => { const k = `${farbe}|${fein}|${winter}|${lenk}`; let r = raeder.get(k); if (!r) raeder.set(k, (r = rad(farbe, fein, winter, lenk))); return r; };
  setze(b, hole(true), x, 0, z, dreh, {}, 'nah'); setze(b, hole(false), x, 0, z, dreh, {}, 'fern');
}

/** Öffentlicher Mistkübel: Blechtonne mit Sicken, Haube auf Stützen, Einwurf ringsum */
export function mistkuebel(b: Bauer, x: number, z: number, winter: boolean) {
  const d = new Ding(), G = 0x4b545b, wand: [number, number][] = [[0, 0.05], [0.2, 0.05], [0.215, 0.07]];
  for (let i = 0; i <= 20; i++) { const h = 0.08 + i * 0.0355, sicke = [0.24, 0.64].some((q) => Math.abs(h - q) < 0.02) ? 0.008 : 0; wand.push([0.216 + (h - 0.08) * 0.03 + sicke, h]); }
  wand.push([0.25, 0.795], [0.252, 0.81], [0.244, 0.82], [0.23, 0.815], [0.226, 0.7], [0, 0.66]); d.dreh(wand, G, [0, 0, 0], 40); d.dreh([[0.17, 0], [0.18, 0.012], [0.12, 0.05]], 0x2a2f33, [0, 0, 0], 28);
  d.dreh([[0.236, 0.822], [0.234, 0.74], [0.262, 0.745], [0.262, 0.8], [0.252, 0.824], [0.236, 0.826]], 0x23262a, [0, 0, 0], 36); // Sackrand
  for (let i = 0; i < 4; i++) { const w = i * 1.571 + 0.78, c = Math.cos(w), s = Math.sin(w); d.rohr([c * 0.236, 0.78, s * 0.236], [c * 0.236, 1.0, s * 0.236], 0.011, SILBER, 8); }
  d.dreh([[0, 0.985], [0.255, 0.985], [0.278, 0.978], [0.282, 0.99], [0.262, 1.02], [0.2, 1.058], [0.11, 1.08], [0, 1.086]], G, [0, 0, 0], 40);
  if (winter) d.dreh([[0.24, 1.034], [0.246, 1.055], [0.2, 1.1], [0.1, 1.128], [0, 1.135]], 0xeef2f6, [0, 0, 0], 28);
  setze(b, d.fertig(), x, 0, z); b.kollisionRund(x, 0, z, 0.27, 1.1);
}

/** Vogelscheuche: Lattenkreuz, ausgestopftes Hemd, Sackkopf, Strohhut. Blick Richtung -z */
export function vogelscheuche(b: Bauer, x: number, z: number, winter: boolean) {
  const d = new Ding(), stroh = 0xc9a65a, hemd = 0x4a6f9a, r = (i: number) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
  d.rohr([0, -0.05, 0], [0.015, 1.62, 0], 0.036, 0x7d6248, 9, 0.03).rohr([-0.86, 1.36, 0.0], [0.86, 1.41, 0.0], 0.022, 0x7d6248, 8);
  // Hemd: Rumpf und Ärmel als weiche Schläuche mit Falten
  const stoff = (g: THREE.BufferGeometry, st: number) => { const p = g.getAttribute('position'), n = g.getAttribute('normal'); for (let i = 0; i < p.count; i++) { const f = st * (Math.sin(p.getY(i) * 31 + p.getX(i) * 17) * 0.5 + Math.sin(p.getX(i) * 43 + p.getZ(i) * 29 + p.getY(i) * 9) * 0.5); p.setXYZ(i, p.getX(i) + n.getX(i) * f, p.getY(i) + n.getY(i) * f, p.getZ(i) + n.getZ(i) * f); } g.computeVertexNormals(); return g; };
  const rumpf = new THREE.LatheGeometry([[0.225, 0.74], [0.232, 0.76], [0.215, 0.9], [0.2, 1.02], [0.215, 1.18], [0.225, 1.32], [0.17, 1.44], [0.085, 1.49], [0.075, 1.5]].map(([a, h]) => new THREE.Vector2(a, h)), 40); rumpf.scale(1, 1, 0.66); d.teil(stoff(mergeVertices(rumpf), 0.011), hemd);
  for (const s of [-1, 1]) {
    const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.1, 1.38, 0], [0.32, 1.375, 0], [0.55, 1.35 + s * 0.015, 0.01], [0.74, 1.36 + s * 0.02, 0]].map(([a, h, t]) => new THREE.Vector3(a * s, h, t))), 26, 0.082, 16); d.teil(stoff(arm, 0.012), hemd);
    d.teil(new THREE.TorusGeometry(0.075, 0.014, 7, 18), 0x3d5c80, [s * 0.745, 1.36 + s * 0.02, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 26; i++) { const w = r(i) * 6.283, a = r(i + 50) * 0.09, l = 0.09 + r(i + 90) * 0.1; d.rohr([s * 0.72, 1.36 + s * 0.02, 0], [s * (0.74 + l), 1.35 + s * 0.02 + Math.sin(w) * a - 0.02, Math.cos(w) * a], 0.0035, i % 3 ? stroh : 0xdcbf7a, 3); }
  }
  for (let i = 0; i < 40; i++) { const w = (i / 40) * 6.283 + r(i) * 0.1, l = 0.08 + r(i + 7) * 0.12; d.rohr([Math.cos(w) * 0.17, 0.8, Math.sin(w) * 0.11], [Math.cos(w) * (0.2 + r(i + 3) * 0.05), 0.76 - l, Math.sin(w) * 0.15], 0.0036, i % 3 ? stroh : 0xdcbf7a, 3); }
  for (const [px, py, f] of [[-0.09, 0.95, 0xa8483c], [0.1, 1.22, 0xc9a64a]] as [number, number, number][]) d.teil(new THREE.BoxGeometry(0.11, 0.11, 0.008), f, [px, py, -0.152], [0.06, 0, px]); for (let i = 0; i < 4; i++) d.teil(new THREE.SphereGeometry(0.011, 8, 6), 0xe8e2d2, [0, 0.88 + i * 0.14, -0.155]);
  // Kopf aus Jute, zugebunden, Knopfaugen, genähter Mund
  const kopf = new THREE.LatheGeometry([[0.1, -0.2], [0.075, -0.155], [0.06, -0.14], [0.1, -0.12], [0.14, -0.06], [0.152, 0.02], [0.135, 0.1], [0.08, 0.155], [0, 0.17]].map(([a, h]) => new THREE.Vector2(a, h)), 32); d.teil(stoff(mergeVertices(kopf), 0.005), 0xc7ab7c, [0, 1.68, 0]);
  d.teil(new THREE.TorusGeometry(0.064, 0.009, 6, 20), 0x7a5a38, [0, 1.538, 0], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { d.teil(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 16), 0x22252a, [s * 0.055, 1.72, -0.138], [Math.PI / 2, 0, s * 0.3]); }
  d.bogen([[-0.065, 1.655, -0.137], [-0.03, 1.632, -0.146], [0.03, 1.632, -0.146], [0.065, 1.655, -0.137]], 0.0035, 0x3a2a20, 12, 5); for (let i = -2; i <= 2; i++) d.rohr([i * 0.024, 1.648 + i * i * 0.003, -0.144 + i * i * 0.001], [i * 0.024, 1.62 + i * i * 0.004, -0.143 + i * i * 0.001], 0.0028, 0x3a2a20, 4);
  const hut = new THREE.LatheGeometry([[0.13, -0.004], [0.24, -0.012], [0.33, -0.04], [0.335, -0.034], [0.24, 0], [0.145, 0.012], [0.135, 0.09], [0.11, 0.155], [0.05, 0.172], [0, 0.168]].map(([a, h]) => new THREE.Vector2(a, h)), 44), hp = hut.getAttribute('position'); for (let i = 0; i < hp.count; i++) { const a = Math.hypot(hp.getX(i), hp.getZ(i)), w = Math.atan2(hp.getZ(i), hp.getX(i)); if (a > 0.2) hp.setY(i, hp.getY(i) + Math.sin(w * 3 + 0.6) * (a - 0.2) * 0.22); } hut.computeVertexNormals();
  d.teil(mergeVertices(hut), 0xc39a4e, [0, 1.765, 0.005], [-0.09, 0, 0.07]).teil(new THREE.TorusGeometry(0.139, 0.012, 6, 30), 0x8a3a32, [0, 1.79, 0.003], [Math.PI / 2 - 0.09, 0.07, 0], [1, 1, 1.6]);
  if (winter) d.teil(new THREE.SphereGeometry(1, 20, 8, 0, 6.29, 0, 1.57), 0xeef2f6, [0.008, 1.922, 0.015], [-0.09, 0, 0.07], [0.12, 0.035, 0.12]);
  setze(b, d.fertig(), x, 0, z, 0.12);
}

let mikro: { g: THREE.BufferGeometry; farben: Float32Array } | null = null;
/** Schulmikroskop, Okular Richtung +z */
export function mikroskop(b: Bauer, x: number, y: number, z: number, dreh = 0) {
  if (!mikro) {
    const d = new Ding(), HELL = 0xe6e4dc, DUNKEL = 0x2a2e33, fuss = new THREE.Shape(); fuss.moveTo(-0.055, -0.1); fuss.quadraticCurveTo(-0.062, -0.112, -0.045, -0.115); fuss.lineTo(0.045, -0.115); fuss.quadraticCurveTo(0.062, -0.112, 0.055, -0.1); fuss.lineTo(0.07, 0.08); fuss.quadraticCurveTo(0.07, 0.1, 0.045, 0.1); fuss.lineTo(-0.045, 0.1); fuss.quadraticCurveTo(-0.07, 0.1, -0.07, 0.08);
    d.teil(new THREE.ExtrudeGeometry(fuss, { depth: 0.026, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3, curveSegments: 8 }), DUNKEL, [0, 0.036, 0], [Math.PI / 2, 0, 0]);
    const arm = new THREE.Shape(); arm.moveTo(0.045, 0.03); arm.lineTo(0.092, 0.03); arm.bezierCurveTo(0.1, 0.12, 0.112, 0.2, 0.062, 0.262); arm.quadraticCurveTo(0.03, 0.292, -0.022, 0.29); arm.lineTo(-0.022, 0.252); arm.bezierCurveTo(0.03, 0.25, 0.062, 0.2, 0.045, 0.03);
    d.teil(new THREE.ExtrudeGeometry(arm, { depth: 0.03, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3, curveSegments: 14 }), HELL, [0.015, 0, 0], [0, -Math.PI / 2, 0]);
    d.teil(new THREE.BoxGeometry(0.125, 0.011, 0.12), DUNKEL, [0, 0.128, -0.012]).teil(new THREE.BoxGeometry(0.03, 0.03, 0.05), DUNKEL, [0, 0.113, 0.045]).teil(new THREE.BoxGeometry(0.075, 0.0022, 0.026), 0xdfeaec, [0, 0.135, -0.02]); // Tisch, Objektträger
    for (const s of [-1, 1]) { d.bogen([[s * 0.045, 0.135, 0.03], [s * 0.043, 0.143, 0.005], [s * 0.028, 0.137, -0.018]], 0.0026, SILBER, 8, 6); d.teil(new THREE.CylinderGeometry(0.02, 0.02, 0.018, 24), DUNKEL, [s * 0.034, 0.085, 0.068], [0, 0, Math.PI / 2]).teil(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 20), SILBER, [s * 0.048, 0.085, 0.068], [0, 0, Math.PI / 2]); }
    d.dreh([[0, 0], [0.024, 0], [0.024, 0.016], [0.019, 0.022], [0.019, 0.026], [0, 0.026]], DUNKEL, [0, 0.036, -0.02], 24).teil(new THREE.CylinderGeometry(0.016, 0.016, 0.002, 20), 0xf4efd2, [0, 0.063, -0.02]).dreh([[0, 0], [0.018, 0], [0.02, 0.022], [0, 0.022]], DUNKEL, [0, 0.1, -0.02], 20);
    d.dreh([[0, 0.05], [0.027, 0.05], [0.028, 0.03], [0.024, 0.014], [0, 0.01]], SILBER, [0, 0.214, -0.02], 28, [0.12, 0, 0]);
    for (let i = 0; i < 3; i++) { const w = i * 2.094 - 1.571, dx = Math.cos(w), dz = Math.sin(w), l = [0.062, 0.044, 0.034][i], a: P = [dx * 0.012, 0.228, -0.02 + dz * 0.012], e = (t: number): P => [a[0] + dx * 0.012 * t, 0.228 - l * t, a[2] + dz * 0.012 * t]; d.rohr(a, e(0.72), 0.0095, SILBER, 16).rohr(e(0.72), e(1), 0.0095, SILBER, 16, 0.0045).rohr(e(0.3), e(0.4), 0.0099, [0x2f66b0, 0xd9b530, 0xb03038][i], 16); }
    const k = (t: number): P => [0, 0.285 + t * 0.1, -0.012 + t * 0.09]; d.dreh([[0, 0], [0.03, 0], [0.031, 0.02], [0.024, 0.03], [0, 0.03]], HELL, [0, 0.272, -0.016], 28); d.rohr(k(0), k(0.75), 0.0155, HELL, 22).rohr(k(0.7), k(1.05), 0.0125, DUNKEL, 22).rohr(k(1.05), k(1.2), 0.0165, DUNKEL, 22, 0.0175).rohr(k(1.2), k(1.205), 0.0095, 0x5d7480, 18);
    mikro = d.fertig();
  }
  setze(b, mikro, x, y, z, dreh);
}

const GLAS = 0xe4f0f1;
const kolbenGlas = new Map<string, { g: THREE.BufferGeometry; farben: Float32Array }>();
const einmal = (k: string, f: () => { g: THREE.BufferGeometry; farben: Float32Array }) => { let r = kolbenGlas.get(k); if (!r) kolbenGlas.set(k, (r = f())); return r; };
/** Erlenmeyerkolben: klares Glas, darin steht die Flüssigkeit */
export function erlenmeyer(b: Bauer, x: number, y: number, z: number, farbe: number) {
  setze(b, einmal('kolben' + farbe, () => new Ding().dreh([[0, 0.004], [0.079, 0.004], [0.084, 0.012], [0.0575, 0.066], [0.056, 0.0665], [0, 0.0655]], farbe, [0, 0, 0], 36).fertig()), x, y, z);
  setze(b, einmal('rand', () => new Ding().teil(new THREE.TorusGeometry(0.0275, 0.0028, 8, 32), 0xf2f8f8, [0, 0.213, 0], [Math.PI / 2, 0, 0]).teil(new THREE.TorusGeometry(0.083, 0.0022, 6, 36), 0xcfdcde, [0, 0.004, 0], [Math.PI / 2, 0, 0]).fertig()), x, y, z);
  setze(b, einmal('huelle', () => new Ding().dreh([[0, 0.001], [0.082, 0.001], [0.0885, 0.01], [0.086, 0.02], [0.032, 0.138], [0.0245, 0.158], [0.024, 0.205], [0.0285, 0.213]], GLAS, [0, 0, 0], 36).fertig()), x, y, z, 0, { art: 'glas', schatten: false });
}
/** Holzgestell mit Reagenzgläsern, längs x */
export function reagenzglaeser(b: Bauer, x: number, y: number, z: number, farben: number[]) {
  const n = farben.length, L = n * 0.036 + 0.03, d = new Ding(); d.teil(new THREE.BoxGeometry(L, 0.014, 0.055), 0xa9815a, [0, 0.007, 0]).teil(new THREE.BoxGeometry(L, 0.01, 0.055), 0xa9815a, [0, 0.085, 0]); for (const s of [-1, 1]) d.teil(new THREE.BoxGeometry(0.012, 0.095, 0.055), 0x966f4a, [(s * L) / 2, 0.0475, 0]);
  const g = new Ding(); farben.forEach((f, i) => { const px = (i - (n - 1) / 2) * 0.036, h = 0.05 + ((i * 37) % 5) * 0.012; d.dreh([[0, 0], [0.006, 0.002], [0.0088, 0.009], [0.0088, h], [0, h]], f, [px, 0.017, 0], 14); d.teil(new THREE.TorusGeometry(0.0118, 0.0014, 6, 16), 0xf2f8f8, [px, 0.152, 0], [Math.PI / 2, 0, 0]); g.dreh([[0, -0.002], [0.007, 0], [0.0108, 0.009], [0.0108, 0.135]], GLAS, [px, 0.017, 0], 16); });
  setze(b, d.fertig(), x, y, z); setze(b, g.fertig(), x, y, z, 0, { art: 'glas', schatten: false });
}

/** Rundlicher Bachstein, im Winter mit Haube */
export function stein(b: Bauer, x: number, z: number, r: number, nr: number, winter: boolean) {
  const form = (haube: boolean) => { const g = mergeVertices(new THREE.IcosahedronGeometry(1, 6).deleteAttribute('uv').deleteAttribute('normal')), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = p.getX(i), h = p.getY(i), c = p.getZ(i), k = 1 + 0.16 * Math.sin(a * 2.1 + nr) * Math.cos(c * 2.4 - nr * 1.7) + 0.07 * Math.sin(h * 5 + c * 3 + nr * 2.3), oben = haube ? 0.035 + Math.max(-0.12, (h - 0.3) * 0.2) : 0; p.setXYZ(i, a * k, h * k + oben, c * k); } g.computeVertexNormals(); return g; };
  const d = new Ding(), m: P = [r * 1.15, r * 0.72, r * 0.92]; d.teil(form(false), [0x8f8b84, 0x9c968b, 0x7f7f7d, 0xa39a8a][nr % 4], [0, r * 0.3, 0], [0, nr * 1.3, 0], m); if (winter) d.teil(form(true), 0xeef2f6, [0, r * 0.3, 0], [0, nr * 1.3, 0], m);
  setze(b, d.fertig(), x, 0, z, 0, { stoff: 'beton' });
}

/** Magazinbeute auf Füßen: zwei Zargen mit Griffmulden, Flugloch mit Anflugbrett, Blechdeckel mit Stein */
export function bienenstock(b: Bauer, x: number, z: number, farbe: number, winter: boolean, nr: number) {
  const d = new Ding(), kiste = (br: number, h: number, t: number, f: number, y: number, r = 0.012) => { const s = new THREE.Shape(), a = br / 2 - r, c = t / 2 - r; s.moveTo(-a, -c); s.lineTo(a, -c); s.lineTo(a, c); s.lineTo(-a, c); s.closePath(); d.teil(new THREE.ExtrudeGeometry(s, { depth: h - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 2 }), f, [0, y + h - r, 0], [Math.PI / 2, 0, 0]); };
  for (const s of [-1, 1]) { d.teil(new THREE.BoxGeometry(0.07, 0.07, 0.78), 0x7a6248, [s * 0.24, 0.265, 0]); for (const v of [-1, 1]) d.teil(new THREE.BoxGeometry(0.06, 0.25, 0.06), 0x7a6248, [s * 0.24, 0.12, v * 0.28]); }
  kiste(0.58, 0.08, 0.66, 0x8a6f52, 0.3); const hell = new THREE.Color(farbe).offsetHSL(0.01, -0.03, 0.05).getHex();
  for (let i = 0; i < 3; i++) { kiste(0.56, 0.236, 0.6, i % 2 ? hell : farbe, 0.383 + i * 0.241); for (const s of [-1, 1]) d.teil(new THREE.BoxGeometry(0.13, 0.03, 0.012), 0x3b332c, [0, 0.53 + i * 0.241, s * 0.296]).teil(new THREE.BoxGeometry(0.012, 0.03, 0.13), 0x3b332c, [s * 0.276, 0.53 + i * 0.241, 0]); }
  d.teil(new THREE.BoxGeometry(0.34, 0.02, 0.012), 0x1f1b18, [0, 0.366, -0.328]).teil(new THREE.BoxGeometry(0.46, 0.014, 0.13), 0x9a7c5a, [0, 0.335, -0.385], [-0.16, 0, 0]);
  kiste(0.64, 0.075, 0.68, 0xaab0b2, 1.106, 0.008); const o = 1.18; if (winter) { const k = new THREE.SphereGeometry(1, 28, 10, 0, 6.29, 0, 1.57), p = k.getAttribute('position'); for (let i = 0; i < p.count; i++) { const e = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.45); p.setXYZ(i, e(p.getX(i)), Math.pow(p.getY(i), 0.5), e(p.getZ(i))); } k.computeVertexNormals(); d.teil(mergeVertices(k), 0xeef2f6, [0, o, 0], [0, 0, 0], [0.31, 0.07, 0.33]); }
  else d.teil(new THREE.IcosahedronGeometry(1, 2), 0x8f8b84, [0.06, o + 0.04, 0.05], [0, nr, 0], [0.12, 0.055, 0.09]);
  setze(b, d.fertig(), x, 0, z, (nr - 1) * 0.06, { stoff: 'holz' });
}

// ---------------------------------------------------------------- Teich
const teichU = { uWurf: { value: new THREE.Vector4(0, 0, -99, 0) } };
/** Ein Stein hüpft über den Teich: Ringe laufen von drei Stellen aus */
export function wirfInTeich() { const w = Math.random() * 6.283; teichU.uWurf.value.set(-0.2 + Math.cos(w) * 0.9, 102.5 + Math.sin(w) * 0.9, gemeinsam.uZeit.value, w + Math.PI + (Math.random() - 0.5) * 0.6); }
/** Wasserfläche: kleine Wellen, Himmel und Wolken darin, am Rand sieht man den Grund. Im Winter Eis mit Rissen und Schneewehen */
export function teichwasser(x: number, z: number, r: number, winter: boolean): THREE.Mesh {
  const m = beleuchte(new THREE.MeshLambertMaterial({ color: 0xffffff })), vor = m.onBeforeCompile;
  m.onBeforeCompile = (s, k) => {
    vor.call(m, s, k); s.uniforms.uZeit = gemeinsam.uZeit; s.uniforms.uHimmelF = gemeinsam.uHimmelF; s.uniforms.uWurf = teichU.uWurf;
    s.fragmentShader = /* glsl */ `uniform float uZeit; uniform vec3 uHimmelF; uniform vec4 uWurf;
      float th(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float tn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+1.),f.x),f.y); }
      float tf(vec2 p){ return tn(p)*.5+tn(p*2.1+7.)*.27+tn(p*4.3+3.)*.15+tn(p*8.7)*.08; }
      float welle(vec2 p){ float h=tf(p*1.7+vec2(uZeit*.16,uZeit*.1))*.5+tf(p*3.4-vec2(uZeit*.12,-uZeit*.2))*.3;
        for(int i=0;i<3;i++){ float t=uZeit-uWurf.z-float(i)*.38; if(t<0.||t>5.) continue; float d=distance(p,uWurf.xy+vec2(cos(uWurf.w),sin(uWurf.w))*float(i)*.62)-t*.55; h+=sin(d*26.)*exp(-d*d*22.)*exp(-t*.9)*(1.1-float(i)*.25); } return h; }
      ` + s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float rand=length(vWP.xz-vec2(${x.toFixed(2)},${z.toFixed(2)}))/${r.toFixed(2)}; vec2 q=vWP.xz;
        ${winter ? /* glsl */ `float w=tf(q*1.1+4.), riss=0.; for(int i=0;i<3;i++){ float a=float(i)*2.1+.4; vec2 n=vec2(cos(a),sin(a)); float l=abs(dot(q-vec2(-.3,102.3),n)+(tf(q*1.6+float(i)*9.)-.5)*1.3); riss+=smoothstep(.022,.0,l)*step(.42,tn(q*.8+float(i)*5.)); }
          float schnee=smoothstep(.44,.64,w+smoothstep(.62,1.,rand)*.42+(tf(q*13.)-.5)*.2); vec3 eis=mix(vec3(.30,.40,.44),vec3(.50,.60,.64),tf(q*2.7)); eis=mix(eis,vec3(.78,.84,.87),riss*.75); diffuseColor.rgb=mix(eis,vec3(.74,.80,.85),schnee);`
        : /* glsl */ `float tief=smoothstep(1.02,.74,rand+(tf(q*2.)-.5)*.2); vec3 grund=mix(vec3(.085,.078,.05),vec3(.17,.155,.105),tf(q*7.)); diffuseColor.rgb=mix(grund,vec3(.022,.045,.034),tief);`}`)
      .replace('#include <opaque_fragment>', /* glsl */ `{ vec3 V=normalize(vWP-cameraPosition); float weit=1.-smoothstep(4.,26.,distance(vWP,cameraPosition));
        ${winter ? 'vec3 N=normalize(vec3((tf(q*5.)-.5)*.05,1.,(tf(q*5.+9.)-.5)*.05)); float stark=.55*(1.-schnee);' : 'float e=.02; float h0=welle(q); vec3 N=normalize(vec3((h0-welle(q+vec2(e,0.)))*.55*weit/e*.12,1.,(h0-welle(q+vec2(0.,e)))*.55*weit/e*.12)); float stark=1.;'}
        vec3 R=reflect(V,N); R.y=abs(R.y); float F=.03+.97*pow(1.-max(dot(-V,N),0.),4.2); vec2 c=R.xz/(R.y+.25)*1.5; float wolke=smoothstep(.46,.68,tf(c+uZeit*.004)); float baum=smoothstep(.02,-.05,R.y-.2-.2*tf(vec2(atan(R.z,R.x)*5.,2.)));
        vec3 sp=mix(uHimmelF*mix(1.0,.62,clamp(R.y,0.,1.)),uHimmelF*1.15+.08*(1.-uNacht),wolke*.7); sp=mix(sp,uHimmelF*vec3(.20,.24,.17),baum*.85); outgoingLight=mix(outgoingLight,sp,clamp(F*stark,0.,1.)); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `teich-${winter}`;
  const n = new THREE.Mesh(new THREE.CircleGeometry(r, 56).rotateX(-Math.PI / 2), m); n.position.set(x, 0.045, z); n.receiveShadow = true; n.name = 'teich'; return n;
}
/** Schwimmblätter mit Kerbe und Adern, im Sommer Blüten dazwischen */
export function seerosen(b: Bauer, x: number, z: number, bluete: boolean) {
  const d = new Ding(), r = (i: number) => { const s = Math.sin(i * 78.233 + 4.1) * 43758.5; return s - Math.floor(s); };
  const blatt = (g: number, f: number, ox: number, oz: number, w: number) => {
    const p: number[] = [], ix: number[] = []; for (let k = 0; k <= 4; k++) for (let i = 0; i <= 26; i++) { const a = 0.17 + (i / 26) * (6.283 - 0.34), t = k / 4, rr = g * t * (1 + 0.03 * Math.sin(a * 5)); p.push(Math.cos(a) * rr, 0.004 + (k === 4 ? 0.006 + 0.004 * Math.sin(a * 7) : 0.003 * Math.cos(a * 13) * t), Math.sin(a) * rr); }
    for (let k = 0; k < 4; k++) for (let i = 0; i < 26; i++) { const a = k * 27 + i; ix.push(a, a + 1, a + 27, a + 1, a + 28, a + 27); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); d.teil(q, f, [ox, 0, oz], [0, w, 0]);
  };
  const H: [number, number][] = [[-0.85, -0.55], [-0.5, -0.8], [-1.05, -0.95], [0.9, 0.7], [0.65, 1.0], [1.2, 0.95], [0.5, -0.95], [-0.62, -0.32], [1.3, 0.5]];
  H.forEach(([a, c], i) => blatt(0.13 + r(i) * 0.09, [0x4f7a3a, 0x5c8a42, 0x476f38, 0x6e8f48][i % 4], a, c, r(i + 20) * 6.28));
  if (bluete) for (const [a, c, f] of [[-0.74, -0.62, 0xf3eeee], [0.86, 0.88, 0xe6b9c6]] as [number, number, number][]) {
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 9 - ring * 2; i++) { const w = (i / (9 - ring * 2)) * 6.283 + ring * 0.35, l = 0.075 - ring * 0.014, neig = 0.35 + ring * 0.38, g = new THREE.SphereGeometry(1, 8, 6); g.scale(l * 0.5, 0.004, l * 0.24).translate(l * 0.5, 0, 0).rotateZ(neig); d.teil(g, f, [a, 0.018, c], [0, w, 0]); }
    d.teil(new THREE.SphereGeometry(0.014, 10, 8), 0xe0b43a, [a, 0.035, c]);
  }
  setze(b, d.fertig(), x, 0.05, z, 0, { nah: true });
}

// ---------------------------------------------------------------- Globus und Weltkarte
type Land = [number, number[][]];
let welt: Land[] | null = null, holt: Promise<void> | null = null;
/** Landesgrenzen nachladen (Natural Earth, gemeinfrei) */
export const ladeWelt = () => (holt ??= fetch(`${import.meta.env.BASE_URL}modelle/welt.json`).then((a) => (a.ok ? a.json() : [])).then((j: Land[]) => { welt = j; }).catch(() => { welt = []; }));
const LANDFARBEN = ['#e8c878', '#d99a86', '#a9c088', '#c3a5c4', '#e3b47c', '#eef1f2'];
export function maleWelt(g: CanvasRenderingContext2D, X: (l: number) => number, Y: (b: number) => number, strich: number, unten = -90) {
  g.lineJoin = 'round'; g.lineWidth = strich; g.strokeStyle = 'rgba(95,72,58,.75)';
  for (const [f, ringe] of welt ?? []) { g.fillStyle = LANDFARBEN[f]; for (const r of ringe) { g.beginPath(); for (let i = 0; i < r.length; i += 2) g.lineTo(X(r[i] / 10), Y(Math.max(unten, r[i + 1] / 10))); g.closePath(); g.fill(); g.stroke(); } }
}
/** Der Globus im Klassenzimmer. tempo in Umdrehungen je Sekunde, läuft von selbst aus */
export const globus: { kugel: THREE.Object3D | null; tempo: number } = { kugel: null, tempo: 0 };
export function dreheGlobus(dt: number) { const k = globus.kugel; if (!k || globus.tempo < 0.004) return; k.rotation.y += globus.tempo * dt * Math.PI * 2; globus.tempo *= Math.exp(-dt * 0.75); if (globus.tempo < 0.02) globus.tempo -= dt * 0.012; }
export function baueGlobus(b: Bauer, haenge: (o: THREE.Object3D, x: number, y: number, z: number, dreh?: number) => void, x: number, y: number, z: number) {
  const d = new Ding(), R = 0.165, M = 0.265, N = 0.41, MESSING = 0xb8954e, achse = (t: number): P => [Math.sin(N) * t, M + Math.cos(N) * t, 0];
  d.dreh([[0, 0], [0.098, 0], [0.104, 0.008], [0.1, 0.018], [0.06, 0.028], [0.026, 0.038], [0.018, 0.05], [0.022, 0.058], [0.013, 0.066], [0.0125, 0.082], [0, 0.082]], 0x6b4630, [0, 0, 0], 40);
  d.teil(new THREE.TorusGeometry(R + 0.019, 0.0048, 8, 60, Math.PI), MESSING, [0, M, 0], [0, 0, Math.PI / 2 - N], [1, 1, 2]); for (const s of [-1, 1]) d.rohr(achse(s * (R - 0.004)), achse(s * (R + 0.03)), 0.0045, MESSING, 10).teil(new THREE.SphereGeometry(0.009, 12, 9), MESSING, achse(s * (R + 0.032)));
  setze(b, d.fertig(), x, y, z);
  const netz = bildSpaeter(4, 2, (g, w, h) => {
    const meer = g.createLinearGradient(0, 0, 0, h); meer.addColorStop(0, '#a9cbd8'); meer.addColorStop(0.5, '#6fa6c0'); meer.addColorStop(1, '#a9cbd8'); g.fillStyle = meer; g.fillRect(0, 0, w, h);
    const X = (l: number) => (l / 360 + 0.5) * w, Y = (br: number) => (0.5 - br / 180) * h; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; for (let l = -180; l < 180; l += 15) { g.beginPath(); g.moveTo(X(l), 0); g.lineTo(X(l), h); g.stroke(); } for (let q = -75; q <= 75; q += 15) { g.beginPath(); g.moveTo(0, Y(q)); g.lineTo(w, Y(q)); g.stroke(); }
    maleWelt(g, X, Y, 1.1); g.strokeStyle = 'rgba(170,60,50,.8)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(w, Y(0)); g.stroke();
    g.fillStyle = 'rgba(30,60,80,.75)'; g.textAlign = 'center'; g.font = `italic 600 ${h * 0.03}px Georgia, serif`; for (const [n, l, br] of [['Atlantischer Ozean', -35, 28], ['Pazifischer Ozean', -140, 5], ['Indischer Ozean', 78, -22]] as [string, number, number][]) g.fillText(n, X(l), Y(br));
  }, 256, 0x8bb8cb, new THREE.SphereGeometry(R, 56, 36), ladeWelt);
  const schief = new THREE.Group(); schief.rotation.z = -N; netz.rotation.y = -1.8; schief.add(netz); haenge(schief, x, y + M, z); globus.kugel = netz;
}
