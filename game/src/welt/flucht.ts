// Bauteile für schräge Wände: Der Grundriss der Schule steckt voller Ecken im Winkel von 45 Grad.
// Eine Flucht läuft von a nach e, s misst entlang der Wand, t in den Raum hinein.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Bauer, GRUPPE_WAND, type BauOpt } from './bauer';
import { BODEN, GRUBE, RH, type P2 } from './masse';
import { deko, F, heizkoerper, LAMPE, licht } from './moebel';

/** Fußleiste und Rahmen im neuen Teil: mittleres Grau wie auf den Fotos */
export const LEISTE = 0x77787a, RAHMEN = 0xa9aeb0;

export class Flucht {
  readonly l: number; readonly tx: number; readonly tz: number; readonly nx: number; readonly nz: number; readonly dreh: number;
  /** Drehung für Schilder, die in den Raum schauen */
  readonly blick: number;
  constructor(private b: Bauer, private a: P2, e: P2, hin: P2) {
    this.l = Math.hypot(e[0] - a[0], e[1] - a[1]); this.tx = (e[0] - a[0]) / this.l; this.tz = (e[1] - a[1]) / this.l;
    const s = (hin[0] - a[0]) * -this.tz + (hin[1] - a[1]) * this.tx > 0 ? 1 : -1;
    this.nx = -this.tz * s; this.nz = this.tx * s; this.dreh = Math.atan2(-this.tz, this.tx); this.blick = Math.atan2(this.nx, this.nz);
  }
  p(s: number, t = 0): P2 { return [this.a[0] + this.tx * s + this.nx * t, this.a[1] + this.tz * s + this.nz * t]; }
  box(s: number, y: number, t: number, br: number, h: number, tief: number, f: number, o: BauOpt = deko) { const [x, z] = this.p(s, t); this.b.box(x, y, z, br, h, tief, f, { ...o, drehung: this.dreh + (o.drehung ?? 0) }); }
  sperre(s0: number, s1: number, y0: number, y1: number, t = 0, tief = 0.2, moebel = false) { const [x, z] = this.p((s0 + s1) / 2, t); this.b.kollision(x, (y0 + y1) / 2, z, s1 - s0, y1 - y0, tief, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.dreh), moebel); }
}

/** Mitte, Breite, Oberkante, Unterkante der Öffnung */
export type Loch = [number, number, number, number?];
export interface MauerOpt { t?: number; dicke?: number; farbe?: number; loecher?: Loch[]; sockel?: number; h?: number; y?: number; leiste?: boolean; /** Wandenden kürzen, damit an Hausecken nichts durch die Fassade ragt */ rand?: [number, number] }

/** Wandstück mit Öffnungen. Die Raumseite liegt bei t, die Wand reicht dahinter um ihre Dicke zurück. */
export function mauer(w: Flucht, o: MauerOpt = {}) {
  const t0 = o.t ?? 0, d = o.dicke ?? 0.24, m = t0 - d / 2, f = o.farbe ?? F.WEISS, h = o.h ?? RH, y = o.y ?? BODEN;
  const stueck = (s0: number, s1: number, y0: number, y1: number) => {
    if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
    w.box((s0 + s1) / 2, y + y0, m, s1 - s0, y1 - y0, d, f, { stoff: 'putz' });
    if (y0 < 0.01 && o.leiste !== false) {
      const u = (s0 < 0.01 ? 0.006 : 0.012), v = (s1 > w.l - 0.01 ? 0.006 : 0.012) /* bündig mit dem Wandende würde der Anstrich flackern */, mitte = (s0 - u + s1 + v) / 2, l = s1 - s0 + u + v;
      if (o.sockel) w.box(mitte, y, m, l, Math.min(1.02, y1), d + 0.02, o.sockel, { ...deko, stoff: 'glatt' });
      w.box(mitte, y, m, l + 0.004, Math.min(0.1, y1), d + 0.036, o.sockel ? 0x34404c : LEISTE, deko);
    }
  };
  const [r0, r1] = o.rand ?? [0, 0];
  let pos = r0;
  for (const [c, br, ob, un = 0] of [...(o.loecher ?? [])].sort((a, b) => a[0] - b[0])) {
    stueck(pos, c - br / 2, 0, h); if (un) stueck(c - br / 2, c + br / 2, 0, un); stueck(c - br / 2, c + br / 2, ob, h); pos = c + br / 2;
  }
  stueck(pos, w.l - r1, 0, h);
}

/** Verglaste Türen in grauem Metall mit Oberlicht. offen: welche Flügelpaare offen stehen, auf: wohin sie aufgehen (1 = in den Raum) */
export function glastueren(b: Bauer, w: Flucht, s0: number, s1: number, paare: number, o: { offen?: number[]; auf?: 1 | -1; t?: number; h?: number; oberlicht?: boolean } = {}) {
  const y = BODEN, h = o.h ?? RH, T = 2.2, br = (s1 - s0) / paare, t = o.t ?? 0, M: BauOpt = { ...deko, stoff: 'metall' }, G: BauOpt = { ...deko, art: 'glas' }, auf = o.auf ?? 1;
  for (let i = 0; i <= paare; i++) w.box(s0 + i * br + (i ? (i === paare ? -0.045 : 0) : 0.045), y, t, 0.09, h, 0.12, RAHMEN, M);
  w.box((s0 + s1) / 2, y + T, t, s1 - s0, 0.1, 0.12, RAHMEN, M);
  if (o.oberlicht !== false) { w.box((s0 + s1) / 2, y + h - 0.09, t, s1 - s0, 0.09, 0.12, RAHMEN, M); w.box((s0 + s1) / 2, y + T + 0.1, t, s1 - s0, h - T - 0.19, 0.03, 0xdfeef0, G); }
  w.sperre(s0, s1, y + T, y + h, t, 0.1);
  for (let i = 0; i < paare; i++) {
    const a = s0 + i * br + 0.05, e = a + br - 0.1, off = (o.offen ?? []).includes(i), fb = (e - a) / 2 - 0.004;
    if (!off) w.sperre(a, e, y, y + T, t, 0.1);
    for (const k of [0, 1]) {
      // Flügel: örtlich von der Angel weg gebaut, offen um gut 80 Grad aufgedreht
      const angel = w.p(k ? e : a, t), r = k ? -1 : 1, wi = off ? 1.42 : 0, ux = (w.tx * Math.cos(wi)) * r + w.nx * auf * Math.sin(wi), uz = (w.tz * Math.cos(wi)) * r + w.nz * auf * Math.sin(wi), dr = Math.atan2(-uz, ux);
      const q = (m: number, yy: number, l: number, hh: number, tief: number, f: number, op: BauOpt, quer = 0) => b.box(angel[0] + ux * m - uz * quer, y + yy, angel[1] + uz * m + ux * quer, l, hh, tief, f, { ...op, drehung: dr });
      for (const m of [0.045, fb - 0.045]) q(m, 0.01, 0.09, T - 0.02, 0.05, RAHMEN, M);
      for (const [yy, hh] of [[0.01, 0.12], [0.98, 0.08], [T - 0.1, 0.09]]) q(fb / 2, yy, fb - 0.18, hh, 0.05, RAHMEN, M);
      q(fb / 2, 0.13, fb - 0.17, T - 0.23, 0.014, 0xdfeef0, G);
      for (const s of [-1, 1]) q(fb - 0.12, 1.06, 0.16, 0.022, 0.022, F.STAHL, M, s * 0.06);
    }
  }
}

/** Außenwand von innen: a und e sind die Ecken der Fassade, die Fenster liegen genau hinter den Fenstern außen. */
export function fensterwand(b: Bauer, a: P2, e: P2, hin: P2, n: number, o: { u?: number; farbe?: number; heiz?: boolean; sockel?: number; y?: number } = {}) {
  const Y = o.y ?? BODEN, kante = (p: P2) => (Math.abs(p[0]) > 33.9 || p[1] < -12.1 || p[1] > 56.7 ? 0.22 : 0), w = new Flucht(b, a, e, hin), t = w.l / (n || 1), u = o.u ?? 0.95, ob = 2.95, d = 0.24, f = o.farbe ?? F.WEISS;
  mauer(w, { t: 0.42, dicke: d, y: Y, farbe: f, rand: [kante(a), kante(e)], sockel: o.sockel, loecher: Array.from({ length: n }, (_, i): Loch => [(i + 0.5) * t, t - 0.52, ob, u]) });
  for (let i = 0; i < n; i++) {
    const m = (i + 0.5) * t, br = t - 0.52, M: BauOpt = { ...deko, stoff: 'glatt' };
    w.sperre(m - br / 2, m + br / 2, Y + u, Y + ob, 0.3, d);
    w.box(m, Y + u, 0.25, br, ob - u, 0.02, 0xffffff, { ...deko, art: 'fenster' });
    for (const q of u > 1.5 ? [-br / 2 + 0.04, br / 2 - 0.04] : [-br / 2 + 0.04, 0, br / 2 - 0.04]) w.box(m + q, Y + u, 0.3, q ? 0.08 : 0.1, ob - u, 0.09, F.WEISS, M);
    for (const [y, h] of u > 1.5 ? [[u, 0.07], [ob - 0.07, 0.07]] : [[u, 0.07], [ob - 0.07, 0.07], [ob - 0.62, 0.06]]) w.box(m, Y + y, 0.3, br, h, 0.09, F.WEISS, M);
    w.box(m, Y + u - 0.03, 0.42, br + 0.06, 0.04, 0.16, 0xf1efe8, M);
    if (o.heiz && u < 1.5 && Math.min(Math.abs(w.tx), Math.abs(w.tz)) < 0.2) { // an schrägen Wänden ragte er durch die Fassade
      const [x, z] = w.p(m, 0.52), X = Math.abs(w.tx) > Math.abs(w.tz); heizkoerper(b, x, Y, z, Math.min(2.2, br), X ? 'x' : 'z', X ? -Math.sign(w.nz) : -Math.sign(w.nx)); }
  }
  return w;
}

const form = (p: P2[], k: 1 | -1) => new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, z * k))));
/** Boden mit freiem Umriss */
export function boden(b: Bauer, p: P2[], farbe: number, stoff: BauOpt['stoff'] = 'lino', y = BODEN) {
  b.form(form(p, -1).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0), farbe, { ...deko, stoff });
  prisma(b, p, y > 1 ? y - 0.4 : y > 0 ? 0 : GRUBE, y);
}
/** Feste Körper unter einem Umriss: ein Prisma je Dreieck */
export function prisma(b: Bauer, p: P2[], y0: number, y1: number) {
  const v = p.map(([x, z]) => new THREE.Vector2(x, z));
  for (const d of THREE.ShapeUtils.triangulateShape(v, [])) b.physik.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(d.flatMap((i) => [p[i][0], y0, p[i][1], p[i][0], y1, p[i][1]])))!.setCollisionGroups(GRUPPE_WAND));
}
/** Abgehängte Decke aus Holzwolleplatten */
export function decke(b: Bauer, p: P2[], farbe = 0xb8a284, y = BODEN + RH, stoff: BauOpt['stoff'] = 'akustik') {
  b.form(form(p, 1).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0), farbe, { ...deko, stoff });
}
/** Weiße Tragschienen der Holzwolledecke: gleichlaufende Streifen, am Umriss abgeschnitten */
export function schienen(b: Bauer, p: P2[], abstand = 0.62, y = BODEN + RH) {
  const zs = p.map((q) => q[1]), z1 = Math.max(...zs);
  for (let z = Math.min(...zs) + abstand / 2; z < z1; z += abstand) {
    const x: number[] = []; p.forEach((a, i) => { const e = p[(i + 1) % p.length]; if (a[1] > z !== e[1] > z) x.push(a[0] + ((z - a[1]) / (e[1] - a[1])) * (e[0] - a[0])); });
    x.sort((a, e) => a - e); for (let i = 0; i + 1 < x.length; i += 2) b.box((x[i] + x[i + 1]) / 2, y - 0.004, z, x[i + 1] - x[i], 0.008, 0.028, 0xe9e6df, deko);
  }
}
/** Runde flache Deckenleuchte */
export function scheibe(b: Bauer, x: number, z: number, r = 0.42, y = BODEN + RH) {
  b.zylinder(x, y - 0.1, z, r, r, 0.1, 0xf0efe9, { ...deko, seiten: 36 }); b.zylinder(x, y - 0.108, z, r - 0.02, r - 0.02, 0.006, LAMPE, { ...licht, seiten: 36 });
}
/** Quadratische Leuchte in der Holzwolledecke */
export function quadrat(b: Bauer, x: number, z: number, d = 0, y = BODEN + RH) { b.box(x, y - 0.05, z, 0.66, 0.05, 0.66, 0xf0efe9, { ...deko, drehung: d }); b.box(x, y - 0.058, z, 0.6, 0.01, 0.6, LAMPE, { ...licht, drehung: d }); }
