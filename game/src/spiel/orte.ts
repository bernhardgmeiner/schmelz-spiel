// Orte der Spielwelt: Bereiche, Stationsplätze, Figuren, Schnellreise, Fundstücke.
// Koordinaten: x+ = Osten, z+ = Süden, y = oben.

import { ATRIUM, BODEN, DACH_Y, FREIE_MATTE, FREIWURF_Z, GALERIE, GRUBE, imHaus, inMusik, LOCH, OG2, STADION, stockwerk, TURN_X } from '../welt/masse';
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

const S = Math.PI, N = 0, O = -Math.PI / 2, W = Math.PI / 2; // Blickrichtungen (Figur schaut nach -z bei 0)
export const BLICK = { N, S, W, O };

export const BEREICHE: Bereich[] = [
  { id: 'vorplatz', name: { de: 'Vorplatz', en: 'Forecourt' }, kurz: { de: 'Vorplatz', en: 'Forecourt' }, farbe: '#d08a4e', flaeche: [-14.4, -22, 14.4, 0], stock: 0, reise: [0, 0.1, -14], blick: S, innen: false },
  { id: 'atrium', name: { de: 'Atrium', en: 'Atrium' }, kurz: { de: 'Atrium', en: 'Atrium' }, farbe: '#4f7cab', flaeche: [-13.7, 0, 13.7, 37], stock: 0, reise: [0, BODEN, 7.5], blick: S, innen: true },
  { id: 'bibliothek', name: { de: 'Bibliothek', en: 'Library' }, kurz: { de: 'Bibliothek', en: 'Library' }, farbe: '#2f9c95', flaeche: [22.9, 0, 33.8, 7.3], stock: 0, reise: [23.6, BODEN, 3.4], blick: O, innen: true },
  { id: 'klasse', name: { de: 'Klassenzimmer', en: 'Classroom' }, kurz: { de: 'Klasse', en: 'Class' }, farbe: '#3f77b5', flaeche: [14, 24, 21.1, 36.5], stock: 0, reise: [17.45, BODEN, 27.5], blick: S, innen: true },
  { id: 'labor', name: { de: 'BIO-Saal mit Labor', en: 'Biology room and lab' }, kurz: { de: 'Labor', en: 'Lab' }, farbe: '#8a5bb0', flaeche: [-21.1, 10, -14, 19.8], stock: 2, reise: [-14.9, OG2, 18], blick: N, innen: true },
  { id: 'musik', name: { de: 'Musiksaal', en: 'Music room' }, kurz: { de: 'Musik', en: 'Music' }, farbe: '#d94f70', flaeche: [-12.1, 37.3, 6.3, 43.7], stock: 2, reise: [-3.3, OG2, 39.2], blick: S, innen: true },
  { id: 'gang', name: { de: 'Südgang', en: 'South corridor' }, kurz: { de: 'Gang', en: 'Corridor' }, farbe: '#b08c5a', flaeche: [-21, 37.3, 21, 43.8], stock: 0, reise: [0, BODEN, 38.6], blick: S, innen: true },
  { id: 'turnsaal', name: { de: '1. Turnsaal', en: 'Gym 1' }, kurz: { de: '1. Turnsaal', en: 'Gym 1' }, farbe: '#c98a10', flaeche: [-26.4, 57, -10.3, 83], stock: 0, reise: [-12, BODEN, 71.7], blick: W, innen: true },
  { id: 'garten', name: { de: 'Schulgarten', en: 'School garden' }, kurz: { de: 'Garten', en: 'Garden' }, farbe: '#3f8f6a', flaeche: [-17, 84, 17, 112.6], stock: 0, reise: [0, 0.1, 88.5], blick: S, innen: false },
  { id: 'galerie', name: { de: 'Galerie, 1. Stock', en: 'Gallery, 1st floor' }, kurz: { de: 'Galerie', en: 'Gallery' }, farbe: '#17324a', flaeche: [ATRIUM.x0, ATRIUM.z0, ATRIUM.x1, ATRIUM.z1], stock: 1, reise: [-11.8, GALERIE, 34], blick: N, innen: true },
  { id: 'lehrer', name: { de: 'Lehrer:innenzimmer 1', en: 'Staff room 1' }, kurz: { de: 'Lehrer:innen', en: 'Staff' }, farbe: '#4c8a4a', flaeche: [14.8, -12, 21.6, -2.7], stock: 1, reise: [18.2, GALERIE, -3.6], blick: N, innen: true },
  { id: 'direktion', name: { de: 'Direktion', en: 'Head teacher’s office' }, kurz: { de: 'Direktion', en: 'Head’s office' }, farbe: '#8a5a34', flaeche: [14, 18.3, 21.1, 22.5], stock: 1, reise: [17.15, GALERIE, 19.2], blick: S, innen: true },
  { id: 'sekretariat', name: { de: 'Sekretariat', en: 'School office' }, kurz: { de: 'Sekretariat', en: 'Office' }, farbe: '#e0633c', flaeche: [14, 10, 21.1, 18.2], stock: 1, reise: [17.15, GALERIE, 10.8], blick: S, innen: true },
  { id: 'dach', name: { de: 'Dachgarten', en: 'Roof garden' }, kurz: { de: 'Dachgarten', en: 'Roof' }, farbe: '#7a9a3a', flaeche: [-LOCH.x, LOCH.z0, LOCH.x, LOCH.z1], stock: 2, reise: [-5.2, DACH_Y, 14.2], blick: O, innen: false },
  { id: 'stock2', name: { de: '2. Stock', en: '2nd floor' }, kurz: { de: '2. Stock', en: '2nd floor' }, farbe: '#5a7a9a', flaeche: [ATRIUM.x0, ATRIUM.z0, ATRIUM.x1, ATRIUM.z1], stock: 2, reise: [0, OG2, 33.6], blick: O, innen: true },
  { id: 'stadion', name: { de: 'Universität Schmelz', en: 'Schmelz University' }, kurz: { de: 'Uni Schmelz', en: 'Uni Schmelz' }, farbe: '#c9573c', flaeche: [STADION.x - 45, -215, STADION.x + 45, -36], stock: 0, reise: [STADION.x + 37, 0.1, STADION.zN + 2], blick: N, innen: false },
  { id: 'kleingaerten', name: { de: 'Kleingärten', en: 'Allotments' }, kurz: { de: 'Kleingärten', en: 'Allotments' }, farbe: '#6a9a4a', flaeche: [46, -8, 200, 150], stock: 0, reise: [51, 0.1, 40], blick: O, innen: false },
  { id: 'verteiler', name: { de: 'Verteiler Ost, Tor 4', en: 'East hub, gate 4' }, kurz: { de: 'Tor 4', en: 'Gate 4' }, farbe: '#8d8a85', flaeche: [13.9, -1.6, 22.7, 9], stock: 0, reise: [15.6, BODEN, 6.2], blick: O, innen: true },
  { id: 'speise', name: { de: 'Speisesaal', en: 'Dining hall' }, kurz: { de: 'Essen', en: 'Dining' }, farbe: '#c98a10', flaeche: [14.6, -12.2, 21.8, -1.8], stock: 0, reise: [17.35, BODEN, -2.7], blick: N, innen: true },
  { id: 'nachmittag', name: { de: 'Klasse R 5', en: 'Classroom R 5' }, kurz: { de: 'R 5', en: 'R 5' }, farbe: '#c4574a', flaeche: [14, 9.2, 21.1, 19.4], stock: 0, reise: [15.9, BODEN, 16], blick: O, innen: true },
  { id: 'verteilerw', name: { de: 'Verteiler West, Tor 1', en: 'West hub, gate 1' }, kurz: { de: 'Tor 1', en: 'Gate 1' }, farbe: '#8d8a85', flaeche: [-22.7, -1.6, -13.9, 9], stock: 0, reise: [-15.6, BODEN, 6.2], blick: W, innen: true },
  { id: 'klasse1a', name: { de: 'Klasse 1A', en: 'Classroom 1A' }, kurz: { de: '1A', en: '1A' }, farbe: '#3f77b5', flaeche: [-21.8, -12.2, -14.6, -1.8], stock: 0, reise: [-17.95, BODEN, -2], blick: N, innen: true },
  { id: 'klasse1b', name: { de: 'Klasse 1B', en: 'Classroom 1B' }, kurz: { de: '1B', en: '1B' }, farbe: '#3f77b5', flaeche: [-33.8, 0, -22.9, 7.3], stock: 0, reise: [-23.2, BODEN, 3.4], blick: W, innen: true },
  { id: 'trakt', name: { de: 'Turnsaaltrakt', en: 'Sports wing' }, kurz: { de: 'Garderoben', en: 'Changing' }, farbe: '#b08c5a', flaeche: [-10.1, 57, 10.1, 83], stock: 0, reise: [0, BODEN, 59], blick: S, innen: true },
  { id: 'turnsaal2', name: { de: '2. Turnsaal', en: 'Gym 2' }, kurz: { de: '2. Turnsaal', en: 'Gym 2' }, farbe: '#c98a10', flaeche: [10.3, 57, 26.4, 83], stock: 0, reise: [12, BODEN, 71.7], blick: O, innen: true },
  { id: 'chemie', name: { de: 'Chemiesaal', en: 'Chemistry room' }, kurz: { de: 'Chemie', en: 'Chemistry' }, farbe: '#8a5bb0', flaeche: [-2.3, 37.3, 12.1, 43.7], stock: 1, reise: [8.5, GALERIE, 38.4], blick: S, innen: true },
  { id: 'be1', name: { de: 'BE-Saal 1', en: 'Art room 1' }, kurz: { de: 'BE 1', en: 'Art 1' }, farbe: '#d94f70', flaeche: [3, 0.2, 12.1, 8.7], stock: 1, reise: [9, GALERIE, 7.5], blick: N, innen: true },
  { id: 'be2', name: { de: 'BE-Saal 2', en: 'Art room 2' }, kurz: { de: 'BE 2', en: 'Art 2' }, farbe: '#d94f70', flaeche: [-12.1, 0.2, 0, 8.7], stock: 2, reise: [-3.2, OG2, 7.9], blick: N, innen: true },
  { id: 'werk', name: { de: 'Werksaal', en: 'Workshop' }, kurz: { de: 'Werken', en: 'Workshop' }, farbe: '#8a5a34', flaeche: [0, 0.2, 12.1, 8.7], stock: 2, reise: [3.2, OG2, 7.5], blick: N, innen: true },
  { id: 'physik', name: { de: 'Physiksaal', en: 'Physics room' }, kurz: { de: 'Physik', en: 'Physics' }, farbe: '#4f7cab', flaeche: [-21.6, -12, -14.8, -2.7], stock: 2, reise: [-18.2, OG2, -3.6], blick: N, innen: true },
  { id: 'hartplatz', name: { de: 'Hartplatz', en: 'Hard court' }, kurz: { de: 'Hartplatz', en: 'Court' }, farbe: '#b5553f', flaeche: [-98.5, 1, -63.3, 66], stock: 0, reise: [-68, 0.1, 40], blick: W, innen: false },
];
/** Link zu einem Ort: „…#ort=bibliothek“ beginnt das freie Herumgehen gleich dort */
export const ortImLink = (hash: string): Bereich | null => { const m = /[#&]ort=([a-z0-9]+)/i.exec(hash); return m ? BEREICHE.find((b) => b.id === m[1].toLowerCase()) ?? null : null; };
export const linkZumOrt = (id: string, seite: string) => { const u = new URL(seite); u.search = ''; u.hash = `ort=${id}`; return u.href; };
export const bereich = (id: string) => BEREICHE.find((b) => b.id === id)!;

export function bereichBei(x: number, y: number, z: number): Bereich | null {
  const stock = imHaus(x, y, z) || (z > 9 && z < 37 && Math.abs(x) < 14) ? stockwerk(y) : 0;
  return BEREICHE.find((b) => b.stock === stock && x >= b.flaeche[0] - 0.2 && x <= b.flaeche[2] + 0.2 && z >= b.flaeche[1] - 0.2 && z <= b.flaeche[3] + 0.2) ?? (stock && imHaus(x, y, z) ? bereich(stock === 1 ? 'galerie' : 'stock2') : null); // Verteiler und Klassen oben gehören zum Stockwerk
}

/** Drinnen? (für Licht, Klang und Kameraabstand) */
export const istInnen = imHaus;

/** Der Musiksaal ist samt Einrichtung von der Westseite des Erdgeschoßes in den 2. Stock übersiedelt und dabei um 90° gedreht (raeume.ts). Eingabe: alte Stelle. */
const imMusiksaal = (x: number, z: number, hoch = 0): P3 => { const [a, c] = inMusik(x, z); return [a, OG2 + hoch, c]; };

/** Plätze, die in der Aufgabentabelle in der Spalte „ort“ stehen können. */
export const PLAETZE: Record<string, P3> = {
  'vorplatz-1': [5.1, 0, -7.6], 'vorplatz-2': [7.4, 0, -12.4], 'vorplatz-3': [-12.6, 0, -8.6],
  'aula-1': [-7.4, BODEN, 7.35], 'aula-2': [-3.6, GRUBE, 24], 'aula-3': [5, BODEN, 35.6], 'aula-4': [4.9, BODEN, 7.35], 'aula-5': [3.8, GRUBE, 25.5],
  'bibliothek-1': [24.6, BODEN, 5.9], 'bibliothek-2': [27.7, BODEN, 1.3], 'bibliothek-3': [31.6, BODEN, 0.95], 'bibliothek-4': [32.9, BODEN, 5.6],
  'klasse-1': [14.63, BODEN, 25.3], 'klasse-2': [20.54, BODEN, 25.6], 'klasse-3': [20.26, BODEN, 33.4], 'klasse-4': [18.29, BODEN, 33.2],
  'labor-1': [-20.05, OG2, 12.3], 'labor-2': [-18.15, OG2, 12.2], 'labor-3': [-14.7, OG2, 15.6], 'labor-4': [-17.87, OG2, 18.75],
  'musik-1': imMusiksaal(-19.95, 32.7), 'musik-2': imMusiksaal(-17.3, 32.6), 'musik-3': imMusiksaal(-15.2, 25.0), 'musik-4': imMusiksaal(-14.75, 31.35),
  'turnsaal-1': [-TURN_X - 4.8, BODEN, 62], 'turnsaal-2': [-TURN_X + 4.8, BODEN, 62], 'turnsaal-3': [-TURN_X - 5.6, BODEN, 73], 'turnsaal-4': [-TURN_X + 5.6, BODEN, 77.5],
  'garten-1': [-6.8, 0, 91.5], 'garten-2': [8, 0, 93.6], 'garten-3': [-7.6, 0, 103], 'garten-4': [6, 0, 102.6],
  'galerie-1': [-12.1, GALERIE, 19.6], 'galerie-2': [-12.1, GALERIE, 26.6], 'galerie-3': [12.1, GALERIE, 26.6], 'galerie-4': [12.1, GALERIE, 19.6],
  'stadion-1': [21, 0, -62], 'hartplatz-1': [-64.4, 0, 44], 'kleingaerten-1': [49.6, 0, 62], 'dach-1': [3.52, DACH_Y, 13.8],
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
  { id: 'brandl', name: 'Frau Brandl', rolle: { de: 'Schulwartin', en: 'Caretaker' }, bereich: 'vorplatz', ort: [2.7, 0, -6.2], blick: N, aussehen: { haut: 0xf0c4a0, haar: 0xb8bcc2, frisur: 'dutt', jacke: 0x3f6f9f, hose: 0x2d3444, groesse: 0.98, schal: 0xe0633c } },
  { id: 'novak', name: 'Ms Novak', rolle: { de: 'Englisch und Deutsch', en: 'English and German' }, bereich: 'bibliothek', ort: [24.95, BODEN, 2.95], blick: W, aussehen: { haut: 0xf6d3b8, haar: 0x7a3218, frisur: 'lang', jacke: 0x2f9c95, hose: 0x4a3f5a, brille: true } },
  { id: 'yildiz', name: 'Dr. Yıldız', rolle: { de: 'Biologie, Chemie, Physik', en: 'Biology, chemistry, physics' }, bereich: 'labor', ort: [-16.18, OG2, 11.5], blick: S, aussehen: { haut: 0xd9a278, haar: 0x8a5bb0, frisur: 'tuch', jacke: 0x8a5bb0, hose: 0x2d3444, kittel: true } },
  { id: 'okafor', name: 'Frau Falkner', rolle: { de: 'Musik und Kunst', en: 'Music and art' }, bereich: 'musik', ort: imMusiksaal(-17.5, 33.6), blick: W, aussehen: { haut: 0x6d4329, haar: 0x2a1d18, frisur: 'locken', jacke: 0xd94f70, hose: 0x3a2f4a } },
  { id: 'winkler', name: 'Herr Winkler', rolle: { de: 'Mathe, GWB, Informatik', en: 'Maths, geography, computing' }, bereich: 'klasse', ort: [17.16, BODEN, 34.6], blick: N, aussehen: { haut: 0xf0c4a0, haar: 0x5a3823, frisur: 'undercut', jacke: 0x3f77b5, hose: 0x7a6248, brille: true, groesse: 1.04 } },
  { id: 'sanja', name: 'Coach Sanja', rolle: { de: 'Bewegung und Sport', en: 'Sports' }, bereich: 'turnsaal', ort: [-TURN_X + 4.4, BODEN, 69.5], blick: O, aussehen: { haut: 0xe8b48e, haar: 0x2a1d18, frisur: 'zopf', jacke: 0xe0633c, hose: 0x22252c } },
  { id: 'ferdl', name: 'Opa Ferdl', rolle: { de: 'Kleingärtner', en: 'Allotment gardener' }, bereich: 'garten', ort: [3, 0, 94.5], blick: N, aussehen: { haut: 0xf0c4a0, haar: 0xe8e8e4, frisur: 'glatze', jacke: 0x5f8f4a, hose: 0x5a6f8c, hut: 'haube', groesse: 0.95 } },
  { id: 'pokorny', name: 'Dr. Wieland', rolle: { de: 'Geschichte', en: 'History' }, bereich: 'galerie', ort: [3.2, GALERIE, 10.5], blick: S, aussehen: { haut: 0xc98d62, haar: 0x8f949b, frisur: 'undercut', jacke: 0x7a4a3a, hose: 0x3a3f48, schal: 0xf0b63a } },
];

/** Wo Frau Brandl im Lauf der Geschichte steht: Vorplatz, nach vier Siegeln Atrium, am Ende bei der Kapsel. */
export const BRANDL_ORTE: Record<'vorplatz' | 'atrium' | 'dach', { ort: P3; blick: number }> = {
  vorplatz: { ort: [2.7, 0, -6.2], blick: N },
  atrium: { ort: [0.8, BODEN, 11.3], blick: W },
  dach: { ort: [1.55, DACH_Y, 14.1], blick: S },
};

/** Aktionspunkte: Lift, Minispiele, Zeitkapsel */
export const PUNKTE = {
  lift: [[0, BODEN, 32.4], [0, GALERIE, 32.4], [0, OG2, 32.4]] as P3[],
  klavier: imMusiksaal(-16.23, 31.7),
  freiwurf: [-TURN_X, BODEN, FREIWURF_Z - 0.6] as P3,
  lauf: [STADION.x + 36.6, 0, STADION.zN - 4.5] as P3,
  takt: [FREIE_MATTE[0], BODEN, FREIE_MATTE[1]] as P3,
  kapsel: [0, DACH_Y, 14.4] as P3,
};

/** Zwölf Fundstücke von 1973. Sie liegen unauffällig am Boden, man hebt sie mit der Aktionstaste auf. Alle erfunden. */
export interface Fundstueck { id: string; ort: P3; name: Zweisprachig; text: Zweisprachig }
export const FUNDE: Fundstueck[] = [
  { id: 'schilling', ort: [13.4, 0, -4.8], name: { de: 'Schilling mit Loch', en: 'Schilling with a hole' }, text: { de: 'Jemand hat ein Loch hineingebohrt und die Münze an einer Schnur getragen.', en: 'Someone drilled a hole in it and wore the coin on a string.' } },
  { id: 'murmel', ort: [-10.1, BODEN, 7.1], name: { de: 'Glasmurmel', en: 'Glass marble' }, text: { de: 'Blau mit einer weißen Schliere. Sie ist ganz zerkratzt vom Spielen.', en: 'Blue with a white swirl. It’s scratched all over from being played with.' } },
  { id: 'fahrschein', ort: [0, GRUBE, 16], name: { de: 'Fahrschein', en: 'Tram ticket' }, text: { de: 'Ein gelochter Fahrschein. Auf der Rückseite hat jemand Kästchen gezeichnet und Schiffe versenkt.', en: 'A punched ticket. Someone drew a grid on the back and played battleships.' } },
  { id: 'lesezeichen', ort: [30.15, BODEN, 6.35], name: { de: 'Lesezeichen', en: 'Bookmark' }, text: { de: 'Aus Karton geschnitten und mit Buntstift bemalt. Am Rand steht: bis Seite 73.', en: 'Cut from cardboard and coloured in with pencil. Along the edge it says: up to page 73.' } },
  { id: 'zettel', ort: [20.68, BODEN, 30.6], name: { de: 'Schummelzettel', en: 'Crib sheet' }, text: { de: 'Winzige Schrift, sehr ordentlich. Wer so sauber schreibt, hätte ihn wohl gar nicht gebraucht.', en: 'Tiny writing, very neat. Anyone who writes this neatly probably didn’t need it.' } },
  { id: 'kappe', ort: [-20.68, OG2, 16], name: { de: 'Kappe einer Füllfeder', en: 'Fountain pen cap' }, text: { de: 'Dunkelgrün, mit Bissspuren am Ende. Die Feder dazu fehlt.', en: 'Dark green, with bite marks at the end. The pen itself is missing.' } },
  { id: 'kassette', ort: imMusiksaal(-16.6, 35.6), name: { de: 'Musikkassette', en: 'Cassette tape' }, text: { de: 'Auf dem Etikett steht mit Kugelschreiber: Für später.', en: 'The label says in ballpoint pen: For later.' } },
  { id: 'knopf', ort: [0, BODEN, 51], name: { de: 'Mantelknopf', en: 'Coat button' }, text: { de: 'Groß und braun, mit einem Rest Faden. Irgendein Mantel ist seither offen.', en: 'Big and brown, with a bit of thread left. Some coat has been open ever since.' } },
  { id: 'startnummer', ort: [-TURN_X - 7.3, BODEN, 81.4], name: { de: 'Startnummer 14', en: 'Race number 14' }, text: { de: 'Aus Stoff, mit vier Sicherheitsnadeln. Eine ist verbogen.', en: 'Made of cloth, with four safety pins. One of them is bent.' } },
  { id: 'samen', ort: [-15.6, 0, 99.5], name: { de: 'Samensackerl', en: 'Seed packet' }, text: { de: 'Ein leeres Papiersackerl. Jemand hat mit Bleistift „Ringelblumen“ draufgeschrieben.', en: 'An empty paper packet. Someone wrote “marigolds” on it in pencil.' } },
  { id: 'foto', ort: [12.4, GALERIE, 10], name: { de: 'Passfoto', en: 'Passport photo' }, text: { de: 'Ein Kind schaut sehr ernst in die Kamera. Hinten steht nur: 1A.', en: 'A child looks very seriously into the camera. On the back it only says: 1A.' } },
  { id: 'schluessel', ort: [2.08, DACH_Y, 16.2], name: { de: 'Kleiner Schlüssel', en: 'Small key' }, text: { de: 'Zu klein für eine Tür. Vielleicht für ein Tagebuch.', en: 'Too small for a door. Perhaps for a diary.' } },
];

/** Wissenstafeln der Schmelz: id wie im Lexikon. */
export const TAFELN: [string, P3, number][] = [
  ['name', [-12.1, GALERIE, 21.9], W], ['exerzierplatz', [-3.8, 0, -20.6], N], ['friedhof', [12.1, GALERIE, 31.4], O], ['zukunft', [49, 0, 34], W], ['nibelungen', [-41, 0, 74], O], ['usz', [-24, 0, -20.4], N],
  ['schule', [-2.55, BODEN, 6.1], N], ['rapid', [19, 0, -45], S], ['bezirk', [13, 0, -21], N], ['wien', [-2.8, BODEN, 38.2], S], ['marcus', [-20, 0, 92.6], S], ['bienen', [9.4, 0, 100.6], N],
];
