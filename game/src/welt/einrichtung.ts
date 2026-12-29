// Möbel für die Räume aus dem Raumplan. Alles steht in einem eigenen Raster: Die Tafelwand liegt bei z = 0, man schaut nach +z in den Raum.
// Die Sätze (Tischreihen, Laborbänke, Kästen) entstehen je einmal und werden in jedem Raum nur aufgestellt.

import { pseudoZufall, schild, SCHRIFT, type Bauer } from './bauer';
import { ARBEITEN, klassenregal, korktafel, papierkorb, streuzettel, UNTERRICHT, zettel, ZETTEL } from './bewohnt';
import { erlenmeyer, mikroskop, reagenzglaeser } from './dinge';
import { drehsessel, haeferl, kaffeemaschine, kuehlschrank } from './geraete';
import { HOEHE, type Raum } from './raumplan';
import { computer, deko, F, kram, moebel, projektor, regal, sofa, stuhl, tafel, tisch, uhr, waschplatz, type Haenge } from './moebel';
import { plakat, type Plakat } from './plakate';
import { reihen } from './raeume';
import { oesterreichkarte, periodensystem, weltkarte } from './schmuck';
import { merke } from './stellen';

const Q = Math.PI / 2, S = Math.PI;
type Z = CanvasRenderingContext2D;

/** Steht an der Tafel: Überschrift und Zeilen aus dem Unterricht */
const TAFELN: [string, string[]][] = [
  ['Der Wasserkreislauf', ['Verdunstung', 'Kondensation', 'Niederschlag']], ['Present perfect', ['I have lost my key.', 'Have you ever been to Iceland?']], ['Lineare Funktionen', ['y = k · x + d', 'k … Steigung, d … Abstand']],
  ['Maria Theresia', ['1740 Regierungsantritt', '1774 Schulordnung']], ['Le passé composé', ['j’ai mangé', 'je suis allé(e)']], ['Österreichs Bundesländer', ['Hauptstädte bis Freitag!', 'Atlas mitnehmen']],
  ['Satz des Pythagoras', ['a² + b² = c²', 'Heft S. 34, Nr. 2 bis 5']], ['Erörterung', ['Einleitung: Worum geht es?', 'Argument, Begründung, Beispiel', 'Schluss: eigene Meinung']], ['Conditional sentences', ['If it rains, we’ll stay inside.', 'If I had time, I’d help.']],
  ['Klima und Wetter', ['Klima: 30 Jahre', 'Wetter: heute']], ['De bello Gallico', ['Gallia est omnis divisa', 'in partes tres.']], ['Prozentrechnung', ['20 % von 85 = 17', 'Grundwert, Anteil, Prozentsatz']],
  ['Die Französische Revolution', ['1789 Sturm auf die Bastille', '1791 erste Verfassung']], ['Wirtschaftssektoren', ['1. Rohstoffe', '2. Verarbeitung', '3. Dienstleistung']], ['Kurzgeschichte', ['Kein langer Anfang', 'Offenes Ende']],
];
const schreibe = (titel: string, zeilen: string[]) => (g: Z, w: number, h: number) => {
  g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `600 ${h * 0.14}px ${SCHRIFT}`; g.fillText(titel, w * 0.05, h * 0.21, w * 0.9);
  g.font = `500 ${h * 0.11}px ${SCHRIFT}`; zeilen.forEach((t, i) => { g.fillStyle = i === 1 ? '#ffe08a' : 'rgba(255,255,255,.88)'; g.fillText(t, w * 0.07, h * (0.44 + i * 0.17), w * 0.86); });
};
const BILDER: Plakat[] = ['pythagoras', 'massstab', 'buch', 'quelle', 'haiku', 'zelle', 'kinderrechte', 'argument', 'debate', 'wien', 'gruss', 'puls', 'wasser', 'planeten', 'herz', 'magnet', 'wurf', 'jahresringe'];

/** Tafelwand: Ort der Tafelmitte, Blickrichtung in den Raum, halbe Raumbreite, Tiefe */
function wandlage(r: Raum): { x: number; z: number; n: number; hb: number; t: number; offen?: boolean; /** Seite der Tür oder der Fenster, dorthin rücken die Reihen (−1, 0, 1) */ weg?: number } {
  const [x0, z0, x1, z1] = r.box, mx = (x0 + x1) / 2, s = Math.sign(mx), sued = (z0 + z1) / 2 > 22;
  if (r.form === 'arm') return { x: s * 18.2, z: sued ? 56.38 : -11.78, n: sued ? S : 0, hb: 3.18, t: 8.9, offen: !r.stock };
  if (r.form === 'quer') return { x: s * 33.58, z: sued ? 40.25 : 3.65, n: -s * Q, hb: 3.23, t: 9, offen: !r.stock };
  if (r.form === 'seite') return r.tuer && r.tuer.z - z0 < 4.4 ? { x: s * 17.55, z: z1, n: S, hb: 3.5, t: z1 - z0, weg: -s } : { x: s * 17.55, z: z0, n: 0, hb: 3.5, t: z1 - z0, weg: s };
  const a = sued ? z0 : 0.42, e = sued ? 43.48 : z1, ost = r.tuer!.x < mx; // Tafel am Ende, das weiter von der Tür weg ist
  return { x: ost ? x1 : x0, z: (a + e) / 2, n: ost ? -Q : Q, hb: (e - a) / 2, t: x1 - x0 };
}

export function richteEin(b: Bauer, haenge: Haenge, r: Raum) {
  const w = wandlage(r), y = HOEHE[r.stock], saat = r.id.split('').reduce((q, c) => q * 31 + c.charCodeAt(0), 7) % 9973;
  b.versetzt(w.x, y, w.z, w.n, () => {
    if (r.art === 'klasse' || r.art === 'klein') klassenmoebel(b, haenge, w, saat, r.art === 'klein' && w.hb < 2.4, w.offen);
    else if (r.art === 'chemie' || r.art === 'physik') versuch(b, haenge, w, saat, r.art);
    else if (r.art === 'be') zeichensaal(b, haenge, w, saat); else if (r.art === 'werk') werksaal(b, haenge, w);
    else if (r.art === 'wagen') wagen(b, haenge, w); else if (r.art === 'lehrer1') lehrer1(b, haenge, w); else if (r.art === 'lehrer2') lehrer2(b, haenge, w);
  });
}
type Wandlage = ReturnType<typeof wandlage>;

/** Klassenzimmer; ohneRueck: Die Wand gegenüber der Tafel ist schräg oder offen, dort steht nichts */
export function klassenmoebel(b: Bauer, haenge: Haenge, { hb, t, weg = 0 }: { hb: number; t: number; weg?: number }, saat: number, schmal: boolean, ohneRueck = false) {
  const [titel, zeilen] = TAFELN[saat % TAFELN.length], n = t > 8.4 ? (schmal ? 3 : 4) : t > 6.8 ? 3 : 2, art = saat % 3;
  tafel(b, haenge, schmal ? 0.2 : 0.3, 0, 0, 0, schmal ? 2.4 : 3.4, schreibe(titel, zeilen));
  if (!schmal && saat % 2) projektor(b, 0.3, 3.05, 0, 0); uhr(b, -hb + 0.55, 2.85, 0.05, 0, 0.19);
  b.satz(`pult${art}`, schmal ? -0.9 : -1.7, 0, 1.25, 0, () => { tisch(b, 0, 0, 0, 1.4, 0.7, 0xf4f3ee, F.STAHL); stuhl(b, 0, 0, -0.66, S, F.SCHWARZ, F.ALU); computer(b, -0.35, 0.745, 0, S); kram(b, 0.4, 0.745, 0.05, 6); });
  const [platte, bein, sitz, rohr] = [[F.BUCHE, 0x2f62a8, F.BUCHE, 0x2f62a8], [0xf4f3ee, F.STAHL, F.SCHWARZ, F.ALU], [F.ERLE, 0x8a3a34, F.ERLE, 0x8a3a34]][art];
  const reihe = schmal ? [-0.86, 0.86] : [-2.02, 0, 2.02], ab = t < 6 ? 1.3 : t < 9.3 ? 1.42 : 1.55;
  b.satz(`reihen${art}-${n}-${reihe.length}-${ab}`, weg * 0.42, 0, 0, 0, () => reihen(b, 1, 0, t < 6 ? 2.58 : 2.75, n, ab, reihe, platte, bein, sitz, rohr, false, art * 2 + 1, -1));
  // Rückwand: Regal, Karte oder Zettel
  const l = weg ? 2.4 : schmal ? 1.6 : 2, rx = hb - l / 2 - (weg ? 0.35 : 0.06); // neben der Tür bleibt frei
  if (t > 8.4 && !ohneRueck) b.satz(`kasten${art}-${l}`, rx, 0, t - 0.02, S, () => klassenregal(b, 0, 0, 0, 0, l, 5 + art * 6));
  if (!schmal && !ohneRueck) { const bild = [weltkarte, oesterreichkarte][saat % 2](1.9, 1.08); haenge(bild, rx, 1.95, t - 0.03, S); }
  haenge(plakat(BILDER[saat % BILDER.length]), hb - 0.75, 1.85, 0.02);
  if (!schmal) haenge(plakat(BILDER[(saat * 7 + 5) % BILDER.length]), -hb + 0.5, 1.75, 0.02);
  papierkorb(b, hb - 0.4, 0, 0.35, 0x3d444b, saat % 20);
}

/** Drei Laborbänke mit Hockern; im Physiksaal mit Messgeräten statt Kolben */
export function laborbaenke(b: Bauer, ab: number, physik: boolean, L = 4.7) {
  const glas = [0x3fb8ae, 0xd95a72, 0xe8bd3a, 0x7fb64a, 0x8f70c8];
  for (let i = 0; i < 3; i++) {
    const z = i * ab;
    b.box(0, 0.86, z, L, 0.04, 0.78, 0xf6f5f0, { ...deko, rund: 0.012 }); b.kollision(0, 0.45, z, L, 0.9, 0.78, undefined, true);
    for (const k of [-1, 0, 1]) { b.box(k * 1.85, 0, z, 0.62, 0.86, 0.6, physik ? 0x44688e : 0xb03a42, { ...deko, rund: 0.012 }); b.box(k * 1.85, 0.55, z + 0.305, 0.16, 0.02, 0.02, F.ALU, deko); }
    b.box(0, 0.9, z, L, 0.012, 0.05, 0xc4cacc, { ...deko, stoff: 'metall' });
    for (const k of [-0.95, 0.95]) { b.stab([k, 0.9, z], [k, 1.2, z], 0.03, F.ALU, deko); b.stab([k, 1.2, z - 0.01], [k, 1.18, z + 0.16], 0.025, F.ALU, deko); b.zylinder(k + 0.18, 0.9, z, 0.025, 0.03, 0.09, 0xe0b830, { ...deko, seiten: 10 }); }
    for (let k = 0; k < 5; k++) { const x = -1.9 + k * 0.95; b.zylinder(x, 0.56, z + 0.72, 0.17, 0.17, 0.035, F.ERLE, { ...deko, seiten: 22, stoff: 'holz' }); b.stab([x, 0, z + 0.72], [x, 0.56, z + 0.72], 0.05, F.STAHL, deko); b.zylinder(x, 0, z + 0.72, 0.19, 0.2, 0.02, F.STAHL, { ...deko, seiten: 18 }); }
    for (let k = 0; k < 6; k++) {
      const x = -2.05 + k * 0.82, c = glas[(i * 2 + k) % 5];
      if (physik) { // Netzgerät mit Drehknöpfen, Stativ mit Pendel, Federwaage
        if (k % 3 === 0) { b.box(x, 0.9, z + 0.12, 0.34, 0.16, 0.24, 0x4a5158, { ...deko, rund: 0.012 }); b.box(x - 0.06, 0.98, z + 0.243, 0.16, 0.055, 0.004, 0x9fd0b4, deko); for (const q of [0.06, 0.12]) b.zylinder(x + q, 0.95, z + 0.25, 0.016, 0.016, 0.02, 0xd9443a, { ...deko, kippX: Q, seiten: 12 }); }
        else if (k % 3 === 1) { b.box(x, 0.9, z + 0.1, 0.2, 0.02, 0.14, 0x2a2d31, deko); b.stab([x, 0.92, z + 0.1], [x, 1.42, z + 0.1], 0.012, F.ALU, deko); b.stab([x, 1.4, z + 0.1], [x + 0.16, 1.4, z + 0.1], 0.01, F.ALU, deko); b.stab([x + 0.15, 1.4, z + 0.1], [x + 0.15, 1.1, z + 0.1], 0.004, 0x3a3a3a, deko); b.kugel(x + 0.15, 1.08, z + 0.1, 0.03, 0xb9bdc0, { ...deko, fein: 2 }); }
      } else if ((k + i) % 3 === 0) mikroskop(b, x, 0.9, z + 0.18, (k - 2) * 0.12);
      else { erlenmeyer(b, x, 0.9, z + 0.18, c); if (k % 2) reagenzglaeser(b, x + 0.25, 0.9, z - 0.2, [0, 1, 2, 3, 4].map((q) => glas[(q + k) % 5])); }
    }
  }
}
function versuch(b: Bauer, haenge: Haenge, { hb, t }: Wandlage, saat: number, art: 'chemie' | 'physik') {
  const ph = art === 'physik', ab = t > 10 ? 2.4 : 1.95;
  tafel(b, haenge, 0, 0, 0, 0, 3.8, ph ? schreibe('Das Pendel', ['T = 2π · √(l/g)', 'Hängt T von der Masse ab?']) : schreibe('Säuren und Basen', ['HCl + NaOH → NaCl + H₂O', 'Schutzbrille nicht vergessen!']));
  uhr(b, -hb + 0.55, 2.85, 0.05, 0, 0.19);
  // Lehrer:innentisch, dahinter die Bänke
  b.box(0, 0, 1.55, 3.2, 0.9, 0.75, 0xe9eae6, { ...moebel, stoff: 'glatt' }); b.box(0, 0.9, 1.55, 3.28, 0.035, 0.82, 0x4a4f55, { ...deko, rund: 0.01 });
  b.box(-1.1, 0.935, 1.6, 0.4, 0.012, 0.3, 0xd2d8da, deko); b.stab([-1.1, 0.93, 1.38], [-1.1, 1.2, 1.38], 0.025, F.ALU, deko); computer(b, 1.0, 0.935, 1.55, S);
  b.satz(`labor-${art}`, 0, 0, ph ? 3.4 : 3.7, 0, () => laborbaenke(b, 1.95, ph)); void ab;
  if (t > 11) { b.satz('experiment-regal', hb - 0.25, 0, 12.25, -Q, () => glasschrank(b, 11)); b.satz('experiment-regal', hb - 0.25, 0, 13.5, -Q, () => glasschrank(b, 11)); waschplatz(b, 0, 0, t - 0.09, S); }
  else b.satz('experiment-regal', -hb + 0.9, 0, t - 0.24, S, () => glasschrank(b, 11));
  if (!ph) { const p = periodensystem(); haenge(p, 0, 1.95 + (t > 11 ? 0.5 : 0), t - 0.1, S); }
  haenge(plakat(ph ? 'magnet' : 'ph'), hb - 0.6, 1.8, 0.02); haenge(plakat(ph ? 'wurf' : 'sicher'), -hb + 0.5, 1.7, 0.02); papierkorb(b, hb - 0.4, 0, 0.35, 0x5a6066, saat % 20);
}
/** Verglaster Kasten mit Geräten und Flaschen */
function glasschrank(b: Bauer, saat: number) {
  const r = pseudoZufall(saat); b.box(0, 0, 0, 1.4, 2.05, 0.42, 0xe4e2da, { moebel: true, stoff: 'glatt' }); b.box(0, 0.62, 0.212, 1.3, 1.36, 0.006, 0x59636a, deko);
  for (let e = 0; e < 4; e++) { b.box(0, 0.62 + e * 0.34, 0.25, 1.3, 0.015, 0.08, 0xcfd3d4, deko); for (let k = 0; k < 9; k++) if (r() < 0.75) b.zylinder(-0.56 + k * 0.14, 0.635 + e * 0.34, 0.25, 0.028, 0.04, 0.12 + r() * 0.1, [0x7a4a22, 0xdfe8ea, 0x3f77b5, 0xf4efe2][Math.floor(r() * 4)], { ...deko, seiten: 10 }); }
}

/** Bildnerische Erziehung: große Tische, Hocker, Staffeleien, Trockenregal */
function zeichensaal(b: Bauer, haenge: Haenge, { hb, t }: Wandlage, saat: number) {
  tafel(b, haenge, 0.4, 0, 0, 0, 3, schreibe('Fluchtpunkt', ['Horizont = Augenhöhe', 'Parallelen treffen sich']));
  const n = Math.min(4, Math.floor((t - 3.4) / 1.9)), reihe = hb > 3.6 ? [-1.75, 1.55] : [-1.5, 1.5];
  b.satz(`be-tische${n}-${reihe[1]}`, 0, 0, 2.6, 0, () => {
    const FA = [0xc9502f, 0x3f77b5, 0xe0b63a, 0x4a8a5a, 0x8a5bb0];
    for (let i = 0; i < n; i++) for (const x of reihe) {
      const z = i * 1.9; tisch(b, x, 0, z, 2.2, 0.9, 0xd8c4a0, F.STAHL, 0.76);
      for (const q of [-0.65, 0, 0.65]) for (const k of [-1, 1]) { if ((i * 3 + q * 2 + k + x) % 4 > 2.6) continue; b.zylinder(x + q, 0.46, z + k * 0.72, 0.17, 0.17, 0.035, F.ERLE, { ...deko, seiten: 18, stoff: 'holz' }); b.zylinder(x + q, 0, z + k * 0.72, 0.12, 0.19, 0.46, F.STAHL, { ...deko, seiten: 8 }); }
      for (let k = 0; k < 4; k++) b.box(x - 0.75 + k * 0.5, 0.762, z + (k % 2 ? 0.2 : -0.2), 0.42, 0.003, 0.297, [0xf6f3ea, 0xe8dfca, 0xd9e2e4][(k + i) % 3], { ...deko, drehung: (k - 1.5) * 0.14 });
      for (let k = 0; k < 5; k++) b.zylinder(x - 0.2 + k * 0.1, 0.762, z + (k % 2) * 0.09, 0.026, 0.026, 0.07, FA[(k + i) % 5], { ...deko, seiten: 12 });
      b.zylinder(x + 0.6, 0.762, z, 0.04, 0.035, 0.11, 0xcfe0e4, { ...deko, seiten: 14 }); for (let k = 0; k < 4; k++) b.stab([x + 0.6, 0.78, z], [x + 0.56 + k * 0.03, 1.02, z + 0.03 - k * 0.02], 0.008, [0xb98a52, 0x2a2d31][k % 2], { ...deko, seiten: 5 });
    }
  });
  const staffelei = () => { const H = { ...deko, stoff: 'holz' as const }; for (const s of [-1, 1]) b.stab([s * 0.3, 0, 0.1], [s * 0.06, 1.8, -0.1], 0.04, 0xb98a52, H); b.stab([0, 0, -0.55], [0, 1.6, -0.1], 0.04, 0xb98a52, H); b.box(0, 0.8, 0.06, 0.7, 0.04, 0.1, 0xa87848, H); b.box(0, 0.84, 0.04, 0.6, 0.8, 0.025, 0xf1ece0, { ...deko, kippX: -0.11 }); b.box(0.05, 1.0, 0.062, 0.34, 0.4, 0.006, 0x7f9fb4, { ...deko, kippX: -0.11 }); b.kollision(0, 0.9, -0.15, 0.6, 1.8, 0.6, undefined, true); };
  for (const [x, d] of [[-hb + 0.7, 0.5], [hb - 0.7, -0.5]]) b.satz('staffelei', x, 0, 1.2, d, staffelei);
  // Trockenregal und Waschbecken hinten
  b.satz('trockenregal', hb - 1.2, 0, t - 0.4, S, () => { for (const x of [-0.5, 0.5]) for (const z of [-0.3, 0.3]) b.stab([x, 0, z], [x, 1.7, z], 0.03, F.STAHL, deko); for (let i = 0; i < 14; i++) { b.box(0, 0.15 + i * 0.11, 0, 1, 0.01, 0.62, 0x9aa1a5, deko); if (i % 3) b.box(0.03, 0.162 + i * 0.11, 0.02, 0.62, 0.003, 0.5, [0xf2ead8, 0xc96f52, 0x7fa0b8, 0xe2c066][i % 4], { ...deko, drehung: (i % 5 - 2) * 0.03 }); } b.kollision(0, 0.85, 0, 1.05, 1.7, 0.65, undefined, true); });
  waschplatz(b, -hb + 1.4, 0, t - 0.09, S);
  streuzettel(haenge, 0.2, 1.8, t - 0.1, S, 1.6, 1.0, ARBEITEN, 40 + saat % 9, 1.4);
  haenge(plakat('farbkreis'), -hb + 0.6, 1.95, 0.02); haenge(plakat('perspektive'), hb - 0.6, 1.95, 0.02);
}

/** Technisches und textiles Werken: vier Werkbänke mit Schraubstock, Werkzeugwand, Nähmaschinen am Fenster */
function werksaal(b: Bauer, haenge: Haenge, { hb, t }: Wandlage) {
  tafel(b, haenge, 0, 0, 0, 0, 2.6, schreibe('Schachtel mit Deckel', ['1. Anreißen', '2. Sägen: Hände weg vom Blatt', '3. Schleifen']));
  b.satz('werkbaenke', 0, 0, 2.7, 0, () => {
    for (let i = 0; i < 3; i++) for (const x of [-1.65, 1.65]) {
      const z = i * 2.3, H = { ...deko, stoff: 'holz' as const }; b.box(x, 0.8, z, 1.9, 0.08, 0.9, 0xc49a62, { ...H, rund: 0.01 }); for (const p of [-0.8, 0.8]) for (const q of [-0.35, 0.35]) b.box(x + p, 0, z + q, 0.1, 0.8, 0.1, 0xa87848, H); b.box(x, 0.2, z, 1.6, 0.04, 0.7, 0xa87848, H); b.kollision(x, 0.44, z, 1.9, 0.88, 0.9, undefined, true);
      for (const p of [-1, 1]) { b.box(x + p * 0.7, 0.88, z + p * 0.34, 0.16, 0.12, 0.2, 0x3f5f7a, { ...deko, stoff: 'metall' }); b.stab([x + p * 0.7, 0.93, z + p * 0.44], [x + p * 0.7, 0.93, z + p * 0.6], 0.025, F.ALU, deko); b.stab([x + p * 0.7 - 0.09, 0.93, z + p * 0.59], [x + p * 0.7 + 0.09, 0.93, z + p * 0.59], 0.014, F.ALU, deko); }
      b.box(x + 0.1, 0.88, z - 0.1, 0.5, 0.02, 0.18, 0xe0c394, { ...H, drehung: 0.3 }); b.box(x - 0.3, 0.88, z + 0.15, 0.3, 0.06, 0.05, 0x8a4a2a, { ...H, drehung: -0.4 });
      for (const p of [-0.45, 0.45]) { b.box(x + p, 0.44, z + 0.78, 0.32, 0.04, 0.3, F.ERLE, H); for (const k of [-0.11, 0.11]) b.box(x + p + k, 0, z + 0.78, 0.04, 0.44, 0.24, F.ERLE, H); }
    }
  });
  // Werkzeugwand hinten: Hämmer, Sägen, Zangen auf Lochplatte
  b.satz('werkzeugwand', 1.2, 0, t - 0.1, S, () => {
    b.box(0, 1.0, 0.0, 3, 1.2, 0.04, 0x6f7f74, { ...deko, stoff: 'glatt' }); b.box(0, 0, 0.26, 3, 0.86, 0.5, 0xb98f5c, { ...moebel, stoff: 'holz' }); b.box(0, 0.86, 0.26, 3.04, 0.04, 0.54, 0xc49a62, { ...deko, stoff: 'holz' });
    for (let i = 0; i < 12; i++) { const x = -1.32 + i * 0.24, a = i % 4; if (a === 0) { b.stab([x, 1.3, 0.05], [x, 1.62, 0.05], 0.026, 0xb98a52, deko); b.box(x, 1.62, 0.05, 0.13, 0.04, 0.035, 0x3a3f44, { ...deko, stoff: 'metall' }); } else if (a === 1) { b.box(x, 1.2, 0.035, 0.09, 0.42, 0.006, 0xaab0b3, { ...deko, stoff: 'metall' }); b.box(x, 1.62, 0.04, 0.12, 0.12, 0.03, 0x8a3a2a, { ...deko, rund: 0.012 }); } else if (a === 2) for (const s of [-1, 1]) b.stab([x + s * 0.035, 1.3, 0.05], [x - s * 0.01, 1.52, 0.05], 0.018, 0xc9443a, deko); else { b.stab([x, 1.25, 0.05], [x, 1.44, 0.05], 0.01, 0xaab0b3, deko); b.stab([x, 1.44, 0.05], [x, 1.56, 0.05], 0.03, 0xe0a83a, deko); } }
  });
  // Nähplätze: vier Maschinen an der Seite
  b.satz('naehplatz', -hb + 0.45, 0, 6.2, Q, () => { tisch(b, 0, 0, 0, 3.6, 0.7, 0xf0ede4, F.STAHL); for (let i = 0; i < 4; i++) { const x = -1.35 + i * 0.9; b.box(x, 0.745, 0, 0.4, 0.06, 0.18, 0xe9e7e0, { ...deko, rund: 0.02 }); b.box(x + 0.14, 0.8, 0, 0.11, 0.24, 0.13, 0xe9e7e0, { ...deko, rund: 0.03 }); b.box(x - 0.02, 0.98, 0, 0.36, 0.09, 0.12, 0xe9e7e0, { ...deko, rund: 0.03 }); b.zylinder(x + 0.2, 0.86, 0.075, 0.04, 0.04, 0.02, 0x8d9599, { ...deko, kippX: Q, seiten: 16 }); b.box(x - 0.1, 0.75, 0.2, 0.3, 0.012, 0.24, [0x8a3a4a, 0x3f6f8a, 0xb99a4a, 0x5a7a4a][i], { ...deko, stoff: 'gewebe', drehung: 0.2 * (i - 1.5) }); stuhl(b, x, 0, 0.62, 0, F.ERLE, F.STAHL); } });
  (['leinwand', 'koeper', 'kreuzstich', 'blaudruck'] as Plakat[]).forEach((n, i) => haenge(plakat(n), (i < 2 ? -hb + 0.55 + i * 0.75 : hb - 0.55 - (i - 2) * 0.75), 1.75, 0.02));
  korktafel(b, haenge, -2.2, 1.72, t - 0.1, S, 1.5, 1.0, ZETTEL, 61);
}

/** Laptop- und iPad-Wägen */
function wagen(b: Bauer, haenge: Haenge, { hb, t }: Wandlage) {
  const w = (tab: boolean) => () => {
    b.box(0, 0.12, 0, 0.72, 0.9, 0.56, tab ? 0xdfe2e3 : 0x4a525a, { ...moebel, stoff: 'metall', rund: 0.02 }); b.box(0, 1.02, 0, 0.76, 0.03, 0.6, 0x2a2d31, deko);
    for (const s of [-1, 1]) { b.box(s * 0.18, 0.17, 0.284, 0.34, 0.8, 0.012, tab ? 0xc9cdcf : 0x5a636c, { ...deko, stoff: 'metall' }); for (let i = 0; i < 5; i++) b.box(s * 0.18, 0.24 + i * 0.035, 0.292, 0.22, 0.012, 0.004, 0x23272b, deko); for (const z of [-0.2, 0.2]) b.zylinder(s * 0.28, 0.02, z, 0.055, 0.055, 0.05, 0x1c1d20, { ...deko, kippZ: Q, seiten: 14 }); }
    b.stab([-0.3, 1.0, -0.34], [0.3, 1.0, -0.34], 0.03, F.ALU, deko); b.kugel(0.28, 0.9, 0.296, 0.012, 0x58d06a, { ...deko, art: 'leucht', fein: 0 });
  };
  for (let i = 0; i < 6; i++) b.satz(i % 2 ? 'wagen-tablet' : 'wagen-laptop', -hb + 0.8 + i * 0.92, 0, 0.5, 0, w(!!(i % 2)));
  haenge(schild(['Laptops', 'bitte einstecken!'], 1.4, 0.5, '#3f77b5'), -1, 1.9, 0.02); haenge(schild(['iPads', 'Liste unterschreiben'], 1.4, 0.5, '#4a525a'), 1.2, 1.9, 0.02);
  tisch(b, 0.4, 0, 3.4, 1.6, 0.8, F.BUCHE, F.STAHL); stuhl(b, 0.4, 0, 4.1, 0, F.SCHWARZ, F.ALU); computer(b, 0.1, 0.745, 3.4, 0); for (let i = 0; i < 4; i++) b.box(0.85, 0.745 + i * 0.022, 3.4, 0.33, 0.02, 0.23, i % 2 ? 0x8d959b : 0x3a4046, { ...deko, rund: 0.008, drehung: i * 0.05 });
  b.satz('experiment-regal', hb - 0.25, 0, 5.6, -Q, () => glasschrank(b, 11)); regal(b, -hb + 0.17, 0, 4.4, 2.4, 'z', false, 1.9, pseudoZufall(23)); void t;
}

/** Lehrer:innenzimmer 1: großer Tisch, Fächer, Kaffee-Ecke */
function lehrer1(b: Bauer, haenge: Haenge, { hb, t }: Wandlage) {
  const r = pseudoZufall(31), O = -Q;
  for (const x of [-1.35, 1.35]) { tisch(b, x, 0, 4.2, 1.3, 3.4, F.BUCHE, F.STAHL); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { if (s * x < 0 && i % 2) continue; stuhl(b, x + s * 0.92, 0, 2.95 + i * 0.84, s > 0 ? Q : O, 0x3b4654, F.ALU); } for (let i = 0; i < 5; i++) kram(b, x + (i % 2 ? 0.32 : -0.32), 0.745, 2.8 + i * 0.68, i + 2 + (x > 0 ? 5 : 0)); }
  // Fächer mit Zetteln an der Längsseite (ohne Sperre steckte die Kamera im Regal)
  b.versetzt(-hb + 0.02, 0, 6.6, Q, () => {
    merke('postfach', 0, 0, 0.4, 1.3); b.kollision(0, 1.525, 0.17, 3.2, 1.35, 0.32, undefined, true); b.box(0, 0.85, 0.17, 3.2, 1.35, 0.32, F.ERLE, { ...deko, stoff: 'holz' }); b.box(0, 0, 0.2, 3.2, 0.85, 0.4, 0xe9e5da, moebel);
    for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) { const x = -1.4 + i * 0.35, q = 0.9 + k * 0.215; b.box(x, q, 0.335, 0.31, 0.185, 0.01, 0x3a2c1e, deko); if (r() < 0.75) b.box(x, q + 0.004, 0.335, 0.24, 0.02 + r() * 0.07, 0.02, [0xfdfdfa, 0xf4e6b8, 0xdfeaf2][Math.floor(r() * 3)], deko); }
  });
  // Kaffee-Ecke am Giebel
  b.box(-0.5, 0, 0.31, 3.4, 0.88, 0.58, 0xe9e5da, moebel); b.box(-0.5, 0.88, 0.31, 3.45, 0.04, 0.62, 0x4a4f55, { ...deko, rund: 0.01 });
  kaffeemaschine(b, -1.6, 0.92, 0.3, 0); for (let i = 0; i < 6; i++) haeferl(b, -0.6 + (i % 3) * 0.14, 0.92, 0.28 + Math.floor(i / 3) * 0.13, i * 1.9, [0xf1efe8, 0xbf5f3f, 0x44709f, 0xc9973c, 0x4b8267, 0xf1efe8][i]);
  kuehlschrank(b, 2.3, 0, 0.36, 0); merke('kaffeemaschine', -1.6, 0, 0.4, 1.1); merke('tassen', -0.5, 0, 0.4, 1); merke('kuehlschrank', 2.3, 0, 0.5, 1.2);
  haenge(plakat('laerm'), 1.2, 1.85, 0.02); uhr(b, 0, 2.8, 0.05, 0, 0.2); korktafel(b, haenge, -1.2, 1.8, 0.02, 0, 1.6, 1.0, ZETTEL, 71); void t;
}
/** Lehrer:innenzimmer 2: Arbeitsplätze am Fenster, Sofas, Bücherwand */
function lehrer2(b: Bauer, haenge: Haenge, { hb, t }: Wandlage) {
  for (const s of [-1, 1]) { tisch(b, s * (hb - 0.8), 0, 3.6, 0.75, 5, F.BUCHE, F.STAHL); for (let i = 0; i < 3; i++) { const z = 1.9 + i * 1.65; computer(b, s * (hb - 0.75), 0.745, z, s > 0 ? -Q : Q); drehsessel(b, s * (hb - 1.55), 0, z, s > 0 ? -Q : Q); if (i % 2) kram(b, s * (hb - 0.85), 0.745, z + 0.75, i + 3); } }
  regal(b, 0, 0, 0.18, 4.4, 'x', false, 2.1, pseudoZufall(57));
  sofa(b, 2.2, 0, t - 1.5, 0, 1.9, 0x8a4a3a); sofa(b, -1.8, 0, t - 1.9, -Q, 1.7, 0x3f6f6a);
  b.box(0, 0.36, 5.0, 1.1, 0.04, 0.6, F.ERLE, { ...deko, stoff: 'holz' }); b.box(0, 0, 5.0, 0.9, 0.36, 0.4, 0x4a4f55, moebel); zettel(haenge, -hb + 2.6, 1.7, t - 0.03, S, [[2, 0, 0.1, 0.02, 1.35], [17, 0.3, -0.1, -0.05, 0.8]]); uhr(b, 0, 2.8, 0.05, 0, 0.2);
  void UNTERRICHT;
}
