// Bewegtes: Schüler:innen auf Wegen, Straßenbahn, Krähen, Schmetterlinge, Katze.

import * as THREE from 'three';
import { baueFigur, bewege, FRISUREN, HAAR, HAUT, HOSE, JACKE, RUCKSACK, type Figur } from './figur';
import { pseudoZufall } from './bauer';
import { HAUPTSTRASSE } from './umgebung';
import { BODEN, GRUBE } from './innen';
import { jahreszeit } from '../kern/stand';

type Weg = { punkte: [number, number][]; y: number; tempo: number };

const WEGE: Weg[] = [
  { punkte: [[-9, -11], [-3, -17.5], [4, -17.8], [9, -13.6], [3, -11.5]], y: 0, tempo: 1.2 },
  { punkte: [[-40, -23], [40, -23], [40, -24.4], [-40, -24.4]], y: 0, tempo: 1.5 },
  { punkte: [[-9.6, 12], [-9.6, 33.5], [-9, 35.6], [-9, 12.4]], y: BODEN, tempo: 1.1 },
  { punkte: [[-18, 41.4], [18, 41.4], [18, 39.6], [-18, 39.6]], y: BODEN, tempo: 1.3 },
  { punkte: [[46.6, 0], [46.6, 80], [45.4, 80], [45.4, 0]], y: 0, tempo: 1.4 },
  { punkte: [[9.4, 14], [9.4, 32], [9.8, 34], [9.8, 14]], y: BODEN, tempo: 1.0 },
  { punkte: [[-8, 87], [9, 87], [9, 85.8], [-8, 85.8]], y: 0, tempo: 1.1 },
];
/** Sitzende und stehende Figuren: x, y, z, Blick, sitzt */
const RUHEND: [number, number, number, number, boolean][] = [
  [-7.6, GRUBE + 0.7, 19.6, -Math.PI / 2, true], [-7.6, GRUBE + 0.7, 20.6, -Math.PI / 2, true], [7.6, GRUBE + 0.7, 23, Math.PI / 2, true], [2, GRUBE + 0.7, 30.6, 0, true], [-8.9, BODEN, 25, Math.PI / 2, false],
  [-10, 0.05, -12, 0, true], [17.4, BODEN, 20.2, 0, false], [-6.2, BODEN, 66, 0.5, false], [40, 0, -88, Math.PI / 2, false],
];

export class Leben {
  private gehende: { f: Figur; weg: Weg; i: number; phase: number; pause: number }[] = [];
  private ruhende: Figur[] = [];
  private bahn = new THREE.Group();
  private bahnWeg: THREE.CatmullRomCurve3;
  private kraehen: { g: THREE.Group; fl: THREE.Mesh[]; r: number; h: number; v: number; x: number; z: number }[] = [];
  private falter: THREE.Group[] = [];
  private katze: THREE.Group;

  constructor(szene: THREE.Scene) {
    const r = pseudoZufall(88);
    const wahl = <T>(a: T[]) => a[Math.floor(r() * a.length)];
    const person = () => baueFigur({ haut: wahl(HAUT), haar: wahl(HAAR.slice(0, 6)), frisur: wahl(FRISUREN.slice(0, 7)), jacke: wahl(JACKE), hose: wahl(HOSE), rucksack: r() < 0.6 ? wahl(RUCKSACK) : undefined, groesse: 0.88 + r() * 0.14, hut: jahreszeit() === 'winter' && r() < 0.4 ? 'haube' : 'keiner' });
    WEGE.forEach((weg, k) => {
      const n = k === 1 || k === 3 ? 3 : k === 0 || k === 4 ? 2 : 1;
      for (let j = 0; j < n; j++) {
        const f = person(), i = Math.floor((j / n) * weg.punkte.length);
        f.gruppe.position.set(weg.punkte[i][0], weg.y, weg.punkte[i][1]);
        szene.add(f.gruppe);
        this.gehende.push({ f, weg, i: (i + 1) % weg.punkte.length, phase: r() * 6, pause: 0 });
      }
    });
    for (const [x, y, z, d, sitzt] of RUHEND) {
      const f = person();
      f.gruppe.position.set(x, sitzt ? y - 0.38 : y, z); f.gruppe.rotation.y = d;
      if (sitzt) { f.beine.forEach((b) => { b.rotation.x = 1.45; }); f.arme.forEach((a) => { a.rotation.x = 0.7; }); }
      szene.add(f.gruppe); this.ruhende.push(f);
    }
    this.bahnWeg = new THREE.CatmullRomCurve3(HAUPTSTRASSE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.12);
    this.baueBahn(); szene.add(this.bahn);
    for (let i = 0; i < 9; i++) {
      const k = kraehe(); szene.add(k.g);
      this.kraehen.push({ ...k, r: 14 + r() * 30, h: 17 + r() * 16, v: 0.12 + r() * 0.12, x: -10 + r() * 30, z: r() * 80 });
    }
    if (jahreszeit() !== 'winter') for (let i = 0; i < 8; i++) {
      const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: [0xf4c542, 0xffffff, 0xe88a5a, 0x7fb3e6][i % 4], side: THREE.DoubleSide });
      for (const s of [-1, 1]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.15).translate(s * 0.06, 0, 0).rotateX(-Math.PI / 2), m); g.add(fl); }
      g.position.set(-10 + r() * 20, 1, 92 + r() * 16); szene.add(g); this.falter.push(g);
    }
    this.katze = katze(); this.katze.position.set(14.6, 0.62, -7.4); szene.add(this.katze);
  }

  private baueBahn() {
    const rot = new THREE.MeshLambertMaterial({ color: 0xd4312b }), creme = new THREE.MeshLambertMaterial({ color: 0xfaf3e2 }), glas = new THREE.MeshLambertMaterial({ color: 0x3d5a6c, emissive: 0xffe0a0, emissiveIntensity: 0.12 }), grau = new THREE.MeshLambertMaterial({ color: 0x4a5057 });
    for (let w = 0; w < 3; w++) {
      const g = new THREE.Group(); g.name = 'wagen';
      const teil = (m: THREE.Material, b: number, h: number, t: number, y: number, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), m); q.position.set(0, y, z); q.castShadow = true; g.add(q); };
      teil(grau, 2.1, 0.4, 9.2, 0.35); teil(rot, 2.4, 1.05, 10, 1.05); teil(glas, 2.36, 1.05, 9.9, 2.1); teil(creme, 2.42, 0.42, 10, 2.85); teil(grau, 1.4, 0.3, 4, 3.2);
      for (let z = -4; z <= 4; z += 2) teil(creme, 2.43, 1.05, 0.14, 2.1, z);
      if (w === 0) teil(grau, 0.08, 1.2, 1.2, 3.8);
      this.bahn.add(g);
    }
  }

  update(dt: number, zeit: number, spieler: THREE.Vector3) {
    for (const g of this.gehende) {
      const p = g.f.gruppe.position, [zx, zz] = g.weg.punkte[g.i];
      const weit = p.distanceToSquared(spieler) > 90 * 90;
      g.f.gruppe.visible = !weit;
      const dx = zx - p.x, dz = zz - p.z, d = Math.hypot(dx, dz);
      const nahe = Math.hypot(spieler.x - p.x, spieler.z - p.z) < 1.3 && Math.abs(spieler.y - p.y) < 1.5;
      if (nahe) g.pause = 0.8;
      g.pause -= dt;
      if (d < 0.3) g.i = (g.i + 1) % g.weg.punkte.length;
      const geht = g.pause <= 0;
      if (geht && d > 0) { const v = (g.weg.tempo * dt) / d; p.x += dx * v; p.z += dz * v; g.phase += dt * g.weg.tempo * 3.6; }
      const ziel = nahe ? Math.atan2(spieler.x - p.x, spieler.z - p.z) + Math.PI : Math.atan2(dx, dz) + Math.PI;
      const diff = ziel - g.f.gruppe.rotation.y;
      g.f.gruppe.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 6);
      if (!weit) bewege(g.f, g.phase, geht ? 0.8 : 0, zeit + g.phase);
    }
    this.ruhende.forEach((f, i) => { f.kopf.rotation.y = Math.sin(zeit * 0.5 + i * 2) * 0.35; f.koerper.position.y = Math.sin(zeit * 1.6 + i) * 0.007; });
    // Straßenbahn: hin und zurück, mit Pause an den Enden
    const T = 46, t = (zeit % (2 * T)) / T, u = t < 1 ? t : 2 - t, vor = t < 1 ? 1 : -1;
    const laenge = this.bahnWeg.getLength();
    this.bahn.children.forEach((w, i) => {
      const s = THREE.MathUtils.clamp(u + (vor * (1 - i) * 10.6) / laenge, 0.001, 0.999);
      w.position.copy(this.bahnWeg.getPointAt(s));
      const r = this.bahnWeg.getTangentAt(s);
      w.rotation.y = Math.atan2(r.x, r.z);
    });
    for (const k of this.kraehen) {
      const w = zeit * k.v + k.r;
      k.g.position.set(k.x + Math.cos(w) * k.r, k.h + Math.sin(zeit * 0.6 + k.r) * 1.6, k.z + Math.sin(w) * k.r);
      k.g.rotation.y = -w + Math.PI; // Tangente
      const s = Math.sin(zeit * 7 + k.r) * 0.55 * (Math.sin(zeit * 0.7 + k.r) > -0.3 ? 1 : 0.1);
      k.fl[0].rotation.z = s; k.fl[1].rotation.z = -s;
    }
    this.falter.forEach((f, i) => {
      f.position.x += Math.sin(zeit * 0.9 + i * 2) * dt * 0.9; f.position.z += Math.cos(zeit * 0.7 + i) * dt * 0.8; f.position.y = 1.2 + Math.sin(zeit * 2 + i) * 0.35;
      const s = Math.sin(zeit * 18 + i) * 0.9; f.children[0].rotation.z = s; f.children[1].rotation.z = -s; f.rotation.y = zeit * 0.4 + i;
    });
    (this.katze.getObjectByName('schwanz') as THREE.Object3D).rotation.z = Math.sin(zeit * 1.8) * 0.4;
  }
}

export function kraehe(): { g: THREE.Group; fl: THREE.Mesh[] } {
  const g = new THREE.Group(), schwarz = new THREE.MeshLambertMaterial({ color: 0x2a2f3a, side: THREE.DoubleSide }), grau = new THREE.MeshLambertMaterial({ color: 0x565d69 });
  const rumpf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8).scale(0.9, 0.85, 1.9), schwarz); g.add(rumpf);
  const kopf = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), schwarz); kopf.position.set(0, 0.07, -0.32); g.add(kopf);
  const schnabel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.17, 6).rotateX(-Math.PI / 2), grau); schnabel.position.set(0, 0.05, -0.47); g.add(schnabel);
  const schwanz = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.26), schwarz); schwanz.position.set(0, 0, 0.38); g.add(schwanz);
  const fl = [-1, 1].map((s) => {
    const form = new THREE.Shape([[0, -0.16], [0.42, -0.14], [0.78, 0.02], [0.62, 0.1], [0.5, 0.14], [0.28, 0.16], [0, 0.17]].map(([x, y]) => new THREE.Vector2(x * s, -y)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), schwarz);
    m.position.set(s * 0.07, 0.05, 0); g.add(m);
    return m;
  });
  return { g, fl };
}

function katze(): THREE.Group {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xe0904a }), hell = new THREE.MeshLambertMaterial({ color: 0xfaeede });
  const teil = (geo: THREE.BufferGeometry, x: number, y: number, z: number, mat: THREE.Material = m) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
  teil(new THREE.SphereGeometry(0.17, 12, 9).scale(0.9, 1.15, 1.1), 0, 0.17, 0.05);
  teil(new THREE.SphereGeometry(0.12, 12, 9), 0, 0.4, -0.08); teil(new THREE.SphereGeometry(0.06, 8, 6), 0, 0.37, -0.17, hell); teil(new THREE.SphereGeometry(0.1, 8, 6), 0, 0.2, -0.1, hell);
  for (const s of [-1, 1]) { teil(new THREE.ConeGeometry(0.045, 0.09, 4), s * 0.065, 0.52, -0.07); teil(new THREE.SphereGeometry(0.016, 6, 5), s * 0.045, 0.43, -0.19, new THREE.MeshBasicMaterial({ color: 0x1d2a1c })); }
  const sch = new THREE.Group(); sch.name = 'schwanz'; sch.position.set(0, 0.08, 0.2);
  const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.32, 3, 7).translate(0, 0.2, 0), m); s.rotation.x = 0.5; sch.add(s); g.add(sch);
  return g;
}
