// Alles draußen: Vorplatz, Stadion, Schulgarten, Hartplatz, Kleingärten,
// Hauptstraße, Nachbarhäuser, USZ, Dachgarten, Bäume. Nach Luftbildern in
// groben Maßen und stilisiert. +z = Norden, +x = Westen.

import { DACH_Y, STADION } from './masse';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Bauer, GRUPPE_WAND, pseudoZufall, schild, type BauOpt } from './bauer';
import { ATRIUM, christbaum } from './innen';
import { jahreszeit } from '../kern/stand';
import type { Himmel } from './himmel';

const flach: BauOpt = { kollision: false, schatten: false, verlauf: false };
const deko: BauOpt = { kollision: false };
const moebel: BauOpt = { moebel: true };

type Baum = [x: number, z: number, g: number, art?: number];


// ---------- Stadion ----------
/** Punkt auf dem Stadionumfang mit Radius r; t von 0 bis 1 gegen den Uhrzeigersinn (von oben gesehen). */
export function bahnPunkt(r: number, t: number): [number, number] {
  const { gerade, zN, zS } = STADION;
  const lb = Math.PI * r, ges = 2 * gerade + 2 * lb;
  let d = (((t % 1) + 1) % 1) * ges;
  if (d < gerade) return [r, zN - d];
  d -= gerade;
  if (d < lb) { const a = -(d / lb) * Math.PI; return [r * Math.cos(a), zS + r * Math.sin(a)]; }
  d -= lb;
  if (d < gerade) return [-r, zS + d];
  d -= gerade;
  const a = Math.PI - (d / lb) * Math.PI;
  return [r * Math.cos(a), zN + r * Math.sin(a)];
}
export const HAUPTSTRASSE: [number, number][] = [[60, 150], [0, 135], [-60, 118], [-110, 92], [-145, 50], [-165, 0], [-175, -60], [-180, -150]];

const farben = () => ({
  fruehling: { wiese: 0x9ccc6c, laub: [0x9fd06a, 0x86c25c, 0xf3b9cf, 0xb5db7c, 0xf7d3df], hecke: 0x5d9e4f },
  sommer: { wiese: 0x8fc163, laub: [0x74b862, 0x62a85a, 0x8cc86c, 0x559c58, 0xa0d078], hecke: 0x62a056 },
  herbst: { wiese: 0xb4b662, laub: [0xe08a3c, 0xd9a83a, 0xc4552f, 0xe6bf4d, 0x9aa548], hecke: 0x6f8a46 },
  winter: { wiese: 0xeaf0f4, laub: [0xdfe8ee, 0xcfdce4, 0xeef4f7, 0xd6e2e9, 0xe6eef2], hecke: 0x6d8f78 },
})[jahreszeit()];

export function baueUmgebung(b: Bauer, szene: THREE.Scene, physik: RAPIER.World, himmel: Himmel) {
  const zufall = pseudoZufall(15);
  const baeume: Baum[] = [];
  const f = farben();
  const winter = jahreszeit() === 'winter';
  boden(szene, physik, f.wiese);
  b.in('aussen', 'matt', () => {
    vorplatz(b, winter);
    wege(b, baeume, zufall);
    stadion(b, szene, baeume, zufall, winter);
    hartplatz(b, baeume, zufall);
    schulgarten(b, winter);
    kleingaerten(b, szene, zufall, baeume, f.hecke, winter);
    strasse(b);
    nachbarschaft(b);
    laternen(b, himmel);
    if (winter) christbaum(b, 11.5, 0, -14.5, 1.15);
  });
  b.in('dach', 'matt', () => dachgarten(b));
  baumNetze(szene, physik, baeume, f.laub, winter);
  grasNetze(szene, zufall, winter);
}

// ---------- Boden ----------
function boden(szene: THREE.Scene, physik: RAPIER.World, farbe: number) {
  const { x0, x1, z0, z1 } = ATRIUM;
  const form = new THREE.Shape([[-600, -600], [600, -600], [600, 600], [-600, 600]].map(([x, y]) => new THREE.Vector2(x, y)));
  form.holes.push(new THREE.Path([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const wiese = new THREE.Mesh(new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: farbe }));
  wiese.position.y = -0.02;
  wiese.receiveShadow = true;
  szene.add(wiese);
  const platte = (x: number, z: number, b: number, t: number) =>
    physik.createCollider(RAPIER.ColliderDesc.cuboid(b / 2, 1, t / 2).setTranslation(x, -1, z).setCollisionGroups(GRUPPE_WAND));
  const W = 600;
  platte(x0 - W / 2, 0, W, 2 * W); platte(x1 + W / 2, 0, W, 2 * W);
  platte((x0 + x1) / 2, z0 - W / 2, x1 - x0, W); platte((x0 + x1) / 2, z1 + W / 2, x1 - x0, W);
  for (const [x, z, b, t] of [[0, -222, 400, 2], [0, 156, 400, 2], [-158, 0, 2, 480], [168, 0, 2, 480]]) {
    physik.createCollider(RAPIER.ColliderDesc.cuboid(b / 2, 20, t / 2).setTranslation(x, 20, z).setCollisionGroups(GRUPPE_WAND));
  }
}

// ---------- Vorplatz ----------
const WEG = 0xd9d3c6, PFLASTER = 0xcfc8bb;

function vorplatz(b: Bauer, winter: boolean) {
  b.box(0, 0, -9.5, 31, 0.03, 18, PFLASTER, flach);
  b.box(0, 0, -20, 9, 0.032, 5, PFLASTER, flach);
  // Pflastermuster: Rautenband zum Eingang
  for (let z = -20; z < -4; z += 2.4) b.box(0, 0.028, z, 1.15, 0.008, 1.15, z % 4.8 ? 0xe6bb8c : 0x86a9c9, { ...flach, drehung: Math.PI / 4 });
  // Radständer mit Rädern
  const rad = (x: number, z: number, c: number) => {
    for (const s of [-1, 1]) b.form(new THREE.TorusGeometry(0.31, 0.025, 5, 16).rotateY(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, 0.34, z + s * 0.5), 0x2b2f36, deko);
    b.box(x, 0.55, z, 0.04, 0.04, 0.75, c, deko); b.box(x, 0.32, z - 0.15, 0.04, 0.5, 0.04, c, { ...deko, kippX: 0.35 }); b.box(x, 0.34, z + 0.42, 0.04, 0.62, 0.04, c, deko);
    b.box(x, 0.84, z - 0.27, 0.13, 0.05, 0.24, 0x2b2f36, deko); b.box(x, 0.96, z + 0.42, 0.44, 0.04, 0.04, 0x2b2f36, deko);
  };
  for (let i = 0; i < 6; i++) {
    const x = -14.6 + i * 0.95;
    for (const z of [-3, -3.9]) b.box(x, 0, z, 0.05, 0.75, 0.05, 0xb8bcc0, deko);
    b.box(x, 0.72, -3.45, 0.05, 0.05, 0.95, 0xb8bcc0, deko);
    if (i % 3 !== 2) rad(x + 0.2, -3.45, [0xe0633c, 0x3f77b5, 0x2f9c95, 0xf0b63a][i % 4]);
  }
  b.kollision(-12.2, 0.5, -3.45, 5.6, 1, 1.4, undefined, true);
  // Bänke
  for (const [x, z, d] of [[-10, -12, 0], [10, -9.5, 0], [-6.4, -16.6, Math.PI / 2], [6.4, -16.6, Math.PI / 2]] as number[][]) {
    b.box(x, 0.42, z, 2, 0.08, 0.5, 0xc98d52, { moebel: true, drehung: d });
    for (const s of [-0.75, 0.75]) b.box(x + Math.cos(d) * s, 0, z - Math.sin(d) * s, 0.1, 0.42, 0.44, 0x5d6b75, { ...deko, drehung: d });
  }
  // Beet mit Stauden am Wegrand
  const r = pseudoZufall(77);
  for (const s of [-1, 1]) {
    b.box(s * 12.8, 0, -17.2, 5, 0.32, 2.2, 0xb9b0a0);
    b.box(s * 12.8, 0.3, -17.2, 4.7, 0.04, 1.9, winter ? 0xf2f6f8 : 0x6f5138, flach);
    for (let i = 0; i < 22; i++) b.kugel(s * 12.8 + (r() - 0.5) * 4.3, 0.42 + r() * 0.2, -17.2 + (r() - 0.5) * 1.5, 0.13 + r() * 0.12, winter ? [0x8aa593, 0xffffff, 0xc23b44][i % 3] : [0x6fae5a, 0xf0c64a, 0xe85f7a, 0x8a74c9, 0xffffff][i % 5], { fein: 0 });
  }
  // Mistkübel, Anschlagtafel
  b.zylinder(5.2, 0, -5.6, 0.25, 0.22, 0.8, 0xe0633c, { kollision: true });
  // Schneemann im Winter
  if (winter) {
    b.kugel(-9.6, 0.5, -15.2, 0.62, 0xffffff, { fein: 2 }); b.kugel(-9.6, 1.3, -15.2, 0.44, 0xffffff, { fein: 2 }); b.kugel(-9.6, 1.93, -15.2, 0.31, 0xffffff, { fein: 2 });
    b.zylinder(-9.6, 1.98, -15.47, 0.005, 0.045, 0.3, 0xe88a3a, { kippX: -Math.PI / 2 });
    for (const s of [-0.1, 0.1]) b.kugel(-9.6 + s, 2.02, -15.48, 0.035, 0x22252c);
    for (const y of [1.15, 1.35, 1.52]) b.kugel(-9.6, y, -15.62 + Math.abs(y - 1.3) * 0.3, 0.035, 0x22252c);
    b.zylinder(-9.6, 2.17, -15.2, 0.33, 0.33, 0.04, 0x22252c); b.zylinder(-9.6, 2.2, -15.2, 0.2, 0.22, 0.32, 0x22252c);
    b.kollision(-9.6, 1, -15.2, 1, 2, 1, undefined, true);
  }
}

// ---------- Wege ----------
function wege(b: Bauer, baeume: Baum[], zufall: () => number) {
  b.box(0, 0, -23.5, 320, 0.026, 3.6, WEG, flach);
  b.box(46, 0, 50, 3.6, 0.028, 150, WEG, flach);
  b.box(-48, 0, 25, 4, 0.028, 100, WEG, flach);
  b.box(-1, 0, 86, 98, 0.03, 3, WEG, flach); // hinter dem Turnsaal
  b.box(37, 0, -31, 3, 0.03, 14, WEG, flach); // zum Stadion
  for (let z = -18; z < 118; z += 8) {
    baeume.push([51 + zufall() * 2, z + zufall() * 3, 0.95 + zufall() * 0.4]);
    if (z > -10 && Math.abs(z - 86) > 6) baeume.push([40.5 + zufall() * 1.5, z + 3 + zufall() * 3, 0.85 + zufall() * 0.4]);
  }
  for (let x = -140; x < 140; x += 9) {
    if (Math.abs(x) < 7 || Math.abs(x - 37) < 5) continue;
    baeume.push([x + zufall() * 3, -28 - zufall() * 2, 0.95 + zufall() * 0.5]);
    if (Math.abs(x) > 22) baeume.push([x + zufall() * 4, -17 - zufall() * 2, 0.85 + zufall() * 0.5]);
  }
}

// ---------- Stadion ----------
function stadion(b: Bauer, szene: THREE.Scene, baeume: Baum[], zufall: () => number, winter: boolean) {
  const { r: R, zN, zS } = STADION;
  const ring = (aussen: number, innen: number, farbe: number, y: number) => {
    const n = 140, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const [ax, az] = bahnPunkt(aussen, i / n), [ix, iz] = bahnPunkt(innen, i / n);
      pos.push(ax, y, az, ix, y, iz);
      const j = (i + 1) % n;
      idx.push(2 * i, 2 * i + 1, 2 * j, 2 * i + 1, 2 * j + 1, 2 * j);
    }
    return [pos, idx] as const;
  };
  const teil = (aussen: number, innen: number, farbe: number, y: number) => {
    const [pos, idx] = ring(aussen, innen, farbe, y);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: farbe, side: THREE.DoubleSide }));
    m.receiveShadow = true; szene.add(m);
  };
  teil(R + 3, R, 0xcdc6b8, 0.02);
  teil(R, R - 10, 0xc9573c, 0.03);
  for (let k = 0; k <= 8; k++) teil(R - 10 + k * 1.25 + 0.05, R - 10 + k * 1.25 - 0.05, 0xfaf2e8, 0.045);
  // Rasen mit Streifen
  const form = new THREE.Shape(Array.from({ length: 120 }, (_, i) => { const [x, z] = bahnPunkt(R - 10, i / 120); return new THREE.Vector2(x, -z); }));
  const rasen = new THREE.Mesh(new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: winter ? 0xe3ecee : 0x62ac52, side: THREE.DoubleSide }));
  rasen.position.y = 0.025; rasen.receiveShadow = true; szene.add(rasen);
  const fz = (zN + zS) / 2, fl = 100, fb = 58, W = 0xffffff;
  if (!winter) for (let k = 0; k < 10; k += 2) b.box(0, 0.026, fz - fl / 2 + (k + 0.5) * 10, fb, 0.006, 10, 0x72ba5e, flach);
  const l = (x: number, z: number, w: number, t: number) => b.box(x, 0.034, z, w, 0.006, t, winter ? 0x9fb6c2 : W, flach);
  l(0, fz + fl / 2, fb, 0.14); l(0, fz - fl / 2, fb, 0.14); l(fb / 2, fz, 0.14, fl); l(-fb / 2, fz, 0.14, fl); l(0, fz, fb, 0.14);
  b.form(new THREE.RingGeometry(9.08, 9.22, 48).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0.045, fz), winter ? 0x9fb6c2 : W, flach);
  for (const s of [1, -1]) {
    const tz = fz + (s * fl) / 2;
    l(0, tz - s * 16.5, 40, 0.14); for (const x of [-20, 20]) l(x, tz - s * 8.25, 0.14, 16.5);
    for (const x of [-3.66, 3.66]) { b.box(x, 0, tz, 0.12, 2.44, 0.12, W); b.box(x, 0, tz + s * 1.6, 0.06, 1.6, 0.06, 0xd6dadb, deko); }
    b.box(0, 2.44, tz, 7.44, 0.12, 0.12, W, deko);
    b.box(0, 0, tz + s * 1.6, 7.3, 1.7, 0.03, 0xffffff, { kollision: false, art: 'glas' });
  }
  // Zuschauertribüne und Start/Ziel
  for (let k = 0; k < 4; k++) b.box(48.4 + k * 0.9, 0, -125, 0.9, 0.42 * (k + 1), 44, k % 2 ? 0x3f77b5 : 0x5a8fc4);
  b.box(37, 0.04, STADION.zN - 8, 10, 0.012, 0.35, W, flach);
  for (const x of [31.4, 42.6]) b.box(x, 0, STADION.zN - 8, 0.22, 4.2, 0.22, 0xe0633c);
  b.box(37, 3.7, STADION.zN - 8, 11.4, 0.9, 0.16, 0x17324a, deko);
  const s1 = schild(['START · ZIEL'], 8, 0.8, '#17324a', '#ffd35c'); s1.position.set(37, 4.15, STADION.zN - 7.9); szene.add(s1);
  const s2 = schild(['START · ZIEL'], 8, 0.8, '#17324a', '#ffd35c'); s2.position.set(37, 4.15, STADION.zN - 8.1); s2.rotation.y = Math.PI; szene.add(s2);
  // Flutlicht
  for (const [x, z] of [[47, -75], [-47, -75], [47, -178], [-47, -178]]) { b.zylinder(x, 0, z, 0.14, 0.25, 15, 0x9aa3a8, { kollision: true }); b.box(x, 14.6, z, 2.4, 1.3, 0.3, 0xe8ecec, { ...deko, drehung: Math.sign(x) * 0.7 }); }
  for (let x = -60; x <= 60; x += 8) if (Math.abs(x - 37) > 5) baeume.push([x + zufall() * 3, -33.5 - zufall() * 1.2, 1 + zufall() * 0.3]);
  for (let z = -60; z > -200; z -= 12) { baeume.push([-52 - zufall() * 4, z + zufall() * 5, 1 + zufall() * 0.5]); baeume.push([57 + zufall() * 4, z + zufall() * 5, 1 + zufall() * 0.5]); }
}

// ---------- Hartplatz ----------
function hartplatz(b: Bauer, baeume: Baum[], zufall: () => number) {
  const hx = -87, hz = 52, hb = 34, hl = 44;
  b.box(hx, 0, hz, hb, 0.035, hl, 0xc9614a, flach);
  b.box(hx, 0.03, hz, 14, 0.01, 20, 0x3f77b5, flach);
  for (const [x, z, w, t] of [[hx, hz + hl / 2 - 1, hb - 2, 0.12], [hx, hz - hl / 2 + 1, hb - 2, 0.12], [hx + hb / 2 - 1, hz, 0.12, hl - 2], [hx - hb / 2 + 1, hz, 0.12, hl - 2], [hx, hz, hb - 2, 0.12]]) b.box(x, 0.036, z, w, 0.008, t, 0xfaf6ec, flach);
  for (const s of [1, -1]) {
    const tz = hz + s * (hl / 2 - 1);
    for (const x of [-1.5, 1.5]) for (let y = 0; y < 5; y++) b.box(hx + x, y * 0.4, tz, 0.1, 0.4, 0.1, y % 2 ? 0xfaf6ec : 0xd4483b, { ...deko, verlauf: false });
    for (let k = 0; k < 8; k++) b.box(hx - 1.35 + k * 0.386, 2, tz, 0.386, 0.1, 0.1, k % 2 ? 0xfaf6ec : 0xd4483b, { ...deko, verlauf: false });
    b.zylinder(hx + s * 12, 0, hz, 0.08, 0.1, 3.4, 0x5d6b75, { kollision: true });
    b.box(hx + s * 11.3, 2.7, hz, 0.06, 1, 1.6, 0xfffdf6, deko);
    b.form(new THREE.TorusGeometry(0.23, 0.025, 6, 16).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(hx + s * 11.0, 2.95, hz), 0xe0522c, deko);
  }
  const zaun = (x: number, z: number, w: number, t: number) => { b.box(x, 0, z, w, 3.6, t, 0x4f7f66, { art: 'glas', moebel: true }); const n = Math.round(Math.max(w, t) / 4); for (let i = 0; i <= n; i++) b.box(x - w / 2 + (w > t ? (i / n) * w : w / 2), 0, z - t / 2 + (t > w ? (i / n) * t : t / 2), 0.08, 3.7, 0.08, 0x3f6b55, deko); };
  zaun(hx, hz + hl / 2 + 1, hb + 2, 0.05); zaun(hx, hz - hl / 2 - 1, hb + 2, 0.05); zaun(hx - hb / 2 - 1, hz, 0.05, hl + 2); zaun(hx + hb / 2 + 1, hz - 5, 0.05, hl - 8);
  for (let k = 0; k < 52; k++) {
    const x = -52 - zufall() * 85, z = -8 + zufall() * 108;
    if (x < hx + hb / 2 + 4 && x > hx - hb / 2 - 4 && z < hz + hl / 2 + 4 && z > hz - hl / 2 - 4) continue;
    if (abstandStrasse(x, z) < 16) continue;
    baeume.push([x, z, 0.9 + zufall() * 0.8, zufall() < 0.25 ? 1 : 0]);
  }
}

function abstandStrasse(x: number, z: number): number {
  let d = 1e9;
  for (let i = 0; i < HAUPTSTRASSE.length - 1; i++) {
    const [ax, az] = HAUPTSTRASSE[i], [ex, ez] = HAUPTSTRASSE[i + 1];
    const t = THREE.MathUtils.clamp(((x - ax) * (ex - ax) + (z - az) * (ez - az)) / ((ex - ax) ** 2 + (ez - az) ** 2), 0, 1);
    d = Math.min(d, Math.hypot(x - ax - t * (ex - ax), z - az - t * (ez - az)));
  }
  return d;
}

// ---------- Schulgarten hinter dem Turnsaal ----------
function schulgarten(b: Bauer, winter: boolean) {
  const r = pseudoZufall(5);
  b.box(0, 0, 100, 34, 0.02, 25, winter ? 0xe4ebf0 : 0xdcc9a2, flach);
  // Hochbeete aus Paletten
  const beet = (x: number, z: number, art: number) => {
    b.box(x, 0, z, 3.4, 0.62, 1.4, 0xb98a56, moebel);
    for (let k = 0; k < 3; k++) b.box(x, 0.06 + k * 0.2, z, 3.46, 0.12, 1.46, k % 2 ? 0xc99a64 : 0xd4a770, deko);
    b.box(x, 0.6, z, 3.2, 0.05, 1.2, winter ? 0xf4f7f9 : 0x5f4530, flach);
    if (winter && art !== 1) return;
    for (let i = 0; i < 5; i++) for (const s of [-0.3, 0.3]) {
      const px = x - 1.3 + i * 0.65, pz = z + s;
      if (art === 0) { b.kugel(px, 0.76, pz, 0.2, 0x5da24f, { sy: 0.7, fein: 0 }); b.kugel(px + 0.12, 0.72, pz - 0.12, 0.07, 0xe0373f); } // Erdbeeren
      if (art === 1) { b.kugel(px, 0.8, pz, 0.24, i % 2 ? 0x7fc26a : 0x8e6bb0, { sy: 0.75, fein: 1 }); } // Kohl
      if (art === 2) { b.box(px, 0.62, pz, 0.04, 1.1, 0.04, 0xc9a56a, deko); for (let k = 0; k < 3; k++) { b.kugel(px, 0.95 + k * 0.28, pz, 0.17, 0x4f9a48, { fein: 0 }); b.kugel(px + 0.13, 0.9 + k * 0.28, pz - 0.1, 0.065, k ? 0xe04a34 : 0xf0a03a); } } // Paradeiser
      if (art === 3) { b.box(px, 0.62, pz, 0.03, 0.45 + r() * 0.4, 0.03, 0x5da24f, deko); b.kugel(px, 1.15 + r() * 0.3, pz, 0.12, [0xf4c542, 0xe85f7a, 0xb16bd0, 0xffffff][i % 4], { fein: 0 }); } // Blumen
    }
  };
  [[-10.5, 94, 0], [-10.5, 97.6, 2], [-5.4, 97.6, 1], [10.5, 97.6, 3], [5.4, 97.6, 0], [10.5, 107.5, 2], [5.4, 107.5, 1], [-5.4, 107.5, 3]].forEach(([x, z, a]) => beet(x, z, a));
  // Gerätehütte
  b.box(13.5, 0, 91, 3.6, 2.3, 3, 0xe3cba0); b.box(11.68, 0, 91, 0.06, 1.95, 1, 0x3f8f6a, deko);
  b.box(12.55, 2.45, 91, 2.35, 0.12, 3.5, 0xa9523c, { ...deko, kippZ: 0.35 }); b.box(14.45, 2.45, 91, 2.35, 0.12, 3.5, 0xa9523c, { ...deko, kippZ: -0.35 });
  // Gewächshaus
  b.box(-12.4, 0, 105.5, 5, 0.4, 6, 0xc9c3b8); b.box(-12.4, 0.4, 105.5, 4.9, 2, 5.9, 0xd2f0ee, { art: 'glas' });
  for (const s of [-1, 1]) b.box(-12.4 + s * 1.28, 2.8, 105.5, 2.75, 0.05, 6.1, 0xd2f0ee, { kollision: false, art: 'glas', kippZ: -s * 0.38 });
  for (const x of [-14.8, -12.4, -10]) for (const z of [102.6, 105.5, 108.4]) b.box(x, 0.4, z, 0.08, x === -12.4 ? 2.95 : 2, 0.08, 0xfaf8f2, deko);
  for (let i = 0; i < 12; i++) { b.zylinder(-14 + (i % 3) * 1.6, 0.4, 103.2 + Math.floor(i / 3) * 1.5, 0.16, 0.12, 0.24, 0xcf7a5e); b.kugel(-14 + (i % 3) * 1.6, 0.85, 103.2 + Math.floor(i / 3) * 1.5, 0.26, [0x5da24f, 0x7fc26a, 0x4c8f56][i % 3], { sy: 1.3, fein: 0 }); }
  // Bienenstöcke
  for (let i = 0; i < 3; i++) { const x = 11 + i * 1.7; b.box(x, 0, 103.2, 0.8, 0.35, 0.7, 0x8a6a48, deko); b.box(x, 0.35, 103.2, 0.75, 0.75, 0.65, [0xf0c64a, 0x6fa9d6, 0xe88a5a][i], moebel); b.box(x, 1.1, 103.2, 0.9, 0.1, 0.8, 0xfaf6ec, deko); b.box(x, 0.45, 102.86, 0.4, 0.05, 0.05, 0x3a2f28, deko); }
  // Teich mit Steinen, Regentonne, Kompost
  b.zylinder(-0.2, 0.0, 102.5, 2.2, 2.2, 0.05, winter ? 0xcfe6f2 : 0x58a7c9, { seiten: 20, verlauf: false });
  for (let i = 0; i < 16; i++) { const w = (i / 16) * Math.PI * 2; b.kugel(-0.2 + Math.cos(w) * 2.35, 0.1, 102.5 + Math.sin(w) * 2.35, 0.26 + r() * 0.16, i % 2 ? 0xb9b3a8 : 0xa39d92, { sy: 0.7, fein: 0 }); }
  if (!winter) for (const [x, z] of [[-0.9, 102], [0.7, 103.2], [0.3, 101.6]]) b.zylinder(x, 0.05, z, 0.28, 0.28, 0.02, 0x6fb457, { seiten: 9 });
  b.kollision(-0.2, 0.3, 102.5, 3.2, 0.6, 3.2, undefined, true);
  b.zylinder(11.2, 0, 93.4, 0.42, 0.38, 1.05, 0x3f8f6a, { kollision: true });
  b.box(14.8, 0, 96, 1.6, 0.9, 1.6, 0x9a744a, moebel); b.box(14.8, 0.85, 96, 1.4, 0.08, 1.4, 0x5f4530, deko);
  // Zaun, Vogelscheuche
  for (let x = -17; x <= 17; x += 1.0) b.box(x, 0, 112.6, 0.12, 1.05, 0.06, 0xe9dcc2, deko);
  for (const y of [0.3, 0.75]) b.box(0, y, 112.66, 34, 0.08, 0.05, 0xd8c7a4, deko);
  b.kollision(0, 0.6, 112.6, 34, 1.2, 0.2, undefined, true);
  b.box(-7.8, 0, 110.4, 0.1, 1.9, 0.1, 0x8a6a48, deko); b.box(-7.8, 1.3, 110.4, 1.5, 0.22, 0.22, 0x3f77b5, deko); b.box(-7.8, 0.75, 110.4, 0.6, 0.75, 0.3, 0x3f77b5, deko);
  b.kugel(-7.8, 1.85, 110.4, 0.24, 0xe8c98a, { fein: 2 }); b.zylinder(-7.8, 1.98, 110.4, 0.45, 0.45, 0.04, 0xc99a4a); b.zylinder(-7.8, 2.0, 110.4, 0.16, 0.22, 0.25, 0xc99a4a);
}

// ---------- Kleingärten ----------
function kleingaerten(b: Bauer, szene: THREE.Scene, zufall: () => number, baeume: Baum[], hecke: number, winter: boolean) {
  const wandF = [0xf7ead0, 0xf2d3b0, 0xcfe0e6, 0xf4e39a, 0xe6c3b8, 0xd5e3c4], dachF = [0xc45a3c, 0xd9774a, 0x7a8590, 0xa84c38, 0x5d7a86];
  const giebel = (w: number, h: number, t: number) => {
    const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
  };
  for (let x = 60; x < 160; x += 13) for (let z = -12; z < 150; z += 15) {
    const weg = (x - 60) % 39 === 26;
    if (weg) { if (z < 0) b.box(x, 0, 68, 2.4, 0.03, 176, WEG, flach); continue; }
    const w = 3.8 + zufall() * 1.8, t = 4 + zufall() * 1.6, h = 2.4 + zufall() * 0.5;
    const hx = x + (zufall() - 0.5) * 3, hz = z + (zufall() - 0.5) * 4;
    b.box(hx, 0, hz, w, h, t, wandF[Math.floor(zufall() * 6)], { kollision: x < 100 });
    b.form(giebel(w + 0.7, 1.5, t + 0.7), new THREE.Matrix4().makeTranslation(hx, h, hz), winter ? 0xf4f8fa : dachF[Math.floor(zufall() * 5)], deko);
    b.box(hx - w / 2 - 0.02, 0, hz, 0.06, 1.95, 0.85, [0x3f8f6a, 0x3f77b5, 0xe0633c][Math.floor(zufall() * 3)], deko);
    for (const s of [-1, 1]) b.box(hx - w / 2 - 0.02, 1.0, hz + s * t * 0.3, 0.05, 0.85, 0.8, 0xa8d4e6, deko);
    // Gemüsebeet und Zaun
    if (!winter) for (let k = 0; k < 3; k++) b.box(x + 3.8, 0, z - 4 + k * 1.3, 2.6, 0.22, 0.6, [0x6fae5a, 0x8cc063, 0xe8a94a][k], { ...deko, verlauf: false });
    if (zufall() < 0.65) baeume.push([x + (zufall() - 0.5) * 8, z + 5 + zufall() * 1.6, 0.5 + zufall() * 0.3]);
    b.box(x, 0, z + 7.4, 11, 0.9, 0.35, hecke, { kollision: false });
  }
  for (let x = 53.5; x < 160; x += 13) {
    for (let z = -16; z < 154; z += 34) b.box(x, 0, z + 17, 0.8, 1.5, x < 54 ? 31 : 34, hecke, { moebel: x < 54, kollision: x < 54 });
  }
  void szene;
}

// ---------- Straße, Haltestelle ----------
function strasse(b: Bauer) {
  for (let i = 0; i < HAUPTSTRASSE.length - 1; i++) {
    const [ax, az] = HAUPTSTRASSE[i], [ex, ez] = HAUPTSTRASSE[i + 1];
    const l = Math.hypot(ex - ax, ez - az) + 1.5, w = Math.atan2(ex - ax, ez - az), mx = (ax + ex) / 2, mz = (az + ez) / 2;
    const o: BauOpt = { ...flach, drehung: w };
    b.box(mx, 0, mz, 26, 0.022, l, 0xd3cdc0, o);
    b.box(mx, 0, mz, 16, 0.035, l, 0x747a82, o);
    b.box(mx, 0, mz, 3.4, 0.045, l, 0xa9a59c, o);
    for (const s of [-0.75, 0.75]) b.box(mx + Math.cos(w) * s, 0.04, mz - Math.sin(w) * s, 0.09, 0.02, l, 0x5d6670, o);
    for (const s of [-4.6, 4.6]) for (let d = -l / 2 + 2; d < l / 2; d += 6) b.box(mx + Math.cos(w) * s + Math.sin(w) * d, 0.035, mz - Math.sin(w) * s + Math.cos(w) * d, 0.16, 0.01, 2.6, 0xfaf6ec, o);
  }
  // Haltestelle
  const w = Math.atan2(-60, -17);
  b.box(-20, 0, 118.4, 5, 0.14, 2.2, 0xc9c3b8, { drehung: w + Math.PI / 2 });
  b.box(-20.4, 0.14, 117.6, 4.4, 2.3, 0.06, 0xcfe8ee, { art: 'glas', drehung: w + Math.PI / 2 });
  b.box(-20.1, 2.4, 118.4, 4.8, 0.1, 1.9, 0xd4483b, { ...deko, drehung: w + Math.PI / 2 });
  b.zylinder(-16.5, 0, 119.6, 0.05, 0.05, 2.7, 0x9aa3a8, { kollision: true }); b.zylinder(-16.5, 2.5, 119.6, 0.38, 0.38, 0.06, 0xfaf6ec, { kippX: Math.PI / 2, seiten: 20 });
}

function nachbarschaft(b: Bauer) {
  const bloecke: [number, number, number, number, number][] = [
    [62, 178, 46, 14, 18], [8, 170, 50, 14, 20], [-48, 156, 44, 16, 19], [-104, 140, 40, 16, 21], [-150, 112, 30, 26, 19], [-190, 62, 14, 50, 18], [-205, 0, 14, 56, 22], [-214, -70, 14, 60, 19],
    [100, -200, 50, 14, 17], [40, -236, 60, 14, 20], [-40, -236, 60, 14, 18],
  ];
  const putz = [0xf3dfb8, 0xe9c3a4, 0xd8dfd0, 0xf0d0c0, 0xe4d9c4, 0xc9d6de];
  bloecke.forEach(([x, z, w, t, h], i) => {
    const c = putz[i % 6];
    b.box(x, 0, z, w, h, t, c, deko);
    b.box(x, 0, z, w + 0.2, 3.4, t + 0.2, new THREE.Color(c).multiplyScalar(0.8).getHex(), deko);
    b.box(x, h, z, w + 0.8, 0.5, t + 0.8, 0xfaf3e4, deko);
    const s = new THREE.Shape([[-1, 0], [1, 0], [0.55, 1], [-0.55, 1]].map(([a, y]) => new THREE.Vector2(a, y)));
    const lang = w > t;
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).scale((lang ? t : w) / 2 + 0.3, 4, lang ? w + 0.4 : t + 0.4);
    if (lang) g.rotateY(Math.PI / 2);
    b.form(g, new THREE.Matrix4().makeTranslation(x, h + 0.5, z), i % 3 === 1 ? 0x8a6a62 : 0xb85a42, deko);
    // Fensterraster auf den sichtbaren Seiten
    const st = Math.floor((h - 3.6) / 3.3);
    for (let e = 0; e < st; e++) {
      const y = 4.4 + e * 3.3;
      if (lang) for (let a = -w / 2 + 2; a < w / 2 - 1; a += 3.2) b.box(x + a, y, z, 1.25, 1.8, t + 0.12, 0x6d97ad, { ...deko, schatten: false, verlauf: false });
      else for (let a = -t / 2 + 2; a < t / 2 - 1; a += 3.2) b.box(x, y, z + a, w + 0.12, 1.8, 1.25, 0x6d97ad, { ...deko, schatten: false, verlauf: false });
    }
  });
  // Universitätssportzentrum im Südosten
  b.box(-118, 0, -110, 74, 11, 70, 0xe8e6df); b.box(-118, 7, -110, 74.3, 1.8, 70.3, 0x7fa9bd, deko);
  for (let x = -150; x <= -86; x += 8) b.box(x, 11, -110, 4, 1.5, 60, 0xfaf8f4, deko);
  b.box(-88, 0, -60, 28, 13, 18, 0xd5dcdd); for (let g = 1; g < 4; g++) b.box(-88, g * 3.4 - 1.2, -60, 28.1, 1.5, 18.1, 0x7fa9bd, { ...deko, schatten: false });
  // Kunstrasenplatz im Südwesten
  b.box(108, 0, -112, 62, 0.03, 100, 0x4f9a5a, flach);
  for (const [x, z, w, t] of [[108, -112, 58, 0.14], [108, -64, 58, 0.14], [108, -160, 58, 0.14], [79, -112, 0.14, 96], [137, -112, 0.14, 96]]) b.box(x, 0.032, z, w, 0.006, t, 0xffffff, flach);
}

function laternen(b: Bauer, himmel: Himmel) {
  const kugeln: [number, number, number][] = [];
  const l = (x: number, z: number) => { b.zylinder(x, 0, z, 0.05, 0.09, 3.7, 0x3a4a56, { kollision: true, seiten: 8 }); b.zylinder(x, 3.95, z, 0.26, 0.2, 0.07, 0x3a4a56); kugeln.push([x, 3.8, z]); };
  for (const s of [-1, 1]) { l(s * 5.6, -11); l(s * 14.6, -10); l(s * 5.6, -20.5); }
  for (let x = -120; x <= 130; x += 25) if (Math.abs(x) > 10) l(x, -21.2);
  for (let z = 0; z < 120; z += 24) { l(44, z); if (z < 80) l(-45.6, z); }
  for (const x of [-15, 15]) { l(x, 88.4); l(x, 111); }
  const mat = new THREE.MeshLambertMaterial({ color: 0xfff6e0, emissive: 0xffd98a, emissiveIntensity: 0 });
  himmel.leuchtend.push({ mat, staerke: 1.6 });
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 10, 8), mat, kugeln.length);
  // weicher Lichtkegel am Boden, nur nachts sichtbar
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  const v = g.createRadialGradient(64, 64, 0, 64, 64, 64); v.addColorStop(0, 'rgba(255,214,140,.75)'); v.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = v; g.fillRect(0, 0, 128, 128);
  const kegel = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), kugeln.length);
  const m = new THREE.Matrix4();
  kugeln.forEach(([x, y, z], i) => { inst.setMatrixAt(i, m.makeTranslation(x, y, z)); kegel.setMatrixAt(i, m.makeTranslation(x, 0.07, z)); });
  inst.frustumCulled = kegel.frustumCulled = false; kegel.renderOrder = 1;
  kegel.onBeforeRender = () => { (kegel.material as THREE.MeshBasicMaterial).opacity = himmel.nacht * 0.6; };
  b.szene.add(inst, kegel);
}

// ---------- Dachgarten ----------
function dachgarten(b: Bauer) {
  // Südlich von z = 11.2 steht die Brüstung des echten Modells
  const y = DACH_Y, z0 = 11.3, z1 = 17.4, X = 10.4;
  b.box(0, y - 0.25, (z0 + z1) / 2, 2 * X, 0.25, z1 - z0, 0xc79a62, { verlauf: false });
  for (let x = -X + 0.4; x < X; x += 0.8) b.box(x, y, (z0 + z1) / 2, 0.04, 0.006, z1 - z0, 0xa97e4a, flach);
  // unsichtbare Grenzen und Geländer
  for (const s of [-1, 1]) { b.kollision(s * X, y + 1.5, (z0 + z1) / 2, 0.3, 3, z1 - z0); b.box(s * X, y, (z0 + z1) / 2, 0.08, 1.05, z1 - z0, 0xcfe8ee, { kollision: false, art: 'glas' }); b.box(s * X, y + 1.05, (z0 + z1) / 2, 0.1, 0.06, z1 - z0, 0xfaf6ec, deko); }
  for (const z of [z0, z1]) { b.kollision(0, y + 1.5, z, 2 * X, 3, 0.3); b.box(0, y, z, 2 * X, 1.05, 0.08, 0xcfe8ee, { kollision: false, art: 'glas' }); b.box(0, y + 1.05, z, 2 * X, 0.06, 0.1, 0xfaf6ec, deko); }
  // Liftausstieg
  b.box(-9.2, y, 12.5, 1.9, 2.4, 1.9, 0xd9e0e1); b.box(-8.22, y, 12.5, 0.05, 2.1, 1.1, 0x3f77b5, deko);
  // Gräserbeete mit Tonfiguren auf Stäben
  const r = pseudoZufall(21);
  for (const [x, z, w, t] of [[-4, 16.3, 7, 1.3], [5, 16.3, 7, 1.3], [8.9, 12.4, 1.8, 4.2]]) {
    b.box(x, y, z, w, 0.45, t, 0xcf7a5e, moebel);
    for (let i = 0; i < 46; i++) b.box(x + (r() - 0.5) * (w - 0.3), y + 0.42, z + (r() - 0.5) * (t - 0.3), 0.045, 0.3 + r() * 0.45, 0.045, [0xd9c26a, 0xb9b85a, 0xe6d391, 0x93ab58][i % 4], { ...deko, kippX: (r() - 0.5) * 0.5, kippZ: (r() - 0.5) * 0.5 });
    const n = Math.round(Math.max(w, t) / 1.6);
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n - 0.5, px = x + (w > t ? q * w : 0), pz = z + (t > w ? q * t : 0), c = [0xe0633c, 0x3f77b5, 0xf0b63a, 0x2f9c95, 0xd94f70][Math.floor(r() * 5)];
      b.box(px, y + 0.4, pz, 0.04, 0.95, 0.04, 0x8a6a48, deko); b.kugel(px, y + 1.45, pz, 0.18, c, { fein: 1, sy: 1.2 }); b.kugel(px, y + 1.75, pz, 0.11, 0xe8c9a0, { fein: 1 });
      if (i % 2) b.zylinder(px, y + 1.82, pz, 0.01, 0.12, 0.2, c);
    }
  }
  // Sockel der Zeitkapsel
  b.zylinder(0, y, 13, 1.25, 1.4, 0.16, 0xf8d9a4, { seiten: 24, kollision: false }); b.zylinder(0, y + 0.16, 13, 0.45, 0.6, 0.62, 0xfaf6ec, { seiten: 16, kollision: true, moebel: false });
  // Hängematte, Lichterkette
  for (const x of [-3.4, 3.4]) b.zylinder(x, y, 11.6, 0.06, 0.06, 2.6, 0x8a6a48, { kollision: true });
  for (let i = 0; i <= 14; i++) { const t = i / 14; b.kugel(-3.4 + t * 6.8, y + 2.55 - Math.sin(t * Math.PI) * 0.5, 11.6, 0.075, [0xffe07a, 0xff9d7a, 0x9fe0ff][i % 3], { art: 'leucht' }); }
}

// ---------- Bäume und Gras als Instanzen ----------
function baumNetze(szene: THREE.Scene, physik: RAPIER.World, liste: Baum[], laub: number[], winter: boolean) {
  const stammGeo = new THREE.CylinderGeometry(0.13, 0.24, 2.8, 7).translate(0, 1.4, 0);
  const krone = (teile: number[][]) => {
    const pos: number[] = [], nor: number[] = [];
    for (const [x, y, z, r, sy] of teile) {
      const g = new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z);
      g.computeVertexNormals();
      pos.push(...(g.getAttribute('position').array as Float32Array)); nor.push(...(g.getAttribute('normal').array as Float32Array));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    // unten dunkler, oben heller
    const c = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) { const h = 0.74 + 0.3 * THREE.MathUtils.clamp((pos[i + 1] - 2.2) / 3.6, 0, 1); c[i] = c[i + 1] = h; c[i + 2] = h * 0.98; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const arten = [krone([[0, 4.2, 0, 1.75, 0.95], [1.15, 3.6, 0.3, 1.15, 0.9], [-1.0, 3.5, -0.5, 1.2, 0.9], [0.1, 3.4, -1.1, 1.0, 0.9]]), krone([[0, 3.2, 0, 1.15, 1.3], [0, 4.9, 0, 0.95, 1.4], [0, 6.3, 0, 0.6, 1.5]])];
  const rinde = new THREE.MeshLambertMaterial({ color: winter ? 0x8a7260 : 0x8a6244 });
  const staemme = new THREE.InstancedMesh(stammGeo, rinde, liste.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), hoch = new THREE.Vector3(0, 1, 0);
  const setze = (netz: THREE.InstancedMesh, i: number, [x, z, s]: Baum, k: number) => { q.setFromAxisAngle(hoch, k * 1.7); m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.95 + (k % 4) * 0.05), s)); netz.setMatrixAt(i, m); };
  liste.forEach((e, i) => {
    setze(staemme, i, e, i);
    physik.createCollider(RAPIER.ColliderDesc.cylinder(1.5, 0.3 * e[2]).setTranslation(e[0], 1.5, e[1]).setCollisionGroups((0x0002 << 16) | 0xffff));
  });
  staemme.castShadow = true; szene.add(staemme);
  arten.forEach((geo, art) => {
    const teil = liste.map((e, i) => [e, i] as const).filter(([e]) => (e[3] ?? 0) === art);
    const netz = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), teil.length);
    teil.forEach(([e, i], k) => { setze(netz, k, e, i); netz.setColorAt(k, new THREE.Color(laub[i % laub.length])); });
    netz.castShadow = true; szene.add(netz);
  });
}

function grasNetze(szene: THREE.Scene, zufall: () => number, winter: boolean) {
  if (winter) return;
  const n = 1500;
  const geo = new THREE.ConeGeometry(0.05, 0.34, 3).translate(0, 0.16, 0);
  const netz = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
  const m = new THREE.Matrix4();
  const c = [0x77b04f, 0x8fc163, 0x6aa348, 0xf6e27a, 0xffffff, 0xf0a0b8];
  for (let i = 0; i < n; i++) {
    let x = 0, z = 0;
    do { x = -46 + zufall() * 92; z = -36 + zufall() * 118; } while ((Math.abs(x) < 36 && z > -1 && z < 58) || (Math.abs(x) < 28 && z > 40) || (Math.abs(x) < 16.5 && z < 0 && z > -19) || (z < -21 && z > -26) || Math.abs(x + 48) < 3);
    const s = 0.6 + zufall() * 0.9;
    m.makeScale(s, s, s).setPosition(x, 0, z);
    netz.setMatrixAt(i, m);
    netz.setColorAt(i, new THREE.Color(c[zufall() < 0.82 ? i % 3 : 3 + (i % 3)]));
  }
  szene.add(netz);
}

export { DACH_Y, STADION };
