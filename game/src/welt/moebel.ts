// Bauteile und Möbel für die Innenräume, nach Fotos der Schule.
// Alles entsteht aus Code und wird vom Bauer zu wenigen Netzen verschmolzen.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bauer, bildflaeche, NICHT_DRAUF, SCHRIFT, type BauOpt } from './bauer';
import { BODEN, RH } from './masse';
import { merke, TISCHE } from './stellen';
import { ortZahl, stelleScan } from './scans';
import { belege } from './stoffe';

export const F = {
  // Farben im Bereich echter Oberflächen (kein reines Weiß, wenig Sättigung). Das Schulblau ist der einzige Akzent.
  WEISS: 0xebe8e0, BETON: 0xcfcbc1, SOCKEL: 0x3b5d86, BLAU: 0x3a5a80, CREME: 0xdccdb0, STUFE: 0xd6c2a2, HOLZ: 0x5a3a28, GELB: 0xdcc890, ORANGE: 0xb8693f,
  DECKE: 0xeeebe4, GRAU: 0x9aa3a8, STAHL: 0x4b535a, ERLE: 0xc79a62, BUCHE: 0xd4b07e, OCKER: 0xb3956a, ALU: 0xc4cacd, SCHWARZ: 0x26292e, ROTBRAUN: 0x8d5d4a, GRUEN: 0x4a7d58,
  /** Einlagen im blauen Boden, Ton in Ton */
  EINLAGE: 0x30527a,
} as const;

export const deko: BauOpt = { kollision: false };
export const moebel: BauOpt = { moebel: true };
export const licht: BauOpt = { kollision: false, art: 'leucht' };
export const LAMPE = 0xfffaec;

export type Haenge = (o: THREE.Object3D, x: number, y: number, z: number, drehung?: number) => void;
/** [Mitte, Breite, Höhe] entlang der Wand */
export type Oeffnung = [number, number, number];

/** Örtliche Koordinaten: dreht (dx, dz) um d und verschiebt nach x, y, z. */
const lokal = (x: number, y: number, z: number, d: number) => {
  const s = Math.sin(d), c = Math.cos(d);
  return (dx: number, dy: number, dz: number): [number, number, number] => [x + dx * c + dz * s, y + dy, z - dx * s + dz * c];
};

// ---------- Wände, Decken, Fenster, Türen ----------
export function wand(b: Bauer, laengs: 'x' | 'z', fest: number, a: number, e: number, y: number, h: number, dicke: number, farbe: number, loecher: Oeffnung[] = [], sockel = 0, zarge: number = 0x565c61) {
  const lege = (m: number, l: number, yy: number, hh: number, t: number, f: number, o: BauOpt) => { if (laengs === 'x') b.box(m, yy, fest, l, hh, t, f, o); else b.box(fest, yy, m, t, hh, l, f, o); };
  const stueck = (von: number, bis: number, yy: number, hh: number) => {
    if (bis - von < 0.01 || hh < 0.01) return;
    const m = (von + bis) / 2, l = bis - von;
    lege(m, l, yy, hh, dicke, farbe, { stoff: 'putz' });
    // Anstrich und Leisten laufen an freien Wandenden so weit ums Eck, wie sie seitlich vorstehen. Bündig würden sie flackern.
    const u0 = von === a ? 1 : 0, u1 = bis === e ? 1 : 0, um = (ue: number, y1: number, h1: number, f: number, o: BauOpt) => lege(m + ((u1 - u0) * ue) / 4, l + ((u0 + u1) * ue) / 2, y1, h1, dicke + ue, f, { ...deko, stoff: 'glatt', ...o });
    if (yy === y) {
      if (sockel) um(0.02, yy, 1.02, sockel, {});
      um(0.044, yy, 0.1, sockel ? 0x34404c : 0x6a6f73, { rund: 0.008 });
      if (sockel) um(0.03, yy + 1.02, 0.014, 0x2f4f72, {}); // Abschlussleiste über dem blauen Anstrich
    }
    if (yy + hh > y + h - 0.01 && hh > 0.5) um(0.012, yy + hh - 0.036, 0.035, 0xb9b6ae, {}); // Schattenfuge unter der Decke
  };
  let pos = a;
  for (const [m, br, hh] of [...loecher].sort((p, q) => p[0] - q[0])) {
    stueck(pos, m - br / 2, y, h);
    stueck(m - br / 2, m + br / 2, y + hh, h - hh);
    // Zarge: Futter in der Laibung, davor ein etwas breiterer Rahmen (Bekleidung) auf beiden Wandseiten
    for (const s of [-1, 1]) { lege(m + (s * (br - 0.06)) / 2, 0.06, y, hh, dicke + 0.02, zarge, { ...deko, stoff: 'glatt' }); lege(m + (s * (br + 0.03)) / 2, 0.11, y, hh + 0.055, dicke + 0.07, zarge, { ...deko, stoff: 'glatt', rund: 0.006 }); }
    lege(m, br, y + hh - 0.06, 0.06, dicke + 0.02, zarge, { ...deko, stoff: 'glatt' }); lege(m, br + 0.14, y + hh - 0.055, 0.11, dicke + 0.07, zarge, { ...deko, stoff: 'glatt', rund: 0.006 });
    pos = m + br / 2;
  }
  stueck(pos, e, y, h);
}

/** Türblatt. Steht offen, wenn auf > 0 (Bogenmaß). Angel bei (x, z), Blatt zeigt bei auf=0 in Richtung d. */
export function tuerblatt(b: Bauer, x: number, y: number, z: number, d: number, br = 1, farbe: number = F.GELB, h = 2.12) {
  const p = lokal(x, y, z, d), [mx, , mz] = p(br / 2, 0, 0);
  b.box(mx, y + 0.01, mz, br, h, 0.045, farbe, { ...deko, drehung: d, stoff: 'glatt' });
  for (const s of [-1, 1]) {
    const [gx, gy, gz] = p(br - 0.09, 1.04, s * 0.05), [hx, hy, hz] = p(br - 0.2, 1.04, s * 0.06);
    b.box(gx, gy - 0.1, gz, 0.045, 0.2, 0.02, F.ALU, { ...deko, drehung: d, stoff: 'metall' });
    b.stab([gx, gy + 0.03, gz], [hx, hy + 0.03, hz], 0.022, F.ALU, { ...deko, stoff: 'metall' });
  }
}

/** Geschlossene Tür mit Zarge an einer Wand. n = Richtung, in die sie zeigt (Bogenmaß, 0 = +z). */
export function tuerZu(b: Bauer, haenge: Haenge, x: number, y: number, z: number, n: number, farbe: number = F.GELB, text = '') {
  merke('tuer', x, y, z, 1.2, n);
  const p = lokal(x, y, z, n);
  for (const [dx, br, dy, h] of [[-0.53, 0.09, 0, 2.2], [0.53, 0.09, 0, 2.2], [0, 1.15, 2.13, 0.09]]) { const [a, , c] = p(dx, 0, 0.03); b.box(a, y + dy, c, br, h, 0.12, F.SCHWARZ, { ...deko, drehung: n, stoff: 'glatt' }); }
  const [ax, , az] = p(0, 0, 0.03); b.box(ax, y, az, 0.98, 2.13, 0.05, farbe, { ...deko, drehung: n, stoff: 'glatt' });
  const [gx, gy, gz] = p(0.4, 1.02, 0.07), [hx, , hz] = p(0.28, 1.02, 0.09);
  b.box(gx, gy - 0.1, gz, 0.045, 0.2, 0.02, F.ALU, { ...deko, drehung: n }); b.stab([gx, gy, gz], [hx, gy, hz], 0.022, F.ALU, deko);
  if (text) { const [tx, , tz] = p(0.85, 0, 0.025); haenge(nummernschild(text), tx, y + 1.62, tz, n); }
}

/** Schwarze Rillentafel mit gesteckten weißen Buchstaben, wie vor den Räumen der Schule. */
export function nummernschild(text: string, br = 0.42, h = 0.26): THREE.Mesh {
  return bildflaeche(br, h, (g, w, hh) => {
    g.fillStyle = '#1c1d20'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#a9adb0'; g.lineWidth = w * 0.03; g.strokeRect(0, 0, w, hh);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let y = 0; y < hh; y += hh / 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#f5f4ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const z = text.split('|'); z.forEach((q, i) => { let gr = (hh / z.length) * (i || z.length === 1 ? 0.5 : 0.72); do { g.font = `600 ${gr}px ${SCHRIFT}`; gr -= 1; } while (g.measureText(q).width > w * 0.84 && gr > 6); g.fillText(q, w / 2, (hh * (i + 0.53)) / z.length); });
  }, 640);
}

/** Einzelne aufgeklebte Großbuchstaben an der Wand. */
/** Schrift auf farbigem Grund; ohne Grund (hinter leer) sind nur die Buchstaben zu sehen */
export function schriftzug(text: string, br: number, h: number, farbe: string, hinter: string): THREE.Mesh {
  const m = bildflaeche(br, h, (g, w, hh) => {
    if (hinter) { g.fillStyle = hinter; g.fillRect(0, 0, w, hh); } g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle';
    let gr = hh * 0.86; do { g.font = `800 ${gr}px ${SCHRIFT}`; gr -= 2; } while (g.measureText(text).width > w * 0.94 && gr > 8); g.fillText(text, w / 2, hh * 0.54);
  }, 200);
  if (!hinter) (m.material as THREE.Material).alphaTest = 0.5;
  return m;
}

/** Lange Rasterleuchte unter der Decke. */
export function rasterleuchte(b: Bauer, x: number, y: number, z: number, l: number, laengs: 'x' | 'z') {
  const X = laengs === 'x', br = 0.28;
  b.box(x, y - 0.035, z, X ? l : br, 0.02, X ? br : l, LAMPE, licht);
  for (const s of [-1, 1]) b.box(x + (X ? 0 : (s * br) / 2), y - 0.075, z + (X ? (s * br) / 2 : 0), X ? l : 0.02, 0.075, X ? 0.02 : l, F.WEISS, deko);
  for (let p = -l / 2; p <= l / 2 + 0.01; p += 0.3) b.box(x + (X ? p : 0), y - 0.07, z + (X ? 0 : p), X ? 0.012 : br, 0.045, X ? br : 0.012, 0xe8eaea, deko);
}

/** Faltenvorhang. Läuft von a nach e (nur x oder z ändert sich), seite = Richtung der sichtbaren Seite. */
export function vorhang(b: Bauer, laengs: 'x' | 'z', fest: number, a: number, e: number, y: number, h: number, farbe: number, tief = 0.07, falten = 7, haeltKamera = false) {
  const l = Math.abs(e - a), n = Math.max(6, Math.round(l * falten * 4));
  const g = new THREE.PlaneGeometry(l, h, n, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = p.getY(i) > 0 ? 0.75 : 1; p.setZ(i, (Math.sin(x * falten * 6.283) * 0.75 + Math.sin(x * falten * 2.9 + 1.3) * 0.35) * tief * u); }
  g.computeVertexNormals();
  const m = (a + e) / 2;
  for (const s of [0, Math.PI]) {
    const M = new THREE.Matrix4().makeRotationY((laengs === 'x' ? 0 : Math.PI / 2) + s).setPosition(laengs === 'x' ? m : fest, y + h / 2, laengs === 'x' ? fest : m);
    const q = g.clone(); if (s) { const o = q.getAttribute('position'); for (let i = 0; i < o.count; i++) { const x = -o.getX(i); o.setZ(i, -(Math.sin(x * falten * 6.283) * 0.75 + Math.sin(x * falten * 2.9 + 1.3) * 0.35) * tief * (o.getY(i) > 0 ? 0.75 : 1)); } q.computeVertexNormals(); }
    b.form(q, M, farbe, { ...deko, stoff: 'gewebe' });
  }
  // Stoff ist kein Durchgang. Frei hängende Vorhänge halten auch die Kamera auf, sonst füllt der Stoff das Bild.
  b.kollision(laengs === 'x' ? m : fest, y + h / 2, laengs === 'x' ? fest : m, laengs === 'x' ? l : tief * 2, h, laengs === 'x' ? tief * 2 : l, undefined, !haeltKamera);
}

/**
 * Vorhang, den man aufziehen kann: ein eigenes Netz, am Ende „fest“ aufgehängt. Offen schiebt es sich dorthin zusammen.
 * Läuft in x-Richtung. Die Stelle bekommt Netz und Sperre mit, bewegt wird er in spiel/kleinigkeiten.ts.
 */
export function vorhangLos(b: Bauer, haenge: Haenge, z: number, fest: number, frei: number, y: number, h: number, farbe: number, tief = 0.09, falten = 6) {
  const l = Math.abs(frei - fest), s = Math.sign(frei - fest), n = Math.round(l * falten * 6), c = new THREE.Color(farbe), geos: THREE.BufferGeometry[] = [];
  for (const rueck of [false, true]) {
    const g = new THREE.PlaneGeometry(l, h, n, 6), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = 0.75 + 0.25 * (0.5 - p.getY(i) / h); p.setZ(i, (Math.sin(x * falten * 6.283) * 0.75 + Math.sin(x * falten * 2.9 + 1.3) * 0.35) * tief * u); }
    if (rueck) { const ix = g.index!; for (let k = 0; k < ix.count; k += 3) { const a = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, a); } }
    g.computeVertexNormals(); g.translate((s * l) / 2, 0, 0); g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); geos.push(g);
  }
  vorhangStoff ??= belege(new THREE.MeshLambertMaterial({ vertexColors: true }), { art: 'beide', stoff: 'gewebe' });
  const netz = new THREE.Mesh(mergeGeometries(geos), vorhangStoff); haenge(netz, fest, y + h / 2, z);
  const st = merke('vorhang', (fest + frei) / 2, y, z, 1.4, 0, l); st.netz = netz;
  netz.userData.sperre = b.kollision((fest + frei) / 2, y + h / 2, z, l, h, tief * 2);
}
let vorhangStoff: THREE.MeshLambertMaterial | null = null;

/** Sitzbank an einer Wand: Sitzbrett aus Holz. Hinaufsteigen geht nicht, dafür sorgt eine unsichtbare Sperre. */
export function bank(b: Bauer, x: number, y: number, z: number, bx: number, bz: number, farbe: number = F.ERLE) {
  merke('sitz', x, y, z, 0.6, bz > bx ? (x > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI, 0.47);
  b.box(x, y + 0.42, z, bx, 0.045, bz, farbe, { ...deko, stoff: 'holz', rund: 0.015 });
  b.kollision(x, y + NICHT_DRAUF / 2, z, bx, NICHT_DRAUF, bz, undefined, true);
}

export function heizkoerper(b: Bauer, x: number, y: number, z: number, l: number, laengs: 'x' | 'z', s: number) {
  const X = laengs === 'x';
  for (let p = -l / 2 + 0.04; p < l / 2; p += 0.085) b.box(x + (X ? p : 0), y + 0.12, z + (X ? 0 : p), X ? 0.055 : 0.1, 0.55, X ? 0.1 : 0.055, 0xf3f1ea, deko);
  for (const h of [0.14, 0.62]) b.box(x - (X ? 0 : s * 0.0), y + h, z, X ? l : 0.05, 0.04, X ? 0.05 : l, 0xf3f1ea, deko);
}

export interface RaumOpt { boden: number; bodenStoff?: 'lino' | 'parkett' | 'glatt'; farben: [aussen: number, sued: number, innen: number, nord: number]; seite: 1 | -1; y?: number; tueren: number[]; tuerBr?: number; vorhang?: number; h?: number; /** Durchgänge in der Nordwand */ nord?: Oeffnung[] }
/**
 * Boden, Decke, Außen- und Querwände, Fensterband, Heizkörper und Lampen eines Raums.
 * Die Gangwand steht schon; hier kommt nur ihre Farbe auf der Raumseite dazu.
 */
export function raum(b: Bauer, x0: number, x1: number, z0: number, z1: number, o: RaumOpt) {
  const y = o.y ?? BODEN, h = o.h ?? RH, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, bx = x1 - x0, tz = z1 - z0, s = o.seite;
  const ax = s > 0 ? x1 : x0, gx = s > 0 ? x0 : x1;
  const dick = y > 1 ? 0.27 : 0.3; // im Stock endet der Boden knapp über der Decke darunter
  b.box(mx, y - dick, mz, bx, dick, tz, o.boden, { stoff: o.bodenStoff ?? 'lino' });
  b.box(mx, y + h, mz, bx, 0.12, tz, F.DECKE, { stoff: 'raster' });
  wand(b, 'x', z0 - 0.1, x0, x1, y, h, 0.2, o.farben[3], o.nord);
  wand(b, 'x', z1 + 0.1, x0, x1, y, h, 0.2, o.farben[1]);
  // Gangwand, Raumseite: dünne Farbschicht mit Türöffnungen
  wand(b, 'z', gx + s * 0.02, z0, z1, y, h, 0.04, o.farben[2], o.tueren.map((t): Oeffnung => [t, o.tuerBr ?? 1.9, 2.35]));
  // Fensterwand: Brüstung, Sturz, Pfeiler, Fensterband mit Rahmen
  const br = 0.92, ho = 2.98, F0 = o.farben[0];
  b.box(ax + s * 0.12, y, mz, 0.24, br, tz, F0, { stoff: 'putz' });
  b.box(ax + s * 0.12, y + ho, mz, 0.24, h - ho, tz, F0, { stoff: 'putz' });
  const n = Math.max(1, Math.round((tz - 0.6) / 3)), feld = tz / n, fb = feld - 0.5;
  for (let i = 0; i <= n; i++) b.box(ax + s * 0.12, y + br, THREE.MathUtils.clamp(z0 + i * feld, z0 + 0.125, z1 - 0.125), 0.24, ho - br, i === 0 || i === n ? 0.25 : 0.5, F0, { stoff: 'putz' });
  b.kollision(ax + s * 0.2, y + h / 2, mz, 0.2, h, tz);
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * feld;
    b.box(ax + s * 0.16, y + br, z, 0.02, ho - br, fb, 0xffffff, { ...deko, art: 'fenster' });
    for (const d of [-fb / 2 + 0.04, 0, fb / 2 - 0.04]) b.box(ax + s * 0.11, y + br, z + d, 0.09, ho - br, d ? 0.08 : 0.1, F.WEISS, deko);
    for (const [q, d] of [[br, 0.07], [ho - 0.07, 0.07], [ho - 0.62, 0.06]]) b.box(ax + s * 0.11, y + q, z, 0.09, d, fb, F.WEISS, deko);
    b.stab([ax + s * 0.04, y + 1.75, z + 0.09], [ax + s * 0.04, y + 1.6, z + 0.09], 0.02, F.ALU, deko);
    heizkoerper(b, ax - s * 0.1, y, z, Math.min(2.2, fb), 'z', s);
    if (o.vorhang) for (const q of [-1, 1]) vorhang(b, 'z', ax - s * 0.35, z + q * (fb / 2 + 0.12) - 0.26, z + q * (fb / 2 + 0.12) + 0.26, y + 0.35, ho - 0.2, o.vorhang, 0.055, 8);
  }
  if (o.vorhang) b.box(ax - s * 0.35, y + ho + 0.16, mz, 0.04, 0.03, tz - 0.1, F.ALU, deko);
  b.box(ax - s * 0.06, y + br - 0.04, mz, 0.4, 0.045, tz - 0.006, 0xf1efe8, { ...deko, stoff: 'glatt' });
  const reihen = bx > 5 ? [-0.25, 0.25] : [0];
  for (const r of reihen) for (let z = z0 + 2; z < z1 - 0.9; z += 3.1) rasterleuchte(b, mx + r * bx, y + h, Math.min(z, z1 - 1.3), 2.5, 'z');
}

// ---------- Möbel ----------
/** Schulstuhl: Schale aus Holz oder Kunststoff auf Stahlrohr. d = 0: Lehne bei +z. */
export function stuhl(b: Bauer, x: number, y: number, z: number, d: number, farbe: number = F.ERLE, rohr = 0x3b4a63, h = 0.45) {
  if (h < 0.6) merke('sitz', x, y, z, 0.6, d, 0.47);
  const p = lokal(x, y, z, d), so: BauOpt = { ...deko, drehung: d, stoff: farbe === F.ERLE || farbe === F.BUCHE ? 'holz' : 'glatt' };
  const [sx, sy, sz] = p(0, h - 0.02, 0), [lx, ly, lz] = p(0, h + 0.2, 0.2);
  b.box(sx, sy, sz, 0.4, 0.025, 0.39, farbe, { ...so, kippX: 0.04, rund: 0.012 });
  b.box(lx, ly, lz, 0.39, 0.22, 0.022, farbe, { ...so, kippX: 0.16, rund: 0.01 });
  for (const s of [-0.18, 0.18]) {
    b.stab(p(s, 0.012, -0.2), p(s, 0.012, 0.23), 0.024, rohr, deko); b.stab(p(s, 0.012, -0.19), p(s * 0.95, h - 0.02, -0.12), 0.024, rohr, deko);
    b.stab(p(s * 0.95, h - 0.02, -0.14), p(s * 0.95, h - 0.02, 0.17), 0.024, rohr, deko); b.stab(p(s * 0.95, h - 0.02, 0.17), p(s * 0.95, h + 0.4, 0.225), 0.024, rohr, deko);
  }
}

/** Schultisch auf Kufen- oder Vierfußgestell. */
export function tisch(b: Bauer, x: number, y: number, z: number, br: number, t: number, platte: number, bein: number = F.STAHL, h = 0.74, kufen = false, d = 0) {
  TISCHE.push({ x, y: y + h, z, br, t, d });
  const p = lokal(x, y, z, d), holz = platte === F.ERLE || platte === F.BUCHE || platte === 0x8a5a38;
  b.box(x, y + h - 0.03, z, br, 0.03, t, platte, { ...deko, drehung: d, stoff: holz ? 'holz' : 'glatt', rund: 0.008 });
  for (const s of [-1, 1]) {
    const q = s * (br / 2 - 0.07);
    if (kufen) { b.stab(p(q, 0.02, -t / 2 + 0.04), p(q, 0.02, t / 2 - 0.04), 0.045, bein, deko); b.stab(p(q, 0.02, 0.06), p(q, h - 0.03, 0.06), 0.05, bein, deko); b.stab(p(q, h - 0.05, -t / 2 + 0.06), p(q, h - 0.05, t / 2 - 0.06), 0.035, bein, deko); }
    else for (const r of [-1, 1]) b.stab(p(q, 0, r * (t / 2 - 0.06)), p(q, h - 0.03, r * (t / 2 - 0.06)), 0.035, bein, deko);
  }
  const qu = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, d, 0));
  for (const r of kufen ? [0.06] : [-t / 2 + 0.06, t / 2 - 0.06]) b.stab(p(-br / 2 + 0.07, h - 0.09, r), p(br / 2 - 0.07, h - 0.09, r), 0.03, bein, deko);
  b.kollision(x, y + h / 2, z, br, h, t, qu, true);
}

/** Blätter als kreuzweise Flächen: sieht auf Augenhöhe echter aus als Kugeln. */
export function pflanze(b: Bauer, x: number, y: number, z: number, g = 1, topf = 0xb8603f) {
  merke('pflanze', x, y, z, 0.8 * g);
  const q = ortZahl(x, y, z), gross = q < 0.5; if (stelleScan(b, gross ? 'potted_plant_01' : 'potted_plant_02', x, y, z, (gross ? 1.22 : 1.02) * g, q * 25, deko)) { b.kollisionRund(x, y, z, 0.34 * g, NICHT_DRAUF); return; }
  b.zylinder(x, y, z, 0.21 * g, 0.155 * g, 0.34 * g, topf, { ...deko, seiten: 18, stoff: 'putz' });
  b.kollisionRund(x, y, z, 0.34 * g, NICHT_DRAUF); // Topf samt Blättern
  b.zylinder(x, y + 0.31 * g, z, 0.19 * g, 0.19 * g, 0.02 * g, 0x3a2a20, { ...deko, stoff: 'erde' });
  for (let i = 0; i < 26; i++) {
    const w = i * 2.4, neig = 0.25 + (i % 7) * 0.16, l = (0.55 + ((i * 37) % 10) * 0.055) * g;
    const f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(0.075 * g, l * 0.45, 0, l); f.quadraticCurveTo(-0.075 * g, l * 0.45, 0, 0);
    const geo = new THREE.ShapeGeometry(f, 4), p = geo.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const u = p.getY(k) / l; p.setZ(k, u * u * l * neig * 0.8 + Math.abs(p.getX(k)) * 0.5); p.setY(k, p.getY(k) * (1 - neig * 0.25 * u)); }
    geo.computeVertexNormals();
    const gegen = geo.clone(); { const ix = gegen.index!; for (let k = 0; k < ix.count; k += 3) { const a = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, a); } gegen.computeVertexNormals(); }
    const M = new THREE.Matrix4().makeRotationY(w).setPosition(x + Math.sin(w) * 0.05 * g, y + 0.3 * g, z + Math.cos(w) * 0.05 * g);
    const farbe = [0x3c7a3e, 0x4f9148, 0x2f6b3c, 0x67a455][i % 4];
    b.form(geo, M, farbe, deko); b.form(gegen, M, farbe, deko);
  }
}

export function uhr(b: Bauer, x: number, y: number, z: number, d = 0, r = 0.36) {
  if (y % 4 < 3.35) merke('uhr', x, y, z, 0, d);
  const M = (t: number) => new THREE.Matrix4().makeRotationY(d).multiply(new THREE.Matrix4().makeTranslation(0, 0, t)).premultiply(new THREE.Matrix4().makeTranslation(x, y, z));
  b.form(new THREE.CylinderGeometry(r, r, 0.07, 36).rotateX(Math.PI / 2), M(0), F.SCHWARZ, deko);
  b.form(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.02, 36).rotateX(Math.PI / 2), M(0.032), 0xfdfcf6, deko);
  for (let i = 0; i < 12; i++) b.form(new THREE.BoxGeometry(i % 3 ? 0.012 : 0.026, r * 0.15, 0.006).translate(0, r * 0.78, 0).rotateZ((i * Math.PI) / 6), M(0.045), 0x1a1a1c, deko);
  UHREN.push({ m: M(0.052), r });
}
const UHREN: { m: THREE.Matrix4; r: number }[] = [];
/** Zeiger aller Wanduhren in einem Netz (ein Zeichenaufruf). stelle() dreht sie auf die Stunde. Schwarz bleibt schwarz, darum ohne Raumlicht. */
export function uhrZeiger(): { netz: THREE.InstancedMesh; stelle: (stunde: number) => void } {
  const netz = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.006).translate(0, 0.4, 0), new THREE.MeshBasicMaterial({ color: 0x1a1a1c, fog: false }), UHREN.length * 2), q = new THREE.Matrix4(); let alt = -1;
  netz.frustumCulled = false; netz.matrixAutoUpdate = false; netz.name = 'uhrzeiger';
  return { netz, stelle: (stunde) => {
    const min = Math.floor(stunde * 60 + 0.01); if (min === alt) return; alt = min;
    UHREN.forEach(({ m, r }, i) => [[0.5, min / 720, 0.03], [0.72, min / 60, 0.02]].forEach(([l, w, t], k) => netz.setMatrixAt(i * 2 + k, q.makeRotationZ(-w * Math.PI * 2).scale(new THREE.Vector3(t, r * l, 1)).premultiply(m))));
    netz.instanceMatrix.needsUpdate = true;
  } };
}

/** Eine benutzte Tafel: Schlieren vom Schwamm in Bögen, Reste alter Schrift, unten Kreidestaub */
function wischspuren(g: CanvasRenderingContext2D, w: number, h: number, saat: number) {
  const r = (i: number) => { const s = Math.sin((saat + 1) * 12.9898 + i * 78.233) * 43758.5453; return s - Math.floor(s); };
  g.save(); g.lineCap = 'round';
  g.font = `500 ${h * 0.1}px ${SCHRIFT}`; g.fillStyle = 'rgba(255,255,255,.055)'; ['12 · 7 = 84', 'Wer fehlt heute?', '→ Seite 41'].forEach((t, i) => g.fillText(t, w * (0.08 + r(i) * 0.6), h * (0.28 + i * 0.25)));
  for (let i = 0; i < 9; i++) { const x = r(i + 3) * w, y = h * (0.15 + r(i + 20) * 0.75), l = w * (0.12 + r(i + 40) * 0.16), b = h * (0.08 + r(i + 60) * 0.05); for (let k = 0; k < 7; k++) { g.strokeStyle = `rgba(226,236,226,${0.018 + r(i * 9 + k) * 0.03})`; g.lineWidth = b * (0.05 + r(i * 7 + k) * 0.12); g.beginPath(); g.moveTo(x - l, y + b * (k / 7 - 0.5)); g.quadraticCurveTo(x, y - h * 0.09 + b * (k / 7 - 0.5), x + l, y + b * (k / 7 - 0.4)); g.stroke(); } }
  const v = g.createLinearGradient(0, h * 0.86, 0, h); v.addColorStop(0, 'rgba(230,236,228,0)'); v.addColorStop(1, 'rgba(230,236,228,.13)'); g.fillStyle = v; g.fillRect(0, h * 0.86, w, h * 0.14); g.restore();
}
/** Grüne Kreidetafel auf Pylonen, davor Ablage. n = Blickrichtung der Tafel. */
export function tafel(b: Bauer, haenge: Haenge, x: number, y: number, z: number, n: number, br: number, inhalt: (g: CanvasRenderingContext2D, w: number, h: number) => void, weiss = false) {
  merke(weiss ? 'whiteboard' : 'tafel', x, y, z, 1.45, n, br);
  const p = lokal(x, y, z, n), o: BauOpt = { ...deko, drehung: n };
  for (const s of [-1, 1]) { const [a, , c] = p(s * (br / 2 + 0.05), 0, 0.06); b.box(a, y + 0.25, c, 0.09, 2.75, 0.1, F.ALU, { ...o, stoff: 'metall' }); }
  const [mx, , mz] = p(0, 0, 0.08); b.box(mx, y + 0.86, mz, br + 0.02, 1.26, 0.05, F.ALU, o);
  const [ax, , az] = p(0, 0, 0.16); b.box(ax, y + 0.84, az, br, 0.03, 0.12, F.ALU, { ...o, stoff: 'metall' });
  const [kx, , kz] = p(-br * 0.3, 0, 0.16); b.box(kx, y + 0.87, kz, 0.14, 0.05, 0.07, 0xb7a565, { ...o, rund: 0.012, stoff: 'putz' }); if (!weiss) { const [lx, , lz] = p(-br * 0.3 - 0.3, 0, 0.175); b.box(lx, y + 0.76, lz, 0.2, 0.115, 0.115, 0x8d9790, { ...o, rund: 0.02, stoff: 'gewebe' }); } for (let i = 0; i < 4; i++) { const [cx, , cz] = p(br * 0.1 + i * 0.12, 0, 0.16); b.box(cx, y + 0.87, cz, 0.08, 0.012, 0.012, [0xe9e6dc, 0xd9cb92, 0xcfa39b, 0xe9e6dc][i], { ...o, drehung: n + [0.2, -0.5, 0.1, 0.9][i] }); }
  const [tx, , tz] = p(0, 0, 0.112);
  haenge(bildflaeche(br - 0.06, 1.18, (g, w, h) => {
    g.fillStyle = weiss ? '#f7f9f9' : '#285c46'; g.fillRect(0, 0, w, h);
    if (!weiss) wischspuren(g, w, h, Math.abs(Math.round(x * 7 + z * 3)));
    if (!weiss) for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(255,255,255,${0.012 + (i % 5) * 0.006})`; g.save(); g.translate(((i * 197) % 100) / 100 * w, ((i * 83) % 100) / 100 * h); g.rotate(((i % 7) - 3) * 0.12); g.fillRect(-w * 0.16, -h * 0.045, w * 0.32, h * 0.09); g.restore(); }
    g.save(); inhalt(g, w, h); g.restore();
  }), tx, y + 1.49, tz, n);
}

/** Projektor mit kurzem Ausleger über der Tafel. */
export function projektor(b: Bauer, x: number, y: number, z: number, n: number) {
  merke('projektor', x + Math.sin(n) * 0.62, y - 1.2, z + Math.cos(n) * 0.62, 0, n);
  const p = lokal(x, y, z, n), o: BauOpt = { ...deko, drehung: n };
  b.stab(p(0, 0.12, 0), p(0, 0.12, 0.62), 0.05, F.ALU, deko);
  const [a, , c] = p(0, 0, 0.62); b.box(a, y - 0.06, c, 0.42, 0.14, 0.32, 0xf2f2ee, { ...o, rund: 0.03 });
  const [lx, , lz] = p(0.08, 0, 0.47); b.box(lx, y - 0.085, lz, 0.14, 0.03, 0.09, 0x1d2126, o);
}

export function lautsprecher(b: Bauer, x: number, y: number, z: number, n: number) {
  merke('lautsprecher', x, y - 0.9, z, 0, n);
  b.box(x, y, z, 0.24, 0.38, 0.2, 0x24272b, { ...deko, drehung: n, kippX: 0.18 });
}

/** Waschbecken mit Fliesenspiegel, Spiegel und Seifenspender. n = Richtung in den Raum. */
export function waschplatz(b: Bauer, x: number, y: number, z: number, n: number) {
  merke('wasser', x, y, z, 1, n);
  const p = lokal(x, y, z, n), o: BauOpt = { ...deko, drehung: n }, q = (dx: number, dy: number, dz: number, br: number, h: number, t: number, f: number, e: BauOpt = {}) => { const [a, , c] = p(dx, 0, dz); b.box(a, y + dy, c, br, h, t, f, { ...o, ...e }); };
  q(0, 0.7, 0.01, 1.3, 1.45, 0.02, 0xb9c0c2, { stoff: 'fliesen' });
  q(0, 0.78, 0.24, 0.62, 0.1, 0.44, 0xfbfbf8, { rund: 0.04 }); q(0, 0.872, 0.25, 0.48, 0.012, 0.3, 0xd2d8da);
  q(0, 0.35, 0.12, 0.2, 0.45, 0.2, 0xfbfbf8, { rund: 0.05 });
  b.stab(p(0, 0.9, 0.06), p(0, 1.06, 0.08), 0.03, F.ALU, deko); b.stab(p(0, 1.06, 0.07), p(0, 1.04, 0.22), 0.025, F.ALU, deko);
  q(0, 1.25, 0.03, 0.5, 0.7, 0.015, 0xdfe9ec, { stoff: 'metall' }); q(0.45, 1.15, 0.07, 0.11, 0.2, 0.1, 0xf6f6f2, { rund: 0.02 }); q(-0.47, 1.1, 0.08, 0.26, 0.34, 0.12, 0xf6f6f2, { rund: 0.02 });
  q(0.62, 0, 0.3, 0.26, 0.36, 0.26, 0x3a4048);
}

let buchNr = 0;
/** Alle Bücher eines Regals wandern in ein einziges Netz: Einzeln eingereiht kosteten sie gut zwei Sekunden beim Laden */
export interface Buecher { pos: number[]; nor: number[]; uv: number[]; f: number[]; ix: number[] }
export const buecher = (): Buecher => ({ pos: [], nor: [], uv: [], f: [], ix: [] });
export function stelleBuecher(b: Bauer, s: Buecher) {
  if (!s.ix.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3)); g.setIndex(s.ix);
  b.form(g, new THREE.Matrix4(), 0xffffff, { ...deko, stoff: 'buch', uv: s.uv, farben: new Float32Array(s.f), schatten: false });
}
const SEITEN = new THREE.Color(0xd9cfb4), EINBAND = new THREE.Color();
export const BUCHFARBEN = [0x7d3f38, 0x3f5873, 0xb39a5e, 0x47624f, 0x574a63, 0xcfc6b0, 0x2f363f, 0xa0683f, 0x4b6b69, 0x6d3f4b, 0xd8d0bd, 0x5b6469, 0xe4dfd2, 0x27496b, 0x9c2f2a, 0xc9a23e, 0x1f3d33, 0x8a8f94];
/** Ein stehendes Buch: gerundeter Rücken mit gedrucktem Titel (Stoff „buch“), Einband, Papier oben etwas tiefer und hinten.
 *  vorn = Richtung, in die der Rücken schaut (0 = +z), kipp = Neigung zur Seite; x, y, z = Mitte unten */
export function buch(s: Buecher, x: number, y: number, z: number, vorn: number, br: number, hh: number, tt: number, farbe: number, kipp = 0) {
  const { pos, nor, uv, f, ix } = s, cv = Math.cos(vorn), sv = Math.sin(vorn), ck = Math.cos(kipp), sk = Math.sin(kipp), id = ++buchNr, w = br / 2, B = Math.min(0.006, br * 0.22), N = br > 0.02 ? 5 : 4;
  EINBAND.set(farbe); const grau = 0.3 * EINBAND.r + 0.6 * EINBAND.g + 0.1 * EINBAND.b; EINBAND.r += (grau - EINBAND.r) * 0.28; EINBAND.g += (grau - EINBAND.g) * 0.28; EINBAND.b += (grau - EINBAND.b) * 0.28; EINBAND.multiplyScalar(0.86);
  const ecke = (px: number, py: number, pz: number, n: number[], u: number, v: number, c: THREE.Color, m = 1) => { const kx = px * ck - py * sk, ky = px * sk + py * ck, nx = n[0] * ck - n[1] * sk, ny = n[0] * sk + n[1] * ck; pos.push(x + kx * cv + pz * sv, y + ky, z - kx * sv + pz * cv); nor.push(nx * cv + n[2] * sv, ny, -nx * sv + n[2] * cv); uv.push(u, v); f.push(c.r * m, c.g * m, c.b * m); return pos.length / 3 - 1; };
  for (let i = 0; i < N; i++) { const q = (i / (N - 1)) * 2 - 1, win = q * 0.95, n = [Math.sin(win), 0, Math.cos(win)], d = tt / 2 - B * q * q, m = 1 - 0.22 * Math.abs(q) ** 3; let k = 0; for (const h of [0, hh]) k = ecke(q * w, h, d, n, id + 0.02 + 0.96 * (i / (N - 1)), h, EINBAND, m); if (i) { k--; ix.push(k - 2, k, k - 1, k, k + 1, k - 1); } }
  const viereck = (p: number[][], n: number[], c: THREE.Color, m = 1) => { const s = p.map((e) => ecke(e[0], e[1], e[2], n, id + 0.5, -1, c, m)); ix.push(s[0], s[1], s[2], s[0], s[2], s[3]); }, v = tt / 2 - B, h = -tt / 2;
  viereck([[w, 0, v], [w, 0, h], [w, hh, h], [w, hh, v]], [1, 0, 0], EINBAND, 0.92); viereck([[-w, 0, h], [-w, 0, v], [-w, hh, v], [-w, hh, h]], [-1, 0, 0], EINBAND, 0.92);
  viereck([[-w, hh - 0.003, tt / 2 - 0.002], [w, hh - 0.003, tt / 2 - 0.002], [w, hh - 0.003, h], [-w, hh - 0.003, h]], [0, 1, 0], SEITEN); viereck([[w, 0, h + 0.003], [-w, 0, h + 0.003], [-w, hh - 0.003, h + 0.003], [w, hh - 0.003, h + 0.003]], [0, 0, -1], SEITEN, 0.9);
}
/** Eine Reihe Bücher von a bis e: dicht gestellt, ab und zu eine Lücke, das letzte lehnt sich an. setz bekommt Mitte, Breite, Höhe, Tiefe, Farbe, Neigung */
export function buchreihe(a: number, e: number, r: () => number, setz: (p: number, br: number, hh: number, tt: number, f: number, kipp: number) => void) {
  let p = a, grund = 0.2 + r() * 0.03; const ende = r() < 0.55 ? e - r() * (e - a) * 0.35 : e;
  while (p < ende - 0.02) {
    const reihe = r() < 0.12, n = reihe ? 4 + Math.floor(r() * 5) : 1, c = BUCHFARBEN[Math.floor(r() * BUCHFARBEN.length)], b0 = 0.014 + r() ** 1.6 * 0.034; if (reihe) grund = 0.2 + r() * 0.05;
    for (let k = 0; k < n; k++) { const br = Math.min(0.055, reihe ? b0 : b0 * (0.85 + r() * 0.3)); if (p + br > ende) return; const hh = reihe ? grund : THREE.MathUtils.clamp(grund + (r() - 0.5) * 0.075, 0.165, 0.29), tt = 0.125 + hh * 0.2 + (reihe ? 0 : (r() - 0.5) * 0.02); setz(p + br / 2, br - 0.0012, hh, tt, new THREE.Color(c).multiplyScalar(reihe ? 1 : 0.8 + r() * 0.4).getHex(), 0); p += br; }
    if (r() < 0.035 && p < ende - 0.16) { const hh = 0.21; setz(p + 0.062, 0.022, hh, 0.16, c, 0.24); p += 0.076 + r() * 0.05; }
  }
  if (p < e - 0.09 && p > a) setz(p + 0.06, 0.02, 0.215, 0.165, BUCHFARBEN[Math.floor(r() * BUCHFARBEN.length)], 0.22); // das letzte lehnt
}
/** Regal mit Büchern. */
export function regal(b: Bauer, x: number, y: number, z: number, l: number, laengs: 'x' | 'z', beidseitig: boolean, h: number, r: () => number, vorn: 1 | -1 = 1) {
  for (let i = 0, k = Math.max(1, Math.round(l / 1.8)); i < k; i++) { const p = ((i + 0.5) / k - 0.5) * l; merke('regal', x + (laengs === 'x' ? p : 0), y, z + (laengs === 'x' ? 0 : p), 1.2, 0); }
  const t = beidseitig ? 0.6 : 0.32, X = laengs === 'x', H: BauOpt = { ...deko, stoff: 'holz' };
  const q = (p: number, yy: number, c: number, lx: number, hh: number, tt: number, f: number, o: BauOpt = deko) => b.box(x + (X ? p : c), yy, z + (X ? c : p), X ? lx : tt, hh, X ? tt : lx, f, o);
  q(0, y, 0, l - 0.01, h - 0.012, beidseitig ? 0.03 : 0.02, 0xb07c44, H);
  b.kollision(x, y + h / 2, z, X ? l : t, h, X ? t : l, undefined, true);
  const seg = Math.max(1, Math.round(l / 0.95));
  for (let i = 0; i <= seg; i++) q(-l / 2 + (i * l) / seg, y, 0, 0.03, h, t, F.ERLE, H);
  const f = Math.round(h / 0.37), alle = buecher();
  for (let i = 0; i <= f; i++) {
    const yy = y + 0.05 + (i * (h - 0.08)) / f; q(0, yy, 0, l, 0.025, t, F.ERLE, H);
    if (i === f) break;
    const fach = l / seg, seiten = beidseitig ? [-1, 1] : [vorn];
    for (const s of seiten) for (let j = 0; j < seg; j++) buchreihe(-l / 2 + j * fach + 0.018, -l / 2 + (j + 1) * fach - 0.018, r, (p, br, hh, tt, fa, kipp) => {
      const v = s, c = v * (t / 2 - 0.03 - tt / 2); buch(alle, x + (X ? p : c), yy + 0.025, z + (X ? c : p), X ? (v > 0 ? 0 : Math.PI) : (v * Math.PI) / 2, br, hh, tt, fa, X ? (v > 0 ? kipp : -kipp) : v > 0 ? -kipp : kipp); });
  }
  stelleBuecher(b, alle);
}

/** Sessel und Sofas mit weichen Kanten. */
export function sofa(b: Bauer, x: number, y: number, z: number, d: number, br: number, farbe: number) {
  merke('sofa', x, y, z, 0.6, d, 0.42);
  const p = lokal(x, y, z, d), dk = new THREE.Color(farbe).multiplyScalar(0.85).getHex(), o: BauOpt = { ...deko, drehung: d, stoff: 'gewebe' }, n = Math.max(1, Math.round(br / 0.75));
  const q = (dx: number, dy: number, dz: number, w: number, h: number, t: number, f: number, e = 0.06) => { const [a, , c] = p(dx, 0, dz); b.box(a, y + dy, c, w, h, t, f, { ...o, rund: e }); };
  q(0, 0.08, 0, br, 0.26, 0.82, dk); q(0, 0.3, 0.34, br, 0.52, 0.2, dk, 0.08);
  for (const s of [-1, 1]) q(s * (br / 2 + 0.07), 0.08, 0, 0.18, 0.54, 0.84, dk, 0.07);
  for (let i = 0; i < n; i++) q(-br / 2 + ((i + 0.5) * br) / n, 0.32, -0.06, br / n - 0.02, 0.15, 0.66, farbe, 0.06);
  b.kollision(x, y + 0.3, z, br + 0.3, 0.6, 0.85, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, d, 0)), true);
}

/** Bildschirm, Tastatur und Maus. */
export function computer(b: Bauer, x: number, y: number, z: number, d: number) {
  merke('computer', x, y, z, 0.3, d);
  const p = lokal(x, y, z, d), o: BauOpt = { ...deko, drehung: d }, q = (dx: number, dy: number, dz: number, w: number, h: number, t: number, f: number, e: BauOpt = {}) => { const [a, , c] = p(dx, 0, dz); b.box(a, y + dy, c, w, h, t, f, { ...o, ...e }); };
  q(0, 0, -0.14, 0.22, 0.015, 0.18, 0x2a2d32); q(0, 0, -0.16, 0.05, 0.2, 0.03, 0x2a2d32); q(0, 0.12, -0.13, 0.54, 0.33, 0.03, 0x1f2226); q(0, 0.137, -0.112, 0.51, 0.295, 0.004, 0x9cc4e4, { art: 'leucht' });
  { // Arbeitsfläche mit Leiste, Fenster und Text, damit der Schirm nicht leer leuchtet
    const L: BauOpt = { art: 'leucht' }, s = Math.abs(Math.round(x * 7 + z * 13)) % 3, z1 = -0.1095, z2 = -0.1085; q(0, 0.137, z1, 0.51, 0.014, 0.001, 0x27313c, L); for (let i = 0; i < 6; i++) q(-0.05 + i * 0.02, 0.1405, z2, 0.009, 0.007, 0.001, [0x3f77b5, 0xd9a432, 0x6a9a4a, 0xc9502f, 0xe8e8e4, 0x574a63][i], L);
    q(s === 1 ? -0.06 : 0.03, 0.168, z1, 0.36, 0.236, 0.001, 0xf4f4f0, L); q(s === 1 ? -0.06 : 0.03, 0.39, z2, 0.36, 0.014, 0.001, 0x2f5f86, L); const m = s === 1 ? -0.06 : 0.03;
    if (s < 2) for (let i = 0; i < 11; i++) { const w = i === 0 ? 0.13 : i % 5 === 4 ? 0.12 : 0.23 + ((i * 37 + s * 11) % 5) * 0.012; q(m - 0.15 + w / 2, 0.368 - i * 0.0165, z2, w, i ? 0.0045 : 0.009, 0.001, i ? 0x8b9096 : 0x2b3036, L); }
    else { for (let i = 0; i < 7; i++) q(m - 0.13 + i * 0.043, 0.19, z2, 0.026, 0.03 + ((i * 53) % 7) * 0.02, 0.001, i % 3 === 1 ? 0xd9a432 : 0x3f77b5, L); q(m, 0.187, z2, 0.31, 0.002, 0.001, 0x6b7076, L); }
  }
  for (let r = 0; r < 4; r++) q(-0.025, 0.018, 0.075 + r * 0.03, 0.35, 0.003, 0.023, 0x4a4f57); // Tastenreihen
  q(0, 0, 0.12, 0.42, 0.018, 0.14, 0x34383e); q(0.3, 0, 0.12, 0.06, 0.025, 0.1, 0x34383e);
}

/** Zettel und Bücher auf einem Tisch. */
export function kram(b: Bauer, x: number, y: number, z: number, saat: number) {
  const f = [0x94463c, 0x4a6680, 0xb39a5a, 0x50705f, 0x665a78], w = ((saat * 37) % 100) / 100 - 0.5;
  if (saat % 4 === 1) for (const s of [-1, 1]) { b.box(x + s * 0.102 * Math.cos(w), y, z - s * 0.102 * Math.sin(w), 0.2, 0.007, 0.28, 0xece8dc, { ...deko, drehung: w, kippZ: s * 0.02 }); for (let i = 0; i < 6; i++) { const u = -0.1 + i * 0.034, c = s * 0.102; if (s < 0 || i < 3) b.box(x + c * Math.cos(w) + u * Math.sin(w), y + 0.0075, z - c * Math.sin(w) + u * Math.cos(w), 0.15, 0.001, 0.003, 0x6a7c96, { ...deko, drehung: w }); } } // aufgeschlagenes Heft
  else b.box(x, y, z, 0.21, 0.004, 0.297, 0xefece2, { ...deko, drehung: w });
  if (saat % 5 === 2) { b.zylinder(x - 0.23, y, z - 0.14, 0.032, 0.034, 0.17, [0x5d7079, 0x7c8a80, 0x3b4550][saat % 3], { ...deko, seiten: 14, stoff: 'metall' }); b.zylinder(x - 0.23, y + 0.17, z - 0.14, 0.02, 0.026, 0.035, 0x24272b, { ...deko, seiten: 12 }); } // Trinkflasche
  if (saat % 2) b.box(x + 0.27, y, z - 0.03, 0.18, 0.022, 0.25, f[saat % 5], { ...deko, drehung: -w * 1.4 });
  if (saat % 3 === 0) { b.box(x - 0.25, y, z + 0.05, 0.2, 0.045, 0.07, f[(saat + 2) % 5], { ...deko, drehung: w * 2, stoff: 'gewebe', rund: 0.018 }); }
  b.stab([x - 0.03, y + 0.01, z + 0.12], [x + 0.1, y + 0.01, z + 0.05], 0.008, f[(saat + 1) % 5], { ...deko, seiten: 5 });
}

/** Schulrucksack am Boden. */
export function rucksack(b: Bauer, x: number, y: number, z: number, d: number, farbe: number) {
  merke('rucksack', x, y, z, 0.4, d);
  // Lehnt mit dem Rücken (+z) an etwas. Alle Teile kippen gemeinsam um die hintere Unterkante.
  const K = 0.14, dunkel = new THREE.Color(farbe).multiplyScalar(0.72).getHex(), GURT = 0x17191c, p = lokal(x, y, z, d), kc = Math.cos(K), ks = Math.sin(K);
  const o = (dx: number, dy: number, dz: number) => p(dx, dy * kc - (dz - 0.09) * ks, dy * ks + (dz - 0.09) * kc + 0.09);
  const q = (dx: number, dy: number, dz: number, br: number, h: number, t: number, f: number, rund: number) => { const [a, m, c] = o(dx, dy + h / 2, dz); b.box(a, m - h / 2, c, br, h, t, f, { ...deko, drehung: d, kippX: K, rund, stoff: 'gewebe' }); };
  q(0, 0, 0, 0.29, 0.34, 0.16, farbe, 0.045); q(0, 0.27, 0.005, 0.27, 0.13, 0.145, farbe, 0.06); // Korpus, schmaler Deckel
  q(0, 0.035, -0.095, 0.235, 0.17, 0.05, dunkel, 0.02); q(0, 0.175, -0.121, 0.19, 0.008, 0.006, GURT, 0); q(0, 0.245, -0.082, 0.24, 0.008, 0.006, GURT, 0); // Fronttasche und Zippverschlüsse
  for (const s of [-1, 1]) { b.stab(o(s * 0.08, 0.35, 0.075), o(s * 0.1, 0.2, 0.115), 0.026, GURT, { ...deko, stoff: 'gewebe' }); b.stab(o(s * 0.1, 0.2, 0.115), o(s * 0.115, 0.04, 0.085), 0.02, GURT, { ...deko, stoff: 'gewebe' }); q(s * 0.15, 0.03, 0, 0.03, 0.13, 0.1, dunkel, 0.013); }
  b.stab(o(-0.035, 0.385, 0.05), o(-0.022, 0.425, 0.055), 0.012, GURT, deko); b.stab(o(-0.022, 0.425, 0.055), o(0.022, 0.425, 0.055), 0.012, GURT, deko); b.stab(o(0.022, 0.425, 0.055), o(0.035, 0.385, 0.05), 0.012, GURT, deko);
}
