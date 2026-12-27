// Was sich an der eigenen Figur wählen lässt: Farben, Schnitte, Muster, Accessoires. Nur Listen, keine Formen (die stehen in schneiderei.ts).
// Gespeichert werden Nummern und Namen: Neues darum immer ans Ende einer Farbliste, nichts umsortieren.

import { HAAR, HAUT, HOSE, JACKE, RUCKSACK } from './figur';

type Text = { de: string; en: string };
const T = (de: string, en: string): Text => ({ de, en });

export const FARBEN = {
  haut: [...HAUT, 0xe6b592, 0xc98d62, 0xa0673f, 0x452a1c],
  haar: [...HAAR, 0xe3cb97, 0x6a4a35, 0xc26a35, 0x3f7a62, 0x7352a3, 0xcfcac2],
  auge: [0x5d3a1f, 0x8a5a2b, 0x7d7a3c, 0x4c7a45, 0x4b7fae, 0x7f97a6, 0x39434d],
  jacke: [...JACKE, 0x1d2126, 0x8b9298, 0x93b2ce, 0xd58ca2, 0x5f6b3c, 0x74292f, 0xb3a0cf, 0x54392a],
  zweit: [0xe9e4d8, 0x1d2126, 0x34659c, 0xb93c30, 0xdb9f2c, 0x34785a, 0x764a9a, 0xd58ca2, 0x8b9298],
  hose: [...HOSE, 0x1b1d21, 0xb39c78, 0xd8d4c8, 0x6b2f3a, 0x8ba6c4],
  schuhe: [0xe9e6de, 0x202327, 0xb93c30, 0x34659c, 0xdb9f2c, 0x34785a, 0xd58ca2, 0x7a5233],
  rucksack: [...RUCKSACK, 0xbf4060, 0x34785a, 0x8b9298],
  strfarbe: [0xe3cb97, 0xc26a35, 0xb93c30, 0xd05f94, 0x7352a3, 0x3f6fb0, 0x2f8f86, 0x6fa04a, 0xcfcac2],
  deckelfarbe: [0x2b323a, 0xb93c30, 0x34659c, 0x34785a, 0xdb9f2c, 0xe6dfd0, 0x764a9a, 0xd58ca2],
  halsfarbe: [0xb93c30, 0x2b323a, 0x34659c, 0x34785a, 0xdb9f2c, 0xe6dfd0, 0x764a9a, 0xd58ca2],
} satisfies Record<string, number[]>;
export type Farbfeld = keyof typeof FARBEN;

export const WAHLEN = {
  gesicht: [['a', T('1', '1')], ['b', T('2', '2')], ['c', T('3', '3')], ['d', T('4', '4')], ['e', T('5', '5')], ['f', T('6', '6')]],
  sprossen: [['keine', T('Keine', 'None')], ['zart', T('Zart', 'Light')], ['viele', T('Viele', 'Many')]],
  groesse: [['klein', T('Kleiner', 'Shorter')], ['mittel', T('Mittel', 'Medium')], ['gross', T('Größer', 'Taller')]],
  gang: [['eigen', T('Normal', 'Normal')], ['locker', T('Locker', 'Relaxed')], ['munter', T('Munter', 'Cheerful')], ['flink', T('Flink', 'Brisk')], ['stolz', T('Aufrecht', 'Upright')], ['schlendern', T('Gemütlich', 'Leisurely')]],
  frisur: [
    ['kurz', T('Kurz', 'Short')], ['scheitel', T('Scheitel', 'Side parting')], ['undercut', T('Undercut', 'Undercut')], ['stoppeln', T('Stoppeln', 'Buzz cut')], ['glatze', T('Glatze', 'Bald')],
    ['locken', T('Locken', 'Curls')], ['afro', T('Afro', 'Afro')], ['bob', T('Bob', 'Bob')], ['halblang', T('Schulterlang', 'Shoulder length')], ['lang', T('Lang', 'Long')],
    ['dutt', T('Pferdeschwanz', 'Ponytail')], ['knoten', T('Dutt', 'Bun')], ['doppel', T('Zwei Dutts', 'Two buns')], ['zopf', T('Zopf', 'Braid')], ['tuch', T('Kopftuch', 'Headscarf')]],
  straehne: [['keine', T('Einfarbig', 'One colour')], ['spitzen', T('Spitzen', 'Tips')], ['straehnen', T('Strähnen', 'Streaks')], ['halb', T('Halb und halb', 'Half and half')]],
  schnitt: [['shirt', T('T-Shirt', 'T-shirt')], ['lang', T('Langarmshirt', 'Long sleeves')], ['hemd', T('Hemd', 'Shirt')], ['strick', T('Rollkragen', 'Turtleneck')], ['hoodie', T('Hoodie', 'Hoodie')], ['jacke', T('Trainingsjacke', 'Track jacket')], ['college', T('Collegejacke', 'Varsity jacket')]],
  muster: [['uni', T('Einfarbig', 'Plain')], ['ringel', T('Ringel', 'Stripes')], ['block', T('Breite Streifen', 'Wide stripes')], ['band', T('Brustband', 'Chest band')], ['karo', T('Karo', 'Checks')], ['punkte', T('Punkte', 'Dots')], ['aermel', T('Bunte Ärmel', 'Contrast sleeves')], ['verlauf', T('Farbverlauf', 'Gradient')]],
  motiv: [['keines', T('Keines', 'None')], ['stern', T('Stern', 'Star')], ['herz', T('Herz', 'Heart')], ['blitz', T('Blitz', 'Lightning')], ['kipferl', T('Kipferl', 'Crescent')], ['berge', T('Berge', 'Mountains')], ['krone', T('Krone', 'Crown')], ['note', T('Note', 'Music note')], ['katze', T('Katze', 'Cat')]],
  hosenart: [['jeans', T('Jeans', 'Jeans')], ['stoff', T('Stoffhose', 'Chinos')], ['jogger', T('Jogginghose', 'Joggers')], ['shorts', T('Kurze Hose', 'Shorts')], ['rock', T('Rock mit Leggings', 'Skirt with leggings')]],
  deckel: [['keiner', T('Nichts', 'Nothing')], ['haube', T('Haube', 'Beanie')], ['kappe', T('Kappe', 'Cap')], ['kappe2', T('Kappe verkehrt', 'Cap backwards')], ['fischer', T('Fischerhut', 'Bucket hat')], ['band', T('Stirnband', 'Headband')], ['reif', T('Haarreif', 'Hairband')], ['kopfhoerer', T('Kopfhörer', 'Headphones')]],
  brille: [['keine', T('Keine', 'None')], ['rund', T('Rund', 'Round')], ['eckig', T('Eckig', 'Square')], ['sonne', T('Sonnenbrille', 'Sunglasses')]],
  hals: [['nichts', T('Nichts', 'Nothing')], ['kette', T('Kette', 'Necklace')], ['schal', T('Schal', 'Scarf')], ['halstuch', T('Halstuch', 'Bandana')], ['kopfhoerer', T('Kopfhörer', 'Headphones')]],
  ohr: [['nichts', T('Nichts', 'Nothing')], ['stecker', T('Stecker', 'Studs')], ['ringe', T('Ringe', 'Hoops')]],
  arm: [['nichts', T('Nichts', 'Nothing')], ['uhr', T('Uhr', 'Watch')], ['baender', T('Armbänder', 'Bracelets')], ['beides', T('Beides', 'Both')]],
  sack: [['ja', T('Mit Rucksack', 'With backpack')], ['nein', T('Ohne', 'Without')]],
} satisfies Record<string, [string, Text][]>;
export type Wahlfeld = keyof typeof WAHLEN;

/** Gewähltes; was fehlt, bleibt wie es der Körper mitbringt */
export type Aufmachung = { [K in Wahlfeld]?: string } & { [K in Farbfeld]?: number };
export const VORGABE: Partial<Record<Wahlfeld, string>> = { gesicht: 'a', sprossen: 'keine', groesse: 'mittel', gang: 'eigen', straehne: 'keine', muster: 'uni', motiv: 'keines', hosenart: 'jeans', deckel: 'keiner', brille: 'keine', hals: 'nichts', ohr: 'nichts', arm: 'nichts', sack: 'ja' };
/** Schnitt, den der Körper von sich aus trägt */
export const eigenerSchnitt = (koerper?: string) => (koerper === 'kd' ? 'hemd' : koerper === 'km' ? 'lang' : 'shirt');
export const gueltig = (k: string, v: unknown): boolean =>
  Object.hasOwn(FARBEN, k) ? Number.isInteger(v) && (v as number) >= 0 && (v as number) < FARBEN[k as Farbfeld].length
    : Object.hasOwn(WAHLEN, k) && WAHLEN[k as Wahlfeld].some(([id]) => id === v);

/** Fertige Outfits: ein Tipp, und alles passt zusammen. Körper, Gesicht und Haare bleiben. */
export const OUTFITS: [string, Text, Aufmachung][] = [
  ['alltag', T('Alltag', 'Everyday'), { schnitt: 'shirt', muster: 'uni', motiv: 'keines', jacke: 0, zweit: 0, hosenart: 'jeans', hose: 0, schuhe: 0, deckel: 'keiner', hals: 'nichts', arm: 'uhr', sack: 'ja', rucksack: 0 }],
  ['gemuetlich', T('Gemütlich', 'Cosy'), { schnitt: 'hoodie', muster: 'uni', motiv: 'kipferl', jacke: 9, zweit: 0, hosenart: 'jogger', hose: 5, schuhe: 0, deckel: 'keiner', hals: 'kopfhoerer', halsfarbe: 1, arm: 'nichts', sack: 'ja', rucksack: 0 }],
  ['sport', T('Sportlich', 'Sporty'), { schnitt: 'jacke', muster: 'aermel', motiv: 'keines', jacke: 6, zweit: 3, hosenart: 'jogger', hose: 5, schuhe: 2, deckel: 'band', deckelfarbe: 1, hals: 'nichts', arm: 'uhr', sack: 'ja', rucksack: 2 }],
  ['sommer', T('Sommer', 'Summer'), { schnitt: 'shirt', muster: 'ringel', motiv: 'keines', jacke: 7, zweit: 2, hosenart: 'shorts', hose: 6, schuhe: 0, deckel: 'fischer', deckelfarbe: 5, hals: 'nichts', arm: 'baender', sack: 'ja', rucksack: 4 }],
  ['schick', T('Schick', 'Smart'), { schnitt: 'hemd', muster: 'uni', motiv: 'keines', jacke: 10, zweit: 0, hosenart: 'stoff', hose: 0, schuhe: 7, deckel: 'keiner', hals: 'nichts', arm: 'uhr', sack: 'ja', rucksack: 0 }],
  ['college', T('College', 'College'), { schnitt: 'college', muster: 'aermel', motiv: 'stern', jacke: 13, zweit: 0, hosenart: 'jeans', hose: 0, schuhe: 0, deckel: 'kappe', deckelfarbe: 0, hals: 'nichts', arm: 'nichts', sack: 'ja', rucksack: 0 }],
  ['kunst', T('Künstlerisch', 'Arty'), { schnitt: 'strick', muster: 'uni', motiv: 'keines', jacke: 8, zweit: 0, hosenart: 'rock', hose: 8, schuhe: 1, deckel: 'keiner', hals: 'kette', arm: 'baender', sack: 'ja', rucksack: 5 }],
  ['karo', T('Holzfäller', 'Lumberjack'), { schnitt: 'hemd', muster: 'karo', motiv: 'keines', jacke: 13, zweit: 1, hosenart: 'jeans', hose: 1, schuhe: 7, deckel: 'haube', deckelfarbe: 0, hals: 'nichts', arm: 'nichts', sack: 'ja', rucksack: 0 }],
];

/** Umrisse der Motive auf der Brust, Einheiten −1 bis 1 */
const kreis = (n: number, f: (w: number) => [number, number]) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
export const MOTIVE: Record<string, [number, number][]> = {
  stern: kreis(10, (w) => { const i = Math.round(w / (Math.PI / 5)), r = i % 2 ? 0.44 : 1; return [Math.sin(w) * r, Math.cos(w) * r]; }),
  herz: kreis(26, (w) => [0.95 * Math.sin(w) ** 3, (13 * Math.cos(w) - 5 * Math.cos(2 * w) - 2 * Math.cos(3 * w) - Math.cos(4 * w)) / 16 + 0.1]),
  blitz: [[0.25, 1], [-0.55, -0.1], [-0.05, -0.1], [-0.25, -1], [0.55, 0.2], [0.05, 0.2]],
  kipferl: [...Array.from({ length: 14 }, (_, i): [number, number] => { const w = -1.95 + (3.9 * i) / 13; return [Math.sin(w), Math.cos(w) - 0.25]; }), ...Array.from({ length: 10 }, (_, i): [number, number] => { const w = 1.75 - (3.5 * i) / 9; return [Math.sin(w) * 0.66, Math.cos(w) * 0.55 - 0.42]; })],
  berge: [[-1, -0.65], [-0.35, 0.55], [-0.05, 0.05], [0.3, 0.8], [1, -0.65]],
  krone: [[-0.85, -0.65], [-0.95, 0.55], [-0.42, 0.02], [0, 0.8], [0.42, 0.02], [0.95, 0.55], [0.85, -0.65]],
  note: [[0.05, 1], [0.7, 0.55], [0.72, 0.1], [0.2, 0.45], [0.2, -0.55], [0.08, -0.82], [-0.22, -0.95], [-0.5, -0.82], [-0.55, -0.55], [-0.35, -0.35], [-0.1, -0.32], [0.05, -0.38]],
  katze: [[-0.8, 0.95], [-0.35, 0.55], [0.35, 0.55], [0.8, 0.95], [0.85, 0.05], [0.7, -0.45], [0.3, -0.8], [-0.3, -0.8], [-0.7, -0.45], [-0.85, 0.05]],
};
export const MOTIVPUNKTE = 28;
