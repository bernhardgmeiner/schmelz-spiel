// Fachräume, Klassen und Büros. Farben und Einrichtung nach Fotos der Schule.
// Ostseite: x von 14 (Gangwand) bis 21,1 (Fenster), Westseite gespiegelt.

import * as THREE from 'three';
import { Bauer, bildSpaeter, pseudoZufall, schild, SCHRIFT } from './bauer';
import { BODEN, GALERIE, OG2, RAUM_X } from './masse';
import { computer, deko, F, kram, lautsprecher, licht, moebel, pflanze, projektor, raum, regal, rucksack, schriftzug, sofa, stuhl, tafel, tisch, uhr, waschplatz, type Haenge } from './moebel';
import { plakat, type Plakat } from './plakate';
import { merke } from './stellen';
import { oesterreichkarte, periodensystem, weltkarte } from './schmuck';

/** Lichte Breite der Räume mit nur einem Türflügel, passend zur Öffnung in der Gangwand */
const EIN = 1.2;

const [XI, XA] = RAUM_X, O = -Math.PI / 2, W = Math.PI / 2, S = Math.PI;
const GRAU_BODEN = 0x8d9499, VORHANG = 0x5f7f68, TUERKIS = 0x8fbab4, HELLGELB = 0xede3bd, MINT = 0xcbdccb;
type Z = CanvasRenderingContext2D;

export function baueRaeume(b: Bauer, haenge: Haenge) {
  const in_ = (n: string, f: () => void) => b.in(`innen-${n}`, 'innen', f);
  in_('bibliothek', () => bibliothek(b, haenge)); in_('klasse', () => klasse(b, haenge));
  in_('labor', () => labor(b, haenge)); in_('musik', () => musiksaal(b, haenge));
  in_('lehrer', () => lehrerzimmer(b, haenge)); in_('direktion', () => direktion(b, haenge)); in_('sekretariat', () => sekretariat(b, haenge));
  in_('klasse2', () => klasse2B(b, haenge)); in_('klasse3', () => klasse6A(b, haenge));
}

// ---------- Bibliothek ----------
function bibliothek(b: Bauer, haenge: Haenge) {
  const y = BODEN, z0 = 10, z1 = 22.5, r = pseudoZufall(9);
  raum(b, XI, XA, z0, z1, { boden: 0xc09258, bodenStoff: 'parkett', farben: [0xf6f0df, 0x3f9d95, 0xf6f0df, 0xf6f0df], seite: 1, tueren: [16] });
  regal(b, 17.4, y, z0 + 0.18, 6.6, 'x', false, 2.4, r);
  regal(b, 16.6, y, 13.1, 2.5, 'z', true, 1.55, r); regal(b, 19.1, y, 13.1, 2.5, 'z', true, 1.55, r);
  regal(b, XI + 0.22, y, 20.4, 3.4, 'z', false, 2.4, r); regal(b, XI + 0.22, y, 12.6, 3.6, 'z', false, 2.4, r);
  merke('leselampe', 17.4, y, 17.4, 1.1); merke('sitzsack', 20.2, y, 21.6, 0.5); merke('sitzsack', 20.3, y, 15.2, 0.5); merke('buecherstapel', 17.3, y, 20.4, 0.5);
  // Lesetisch mit blauen Stühlen
  tisch(b, 18.2, y, 17.4, 3.0, 1.2, F.ERLE, F.STAHL);
  for (let i = 0; i < 4; i++) { stuhl(b, 17.1 + i * 0.74, y, 16.6, S, 0x2f69a8, F.ALU); stuhl(b, 17.1 + i * 0.74, y, 18.2, 0, 0x2f69a8, F.ALU); if (i % 2) kram(b, 17.1 + i * 0.74, y + 0.745, 17.15, i + 3); }
  for (const x of [17.4, 19]) { b.zylinder(x, y + 0.74, 17.4, 0.09, 0.1, 0.02, 0x1f6b4a, deko); b.stab([x, y + 0.74, 17.4], [x, y + 1.1, 17.4], 0.02, 0xc9a24a, deko); b.box(x, y + 1.08, 17.4, 0.3, 0.09, 0.14, 0x1f7a52, { ...deko, rund: 0.04 }); }
  sofa(b, 17.4, y, 21.95, 0, 2.2, 0x2f9088);
  for (const [x, z, f] of [[20.2, 21.6, 0xd96a3a], [19.4, 22.0, 0xe0ac3a], [20.3, 15.2, 0xc94a68]] as number[][]) { b.kugel(x, y + 0.28, z, 0.46, f, { ...deko, sy: 0.66, fein: 3, stoff: 'gewebe' }); b.kugel(x + 0.06, y + 0.5, z + 0.06, 0.28, f, { ...deko, sy: 0.7, fein: 3, stoff: 'gewebe' }); b.kollision(x, y + 0.3, z, 0.75, 0.6, 0.75, undefined, true); }
  b.box(17.4, y + 0.01, 20.4, 2.6, 0.012, 1.7, 0x9c3b33, { ...deko, stoff: 'gewebe' }); b.zylinder(17.4, y + 0.38, 20.4, 0.42, 0.42, 0.035, F.ERLE, { ...deko, seiten: 30, stoff: 'holz' }); for (let i = 0; i < 3; i++) b.stab([17.4 + Math.cos(i * 2.1) * 0.3, y, 20.4 + Math.sin(i * 2.1) * 0.3], [17.4 + Math.cos(i * 2.1) * 0.15, y + 0.38, 20.4 + Math.sin(i * 2.1) * 0.15], 0.04, F.ERLE, deko);
  for (let i = 0; i < 4; i++) b.box(17.3, y + 0.415 + i * 0.028, 20.4, 0.24, 0.026, 0.17, [0xa8372f, 0x2f5f96, 0xd9a432, 0x2f7a58][i], { ...deko, drehung: i * 0.4 });
  pflanze(b, 20.7, y, 10.6, 1.3); pflanze(b, 15.9, y, 22.1, 1.1);
  haenge(schild(['Lesen · Schmökern · Nachschlagen', 'Lernen · Arbeiten'], 3.6, 0.62, '#3f9d95'), 17.6, y + 2.95, z1 - 0.02, S);
  haenge(plakat('buch'), 18.95, y + 1.75, z1 - 0.02, S); haenge(plakat('haiku'), 15.4, y + 1.75, z1 - 0.02, S); haenge(plakat('quelle'), 19.8, y + 1.75, z1 - 0.02, S); uhr(b, 20.2, y + 2.85, z1 - 0.05, S, 0.2);
}

/** Zweiertische in Reihen mit Blick nach vorne (nach Süden zur Tafel) */
function reihen(b: Bauer, s: number, y: number, zA: number, n: number, ab: number, xs: number[], platte: number, bein: number, sitz: number, rohr: number, kufen: boolean, saat: number, blick = 1) {
  const taschen = [0x2f5f96, 0xc9502f, 0x22262b, 0x3f8f6a, 0x7f58a8, 0xe0a030];
  for (let i = 0; i < n; i++) xs.forEach((ax, k) => {
    const x = s * ax, z = zA + i * ab; tisch(b, x, y, z, 1.32, 0.55, platte, bein, 0.74, kufen);
    for (const q of [-0.34, 0.34]) { const m = (i * 5 + k * 3 + (q > 0 ? 1 : 0) + saat) % 7; stuhl(b, x + q, y, z - blick * (0.5 + (m % 3) * 0.05), (blick > 0 ? S : 0) + (m - 3) * 0.06, sitz, rohr); if (m < 5) kram(b, x + q, y + 0.745, z, m + saat); if (m === 2 || m === 5) rucksack(b, x + q * 2.35, y, z - blick * 0.25, m, taschen[(i + k + m) % 6]); }
  });
}

// ---------- Klassenzimmer im Erdgeschoß: türkise Wände, blaue Tischgestelle ----------
function klasse(b: Bauer, haenge: Haenge) {
  const y = BODEN, z0 = 24, z1 = 36.5;
  raum(b, XI, XA, z0, z1, { boden: GRAU_BODEN, farben: [0xf4f2ea, TUERKIS, TUERKIS, 0xf4f2ea], seite: 1, tueren: [30], vorhang: VORHANG });
  tafel(b, haenge, 17.6, y, z1, S, 3.6, (g: Z, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.13}px ${SCHRIFT}`; g.fillText('Zinseszins', w * 0.05, h * 0.2); g.font = `500 ${h * 0.14}px ${SCHRIFT}`; g.fillText('K = K₀ · (1 + p/100)ⁿ', w * 0.05, h * 0.45, w * 0.5);
    g.strokeStyle = '#ffe08a'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.62, h * 0.15); g.lineTo(w * 0.62, h * 0.85); g.lineTo(w * 0.95, h * 0.85); g.stroke();
    g.strokeStyle = '#f59a8a'; g.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30; g.lineTo(w * (0.62 + t * 0.32), h * (0.8 - (0.6 * (Math.exp(2.4 * t) - 1)) / (Math.exp(2.4) - 1))); } g.stroke();
  });
  projektor(b, 17.6, y + 3.1, z1, S); lautsprecher(b, 15.3, y + 2.75, z1 - 0.18, S); lautsprecher(b, 19.9, y + 2.75, z1 - 0.18, S); uhr(b, 20.55, y + 2.9, z1 - 0.05, S, 0.19);
  tisch(b, 19.6, y, 34.9, 1.5, 0.7, 0xf4f3ee, 0x2f62a8); stuhl(b, 19.6, y, 35.6, 0, F.SCHWARZ, F.ALU); computer(b, 19.9, y + 0.74, 34.95, S);
  // Globus
  merke('globus', 19.05, y, 34.9, 1.05); merke('weltkarte', XI, y, 26.7, 1.6);
  b.zylinder(19.05, y + 0.74, 34.9, 0.05, 0.11, 0.05, F.HOLZ, { ...deko, seiten: 18 }); b.stab([19.05, y + 0.78, 34.9], [19.05, y + 0.86, 34.9], 0.03, 0xc9a24a, deko); b.kugel(19.05, y + 1.04, 34.9, 0.17, 0x3f8fc4, { ...deko, fein: 4 }); for (const [a, c, g] of [[0.4, 0.3, 0.1], [2.1, -0.1, 0.11], [3.9, 0.35, 0.12], [5.2, -0.4, 0.07]]) b.kugel(19.05 + Math.cos(a) * 0.085, y + 1.04 + c * 0.15, 34.9 + Math.sin(a) * 0.085, g, 0x8aa85a, { ...deko, fein: 2 });
  waschplatz(b, XI + 0.05, y, 34.9, W);
  reihen(b, 1, y, 26.5, 4, 1.62, [16.05, 18.85], 0xf4f3ee, 0x2f62a8, F.SCHWARZ, F.ALU, false, 1);
  haenge(weltkarte(2.3, 1.3), XI + 0.045, y + 1.95, 26.7, W); haenge(plakat('massstab'), 16, y + 1.75, z0 + 0.02); haenge(plakat('pythagoras'), 17, y + 1.75, z0 + 0.02); haenge(oesterreichkarte(1.9, 1.08), 19.3, y + 1.85, z0 + 0.02);
  b.box(16.6, y, z0 + 0.24, 2.4, 0.9, 0.42, F.BUCHE, { moebel: true, stoff: 'holz' }); for (let i = 1; i < 4; i++) b.box(15.4 + i * 0.6, y + 0.04, z0 + 0.455, 0.012, 0.82, 0.01, 0x7a5a34, deko); pflanze(b, 20.6, y, 36.0, 1.1);
}

// ---------- Labor ----------
function labor(b: Bauer, haenge: Haenge) {
  const y = BODEN, z0 = 10, z1 = 22.5, r = pseudoZufall(77);
  raum(b, -XA, -XI, z0, z1, { boden: 0x9aa4a8, farben: [0xf4f2ea, 0xf4f2ea, MINT, 0xf4f2ea], seite: -1, tueren: [16] });
  tafel(b, haenge, -17.6, y, z0, 0, 3.8, (g: Z, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.14}px ${SCHRIFT}`; g.fillText('6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂', w * 0.05, h * 0.3, w * 0.9); g.font = `500 ${h * 0.12}px ${SCHRIFT}`; g.fillStyle = '#ffe08a'; g.fillText('Fotosynthese: Mit Licht entsteht Zucker', w * 0.05, h * 0.58, w * 0.9);
  });
  projektor(b, -17.6, y + 3.1, z0, 0);
  const glas = [0x3fb8ae, 0xd95a72, 0xe8bd3a, 0x7fb64a, 0x8f70c8], GL = 0xdceef2;
  const kolben = (x: number, yy: number, z: number, f: number) => { b.zylinder(x, yy, z, 0.055, 0.1, 0.07, f, { ...deko, seiten: 18 }); b.zylinder(x, yy + 0.07, z, 0.024, 0.055, 0.07, GL, { ...deko, seiten: 18 }); b.zylinder(x, yy + 0.14, z, 0.024, 0.024, 0.08, GL, { ...deko, seiten: 14 }); b.zylinder(x, yy + 0.215, z, 0.031, 0.031, 0.01, GL, { ...deko, seiten: 14 }); };
  for (let i = 0; i < 3; i++) {
    const z = 13.9 + i * 2.3, cx = -17.9, L = 4.7;
    b.box(cx, y + 0.86, z, L, 0.04, 0.78, 0xf6f5f0, { ...deko, rund: 0.012 }); b.kollision(cx, y + 0.45, z, L, 0.9, 0.78, undefined, true);
    for (const k of [-1, 0, 1]) b.box(cx + k * 1.85, y, z, 0.62, 0.86, 0.6, 0xb03a42, { ...deko, rund: 0.012 }); for (const k of [-1, 0, 1]) b.box(cx + k * 1.85, y + 0.55, z + 0.305, 0.16, 0.02, 0.02, F.ALU, deko);
    b.box(cx, y + 0.9, z, L, 0.012, 0.05, 0xc4cacc, { ...deko, stoff: 'metall' });
    for (const k of [-0.95, 0.95]) { b.stab([cx + k, y + 0.9, z], [cx + k, y + 1.2, z], 0.03, F.ALU, deko); b.stab([cx + k, y + 1.2, z - 0.01], [cx + k, y + 1.18, z + 0.16], 0.025, F.ALU, deko); b.zylinder(cx + k + 0.18, y + 0.9, z, 0.025, 0.03, 0.09, 0xe0b830, { ...deko, seiten: 10 }); }
    for (let k = 0; k < 5; k++) { const x = cx - 1.9 + k * 0.95; b.zylinder(x, y + 0.56, z + 0.72, 0.17, 0.17, 0.035, F.ERLE, { ...deko, seiten: 22, stoff: 'holz' }); b.stab([x, y, z + 0.72], [x, y + 0.56, z + 0.72], 0.05, F.STAHL, deko); b.zylinder(x, y, z + 0.72, 0.19, 0.2, 0.02, F.STAHL, { ...deko, seiten: 18 }); }
    for (let k = 0; k < 6; k++) {
      const x = cx - 2.05 + k * 0.82, c = glas[(i * 2 + k) % 5];
      if ((k + i) % 3 === 0) { // Mikroskop
        b.box(x, y + 0.9, z + 0.2, 0.17, 0.035, 0.22, 0x26303c, { ...deko, rund: 0.012 }); b.box(x, y + 0.93, z + 0.28, 0.045, 0.27, 0.055, 0xeceae2, { ...deko, rund: 0.015 }); b.box(x, y + 1.02, z + 0.2, 0.13, 0.012, 0.13, 0x26303c, deko); b.zylinder(x, y + 1.05, z + 0.19, 0.022, 0.016, 0.1, 0xc4cacc, { ...deko, seiten: 12 }); b.stab([x, y + 1.15, z + 0.2], [x, y + 1.3, z + 0.3], 0.045, 0x26303c, { ...deko, seiten: 12 });
      } else { kolben(x, y + 0.9, z + 0.18, c); if (k % 2) for (let q = 0; q < 4; q++) b.zylinder(x + 0.2 + q * 0.035, y + 0.92, z - 0.2, 0.012, 0.012, 0.12, glas[(q + k) % 5], { ...deko, seiten: 8 }); }
    }
  }
  for (let i = 0; i < 3; i++) for (const k of [-1.4, 0.2, 1.7]) merke(k > 0 && k < 1 ? 'mikroskop' : 'kolben', -17.9 + k, y, 13.9 + i * 2.3, 1.05);
  merke('giftschrank', -15, y, 22, 1.4); merke('feuerloescher', -20.7, y, 10.3, 0.7); merke('periodensystem', -XI, y, 20, 1.7);
  // Glasschrank mit Chemikalien
  b.box(-15.0, y, 22.25, 1.5, 2.1, 0.42, F.ERLE, { moebel: true, stoff: 'holz' }); b.box(-15.0, y + 0.62, 22.035, 1.4, 1.4, 0.01, 0x8a6a44, deko);
  for (let e = 0; e < 4; e++) { b.box(-15.0, y + 0.62 + e * 0.35, 21.98, 1.4, 0.015, 0.1, F.BUCHE, deko); for (let k = 0; k < 10; k++) if (r() < 0.8) b.zylinder(-15.62 + k * 0.138, y + 0.635 + e * 0.35, 21.98, 0.03, 0.045, 0.14 + r() * 0.09, [0x7a4a22, 0xe8f0f2, 0x3f77b5, 0xf4efe2, 0x7a4a22][Math.floor(r() * 5)], { ...deko, seiten: 12 }); }
  b.zylinder(-20.7, y + 0.5, 10.3, 0.08, 0.08, 0.46, 0xc9281e, { ...deko, seiten: 18, rund: 0 }); b.zylinder(-20.7, y + 0.96, 10.3, 0.02, 0.05, 0.08, 0x1c1d20, deko);
  skelett(b, -20.35, y, 21.7);
  waschplatz(b, -XI - 0.05, y, 12.2, O);
  haenge(periodensystem(), -XI - 0.045, y + 1.95, 20.0, O); haenge(plakat('ph'), -16.4, y + 1.8, z1 - 0.02, S); haenge(plakat('zelle'), -18.4, y + 1.8, z1 - 0.02, S); haenge(plakat('sicher'), -17.4, y + 1.8, z1 - 0.02, S);
}

function skelett(b: Bauer, x: number, y: number, z: number) {
  merke('skelett', x, y, z, 1.6);
  const K = 0xece2c8; b.zylinder(x, y, z, 0.26, 0.29, 0.05, 0x2c3036, { kollision: true, seiten: 24 }); b.stab([x, y, z + 0.07], [x, y + 1.62, z + 0.07], 0.025, 0x8a9297, deko);
  b.kugel(x, y + 1.7, z, 0.1, K, { ...deko, sy: 1.12, sz: 1.15, fein: 3 }); b.box(x, y + 1.58, z - 0.045, 0.1, 0.05, 0.09, K, { ...deko, rund: 0.02 });
  for (const s of [-1, 1]) {
    b.kugel(x + s * 0.036, y + 1.7, z - 0.095, 0.026, 0x1a1614, { ...deko, fein: 2 });
    b.stab([x, y + 1.42, z], [x + s * 0.19, y + 1.44, z], 0.022, K, deko); b.stab([x + s * 0.19, y + 1.44, z], [x + s * 0.23, y + 1.12, z], 0.032, K, deko); b.stab([x + s * 0.225, y + 1.11, z], [x + s * 0.23, y + 0.84, z - 0.05], 0.022, K, deko); b.stab([x + s * 0.24, y + 1.11, z], [x + s * 0.25, y + 0.84, z - 0.04], 0.018, K, deko); b.box(x + s * 0.24, y + 0.7, z - 0.05, 0.06, 0.14, 0.025, K, { ...deko, rund: 0.01 });
    b.stab([x + s * 0.08, y + 0.92, z], [x + s * 0.1, y + 0.5, z], 0.042, K, deko); b.stab([x + s * 0.1, y + 0.49, z], [x + s * 0.1, y + 0.1, z], 0.03, K, deko); b.box(x + s * 0.1, y + 0.06, z - 0.06, 0.07, 0.035, 0.2, K, { ...deko, rund: 0.014 }); b.kugel(x + s * 0.1, y + 0.5, z, 0.034, K, deko);
  }
  for (let i = 0; i < 9; i++) b.form(new THREE.TorusGeometry(0.1 + Math.sin((i + 2) * 0.3) * 0.04, 0.008, 6, 22), new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.14).scale(new THREE.Vector3(1.1, 0.8, 1)).setPosition(x, y + 1.42 - i * 0.034, z), K, deko);
  for (let i = 0; i < 15; i++) b.box(x, y + 0.94 + i * 0.042, z + 0.03, 0.045, 0.03, 0.04, K, { ...deko, rund: 0.008 });
  b.form(new THREE.TorusGeometry(0.105, 0.032, 8, 22), new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.35).setPosition(x, y + 0.93, z), K, deko);
}

// ---------- Musiksaal 52 ----------
function musiksaal(b: Bauer, haenge: Haenge) {
  const z0 = 24, z1 = 36.5, y0 = BODEN, y = BODEN + 0.15;
  raum(b, -XA, -XI, z0, z1, { boden: 0x7f8a90, farben: [0xf4efe2, 0xf4efe2, HELLGELB, 0xf4efe2], seite: -1, tueren: [30], vorhang: VORHANG });
  b.box(-17.57, y0, 34.5, 7.04, 0.15, 4.0, 0xa9763f, { stoff: 'parkett' });
  // Flügel aus schwarzem Lack
  const p = new THREE.Shape(); p.moveTo(-0.75, -0.9); p.lineTo(0.75, -0.9); p.lineTo(0.75, 0.15); p.bezierCurveTo(0.75, 0.8, 0.15, 0.6, 0, 1.15); p.bezierCurveTo(-0.15, 1.45, -0.75, 1.4, -0.75, 0.9); p.closePath();
  const fx = -16.0, fz = 34.5, LACK = 0x0f1012, drehe = new THREE.Matrix4().makeRotationY(Math.PI);
  b.form(new THREE.ExtrudeGeometry(p, { depth: 0.3, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 26 }).rotateX(-Math.PI / 2), drehe.clone().setPosition(fx, y + 0.64, fz), LACK, { ...deko, stoff: 'metall' });
  const deckel = new THREE.ExtrudeGeometry(p, { depth: 0.022, bevelEnabled: false, curveSegments: 26 }).rotateX(-Math.PI / 2).translate(0.75, 0, 0).rotateZ(0.62).translate(-0.75, 0, 0);
  b.form(deckel, drehe.clone().setPosition(fx, y + 0.97, fz), LACK, { ...deko, stoff: 'metall' }); b.stab([fx - 0.6, y + 0.96, fz - 0.2], [fx - 0.35, y + 1.62, fz - 0.2], 0.02, LACK, deko);
  b.box(fx, y + 0.955, fz - 0.05, 1.3, 0.01, 1.5, 0xb98a3a, { ...deko, stoff: 'metall' });
  b.box(fx, y + 0.64, 33.42, 1.5, 0.05, 0.34, LACK, deko); b.box(fx, y + 0.69, 33.45, 1.24, 0.022, 0.16, 0xfbfaf4, deko);
  for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) b.box(fx - 0.6 + i * 0.0344, y + 0.705, 33.49, 0.014, 0.018, 0.095, 0x101012, deko);
  for (let i = 1; i < 36; i++) b.box(fx - 0.617 + i * 0.0344, y + 0.7122, 33.45, 0.002, 0.001, 0.16, 0x8a8a86, deko);
  b.box(fx, y + 0.98, 33.7, 0.8, 0.26, 0.015, LACK, { ...deko, kippX: 0.25 }); b.box(fx, y + 1.0, 33.67, 0.42, 0.24, 0.008, 0xfdfdfa, { ...deko, kippX: 0.25 });
  for (const [dx, dz] of [[-0.6, -0.65], [0.6, -0.65], [0.15, 0.9]]) { b.zylinder(fx + dx, y + 0.06, fz + dz, 0.06, 0.038, 0.6, LACK, { ...deko, seiten: 14 }); b.zylinder(fx + dx, y, fz + dz, 0.04, 0.04, 0.05, 0xb98a3a, { ...deko, seiten: 12 }); }
  b.kollision(fx, y + 0.5, fz + 0.05, 1.55, 1, 2.35, undefined, true);
  b.box(fx, y + 0.42, 32.85, 0.72, 0.08, 0.34, 0x1c1d20, { ...deko, rund: 0.03, stoff: 'gewebe' }); for (const [q, w] of [[-0.3, -0.12], [0.3, -0.12], [-0.3, 0.12], [0.3, 0.12]]) b.stab([fx + q, y, 32.85 + w], [fx + q, y + 0.42, 32.85 + w], 0.035, LACK, deko);
  // Schlagzeug
  merke('schlagzeug', -19.6, y, 34.9, 0.8); merke('trommel', -14.75, y, 33.45, 0.8);
  const dx = -19.6, dz = 35.2, ROT = 0xa3242e;
  for (const [t, r, f] of [[0.42, 0.29, ROT], [0.44, 0.27, 0xf4f1e6]]) b.form(new THREE.CylinderGeometry(r, r, t, 34).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(dx, y + 0.31, dz), f, deko);
  for (const s of [-1, 1]) b.form(new THREE.TorusGeometry(0.29, 0.016, 8, 36), new THREE.Matrix4().makeTranslation(dx, y + 0.31, dz + s * 0.2), 0xd5d9db, { ...deko, stoff: 'metall' });
  for (const [ex, ez, r, h, hh] of [[-0.48, 0.24, 0.19, 0.42, 0.32], [0.5, 0.28, 0.18, 0.55, 0.14], [-0.18, 0.02, 0.14, 0.7, 0.2], [0.19, 0.02, 0.15, 0.7, 0.21]]) { b.zylinder(dx + ex, y + h, dz + ez, r, r, hh, ROT, { ...deko, seiten: 28 }); b.zylinder(dx + ex, y + h + hh, dz + ez, r * 1.02, r * 1.02, 0.015, 0xd5d9db, { ...deko, seiten: 28 }); b.zylinder(dx + ex, y + h + hh + 0.016, dz + ez, r * 0.95, r * 0.95, 0.004, 0xf6f4ec, { ...deko, seiten: 28 }); if (ez > 0.1) for (let k = 0; k < 3; k++) b.stab([dx + ex + Math.cos(k * 2.1) * r, y, dz + ez + Math.sin(k * 2.1) * r], [dx + ex + Math.cos(k * 2.1) * r * 0.9, y + h + 0.1, dz + ez + Math.sin(k * 2.1) * r * 0.9], 0.016, 0xc4cacc, deko); }
  for (const [ex, ez, h, r] of [[-0.78, 0.05, 0.98, 0.18], [-0.62, -0.25, 1.25, 0.23], [0.72, -0.1, 1.2, 0.26]]) { b.stab([dx + ex, y, dz + ez], [dx + ex, y + h, dz + ez], 0.02, 0xc4cacc, deko); for (let k = 0; k < 3; k++) b.stab([dx + ex + Math.cos(k * 2.1) * 0.2, y, dz + ez + Math.sin(k * 2.1) * 0.2], [dx + ex, y + 0.25, dz + ez], 0.014, 0xc4cacc, deko); b.zylinder(dx + ex, y + h, dz + ez, 0.025, r, 0.022, 0xd4a83a, { ...deko, seiten: 34, kippX: 0.14, stoff: 'metall' }); }
  b.zylinder(dx, y + 0.42, dz + 0.72, 0.17, 0.17, 0.07, 0x1c1d20, { ...deko, seiten: 22 }); b.stab([dx, y, dz + 0.72], [dx, y + 0.42, dz + 0.72], 0.035, 0xc4cacc, deko);
  b.kollision(dx, y + 0.5, dz + 0.1, 1.7, 1, 1.2, undefined, true);
  for (const [x, z, f, h] of [[-14.55, 33.3, 0x6b2f1c, 0.76], [-14.95, 33.65, 0x8f4526, 0.76]]) { b.zylinder(x, y, z, 0.15, 0.11, h * 0.4, f, { ...deko, seiten: 26, stoff: 'holz' }); b.zylinder(x, y + h * 0.4, z, 0.14, 0.15, h * 0.6, f, { ...deko, seiten: 26, stoff: 'holz' }); b.zylinder(x, y + h, z, 0.145, 0.145, 0.03, 0xc4cacc, { ...deko, seiten: 26 }); b.zylinder(x, y + h + 0.03, z, 0.135, 0.135, 0.006, 0xeee4cc, { ...deko, seiten: 26 }); b.kollision(x, y + 0.4, z, 0.3, 0.8, 0.3, undefined, true); }
  // Gitarren an der Wand, darüber Lehrplakate
  gitarre(b, -17.0, y + 1.35, z1 - 0.09, 'klassisch', 0xc98840); gitarre(b, -17.7, y + 1.35, z1 - 0.09, 'klassisch', 0x9a5a2c); gitarre(b, -18.4, y + 1.35, z1 - 0.07, 'e', 0xb5202a); gitarre(b, -19.1, y + 1.3, z1 - 0.07, 'e', 0x17181b); gitarre(b, -20.5, y + 1.35, z1 - 0.07, 'e', 0xe9d9a8);
  (['walzer', 'kammerton', 'stimmen', 'dynamik', 'familien', 'durmoll'] as Plakat[]).forEach((n, i) => haenge(plakat(n), -20.4 + i * 1.1, y + 2.75, z1 - 0.02, S));
  tafel(b, haenge, -17.5, y0, z0, 0, 3.4, (g: Z, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; for (const o of [0.2, 0.62]) for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(w * 0.05, h * (o + k * 0.045)); g.lineTo(w * 0.95, h * (o + k * 0.045)); g.stroke(); }
    g.fillStyle = '#fff'; for (let k = 0; k < 8; k++) { const x = w * (0.2 + k * 0.09), q = h * (0.425 - k * 0.0225), ab = k > 5 ? -1 : 1; if (!k) { g.beginPath(); g.moveTo(x - 24, q); g.lineTo(x + 24, q); g.stroke(); } g.save(); g.translate(x, q); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, 13, 9, 0, 0, 7); g.fill(); g.restore(); g.beginPath(); g.moveTo(x + 11 * ab, q - 3 * ab); g.lineTo(x + 11 * ab, q - 62 * ab); g.stroke(); }
    // Violinschlüssel: Die Schnecke liegt um die g-Linie
    { const x = w * 0.105, z = h * 0.045, gl = h * 0.335; g.lineWidth = 4; g.beginPath(); g.moveTo(x + z * 0.1, gl + z * 0.45); g.bezierCurveTo(x - z * 0.7, gl + z * 0.3, x - z * 0.4, gl - z * 0.75, x + z * 0.3, gl - z * 0.6); g.bezierCurveTo(x + z * 1.2, gl - z * 0.3, x + z * 0.9, gl + z, x, gl + z); g.bezierCurveTo(x - z * 1.6, gl + z, x - z * 1.5, gl - z * 0.9, x - z * 0.2, gl - z * 2); g.bezierCurveTo(x + z * 0.8, gl - z * 2.9, x + z * 0.6, gl - z * 4.2, x + z * 0.2, gl - z * 4); g.bezierCurveTo(x - z * 0.5, gl - z * 3.6, x - z * 0.1, gl - z * 2, x + z * 0.35, gl + z * 1.6); g.bezierCurveTo(x + z * 0.45, gl + z * 2.4, x - z * 0.5, gl + z * 2.5, x - z * 0.55, gl + z * 1.9); g.stroke(); } g.font = `600 ${h * 0.1}px ${SCHRIFT}`; g.fillText('C-Dur', w * 0.05, h * 0.12);
  });
  // Runder blauer Tisch auf braunem Teppich
  b.zylinder(-17.3, y0 + 0.002, 27.6, 1.75, 1.75, 0.014, 0x6d4530, { ...deko, seiten: 48, stoff: 'gewebe' }); for (const r of [1.62, 1.2]) b.form(new THREE.RingGeometry(r - 0.03, r + 0.03, 48).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(-17.3, y0 + 0.018, 27.6), 0xe6d8b8, { ...deko, stoff: 'gewebe' });
  b.zylinder(-17.3, y0 + 0.72, 27.6, 0.62, 0.62, 0.03, 0x2f6cae, { ...deko, seiten: 40 }); b.zylinder(-17.3, y0, 27.6, 0.04, 0.05, 0.72, F.STAHL, deko); b.zylinder(-17.3, y0 + 0.015, 27.6, 0.3, 0.33, 0.03, F.STAHL, { ...deko, seiten: 26 }); b.kollision(-17.3, y0 + 0.37, 27.6, 1, 0.75, 1, undefined, true);
  for (let i = 0; i < 6; i++) { const w = i * 1.047 + 0.3; stuhl(b, -17.3 + Math.sin(w) * 1.05, y0, 27.6 + Math.cos(w) * 1.05, w, F.ERLE, F.STAHL); }
  for (let i = 0; i < 4; i++) stuhl(b, -19.9 + i * 0.7, y0, 30.0, S, F.ERLE, F.STAHL);
  for (const z of [25.0, 26.2]) { b.box(-XI - 0.27, y0, z - 0.2, 0.46, 1.9, 1.15, F.ERLE, { moebel: true, stoff: 'holz' }); b.box(-XI - 0.505, y0 + 0.05, z - 0.2, 0.01, 1.8, 0.012, 0x6b4a28, deko); for (const k of [-0.07, 0.07]) b.box(-XI - 0.51, y0 + 0.95, z - 0.2 + k, 0.02, 0.12, 0.015, F.ALU, deko); }
  for (const x of [-20.8, -14.4]) lautsprecher(b, x, y + 2.35, z1 - 0.2, S);
}

function gitarre(b: Bauer, x: number, y: number, z: number, art: 'klassisch' | 'e', farbe: number) {
  merke(art === 'klassisch' ? 'gitarre' : 'egitarre', x, y, z, 0);
  const s = new THREE.Shape(), k = art === 'klassisch';
  if (k) { s.moveTo(0, -0.26); s.bezierCurveTo(0.26, -0.26, 0.23, 0.02, 0.125, 0.06); s.bezierCurveTo(0.15, 0.12, 0.17, 0.25, 0, 0.25); s.bezierCurveTo(-0.17, 0.25, -0.15, 0.12, -0.125, 0.06); s.bezierCurveTo(-0.23, 0.02, -0.26, -0.26, 0, -0.26); }
  else { s.moveTo(0, -0.24); s.bezierCurveTo(0.22, -0.24, 0.18, -0.02, 0.125, 0.02); s.bezierCurveTo(0.11, 0.1, 0.2, 0.17, 0.13, 0.23); s.bezierCurveTo(0.08, 0.2, 0.06, 0.12, 0.03, 0.1); s.lineTo(-0.03, 0.1); s.bezierCurveTo(-0.06, 0.14, -0.08, 0.26, -0.15, 0.28); s.bezierCurveTo(-0.2, 0.16, -0.1, 0.08, -0.13, 0.0); s.bezierCurveTo(-0.2, -0.04, -0.22, -0.24, 0, -0.24); }
  const M = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, y, z + (k ? 0.05 : 0.03));
  b.form(new THREE.ExtrudeGeometry(s, { depth: k ? 0.09 : 0.04, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 18 }), M, farbe, { ...deko, stoff: k ? 'holz' : 'metall' });
  const v = z - (k ? 0.05 : 0.025);
  if (k) b.form(new THREE.CircleGeometry(0.048, 26).rotateY(Math.PI), new THREE.Matrix4().makeTranslation(x, y + 0.05, v - 0.008), 0x1c1410, deko); else { b.box(x, y - 0.04, v, 0.09, 0.03, 0.02, 0x101113, deko); b.box(x, y + 0.03, v, 0.09, 0.03, 0.02, 0x101113, deko); b.box(x, y - 0.13, v, 0.1, 0.02, 0.02, 0xc4cacc, deko); }
  b.box(x, y + (k ? 0.16 : 0.06), v - 0.004, 0.052, k ? 0.5 : 0.62, 0.022, 0x3a2418, { ...deko, stoff: 'holz' }); b.box(x, y + (k ? 0.66 : 0.68), v + 0.004, 0.072, 0.16, 0.018, k ? 0x3a2418 : farbe, { ...deko, kippX: -0.12 });
  for (let i = 0; i < 6; i++) { b.box(x - 0.019 + i * 0.0076, y - 0.13, v - 0.018, 0.0016, 0.82, 0.0016, 0xd8d8d2, deko); b.box(x + (i < 3 ? -0.047 : 0.047), y + 0.7 + (i % 3) * 0.045, v, 0.022, 0.014, 0.014, 0xd5d9db, deko); }
  b.box(x, y + 0.63, z + 0.04, 0.05, 0.04, 0.09, 0x2a2c30, deko);
}

// ---------- 1. Stock: Lehrer:innenzimmer ----------
function lehrerzimmer(b: Bauer, haenge: Haenge) {
  const y = GALERIE, z0 = 10, z1 = 22.5, r = pseudoZufall(31);
  raum(b, XI, XA, z0, z1, { boden: 0xa9784a, bodenStoff: 'parkett', farben: [0xf6f1e4, HELLGELB, 0xf6f1e4, 0xf6f1e4], seite: 1, y, tueren: [16], vorhang: 0xd9cba6 });
  for (const z of [13.0, 19.2]) {
    tisch(b, 18.1, y, z, 1.5, 3.4, F.BUCHE, F.STAHL);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) stuhl(b, 18.1 + s * 1.02, y, z - 1.25 + i * 0.84, s > 0 ? W : O, 0x3b4654, F.ALU);
    for (let i = 0; i < 7; i++) { const x = 17.7 + (i % 2) * 0.75, q = z - 1.4 + i * 0.44; if (i % 3 === 0) for (let k = 0; k < 6 + Math.floor(r() * 9); k++) b.box(x, y + 0.74 + k * 0.012, q, 0.16, 0.011, 0.21, [0x3f77b5, 0xe8b23a, 0xc8433a, 0x3f8f6a][Math.floor(r() * 4)], { ...deko, drehung: (r() - 0.5) * 0.25 }); else kram(b, x, y + 0.745, q, i + 2); if (i % 2) { b.zylinder(x + 0.3, y + 0.74, q, 0.04, 0.034, 0.09, [0xc9502f, 0xf4f1e6, 0x2f69a8][i % 3], { ...deko, seiten: 16 }); } }
  }
  computer(b, 18.15, y + 0.745, 20.4, O);
  // Fächer mit Zetteln
  merke('postfach', 17, y, z0 + 0.3, 1.3); merke('kaffeemaschine', 16.2, y, z1 - 0.4, 1.1); merke('tassen', 17.2, y, z1 - 0.4, 1); merke('kuehlschrank', 20.2, y, z1 - 0.5, 1.2);
  b.box(17.0, y + 0.85, z0 + 0.17, 4.2, 1.35, 0.32, F.ERLE, { ...deko, stoff: 'holz' }); b.box(17.0, y, z0 + 0.2, 4.2, 0.85, 0.4, 0xe9e5da, moebel);
  for (let i = 0; i < 12; i++) for (let k = 0; k < 6; k++) { const x = 15.08 + i * 0.35, q = y + 0.9 + k * 0.215; b.box(x, q, z0 + 0.335, 0.31, 0.185, 0.01, 0x3a2c1e, deko); if (r() < 0.75) b.box(x, q + 0.004, z0 + 0.335, 0.24, 0.02 + r() * 0.07, 0.02, [0xfdfdfa, 0xf4e6b8, 0xdfeaf2][Math.floor(r() * 3)], deko); }
  // Kaffee-Ecke
  b.box(17.4, y, z1 - 0.3, 3.4, 0.88, 0.58, 0xe9e5da, { moebel: true }); b.box(17.4, y + 0.88, z1 - 0.3, 3.45, 0.04, 0.62, 0x4a4f55, { ...deko, rund: 0.01 });
  b.box(16.2, y + 0.92, z1 - 0.3, 0.32, 0.42, 0.4, 0x1c1d20, { ...deko, rund: 0.03 }); b.box(16.2, y + 1.0, z1 - 0.51, 0.2, 0.012, 0.1, 0xc4cacc, deko); b.box(16.2, y + 1.24, z1 - 0.505, 0.12, 0.05, 0.01, 0x7fc4f0, licht);
  for (let i = 0; i < 6; i++) b.zylinder(17.0 + (i % 3) * 0.13, y + 0.92, z1 - 0.38 + Math.floor(i / 3) * 0.13, 0.042, 0.036, 0.095, [0xf6f4ec, 0xd9643c, 0x3f77b5, 0xe4a93a, 0x3f8f6a, 0xf6f4ec][i], { ...deko, seiten: 16 });
  b.box(20.3, y, z1 - 0.35, 0.65, 1.85, 0.62, 0xf3f3f0, { moebel: true, rund: 0.03 }); b.box(20.05, y + 1.0, z1 - 0.68, 0.03, 0.5, 0.03, F.ALU, deko); for (let i = 0; i < 5; i++) b.box(20.2 + (i % 2) * 0.2, y + 0.95 + i * 0.13, z1 - 0.665, 0.1, 0.1, 0.006, [0xf0b63a, 0xd94f70, 0xfdfdfa, 0x7fcfc6, 0xf4e08a][i], { ...deko, kippZ: i * 0.1 - 0.2 });
  haenge(bildSpaeter(2.2, 1.2, (g, w, h) => { // Supplierplan ohne Namen
    g.fillStyle = '#fdfdf9'; g.fillRect(0, 0, w, h); g.fillStyle = '#24384c'; g.font = `800 ${h * 0.09}px ${SCHRIFT}`; g.fillText('Stundenplan', w * 0.04, h * 0.12); const p = ['#cfe3f2', '#f7dcae', '#d3ebcf', '#f3cdd3', '#e2d5f0', '#fdfdf9'];
    for (let i = 0; i < 16; i++) for (let k = 0; k < 9; k++) { g.fillStyle = p[(i * 7 + k * 3 + ((i * k) % 4)) % 6]; g.fillRect(w * (0.04 + i * 0.0575), h * (0.18 + k * 0.088), w * 0.053, h * 0.078); }
  }), 17.4, y + 1.85, z1 - 0.02, S);
  haenge(plakat('laerm'), 19.45, y + 1.8, z1 - 0.02, S); uhr(b, 20.3, y + 2.75, z1 - 0.05, S, 0.2); pflanze(b, 20.6, y, 10.6, 1.4); pflanze(b, 14.45, y, 22.0, 1.1);
  sofa(b, 14.85, y, 12.4, O, 1.9, 0x8a4a3a);
}

// ---------- 1. Stock: Direktion ----------
function direktion(b: Bauer, haenge: Haenge) {
  const y = GALERIE, z0 = 24, z1 = 29.6, r = pseudoZufall(57);
  raum(b, XI, XA, z0, z1, { boden: 0x8a5f38, bodenStoff: 'parkett', farben: [0xf4f0e4, 0xf4f0e4, 0xf4f0e4, 0xdfe6df], seite: 1, y, tueren: [27], tuerBr: EIN, vorhang: 0xe6dcc2 });
  tisch(b, 19.2, y, 26.8, 0.85, 1.9, 0x8a5a38, 0x2f3338); b.box(19.55, y + 0.1, 26.8, 0.04, 0.58, 1.6, 0x7a4e30, { ...deko, stoff: 'holz' });
  computer(b, 19.25, y + 0.745, 27.3, O); kram(b, 19.1, y + 0.745, 26.3, 6); b.zylinder(19.0, y + 0.745, 25.98, 0.04, 0.05, 0.1, 0x24466e, { ...deko, seiten: 14 }); for (let i = 0; i < 4; i++) b.stab([19.0, y + 0.8, 25.98], [19.0 + (i - 1.5) * 0.02, y + 0.93, 25.98 + (i % 2) * 0.03], 0.008, [0xd4483b, 0x3f77b5, 0xf0b63a, 0x22252c][i], { ...deko, seiten: 5 });
  // Bürosessel und Besuchsstühle
  b.box(20.15, y + 0.44, 26.8, 0.5, 0.09, 0.5, 0x22262b, { ...deko, rund: 0.04, stoff: 'gewebe' }); b.box(20.42, y + 0.56, 26.8, 0.08, 0.68, 0.48, 0x22262b, { ...deko, rund: 0.035, kippZ: -0.1, stoff: 'gewebe' }); b.stab([20.15, y + 0.08, 26.8], [20.15, y + 0.44, 26.8], 0.05, 0x5b6167, deko); for (let i = 0; i < 5; i++) b.stab([20.15, y + 0.1, 26.8], [20.15 + Math.cos(i * 1.257) * 0.3, y + 0.05, 26.8 + Math.sin(i * 1.257) * 0.3], 0.035, 0x2a2d31, deko); b.kollision(20.15, y + 0.4, 26.8, 0.5, 0.8, 0.5, undefined, true);
  stuhl(b, 18.15, y, 26.3, O, 0x6a3a2a, F.ALU); stuhl(b, 18.15, y, 27.3, O, 0x6a3a2a, F.ALU);
  regal(b, 17.6, y, z0 + 0.18, 4.6, 'x', false, 2.1, r); sofa(b, 16.6, y, 29.0, 0, 1.7, 0x3f6f6a);
  // Pokale
  merke('pokal', 18.9, y, z1 - 0.2, 1.1); merke('chefsessel', 20.15, y, 26.8, 0.8, W, 0.5);
  for (let i = 0; i < 4; i++) { const x = 18.4 + i * 0.36; b.box(x, y + 1.0, z1 - 0.16, 0.09, 0.04, 0.09, 0x22252c, deko); b.zylinder(x, y + 1.04, z1 - 0.16, 0.015, 0.03, 0.08, 0xd4a83a, deko); b.zylinder(x, y + 1.12, z1 - 0.16, 0.06, 0.025, 0.1 + i * 0.015, 0xd4a83a, { ...deko, seiten: 18, stoff: 'metall' }); } b.box(18.95, y, z1 - 0.2, 1.7, 1.0, 0.36, 0x8a5a38, { moebel: true, stoff: 'holz' });
  haenge(oesterreichkarte(1.9, 1.08), 16.6, y + 1.95, z1 - 0.02, S); haenge(plakat('kinderrechte'), 19, y + 1.95, z1 - 0.02, S); pflanze(b, 20.6, y, 24.6, 1.5);
}

// ---------- 1. Stock: Sekretariat ----------
function sekretariat(b: Bauer, haenge: Haenge) {
  const y = GALERIE, z0 = 30, z1 = 36.5, r = pseudoZufall(63);
  raum(b, XI, XA, z0, z1, { boden: GRAU_BODEN, farben: [0xf4f2ea, 0xf0b98f, 0xf4f2ea, 0xf4f2ea], seite: 1, y, tueren: [33.2], tuerBr: EIN });
  merke('klingel', 16.5, y, 32.4, 1.15); merke('kopierer', 15.5, y, z1 - 0.4, 1.1); merke('aktenschrank', 18.4, y, 30.5, 1.2);
  b.box(16.6, y, 32.3, 0.12, 1.05, 4.4, F.ERLE, { moebel: true, stoff: 'holz' }); b.box(16.55, y + 1.05, 32.3, 0.48, 0.045, 4.5, 0xf4f3ee, { ...deko, rund: 0.014 });
  b.box(16.55, y + 1.095, 31.2, 0.2, 0.13, 0.3, 0xd8dcde, { ...deko, rund: 0.02 }); b.zylinder(16.5, y + 1.095, 32.4, 0.035, 0.05, 0.05, 0xc9a24a, { ...deko, seiten: 18 }); b.kugel(16.5, y + 1.16, 32.4, 0.035, 0xc9a24a, deko); for (let i = 0; i < 5; i++) b.box(16.55, y + 1.095 + i * 0.006, 33.2, 0.21, 0.005, 0.297, 0xfdfdfa, { ...deko, drehung: i * 0.05 });
  for (const z of [31.6, 34.4]) { tisch(b, 18.9, y, z, 0.8, 1.7, F.BUCHE, F.STAHL); computer(b, 19.0, y + 0.745, z, O); kram(b, 18.8, y + 0.745, z + 0.6, 4 + Math.round(z)); stuhl(b, 19.8, y, z, W, 0x2f5f96, 0x2a2d31); }
  for (let i = 0; i < 4; i++) { const z = 30.45 + i * 0.0, x = 17.6 + i * 0.86; b.box(x, y, z, 0.84, 1.95, 0.42, i % 2 ? 0xd9dee0 : 0xcfd5d8, { moebel: true, stoff: 'metall' }); for (let k = 0; k < 4; k++) { b.box(x, y + 0.28 + k * 0.46, z + 0.215, 0.78, 0.42, 0.012, 0xe4e8e9, deko); b.box(x, y + 0.5 + k * 0.46, z + 0.235, 0.14, 0.025, 0.025, 0x5b6167, deko); } }
  regal(b, 18.8, y, z1 - 0.19, 3.6, 'x', false, 1.9, r); b.box(15.5, y, z1 - 0.4, 0.75, 1.05, 0.65, 0xe8eaea, { moebel: true, rund: 0.03 }); b.box(15.5, y + 1.05, z1 - 0.4, 0.7, 0.1, 0.6, 0x34383e, { ...deko, rund: 0.03 }); b.box(15.35, y + 0.95, z1 - 0.74, 0.22, 0.12, 0.02, 0x6fb6e0, licht);
  for (let i = 0; i < 3; i++) stuhl(b, 14.45, y, 30.6 + i * 0.6, O, 0x2f5f96, F.ALU);
  haenge(schild(['Bitte hier melden', 'Öffnungszeiten: vor und nach dem Unterricht'], 1.7, 0.42, '#e0633c'), 16.5, y + 2.75, z0 + 0.02); haenge(plakat('notruf'), 15.5, y + 1.95, z1 - 0.02, S); uhr(b, 17.2, y + 2.85, z1 - 0.05, S, 0.2); pflanze(b, 20.6, y, 36.0, 1.2);
}

// ---------- 2. Stock: Klasse 2B, grün-blau, Frühling ----------
function klasse2B(b: Bauer, haenge: Haenge) {
  const y = OG2, z0 = 10, z1 = 22.5;
  raum(b, XI, XA, z0, z1, { boden: GRAU_BODEN, farben: [0xf4f2ea, 0xa3bd92, 0x86a9c4, 0xc07a62], seite: 1, y, tueren: [16], tuerBr: EIN, vorhang: VORHANG, h: 3.5 });
  tafel(b, haenge, 17.7, y, z1, S, 3.4, (g: Z, w, h) => { g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.12}px ${SCHRIFT}`; g.fillText('Good morning, 2B!', w * 0.05, h * 0.2); g.font = `500 ${h * 0.09}px ${SCHRIFT}`; ['1  Homework check', '2  Simple past: was / were', '3  Partner talk'].forEach((t, i) => g.fillText(t, w * 0.07, h * (0.4 + i * 0.15))); });
  reihen(b, 1, y, 12.3, 5, 1.5, [16.1, 18.9], F.ERLE, 0x5a3a24, F.ERLE, 0x2f62a8, true, 3);
  tisch(b, 19.5, y, 20.9, 1.4, 0.7, F.ERLE, 0x5a3a24, 0.74, true); stuhl(b, 19.5, y, 21.55, 0, F.ERLE, 0x2f62a8); kram(b, 19.4, y + 0.745, 20.9, 6);
  haenge(schriftzug('IRREGULAR VERBS', 3.2, 0.36, '#fff6c8', '#3f7aa8'), XI + 0.045, y + 2.5, 12.28, W);
  (['philippinen', 'oesterreich', 'kenia', 'tuerkei', 'serbien', 'brasilien'] as Plakat[]).forEach((n, i) => haenge(plakat(n), 14.9 + i * 0.98, y + 1.75, z0 + 0.02));
  (['see', 'eat', 'write', 'swim'] as Plakat[]).forEach((n, i) => haenge(plakat(n), XI + 0.045, y + 1.75, 11 + i * 0.85, W));
  // Girlande quer durch den Raum
  const fa = [0xe0483b, 0xf0b63a, 0x3f8f6a, 0x3f77b5, 0xd94f70]; for (const [za, ze] of [[11, 14.5], [15, 18.5]]) for (let i = 0; i < 18; i++) { const t = i / 17, x = 14.2 + t * 6.7, h = y + 3.3 - Math.sin(t * Math.PI) * 0.5, f = new THREE.Shape(); f.moveTo(-0.1, 0); f.lineTo(0.1, 0); f.lineTo(0, -0.2); for (const d of [0, Math.PI]) b.form(new THREE.ShapeGeometry(f), new THREE.Matrix4().makeRotationY(d).setPosition(x, h, za + (ze - za) * t), fa[i % 5], deko); }
  for (const [za, ze] of [[11, 14.5], [15, 18.5]]) { // Schnur von Wand zu Wand, daran hängen die Wimpel
    const p = (t: number): number[] => [14.2 + t * 6.7, y + 3.3 - Math.sin(t * Math.PI) * 0.5, za + (ze - za) * t];
    for (let i = 0; i < 34; i++) b.stab(p(i / 34), p((i + 1) / 34), 0.009, 0xd9d2c2, { ...deko, seiten: 4 });
    for (const [x, t] of [[XI + 0.04, 0], [XA, 1]]) { const q = p(t); b.stab([x, q[1] + 0.05, q[2]], q, 0.009, 0xd9d2c2, { ...deko, seiten: 4 }); b.kugel(x, q[1] + 0.05, q[2], 0.018, F.ALU, { ...deko, fein: 0 }); }
  }
  // Alter Fernseher auf Wandhalter
  merke('fernseher', 20.4, y, z1 - 0.6, 1.9); merke('girlande', 17.5, y, 14.8, 1.9);
  b.box(20.5, y + 2.3, z1 - 0.4, 0.66, 0.5, 0.5, 0x202226, { ...deko, rund: 0.04, drehung: 0.35 }); b.box(20.41, y + 2.36, z1 - 0.665, 0.5, 0.38, 0.02, 0x3a4a52, { ...deko, drehung: 0.35 }); b.box(20.6, y + 2.24, z1 - 0.25, 0.5, 0.04, 0.5, F.STAHL, deko);
  waschplatz(b, XI + 0.05, y, 21.6, W); pflanze(b, 20.6, y, 10.6, 1.2); lautsprecher(b, 15.5, y + 2.7, z1 - 0.18, S);
}

// ---------- 2. Stock: Klasse 6A, orange, gelbe Trennwände ----------
function klasse6A(b: Bauer, haenge: Haenge) {
  const y = OG2, z0 = 24, z1 = 36.5;
  raum(b, -XA, -XI, z0, z1, { boden: GRAU_BODEN, farben: [0xf4f2ea, 0xdba982, 0xdba982, 0xf4f2ea], seite: -1, y, tueren: [30], tuerBr: EIN, vorhang: VORHANG, h: 3.5 });
  tafel(b, haenge, -17.6, y, z1, S, 3.6, (g: Z, w, h) => { // Wiener Grätzel
    g.fillStyle = '#1c3f94'; g.font = `700 ${h * 0.1}px ${SCHRIFT}`; g.fillText('Wiener Grätzel: Wer kennt sie?', w * 0.04, h * 0.14); g.font = `500 ${h * 0.082}px ${SCHRIFT}`;
    ['Nibelungenviertel', 'Spittelberg', 'Cottageviertel', 'Karmeliterviertel', 'Servitenviertel', 'Großfeldsiedlung', 'Kreta', 'Schleifmühlviertel', 'Wulzendorf', 'St. Marx', 'Seestadt'].forEach((t, i) => { g.fillStyle = i ? ['#1f2a36', '#b3261e', '#17703f'][i % 3] : '#b3261e'; g.fillText(`• ${t}`, w * (0.05 + Math.floor(i / 6) * 0.48), h * (0.29 + (i % 6) * 0.115)); });
  }, true);
  projektor(b, -17.6, y + 3.05, z1, S); lautsprecher(b, -15.4, y + 2.7, z1 - 0.18, S); lautsprecher(b, -19.8, y + 2.7, z1 - 0.18, S); uhr(b, -20.5, y + 2.85, z1 - 0.05, S, 0.19);
  reihen(b, -1, y, 26.4, 5, 1.5, [16.2, 19.0], F.BUCHE, F.STAHL, F.ERLE, F.STAHL, false, 5);
  // Sichtschutz für Schularbeiten mit roten Klemmen
  for (let i = 0; i < 5; i++) for (const x of [-16.2, -19.0]) { const z = 26.4 + i * 1.5; b.box(x, y + 0.74, z, 0.018, 0.36, 0.5, (i + (x > -17 ? 0 : 1)) % 2 ? 0xf2a93a : 0xf4cf3a, deko); b.box(x, y + 0.69, z - 0.2, 0.05, 0.1, 0.05, 0xc9281e, deko); b.box(x, y + 0.69, z + 0.2, 0.05, 0.1, 0.05, 0xc9281e, deko); }
  tisch(b, -19.6, y, 34.8, 1.4, 0.7, F.BUCHE); stuhl(b, -19.6, y, 35.5, 0, F.ERLE, F.STAHL); computer(b, -19.4, y + 0.745, 34.85, S);
  haenge(oesterreichkarte(2.1, 1.2), -XI - 0.045, y + 1.95, 26.6, O); haenge(plakat('gruss'), -19.3, y + 1.8, z0 + 0.02); haenge(plakat('argument'), -16, y + 1.8, z0 + 0.02); haenge(plakat('debate'), -17.1, y + 1.8, z0 + 0.02); haenge(plakat('wien'), -18.2, y + 1.8, z0 + 0.02);
  waschplatz(b, -XI - 0.05, y, 34.9, O); pflanze(b, -20.6, y, 24.6, 1.2); void moebel; void schriftzug;
}
