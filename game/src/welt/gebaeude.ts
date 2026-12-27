// Außenhülle der Schule: dreigeschoßiger Plattenbau in Creme mit Fensterbändern,
// grünen Sonnenschutzrahmen, Kletterwand, Außentreppe und gelbem Turnsaaltrakt.
// Koordinaten im ganzen Spiel: Ursprung = Haupteingang, +x = Osten, +z = Süden
// (ins Haus hinein), y = oben, Einheit Meter.

import * as THREE from 'three';
import { type Bauer, type BauOpt, pseudoZufall } from './bauer';
import { LOCH } from './masse';
import { jahreszeit } from '../kern/stand';
import { merke } from './stellen';

export const TUER_BREITE = 6;
export const TUER_HOEHE = 4.35;

type P2 = [number, number];
type Art = 'tor' | 'fenster' | 'eins' | 'schmal' | 'giebel' | 'haupt' | 'hof';
const deko: BauOpt = { kollision: false };
const H = 13, ETAGEN = [0.3, 4.3, 8.3], CREME = 0xe9e3d5, FUGE = 0xb4ae9f, WEISS = 0xf4f4f0, GRUEN = 0x2f7a56, SOCKEL = 0x8f8b82, STAHL = 0x8d9599, GELB = 0xd9b55c;

/** Umriss der Osthälfte, vom Eingang im Uhrzeigersinn; die Westhälfte ist gespiegelt. */
export const UMRISS: [P2, Art][] = [
  [[0, 0], 'haupt'], [[11.85, 0], 'eins'], [[14.6, -2.72], 'schmal'], [[14.6, -12.2], 'giebel'], [[21.8, -12.2], 'fenster'], [[21.8, -2.72], 'tor'], [[24.5, 0], 'fenster'], [[34, 0], 'giebel'],
  [[34, 7.3], 'fenster'], [[24.5, 7.3], 'eins'], [[21.8, 10], 'fenster'], [[21.8, 19.4], 'giebel'], [[22.8, 19.4], 'schmal'], [[22.8, 25], 'giebel'], [[21.8, 25], 'fenster'], [[21.8, 33.9], 'eins'],
  [[24.5, 36.6], 'fenster'], [[34, 36.6], 'giebel'], [[34, 43.9], 'fenster'], [[24.5, 43.9], 'tor'], [[21.8, 46.6], 'fenster'], [[21.8, 56.8], 'giebel'], [[14.6, 56.8], 'schmal'], [[14.6, 46.6], 'eins'], [[11.85, 43.9], 'hof'], [[0, 43.9], 'hof'],
];

/** Ausgang in einer schrägen Fassade: Wandecken und Türöffnung entlang der Wand. Osten vorne ist Tor 4 (neben der Stiege Buffet), Westen vorne Tor 1, hinten Tor 3 und Tor 2. */
export function torMass(nr: number, s: 1 | -1) {
  const a = UMRISS[nr][0], e = UMRISS[nr + 1][0], schmal = nr === 5 && s > 0;
  return { a: [a[0] * s, a[1]] as P2, e: [e[0] * s, e[1]] as P2, s0: schmal ? 1.36 : 0.42, s1: schmal ? 3.4 : 3.42, paare: schmal ? 1 : 2 };
}

/** Ein Wandstück: s läuft entlang der Wand, t nach außen. */
class Wand {
  readonly l: number; private tx: number; private tz: number; private nx: number; private nz: number; readonly dreh: number;
  constructor(private b: Bauer, private a: P2, e: P2, readonly aussen: number) {
    this.l = Math.hypot(e[0] - a[0], e[1] - a[1]); this.tx = (e[0] - a[0]) / this.l; this.tz = (e[1] - a[1]) / this.l;
    this.nx = this.tz * aussen; this.nz = -this.tx * aussen; this.dreh = Math.atan2(-this.tz, this.tx);
  }
  get sued() { return this.nz > -0.5; }
  p(s: number, t: number): P2 { return [this.a[0] + this.tx * s + this.nx * t, this.a[1] + this.tz * s + this.nz * t]; }
  box(s: number, y: number, t: number, br: number, h: number, tief: number, f: number, o: BauOpt = {}) { const [x, z] = this.p(s, t); this.b.box(x, y, z, br, h, tief, f, { ...deko, drehung: this.dreh, ...o }); }
  stab(s0: number, y0: number, t0: number, s1: number, y1: number, t1: number, d: number, f: number, o: BauOpt = {}) { const [ax, az] = this.p(s0, t0), [bx, bz] = this.p(s1, t1); this.b.stab([ax, y0, az], [bx, y1, bz], d, f, { ...deko, stoff: 'metall', ...o }); }
  sperre(s0: number, s1: number, y0: number, y1: number) { const [x, z] = this.p((s0 + s1) / 2, -0.15); this.b.kollision(x, (y0 + y1) / 2, z, s1 - s0, y1 - y0, 0.3, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.dreh)); }
  /** Fenster mit Rahmen, Teilung und Blech */
  fenster(m: number, br: number, y0: number, y1: number, fluegel = true) {
    const h = y1 - y0, o: BauOpt = { stoff: 'metall', verlauf: false };
    this.box(m, y0, -0.17, br, h, 0.02, 0xffffff, { art: 'scheibe' });
    for (const s of [-1, 1]) this.box(m + s * (br / 2 - 0.035), y0, -0.1, 0.07, h, 0.14, WEISS, o);
    for (const y of [y0, y1 - 0.07]) this.box(m, y, -0.1, br, 0.07, 0.14, WEISS, o);
    this.box(m, y0 - 0.04, 0.0, br + 0.06, 0.035, 0.16, 0xb9bfc1, o);
    if (!fluegel) return;
    this.box(m, y0, -0.12, 0.075, h, 0.1, WEISS, o); this.box(m, y0 + h * 0.72, -0.12, br - 0.1, 0.06, 0.1, WEISS, o);
  }
}

export function baueGebaeude(b: Bauer) {
  const winter = jahreszeit() === 'winter', r = pseudoZufall(4);
  b.in('aussen', 'matt', () => {
    for (const s of [1, -1]) UMRISS.forEach(([a, art], i) => { const e = UMRISS[i + 1]?.[0]; if (!e || i === UMRISS.length - 1) return; const p: P2 = [a[0] * s, a[1]], q: P2 = [e[0] * s, e[1]]; wand(b, art === 'hof' ? new Wand(b, q, p, -s) : new Wand(b, p, q, s), art, i, s); });
    dach(b, winter, r); turnsaaltrakt(b, winter); gang(b); kletterwand(b, r); aussentreppe(b); aussenstiegeNO(b);
  });
}

function wand(b: Bauer, w: Wand, art: Art, nr: number, seite: number) {
  void b;
  const L = w.l, P = 'putz' as const, ab = art === 'haupt' ? TUER_BREITE / 2 : art === 'hof' ? 1.55 : 0;
  // Kollision und Türöffnung
  const tor = art === 'tor' ? torMass(nr, seite as 1 | -1) : null, TOR_H = 2.9;
  if (tor) { w.sperre(0, tor.s0, 0, H); w.sperre(tor.s1, L, 0, H); w.sperre(tor.s0, tor.s1, TOR_H, H); } else if (ab) { w.sperre(ab, L, 0, H); w.sperre(0, ab, art === 'haupt' ? TUER_HOEHE : 4.8, H); } else w.sperre(0, L, 0, H);
  const tafel = (s0: number, s1: number, y0: number, y1: number, f = CREME, traufe?: [number, number]) => { if (s1 - s0 > 0.01 && y1 - y0 > 0.01) w.box((s0 + s1) / 2, y0, -0.09, s1 - s0, y1 - y0, 0.18, f, { stoff: P, verlauf: y0 < 0.6, traufe }); };
  const fuge = (s: number, y0: number, y1: number) => w.box(s, y0, 0.0, 0.034, y1 - y0, 0.006, FUGE, { schatten: false, verlauf: false }), lage = (s0: number, s1: number, y: number) => w.box((s0 + s1) / 2, y - 0.017, 0, s1 - s0, 0.034, 0.006, FUGE, { schatten: false, verlauf: false });
  // Sockel und Dachkante
  if (tor) { sockel(w, 0, tor.s0); sockel(w, tor.s1, L); tafel(0, tor.s0, 0, TOR_H); tafel(tor.s1, L, 0, TOR_H); } else sockel(w, ab, L);
  attika(w, L, H);
  if (art === 'giebel') {
    // Betonfertigteile: jede Tafel hat ihren eigenen Ton, unter den Fugen läuft Wasser ab
    const n = Math.max(1, Math.round(L / 2.4)), reihen = [0, 4.2, 8.2, 12.2, H], ton = pseudoZufall(nr * 7 + (seite > 0 ? 1 : 40)); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) tafel((i * L) / n, ((i + 1) * L) / n, reihen[k], reihen[k + 1], new THREE.Color(CREME).multiplyScalar(0.945 + ton() * 0.075).getHex(), k === 3 ? [H - 0.1, 0] : [reihen[k + 1] - 0.02, 0]);
    // Blitzableiter mit Haltern, zwei Lüftungsgitter
    w.stab(L - 0.35, 0.1, 0.05, L - 0.35, H + 0.25, 0.05, 0.012, 0x8d9599); w.stab(L - 0.35, 0.34, 0.05, L - 0.35, 2.1, 0.05, 0.035, 0x6d757a); for (let y = 0.9; y < H; y += 1.2) w.box(L - 0.35, y, 0.02, 0.05, 0.025, 0.05, 0x7c858a, { stoff: 'metall', verlauf: false });
    if (L > 5) for (const s of [0.9, 1.5]) { w.box(s, 0.62, 0.005, 0.42, 0.26, 0.02, 0xa8afb2, { stoff: 'metall', verlauf: false }); for (let k = 0; k < 6; k++) w.box(s, 0.65 + k * 0.036, 0.018, 0.37, 0.022, 0.012, 0x7c8488, { stoff: 'metall', verlauf: false, kippX: 0.5 * w.aussen }); }
    for (let i = 1; i < n; i++) fuge((i * L) / n, 0.34, H); for (const y of [4.2, 8.2, 12.2]) lage(0, L, y);
    return;
  }
  const feld = (s0: number, s1: number, klein: boolean, nurOben: boolean) => {
    const n = Math.max(1, Math.round((s1 - s0) / (klein ? 2.2 : 3.1))), t = (s1 - s0) / n, u = klein ? 1.85 : 0.95, o = 2.95, rand = klein ? 0.24 : 0.26;
    let y = nurOben ? (tor ? TOR_H : art === 'haupt' ? TUER_HOEHE : 4.8) : 0;
    ETAGEN.forEach((f, e) => {
      if (nurOben && !e) return;
      for (let i = 0; i < n; i++) tafel(s0 + i * t, s0 + (i + 1) * t, y, f + u, CREME, art === 'haupt' && !e && i === 0 ? undefined : [f + u - 0.02, t / (t - 2 * rand)]); if (e) lage(s0, s1, f - 0.1); y = f + o;
      for (let i = 0; i < n; i++) {
        const a = s0 + i * t, zu = art === 'haupt' && !e && i === 0;
        if (zu) { tafel(a, a + t, f + u, f + o); continue; }
        tafel(a, a + rand, f + u, f + o); tafel(a + t - rand, a + t, f + u, f + o); w.fenster(a + t / 2, t - 2 * rand, f + u, f + o, !klein);
        if (i) fuge(a, e ? f - 1 : 0.34, f + o + (e === 2 ? 1.7 : 0));
        if (!klein && art !== 'haupt' && w.sued) { // grüner Stahlrahmen mit Lamellen als Sonnenschutz
          for (const q of [0.12, t - 0.12]) { w.stab(a + q, f + o + 0.12, 0, a + q, f + o + 0.12, 0.72, 0.06, GRUEN); w.stab(a + q, f + o - 0.42, 0, a + q, f + o + 0.1, 0.66, 0.04, GRUEN); }
          w.box(a + t / 2, f + o + 0.08, 0.72, t - 0.1, 0.09, 0.06, GRUEN, { stoff: 'metall', verlauf: false }); for (let k = 0; k < 5; k++) w.box(a + t / 2, f + o + 0.1, 0.12 + k * 0.125, t - 0.24, 0.015, 0.1, 0x3c8f68, { stoff: 'metall', verlauf: false, kippX: 0.5 * w.aussen });
        }
      }
    });
    tafel(s0, s1, y, H, CREME, [H - 0.1, 0]); lage(s0, s1, 12.2);
  };
  if (ab) { feld(ab, L, false, false); feld(0, ab, false, true); } else if (tor) feld(0, L, false, true); else feld(0, L, art === 'schmal' || (art === 'eins' && nr % 3 === 0), false);
  // Regenrohr an einer Kante
  if (art === 'eins' || tor) w.stab(0.1, 0.1, 0.08, 0.1, H - 0.1, 0.08, 0.1, 0xa3aaad);
}

/** Fassadensockel aus dunklerem Beton, oben abgeschrägt, mit Schattenfuge zur Wand */
function sockel(w: Wand, s0: number, s1: number) {
  const m = (s0 + s1) / 2, l = s1 - s0 + 0.01; // an freien Enden 5 mm über die Wand, bündig würde es flackern
  w.box(m, 0, 0.0, l, 0.42, 0.1, SOCKEL, { stoff: 'beton' }); w.box(m, 0.405, -0.012, l, 0.06, 0.08, SOCKEL, { stoff: 'beton', kippX: -0.6 * w.aussen, verlauf: false, schatten: false });
  w.box(m, 0.46, 0.0, l, 0.018, 0.008, 0x6f6b63, { schatten: false, verlauf: false });
}
/** Dachrand: Aufkantung mit Schattenfuge und überstehender Blechabdeckung */
function attika(w: Wand, l: number, h: number) {
  const o: BauOpt = { stoff: 'metall', verlauf: false };
  w.box(l / 2, h - 0.34, 0.0, l, 0.02, 0.01, 0x77736b, { schatten: false, verlauf: false });
  w.box(l / 2, h - 0.02, -0.14, l + 0.12, 0.09, 0.46, 0xa4abae, o); w.box(l / 2, h - 0.1, 0.075, l + 0.11, 0.1, 0.022, 0x9aa1a4, o);
}

function dach(b: Bauer, winter: boolean, r: () => number) {
  const f = new THREE.Shape(), ganz = [...UMRISS.slice(0, -1).map(([p]) => p), ...UMRISS.slice(1).reverse().map(([p]) => [-p[0], p[1]] as P2)];
  ganz.forEach(([x, z], i) => (i ? f.lineTo(x, -z) : f.moveTo(x, -z)));
  const X = LOCH.x + 0.12, h = new THREE.Path(); [[-X, LOCH.z0 - 0.12], [X, LOCH.z0 - 0.12], [X, LOCH.z1 + 0.12], [-X, LOCH.z1 + 0.12]].forEach(([x, z], i) => (i ? h.lineTo(x, -z) : h.moveTo(x, -z))); f.holes.push(h);
  b.form(new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 12.5, 0), winter ? 0xeff3f6 : 0xb3ada0, { ...deko, stoff: 'erde', verlauf: false });
  // Dieselbe Fläche von unten, nur für den Schatten: Das Schattenbild zeichnet Rückseiten, die Decke allein ließe die Sonne durchs Dach
  const unten = new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2).scale(1, -1, 1); unten.index!.array.reverse();
  b.form(unten, new THREE.Matrix4().makeTranslation(0, 12.3, 0), 0xb3ada0, { ...deko, verlauf: false });
  // Aufbauten: Lüftung, Lichtkuppeln, Stiegenhauskopf, Photovoltaik
  for (const [x, z, br, t, ho] of [[-17, 3.5, 3.4, 2.6, 1.7], [17.5, 40.5, 4.2, 3, 1.5], [0, 40.6, 5, 3.2, 2.1], [17, -6, 2, 2, 1.1], [-28, 40, 2.4, 1.8, 1.2]] as number[][]) for (const zone of x ? ['aussen'] : ['aussen', 'dachhof']) b.in(zone, 'matt', () => { b.box(x, 12.5, z, br, ho, t, 0xc3c8ca, { ...deko, stoff: 'metall' }); b.box(x, 12.5 + ho, z, br + 0.2, 0.08, t + 0.2, 0x9ba2a5, { ...deko, stoff: 'metall' }); for (let i = 0; i < 6; i++) b.box(x, 12.8 + i * 0.13, z - t / 2 - 0.02, br * 0.6, 0.05, 0.05, 0x7e868a, { ...deko, schatten: false }); });
  for (let i = 0; i < 9; i++) { const x = [-29, 29, -18, 18, -18, 18, -8, 8, 28][i], z = [3.6, 3.6, 14, 14, 30, 30, 5, 5, 40][i]; b.box(x, 12.5, z, 1.3, 0.35, 1.3, 0xd6d9d8, deko); b.kugel(x, 12.82, z, 0.62, 0xcfe0e6, { ...deko, sy: 0.45, fein: 1 }); }
  if (!winter) for (let q = 0; q < 2; q++) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.box(s * (12.4 + q * 5.2), 12.72, 11.5 + i * 2.6, 4.6, 0.05, 1.7, 0x1c2b44, { ...deko, stoff: 'metall', kippX: 0.3 });
  b.stab([-1.5, 12.5, 41], [-1.5, 19, 41], 0.07, 0xb9bfc2, deko); for (let i = 0; i < 5; i++) b.box(-1.5, 17 + i * 0.36, 41, 1.1 - i * 0.13, 0.025, 0.025, 0xb9bfc2, deko); void r;
}

function turnsaaltrakt(b: Bauer, winter: boolean) {
  const M = { stoff: 'putz', ...deko } as BauOpt, dachf = winter ? 0xeff3f6 : 0xa9a498;
  for (const s of [-1, 1]) {
    const x = s * 18.35; b.kollision(s * 26.55, 4.5, 69.8, 0.3, 9, 27.4); b.kollision(x, 4.5, 83.35, 16.5, 9, 0.3); b.kollision(x, 4.5, 56.25, 16.5, 9, 0.3); b.kollision(x, 8.75, 69.8, 16.5, 0.3, 27.4); b.kollision(s * 10.15, 8, 69.8, 0.2, 2, 27.4);
    // Unterteil hell, darüber gelbe Tafeln, Lichtband
    const w = new Wand(b, [s * 26.7, 56.1], [s * 26.7, 83.5], s), n = 9, t = w.l / n;
    const zug = (W: Wand, l: number, band: boolean, k: number) => {
      const q = (y0: number, y1: number, f: number, tief = 0.3) => W.box(l / 2, y0, -tief / 2, l, y1 - y0, tief, f, { ...M, verlauf: y0 < 0.6, traufe: y1 > 8.9 ? [8.9, 0] : undefined });
      q(0, 2.6, CREME); q(2.6, band ? 5.2 : 9, GELB); if (band) q(7.3, 9, GELB); sockel(W, 0, l); attika(W, l, 9); W.box(l / 2, 2.58, 0.01, l + 0.014, 0.05, 0.05, 0xd0d4d3, { stoff: 'metall', verlauf: false });
      for (let i = 0; i <= k; i++) { const p = (i * l) / k; if (i && i < k) { W.box(p, 2.63, 0, 0.022, 2.57, 0.008, 0xb98a22, { schatten: false }); W.box(p, 7.3, 0, 0.022, 1.7, 0.008, 0xb98a22, { schatten: false }); W.box(p, 0.47, 0, 0.022, 2.11, 0.008, FUGE, { schatten: false }); } if (band && i < k) { W.fenster(p + l / k / 2, l / k - 0.16, 5.2, 7.3); W.box(p, 5.2, -0.1, 0.16, 2.1, 0.2, 0xdfe2e1, { stoff: 'metall', verlauf: false }); } }
    };
    zug(w, w.l, true, n); void t;
    const sued = new Wand(b, [s * 26.69, 83.5], [s * 10.02, 83.5], s); zug(sued, sued.l, false, 6);
    const nord = new Wand(b, [s * 21.8, 56.1], [s * 26.69, 56.1], s); zug(nord, nord.l, false, 2);
    const oben = new Wand(b, [s * 10, 83.5], [s * 10, 56.1], s); oben.box(oben.l / 2, 6.9, -0.15, oben.l, 2.1, 0.3, GELB, M); oben.box(oben.l - 26.9, 0, -0.15, 0.6, 6.9, 0.3, CREME, M); b.box(s * 10.15, 9, 69.8, 0.42, 0.062, 27.4, 0xaab1b4, { ...deko, stoff: 'metall' });
    b.box(s * 18.35, 8.6, 69.8, 16.5, 0.1, 27.2, dachf, { ...deko, stoff: 'erde' }); b.box(s * 16, 6.9, 56.0, 12, 2.1, 0.3, GELB, M);
    for (let i = 0; i < 4; i++) { b.box(s * 18, 8.7, 60 + i * 6.2, 3.2, 0.5, 1.4, 0xd6d9d8, deko); b.box(s * 18, 9.2, 60 + i * 6.2, 3, 0.06, 1.2, 0xbcd3dc, deko); }
  }
  // Rückseite des Mittelteils: Garderoben mit hohen Fenstern, in der Mitte die Glaswand (trakt.ts)
  for (const s of [-1, 1]) { b.box(s * 6.39, 0, 83.0, 7.22, 5.7, 0.3, CREME, M); b.kollision(s * 6.39, 2.85, 83, 7.22, 5.7, 0.3); }
  b.box(0, 3.7, 83.0, 5.58, 2.0, 0.3, CREME, M);
  // Mittelteil über dem Gang
  b.box(0, 6.72, 69.9, 20, 0.12, 26.4, dachf, { ...deko, stoff: 'erde' }); b.box(0, 5.68, 83.0, 20, 1.36, 0.3, CREME, M); b.box(0, 7.04, 83.0, 20.1, 0.07, 0.42, 0xaab1b4, { ...deko, stoff: 'metall' }); b.kollision(0, 6.4, 83, 20, 1.4, 0.3);
  for (const s of [-1, 1]) { b.box(s * 5.8, 0, 56.7, 8.5, 7, 0.3, CREME, M); b.kollision(s * 5.8, 3.5, 56.7, 8.5, 7, 0.3); } b.box(0, 4.3, 56.7, 3.2, 2.7, 0.3, CREME, M); b.box(0, 7.0, 56.7, 20, 0.07, 0.42, 0xaab1b4, { ...deko, stoff: 'metall' });
}

/** Gläserner Gang zum Turnsaal von außen */
function gang(b: Bauer) {
  b.box(0, 4.32, 50.3, 3.5, 0.32, 12.9, 0xb9b5aa, { ...deko, stoff: 'metall' });
  for (const s of [-1, 1]) {
    b.box(s * 1.56, 0, 50.3, 0.12, 1.15, 12.9, CREME, { stoff: 'putz' }); b.kollision(s * 1.56, 2.4, 50.3, 0.12, 4.8, 12.9); b.box(s * 1.56, 3.85, 50.3, 0.12, 0.48, 12.9, CREME, { ...deko, stoff: 'putz' });
    for (let i = 0; i <= 7; i++) b.box(s * 1.56, 1.15, 43.95 + i * 1.82, 0.1, 2.7, 0.09, WEISS, { ...deko, stoff: 'metall' }); b.box(s * 1.56, 1.15, 50.3, 0.03, 2.7, 12.8, 0xcfe4ea, { ...deko, art: 'glas' });
  }
}

/** Türkise Boulderwand mit Griffen und blauer Matte am hinteren Westgiebel (Richtung Sportplatz, laut Bernhard 26.12.2026) */
function kletterwand(b: Bauer, r: () => number) {
  const x = -34, z = 40.25; for (const d of [-2.4, 0, 2.4]) merke('kletterwand', x - 0.45, 0, z + d, 1.5);
  b.box(x - 0.09, 0.32, z, 0.18, 3.85, 6.7, 0x4a909a, { stoff: 'beton', verlauf: false });
  for (let i = 1; i < 5; i++) b.box(x - 0.185, 0.32, z - 3.35 + i * 1.34, 0.01, 3.85, 0.02, 0x1f7f8a, { ...deko, schatten: false }); b.box(x - 0.185, 2.2, z, 0.01, 0.02, 6.7, 0x1f7f8a, { ...deko, schatten: false });
  const F = [0xe0483b, 0xf6c92f, 0x4fa35f, 0xf3ede0, 0xe0633c, 0x6a57a8, 0xf4a9b8];
  for (let i = 0; i < 120; i++) b.kugel(x - 0.2, 0.7 + r() * 3.3, z - 3.15 + r() * 6.3, 0.05 + r() * 0.05, F[Math.floor(r() * 7)], { ...deko, sx: 0.75, sy: 0.7 + r() * 0.5, sz: 0.8 + r() * 0.7, fein: 0 });
  b.box(x - 1.35, 0, z, 2.3, 0.28, 7.0, 0x2456a0, { stoff: 'gewebe', rund: 0.06, moebel: true });
}

/** Außenstiege im Nordosten: vom Verteiler im 1. Stock (Notausgang) über dem Vordach von Tor 4 hinunter, laut Blaupause vom 27.12.2026 */
function aussenstiegeNO(b: Bauer) {
  const o: BauOpt = { ...deko, stoff: 'metall' }, y = 4.3, za = -2.1, zb = -0.85, xa = 25.6, xe = 32, n = 23, R = Math.SQRT1_2, D = Math.PI * 0.75;
  const gel = (a: number[], e: number[]) => { b.stab([a[0], a[1] + 1.05, a[2]], [e[0], e[1] + 1.05, e[2]], 0.05, STAHL, o); b.stab([a[0], a[1] + 0.55, a[2]], [e[0], e[1] + 0.55, e[2]], 0.028, STAHL, o); const k = Math.max(1, Math.round(Math.hypot(e[0] - a[0], e[2] - a[2]) / 1.1)); for (let i = 0; i <= k; i++) { const p = a.map((v, j) => v + ((e[j] - v) * i) / k); b.stab(p, [p[0], p[1] + 1.05, p[2]], 0.04, STAHL, o); } };
  // Tür in der Schräge und Podest davor
  const mx = 23.15, mz = -1.36; b.box(mx + R * 0.05, y, mz - R * 0.05, 1.1, 2.25, 0.1, 0x6f787d, { ...o, drehung: D }); b.box(mx + R * 0.11, y + 0.9, mz - R * 0.11, 0.7, 1.1, 0.03, 0xffffff, { ...deko, art: 'scheibe', drehung: D });
  b.box(mx + R * 0.72, y - 0.14, mz - R * 0.72, 2.3, 0.12, 1.4, 0x9aa2a6, { ...o, drehung: D }); b.box(24.95, y - 0.135, (za + zb) / 2, 1.5, 0.11, zb - za, 0x9aa2a6, o);
  for (let i = 0; i < n; i++) b.box(xa + ((i + 0.5) * (xe - xa)) / n, y - ((i + 1) * y) / n - 0.0, (za + zb) / 2, 0.29, 0.04, zb - za - 0.06, 0xaab1b5, o);
  for (const z of [za, zb]) { b.stab([xa, y - 0.1, z], [xe, 0.05, z], 0.05, STAHL, { ...o, breite: 0.2 } as BauOpt); gel([xa, y, z], [xe, 0.1, z]); }
  gel([24.6, y, za], [xa, y, za]); gel([22.95, y, -3.1], [24.6, y, za]);
  for (const [x, z, h] of [[25.6, za, y], [25.6, zb, y], [28.8, za, 2.1], [28.8, zb, 2.1]]) b.stab([x, 0, z], [x, h, z], 0.1, STAHL, o);
  for (const [x, w, h] of [[30.4, 3.2, 1.6], [27.2, 3.2, 3.6]]) b.kollision(x, h / 2, (za + zb) / 2, w, h, zb - za);
}

/** Graue Stahltreppe mit Podesten, wie am Westflügel */
function aussentreppe(b: Bauer) {
  const zi = 7.3, x0 = -33.4, x1 = -29.4, br = 1.25, o: BauOpt = { ...deko, stoff: 'metall' };
  const gel = (a: number[], e: number[]) => { b.stab([a[0], a[1] + 1.05, a[2]], [e[0], e[1] + 1.05, e[2]], 0.05, STAHL, o); b.stab([a[0], a[1] + 0.55, a[2]], [e[0], e[1] + 0.55, e[2]], 0.028, STAHL, o); const n = Math.max(1, Math.round(Math.hypot(e[0] - a[0], e[2] - a[2]) / 1.1)); for (let i = 0; i <= n; i++) { const p = a.map((v, k) => v + ((e[k] - v) * i) / n); b.stab(p, [p[0], p[1] + 1.05, p[2]], 0.04, STAHL, o); } };
  for (const y of [4.3, 8.3]) {
    b.box(-29, y - 0.14, zi + 0.7, 9.2, 0.12, 1.35, 0x9aa2a6, o); gel([-33.6, y, zi + 1.36], [-24.6, y, zi + 1.36]); gel([-33.6, y, zi + 0.05], [-33.6, y, zi + 1.36]);
    b.box(-26.2, y, zi + 0.03, 1.05, 2.25, 0.08, 0x6f787d, o); b.box(-26.2, y + 0.9, zi + 0.08, 0.7, 1.1, 0.03, 0xffffff, { ...deko, art: 'scheibe' });
    // zwei Läufe mit Zwischenpodest
    const u = y - 4, m = y - 2, za = zi + 2.05, zb = zi + 3.4;
    for (const [ya, yb, xa, xb, z] of [[u, m, x1, x0, za], [m, y, x0, x1, zb]] as number[][]) {
      for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11; b.box(xa + (xb - xa) * t, ya + ((yb - ya) * (i + 1)) / 11 - 0.04, z, 0.36, 0.04, br, 0xaab1b5, o); }
      for (const s of [-1, 1]) { b.stab([xa, ya + 0.02, z + (s * br) / 2], [xb, yb - 0.05, z + (s * br) / 2], 0.05, STAHL, { ...o, breite: 0.2 } as BauOpt); gel([xa, ya + 0.1, z + (s * br) / 2], [xb, yb, z + (s * br) / 2]); }
    }
    b.box(x0 - 0.65, m - 0.1, (za + zb) / 2, 1.3, 0.1, 2.7, 0x9aa2a6, o); gel([x0 - 1.3, m, za - 0.65], [x0 - 1.3, m, zb + 0.65]);
    b.box(x1 + 0.55, y - 0.14, zi + 2.7, 1.1, 0.12, 2.75, 0x9aa2a6, o); gel([x1 + 1.1, y, zi + 1.4], [x1 + 1.1, y, zb + 0.65]);
  }
  for (const [x, z] of [[-33.5, zi + 1.3], [-29, zi + 1.3], [-24.7, zi + 1.3], [x0 - 1.25, zi + 4.0], [x1 + 1.05, zi + 4.0], [x0 - 1.25, zi + 1.45]]) b.stab([x, 0, z], [x, 8.3, z], 0.12, STAHL, o);
  b.kollision(-31.7, 1.2, zi + 2.75, 5.6, 2.4, 2.8);
}
