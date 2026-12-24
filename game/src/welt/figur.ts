// Figuren: Spieler:in, erfundene Charaktere und Passant:innen aus einem Baukasten.
// Jede Figur besteht aus nur sechs Netzen (Körper, Kopf, zwei Arme, zwei Beine).
// Vorne ist -z.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FigurWahl } from '../kern/stand';

export const HAUT = [0xf6d3b8, 0xe8b48e, 0xc98d62, 0x9c6540, 0x6d4329, 0xf9e0cd];
export const HAAR = [0x2a1d18, 0x5a3823, 0xa46a35, 0xe0b45c, 0xb4452c, 0x8f949b, 0x3f6fae, 0xc85a8e];
export const JACKE = [0x3f77b5, 0xe0633c, 0x3f8f6a, 0xf0b63a, 0x8a5bb0, 0xd94f70, 0x2f3b4a, 0xf3ede0];
export const HOSE = [0x2d3444, 0x5a6f8c, 0x7a6248, 0x8a8f96, 0x354a3a];
export const RUCKSACK = [0xe88a3a, 0x2f9c95, 0xd4483b, 0x6a57a8, 0xf0c64a];
export const FRISUREN = ['kurz', 'locken', 'lang', 'dutt', 'zopf', 'tuch', 'undercut', 'glatze'];
/** Kopfbedeckungen und wie viele Kipferl man dafür braucht. */
export const HUETE: [string, number][] = [['keiner', 0], ['haube', 3], ['kappe', 6], ['brille', 9], ['kopfhoerer', 13], ['kochhut', 18], ['zylinder', 24], ['krone', 30]];

type Teil = [THREE.BufferGeometry, number];

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const schattenMat = new THREE.MeshBasicMaterial({ color: 0x0c1a26, transparent: true, opacity: 0.22, depthWrite: false });
const schattenGeo = new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2);

function verschmelze(teile: Teil[]): THREE.Mesh {
  const geos = teile.map(([g, f]) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const a of Object.keys(n.attributes)) if (a !== 'position' && a !== 'normal') n.deleteAttribute(a);
    const c = new THREE.Color(f);
    const anz = n.getAttribute('position').count;
    const arr = new Float32Array(anz * 3);
    for (let i = 0; i < anz; i++) c.toArray(arr, i * 3);
    n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return n;
  });
  const m = new THREE.Mesh(mergeGeometries(geos), material);
  m.castShadow = true;
  return m;
}

const kugel = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, s = 14) =>
  new THREE.SphereGeometry(r, s, Math.round(s * 0.7)).scale(sx, sy, sz).translate(x, y, z);
const kapsel = (r: number, l: number, x: number, y: number, z: number) => new THREE.CapsuleGeometry(r, l, 3, 9).translate(x, y, z);
const quader = (b: number, h: number, t: number, x: number, y: number, z: number) => new THREE.BoxGeometry(b, h, t).translate(x, y, z);
/** Kugelkappe, offen nach unten; dreh kippt sie nach hinten */
const kappe = (r: number, winkel: number, dreh: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) =>
  new THREE.SphereGeometry(r, 16, 9, 0, Math.PI * 2, 0, winkel).rotateX(dreh).scale(sx, sy, sz).translate(x, y, z);

export interface Figur {
  gruppe: THREE.Group;
  koerper: THREE.Group;
  kopf: THREE.Group;
  arme: THREE.Mesh[];
  beine: THREE.Mesh[];
}

export interface FigurOpt {
  haut: number; haar: number; frisur: string; jacke: number; hose: number;
  rucksack?: number; hut?: string; groesse?: number; brille?: boolean; schuhe?: number; schal?: number; kittel?: boolean;
}

export function ausWahl(w: FigurWahl): FigurOpt {
  return { haut: HAUT[w.haut] ?? HAUT[0], haar: HAAR[w.haar] ?? HAAR[0], frisur: w.frisur, jacke: JACKE[w.jacke] ?? JACKE[0], hose: HOSE[w.hose] ?? HOSE[0], rucksack: RUCKSACK[w.rucksack] ?? RUCKSACK[0], hut: w.hut };
}

function haare(o: FigurOpt): Teil[] {
  const h = o.haar;
  switch (o.frisur) {
    case 'glatze': return [];
    case 'locken': {
      const t: Teil[] = [[kappe(0.262, 1.75, 0.42, 0, 0, 0.015), h]];
      for (let i = 0; i < 9; i++) { const w = 0.35 + (i / 8) * (Math.PI * 2 - 0.7) + Math.PI * 1.5; t.push([kugel(0.1, Math.cos(w) * 0.2, 0.12, 0.02 + Math.sin(w) * 0.2, 1, 1, 1, 7), h]); }
      t.push([kugel(0.13, 0, 0.24, 0.02, 1.3, 0.8, 1.2, 8), h]);
      return t;
    }
    case 'lang': return [[kappe(0.262, 1.75, 0.45, 0, 0, 0.012), h], [kugel(0.2, 0, -0.14, 0.13, 1.18, 1.45, 0.62), h], [quader(0.16, 0.06, 0.05, -0.07, 0.16, -0.205), h]];
    case 'dutt': return [[kappe(0.26, 1.7, 0.5, 0, 0, 0.01), h], [kugel(0.105, 0, 0.27, 0.11), h]];
    case 'zopf': return [[kappe(0.26, 1.7, 0.48, 0, 0, 0.01), h], [kugel(0.075, 0, 0.1, 0.27), h], [kapsel(0.06, 0.24, 0, -0.1, 0.3), h]];
    case 'tuch': return [[kappe(0.278, 2.25, 0.72, 0, 0, 0.01), h], [kugel(0.19, 0, -0.2, 0.02, 1.2, 0.72, 1.05), h]];
    case 'undercut': return [[kappe(0.262, 1.15, 0.15, 0, 0.012, 0, 0.94, 1.12, 1), h], [quader(0.24, 0.09, 0.1, 0.02, 0.215, -0.15), h]];
    default: return [[kappe(0.26, 1.62, 0.42, 0, 0, 0.01), h], [kugel(0.09, 0.06, 0.2, -0.14, 1.5, 0.7, 0.9, 8), h]];
  }
}

function hut(art: string | undefined): Teil[] {
  switch (art) {
    case 'haube': return [[kappe(0.285, 1.42, 0.2, 0, 0.03, 0.01), 0xd4483b], [new THREE.TorusGeometry(0.265, 0.045, 7, 18).rotateX(Math.PI / 2 + 0.2).translate(0, 0.07, 0), 0xf6efe0], [kugel(0.075, 0, 0.35, 0.06), 0xf6efe0]];
    case 'kappe': return [[kappe(0.283, 1.35, 0.1, 0, 0.04, 0), 0x3f77b5], [new THREE.CylinderGeometry(0.2, 0.2, 0.025, 16, 1, false, Math.PI / 2, Math.PI).scale(1, 1, 1.1).translate(0, 0.1, -0.2), 0x2c5a8e]];
    case 'brille': return [[new THREE.TorusGeometry(0.068, 0.015, 6, 14).translate(-0.085, 0.02, -0.235), 0x1d2a36], [new THREE.TorusGeometry(0.068, 0.015, 6, 14).translate(0.085, 0.02, -0.235), 0x1d2a36], [quader(0.05, 0.015, 0.015, 0, 0.03, -0.245), 0x1d2a36]];
    case 'kopfhoerer': return [[new THREE.TorusGeometry(0.29, 0.024, 6, 20, Math.PI).translate(0, 0.01, 0.02), 0x2f3b4a], [kugel(0.085, -0.27, 0, 0.02, 0.6, 1, 1), 0xe0633c], [kugel(0.085, 0.27, 0, 0.02, 0.6, 1, 1), 0xe0633c]];
    case 'kochhut': return [[new THREE.CylinderGeometry(0.225, 0.215, 0.18, 14).translate(0, 0.23, 0.02), 0xffffff], [kugel(0.27, 0, 0.38, 0.02, 1, 0.55, 1), 0xffffff]];
    case 'zylinder': return [[new THREE.CylinderGeometry(0.36, 0.36, 0.03, 20).translate(0, 0.17, 0.02), 0x22252c], [new THREE.CylinderGeometry(0.235, 0.215, 0.36, 18).translate(0, 0.35, 0.02), 0x22252c], [new THREE.CylinderGeometry(0.222, 0.22, 0.07, 18).translate(0, 0.22, 0.02), 0xc23b44]];
    case 'krone': {
      const t: Teil[] = [[new THREE.CylinderGeometry(0.225, 0.21, 0.11, 14).translate(0, 0.22, 0.02), 0xf2bd35]];
      for (let i = 0; i < 7; i++) { const w = (i / 7) * Math.PI * 2; t.push([new THREE.ConeGeometry(0.05, 0.14, 5).translate(Math.sin(w) * 0.195, 0.33, 0.02 + Math.cos(w) * 0.195), 0xf2bd35]); }
      return t;
    }
    default: return [];
  }
}

export function baueFigur(o: FigurOpt): Figur {
  const gruppe = new THREE.Group();
  const koerper = new THREE.Group();
  const kopf = new THREE.Group();
  const jacke = o.kittel ? 0xfaf8f2 : o.jacke;
  const dunkler = new THREE.Color(jacke).multiplyScalar(0.82).getHex();

  // Rumpf als gedrehtes Profil, weich gerundet
  const profil = [[0, 0.72], [0.19, 0.72], [0.225, 0.78], [0.235, 0.95], [0.225, 1.12], [0.19, 1.24], [0.1, 1.31], [0, 1.32]].map(([x, y]) => new THREE.Vector2(x, y));
  const rumpf: Teil[] = [
    [new THREE.LatheGeometry(profil, 14).scale(1.06, 1, 0.82), jacke],
    [new THREE.LatheGeometry([[0, 0.7], [0.2, 0.7], [0.236, 0.75], [0.236, 0.79], [0.2, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)), 14).scale(1.07, 1, 0.84), dunkler],
    [new THREE.CylinderGeometry(0.075, 0.085, 0.1, 10).translate(0, 1.34, 0), o.haut],
    [quader(0.022, 0.42, 0.01, 0, 1.0, -0.194), dunkler],
  ];
  if (o.kittel) rumpf.push([new THREE.CylinderGeometry(0.235, 0.29, 0.34, 14, 1, true).scale(1.06, 1, 0.84).translate(0, 0.62, 0), 0xfaf8f2], [quader(0.12, 0.3, 0.02, 0, 1.13, -0.188), o.jacke]);
  if (o.schal) rumpf.push([new THREE.TorusGeometry(0.125, 0.055, 7, 14).rotateX(Math.PI / 2).translate(0, 1.32, 0), o.schal], [quader(0.09, 0.28, 0.04, 0.09, 1.16, -0.19), o.schal]);
  if (o.rucksack !== undefined) {
    const rd = new THREE.Color(o.rucksack).multiplyScalar(0.78).getHex();
    rumpf.push([kapsel(0.15, 0.2, 0, 1.03, 0.25), o.rucksack], [quader(0.3, 0.32, 0.17, 0, 1.0, 0.25), o.rucksack], [quader(0.2, 0.15, 0.06, 0, 0.92, 0.355), rd],
      [quader(0.045, 0.4, 0.03, -0.13, 1.08, -0.175), rd], [quader(0.045, 0.4, 0.03, 0.13, 1.08, -0.175), rd]);
  }
  koerper.add(verschmelze(rumpf));

  const k: Teil[] = [
    [kugel(0.24, 0, 0, 0, 0.98, 1, 0.98, 18), o.haut],
    [kugel(0.032, -0.082, 0.012, -0.224, 0.8, 1.25, 0.5, 8), 0x1f1a1c],
    [kugel(0.032, 0.082, 0.012, -0.224, 0.8, 1.25, 0.5, 8), 0x1f1a1c],
    [kugel(0.01, -0.074, 0.03, -0.24, 1, 1, 0.6, 5), 0xffffff],
    [kugel(0.01, 0.09, 0.03, -0.24, 1, 1, 0.6, 5), 0xffffff],
    [kugel(0.024, 0, -0.04, -0.238, 1, 0.8, 0.9, 7), new THREE.Color(o.haut).multiplyScalar(0.9).getHex()],
    [new THREE.TorusGeometry(0.045, 0.009, 5, 10, Math.PI).rotateZ(Math.PI).translate(0, -0.088, -0.219), 0x8a3d36],
    [quader(0.06, 0.012, 0.012, -0.085, 0.08, -0.222), o.frisur === 'tuch' ? 0x3a2a22 : new THREE.Color(o.haar).multiplyScalar(0.7).getHex()],
    [quader(0.06, 0.012, 0.012, 0.085, 0.08, -0.222), o.frisur === 'tuch' ? 0x3a2a22 : new THREE.Color(o.haar).multiplyScalar(0.7).getHex()],
    ...(o.frisur === 'tuch' ? [] : [[kugel(0.05, -0.235, -0.01, 0.01, 0.5, 1, 0.8, 7), o.haut], [kugel(0.05, 0.235, -0.01, 0.01, 0.5, 1, 0.8, 7), o.haut]] as Teil[]),
    ...haare(o), ...hut(o.hut), ...(o.brille ? hut('brille') : []),
  ];
  kopf.add(verschmelze(k));
  kopf.position.y = 1.58;
  koerper.add(kopf);

  const arme: THREE.Mesh[] = [], beine: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const arm = verschmelze([[kapsel(0.068, 0.3, 0, -0.18, 0), jacke], [kugel(0.066, 0, -0.42, 0, 1, 1.1, 1, 9), o.haut]]);
    arm.position.set(0.285 * s, 1.2, 0);
    arm.rotation.z = 0.12 * s;
    arme.push(arm); koerper.add(arm);
    const bein = verschmelze([[kapsel(0.092, 0.42, 0, -0.32, 0), o.hose], [kugel(0.105, 0, -0.68, -0.045, 0.95, 0.62, 1.5, 10), o.schuhe ?? 0xf6f2ea], [quader(0.17, 0.035, 0.29, 0, -0.735, -0.045), 0x3a3f48]]);
    bein.position.set(0.112 * s, 0.755, 0);
    beine.push(bein); gruppe.add(bein);
  }
  const sch = new THREE.Mesh(schattenGeo, schattenMat);
  sch.position.y = 0.025; sch.renderOrder = 1;
  gruppe.add(koerper, sch);
  gruppe.scale.setScalar(o.groesse ?? 1);
  return { gruppe, koerper, kopf, arme, beine };
}

export function entsorge(f: Figur) {
  f.gruppe.removeFromParent();
  f.gruppe.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== schattenGeo) m.geometry.dispose(); });
}

/** Geh- und Ruhebewegung. phase läuft mit dem Weg, staerke 0 = steht, 1 = geht, 1.6 = läuft. */
export function bewege(f: Figur, phase: number, staerke: number, zeit: number, luft = false) {
  const s = Math.sin(phase), c = Math.cos(phase * 2);
  const a = Math.min(1.05, 0.62 * staerke);
  if (luft) {
    f.beine[0].rotation.x = 0.7; f.beine[1].rotation.x = -0.45;
    f.arme[0].rotation.set(0.4, 0, -0.9); f.arme[1].rotation.set(0.4, 0, 0.9);
    return;
  }
  f.beine[0].rotation.x = s * a; f.beine[1].rotation.x = -s * a;
  f.arme[0].rotation.set(-s * a * 0.95, 0, -0.12 - 0.04 * Math.sin(zeit * 1.7));
  f.arme[1].rotation.set(s * a * 0.95, 0, 0.12 + 0.04 * Math.sin(zeit * 1.7));
  f.koerper.position.y = staerke > 0.05 ? Math.abs(c) * 0.035 * staerke : Math.sin(zeit * 1.7) * 0.008;
  f.koerper.rotation.x = -0.07 * staerke;
  f.kopf.rotation.x = 0.05 * staerke;
}
