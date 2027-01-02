// Alles rund um die Schule: Vorplatz, Universität Schmelz mit Laufbahn, Hartplatz,
// Schulgarten, Kleingärten, Straßen und Häuser. Lage nach offenen Kartendaten
// (siehe karte.ts); Vorplatz-Möbel und Garten sind für das Spiel erfunden.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Bauer, bildflaeche, NICHT_DRAUF, pseudoZufall, schild, SCHRIFT, type BauOpt } from './bauer';
import { geraetehuette, glashaus, kompost, laternenmast, lattenzaun, regentonne, TISCHHOEHE, wartehaus } from './geraete';
import { luft as atme } from '../kern/luft';
import { Baeume, Gras, type Baum } from './baeume';
import { schneespuren } from './schneespuren';
import { bodenPhysik, Lagen, wiese } from './boden';
import { bienenstock, fahrrad, mistkuebel, seerosen, stein, teichwasser, vogelscheuche } from './dinge';
import { baueHaeuser } from './haeuser';
import { heckenzug } from './hecken';
import type { Himmel } from './himmel';
import { ladeBild, ladeKarte, Maske, type Karte, type P2 } from './karte';
import { gemeinsam, LAMPEN } from './stoffe';
import { HARTPLATZ, STADION } from './masse';
import { merke } from './stellen';
import { korb, sportplatz, sportplatzBaeume } from './sportplatz';
import { lichterkette, blumen, schneemann } from './schmuck';
import { linienNetz } from './linien';
import { bepflanze, staude, topfpflanze } from './pflanzen';
import type { Jahreszeit } from './jahr';
import { jahreszeit } from '../kern/stand';

const flach: BauOpt = { kollision: false, schatten: false, verlauf: false };
const deko: BauOpt = { kollision: false };
const moebel: BauOpt = { moebel: true };

/** Punkt auf der Laufbahn: r = Kurvenradius, t = 0..1 gegen den Uhrzeigersinn ab dem Ziel */
export function bahnPunkt(r: number, t: number): [number, number] {
  const { gerade, zN, zS, x: X } = STADION;
  const lb = Math.PI * r, ges = 2 * gerade + 2 * lb;
  let d = (((t % 1) + 1) % 1) * ges;
  if (d < gerade) return [X + r, zN - d];
  d -= gerade;
  if (d < lb) { const a = -(d / lb) * Math.PI; return [X + r * Math.cos(a), zS + r * Math.sin(a)]; }
  d -= lb;
  if (d < gerade) return [X - r, zS + d];
  d -= gerade;
  const a = Math.PI - (d / lb) * Math.PI;
  return [X + r * Math.cos(a), zN + r * Math.sin(a)];
}

/** Mittellinie der Hauptstraße „Auf der Schmelz“ (für den Bus) */
export const HAUPTSTRASSE: P2[] = [[-190, -200], [-190.5, -120], [-191, -59], [-190.5, -30], [-186, 4], [-174, 38], [-153, 68], [-124, 88], [-92, 97], [-64, 101], [-26, 111], [10, 125], [30, 141], [44, 168], [44.7, 208]];

export interface Draussen { gruppe: THREE.Group; update: (p: THREE.Vector3) => void; schattenWeit: (an: boolean) => void }

/** Karte und Luftbild schon beim Start anfordern. */
export const ladeDraussen = () => Promise.all([ladeKarte(), ladeBild('daten/boden.jpg')]);

/** Stämme (x, z, Höhe) und Laternen für alle, die fliegen */
export let BAUMORTE: readonly Baum[] = []; export const LATERNENORTE: [number, number][] = [];
/** Liegt hier Wiese (im Winter Schnee) und kein Weg oder Platz? */
export let aufWiese: (x: number, z: number) => boolean = () => false;
export async function baueUmgebung(b: Bauer, physik: RAPIER.World, himmel: Himmel, renderer: THREE.WebGLRenderer, daten = ladeDraussen()): Promise<Draussen> {
  const [karte, luft] = await daten;
  const zeit = jahreszeit(), winter = zeit === 'winter', zufall = pseudoZufall(15), gruppe = new THREE.Group(), lagen = new Lagen(), maske = new Maske();
  bodenPhysik(physik);
  karte.huetten = karte.huetten.filter(([x, z]) => Math.abs(x) > 19 || z < 82 || z > 116); // Dort liegt im Spiel der Schulgarten
  gruppe.add(wiese(luft, zeit), baueHaeuser(karte, physik, winter));
  await atme(); wegeUndPlaetze(lagen, maske, karte, winter); await atme();
  const aussen = (f: () => void) => { b.in('aussen', 'matt', f); return atme(); };
  await aussen(() => { LAMPEN.length = 0; vorplatz(b, lagen, winter); });
  await aussen(() => { universitaet(b, lagen, gruppe, winter); sportplatz(b, lagen, gruppe, zeit); sportplaetze(b, karte); });
  await aussen(() => schulgarten(b, gruppe, zeit));
  for (const g = kleingaerten(b, karte, zufall, winter); ;) { let fertig = false; await aussen(() => { fertig = !!g.next().done; }); if (fertig) break; }
  await aussen(() => {
    haltestelle(b, gruppe); laternen(b, himmel);
    if (winter) { lichterkette(b, CHRISTBAUM); b.kollisionRund(CHRISTBAUM[0], 0, CHRISTBAUM[1], 1.55, 5); }
  });
  if (winter) for (const g of FUSSSPUREN) lagen.fussspur(g, zufall);
  gruppe.add(lagen.fertig()); await atme();
  const liste = sportplatzBaeume(baumliste(karte), zeit).concat(winter ? [CHRISTBAUM] : []), baeume = new Baeume(renderer, physik, liste, zeit), gras = new Gras(maske, zeit, liste);
  BAUMORTE = liste;
  for (const [x, z] of liste) if (x > -140 && x < 60 && z > -60 && z < 125) merke('baum', x, 0, z, 1.4);
  gemeinsam.uMaske.value = maske.textur(); aufWiese = (x, z) => maske.frei(x, z);
  if (winter) gruppe.add(schneespuren(aufWiese, liste));
  gruppe.add(baeume.gruppe, gras.gruppe); huegel(gruppe, winter);
  return { gruppe, update: (p) => { baeume.update(p); gras.update(p); }, schattenWeit: (an) => baeume.schattenWeit(an) };
}

/** Wo jemand quer durch den Schnee gegangen ist */
const FUSSSPUREN: P2[][] = [
  [[-6, -72], [-12, -84], [-9, -101], [-22, -120], [-19, -150]], [[-30, -78], [-20, -90], [-13, -99], [2, -112]], [[8, -84], [-4, -92], [-16, -96], [-34, -112]],
  [[1.5, -24.5], [4, -31], [2.5, -38], [6, -45]], [[-16.5, -19.5], [-19, -15], [-23, -12.5]], [[17, -21], [20, -15.5], [25, -12]], [[-24, -26], [-30, -33], [-29, -42]], [[27, 57], [30, 66], [29, 78]],
];
/** Der Christbaum am Vorplatz ist eine echte Tanne mit Lichterkette */
const CHRISTBAUM: [number, number, number, number] = [11.5, -14.5, 6.2, 1];

// ---------- Bäume aus Kataster und Luftbild ----------
function baumliste(k: Karte): Baum[] {
  const { x: sx } = STADION, frei = (x: number, z: number) => {
    if (Math.abs(x) < 34 && z > -3 && z < 62) return false; // Haus
    if (Math.abs(x) < 17.5 && z > 55 && z < 114) return false; // Turnsaal und Garten
    if (Math.abs(x) < 15.5 && z > -23 && z < 0) return false; // Vorplatz
    if (Math.abs(x - sx) < 45 && z < -34 && z > -216) return Math.hypot(Math.max(0, Math.abs(x - sx) - 0), Math.max(0, -80 - z > 0 && z > -170 ? 0 : z > -80 ? z + 80 : -170 - z)) > 47;
    if (Math.abs(x - HARTPLATZ.x) < HARTPLATZ.b / 2 + 0.2 && Math.abs(z - HARTPLATZ.z) < HARTPLATZ.l / 2 + 0.5) return false;
    for (let i = 1; i < HAUPTSTRASSE.length; i++) { // auf der Fahrbahn steht kein Baum
      const [ax, az] = HAUPTSTRASSE[i - 1], [ex, ez] = HAUPTSTRASSE[i], l2 = (ex - ax) ** 2 + (ez - az) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (ex - ax) + (z - az) * (ez - az)) / l2));
      if (Math.hypot(x - ax - t * (ex - ax), z - az - t * (ez - az)) < 4.9) return false;
    }
    return !(x > 47 && x < 54 && z > -30 && z < 120 && Math.abs(x - 51) < 1.6);
  };
  return k.baeume.filter(([x, z]) => frei(x, z)).map(([x, z, h, a]) => [x, z, Math.max(3.2, Math.min(h, 21)), a]);
}

// ---------- Straßen, Wege, Plätze ----------
const ASPHALT = 0x77736c, WEG = 0xb9b2a4, TARTAN = 0xb5533f;
function wegeUndPlaetze(l: Lagen, m: Maske, k: Karte, winter: boolean) {
  const s = (f: number) => (winter ? new THREE.Color(f).lerp(new THREE.Color(0xe6ebef), 0.45).getHex() : f);
  for (const h of k.haeuser) m.flaeche(h.g); for (const [x, z, b, t, w] of k.huetten) { const c = Math.cos(w), q = Math.sin(w); m.flaeche(([[-b, -t], [b, -t], [b, t], [-b, t]] as P2[]).map(([p, r]) => [x + (p * c - r * q) / 1.9, z + (p * q + r * c) / 1.9])); }
  m.rechteck(-34, -2, 34, 60); m.rechteck(HARTPLATZ.x - HARTPLATZ.b / 2, HARTPLATZ.z - HARTPLATZ.l / 2, HARTPLATZ.x + HARTPLATZ.b / 2, HARTPLATZ.z + HARTPLATZ.l / 2); m.rechteck(-12, 55, 12, 84.5);
  for (const p of k.plaetze) {
    if (/track|swimming/.test(p.art) || (p.art === 'soccer' && p.g.some(([x, z]) => x > -52 && x < 24 && z > -178 && z < -68)) || (p.art === 'multi' && p.g.some(([x, z]) => x < -62 && x > -102 && z > 0 && z < 67))) continue;
    if (p.art === 'athletics' && p.g.some(([x, z]) => x > -60 && x < 40 && z > -205 && z < -44)) continue;
    const [f, st] = /soccer|hockey/.test(p.art) ? [0x5f8a3e, 'gras'] : p.belag === 'sand' ? [0xd9c08e, 'erde'] : p.art === 'playground' ? [0xc2ab80, 'erde'] : p.belag === 'concrete' ? [0x9a9a96, 'beton'] : p.belag === 'clay' ? [0xb8704a, 'erde'] : p.art === 'tennis' ? [0x4a7f9a, 'tartan'] : p.g.some(([x]) => x > 100) && p.art === 'multi' ? [0x3f6f42, 'gras'] : [TARTAN, 'tartan'];
    l.flaeche(p.g, winter && f !== TARTAN ? s(f as number) : (f as number), st as 'gras', 2.5); if (st !== 'gras' || p.belag !== 'grass') m.flaeche(p.g);
  }
  for (const w of k.wege) {
    if (w.k === 1) {
      const breit = w.b > 6;
      if (breit) { l.band(w.g, w.b + 5.4, s(0xa9a59c), 'beton', 4); l.band(w.g, w.b + 0.35, s(0xc9c5ba), 'beton', 5); m.band(w.g, w.b + 5.6); }
      l.band(w.g, w.b, s(ASPHALT), 'asphalt', 6); m.band(w.g, w.b + 0.3);
      if (breit) striche(l, w.g);
    } else { l.band(w.g, w.b, s(WEG), 'kies', w.b > 4 ? 2 : 3); m.band(w.g, w.b + 0.2); }
  }
  // Zufahrt vor dem Haus, Vorplatz mit Pflaster und Rautenband
  l.rechteck(0, -10, 31, 19, s(0x9f9a90), 'pflaster', 7); l.rechteck(0, -21, 9, 4, s(0x9f9a90), 'pflaster', 7); m.rechteck(-15.5, -23, 15.5, 0);
  // Taktile Leitlinie zum Eingang: helle Platten mit Rillen
  l.rechteck(0, -12.2, 0.3, 17.4, winter ? 0xd2cfc6 : 0xc9c6bd, 'beton', 8);
  for (const x of [-0.09, -0.03, 0.03, 0.09]) l.rechteck(x, -12.2, 0.018, 17.4, 0x827e76, 'beton', 9);
  l.band([[-160, -23.5], [54, -23.5]], 3.4, s(WEG), 'kies', 4); m.band([[-160, -23.5], [54, -23.5]], 3.6);
  // Schulgarten
  l.rechteck(0, 86.6, 13, 5, s(0x9f9a90), 'pflaster', 7); m.rechteck(-6.5, 84, 6.5, 89.2);
  // Innerhalb des Zauns ist Garten, auch wenn auf der Karte dort die Straße verläuft
  m.wiese(-17.5, 97, 17.5, 112.6);
  // Kieswege zwischen den Beeten, dazwischen Wiese
  for (const [x, z, br, t] of [[0, 95.4, 3, 7.2], [0, 111, 3, 5], [0, 95.8, 30, 1.7], [0, 105.4, 30, 1.7], [-8, 100.6, 1.7, 10], [8, 100.6, 1.7, 10]]) { l.rechteck(x, z, br, t, s(0xcbb387), 'erde', 6.9); m.rechteck(x - br / 2, z - t / 2, x + br / 2, z + t / 2); }
  for (const [x, z] of [[-10.5, 94], [-10.5, 97.6], [-5.4, 97.6], [10.5, 97.6], [5.4, 97.6], [10.5, 107.5], [5.4, 107.5], [-5.4, 107.5]]) m.rechteck(x - 1.8, z - 0.8, x + 1.8, z + 0.8);
  m.rechteck(-15.2, 102, -9.6, 109); m.rechteck(-2.9, 99.8, 2.5, 105.2); m.rechteck(11.5, 89.3, 15.5, 92.7); // unter dem Asphalt: Auf gleicher Ebene kämpfen beide um jeden Bildpunkt (am Handy Flimmern in Blöcken). Bis unter die Straße hinein, sonst bleibt ein Streifen Wiese
  l.band([[-33, 86.4], [17, 86.4], [48, 86.4]], 3.4, s(WEG), 'kies', 5.5); m.band([[-33, 86.4], [48, 86.4]], 3.6);
}
function striche(l: Lagen, g: P2[]) {
  let rest = 0;
  for (let i = 0; i < g.length - 1; i++) { const [a, e] = [g[i], g[i + 1]], d = Math.hypot(e[0] - a[0], e[1] - a[1]), u: P2 = [(e[0] - a[0]) / d, (e[1] - a[1]) / d]; let t = rest; for (; t + 2.5 < d; t += 7) l.band([[a[0] + u[0] * t, a[1] + u[1] * t], [a[0] + u[0] * (t + 2.5), a[1] + u[1] * (t + 2.5)]], 0.13, 0xe9e7de, 'putz', 6.5); /* zwischen Asphalt und Pflaster: Auf dem Vorplatz deckt das Pflaster die Linie zu */ rest = Math.max(0, t - d); }
}

// ---------- Vorplatz ----------
function vorplatz(b: Bauer, l: Lagen, winter: boolean) {
  // Radständer mit Rädern
  const buegel = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -0.45], [0, 0.4, -0.45], [0, 0.66, -0.44], [0, 0.76, -0.34], [0, 0.77, 0], [0, 0.76, 0.34], [0, 0.66, 0.44], [0, 0.4, 0.45], [0, 0, 0.45]].map((p) => new THREE.Vector3(...p))), 40, 0.024, 10);
  for (let i = 0; i < 6; i++) {
    const x = -14.6 + i * 0.95;
    b.form(buegel, new THREE.Matrix4().makeTranslation(x, 0, -3.45), 0xb8bcc0, { ...deko, stoff: 'metall' });
    if (i % 3 !== 2) fahrrad(b, x + 0.13, -3.42 + (i % 2) * 0.12, [0x9a3b30, 0x2f4f78, 0x2f6a64, 0x2c2f33, 0x7d8a5a][i], i % 2 ? Math.PI : 0, winter, [0.35, -0.22, 0, 0.5, -0.4][i]);
  }
  b.kollision(-12.2, NICHT_DRAUF / 2, -3.45, 5.6, NICHT_DRAUF, 1.4, undefined, true);
  for (const x of [-14.4, -13.4, -11.5, -10.6]) merke('rad', x, 0, -3.4, 0.9);
  // Bänke
  for (const [x, z, d] of [[-10, -12, Math.PI], [10, -9.5, Math.PI], [-6.4, -16.6, -Math.PI / 2], [6.4, -16.6, Math.PI / 2]]) merke('sitz', x, 0, z, 0.6, d, 0.5);
  for (const [x, z, d] of [[-10, -12, 0], [10, -9.5, 0], [-6.4, -16.6, Math.PI / 2], [6.4, -16.6, Math.PI / 2]] as number[][]) {
    b.box(x, 0.42, z, 2, 0.08, 0.5, 0xb07a45, { moebel: true, drehung: d, stoff: 'holz', rund: 0.02 });
    for (const s of [-0.75, 0.75]) b.box(x + Math.cos(d) * s, 0, z - Math.sin(d) * s, 0.1, 0.42, 0.44, 0x5d6b75, { ...deko, drehung: d });
  }
  // Beet mit Stauden am Wegrand
  for (const s of [-1, 1]) {
    b.box(s * 12.8, 0, -17.2, 5, 0.32, 2.2, 0xb9b0a0);
    b.box(s * 12.8, 0.3, -17.2, 4.7, 0.04, 1.9, winter ? 0x5a4a3c : 0x6f5138, { ...flach, stoff: 'erde' });
    blumen(b, s * 12.8, 0.33, -17.2, 4.3, 1.5, 110, winter, s + 9);
    if (winter) { const z = pseudoZufall(s + 50); for (let i = 0; i < 16; i++) { const r = 0.16 + z() * 0.3; l.schnee(s * 12.8 + (z() - 0.5) * (4.7 - 3.6 * r), -17.2 + (z() - 0.5) * Math.max(0.1, 1.9 - 3.6 * r), r, z, 0.345 + (i % 3) * 0.035); } }
  }
  merke('muell', 9.4, 0, -4.2, 0.9); for (const s of [-1, 1]) merke('beet', s * 11.6, 0, -16.3, 0.6);
  if (winter) merke('schneemann', -9.6, 0, -15.2, 1.6);
  // Mistkübel, Anschlagtafel
  mistkuebel(b, 9.4, -4.2, winter);
  // Schneemann im Winter
  if (winter) {
    schneemann(b, -9.6, -15.2); b.kollision(-9.6, 0.75, -15.2, 0.8, 1.5, 0.8, undefined, true);
    // Restschnee: Die Mitte ist geräumt, am Hausfuß, um Beete, Bänke, Baum und Schneemann bleibt er liegen
    const z = pseudoZufall(431), rest = (x: number, y: number, streu: number, n: number, gr = 0.45) => { for (let i = 0; i < n; i++) { const w = z() * 6.283, d = Math.sqrt(z()) * streu; l.schnee(x + Math.cos(w) * d, y + Math.sin(w) * d, gr * (0.45 + z() * 0.8), z); } };
    rest(-9.6, -15.2, 1.25, 26, 0.6); rest(CHRISTBAUM[0], CHRISTBAUM[1], 1.7, 26, 0.6);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 26; i++) rest(s * (4.9 + (i / 25) * 9.6), -1.95 - z() * 0.5, 0.35, 2, 0.4);           // vor den Hecken und am Hausfuß
      for (let i = 0; i < 40; i++) rest(s * (14.9 - z() * z() * 2.6), -4.5 - (i / 39) * 14, 0.45, 2, 0.6);        // zusammengeschoben an den Seiten
      for (let i = 0; i < 14; i++) rest(s * (10.2 + (i / 13) * 5), -15.85, 0.25, 1, 0.42);                       // entlang der Beete
      for (const x of [7.6, 9.5]) rest(s * x, -7.95, 0.7, 5, 0.32);                                               // bei den Pflanztrögen
      rest(s * 6.4, -17.4, 0.5, 5, 0.32);
    }
  }
}


// ---------- Universität Schmelz: Laufbahn, Wiese, Tribüne ----------
function universitaet(b: Bauer, l: Lagen, gruppe: THREE.Group, winter: boolean) {
  const { r: R, zN, zS, x: SX } = STADION, ring = (r: number): P2[] => Array.from({ length: 128 }, (_, i) => bahnPunkt(r, i / 128));
  l.band(ring(R + 1.6), 3.2, winter ? 0xd9dfe2 : 0xb0a996, 'beton', 7, 0, true);
  // Im Winter ist die Bahn geräumt und nass, also dunkler, mit Restschnee vor allem an den Rändern
  l.flaeche(ring(R), winter ? 0x87594d : TARTAN, 'tartan', 8);
  if (winter) { const f = pseudoZufall(78); for (let i = 0; i < 170; i++) { const u = f(), [x, y] = bahnPunkt(R - 10 * u, f()); l.reif(x, y, Math.min(1.2 + f() * 1.3, 0.4 + 6 * Math.min(u, 1 - u)), f); } }
  if (winter) { const z = pseudoZufall(77); for (let i = 0; i < 320; i++) { const u = z() < 0.62 ? (z() < 0.5 ? z() * 0.16 : 1 - z() * 0.16) : z(), [x, y] = bahnPunkt(R - 10 * u, z()); l.schnee(x, y, 0.16 + z() ** 3 * 1.2, z, undefined, true, 0.45 + z() * 0.4); } }
  l.flaeche(ring(R - 10), winter ? 0xe6edf0 : 0x5f8c3c, winter ? 'schnee' : 'gras', 9);
  const fz = (zN + zS) / 2, fl = 100, fb = 58;
  if (!winter) for (let k = 0; k < 10; k += 2) l.rechteck(SX, fz - fl / 2 + (k + 0.5) * 10, fb, 10, 0x6d9a46, 'gras', 10);
  // Bahn- und Feldlinien in einer Textur; im Winter liegt das Feld unter Schnee, dann sind nur die Bahnen zu sehen
  gruppe.add(linienNetz(SX, fz, 2 * R + 0.2, 2 * R + zN - zS + 0.2, 0.019, 0xf0ebe0, ({ stil, li, bogen }) => {
    const g = (zN - zS) / 2, P = Math.PI, tz = fl / 2;
    stil(0.92, 0.07); for (let k = 0; k <= 8; k++) { const r = R - 10 + k * 1.25; li(r, 0, r, g); bogen(0, g, r, 0, P / 2); }
    if (winter) return;
    stil(0.95, 0.13); li(0, tz, fb / 2, tz); li(fb / 2, 0, fb / 2, tz); li(0, 0, fb / 2, 0); bogen(0, 0, 9.15);
    li(0, tz - 16.5, 20, tz - 16.5); li(20, tz - 16.5, 20, tz); li(0, tz - 5.5, 9.15, tz - 5.5); li(9.15, tz - 5.5, 9.15, tz); bogen(0, tz - 11, 9.15, P * 1.205, P * 1.795); bogen(0, tz - 11, 0.06);
  }));
  for (const s of [1, -1]) {
    const tz = fz + (s * fl) / 2;
    tor(b, SX, tz, s, 7.32, 2.44, [0xf4f2ec, 0xf4f2ec], 0xffffff);
  }
  // Tribüne im Osten der Bahn, überdacht
  for (let k = 0; k < 4; k++) { b.box(SX + 48.4 + k * 0.9, 0, -125, 0.9, 0.38 * (k + 1), 44, 0xc2beb4, { stoff: 'beton' }); b.box(SX + 48.5 + k * 0.9, 0.38 * (k + 1), -125, 0.42, 0.07, 43, k % 2 ? 0x2f5f9e : 0x3a78b4, { ...deko, rund: 0.02 }); }
  b.box(SX + 52.05, 0, -125, 0.1, 2.6, 44, 0xb4b8b6, { stoff: 'beton' }); // Rückwand mit Brüstung: Von der obersten Stufe fällt niemand hinten hinunter
  for (let z = -146; z <= -104; z += 7) { b.stab([SX + 52.6, 0, z], [SX + 52.6, 4.6, z], 0.16, 0x7d868b, { ...deko, stoff: 'metall' }); b.stab([SX + 52.6, 4.5, z], [SX + 47.4, 4.1, z], 0.12, 0x7d868b, { ...deko, stoff: 'metall' }); } b.box(SX + 50, 4.35, -125, 5.8, 0.1, 45, 0xdfe3e4, { ...deko, kippZ: 0.075, stoff: 'metall' });
  merke('zielbogen', SX + 31.6, 0, zN - 8, 1.4); for (const z of [-140, -125, -110]) merke('tribuene', SX + 48.2, 0, z, 0.8, Math.PI / 2, 0.45);
  merke('unitafel', 11, 0, -35.2, 1.6);
  // Zielbogen
  l.rechteck(SX + 37, zN - 8, 10, 0.35, 0xf6f3ea, 'putz', 12);
  for (const x of [31.4, 42.6]) b.box(SX + x, 0, zN - 8, 0.24, 4.2, 0.24, 0x24466e, { rund: 0.03 });
  b.box(SX + 37, 3.7, zN - 8, 11.5, 0.9, 0.18, 0x17324a, { ...deko, rund: 0.03 });
  const tafel = (z: string[], x: number, y: number, tz: number, br: number, h: number, d: number, f = '#17324a', v = '#ffd35c') => { const s = schild(z, br, h, f, v); s.position.set(x, y, tz); s.rotation.y = d; gruppe.add(s); };
  tafel(['START · ZIEL'], SX + 37, 4.15, zN - 7.9, 8, 0.8, 0); tafel(['START · ZIEL'], SX + 37, 4.15, zN - 8.1, 8, 0.8, Math.PI);
  // Große Tafel am Zugang, Blick zur Schule
  for (const x of [7.6, 14.4]) b.box(x, 0, -35.2, 0.14, 3.1, 0.14, 0x4b535a, { stoff: 'metall' }); b.box(11, 1.35, -35.2, 7.2, 1.75, 0.1, 0x9e2f2a, { rund: 0.03 });
  tafel(['Universität Schmelz', 'Sport und Bewegung · Laufbahn'], 11, 2.22, -35.13, 6.9, 1.6, 0, '#9e2f2a', '#fff7ea'); tafel(['Universität Schmelz', 'Auf Wiedersehen!'], 11, 2.22, -35.27, 6.9, 1.6, Math.PI, '#9e2f2a', '#fff7ea');
  tafel(['UNIVERSITÄT SCHMELZ'], -70.75, 7.6, -72, 20, 1.5, Math.PI / 2, '#e9e6de', '#1d3557');
  { // Eingang der Universität unter der Tafel: verglaster Windfang mit Vordach
    const ux = -70.9, uz = -72; for (const s of [-1, 1]) { b.zylinder(ux + 2.9, 0, uz + s * 3.6, 0.09, 0.09, 3.15, 0x8f979b, { kollision: true, stoff: 'metall', seiten: 12 }); }
    b.box(ux + 1.6, 3.15, uz, 3.4, 0.22, 8.6, 0x9e2f2a, { stoff: 'metall', rund: 0.03, kollision: false }); if (winter) b.box(ux + 1.6, 3.37, uz, 3.3, 0.09, 8.5, 0xf1f4f7, { stoff: 'schnee', kollision: false, schatten: false });
    for (let i = 0; i < 4; i++) { const z = uz - 2.55 + i * 1.7; b.box(ux + 0.62, 0.12, z, 0.03, 2.9, 1.6, 0x9fb6bd, { art: 'scheibe', kollision: false }); if (i === 1 || i === 2) b.stab([ux + 0.72, 0.95, z + (i === 1 ? 0.62 : -0.62)], [ux + 0.72, 1.45, z + (i === 1 ? 0.62 : -0.62)], 0.035, 0xd5dadc, { ...deko, stoff: 'metall' }); }
    for (let i = 0; i <= 4; i++) b.box(ux + 0.62, 0.02, uz - 3.4 + i * 1.7, 0.09, 3.1, 0.09, 0x4b535a, { stoff: 'metall', kollision: false }); for (const y of [0.02, 2.3, 3.04]) b.box(ux + 0.62, y, uz, 0.09, 0.09, 6.8, 0x4b535a, { stoff: 'metall', kollision: false });
    b.kollision(ux + 0.4, 1.6, uz, 0.6, 3.2, 6.9); b.box(ux + 1.7, 0, uz, 2.2, 0.035, 5, 0x3a3d40, { stoff: 'glatt', kollision: false });
  }
  // Flutlicht, Geländer um die Bahn
  for (const [x, z] of [[47, -75], [-47, -75], [47, -178], [-47, -178]]) { LAMPEN.push(new THREE.Vector4(SX + x * 0.98, 16.4, z, 2)); b.zylinder(SX + x, 0, z, 0.12, 0.24, 17, 0x9aa3a8, { kollision: true, stoff: 'metall' }); for (let i = 0; i < 6; i++) b.box(SX + x + ((i % 3) - 1) * 0.75 * Math.cos(0.7), 16.2 + Math.floor(i / 3) * 0.7, z - Math.sign(x) * ((i % 3) - 1) * 0.75 * Math.sin(0.7), 0.6, 0.5, 0.28, 0xdfe5e6, { ...deko, drehung: Math.sign(x) * 0.7, rund: 0.04 }); }
  const g = ring(R + 3.4); for (let i = 0; i < 128; i += 2) { const [x, z] = g[i], [x2, z2] = g[(i + 2) % 128]; if (z > -62 && x > SX + 8 && x < SX + 46) continue; b.stab([x, 0, z], [x, 1.05, z], 0.05, 0xb9c0c2, { ...deko, stoff: 'metall' }); for (const y of [0.55, 1.05]) b.stab([x, y, z], [x2, y, z2], 0.04, 0xb9c0c2, { ...deko, stoff: 'metall' }); }
}

/** Fußballtor mit Netz */
function tor(b: Bauer, x: number, z: number, s: number, w: number, h: number, f: [number, number], netz: number, tiefe = 1.6) {
  merke('tor', x, 0, z, 1.2, s > 0 ? 0 : Math.PI, w);
  const n = Math.round(h / 0.4), q = Math.round(w / 0.4);
  for (const e of [-1, 1]) { for (let i = 0; i < n; i++) b.zylinder(x + (e * w) / 2, (i * h) / n, z, 0.055, 0.055, h / n, f[i % 2], { ...deko, seiten: 12, verlauf: false }); b.kollision(x + (e * w) / 2, h / 2, z, 0.14, h, 0.14, undefined, true); b.stab([x + (e * w) / 2, h, z], [x + (e * w) / 2, 0.02, z + s * tiefe], 0.045, 0xd9dcdc, deko); b.stab([x + (e * w) / 2, 0.03, z], [x + (e * w) / 2, 0.03, z + s * tiefe], 0.045, 0xd9dcdc, deko); }
  b.kollision(x, h / 2, z + s * tiefe * 0.62, w, h, tiefe * 0.38, undefined, true); for (const e of [-1, 1]) b.kollision(x + (e * w) / 2, h / 2, z + s * tiefe * 0.4, 0.1, h, tiefe * 0.8, undefined, true); // das Netz hält von hinten, von vorne und an den Seiten
  for (let i = 0; i < q; i++) b.stab([x - w / 2 + (i * w) / q, h, z], [x - w / 2 + ((i + 1) * w) / q, h, z], 0.11, f[i % 2], { ...deko, seiten: 12 });
  const O: BauOpt = { ...deko, schatten: false }, m = Math.round(w / 0.22);
  for (let i = 0; i <= m; i++) b.stab([x - w / 2 + (i * w) / m, h, z], [x - w / 2 + (i * w) / m, 0.02, z + s * tiefe], 0.012, netz, { ...O, seiten: 3 });
  for (let i = 0; i <= 11; i++) { const t = i / 11, y = h * (1 - t), zz = z + s * tiefe * t; b.stab([x - w / 2, y, zz], [x + w / 2, y, zz], 0.012, netz, { ...O, seiten: 3 }); for (const e of [-1, 1]) b.stab([x + (e * w) / 2, y, zz], [x + (e * w) / 2, y, z], 0.012, netz, { ...O, seiten: 3 }); }
}

// ---------- Beachvolleyball, Basketball, Spielplatz im Westen ----------
function sportplaetze(b: Bauer, k: Karte) {
  for (const p of k.plaetze) {
    const x = p.g.map((q) => q[0]), z = p.g.map((q) => q[1]), [x0, x1, z0, z1] = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (p.art === 'beachvolleyball') for (let i = 0, n = Math.max(1, Math.round((x1 - x0) / 16)); i < n; i++) {
      const cx = n > 1 ? x0 + ((i + 0.5) * (x1 - x0)) / n : mx, quer = z1 - z0 > 12; const P = (s: number, y: number): number[] => (quer ? [cx + s * 4.6, y, mz] : [mx, y, mz + s * 4]);
      for (const s of [-1, 1]) { b.stab(P(s, 0), P(s, 2.5), 0.1, 0x2f62a8, deko); b.kollision(P(s, 0)[0], 1.2, P(s, 0)[2], 0.15, 2.4, 0.15, undefined, true); } for (const y of [1.45, 2.43]) b.stab(P(-1, y), P(1, y), 0.05, 0xf4d84a, deko); for (let q = 0; q <= 22; q++) b.stab(P(-1 + q / 11, 1.45), P(-1 + q / 11, 2.43), 0.012, 0x33383d, { ...deko, seiten: 3, schatten: false }); for (let q = 1; q < 5; q++) b.stab(P(-1, 1.45 + q * 0.2), P(1, 1.45 + q * 0.2), 0.012, 0x33383d, { ...deko, seiten: 3, schatten: false });
    }
    if (p.art === 'basketball' && x1 < 0) for (const s of [-1, 1]) korb(b, mx, mz + s * 0.1 * (z1 - z0), s);
    if (p.art === 'playground' && x0 > -190 && x1 < 60) { // Rutsche, Schaukel, Sandkiste
      merke('rutsche', mx - 1.6, 0, mz, 1.2);
      const r = 0xd8482c, g = 0xf0b63a, bl = 0x2f77b5;
      b.box(mx, 1.5, mz, 1.6, 0.1, 1.6, 0xb58a5a, { stoff: 'holz' }); for (const [e, f] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) b.box(mx + e, 0, mz + f, 0.12, 3, 0.12, 0x8a5f38, { ...moebel, stoff: 'holz' }); b.box(mx, 3, mz - 0.45, 2, 0.06, 1.15, r, { ...deko, kippX: -0.6 }); b.box(mx, 3, mz + 0.45, 2, 0.06, 1.15, r, { ...deko, kippX: 0.6 });
      b.box(mx + 2.35, 0.75, mz, 3.3, 0.05, 0.6, g, { ...moebel, kippZ: -0.46 }); for (const s of [-0.3, 0.3]) b.box(mx + 2.35, 0.78, mz + s, 3.3, 0.18, 0.04, g, { ...deko, kippZ: -0.46 }); for (let i = 0; i < 5; i++) b.stab([mx - 0.95 - i * 0.02, 0.3 + i * 0.28, mz - 0.4], [mx - 0.95 - i * 0.02, 0.3 + i * 0.28, mz + 0.4], 0.05, bl, deko);
      for (const s of [-2, 2]) for (const f of [-0.9, 0.9]) b.stab([mx + s, 0, mz + 6 + f], [mx + s, 2.5, mz + 6], 0.09, bl, deko); b.stab([mx - 2, 2.5, mz + 6], [mx + 2, 2.5, mz + 6], 0.09, bl, deko); for (const s of [-0.9, 0.9]) { for (const e of [-0.22, 0.22]) b.stab([mx + s + e, 0.5, mz + 6.1], [mx + s + e, 2.5, mz + 6], 0.018, 0x2a2d31, deko); b.box(mx + s, 0.47, mz + 6.1, 0.5, 0.05, 0.2, 0x22252c, deko); }
    }
  }
}

// ---------- Schulgarten hinter dem Turnsaal ----------
function schulgarten(b: Bauer, gruppe: THREE.Group, zeit: Jahreszeit) {
  const r = pseudoZufall(5), winter = zeit === 'winter';
  // Hochbeete aus Paletten
  const beet = (x: number, z: number, art: number) => {
    b.box(x, 0, z, 3.36, 0.6, 1.36, 0x7a5a38, { ...deko, stoff: 'holz' }); for (const s of [-1, 1]) { b.box(x, 0.46, z + s * 0.69, 3.42, 0.24, 0.05, 0xa87f52, { ...deko, stoff: 'holz' }); b.box(x + s * 1.69, 0.46, z, 0.05, 0.24, 1.36, 0xa87f52, { ...deko, stoff: 'holz' }); } b.kollision(x, NICHT_DRAUF / 2, z, 3.4, NICHT_DRAUF, 1.4, undefined, true);
    for (let k = 0; k < 3; k++) b.box(x, 0.06 + k * 0.2, z, 3.46, 0.12, 1.46, k % 2 ? 0xa87f52 : 0xb58c5e, { ...deko, stoff: 'holz' });
    for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + p * 1.7, 0, z + q * 0.7, 0.1, 0.72, 0.1, 0x8f6b43, { ...deko, stoff: 'holz' });
    b.box(x, 0.6, z, 3.34, 0.05, 1.34, winter ? 0xe9eef2 : 0x4a3524, { ...flach, stoff: winter ? 'schnee' : 'erde' });
    bepflanze(b, x, 0.64, z, art, zeit, Math.round(x * 2 + z));
  };
  [[-10.5, 94, 0], [-10.5, 97.6, 2], [-5.4, 97.6, 1], [10.5, 97.6, 3], [5.4, 97.6, 0], [10.5, 107.5, 2], [5.4, 107.5, 1], [-5.4, 107.5, 3]].forEach(([x, z, a]) => beet(x, z, a));
  for (const [x, z] of [[-10.5, 94], [-5.4, 97.6], [10.5, 97.6], [5.4, 107.5]]) merke('hochbeet', x, 0, z + 0.7, 0.8);
  merke('huette', 11.6, 0, 91, 1.2); merke('glashaus', -9.9, 0, 105.5, 1.2); for (let i = 0; i < 3; i++) merke('bienen', 11 + i * 1.7, 0, 103.2, 0.9);
  merke('teich', -0.2, 0, 100.2, 0.4); merke('teich', 2.1, 0, 102.5, 0.4); merke('tonne', 11.2, 0, 93.4, 1); merke('kompost', 14.8, 0, 96, 0.9); merke('scheuche', -7.8, 0, 110.4, 1.6); merke('gartenzaun', 4, 0, 112.4, 0.9);
  // Gerätehütte
  geraetehuette(b, 13.5, 91, winter);
  // Gewächshaus
  glashaus(b, -12.4, 105.5, winter).forEach(([x, z], i) => { b.zylinder(x, TISCHHOEHE, z, 0.13, 0.095, 0.2, 0x9c5a42, { ...deko, stoff: 'putz', seiten: 22 }); b.zylinder(x, TISCHHOEHE + 0.17, z, 0.138, 0.138, 0.035, 0xa8644a, { ...deko, stoff: 'putz', seiten: 22 }); b.zylinder(x, TISCHHOEHE + 0.2, z, 0.12, 0.12, 0.008, 0x4a3524, { ...deko, stoff: 'erde' }); topfpflanze(b, x, TISCHHOEHE + 0.2, z, zeit, i); });
  // Bienenstöcke
  for (let i = 0; i < 3; i++) { bienenstock(b, 11 + i * 1.7, 103.2, [0xc9a23c, 0x6d93b0, 0xb9694a][i], winter, i); b.kollision(11 + i * 1.7, 0.6, 103.2, 0.75, 1.2, 0.65, undefined, true); }
  // Teich mit Steinen, Regentonne, Kompost
  gruppe.add(teichwasser(-0.2, 102.5, 2.3, winter));
  for (let i = 0; i < 30; i++) { const w = ((i + r() * 0.5) / 30) * Math.PI * 2, a = 2.28 + r() * 0.26; stein(b, -0.2 + Math.cos(w) * a, 102.5 + Math.sin(w) * a, 0.17 + r() * 0.17, i, winter); }
  if (!winter) seerosen(b, -0.2, 102.5, zeit === 'sommer');
  b.kollision(-0.2, 0.3, 102.5, 3.2, 0.6, 3.2, undefined, true);
  regentonne(b, 11.2, 93.4, winter);
  kompost(b, 14.8, 96, winter);
  // Zaun, Vogelscheuche
  lattenzaun(b, -17, 17, 112.6, winter);
  b.kollision(0, 0.6, 112.6, 34, 1.2, 0.2, undefined, true);
  vogelscheuche(b, -7.8, 110.4, winter); b.kollisionRund(-7.8, 0, 110.4, 0.25, 1.8);
}


// ---------- Kleingärten: echte Hüttenplätze und Parzellen ----------
function* kleingaerten(b: Bauer, k: Karte, zufall: () => number, winter: boolean): Generator<void> {
  const wandF = [0xf0e4cc, 0xd9b48c, 0xc4d2d4, 0xead79a, 0x9a6f48, 0x7f5a3a, 0xc9d6b8, 0xe8e6de], dachF = [0x9a4a36, 0xa8604a, 0x5d6468, 0x7a3f32, 0x4a5a5e], T = [0x3f7a58, 0x2f5f96, 0x8a4a32, 0xf2efe6];
  let nr = 0; for (const [x, z, br, tf, w] of k.huetten) {
    if (++nr % 12 === 0) yield;
    const lang = br >= tf, B = lang ? br : tf, D = lang ? tf : br, d = -w + (lang ? 0 : Math.PI / 2), c = Math.cos(d), s = Math.sin(d), fern = Math.hypot(x - 60, z - 40) > 150;
    const H = 2.3 + zufall() * 0.5 + (B > 7 ? 0.5 : 0), G = D * 0.32, P = (p: number, q: number): [number, number] => [x + p * c + q * s, z - p * s + q * c], f = wandF[Math.floor(zufall() * 8)], holz = f === 0x9a6f48 || f === 0x7f5a3a;
    b.box(x, 0, z, B, H, D, f, { drehung: d, kollision: x > 40 && x < 200 && z > -225 && z < 160, stoff: holz ? 'holz' : 'putz' });
    const df = winter ? 0xeef3f6 : dachF[Math.floor(zufall() * 5)], l = Math.hypot(D / 2 + 0.35, G), win = Math.atan2(G, D / 2);
    if (D < 2.6 || B > 14) b.box(x, H, z, B + 0.4, 0.14, D + 0.4, df, { ...deko, drehung: d });
    else {
      const zi = dachF[Math.floor(zufall() * 5)];
      for (const e of [-1, 1]) {
        const [px, pz] = P(0, e * (D / 4 + 0.09)); b.box(px, H + G / 2 - 0.1, pz, B + 0.5, 0.09, l, winter ? zi : df, { ...deko, drehung: d, kippX: e * win, stoff: 'glatt' });
        if (winter) { const [sx, sz] = P(0, e * (D / 4 + 0.05)); b.box(sx, H + G / 2 - 0.02, sz, B + 0.42, 0.13, l - 0.1, df, { ...deko, drehung: d, kippX: e * win, stoff: 'schnee', rund: fern ? undefined : 0.05 }); }
        if (!fern) { const y = H - 0.24, q = e * (D / 2 + 0.37), [ax, az] = P(-B / 2 - 0.25, q), [bx, bz] = P(B / 2 + 0.25, q), [fx, fz] = P(B / 2 + 0.12, e * (D / 2 + 0.06)), [gx, gz] = P(B / 2 + 0.12, q); // Rinne und Fallrohr
          b.stab([ax, y, az], [bx, y, bz], 0.11, 0x8b9296, { ...deko, nah: true, stoff: 'metall', seiten: 6 }); b.stab([gx, y, gz], [fx, y - 0.3, fz], 0.07, 0x8b9296, { ...deko, nah: true, schatten: false, stoff: 'metall', seiten: 5 }); b.stab([fx, y - 0.3, fz], [fx, 0.05, fz], 0.07, 0x8b9296, { ...deko, nah: true, schatten: false, stoff: 'metall', seiten: 5 }); }
      }
      if (!fern && B > 4.5) { const [kx, kz] = P(B * 0.28, D * 0.12); b.box(kx, H + G * 0.55, kz, 0.42, G * 0.45 + 0.55, 0.42, 0xb7a592, { ...deko, drehung: d, stoff: 'putz' }); b.box(kx, H + G + 0.55, kz, 0.54, 0.07, 0.54, winter ? 0xeef2f5 : 0x8f8b84, { ...deko, drehung: d }); }
      const gf = new THREE.Shape([[-D / 2, 0], [D / 2, 0], [0, G]].map(([p, q]) => new THREE.Vector2(p, q))); b.form(new THREE.ExtrudeGeometry(gf, { depth: B, bevelEnabled: false }).translate(0, 0, -B / 2).rotateY(Math.PI / 2), new THREE.Matrix4().makeRotationY(d).setPosition(x, H, z), f, { ...deko, verlauf: false /* setzt die Wand darunter fort, die oben schon voll hell ist */, stoff: holz ? 'holz' : 'putz' });
    }
    if (fern) continue;
    // Türen und Fenster auf beiden Längsseiten
    for (const e of [-1, 1]) {
      const auf = (p: number, y: number, bb: number, h: number, t: number, farbe: number, opt: BauOpt = {}) => { const [px, pz] = P(p, e * (D / 2 + t / 2)); b.box(px, y, pz, bb, h, t, farbe, { ...deko, drehung: d, ...opt }); };
      const tf0 = T[Math.floor(zufall() * 4)], klein: BauOpt = { nah: true, schatten: false }, holzig: BauOpt = { stoff: 'holz', ...klein }; auf(0, 0, B + 0.03, 0.22, 0.03, 0x8a857c, { stoff: 'beton' }); // Sockel
      if (e > 0) { // Brettertür mit Zarge, Beschlag und Stufe
        const p = -B * 0.22; for (const s0 of [-1, 1]) auf(p + s0 * 0.51, 0, 0.09, 2.12, 0.09, 0xe9e4d8, holzig); auf(p, 2.03, 1.11, 0.09, 0.09, 0xe9e4d8, holzig);
        auf(p, 0.04, 0.93, 1.98, 0.04, tf0, { stoff: 'holz' }); for (let j = 0; j < 5; j++) auf(p + (j - 2) * 0.186, 0.04, 0.178, 1.98, 0.05 + (j % 2) * 0.006, tf0, holzig); for (const y of [0.35, 1.6]) auf(p, y, 0.86, 0.11, 0.075, tf0, holzig);
        auf(p + 0.36, 1, 0.03, 0.16, 0.085, 0x4a4c4e, { ...klein, stoff: 'metall' }); auf(p + 0.32, 1.05, 0.13, 0.025, 0.12, 0x4a4c4e, { ...klein, stoff: 'metall' }); auf(p, 0, 1.15, 0.1, 0.45, 0xa39d92, { stoff: 'beton' });
        auf(p + 0.78, 1.85, 0.12, 0.2, 0.13, 0x3a3d40, klein); }
      for (const p of e > 0 ? [B * 0.2] : [-B * 0.22, B * 0.22]) { // Fenster mit Kreuz, Läden und Blech
        auf(p, 1.0, 0.94, 0.94, 0.02, 0xffffff, { art: 'scheibe' }); const W0 = 0xf2efe8;
        for (const s0 of [-1, 1]) { auf(p + s0 * 0.49, 0.95, 0.08, 1.05, 0.07, W0, holzig); auf(p + s0 * 0.79, 0.95, 0.48, 1.05, 0.045, tf0, { stoff: 'holz' }); for (const y of [1.1, 1.72]) auf(p + s0 * 0.79, y, 0.4, 0.08, 0.065, tf0, holzig); }
        for (const y of [0.95, 1.92]) auf(p, y, 1.05, 0.08, 0.07, W0, holzig); auf(p, 1.0, 0.055, 0.94, 0.055, W0, holzig); auf(p, 1.55, 0.94, 0.04, 0.05, W0, holzig);
        auf(p, 0.9, 1.16, 0.035, 0.15, 0x9aa0a3, { ...klein, stoff: 'metall' }); if (winter) auf(p, 0.93, 1.1, 0.045, 0.13, 0xf1f4f7, { ...klein, stoff: 'schnee' }); }
    }
    if (x < 135 && zufall() < 0.8) { // Beete, Regentonne, Gartentisch
      const [px, pz] = P((zufall() - 0.5) * B, D / 2 + 2.6 + zufall() * 1.5);
      for (let i = 0; i < 3; i++) { const [qx, qz] = [px + s * i * 1.1, pz + c * i * 1.1]; b.box(qx, 0, qz, 2.8, 0.16, 0.7, winter ? 0xe9eef1 : 0x5f4530, { ...deko, drehung: d, stoff: 'erde' }); if (!winter) for (let j = 0; j < 6; j++) staude(b, qx + c * (j - 2.5) * 0.45, 0.16, qz - s * (j - 2.5) * 0.45, 0.2 + zufall() * 0.12, [0x5f8f3f, 0x7f9a4a, 0x4f7a3a, 0x8a9a50, 0x6a6a58][(i * 2 + (j % 2) + Math.floor(zufall() * 2)) % 5], j * 1.3 + i); }
      const [tx, tz] = P(B / 2 + 0.5, -D / 4); b.zylinder(tx, 0, tz, 0.32, 0.29, 0.95, [0x2f6f4a, 0x2f5f96][Math.floor(zufall() * 2)], { ...deko, seiten: 16 });
    }
  }
  // Hecken und Zäune entlang der echten Parzellengrenzen
  const HF = winter ? [0x56604a, 0x4f5c44, 0x6e5a42, 0x5c6650] : [0x4c6238, 0x43582f, 0x5e7040, 0x536a3c]; /* im Winter behält die Hainbuche ihr braunes Laub */
  for (const z of k.zaeune) for (let i = 0; i < z.g.length - 1; i++) {
    const [a, e] = [z.g[i], z.g[i + 1]], l = Math.hypot(e[0] - a[0], e[1] - a[1]), mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2, d = -Math.atan2(e[1] - a[1], e[0] - a[0]); if (l < 0.6 || (mx < 50 && z.k === 1 && Math.abs(mx) < 45 && mz > -30)) continue;
    const nah = Math.hypot(mx - 60, mz - 40) < 130, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d), art = z.k === 0 || (mx > 56 && zufall() < 0.62) ? 'hecke' : 'zaun';
    if (z.k === 2) { b.box(mx, 0, mz, l, 1.8, 0.25, 0xb9b3a6, { drehung: d, stoff: 'beton' }); continue; }
    if (mx > 40 && mx < 200) b.kollision(mx, 0.7, mz, l, 1.4, 0.3, q, true);
    if (art === 'hecke') heckenzug(b, a, e, 1.2 + zufall() * 0.35, 0.62 + zufall() * 0.16, { laub: nah && mx > 40 ? 20 : 0, schritt: nah ? 0.55 : 2, winter, gruen: HF[Math.floor(zufall() * 4)] });
    else if (nah) { const n = Math.max(1, Math.round(l / 2.4)); for (let j = 0; j <= n; j++) b.box(a[0] + ((e[0] - a[0]) * j) / n, 0, a[1] + ((e[1] - a[1]) * j) / n, 0.07, 1.2, 0.07, 0x5f6a62, { ...deko, drehung: d }); for (const y of [0.1, 0.6, 1.12]) b.box(mx, y, mz, l, 0.035, 0.03, 0x5f6a62, { ...deko, drehung: d, schatten: false }); }
  }
}

// ---------- Haltestelle an der Hauptstraße ----------
function haltestelle(b: Bauer, gruppe: THREE.Group) {
  merke('haltestelle', -30, 0, 102.6, 1.3); merke('sitz', -30.1, 0, 102.8, 0.7, Math.PI, 0.6);
  const x = -30, z = 103.4, w = -0.26, c = Math.cos(w), s = Math.sin(w), P = (p: number, q: number): [number, number] => [x + p * c + q * s, z - p * s + q * c];
  b.box(x, 0, z, 6.8, 0.12, 2.4, 0xb9b4a8, { stoff: 'beton', drehung: w }); wartehaus(b, x, z, w); const [mx, mz] = P(3, 0.6); b.kollisionRund(mx, 0, mz, 0.06, 2.8); const [bx, bz] = P(0, -0.6), [ux, uz] = P(0, -0.9); const dq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w); b.kollision(bx, 0.35, bz, 2.4, 0.46, 0.44, dq, true); b.kollision(ux, 1.3, uz, 4.3, 2.3, 0.08, dq, true);
  for (const v of [-1, 1]) { const auf = (m: THREE.Mesh, p: number, y: number, q: number) => { const [a, e] = P(p, 0.6 + v * q); m.position.set(a, y, e); m.rotation.y = w + (v < 0 ? Math.PI : 0); gruppe.add(m); };
    auf(schild(['Haltestelle', 'Auf der Schmelz'], 0.62, 0.42, '#f6f6f2', '#1f2a33'), 3.37, 2.6, 0.013);
    auf(bildflaeche(0.34, 0.54, (g, bb, h) => { g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, bb, h); g.fillStyle = '#1f2a33'; g.fillRect(0, 0, bb, h * 0.14); g.fillStyle = '#fff'; g.font = `700 ${h * 0.075}px ${SCHRIFT}`; g.fillText('Fahrplan', bb * 0.06, h * 0.1); for (let i = 0; i < 16; i++) { const y = h * (0.2 + i * 0.047); g.fillStyle = i % 2 ? '#eef0ee' : '#fbfbf7'; g.fillRect(bb * 0.05, y - h * 0.012, bb * 0.9, h * 0.045); g.fillStyle = '#1f2a33'; g.font = `600 ${h * 0.036}px ${SCHRIFT}`; g.fillText(String(5 + i).padStart(2, '0'), bb * 0.07, y + h * 0.022); g.font = `400 ${h * 0.032}px ${SCHRIFT}`; g.fillText((i > 1 && i < 13 ? ['04', '14', '24', '34', '44', '54'] : ['09', '29', '49']).join('   '), bb * 0.24, y + h * 0.022); } }, 512), 3.24, 1.5, 0.028);
  }
}

/** Wienerwald am Horizont: im Westen und Norden höher */
function huegel(gruppe: THREE.Group, winter: boolean) {
  const n = 160, pos: number[] = [], ix: number[] = [], r = pseudoZufall(3), ph = [r() * 6, r() * 6, r() * 6];
  for (let i = 0; i <= n; i++) { const w = (i / n) * Math.PI * 2, x = Math.cos(w), z = Math.sin(w), west = Math.max(0, -x * 0.8 - z * 0.45 + 0.25), h = 6 + west * 62 * (0.72 + 0.2 * Math.sin(w * 5 + ph[0]) + 0.12 * Math.sin(w * 11 + ph[1]) + 0.05 * Math.sin(w * 27 + ph[2])); pos.push(x * 715, -4, z * 715, x * 760, h, z * 760); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  gruppe.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: winter ? 0x9aa6a8 : 0x4f6a48, side: THREE.DoubleSide })));
}

function laternen(b: Bauer, himmel: Himmel) {
  const kugeln: [number, number, number][] = [];
  for (const [x, z] of [[-5.6, -11], [5.6, -11], [13.4, -10], [-13.4, -10], [5.6, -20.5], [44, 24], [44, 48], [-15, 88.4], [15, 111]]) merke('laterne', x, 0, z, 1.3);
  const hell: number[] = [], l = (x: number, z: number, staerke = 1) => { laternenmast(b, x, z, x * 0.7 + z); kugeln.push([x, 3.8, z]); LATERNENORTE.push([x, z]); hell.push(staerke); };
  for (const s of [-1, 1]) { l(s * 5.6, -11); l(s * 13.4, -10); l(s * 5.6, -20.5); }
  for (let x = -120; x <= 130; x += 25) if (Math.abs(x) > 10) l(x, -21.2);
  for (let z = 0; z < 120; z += 24) { l(44, z); if (z < 80) l(-45.6, z); }
  for (const x of [-15, 15]) { l(x, 88.4); l(x, 111); }
  for (const z of [13, 49.4]) { l(-61.8, z, 1.5); l(-99.9, z, 1.5); } // Sportplatz: wenige Laternen für eine große Fläche, darum reichen sie weiter (Stärke über 1,2, siehe laternen() in stoffe.ts)
  const mat = new THREE.MeshLambertMaterial({ color: 0xfff6e0, emissive: 0xffd98a, emissiveIntensity: 0 });
  himmel.leuchtend.push({ mat, staerke: 1.6 });
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 22, 14), mat, kugeln.length);
  kugeln.forEach(([x, y, z], i) => LAMPEN.push(new THREE.Vector4(x, y, z, hell[i])));
  for (const x of [-2.5, 2.5]) LAMPEN.push(new THREE.Vector4(x, 3, -1.8, 0.8)); // Licht aus der Eingangshalle
  LAMPEN.push(new THREE.Vector4(0, 2.9, 85.5, 0.8), new THREE.Vector4(-4, 11.2, 14.5, 0.2), new THREE.Vector4(4, 11.2, 14.5, 0.2));
  const m = new THREE.Matrix4();
  kugeln.forEach(([x, y, z], i) => { inst.setMatrixAt(i, m.makeTranslation(x, y, z)); });
  inst.frustumCulled = false;
  b.szene.add(inst);
}


void bildflaeche; void SCHRIFT;
