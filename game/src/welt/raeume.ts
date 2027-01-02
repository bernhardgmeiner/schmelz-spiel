// Fachräume, Klassen und Büros. Farben und Einrichtung nach Fotos der Schule.
// Ostseite: x von 14 (Gangwand) bis 21,1 (Fenster), Westseite gespiegelt.

import * as THREE from 'three';
import { Bauer, pseudoZufall, schild, SCHRIFT } from './bauer';
import { fluegel, haeferl, knochenmann, kopierer, schlagzeug, tischglocke, registratur, ordner, ablagen, anmeldung, conga, drehsessel, gitarrenkoerper } from './geraete';
import { BODEN, GALERIE, MUSIK, OG2, RAUM_X, RH } from './masse';
import { laborbaenke } from './einrichtung';
import { computer, deko, F, kram, lautsprecher, moebel, pflanze, projektor, rasterleuchte, raum, regal, rucksack, schriftzug, sofa, stuhl, tafel, tisch, tuerZu, uhr, wand, vorhangLos, waschplatz, type Haenge } from './moebel';
import { cajonbild, konzertplakat, PB, PH, TAFELWAND, teppich, type Konzert } from './konzertplakate';
import { baueGlobus } from './dinge';
import { plakat, type Plakat } from './plakate';
import { merke } from './stellen';
import { oesterreichkarte, periodensystem, weltkarte } from './schmuck';
import { ARBEITEN, garderobe, jackeAmSessel, klassenregal, korktafel, papierkorb, stapel, streuzettel, TASCHEN, topfpflanze, UNTERRICHT, zettel, ZETTEL } from './bewohnt';

/** Lichte Breite der Räume mit nur einem Türflügel, passend zur Öffnung in der Gangwand */
const EIN = 1.2;

const [XI, XA] = RAUM_X, O = -Math.PI / 2, W = Math.PI / 2, S = Math.PI;
const GRAU_BODEN = 0x8d9499, VORHANG = 0x5f7f68, TUERKIS = 0x8fbab4, MINT = 0xcbdccb;
type Z = CanvasRenderingContext2D;

export function* baueRaeume(b: Bauer, haenge: Haenge): Generator<void> {
  const in_ = (n: string, f: () => void) => b.in(`innen-${n}`, 'innen', f);
  in_('klasse', () => klasse(b, haenge)); yield;
  in_('labor', () => labor(b, haenge)); yield; in_('musik', () => musiksaal(b, haenge)); yield;
  in_('direktion', () => direktion(b, haenge)); in_('sekretariat', () => sekretariat(b, haenge)); yield;
  in_('klasse2', () => klasse2B(b, haenge)); yield; in_('klasse3', () => klasse6A(b, haenge));
}

/** Zweiertische in Reihen mit Blick nach vorne (nach Süden zur Tafel) */
export function reihen(b: Bauer, s: number, y: number, zA: number, n: number, ab: number, xs: number[], platte: number, bein: number, sitz: number, rohr: number, kufen: boolean, saat: number, blick = 1) {
  // Benutzte Plätze: Die Sessel stehen verschieden weit weg und verdreht, manche mit Jacke über der Lehne
  const dreh = [-0.1, 0.07, -0.2, 0.05, 0.14, 0.26, -0.07], weg = [0, 0.04, 0.09, 0.02, 0.06, 0.12, 0.03];
  for (let i = 0; i < n; i++) xs.forEach((ax, k) => {
    const x = s * ax, z = zA + i * ab; tisch(b, x, y, z, 1.32, 0.55, platte, bein, 0.74, kufen);
    for (const q of [-0.34, 0.34]) { const m = (i * 5 + k * 3 + (q > 0 ? 1 : 0) + saat) % 7; const sz = z - blick * (0.5 + weg[m]), sd = (blick > 0 ? S : 0) + dreh[m]; stuhl(b, x + q, y, sz, sd, sitz, rohr); if (m < 5) kram(b, x + q, y + 0.745, z, m + saat + i * 3, blick > 0 ? Math.PI : 0); if (m === 3 && (i + k + saat) % 2) jackeAmSessel(b, x + q, y, sz, sd, i + k * 2); if (m === 2 || m === 5) rucksack(b, x + Math.sign(q) * 0.72, y, z - blick * 0.16, Math.sign(q) * O + (m - 3) * 0.08, TASCHEN[(i * 2 + k + m) % 6]); }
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
  baueGlobus(b, haenge, 19.05, y + 0.74, 34.9);
  waschplatz(b, XI + 0.05, y, 34.9, W);
  reihen(b, 1, y, 26.5, 4, 1.62, [16.05, 18.85], 0xf4f3ee, 0x2f62a8, F.SCHWARZ, F.ALU, false, 1);
  haenge(weltkarte(2.3, 1.3), XI + 0.045, y + 1.95, 26.7, W); haenge(plakat('massstab'), 16, y + 1.75, z0 + 0.02); haenge(plakat('pythagoras'), 17, y + 1.75, z0 + 0.02); haenge(oesterreichkarte(1.9, 1.08), 19.3, y + 1.85, z0 + 0.02);
  b.box(16.6, y, z0 + 0.24, 2.4, 0.9, 0.42, F.BUCHE, { moebel: true, stoff: 'holz' }); for (let i = 1; i < 4; i++) b.box(15.4 + i * 0.6, y + 0.04, z0 + 0.455, 0.012, 0.82, 0.01, 0x7a5a34, deko); pflanze(b, 20.6, y, 36.0, 1.1);
  // Auf dem Kasten: Ablage, Hefte, Wörterbücher. Neben der Tür die Korktafel der Klasse
  for (let k = 0; k < 3; k++) { b.box(15.7, y + 0.9 + k * 0.075, z0 + 0.24, 0.26, 0.012, 0.32, 0x3b4148, deko); for (const s of [-1, 1]) b.box(15.7 + s * 0.125, y + 0.9 + k * 0.075, z0 + 0.24, 0.01, 0.055, 0.32, 0x3b4148, deko); if (k < 2) b.box(15.7, y + 0.912 + k * 0.075, z0 + 0.25, 0.21, 0.02, 0.297, 0xdcd8cb, { ...deko, drehung: 0.05 - k * 0.09 }); }
  stapel(b, 16.12, y + 0.9, z0 + 0.25, 14, 2, true); stapel(b, 16.42, y + 0.9, z0 + 0.22, 8, 5, true); stapel(b, 17.45, y + 0.9, z0 + 0.24, 4, 9);
  korktafel(b, haenge, XI + 0.045, y + 1.7, 33.1, W, 1.5, 1.0, ZETTEL, 21); zettel(haenge, XI + 0.045, y + 1.62, 28.55, W, [[2, 0, 0.12, 0.02, 1.35], [17, 0.24, -0.2, -0.06, 0.6]]);
  stapel(b, 19.05 + 0.32, y + 0.745, 34.72, 11, 14, true); papierkorb(b, 14.35, y, 32.05, 0x3d444b, 2);
  for (const [z, i] of [[25.5, 1], [26.3, 2], [31.8, 3]]) topfpflanze(b, XA - 0.13, y + 0.925, z, i, 1.05);
}

// ---------- 2. Stock: BIO-Saal mit Labor ----------
function labor(b: Bauer, haenge: Haenge) {
  const y = OG2, z0 = 10, z1 = 19.8, r = pseudoZufall(77);
  raum(b, -XA, -XI, z0, z1, { boden: 0x9aa4a8, farben: [0xf4f2ea, 0xf4f2ea, MINT, 0xf4f2ea], seite: -1, y, tueren: [18.2], tuerBr: 1.3, h: 3.5 });
  tafel(b, haenge, -17.6, y, z0, 0, 3.8, (g: Z, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.14}px ${SCHRIFT}`; g.fillText('6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂', w * 0.05, h * 0.3, w * 0.9); g.font = `500 ${h * 0.12}px ${SCHRIFT}`; g.fillStyle = '#ffe08a'; g.fillText('Fotosynthese: Mit Licht entsteht Zucker', w * 0.05, h * 0.58, w * 0.9);
  });
  projektor(b, -17.6, y + 3.1, z0, 0);
  b.versetzt(-17.9, y, 13.1, 0, () => laborbaenke(b, 1.85, false));
  for (let i = 0; i < 3; i++) for (const k of [-1.4, 0.2, 1.7]) merke(k > 0 && k < 1 ? 'mikroskop' : 'kolben', -17.9 + k, y, 13.1 + i * 1.85, 1.05);
  merke('giftschrank', -15.8, y, 19.3, 1.4); merke('feuerloescher', -20.7, y, 10.3, 0.7); merke('periodensystem', -XI, y, 15.7, 1.7);
  // Glasschrank mit Chemikalien
  b.box(-15.8, y, 19.55, 1.5, 2.1, 0.42, F.ERLE, { moebel: true, stoff: 'holz' }); b.box(-15.8, y + 0.62, 19.335, 1.4, 1.4, 0.01, 0x8a6a44, deko);
  for (let e = 0; e < 4; e++) { b.box(-15.8, y + 0.62 + e * 0.35, 19.28, 1.4, 0.015, 0.1, F.BUCHE, deko); for (let k = 0; k < 10; k++) if (r() < 0.8) b.zylinder(-16.42 + k * 0.138, y + 0.635 + e * 0.35, 19.28, 0.03, 0.045, 0.14 + r() * 0.09, [0x7a4a22, 0xe8f0f2, 0x3f77b5, 0xf4efe2, 0x7a4a22][Math.floor(r() * 5)], { ...deko, seiten: 12 }); }
  b.zylinder(-20.7, y + 0.5, 10.3, 0.08, 0.08, 0.46, 0xc9281e, { ...deko, seiten: 18, rund: 0 }); b.zylinder(-20.7, y + 0.96, 10.3, 0.02, 0.05, 0.08, 0x1c1d20, deko);
  skelett(b, -20.35, y, 19.1);
  waschplatz(b, -XI - 0.05, y, 12.2, O);
  garderobe(b, -XI - 0.045, y, 13.45, O, { saat: 4, l: 0.95, voll: 0.95, kittel: true, rost: false });
  streuzettel(haenge, -20.1, y + 1.72, z1 - 0.02, S, 0.8, 1.05, [13, 23, 6, 14, 15], 8); papierkorb(b, -14.4, y, 17.15, 0x5a6066, 5);
  haenge(periodensystem(), -XI - 0.045, y + 1.95, 15.7, O); haenge(plakat('ph'), -17.1, y + 1.8, z1 - 0.02, S); haenge(plakat('zelle'), -18.7, y + 1.8, z1 - 0.02, S); haenge(plakat('sicher'), -17.9, y + 1.8, z1 - 0.02, S);
}

function skelett(b: Bauer, x: number, y: number, z: number) {
  merke('skelett', x, y, z, 1.6);
  knochenmann(b, x, y, z, -0.35);
}

// ---------- 2. Stock: Musiksaal am Südgang ----------
/** Der Raum ist in seinem alten Raster beschrieben (Fenster im Westen, Plakatwand im Süden) und steht um 90 Grad gedreht an der Südfassade. Einrichtung und Plakate nach Fotos. */
function musiksaal(b: Bauer, haenge: Haenge) { b.versetzt(MUSIK.x, OG2, MUSIK.z, MUSIK.d, () => musikInnen(b, haenge)); }
function musikInnen(b: Bauer, haenge: Haenge) {
  const z0 = 18.28, z1 = 36.487, y = 0, xw = -14.035, WEISS = 0xf1efe7, EICHE = 0xb98544, SCHWARZ = 0x17181b;
  // Gangwand innen ganz weiß, ohne den blauen Sockel der Gänge: dünne Schicht mit Aussparung für die Tür
  const tz = 27.0, tb = 0.82; for (const [a, e, u] of [[z0, tz - tb, 0], [tz + tb, z1, 0], [tz - tb, tz + tb, 2.46]]) b.box(xw + 0.01, y + u, (a + e) / 2, 0.03, RH - u, e - a, WEISS, { ...deko, stoff: 'putz' });
  // Lichtbänder in der Rasterdecke, dazwischen ein Lüftungsschlitz, und die große Lüftungskassette
  for (const x of [-16.15, -18.95]) for (let k = 0, z = z0 + 0.7; z < z1 - 1; k++, z += 1.25) { const luft = k % 5 === 3; b.box(x, y + RH - 0.016, z + 0.6, 0.17, 0.02, 1.2, luft ? 0x7d8488 : 0xfffaec, luft ? deko : { ...deko, art: 'leucht' }); if (luft) for (let i = 0; i < 9; i++) b.box(x, y + RH - 0.024, z + 0.12 + i * 0.12, 0.16, 0.012, 0.03, 0xdadedd, deko); }
  for (const z of [22.8, 31.6]) { b.box(-17.55, y + RH - 0.26, z, 1.25, 0.26, 1.25, 0xe9eae6, { ...deko, rund: 0.02 }); b.box(-17.55, y + RH - 0.275, z, 1.0, 0.02, 1.0, 0xc4cbcc, { ...deko, stoff: 'metall' }); b.box(-17.55, y + RH - 0.285, z, 0.62, 0.014, 0.62, 0x9ba3a5, deko); for (let i = 0; i < 9; i++) b.box(-17.55, y + RH - 0.291, z - 0.28 + i * 0.07, 0.6, 0.01, 0.02, 0x767e81, deko); }

  // ---------- Wand mit der Tafel ----------
  const tafelZ = 29.9;
  tafel(b, haenge, xw - 0.005, y - 0.36, tafelZ, O, 3.4, (g: Z, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; for (const o of [0.2, 0.62]) for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(w * 0.05, h * (o + k * 0.045)); g.lineTo(w * 0.95, h * (o + k * 0.045)); g.stroke(); }
    g.fillStyle = '#fff'; for (let k = 0; k < 8; k++) { const x = w * (0.2 + k * 0.09), q = h * (0.425 - k * 0.0225), ab = k > 5 ? -1 : 1; if (!k) { g.beginPath(); g.moveTo(x - 24, q); g.lineTo(x + 24, q); g.stroke(); } g.save(); g.translate(x, q); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, 13, 9, 0, 0, 7); g.fill(); g.restore(); g.beginPath(); g.moveTo(x + 11 * ab, q - 3 * ab); g.lineTo(x + 11 * ab, q - 62 * ab); g.stroke(); }
    // Violinschlüssel: Die Schnecke liegt um die g-Linie
    { const x = w * 0.105, z = h * 0.045, gl = h * 0.335; g.lineWidth = 4; g.beginPath(); g.moveTo(x + z * 0.1, gl + z * 0.45); g.bezierCurveTo(x - z * 0.7, gl + z * 0.3, x - z * 0.4, gl - z * 0.75, x + z * 0.3, gl - z * 0.6); g.bezierCurveTo(x + z * 1.2, gl - z * 0.3, x + z * 0.9, gl + z, x, gl + z); g.bezierCurveTo(x - z * 1.6, gl + z, x - z * 1.5, gl - z * 0.9, x - z * 0.2, gl - z * 2); g.bezierCurveTo(x + z * 0.8, gl - z * 2.9, x + z * 0.6, gl - z * 4.2, x + z * 0.2, gl - z * 4); g.bezierCurveTo(x - z * 0.5, gl - z * 3.6, x - z * 0.1, gl - z * 2, x + z * 0.35, gl + z * 1.6); g.bezierCurveTo(x + z * 0.45, gl + z * 2.4, x - z * 0.5, gl + z * 2.5, x - z * 0.55, gl + z * 1.9); g.stroke(); } g.font = `600 ${h * 0.1}px ${SCHRIFT}`; g.fillText('C-Dur', w * 0.05, h * 0.12);
  });
  // Weiße Projektionsfläche über der Tafel, Beamer an der Decke
  b.box(xw - 0.03, y + 1.95, tafelZ, 0.02, 1.42, 2.6, 0xf7f7f4, deko); b.box(xw - 0.05, y + 3.37, tafelZ, 0.09, 0.09, 2.75, 0xd9dcdc, { ...deko, rund: 0.02 }); b.box(xw - 0.045, y + 1.93, tafelZ, 0.03, 0.03, 2.62, 0xb9bfc1, deko);
  projektor(b, xw - 0.02, y + 3.42, tafelZ - 1.0, O);
  TAFELWAND.forEach((n, i) => haenge(konzertplakat(n), xw - 0.012, y + RH - 0.03 - PH / 2, z1 - 0.01 - PB * (TAFELWAND.length - i - 0.5), O));
  for (const h of [0.98, 1.36]) b.box(xw - 0.02, y + h, 34.35, 0.03, 0.05, 2.5, 0xb9824a, { ...deko, stoff: 'holz' });
  // Schwarzer Turm mit der Anlage, Holzbox, niedriges Kastl mit bunten Klangröhren
  merke('lautsprecher', xw - 0.3, y, 32.15, 1.1, O); b.box(xw - 0.24, y, 32.15, 0.46, 1.4, 0.58, SCHWARZ, { moebel: true, rund: 0.012 }); [[0.2, 0.26], [0.5, 0.1], [0.64, 0.1], [0.78, 0.13], [1.0, 0.08], [1.14, 0.16]].forEach(([h, d], i) => { b.box(xw - 0.475, y + h, 32.15, 0.02, d, 0.46, [0x2b2f33, 0xb9bfc3, 0x3a3f44, 0xaab1b5, 0x2b2f33, 0x8d9498][i], { ...deko, stoff: 'metall' }); for (const u of [-0.15, 0.02, 0.15]) b.zylinder(xw - 0.49, y + h + d / 2 - 0.01, 32.15 + u, 0.014, 0.014, 0.02, 0x14161a, { ...deko, kippZ: Math.PI / 2, seiten: 12 }); });
  b.box(xw - 0.17, y + 1.42, 32.85, 0.32, 0.78, 0.4, 0x9a6236, { ...deko, stoff: 'holz' }); b.box(xw - 0.335, y + 1.46, 32.85, 0.012, 0.7, 0.35, 0x4a4037, { ...deko, stoff: 'gewebe' });
  b.box(xw - 0.2, y, 33.45, 0.38, 0.74, 0.8, 0xe6e4da, { moebel: true }); b.box(xw - 0.2, y + 0.74, 33.45, 0.42, 0.03, 0.84, 0xc9b48a, { ...deko, stoff: 'holz' });
  [0xd8332c, 0xe2502a, 0xe2502a, 0xd8332c, 0xf08a2a, 0x3f9f4a, 0x2f62b8, 0xf0c52e].forEach((f, i) => b.zylinder(xw - 0.13 - (i % 2) * 0.1, y + 0.77, 33.18 + i * 0.065, 0.024, 0.024, 0.88 - i * 0.075, f, { ...deko, seiten: 14 }));

  // ---------- Rückwand ----------
  const u = (m: number) => xw - m, zw = z1 - 0.012, hang = y + RH - 0.03 - PH / 2, reihe = (n: Konzert, links: number, von = 0, bis = 1) => haenge(konzertplakat(n, von, bis), u(links + (PB * (bis - von)) / 2), hang, zw, S);
  (['cage', 'elvis', 'jackson', 'nene'] as Konzert[]).forEach((n, i) => reihe(n, 0.01 + i * 0.57)); reihe('jazz', 2.29, 0, 0.58);
  b.box(u(2.9), y, z1 - 0.2, 0.58, RH, 0.42, 0xefeeea, { stoff: 'putz' }); b.box(u(2.9), y, z1 - 0.2, 0.6, 0.1, 0.44, 0x6a6f73, deko);
  reihe('er', 3.2, 0.64, 1); (['avant', 'reich', 'purple', 'crumb'] as Konzert[]).forEach((n, i) => reihe(n, 3.41 + i * 0.57));
  tuerZu(b, haenge, u(0.62), y, z1, S, 0xe2cd8a, '', 0x9a9d9c); b.box(u(1.28), y + 1.1, z1 - 0.01, 0.09, 0.09, 0.02, 0xe3dcc0, deko);
  gitarre(b, u(1.52), y + 1.62, z1 - 0.09, 'klassisch', 0xc98840); gitarre(b, u(1.98), y + 1.62, z1 - 0.07, 'e', 0xb5202a); gitarre(b, u(2.4), y + 1.58, z1 - 0.07, 'e', SCHWARZ); gitarre(b, u(5.42), y + 1.62, z1 - 0.09, 'klassisch', 0xc98840);
  // Pianino aus hellem Holz unter den Gitarren
  b.box(u(1.95), y, z1 - 0.27, 1.25, 1.18, 0.48, EICHE, { moebel: true, stoff: 'holz', rund: 0.015 }); b.box(u(1.95), y + 1.18, z1 - 0.28, 1.3, 0.03, 0.54, 0xa8763a, { ...deko, stoff: 'holz' }); b.box(u(1.95), y + 0.62, z1 - 0.6, 1.22, 0.13, 0.2, EICHE, { ...deko, stoff: 'holz', rund: 0.02 });
  // Breiter Kasten aus Eiche, oben zwei schwarze Boxen und bemalte Cajons
  const kx = u(4.2), kh = 1.98, ko = y + kh; b.box(kx, y, z1 - 0.27, 1.96, kh, 0.5, EICHE, { moebel: true, stoff: 'holz' }); for (const k of [-0.33, 0.33]) b.box(kx + k, y + 0.06, z1 - 0.523, 0.01, kh - 0.09, 0.01, 0x7a5426, deko); for (const k of [-0.4, 0.26, 0.4]) b.box(kx + k, y + 1.0, z1 - 0.53, 0.02, 0.12, 0.02, F.ALU, deko); b.box(kx, y + 0.0, z1 - 0.275, 1.965, 0.06, 0.5, 0x6d4a22, deko);
  for (const m of [3.5, 4.03]) { b.box(u(m), ko, z1 - 0.26, 0.52, 0.6, 0.4, 0x1b1c1f, { ...deko, rund: 0.015 }); b.box(u(m), ko + 0.03, z1 - 0.465, 0.47, 0.54, 0.012, 0x101114, { ...deko, stoff: 'gewebe' }); }
  for (const [m, art] of [[4.48, 'kinder'], [4.98, 'zacken']] as [number, 'kinder' | 'zacken'][]) { b.box(u(m), ko, z1 - 0.24, 0.3, 0.47, 0.3, 0xd2b27a, { ...deko, stoff: 'holz' }); haenge(cajonbild(art), u(m), ko + 0.235, z1 - 0.394, S); }
  for (const [m, z] of [[5.05, 34.9], [5.45, 35.25]]) { b.box(u(m), y, z, 0.3, 0.47, 0.3, 0xd2b27a, { moebel: true, stoff: 'holz' }); if (m < 5.2) haenge(cajonbild('strahlen'), u(m), y + 0.235, z - 0.154, S); }
  // Trommeln
  merke('trommel', u(3.55), y, 35.35, 0.8); conga(b, u(3.42), y, 35.5, 0x5e1f18, 0.4); conga(b, u(3.85), y, 35.6, 0x24483a, 1.3); conga(b, u(5.42), y, 36.15, 0x7a4a2c, 0.8);
  merke('schlagzeug', u(4.55), y, 34.2, 0.8); schlagzeug(b, u(4.4), y, 34.55, 0x24483a);
  vorhangLos(b, haenge, z1 - 0.3, u(6.28), u(5.78), y + 0.06, RH - 0.34, 0x5fae8e);
  // Flügel aus schwarzem Lack
  const fx = u(1.45), fz = 34.5; fluegel(b, fx, y, fz, Math.PI); b.kollision(fx, y + 0.5, fz + 0.05, 1.55, 1, 2.35, undefined, true);

  // ---------- Raum ----------
  haenge(teppich(1.9, 2.7), -15.75, y + 0.014, tafelZ, 0); b.box(-15.75, y, tafelZ, 1.88, 0.012, 2.68, 0x5b4632, deko);
  b.zylinder(-15.6, y + 0.72, tafelZ, 0.55, 0.55, 0.03, 0x4a78b8, { ...deko, seiten: 40 }); b.zylinder(-15.6, y, tafelZ, 0.045, 0.045, 0.72, 0x8d979c, { ...deko, seiten: 16 }); for (let i = 0; i < 3; i++) { const w = i * 2.094 + 0.4; b.stab([-15.6, y + 0.07, tafelZ], [-15.6 + Math.sin(w) * 0.36, y + 0.03, tafelZ + Math.cos(w) * 0.36], 0.03, 0x8d979c, { ...deko, breite: 0.05 }); } b.kollision(-15.6, y + 0.37, tafelZ, 0.9, 0.75, 0.9, undefined, true);
  const RAHMEN = [0x3f64a4, 0x2f3338, 0x3f64a4, 0x2f3338, 0x7d868b]; stuhl(b, -14.8, y, tafelZ + 0.55, Math.PI - 0.6, F.ERLE, RAHMEN[0]); stuhl(b, -14.8, y, tafelZ - 0.6, 0.6 - Math.PI * 0.0 + 0.4, F.ERLE, RAHMEN[4]);
  // Drei Reihen Sessel vor der Tafel
  for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) stuhl(b, -17.55 - k * 0.92, y, 28.25 + i * 0.6 + (k % 2) * 0.1, O + ((i * 7 + k) % 3 - 1) * 0.07, F.ERLE, RAHMEN[(i * 3 + k) % 5]);
  // Hinterer Teil: zwei Reihen mit Notenständern für die Probe, Kästen, Lehrplakate
  for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const x = -19.4 + i * 0.78, z = 20.6 + k * 1.7; stuhl(b, x, y, z, S + (i % 3 - 1) * 0.08, F.ERLE, F.STAHL); if ((i + k) % 2) { b.stab([x, y, z + 0.62], [x, y + 1.05, z + 0.62], 0.02, F.STAHL, deko); b.zylinder(x, y, z + 0.62, 0.16, 0.17, 0.015, F.STAHL, { ...deko, seiten: 12 }); b.box(x, y + 1.02, z + 0.62, 0.46, 0.32, 0.015, 0x2a2d31, { ...deko, kippX: 0.5 }); b.box(x, y + 1.05, z + 0.6, 0.36, 0.26, 0.004, 0xfdfdf8, { ...deko, kippX: 0.5 }); } }
  for (const z of [23.6, 24.8]) { b.box(xw - 0.24, y, z, 0.46, 1.9, 1.15, F.ERLE, { moebel: true, stoff: 'holz' }); b.box(xw - 0.475, y + 0.05, z, 0.01, 1.8, 0.012, 0x6b4a28, deko); for (const k of [-0.07, 0.07]) b.box(xw - 0.48, y + 0.95, z + k, 0.02, 0.12, 0.015, F.ALU, deko); }
  (['walzer', 'kammerton', 'stimmen', 'dynamik', 'familien', 'durmoll'] as Plakat[]).forEach((n, i) => haenge(plakat(n), -19.75 + i * 1.02, y + 2.1, z0 + 0.035));
}

function gitarre(b: Bauer, x: number, y: number, z: number, art: 'klassisch' | 'e', farbe: number) {
  merke(art === 'klassisch' ? 'gitarre' : 'egitarre', x, y, z, 0);
  gitarrenkoerper(b, art, x, y, z + (art === 'klassisch' ? 0.045 : 0.03), Math.PI, farbe);
  b.box(x, y + 0.62, z + 0.055, 0.05, 0.05, 0.03, 0x2a2c30, deko); for (const s of [-1, 1]) b.stab([x + s * 0.02, y + 0.565, z + 0.05], [x + s * 0.03, y + 0.56, z - 0.035], 0.011, 0x1c1d20, { ...deko, seiten: 10 }); /* Wandhalter: Gabel unter der Kopfplatte */
}

// ---------- 1. Stock: Direktion ----------
function direktion(b: Bauer, haenge: Haenge) {
  const y = GALERIE, z0 = 18.3, z1 = 22.5, r = pseudoZufall(57);
  raum(b, XI, XA, z0, z1, { boden: 0x8a5f38, bodenStoff: 'parkett', farben: [0xf4f0e4, 0xf4f0e4, 0xf4f0e4, 0xdfe6df], seite: 1, y, tueren: [], vorhang: 0xe6dcc2, nord: [[17.15, 1.3, 2.3]] });
  tisch(b, 19.2, y, 20.5, 0.85, 1.9, 0x8a5a38, 0x2f3338); b.box(19.55, y + 0.1, 20.5, 0.04, 0.58, 1.6, 0x7a4e30, { ...deko, stoff: 'holz' });
  computer(b, 19.25, y + 0.745, 21.0, O); kram(b, 19.1, y + 0.745, 20.0, 6); b.zylinder(19.0, y + 0.745, 19.68, 0.036, 0.04, 0.1, 0x24466e, { ...deko, seiten: 30 }); for (let i = 0; i < 4; i++) b.stab([19.0, y + 0.8, 19.68], [19.0 + (i - 1.5) * 0.02, y + 0.93, 19.68 + (i % 2) * 0.03], 0.008, [0xd4483b, 0x3f77b5, 0xf0b63a, 0x22252c][i], { ...deko, seiten: 5 });
  // Bürosessel und Besuchsstühle
  drehsessel(b, 20.15, y, 20.5, O);
  stuhl(b, 18.15, y, 20.0, O, 0x6a3a2a, F.ALU); stuhl(b, 18.15, y, 21.0, O, 0x6a3a2a, F.ALU);
  regal(b, XI + 0.22, y, 20.4, 3.6, 'z', false, 2.1, r); sofa(b, 16.3, y, 21.95, 0, 1.7, 0x3f6f6a);
  // Pokale
  merke('pokal', 18.9, y, z1 - 0.2, 1.1); merke('chefsessel', 20.15, y, 20.5, 0.8, W, 0.5);
  for (let i = 0; i < 4; i++) { const x = 18.4 + i * 0.36; b.box(x, y + 1.0, z1 - 0.16, 0.09, 0.04, 0.09, 0x22252c, deko); b.zylinder(x, y + 1.04, z1 - 0.16, 0.015, 0.03, 0.08, 0xd4a83a, deko); b.zylinder(x, y + 1.12, z1 - 0.16, 0.06, 0.025, 0.1 + i * 0.015, 0xd4a83a, { ...deko, seiten: 18, stoff: 'metall' }); } b.box(18.95, y, z1 - 0.2, 1.7, 1.0, 0.36, 0x8a5a38, { moebel: true, stoff: 'holz' });
  haenge(oesterreichkarte(1.9, 1.08), 16.3, y + 1.95, z1 - 0.02, S); haenge(plakat('kinderrechte'), 18.6, y + 1.95, z1 - 0.02, S); pflanze(b, 20.6, y, 18.8, 1.4);
}

// ---------- 1. Stock: Verwaltung mit Sekretariat, EDV, Küche, Lager und Administration ----------
function sekretariat(b: Bauer, haenge: Haenge) {
  const y = GALERIE, z0 = 10, z1 = 18.1, r = pseudoZufall(63), AP = 0xf0b98f;
  raum(b, XI, XA, z0, z1, { boden: GRAU_BODEN, farben: [0xf4f2ea, 0xf4f2ea, 0xf4f2ea, 0xf4f2ea], seite: 1, y, tueren: [], nord: [[17.15, 1.9, 2.5]], sued: [[17.15, 1.3, 2.3]] });
  // Gang in der Mitte: links drei kleine Räume, rechts das Sekretariat mit offener Anmeldung
  wand(b, 'z', 16.15, z0, z1, y, RH, 0.12, F.WEISS, [], F.SOCKEL);
  wand(b, 'z', 18.2, z0, 10.6, y, RH, 0.12, F.WEISS); wand(b, 'z', 18.2, 15.0, z1, y, RH, 0.12, F.WEISS); b.box(18.2, y + 2.4, 12.8, 0.12, RH - 2.4, 4.4, F.WEISS, { stoff: 'putz' }); wand(b, 'x', 15.6, 18.26, XA, y, RH, 0.12, AP);
  for (const [z, t] of [[11.2, 'EDV'], [14.1, 'KÜCHE'], [17.0, 'LAGER']] as [number, string][]) tuerZu(b, haenge, 16.21, y, z, W, 0x9da2a5, t);
  tuerZu(b, haenge, 18.14, y, 16.8, O, 0x9da2a5, 'ADMINI-|STRATION');
  merke('klingel', 18.3, y, 12.9, 1.15); merke('kopierer', 20.4, y, 15.2, 1.1); merke('aktenschrank', 19.6, y, 10.5, 1.2);
  const ax = 18.22; anmeldung(b, ax, y, 12.8, 4.4, F.ERLE); const oben = y + 1.08;
  tischglocke(b, ax + 0.08, oben, 12.9); ablagen(b, ax + 0.2, oben, 11.65, 0); for (let i = 0; i < 5; i++) b.box(ax + 0.06, oben + i * 0.0035, 13.7, 0.21, 0.003, 0.297, 0xfdfdfa, { ...deko, drehung: i * 0.05 }); [0x2f5f96, 0x2f5f96, 0x9a3b34, 0x3d4247, 0x3d4247, 0x3d4247, 0x4c7a56].forEach((f, i) => { ordner(b, ax + 0.24, y + 0.42, 11.12 + i * 0.085, W, f); ordner(b, ax + 0.24, y + 0.42, 13.25 + i * 0.083, W, [0x3d4247, 0x9a3b34, 0x2f5f96][i % 3]); }); haeferl(b, ax + 0.26, oben, 14.5, 0.7, 0x3f7aa8);
  for (const z of [11.9, 13.9]) { tisch(b, 20.2, y, z, 0.8, 1.6, F.BUCHE, F.STAHL); computer(b, 20.3, y + 0.745, z, O); kram(b, 20.1, y + 0.745, z + 0.55, 4 + Math.round(z)); stuhl(b, 19.4, y, z + 0.1, O, 0x2f5f96, 0x2a2d31); }
  for (let i = 0; i < 3; i++) registratur(b, 18.75 + i * 0.86, y, 10.25, 0, i % 2 ? 0xd3d8da : 0xc6cdd0, i === 1 ? 2 : -1); [0x2f5f96, 0x3d4247, 0x3d4247, 0x9a3b34, 0x4c7a56].forEach((f, i) => ordner(b, 18.55 + i * 0.081, y + 1.452, 10.2, 0, f)); pflanze(b, 20.45, y + 1.452, 10.22, 0.45);
  kopierer(b, 20.4, y, 15.15, S); b.kollision(20.4, y + 0.55, 15.15, 0.75, 1.1, 0.7, undefined, true); regal(b, 19.2, y, 15.36, 1.4, 'x', false, 1.9, r, -1);
  haenge(schild(['Bitte hier melden', 'Öffnungszeiten: vor und nach dem Unterricht'], 1.7, 0.42, '#e0633c'), 18.13, y + 2.75, 12.8, O); haenge(plakat('notruf'), 16.225, y + 1.9, 12.6, W); uhr(b, 16.22, y + 2.85, 14.1, W, 0.2); korktafel(b, haenge, 16.225, y + 1.75, 15.6, W, 1.3, 1.0, ZETTEL, 91);
  haenge(schild(['Direktion'], 1.3, 0.28, '#8a5a34'), 17.15, y + 2.7, z1 - 0.02, S); rasterleuchte(b, 17.17, y + RH, 14.05, 1.5, 'z');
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
  klassenregal(b, 17.5, y, z0 + 0.005, 0, 4.0, 5); korktafel(b, haenge, XI + 0.045, y + 1.72, 18.75, W, 1.7, 1.05, [9, 2, 1, 21, 19, 8, 10], 33); uhr(b, 20.0, y + 2.75, z0 + 0.05, 0, 0.18);
  stapel(b, 19.9, y + 0.745, 20.85, 13, 3, true); papierkorb(b, 14.4, y, 17.35, 0x4a5a66, 4); for (const [z, i] of [[13.2, 4], [16.6, 5], [16.95, 0]]) topfpflanze(b, XA - 0.13, y + 0.925, z, i, 1);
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
  waschplatz(b, -XI - 0.05, y, 34.9, O); pflanze(b, -20.6, y, 24.6, 1.2);
  klassenregal(b, -17.4, y, z0 + 0.005, 0, 4.0, 11); korktafel(b, haenge, -XI - 0.045, y + 1.72, 32.7, O, 1.6, 1.05, [12, 11, 0, 8, 2, 19, 7], 41); streuzettel(haenge, -14.75, y + 1.7, z0 + 0.02, 0, 0.8, 1.1, UNTERRICHT, 6);
  stapel(b, -20.0, y + 0.745, 34.75, 12, 8, true); papierkorb(b, -14.4, y, 31.45, 0x3d444b, 7); for (const [z, i] of [[27.4, 2], [33.2, 6]]) topfpflanze(b, -XA + 0.13, y + 0.925, z, i, 1.1);
  void ARBEITEN; void moebel; void schriftzug;
}
