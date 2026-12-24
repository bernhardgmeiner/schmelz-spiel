// Schmuck und Bilder: Formen unter dem Oberlicht, Christbaum, Pinnwand, Karten, Plakate.

import * as THREE from 'three';
import { Bauer, bildflaeche, pseudoZufall, SCHRIFT, type BauOpt } from './bauer';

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
  b.zylinder(x, y, z, 0.2 * g, 0.24 * g, 0.7 * g, 0x7a5236, { kollision: true });
  // Viele gezackte Lagen übereinander: Spitzen hängen, Kerben liegen höher
  for (let i = 0; i < 11; i++) {
    const n = 26 - i, R = (1.8 - i * 0.155) * g, h = (0.95 - i * 0.03) * g, y0 = y + (0.62 + i * 0.4) * g, p: number[] = [];
    const rand = (k: number): number[] => { const w = (k / (2 * n)) * Math.PI * 2 + i * 0.37, spitz = k % 2 === 0, q = R * (spitz ? 1 + 0.07 * Math.sin(k * 5.3 + i) : 0.74); return [Math.cos(w) * q, spitz ? -0.1 * g : 0.13 * g, Math.sin(w) * q]; };
    for (let k = 0; k < 2 * n; k++) p.push(...rand(k + 1), ...rand(k), 0, h, 0, ...rand(k), ...rand(k + 1), 0, 0.3 * g, 0);
    const lage = new THREE.BufferGeometry(); lage.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lage.computeVertexNormals();
    b.form(lage, new THREE.Matrix4().makeTranslation(x, y0, z), [0x24583a, 0x2b6442, 0x1f4f34][i % 3], { kollision: false });
  }
  const kf = [0xe0483b, 0xf6c92f, 0x4f9fe0, 0xf6efe0, 0xe07ab0];
  for (let i = 0; i < 34; i++) {
    const t = i / 34, w = i * 2.4, r = (1.68 - t * 1.42) * g;
    b.kugel(x + Math.cos(w) * r, y + (0.85 + t * 3.8) * g, z + Math.sin(w) * r, 0.085 * g, kf[i % 5], { art: 'leucht', kollision: false });
  }
  const stern = new THREE.OctahedronGeometry(0.28 * g, 0);
  b.form(stern, new THREE.Matrix4().makeTranslation(x, y + 5.3 * g, z), 0xffe07a, licht);
}

export function pinnwand(): THREE.Mesh {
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

export function periodensystem(): THREE.Mesh {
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
  return bildflaeche(b, h, (g, w, hh) => {
    g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, hh); g.fillStyle = '#a9d3ea'; g.fillRect(w * 0.02, hh * 0.04, w * 0.96, hh * 0.92);
    const X = (l: number) => w * (0.5 + (l / 360) * 0.95), Y = (br: number) => hh * (0.6 - (br / 180) * 1.12);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; for (let l = -150; l <= 150; l += 30) { g.beginPath(); g.moveTo(X(l), hh * 0.04); g.lineTo(X(l), hh * 0.96); g.stroke(); } for (let q = -40; q <= 80; q += 20) { g.beginPath(); g.moveTo(w * 0.02, Y(q)); g.lineTo(w * 0.98, Y(q)); g.stroke(); }
    g.strokeStyle = '#8a6a4a'; g.lineJoin = 'round'; g.lineWidth = 1.5; for (const [f, p] of WELT) { g.fillStyle = f; umriss(g, p, X, Y); }
    g.fillStyle = '#17324a'; g.font = `700 ${hh * 0.06}px ${SCHRIFT}`; g.fillText('Die Erde', w * 0.05, hh * 0.13);
  }, 420);
}

const OESTERREICH = [9.53, 47.27, 9.6, 47.53, 9.75, 47.58, 9.97, 47.5, 10.18, 47.28, 10.45, 47.58, 10.87, 47.5, 11.2, 47.42, 11.6, 47.58, 12.2, 47.6, 12.25, 47.7, 12.8, 47.6, 13.05, 47.5, 13.0, 47.72, 12.9, 47.95, 12.76, 48.12, 13.35, 48.35, 13.5, 48.57, 13.83, 48.77, 14.05, 48.6, 14.7, 48.6, 14.98, 49.0, 15.5, 48.95, 16.1, 48.75, 16.9, 48.72, 16.95, 48.25, 17.15, 48.0, 17.07, 47.72, 16.45, 47.68, 16.5, 47.4, 16.45, 47.0, 16.1, 46.85, 15.65, 46.7, 15.0, 46.62, 14.55, 46.4, 13.7, 46.53, 12.75, 46.65, 12.4, 46.72, 12.15, 46.93, 12.13, 47.08, 11.5, 47.0, 11.0, 46.78, 10.47, 46.86, 10.1, 46.85, 9.87, 47.0];
export function oesterreichkarte(b = 2.1, h = 1.2): THREE.Mesh {
  return bildflaeche(b, h, (g, w, hh) => {
    g.fillStyle = '#f7f3e4'; g.fillRect(0, 0, w, hh);
    const X = (l: number) => w * (0.06 + ((l - 9.4) / 7.9) * 0.88), Y = (br: number) => hh * (0.9 - ((br - 46.3) / 2.85) * 0.76);
    g.lineJoin = 'round'; g.strokeStyle = '#b5452f'; g.lineWidth = 5; const v = g.createLinearGradient(0, hh, w, 0); v.addColorStop(0, '#c98a4b'); v.addColorStop(0.45, '#d9b565'); v.addColorStop(0.75, '#a9c46c'); v.addColorStop(1, '#8dbb68'); g.fillStyle = v; umriss(g, OESTERREICH, X, Y);
    g.strokeStyle = '#3b7fb8'; g.lineWidth = 4; g.beginPath(); for (const [l, br] of [[13.5, 48.57], [14.0, 48.35], [14.3, 48.31], [14.8, 48.2], [15.4, 48.35], [16.0, 48.35], [16.37, 48.23], [16.95, 48.13]]) g.lineTo(X(l), Y(br)); g.stroke();
    g.fillStyle = '#22252c'; for (const [n, l, br] of [['Wien', 16.37, 48.21], ['Graz', 15.44, 47.07], ['Linz', 14.29, 48.31], ['Salzburg', 13.05, 47.8], ['Innsbruck', 11.39, 47.26], ['Klagenfurt', 14.31, 46.62], ['Bregenz', 9.75, 47.5], ['Eisenstadt', 16.53, 47.85], ['St. Pölten', 15.63, 48.2]] as [string, number, number][]) { g.beginPath(); g.arc(X(l), Y(br), n === 'Wien' ? 8 : 5, 0, 7); g.fill(); g.font = `${n === 'Wien' ? 800 : 600} ${hh * (n === 'Wien' ? 0.055 : 0.04)}px ${SCHRIFT}`; g.textAlign = l > 16 ? 'right' : 'left'; g.fillText(n, X(l) + (l > 16 ? -11 : 9), Y(br) - 7); }
    g.textAlign = 'left'; g.font = `800 ${hh * 0.09}px ${SCHRIFT}`; g.fillText('Österreich', w * 0.05, hh * 0.13);
  }, 420);
}

/** Selbst gemachte Plakate zu Ländern oder Themen, mit Fotos-Flächen und Schriftzeilen. */
export function themenplakat(titel: string, farbe: string, saat: number, b = 0.75, h = 1): THREE.Mesh {
  return bildflaeche(b, h, (g, w, hh) => {
    const r = pseudoZufall(saat * 91 + 7), p = ['#e0633c', '#3f77b5', '#f0b63a', '#2f9c95', '#d94f70', '#6fa84f', '#8fc4e2'];
    g.fillStyle = farbe; g.fillRect(0, 0, w, hh); g.fillStyle = '#fffdf6'; g.fillRect(w * 0.05, hh * 0.03, w * 0.9, hh * 0.13);
    g.fillStyle = '#22303c'; g.textAlign = 'center'; let gr = hh * 0.1; do { g.font = `800 ${gr}px ${SCHRIFT}`; gr -= 1; } while (g.measureText(titel).width > w * 0.84); g.fillText(titel, w / 2, hh * 0.13);
    for (let i = 0; i < 6; i++) { // Bild oder Text
      g.save(); g.translate(w * (0.27 + (i % 2) * 0.46), hh * (0.31 + Math.floor(i / 2) * 0.26)); g.rotate((r() - 0.5) * 0.1); const bw = w * 0.4, bh = hh * 0.21;
      g.fillStyle = '#fff'; g.fillRect(-bw / 2, -bh / 2, bw, bh);
      if ((i + saat) % 3) { const v = g.createLinearGradient(0, -bh / 2, 0, bh / 2); v.addColorStop(0, '#9fd0ee'); v.addColorStop(0.55, '#e9f2ea'); v.addColorStop(0.56, p[Math.floor(r() * 7)]); v.addColorStop(1, '#4b6b3f'); g.fillStyle = v; g.fillRect(-bw * 0.46, -bh * 0.45, bw * 0.92, bh * 0.9); g.fillStyle = p[Math.floor(r() * 7)]; g.beginPath(); g.moveTo(-bw * 0.3, bh * 0.2); g.lineTo(bw * (r() - 0.5) * 0.4, -bh * 0.25); g.lineTo(bw * 0.35, bh * 0.2); g.fill(); }
      else { g.fillStyle = '#5b6670'; for (let k = 0; k < 7; k++) g.fillRect(-bw * 0.42, -bh * 0.38 + k * bh * 0.12, bw * (0.6 + r() * 0.24), bh * 0.035); }
      g.restore();
    }
  }, 300);
}

/** Buntes Bild aus dem Kunstunterricht. */
export function kunstbild(i: number, b = 1.0, h = 0.8): THREE.Mesh {
  return bildflaeche(b, h, (g, w, hh) => {
    const r = pseudoZufall(40 + i), p = [['#1f3b63', '#e8b84a', '#e4572e', '#f3efe0', '#4f8fbf'], ['#f1e3c6', '#b5452f', '#2f5d50', '#e0a030', '#22252c'], ['#dfe9ee', '#d94f70', '#3f77b5', '#f0b63a', '#6fa84f']][i % 3];
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.save(); g.beginPath(); g.rect(w * 0.05, hh * 0.06, w * 0.9, hh * 0.88); g.clip(); g.fillStyle = p[0]; g.fillRect(0, 0, w, hh);
    for (let k = 0; k < 70; k++) { g.globalAlpha = 0.35 + r() * 0.5; g.fillStyle = p[Math.floor(r() * 5)]; g.strokeStyle = g.fillStyle; const x = r() * w, y = r() * hh, q = 14 + r() * 70; g.save(); g.translate(x, y); g.rotate(r() * 6);
      if (i % 4 === 0) { g.lineWidth = 6 + r() * 12; g.beginPath(); g.arc(0, 0, q, 0, 2 + r() * 4); g.stroke(); } else if (i % 4 === 1) g.fillRect(-q / 2, -q / 6, q, q / 3); else if (i % 4 === 2) { g.beginPath(); g.ellipse(0, 0, q * 0.6, q * 0.25, 0, 0, 7); g.fill(); } else { g.beginPath(); g.moveTo(0, -q * 0.6); g.lineTo(q * 0.5, q * 0.4); g.lineTo(-q * 0.5, q * 0.4); g.fill(); } g.restore(); }
    g.restore();
  }, 260);
}

/** Bepflanzung: Blätter und Blüten statt Kugeln. Mitte, Breite, Tiefe, Anzahl */
export function blumen(b: Bauer, x: number, y: number, z: number, br: number, t: number, n: number, winter = false, saat = 1) {
  const r = pseudoZufall(saat * 97 + 5), o: BauOpt = { kollision: false, verlauf: false, schatten: false }, F = winter ? [0x8a6a94, 0xe6e2ea, 0x9a4a5a] : [0xe0556e, 0xf0c23a, 0xf6f0e6, 0x8d62c0, 0xe98336, 0xd8456a];
  const blatt = new THREE.Shape(); blatt.moveTo(0, 0); blatt.quadraticCurveTo(0.034, 0.07, 0, 0.17); blatt.quadraticCurveTo(-0.034, 0.07, 0, 0); const B0 = new THREE.ShapeGeometry(blatt, 3), B1 = B0.clone().rotateY(Math.PI);
  const bluete = new THREE.Shape(); for (let i = 0; i <= 20; i++) { const w = (i / 20) * Math.PI * 2, q = 0.03 + 0.026 * Math.abs(Math.cos(w * 2.5)); if (i) bluete.lineTo(Math.cos(w) * q, Math.sin(w) * q); else bluete.moveTo(q, 0); } const K = new THREE.ShapeGeometry(bluete).rotateX(-Math.PI / 2), M = new THREE.CircleGeometry(0.014, 6).rotateX(-Math.PI / 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const px = x + (r() - 0.5) * br, pz = z + (r() - 0.5) * t, h = 0.13 + r() * 0.2, f = F[Math.floor((px * 1.3 + 50 + r() * 1.2) % F.length)];
    for (let k = 0; k < 5; k++) { q.setFromEuler(new THREE.Euler(0.35 + r() * 0.75, k * 1.257 + r(), 0, 'YXZ')); m.compose(new THREE.Vector3(px, y, pz), q, new THREE.Vector3(1, 0.7 + r() * 0.8, 1)); const g = [0x4f8a3e, 0x67a04a, 0x3f7538][k % 3]; b.form(B0, m, g, o); b.form(B1, m, g, o); }
    for (let k = 0; k < (winter ? 1 : 2); k++) { const bx = px + (r() - 0.5) * 0.12, bz = pz + (r() - 0.5) * 0.12, by = y + h * (0.7 + r() * 0.5), gr = 0.85 + r() * 0.8; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9)); m.compose(new THREE.Vector3(bx, by, bz), q, new THREE.Vector3(gr, gr, gr)); b.form(K, m, f, o); m.setPosition(bx, by + 0.004, bz); b.form(M, m, 0xe9b52c, o); b.stab([px, y, pz], [bx, by, bz], 0.008, 0x4f8a3e, { ...o, seiten: 3 }); }
  }
}
/** Geschnittene Hecke mit Blättern an der Oberfläche */
export function hecke(b: Bauer, x: number, z: number, br: number, h: number, t: number, saat = 1) {
  const r = pseudoZufall(saat * 31 + 2), o: BauOpt = { kollision: false, verlauf: false, schatten: false };
  b.box(x, 0, z, br, h, t, 0x39592f, { stoff: 'gras', rund: 0.12 });
  const s = new THREE.Shape(); s.moveTo(0, -0.05); s.quadraticCurveTo(0.036, 0, 0, 0.055); s.quadraticCurveTo(-0.036, 0, 0, -0.05); const G0 = new THREE.ShapeGeometry(s, 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = Math.round((br * h * 2 + br * t + h * t * 2) * 62);
  for (let i = 0; i < n; i++) { const u = r() * (br * h * 2 + br * t + h * t * 2), p = new THREE.Vector3(), a = new THREE.Vector3(); if (u < br * h * 2) { a.set(0, 0, u < br * h ? 1 : -1); p.set((r() - 0.5) * br, r() * h, (a.z * t) / 2); } else if (u < br * h * 2 + br * t) { a.set(0, 1, 0); p.set((r() - 0.5) * br, h, (r() - 0.5) * t); } else { a.set(r() > 0.5 ? 1 : -1, 0, 0); p.set((a.x * br) / 2, r() * h, (r() - 0.5) * t); }
    const d = a.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.2, r() - 0.5)).normalize(); q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * 6)); m.compose(p.addScaledVector(a, 0.02 + r() * 0.04).add(new THREE.Vector3(x, 0, z)), q, new THREE.Vector3(1.1, 1.1, 1.1)); b.form(G0, m, [0x4f8240, 0x629a4a, 0x41703a, 0x74a653][Math.floor(r() * 4)], o); }
}
