// Raumplan nach der Blaupause, die Bernhard am 27.12.2026 ausgefüllt hat: alle Räume, die nicht schon einen eigenen Umriss
// in erdgeschoss.ts haben. Aus dieser einen Liste entstehen Wände und Türen, Sichtbarkeit, Karte und die Grenzen der Lichtrechnung.
// Ohne 3D-Bibliothek, damit auch die Prüfwerkzeuge und die Werkstatt sie lesen können.

import { BODEN, GALERIE, OG2, type P2 } from './masse';

export type Lage = 'N' | 'S' | 'O' | 'W' | 'innen';
/**
 * Tür: Mitte (x, z) und n = Richtung vom Gang in den Raum (Bogenmaß, 0 = +z, π/2 = +x). flur = Zone, von der aus man eintritt.
 * Neue Räume haben Flügeltüren, die aufgehen, wenn jemand davor steht (siehe index.ts).
 */
export interface Tuer { x: number; z: number; n: number; flur: string; /** keine eigene Türschwelle nötig, die Tür sitzt in einer dünnen Trennwand */ duenn?: boolean }
export interface Raum {
  /** Zone ohne „innen-“ */ id: string;
  /** Aufschrift auf der Rillentafel neben der Tür */ schild: string;
  stock: 0 | 1 | 2;
  /** Fläche: x0, z0, x1, z1 */ box: [number, number, number, number];
  /** Bauform: Kreuzarm nach Norden oder Süden, Kreuzarm nach außen, Streifen an der Nord- oder Südfassade, Seitenraum */
  form: 'arm' | 'quer' | 'streifen' | 'seite';
  tuer: Tuer | null;
  /** Einrichtung, siehe einrichtung.ts */ art: string;
  /** Türblatt und Rahmen baut ein anderer Teil des Hauses, der Raum steht immer offen */ offen?: boolean;
}

const Q = Math.PI / 2, S = Math.PI;
export const HOEHE = [BODEN, GALERIE, OG2] as const;
/** Kreuzarme: Nord-Süd-Arm und Quer-Arm in der Nordosthälfte, die anderen gespiegelt */
const arm = (s: 1 | -1, sued: boolean): Raum['box'] => { const [a, e] = sued ? [46.7, 56.6] : [-12, -2.76]; return s > 0 ? [14.8, a, 21.6, e] : [-21.6, a, -14.8, e]; };
const quer = (s: 1 | -1, sued: boolean): Raum['box'] => { const [a, e] = sued ? [36.7, 43.8] : [0.1, 7.2]; return s > 0 ? [24.45, a, 33.8, e] : [-33.8, a, -24.45, e]; };
const tArm = (s: 1 | -1, sued: boolean, flur: string): Tuer => ({ x: s * 18.2, z: sued ? 46.62 : -2.72, n: sued ? 0 : S, flur, duenn: true });
const tQuer = (s: 1 | -1, sued: boolean, flur: string): Tuer => ({ x: s * 24.42, z: sued ? 40.25 : 3.65, n: s * Q, flur, duenn: true });
const inArm = (id: string, schild: string, stock: 1 | 2, art: string, s: 1 | -1, sued: boolean): Raum => ({ id, schild, stock, art, form: 'arm', box: arm(s, sued), tuer: tArm(s, sued, halle(stock, s, sued)) });
const imQuer = (id: string, schild: string, stock: 1 | 2, art: string, s: 1 | -1, sued: boolean): Raum => ({ id, schild, stock, art, form: 'quer', box: quer(s, sued), tuer: tQuer(s, sued, halle(stock, s, sued)) });
function halle(stock: 1 | 2, s: 1 | -1, sued: boolean) { return `e${stock}${sued ? 's' : 'n'}${s > 0 ? 'o' : 'w'}`; }
const streifen = (id: string, schild: string, stock: 0 | 1 | 2, art: string, x0: number, x1: number, sued: boolean, tx: number): Raum => ({ id, schild, stock, art, form: 'streifen', box: sued ? [x0, stock ? 37.3 : 40, x1, 43.7] : [x0, 0.2, x1, 8.7], tuer: { x: tx, z: sued ? (stock ? 37.15 : 39.93) : 8.85, n: sued ? 0 : S, flur: stock ? (stock === 1 ? 'galerie' : 'stock2') : 'gang', duenn: !stock } });
const seite = (id: string, schild: string, stock: 0 | 1 | 2, art: string, s: 1 | -1, z0: number, z1: number, tz: number, offen = false): Raum => ({ id, schild, stock, art, form: 'seite', box: s > 0 ? [14, z0, 21.1, z1] : [-21.1, z0, -14, z1], tuer: { x: s * 13.85, z: tz, n: s * Q, flur: ['atrium', 'galerie', 'stock2'][stock] }, offen });

export const RAUMPLAN: Raum[] = [
  // Erdgeschoß: Räume an den hinteren Verteilern (Umrisse in erdgeschoss.ts), zwei neue Räume an der Südfassade, zwei Klassen am Atrium
  { id: 'r8', schild: 'R 8|KLASSE', stock: 0, art: 'klasse', form: 'quer', box: quer(1, true), tuer: { x: 21.72, z: 40.55, n: Q, flur: 'gang', duenn: true } },
  { id: 'r9', schild: 'R 9|KLASSE', stock: 0, art: 'klasse', form: 'arm', box: arm(1, true), tuer: { x: 17.95, z: 43.85, n: 0, flur: 'gang', duenn: true } },
  streifen('r10', 'R 10|KLASSE', 0, 'klein', 1.75, 10.4, true, 9.3), streifen('r11', 'R 11|KLASSE', 0, 'klein', -11.6, -5, true, -10.5),
  { id: 'r12', schild: 'R 12|KLASSE', stock: 0, art: 'klasse', form: 'arm', box: arm(-1, true), tuer: { x: -17.95, z: 43.85, n: 0, flur: 'gang', duenn: true } },
  { id: 'r13', schild: 'R 13|KLASSE', stock: 0, art: 'klasse', form: 'quer', box: quer(-1, true), tuer: { x: -21.72, z: 40.55, n: -Q, flur: 'gang', duenn: true } },
  seite('r14', 'R 14|KLASSE', 0, 'klasse', -1, 24, 36.5, 30), seite('r15', 'R 15|KLASSE', 0, 'klasse', -1, 10, 22.5, 16),
  { id: 'r18', schild: 'R 18|KLASSE', stock: 0, art: 'klein', form: 'streifen', box: [-11.6, 0.2, -3.36, 6.35], tuer: { x: -4.35, z: 6.48, n: S, flur: 'halle', duenn: true } },
  // 1. Stock
  inArm('lehrer1', 'LEHRER:INNEN|ZIMMER 1', 1, 'lehrer1', 1, false), imQuer('lehrer2', 'LEHRER:INNEN|ZIMMER 2', 1, 'lehrer2', 1, false),
  streifen('be1', 'BE-SAAL|1', 1, 'be', 3.08, 12.02, false, 9), streifen('r32', 'R 32|KLASSE', 1, 'klasse', -8.82, 2.92, false, -4),
  inArm('r33', 'R 33|KLASSE', 1, 'klasse', -1, false), imQuer('r34', 'R 34|KLASSE', 1, 'klasse', -1, false),
  seite('r35', 'R 35|KLASSE', 1, 'klasse', -1, 10, 22.5, 16), seite('r30', 'R 30|KLASSE', 1, 'klasse', -1, 24, 36.5, 30),
  seite('r21', 'R 21|KLASSE', 1, 'klasse', 1, 24, 36.5, 30),
  imQuer('r22', 'R 22|KLASSE', 1, 'klasse', 1, true), inArm('r23', 'R 23|KLASSE', 1, 'klasse', 1, true),
  streifen('chemie', 'CHEMIESAAL', 1, 'chemie', -2.22, 12.02, true, 8.5), streifen('wagen', 'LAPTOPS|IPADS', 1, 'wagen', -10.22, -2.38, true, -8.6),
  inArm('r28', 'R 28|KLASSE', 1, 'klasse', -1, true), imQuer('r29', 'R 29|KLASSE', 1, 'klasse', -1, true),
  { id: 'sekretariat', schild: '', stock: 1, art: 'eigen', form: 'seite', box: [14, 10, 21.1, 18.15], tuer: { x: 17.15, z: 9.9, n: 0, flur: 'e1no' }, offen: true },
  { id: 'direktion', schild: 'DIREKTION', stock: 1, art: 'eigen', form: 'seite', box: [14, 18.3, 21.1, 22.5], tuer: { x: 17.15, z: 18.22, n: 0, flur: 'sekretariat', duenn: true } },
  // 2. Stock
  inArm('r63', 'R 63|KLASSE', 2, 'klasse', 1, false), imQuer('r64', 'R 64|KLASSE', 2, 'klasse', 1, false),
  streifen('werk', 'WERKSAAL', 2, 'werk', 0.08, 12.02, false, 3.2), streifen('be2', 'BE-SAAL|2', 2, 'be', -12.02, -0.08, false, -3.2),
  inArm('physik', 'PHYSIKSAAL', 2, 'physik', -1, false), imQuer('nw2', 'KLASSE', 2, 'klasse', -1, false),
  seite('labor', 'BIO-SAAL', 2, 'eigen', -1, 10, 19.8, 18.2),
  seite('klasse3', 'R 55|KLASSE', 2, 'eigen', -1, 24, 36.5, 30, true), seite('klasse2', 'R 66|KLASSE', 2, 'eigen', 1, 10, 22.5, 16, true),
  seite('r46', 'R 46|KLASSE', 2, 'klasse', 1, 27.9, 35.4, 32.2),
  imQuer('r48', 'R 48|KLASSE', 2, 'klasse', 1, true), inArm('r49', 'R 49|KLASSE', 2, 'klasse', 1, true),
  streifen('r50', 'R 50|KLASSE', 2, 'klein', 6.38, 12.02, true, 7.2), streifen('musik', 'MUSIKSAAL', 2, 'eigen', -12.02, 6.22, true, -3.3),
  imQuer('r56', 'R 56|KLASSE', 2, 'klasse', -1, true), inArm('r57', 'R 57|KLASSE', 2, 'klasse', -1, true),
];
export const RAUM = new Map(RAUMPLAN.map((r) => [r.id, r]));

// ---------- Verteiler in den Stockwerken ----------
/** kante = Ende der Räume an der Fassade (|x|), grenze = Wand zu den Seitenräumen (z) */
export interface Ecke { id: string; stock: 1 | 2; s: 1 | -1; sued: boolean; kante: number; grenze: number }
export const ECKEN: Ecke[] = [
  { id: 'e1no', stock: 1, s: 1, sued: false, kante: 12.1, grenze: 9.8 }, { id: 'e1nw', stock: 1, s: -1, sued: false, kante: 8.9, grenze: 9.8 },
  { id: 'e1so', stock: 1, s: 1, sued: true, kante: 12.1, grenze: 36.75 }, { id: 'e1sw', stock: 1, s: -1, sued: true, kante: 10.3, grenze: 36.75 },
  { id: 'e2no', stock: 2, s: 1, sued: false, kante: 12.1, grenze: 9.8 }, { id: 'e2nw', stock: 2, s: -1, sued: false, kante: 12.1, grenze: 9.8 },
  { id: 'e2so', stock: 2, s: 1, sued: true, kante: 12.1, grenze: 35.65 }, { id: 'e2sw', stock: 2, s: -1, sued: true, kante: 12.1, grenze: 36.75 },
];
export const ECKE = new Map(ECKEN.map((e) => [e.id, e]));
/** Ein Punkt der Nordosthälfte an seiner Ecke: gespiegelt an der Mittelachse und, im Süden, an der Quermitte des Hauses */
export const anEcke = (e: { s: number; sued: boolean }, x: number, z: number): P2 => [e.s * x, e.sued ? 43.9 - z : z];
/** Umriss eines Verteilers samt Durchgang zum Rundgang */
export function eckUmriss(e: Ecke): P2[] {
  const g = e.sued ? 43.9 - e.grenze : e.grenze, wand = e.sued ? 6.6 : 8.7, gang = e.sued ? 6.9 : 9, schraeg = g > 7.25 ? 31.75 - g : 24.45;
  const p: P2[] = [[e.kante, 0.05], ...(e.kante < 12 ? [[e.kante, wand], [12.1, wand]] as P2[] : []), [12.1, gang], [13.7, gang], [13.9, gang], [13.9, g], [schraeg, g], ...(g > 7.25 ? [[24.45, 7.25]] as P2[] : []), [24.45, -0.05], [21.75, -2.72], [14.65, -2.72], [11.9, 0.05]];
  return p.map(([x, z]) => anEcke(e, x, z));
}
export function imVieleck(x: number, z: number, p: P2[]): boolean {
  let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d;
}
export const ECKUMRISS = new Map(ECKEN.map((e) => [e.id, eckUmriss(e)]));
/** Klassen im Erdgeschoß hinten: Umriss in der Nordosthälfte gedacht, anEcke() stellt ihn an seinen Platz */
export const ECKRAUM: { id: string; s: 1 | -1; quer: boolean; p: P2[] }[] = ([['r8', 1, true], ['r9', 1, false], ['r12', -1, false], ['r13', -1, true]] as [string, 1 | -1, boolean][]).map(([id, s, quer]) => ({ id, s, quer, p: (quer ? [[21.7, 4.1], [21.7, 2.6], [24.4, 0.1], [33.8, 0.1], [33.8, 7.2], [24.4, 7.2]] : [[18.87, 0.02], [17, 0.02], [17, -0.5], [14.64, -2.62], [14.8, -2.8], [14.8, -12.7], [21.6, -12.7], [21.6, -2.7]] as P2[]).map((q) => anEcke({ s, sued: true }, q[0], q[1])) }));
/** Turnsaaltrakt: Gang in der Mitte, Turnsäle links und rechts */
export const TRAKT = { gang: 2.7, z0: 57, z1: 82.8, halle0: 10.3, halle1: 26.4 };
/** Raum an dieser Stelle, wenn er in der Liste steht (im Erdgeschoß erst nach den Umrissen in erdgeschoss.ts fragen) */
export function raumImPlan(stock: number, x: number, z: number): string | null {
  for (const r of RAUMPLAN) if (r.stock === stock && x > r.box[0] - 0.1 && x < r.box[2] + 0.1 && z > r.box[1] - 0.1 && z < r.box[3] + 0.1) return r.id;
  if (stock) for (const e of ECKEN) if (e.stock === stock && imVieleck(x, z, ECKUMRISS.get(e.id)!)) return e.id;
  return null;
}
/** Spiegelkasten je Raum für bauer.ts: Quader und Aufnahmepunkt */
export function planRaeume(): [string, [number[], number[], number[]]][] {
  return [...RAUMPLAN.map((r): [string, [number[], number[], number[]]] => { const y = HOEHE[r.stock], [a, c, d, e] = r.box; return [`innen-${r.id}`, [[a, y, c], [d, y + 3.6, e], [(a + d) / 2, y + 1.7, (c + e) / 2]]]; }),
    ...ECKEN.map((e): [string, [number[], number[], number[]]] => { const y = HOEHE[e.stock], [a, c] = anEcke(e, 13, -2.6), [d, f] = anEcke(e, 23.6, 9.2), m = anEcke(e, 18.2, 3.2); return [`innen-${e.id}`, [[Math.min(a, d), y, Math.min(c, f)], [Math.max(a, d), y + 3.6, Math.max(c, f)], [m[0], y + 1.8, m[1]]]]; })];
}
/** Bei schrägen Räumen im Erdgeschoß reicht die Fläche der Karte: So nah muss man der Tür sein, damit sie aufgeht (m) */
export const TUER_NAH = 5.5, TUER_WEIT = 7;
