// Bewegtes: Schüler:innen auf Wegen, Linienbusse, Krähen, Schmetterlinge, Katze.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { baueFigur, bewege, FRISUREN, HAAR, HAUT, haltung, HOSE, JACKE, RUCKSACK, SITZ, sitze, type Figur } from './figur2';
import { belege } from './stoffe';
import { pseudoZufall } from './bauer';
import { Busverkehr } from './busverkehr';
import { BODEN, GALERIE, GRUBE, OG2 } from './masse';
import { Takt } from './takt';
import { jahreszeit } from '../kern/stand';

type Weg = { punkte: [number, number][]; y: number; tempo: number };

export const WEGE: Weg[] = [
  { punkte: [[-4.2, -9], [-4.2, -17.6], [4.2, -17.6], [4.2, -9]], y: 0, tempo: 1.2 },
  { punkte: [[-34, -23.2], [34, -23.2], [34, -23.6], [-34, -23.6]], y: 0, tempo: 1.5 },
  { punkte: [[-11.4, 10.8], [-11.4, 35.2], [-10.8, 35.2], [-10.8, 10.8]], y: BODEN, tempo: 1.2 },
  { punkte: [[-17, 41.4], [17, 41.4], [17, 39.6], [-17, 39.6]], y: BODEN, tempo: 1.3 },
  { punkte: [[49.2, 4], [49.2, 76], [48.3, 76], [48.3, 4]], y: 0, tempo: 1.4 },
  { punkte: [[11, 10.8], [-11, 10.8], [-11, 10.2], [11, 10.2]], y: BODEN, tempo: 1.2 },
  { punkte: [[-11.9, 11], [-11.9, 34.6], [-11.4, 34.6], [-11.4, 11]], y: GALERIE, tempo: 1.2 },
  { punkte: [[11.4, 34], [11.4, 11.4], [10.9, 11.4], [10.9, 34]], y: OG2, tempo: 1.2 },
  { punkte: [[-8, 87], [9, 87], [9, 85.8], [-8, 85.8]], y: 0, tempo: 1.2 },
  { punkte: [[-14, 7], [-20.4, 0.6], [-21, 1.2], [-14.6, 7.6]], y: BODEN, tempo: 1.2 },
];
/** Wege im Haus mit einer Figur in der Stunde und zweien in der Pause */
const IM_HAUS = [2, 5, 6, 7, 9];
/** Sitzende und stehende Figuren: x, y, z, Blick, sitzt */
export const RUHEND: [number, number, number, number, boolean][] = [
  // Sitzplätze auf den Atriumstufen: vorn an der Stufenkante, damit die Unterschenkel davor hängen. y ist bei Sitzenden die Sitzfläche.
  [-6.42, GRUBE + 0.71, 17.6, -Math.PI / 2, true], [-6.42, GRUBE + 0.71, 18.4, -Math.PI / 2 - 0.25, true], [6.42, GRUBE + 0.71, 20.4, Math.PI / 2, true], [1.8, GRUBE + 0.71, 28.92, 0, true], [2.53, GRUBE + 0.71, 28.93, 0.3, true], [-9.6, BODEN, 21, -Math.PI / 2, false],
  [-10.4, 0.5, -12.1, 0, true], [9.95, BODEN, 5.45, Math.PI, false], [16.62, BODEN + 0.47, -8.7, Math.PI / 2, true], [20.53, BODEN + 0.47, -7.91, 0, true], [-4.6, BODEN, 72.4, -0.29, false], [17, 0.02, -100, -Math.PI / 2, false], [-9.4, GALERIE, 20, -Math.PI / 2, false], [-9.4, GALERIE, 21, -Math.PI / 2 - 0.6, false],
];

export class Leben {
  /** Gehende: x, z = Ort auf dem Weg (ohne Ausweichen), v = Tempo, seite = Ausweichen zur Innenseite der Runde, mitte = Mittelpunkt der Runde */
  private gehende: { f: Figur; weg: Weg; i: number; phase: number; pause: number; x: number; z: number; v: number; seite: number; mitte: [number, number]; platz: number; ox: number; oz: number; dir: number; wartet: number; /** nur in der Pause unterwegs */ zusatz: boolean; da: boolean }[] = [];
  private ruhende: Figur[] = [];
  readonly verkehr: Busverkehr;
  /** Krähen am Boden: picken, fliegen auf, wenn man ihnen zu nahe kommt, und kommen später wieder */
  private schwarm: { g: THREE.Group; fl: THREE.Mesh[]; hx: number; hz: number; x: number; z: number; t: number; art: 'pickt' | 'fliegt' | 'weg' | 'kommt'; ph: number; vx: number; vz: number }[] = [];
  beiSchwarm: (ort: THREE.Vector3) => void = () => {};
  private kraehen: { g: THREE.Group; fl: THREE.Mesh[]; r: number; h: number; v: number; x: number; z: number }[] = [];
  private falter: THREE.Group[] = [];
  private katze: THREE.Group;

  readonly gruppe = new THREE.Group();
  /** Unterricht und Pause, siehe takt.ts */
  readonly takt: Takt;

  constructor(eltern: THREE.Scene) {
    const szene = this.gruppe; eltern.add(szene);
    const r = pseudoZufall(88);
    const wahl = <T>(a: T[]) => a[Math.floor(r() * a.length)];
    const person = (o: Partial<Parameters<typeof baueFigur>[0]> = {}) => baueFigur({ haut: wahl(HAUT), haar: wahl(HAAR.slice(0, 6)), frisur: wahl(FRISUREN.slice(0, 7)), jacke: wahl(JACKE), hose: wahl(HOSE), rucksack: r() < 0.6 ? wahl(RUCKSACK) : undefined, groesse: 0.88 + r() * 0.14, hut: jahreszeit() === 'winter' && r() < 0.7 ? 'haube' : 'keiner', ...o }, 0.36);
    WEGE.forEach((weg, k) => {
      // Auf den Gängen im Haus ist in der Pause mehr los als in der Stunde
      const n = k === 1 || k === 3 ? 3 : k === 0 || k === 4 || IM_HAUS.includes(k) ? 2 : 1;
      for (let j = 0; j < n; j++) {
        const f = person(), i = Math.floor((j / n) * weg.punkte.length);
        f.gruppe.position.set(weg.punkte[i][0], weg.y, weg.punkte[i][1]);
        szene.add(f.gruppe);
        const mitte: [number, number] = [weg.punkte.reduce((s, q) => s + q[0], 0) / weg.punkte.length, weg.punkte.reduce((s, q) => s + q[1], 0) / weg.punkte.length];
        // Platz zur Innenseite: halbe Breite der Runde, höchstens ein guter halber Meter
        const platz = Math.min(0.8, 0.8 * Math.min(...weg.punkte.map((q, a) => { const b = weg.punkte[(a + 1) % weg.punkte.length], l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1; return Math.abs((b[0] - q[0]) * (mitte[1] - q[1]) - (b[1] - q[1]) * (mitte[0] - q[0])) / l; })));
        const n1 = weg.punkte[(i + 1) % weg.punkte.length]; f.gruppe.rotation.y = Math.atan2(n1[0] - weg.punkte[i][0], n1[1] - weg.punkte[i][1]) + Math.PI;
        this.gehende.push({ f, weg, i: (i + 1) % weg.punkte.length, phase: r() * 6, pause: 0, x: weg.punkte[i][0], z: weg.punkte[i][1], v: weg.tempo, seite: 0, mitte, platz, ox: 0, oz: 0, dir: 1, wartet: 0, zusatz: j > 0 && (k === 3 || IM_HAUS.includes(k)), da: true });
      }
    });
    for (const [x, y, z, d, sitzt] of RUHEND) {
      const f = person(x === 9.95 ? { alter: 42, rucksack: undefined, hut: 'keiner', frisur: 'dutt' } : {}); // hinter dem Buffet steht eine Erwachsene
      f.gruppe.position.set(x, sitzt ? y - SITZ : y, z); f.gruppe.rotation.y = d;
      if (sitzt) sitze(f, 0, y < BODEN ? 0.35 : 0.47); else if (this.ruhende.length % 3 !== 2) haltung(f, this.ruhende.length % 3 ? (z > 57 && z < 83 ? 'arme' : 'handy') : 'arme'); // nicht alle stehen gleich da
      szene.add(f.gruppe); this.ruhende.push(f);
    }
    this.verkehr = new Busverkehr([0, 1].map(() => { const g = bus(); szene.add(g); return g; }));
    for (const [mx, mz] of SCHWAERME) for (let i = 0; i < 4; i++) {
      const k = kraehe(), hx = mx + (r() - 0.5) * 3.2, hz = mz + (r() - 0.5) * 3.2; k.g.rotation.y = r() * 6; szene.add(k.g);
      this.schwarm.push({ ...k, hx, hz, x: hx, z: hz, t: r() * 5, art: 'pickt', ph: r() * 6, vx: 0, vz: 0 });
    }
    for (let i = 0; i < 9; i++) {
      const k = kraehe(); szene.add(k.g);
      this.kraehen.push({ ...k, r: 14 + r() * 30, h: 17 + r() * 16, v: 0.12 + r() * 0.12, x: -10 + r() * 30, z: r() * 80 });
    }
    if (jahreszeit() !== 'winter') for (let i = 0; i < 8; i++) {
      const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: [0xf4c542, 0xffffff, 0xe88a5a, 0x7fb3e6][i % 4], side: THREE.DoubleSide });
      for (const s of [-1, 1]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.15).translate(s * 0.06, 0, 0).rotateX(-Math.PI / 2), m); g.add(fl); }
      g.position.set(-10 + r() * 20, 1, 92 + r() * 16); szene.add(g); this.falter.push(g);
    }
    this.gehende.forEach((g, i) => this.personen.push({ id: `geh${i}`, f: g.f, halt: (s) => { g.pause = s; g.v = 0; g.wartet = -s; }, eilig: true }));
    this.ruhende.forEach((f, i) => this.personen.push({ id: `ruh${i}`, f, halt: () => {}, eilig: false }));
    this.takt = new Takt(szene, this.personen); for (const s of this.takt.statisten) this.personen.push(this.takt.ansprechbar(s));
    this.katze = katze(); this.katze.position.set(14.05, 0.03, -7.5); szene.add(this.katze);
  }

  update(dt: number, zeit: number, spieler: THREE.Vector3, zeigt: (p: THREE.Vector3) => boolean = () => true) {
    for (const g of this.gehende) {
      const p = g.f.gruppe.position, [zx, zz] = g.weg.punkte[g.i];
      if (g.zusatz && g.da !== (this.takt.phase === 'pause') && !this.takt.sieht(p.x, p.y, p.z)) g.da = !g.da;
      if (!g.da) { g.f.gruppe.visible = false; continue; }
      const weit = p.distanceToSquared(spieler) > (g.weg.y > 0.1 ? 40 * 40 : 80 * 80) || !zeigt(p);
      g.f.gruppe.visible = !weit;
      const dx = zx - g.x, dz = zz - g.z, d = Math.hypot(dx, dz) || 1e-6, rx = dx / d, rz = dz / d;
      if (d < 0.35) g.i = (g.i + g.dir + g.weg.punkte.length) % g.weg.punkte.length;
      // Die Spieler:in im Weg? Abstand nach vorn und zur Seite, auf die Gehrichtung bezogen
      const sx = spieler.x - p.x, sz = spieler.z - p.z, gleicheHoehe = Math.abs(spieler.y - p.y) < 1.5;
      const voraus = sx * rx + sz * rz, quer = sx * -rz + sz * rx, ab = Math.hypot(sx, sz);
      // Innenseite der Runde: dorthin darf die Figur ausweichen, dort ist sicher Boden und kein Möbel
      const innen = Math.sign((g.mitte[0] - g.x) * -rz + (g.mitte[1] - g.z) * rx) || 1;
      // wer umgedreht hat, geht auf der inneren Spur zurück und kommt den anderen nicht in die Quere
      // nie schneller als natürliches Gehen
      let tempo = Math.min(g.weg.tempo, 1.35), seite = g.dir < 0 ? Math.min(g.platz, 0.45) : 0;
      // ganz nah und vor der Nase: stehen bleiben. Seitlich daneben darf sie vorbei
      const nah = gleicheHoehe && ab < 0.8 && voraus > 0.05 && Math.abs(quer - g.seite * innen) < 0.5, imWeg = gleicheHoehe && voraus > -0.2 && voraus < 2.6 && Math.abs(quer - g.seite * innen) < 0.75;
      if (imWeg) {
        // Steht die Spieler:in innen oder mitten im Weg und es ist kein Platz: langsamer werden und warten. Sonst im Bogen vorbei.
        const frei = quer * innen < 0.15 && g.platz > 0.3;
        if (frei) { seite = Math.max(seite, g.platz); tempo *= 0.85; } else tempo *= THREE.MathUtils.clamp((voraus - 0.9) / 1.4, 0, 1);
      }
      if (nah) { tempo = 0; g.pause = 0.5; }
      g.pause -= dt;
      if (g.pause > 0) tempo = 0;
      // Wer lange nicht vorbeikommt, dreht um und geht den Weg zurück
      g.wartet = tempo < 0.1 && gleicheHoehe && ab < 3 ? g.wartet + dt : 0;
      if (g.wartet > 3.5) { g.wartet = 0; g.dir = -g.dir; g.i = (g.i + g.dir + g.weg.punkte.length) % g.weg.punkte.length; g.pause = 0; }
      // Losgehen und Anhalten mit Schwung, nicht schlagartig
      g.v += THREE.MathUtils.clamp(tempo - g.v, -3.2 * dt, 1.5 * dt);
      g.seite += THREE.MathUtils.clamp(seite - g.seite, -0.7 * dt, 0.9 * dt);
      // Richtung: weich einlenken; in engen Kehren langsamer, damit kein Haken entsteht
      const wartet = g.v < 0.05 && tempo === 0;
      const ziel = wartet && ab < 2.2 ? Math.atan2(sx, sz) + Math.PI : Math.atan2(dx, dz) + Math.PI;
      const diff = Math.atan2(Math.sin(ziel - g.f.gruppe.rotation.y), Math.cos(ziel - g.f.gruppe.rotation.y));
      g.f.gruppe.rotation.y += Math.sign(diff) * Math.min(Math.abs(diff), (wartet ? 2.4 : 3.4) * dt, Math.abs(diff) * 9 * dt + 0.2 * dt);
      const schritt = g.v * dt * (wartet ? 0 : THREE.MathUtils.clamp(1.25 - Math.abs(diff) * 0.55, 0.35, 1));
      g.x += rx * Math.min(schritt, d); g.z += rz * Math.min(schritt, d); g.phase += schritt * 4.4;
      // der Versatz zur Seite dreht an Ecken weich mit, damit nichts springt
      const nach = Math.min(1, dt * 6);
      g.ox += (-rz * g.seite * innen - g.ox) * nach; g.oz += (rx * g.seite * innen - g.oz) * nach;
      p.x = g.x + g.ox; p.z = g.z + g.oz;
      if (!weit) bewege(g.f, g.phase, g.v > 0.1 ? 0.8 : 0, zeit + g.phase);
    }
    this.ruhende.forEach((f, i) => {
      const [, y, , , sitzt] = RUHEND[i];
      f.gruppe.visible = f.gruppe.position.distanceToSquared(spieler) < (y > 0.6 || y < 0 ? 40 * 40 : 70 * 70) && zeigt(f.gruppe.position);
      if (!f.gruppe.visible) return;
      if (sitzt) sitze(f, zeit, y < BODEN ? 0.35 : 0.47); else bewege(f, 0, 0, zeit);
      f.kopf.rotation.y = Math.sin(zeit * 0.5 + i * 2) * 0.3;
    });
    this.verkehr.update(dt, spieler, zeigt);
    this.fliegeSchwarm(dt, zeit, spieler, zeigt);
    for (const k of this.kraehen) {
      const w = zeit * k.v + k.r;
      k.g.position.set(k.x + Math.cos(w) * k.r, k.h + Math.sin(zeit * 0.6 + k.r) * 1.6, k.z + Math.sin(w) * k.r);
      k.g.visible = zeigt(k.g.position); if (!k.g.visible) continue;
      k.g.rotation.y = -w + Math.PI; // Tangente
      const s = Math.sin(zeit * 7 + k.r) * 0.55 * (Math.sin(zeit * 0.7 + k.r) > -0.3 ? 1 : 0.1);
      k.fl[0].rotation.z = s; k.fl[1].rotation.z = -s;
    }
    this.falter.forEach((f, i) => {
      f.position.x += Math.sin(zeit * 0.9 + i * 2) * dt * 0.9; f.position.z += Math.cos(zeit * 0.7 + i) * dt * 0.8; f.position.y = 1.2 + Math.sin(zeit * 2 + i) * 0.35;
      f.visible = f.position.distanceToSquared(spieler) < 32 * 32 && zeigt(f.position);
      const s = Math.sin(zeit * 18 + i) * 0.9; f.children[0].rotation.z = s; f.children[1].rotation.z = -s; f.rotation.y = zeit * 0.4 + i;
    });
    this.katze.visible = this.katze.position.distanceToSquared(spieler) < 45 * 45 && zeigt(this.katze.position);
    (this.katze.getObjectByName('schwanz') as THREE.Object3D).rotation.z = Math.sin(zeit * 1.8) * 0.4;
    if (this.katzeSchaut > 0) { this.katzeSchaut -= dt; const z = Math.atan2(spieler.x - this.katze.position.x, spieler.z - this.katze.position.z) + Math.PI, d = Math.atan2(Math.sin(z - this.katze.rotation.y), Math.cos(z - this.katze.rotation.y)); this.katze.rotation.y += d * Math.min(1, dt * 4); }
  }
  katzeSchaut = 0;
  get katzeOrt() { return this.katze.position; }

  /** Alle, die man im Vorbeigehen ansprechen kann. halt = kurz stehen bleiben */
  readonly personen: { id: string; f: Figur; halt: (s: number) => void; eilig: boolean }[] = [];

  /** Verscheuchte Vögel sollen zu Krümeln zurückkommen */
  fuettere(p: THREE.Vector3) { for (const k of this.schwarm) if (Math.hypot(k.hx - p.x, k.hz - p.z) < 16) { k.hx = p.x + Math.cos(k.ph * 7) * (1.1 + (k.ph % 1)); k.hz = p.z + Math.sin(k.ph * 7) * (1.1 + (k.ph % 1)); k.t = 0; if (k.art !== 'fliegt') k.art = 'kommt'; this.zahm = 14; } }
  private zahm = 0; private letzterOrt = new THREE.Vector3(); private spielerV = 0;
  private fliegeSchwarm(dt: number, zeit: number, spieler: THREE.Vector3, zeigt: (p: THREE.Vector3) => boolean) {
    const v = Math.min(9, Math.hypot(spieler.x - this.letzterOrt.x, spieler.z - this.letzterOrt.z) / Math.max(dt, 1e-3)); this.letzterOrt.copy(spieler); this.spielerV += (v - this.spielerV) * Math.min(1, dt * 6);
    this.zahm -= dt; const scheu = this.zahm > 0 ? 0.7 : 1.6 + this.spielerV * 0.55; let auf: THREE.Vector3 | null = null;
    for (const k of this.schwarm) {
      const p = k.g.position, d = Math.hypot(k.x - spieler.x, k.z - spieler.z); k.t += dt;
      if (k.art === 'pickt') {
        if (d < scheu && spieler.y < 1.5) { const w = Math.atan2(k.z - spieler.z, k.x - spieler.x) + Math.sin(k.ph * 5) * 0.7; k.art = 'fliegt'; k.t = 0; k.vx = Math.cos(w); k.vz = Math.sin(w); auf ??= p; }
        else if (Math.sin(zeit * 0.31 + k.ph * 3) > 0.93) { const w = k.ph * 9 + Math.floor(zeit * 0.31 + k.ph * 3); k.x += Math.cos(w) * dt * 0.5; k.z += Math.sin(w) * dt * 0.5; k.g.rotation.y = Math.atan2(-Math.cos(w), -Math.sin(w)); }
        const pick = Math.max(0, Math.sin(zeit * 2.1 + k.ph * 4)) ** 6;
        p.set(k.x, 0.022, k.z); k.g.rotation.x = -pick * 0.75; falte(k);
      } else if (k.art === 'fliegt') {
        const s = 2.5 + k.t * 2.6; k.x += k.vx * s * dt; k.z += k.vz * s * dt; p.set(k.x, Math.min(14, k.t * 2.1 + k.t * k.t * 0.7), k.z);
        k.g.rotation.set(0.35, Math.atan2(-k.vx, -k.vz), 0); fluegel(k, 1, Math.sin(zeit * 21 + k.ph) * 0.95);
        if (k.t > 4.5) { k.art = 'weg'; k.t = 0; }
      } else if (k.art === 'weg') { if (k.t > 16 + k.ph * 2 && Math.hypot(k.hx - spieler.x, k.hz - spieler.z) > 9) { k.art = 'kommt'; k.t = 0; } }
      else {
        // Landeanflug über 2,6 Sekunden
        const a = Math.min(1, k.t / 2.6), w = k.ph * 7, weit = (1 - a) * 13, e = 1 - a; k.x = k.hx + Math.cos(w) * weit; k.z = k.hz + Math.sin(w) * weit;
        p.set(k.x, e * e * 7, k.z); k.g.rotation.set(-0.25 * a, Math.atan2(Math.cos(w), Math.sin(w)), 0); fluegel(k, 1, Math.sin(zeit * 17 + k.ph) * 0.7);
        if (a >= 1) k.art = 'pickt';
      }
      k.g.visible = k.art !== 'weg' && p.distanceToSquared(spieler) < 55 * 55 && zeigt(p);
    }
    if (auf) this.beiSchwarm(auf);
  }
}

/** Wo Krähen am Boden nach Futter suchen */
export const SCHWAERME: [number, number][] = [[8.2, -13.6], [-3, -19.2], [-52, 40], [1.5, 109], [26, -60]];
function fluegel(k: { fl: THREE.Mesh[] }, auf: number, schlag: number) { for (const i of [0, 1]) { const f = k.fl[i]; f.position.set((i * 2 - 1) * 0.052, 0.228, 0.01); f.scale.set(auf, 1, 1); f.rotation.set(0, 0, i ? -schlag : schlag); } }
/** Angelegt liegen die Flügel an den Flanken: Spitze nach hinten zum Schwanz, die Hinterkante oben am Rücken */
const ANGELEGT = [-1, 1].map((s) => {
  const x = new THREE.Vector3(-0.1, -0.2 * s, 0.97 * s).normalize(), z = new THREE.Vector3(-0.5 * s, 0.86, 0); z.addScaledVector(x, -z.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
});
function falte(k: { fl: THREE.Mesh[] }) { for (const i of [0, 1]) { const f = k.fl[i]; f.position.set((i * 2 - 1) * 0.074, 0.2, -0.075); f.scale.set(0.66, 1, 0.62); f.quaternion.copy(ANGELEGT[i]); } }

/** Einfarbige Ecken: So passen verschieden gefärbte Teile in ein einziges Netz */
function gefaerbt(g: THREE.BufferGeometry, farbe: number): THREE.BufferGeometry {
  const c = new THREE.Color(farbe), n = g.getAttribute('position').count, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g;
}

/** Niederflurbus in Rot und Weiß, 12 m lang, fährt nach -z */
function bus(): THREE.Group {
  const g = new THREE.Group(), L = 12, B = 2.5;
  const lack = belege(new THREE.MeshLambertMaterial({ vertexColors: true }), { art: 'aussen', stoff: 'glatt' }), scheibe = new THREE.MeshPhongMaterial({ color: 0x1d2a33, shininess: 120, specular: 0xbfd4e0, emissive: 0x2a2416 });
  const farbig: THREE.BufferGeometry[] = [], glas: THREE.BufferGeometry[] = [];
  const kasten = (b: number, h: number, t: number, y: number, z: number, f: number, r = 0.12, ziel = farbig) => {
    const s = new THREE.Shape(), x = b / 2, k = h / 2; s.moveTo(-x + r, -k); s.lineTo(x - r, -k); s.quadraticCurveTo(x, -k, x, -k + r); s.lineTo(x, k - r); s.quadraticCurveTo(x, k, x - r, k); s.lineTo(-x + r, k); s.quadraticCurveTo(-x, k, -x, k - r); s.lineTo(-x, -k + r); s.quadraticCurveTo(-x, -k, -x + r, -k);
    const q = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 4 }).translate(0, y + k, z - t / 2), c = new THREE.Color(f), n = q.getAttribute('position').count;
    q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); q.deleteAttribute('uv'); ziel.push(q);
  };
  kasten(B, 0.86, L, 0.32, 0, 0xd2232a); kasten(B, 1.75, L - 0.1, 1.1, 0, 0xf1efe9, 0.24); kasten(B - 0.5, 0.24, 5, 2.84, 1, 0xdedcd6, 0.06); kasten(B - 0.1, 0.3, L - 0.4, 0.22, 0, 0x25282c);
  kasten(B + 0.02, 1.08, L - 1.6, 1.24, 0.3, 0, 0.05, glas); kasten(B - 0.24, 1.5, L + 0.03, 1.1, 0, 0, 0.12, glas);
  for (const z of [-3.9, -1.2, 1.5, 4.2]) kasten(B + 0.05, 1.12, 0.09, 1.22, z, 0x2c3034, 0.02);
  const lampe = new THREE.SphereGeometry(0.12, 12, 8).scale(1.3, 0.9, 0.35), paar = (y: number, z: number, f: number) => new THREE.Mesh(mergeGeometries([-0.95, 0.95].map((s) => lampe.clone().translate(s, y, z))), new THREE.MeshBasicMaterial({ color: f }));
  const heck = paar(0.8, L / 2 + 0.01, 0xa0141a); heck.name = 'bremslicht'; g.add(paar(0.72, -L / 2 - 0.01, 0xfff6dc), heck);
  const rumpf = new THREE.Mesh(mergeGeometries(farbig), lack), fenster = new THREE.Mesh(mergeGeometries(glas), scheibe); rumpf.castShadow = true; g.add(rumpf, fenster);
  const radGeo = mergeGeometries([gefaerbt(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 24).rotateZ(Math.PI / 2), 0x1b1d20), gefaerbt(new THREE.CylinderGeometry(0.25, 0.25, 0.32, 8).rotateZ(Math.PI / 2), 0xa9afb3)]), radMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const z of [-3.6, 3.2]) for (const s of [-1, 1]) { const r = new THREE.Mesh(radGeo, radMat); r.name = 'rad'; r.position.set(s * (B / 2 - 0.13), 0.48, z); g.add(r); }
  return g;
}

/** Nebelkrähe, wie sie in Wien überall zu sehen ist: grauer Leib, Kopf, Flügel und Schwanz schwarz. Knapp einen halben Meter lang, die Füße stehen auf y = 0. */
export function kraehe(): { g: THREE.Group; fl: THREE.Mesh[] } {
  const g = new THREE.Group(), S = 0x15171c, GRAU = 0x55575c, BEIN = 0x24262b, schwarz = new THREE.MeshLambertMaterial({ color: 0x15171c, side: THREE.DoubleSide }), teile: THREE.BufferGeometry[] = [];
  const teil = (q: THREE.BufferGeometry, farbe: number) => teile.push(gefaerbt(q, farbe));
  teil(new THREE.SphereGeometry(0.075, 14, 10).scale(0.88, 0.95, 1.75).rotateX(0.3).translate(0, 0.185, 0.01), GRAU); // Leib, vorn höher
  teil(new THREE.SphereGeometry(0.046, 12, 9).scale(0.92, 1.5, 0.95).rotateX(-0.62).translate(0, 0.244, -0.1), S); // Hals
  teil(new THREE.SphereGeometry(0.043, 12, 9).scale(0.92, 0.95, 1.15).translate(0, 0.292, -0.145), S);
  teil(new THREE.ConeGeometry(0.017, 0.07, 7).scale(0.8, 1, 1.15).rotateX(-Math.PI / 2 - 0.12).translate(0, 0.284, -0.217), 0x1d1f23);
  for (const s of [-1, 1]) teil(new THREE.SphereGeometry(0.0065, 6, 5).translate(s * 0.036, 0.302, -0.166), 0x34373d);
  teil(new THREE.BoxGeometry(0.075, 0.014, 0.17).rotateX(0.26).translate(0, 0.137, 0.185), S); // Schwanz
  for (const s of [-1, 1]) {
    teil(new THREE.CylinderGeometry(0.021, 0.009, 0.07, 6).translate(s * 0.033, 0.112, 0.015), GRAU);
    teil(new THREE.CylinderGeometry(0.0055, 0.0055, 0.09, 5).rotateZ(s * 0.06).translate(s * 0.036, 0.047, 0.013), BEIN);
    teil(new THREE.BoxGeometry(0.03, 0.007, 0.065).translate(s * 0.038, 0.004, 0), BEIN);
  }
  const leib = new THREE.Mesh(mergeGeometries(teile), new THREE.MeshLambertMaterial({ vertexColors: true })); leib.castShadow = true; g.add(leib);
  const fl = [-1, 1].map((s) => {
    const form = new THREE.Shape([[0, -0.03], [0.035, -0.066], [0.09, -0.08], [0.21, -0.075], [0.4, 0.0], [0.36, 0.05], [0.27, 0.085], [0.14, 0.1], [0.04, 0.1], [0, 0.07]].map(([x, y]) => new THREE.Vector2(x * s, -y)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), schwarz);
    m.position.set(s * 0.052, 0.228, 0.01); g.add(m);
    return m;
  });
  return { g, fl };
}

function katze(): THREE.Group {
  const g = new THREE.Group(), fell = 0xe0904a, hell = 0xfaeede, m = new THREE.MeshLambertMaterial({ color: fell }), teile: THREE.BufferGeometry[] = [];
  const teil = (geo: THREE.BufferGeometry, x: number, y: number, z: number, farbe = fell) => { teile.push(gefaerbt(geo.translate(x, y, z), farbe)); };
  teil(new THREE.SphereGeometry(0.17, 12, 9).scale(0.9, 1.15, 1.1), 0, 0.17, 0.05);
  teil(new THREE.SphereGeometry(0.12, 12, 9), 0, 0.4, -0.08); teil(new THREE.SphereGeometry(0.06, 8, 6), 0, 0.37, -0.17, hell); teil(new THREE.SphereGeometry(0.1, 8, 6), 0, 0.2, -0.1, hell);
  for (const s of [-1, 1]) { teil(new THREE.ConeGeometry(0.045, 0.09, 4), s * 0.065, 0.52, -0.07); teil(new THREE.SphereGeometry(0.016, 6, 5), s * 0.045, 0.43, -0.19, 0x1d2a1c); }
  const leib = new THREE.Mesh(mergeGeometries(teile), new THREE.MeshLambertMaterial({ vertexColors: true })); leib.castShadow = true; g.add(leib);
  const sch = new THREE.Group(); sch.name = 'schwanz'; sch.position.set(0, 0.08, 0.2);
  const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.32, 3, 7).translate(0, 0.2, 0), m); s.rotation.x = 0.5; sch.add(s); g.add(sch);
  return g;
}
