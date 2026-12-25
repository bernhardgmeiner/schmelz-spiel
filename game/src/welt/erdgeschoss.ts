// Vorderer Teil des Erdgeschoßes nach dem Grundriss von GP Architekten (Umbau Buffet und Bibliothek):
// Windfang, Foyer mit Buffet, Verteiler mit Speisesaal und Bibliothek (Osten), Verteiler mit zwei Klassen (Westen),
// Nachmittagsbetreuung. Oberflächen und Möbel nach den Fotos der Schulhomepage.
// Die beiden hinteren Verteiler mit Tor 2 und Tor 3 sind nach dem Einlassplan gespiegelt.

import * as THREE from 'three';
import { Bauer, pseudoZufall, schild, SCHRIFT, type BauOpt } from './bauer';
import { garderobe, papierkorb, stapel, TASCHEN, topfpflanze } from './bewohnt';
import { boden, decke, fensterwand, Flucht, glastueren, mauer, prisma, quadrat, scheibe, schienen, LEISTE, RAHMEN } from './flucht';
import { torMass, TUER_BREITE, TUER_HOEHE } from './gebaeude';
import { BODEN, RAUM_X, RH, type P2 } from './masse';
import { bank, buchruecken, computer, deko, F, kram, moebel, nummernschild, pflanze, raum, regal, rucksack, schriftzug, sofa, stuhl, tafel, tisch, tuerblatt, tuerZu, uhr, type Haenge } from './moebel';
import { plakat, type Plakat } from './plakate';
import { reihen } from './raeume';
import { oesterreichkarte, weltkarte } from './schmuck';
import { merke } from './stellen';

const Y = BODEN, W = Math.PI / 2, S = Math.PI, GRAU = 0xa3a099, HELLBLAU = 0x7fa3bd, WAND = 0xeceae4;
const spiegle = (p: P2[], s: number): P2[] => (s > 0 ? p : p.map(([x, z]) => [-x, z] as P2));

// ---------- Umrisse (Osten positiv, Westen gespiegelt) ----------
// Verteiler Ost, von der Glastür zum Foyer gegen den Uhrzeigersinn
const A: P2 = [11.72, 6.62], B: P2 = [13.85, 8.75], C: P2 = [14.3, 9.2], D: P2 = [16.9, 6.9], E: P2 = [19.05, 6.9], G: P2 = [24.15, 6.85], H: P2 = [23, 5.65], I: P2 = [21.73, 4.3], J: P2 = [21.73, 2.5], K: P2 = [22.95, 1.4], L: P2 = [24.4, 0];
const M: P2 = [21.55, -2.6], N: P2 = [20.3, 1.1], P: P2 = [18.7, -0.27], Q: P2 = [15.75, -1.6], R: P2 = [14.8, -2.55], T1: P2 = [12, -0.1], T: P2 = [13.1, 1], U: P2 = [14.36, 2.3], V: P2 = [14.36, 4.1], V2: P2 = [13.1, 5.3];
const VERTEILER: P2[] = [A, B, C, D, E, [21.75, 9.75], [24.35, 7.15], G, H, I, J, K, L, [24.4, -0.04], [21.75, -2.68], P, Q, R, [14.65, -2.6], [11.95, 0.05], T1, T, U, V, V2];
const SPEISE: P2[] = [M, [21.6, -12], [14.8, -12], [14.8, -2.75], Q, P];
const BIBLIOTHEK: P2[] = [I, J, K, [24.4, 0.1], [33.8, 0.1], [33.8, 7.2], [24.4, 7.2], H];
const VORRAUM: P2[] = [D, E, [21.4, 9.3], [21.4, 10], [14.05, 10], [14.05, 9.45]];
// Verteiler West (hier mit positivem x)
const WA: P2 = [16.9, 6.9], WB: P2 = [18.9, 6.9], WC: P2 = [21.7, 4.1], WD: P2 = [21.7, 2.6], WE: P2 = [18.8, -0.35], WF: P2 = [17.1, -0.35], WG: P2 = [14.4, 2.35], WH: P2 = [14.4, 4];
const VERTEILERW: P2[] = [A, B, C, WA, WB, WC, WD, [24.4, 0], [24.4, -0.04], [21.75, -2.68], WE, WF, WG, WH];
const KLASSEW: P2[] = [WC, WD, [24.4, 0.1], [33.8, 0.1], [33.8, 7.2], [24.4, 7.2]];
const KLASSEN: P2[] = [WE, WF, [14.8, -2.7], [14.8, -12], [21.6, -12], [21.6, -2.7]];
const FOYER: P2[] = [[-3.1, 0.2], [3.1, 0.2], [3.1, 6.6], A, B, [13.7, 9], [-13.7, 9], [-B[0], B[1]], [-A[0], A[1]], [-3.1, 6.6]];
const KUECHE: P2[] = [[7.4, 0.3], [11.9, 0.3], T, U, V, V2, [11.6, 6.6], [7.4, 6.6]];

/** Räume im vorderen Erdgeschoß für die Sichtbarkeit: Name, Seite, Umriss */
export const RAUMNETZ: [string, 1 | -1, P2[]][] = [['verteiler', 1, VERTEILER], ['speise', 1, SPEISE], ['bibliothek', 1, BIBLIOTHEK], ['mehrzweck', 1, VORRAUM], ['verteilerw', -1, VERTEILERW], ['klassew', -1, KLASSEW], ['klassen', -1, KLASSEN]];
const HINTEN: P2[] = [[13.9, 37.25], [19.2, 37.25], [21.75, 39.8], [21.75, 41.3], [24.35, 43.9], [21.75, 46.5], [18.9, 43.8], [13.9, 43.8]];
/** Umrisse für die Lichtrechnung (Seite 0: beide Seiten): Nur dort liegen Messpunkte, nicht in den Hohlräumen hinter schrägen Wänden */
export const LICHTRAUM: [number, P2[]][] = [...RAUMNETZ.map(([, s, p]): [number, P2[]] => [s, p]), [0, FOYER], [1, KUECHE], [0, HINTEN]];
export function raumImErdgeschoss(x: number, z: number): string | null {
  for (const [n, s, p] of RAUMNETZ) { const a = x * s; let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && a < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; if (d) return n; }
  return null;
}

export function baueErdgeschoss(b: Bauer, haenge: Haenge) {
  const in_ = (n: string, f: () => void) => b.in(`innen-${n}`, 'innen', f);
  in_('halle', () => foyer(b, haenge));
  in_('verteiler', () => verteilerOst(b, haenge)); in_('speise', () => speisesaal(b, haenge)); in_('bibliothek', () => bibliothek(b, haenge));
  in_('mehrzweck', () => nachmittag(b, haenge));
  in_('verteilerw', () => verteilerWest(b, haenge)); in_('klassew', () => klasseWest(b, haenge)); in_('klassen', () => klasseNord(b, haenge));
  in_('gang', () => { for (const s of [-1, 1] as const) verteilerHinten(b, haenge, s); });
  for (const s of [-1, 1] as const) for (const nr of [5, 19]) vorTor(b, haenge, nr, s);
  terrasse(b);
}

/** Einlagen im Boden: Rauten in zwei Größen, verstreut wie auf den Fotos */
export function rauten(b: Bauer, y: number, saat: number, felder: [number, number, number, number][], dichte: number, farbe: number) {
  const r = pseudoZufall(saat), da: [number, number][] = [];
  for (const [ax, az, bx, bz] of felder) for (let i = 0, n = Math.round((bx - ax) * (bz - az) * dichte); i < n; i++) {
    const g = r() < 0.3 ? 0.3 : 0.5, x = ax + g / 2 + r() * (bx - ax - g), z = az + g / 2 + r() * (bz - az - g);
    if (da.some(([p, q]) => Math.hypot(p - x, q - z) < 1.15)) continue;
    da.push([x, z]); b.box(x, y - 0.0025, z, g, 0.005, g, farbe, { ...deko, drehung: r() * 0.9, stoff: 'lino' });
  }
}

/** Hellblauer Kunststoffsessel mit Bogenlehne, wie vor dem Buffet und im Speisesaal */
export function schale(b: Bauer, x: number, z: number, d: number, f = HELLBLAU) {
  merke('sitz', x, Y, z, 0.6, d, 0.47);
  const s = Math.sin(d), c = Math.cos(d), p = (dx: number, dy: number, dz: number) => [x + dx * c + dz * s, Y + dy, z - dx * s + dz * c], o: BauOpt = { ...deko, stoff: 'glatt' };
  const [sx, sy, sz] = p(0, 0.44, 0); b.box(sx, sy, sz, 0.42, 0.035, 0.42, f, { ...o, drehung: d, rund: 0.017 });
  for (const k of [-1, 1]) { b.stab(p(k * 0.17, 0.45, -0.17), p(k * 0.2, 0, -0.22), 0.04, f, o); b.stab(p(k * 0.17, 0.45, 0.17), p(k * 0.2, 0, 0.25), 0.04, f, o); b.stab(p(k * 0.18, 0.45, 0.18), p(k * 0.17, 0.68, 0.23), 0.045, f, o); }
  const [bx, by, bz] = p(0, 0.66, 0.232); b.form(new THREE.TorusGeometry(0.17, 0.028, 6, 14, Math.PI), new THREE.Matrix4().makeRotationY(d).setPosition(bx, by, bz), f, o);
  const [lx, ly, lz] = p(0, 0.72, 0.236); b.box(lx, ly, lz, 0.26, 0.07, 0.02, f, { ...o, drehung: d, rund: 0.009 });
}
/** Grauer Tisch mit Sesseln rundum; quer = Längsseite entlang z */
export function essplatz(b: Bauer, x: number, z: number, br: number, d = 0, sitze: number[][] = [[-0.38, 1], [0.38, 1], [-0.38, -1], [0.38, -1]]) {
  tisch(b, x, Y, z, br, 0.75, 0x74777b, 0x5f6c74, 0.74, false, d);
  for (const [q, k] of sitze) { const dx = q, dz = k * 0.62; schale(b, x + dx * Math.cos(d) + dz * Math.sin(d), z - dx * Math.sin(d) + dz * Math.cos(d), d + (k > 0 ? 0 : S)); }
}
/** Weiße kantige Säule, übereck gestellt */
function saeule(b: Bauer, x: number, z: number, d = Math.PI / 4, g = 0.42) { b.box(x, Y, z, g, RH, g, WAND, { stoff: 'putz', drehung: d }); b.box(x, Y, z, g + 0.03, 0.1, g + 0.03, LEISTE, { ...deko, drehung: d }); }
/** Halbrunde Fensterbank vor einem Durchblick */
function halbmond(b: Bauer, w: Flucht, r: number) {
  const [x, z] = w.p(w.l / 2, 0), g = new THREE.CylinderGeometry(r, r, 0.42, 26, 1, false, -Math.PI / 2, Math.PI), q = new THREE.Matrix4().makeRotationY(w.blick);
  b.form(g, q.clone().setPosition(x, Y + 0.21, z), 0x6d6a66, { ...deko, stoff: 'lino' }); b.form(new THREE.CylinderGeometry(r + 0.015, r + 0.015, 0.03, 26, 1, false, -Math.PI / 2, Math.PI), q.clone().setPosition(x, Y + 0.435, z), 0x7d7a75, { ...deko, stoff: 'lino' });
  const [kx, kz] = w.p(w.l / 2, r / 2); b.kollision(kx, Y + 0.21, kz, r * 1.7, 0.42, r, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.dreh), true);
  const [mx, mz] = w.p(w.l / 2, r * 0.62); merke('sitz', mx, Y, mz, 0.6, w.blick + S, 0.45);
}
const holzdecke = (b: Bauer, p: P2[]) => { decke(b, p, 0xa8937a); schienen(b, p); };

// ---------- Windfang, Foyer und Buffet ----------
function foyer(b: Bauer, haenge: Haenge) {
  const OCKER = 0xd2b78e, X = 3.1, zW = 6.6;
  boden(b, FOYER, OCKER); decke(b, FOYER, 0xc2ad8c); schienen(b, FOYER, 1.24);
  rauten(b, Y, 31, [[-11, 6.9, 11, 8.6]], 0.42, 0x3f658c);
  b.box(0, Y, 1.15, 5.7, 0.012, 1.5, 0x33373b, { ...deko, stoff: 'gewebe' }); // Schmutzfangmatte im Windfang
  // Windfang: außen und innen je drei Doppeltüren
  for (const k of [-1, 1]) { b.box((k * (TUER_BREITE / 2 + 0.03 + X + 0.2)) / 2, Y, 0.3, X + 0.2 - TUER_BREITE / 2 - 0.03, RH, 0.24, F.WEISS, { stoff: 'putz' }); mauer(new Flucht(b, [k * X, 0.2], [k * X, zW], [0, 3]), { sockel: F.SOCKEL }); }
  b.box(0, TUER_HOEHE - 0.45, 0.3, TUER_BREITE + 0.1, 0.2, 0.3, F.WEISS, deko);
  glastueren(b, new Flucht(b, [-X, 2.1], [X, 2.1], [0, 5]), 0, 2 * X, 3, { offen: [1] });
  // Straßenseitige Wand des Foyers: links der Lager, rechts Büro und Buffet
  const w = new Flucht(b, [-X, zW], [-A[0], A[1]], [0, 8]), o = new Flucht(b, [X, zW], A, [0, 8]), LX = 7.55, LB = 3.95; // Buffetfront: Beginn und Breite
  mauer(w, { sockel: F.SOCKEL }); mauer(o, { sockel: F.SOCKEL, loecher: [[LX + LB / 2 - X, 3.1, 2.42, 0.95]] });
  tuerZu(b, haenge, -4.35, Y, zW, 0, 0x9da2a5, 'Lager'); tuerZu(b, haenge, 5.95, Y, zW, 0, 0x9da2a5, 'Schul-|wart:in');
  buffet(b, haenge, LX, LB, zW);
  // Säulen und Bänke an der Kante zum Atrium, darüber der Betonträger
  b.box(0, Y + RH - 0.02, 8.85, 27.4, 0.42, 0.3, F.BETON, { ...deko, stoff: 'beton' }); b.kollision(0, Y + RH + 0.2, 8.85, 27.4, 0.42, 0.3);
  for (const s of [-1, 1]) {
    for (const x of [3, 7.3]) b.box(s * x, Y, 8.85, x < 4 ? 0.5 : 0.36, RH, 0.5, F.BETON, { stoff: 'beton', rund: 0.02 });
    truhe(b, s * 5.15, 8.85, 2.2); bank(b, s * 2.86, Y, 4.2, 0.4, 2.4); for (const z of [3.2, 4.2, 5.2]) b.box(s * 2.86, Y, z, 0.32, 0.42, 0.05, F.STAHL, deko);
    if (s < 0) pflanze(b, -11.05, Y, 7.15, 1.2);
  }
  truhe(b, 0.6, 8.85, 2.2);
  for (const x of [-8.8, -5.6, -1.6, 1.6, 5.6, 8.8]) quadrat(b, x, 7.7); for (const z of [1.1, 3.5, 5.4]) for (const x of [-1.5, 1.5]) quadrat(b, x, z);
  haenge(schild(['Willkommen', 'Welcome · Bienvenue · Dobrodošli · Hoş geldiniz'], 2.8, 0.9, '#17324a'), X - 0.02, Y + 2.1, 4.2, -W);
  haenge(schild(['Sekretariat · Direktion', '1. Stock ↑   Lehrer:innenzimmer 1. Stock ↑'], 2.8, 0.9, '#e0633c'), -X + 0.02, Y + 2.1, 4.2, W);
  haenge(plakat('perspektive'), -6.4, Y + 1.85, zW + 0.02); haenge(plakat('farbkreis'), -9.7, Y + 1.85, zW + 0.02);
  // Glastüren zu den beiden Verteilern
  for (const s of [-1, 1]) {
    const g = new Flucht(b, [s * A[0], A[1]], [s * B[0], B[1]], [0, 9]); glastueren(b, g, 0, g.l, 2, { offen: [0, 1], auf: 1 });
    const [x, z] = g.p(g.l / 2, 0.08); haenge(schild([s > 0 ? 'Bibliothek · Speisesaal' : 'R 15 bis R 18'], 1.9, 0.3, s > 0 ? '#2f9c95' : '#3f77b5'), x, Y + 2.85, z, g.blick);
  }
}
/** Sitzbank mit geschlossenem Korpus zwischen den Säulen */
function truhe(b: Bauer, x: number, z: number, l: number) { b.box(x, Y, z, l, 0.42, 0.5, 0xc9b48f, { moebel: true, stoff: 'lino', rund: 0.015 }); b.box(x, Y + 0.42, z, l + 0.04, 0.035, 0.54, F.ERLE, { ...deko, stoff: 'holz', rund: 0.01 }); for (const k of [-0.5, 0.5]) merke('sitz', x + k, Y, z + 0.05, 0.6, S, 0.46); }

function buffet(b: Bauer, haenge: Haenge, x0: number, br: number, z: number) {
  const m = x0 + br / 2, AN = 0x2e2f31, r = pseudoZufall(12), G: BauOpt = { ...deko, stoff: 'glatt' }, ME: BauOpt = { ...deko, stoff: 'metall' }, fx = 1.55, u = 0.95, ob = 2.42;
  // Dunkler Rahmen, etwas vor der Wand; darunter ein schmaler Lichtstreifen
  for (const k of [-1, 1]) b.box(m + k * (br / 4 + fx / 2), Y + 0.12, z + 0.05, br / 2 - fx, 3.2, 0.1, AN, G);
  b.box(m, Y + ob, z + 0.05, 2 * fx, 3.32 - ob, 0.1, AN, G); b.box(m, Y + 0.12, z + 0.05, 2 * fx, u - 0.12, 0.1, AN, G);
  for (const k of [-1, 1]) b.box(m + k * (fx - 0.01), Y + u, z - 0.1, 0.02, ob - u, 0.36, AN, G); b.box(m, Y + ob - 0.02, z - 0.1, 2 * fx, 0.02, 0.36, AN, G);
  b.box(m, Y + 0.03, z + 0.03, br - 0.2, 0.03, 0.03, 0xffd9a0, { ...deko, art: 'leucht' });
  haenge(schriftzug('Buffet', 1.5, 0.52, '#f4f3ee', ''), m + 0.35, Y + 2.86, z + 0.106);
  b.box(m, Y + u, z - 0.12, 2 * fx, 0.05, 0.62, 0xb9bdbf, { ...ME, rund: 0.012 });
  b.kollision(m, Y + (u + ob) / 2, z - 0.12, 2 * fx, ob - u, 0.2); // durchreichen ja, durchklettern nein
  merke('buffet', m - 0.9, Y, z + 0.35, 1.2); merke('kaffee', m + 0.95, Y, z + 0.35, 1.2);
  // Auf der Theke: Tablett mit Brezeln, Kassa, Kakaomaschine
  b.box(m - 0.9, Y + 1.0, z - 0.1, 0.9, 0.02, 0.44, 0xd8dcde, ME);
  for (let i = 0; i < 8; i++) b.form(new THREE.TorusGeometry(0.075, 0.035, 8, 14, 4.2), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(m - 1.23 + Math.floor(i / 2) * 0.22, Y + 1.05, z - 0.2 + (i % 2) * 0.2), 0xc98430, deko);
  b.box(m + 1.1, Y + 1, z - 0.22, 0.34, 0.42, 0.34, 0x2a2d31, { ...deko, rund: 0.03 }); b.zylinder(m + 0.8, Y + 1, z - 0.02, 0.04, 0.035, 0.09, 0xfafafa, { ...deko, seiten: 12 });
  b.box(m + 0.2, Y + 1, z - 0.2, 0.32, 0.1, 0.34, 0xdcdedd, { ...deko, rund: 0.02 }); b.box(m + 0.2, Y + 1.12, z - 0.3, 0.26, 0.18, 0.03, 0x24282c, { ...deko, kippX: -0.3 });
  // Küche dahinter: weiße Fliesen, Arbeitsflächen im U, Kochinsel mit Dunstabzug
  const FL = 0xf1f2ef, z0 = 0.42; boden(b, KUECHE, 0xb9b7b0); decke(b, KUECHE, F.DECKE, Y + RH, 'raster');
  mauer(new Flucht(b, [7.5, 0.3], [7.5, 6.4], [10, 3]), { farbe: FL, leiste: false });
  for (const [a, e] of [[[12, 0.1], T], [T, U], [U, V], [V, V2], [V2, [11.5, 6.55]]] as [P2, P2][]) mauer(new Flucht(b, a, e, [10, 3.3]), { t: 0.16, dicke: 0.06, farbe: FL, leiste: false });
  b.box(8.2, Y, 0.34, 1.6, RH, 0.2, FL, { stoff: 'glatt' }); const f = fensterwand(b, [11.85, 0], [8.9, 0], [10, 3], 1, { farbe: FL }); void f;
  for (let i = 1; i < 12; i++) b.box(7.507, Y + i * 0.3, 3.3, 0.004, 0.008, 5.8, 0xcfd2d0, deko); for (let i = 0; i < 20; i++) b.box(7.507, Y, 0.6 + i * 0.3, 0.004, RH, 0.008, 0xcfd2d0, deko);
  const theke = (x: number, zz: number, l: number, t: number) => { b.box(x, Y + 0.1, zz, l, 0.76, t, 0xe4e6e4, { ...moebel, stoff: 'glatt' }); b.box(x, Y + 0.86, zz, l + 0.02, 0.04, t + 0.02, 0xc3c8ca, ME); };
  theke(9.9, z0 + 0.32, 4.4, 0.62); theke(7.84, 3.4, 0.62, 5.2); theke(12.4, 3.2, 0.8, 2.6);
  b.box(12.4, Y + 2.35, 3.2, 1.0, 0.42, 2.0, 0xd5d9da, ME); b.box(12.4, Y + 2.77, 3.2, 0.4, 0.85, 0.4, 0xc9cecf, ME);
  for (let i = 0; i < 4; i++) b.zylinder(12.4 + (i % 2 ? 0.18 : -0.18), Y + 0.9, 2.7 + Math.floor(i / 2) * 0.45, 0.13, 0.13, 0.02, 0x2a2c2e, { ...deko, seiten: 22 }); b.zylinder(12.22, Y + 0.92, 2.7, 0.14, 0.13, 0.2, 0xaeb4b7, { ...ME, seiten: 24 });
  // Aufschnittmaschine, Körbe, Vorräte
  b.box(9.2, Y + 0.9, z0 + 0.34, 0.4, 0.12, 0.3, 0xd9dcdd, { ...ME, rund: 0.03 }); b.zylinder(9.24, Y + 1.12, z0 + 0.36, 0.13, 0.13, 0.02, 0xe8ebec, { ...ME, kippX: 1.57, seiten: 26 });
  for (let i = 0; i < 3; i++) { b.box(10.2 + i * 0.55, Y + 0.9, z0 + 0.36, 0.44, 0.12, 0.32, 0xb98a52, { ...deko, stoff: 'gewebe' }); for (let k = 0; k < 6; k++) b.kugel(10.06 + i * 0.55 + (k % 3) * 0.14, Y + 1.03, z0 + 0.29 + Math.floor(k / 3) * 0.14, 0.07, [0xc98a3c, 0xb8742c, 0xd8a45a][i], { ...deko, sy: 0.7 }); }
  for (let e = 0; e < 2; e++) { b.box(7.72, Y + 1.5 + e * 0.42, 3.4, 0.3, 0.025, 4.6, 0xc9cdcf, ME); for (let i = 0; i < 26; i++) { const q = 1.25 + i * 0.165, c = [0xd9443a, 0x3f8f6a, 0xf0b63a, 0x3f77b5, 0xf4efe2, 0x8a4a2a][Math.floor(r() * 6)]; if (r() < 0.55) b.zylinder(7.72, Y + 1.525 + e * 0.42, q, 0.034, 0.038, 0.24, c, { ...deko, seiten: 10 }); else b.box(7.72, Y + 1.525 + e * 0.42, q, 0.12, 0.13 + r() * 0.1, 0.11, c, deko); } }
  b.box(7.9, Y, 0.95, 0.72, 2.0, 0.7, 0xd9dcdc, { ...moebel, stoff: 'metall' }); b.box(8.27, Y + 0.9, 0.7, 0.03, 0.5, 0.03, F.STAHL, deko);
  for (const zz of [1.9, 4.6]) quadrat(b, 10, zz);
}

// ---------- Verteiler Ost ----------
function sitzinsel(b: Bauer, x: number, z: number) {
  for (const [r, y, h, dx, dz] of [[1.42, 0, 0.42, 0, 0], [0.78, 0.42, 0.42, 0.22, -0.14]]) { b.zylinder(x + dx, Y + y + 0.05, z + dz, r, r, h - 0.05, 0x65625e, { ...deko, seiten: 56, stoff: 'lino' }); b.zylinder(x + dx, Y + y, z + dz, r - 0.05, r - 0.05, 0.05, 0x1f1f20, { ...deko, seiten: 40 }); b.zylinder(x + dx, Y + y + h, z + dz, r + 0.012, r + 0.012, 0.03, 0x75726d, { ...deko, seiten: 56, stoff: 'lino' }); b.kollisionRund(x + dx, Y + y, z + dz, r, h + 0.03); }
  for (const a of [0.6, 1.9, 3.5, 4.9]) merke('sitz', x + Math.sin(a) * 1.15, Y, z + Math.cos(a) * 1.15, 0.6, a + S, 0.46);
}
function verteilerOst(b: Bauer, haenge: Haenge) {
  const mitte: P2 = [18.1, 3.4], w = (a: P2, e: P2, o = {}) => { const f = new Flucht(b, a, e, mitte); mauer(f, { farbe: WAND, ...o }); return f; };
  boden(b, VERTEILER, GRAU); holzdecke(b, VERTEILER);
  w(B, C); const bild = w(C, D); { const [x, z] = bild.p(bild.l / 2, 0.02); haenge(plakat('jahresringe'), x, Y + 1.75, z, bild.blick); }
  w(D, E, { loecher: [[1.1, 1.25, 2.25]] }); tuerblatt(b, 18.6, Y, E[1] + 0.2, -W + 0.25, 1.1, 0x9da2a5);
  haenge(nummernschild('14|NACHMITTAG'), 16.99, Y + 1.62, D[1] - 0.02, S);
  const nische = w(E, [21.7, 9.55]); fensterwand(b, [24.5, 7.3], [21.8, 10], mitte, 2, { u: 1.85, farbe: WAND });
  w([24.4, 7.1], H); const zurBib = w(H, I, { loecher: [[H[0] - I[0] - 0.35, 1.6, 2.5]] }); void zurBib;
  // Sitzfenster zur Bibliothek
  const durch = w(I, J, { loecher: [[0.9, 1.3, 2.5, 0.44]] }); durch.box(0.9, Y + 0.44, -0.12, 1.3, 2.06, 0.02, 0xdfeef0, { ...deko, art: 'glas' }); durch.sperre(0.25, 1.55, Y + 0.44, Y + 2.5, -0.12, 0.1); halbmond(b, durch, 0.62);
  const tuerB = w(J, K, { loecher: [[0.84, 1.15, 2.25]] }); { const [x, z] = tuerB.p(0.27, -0.2); tuerblatt(b, x, Y, z, tuerB.dreh + (tuerB.nz > 0 ? 1.4 : -1.4), 1.05, 0x9da2a5); }
  for (const p of [I, J]) saeule(b, p[0], p[1], Math.PI / 4, 0.36);
  w(K, [24.4, 0]);
  // Stiege „Buffet“ hinter Glas
  const st = w([21.75, -0.35], N, { loecher: [[1.03, 1.65, 2.6, 0.9]] }); st.box(1.03, Y + 0.9, -0.12, 1.65, 1.7, 0.02, 0xdfeef0, { ...deko, art: 'glas' }); st.sperre(0.2, 1.86, Y + 0.9, Y + 2.6, -0.12, 0.1);
  const ende = w(N, P); halbmond(b, ende, 0.75);
  const lang = new Flucht(b, M, P, [21, 0]); mauer(lang, { farbe: WAND });
  for (let i = 0; i < 9; i++) { lang.box(1.15 + i * 0.27, Y, 0.98, 0.27, 0.17 * (i + 1), 1.9, 0x8f8c86, { ...deko, stoff: 'beton' }); lang.box(1.03 + i * 0.27, Y + 0.17 * (i + 1) - 0.015, 0.98, 0.04, 0.02, 1.9, 0x4c4a48, deko); }
  for (const t of [0.12, 1.84]) { const [ax, az] = lang.p(1, t), [ex, ez] = lang.p(3.3, t); b.stab([ax, Y + 1.05, az], [ex, Y + 2.5, ez], 0.05, 0x2b2d30, { ...deko, stoff: 'metall' }); for (let i = 0; i < 6; i++) { const [x, z] = lang.p(1.05 + i * 0.42, t); b.stab([x, Y + i * 0.26, z], [x, Y + 1.08 + i * 0.265, z], 0.025, 0x2b2d30, deko); } }
  { // Gittertür: Diese Stiege gehört den Lehrkräften und dem Sekretariat
    for (const yy of [0.12, 1.02]) lang.box(0.94, Y + yy, 0.98, 0.04, 0.04, 1.8, F.STAHL, deko); for (let i = 0; i < 13; i++) lang.box(0.94, Y + 0.12, 0.12 + i * 0.143, 0.02, 0.92, 0.02, F.STAHL, deko);
    lang.sperre(0.85, 1.05, Y, Y + 3.2, 0.98, 1.9); const [x, z] = lang.p(0.9, 0.98); haenge(schild(['Stiege Buffet', 'Lehrkräfte und Sekretariat'], 0.9, 0.3, '#5a6268'), x, Y + 0.78, z, Math.atan2(-lang.tx, -lang.tz));
  }
  // Speisesaal: zwei Durchgänge mit Säule dazwischen
  const zumSaal = w(P, Q, { loecher: [[0.86, 1.3, 2.5], [2.4, 1.3, 2.5]] }); { const [x, z] = zumSaal.p(1.63, -0.12); saeule(b, x, z, zumSaal.dreh, 0.36); }
  w(Q, [14.7, -2.65]); fensterwand(b, [11.85, 0], [14.6, -2.72], mitte, 1, { farbe: WAND, heiz: true }); w([12, -0.1], T);
  w(T, U); { const t = new Flucht(b, T, U, mitte), [x, z] = t.p(t.l / 2, 0); tuerZu(b, haenge, x, Y, z, t.blick, 0x9da2a5, ''); }
  const ku = w(U, V); halbmond(b, ku, 0.55); w(V, V2); const letzte = w(V2, A);
  for (const p of [U, V]) saeule(b, p[0], p[1], Math.PI / 4, 0.36);
  saeule(b, 14.7, 0.1);
  { const [x, z] = letzte.p(letzte.l / 2, 0.02); haenge(plakat('haiku'), x, Y + 1.75, z, letzte.blick); }
  sitzinsel(b, 18.1, 3.5);
  // Leseplatz in der Fensternische
  for (const s of [0.9, 2.3]) { const [x, z] = nische.p(s, 0.28); b.box(x, Y, z, 1.25, 1.1, 0.42, 0xdedcd5, { ...moebel, drehung: nische.dreh, stoff: 'glatt' }); b.box(x, Y + 1.1, z, 1.28, 0.03, 0.45, 0x8d8a85, { ...deko, drehung: nische.dreh }); }
  essplatz(b, 21.55, 7.05, 0.8, Math.PI / 4, [[0, 1], [0, -1]]);
  essplatz(b, 13.95, -0.85, 0.75, Math.PI / 4, [[0, -1]]);
  for (const [x, z] of [[15.9, 1.3], [18.2, 0.9], [20.3, 3.4], [18.1, 5.8], [15.7, 5.2], [22, 7.3], [13.6, 7]]) scheibe(b, x, z);
  for (const [x, z] of [[17, 3.2], [19.3, 2.2], [19.4, 5]]) { b.zylinder(x, Y + RH - 0.012, z, 0.13, 0.13, 0.014, 0xd9dbdb, { ...deko, seiten: 20 }); b.zylinder(x, Y + RH - 0.016, z, 0.09, 0.09, 0.006, 0xfff6e4, { ...deko, art: 'leucht', seiten: 16 }); }
  tor(b, haenge, 5, 1);
  { const h = new Flucht(b, H, I, mitte), [x, z] = h.p(h.l / 2, 0.02); haenge(schild(['Bibliothek'], 1.3, 0.28, '#2f9c95'), x, Y + 2.85, z, h.blick); const q = zumSaal.p(1.63, 0.29); haenge(schild(['Speisesaal'], 1.4, 0.28, '#c98a10'), q[0], Y + 2.85, q[1], zumSaal.blick); }
}

// ---------- Speisesaal ----------
function speisesaal(b: Bauer, haenge: Haenge) {
  const m: P2 = [18.2, -6], BO = 0x8a93a0, GI = -11.78;
  boden(b, SPEISE, BO); holzdecke(b, SPEISE);
  fensterwand(b, [14.6, -2.72], [14.6, -12.2], m, 4, { u: 1.85, farbe: WAND }); fensterwand(b, [14.6, -12.2], [21.8, -12.2], m, 0, { farbe: WAND }); fensterwand(b, [21.8, -12.2], [21.8, -2.72], m, 3, { farbe: WAND, heiz: true });
  // Bank entlang der Westwand mit kleinen Tischen
  const bx = 15.28; b.box(bx, Y, -7.3, 0.5, 0.42, 8.7, 0x6d6a66, { ...moebel, stoff: 'lino' }); b.box(bx, Y + 0.42, -7.3, 0.52, 0.05, 8.72, 0x3f658c, { ...deko, stoff: 'gewebe', rund: 0.02 }); b.box(bx - 0.21, Y + 0.47, -7.3, 0.08, 0.42, 8.7, 0x3f658c, { ...deko, stoff: 'gewebe', rund: 0.03 });
  b.box(18, Y, GI + 0.24, 5, 0.42, 0.46, 0x6d6a66, { ...moebel, stoff: 'lino' }); b.box(18, Y + 0.42, GI + 0.24, 5.02, 0.05, 0.48, 0x3f658c, { ...deko, stoff: 'gewebe', rund: 0.02 });
  for (let i = 0; i < 5; i++) { const z = -10.6 + i * 1.62; tisch(b, 15.98, Y, z, 0.7, 1.15, 0x74777b, 0x5f6c74); for (const k of [-0.28, 0.28]) { schale(b, 16.62, z + k, W); } merke('sitz', bx + 0.05, Y, z, 0.6, -W, 0.47); }
  // zwei Reihen Vierertische
  for (const [x, n] of [[18.35, 5], [20.15, 4]] as const) for (let i = 0; i < n; i++) essplatz(b, x, -10.45 + i * 1.92, 1.25, 0, i ? undefined : [[-0.32, 1], [0.32, 1]]);
  for (const [x, z] of [[18.1, -8.6], [20.4, -4.65], [18.6, -2.8]]) { b.box(x, Y + 0.745, z + 0.02, 0.42, 0.015, 0.3, 0xb7694a, { ...deko, rund: 0.007 }); b.zylinder(x - 0.06, Y + 0.76, z, 0.11, 0.08, 0.02, 0xf4f3ee, { ...deko, seiten: 22 }); b.kugel(x + 0.13, Y + 0.795, z + 0.05, 0.036, 0xb8402f, deko); b.zylinder(x + 0.12, Y + 0.76, z - 0.07, 0.034, 0.03, 0.1, 0xcfe4ea, { ...deko, seiten: 12 }); }
  // Tablettwagen
  for (const [dx, dz] of [[-0.25, -0.3], [0.25, -0.3], [-0.25, 0.3], [0.25, 0.3]]) b.stab([20.85 + dx, Y, -3.9 + dz], [20.85 + dx, Y + 1.45, -3.9 + dz], 0.035, F.ALU, deko); for (let i = 0; i < 6; i++) b.box(20.85, Y + 0.25 + i * 0.21, -3.9, 0.5, 0.02, 0.6, i % 2 ? 0xb7694a : 0xc9cdcf, deko); b.kollision(20.85, Y + 0.7, -3.9, 0.55, 1.4, 0.65, undefined, true);
  for (const x of [16.6, 19.6]) for (const z of [-10.4, -7.6, -4.6]) scheibe(b, x, z);
  (['gruss', 'wien', 'kinderrechte'] as Plakat[]).forEach((n, i) => haenge(plakat(n), 16.4 + i * 1.8, Y + 1.9, GI + 0.02));
  uhr(b, 18.2, Y + 3.05, GI + 0.05, 0, 0.22); pflanze(b, 21, Y, -11.3, 1.2);
}

// ---------- Bibliothek ----------
function bibliothek(b: Bauer, haenge: Haenge) {
  const m: P2 = [28, 3.6], r = pseudoZufall(9), WX = 33.58, NZ = 0.42, SZ = 6.88;
  boden(b, BIBLIOTHEK, 0xb98a55, 'parkett'); holzdecke(b, BIBLIOTHEK);
  fensterwand(b, [24.5, 0], [34, 0], m, 3, { farbe: WAND }); fensterwand(b, [34, 7.3], [24.5, 7.3], m, 3, { farbe: WAND, heiz: true }); fensterwand(b, [34, 0], [34, 7.3], m, 0, { farbe: WAND });
  // Fünf freistehende Metallregale hintereinander (auf dem Foto aus dem Umbau noch leer), Wandregal am Giebel
  for (let i = 0; i < 5; i++) stahlregal(b, 25.9 + i * 1.42 + (i > 1 ? 0.2 : 0), 4.75, 2.1, i, r);
  regal(b, WX - 0.17, Y, 3.7, 2.8, 'z', false, 2.2, r);
  // Ausleihe beim Eingang: weißes Pult, abgeschrägt
  b.box(25.35, Y, 1.75, 2.5, 1.0, 0.6, 0xe9e8e3, { ...moebel, stoff: 'glatt' }); b.box(25.35, Y + 1.0, 1.75, 2.62, 0.04, 0.72, F.ERLE, { ...deko, stoff: 'holz' }); b.box(24.05, Y, 1.45, 0.9, 1.0, 0.55, 0xe9e8e3, { ...moebel, drehung: Math.PI / 4, stoff: 'glatt' }); b.box(24.05, Y + 1.0, 1.45, 0.98, 0.04, 0.66, F.ERLE, { ...deko, drehung: Math.PI / 4, stoff: 'holz' });
  computer(b, 25.1, Y + 1.04, 1.7, 0); stuhl(b, 25.1, Y, 1.05, S, 0x2f69a8, F.ALU);
  merke('buecherstapel', 32.2, Y, 3.9, 1.1); merke('leselampe', 24.2, Y, 1.6, 1.4);
  for (let i = 0; i < 4; i++) b.box(32.2, Y + 0.555 + i * 0.03, 3.9, 0.24, 0.028, 0.17, [0xa8372f, 0x2f5f96, 0xd9a432, 0x2f7a58][i], { ...deko, drehung: i * 0.4 });
  b.zylinder(32.2, Y + 0.52, 3.9, 0.3, 0.3, 0.035, F.ERLE, { ...deko, seiten: 30, stoff: 'holz' }); b.zylinder(32.2, Y, 3.9, 0.035, 0.035, 0.52, F.ALU, deko); b.zylinder(32.2, Y, 3.9, 0.2, 0.22, 0.03, F.ALU, { ...deko, seiten: 24 }); b.kollisionRund(32.2, Y, 3.9, 0.3, 0.55);
  b.zylinder(24.15, Y + 1.04, 1.5, 0.09, 0.1, 0.02, 0x1f6b4a, deko); b.stab([24.15, Y + 1.04, 1.5], [24.15, Y + 1.4, 1.5], 0.02, 0xc9a24a, deko); b.box(24.15, Y + 1.38, 1.5, 0.3, 0.09, 0.14, 0x1f7a52, { ...deko, rund: 0.04 });
  // Leseecke im Nordosten, Arbeitstische am Fenster
  b.box(31.9, Y + 0.004, 1.75, 2.6, 0.012, 2, 0x7a3f36, { ...deko, stoff: 'gewebe' });
  for (const [x, z, f] of [[32.9, 1.1, 0xd96a3a], [32.8, 2.3, 0x3f6f9f]]) { b.kugel(x, Y + 0.28, z, 0.46, f, { ...deko, sy: 0.66, fein: 3, stoff: 'gewebe' }); b.kugel(x + 0.06, Y + 0.5, z + 0.06, 0.28, f, { ...deko, sy: 0.7, fein: 3, stoff: 'gewebe' }); b.kollision(x, Y + 0.3, z, 0.75, 0.6, 0.75, undefined, true); merke('sitzsack', x, Y, z, 0.5); }
  sofa(b, 29.6, Y, 0.95, S, 2, 0x6d7a80);
  haenge(schild(['Lesen · Schmökern · Nachschlagen', 'Lernen · Arbeiten'], 3.2, 0.56, '#3f9d95'), WX - 0.02, Y + 2.9, 3.7, -W);
  haenge(plakat('buch'), WX - 0.02, Y + 1.75, 1.4, -W); haenge(plakat('quelle'), WX - 0.02, Y + 1.75, 6.1, -W);
  pflanze(b, 33.1, Y, 6.35, 1.3); void NZ; void SZ;
  for (const x of [25.4, 28.4, 31.6]) for (const z of [2.4, 5.2]) scheibe(b, x, z, 0.38);
}
/** Doppelseitiges Regal aus hellem Metall */
function stahlregal(b: Bauer, x: number, z: number, l: number, nr: number, r: () => number) {
  const h = 1.95, t = 0.56, ME: BauOpt = { ...deko, stoff: 'metall' }, HE = 0xd3d3cf, buch = [0x7d3f38, 0x3f5873, 0xb39a5e, 0x47624f, 0x574a63, 0xcfc6b0, 0x2f363f, 0xa0683f, 0x4b6b69, 0xd8d0bd];
  merke('regal', x, Y, z - 0.5, 1.2); merke('regal', x, Y, z + 0.5, 1.2);
  for (const k of [-1, 0, 1]) b.box(x, Y, z + (k * (l - 0.03)) / 2, k ? t : t - 0.1, h, 0.03, k ? 0xe4e3df : HE, ME);
  b.box(x, Y + h, z, t, 0.025, l, 0xe4e3df, ME); b.kollision(x, Y + h / 2, z, t, h, l, undefined, true);
  for (let e = 0; e < 5; e++) {
    const y = Y + 0.08 + e * 0.37; b.box(x, y, z, t - 0.02, 0.022, l - 0.06, HE, ME); b.box(x, y + 0.02, z, 0.02, 0.09, l - 0.06, HE, ME);
    for (const s of [-1, 1]) for (let p = -l / 2 + 0.06; p < l / 2 - 0.1;) {
      if (r() < 0.16) { p += 0.12 + r() * 0.3; continue; }
      const c = buch[Math.floor(r() * buch.length)], reihe = r() < 0.16, n = reihe ? 5 : 1 + Math.floor(r() * 2), h0 = 0.19 + r() * 0.085, b0 = 0.015 + r() * 0.026; let br = b0;
      for (let k = 0; k < n && p < l / 2 - 0.09; k++, p += br) { // einzelne Bände, jeder anders, dazwischen selten eine gleiche Reihe
        br = reihe ? b0 : b0 * (0.72 + r() * 0.56); const h1 = reihe ? h0 : h0 + (r() - 0.5) * 0.04, tt = 0.165 + r() * 0.035, f = new THREE.Color(c).multiplyScalar(reihe ? 0.95 + r() * 0.1 : 0.72 + r() * 0.5).getHex(), a1 = r(), a2 = r();
        if (Math.abs(p + br / 2) > 0.04) { b.box(x + s * 0.14, y + 0.022, z + p + br / 2, tt, h1, br - 0.002, f); buchruecken(b, x, y + 0.022, z + p + br / 2, false, s, s * 0.14, tt, br, h1, a1, a2); }
      }
      if (r() < 0.28 && p < l / 2 - 0.22 && Math.abs(p + 0.06) > 0.1) { b.box(x + s * 0.14, y + 0.02, z + p + 0.045, 0.17, 0.21, 0.022, c, { ...deko, kippX: -0.28 }); p += 0.11; }
    }
  }
  b.box(x, Y + 1.62, z + l / 2 + 0.004, 0.2, 0.14, 0.008, [0x2f9c95, 0xc9502f, 0x3f77b5, 0xd9a432, 0x6a9a4a][nr], deko);
}

// ---------- Nachmittagsbetreuung und Mehrzweckraum ----------
function nachmittag(b: Bauer, haenge: Haenge) {
  const [XI, XA] = RAUM_X, z0 = 10, z1 = 19.375, LACHS = 0xd9a48c, GRUEN = 0x7f9a78, r = pseudoZufall(55);
  boden(b, VORRAUM, GRUEN); decke(b, VORRAUM, F.DECKE, Y + RH, 'raster'); scheibe(b, 18, 8.4);
  const v: P2 = [18, 9]; mauer(new Flucht(b, D, [14.05, 9.45], v), { t: 0.02, dicke: 0.03 }); mauer(new Flucht(b, E, [21.4, 9.25], v), { t: 0.02, dicke: 0.03 }); b.box(14.1, Y, 9.65, 0.2, RH, 0.5, F.WEISS, { stoff: 'putz' }); b.box(21.45, Y, 9.65, 0.3, RH, 0.7, F.WEISS, { stoff: 'putz' });
  raum(b, XI, XA, z0, z1, { boden: GRUEN, farben: [0xf6f0df, LACHS, 0xf6f0df, 0xf6f0df], seite: 1, tueren: [16], vorhang: 0x6f8fae, nord: [[17.6, 5, 3]] });
  // Wandblock mit eingebauten Kästen (im Plan der dunkle Block an der Gangwand)
  b.box(XI + 0.55, Y, 12.75, 1.0, RH - 0.02, 2.5, 0x4a4c50, { stoff: 'glatt' }); for (let i = 0; i < 4; i++) { b.box(XI + 1.06, Y + 0.1, 11.82 + i * 0.62, 0.02, 2.2, 0.6, [0xe9e4d8, 0xdcc890][i % 2], deko); b.box(XI + 1.08, Y + 1.1, 12.05 + i * 0.62, 0.02, 0.14, 0.02, F.ALU, deko); }
  // Sesselkreis aus roten Würfeln um den gestreiften Teppich
  const cx = 18.4, cz = 15.3, ROT = 0xb23a34; for (let i = 0; i < 7; i++) b.box(cx, Y + 0.004, cz - 1.05 + i * 0.35, 2.7, 0.012, 0.35, [0xd9c9a4, 0xa8483c, 0x4a7a8a, 0xd9a432][i % 4], { ...deko, stoff: 'gewebe' });
  const wuerfel = (x: number, z: number, d: number, f = ROT, blick = d) => { b.box(x, Y, z, 0.42, 0.42, 0.42, f, { ...moebel, drehung: d, rund: 0.03, stoff: 'gewebe' }); merke('sitz', x, Y, z, 0.6, blick, 0.45); };
  for (let i = 0; i < 9; i++) { const a = -0.5 + i * 0.5; wuerfel(cx + Math.cos(a) * 1.75, cz + Math.sin(a) * 1.75, W - a, i % 4 === 2 ? 0xd9a432 : ROT, W - a); }
  for (const [x, z] of [[17.6, 11.1], [18.02, 11.1], [17.6, 11.52], [19.6, 11.3]]) wuerfel(x, z, 0, x > 19 ? 0x3f658c : ROT);
  // Bücherbord, gelber Tisch, Schaukelstuhl, Sofa
  regal(b, 16.4, Y, z1 - 0.18, 2.6, 'x', false, 1.5, r); tisch(b, 20.1, Y, 12.7, 0.8, 1.5, 0xe0b63a, F.ALU, 0.62); for (const k of [-0.4, 0.4]) stuhl(b, 19.45, Y, 12.7 + k, -W, 0x4a7a8a, F.ALU);
  for (let i = 0; i < 5; i++) b.box(20 + (i % 2) * 0.2, Y + 0.63, 12.2 + i * 0.22, 0.12, 0.05 + (i % 3) * 0.03, 0.08, [0xc9502f, 0x3f77b5, 0x4a8a5a][i % 3], deko);
  sofa(b, 19.2, Y, z1 - 0.5, 0, 2, 0x7a8f5a);
  { const x = 20.45, z = 17.6; for (const k of [-0.24, 0.24]) { b.form(new THREE.TorusGeometry(0.9, 0.022, 6, 14, 1.1), new THREE.Matrix4().makeRotationZ(-S / 2 - 0.55).premultiply(new THREE.Matrix4().makeRotationY(W)).setPosition(x + k, Y + 0.92, z), F.ERLE, deko); b.stab([x + k, Y + 0.08, z - 0.2], [x + k, Y + 0.62, z - 0.22], 0.035, F.ERLE, deko); b.stab([x + k, Y + 0.08, z + 0.24], [x + k, Y + 1.15, z + 0.4], 0.035, F.ERLE, deko); b.stab([x + k, Y + 0.62, z - 0.24], [x + k, Y + 0.64, z + 0.32], 0.035, F.ERLE, deko); } b.box(x, Y + 0.4, z, 0.46, 0.03, 0.46, F.ERLE, { ...deko, stoff: 'holz' }); for (let i = 0; i < 5; i++) b.box(x, Y + 0.55 + i * 0.12, z + 0.3 + i * 0.018, 0.46, 0.05, 0.02, F.ERLE, { ...deko, stoff: 'holz' }); b.kollision(x, Y + 0.4, z, 0.55, 0.8, 0.7, undefined, true); }
  haenge(plakat('linie'), 20.6, Y + 1.8, z1 - 0.02, S); uhr(b, 17.9, Y + 2.9, z1 - 0.05, S, 0.2); pflanze(b, 20.6, Y, 10.5, 1.1);
}

// ---------- Verteiler West und zwei Klassen ----------
function verteilerWest(b: Bauer, haenge: Haenge) {
  const mitte: P2 = [-18.1, 3.4], sp = (p: P2): P2 => [-p[0], p[1]], w = (a: P2, e: P2, o = {}) => { const f = new Flucht(b, sp(a), sp(e), mitte); mauer(f, { farbe: WAND, sockel: F.SOCKEL, ...o }); return f; };
  boden(b, spiegle(VERTEILERW, -1), GRAU); holzdecke(b, spiegle(VERTEILERW, -1));
  const zu = (f: Flucht, text: string) => { const [x, z] = f.p(f.l / 2, 0); tuerZu(b, haenge, x, Y, z, f.blick, F.GELB, text); };
  w(B, C); const sued = w(C, WA); zu(w(WA, WB), '18|SAMMLUNG'); const k1 = w(WB, WC); w(WC, WD, { loecher: [[0.75, 1.1, 2.25]] }); const k2 = w(WD, [24.4, 0]);
  const k3 = w([21.75, -2.65], WE); w(WE, WF, { loecher: [[0.85, 1.1, 2.25]] }); const k4 = w(WF, WG); zu(w(WG, WH), 'Schul-|ärztin'); const k5 = w(WH, A);
  tuerblatt(b, -(WD[0] + 0.26), Y, 2.82, -W + 1.75, 1.02); tuerblatt(b, -18.5, Y, -0.62, 1.75, 1.02);
  haenge(nummernschild('16|1B'), -WD[0] + 0.02, Y + 1.62, 3.98 + 0.03, W); haenge(nummernschild('15|1A'), -17.28, Y + 1.62, WE[1] + 0.02);
  const auf = (f: Flucht, n: Plakat, s = f.l / 2) => { const [x, z] = f.p(s, 0.03); haenge(plakat(n), x, Y + 1.85, z, f.blick); };
  auf(sued, 'planeten'); auf(k1, 'magnet', 1.2); auf(k1, 'wurf', 2.6); auf(k4, 'licht', 1.3); auf(k4, 'spiegel', 2.6); auf(k5, 'wien'); void k2; void k3;
  // Garderobe an der langen Schräge
  { const g = k3; const [hx, hz] = g.p(1.9, 0); garderobe(b, hx, Y, hz, g.blick, { saat: 8, l: 2.8, voll: 0.68, rost: false }); const [x, z] = g.p(1.9, 0.24); b.box(x, Y + 0.4, z, 2.6, 0.04, 0.34, F.ERLE, { ...deko, drehung: g.dreh, stoff: 'holz' }); for (const q of [-1.1, 0, 1.1]) g.box(1.9 + q, Y, 0.24, 0.04, 0.4, 0.3, F.STAHL, deko); b.kollision(x, Y + 0.3, z, 2.6, 0.6, 0.4, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), g.dreh), true); }
  for (const [x, z] of [[15.6, 5.8], [17.4, 3.2], [19.4, 1.2], [21.6, -0.8], [19.2, 4.8], [13.6, 7.2]]) scheibe(b, -x, z);
  pflanze(b, -20.6, Y, 4.6, 1.2);
  tor(b, haenge, 5, -1);
}
function klasseWest(b: Bauer, haenge: Haenge) {
  const m: P2 = [-28, 3.6], GX = -33.58, WF2 = 0xe9e2c6;
  boden(b, spiegle(KLASSEW, -1), 0x8d9499); decke(b, spiegle(KLASSEW, -1), F.DECKE, Y + RH, 'raster');
  fensterwand(b, [-24.5, 0], [-34, 0], m, 3, { farbe: WF2, heiz: true }); fensterwand(b, [-34, 7.3], [-24.5, 7.3], m, 3, { farbe: WF2 }); fensterwand(b, [-34, 0], [-34, 7.3], m, 0, { farbe: WF2 });
  mauer(new Flucht(b, [-24.4, 0.1], [-21.9, 2.6], m), { t: 0.02, dicke: 0.03, farbe: WF2 }); mauer(new Flucht(b, [-21.95, 4], [-24.6, 6.7], m), { t: 0.02, dicke: 0.24, farbe: WF2 }); b.box(-21.95, Y, 2.55, 0.1, RH, 0.2, WF2, { stoff: 'putz' });
  tafel(b, haenge, GX, Y, 3.65, W, 3.4, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.14}px ${SCHRIFT}`; g.fillText('Unser Haus von oben', w * 0.05, h * 0.2); g.strokeStyle = '#ffe08a'; g.lineWidth = 4; const X = w * 0.3, Z = h * 0.6, k = h * 0.011; g.beginPath(); [[11.85, 0], [14.6, -2.7], [14.6, -12.2], [21.8, -12.2], [21.8, -2.7], [24.5, 0], [34, 0], [34, 7.3], [24.5, 7.3], [21.8, 10], [21.8, 34], [24.5, 36.6], [34, 36.6], [34, 43.9], [24.5, 43.9], [21.8, 46.6]].forEach(([x, z], i) => { const p = X + x * k * 0.9, q = Z + (z - 22) * k * 0.9; if (i) g.lineTo(p, q); else g.moveTo(p, q); }); g.stroke(); g.fillStyle = '#ffe08a'; g.font = `500 ${h * 0.1}px ${SCHRIFT}`; g.fillText('Maßstab 1 : 200', w * 0.6, h * 0.5); g.fillText('1 cm = 2 m', w * 0.6, h * 0.66); });
  tisch(b, -32.1, Y, 1.7, 0.7, 1.4, 0xf4f3ee, 0x3d4247); stuhl(b, -32.8, Y, 1.7, -W, F.SCHWARZ, F.ALU); computer(b, -32.1, Y + 0.74, 1.5, -W);
  for (let i = 0; i < 4; i++) for (const [k, z] of [1.45, 3.65, 5.85].entries()) {
    const x = -30.4 + i * 1.55; tisch(b, x, Y, z, 1.3, 0.55, F.BUCHE, 0xb8443a, 0.74, false, W);
    for (const q of [-0.33, 0.33]) { const n = (i * 5 + k * 3 + (q > 0 ? 1 : 0)) % 7; stuhl(b, x + 0.52 + [0, 0.05, 0.13, 0.02, 0.09, 0.2, 0.03][n], Y, z + q, W + [-0.1, 0.07, -0.3, 0.05, 0.14, 0.42, -0.07][n], F.BUCHE, 0xb8443a); if (n < 5) kram(b, x, Y + 0.745, z + q, n + 4); if (n === 2) rucksack(b, x + 0.12, Y, z + Math.sign(q) * 0.72, q > 0 ? S : 0.1, TASCHEN[(i * 2 + k) % 6]); }
  }
  stapel(b, -32.1, Y + 0.745, 2.15, 10, 6, true); papierkorb(b, -33.3, Y, 2.85, 0x3d444b, 10); for (const [x, i] of [[-31.9, 1], [-27.2, 5], [-26.8, 2]]) topfpflanze(b, x, Y + 0.925, 7.1, i, 1);
  haenge(plakat('pythagoras'), GX + 0.02, Y + 1.8, 0.95, W); haenge(plakat('zelle'), GX + 0.02, Y + 1.8, 6.4, W);
  for (const x of [-31.5, -28.6, -25.7]) for (const z of [2.2, 5.1]) scheibe(b, x, z, 0.36);
}
function klasseNord(b: Bauer, haenge: Haenge) {
  const m: P2 = [-18.2, -6], GZ = -11.78, TU = 0xb9cfc9;
  boden(b, spiegle(KLASSEN, -1), 0x8d9499); decke(b, spiegle(KLASSEN, -1), F.DECKE, Y + RH, 'raster');
  fensterwand(b, [-14.6, -2.72], [-14.6, -12.2], m, 4, { u: 1.85, farbe: TU }); fensterwand(b, [-14.6, -12.2], [-21.8, -12.2], m, 0, { farbe: TU }); fensterwand(b, [-21.8, -12.2], [-21.8, -2.72], m, 3, { farbe: TU, heiz: true });
  mauer(new Flucht(b, [-14.7, -2.65], [-17, -0.55], m), { t: 0.02, dicke: 0.2, farbe: TU }); mauer(new Flucht(b, [-18.85, -0.6], [-21.7, -2.8], m), { t: 0.03, dicke: 0.03, farbe: TU }); b.box(-18.9, Y, -0.65, 0.3, RH, 0.1, TU, { stoff: 'putz' });
  tafel(b, haenge, -18.2, Y, GZ, 0, 3.4, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.14}px ${SCHRIFT}`; g.fillText('Heute', w * 0.05, h * 0.2); g.font = `500 ${h * 0.12}px ${SCHRIFT}`; ['1. Deutsch: Leseprobe', '2. Mathe: Brüche kürzen', '3. Turnen nicht vergessen!'].forEach((q, i) => g.fillText(q, w * 0.05, h * (0.42 + i * 0.18))); });
  tisch(b, -16.2, Y, -10.4, 1.4, 0.7, 0xf4f3ee, 0x3d4247); stuhl(b, -16.2, Y, -11.1, S, F.SCHWARZ, F.ALU); computer(b, -16.4, Y + 0.74, -10.4, S);
  reihen(b, -1, Y, -8.7, 4, 1.55, [16.05, 18.2, 20.35], F.BUCHE, 0x2f62a8, F.BUCHE, 0x2f62a8, false, 5, -1);
  haenge(oesterreichkarte(1.7, 0.96), -20.75, Y + 1.85, GZ + 0.02); haenge(weltkarte(1.5, 0.85), -15.75, Y + 1.85, GZ + 0.02);
  for (const x of [-16.7, -19.7]) for (const z of [-10, -7.2, -4.4]) scheibe(b, x, z, 0.36);
  pflanze(b, -21, Y, -11.3, 1.1);
  stapel(b, -15.75, Y + 0.745, -10.45, 12, 4, true); papierkorb(b, -20.3, Y, -11.45, 0x3d444b, 9);
}

// ---------- Verteiler hinten: Tor 2 (Westen) und Tor 3 (Osten) ----------
function verteilerHinten(b: Bauer, haenge: Haenge, s: 1 | -1) {
  const mitte: P2 = [s * 18, 40.5], q = (x: number, z: number): P2 => [s * x, z], X0 = 13.9, z0 = 37.3;
  const w = (a: P2, e: P2, o = {}) => { const f = new Flucht(b, a, e, mitte); mauer(f, { sockel: F.SOCKEL, ...o }); return f; };
  const p = spiegle(HINTEN, s);
  boden(b, p, F.OCKER); decke(b, p, F.DECKE, Y + RH, 'raster');
  w(q(X0, z0), q(19.2, z0)); const a = w(q(19.2, z0), q(21.7, 39.8)), t = w(q(21.7, 39.8), q(21.7, 41.3)); w(q(21.7, 41.3), q(24.4, 44)); w(q(21.65, 46.5), q(18.9, 43.75)); w(q(18.9, 43.75), q(X0, 43.75));
  { const [x, z] = t.p(t.l / 2, 0); tuerZu(b, haenge, x, Y, z, t.blick, F.GELB, s > 0 ? '7|3A' : '11|4B'); } tuerZu(b, haenge, s * 16.6, Y, 43.75, S, F.GELB, s > 0 ? '8|3B' : '12|4C');
  (['wasser', 'herz', 'planeten', 'wurf'] as Plakat[]).slice(s > 0 ? 0 : 2, s > 0 ? 2 : 4).forEach((n, i) => haenge(plakat(n), s * (15.2 + i * 1.9), Y + 1.9, z0 + 0.03)); { const [x, z] = a.p(a.l / 2, 0.03); haenge(plakat(s > 0 ? 'magnet' : 'jahresringe'), x, Y + 1.9, z, a.blick); }
  sitzinselKlein(b, s * 18.6, 40.5); pflanze(b, s * 19, Y, 38, 1.2);
  for (const [x, z] of [[15.6, 40.5], [18.6, 39], [18.6, 42.2], [21.6, 43.9]]) scheibe(b, s * x, z);
  tor(b, haenge, 19, s);
}
function sitzinselKlein(b: Bauer, x: number, z: number) { b.zylinder(x, Y, z, 0.7, 0.66, 0.42, 0x3f658c, { ...deko, seiten: 40, stoff: 'gewebe' }); b.zylinder(x, Y + 0.42, z, 0.71, 0.71, 0.04, 0x4a739b, { ...deko, seiten: 40, stoff: 'gewebe' }); b.kollisionRund(x, Y, z, 0.7, 0.46); for (const a of [W, -W]) merke('sitz', x + Math.sin(a) * 0.45, Y, z + Math.cos(a) * 0.45, 0.6, a + S, 0.46); }

// ---------- Tore ----------
const TORNAME: Record<string, string> = { '5:1': 'Tor 4', '5:-1': 'Tor 1', '19:1': 'Tor 3', '19:-1': 'Tor 2' };
/** Ausgang in der schrägen Fassade, von innen */
function tor(b: Bauer, haenge: Haenge, nr: number, s: 1 | -1) {
  const { a, e, s0, s1, paare } = torMass(nr, s), w = new Flucht(b, a, e, [s * 18.1, nr < 9 ? 3.4 : 40.5]), m = (s0 + s1) / 2;
  mauer(w, { t: 0.42, dicke: 0.24, farbe: WAND, sockel: nr > 9 || s < 0 ? F.SOCKEL : undefined, loecher: [[m, s1 - s0, 2.6]] });
  for (const k of [s0, s1]) w.box(k + (k === s0 ? -0.02 : 0.02), Y, 0.22, 0.04, 2.6, 0.42, RAHMEN, deko); w.box(m, Y + 2.58, 0.22, s1 - s0, 0.04, 0.42, RAHMEN, deko);
  glastueren(b, w, s0, s1, paare, { t: 0.12, h: 2.6, offen: paare > 1 ? [0, 1] : [0], auf: 1 });
  const [x, z] = w.p(m, 0.44); haenge(schild([`Ausgang · ${TORNAME[`${nr}:${s}`]}`], 1.6, 0.3, '#12924f'), x, Y + 2.95, z, w.blick);
  const [mx, mz] = w.p(m, 1.3); b.box(mx, Y, mz, s1 - s0, 0.012, 1.4, 0x33373b, { ...deko, drehung: w.dreh, stoff: 'gewebe' });
}
/** Vor dem Tor: Podest mit zwei Stufen, Vordach und Torschild */
function vorTor(b: Bauer, haenge: Haenge, nr: number, s: 1 | -1) {
  const { a, e, s0, s1 } = torMass(nr, s), w = new Flucht(b, a, e, [s * 18.1, nr < 9 ? 3.4 : 40.5]), m = (s0 + s1) / 2, br = s1 - s0 + 0.5, BE: BauOpt = { stoff: 'beton' };
  w.box(m, 0, -0.72, br, Y, 1.56, 0xb9b4a9, BE); for (let k = 0; k < 2; k++) { w.box(m, 0, -1.67 - k * 0.34, br, Y - 0.1 * (k + 1), 0.34, 0xb9b4a9, BE); w.box(m, Y - 0.1 * (k + 1) - 0.004, -1.82 - k * 0.34, br - 0.03, 0.012, 0.06, 0xf2cc34, deko); }
  prisma(b, [w.p(s0, 0.5), w.p(s1, 0.5), w.p(s1, -0.1), w.p(s0, -0.1)], 0, Y); w.box(m, Y - 0.02, 0.1, s1 - s0, 0.02, 0.24, 0x6d7277, deko);
  for (const k of [-1, 1]) { const q = m + (k * br) / 2 - k * 0.05; for (const t of [-0.15, -1.4]) { const [x, z] = w.p(q, t); b.stab([x, Y, z], [x, Y + 0.95, z], 0.04, 0x8d9599, { ...deko, stoff: 'metall' }); } const [ax, az] = w.p(q, -0.1), [ex, ez] = w.p(q, -1.45); b.stab([ax, Y + 0.95, az], [ex, Y + 0.95, ez], 0.045, 0x8d9599, { ...deko, stoff: 'metall' }); w.sperre(q - 0.03, q + 0.03, Y, Y + 1.1, -0.78, 1.35); }
  w.box(m, Y + 2.78, -0.75, br + 0.3, 0.06, 1.6, 0x7fd6cf, { ...deko, art: 'glas' }); for (const k of [-1, 1]) w.box(m + (k * br) / 2, Y + 2.68, -0.75, 0.07, 0.1, 1.6, 0x2f7a56, { ...deko, stoff: 'metall' });
  const [x, z] = w.p(s0 > 1 ? s0 - 0.7 : m, s0 > 1 ? -0.03 : -1.57); haenge(schild([TORNAME[`${nr}:${s}`]], 0.95, 0.42, '#17324a'), x, s0 > 1 ? 2.1 : Y + 2.98, z, w.blick + S);
}
/** Terrasse vor dem Speisesaal */
function terrasse(b: Bauer) {
  const p: P2[] = [[21.9, -12.1], [24.9, -12.1], [27.6, -8.7], [21.9, -3.1]];
  b.form(new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-W), new THREE.Matrix4().makeTranslation(0, 0.1, 0), 0xa9784a, { ...deko, stoff: 'holz' }); prisma(b, p, 0, 0.1);
  p.forEach((a, i) => { const e = p[(i + 1) % 4]; if (i === 3) return; const l = Math.hypot(e[0] - a[0], e[1] - a[1]); b.box((a[0] + e[0]) / 2, 0, (a[1] + e[1]) / 2, l, 0.1, 0.05, 0x7a5433, { ...deko, drehung: Math.atan2(a[1] - e[1], e[0] - a[0]), stoff: 'holz' }); });
  for (const [x, z] of [[23.6, -10.4], [25.2, -8.5], [23.3, -6.9]]) { b.zylinder(x, 0.8, z, 0.42, 0.42, 0.03, 0xd8d9d6, { ...deko, seiten: 28, stoff: 'metall' }); b.zylinder(x, 0.1, z, 0.03, 0.03, 0.7, F.STAHL, deko); b.zylinder(x, 0.1, z, 0.24, 0.26, 0.03, F.STAHL, { ...deko, seiten: 20 }); b.kollisionRund(x, 0.1, z, 0.4, 0.75); for (const a of [0.4, 2.5, 4.6]) { const hx = x + Math.cos(a) * 0.72, hz = z + Math.sin(a) * 0.72; b.zylinder(hx, 0.1, hz, 0.19, 0.17, 0.45, [0x3f658c, 0xd9a432, 0x4a7a58][Math.floor(a) % 3], { ...deko, seiten: 22 }); b.kollisionRund(hx, 0.1, hz, 0.19, 0.45); } }
}
