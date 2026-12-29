// Feste Maße der Welt in Metern, ohne 3D-Bibliothek: Auch die Werkstatt braucht die Orte.
// Ursprung = Haupteingang, +x = Osten, +z = Süden (ins Haus hinein), y = oben.

export const BODEN = 0.3;
export const STUFE = 0.35;
export const GRUBE = BODEN - 4 * STUFE;
/** 1. und 2. Stock */
export const GALERIE = 4.3;
export const OG2 = 8.3;
/** Raumhöhe */
export const RH = 3.6;
/** Atrium samt Rundgang (innen), Räume außen davon bis RAUM_X */
export const ATRIUM = { x0: -13.7, x1: 13.7, z0: 9, z1: 37 };
export const RAUM_X = [14, 21.1] as const;
/** Öffnung in der Mitte: halbe Breite, Nord- und Südkante */
export const LOCH = { x: 8.9, z0: 12.6, z1: 31.4 };
/**
 * Stiegen und Lift nach Bernhards Blaupause (27.12.2026) und seinen Fotos vom Atrium (29.12.2026).
 * U: gerade, beiderseits des Lifts, vom Erdgeschoß zur Mitte hinauf (|x| von xu nach xo), mit Absatz zwischen xa und xb.
 * O: Doppelstiege an jeder Längsseite, in jedem Geschoß gleich. Zwei schmale Läufe (Mitte zm ± zs, Breite bs) führen vom Gang (xg) auf
 * einen Balkon über der Grube (xp bis xi), von dort führt ein breiter Lauf (Breite bm) zurück ins nächste Stockwerk.
 */
export const STIEGE_U = { z: 30.42, br: 1.4, xu: 10.6, xa: 7.63, xb: 6.53, xo: 3.29 };
export const STIEGE_O = { xg: 8.9, xi: 5.78, xp: 4.5, zm: 22.02, bm: 2.6, zs: 2.2, bs: 1.4, z0: 18.38, z1: 25.66 };
/** Öffnung für Stiege und Lift in der Decke über dem Atrium; im Dachgarten stehen darüber die beiden Stiegenhäuser und der Liftkopf */
export const HAUS_O = { x0: 4.3, x1: 8.9, z0: 18.34, z1: 25.7 };
export const LIFT = { x: 0, z: 30.1, b: 1.25, z0: 28.8, z1: 31.4 };
/** Stufenhöhe: 23 Stufen je Stockwerk */
export const STUFEN = 23;
/** Stufen bis zum Absatz oder Balkon, der Rest führt weiter hinauf */
export const STUFEN_A = 11;
/** Mitte der beiden Turnsäle (|x|); der 1. Turnsaal liegt im Westen, der 2. im Osten */
export const TURN_X = 18.35;
export const FREIWURF_Z = 80.6 - 4.225;
/** Dachgarten: begrüntes Dach über dem Atrium, mitten im 2. Stock */
export const DACH_Y = OG2;
/** Laufbahn der Universität Schmelz */
export const STADION = { x: -12, r: 42, gerade: 90, zN: -80, zS: -170 };
/** Wände zum Hinaufklettern: Ebene x, von z0 bis z1, unten y0 (Stand), oben y1; n = Seite, auf der man hängt */
export interface Kletterwand { art: string; x: number; z0: number; z1: number; y0: number; y1: number; n: 1 | -1 }
export const KLETTERWAENDE: Kletterwand[] = [
  { art: 'kletterwand', x: -34.19, z0: 36.95, z1: 43.55, y0: 0.28, y1: 4.17, n: -1 },
  ...[63, 65.2, 74, 76.2].flatMap((z) => ([[-1, 1], [-1, -1], [1, 1], [1, -1]] as [number, 1 | -1][]).map(([h, s]) => ({ art: 'sprossenwand', x: h * TURN_X + s * 7.735, z0: z - 0.95, z1: z + 0.95, y0: 0.3, y1: 3.6, n: -s as 1 | -1 }))),
];
/** Turnmatten im Turnsaal: Mitte und Blickrichtung der Übenden, im Kreis zueinander */
export const MATTEN_MITTE = [-TURN_X - 3.1, 67.2];
const matte = (w: number): [number, number, number] => [MATTEN_MITTE[0] + Math.sin(w) * 2, MATTEN_MITTE[1] + Math.cos(w) * 2, w];
export const MATTEN = [0.3, 0.3 + Math.PI / 2, 0.3 + Math.PI].map(matte);
/** Die vierte Matte ist frei: Hier turnt man selbst mit */
export const FREIE_MATTE = matte(0.3 + Math.PI * 1.5);
export const HARTPLATZ = { x: -80.9, z: 33.55, b: 35.2, l: 65.3 };

/** 0 = Erdgeschoß, 1 = 1. Stock, 2 = 2. Stock und Dachgarten */
export const stockwerk = (y: number): 0 | 1 | 2 => (y > OG2 - 0.6 ? 2 : y > GALERIE - 0.6 ? 1 : 0);
export const imDachhof = (x: number, y: number, z: number) => y > OG2 - 0.6 && Math.abs(x) < LOCH.x - 0.1 && z > LOCH.z0 + 0.1 && z < LOCH.z1 - 0.1 && !(Math.abs(x) > HAUS_O.x0 - 0.1 && z > HAUS_O.z0 - 0.1 && z < HAUS_O.z1 + 0.1) && !(Math.abs(x) < LIFT.b + 0.1 && z > LIFT.z0 - 0.1);
export type P2 = [number, number];
/** Vier Verteiler und vier Kreuzarme an den Ecken, nach dem Grundriss von GP Architekten (Osthälfte, r = Abstand zur Außenwand) */
export const imFluegel = (a: number, z: number, r = 0.22) => {
  if (z > 21.95) z = 43.9 - z;
  if (z > 10 - r || a < 11.85) return false;
  if (z < -2.72) return z > -12.2 + r && a > 14.6 + r && a < 21.8 - r;
  const d = r * 1.414;
  if (z < 0) return a + z > 11.88 + d && a - z < 24.52 - d;
  if (z < 7.3 - r) return a < 34 - r && (a - z < 24.52 - d || z > r);
  return a + z < 31.8 - d;
};
/** Bodenkarte: Raster von 10 cm über dem ganzen Haus samt Kreuzarmen */
export const KARTE = { x0: -34.4, z0: -12.8, b: 688, t: 976, zelle: 0.1 };
/** Außenmaße des Hauses, soweit es begehbar ist */
export const imHaus = (x: number, y: number, z: number) => {
  const a = Math.abs(x);
  if (y > 12.4 || imDachhof(x, y, z)) return false;
  if (imFluegel(a, z)) return true;
  if (z < 0.2) return false;
  return (a < 22 && z < 44) || (a < 1.5 && z < 57 && y < 4) || (z >= 57 && z < 82.9 && (a < 10 ? y < 6.7 : a < 26.5 && y < 8.5));
};

/** Der Musiksaal ist um die alte Mitte herum beschrieben, steht im 2. Stock und um 90° gedreht */
export const MUSIK = { x: -30.3, z: 23.3, d: Math.PI / 2 };
export const inMusik = (x: number, z: number): [number, number] => [MUSIK.x + z, MUSIK.z - x];
