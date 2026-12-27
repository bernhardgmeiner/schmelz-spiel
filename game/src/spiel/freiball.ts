// Der Ball der Spielfigur: aufheben, prellen, werfen, schießen, zupassen. Er rollt und springt
// überall in der Schule und am Sportplatz, prallt von Wänden, Möbeln, Ring und Brett ab.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Spieler } from '../spieler';
import { klang, laut } from '../kern/ton';
import { baueStoffBall } from './ballhaut';
import { HARTPLATZ } from '../welt/masse';
import { KORB } from '../welt/turnsaal';
import { blickZu, spiele, winke, zeige, type Figur, type Wurf } from '../welt/figur2';

const R = 0.12, G = 9.8, FEST = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC;
/** Ringe: Mitte und Richtung vom Ring zum Brett */
interface Ring { p: THREE.Vector3; zx: number; zz: number; ab: number }
const RINGE: Ring[] = [
  { p: KORB.clone(), zx: 0, zz: 1, ab: 0.38 }, { p: new THREE.Vector3(KORB.x, KORB.y, 59.2), zx: 0, zz: -1, ab: 0.38 },
  { p: new THREE.Vector3(-KORB.x, KORB.y, KORB.z), zx: 0, zz: 1, ab: 0.38 }, { p: new THREE.Vector3(-KORB.x, KORB.y, 59.2), zx: 0, zz: -1, ab: 0.38 },
  ...[-5.5, 5.5].flatMap((z) => [1, -1].map((s) => ({ p: new THREE.Vector3(HARTPLATZ.x + s * (HARTPLATZ.b / 2 + 0.25 - 1.35), 3.05, HARTPLATZ.z + z), zx: s, zz: 0, ab: 0.4 }))),
];
/** Kleinfeldtore am Sportplatz: Torlinie x, Mitte z, Richtung ins Netz */
const TORE = [-HARTPLATZ.l / 3, 0, HARTPLATZ.l / 3].flatMap((z) => [1, -1].map((s) => ({ x: HARTPLATZ.x + s * (HARTPLATZ.b / 2 - 0.35), z: HARTPLATZ.z + z, s })));

export class Freiball {
  readonly netz: THREE.Mesh;
  da = false; inHand = false;
  /** Treffer in dieser Sitzung */
  koerbe = 0; tore = 0;
  beiTreffer: (art: 'korb' | 'tor' | 'pass', zahl: number) => void = () => {};
  private v = new THREE.Vector3(); private ruhe = 0; private wurf: Wurf | null = null; private prellt = 0; private letzter = 0; private sperre = 0;
  private laedt = -1; private gelesen = false; private gewertet = false; private zurueck: { f: Figur; t: number } | null = null;
  private zuPass = false; private seit = 0;
  private a = new THREE.Vector3(); private b = new THREE.Vector3();

  constructor(szene: THREE.Scene, private physik: RAPIER.World, private spieler: Spieler, private leute: () => { f: Figur; halt: (s: number) => void }[]) {
    this.netz = baueStoffBall(R); this.netz.visible = false; szene.add(this.netz);
    this.lege(HARTPLATZ.x + 9, 0, HARTPLATZ.z - 3);
  }
  /** Ball frei auf den Boden legen */
  lege(x: number, y: number, z: number) { this.ausHand(); this.da = true; this.netz.visible = true; this.netz.position.set(x, y + R, z); this.v.set(0, 0, 0); this.ruhe = 1; }
  private ausHand() { this.inHand = false; this.spieler.haendeVoll = false; if (this.wurf) { this.wurf.aus = true; this.wurf = null; } if (this.spieler.figur.tat?.name === 'dribbeln') this.spieler.figur.tat = undefined; this.gelesen = false; this.laedt = -1; }
  /** Ball aus dem Nichts in die Hände: aus dem Turnbeutel */
  hole() { if (this.spieler.beschaeftigt) return; this.da = true; this.netz.visible = true; this.nimm(); }
  private nimm() { if (this.spieler.hocke) this.spieler.duck(); this.inHand = true; this.spieler.haendeVoll = true; this.zurueck = null; this.zuPass = false; this.prellt = 0; this.sperre = 0.25; this.gelesen = false; laut.klatsch(); }
  weg() { this.ausHand(); this.da = false; this.netz.visible = false; }
  get nah(): boolean { return this.da && !this.inHand && this.abstand() < 1.35; }
  private abstand() { const p = this.spieler.position; return Math.abs(this.netz.position.y - p.y) > 1.6 ? 99 : Math.hypot(this.netz.position.x - p.x, this.netz.position.z - p.z); }
  private vorn(o = this.a) { const r = this.spieler.figur.gruppe.rotation.y; return o.set(-Math.sin(r), 0, -Math.cos(r)); }

  /** Eine Taste für alles: am Boden antippen hebt auf, halten schießt; in der Hand antippen gibt ab, halten zielt. */
  private taste(dt: number, gedrueckt: boolean, frei: boolean) {
    this.sperre -= dt;
    if (!frei) { this.gelesen = false; this.laedt = -1; return; }
    if (gedrueckt && !this.gelesen && this.sperre <= 0 && (this.inHand || this.nah) && !this.spieler.beschaeftigt) { this.gelesen = true; this.laedt = 0; }
    if (this.laedt < 0) return;
    if (gedrueckt) { this.laedt = Math.min(1.1, this.laedt + dt); return; }
    const k = this.laedt; this.laedt = -1; this.gelesen = false; this.sperre = 0.2;
    if (this.inHand) this.wirf(k); else if (!this.nah) return; else if (k > 0.3) this.schiess(k); else { spiele(this.spieler.figur, 'buecken', { t: 0.1, rasch: 14 }); this.nimm(); }
  }
  private schiess(k: number) {
    const d = this.vorn(), n = 7 + k * 11; this.netz.position.y = Math.max(this.netz.position.y, this.spieler.position.y + R + 0.01);
    this.v.set(d.x * n, 1.2 + k * 3, d.z * n); this.ruhe = 0; this.gewertet = false; this.sperre = 0.4; this.spieler.mach('schuss', 'geste'); laut.tritt(); this.spieler.beiTat('ballschuss');
  }
  private wirf(k: number) {
    const f = this.spieler.figur, d = this.vorn(new THREE.Vector3()), p = this.spieler.position, von = new THREE.Vector3(p.x + d.x * 0.32, p.y + 1.98, p.z + d.z * 0.32);
    this.ausHand(); this.gewertet = false; this.ruhe = 0; this.sperre = 0.5; this.seit = 0;
    const in_ = (q: THREE.Vector3, weit: number, eng: number) => { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z); return l > 0.7 && l < weit && (x * d.x + z * d.z) / l > eng ? l : 99; };
    // 1. Korb im Blick: Bogenwurf. Kurz angetippt streut er, wer zielt, trifft besser; von weit weg ist es schwerer.
    let ring: Ring | null = null, best = 99; for (const r of RINGE) { const l = Math.abs(r.p.y - p.y - 3) < 1 ? in_(r.p, 13, 0.86) : 99; if (l < best) { best = l; ring = r; } }
    this.netz.position.copy(von);
    if (ring) {
      const zittert = (0.03 + 0.022 * best) * (1.3 - 0.95 * Math.min(1, k / 0.6)), z = ring.p.clone(); z.x += (Math.random() - 0.5) * 2 * zittert; z.z += (Math.random() - 0.5) * 2 * zittert;
      const w = THREE.MathUtils.degToRad(best < 2.5 ? 68 : 54), D = Math.hypot(z.x - von.x, z.z - von.z), h = z.y - von.y, u = Math.sqrt((G * D * D) / (2 * Math.cos(w) ** 2 * Math.max(0.05, D * Math.tan(w) - h)));
      this.v.set(((z.x - von.x) / D) * Math.cos(w) * u, Math.sin(w) * u, ((z.z - von.z) / D) * Math.cos(w) * u); spiele(f, 'jubeln', { t: 0.18, rate: 0, rasch: 22 }); this.armeRunter = 0.45; klang.wurf(); this.spieler.beiTat('korbwurf'); return;
    }
    // 2. Jemand steht vor einem: zupassen, der Ball kommt zurück
    let wer: { f: Figur; halt: (s: number) => void } | null = null; best = 99;
    for (const q of this.leute()) { const o = q.f.gruppe.position; if (!q.f.gruppe.visible || q.f.sitzt || Math.abs(o.y - p.y) > 0.6) continue; const l = in_(o, 9, 0.88); if (l < best) { best = l; wer = q; } }
    if (wer && k < 0.6) {
      const o = wer.f.gruppe.position, z = new THREE.Vector3(o.x, o.y + 1.25, o.z), t = Math.max(0.4, best / 7.5); wer.halt(4); blickZu(wer.f, p.clone().setY(p.y + 1.5));
      von.y = p.y + 1.35; this.netz.position.copy(von); this.v.subVectors(z, von).divideScalar(t); this.v.y += (G * t) / 2; this.zurueck = { f: wer.f, t }; spiele(f, 'ueberkopf', { t: 0.35, rate: 1.6, rasch: 18 }); klang.wurf(); this.spieler.beiTat('pass'); return;
    }
    // 3. sonst nach vorn
    const n = 5 + k * 9; this.v.set(d.x * n, 2.6 + k * 2.4, d.z * n); spiele(f, 'ueberkopf', { t: 0.35, rate: 1.6, rasch: 18 }); klang.wurf(); this.spieler.beiTat('ballwurf');
  }
  private armeRunter = 0;

  update(dt: number, gedrueckt: boolean, frei: boolean) {
    if (this.armeRunter > 0 && (this.armeRunter -= dt) <= 0 && this.spieler.figur.tat?.name === 'jubeln') this.spieler.figur.tat = undefined;
    if (!this.da) return;
    this.taste(dt, gedrueckt, frei);
    if (this.inHand) { if (this.spieler.sitz || this.spieler.wand) { const p = this.spieler.position; this.lege(p.x + 0.5, p.y, p.z + 0.5); } else this.halte(dt); return; }
    this.fliege(dt);
  }
  private halte(dt: number) {
    const s = this.spieler, f = s.figur, g = f.gruppe, d = this.vorn(), rx = -d.z, rz = d.x, prellen = s.geschwindigkeit > 0.6 && !f.tat?.name.startsWith('weit') && this.laedt < 0;
    f.winkt = undefined;
    if (prellen) {
      if (this.wurf) { this.wurf.aus = true; this.wurf = null; }
      if (f.tat?.name !== 'dribbeln') spiele(f, 'dribbeln', { rate: 0, rasch: 14 });
      const D = 0.56, vor = this.prellt; this.prellt = (this.prellt + dt / D) % 1; if (f.tat) f.tat.t = this.prellt * 0.54;
      if (vor < 0.5 && this.prellt >= 0.5) laut.prall(0.45);
      const w = Math.abs(1 - 2 * this.prellt), h = 1 - (1 - w) ** 2, eile = Math.min(0.3, s.geschwindigkeit * 0.055), o = this.b.set(g.position.x + rx * 0.34 + d.x * (0.36 + eile), g.position.y + R + h * 0.76, g.position.z + rz * 0.34 + d.z * (0.36 + eile));
      this.netz.position.lerp(o, 1 - Math.exp(-dt * 40)); this.netz.rotation.x -= dt * 5;
    } else {
      if (f.tat?.name === 'dribbeln') f.tat = undefined;
      const h = this.laedt >= 0 ? THREE.MathUtils.smoothstep(this.laedt, 0.05, 0.4) : 0;
      if (!this.wurf) { this.wurf = { ball: new THREE.Vector3(), hoch: 0, frei: 0, knie: 0 }; f.wurf = this.wurf; }
      this.wurf.hoch += (h - this.wurf.hoch) * Math.min(1, dt * 12); const e = this.wurf.hoch, k = g.scale.y;
      this.b.set(g.position.x + d.x * (0.36 - 0.14 * e), g.position.y + (1.12 + 0.62 * e) * k, g.position.z + d.z * (0.36 - 0.14 * e));
      this.netz.position.lerp(this.b, 1 - Math.exp(-dt * 26)); this.wurf.ball.copy(this.netz.position);
    }
  }
  private stoss(nx: number, ny: number, nz: number, hart: number) {
    const v = this.v, r = v.x * nx + v.y * ny + v.z * nz; if (r >= 0) return 0;
    const e = -r < 0.7 ? 0 : hart; v.x -= (1 + e) * r * nx; v.y -= (1 + e) * r * ny; v.z -= (1 + e) * r * nz;
    if (-r > 0.9 && performance.now() - this.letzter > 70) { this.letzter = performance.now(); const d = this.abstand(); if (d < 25) laut.prall(Math.min(0.9, -r / 9) / (1 + d * 0.12)); }
    return -r;
  }
  private fliege(dt: number) {
    const o = this.netz.position, v = this.v, s = this.spieler, p = s.position; this.seit += dt;
    // Wer hineinläuft, schiebt ihn mit dem Fuß vor sich her
    const dx = o.x - p.x, dz = o.z - p.z, l = Math.hypot(dx, dz) || 1;
    if (this.sperre <= 0 && l < 0.46 && Math.abs(o.y - p.y) < 0.6 && s.geschwindigkeit > 0.3) { const d = this.vorn(), n = s.geschwindigkeit * 1.35 + 0.8; v.set((d.x * 0.8 + (dx / l) * 0.2) * n, Math.max(v.y, 0.25 * s.geschwindigkeit), (d.z * 0.8 + (dz / l) * 0.2) * n); this.ruhe = 0; this.sperre = 0.12; this.gewertet = false; if (s.geschwindigkeit > 2) laut.prall(0.35); }
    // Zuspiel zurück
    if (this.zurueck && (this.zurueck.t -= dt) <= 0) {
      const z = this.zurueck; if (!this.zuPass) { this.zuPass = true; z.t = 0.7; laut.klatsch(); zeige(z.f); v.set(0, 0, 0); this.fest = z.f; return; }
      const t = Math.max(0.45, l / 7); this.fest = null; this.zurueck = null; this.v.set((p.x - o.x) / t, (p.y + 1.2 - o.y) / t + (G * t) / 2, (p.z - o.z) / t); winke(z.f, 0.4); this.ruhe = 0; this.fang = t + 0.25;
    }
    if (this.fest) { const g = this.fest.gruppe, r = g.rotation.y; o.set(g.position.x - Math.sin(r) * 0.32, g.position.y + 1.15, g.position.z - Math.cos(r) * 0.32); return; }
    if (this.fang > 0) { this.fang -= dt; if (l < 0.6 && Math.abs(o.y - p.y - 1.2) < 0.7) { this.fang = 0; this.beiTreffer('pass', 1); this.nimm(); return; } if (this.fang <= 0) this.zuPass = false; }
    if (this.ruhe > 0.6) return;
    const n = Math.max(1, Math.min(12, Math.ceil(dt * 240))), h = dt / n; let boden = false;
    for (let i = 0; i < n; i++) {
      v.y -= G * h; const vy = o.y; o.addScaledVector(v, h);
      for (let k = 0; k < 2; k++) {
        const q = this.physik.projectPoint(o, false, FEST); if (!q) break;
        let nx = o.x - q.point.x, ny = o.y - q.point.y, nz = o.z - q.point.z; const d = Math.hypot(nx, ny, nz);
        if (q.isInside) { if (d < 1e-5) break; nx /= -d; ny /= -d; nz /= -d; o.x += nx * (d + R); o.y += ny * (d + R); o.z += nz * (d + R); } else { if (d >= R || d < 1e-6) break; nx /= d; ny /= d; nz /= d; const t = R - d; o.x += nx * t; o.y += ny * t; o.z += nz * t; }
        this.stoss(nx, ny, nz, 0.72); if (ny > 0.7) boden = true;
      }
      if (o.y > 2.4) this.ring(vy);
    }
    if (boden) { const b = Math.exp(-dt * 0.9); v.x *= b; v.z *= b; }
    const t = Math.hypot(v.x, v.z); if (t > 0.01) { this.a.set(v.z / t, 0, -v.x / t); this.netz.rotateOnWorldAxis(this.a, (t * dt) / R); }
    this.ruhe = boden && v.length() < 0.16 ? this.ruhe + dt : 0;
    if (!this.gewertet) for (const q of TORE) if ((o.x - q.x) * q.s > 0.12 && (o.x - q.x) * q.s < 0.95 && Math.abs(o.z - q.z) < 1.42 && o.y < 1.95) { this.gewertet = true; this.tore++; klang.tor(); laut.applaus(); v.multiplyScalar(0.35); this.beiTreffer('tor', this.tore); }
    if (o.y < -6 || !Number.isFinite(o.y)) this.lege(p.x, p.y, p.z);
  }
  private fest: Figur | null = null; private fang = 0;
  /** Ring und Brett sind für die Physik nicht da: hier gerechnet */
  private ring(vy: number) {
    const o = this.netz.position; for (const r of RINGE) {
      const x = o.x - r.p.x, z = o.z - r.p.z, y = o.y - r.p.y; if (Math.abs(x) > 1.6 || Math.abs(z) > 1.6 || y > 1.4 || y < -0.6) continue;
      const vor = x * r.zx + z * r.zz - r.ab, quer = Math.abs(x * r.zz - z * r.zx); // Brett
      if (quer < 0.95 && y > -0.2 && y < 1 && Math.abs(vor) < R) { const s = vor < 0 ? -1 : 1, t = R - Math.abs(vor); o.x += r.zx * s * t; o.z += r.zz * s * t; if (this.stoss(r.zx * s, 0, r.zz * s, 0.6) > 1) laut.tritt(); }
      const l = Math.hypot(x, z) || 1e-4, a = l - 0.23, d = Math.hypot(a, y);
      if (d < R + 0.012 && d > 1e-4) { const nx = ((x / l) * a) / d, ny = y / d, nz = ((z / l) * a) / d, t = R + 0.012 - d; o.x += nx * t; o.y += ny * t; o.z += nz * t; if (this.stoss(nx, ny, nz, 0.5) > 0.8) klang.ring(); }
      if (!this.gewertet && vy >= r.p.y && o.y < r.p.y && l < 0.17) { this.gewertet = true; this.koerbe++; klang.korb(); this.v.x *= 0.35; this.v.z *= 0.35; this.beiTreffer('korb', this.koerbe); }
    }
  }
}
