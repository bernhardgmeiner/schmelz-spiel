// Die Konzertplakate im Musiksaal, nach Bernhards Fotos neu gesetzt: Texte, Farben, Aufteilung und Reihenfolge wie an der Wand.
// Reine Schriftplakate: Wo im Original ein Mensch abgebildet ist, steht hier nur Kleidung oder ein Umriss ohne Gesicht.
// Gemalt wird erst beim ersten Hinsehen. Beim Zeichnen ist ein ganzes Plakat 100 breit und 143 hoch.

import * as THREE from 'three';
import { bildSpaeter, pseudoZufall, SCHRIFT } from './bauer';

type G = CanvasRenderingContext2D;
type P = [number, number];
const H = 143, FETT = `800 100px ${SCHRIFT}`, MITTEL = `600 100px ${SCHRIFT}`, ANTIQUA = '700 100px Georgia, "Times New Roman", serif', DUENN = '400 100px Georgia, "Times New Roman", serif', KURSIV = 'italic 700 100px Georgia, serif';

const eck = (g: G, x: number, y: number, b: number, h: number, f: string) => { g.fillStyle = f; g.fillRect(x, y, b, h); };
const poly = (g: G, p: P[], f: string) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = f; g.fill(); };
/** Text genau in ein Feld gestreckt, wie Holzlettern: x, y = linke obere Ecke, b × h = Größe der sichtbaren Buchstaben. dick macht die Striche fetter. */
const satz = (g: G, t: string, x: number, y: number, b: number, h: number, f: string, schrift = FETT, dick = 0) => {
  g.save(); g.font = schrift; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const m = g.measureText(t), l = m.actualBoundingBoxLeft, br = m.actualBoundingBoxRight + l, a = m.actualBoundingBoxAscent, ho = a + m.actualBoundingBoxDescent;
  g.translate(x, y); g.scale(b / br, h / ho); g.fillStyle = f; g.fillText(t, l, a); if (dick) { g.strokeStyle = f; g.lineWidth = dick; g.lineJoin = 'round'; g.strokeText(t, l, a); } g.restore();
};
/** Zeile in natürlicher Breite: h = Höhe der Großbuchstaben, y = Grundlinie */
const zeile = (g: G, t: string, x: number, y: number, h: number, f: string, schrift = MITTEL, wo: 'm' | 'l' | 'r' = 'm', max = 92) => {
  g.save(); g.font = schrift; g.textBaseline = 'alphabetic'; g.textAlign = wo === 'm' ? 'center' : wo === 'l' ? 'left' : 'right'; const s = h / 70, b = g.measureText(t).width * s; g.translate(x, y); g.scale(b > max ? (s * max) / b : s, s); g.fillStyle = f; g.fillText(t, 0, 0); g.restore();
};
const schraeg = (g: G, x: number, y: number, w: number, f: () => void) => { g.save(); g.translate(x, y); g.rotate(w); f(); g.restore(); };
/** Kleingedrucktes, das man auch am Original nicht lesen kann */
const klein = (g: G, x: number, y: number, b: number, n: number, f: string, h = 1.1, saat = 1) => { const r = pseudoZufall(saat); g.fillStyle = f; for (let i = 0; i < n; i++) { const l = b * (0.72 + r() * 0.28); let u = x + (b - l) / 2; const e = u + l; while (u < e) { const w = Math.min(e - u, 1.5 + r() * 4); g.fillRect(u, y + i * h * 1.75, w * 0.86, h * 0.72); u += w; } } };
/** Rahmen aus Jugendstil-Linien wie auf den Plakaten des Konzerthauses */
const ranken = (g: G, f: string, unten = true) => {
  g.save(); g.strokeStyle = f; g.lineCap = 'round';
  for (const s of [0, 1]) for (const [d, lw] of [[0, 0.8], [2.2, 0.55]]) { g.lineWidth = lw; const x = (u: number) => (s ? 100 - u : u); g.beginPath(); g.moveTo(x(9), 5); g.bezierCurveTo(x(1 + d), 12, x(8 - d), 22, x(4 + d), 34); g.bezierCurveTo(x(0.5 + d), 44, x(8 - d), 50, x(4 + d * 0.7), 60); g.lineTo(x(4 + d * 0.7), unten ? H - 14 : H - 34); g.stroke(); }
  g.lineWidth = 0.7; g.strokeRect(2.4, 66, 3.6, 9); g.strokeRect(94, 66, 3.6, 9);
  g.beginPath(); g.moveTo(9, 5); g.bezierCurveTo(24, 1, 30, 7, 38, 4); g.moveTo(91, 5); g.bezierCurveTo(76, 1, 70, 7, 62, 4); g.stroke();
  if (unten) for (const s of [0, 1]) { const x = (u: number) => (s ? 100 - u : u); g.beginPath(); g.arc(x(5), H - 9, 3, 0, 7); g.stroke(); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x(12 + i * 4), H - 7, 0.9, 0, 7); g.fillStyle = f; g.fill(); } }
  g.restore();
};
/** Zeichen des Konzerthauses: gewölbte Schrift unter einer Lyra */
const haus = (g: G, x: number, y: number, f: string) => { g.save(); g.translate(x, y); g.strokeStyle = f; g.lineWidth = 0.7; for (const r of [3, 4.6, 6.2]) { g.beginPath(); g.ellipse(0, -5, r, r * 0.62, 0, Math.PI, 0); g.stroke(); } g.fillStyle = f; for (const u of [-4, -2, 0, 2, 4]) g.fillRect(u - 0.35, -5, 0.7, 3.4); zeile(g, 'Konzerthaus', 0, 3.6, 3.6, f, KURSIV); g.restore(); };
/** Rundes Logo des Klubs, oben oder unten in der Ecke */
const klub = (g: G, x: number, y: number, f: string, k = 1) => { g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = f; g.lineWidth = 1.1; g.beginPath(); g.ellipse(0, 0, 5.6, 3.6, -0.15, 0.5, 5.9); g.stroke(); zeile(g, 'Club', 3.4, 1.6, 3.6, f, KURSIV); g.restore(); };
const fuelle = (g: G, f: string) => eck(g, 0, 0, 100, H, f);
const S = '#17150f', CREME = '#e6d9b6';

const BLATT = {
  // ---------- Wand hinter der Bühne, von links ----------
  cage: (g: G) => {
    fuelle(g, '#ddcba6'); const B = '#3a2a1e'; ranken(g, '#6a4a34', false); zeile(g, 'WIENER KONZERTHAUS', 50, 9, 2.4, B, ANTIQUA); zeile(g, 'MOZART-SAAL', 50, 17, 4, B, FETT); zeile(g, 'Donnerstag, 20. April 1989, 19.30 Uhr', 50, 23, 2.7, B); eck(g, 14, 26, 72, 0.6, B);
    satz(g, 'JOHN CAGE:', 21, 34, 58, 10.5, S); satz(g, '„Etudes Australes“', 9, 50, 82, 12, S); zeile(g, '3. und 4. Buch', 50, 71, 3.6, S, FETT); zeile(g, 'Ausführende:', 50, 83, 2.7, B);
    satz(g, 'GRETE SULTAN', 13, 87, 74, 9.6, S); zeile(g, '(Klavier)', 50, 102.5, 2.8, B); eck(g, 10, 107, 80, 0.6, B); klein(g, 12, 110, 76, 5, '#5a4634'); g.save(); zeile(g, 'Wiener', 50, 130, 4, '#8a3a34', KURSIV); zeile(g, 'Konzerthaus', 50, 136.5, 4.4, '#8a3a34', KURSIV); g.restore(); g.strokeStyle = '#8a3a34'; g.lineWidth = 0.7; for (const s of [0, 1]) { g.beginPath(); const x = (u: number) => (s ? 100 - u : u); g.moveTo(x(6), 121); g.bezierCurveTo(x(4), 134, x(16), 140, x(30), 134); g.stroke(); }
  },
  elvis: (g: G) => {
    fuelle(g, '#cfe03a'); zeile(g, 'GEMEINSAM MIT DEM KULTURAMT DER STADT WIEN', 50, 5.4, 2, S); zeile(g, '„SHOW BUSINESS IM ROCK 1983“', 50, 9, 2, S);
    eck(g, 2, 11.4, 96, 14, S); satz(g, 'STIMMEN DER WELT', 6, 13.6, 88, 9.4, '#e6ee66', ANTIQUA, 2); zeile(g, 'Kurhalle Oberlaa', 4, 33.4, 4.6, S, FETT, 'l', 54); zeile(g, '19.30 Uhr', 96, 33.4, 4.6, S, FETT, 'r', 36); klub(g, 20, 42, S, 1.35); for (let i = 0; i < 9; i++) eck(g, 82 + (i % 3) * 3.6, 37.4 + Math.floor(i / 3) * 3, 2.6, 1.9, S);
    satz(g, 'Elvis', 18, 51, 43, 24, S, FETT, 5); satz(g, 'Costello', 18, 79, 66, 24, S, FETT, 5); zeile(g, 'and “The Attractions”', 50, 110.5, 4, S, FETT); zeile(g, 'Mittwoch, 16. November 1983', 50, 118, 4.6, S, FETT, 'm', 90); klein(g, 6, 122, 88, 4, '#3a3f12'); zeile(g, 'Über 25: Mitglieder im Vorteil!', 50, 137.5, 2.6, S);
  },
  jackson: (g: G) => {
    fuelle(g, '#e4e4df');
    // Nur die schwarze Jacke mit Schnallen und Zippverschlüssen, kein Gesicht
    g.fillStyle = '#17171a'; g.beginPath(); g.moveTo(36, 40); g.bezierCurveTo(20, 48, 6, 54, 3, 70); g.lineTo(0, 118); g.lineTo(100, 118); g.lineTo(98, 64); g.bezierCurveTo(94, 52, 78, 46, 66, 40); g.lineTo(58, 58); g.lineTo(47, 58); g.closePath(); g.fill();
    poly(g, [[44, 42], [58, 42], [55, 62], [51, 68], [46, 58]], '#f2f0ea'); poly(g, [[36, 40], [44, 34], [47, 58], [50, 68], [38, 56]], '#26262b'); poly(g, [[66, 40], [58, 34], [56, 58], [51, 68], [68, 56]], '#26262b');
    g.strokeStyle = '#c9ccd2'; g.lineWidth = 0.7; for (const p of [[[30, 62], [24, 84]], [[70, 62], [78, 80]], [[50, 68], [48, 118]], [[10, 74], [18, 78]], [[88, 60], [80, 66]]] as P[][]) { g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p[1]); g.stroke(); } for (const [x, y] of [[33, 50], [68, 49], [22, 58], [80, 56], [6, 92], [9, 98], [93, 90]] as P[]) { g.strokeRect(x, y, 3.4, 2.2); }
    ['WIEN', 'OPEN', 'AIR', '1988'].forEach((t, i) => satz(g, t, 3, 4 + i * 11.6, 18, 8.8, ['#20242c', '#2f4f7a', '#2f5f92', '#3f74b0'][i], FETT, 6));
    schraeg(g, 26, 82, -0.13, () => { satz(g, 'MICHAEL', 2, 0, 58, 14, '#e6343a', FETT, 5); satz(g, 'JACKSON', 9, 17, 58, 15, '#e6343a', FETT, 5); satz(g, 'LIVE IN CONCERT + GUEST', 7, 35, 58, 4, '#f4f2ec', FETT, 2); });
    eck(g, 0, 122, 100, 21, '#e9e8e2'); klein(g, 3, 126, 24, 3, '#4a4a48'); satz(g, 'WIENER STADION', 30, 125, 38, 7, S, FETT, 3); satz(g, '2. JUNI', 70, 124, 28, 11.6, S, FETT, 5); klein(g, 28, 135, 68, 3, '#4a4a48', 1, 5);
  },
  nene: (g: G) => {
    fuelle(g, '#6f2a26'); g.fillStyle = CREME; g.beginPath(); g.moveTo(100, 0); g.lineTo(46, 0); g.bezierCurveTo(38, 22, 10, 26, 10, 58); g.bezierCurveTo(10, 88, 26, 104, 60, 105); g.lineTo(100, 105); g.closePath(); g.fill();
    schraeg(g, 4, 24, -0.72, () => zeile(g, 'TANZEN!', 0, 0, 5, CREME, FETT, 'l')); klub(g, 80, 8, '#4a2a22', 1); satz(g, 'NéNé', 24, 42, 50, 15, '#17150f', FETT, 5); satz(g, 'PERCUSSION', 24, 61, 50, 6, '#17150f'); klein(g, 20, 70, 58, 1, '#3a2a20', 1.6); satz(g, 'MONTAG, 2. MAI', 25, 89, 36, 4.4, '#17150f'); satz(g, '22 UHR', 63, 90.6, 11, 2.8, '#17150f');
    zeile(g, 'Xango', 7, 114.5, 5, CREME, ANTIQUA, 'l'); eck(g, 7, 116.4, 86, 0.5, CREME); satz(g, 'KENNEDY’S', 16, 119, 68, 11.6, '#f0e6cc'); zeile(g, '★', 77, 121, 5, '#f0e6cc'); satz(g, '14., HADIKGASSE 62', 17, 134.5, 66, 4, '#f0e6cc');
  },
  jazz: (g: G) => {
    fuelle(g, '#e2d3a8'); poly(g, [[0, 0], [82, 0], [0, 110]], '#1f7a66'); const w = -0.93;
    schraeg(g, 7, 86, w, () => { 'JAZZ'.split('').forEach((t, i) => { satz(g, t, i * 22 + 0.8, -13.2, 13, 15, '#2c2320', FETT, 6); satz(g, t, i * 22, -14, 13, 15, '#d8402c', FETT, 6); }); });
    schraeg(g, 7, 108, w, () => 'FEST & BAR'.split('').forEach((t, i) => { if (t !== ' ') satz(g, t, i * 10, -8, 6, 7.4, '#cf3f2c', FETT, 4); }));
    schraeg(g, 17, 138, w, () => { satz(g, 'Gulda, Zawinul', 0, -15, 122, 16, '#c43a28', FETT, 3); satz(g, 'Corea, Hancock', 14, 6, 118, 15, '#c43a28', FETT, 3); }); poly(g, [[64, 143], [100, 96], [100, 143]], '#1f7a66'); g.fillStyle = CREME; g.beginPath(); g.arc(18, 14, 5, 0, 7); g.fill(); zeile(g, '9.', 18, 16.6, 4.4, '#1f7a66', FETT);
  },
  // ---------- hinter dem weißen Pfeiler ----------
  er: (g: G) => { fuelle(g, '#ee6a24'); klein(g, 60, 4, 36, 1, S, 1.6); zeile(g, 'ONLY!', 96, 18, 5.6, S, FETT, 'r'); 'ROCKER'.split('').forEach((t, i) => zeile(g, t, 70, 27 + i * 7, 4, S, FETT)); satz(g, 'ROCKER', 2, 74, 94, 45, S, FETT, 4); klein(g, 8, 126, 84, 5, '#3a1a08'); },
  avant: (g: G) => {
    fuelle(g, '#1b1c22'); for (let i = 0; i < 10; i++) for (let k = 0; k < 2; k++) { g.fillStyle = k ? '#2b2a3a' : '#33304a'; g.beginPath(); g.arc(6 + i * 9.8 + k * 4.6, 5 + k * 5, 1.5, 0, 7); g.fill(); }
    poly(g, [[38, 26], [72, 34], [66, 78], [26, 68]], '#d23a34'); const W = '#ece8dc', w = -0.6;
    ([['CAGE', 4, 38, 20], ['CAGE', 6, 46, 20], ['CAGE', 18, 46, 20], ['CAGE', 20, 55, 20], ['CARDEW', 28, 58, 32], ['FELDMAN', 36, 64, 36], ['LA  MONTE  YOUNG', 26, 80, 78], ['COWELL', 57, 65, 33], ['SCHNEBEL', 56, 76, 43], ['BEDFORD', 66, 88, 38], ['BERIO', 74, 93, 25], ['CAGE', 74, 102, 22], ['COWELL', 72, 114, 33], ['WOLFF', 82, 119, 27], ['GOTTFRIED  RABL', 10, 122, 62]] as [string, number, number, number][]).forEach(([t, x, y, b]) => schraeg(g, x, y, w, () => satz(g, t, 0, -5.4, b, 5.6, W, FETT, 3)));
    schraeg(g, 12, 132, w, () => klein(g, 0, 0, 40, 2, '#8d8a92')); schraeg(g, 48, 134, w, () => zeile(g, '19.30 Uhr', 0, 0, 3.4, '#d23a34', FETT, 'l'));
  },
  reich: (g: G) => {
    fuelle(g, '#dcd5b8'); const V = '#4a2f4a'; ranken(g, V); g.fillStyle = V; g.beginPath(); g.ellipse(31, 13, 6, 8, 0.2, 0, 7); g.fill(); poly(g, [[33, 4], [40, 22], [29, 21]], '#dcd5b8'); haus(g, 58, 14, V); schraeg(g, 58, 26, -0.12, () => klein(g, 0, 0, 26, 1, '#7a6f80', 1.6));
    zeile(g, 'Mozart-Saal', 50, 34, 4, S, ANTIQUA); zeile(g, 'Sonntag, 17. März 1985, 19.30 Uhr', 50, 40, 3.5, S, DUENN, 'm', 76); zeile(g, 'Montag, 18. März 1985, 19.30 Uhr', 50, 46, 3.5, S, DUENN, 'm', 76); zeile(g, 'ZYKLUS „die neue reihe“ / 5. Abend', 50, 57, 3.3, S, DUENN, 'm', 78);
    schraeg(g, 15, 92, -0.36, () => { satz(g, 'STEVE REICH', 4, -9, 66, 8.6, S, ANTIQUA, 1.5); satz(g, 'AND HIS', 4, 6, 41, 8.6, S, ANTIQUA, 1.5); satz(g, 'MUSICIANS', -9, 21, 57, 8.6, S, ANTIQUA, 1.5); }); klein(g, 12, 130, 76, 3, '#4a463c', 1.1, 3);
  },
  purple: (g: G) => {
    fuelle(g, '#f03a40'); klein(g, 8, 2.6, 56, 1, S, 1.6); for (const x of [10, 30, 52]) eck(g, x, 8, 9, 3.2, '#5a1418'); klub(g, 76, 7, S, 1.45); satz(g, 'DEEP', 19, 16, 62, 32, S, FETT, 7); satz(g, 'PURPLE', 3, 55, 94, 33, S, FETT, 7); zeile(g, 'Special Guest', 50, 97, 4.4, S);
    g.strokeStyle = S; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 60; i++) { const x = 24 + i * 0.87, y = 104 + Math.sin(i * 1.7) * 1.8 + Math.sin(i * 0.6) * 0.8; if (i === 30) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    satz(g, 'live in concert', 19, 110, 62, 7, S); satz(g, '26.8. WR. STADTHALLE', 6, 121, 88, 7.4, S); eck(g, 4, 131, 92, 0.5, S); klein(g, 5, 133, 90, 4, '#5a1418'); poly(g, [[0, 143], [0, 137], [14, 143]], '#efece4'); poly(g, [[68, 143], [82, 136], [90, 143]], '#efece4');
  },
  crumb: (g: G) => {
    fuelle(g, '#ece6d6'); const wort = (t: string, y: number) => { const n = t.length, b = 96 / n; t.split('').forEach((c, i) => { satz(g, c, 2 + i * b + 1.6, y + 1, b - 3.2, 48, S, FETT, 9); }); g.fillStyle = '#ece6d6'; }; wort('CAGE', 4); wort('CRUMB', 88);
    eck(g, 0, 60, 100, 22, '#e8b48e'); g.save(); g.strokeStyle = '#7a4a34'; g.lineWidth = 3.4; for (const [t, x, y, b, h] of [['19. MAI 81', 3, 63, 32, 6], ['19.30 UHR', 3, 73, 32, 6], ['GOTTFRIED', 42, 62, 55, 7], ['RABL', 50, 72, 40, 8.6]] as [string, number, number, number, number][]) { g.save(); g.font = FETT; const m = g.measureText(t); g.translate(x, y); g.scale(b / m.width, h / m.actualBoundingBoxAscent); g.strokeText(t, 0, m.actualBoundingBoxAscent); g.restore(); } g.restore();
  },
  // ---------- Wand mit der Tafel, von der Tafel zur Ecke ----------
  klassik: (g: G) => { fuelle(g, '#e8e2d2'); eck(g, 58, 4, 36, 22, '#3f6fa8'); zeile(g, 'WIENER', 6, 12, 5, '#d8402c', FETT, 'l'); zeile(g, 'KLASSIK', 6, 20, 5, '#d8402c', FETT, 'l'); klein(g, 6, 34, 88, 4, '#8a8474', 1.4); satz(g, 'STRAUSS', 4, 52, 92, 26, '#d8402c', FETT, 4); klein(g, 6, 84, 88, 8, '#8a8474', 1.3, 4); eck(g, 48, 104, 40, 0.8, '#d8402c'); zeile(g, '5', 72, 121, 14, '#2f4f9a', FETT); klein(g, 8, 108, 44, 6, '#d8402c', 1.3, 6); zeile(g, '9101', 74, 137, 7, '#2f4f9a', FETT); },
  uhl: (g: G) => {
    fuelle(g, '#d9cc9c'); ranken(g, '#7a6a44', false); klein(g, 18, 8, 64, 4, '#4a4028', 1.3, 8); satz(g, 'ALFRED UHL', 15, 29, 70, 14, S, FETT, 2); zeile(g, 'HEITERE KONZERTE', 50, 50, 3.4, S, FETT); satz(g, '„WER EINSAM IST, DER HAT ES GUT“', 10, 53.5, 80, 5.4, S);
    ['GABRIELE SIMA', 'JOSEF PROTSCHKA', 'EBERHARD WAECHTER', 'WIENER SINGAKADEMIE', 'NÖ. TONKÜNSTLERORCHESTER'].forEach((t, i) => zeile(g, t, 50, 69 + i * 7.4, 3.9, S, FETT, 'm', 82)); zeile(g, 'Dirigent:', 50, 104.5, 2.4, S); satz(g, 'OLEG CAETANI', 12, 107, 76, 11.6, S, FETT, 2.5); klein(g, 14, 122, 72, 3, '#4a4028', 1.1, 9); zeile(g, 'Konzerthaus', 50, 136, 3.6, '#a08a54', KURSIV);
  },
  toene: (g: G) => {
    fuelle(g, '#1f1a1a'); eck(g, 48, 0, 52, H, '#e0532c'); 'TÖNE UND'.split('').forEach((t, i) => { if (t !== ' ') { eck(g, 4 + i * 11.6, 25 + (i % 2) * 3, 9, 9, i < 4 ? '#e9e2d0' : '#1f1a1a'); satz(g, t, 6 + i * 11.6, 26.6 + (i % 2) * 3, 5, 6, i < 4 ? '#1f1a1a' : '#e9e2d0'); } }); 'GEGENTÖNE'.split('').forEach((t, i) => satz(g, t, 5 + i * 10.4, 40 + (i % 2) * 2, 6, 7, i < 4 ? '#e0532c' : '#1f1a1a'));
    klein(g, 6, 56, 36, 24, '#a9583c', 1.3, 11); klein(g, 54, 58, 40, 18, '#7a2412', 1.3, 12); satz(g, '27.–12.', 26, 112, 46, 13, '#f2ecdc', FETT, 3); eck(g, 26, 127.5, 46, 0.8, '#f2ecdc'); klein(g, 28, 130, 42, 3, '#e9e2d0', 1.1, 13);
  },
  jeunesse: (g: G) => {
    fuelle(g, '#e0402a'); satz(g, 'JEUNESSE', 8, 4, 84, 8.4, '#2a1410', FETT, 1.5); eck(g, 12, 18, 74, 86, '#241d1d'); klein(g, 20, 26, 54, 3, '#a03a2a', 1.6, 14); klein(g, 20, 36, 52, 5, '#d8402c', 2.4, 24);
    // Basshals und Schallstück als Schattenriss
    g.strokeStyle = '#8d8276'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(74, 44); g.lineTo(70, 98); g.stroke(); g.lineWidth = 0.5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(71, 48 + i * 5); g.lineTo(76, 48 + i * 5); g.stroke(); } g.fillStyle = '#d9cdb0'; g.beginPath(); g.ellipse(34, 103, 17, 9, -0.1, Math.PI, 0); g.fill(); klein(g, 16, 110, 68, 6, '#7a1c10', 1.5, 15); klein(g, 24, 134, 52, 2, '#2a1410', 1.5, 25);
  },
  penguin: (g: G) => { fuelle(g, '#ddd6bc'); ranken(g, '#4a4640'); haus(g, 54, 14, '#4a4640'); zeile(g, 'Schubert-Saal', 50, 30, 3.4, S, DUENN); klein(g, 20, 36, 60, 4, '#6a6456', 1.4, 16); schraeg(g, 14, 88, -0.5, () => { satz(g, 'PENGUIN CAFE', 0, -9, 88, 10, S, ANTIQUA, 1); satz(g, 'ORCHESTRA', -4, 6, 70, 10, S, ANTIQUA, 1); satz(g, 'LONDON', -11, 21, 50, 10, S, ANTIQUA, 1); }); zeile(g, 'CLUB 2', 74, 112, 4, S, FETT); klein(g, 16, 126, 68, 4, '#6a6456', 1.1, 17); },
  barry: (g: G) => { fuelle(g, '#f27a1c'); klein(g, 10, 4, 80, 2, S, 1.8, 18); zeile(g, 'DAS KONZERT DES JAHRES', 50, 17, 4, S, FETT); satz(g, 'BARRY', 9, 21, 82, 36, S, FETT, 6); satz(g, 'WHITE', 9, 62, 82, 38, S, FETT, 6); zeile(g, 'IN DER WIENER STADTHALLE', 50, 107, 3.8, S, FETT); klein(g, 14, 110, 72, 2, '#4a2006', 1.3, 19); satz(g, '5.5.80', 7, 119, 40, 12, S, FETT, 5); zeile(g, 'HALLE D, 20 UHR', 94, 124, 3.4, S, FETT, 'r', 42); zeile(g, 'WR. STADTHALLE', 94, 130.5, 3.4, S, FETT, 'r', 42); klein(g, 6, 135, 88, 3, '#4a2006', 1, 20); },
  houston: (g: G) => {
    fuelle(g, '#c6dc3a');
    // Nur Jacke, Hose und Schuhe als Schattenriss
    g.fillStyle = '#1a1c1a'; g.beginPath(); g.moveTo(24, 30); g.bezierCurveTo(12, 33, 11, 46, 14, 62); g.lineTo(20, 63); g.lineTo(22, 76); g.lineTo(21, 104); g.lineTo(18, 124); g.lineTo(17, 130); g.lineTo(26, 130); g.lineTo(30, 104); g.lineTo(32, 82); g.lineTo(36, 104); g.lineTo(40, 131); g.lineTo(49, 133); g.lineTo(46, 120); g.lineTo(43, 78); g.lineTo(45, 64); g.bezierCurveTo(53, 52, 50, 36, 38, 30); g.closePath(); g.fill(); poly(g, [[27, 30], [36, 30], [37, 62], [27, 62]], '#e9ecd8');
    schraeg(g, 58, 34, -0.6, () => zeile(g, 'Whitney', 0, 0, 8, '#5f7416', KURSIV, 'l', 46)); satz(g, 'HOUSTON', 56, 44, 40, 11, S, FETT, 2); satz(g, '16.6.', 62, 83, 32, 14, S, FETT, 4); zeile(g, 'WIEN 20.00', 94, 107, 5, S, MITTEL, 'r', 40); zeile(g, 'STADTHALLE', 94, 115, 5, S, MITTEL, 'r', 40); klub(g, 9, 137, S, 1.2); klein(g, 58, 120, 36, 6, '#5a6420', 1.2, 21);
  },
  wecker: (g: G) => { fuelle(g, '#f0702a'); zeile(g, 'STADT UND LAND', 50, 11, 5, S, FETT); zeile(g, 'SALZBURG', 50, 20, 6, S, FETT); klein(g, 20, 26, 60, 3, '#4a1e08', 1.4, 22); satz(g, 'KONSTANTIN', 5, 40, 90, 30, S, FETT, 4); satz(g, 'WECKER', 5, 76, 90, 38, S, FETT, 5); zeile(g, 'FESTSPIELSOMMER 1981', 50, 124, 4.4, S, FETT); klein(g, 8, 129, 84, 5, '#4a1e08', 1.1, 23); },
} satisfies Record<string, (g: G) => void>;
export type Konzert = keyof typeof BLATT;
/** Reihenfolge an der Wand mit der Tafel, von der Tafel zur Ecke */
export const TAFELWAND: Konzert[] = ['klassik', 'uhl', 'toene', 'jeunesse', 'penguin', 'barry', 'houston', 'wecker'];

export const PB = 0.56, PH = 0.8;
/** von bis: sichtbarer Teil in der Breite (0 bis 1), der Rest steckt hinter dem Pfeiler */
export function konzertplakat(n: Konzert, von = 0, bis = 1): THREE.Mesh {
  const m = bildSpaeter(PB * (bis - von), PH, (g, w) => { const k = w / (100 * (bis - von)); g.scale(k, k); g.translate(-100 * von, 0); BLATT[n](g); const r = pseudoZufall(n.length * 7 + n.charCodeAt(0)); g.globalAlpha = 0.05; for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; const y = r() * H; g.fillRect(r() * 100, y, 20 + r() * 60, 0.3 + r() * 0.5); } g.globalAlpha = 1; }, 1150, 0xd8cba8);
  m.name = `konzert-${n}`; return m;
}

/** Bemalte Vorderseiten der Cajons auf dem Kasten */
export function cajonbild(art: 'kinder' | 'strahlen' | 'zacken'): THREE.Mesh {
  return bildSpaeter(0.29, 0.46, (g, w, h) => {
    const k = w / 100; g.scale(k, k); const HH = h / k; eck(g, 0, 0, 100, HH, art === 'kinder' ? '#dfe3f2' : art === 'zacken' ? '#f2f0ea' : '#f0e3bd');
    if (art === 'strahlen') for (let i = 0; i < 12; i++) { g.save(); g.translate(50, 62); g.rotate((i * Math.PI) / 6); g.fillStyle = ['#e8c02c', '#e0a81c', '#2f8f86', '#e8c02c', '#d8542c', '#5a86c0'][i % 6]; g.beginPath(); g.ellipse(0, -52, 7, 27, 0, 0, 7); g.fill(); g.strokeStyle = '#3a2c14'; g.lineWidth = 1.4; g.stroke(); g.restore(); }
    if (art === 'zacken') { const r = pseudoZufall(4); g.strokeStyle = '#1c1c1e'; g.lineWidth = 3.4; for (let y = 8; y < HH; y += 15) for (let x = 7; x < 98; x += 14) { g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.beginPath(); g.moveTo(-5, -4); g.lineTo(1, 4); g.lineTo(6, -3); g.stroke(); g.restore(); } }
    if (art === 'kinder') { g.fillStyle = '#f0cf3a'; g.beginPath(); g.arc(28, 100, 11, 0, 7); g.fill(); g.fillStyle = '#f3cfae'; g.beginPath(); g.arc(28, 102, 7, 0, 7); g.fill(); poly(g, [[28, 109], [40, 134], [16, 134]], '#6fa3e0'); g.strokeStyle = '#4a6a9a'; g.lineWidth = 2; for (const x of [23, 33]) { g.beginPath(); g.moveTo(x, 134); g.lineTo(x, 147); g.stroke(); } g.fillStyle = '#e8564a'; for (const [x, y, q] of [[66, 112, 8], [80, 98, 6], [74, 122, 6], [58, 118, 5]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } }
    g.fillStyle = '#121214'; g.beginPath(); g.arc(50, 46, 14, 0, 7); g.fill();
  }, 700, 0xe8dcc0);
}
/** Brauner Teppich mit hellen, geknickten Linien. Liegt flach. */
export function teppich(b: number, t: number): THREE.Mesh {
  return bildSpaeter(b, t, (g, w, h) => {
    g.fillStyle = '#6d5640'; g.fillRect(0, 0, w, h); const r = pseudoZufall(12); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(30,18,8,.13)' : 'rgba(210,180,140,.10)'; g.fillRect(r() * w, r() * h, 2.5, 2.5); }
    g.strokeStyle = '#d8c8a4'; g.lineWidth = w * 0.006; g.lineJoin = 'round'; for (let i = 0; i < 26; i++) { let x = r() * w, y = r() * h, a = r() * 6.3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 1.3; const l = w * (0.05 + r() * 0.09); x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineTo(x, y); } g.stroke(); }
  }, 400, 0x6d5640, new THREE.PlaneGeometry(b, t).rotateX(-Math.PI / 2));
}
