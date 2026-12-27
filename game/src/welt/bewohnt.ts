// Was Gänge und Klassen bewohnt aussehen lässt: Garderoben mit Jacken, Turnsackerln und Hausschuhen, Zettel und
// Schülerarbeiten an der Wand, Korktafeln, Ablagen, Papierkörbe. Alles in gedeckten Farben und an echten Wänden.
// Die Dinge stecken im verschmolzenen Netz des Raums. Alle Zettel teilen sich ein Bild, jede Gruppe ist ein Zeichenaufruf.

import * as THREE from 'three';
import { Bauer, pseudoZufall, SCHRIFT, type BauOpt } from './bauer';
import { deko, F, type Haenge } from './moebel';
import { merke } from './stellen';
import { ortZahl, stelleScan } from './scans';
import { belege } from './stoffe';

const { PI, sin, cos } = Math;
/** Farben von Kleidung, wie sie an einer Garderobe wirklich hängen: viel Dunkel, wenig Farbe */
const KLEIDER = [0x272c36, 0x33404f, 0x4b3f36, 0x3f4a3e, 0x5c3230, 0x6f6a62, 0x1f2226, 0x4d5b6b, 0x7a6a52, 0x434650];
export const TASCHEN = [0x2b3440, 0x3d4a5c, 0x5a2f2c, 0x3f4f45, 0x22262b, 0x6b6660];

/** Punkt vor einer Wand: dx nach rechts (von vorne gesehen), dz in den Raum */
const vor = (x: number, y: number, z: number, n: number) => (dx: number, dy: number, dz: number): [number, number, number] => [x + dx * cos(n) + dz * sin(n), y + dy, z - dx * sin(n) + dz * cos(n)];
const lage = (o: [number, number, number], n: number, s = 1, kipp = 0) => new THREE.Matrix4().compose(new THREE.Vector3(...o), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, n, kipp, 'YXZ')), new THREE.Vector3(s, s, s));

// ---------- Stoff, der hängt ----------
/** Schlauch aus Ringen von oben nach unten: [Höhe, halbe Breite, halbe Tiefe, Mitte x, Mitte z] */
function schlauch(ringe: number[][], N: number, falten = 0, phase = 0, hang = 0): THREE.BufferGeometry {
  const p: number[] = [], ix: number[] = [];
  ringe.forEach(([y, a, b, mx = 0, mz = 0], r) => {
    const t = r / (ringe.length - 1);
    for (let i = 0; i < N; i++) {
      const w = (i / N) * PI * 2, s = sin(w), c = cos(w), k = 1 + falten * t * (sin(w * 5 + phase + t * 2.4) + 0.5 * sin(w * 3 - phase));
      const x = Math.sign(s) * Math.pow(Math.abs(s), 0.8) * a * k;
      p.push(mx + x, y - hang * Math.abs(x) * (1 - t), Math.max(0.004, mz + Math.sign(c) * Math.pow(Math.abs(c), 0.8) * b * k));
      if (r) { const u = r * N + i, v = r * N + ((i + 1) % N), o = u - N, q = v - N; ix.push(o, u, q, q, u, v); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
interface Stueck { leib: THREE.BufferGeometry[]; lang: number }
let schnitte: Stueck[] | null = null, sack: THREE.BufferGeometry | null = null;
/** Drei Schnitte: gesteppte Winterjacke, Mantel, Kapuzenweste. Aufgehängt am Aufhänger, darum fallen die Schultern. */
function kleidung(): Stueck[] {
  if (schnitte) return schnitte;
  const aermel = (l: number, d: number, ph: number) => [-1, 1].map((s) => schlauch([[-0.1, 0.03, 0.03, s * 0.15, 0.06], [-0.16, d, d, s * 0.19, 0.065], [-0.32, d * 0.95, d, s * 0.215, 0.075], [-l * 0.8, d * 0.85, d * 0.9, s * 0.21, 0.095], [-l, d * 0.72, d * 0.75, s * 0.2, 0.11]], 8, 0.05, ph + s));
  const leib = (l: number, br: number, t: number, stepp: number, ph: number) => {
    const r: number[][] = [[0.0, 0.03, 0.02, 0, 0.03], [-0.035, 0.075, 0.04, 0, 0.045], [-0.075, 0.15, 0.05, 0, 0.055]], n = stepp ? 11 : 6;
    for (let i = 1; i <= n; i++) { const u = i / n, st = stepp && i % 2 ? -stepp : 0; r.push([-0.075 - u * (l - 0.075), 0.17 + (br - 0.17) * Math.min(1, u * 2.2) + st, t * (0.75 + 0.4 * u) + st * 0.8, 0, 0.055 + t * 0.35 * u]); }
    return schlauch(r, 12, stepp ? 0.018 : 0.055, ph, 0.5);
  };
  const kapuze = schlauch([[0.015, 0.05, 0.03, 0, 0.05], [-0.03, 0.1, 0.055, 0, 0.07], [-0.12, 0.115, 0.07, 0, 0.085], [-0.2, 0.07, 0.05, 0, 0.09], [-0.235, 0.012, 0.012, 0, 0.09]], 10, 0.03, 1);
  schnitte = [
    { leib: [leib(0.66, 0.225, 0.085, 0.012, 0.4), ...aermel(0.62, 0.058, 0.3), kapuze], lang: 0.66 },
    { leib: [leib(0.92, 0.215, 0.07, 0, 1.7), ...aermel(0.66, 0.05, 1.1)], lang: 0.92 },
    { leib: [leib(0.6, 0.2, 0.06, 0, 2.9), ...aermel(0.6, 0.046, 2.2), kapuze], lang: 0.6 },
  ];
  return schnitte;
}
/** Ein Kleidungsstück an einem Haken. o = Haken */
function haengt(b: Bauer, o: [number, number, number], n: number, art: number, farbe: number, s = 1, kipp = 0) {
  const k = kleidung()[art], S: BauOpt = { ...deko, stoff: 'gewebe' }, M = lage(o, n, s, kipp), dunkel = new THREE.Color(farbe).multiplyScalar(0.8).getHex();
  k.leib.forEach((g, i) => b.form(g, M, i === 3 ? dunkel : farbe, S));
  const p = vor(o[0], o[1], o[2], n), t = art === 1 ? 0.16 : art ? 0.135 : 0.165; // Zippverschluss oder Knopfleiste
  b.stab(p(0.004, -0.2 * s, t * 0.86 * s), p(0.004, -(k.lang - 0.03) * s, t * s), 0.011, art === 1 ? dunkel : 0x8e8c86, { ...deko, seiten: 4 });
}
/** Turnsackerl mit Schnur */
function beutel(b: Bauer, o: [number, number, number], n: number, farbe: number, s = 1) {
  sack ??= schlauch([[-0.2, 0.02, 0.02, 0, 0.05], [-0.225, 0.035, 0.03, 0, 0.055], [-0.27, 0.1, 0.05, 0, 0.065], [-0.38, 0.135, 0.075, 0, 0.08], [-0.52, 0.145, 0.085, 0, 0.09], [-0.6, 0.11, 0.07, 0, 0.085], [-0.625, 0.02, 0.02, 0, 0.08]], 11, 0.05, 0.8);
  b.form(sack, lage(o, n, s), farbe, { ...deko, stoff: 'gewebe' });
  const p = vor(o[0], o[1], o[2], n); for (const k of [-1, 1]) b.stab(p(0, 0, 0.03), p(k * 0.03 * s, -0.22 * s, 0.05), 0.007, 0xb9b2a2, { ...deko, seiten: 4 });
}
/** Ein Paar Hausschuhe oder Turnschuhe, Spitze in den Raum */
function schuhe(b: Bauer, x: number, y: number, z: number, n: number, farbe: number, schief: number) {
  const p = vor(x, y, z, n), hell = farbe === 0x1f2226 ? 0xc9c5ba : 0x2c2a28;
  for (const k of [-1, 1]) {
    const w = n + schief * (k > 0 ? 1 : 0.4), [ax, , az] = p(k * 0.055, 0, 0), q = vor(ax, y, az, w), o: BauOpt = { ...deko, drehung: w, stoff: 'gewebe' };
    b.box(ax, y, az, 0.088, 0.022, 0.25, hell, { ...o, stoff: 'glatt', rund: 0.01 });
    const [hx, , hz] = q(0, 0, -0.05), [vx, , vz] = q(0, 0, 0.065); b.box(hx, y + 0.02, hz, 0.08, 0.062, 0.14, farbe, { ...o, rund: 0.026 }); b.box(vx, y + 0.018, vz, 0.082, 0.04, 0.115, farbe, { ...o, rund: 0.019 });
  }
}

export interface Garderobe { saat: number; l?: number; hoch?: number; /** Anteil belegter Haken */ voll?: number; /** nur weiße Mäntel, für das Labor */ kittel?: boolean; rost?: boolean }
/**
 * Hakenleiste an einer Wand, Mitte (x, z), y = Boden, n = Richtung in den Raum. Darunter ein flacher Rost mit Schuhen.
 * Bleibt unter 30 cm Tiefe und hat keine Sperre: Niemand bleibt daran hängen.
 */
export function garderobe(b: Bauer, x: number, y: number, z: number, n: number, { saat, l = 2.4, hoch = 1.56, voll = 0.62, kittel = false, rost = true }: Garderobe) {
  const r = pseudoZufall(saat * 97 + 13), p = vor(x, y, z, n), H = Math.round(l / 0.28), ab = l / H, D: BauOpt = { ...deko, drehung: n };
  { const [a, c, d] = p(0, hoch - 0.055, 0.014); b.box(a, c, d, l, 0.12, 0.024, F.ERLE, { ...D, stoff: 'holz', rund: 0.006 }); }
  let vorher = false;
  for (let i = 0; i < H; i++) {
    const dx = -l / 2 + (i + 0.5) * ab, o = p(dx, hoch - 0.01, 0.055);
    b.stab(p(dx, hoch - 0.012, 0.02), o, 0.014, F.STAHL, { ...deko, seiten: 5 }); b.stab(o, p(dx, hoch + 0.03, 0.07), 0.014, F.STAHL, { ...deko, seiten: 5 }); b.stab(p(dx, hoch - 0.03, 0.026), p(dx, hoch - 0.055, 0.05), 0.012, F.STAHL, { ...deko, seiten: 5 });
    const w = r(), farbe = KLEIDER[Math.floor(r() * KLEIDER.length)], u = r();
    if (w > voll + (vorher ? -0.12 : 0.15)) { vorher = false; continue; }
    vorher = true;
    const haken = p(dx + (u - 0.5) * 0.02, hoch - 0.012, 0.012);
    if (kittel) haengt(b, haken, n, 1, 0xdedcd2, 1.02 + u * 0.08, (u - 0.5) * 0.05);
    else if (w < voll * 0.24) beutel(b, haken, n, KLEIDER[Math.floor(r() * KLEIDER.length)], 0.95 + u * 0.2);
    else haengt(b, haken, n, [0, 2, 0, 1, 2][Math.floor(r() * 5)], farbe, 0.9 + u * 0.16, (u - 0.5) * 0.09);
  }
  if (!rost) return;
  for (const t of [0.07, 0.15, 0.23]) b.stab(p(-l / 2 + 0.06, 0.09, t), p(l / 2 - 0.06, 0.09, t), 0.016, F.STAHL, { ...deko, seiten: 5 });
  for (const s of [-1, 0, 1]) { const q = s * (l / 2 - 0.1); b.stab(p(q, 0.09, 0.03), p(q, 0.09, 0.27), 0.02, F.STAHL, { ...deko, seiten: 5 }); for (const t of [0.05, 0.25]) b.stab(p(q, 0, t), p(q, 0.09, t), 0.02, F.STAHL, { ...deko, seiten: 5 }); }
  for (let q = -l / 2 + 0.24; q < l / 2 - 0.15; q += 0.26 + r() * 0.2) { if (r() < 0.36) continue; const unten = r() < 0.18, [sx, sy, sz] = p(q, unten ? 0.002 : 0.1, unten ? 0.36 : 0.155); schuhe(b, sx, sy, sz, n, KLEIDER[Math.floor(r() * KLEIDER.length)], (r() - 0.5) * (unten ? 0.9 : 0.3)); }
}
/** Jacke über einer Sessellehne; d wie bei stuhl(), d = 0: Lehne bei +z */
export function jackeAmSessel(b: Bauer, x: number, y: number, z: number, d: number, i: number) { haengt(b, vor(x, y, z, d)(0, 0.9, 0.215), d, 2, KLEIDER[(i * 3 + 1) % KLEIDER.length], 0.94, 0.03); }

// ---------- Papier: ein Bild für alle Zettel ----------
type G = CanvasRenderingContext2D;
const SP = 6, ZE = 4, CB = 170, CH = 240, T = '#2b333b', H0 = (100 * CH) / CB; // gezeichnet wird mit Breite 100
const zeile = (g: G, t: string, x: number, y: number, gr: number, f = T, d = 500, mitte = false) => { g.fillStyle = f; g.font = `${d} ${gr}px ${SCHRIFT}`; g.textAlign = mitte ? 'center' : 'left'; g.fillText(t, x, y); g.textAlign = 'left'; };
const striche = (g: G, x: number, y: number, b: number, n: number, ab: number, f: string, lw: number, saat: number) => { const r = pseudoZufall(saat); g.strokeStyle = f; g.lineWidth = lw; for (let i = 0; i < n; i++) { const e = x + b * (i === n - 1 ? 0.45 : 0.82 + r() * 0.18), q = y + i * ab; g.beginPath(); g.moveTo(x, q); for (let u = x + 3; u <= e; u += 3) g.lineTo(u, q + (r() - 0.5) * lw * 1.6); g.stroke(); } };
const linien = (g: G, ab: number, f: string) => { g.strokeStyle = f; g.lineWidth = 0.35; for (let y = 20; y < H0 - 6; y += ab) { g.beginPath(); g.moveTo(4, y); g.lineTo(96, y); g.stroke(); } };
const wasch = (g: G, f: string[], y0: number, y1: number) => { const v = g.createLinearGradient(0, y0, 0, y1); f.forEach((c, i) => v.addColorStop(i / (f.length - 1), c)); g.fillStyle = v; g.fillRect(8, y0, 84, y1 - y0); };
const huegel = (g: G, y: number, z: number, f: string, saat: number) => { const r = pseudoZufall(saat), a = r() * 6; g.fillStyle = f; g.beginPath(); g.moveTo(8, 112); for (let x = 8; x <= 92; x += 3) g.lineTo(x, y + sin(x * 0.07 + a) * z + sin(x * 0.17 + a * 2) * z * 0.4); g.lineTo(92, 112); g.fill(); };
/** Name unter der Arbeit: nur ein Schnörkel, keine echten Namen */
const signiert = (g: G, saat: number) => striche(g, 62, H0 - 9, 26, 1, 5, '#6a6f74', 1, saat);
const tabelle = (g: G, y0: number, sp: number, ze: number, f: (i: number, k: number) => string | null) => { const b = 88 / sp, h = (H0 - 8 - y0) / ze; for (let i = 0; i < sp; i++) for (let k = 0; k < ze; k++) { const c = f(i, k); if (c) { g.fillStyle = c; g.fillRect(6 + i * b, y0 + k * h, b, h); } g.strokeStyle = '#9aa0a4'; g.lineWidth = 0.5; g.strokeRect(6 + i * b, y0 + k * h, b, h); } };
const BLAETTER: ((g: G) => void)[] = [
  /* 0 */ (g) => { zeile(g, 'Stundenplan', 6, 14, 10, T, 700); tabelle(g, 22, 6, 9, (i, k) => (!i || !k ? '#dfe2e0' : ['#cfdbe2', '#e4dcc4', '#d3dccb', null, '#dfd0cd'][(i * 3 + k * 5 + i * k) % 5])); ['Mo', 'Di', 'Mi', 'Do', 'Fr'].forEach((t, i) => zeile(g, t, 28 + i * 14.7, 31, 6, T, 600, true)); },
  /* 1 */ (g) => { zeile(g, 'Supplierungen', 6, 14, 9.5, T, 700); striche(g, 6, 20, 40, 1, 1, '#8a9096', 0.8, 3); tabelle(g, 28, 4, 8, (_, k) => (k ? null : '#d6dade')); for (let k = 1; k < 7; k++) for (let i = 0; i < 4; i++) if ((k * 3 + i) % 5) striche(g, 9 + i * 22, 30 + k * 13.2 + 5, 15, 1, 1, '#4a525a', 1.1, k * 9 + i); },
  /* 2 */ (g) => { zeile(g, 'Unsere Regeln', 8, 17, 10.5, '#34506b', 700); ['Wir hören zu.', 'Jacken an den Haken.', 'Tafel löschen!', 'Fragen ist erlaubt.', 'Müll trennen.'].forEach((t, i) => { zeile(g, `${i + 1}.`, 8, 38 + i * 19, 7.4, '#8a4a3c', 700); zeile(g, t, 17, 38 + i * 19, 7, T, 500); }); },
  /* 3 */ (g) => { wasch(g, ['#a9bcc6', '#dfdccb'], 8, 60); huegel(g, 52, 6, '#8d9c94', 2); huegel(g, 66, 5, '#77876a', 5); huegel(g, 82, 4, '#9a8a5c', 9); g.fillStyle = '#5d4a38'; for (const [x, h] of [[24, 24], [70, 18]]) { g.fillRect(x, 82 - h, 2, h); g.beginPath(); g.fillStyle = '#5c6e4c'; g.ellipse(x + 1, 80 - h, 9, 11, 0, 0, 7); g.fill(); g.fillStyle = '#5d4a38'; } zeile(g, 'Aquarell', 8, H0 - 8, 5, '#6a6f74'); signiert(g, 4); },
  /* 4 */ (g) => { g.fillStyle = '#d9cfba'; g.fillRect(8, 8, 84, 104); g.fillStyle = '#8f7a5e'; g.fillRect(8, 78, 84, 34); g.fillStyle = '#5e7480'; g.beginPath(); g.moveTo(30, 34); g.lineTo(46, 34); g.quadraticCurveTo(45, 48, 56, 62); g.quadraticCurveTo(58, 84, 38, 86); g.quadraticCurveTo(18, 84, 21, 62); g.quadraticCurveTo(31, 48, 30, 34); g.fill(); for (const [x, y, f] of [[64, 82, '#9a4a38'], [76, 86, '#a8843f'], [60, 91, '#7c8a4c']] as const) { g.fillStyle = f; g.beginPath(); g.arc(x, y, 8.5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,250,235,.28)'; g.beginPath(); g.arc(x - 3, y - 3, 3, 0, 7); g.fill(); } zeile(g, 'Stillleben', 8, H0 - 8, 5, '#6a6f74'); signiert(g, 8); },
  /* 5 */ (g) => { g.fillStyle = '#e6e0d2'; g.fillRect(8, 8, 84, 104); const f = ['#8a9aa4', '#c2ae8a', '#7a5a4c', '#5b6a74', '#d3c7ae', '#a27a5e']; const r = pseudoZufall(31); for (let i = 0; i < 26; i++) { const x = 20 + r() * 60, y = 18 + r() * 84; g.fillStyle = f[i % 6]; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.3) * 30, y + (r() - 0.5) * 30); g.lineTo(x + (r() - 0.5) * 24, y + r() * 28); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#2b2b2b'; g.lineWidth = 1.1; g.beginPath(); g.ellipse(50, 58, 25, 36, 0.06, 0, 7); g.moveTo(50, 40); g.lineTo(44, 66); g.lineTo(53, 67); g.moveTo(38, 80); g.lineTo(60, 78); g.stroke(); for (const x of [38, 61]) { g.beginPath(); g.ellipse(x, 48, 6, 3.4, 0, 0, 7); g.stroke(); } signiert(g, 12); },
  /* 6 */ (g) => { g.strokeStyle = '#c8d2d8'; g.lineWidth = 0.35; for (let i = 0; i <= 18; i++) { g.beginPath(); g.moveTo(5 + i * 5, 24); g.lineTo(5 + i * 5, 114); g.moveTo(5, 24 + i * 5); g.lineTo(95, 24 + i * 5); g.stroke(); } g.strokeStyle = T; g.lineWidth = 1; g.beginPath(); g.moveTo(50, 24); g.lineTo(50, 114); g.moveTo(5, 94); g.lineTo(95, 94); g.stroke(); g.strokeStyle = '#8a3f35'; g.lineWidth = 1.5; g.beginPath(); for (let x = -3.6; x <= 3.6; x += 0.1) g.lineTo(50 + x * 10, 94 - x * x * 5); g.stroke(); zeile(g, 'y = ½ x²', 8, 16, 10, T, 600); striche(g, 8, 124, 70, 2, 7, '#6a7178', 0.9, 6); },
  /* 7 */ (g) => { linien(g, 7, '#b9c9d6'); zeile(g, 'Mein Schulweg', 10, 16, 8, '#2f4a78', 600); striche(g, 10, 26, 76, 13, 7, '#35507c', 1, 11); g.strokeStyle = '#a34a42'; g.lineWidth = 1; for (const [x, y] of [[40, 48], [22, 76], [60, 97]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y); g.moveTo(90, y - 4); g.lineTo(93, y); g.stroke(); } zeile(g, 'Sehr gut!', 52, 130, 8, '#a34a42', 600); },
  /* 8 */ (g) => { g.fillStyle = '#efe9da'; g.fillRect(0, 0, 100, H0); zeile(g, 'Schachklub', 50, 17, 12, T, 800, true); for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { g.fillStyle = (i + k) % 2 ? '#6b5a48' : '#d8c8a6'; g.fillRect(20 + i * 10, 26 + k * 10, 10, 10); } zeile(g, 'Mitspielen dürfen alle.', 50, 100, 6.6, T, 500, true); g.strokeStyle = '#8a8478'; g.lineWidth = 0.5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(5 + i * 11.2, 114); g.lineTo(5 + i * 11.2, H0); g.stroke(); } g.fillStyle = '#7b7568'; for (const i of [1, 4, 5]) g.fillRect(5.4 + i * 11.2, 114, 10.4, 30); },
  /* 9 */ (g) => { g.fillStyle = '#ece3b8'; g.fillRect(0, 0, 100, H0); zeile(g, 'Verloren!', 10, 26, 16, '#6b332b', 800); zeile(g, 'Linker Handschuh,', 10, 46, 8, T, 600); zeile(g, 'dunkelblau', 10, 58, 8, T, 600); g.fillStyle = '#33415c'; g.beginPath(); g.moveTo(34, 118); g.lineTo(34, 96); g.lineTo(22, 86); g.quadraticCurveTo(20, 78, 28, 80); g.lineTo(38, 88); g.lineTo(38, 74); g.quadraticCurveTo(50, 64, 62, 74); g.lineTo(62, 118); g.fill(); },
  /* 10 */ (g) => { zeile(g, 'Speiseplan', 8, 16, 11, '#4a5a3c', 700); ['Mo', 'Di', 'Mi', 'Do', 'Fr'].forEach((t, i) => { zeile(g, t, 8, 38 + i * 20, 7, '#8a4a3c', 700); zeile(g, ['Gemüselasagne', 'Linsen, Knödel', 'Kürbiscremesuppe', 'Reisfleisch', 'Kaiserschmarrn'][i], 22, 38 + i * 20, 7.2); striche(g, 22, 44 + i * 20, 40, 1, 1, '#a0a49a', 0.7, i + 20); }); },
  /* 11 */ (g) => { zeile(g, 'Schularbeiten', 6, 15, 10, T, 700); tabelle(g, 24, 7, 6, (i, k) => (i > 4 ? '#e2e2de' : [[2, 1], [0, 2], [3, 4]].some(([a, c]) => a === i && c === k) ? '#c99a8c' : null)); for (let k = 0; k < 5; k++) for (let i = 0; i < 7; i++) zeile(g, String(1 + k * 7 + i > 31 ? 1 + k * 7 + i - 31 : 1 + k * 7 + i), 8 + i * 12.57, 31 + k * 18.2, 4.6, '#5a6167'); },
  /* 12 */ (g) => { g.fillStyle = '#3d4f5e'; g.fillRect(0, 0, 100, H0); zeile(g, 'Redewettbewerb', 50, 34, 11.5, '#efe9da', 800, true); g.fillStyle = '#c9b27a'; g.beginPath(); g.arc(50, 70, 13, 0, 7); g.fill(); g.fillStyle = '#efe9da'; g.fillRect(48.4, 82, 3.2, 26); g.fillRect(38, 107, 24, 3); zeile(g, 'Trau dich.', 50, 126, 9, '#efe9da', 600, true); },
  /* 13 */ (g) => { zeile(g, 'Pflanzenzelle', 8, 14, 8.6, T, 700); g.fillStyle = '#c4cfae'; g.strokeStyle = '#6c7f54'; g.lineWidth = 2; g.beginPath(); g.roundRect(16, 26, 58, 78, 7); g.fill(); g.stroke(); g.fillStyle = '#d9e2e2'; g.beginPath(); g.ellipse(47, 72, 19, 24, 0.1, 0, 7); g.fill(); g.fillStyle = '#8c7a94'; g.beginPath(); g.arc(34, 42, 8, 0, 7); g.fill(); g.fillStyle = '#6f8a4e'; for (const [x, y] of [[60, 38], [24, 62], [68, 60], [24, 90], [66, 94]]) { g.beginPath(); g.ellipse(x, y, 5, 3, x, 0, 7); g.fill(); } g.strokeStyle = '#555'; g.lineWidth = 0.5; for (const y of [42, 60, 78, 94]) { g.beginPath(); g.moveTo(60, y); g.lineTo(80, y - 6); g.stroke(); striche(g, 81, y - 6, 15, 1, 1, '#4a525a', 1, y); } striche(g, 10, 116, 74, 3, 7, '#4a525a', 1, 23); },
  /* 14 */ (g) => { g.fillStyle = '#f0ead9'; g.fillRect(0, 0, 100, H0); g.strokeStyle = '#6e6a44'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(50, 116); g.quadraticCurveTo(47, 70, 54, 18); g.stroke(); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const y = 104 - i * 9.4, l = 24 - i * 1.9; g.fillStyle = i % 2 ? '#7d8258' : '#8f8a54'; g.beginPath(); g.moveTo(50, y); g.quadraticCurveTo(50 + s * l * 0.5, y - 11, 50 + s * l, y - 9); g.quadraticCurveTo(50 + s * l * 0.6, y + 1, 50, y); g.fill(); } g.fillStyle = '#d8d0bb'; g.fillRect(40, 92, 22, 3); zeile(g, 'Herbarium: Esche', 8, H0 - 8, 6, '#5a5648', 600); },
  /* 15 */ (g) => { linien(g, 7, '#c6d0d6'); g.strokeStyle = '#b9837c'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(50, 4); g.lineTo(50, H0 - 4); g.stroke(); zeile(g, 'Unit 5: words', 8, 15, 8, '#35507c', 600); (['weather', 'thunder', 'although', 'borrow', 'journey', 'quite', 'quiet'] as const).forEach((t, i) => { zeile(g, t, 8, 33.5 + i * 14, 7, '#35507c'); zeile(g, ['Wetter', 'Donner', 'obwohl', 'ausborgen', 'Reise', 'ziemlich', 'leise'][i], 54, 33.5 + i * 14, 7, '#4a525a'); }); },
  /* 16 Löscherschild */ (g) => { g.fillStyle = '#a8332b'; g.fillRect(0, 0, 100, H0); g.fillStyle = '#f2efe8'; g.fillRect(38, 50, 24, 60); g.beginPath(); g.arc(50, 50, 12, PI, 0); g.fill(); g.fillRect(46, 28, 8, 12); g.fillRect(30, 28, 26, 5); g.fillRect(28, 28, 5, 40); },
  /* 17 */ (g) => { g.fillStyle = '#d9cd96'; g.fillRect(0, 0, 100, H0); zeile(g, 'Bitte', 12, 40, 15, T, 600); zeile(g, 'Hausschuhe', 12, 62, 14, T, 700); zeile(g, 'anziehen', 12, 84, 15, T, 600); g.strokeStyle = '#8a4a3c'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(12, 92); g.quadraticCurveTo(45, 98, 78, 90); g.stroke(); },
  /* 18 */ (g) => { g.fillStyle = '#b9b39f'; g.fillRect(0, 0, 100, H0); g.strokeStyle = '#26292c'; const r = pseudoZufall(44); for (let k = 0; k < 7; k++) for (let i = 0; i < 5; i++) { const x = 14 + i * 18, y = 16 + k * 17; g.lineWidth = 0.8; for (let q = 1; q < 5; q++) { g.beginPath(); if ((i + k) % 2) g.arc(x, y, q * 1.9, 0, 7); else { const s = q * 1.8; g.rect(x - s, y - s, s * 2, s * 2); } g.stroke(); } if (r() < 0.3) { g.fillStyle = '#26292c'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } } },
  /* 19 */ (g) => { zeile(g, 'Bücherflohmarkt', 50, 17, 10, '#5a3a2c', 800, true); const f = ['#7d3f38', '#3f5873', '#b39a5e', '#47624f', '#574a63', '#a0683f', '#4b6b69']; let x = 14; f.forEach((c, i) => { const w = 8 + (i % 3) * 2, h = 52 + ((i * 7) % 5) * 4; g.fillStyle = c; g.fillRect(x, 100 - h, w, h); g.fillStyle = 'rgba(255,250,235,.55)'; g.fillRect(x + 2, 108 - h, w - 4, 3); x += w + 0.6; }); g.fillStyle = '#8a7358'; g.fillRect(8, 100, 84, 3); zeile(g, 'Bring mit, was du', 50, 116, 7, T, 500, true); zeile(g, 'schon gelesen hast.', 50, 126, 7, T, 500, true); },
  /* 20 */ (g) => { g.strokeStyle = '#3a3a3a'; g.lineWidth = 0.7; const X = 50, Y = 58; for (const [x, y] of [[8, 14], [92, 14], [92, 108], [8, 108]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); } for (const s of [1, 0.62, 0.36, 0.2]) g.strokeRect(X - 42 * s, Y - 44 * s, 84 * s, 94 * s); g.fillStyle = 'rgba(60,60,60,.16)'; g.beginPath(); g.moveTo(8, 108); g.lineTo(92, 108); g.lineTo(X + 8.4, Y + 10); g.lineTo(X - 8.4, Y + 10); g.fill(); zeile(g, 'Unser Gang, Fluchtpunkt', 8, H0 - 14, 5.4, '#6a6f74'); signiert(g, 15); },
  /* 21 */ (g) => { g.fillStyle = '#dfe3df'; g.fillRect(0, 0, 100, H0); zeile(g, 'Pausen-', 10, 24, 13, '#3d5148', 800); zeile(g, 'schlichtung', 10, 38, 13, '#3d5148', 800); striche(g, 10, 54, 76, 4, 8, '#4a525a', 1, 30); g.strokeStyle = '#3d5148'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(18, 112); g.lineTo(44, 100); g.lineTo(56, 104); g.moveTo(82, 112); g.lineTo(58, 98); g.lineTo(44, 106); g.stroke(); g.lineCap = 'butt'; },
  /* 22 */ (g) => { wasch(g, ['#2d3a4a', '#6d7f8c'], 8, 84); g.fillStyle = '#d9dde0'; g.fillRect(8, 84, 84, 28); g.fillStyle = '#e6e2d2'; g.beginPath(); g.arc(72, 26, 7, 0, 7); g.fill(); for (const [x, h] of [[24, 40], [40, 28], [58, 34], [80, 24]]) { g.fillStyle = '#2f4239'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, 90 - h + k * h * 0.22); g.lineTo(x - 5 - k * 3.4, 90 - h + (k + 1.7) * h * 0.26); g.lineTo(x + 5 + k * 3.4, 90 - h + (k + 1.7) * h * 0.26); g.fill(); } } zeile(g, 'Winterabend', 8, H0 - 8, 5, '#6a6f74'); signiert(g, 19); },
  /* 23 */ (g) => { zeile(g, 'Experiment 4', 8, 15, 8, T, 700); g.strokeStyle = '#4a525a'; g.lineWidth = 1; g.beginPath(); g.moveTo(36, 28); g.lineTo(36, 46); g.lineTo(22, 74); g.lineTo(62, 74); g.lineTo(48, 46); g.lineTo(48, 28); g.stroke(); g.fillStyle = 'rgba(110,130,140,.5)'; g.beginPath(); g.moveTo(29, 60); g.lineTo(55, 60); g.lineTo(62, 74); g.lineTo(22, 74); g.fill(); striche(g, 66, 36, 26, 4, 7, '#4a525a', 1, 40); striche(g, 8, 88, 82, 6, 7.4, '#35507c', 1, 41); },
];
export const ARBEITEN = [3, 4, 5, 14, 20, 22, 18, 13], ZETTEL = [0, 1, 11, 8, 9, 10, 12, 19, 21, 2], UNTERRICHT = [6, 7, 13, 15, 23, 14];
let blattStoff: THREE.MeshLambertMaterial | null = null;
/** Bis das gemeinsame Bild gezeichnet ist, zeigen alle Zettel die Papierfarbe */
function papier(): THREE.MeshLambertMaterial {
  if (blattStoff) return blattStoff;
  const leer = new THREE.DataTexture(new Uint8Array([0xe9, 0xe5, 0xd9, 255]), 1, 1); leer.colorSpace = THREE.SRGBColorSpace; leer.needsUpdate = true;
  return (blattStoff = belege(new THREE.MeshLambertMaterial({ map: leer }), { art: 'beide', stoff: null, welt: true }));
}
/** Bilder sind auf farbigen Karton geklebt */
const KARTON: Record<number, string> = { 3: '#5b6a70', 4: '#6d5644', 5: '#3a4148', 20: '#8a7d64', 22: '#4d5a4c', 13: '#7a8a6a' };
let gemalt = false;
function male() {
  if (gemalt) return; gemalt = true;
  { const c = document.createElement('canvas'); c.width = SP * CB; c.height = ZE * CH; const g = c.getContext('2d')!;
    // Ein Blatt je Bild: alle 24 auf einmal würden sichtbar stocken
    const eins = (i: number) => {
      const f = BLAETTER[i]; if (!f) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; papier().map = t; return; }
      g.save(); g.translate((i % SP) * CB, Math.floor(i / SP) * CH); g.beginPath(); g.rect(0, 0, CB, CH); g.clip(); g.fillStyle = KARTON[i] ?? ['#f8f6ef', '#f4f3ee', '#f7f2e6'][i % 3]; g.fillRect(0, 0, CB, CH); g.scale(CB / 100, CB / 100);
      if (KARTON[i]) { g.fillStyle = '#f3efe4'; g.fillRect(4.5, 4.5, 91, H0 - 9); } f(g);
      // Unten und rechts liegt der Rand im Schatten, sonst verschwindet weißes Papier auf der hellen Wand
      const kante = (x: number, y: number, b: number, h: number, a: number) => { g.fillStyle = `rgba(58,50,40,${a})`; g.fillRect(x, y, b, h); }; kante(0, H0 - 1.8, 100, 1.8, 0.42); kante(98.6, 0, 1.4, H0, 0.34); kante(0, 0, 0.8, H0, 0.16); kante(0, 0, 100, 0.8, 0.12);
      if (i !== 16) { g.fillStyle = i % 2 ? '#8f4a3e' : '#55636e'; g.beginPath(); g.arc(50, 4.4, 2.3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(49.3, 3.7, 0.8, 0, 7); g.fill(); }
      g.restore(); setTimeout(eins, 20, i + 1);
    };
    setTimeout(eins, 0, 0);
  }
}
/** [Blatt, dx, dy, Drehung, Größe]: Größe 1 = A4 hoch */
type Blatt = [nr: number, dx: number, dy: number, dreh?: number, gross?: number];
/** Mehrere Zettel an einer Wand, Mitte der Gruppe bei (x, y, z), n = Richtung in den Raum: ein einziges Netz */
export function zettel(haenge: Haenge, x: number, y: number, z: number, n: number, blaetter: Blatt[], ab = 0.012) {
  const p: number[] = [], u: number[] = [], nor: number[] = [], ix: number[] = [];
  blaetter.forEach(([nr, dx, dy, d = 0, s = 1], i) => {
    const hb = 0.105 * s, hh = 0.1485 * s, c = cos(d), q = sin(d), a = (nr % SP) / SP, o = 1 - Math.floor(nr / SP) / ZE;
    for (const [ex, ey] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { p.push(dx + ex * hb * c - ey * hh * q, dy + ex * hb * q + ey * hh * c, ab + i * 0.0012); nor.push(0, 0, 1); u.push(a + (ex > 0 ? 0.996 : 0.004) / SP, o - (ey > 0 ? 0.004 : 0.996) / ZE); }
    ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, papier()); m.name = 'zettel'; const nichts = m.onBeforeRender; m.onBeforeRender = () => { m.onBeforeRender = nichts; male(); };
  haenge(m, x, y, z, n);
}
/** Zettel locker verteilt: in Spalten, aber jeder in seiner eigenen Höhe und ein wenig schief */
export function streuzettel(haenge: Haenge, x: number, y: number, z: number, n: number, br: number, h: number, welche: number[], saat: number, gross = 1, ab = 0.012) {
  const r = pseudoZufall(saat * 71 + 3), sp = Math.max(1, Math.floor(br / (0.26 * gross))), ze = Math.max(1, Math.floor(h / (0.34 * gross))), L: Blatt[] = [], start = Math.floor(r() * welche.length);
  for (let k = 0; k < ze; k++) for (let i = 0; i < sp; i++) {
    const frei = sp * ze - k * sp - i, noch = welche.length - L.length; if (r() > Math.min(0.86, noch / frei)) continue; // jeder Zettel nur einmal je Wand
    L.push([welche[(start + L.length) % welche.length], -br / 2 + ((i + 0.5) * br) / sp + (r() - 0.5) * 0.05, h / 2 - ((k + 0.5) * h) / ze + (r() - 0.5) * 0.09, (r() - 0.5) * 0.1, gross * (0.92 + r() * 0.16)]);
  }
  zettel(haenge, x, y, z, n, L, ab);
}
/** Korktafel mit Holzrahmen; y = Mitte der Tafel */
export function korktafel(b: Bauer, haenge: Haenge, x: number, y: number, z: number, n: number, br: number, h: number, welche: number[], saat: number) {
  merke('pinnwand', x, y - 1.6, z, 1.6, n);
  const p = vor(x, y, z, n), D: BauOpt = { ...deko, drehung: n, stoff: 'holz' }, [a, , c] = p(0, 0, 0.012);
  b.box(a, y - h / 2, c, br, h, 0.02, 0xb08a58, { ...D, stoff: 'putz' });
  for (const s of [-1, 1]) { const [u, , w] = p(0, 0, 0.018), [q, , e] = p((s * br) / 2, 0, 0.018); b.box(u, y + (s * h) / 2 - 0.02, w, br + 0.05, 0.04, 0.036, F.ERLE, D); b.box(q, y - h / 2, e, 0.04, h, 0.036, F.ERLE, D); }
  streuzettel(haenge, x, y, z, n, br - 0.16, h - 0.12, welche, saat, 0.92, 0.026);
}

// ---------- Kleine feste Dinge ----------
/** Feuerlöscher am Wandhalter mit Schild darüber; y = Boden */
export function loescher(b: Bauer, haenge: Haenge, x: number, y: number, z: number, n: number) {
  merke('feuerloescher', x, y, z, 0.8, n);
  const p = vor(x, y, z, n), [a, , c] = p(0, 0, 0.1), S: BauOpt = { ...deko, stoff: 'metall' };
  b.zylinder(a, y + 0.6, c, 0.075, 0.075, 0.4, 0xa8332b, { ...S, seiten: 18 }); b.zylinder(a, y + 1.0, c, 0.028, 0.07, 0.05, 0xa8332b, { ...S, seiten: 18 }); b.zylinder(a, y + 1.05, c, 0.02, 0.02, 0.05, 0x24272b, { ...S, seiten: 10 }); b.zylinder(a, y + 0.585, c, 0.07, 0.062, 0.015, 0x24272b, { ...S, seiten: 18 });
  b.stab(p(-0.02, 1.1, 0.08), p(0.03, 1.12, 0.17), 0.016, 0x24272b, S); b.stab(p(0.03, 1.07, 0.1), p(0.085, 0.98, 0.12), 0.018, 0x1c1d20, S); b.stab(p(0.085, 0.98, 0.12), p(0.088, 0.68, 0.12), 0.018, 0x1c1d20, S);
  const [bx, , bz] = p(0, 0, 0.012); b.box(bx, y + 0.7, bz, 0.07, 0.24, 0.024, F.STAHL, { ...deko, drehung: n }); const [lx, , lz] = p(0, 0, 0.172); b.box(lx, y + 0.74, lz, 0.075, 0.12, 0.006, 0xd9d4c6, { ...deko, drehung: n });
  zettel(haenge, x, y + 1.62, z, n, [[16, 0, 0, 0, 0.72]]);
}
/** Papierkorb, halb voll */
export function papierkorb(b: Bauer, x: number, y: number, z: number, farbe = 0x3d444b, saat = 1) {
  const r = pseudoZufall(saat * 19 + 5); b.zylinder(x, y, z, 0.15, 0.115, 0.34, farbe, { ...deko, seiten: 18 }); b.zylinder(x, y + 0.335, z, 0.138, 0.138, 0.006, 0x1b1d20, { ...deko, seiten: 16 });
  for (let i = 0; i < 5; i++) { const w = r() * 6.28, q = r() * 0.075; b.kugel(x + cos(w) * q, y + 0.335 + r() * 0.02, z + sin(w) * q, 0.036 + r() * 0.014, [0xdcd8cc, 0xc9c4b4, 0xd3cdb6][i % 3], { ...deko, fein: 0, sy: 0.8 }); }
}
/** Bücher oder Hefte auf einer Fläche, liegend, unordentlich gestapelt */
export function stapel(b: Bauer, x: number, y: number, z: number, n: number, saat: number, heft = false) {
  const r = pseudoZufall(saat * 41 + 7), f = heft ? [0x5d7488, 0xa89560, 0x8a4a40, 0x64806a, 0xc9c3b2] : [0x7d3f38, 0x3f5873, 0xb39a5e, 0x47624f, 0x574a63, 0xcfc6b0, 0x2f363f]; let h = y;
  for (let i = 0; i < n; i++) { const d = heft ? 0.006 : 0.018 + r() * 0.022, k = heft ? 1 : 0.85 + r() * 0.25; b.box(x + (r() - 0.5) * 0.02, h, z + (r() - 0.5) * 0.02, 0.17 * k, d - 0.001, 0.24 * k, f[Math.floor(r() * f.length)], { ...deko, drehung: (r() - 0.5) * (heft ? 0.24 : 0.5) }); if (!heft) b.box(x, h + 0.002, z, 0.15 * k, d - 0.005, 0.236 * k, 0xd9d3c2, deko); h += d; }
}
/** Niedriges offenes Regal an einer Wand: ungleich gefüllt mit Büchern, Schachteln und Heften. y = Boden, n = Richtung in den Raum */
export function klassenregal(b: Bauer, x: number, y: number, z: number, n: number, l: number, saat: number, h = 0.84) {
  const r = pseudoZufall(saat * 53 + 9), p = vor(x, y, z, n), H: BauOpt = { ...deko, drehung: n, stoff: 'holz' }, t = 0.34, F0 = 0xb98f5c, fach = Math.round(l / 0.8), fb = l / fach;
  const q = (dx: number, dy: number, dz: number, br: number, hh: number, tt: number, f: number, o: BauOpt = { ...deko, drehung: n }) => { const [a, c, d] = p(dx, dy, dz); b.box(a, c, d, br, hh, tt, f, o); };
  const quer = Math.abs(sin(n)) > 0.7; b.kollision(p(0, 0, t / 2)[0], y + h / 2, p(0, 0, t / 2)[2], quer ? t : l, h, quer ? l : t, undefined, true);
  q(0, 0.02, 0.012, l, h - 0.02, 0.016, 0xa07a4c, H); for (const yy of [0.05, h * 0.52, h - 0.026]) q(0, yy, t / 2, l + (yy > 0.7 ? 0.03 : 0), 0.026, t, F0, H); for (let i = 0; i <= fach; i++) q(-l / 2 + i * fb, 0, t / 2, 0.026, h - 0.02, t - 0.008, F0, H);
  const buch = [0x7d3f38, 0x3f5873, 0xb39a5e, 0x47624f, 0x574a63, 0xcfc6b0, 0x2f363f, 0x4b6b69];
  for (let i = 0; i < fach; i++) for (const yy of [0.076, h * 0.52 + 0.026]) {
    const a = -l / 2 + i * fb + 0.03, art = r();
    if (art < 0.24) { q(a + fb / 2 - 0.03, yy, t / 2 + 0.01, fb * 0.62, 0.22, 0.26, [0x8f7c5e, 0x5d6b74, 0x9a9486][Math.floor(r() * 3)], { ...deko, drehung: n + (r() - 0.5) * 0.08, stoff: 'gewebe' }); q(a + fb / 2 - 0.03, yy + 0.08, t / 2 + 0.143, 0.12, 0.05, 0.004, 0xe0dbcd); }
    else if (art < 0.38) { const [sx, sy, sz] = p(a + 0.16, yy, t / 2); stapel(b, sx, sy, sz, 5 + Math.floor(r() * 5), saat + i, r() < 0.5); }
    else { const bis = a + (fb - 0.06) * (0.35 + r() * 0.65); let u = a; while (u < bis - 0.03) { const d = 0.014 + r() * 0.03, hh = 0.2 + r() * 0.075; q(u + d / 2, yy, t / 2 + 0.02, d - 0.002, hh, 0.19 + r() * 0.03, new THREE.Color(buch[Math.floor(r() * buch.length)]).multiplyScalar(0.85 + r() * 0.3).getHex()); u += d; } if (bis < a + fb - 0.18) q(u + 0.05, yy - 0.004, t / 2 + 0.02, 0.022, 0.235, 0.19, buch[Math.floor(r() * buch.length)], { ...deko, drehung: n, kippZ: 0.3 }); }
  }
  // Obenauf: Ablagekörbe, ein Stapel Hefte, eine Schachtel
  for (let k = 0; k < 3; k++) { q(-l / 2 + 0.26, h + k * 0.075, t / 2, 0.25, 0.012, 0.31, 0x3b4148); for (const s of [-1, 1]) q(-l / 2 + 0.26 + s * 0.12, h + k * 0.075, t / 2, 0.01, 0.055, 0.31, 0x3b4148); if (r() < 0.8) q(-l / 2 + 0.26, h + k * 0.075 + 0.012, t / 2 + 0.01, 0.21, 0.006 + r() * 0.024, 0.297, 0xdcd8cb, { ...deko, drehung: n + (r() - 0.5) * 0.12 }); }
  const [sx, sy, sz] = p(-l / 2 + 0.66, h, t / 2); stapel(b, sx, sy, sz, 9, saat + 4, true);
  q(l / 2 - 0.3, h, t / 2, 0.3, 0.16, 0.22, 0x8f7c5e, { ...deko, drehung: n + 0.1, stoff: 'gewebe' });
}
/** Kleine Pflanze im Topf für Fensterbänke, ohne Sperre */
export function topfpflanze(b: Bauer, x: number, y: number, z: number, saat: number, g = 1) {
  if (stelleScan(b, 'potted_plant_04', x, y, z, (0.22 + (saat % 3) * 0.035) * g, ortZahl(x, y, z) * 6.28, deko)) return;
  const r = pseudoZufall(saat * 23 + 1), topf = [0x9a6148, 0xb9b2a2, 0x5f6b70][saat % 3]; b.zylinder(x, y, z, 0.068 * g, 0.05 * g, 0.11 * g, topf, { ...deko, seiten: 14, stoff: 'putz' }); b.zylinder(x, y + 0.1 * g, z, 0.06 * g, 0.06 * g, 0.006, 0x3a2a20, { ...deko, seiten: 12 });
  for (let i = 0; i < 12; i++) { const w = i * 2.4 + r(), l = (0.12 + r() * 0.13) * g, q: number[] = [x + cos(w) * l * 0.55, y + 0.1 * g + l * (0.55 + r() * 0.5), z + sin(w) * l * 0.55]; b.stab([x, y + 0.1 * g, z], q, 0.006, 0x4d6a40, { ...deko, seiten: 3 }); b.kugel(q[0], q[1], q[2], 0.036 * g * (0.8 + r() * 0.5), [0x3f6b40, 0x55794a, 0x335a38][i % 3], { ...deko, fein: 0, sy: 0.35 }); }
}
