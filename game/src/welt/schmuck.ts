// Schmuck und Bilder: Formen unter dem Oberlicht, Christbaum, Pinnwand, Karten, Plakate.

import * as THREE from 'three';
import { Bauer, bildSpaeter, NICHT_DRAUF, pseudoZufall, SCHRIFT, type BauOpt } from './bauer';

const deko: BauOpt = { kollision: false };
const licht: BauOpt = { kollision: false, art: 'leucht' };

/** Bunte ausgeschnittene Formen unter dem Oberlicht, wie im echten Atrium. */
export function formenAmHimmel(b: Bauer) {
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
    const h = y - 1.95;
    b.form(g, new THREE.Matrix4().makeRotationY(d).setPosition(x, h, z), farbe, deko);
    b.box(x, h + 0.5, z, 0.008, (Math.abs(x) < 3.6 ? 9.3 : 7.9) - h - 0.5, 0.008, 0xb8b8b4, deko);
  }
}

export function christbaum(b: Bauer, x: number, y: number, z: number, g: number) {
  const r = pseudoZufall(24), H = 5.1 * g, o: BauOpt = { kollision: false, verlauf: false }, m = new THREE.Matrix4(), q = new THREE.Quaternion();
  b.zylinder(x, y, z, 0.02 * g, 0.12 * g, H, 0x5b4331, deko); b.zylinder(x, y, z, 0.34 * g, 0.42 * g, 0.2 * g, 0x3d4449, deko); // Stamm und Ständer
  b.kollisionRund(x, y, z, 1.5 * g, 5 * g); // bis zu den Spitzen der untersten Zweige
  // Ein Ast von einem Meter: Mittelrippe und drei Paar Seitentriebe, dicht mit Nadeln besetzt, die Spitze hängt
  const ast = (saat: number) => {
    const p: number[] = [], z0 = pseudoZufall(saat), faellt = (u: number) => 0.05 * Math.sin(u * 3) - 0.16 * u * u;
    const trieb = (ax: number, az: number, w: number, l: number, n: number) => {
      const c = Math.cos(w), si = Math.sin(w), ort = (u: number, quer: number, hoch: number) => { const px = ax + c * u - si * quer, pz = az + si * u + c * quer; return [px, faellt(px) + hoch, pz]; };
      const zwei = (a: number[], d: number[], e: number[]) => p.push(...a, ...d, ...e, ...a, ...e, ...d);
      zwei(ort(0, -0.008, 0), ort(0, 0.008, 0), ort(l, 0, 0));
      for (let i = 0; i < n; i++) { const u = ((i + z0() * 0.6) / n) * l, nl = 0.085 * (1 - (u / l) * 0.45); for (const k of [-1, 1]) zwei(ort(u, 0, 0), ort(u + 0.03, 0, 0), ort(u + nl * 0.62, k * nl * 0.8, 0.03 * (z0() - 0.35))); if (i % 2) zwei(ort(u, 0, 0), ort(u + 0.032, 0, 0), ort(u + nl * 0.5, (z0() - 0.5) * 0.05, (i % 4 === 1 ? 0.8 : -0.9) * nl)); }
      zwei(ort(l - 0.03, -0.006, 0), ort(l - 0.03, 0.006, 0), ort(l + 0.05, 0, 0));
    };
    trieb(0, 0, 0, 1, 19); for (const [u, l] of [[0.22, 0.46], [0.45, 0.38], [0.68, 0.26]]) for (const k of [-1, 1]) trieb(u + z0() * 0.05, 0, k * (0.72 + z0() * 0.2), l * (0.85 + z0() * 0.3), Math.round(l * 21));
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.computeVertexNormals();
    const k = f.getAttribute('normal'); for (let i = 0; i < k.count; i++) k.setXYZ(i, 0.42, 0.9, 0); return f;
  }, A = [ast(3), ast(8), ast(15)], spitzen: THREE.Vector3[] = [];
  for (let i = 0; i < 9; i++) { const t = i / 9, h = (0.1 + 0.8 * t) * H; b.zylinder(x, y + h, z, (0.42 * (1 - t) + 0.02) * g, (0.62 * (1 - t) + 0.05) * g, 0.12 * H, [0x1c3a26, 0x20422b][i % 2], { ...o, seiten: 14, stoff: 'gras' }); } // dunkles Inneres
  for (let i = 0; i < 24; i++) {
    const t = i / 23, h = (0.1 + 0.85 * (1 - (1 - t) ** 1.25)) * H, l = (1.75 * (1 - t) ** 0.92 + 0.16) * g, n = Math.round(10 - t * 4);
    for (let k = 0; k < n; k++) {
      const w = (k / n) * 6.283 + i * 0.9 + (r() - 0.5) * 0.3, lk = l * (0.86 + r() * 0.22), auf = -0.1 + t * 0.75 + (r() - 0.5) * 0.12;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, w, auf, 'YXZ')); m.compose(new THREE.Vector3(x, y + h, z), q, new THREE.Vector3(lk, lk * 0.9, lk * (0.95 + t * 0.4)));
      b.form(A[(i + k) % 3], m, [0x2f5a38, 0x28502f, 0x376640, 0x234a30][Math.floor(r() * 4)], o); spitzen.push(new THREE.Vector3(0.86, -0.09, 0).applyMatrix4(m));
    }
  }
  // Glaskugeln in Rot und Gold hängen knapp unter den Zweigspitzen, dazwischen kleine warme Lämpchen
  spitzen.forEach((s, i) => { if (i % 4 === 0 && i < spitzen.length - 8) b.kugel(s.x, s.y - 0.075 * g, s.z, (0.05 + (i % 2) * 0.012) * g, [0x9c2f28, 0xb98a3c, 0x8a2a2a, 0xc9a45c][(i / 4) % 4 | 0], { ...o, stoff: 'glatt' }); });
  const lampe = new THREE.OctahedronGeometry(0.022 * g, 0);
  for (let i = 0; i < 110; i++) { const s = spitzen[Math.floor(r() * spitzen.length)], u = 0.55 + r() * 0.4; b.form(lampe, m.makeTranslation(x + (s.x - x) * u, s.y + (0.05 + r() * 0.05) * g, z + (s.z - z) * u), 0xffdf9e, licht); }
  const stern = new THREE.Shape(); for (let i = 0; i < 10; i++) { const w = (i / 10) * 6.283 + Math.PI / 2, q0 = (i % 2 ? 0.085 : 0.2) * g; if (i) stern.lineTo(Math.cos(w) * q0, Math.sin(w) * q0); else stern.moveTo(Math.cos(w) * q0, Math.sin(w) * q0); }
  b.form(new THREE.ExtrudeGeometry(stern, { depth: 0.03 * g, bevelEnabled: true, bevelSize: 0.012 * g, bevelThickness: 0.02 * g, bevelSegments: 1 }), new THREE.Matrix4().makeRotationY(-0.7).setPosition(x, y + H + 0.12 * g, z), 0xc9a045, { ...o, stoff: 'metall' });
}

/** Lichterkette um eine Tanne (Baum aus baeume.ts: x, z, Höhe): kleine warmweiße Lämpchen, die in den Zweigen sitzen, dazu ein schlichter Stern */
export function lichterkette(b: Bauer, [x, z, h]: readonly number[]) {
  const n = 150, g = new THREE.OctahedronGeometry(0.03, 0), r = pseudoZufall(12);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, k = 1 - Math.sqrt(1 - t * 0.985), y = h * (0.13 + 0.79 * k), w = i * 0.62 + r() * 0.2, q = h * (0.232 * (1 - k) + 0.016) * (0.9 + r() * 0.12); // unten mehr Lampen als oben, wie der Umfang
    b.form(g, new THREE.Matrix4().makeTranslation(x + Math.cos(w) * q, y - r() * 0.05, z + Math.sin(w) * q), [0xffe3ae, 0xffdc9c, 0xffeac2][i % 3], licht);
  }
  b.form(new THREE.OctahedronGeometry(0.11, 0), new THREE.Matrix4().makeScale(0.8, 1.5, 0.8).setPosition(x, h * 1.02, z), 0xffe6b0, licht);
}

/** Schneemann, wie ihn eine Klasse in der großen Pause baut: kniehohe, unrunde Kugeln, Karotte, Kohlen, zwei Äste */
export function schneemann(b: Bauer, x: number, z: number) {
  const r = pseudoZufall(8), kugel = (y: number, q: number) => {
    const g = new THREE.SphereGeometry(q, 30, 22), p = g.getAttribute('position'), a = r() * 9, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const u = v.clone().divideScalar(q), f = 1 + 0.035 * Math.sin(u.x * 3.1 + a) * Math.cos(u.z * 2.7 + a * 2) + 0.018 * Math.sin(u.y * 7 + a) * Math.sin(u.x * 6.3 - a) + 0.012 * Math.sin(u.z * 13 + u.y * 11); v.multiplyScalar(f); if (v.y < -q * 0.86) v.y = -q * 0.86; p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); b.form(g, new THREE.Matrix4().makeRotationY(a).setPosition(x + (r() - 0.5) * 0.04, y, z), 0xf4f6f8, { ...deko, stoff: 'putz' });
  };
  kugel(0.35, 0.42); kugel(0.93, 0.3); kugel(1.33, 0.21);
  const v = z - 0.2, kohle = 0x2b2a2c;
  b.stab([x, 1.33, v + 0.01], [x + 0.015, 1.31, v - 0.07], 0.035, 0xc9722f, deko); b.stab([x + 0.015, 1.31, v - 0.07], [x + 0.02, 1.3, v - 0.13], 0.018, 0xc9722f, deko);
  for (const s of [-0.075, 0.07]) b.kugel(x + s, 1.4, z - 0.185, 0.02, kohle, deko);
  for (const [y, q] of [[0.82, 0.283], [0.94, 0.302], [1.05, 0.277]]) b.kugel(x + 0.01, y, z - q, 0.022, kohle, deko);
  for (const s of [-1, 1]) { b.stab([x + s * 0.24, 0.98, z], [x + s * 0.62, 1.2, z - 0.06], 0.022, 0x4a3b30, { ...deko, seiten: 5 }); b.stab([x + s * 0.5, 1.13, z - 0.04], [x + s * 0.58, 1.31, z - 0.02], 0.013, 0x4a3b30, { ...deko, seiten: 4 }); }
}

export function periodensystem(): THREE.Mesh {
  // 1 bis 36, Position (Spalte, Zeile) aus den Gruppen des Periodensystems
  const s = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' ');
  return bildSpaeter(3.4, 1.7, (g, w, h) => {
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

// ---------- Landkarten und Plakate ----------
const WELT: [string, number[]][] = [ // stark vereinfachte Umrisse (Länge, Breite)
  ['#e9c46a', [-165, 65, -155, 71, -125, 70, -95, 72, -82, 67, -78, 58, -65, 60, -56, 52, -66, 45, -74, 40, -81, 31, -81, 25, -90, 30, -97, 26, -96, 19, -87, 21, -83, 10, -78, 8, -92, 15, -106, 22, -114, 31, -122, 37, -124, 48, -135, 58, -150, 60]],
  ['#e76f51', [-78, 8, -72, 12, -60, 9, -50, 0, -35, -6, -39, -17, -48, -27, -58, -38, -66, -48, -69, -55, -74, -50, -72, -30, -71, -18, -81, -5]],
  ['#7fb069', [-17, 21, -10, 31, -6, 36, 10, 37, 11, 33, 32, 31, 43, 12, 51, 11, 40, -4, 40, -16, 32, -29, 20, -35, 14, -22, 12, -5, 9, 4, -8, 4, -17, 14]],
  ['#e07a9a', [-9, 37, -9, 43, -1, 44, 2, 51, 8, 55, 12, 56, 20, 55, 24, 60, 22, 64, 16, 57, 6, 58, 5, 62, 14, 68, 25, 71, 40, 67, 60, 69, 60, 52, 48, 42, 36, 45, 28, 41, 23, 37, 19, 41, 12, 45, 17, 39, 8, 44, 3, 42, -2, 37]],
  ['#f4a261', [60, 69, 75, 73, 105, 78, 140, 73, 178, 68, 162, 60, 156, 52, 142, 59, 135, 54, 140, 47, 127, 39, 122, 31, 118, 23, 108, 20, 106, 10, 103, 2, 98, 9, 95, 17, 88, 22, 80, 14, 77, 8, 72, 20, 66, 25, 57, 26, 48, 30, 56, 18, 45, 13, 35, 29, 36, 37, 28, 38, 28, 41, 36, 42, 48, 42, 60, 52]],
  ['#9b72cf', [114, -22, 122, -18, 131, -12, 137, -15, 142, -11, 146, -19, 153, -27, 150, -37, 141, -38, 132, -32, 116, -35]],
  ['#dfe7ea', [-55, 60, -44, 60, -22, 70, -20, 80, -45, 83, -60, 76]], ['#f4a261', [109, 1, 117, 6, 116, -4, 110, -3]], ['#f4a261', [95, 5, 106, -5, 104, -6, 97, 0]], ['#9b72cf', [131, -1, 141, -3, 150, -10, 140, -8]], ['#f4a261', [131, 32, 140, 36, 142, 42, 137, 37]], ['#7fb069', [44, -16, 50, -15, 47, -25, 44, -22]], ['#e07a9a', [-5, 50, 1, 51, -2, 55, -5, 58, -4, 54]], ['#9b72cf', [167, -46, 174, -41, 178, -38, 172, -43]],
];
const umriss = (g: CanvasRenderingContext2D, p: number[], X: (l: number) => number, Y: (b: number) => number) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i]), Y(p[i + 1])); g.closePath(); g.fill(); g.stroke(); };

export function weltkarte(b = 2.2, h = 1.25): THREE.Mesh {
  return bildSpaeter(b, h, (g, w, hh) => {
    g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, hh); g.fillStyle = '#a9d3ea'; g.fillRect(w * 0.02, hh * 0.04, w * 0.96, hh * 0.92);
    const X = (l: number) => w * (0.5 + (l / 360) * 0.95), Y = (br: number) => hh * (0.6 - (br / 180) * 1.12);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; for (let l = -150; l <= 150; l += 30) { g.beginPath(); g.moveTo(X(l), hh * 0.04); g.lineTo(X(l), hh * 0.96); g.stroke(); } for (let q = -40; q <= 80; q += 20) { g.beginPath(); g.moveTo(w * 0.02, Y(q)); g.lineTo(w * 0.98, Y(q)); g.stroke(); }
    g.strokeStyle = '#8a6a4a'; g.lineJoin = 'round'; g.lineWidth = 1.5; for (const [f, p] of WELT) { g.fillStyle = f; umriss(g, p, X, Y); }
    g.fillStyle = '#17324a'; g.font = `700 ${hh * 0.06}px ${SCHRIFT}`; g.fillText('Die Erde', w * 0.05, hh * 0.13);
  }, 420);
}

const OESTERREICH = [9.53, 47.27, 9.6, 47.53, 9.75, 47.58, 9.97, 47.5, 10.18, 47.28, 10.45, 47.58, 10.87, 47.5, 11.2, 47.42, 11.6, 47.58, 12.2, 47.6, 12.25, 47.7, 12.8, 47.6, 13.05, 47.5, 13.0, 47.72, 12.9, 47.95, 12.76, 48.12, 13.35, 48.35, 13.5, 48.57, 13.83, 48.77, 14.05, 48.6, 14.7, 48.6, 14.98, 49.0, 15.5, 48.95, 16.1, 48.75, 16.9, 48.72, 16.95, 48.25, 17.15, 48.0, 17.07, 47.72, 16.45, 47.68, 16.5, 47.4, 16.45, 47.0, 16.1, 46.85, 15.65, 46.7, 15.0, 46.62, 14.55, 46.4, 13.7, 46.53, 12.75, 46.65, 12.4, 46.72, 12.15, 46.93, 12.13, 47.08, 11.5, 47.0, 11.0, 46.78, 10.47, 46.86, 10.1, 46.85, 9.87, 47.0];
export function oesterreichkarte(b = 2.1, h = 1.2): THREE.Mesh {
  return bildSpaeter(b, h, (g, w, hh) => {
    g.fillStyle = '#f7f3e4'; g.fillRect(0, 0, w, hh);
    const X = (l: number) => w * (0.06 + ((l - 9.4) / 7.9) * 0.88), Y = (br: number) => hh * (0.9 - ((br - 46.3) / 2.85) * 0.76);
    g.lineJoin = 'round'; g.strokeStyle = '#b5452f'; g.lineWidth = 5; const v = g.createLinearGradient(0, hh, w, 0); v.addColorStop(0, '#c98a4b'); v.addColorStop(0.45, '#d9b565'); v.addColorStop(0.75, '#a9c46c'); v.addColorStop(1, '#8dbb68'); g.fillStyle = v; umriss(g, OESTERREICH, X, Y);
    g.strokeStyle = '#3b7fb8'; g.lineWidth = 4; g.beginPath(); for (const [l, br] of [[13.5, 48.57], [14.0, 48.35], [14.3, 48.31], [14.8, 48.2], [15.4, 48.35], [16.0, 48.35], [16.37, 48.23], [16.95, 48.13]]) g.lineTo(X(l), Y(br)); g.stroke();
    g.fillStyle = '#22252c'; for (const [n, l, br] of [['Wien', 16.37, 48.21], ['Graz', 15.44, 47.07], ['Linz', 14.29, 48.31], ['Salzburg', 13.05, 47.8], ['Innsbruck', 11.39, 47.26], ['Klagenfurt', 14.31, 46.62], ['Bregenz', 9.75, 47.5], ['Eisenstadt', 16.53, 47.85], ['St. Pölten', 15.63, 48.2]] as [string, number, number][]) { g.beginPath(); g.arc(X(l), Y(br), n === 'Wien' ? 8 : 5, 0, 7); g.fill(); g.font = `${n === 'Wien' ? 800 : 600} ${hh * (n === 'Wien' ? 0.055 : 0.04)}px ${SCHRIFT}`; g.textAlign = l > 16 ? 'right' : 'left'; g.fillText(n, X(l) + (l > 16 ? -11 : 9), Y(br) - 7); }
    g.textAlign = 'left'; g.font = `800 ${hh * 0.09}px ${SCHRIFT}`; g.fillText('Österreich', w * 0.05, hh * 0.13);
  }, 420);
}

/** Winterbeet: Die Erde ist mit Tannenreisig abgedeckt, dazwischen liegt Schnee. */
export function reisig(b: Bauer, x: number, y: number, z: number, br: number, t: number, n: number, saat: number) {
  const r = pseudoZufall(saat * 53 + 11), o: BauOpt = { kollision: false, verlauf: false, schatten: false }, m = new THREE.Matrix4(), q = new THREE.Quaternion();
  // Ein Zweig: Mittelrippe mit Nadeln zu beiden Seiten, flach, die Spitze hängt etwas
  const zweig = (nadeln: number) => {
    const p: number[] = [], dreieck = (a: number[], c: number[], d: number[]) => p.push(...a, ...c, ...d, ...a, ...d, ...c);
    const rippe = (u: number) => 0.05 * Math.sin(u * 2.6) - 0.03 * u;
    for (let i = 0; i < nadeln; i++) { const u = i / nadeln, l = 0.085 * (1 - u * 0.62), px = u * 0.5; for (const s of [-1, 1]) { const y0 = rippe(u); dreieck([px, y0, 0], [px + 0.02, y0, 0], [px + 0.045 + l * 0.35, y0 + 0.012 * ((i % 3) - 1), s * l]); } }
    dreieck([0, rippe(0) + 0.002, -0.005], [0, rippe(0) + 0.002, 0.005], [0.52, rippe(1), 0]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    // Nadeln fangen das Licht von oben: überall dieselbe Richtung, sonst wird die Hälfte schwarz
    const k = g.getAttribute('normal'); for (let i = 0; i < k.count; i++) k.setXYZ(i, 0, 1, 0); return g;
  }, Z = [zweig(26), zweig(22)];
  for (let i = 0; i < n; i++) {
    const w = r() * 6.283, gr = 0.75 + r() * 0.6, px = x + (r() - 0.5) * (br - 0.3), pz = z + (r() - 0.5) * (t - 0.25), l = 0.26 * gr;
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, w, (r() - 0.35) * 0.35, 'YXZ'));
    m.compose(new THREE.Vector3(THREE.MathUtils.clamp(px - Math.cos(w) * l, x - br / 2 + 0.05, x + br / 2 - 0.05), y + 0.02 + r() * 0.07, THREE.MathUtils.clamp(pz + Math.sin(w) * l, z - t / 2 + 0.05, z + t / 2 - 0.05)), q, new THREE.Vector3(gr, gr, gr));
    b.form(Z[i % 2], m, [0x3c5a3a, 0x4a6b42, 0x2f4d36, 0x55744a, 0xb9c8c4][Math.floor(r() * 5)], o); // die letzte Farbe: angeschneit
  }
}
/** Bepflanzung: Blätter und Blüten statt Kugeln, im Winter Reisig. Mitte, Breite, Tiefe, Anzahl */
export function blumen(b: Bauer, x: number, y: number, z: number, br: number, t: number, n: number, winter = false, saat = 1, farben?: number[]) {
  if (winter) { reisig(b, x, y, z, br, t, Math.round(br * t * 30) + 6, saat); return; }
  const r = pseudoZufall(saat * 97 + 5), o: BauOpt = { kollision: false, verlauf: false, schatten: false }, F = farben ?? [0xe0556e, 0xf0c23a, 0xf6f0e6, 0x8d62c0, 0xe98336, 0xd8456a];
  const blatt = new THREE.Shape(); blatt.moveTo(0, 0); blatt.quadraticCurveTo(0.034, 0.07, 0, 0.17); blatt.quadraticCurveTo(-0.034, 0.07, 0, 0); const B0 = new THREE.ShapeGeometry(blatt, 3), B1 = B0.clone().rotateY(Math.PI);
  const bluete = new THREE.Shape(); for (let i = 0; i <= 20; i++) { const w = (i / 20) * Math.PI * 2, q = 0.03 + 0.026 * Math.abs(Math.cos(w * 2.5)); if (i) bluete.lineTo(Math.cos(w) * q, Math.sin(w) * q); else bluete.moveTo(q, 0); } const K = new THREE.ShapeGeometry(bluete).rotateX(-Math.PI / 2), M = new THREE.CircleGeometry(0.014, 6).rotateX(-Math.PI / 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const px = x + (r() - 0.5) * br, pz = z + (r() - 0.5) * t, h = 0.13 + r() * 0.2, f = F[Math.floor((px * 1.3 + 50 + r() * 1.2) % F.length)];
    for (let k = 0; k < 5; k++) { q.setFromEuler(new THREE.Euler(0.35 + r() * 0.75, k * 1.257 + r(), 0, 'YXZ')); m.compose(new THREE.Vector3(px, y, pz), q, new THREE.Vector3(1, 0.7 + r() * 0.8, 1)); const g = [0x4f8a3e, 0x67a04a, 0x3f7538][k % 3]; b.form(B0, m, g, o); b.form(B1, m, g, o); }
    for (let k = 0; k < 2; k++) { const bx = px + (r() - 0.5) * 0.12, bz = pz + (r() - 0.5) * 0.12, by = y + h * (0.7 + r() * 0.5), gr = 0.85 + r() * 0.8; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9)); m.compose(new THREE.Vector3(bx, by, bz), q, new THREE.Vector3(gr, gr, gr)); b.form(K, m, f, o); m.setPosition(bx, by + 0.004, bz); b.form(M, m, 0xe9b52c, o); b.stab([px, y, pz], [bx, by, bz], 0.008, 0x4f8a3e, { ...o, seiten: 3 }); }
  }
}
/** Geschnittene Hecke mit Blättern an der Oberfläche */
export function hecke(b: Bauer, x: number, z: number, br: number, h: number, t: number, saat = 1, winter = false) {
  const r = pseudoZufall(saat * 31 + 2), o: BauOpt = { kollision: false, verlauf: false, schatten: false };
  b.box(x, 0, z, br, h, t, 0x39592f, { stoff: 'gras', rund: 0.12, kollision: false }); b.kollision(x, NICHT_DRAUF / 2, z, br, NICHT_DRAUF, t, undefined, true);
  if (winter) { // Schneehaube: unregelmäßige, weiche Polster, die an den Rändern verschieden weit überstehen
    const k = pseudoZufall(saat * 71 + 5), teile = Math.round(br / 0.42);
    for (let i = 0; i < teile; i++) { const d = 0.05 + k() * 0.05, b0 = (br / teile) * (1.5 + k() * 0.5), px = Math.max(-br / 2 + b0 / 2 - 0.02, Math.min(br / 2 - b0 / 2 + 0.02, ((i + 0.5) / teile - 0.5) * br)); b.box(x + px, h - 0.03, z + (k() - 0.5) * 0.08, b0, 0.03 + d, t - 0.02 - k() * 0.16, 0xf1f4f7, { stoff: 'schnee', rund: 0.035, kollision: false, verlauf: false }); }
  }
  const s = new THREE.Shape(); s.moveTo(0, -0.05); s.quadraticCurveTo(0.036, 0, 0, 0.055); s.quadraticCurveTo(-0.036, 0, 0, -0.05); const G0 = new THREE.ShapeGeometry(s, 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = Math.round((br * h * 2 + br * t + h * t * 2) * 62);
  for (let i = 0; i < n; i++) { const u = r() * (br * h * 2 + br * t + h * t * 2), p = new THREE.Vector3(), a = new THREE.Vector3(); if (u < br * h * 2) { a.set(0, 0, u < br * h ? 1 : -1); p.set((r() - 0.5) * br, r() * h, (a.z * t) / 2); } else if (u < br * h * 2 + br * t) { a.set(0, 1, 0); p.set((r() - 0.5) * br, h, (r() - 0.5) * t); } else { a.set(r() > 0.5 ? 1 : -1, 0, 0); p.set((a.x * br) / 2, r() * h, (r() - 0.5) * t); }
    const d = a.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.2, r() - 0.5)).normalize(); q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * 6)); m.compose(p.addScaledVector(a, 0.02 + r() * 0.04).add(new THREE.Vector3(x, 0, z)), q, new THREE.Vector3(1.1, 1.1, 1.1)); const f = [0x4f8240, 0x629a4a, 0x41703a, 0x74a653][Math.floor(r() * 4)]; if (winter && a.y > 0.5) continue; b.form(G0, m, winter ? (r() < 0.22 ? 0xdfe6ea : [0x41603a, 0x4a6b42, 0x38553a][Math.floor(r() * 3)]) : f, o); }
}
