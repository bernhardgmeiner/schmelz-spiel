// Stiegen und Lift nach Bernhards Blaupause: unten je eine gerade Stiege links und rechts vom Lift, darüber je Längsseite eine U-Stiege in den 2. Stock.

import * as THREE from 'three';
import { ABSTURZ, type Bauer, type BauOpt } from './bauer';
import { bruestung } from './innen';
import { BODEN, GALERIE, GRUBE, HAUS_O, LIFT, OG2, RH, STIEGE_O as O, STIEGE_U as U, STUFEN } from './masse';
import { deko, F, licht, rasterleuchte } from './moebel';

const STEIG = (GALERIE - BODEN) / STUFEN;

/** Lauf mit n Stufen: beginnt bei (x, z) auf Höhe y und steigt in Richtung d (0 = nach +z). Betonwangen und Holzhandlauf auf beiden Seiten */
export function lauf(b: Bauer, x: number, y: number, z: number, d: number, n: number, tritt: number, br: number) {
  const h = n * STEIG, L = n * tritt, l = Math.hypot(h, L), w = Math.atan2(h, L), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -w), eins = new THREE.Vector3(1, 1, 1);
  b.versetzt(x, y, z, d, () => {
    for (let i = 0; i < n; i++) {
      b.box(0, i * STEIG - 0.05, (i + 0.5) * tritt - 0.015, br, STEIG + 0.05, tritt + 0.03, F.BLAU, { ...deko, stoff: 'lino' });
      b.box(0, (i + 1) * STEIG - 0.015, i * tritt - 0.01, br - 0.006, 0.02, 0.05, 0x26394d, deko);
    }
    const schraeg = (px: number, dy: number, bx: number, hh: number, f: number, o: BauOpt) => b.form(new THREE.BoxGeometry(bx, hh, l), new THREE.Matrix4().compose(new THREE.Vector3(px, h / 2 + dy, L / 2), q, eins), f, { ...deko, ...o });
    schraeg(0, -0.24, br, 0.2, F.BETON, { stoff: 'beton' });
    b.kollision(0, h / 2 - 0.1 / Math.cos(w) + 0.05, L / 2, br, 0.2, l, q, false);
    for (const k of [-1, 1]) {
      const px = k * (br / 2 + 0.08), p = Math.max(2, Math.round(n / 3));
      schraeg(px, 0.2, 0.16, 1.02, F.BETON, { stoff: 'beton' }); schraeg(px, 1.0, 0.15, 0.09, F.HOLZ, { stoff: 'holz' });
      for (let i = 1; i < p; i++) b.box(px, (h * i) / p + 0.78, (L * i) / p, 0.045, 0.2, 0.045, F.SCHWARZ, deko);
      b.absturz([px, 0, 0], [px, h, L], -0.3, ABSTURZ, 0.14);
    }
  });
}

/** Podest: Betonplatte mit Linoleum, y = Oberkante */
function podest(b: Bauer, ax: number, bx: number, az: number, bz: number, y: number) {
  const x = (ax + bx) / 2, z = (az + bz) / 2, w = Math.abs(bx - ax), t = Math.abs(bz - az);
  b.box(x, y - 0.3, z, w, 0.28, t, F.BETON, { ...deko, stoff: 'beton' }); b.box(x, y - 0.02, z, w, 0.02, t, F.OCKER, { ...deko, stoff: 'lino' }); b.kollision(x, y - 0.15, z, w, 0.3, t);
}
const sort = (a: number, c: number): [number, number] => a < c ? [a, c] : [c, a];

/** Erdgeschoß in den 1. Stock: beiderseits des Lifts zur Mitte hin */
export function stiegenUnten(b: Bauer) {
  for (const s of [-1, 1]) {
    lauf(b, s * U.xu, BODEN, U.z, -s * Math.PI / 2, STUFEN, (U.xu - U.xo) / STUFEN, U.br);
    podest(b, s * 1.3, s * U.xo, U.z - U.br / 2 - 0.16, 31.4, GALERIE);
    bruestung(b, 'x', U.z - U.br / 2 - 0.08, ...sort(s * 1.3, s * U.xo), GALERIE, 0.3);
    b.box(s * 5.2, GRUBE, U.z, 0.26, 4.1, 0.26, F.BETON, { stoff: 'beton', rund: 0.02 });
  }
}

/** 1. in den 2. Stock: hinein, nach Norden, wieder hinaus zum Gang. Oben steht im Dachgarten ein Stiegenhaus darüber. */
export function stiegenOben(b: Bauer) {
  const y1 = GALERIE + 5 * STEIG, y2 = y1 + 13 * STEIG, zu = (O.z2 + O.z3) / 2, zo = (O.z0 + O.z1) / 2, xm = (O.x0 + O.x1) / 2, H = OG2 + RH;
  for (const s of [-1, 1]) {
    lauf(b, s * O.x2, GALERIE, zu, -s * Math.PI / 2, 5, O.tritt, O.br);
    podest(b, s * O.x0, s * O.x1, O.z2, O.z3, y1); bruestung(b, 'z', s * (O.x0 - 0.08), O.z2, O.z3 + 0.16, y1, 0.3); bruestung(b, 'x', O.z3 + 0.08, ...sort(s * (O.x0 - 0.16), s * O.x1), y1, 0.3);
    lauf(b, s * xm, y1, O.z2, Math.PI, 13, O.tritt, O.br);
    podest(b, s * O.x0, s * O.x1, O.z0, O.z1, y2); bruestung(b, 'z', s * (O.x0 - 0.08), O.z0 - 0.15, O.z1, y2, 0.3); bruestung(b, 'x', O.z0 - 0.08, ...sort(s * (O.x0 - 0.15), s * O.x1), y2, 0.3);
    lauf(b, s * O.x1, y2, zo, s * Math.PI / 2, 5, O.tritt, O.br);
    for (const [z, y] of [[zu, y1], [zo, y2]]) b.zylinder(s * xm, GRUBE, z, 0.13, 0.13, y - 0.28 - GRUBE, F.BETON, { stoff: 'beton', seiten: 24, kollision: true });
    // Stiegenhaus von innen
    const mx = (HAUS_O.x0 + 9) / 2, bx = 9 - HAUS_O.x0, mz = (HAUS_O.z0 + HAUS_O.z1) / 2, tz = HAUS_O.z1 - HAUS_O.z0, o: BauOpt = { ...deko, stoff: 'putz' };
    b.box(s * (HAUS_O.x0 + 0.005), OG2 - 0.406, mz, 0.05, RH + 0.406, tz, F.WEISS, o);
    for (const z of [HAUS_O.z0 + 0.015, HAUS_O.z1 - 0.005]) b.box(s * mx, OG2 - 0.406, z, bx, RH + 0.406, 0.05, F.WEISS, o);
    b.box(s * mx, H, mz, bx, 0.1, tz, F.DECKE, { ...deko, stoff: 'raster' });
    // Oberlicht über dem langen Lauf
    b.box(s * 6.9, H - 0.012, 22, 1.2, 0.03, 3.4, 0xffffff, { ...deko, art: 'fenster' }); for (const k of [-1, 1]) { b.box(s * 6.9 + k * 0.62, H - 0.05, 22, 0.06, 0.06, 3.5, 0xdfe4e5, deko); b.box(s * 6.9, H - 0.05, 22 + k * 1.72, 1.24, 0.06, 0.06, 0xdfe4e5, deko); } b.box(s * 6.9, H - 0.045, 22, 1.2, 0.05, 0.05, 0xdfe4e5, deko);
    rasterleuchte(b, s * 8.2, H, 22, 1.5, 'z');
    // Nase der Decke des 2. Stocks über der Öffnung
    b.box(s * 8.924, OG2 - 0.406, (O.z1 + HAUS_O.z1) / 2, 0.06, 0.396, HAUS_O.z1 - O.z1, F.WEISS, o);
  }
}

/** Jedes Geschoß zeichnet sein Stück Schacht in der eigenen Zone, damit der Lift auch im 2. Stock dasteht. Die Tür schaut nach Süden. */
export function lift(b: Bauer) {
  const lz = LIFT.z, H = OG2 + RH, v = lz + 1.21;
  b.kollision(0, (H + GRUBE) / 2, lz, 2.4, H - GRUBE, 2.5);
  b.in('innen-atrium', 'innen', () => b.box(0, GRUBE, lz, 2.52, BODEN - GRUBE + 0.02, 2.5, F.BETON, { ...deko, stoff: 'beton' }));
  ([['atrium', BODEN, GALERIE - 0.02], ['galerie', GALERIE - 0.02, OG2 - 0.4], ['stock2', OG2, H]] as [string, number, number][]).forEach(([zone, y, o]) => b.in(`innen-${zone}`, 'innen', () => {
    const h = o - y, oben = zone === 'stock2';
    if (!oben) {
      for (const s of [-1, 1]) b.box(s * 1.18, y, lz, 0.03, h, 2.3, 0xbfe3ea, { ...deko, art: 'glas' });
      b.box(0, y, lz - 1.18, 2.3, h, 0.03, 0xbfe3ea, { ...deko, art: 'glas' });
      for (const ex of [-1.2, 1.2]) b.box(ex, y, lz - 1.2, 0.1, h, 0.1, F.GRAU, { ...deko, stoff: 'metall' });
      for (let q = y + 1.3; q < o; q += 1.33) for (const [ex, ez, bx, bz] of [[-1.2, 0, 0.06, 2.3], [1.2, 0, 0.06, 2.3], [0, -1.2, 2.3, 0.06]]) b.box(ex, q, lz + ez, bx, 0.06, bz, F.GRAU, { ...deko, stoff: 'metall' });
    }
    if (zone === 'atrium') b.box(0, y + 0.03, lz - 0.05, 1.8, 2.3, 1.8, 0xc3c9cc, { ...deko, stoff: 'metall' });
    b.box(0, y + 2.25, v, 2.5, h - 2.25, 0.1, F.BETON, { ...deko, stoff: 'beton' });
    for (const s of [-1, 1]) { b.box(s * 0.925, y, v, 0.65, 2.25, 0.1, F.BETON, { ...deko, stoff: 'beton' }); b.box(s * 0.3, y + 0.02, v + 0.01, 0.59, 2.16, 0.05, 0xb3babe, { ...deko, stoff: 'metall' }); b.box(s * 0.62, y, v + 0.04, 0.05, 2.25, 0.07, 0x555c62, deko); }
    b.box(-0.86, y + 1.0, v + 0.06, 0.09, 0.2, 0.02, 0x2a2d31, deko); b.zylinder(-0.86, y + 1.12, v + 0.075, 0.022, 0.022, 0.012, 0xffb347, { ...licht, kippX: Math.PI / 2 });
    if (y > 1) b.box(0, y - 0.012, v + 0.06, 1.3, 0.02, 0.16, 0x6d7277, { ...deko, stoff: 'metall' });
  }));
}
