// Die beiden Turnsäle mit Basketballkörben und Sprossenwänden, links und rechts vom Gang des Turnsaaltrakts.

import * as THREE from 'three';
import { Bauer, schild, type BauOpt } from './bauer';
import { BODEN, FREIE_MATTE, FREIWURF_Z, MATTEN, TURN_X } from './masse';
import { DURCH } from './trakt';
import { wand, type Haenge } from './moebel';
import { plakat } from './plakate';
import { merke } from './stellen';
import { belege } from './stoffe';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const deko: BauOpt = { kollision: false };
const moebel: BauOpt = { moebel: true };
const licht: BauOpt = { kollision: false, art: 'leucht' };

export const KORB = new THREE.Vector3(-TURN_X, BODEN + 3.05, 80.6);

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

/** Beschrieben um die Mittelachse des Saals (x = 0). Im 1. Turnsaal übt man, im 2. steht ein Volleyballnetz. */
export function turnsaal(b: Bauer, haenge: Haenge, nr: 1 | 2) { b.versetzt(nr === 1 ? -TURN_X : TURN_X, 0, 0, 0, () => saal(b, haenge, nr)); }
function saal(b: Bauer, haenge: Haenge, nr: 1 | 2) {
  const X = 8, tuer = nr === 1 ? 1 : -1, z0 = 57, z1 = 82.8, H = 8, POLSTER = 0x3d5c96;
  b.box(0, 0, (z0 + z1) / 2, 2 * X, BODEN, z1 - z0, 0xd9a35c, { verlauf: false, stoff: 'parkett' });
  b.box(0, BODEN + H, (z0 + z1) / 2, 2 * X, 0.2, z1 - z0, 0xc99a62, { stoff: 'holz' });
  for (let z = z0 + 1.5; z < z1; z += 2.4) b.box(0, BODEN + H - 0.12, z, 2 * X - 0.02, 0.2, 0.14, 0xb0803f, { ...deko, stoff: 'holz' });
  for (const x of [-4.6, 0, 4.6]) for (let z = z0 + 3; z < z1; z += 5) b.box(x, BODEN + H - 0.16, z, 0.3, 0.05, 2.4, 0xfffdf4, licht);
  for (const s of [-1, 1]) {
    const offen = s === tuer;
    wand(b, 'z', s * (X + 0.1), z0, z1, BODEN, H, 0.2, 0xe6cfa6, offen ? [[DURCH.z, DURCH.br, 2.5]] : []);
    for (const [a, e] of offen ? [[z0, DURCH.z - 1.06], [DURCH.z + 1.06, z1]] : [[z0, z1]]) { b.box(s * (X - 0.04), BODEN, (a + e) / 2, 0.08, 2.4, e - a, POLSTER, { kollision: false, stoff: 'gewebe' }); b.box(s * (X - 0.05), BODEN + 2.4, (a + e) / 2, 0.1, 0.05, e - a, 0xc99a5e, { ...deko, stoff: 'holz' }); }
    for (let z = z0 + 2; z < z1; z += 2) if (!offen || Math.abs(z - DURCH.z) > 1.2) b.box(s * (X - 0.082), BODEN, z, 0.012, 2.4, 0.02, 0x2a4272, deko);
    if (!offen) { // Lichtband, außen bei 5,2 bis 7,3 m
      b.box(s * (X - 0.02), 5.2, (z0 + z1) / 2, 0.05, 2.1, z1 - z0 - 0.6, 0xffffff, { kollision: false, art: 'fenster' });
      for (let z = z0 + 0.3; z < z1; z += 2.8) b.box(s * (X - 0.05), 5.15, z, 0.08, 2.2, 0.1, 0xfaf8f2, deko); for (const y of [5.15, 6.6, 7.28]) b.box(s * (X - 0.05), y, (z0 + z1) / 2, 0.08, 0.07, z1 - z0 - 0.5, 0xfaf8f2, deko);
    }
    // Sprossenwände
    for (const z of [63, 65.2, 74, 76.2]) {
      for (const d of [-1, 0, 1]) b.box(s * (X - 0.2), BODEN, z + d, 0.16, 3.3, 0.07, 0xd0a066, { ...deko, stoff: 'holz' });
      for (let y = 0.3; y < 3.2; y += 0.26) b.box(s * (X - 0.24), BODEN + y, z, 0.05, 0.05, 2, 0xdcb27a, { ...deko, stoff: 'holz', rund: 0.02 });
    }
  }
  wand(b, 'x', z0 - 0.1, -X, X, BODEN, H, 0.2, 0xe6cfa6); b.box(0, BODEN, z0 + 0.04, 2 * X, 2.4, 0.08, POLSTER, { ...deko, stoff: 'gewebe' });
  if (nr === 1) { haenge(plakat('korb'), -5, BODEN + 3.45, z0 + 0.02); haenge(plakat('puls'), 5, BODEN + 3.45, z0 + 0.02); }
  for (const s of [-1, 1]) for (const z of [63, 65.2, 74, 76.2]) merke('sprossenwand', s * (X - 0.3), BODEN, z, 1.4, -s * Math.PI / 2);
  merke('kasten', -6.4, BODEN, 59.2, 1); merke('matten', 6.3, BODEN, 59.4, 0.7); for (const z of [66.5, 69.2]) merke('sitz', -tuer * 7.2, BODEN, z, 0.5, (-tuer * Math.PI) / 2, 0.42);
  // Linien
  const linie = (x: number, z: number, w: number, t: number, f: number) => b.box(x, BODEN + 0.004, z, w, f === 0x22252c ? 0.006 : f === 0x3f77b5 ? 0.0045 : 0.0075, t, f, { kollision: false, verlauf: false });
  const zm = (z0 + z1) / 2;
  for (const s of [-1, 1]) { linie(s * 6.6, zm, 0.07, 23, 0x22252c); linie(0, zm + s * 11.5, 13.2, 0.07, 0x22252c); linie(s * 4.5, zm, 0.06, 18, 0x3f77b5); linie(0, zm + s * 9, 9, 0.06, 0x3f77b5); linie(0, zm + s * 3, 9, 0.06, 0x3f77b5); }
  linie(0, zm, 13.2, 0.07, 0x22252c);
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
    if (s > 0 && nr === 1) haenge(korbnetz(), 0, KORB.y, KORB.z); // hier wird geworfen: Das Netz kann zucken
    else for (let i = 0; i < 12; i++) { const w = (i / 12) * Math.PI * 2; b.box(Math.cos(w) * 0.18, BODEN + 2.62, kz + Math.sin(w) * 0.18, 0.012, 0.43, 0.012, 0xfffdf6, { kollision: false, verlauf: false }); }
    const l = s > 0 ? z1 - bz : bz - z0;
    for (const x of [-0.5, 0.5]) for (const y of [3.0, 3.75]) b.box(x, BODEN + y, bz + (s * l) / 2, 0.06, 0.06, l, 0xb8bec2, deko);
  }
  // Kästen, Matten, Langbank, Bälle
  b.box(-6.4, BODEN, 59.2, 1.5, 1.1, 0.8, 0xc9995c, { ...moebel, stoff: 'holz' }); for (let k = 1; k < 4; k++) b.box(-6.4, BODEN + k * 0.275, 59.2, 1.52, 0.015, 0.82, 0x6b4a2a, deko); b.box(-6.4, BODEN + 1.1, 59.2, 1.5, 0.14, 0.5, 0x8a5a34, deko);
  for (let i = 0; i < 5; i++) b.box(6.3, BODEN + i * 0.13, 59.4, 2, 0.12, 1.4, i % 2 ? 0x3f77b5 : 0x2f9c95, deko); b.kollision(6.3, BODEN + 0.33, 59.4, 2, 0.65, 1.4, undefined, true);
  for (const z of [66.5, 69.2]) { b.box(-tuer * 7.2, BODEN + 0.34, z, 0.35, 0.06, 2.4, 0xc9995c, { ...moebel, stoff: 'holz', rund: 0.015 }); for (const d of [-1, 1]) b.box(-tuer * 7.2, BODEN, z + d, 0.3, 0.34, 0.08, 0xc48a4e, deko); }
  for (const [x, z, f] of [[-6.9, 79.6, 0xe07a3c], [-6.5, 80.3, 0xfaf6ec], [-7.1, 80.8, 0x3f8f6a]]) b.kugel(x, BODEN + 0.13, z, 0.13, f, { fein: 2 });
  if (nr === 1) for (const [i, [wx, z, n]] of [...MATTEN, FREIE_MATTE].entries()) { const x = wx + TURN_X; b.box(x, BODEN, z, 1, 0.03, 2, [0x3f77b5, 0x2f9c95, 0x3f77b5, 0x2f9c95][i], { ...(i < 3 ? deko : {}), drehung: n, stoff: 'gewebe', rund: 0.012 }); for (const s of [-1, 1]) b.box(x + Math.sin(n) * s * 0.93, BODEN + 0.0295, z + Math.cos(n) * s * 0.93, 0.98, 0.002, 0.05, 0xe8e6de, { ...deko, drehung: n }); }
  // 2. Turnsaal: Volleyballnetz in der Mitte
  if (nr === 2) {
    for (const s of [-1, 1]) { b.zylinder(s * 5.1, BODEN, zm, 0.045, 0.045, 2.55, 0x3f77b5, { ...deko, stoff: 'metall', seiten: 18 }); b.kollisionRund(s * 5.1, BODEN, zm, 0.1, 2.5); b.box(s * 5.1, BODEN, zm, 0.3, 0.02, 0.3, 0x5a6268, deko); }
    for (const [y, h, f] of [[2.17, 0.07, 0xfaf8f2], [1.28, 0.04, 0xfaf8f2]]) b.box(0, BODEN + y, zm, 10.1, h, 0.012, f, deko);
    for (let x = -5; x <= 5; x += 0.2) b.box(x, BODEN + 1.3, zm, 0.008, 0.9, 0.008, 0x2a2d31, deko); for (let y = 1.4; y < 2.2; y += 0.15) b.box(0, BODEN + y, zm, 10, 0.008, 0.008, 0x2a2d31, deko);
    b.kollision(0, BODEN + 1.75, zm, 10, 0.95, 0.06);
  }
  wand(b, 'x', z1 + 0.1, -X, X, BODEN, H, 0.2, 0xe6cfa6); b.box(0, BODEN, z1 - 0.04, 2 * X, 2.4, 0.08, POLSTER, { ...deko, stoff: 'gewebe' });
  haenge(schild([`${nr}. Turnsaal`], 2.2, 0.5, '#c98a10'), 0, BODEN + 4.4, z0 + 0.02);
}
