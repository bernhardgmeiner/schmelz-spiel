// Das Innere der Schule: Eingangshalle, Atrium mit Sitzstufen, Galerie, vier
// Räume, Nordgang und Turnsaal. Atrium, Turnsaal und Fachräume sind nach Fotos
// gestaltet; Lage und Größe der Räume sind für das Spiel erfunden und zeigen
// bewusst nicht den echten Plan des Hauses.

import * as THREE from 'three';
import { Bauer, bildflaeche, pseudoZufall, schild, SCHRIFT, type BauOpt } from './bauer';
import { TUER_BREITE, TUER_HOEHE } from './gebaeude';
import { jahreszeit } from '../kern/stand';

export const BODEN = 0.3;
export const STUFE = 0.35;
export const GRUBE = BODEN - 4 * STUFE;
export const GALERIE = 4.6;
export const ATRIUM = { x0: -11, x1: 11, z0: 9, z1: 37 };
const RH = 3.6; // Raumhöhe

const WEISS = 0xf7f3ea, SOCKEL = 0x4b7fb8, BEIGE = 0xecc697, BLAU = 0x4f86bd, HOLZ = 0x6b4329, GELB = 0xf0cf62, ORANGE = 0xd97a3e;
const DECKE = 0xefebe1, GRAU = 0x9aa3a8, PARKETT = 0xd2a364, ERLE = 0xd9ab6a, STUHL = 0xe2a64e;

const deko: BauOpt = { kollision: false };
const moebel: BauOpt = { moebel: true };
const licht: BauOpt = { kollision: false, art: 'leucht' };

export function baueInnen(b: Bauer, szene: THREE.Scene): THREE.Group {
  const extra = new THREE.Group(); // Schilder, Plakate
  szene.add(extra);
  const haenge = (o: THREE.Object3D, x: number, y: number, z: number, drehung = 0) => { o.position.set(x, y, z); o.rotation.y = drehung; extra.add(o); };

  baueEingang(b, haenge);
  b.in('innen', 'innen', () => {
    halle(b, haenge);
    atrium(b, haenge);
    galerie(b, haenge);
    bibliothek(b, haenge);
    klassenzimmer(b, haenge);
    labor(b, haenge);
    musiksaal(b, haenge);
    nordgang(b, haenge);
    turnsaal(b, haenge);
  });
  return extra;
}

type Haenge = (o: THREE.Object3D, x: number, y: number, z: number, drehung?: number) => void;

// ---------- Wände mit Öffnungen ----------
/** [Mitte, Breite, Höhe] entlang der Wand */
type Oeffnung = [number, number, number];

function wand(b: Bauer, laengs: 'x' | 'z', fest: number, a: number, e: number, y: number, h: number, dicke: number, farbe: number, loecher: Oeffnung[] = [], sockel = 0) {
  const stueck = (von: number, bis: number, yy: number, hh: number) => {
    if (bis - von < 0.01 || hh < 0.01) return;
    const m = (von + bis) / 2, l = bis - von;
    if (laengs === 'x') b.box(m, yy, fest, l, hh, dicke, farbe); else b.box(fest, yy, m, dicke, hh, l, farbe);
    if (sockel && yy === y) {
      if (laengs === 'x') b.box(m, yy, fest, l, 1, dicke + 0.05, sockel, { kollision: false, verlauf: false });
      else b.box(fest, yy, m, dicke + 0.05, 1, l, sockel, { kollision: false, verlauf: false });
    }
  };
  let pos = a;
  for (const [m, br, hh] of [...loecher].sort((p, q) => p[0] - q[0])) {
    stueck(pos, m - br / 2, y, h);
    stueck(m - br / 2, m + br / 2, y + hh, h - hh);
    // Zarge
    for (const s of [-1, 1]) {
      const p = m + (s * br) / 2;
      if (laengs === 'x') b.box(p, y, fest, 0.1, hh, dicke + 0.1, 0xcdd2d3, deko); else b.box(fest, y, p, dicke + 0.1, hh, 0.1, 0xcdd2d3, deko);
    }
    pos = m + br / 2;
  }
  stueck(pos, e, y, h);
}

/** Boden, Decke, Lampen, Außenwände und Fenster eines Raums. aussen = Seite mit Fenstern. */
function raum(b: Bauer, x0: number, x1: number, z0: number, z1: number, boden: number, wandF: number, aussen: 1 | -1) {
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, bx = x1 - x0, tz = z1 - z0;
  b.box(mx, 0, mz, bx, BODEN, tz, boden, { verlauf: false });
  b.box(mx, BODEN + RH, mz, bx, 0.15, tz, DECKE);
  wand(b, 'x', z0 - 0.1, x0, x1, BODEN, RH, 0.2, wandF);
  wand(b, 'x', z1 + 0.1, x0, x1, BODEN, RH, 0.2, wandF);
  const ax = aussen > 0 ? x1 + 0.1 : x0 - 0.1;
  wand(b, 'z', ax, z0, z1, BODEN, RH, 0.2, wandF);
  const innenX = aussen > 0 ? x1 : x0;
  for (let z = z0 + 1.9; z < z1 - 1; z += 3.1) {
    b.box(innenX - aussen * 0.03, BODEN + 0.95, z, 0.04, 2.0, 2.6, 0xffffff, { kollision: false, art: 'fenster' });
    for (const [dz, l] of [[-1.3, 0.1], [0, 0.08], [1.3, 0.1]]) b.box(innenX - aussen * 0.06, BODEN + 0.9, z + dz, 0.08, 2.1, l, 0xfaf8f2, deko);
    b.box(innenX - aussen * 0.06, BODEN + 2.95, z, 0.08, 0.1, 2.7, 0xfaf8f2, deko);
    b.box(innenX - aussen * 0.14, BODEN + 0.86, z, 0.28, 0.07, 2.8, 0xfaf8f2, deko);
    b.box(innenX - aussen * 0.1, BODEN + 0.15, z, 0.12, 0.6, 2.0, 0xf2eee4, deko); // Heizkörper
  }
  for (let z = z0 + 2.4; z < z1 - 1; z += 3.8) for (const s of [-1, 1]) b.box(mx + s * bx * 0.24, BODEN + RH - 0.06, z, 0.35, 0.05, 1.7, 0xfffdf4, licht);
}

function pflanze(b: Bauer, x: number, y: number, z: number, g = 1) {
  b.zylinder(x, y, z, 0.2 * g, 0.15 * g, 0.32 * g, 0xc9694a, { kollision: true });
  for (let i = 0; i < 7; i++) {
    const w = i * 0.9;
    b.kugel(x + Math.cos(w) * 0.17 * g, y + (0.55 + (i % 3) * 0.17) * g, z + Math.sin(w) * 0.17 * g, 0.17 * g, i % 2 ? 0x4f9a58 : 0x6bb163, { sy: 1.5, fein: 0 });
  }
}

function stuhl(b: Bauer, x: number, y: number, z: number, d: number, farbe: number) {
  const s = Math.sin(d), c = Math.cos(d);
  b.box(x, y + 0.43, z, 0.42, 0.05, 0.42, farbe, { ...deko, drehung: d });
  b.box(x + s * 0.2, y + 0.55, z + c * 0.2, 0.42, 0.38, 0.04, farbe, { ...deko, drehung: d });
  for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) b.box(x + dx * c + dz * s, y, z - dx * s + dz * c, 0.035, 0.43, 0.035, 0x4a4f55, deko);
}

function tisch(b: Bauer, x: number, y: number, z: number, br: number, t: number, platte: number, bein = 0x4a4f55, h = 0.74) {
  b.box(x, y + h, z, br, 0.05, t, platte, deko);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + sx * (br / 2 - 0.06), y, z + sz * (t / 2 - 0.06), 0.05, h, 0.05, bein, deko);
  b.kollision(x, y + h / 2, z, br, h, t, undefined, true);
}

function raute(b: Bauer, x: number, y: number, z: number, g: number, farbe: number) {
  b.box(x, y + 0.004, z, g, 0.008, g, farbe, { kollision: false, drehung: Math.PI / 4, verlauf: false });
}

// ---------- Haupteingang ----------
function baueEingang(b: Bauer, haenge: Haenge) {
  const ALU = 0xd3d8da, STAHL = 0x5d6b75, STEIN = 0xc9c3b8;
  // Fassadenteile im Außenlicht
  b.box(0, 0, -1.3, 7.2, BODEN, 2.6, STEIN);
  for (let k = 0; k < 2; k++) {
    const z = -2.6 - 0.35 * (k + 1) + 0.175, h = BODEN - 0.1 * (k + 1);
    b.box(0, 0, z, 7.2, h, 0.35, STEIN);
    b.box(0, h - 0.004, z - 0.14, 7.2, 0.012, 0.07, 0xf2cc34, deko);
  }
  b.box(0, BODEN - 0.004, -2.56, 7.2, 0.012, 0.07, 0xf2cc34, deko);
  for (const s of [-1, 1]) {
    for (const z of [-3.3, -1.85, -0.4]) b.zylinder(s * 3.7, 0, z, 0.03, 0.03, 1 + BODEN, ALU, { seiten: 6 });
    b.box(s * 3.7, 1 + BODEN, -1.85, 0.07, 0.05, 3, ALU, deko);
    b.kollision(s * 3.7, 0.65, -1.85, 0.08, 1.3, 3, undefined, true);
  }
  const B = TUER_BREITE, H = 2.75, OBER = 3.35, feld = B / 3;
  for (let i = 0; i < 3; i++) {
    const xm = -B / 2 + feld * (i + 0.5);
    b.box(xm - feld / 2 + 0.04, BODEN, 0.1, 0.09, OBER - BODEN, 0.13, ALU, deko);
    if (i !== 1) {
      b.box(xm, BODEN, 0.1, feld - 0.1, H - BODEN, 0.05, 0xcfe8ee, { art: 'glas' });
      b.box(xm, BODEN, 0.1, 0.06, H - BODEN, 0.09, ALU, deko);
      b.box(xm, BODEN + 0.95, 0.1, feld - 0.1, 0.07, 0.08, ALU, deko);
      for (const s of [-1, 1]) b.box(xm + s * 0.12, BODEN + 0.95, 0.02, 0.035, 0.45, 0.05, 0x3f77b5, deko);
    } else {
      for (const s of [-1, 1]) {
        b.box(xm + s * (feld / 2 - 0.05), BODEN, 0.55, 0.05, H - BODEN, 0.8, 0xcfe8ee, { kollision: false, art: 'glas' });
        b.box(xm + s * (feld / 2 - 0.05), BODEN, 0.95, 0.06, H - BODEN, 0.06, ALU, deko);
      }
    }
  }
  b.box(B / 2 - 0.04, BODEN, 0.1, 0.09, OBER - BODEN, 0.13, ALU, deko);
  b.box(0, H, 0.1, B, 0.1, 0.13, ALU, deko);
  b.box(0, H + 0.1, 0.1, B, OBER - H - 0.15, 0.04, 0xcfe8ee, { kollision: false, art: 'glas' });
  b.box(0, OBER - 0.05, 0.1, B, 0.1, 0.13, ALU, deko);
  b.box(0, OBER + 0.05, 0.12, B, TUER_HOEHE - OBER, 0.12, 0xebe5d8);
  // Vordach: türkises Glas auf dunklen Trägern, nach vorne ansteigend (wie auf dem Foto)
  b.box(0, 4.55, -2.3, 10.4, 0.05, 4.9, 0x7fd6cf, { kollision: false, art: 'glas', kippX: 0.27 });
  for (const x of [-4.4, -1.5, 1.5, 4.4]) b.box(x, 4.33, -2.3, 0.14, 0.2, 4.9, STAHL, { kollision: false, kippX: 0.27 });
  for (const z of [-1, -3.4]) b.box(0, 4.42 - (z + 2.3) * 0.277, z, 9.4, 0.12, 0.12, STAHL, deko);
  // Hecken und Pflanztröge
  const r = pseudoZufall(3);
  for (const s of [-1, 1]) {
    b.box(s * 6.9, 0, -1.15, 5.2, 1.25, 1.5, 0x4c8a4a);
    for (let i = 0; i < 16; i++) b.kugel(s * (4.5 + r() * 4.8), 1.15 + r() * 0.15, -1.75 + r() * 1.2, 0.34, r() > 0.5 ? 0x5b9c53 : 0x468045, { sy: 0.6, fein: 0 });
  }
  const winter = jahreszeit() === 'winter';
  for (const x of [-9.5, -7.6, 7.6, 9.5]) {
    b.box(x, 0, -7.4, 1.6, 0.55, 0.75, 0xcf7a5e, moebel);
    for (let i = 0; i < 5; i++) b.kugel(x - 0.6 + i * 0.3, 0.68, -7.4 + (i % 2) * 0.12, 0.22, winter ? 0x4f7f58 : [0xe85f7a, 0xf4c542, 0xf08a4b, 0xb16bd0, 0xf6efe0][i], { fein: 0 });
  }
  // Leitlinie
  for (let z = -21; z < -3.4; z += 0.3) b.box(-4.6, 0.055, z, 0.4, 0.012, 0.13, 0xf0e8cd, { ...deko, schatten: false });
  haenge(schild(['GRG 15', 'Auf der Schmelz'], 1.7, 0.8, '#fdf8ee', '#17324a'), 3.6, 2.35, -0.07, Math.PI);
}

// ---------- Eingangshalle ----------
function halle(b: Bauer, haenge: Haenge) {
  const hx = 7, z0 = 0.3, z1 = ATRIUM.z0;
  b.box(0, 0, z1 / 2, 2 * hx, BODEN, z1, BEIGE, { verlauf: false });
  for (let z = 1.6, r = 0; z < z1; z += 1.8, r++) for (let x = -5.5 + (r % 2) * 1.4; x <= 5.6; x += 2.8) raute(b, x, BODEN, z, 0.8, BLAU);
  const s = hx - TUER_BREITE / 2;
  for (const k of [-1, 1]) {
    b.box(k * (TUER_BREITE / 2 + s / 2), BODEN, z0, s, RH, 0.3, WEISS);
    b.box(k * (TUER_BREITE / 2 + s / 2), BODEN, z0 + 0.03, s, 1, 0.3, SOCKEL, { kollision: false, verlauf: false });
    wand(b, 'z', k * (hx + 0.15), z0, z1, BODEN, RH, 0.3, WEISS, [], SOCKEL);
    // Türen (geschlossen): Sekretariat, Direktion
    b.box(k * (hx - 0.03), BODEN, 5.4, 0.08, 2.25, 1.2, 0x3d5a70, deko);
    b.box(k * (hx - 0.07), BODEN, 5.4, 0.08, 2.15, 1.02, GELB, deko);
    b.kugel(k * (hx - 0.15), BODEN + 1.05, 5.8, 0.045, 0x6d7378);
    haenge(schild([k > 0 ? 'Sekretariat' : 'Schulärztin'], 1.1, 0.26, '#fdf8ee', '#17324a'), k * (hx - 0.03), BODEN + 2.45, 5.4, k > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  b.box(0, TUER_HOEHE - 0.45, z0, TUER_BREITE + 0.1, 0.2, 0.3, WEISS, deko);
  b.box(0, BODEN + RH, z1 / 2, 2 * hx + 0.6, 0.2, z1, DECKE);
  for (const x of [-4, 0, 4]) for (const z of [2.6, 6.4]) b.box(x, BODEN + RH - 0.05, z, 1.5, 0.05, 0.4, 0xfffdf4, licht);
  // Garderobenbänke
  for (const k of [-1, 1]) { b.box(k * 6.6, BODEN + 0.4, 2.3, 0.45, 0.07, 2.4, ERLE, { moebel: true }); for (const z of [1.3, 3.3]) b.box(k * 6.6, BODEN, z, 0.35, 0.4, 0.06, 0x4a4f55, deko); }
  pflanze(b, -6.4, BODEN, 8.2, 1.3); pflanze(b, 6.4, BODEN, 8.2, 1.3);
  haenge(schild(['Willkommen', 'Welcome · Bienvenue · Dobrodošli · Hoş geldiniz'], 3, 0.95, '#17324a'), -4.7, BODEN + 2.25, z0 + 0.2);
  haenge(schild(['↑ Atrium · Räume', 'Galerie · Turnsaal · Dachgarten'], 3, 0.95, '#e0633c'), 4.7, BODEN + 2.25, z0 + 0.2);
}

// ---------- Atrium ----------
function atrium(b: Bauer, haenge: Haenge) {
  const { x0, x1, z0, z1 } = ATRIUM;
  const mz = (z0 + z1) / 2, FH = 10.6;
  b.box(0, GRUBE - 0.3, mz, x1 - x0, 0.3, z1 - z0, BEIGE);
  // blaue Fläche, achteckig, mit Rauten
  const bx = 6, bz0 = 14, bz1 = 28, f = 2.4;
  const form = new THREE.Shape([[-bx + f, bz0], [bx - f, bz0], [bx, bz0 + f], [bx, bz1 - f], [bx - f, bz1], [-bx + f, bz1], [-bx, bz1 - f], [-bx, bz0 + f]].map(([x, z]) => new THREE.Vector2(x, -z)));
  b.form(new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, GRUBE + 0.006, 0), BLAU, { kollision: false, verlauf: false });
  for (let z = bz0 + 1.7, r = 0; z < bz1 - 1; z += 2.1, r++) for (let x = -4 + (r % 2) * 1.6; x <= 4.2; x += 3.2) raute(b, x, GRUBE + 0.006, z, 0.95, 0xf8d9a4);
  // Sitzstufen ringsum
  for (let k = 1; k <= 4; k++) {
    const oben = k === 4, h = STUFE * k, y = GRUBE;
    const ax = oben ? x1 : bx + k, a0 = oben ? z0 : bz0 - k, a1 = oben ? z1 : bz1 + k;
    const ix = bx + k - 1, i0 = bz0 - k + 1, i1 = bz1 + k - 1;
    const ton = k % 2 ? 0xe6bc8a : BEIGE;
    b.box(0, y, (a0 + i0) / 2, 2 * ax, h, i0 - a0, ton, { verlauf: false });
    b.box(0, y, (i1 + a1) / 2, 2 * ax, h, a1 - i1, ton, { verlauf: false });
    for (const s of [-1, 1]) b.box((s * (ax + ix)) / 2, y, (i0 + i1) / 2, ax - ix, h, i1 - i0, ton, { verlauf: false });
    // blaue Kante unten an jeder Stufe
    b.box(0, y + h - 0.05, i0 - 0.01, 2 * ix, 0.05, 0.04, 0xc99a66, deko); b.box(0, y + h - 0.05, i1 + 0.01, 2 * ix, 0.05, 0.04, 0xc99a66, deko);
    for (const s of [-1, 1]) b.box(s * (ix + 0.01), y + h - 0.05, (i0 + i1) / 2, 0.04, 0.05, i1 - i0, 0xc99a66, deko);
    if (oben) continue;
    for (let z = i0 + 1.6; z < i1 - 1; z += 3.6) for (const s of [-1, 1]) b.box(s * (ix + 0.5), y + h, z + (k % 2) * 1.2, 0.5, 0.09, 1.5, [0x3f77b5, 0xe0633c, 0x2f9c95][k - 1], deko);
    for (let x = -ix + 1.6; x < ix - 1; x += 3.6) { b.box(x + (k % 2) * 1.2, y + h, i0 - 0.5, 1.5, 0.09, 0.5, [0x3f77b5, 0xe0633c, 0x2f9c95][k - 1], deko); b.box(x + (k % 2) * 1.2, y + h, i1 + 0.5, 1.5, 0.09, 0.5, [0x3f77b5, 0xe0633c, 0x2f9c95][k - 1], deko); }
  }
  // Außenwände des Atriums mit Durchgängen
  const tuerZ: Oeffnung[] = [[16, 2, 2.6], [30, 2, 2.6]];
  for (const s of [-1, 1]) wand(b, 'z', s * (x1 + 0.15), z0, z1, BODEN, FH - BODEN, 0.3, WEISS, tuerZ, SOCKEL);
  wand(b, 'x', z1 + 0.15, x0 - 0.3, x1 + 0.3, BODEN, FH - BODEN, 0.3, WEISS, [[-6.2, 2.4, 2.6], [6.2, 2.4, 2.6]], SOCKEL);
  for (const s of [-1, 1]) wand(b, 'x', z0 - 0.15, s > 0 ? 7 : x0, s > 0 ? x1 : -7, BODEN, FH - BODEN, 0.3, WEISS, [], SOCKEL);
  b.box(0, BODEN + RH, z0 - 0.15, 14, FH - BODEN - RH, 0.3, WEISS);
  // Türschwellen
  for (const s of [-1, 1]) { for (const z of [16, 30]) b.box(s * (x1 + 0.15), 0, z, 0.32, BODEN, 2, BEIGE, { verlauf: false }); b.box(s * 6.2, 0, z1 + 0.15, 2.4, BODEN, 0.32, BEIGE, { verlauf: false }); }
  // Türschilder
  const tuer = (text: string, farbe: string, s: number, z: number) => haenge(schild([text], 2, 0.42, farbe), s * (x1 - 0.03), BODEN + 2.95, z, -s * Math.PI / 2);
  tuer('Bibliothek', '#2f9c95', 1, 16); tuer('Klassenzimmer', '#3f77b5', 1, 30);
  tuer('Labor', '#8a5bb0', -1, 16); tuer('Musiksaal', '#d94f70', -1, 30);
  haenge(schild(['Turnsaal →'], 2, 0.42, '#c98a10'), -6.2, BODEN + 2.95, z1 - 0.03, Math.PI);
  haenge(schild(['← Turnsaal'], 2, 0.42, '#c98a10'), 6.2, BODEN + 2.95, z1 - 0.03, Math.PI);

  // Eingangsseite: Stützen, dunkle Vorhänge, Uhr
  const vz = z0 + 0.35;
  const st = [-10.7, -6.8, -2.6, 2.6, 6.8, 10.7];
  for (const x of st) b.box(x, BODEN, vz, 0.42, RH, 0.42, Math.abs(x) === 2.6 ? ORANGE : WEISS);
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i] + 0.25, e = st[i + 1] - 0.25;
    if (i === 2) continue;
    for (const [x, s] of [[a, 1], [e, -1]]) for (let k = 0; k < 4; k++) b.box(x + s * (0.1 + k * 0.12), BODEN, vz + (k % 2 ? 0.07 : -0.07), 0.14, RH - 0.1, 0.17, 0x2a2f42, deko);
  }
  uhr(b, 0, BODEN + 3.15, vz + 0.3);

  // Bühne mit Leinwand auf der Nordseite der Grube: Platz des Blitzquiz
  b.zylinder(0, GRUBE, 21, 1.5, 1.6, 0.12, 0xf8d9a4, { seiten: 24 });
  // Buffet-Nische
  b.box(10.75, BODEN, 21.5, 0.5, 1.05, 3.4, 0xe0633c, moebel);
  b.box(10.7, BODEN + 1.05, 21.5, 0.7, 0.06, 3.6, 0xfaf3e4, deko);
  b.box(10.95, BODEN + 1.5, 21.5, 0.08, 1.2, 3.2, 0x5a3a2a, deko);
  for (let i = 0; i < 9; i++) b.box(10.85, BODEN + 1.55 + (i % 3) * 0.38, 20.2 + i * 0.32, 0.12, 0.24, 0.2, [0xf0b63a, 0x3f8f6a, 0xd4483b][i % 3], deko);
  for (let i = 0; i < 5; i++) b.form(new THREE.TorusGeometry(0.09, 0.045, 6, 10, 4), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(10.62, BODEN + 1.17, 20.5 + i * 0.5), 0xd9963c, deko);
  haenge(schild(['Buffet'], 1.8, 0.42, '#fdf8ee', '#e0633c'), 10.93, BODEN + 3.0, 21.5, -Math.PI / 2);
  // Pinnwand gegenüber
  haenge(pinnwand(), -10.96, BODEN + 1.75, 22, Math.PI / 2);
  // Tischfußball
  for (const z of [25.4]) {
    for (const x of [-10.1]) {
      b.box(x, BODEN + 0.62, z, 0.8, 0.28, 1.4, 0x2f6b46, { moebel: true }); b.box(x, BODEN + 0.9, z, 0.66, 0.01, 1.26, 0x69b36a, deko);
      for (const [ex, ez] of [[-0.32, -0.6], [0.32, -0.6], [-0.32, 0.6], [0.32, 0.6]]) b.box(x + ex, BODEN, z + ez, 0.08, 0.62, 0.08, 0x3a3f48, deko);
      for (let k = -0.5; k <= 0.51; k += 0.2) { b.box(x, BODEN + 0.93, z + k, 1.25, 0.025, 0.025, 0xc4cacc, deko); b.box(x, BODEN + 0.86, z + k, 0.05, 0.12, 0.04, k > 0 ? 0xd4483b : 0x3f77b5, deko); }
    }
  }
  pflanze(b, 10.2, BODEN, 36.2, 1.5); pflanze(b, -10.2, BODEN, 36.2, 1.5);
  formenAmHimmel(b);
  if (jahreszeit() === 'winter') christbaum(b, 9.9, BODEN, 10.6, 0.62);

  // Lift
  const lz = 35.6;
  b.box(0, BODEN, lz, 2.4, FH - BODEN, 2.4, 0xbfe3ea, { art: 'glas' });
  for (const [ex, ez] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) b.box(ex, BODEN, lz + ez, 0.1, FH - BODEN, 0.1, GRAU, deko);
  for (const y of [BODEN + 2.5, GALERIE + 2.5, 9.6]) b.box(0, y, lz, 2.5, 0.12, 2.5, GRAU, deko);
  b.box(0, BODEN, lz, 1.9, 2.4, 1.9, 0xd9e0e1, deko);
  b.box(0, BODEN, lz - 1.23, 1.1, 2.1, 0.06, 0x3f77b5, deko); b.box(0, BODEN, lz - 1.27, 0.03, 2.1, 0.02, 0xfaf8f2, deko);

  // Treppen zur Galerie
  const n = 14, lauf = 5, steig = (GALERIE - BODEN) / n;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const x = s * (2.4 + lauf - (i + 0.5) * (lauf / n));
      b.box(x, BODEN + (i + 1) * steig - 0.16, 33.1, lauf / n + 0.04, 0.16, 1.7, i % 2 ? 0xf7f3ea : 0xece6d8, { kollision: false, verlauf: false });
    }
    const w = Math.atan2(GALERIE - BODEN, lauf), l = Math.hypot(GALERIE - BODEN, lauf);
    // unsichtbare Rampe als Kollision
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -s * w);
    b.kollision(s * (2.4 + lauf / 2) - s * Math.sin(w) * 0.1, (BODEN + GALERIE) / 2 - Math.cos(w) * 0.1 + 0.02, 33.1, l, 0.2, 1.7, q, false);
    for (const z of [32.2, 34.0]) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(s * (2.4 + lauf / 2), (BODEN + GALERIE) / 2 + 0.42, z), q, new THREE.Vector3(l, 0.85, 0.09));
      b.form(new THREE.BoxGeometry(1, 1, 1), m, 0xfaf6ec, deko);
      m.compose(new THREE.Vector3(s * (2.4 + lauf / 2), (BODEN + GALERIE) / 2 + 0.95, z), q, new THREE.Vector3(l, 0.09, 0.17));
      b.form(new THREE.BoxGeometry(1, 1, 1), m, HOLZ, deko);
      b.kollision(s * (2.4 + lauf / 2), (BODEN + GALERIE) / 2 + 0.6, z, l, 1.2, 0.09, q, true);
    }
  }
  b.box(0, GALERIE - 0.3, 33.4, 4.8, 0.3, 2.6, WEISS);
  b.box(0, GALERIE, 32.15, 4.8, 1, 0.1, 0xfaf6ec, moebel); b.box(0, GALERIE + 1, 32.15, 4.9, 0.08, 0.2, HOLZ, deko);

  // Decke mit Oberlicht
  const ox = 3.7, oz0 = 18.5, oz1 = 32;
  b.box(0, FH, (z0 + oz0) / 2, x1 - x0, 0.2, oz0 - z0, DECKE); b.box(0, FH, (oz1 + z1) / 2, x1 - x0, 0.2, z1 - oz1, DECKE);
  for (const s of [-1, 1]) { b.box((s * (x1 + ox)) / 2, FH, (oz0 + oz1) / 2, x1 - ox, 0.2, oz1 - oz0, DECKE); b.box(s * ox, FH, (oz0 + oz1) / 2, 0.1, 1.2, oz1 - oz0, WEISS); }
  b.box(0, FH + 1.2, (oz0 + oz1) / 2, 2 * ox, 0.05, oz1 - oz0, 0xffffff, { art: 'fenster' });
  for (let z = oz0; z <= oz1; z += 1.93) b.box(0, FH + 0.9, z, 2 * ox, 0.14, 0.1, 0xdfe4e5, deko);
  b.box(0, FH + 0.9, (oz0 + oz1) / 2, 0.1, 0.14, oz1 - oz0, 0xdfe4e5, deko);
}

function uhr(b: Bauer, x: number, y: number, z: number) {
  b.form(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 24).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y, z), 0x3d5a70, deko);
  b.form(new THREE.CylinderGeometry(0.37, 0.37, 0.09, 24).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y, z), 0xfffdf6, deko);
  for (const s of [-1, 1]) { b.box(x, y, z + s * 0.06, 0.035, 0.27, 0.02, 0x222222, deko); b.box(x + s * 0.09, y - 0.02, z + s * 0.06, 0.18, 0.035, 0.02, 0x222222, deko); }
}

/** Bunte ausgeschnittene Formen unter dem Oberlicht, wie im echten Atrium. */
function formenAmHimmel(b: Bauer) {
  const S = (p: [number, number][]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  const pacman = new THREE.Shape(); pacman.absarc(0, 0, 0.7, 0.55, Math.PI * 2 - 0.55, false); pacman.lineTo(0, 0);
  const herz = new THREE.Shape(); herz.moveTo(0, -0.7); herz.bezierCurveTo(-1.1, 0.1, -0.7, 0.95, 0, 0.35); herz.bezierCurveTo(0.7, 0.95, 1.1, 0.1, 0, -0.7);
  const stern = S(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.34 : 0.8, w = (i / 10) * Math.PI * 2 + Math.PI / 2; return [Math.cos(w) * r, Math.sin(w) * r]; }));
  const blitz = S([[-0.1, 0.85], [0.42, 0.85], [0.14, 0.18], [0.5, 0.18], [-0.28, -0.9], [-0.06, -0.12], [-0.42, -0.12]]);
  const tasten = S([[-0.75, 0.4], [0.75, 0.4], [0.75, -0.45], [0.55, -0.45], [0.55, 0], [0.45, 0], [0.45, -0.45], [0.1, -0.45], [0.1, 0], [0, 0], [0, -0.45], [-0.35, -0.45], [-0.35, 0], [-0.45, 0], [-0.45, -0.45], [-0.75, -0.45]]);
  const fisch = new THREE.Shape(); fisch.moveTo(-0.45, 0); fisch.quadraticCurveTo(0.1, 0.75, 0.85, 0); fisch.quadraticCurveTo(0.1, -0.75, -0.45, 0); fisch.lineTo(-0.9, 0.4); fisch.lineTo(-0.9, -0.4);
  const rautenF = S([[0, 0.85], [0.7, 0], [0, -0.85], [-0.7, 0]]);
  const kolben = S([[-0.16, 0.8], [0.16, 0.8], [0.16, 0.2], [0.62, -0.7], [-0.62, -0.7], [-0.16, 0.2]]);
  const liste: [THREE.Shape, number, number, number, number, number][] = [
    [pacman, 0xf6c92f, -1.2, 8.7, 21, 0.4], [herz, 0xe04a62, 4.6, 7.9, 24, -0.6], [stern, 0x3f77b5, -4.8, 8.3, 25, 0.9], [blitz, 0xe0633c, 2.2, 9.1, 19.5, -0.2],
    [tasten, 0x2f9c95, 1.4, 8.1, 28.5, 0.3], [fisch, 0x6a57a8, -3.2, 7.6, 29.5, -0.8], [rautenF, 0xf4a9b8, 5.6, 8.8, 18, 0.7], [kolben, 0x4fa35f, -5.8, 8.9, 19, -0.4], [stern, 0xf08a3c, 5.2, 8.6, 30, 0.2], [fisch, 0xe04a62, 0.2, 7.4, 25, 1.2],
  ];
  for (const [s, farbe, x, y, z, d] of liste) {
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 10 });
    b.form(g, new THREE.Matrix4().makeRotationY(d).setPosition(x, y, z), farbe, deko);
    b.box(x, y + 0.5, z, 0.012, 10.6 - y - 0.5, 0.012, 0xb8b8b4, deko);
  }
}

export function christbaum(b: Bauer, x: number, y: number, z: number, g: number) {
  b.zylinder(x, y, z, 0.2 * g, 0.24 * g, 0.7 * g, 0x7a5236, { kollision: true });
  for (let i = 0; i < 5; i++) b.zylinder(x, y + (0.6 + i * 0.82) * g, z, 0.12 * g, (1.75 - i * 0.31) * g, 1.25 * g, i % 2 ? 0x2f7a4c : 0x37885a, { seiten: 12 });
  const kf = [0xe0483b, 0xf6c92f, 0x4f9fe0, 0xf6efe0, 0xe07ab0];
  for (let i = 0; i < 34; i++) {
    const t = i / 34, w = i * 2.4, r = (1.6 - t * 1.4) * g;
    b.kugel(x + Math.cos(w) * r, y + (0.85 + t * 3.8) * g, z + Math.sin(w) * r, 0.1 * g, kf[i % 5], { art: 'leucht', kollision: false });
  }
  const stern = new THREE.OctahedronGeometry(0.28 * g, 0);
  b.form(stern, new THREE.Matrix4().makeTranslation(x, y + 5.3 * g, z), 0xffe07a, licht);
}

function pinnwand(): THREE.Mesh {
  return bildflaeche(3.4, 1.7, (g, w, h) => {
    g.fillStyle = '#c99c62'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8b5e34'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
    const z: [string, string, number, number, number, number][] = [['Schulgarten', 'sucht Hände!', 0.05, 0.1, 0.25, 0.38], ['Lesekreis', 'Dienstag', 0.36, 0.08, 0.2, 0.34], ['Schmelzlauf', '1 Runde, 1 Ziel', 0.62, 0.12, 0.32, 0.36], ['Schachklub', 'Zug um Zug', 0.08, 0.55, 0.24, 0.34], ['Band gesucht:', 'Bass & Drums', 0.4, 0.5, 0.25, 0.4], ['Fundbüro', 'fragt Lina', 0.7, 0.56, 0.23, 0.34]];
    z.forEach(([a, c, x, y, b, hh], i) => {
      g.save(); g.translate((x + b / 2) * w, (y + hh / 2) * h); g.rotate(((i % 3) - 1) * 0.045);
      g.fillStyle = ['#fff8e4', '#d7ecf7', '#ffe08a', '#f9d3da', '#dff0d2', '#ffffff'][i]; g.fillRect((-b * w) / 2, (-hh * h) / 2, b * w, hh * h);
      g.fillStyle = '#17324a'; g.textAlign = 'center'; g.font = `700 ${h * 0.085}px ${SCHRIFT}`; g.fillText(a, 0, -h * 0.02, b * w * 0.9);
      g.font = `500 ${h * 0.065}px ${SCHRIFT}`; g.fillText(c, 0, h * 0.08, b * w * 0.9);
      g.fillStyle = '#d4483b'; g.beginPath(); g.arc(0, (-hh * h) / 2 + 14, 8, 0, 7); g.fill(); g.restore();
    });
  });
}

// ---------- Galerie im ersten Stock ----------
function galerie(b: Bauer, haenge: Haenge) {
  const { x0, x1, z0, z1 } = ATRIUM;
  const g = 8.5, gz0 = 11.5, gz1 = 34.6, mz = (gz0 + gz1) / 2;
  const plakate: [string, string, string][] = [
    ['um 1309', '„Smeltz“', 'Der Name taucht zum ersten Mal auf.'],
    ['bis 1683', 'Das Schmelzhaus', 'Hier wurde Erz geschmolzen: Daher der Name.'],
    ['1848', 'Märzgefallene', '35 Tote der Revolution werden hier begraben.'],
    ['bis 1918', 'Exerzierplatz', 'Soldaten üben, der Kaiser schaut zu.'],
    ['1920', 'Kleingärten', 'Nach dem Krieg wächst hier Gemüse gegen den Hunger.'],
    ['ab 1910', 'Nibelungenviertel', 'Straßen heißen nach Figuren einer Sage.'],
    ['1958', 'Stadthalle', 'Roland Rainers Halle, auf altem Friedhofsgrund.'],
    ['seit 1972/73', 'Unsere Schule', 'Das Gymnasium zieht auf die Schmelz.'],
  ];
  for (const y of [GALERIE, 8]) {
    const fest = y === GALERIE, d = 0.4, o: BauOpt = { kollision: fest };
    b.box(0, y - d, (z0 + gz0) / 2, x1 - x0, d, gz0 - z0, 0xe9dcc2, o);
    b.box(0, y - d, (gz1 + z1) / 2, x1 - x0, d, z1 - gz1, 0xe9dcc2, o);
    for (const s of [-1, 1]) b.box((s * (g + x1)) / 2, y - d, mz, x1 - g, d, gz1 - gz0, 0xe9dcc2, o);
    const br = (x: number, z: number, lx: number, lz: number) => {
      b.box(x, y - d - 0.02, z, lx, 1 + d, lz, 0xfaf6ec, { kollision: false, verlauf: false });
      if (fest) b.kollision(x, y + 0.6, z, lx, 1.2, lz, undefined, true);
      b.box(x, y + 1, z, lx + 0.12, 0.09, lz + 0.12, HOLZ, deko);
    };
    br(0, gz0, 2 * g, 0.12);
    if (fest) { br(-(g + 2.4) / 2, gz1, g - 2.4, 0.12); br((g + 2.4) / 2, gz1, g - 2.4, 0.12); } else br(0, gz1, 2 * g, 0.12);
    br(-g, mz, 0.12, gz1 - gz0); br(g, mz, 0.12, gz1 - gz0);
    for (const s of [-1, 1]) {
      b.box(s * (x1 - 0.02), y, mz, 0.05, 0.95, z1 - z0, SOCKEL, { kollision: false, verlauf: false });
      for (const z of [12, 34]) { b.box(s * (x1 - 0.05), y, z, 0.08, 2.1, 1.0, GELB, deko); }
      for (const z of [13, 19, 25, 31]) b.box(s * 9.7, y + 2.52, z, 0.3, 0.04, 1.4, 0xfffdf4, licht);
    }
  }
  plakate.forEach(([jahr, titel, text], i) => {
    const s = i < 4 ? -1 : 1, z = i < 4 ? 15.5 + i * 4.4 : 28.7 - (i - 4) * 4.4;
    const farbe = ['#2f9c95', '#e0633c', '#d94f70', '#3f77b5', '#4c8a4a', '#8a5bb0', '#c98a10', '#17324a'][i];
    haenge(bildflaeche(1.5, 1.9, (c, w, h) => {
      c.fillStyle = '#fdf8ee'; c.fillRect(0, 0, w, h); c.fillStyle = farbe; c.fillRect(0, 0, w, h * 0.5);
      c.fillStyle = 'rgba(255,255,255,.2)';
      for (let k = 0; k < 7; k++) { c.save(); c.translate(w * (0.1 + ((k * 37) % 90) / 100), h * (0.08 + ((k * 23) % 36) / 100)); c.rotate(Math.PI / 4); c.fillRect(-18, -18, 36, 36); c.restore(); }
      c.fillStyle = '#fff'; c.textAlign = 'left'; let gr = 88; do { c.font = `800 ${gr}px ${SCHRIFT}`; gr -= 4; } while (c.measureText(jahr).width > w * 0.86); c.fillText(jahr, w * 0.07, h * 0.42);
      c.fillStyle = '#17324a'; c.font = `700 40px ${SCHRIFT}`; c.fillText(titel, w * 0.07, h * 0.62, w * 0.86);
      c.font = `400 28px ${SCHRIFT}`; let zeile = '', y = h * 0.71;
      for (const wort of text.split(' ')) { if (c.measureText(zeile + wort).width > w * 0.84) { c.fillText(zeile, w * 0.07, y); y += 36; zeile = ''; } zeile += wort + ' '; }
      c.fillText(zeile, w * 0.07, y);
    }), s * (x1 - 0.06), GALERIE + 1.65, z, -s * Math.PI / 2);
  });
  haenge(schild(['Galerie: Geschichte der Schmelz'], 5, 0.55, '#17324a'), 0, GALERIE + 2.55, z0 + 0.04);
  // Stützen
  for (const [x, z, f] of [[-g, gz0, WEISS], [g, gz0, WEISS], [-g, 23, ORANGE], [g, 23, WEISS], [-g, gz1, WEISS], [g, gz1, ORANGE]]) b.box(x, GRUBE, z, 0.42, 8 - GRUBE, 0.42, f);
  // verglaste Regiebox über dem Durchgang
  b.box(0, 7.55, gz0 + 0.9, 7, 0.08, 1.9, WEISS, deko);
  for (let i = 0; i < 3; i++) b.box(-6 + i * 6, GALERIE + 0.42, 9.45, 1.5, 0.08, 0.45, ERLE, deko);
}

// ---------- Bibliothek ----------
function bibliothek(b: Bauer, haenge: Haenge) {
  const x0 = 11.3, x1 = 21.4, z0 = 10, z1 = 22.5;
  raum(b, x0, x1, z0, z1, PARKETT, 0xf7f0df, 1);
  const r = pseudoZufall(9);
  const buch = [0xc8433a, 0x3f77b5, 0xe8b23a, 0x3f8f6a, 0x7a4f9a, 0xe8e0cc, 0x2f3b4a, 0xe07a3c, 0x2f9c95];
  const regal = (x: number, z: number, l: number, laengs: 'x' | 'z', beidseitig: boolean, h = 2.05) => {
    const t = beidseitig ? 0.62 : 0.34;
    if (laengs === 'x') b.box(x, BODEN, z, l, h, beidseitig ? 0.06 : 0.04, 0xb98448, deko); else b.box(x, BODEN, z, beidseitig ? 0.06 : 0.04, h, l, 0xb98448, deko);
    b.kollision(x, BODEN + h / 2, z, laengs === 'x' ? l : t, h, laengs === 'x' ? t : l, undefined, true);
    for (const e of [-1, 1]) if (laengs === 'x') b.box(x + (e * l) / 2, BODEN, z, 0.05, h, t, ERLE, deko); else b.box(x, BODEN, z + (e * l) / 2, t, h, 0.05, ERLE, deko);
    for (let f = 0; f <= 5; f++) {
      const y = BODEN + 0.06 + (f * (h - 0.1)) / 5;
      if (laengs === 'x') b.box(x, y, z, l, 0.035, t, ERLE, deko); else b.box(x, y, z, t, 0.035, l, ERLE, deko);
      if (f === 5) break;
      for (const s of beidseitig ? [-1, 1] : [0]) {
        for (let p = -l / 2 + 0.08; p < l / 2 - 0.1;) {
          const br = 0.05 + r() * 0.05, hh = 0.2 + r() * 0.12;
          if (r() > 0.1) {
            const c = buch[Math.floor(r() * buch.length)];
            const q = s * 0.15;
            if (laengs === 'x') b.box(x + p + br / 2, y + 0.035, z + q, br - 0.008, hh, 0.22, c, { kollision: false, verlauf: false }); else b.box(x + q, y + 0.035, z + p + br / 2, 0.22, hh, br - 0.008, c, { kollision: false, verlauf: false });
          }
          p += br;
        }
      }
    }
  };
  regal(16.2, z0 + 0.2, 9.4, 'x', false, 2.5);
  for (const x of [15.2, 18.4]) regal(x, 13.3, 2.9, 'z', true);
  regal(x0 + 0.2, 20.2, 4, 'z', false, 2.5);
  // Konferenztisch
  tisch(b, 17.3, BODEN, 18.6, 3.6, 1.4, 0xb9c6cf);
  for (let i = 0; i < 4; i++) { stuhl(b, 16 + i * 0.87, BODEN, 17.6, Math.PI, 0x3f77b5); stuhl(b, 16 + i * 0.87, BODEN, 19.6, 0, 0x3f77b5); }
  for (let i = 0; i < 4; i++) b.box(16.1 + i * 0.8, BODEN + 0.79, 18.45 + (i % 2) * 0.35, 0.3, 0.04, 0.22, buch[i], { ...deko, drehung: i });
  // Sofa und Sitzsäcke
  b.box(13.6, BODEN, 21.7, 2.2, 0.42, 0.9, 0x2f9c95, moebel); b.box(13.6, BODEN + 0.42, 22.1, 2.2, 0.5, 0.25, 0x2a8a84, deko);
  for (const s of [-1, 1]) b.box(13.6 + s * 1.1, BODEN, 21.7, 0.22, 0.65, 0.9, 0x2a8a84, deko);
  for (const [x, z, f] of [[20.2, 21.2, 0xe0633c], [18.9, 21.7, 0xf0b63a], [20.4, 15.2, 0xd94f70]]) { b.kugel(x, BODEN + 0.3, z, 0.5, f, { sy: 0.7, fein: 2 }); b.kollision(x, BODEN + 0.3, z, 0.8, 0.6, 0.8, undefined, true); }
  pflanze(b, 20.8, BODEN, 10.9, 1.3); pflanze(b, 12, BODEN, 17.8, 1.1);
  haenge(schild(['Lesen Schmökern Nachschlagen', 'Lernen · Arbeiten'], 3.8, 0.75, '#2f9c95'), 16.4, BODEN + 2.95, z1 - 0.03, Math.PI);
}

// ---------- Klassenzimmer ----------
function klassenzimmer(b: Bauer, haenge: Haenge) {
  const x0 = 11.3, x1 = 21.4, z0 = 24, z1 = 36.5;
  raum(b, x0, x1, z0, z1, 0xb9c8d2, 0xf8f3e6, 1);
  tafel(b, haenge, 16.4, z1 - 0.03, Math.PI, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.13}px ${SCHRIFT}`; g.fillText('Zinseszins', w * 0.05, h * 0.2); g.font = `500 ${h * 0.15}px ${SCHRIFT}`; g.fillText('K = K₀ · (1 + p/100)ⁿ', w * 0.05, h * 0.45);
    g.strokeStyle = '#ffe08a'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.62, h * 0.15); g.lineTo(w * 0.62, h * 0.85); g.lineTo(w * 0.95, h * 0.85); g.stroke();
    g.strokeStyle = '#f59a8a'; g.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30; g.lineTo(w * (0.62 + t * 0.32), h * (0.8 - 0.6 * (Math.exp(2.4 * t) - 1) / (Math.exp(2.4) - 1))); } g.stroke();
  });
  tisch(b, 14, BODEN, 34.6, 1.9, 0.8, 0xfaf6ec); stuhl(b, 14, BODEN, 35.4, 0, 0x3f77b5);
  // Globus
  b.zylinder(13.4, BODEN + 0.79, 34.6, 0.03, 0.1, 0.12, 0x5a3a2a); b.kugel(13.4, BODEN + 1.08, 34.6, 0.2, 0x4f9fd0, { fein: 2 }); b.kugel(13.46, BODEN + 1.13, 34.5, 0.14, 0x69b36a, { fein: 0 });
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
    const x = 13.6 + k * 2.7, z = 26 + i * 2.2;
    tisch(b, x, BODEN, z, 1.5, 0.6, ERLE);
    for (const s of [-0.36, 0.36]) { stuhl(b, x + s, BODEN, z - 0.62, Math.PI, STUHL); if ((i + k) % 2) b.box(x + s, BODEN + 0.79, z, 0.26, 0.02, 0.34, 0xffffff, { ...deko, drehung: s }); }
  }
  haenge(bildflaeche(2.6, 1.6, (g, w, h) => {
    g.fillStyle = '#cfe6f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#17324a'; g.font = `700 34px ${SCHRIFT}`; g.fillText('Nord, Ost, Süd, West: Wo liegt was?', 24, 48, w - 48);
    g.translate(w / 2, h * 0.58); for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.fillStyle = i % 2 ? '#8fb3c6' : i ? '#3f77b5' : '#d4483b'; const l = i % 2 ? 75 : 130; g.beginPath(); g.moveTo(0, -l); g.lineTo(22, 0); g.lineTo(-22, 0); g.fill(); g.restore(); }
    g.fillStyle = '#17324a'; g.font = `800 34px ${SCHRIFT}`; g.textAlign = 'center'; g.fillText('N', 0, -138); g.fillText('S', 0, 164); g.fillText('O', 160, 12); g.fillText('W', -160, 12);
  }), x0 + 0.04, BODEN + 1.9, 26.4, Math.PI / 2);
  pflanze(b, 20.8, BODEN, 35.8);
}

function tafel(b: Bauer, haenge: Haenge, x: number, z: number, d: number, inhalt: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const s = Math.cos(d);
  b.box(x, BODEN + 0.85, z, 4.7, 1.6, 0.08, 0xb98448, deko);
  b.box(x, BODEN + 0.82, z + s * 0.1, 4.7, 0.05, 0.16, 0xdfe4e5, deko);
  haenge(bildflaeche(4.5, 1.42, (g, w, h) => { g.fillStyle = '#2c6b52'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) g.fillRect(i * 120 - 40, 0, 60, h); g.save(); inhalt(g, w, h); g.restore(); }), x, BODEN + 1.65, z + s * 0.06, d);
}

// ---------- Labor ----------
function labor(b: Bauer, haenge: Haenge) {
  const x0 = -21.4, x1 = -11.3, z0 = 10, z1 = 22.5;
  raum(b, x0, x1, z0, z1, 0xa9b4b8, 0xf4f1ea, -1);
  tafel(b, haenge, -16.4, z0 + 0.03, 0, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.15}px ${SCHRIFT}`; g.fillText('6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂', w * 0.05, h * 0.3); g.font = `500 ${h * 0.12}px ${SCHRIFT}`; g.fillStyle = '#ffe08a'; g.fillText('Fotosynthese: Licht wird zu Zucker', w * 0.05, h * 0.58);
  });
  const glas = [0x7fd6cf, 0xf08a9a, 0xf6d35a, 0x9fd070, 0xb59ae0];
  for (let i = 0; i < 3; i++) {
    const z = 14.3 + i * 2.7;
    b.box(-16.4, BODEN + 0.82, z, 6.2, 0.07, 0.85, 0xfaf8f2, deko); b.kollision(-16.4, BODEN + 0.45, z, 6.2, 0.9, 0.85, undefined, true);
    for (const x of [-19.3, -16.4, -13.5]) for (const s of [-0.35, 0.35]) b.box(x, BODEN, z + s, 0.06, 0.82, 0.06, 0xc23b44, deko);
    b.box(-16.4, BODEN + 0.89, z, 0.06, 0.32, 0.06, 0xc4cacc, deko); b.box(-16.4, BODEN + 1.18, z + 0.1, 0.05, 0.05, 0.26, 0xc4cacc, deko);
    for (let k = 0; k < 4; k++) stuhl(b, -18.6 + k * 1.47, BODEN, z + 0.8, 0, STUHL);
    for (let k = 0; k < 4; k++) {
      const x = -18.9 + k * 1.55 + (i % 2) * 0.3, c = glas[(i * 2 + k) % 5];
      if ((k + i) % 3 === 0) { // Mikroskop
        b.box(x, BODEN + 0.89, z, 0.2, 0.04, 0.26, 0x2f3b4a, deko); b.box(x, BODEN + 0.92, z + 0.09, 0.06, 0.3, 0.06, 0x2f3b4a, deko); b.zylinder(x, BODEN + 1.02, z, 0.035, 0.035, 0.26, 0xf4f1ea, { kippX: 0.45, seiten: 8 });
      } else { b.zylinder(x, BODEN + 0.89, z, 0.03, 0.12, 0.2, c, { seiten: 12 }); b.zylinder(x, BODEN + 1.08, z, 0.03, 0.03, 0.1, 0xe8f3f5, { seiten: 8 }); b.zylinder(x + 0.35, BODEN + 0.89, z + 0.1, 0.06, 0.06, 0.18, glas[(k + 3) % 5], { seiten: 10 }); }
    }
  }
  // Schrank mit Gläsern und Feuerlöscher
  b.box(-12.1, BODEN, 21.9, 1.4, 2.2, 0.5, 0xd9ab6a, moebel);
  for (let y = 0; y < 4; y++) for (let k = 0; k < 4; k++) b.zylinder(-12.6 + k * 0.33, BODEN + 0.25 + y * 0.5, 21.6, 0.07, 0.07, 0.22, glas[(y + k) % 5], { seiten: 8 });
  b.zylinder(-20.9, BODEN + 0.4, 10.4, 0.1, 0.1, 0.5, 0xd4483b);
  // Skelett-Modell, freundlich vereinfacht
  const kx = -20.4, kz = 21.6, kn = 0xf6efdc;
  b.zylinder(kx, BODEN, kz, 0.28, 0.32, 0.08, 0x3a3f48, { kollision: true }); b.box(kx, BODEN, kz + 0.1, 0.04, 1.75, 0.04, 0x8a9297, deko);
  b.kugel(kx, BODEN + 1.72, kz, 0.14, kn, { fein: 2 }); b.kugel(kx, BODEN + 1.62, kz - 0.05, 0.09, kn);
  for (const s of [-1, 1]) { b.kugel(kx + s * 0.05, BODEN + 1.73, kz - 0.12, 0.035, 0x2a2f42); b.box(kx + s * 0.1, BODEN + 0.12, kz, 0.05, 0.75, 0.05, kn, deko); b.box(kx + s * 0.27, BODEN + 0.8, kz, 0.045, 0.62, 0.045, kn, { ...deko, kippZ: s * 0.12 }); }
  for (let i = 0; i < 5; i++) b.form(new THREE.TorusGeometry(0.17 - i * 0.012, 0.018, 5, 14), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(kx, BODEN + 1.42 - i * 0.08, kz), kn, deko);
  b.box(kx, BODEN + 0.86, kz, 0.32, 0.12, 0.14, kn, deko); b.box(kx, BODEN + 0.9, kz, 0.05, 0.65, 0.05, kn, deko);
  haenge(periodensystem(), -11.34, BODEN + 1.95, 19.6, -Math.PI / 2);
}

function periodensystem(): THREE.Mesh {
  // 1 bis 36, Position (Spalte, Zeile) aus den Gruppen des Periodensystems
  const s = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' ');
  return bildflaeche(3.4, 1.7, (g, w, h) => {
    g.fillStyle = '#fdf8ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#17324a'; g.font = `700 40px ${SCHRIFT}`; g.fillText('Periodensystem: die ersten 36 Elemente', 30, 58);
    const c = (w - 60) / 18, r = (h - 110) / 4;
    s.forEach((e, i) => {
      const n = i + 1;
      const [sp, z] = n === 1 ? [0, 0] : n === 2 ? [17, 0] : n <= 4 ? [n - 3, 1] : n <= 10 ? [n + 7, 1] : n <= 12 ? [n - 11, 2] : n <= 18 ? [n - 1, 2] : [n - 19, 3];
      g.fillStyle = sp === 17 ? '#b59ae0' : sp < 2 ? '#f59a7a' : sp < 12 ? '#f6d35a' : '#7fcfc6'; g.fillRect(30 + sp * c + 2, 80 + z * r + 2, c - 4, r - 4);
      g.fillStyle = '#17324a'; g.font = `700 ${c * 0.42}px ${SCHRIFT}`; g.textAlign = 'center'; g.fillText(e, 30 + (sp + 0.5) * c, 80 + (z + 0.68) * r); g.font = `500 ${c * 0.24}px ${SCHRIFT}`; g.fillText(String(n), 30 + (sp + 0.5) * c, 80 + (z + 0.3) * r); g.textAlign = 'left';
    });
  });
}

// ---------- Musiksaal ----------
function musiksaal(b: Bauer, haenge: Haenge) {
  const x0 = -21.4, x1 = -11.3, z0 = 24, z1 = 36.5;
  raum(b, x0, x1, z0, z1, 0x8fa0a6, 0xf7efe4, -1);
  // Podest
  b.box(-17.2, BODEN, 34.4, 8, 0.15, 4, 0xc48a4e);
  const y = BODEN + 0.15;
  // Flügel
  const p = new THREE.Shape(); p.moveTo(-0.75, -0.9); p.lineTo(0.75, -0.9); p.lineTo(0.75, 0.15); p.bezierCurveTo(0.75, 0.8, 0.15, 0.6, 0, 1.15); p.bezierCurveTo(-0.15, 1.45, -0.75, 1.4, -0.75, 0.9); p.closePath();
  const korpus = new THREE.ExtrudeGeometry(p, { depth: 0.32, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2);
  b.form(korpus, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(-15.2, y + 0.62, 34.4), 0x22252c, deko);
  const deckel = new THREE.ExtrudeGeometry(p, { depth: 0.03, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2);
  b.form(deckel, new THREE.Matrix4().makeRotationY(Math.PI).multiply(new THREE.Matrix4().makeTranslation(-0.75, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(0.62)).multiply(new THREE.Matrix4().makeTranslation(0.75, 0, 0)).setPosition(-15.1, y + 1.35, 34.4), 0x2f333d, deko);
  b.box(-15.2, y + 0.68, 33.35, 1.4, 0.06, 0.26, 0xfffdf6, deko);
  for (let i = 0; i < 14; i++) if (![2, 6, 9, 13].includes(i)) b.box(-15.82 + i * 0.1, y + 0.73, 33.4, 0.05, 0.03, 0.15, 0x1a1a1e, deko);
  for (const [dx, dz] of [[-0.6, -0.7], [0.6, -0.7], [0.1, 0.9]]) b.zylinder(-15.2 + dx, y, 34.4 + dz, 0.05, 0.04, 0.64, 0x22252c);
  b.kollision(-15.2, y + 0.5, 34.4, 1.6, 1, 2.3, undefined, true);
  b.box(-15.2, y + 0.42, 32.75, 0.7, 0.09, 0.35, 0x2f333d, deko);
  // Schlagzeug
  const dx = -19.2, dz = 35;
  b.form(new THREE.CylinderGeometry(0.33, 0.33, 0.42, 18).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(dx, y + 0.34, dz), 0xc23b44, deko);
  b.form(new THREE.CylinderGeometry(0.3, 0.3, 0.44, 18).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(dx, y + 0.34, dz), 0xfaf6ec, deko);
  for (const [ex, ez, r, h] of [[-0.45, 0.2, 0.2, 0.5], [0.5, 0.25, 0.25, 0.3], [-0.2, 0.05, 0.16, 0.72], [0.2, 0.05, 0.17, 0.72]]) { b.zylinder(dx + ex, y + h, dz + ez, r, r, 0.22, 0xc23b44, { seiten: 16 }); b.zylinder(dx + ex, y + h + 0.22, dz + ez, r * 0.95, r * 0.95, 0.01, 0xfaf6ec, { seiten: 16 }); }
  for (const [ex, ez, h] of [[-0.75, -0.05, 1.15], [0.8, 0, 1.25]]) { b.zylinder(dx + ex, y, dz + ez, 0.015, 0.02, h, 0xb8bec2, { seiten: 6 }); b.zylinder(dx + ex, y + h, dz + ez, 0.03, 0.28, 0.04, 0xf0c64a, { seiten: 18, kippX: 0.15 }); }
  b.kollision(dx, y + 0.5, dz, 1.7, 1, 1.1, undefined, true);
  // Congas, Gitarre
  for (const [x, f] of [[-12.4, 0x7a3a24], [-12.9, 0x9a4a2c]]) b.zylinder(x, y, 33.6 + (x + 12.9), 0.2, 0.14, 0.8, f, { kollision: true, seiten: 14 });
  b.kugel(-17.3, y + 0.35, 36.1, 0.24, 0xd98a3c, { sz: 0.35, fein: 2 }); b.kugel(-17.3, y + 0.62, 36.1, 0.17, 0xd98a3c, { sz: 0.4, fein: 2 }); b.box(-17.3, y + 0.7, 36.1, 0.06, 0.65, 0.05, 0x5a3a2a, deko);
  // Sesselreihen
  for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) { const x = -20 + k * 1.45 + (i % 2) * 0.3; if (x < -12.4) stuhl(b, x, BODEN, 25.6 + i * 1.5, Math.PI, STUHL); }
  // Plakatreihe
  const namen: [string, string, string][] = [['KLANG', 'der Schmelz', '#e0633c'], ['MOZART', 'Salzburg 1756 – Wien 1791', '#3f77b5'], ['JAZZ', 'im Atrium', '#f0b63a'], ['BEAT', '4/4', '#d94f70'], ['OPERA', 'night', '#8a5bb0'], ['CHOR', 'alle Stimmen', '#2f9c95']];
  namen.forEach(([a, c, f], i) => haenge(bildflaeche(1.3, 0.95, (g, w, h) => { g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#fffaf0'; g.textAlign = 'center'; let gr = 100; do { g.font = `800 ${gr}px ${SCHRIFT}`; gr -= 4; } while (g.measureText(a).width > w * 0.86); g.fillText(a, w / 2, h * 0.55); g.font = `500 26px ${SCHRIFT}`; g.fillText(c, w / 2, h * 0.8, w * 0.9); }), -20.4 + i * 1.6, BODEN + 2.9, z1 - 0.03, Math.PI));
}

// ---------- Nordgang und Verbindung zum Turnsaal ----------
function nordgang(b: Bauer, haenge: Haenge) {
  const z0 = 37.3, z1 = 43.7, X = 21;
  b.box(0, 0, (z0 + z1) / 2, 2 * X, BODEN, z1 - z0, 0xdfc9a4, { verlauf: false });
  for (let x = -19; x <= 19; x += 2.4) raute(b, x, BODEN, 40.5, 0.8, 0x5f93c4);
  b.box(0, BODEN + RH, (z0 + z1) / 2, 2 * X, 0.15, z1 - z0, DECKE);
  for (const s of [-1, 1]) {
    wand(b, 'z', s * (X + 0.1), z0, z1, BODEN, RH, 0.2, WEISS, [], SOCKEL);
    b.box((s * (X + 11.3)) / 2, BODEN, z0 - 0.05, X - 11.3, RH, 0.1, WEISS);
    b.box(s * (X - 0.05), BODEN + 1, 40.5, 0.05, 1.9, 3.4, 0xffffff, { kollision: false, art: 'fenster' });
    b.box(s * (X - 0.08), BODEN + 1, 40.5, 0.06, 1.9, 0.08, 0xfaf8f2, deko); b.box(s * (X - 0.08), BODEN + 0.95, 40.5, 0.1, 0.08, 3.5, 0xfaf8f2, deko);
  }
  wand(b, 'x', z1 + 0.1, -X, X, BODEN, RH, 0.2, WEISS, [[0, 2.7, 2.7]], SOCKEL);
  // Spinde
  const f = [0x3f77b5, 0xe0633c, 0x2f9c95, 0xf0b63a, 0xd94f70, 0x8a5bb0];
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) {
    const x = s * (3.2 + i * 0.52);
    b.box(x, BODEN, z1 - 0.25, 0.5, 1.85, 0.45, f[Math.floor(i / 4 + (s > 0 ? 0 : 3)) % 6], { kollision: false });
    b.box(x + 0.16, BODEN + 1, z1 - 0.49, 0.03, 0.14, 0.03, 0xfaf8f2, deko);
    for (let k = 0; k < 3; k++) b.box(x, BODEN + 1.5 + k * 0.08, z1 - 0.485, 0.24, 0.02, 0.01, 0x1d2a36, deko);
  }
  for (const s of [-1, 1]) b.kollision(s * 7.1, BODEN + 0.9, z1 - 0.25, 8.4, 1.85, 0.45, undefined, true);
  for (const x of [-19, -13.5, 13.5, 19]) { b.box(x, BODEN + 0.4, z1 - 0.4, 1.8, 0.07, 0.45, ERLE, moebel); for (const s of [-0.7, 0.7]) b.box(x + s, BODEN, z1 - 0.4, 0.07, 0.4, 0.4, 0x4a4f55, deko); }
  for (let x = -18; x <= 18; x += 4.5) b.box(x, BODEN + RH - 0.05, 40.5, 2, 0.05, 0.35, 0xfffdf4, licht);
  haenge(schild(['↑ Turnsaal'], 2.4, 0.45, '#c98a10'), 0, BODEN + 3.1, z1 - 0.03, Math.PI);
  pflanze(b, 20.4, BODEN, 38, 1.3); pflanze(b, -20.4, BODEN, 38, 1.3);
  // Schülerarbeiten: abstrakte Rautenbilder
  for (let i = 0; i < 6; i++) haenge(bildflaeche(1.4, 1.1, (g, w, h) => {
    const r = pseudoZufall(40 + i), p = ['#e0633c', '#3f77b5', '#f0b63a', '#2f9c95', '#d94f70', '#fdf8ee', '#17324a'];
    g.fillStyle = p[i]; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 16; k++) { g.save(); g.translate(r() * w, r() * h); g.rotate(Math.PI / 4 + (i % 2) * r()); g.fillStyle = p[Math.floor(r() * 7)]; const q = 30 + r() * 90; if (i === 4) { g.beginPath(); g.arc(0, 0, q / 2, 0, 7); g.fill(); } else g.fillRect(-q / 2, -q / 2, q, i === 2 ? q / 4 : q); g.restore(); }
    g.strokeStyle = '#fff'; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
  }), [-19, -16, -13, 13, 16, 19][i], BODEN + 1.9, z0 + 0.04, 0);

  // Verbindungsgang mit Glas an beiden Seiten
  b.box(0, 0, 50.5, 2.9, BODEN, 13.6, 0xdfc9a4, { verlauf: false });
  for (const s of [-1, 1]) {
    b.box(s * 1.4, BODEN, 50.5, 0.1, 0.9, 13.2, WEISS, { verlauf: false }); b.kollision(s * 1.42, 2, 50.5, 0.1, 4, 13.2);
    for (let z = 44.4; z < 57; z += 2) b.box(s * 1.4, BODEN + 0.9, z, 0.1, 2.5, 0.1, 0xdfe4e5, deko);
  }
  b.box(0, BODEN + 3.3, 50.5, 2.9, 0.12, 13.2, DECKE);
}

// ---------- Turnsaal ----------
export const KORB = new THREE.Vector3(0, BODEN + 3.05, 80.6);
export const FREIWURF_Z = 80.6 - 4.225;

function turnsaal(b: Bauer, haenge: Haenge) {
  const X = 9.7, z0 = 57, z1 = 82.8, H = 6.1, POLSTER = 0x3d5c96;
  b.box(0, 0, (z0 + z1) / 2, 2 * X, BODEN, z1 - z0, 0xf5bd2e, { verlauf: false });
  b.box(0, BODEN + H, (z0 + z1) / 2, 2 * X, 0.2, z1 - z0, 0xcf9450);
  for (let z = z0 + 1.5; z < z1; z += 2.4) b.box(0, BODEN + H - 0.12, z, 2 * X, 0.12, 0.12, 0xb67c3c, deko);
  for (const x of [-5, 0, 5]) for (let z = z0 + 3; z < z1; z += 5) b.box(x, BODEN + H - 0.16, z, 0.3, 0.05, 2.4, 0xfffdf4, licht);
  for (const s of [-1, 1]) {
    wand(b, 'z', s * (X + 0.1), z0, z1, BODEN, H, 0.2, 0xe6cfa6);
    b.box(s * (X - 0.04), BODEN, (z0 + z1) / 2, 0.08, 2.4, z1 - z0, POLSTER, { kollision: false });
    b.box(s * (X - 0.02), BODEN + 4.7, (z0 + z1) / 2, 0.05, 0.9, z1 - z0 - 2, 0xffffff, { kollision: false, art: 'fenster' });
    for (let z = z0 + 1; z < z1; z += 2.4) b.box(s * (X - 0.05), BODEN + 4.65, z, 0.08, 1, 0.1, 0xfaf8f2, deko);
    // Sprossenwände
    for (const z of [63, 65.2, 74, 76.2]) {
      for (const d of [-1, 0, 1]) b.box(s * (X - 0.2), BODEN, z + d, 0.16, 3.3, 0.07, 0xe0a552, deko);
      for (let y = 0.3; y < 3.2; y += 0.26) b.box(s * (X - 0.24), BODEN + y, z, 0.05, 0.05, 2, 0xf0c078, deko);
    }
  }
  wand(b, 'x', z0 - 0.1, -X, X, BODEN, H, 0.2, 0xe6cfa6, [[0, 2.7, 2.7]]);
  for (const s of [-1, 1]) b.box(s * (X + 1.35) / 2, BODEN, z0 + 0.04, X - 1.35, 2.4, 0.08, POLSTER, deko);
  // Linien
  const linie = (x: number, z: number, w: number, t: number, f: number) => b.box(x, BODEN + 0.004, z, w, 0.008, t, f, { kollision: false, verlauf: false });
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
    for (let i = 0; i < 12; i++) { const w = (i / 12) * Math.PI * 2; b.box(Math.cos(w) * 0.18, BODEN + 2.62, kz + Math.sin(w) * 0.18, 0.012, 0.43, 0.012, 0xfffdf6, { kollision: false, verlauf: false }); }
    const l = s > 0 ? z1 - bz : bz - z0;
    for (const x of [-0.5, 0.5]) for (const y of [3.0, 3.75]) b.box(x, BODEN + y, bz + (s * l) / 2, 0.06, 0.06, l, 0xb8bec2, deko);
  }
  // Kästen, Matten, Langbank, Bälle
  b.box(-8, BODEN, 59.2, 1.5, 1.1, 0.8, 0xe0a552, moebel); b.box(-8, BODEN + 1.1, 59.2, 1.5, 0.14, 0.5, 0x8a5a34, deko);
  for (let i = 0; i < 5; i++) b.box(7.8, BODEN + i * 0.13, 59.4, 2, 0.12, 1.4, i % 2 ? 0x3f77b5 : 0x2f9c95, deko); b.kollision(7.8, BODEN + 0.33, 59.4, 2, 0.65, 1.4, undefined, true);
  for (const z of [68.5, 71.5]) { b.box(8.6, BODEN + 0.34, z, 0.35, 0.06, 2.6, 0xe0a552, moebel); for (const d of [-1, 1]) b.box(8.6, BODEN, z + d, 0.3, 0.34, 0.08, 0xc48a4e, deko); }
  for (const [x, z, f] of [[-8.6, 69, 0xe07a3c], [-8.2, 69.7, 0xfaf6ec], [-8.8, 70.2, 0x3f8f6a]]) b.kugel(x, BODEN + 0.13, z, 0.13, f, { fein: 2 });
  // Verglaste Rückwand mit offener Tür in den Schulgarten
  for (let x = -9; x <= 9; x += 2) if (x !== 0 || true) {
    if (Math.abs(x) < 1.2) continue;
    b.box(x + (x > 0 ? 0 : 0), BODEN, z1 + 0.05, 1.9, 3.6, 0.05, 0xcfe8ee, { art: 'glas' });
    b.box(x - 1, BODEN, z1 + 0.05, 0.12, 5.4, 0.16, 0xdfe4e5, deko);
  }
  b.box(9.85, BODEN, z1 + 0.05, 0.3, 5.4, 0.2, 0xdfe4e5); b.box(-9.85, BODEN, z1 + 0.05, 0.3, 5.4, 0.2, 0xdfe4e5);
  b.box(0.98, BODEN, z1 + 0.05, 0.12, 3.6, 0.16, 0xdfe4e5, deko);
  b.box(0, BODEN + 2.7, z1 + 0.05, 1.9, 0.9, 0.05, 0xcfe8ee, { art: 'glas' }); b.box(0, BODEN + 2.62, z1 + 0.05, 2, 0.1, 0.16, 0xdfe4e5, deko);
  b.box(0, BODEN + 3.6, z1 + 0.05, 19.8, 2.4, 0.2, 0xf1ede3);
  for (const y of [1.1]) b.box(-5.5, BODEN + y, z1 + 0.05, 8.9, 0.07, 0.14, 0xdfe4e5, deko), b.box(5.5, BODEN + y, z1 + 0.05, 8.9, 0.07, 0.14, 0xdfe4e5, deko);
  b.in('aussen', 'matt', () => { b.box(0, 0, 83.6, 4, BODEN, 1.2, 0xc9c3b8); b.box(0, 0, 84.4, 4, BODEN / 2, 0.5, 0xc9c3b8); });
  haenge(schild(['Schulgarten →', 'Exit'], 1.8, 0.6, '#3f8f6a'), 0, BODEN + 4.2, z1 - 0.1, Math.PI);
}

