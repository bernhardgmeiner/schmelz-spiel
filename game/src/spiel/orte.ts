// Orte der Spielwelt: Bereiche, Stationsplätze, Figuren, Schnellreise, Fundstücke.
// Koordinaten: x+ = Westen, z+ = Norden, y = oben.

import { ATRIUM, BODEN, FREIWURF_Z, GALERIE, GRUBE } from '../welt/masse';
import { DACH_Y, STADION } from '../welt/masse';
import type { FigurOpt } from '../welt/figur';

export type P3 = [x: number, y: number, z: number];
export interface Zweisprachig { de: string; en: string }

export interface Bereich {
  id: string;
  name: Zweisprachig;
  kurz: Zweisprachig;
  farbe: string;
  /** Rechteck für Karte und Ortserkennung: x0, z0, x1, z1 */
  flaeche: [number, number, number, number];
  stock: 0 | 1 | 2;
  reise: P3;
  blick: number;
  innen: boolean;
}

const N = Math.PI, S = 0, W = -Math.PI / 2, O = Math.PI / 2; // Blickrichtungen (Figur schaut nach -z bei 0)
export const BLICK = { N, S, W, O };

export const BEREICHE: Bereich[] = [
  { id: 'vorplatz', name: { de: 'Vorplatz', en: 'Forecourt' }, kurz: { de: 'Vorplatz', en: 'Forecourt' }, farbe: '#d08a4e', flaeche: [-16, -22, 16, 0], stock: 0, reise: [0, 0.1, -14], blick: N, innen: false },
  { id: 'atrium', name: { de: 'Atrium', en: 'Atrium' }, kurz: { de: 'Atrium', en: 'Atrium' }, farbe: '#4f7cab', flaeche: [-11, 0, 11, 37], stock: 0, reise: [0, BODEN, 7.5], blick: N, innen: true },
  { id: 'bibliothek', name: { de: 'Bibliothek', en: 'Library' }, kurz: { de: 'Bibliothek', en: 'Library' }, farbe: '#2f9c95', flaeche: [11.3, 10, 21.4, 22.5], stock: 0, reise: [15, BODEN, 16], blick: W, innen: true },
  { id: 'klasse', name: { de: 'Klassenzimmer', en: 'Classroom' }, kurz: { de: 'Klasse', en: 'Class' }, farbe: '#3f77b5', flaeche: [11.3, 24, 21.4, 36.5], stock: 0, reise: [14.6, BODEN, 30], blick: W, innen: true },
  { id: 'labor', name: { de: 'Labor', en: 'Laboratory' }, kurz: { de: 'Labor', en: 'Lab' }, farbe: '#8a5bb0', flaeche: [-21.4, 10, -11.3, 22.5], stock: 0, reise: [-14.8, BODEN, 16], blick: O, innen: true },
  { id: 'musik', name: { de: 'Musiksaal', en: 'Music room' }, kurz: { de: 'Musik', en: 'Music' }, farbe: '#d94f70', flaeche: [-21.4, 24, -11.3, 36.5], stock: 0, reise: [-14.8, BODEN, 30], blick: O, innen: true },
  { id: 'gang', name: { de: 'Nordgang', en: 'North corridor' }, kurz: { de: 'Gang', en: 'Corridor' }, farbe: '#b08c5a', flaeche: [-21, 37.3, 21, 57], stock: 0, reise: [0, BODEN, 40.5], blick: N, innen: true },
  { id: 'turnsaal', name: { de: 'Turnsaal', en: 'Gym' }, kurz: { de: 'Turnsaal', en: 'Gym' }, farbe: '#c98a10', flaeche: [-9.7, 57, 9.7, 83], stock: 0, reise: [0, BODEN, 61.5], blick: N, innen: true },
  { id: 'garten', name: { de: 'Schulgarten', en: 'School garden' }, kurz: { de: 'Garten', en: 'Garden' }, farbe: '#3f8f6a', flaeche: [-17, 84, 17, 112.6], stock: 0, reise: [0, 0.1, 88.5], blick: N, innen: false },
  { id: 'galerie', name: { de: 'Galerie, 1. Stock', en: 'Gallery, 1st floor' }, kurz: { de: 'Galerie', en: 'Gallery' }, farbe: '#17324a', flaeche: [ATRIUM.x0, ATRIUM.z0, ATRIUM.x1, ATRIUM.z1], stock: 1, reise: [-3.6, GALERIE, 35.8], blick: O, innen: true },
  { id: 'dach', name: { de: 'Dachgarten', en: 'Roof garden' }, kurz: { de: 'Dach', en: 'Roof' }, farbe: '#7a9a3a', flaeche: [-10.4, 11.3, 10.4, 17.4], stock: 2, reise: [-6.4, DACH_Y, 12.8], blick: W, innen: false },
  { id: 'stadion', name: { de: 'Stadion', en: 'Stadium' }, kurz: { de: 'Stadion', en: 'Stadium' }, farbe: '#c9573c', flaeche: [-45, -215, 45, -36], stock: 0, reise: [37, 0.1, STADION.zN + 2], blick: S, innen: false },
  { id: 'kleingaerten', name: { de: 'Kleingärten', en: 'Allotments' }, kurz: { de: 'Kleingärten', en: 'Allotments' }, farbe: '#6a9a4a', flaeche: [54, -18, 160, 152], stock: 0, reise: [46, -0.14, 40], blick: W, innen: false },
  { id: 'hartplatz', name: { de: 'Hartplatz', en: 'Hard court' }, kurz: { de: 'Hartplatz', en: 'Court' }, farbe: '#b5553f', flaeche: [-104, 30, -70, 74], stock: 0, reise: [-72, 0.1, 71], blick: O, innen: false },
];
export const bereich = (id: string) => BEREICHE.find((b) => b.id === id)!;

export function bereichBei(x: number, y: number, z: number): Bereich | null {
  const stock = y > 9 ? 2 : y > 3.6 && z > 8 && z < 38 && Math.abs(x) < 11.5 ? 1 : 0;
  return BEREICHE.find((b) => b.stock === stock && x >= b.flaeche[0] - 0.4 && x <= b.flaeche[2] + 0.4 && z >= b.flaeche[1] - 0.4 && z <= b.flaeche[3] + 0.4) ?? null;
}

/** Drinnen? (für Licht, Klang und Kameraabstand) */
export function istInnen(x: number, y: number, z: number): boolean {
  if (y > 10.5) return false;
  return (Math.abs(x) < 22 && z > 0.2 && z < 44) || (Math.abs(x) < 1.5 && z >= 44 && z < 57) || (Math.abs(x) < 10 && z >= 57 && z < 82.9);
}

/** Plätze, die in der Aufgabentabelle in der Spalte „ort“ stehen können. */
export const PLAETZE: Record<string, P3> = {
  'vorplatz-1': [-5.2, 0, -9.5], 'vorplatz-2': [7.4, 0, -12.4], 'vorplatz-3': [-12.6, 0, -8.6],
  'aula-1': [-4.6, BODEN, 4.8], 'aula-2': [-3.6, GRUBE, 24], 'aula-3': [5, BODEN, 35.6], 'aula-4': [4.6, BODEN, 4.8], 'aula-5': [3.8, GRUBE, 25.5],
  'bibliothek-1': [13.2, BODEN, 12.2], 'bibliothek-2': [16.8, BODEN, 13.3], 'bibliothek-3': [20.2, BODEN, 12.8], 'bibliothek-4': [13.5, BODEN, 19.2],
  'klasse-1': [12.2, BODEN, 25.3], 'klasse-2': [20.6, BODEN, 25.6], 'klasse-3': [20.2, BODEN, 33.4], 'klasse-4': [17.4, BODEN, 33.2],
  'labor-1': [-19.9, BODEN, 12.3], 'labor-2': [-17.2, BODEN, 12.2], 'labor-3': [-12.3, BODEN, 19.2], 'labor-4': [-16.8, BODEN, 21.8],
  'musik-1': [-20.3, BODEN, 31], 'musik-2': [-18, BODEN, 31], 'musik-3': [-12.3, BODEN, 26.2], 'musik-4': [-12.3, BODEN, 32],
  'turnsaal-1': [-5.4, BODEN, 62], 'turnsaal-2': [5.4, BODEN, 62], 'turnsaal-3': [-6.4, BODEN, 73], 'turnsaal-4': [6.4, BODEN, 77.5],
  'garten-1': [-6.8, 0, 91.5], 'garten-2': [8, 0, 93.6], 'garten-3': [-7.6, 0, 103], 'garten-4': [6, 0, 102.6],
  'galerie-1': [-9.7, GALERIE, 17.7], 'galerie-2': [-9.7, GALERIE, 26.6], 'galerie-3': [9.7, GALERIE, 26.6], 'galerie-4': [9.7, GALERIE, 17.7],
  'stadion-1': [33, 0, -62], 'hartplatz-1': [-68, 0, 70], 'kleingaerten-1': [44.6, 0, 62], 'dach-1': [4.4, DACH_Y, 12.4],
};

export interface Charakter {
  id: string;
  name: string;
  rolle: Zweisprachig;
  bereich: string;
  ort: P3;
  blick: number;
  aussehen: FigurOpt;
}

export const CHARAKTERE: Charakter[] = [
  { id: 'brandl', name: 'Frau Brandl', rolle: { de: 'Schulwartin', en: 'Caretaker' }, bereich: 'vorplatz', ort: [2.7, 0, -6.2], blick: S, aussehen: { haut: 0xf0c4a0, haar: 0xb8bcc2, frisur: 'dutt', jacke: 0x3f6f9f, hose: 0x2d3444, groesse: 0.98, schal: 0xe0633c } },
  { id: 'novak', name: 'Ms Novak', rolle: { de: 'Englisch und Deutsch', en: 'English and German' }, bereich: 'bibliothek', ort: [20.4, BODEN, 18.4], blick: O, aussehen: { haut: 0xf6d3b8, haar: 0xb4452c, frisur: 'lang', jacke: 0x2f9c95, hose: 0x4a3f5a, brille: true } },
  { id: 'yildiz', name: 'Dr. Yıldız', rolle: { de: 'Biologie, Chemie, Physik', en: 'Biology, chemistry, physics' }, bereich: 'labor', ort: [-14.4, BODEN, 11.5], blick: N, aussehen: { haut: 0xd9a278, haar: 0x8a5bb0, frisur: 'tuch', jacke: 0x8a5bb0, hose: 0x2d3444, kittel: true } },
  { id: 'okafor', name: 'Frau Okafor', rolle: { de: 'Musik und Kunst', en: 'Music and art' }, bereich: 'musik', ort: [-17.2, BODEN + 0.15, 33.6], blick: S, aussehen: { haut: 0x6d4329, haar: 0x2a1d18, frisur: 'locken', jacke: 0xd94f70, hose: 0x3a2f4a } },
  { id: 'winkler', name: 'Herr Winkler', rolle: { de: 'Mathe, GWB, Informatik', en: 'Maths, geography, computing' }, bereich: 'klasse', ort: [15.8, BODEN, 34.6], blick: S, aussehen: { haut: 0xf0c4a0, haar: 0x5a3823, frisur: 'undercut', jacke: 0x3f77b5, hose: 0x7a6248, brille: true, groesse: 1.04 } },
  { id: 'sanja', name: 'Coach Sanja', rolle: { de: 'Bewegung und Sport', en: 'Sports' }, bereich: 'turnsaal', ort: [4.4, BODEN, 69.5], blick: S, aussehen: { haut: 0xe8b48e, haar: 0x2a1d18, frisur: 'zopf', jacke: 0xe0633c, hose: 0x22252c } },
  { id: 'ferdl', name: 'Opa Ferdl', rolle: { de: 'Kleingärtner', en: 'Allotment gardener' }, bereich: 'garten', ort: [3, 0, 94.5], blick: S, aussehen: { haut: 0xf0c4a0, haar: 0xe8e8e4, frisur: 'glatze', jacke: 0x5f8f4a, hose: 0x5a6f8c, hut: 'haube', groesse: 0.95 } },
  { id: 'pokorny', name: 'Dr. Pokorny', rolle: { de: 'Geschichte', en: 'History' }, bereich: 'galerie', ort: [3.2, GALERIE, 10.5], blick: N, aussehen: { haut: 0xc98d62, haar: 0x8f949b, frisur: 'kurz', jacke: 0x7a4a3a, hose: 0x3a3f48, schal: 0xf0b63a } },
];

/** Aktionspunkte: Lift, Minispiele, Zeitkapsel */
export const PUNKTE = {
  lift: [[0, BODEN, 33.7], [0, GALERIE, 35.9], [-7.3, DACH_Y, 12.5]] as P3[],
  quiz: [0, GRUBE + 0.12, 21] as P3,
  klavier: [-15.2, BODEN, 31.7] as P3,
  freiwurf: [0, BODEN, FREIWURF_Z - 0.6] as P3,
  lauf: [36.6, 0, STADION.zN - 4.5] as P3,
  flug: [6.8, DACH_Y, 14] as P3,
  kapsel: [0, DACH_Y, 13] as P3,
};

/** Dreißig goldene Kipferl. */
export const KIPFERL: P3[] = [
  [14.4, 0, -5.5], [-14.4, 0, -14], [0, 0, -20.5], [-6.5, BODEN, 7.4], [6.5, BODEN, 1.4], [0, GRUBE, 16], [-5, GRUBE, 26.6], [9.4, BODEN, 23.6], [-9.6, BODEN, 34.6], [9.8, BODEN, 12.4],
  [16.8, BODEN, 11.1], [20.8, BODEN, 20], [20.8, BODEN, 30.6], [-20.8, BODEN, 16], [-14.6, BODEN, 21.8], [-20.7, BODEN, 25], [-14, BODEN + 0.15, 36], [18, BODEN, 38.4], [-18, BODEN, 38.4], [0, BODEN, 51],
  [8.9, BODEN, 81.4], [-8.9, BODEN, 58], [14.6, 0, 99.5], [-15.6, 0, 99.5], [-10, GALERIE, 35.5], [10, GALERIE, 10], [2.6, DACH_Y, 14.8], [-37, 0, -125], [44, 0, 100], [-87, 0, 52],
];

/** Wissenstafeln der Schmelz: id wie im Lexikon. */
export const TAFELN: [string, P3, number][] = [
  ['name', [-9.7, GALERIE, 21.9], O], ['exerzierplatz', [-3.8, 0, -20.6], S], ['friedhof', [9.7, GALERIE, 31.4], W], ['zukunft', [44, 0, 34], O], ['nibelungen', [-45.6, 0, 60], W], ['usz', [-24, 0, -21.4], S],
  ['schule', [2.9, BODEN, 8.3], N], ['rapid', [31, 0, -45], N], ['bezirk', [13, 0, -21], S], ['wien', [-2.8, BODEN, 38.2], N], ['marcus', [-22, 0, 88.2], N], ['bienen', [9.4, 0, 100.6], S],
];
