// Turnsaal mit Basketballkörben, Sprossenwänden und Glaswand zum Schulgarten.

import * as THREE from 'three';
import { Bauer, schild, type BauOpt } from './bauer';
import { BODEN, FREIE_MATTE, FREIWURF_Z, MATTEN } from './masse';
import { wand, type Haenge } from './moebel';
import { plakat } from './plakate';
import { merke } from './stellen';
import { belege } from './stoffe';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const deko: BauOpt = { kollision: false };
const moebel: BauOpt = { moebel: true };
const licht: BauOpt = { kollision: false, art: 'leucht' };

export const KORB = new THREE.Vector3(0, BODEN + 3.05, 80.6);

/** Netz aus Schnüren mit Rauten, oben am Ring, unten enger. Nach unten gemessen, damit es sich vom Ring aus dehnen lässt. */
function korbnetz(): THREE.Mesh {
  const teile: THREE.BufferGeometry[] = [], N = 12, R = 5, RAD = [0.222, 0.19, 0.16, 0.138, 0.126, 0.13], oben = new THREE.Vector3(0, 1, 0);
  const p = (i: number, r: number) => { const w = ((i + (r % 2) / 2) / N) * Math.PI * 2; return new THREE.Vector3(Math.cos(w) * RAD[r], -0.012 - r * 0.084, Math.sin(w) * RAD[r]); };
  for (let r = 0; r < R; r++) for (let i = 0; i < N; i++) for (const k of r % 2 ? [i, i + 1] : [i, i - 1]) {
    const a = p(i, r), z = p(k, r + 1), d = z.clone().sub(a), g = new THREE.CylinderGeometry(0.0052, 0.0052, d.length() + 0.004, 4, 1, true);
    teile.push(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(oben, d.clone().normalize())).translate(...a.add(z).multiplyScalar(0.5).toArray()));
  }
  const m = new THREE.Mesh(mergeGeometries(teile), belege(new THREE.MeshLambertMaterial({ color: 0xe9e4d8 }), { art: 'beide', stoff: null }));
  m.name = 'korbnetz'; return m;
}

export function turnsaal(b: Bauer, haenge: Haenge) {
  const X = 9.7, z0 = 57, z1 = 82.8, H = 6.1, POLSTER = 0x3d5c96;
  b.box(0, 0, (z0 + z1) / 2, 2 * X, BODEN, z1 - z0, 0xd9a35c, { verlauf: false, stoff: 'parkett' });
  b.box(0, BODEN + H, (z0 + z1) / 2, 2 * X, 0.2, z1 - z0, 0xc99a62, { stoff: 'holz' });
  for (let z = z0 + 1.5; z < z1; z += 2.4) b.box(0, BODEN + H - 0.12, z, 2 * X - 0.02, 0.2, 0.14, 0xb0803f, { ...deko, stoff: 'holz' });
  for (const x of [-5, 0, 5]) for (let z = z0 + 3; z < z1; z += 5) b.box(x, BODEN + H - 0.16, z, 0.3, 0.05, 2.4, 0xfffdf4, licht);
  for (const s of [-1, 1]) {
    wand(b, 'z', s * (X + 0.1), z0, z1, BODEN, H, 0.2, 0xe6cfa6);
    b.box(s * (X - 0.04), BODEN, (z0 + z1) / 2, 0.08, 2.4, z1 - z0, POLSTER, { kollision: false, stoff: 'gewebe' }); for (let z = z0 + 2; z < z1; z += 2) b.box(s * (X - 0.082), BODEN, z, 0.012, 2.4, 0.02, 0x2a4272, deko); b.box(s * (X - 0.05), BODEN + 2.4, (z0 + z1) / 2, 0.1, 0.05, z1 - z0, 0xc99a5e, { ...deko, stoff: 'holz' });
    b.box(s * (X - 0.02), BODEN + 4.7, (z0 + z1) / 2, 0.05, 0.9, z1 - z0 - 2, 0xffffff, { kollision: false, art: 'fenster' });
    for (let z = z0 + 1; z < z1; z += 2.4) b.box(s * (X - 0.05), BODEN + 4.65, z, 0.08, 1, 0.1, 0xfaf8f2, deko);
    // Sprossenwände
    for (const z of [63, 65.2, 74, 76.2]) {
      for (const d of [-1, 0, 1]) b.box(s * (X - 0.2), BODEN, z + d, 0.16, 3.3, 0.07, 0xd0a066, { ...deko, stoff: 'holz' });
      for (let y = 0.3; y < 3.2; y += 0.26) b.box(s * (X - 0.24), BODEN + y, z, 0.05, 0.05, 2, 0xdcb27a, { ...deko, stoff: 'holz', rund: 0.02 });
    }
  }
  wand(b, 'x', z0 - 0.1, -X, X, BODEN, H, 0.2, 0xe6cfa6, [[0, 2.7, 2.7]]);
  for (const s of [-1, 1]) b.box(s * (X + 1.35) / 2, BODEN, z0 + 0.04, X - 1.35, 2.4, 0.08, POLSTER, deko);
  haenge(plakat('korb'), -5, BODEN + 3.25, z0 + 0.02); haenge(plakat('puls'), 5, BODEN + 3.25, z0 + 0.02);
  for (const s of [-1, 1]) for (const z of [63, 65.2, 74, 76.2]) merke('sprossenwand', s * (X - 0.3), BODEN, z, 1.4, -s * Math.PI / 2);
  merke('kasten', -8, BODEN, 59.2, 1); merke('matten', 7.8, BODEN, 59.4, 0.7); for (const z of [68.5, 71.5]) merke('sitz', 8.6, BODEN, z, 0.5, Math.PI / 2, 0.42);
  // Linien
  const linie = (x: number, z: number, w: number, t: number, f: number) => b.box(x, BODEN + 0.004, z, w, f === 0x22252c ? 0.006 : f === 0x3f77b5 ? 0.0045 : 0.0075, t, f, { kollision: false, verlauf: false });
  const zm = (z0 + z1) / 2;
  for (const s of [-1, 1]) { linie(s * 7.5, zm, 0.07, 23, 0x22252c); linie(0, zm + s * 11.5, 15, 0.07, 0x22252c); linie(s * 4.5, zm, 0.06, 18, 0x3f77b5); linie(0, zm + s * 9, 9, 0.06, 0x3f77b5); linie(0, zm + s * 3, 9, 0.06, 0x3f77b5); }
  linie(0, zm, 15, 0.07, 0x22252c);
  const kreis = (z: number, r: number, f: number, a = 0, l = Math.PI * 2) => b.form(new THREE.RingGeometry(r - 0.035, r + 0.035, 48, 1, a, l).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, BODEN + 0.014, z), f, { kollision: false, verlauf: false });
  kreis(zm, 1.8, 0x22252c); kreis(80.6, 6, 0xc23b44, 0, Math.PI);
  // Freiwurflinie und Zone unter dem Korb
  linie(0, FREIWURF_Z, 4.9, 0.08, 0xfaf6ec); for (const s of [-1, 1]) linie(s * 2.45, (FREIWURF_Z + 81.8) / 2, 0.07, 81.8 - FREIWURF_Z, 0xfaf6ec);
  b.box(0, BODEN + 0.002, (FREIWURF_Z + 81.8) / 2, 4.9, 0.004, 81.8 - FREIWURF_Z, 0x3f77b5, { kollision: false, verlauf: false });
  // Körbe an beiden Stirnseiten
  for (const s of [1, -1]) {
    const kz = s > 0 ? KORB.z : z0 + 2.2, bz = kz + s * 0.38;
    b.box(0, BODEN + 2.9, bz, 1.8, 1.05, 0.05, 0xfffdf6, deko);
    for (const [x, y, w, h] of [[0, 2.9, 1.8, 0.05], [0, 3.9, 1.8, 0.05], [-0.88, 2.9, 0.05, 1.05], [0.88, 2.9, 0.05, 1.05], [0, 3.07, 0.6, 0.04], [0, 3.5, 0.6, 0.04], [-0.29, 3.07, 0.04, 0.45], [0.29, 3.07, 0.04, 0.45]]) b.box(x, BODEN + y, bz - s * 0.035, w, h, 0.02, 0x22252c, deko);
    b.form(new THREE.TorusGeometry(0.225, 0.02, 7, 22).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, BODEN + 3.05, kz), 0xe0522c, deko);
    b.box(0, BODEN + 3.03, kz + s * 0.3, 0.12, 0.05, 0.16, 0xe0522c, deko);
    if (s > 0) haenge(korbnetz(), KORB.x, KORB.y, KORB.z); // hier wird geworfen: Das Netz kann zucken
    else for (let i = 0; i < 12; i++) { const w = (i / 12) * Math.PI * 2; b.box(Math.cos(w) * 0.18, BODEN + 2.62, kz + Math.sin(w) * 0.18, 0.012, 0.43, 0.012, 0xfffdf6, { kollision: false, verlauf: false }); }
    const l = s > 0 ? z1 - bz : bz - z0;
    for (const x of [-0.5, 0.5]) for (const y of [3.0, 3.75]) b.box(x, BODEN + y, bz + (s * l) / 2, 0.06, 0.06, l, 0xb8bec2, deko);
  }
  // Kästen, Matten, Langbank, Bälle
  b.box(-8, BODEN, 59.2, 1.5, 1.1, 0.8, 0xc9995c, { ...moebel, stoff: 'holz' }); for (let k = 1; k < 4; k++) b.box(-8, BODEN + k * 0.275, 59.2, 1.52, 0.015, 0.82, 0x6b4a2a, deko); b.box(-8, BODEN + 1.1, 59.2, 1.5, 0.14, 0.5, 0x8a5a34, deko);
  for (let i = 0; i < 5; i++) b.box(7.8, BODEN + i * 0.13, 59.4, 2, 0.12, 1.4, i % 2 ? 0x3f77b5 : 0x2f9c95, deko); b.kollision(7.8, BODEN + 0.33, 59.4, 2, 0.65, 1.4, undefined, true);
  for (const z of [68.5, 71.5]) { b.box(8.6, BODEN + 0.34, z, 0.35, 0.06, 2.6, 0xc9995c, { ...moebel, stoff: 'holz', rund: 0.015 }); for (const d of [-1, 1]) b.box(8.6, BODEN, z + d, 0.3, 0.34, 0.08, 0xc48a4e, deko); }
  for (const [x, z, f] of [[-8.6, 69, 0xe07a3c], [-8.2, 69.7, 0xfaf6ec], [-8.8, 70.2, 0x3f8f6a]]) b.kugel(x, BODEN + 0.13, z, 0.13, f, { fein: 2 });
  for (const [i, [x, z, n]] of [...MATTEN, FREIE_MATTE].entries()) { b.box(x, BODEN, z, 1, 0.03, 2, [0x3f77b5, 0x2f9c95, 0x3f77b5, 0x2f9c95][i], { ...(i < 3 ? deko : {}), drehung: n, stoff: 'gewebe', rund: 0.012 }); for (const s of [-1, 1]) b.box(x + Math.sin(n) * s * 0.93, BODEN + 0.0295, z + Math.cos(n) * s * 0.93, 0.98, 0.002, 0.05, 0xe8e6de, { ...deko, drehung: n }); }
  // Verglaste Rückwand mit offener Tür in den Schulgarten
  for (let x = -9; x <= 9; x += 2) if (x !== 0 || true) {
    if (Math.abs(x) < 1.2) continue;
    b.box(x + (x > 0 ? 0 : 0), BODEN, z1 + 0.05, 1.9, 3.6, 0.05, 0xcfe8ee, { art: 'glas' });
    b.box(x - 1, BODEN, z1 + 0.05, 0.12, 5.4, 0.16, 0xdfe4e5, deko);
  }
  for (const s of [-1, 1]) b.box(s * 9.85, BODEN, z1 + 0.075, 0.3, 3.6, 0.15, 0xdfe4e5);
  b.box(0.98, BODEN, z1 + 0.05, 0.12, 3.6, 0.16, 0xdfe4e5, deko);
  b.box(0, BODEN + 2.7, z1 + 0.05, 1.9, 0.9, 0.05, 0xcfe8ee, { art: 'glas' }); b.box(0, BODEN + 2.62, z1 + 0.05, 2, 0.1, 0.16, 0xdfe4e5, deko);
  b.box(0, BODEN + 3.6, z1 + 0.05, 19.78, 2.4, 0.2, 0xf1ede3);
  for (const y of [1.1]) b.box(-5.5, BODEN + y, z1 + 0.05, 8.9, 0.07, 0.14, 0xdfe4e5, deko), b.box(5.5, BODEN + y, z1 + 0.05, 8.9, 0.07, 0.14, 0xdfe4e5, deko);
  b.in('aussen', 'matt', () => { b.box(0, 0, 83.6, 4, BODEN, 1.2, 0xc9c3b8); b.box(0, 0, 84.4, 4, BODEN / 2, 0.5, 0xc9c3b8); });
  haenge(schild(['Schulgarten →', 'Exit'], 1.8, 0.6, '#3f8f6a'), 3, BODEN + 4.2, z1 - 0.1, Math.PI); // neben dem Korbbrett, der Pfeil zeigt zur Tür
}

