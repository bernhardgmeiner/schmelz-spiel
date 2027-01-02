// Das Innere der Schule: Eingangshalle, Atrium mit Sitzstufen, breiter Rundgang,
// Galerie im 1. Stock, 2. Stock rund um den Dachgarten. Gestaltung nach Fotos;
// der vordere Teil des Erdgeschoßes folgt dem Grundriss von GP Architekten (erdgeschoss.ts).
// Raumaufteilung, Stiegen und Lift nach der Blaupause, die Bernhard ausgefüllt hat (raumplan.ts).

import * as THREE from 'three';
import { Bauer, bildflaeche, bildSpaeter, pseudoZufall, schild, SCHRIFT, type BauOpt } from './bauer';
import { spind, wuzzler } from './geraete';
import { ARBEITEN, garderobe, korktafel, loescher, papierkorb, stapel, streuzettel, UNTERRICHT, zettel, ZETTEL } from './bewohnt';
import { baueEingang } from './eingang';
import { baueErdgeschoss, essplatz, rauten } from './erdgeschoss';
import { boden } from './flucht';
import { ATRIUM, BODEN, GALERIE, GRUBE, HAUS_O, LIFT, LOCH, OG2, RH, STIEGE_O, STIEGE_U, STUFE, type P2 } from './masse';
import { bruestung, lift, stiegenOben, stiegenUnten, WEISSBETON } from './stiegen';
import { mobile } from './mobile';
import { baueStockwerke, tuerLoecher } from './stockwerke';
import { bank, deko, F, LAMPE, licht, lautsprecher, nummernschild, pflanze, rasterleuchte, sofa, stuhl, tisch, tuerblatt, tuerZu, uhr, vorhangLos, wand, type Haenge } from './moebel';
import { baueRaeume } from './raeume';
import { geschichtsplakat, HISTORIE_ZAHL, pinnwand, plakat, type Plakat } from './plakate';
import { christbaum } from './schmuck';
import { trakt } from './trakt';
import { turnsaal } from './turnsaal';
import { jahreszeit } from '../kern/stand';
import { merke, versatzJetzt, welt } from './stellen';

const { x0, x1, z0, z1 } = ATRIUM;
/** Zone → Schilder und Plakate darin */
export type Schilder = Map<string, THREE.Group>;

/** Baut das Haus in Häppchen: nach jedem yield darf der Browser kurz etwas anderes tun (siehe haeppchen) */
export function* baueInnen(b: Bauer, szene: THREE.Scene): Generator<void, Schilder> {
  const schilder: Schilder = new Map();
  const haenge: Haenge = (o, x, y, z, drehung = 0) => {
    let g = schilder.get(b.zone);
    if (!g) { g = new THREE.Group(); g.name = `schilder-${b.zone}`; schilder.set(b.zone, g); szene.add(g); }
    [x, y, z] = welt(x, y, z); o.position.set(x, y, z); o.rotation.y = drehung + (versatzJetzt()?.d ?? 0); g.add(o); o.updateMatrixWorld(); o.matrixAutoUpdate = false;
  };
  baueEingang(b, haenge); yield;
  yield* baueErdgeschoss(b, haenge);
  b.in('innen-atrium', 'innen', () => atrium(b, haenge)); yield;
  b.in('innen-galerie', 'innen', () => galerie(b, haenge));
  b.in('innen-stock2', 'innen', () => stock2(b, haenge)); yield;
  b.in('innen-stiege', 'innen', () => stiegenOben(b)); yield;
  yield* baueRaeume(b, haenge);
  yield* baueStockwerke(b, haenge);
  b.in('innen-gang', 'innen', () => suedgang(b, haenge));
  b.in('innen-trakt', 'innen', () => trakt(b, haenge)); yield;
  b.in('innen-turnsaal', 'innen', () => turnsaal(b, haenge, 1)); yield; b.in('innen-turnsaal2', 'innen', () => turnsaal(b, haenge, 2));
  return schilder;
}

/** Rauten als Einlagen im Boden der Grube: Ton in Ton und alle gleich gedreht, damit sie als Belag lesbar sind und nicht wie verlorene Blätter aussehen */
function streue(b: Bauer, y: number, saat: number, felder: [number, number, number, number][], dichte: number, farbe: number = F.EINLAGE) {
  const r = pseudoZufall(saat), gesetzt: [number, number][] = [];
  for (const [ax, az, bx, bz] of felder) for (let i = 0, n = Math.round((bx - ax) * (bz - az) * dichte * 0.6); i < n; i++) {
    const g = 0.42 + r() * 0.35, x = ax + g / 2 + r() * (bx - ax - g), z = az + g / 2 + r() * (bz - az - g);
    if (gesetzt.some(([p, q]) => Math.hypot(p - x, q - z) < 1.6)) continue;
    gesetzt.push([x, z]);
    b.box(x, y - 0.0025, z, g, 0.004, g, farbe, { ...deko, drehung: Math.PI / 4, stoff: 'lino' });
  }
}

function strahler(b: Bauer, x: number, y: number, z: number, d: number) {
  merke('strahler', x, y - 1, z, 0, d);
  b.zylinder(x, y, z, 0.09, 0.11, 0.26, 0x1c1d20, { ...deko, kippX: 0.9, drehung: d, seiten: 14 });
  b.zylinder(x, y + 0.26, z, 0.015, 0.015, 0.16, 0x1c1d20, { ...deko, seiten: 5 });
}
function notausgang(b: Bauer, haenge: Haenge, x: number, y: number, z: number, d: number) {
  merke('notausgang', x, y - 1.2, z, 0, d);
  const m = bildflaeche(0.42, 0.21, (g, w, h) => { g.fillStyle = '#12924f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w * 0.62, h * 0.16, w * 0.2, h * 0.68); g.font = `800 ${h * 0.7}px ${SCHRIFT}`; g.textAlign = 'center'; g.fillText('→', w * 0.36, h * 0.72); }, 300);
  const mat = m.material as THREE.MeshLambertMaterial; mat.emissive.setHex(0xffffff); mat.emissiveMap = mat.map; mat.emissiveIntensity = 0.5;
  haenge(m, x, y, z, d); b.box(x - Math.sin(d) * 0.03, y - 0.12, z - Math.cos(d) * 0.03, 0.44, 0.24, 0.045, 0xe8e8e4, { ...deko, drehung: d });
}

// ---------- Atrium, Erdgeschoß ----------
const ROST = 0x9a4f2c, GRUBENBLAU = 0x6c8fc6, POLSTER = 0x5b769c;
const GRUND = { x: 5.5, z0: 14, z1: 28 }; // blaue Fläche unten
const TIEFE = 0.9; // Auftritt der Sitzstufen

function atrium(b: Bauer, haenge: Haenge) {
  const mz = (z0 + z1) / 2;
  // Grube mit Sitzstufen aus hellem Linoleum
  b.box(0, GRUBE - 0.3, mz, x1 - x0, 0.3, z1 - z0, GRUBENBLAU, { stoff: 'lino' });
  streue(b, GRUBE, 21, [[-3.4, 14.2, 3.4, 16.2], [-GRUND.x + 0.4, 16.4, GRUND.x - 0.4, 25.4], [-3.4, 25.8, 3.4, 27.8]], 0.62, 0xe3cf9a);
  rauten(b, BODEN, 23, [[-13.4, 9.2, 13.4, 9.9], [-13.4, 10.4, -9.9, 36.6], [9.9, 10.4, 13.4, 36.6], [-9, 33.2, 9, 36.6]], 0.3, 0x3f658c);
  for (let k = 1; k <= 4; k++) {
    const oben = k === 4, h = STUFE * k, y = GRUBE, i = (k - 1) * TIEFE, a = k * TIEFE;
    const ix = GRUND.x + i, ax = oben ? x1 : GRUND.x + a, i0 = GRUND.z0 - i, i1 = GRUND.z1 + i, a0 = oben ? z0 : GRUND.z0 - a, a1 = oben ? z1 : GRUND.z1 + a;
    const f = oben ? 0xd0a873 : k === 2 ? 0xdcb27c : 0xd8ae78, o: BauOpt = { stoff: 'lino' };
    b.box(0, y, (a0 + i0) / 2, 2 * ax, h, i0 - a0, f, o); b.box(0, y, (i1 + a1) / 2, 2 * ax, h, a1 - i1, f, o);
    for (const s of [-1, 1]) b.box((s * (ax + ix)) / 2, y, (i0 + i1) / 2, ax - ix, h, i1 - i0, f, o);
    // Abgeschrägte Ecken wie im Grundriss: ein Dreieck je Ecke, von Stufe zu Stufe größer, damit der Auftritt gleich breit bleibt
    const c = 2.4 + 0.527 * (k - 1);
    for (const s of [-1, 1]) for (const [z, d] of [[i0, 1], [i1, -1]]) ecke(b, s * ix, z, -s * c, d * c, y, h, f);
    // Stirnseiten und Kantenprofil
    for (const [z, d] of [[i0, 1], [i1, -1]]) { b.box(0, y + h - STUFE, z + d * 0.006, 2 * (ix - c), STUFE - 0.03, 0.012, 0xd9b98c, { ...deko, stoff: 'lino' }); b.box(0, y + h - 0.03, z + d * 0.01, 2 * (ix - c), 0.034, 0.03, 0x9d8a6c, deko); }
    for (const s of [-1, 1]) { b.box(s * (ix - 0.006), y + h - STUFE, (i0 + i1) / 2, 0.012, STUFE - 0.03, i1 - i0 - 2 * c, 0xd9b98c, { ...deko, stoff: 'lino' }); b.box(s * (ix - 0.01), y + h - 0.03, (i0 + i1) / 2, 0.03, 0.034, i1 - i0 - 2 * c, 0x9d8a6c, deko); }
    // Lüftungsgitter in den Stirnseiten, davor lose blaue Sitzblöcke von halber Stufenhöhe, rautenförmige Einlagen auf den Auftritten
    const fuss = y + h - STUFE, gitter = (x: number, z: number, d: number) => {
      const X = d === 0, q = (u: number, yy: number, l: number, hh: number, t: number, f: number) => b.box(X ? x + u : x, fuss + yy, X ? z : z + u, X ? l : t, hh, X ? t : l, f, deko);
      q(0, 0.09, 0.86, 0.17, 0.05, 0xaab3b8); q(0, 0.107, 0.81, 0.136, 0.058, 0x3a4147); for (let n = 0; n < 5; n++) q(0, 0.116 + n * 0.026, 0.8, 0.011, 0.066, 0x9aa5ab); q(0, 0.107, 0.02, 0.136, 0.07, 0xaab3b8);
    };
    const block = (x: number, z: number, bx: number, bz: number) => b.box(x, fuss, z, bx, STUFE / 2, bz, POLSTER, { stoff: 'lino', rund: 0.012 });
    for (const s of [-1, 1]) {
      const flach = ix - c; // halbe Länge des geraden Stücks vorne und hinten
      gitter(s * 1.78, i1, 0); if (k !== 2) block(s * (flach - 0.62 - (k % 2) * 0.12), i1 - 0.21, 1.05, 0.42);
      if (k !== 2) { gitter(s * (0.6 + k * 0.32), i0, 0); block(s * (flach - 0.6), i0 + 0.21, 1.05, 0.42); }
      if (k > 2) block(s * (ix - 0.21), 17.55 + (k - 3) * 0.5, 0.42, 1.05);
    }
    if (oben) continue;
    for (const s of [-1, 1]) for (const [x, z] of [[s * (1.6 + k * 0.55), i1 + 0.45], [s * (2.6 - k * 0.5), i0 - 0.45], [s * (ix + 0.45), 25.5 + k * 0.2]]) if ((k + (x > 0 ? 1 : 0)) % 2) b.box(x, y + h - 0.0025, z, 0.44, 0.004, 0.44, 0x3f6288, { ...deko, drehung: Math.PI / 4, stoff: 'lino' });
  }
  // Blaues Band an der vordersten Stufe der Längsseiten
  for (const s of [-1, 1]) { const l = GRUND.z1 - GRUND.z0 - 4.8; b.box(s * (GRUND.x - 0.012), GRUBE, mz - 2, 0.03, STUFE + 0.001, l, POLSTER, { ...deko, stoff: 'lino' }); b.box(s * (GRUND.x + 0.13), GRUBE + STUFE - 0.02, mz - 2, 0.29, 0.026, l, POLSTER, { ...deko, stoff: 'lino' }); }

  // Außenwände mit Durchgängen
  const EGH = RH + 0.38;
  wand(b, 'z', x1 + 0.15, z0, z1 + 0.3, BODEN, EGH, 0.3, F.WEISS, [[16, 2, 2.4], [30, 2, 2.4]], F.SOCKEL); wand(b, 'z', x0 - 0.15, z0, z1 + 0.3, BODEN, EGH, 0.3, F.WEISS, tuerLoecher('atrium', 'z', x0 - 0.15), F.SOCKEL);
  // Zum Südgang hin offen: nur ein Unterzug auf schlanken Säulen
  b.box(0, 0, z1 + 0.15, x1 - x0, BODEN, 0.3, F.STUFE, { stoff: 'lino' }); b.box(0, BODEN + RH - 0.28, z1 + 0.15, x1 - x0, 0.66, 0.34, F.WEISS, { stoff: 'putz' });
  for (const x of [-9.3, -4.4, 4.4, 9.3]) b.box(x, BODEN, z1 + 0.15, 0.4, RH - 0.27, 0.4, WEISSBETON, { stoff: 'putz', rund: 0.02 });
  for (const z of [16, 30]) { b.box(x1 + 0.15, 0, z, 0.3, BODEN, 2, 0x6d7277, { stoff: 'lino' }); b.box(x0 - 0.15, 0, z, 0.3, BODEN, 1.3, 0x6d7277, { stoff: 'lino' }); }
  // Offene gelbe Türblätter und Raumschilder
  for (const z of [16, 30]) for (const k of [-1, 1]) tuerblatt(b, x1 + 0.3, BODEN, z + k * 0.94, k > 0 ? -1.25 : 1.25, 0.92);
  const tuer = (text: string, nr: string, farbe: string, s: number, z: number) => { haenge(schild([text], 1.9, 0.36, farbe), s * (x1 - 0.02), BODEN + 2.7, z, -s * Math.PI / 2); haenge(nummernschild(nr), s * (x1 - 0.012), BODEN + 1.62, z - 1.35, -s * Math.PI / 2); };
  tuer('Klassenzimmer', 'R 5|KLASSE', '#c4574a', 1, 16); tuer('Klassenzimmer', 'R 7|KLASSE', '#3f77b5', 1, 30);
  haenge(schild(['↑ Turnsäle'], 1.9, 0.3, '#c98a10'), 0, BODEN + RH + 0.06, z1 - 0.03, Math.PI);

  // WC zwischen den Räumen, wie im Plan auf beiden Seiten
  tuerZu(b, haenge, x1, BODEN, 20.6, -Math.PI / 2, 0x9da2a5, 'WC|Mädchen'); tuerZu(b, haenge, x1, BODEN, 23.6, -Math.PI / 2, 0x9da2a5, 'WC|Burschen'); tuerZu(b, haenge, x0, BODEN, 23.25, Math.PI / 2, 0x9da2a5, 'WC');

  // Mächtige weiße Betonsäulen, durch beide Geschoße
  for (const s of [-1, 1]) for (const z of [12.3, 18.3, 25.74, 31.75]) {
    b.box(s * 9.3, BODEN, z, 0.6, 7.6, 0.6, WEISSBETON, { stoff: 'putz', rund: 0.02 });
    if (z < 30) strahler(b, s * 8.85, 3.1, z, s > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const s of [-1, 1]) for (const z of [12.3, 31.75]) b.box(s * 4.4, BODEN, z, 0.62, RH, 0.62, z < 20 ? F.ROTBRAUN : WEISSBETON, { stoff: z < 20 ? 'glatt' : 'putz', rund: 0.02 });
  notausgang(b, haenge, -4.4, BODEN + 2.75, 12.64, 0); notausgang(b, haenge, 4.4, BODEN + 2.75, 31.42, Math.PI);
  // Neben den weißen Säulen am Lift stehen rostrote, dazwischen hängen die schwarzen Vorhänge, die das Atrium bei Veranstaltungen schließen
  for (const s of [-1, 1]) { b.box(s * 3.86, BODEN, 31.75, 0.34, RH, 0.5, ROST, { stoff: 'glatt', rund: 0.012 }); for (const [a, e] of [[s * 4.8, s * 6.1], [s * 8.9, s * 7.7]]) vorhangLos(b, haenge, 31.75, a, e, BODEN + 0.04, RH - 0.1, 0x25282b); b.box(s * 6.85, BODEN + RH - 0.1, 31.75, 4.1, 0.05, 0.08, 0x2a2c30, deko); }
  // Schwarze Bühnenvorhänge zwischen den Säulen am Eingang
  for (const s of [-1, 1]) { vorhangLos(b, haenge, 12.25, s * 4.75, s * 6.4, BODEN + 0.04, RH - 0.1, 0x2d3037); b.box(s * 5.6, BODEN + RH - 0.1, 12.25, 1.9, 0.05, 0.08, 0x2a2c30, deko); }
  uhr(b, 0, 3.42, 14.52, 0, 0.36); uhr(b, 0, 3.42, 14.45, Math.PI, 0.36);

  merke('stapel', -13.3, BODEN, 19.2, 0.9); merke('pinnwand', x0, BODEN, 21.6, 1.7); merke('buehne', 0, GRUBE, 21, 0.4);
  for (const z of [25.2, 27.1]) merke('stehtisch', 12.2, BODEN, z, 0.8);
  for (const [x, z] of [[-6.42, 16.55], [6.42, 17.3], [-0.9, 13.08], [6.42, 18.05]]) merke('stufe', x, GRUBE, z, 0.8, Math.abs(x) > 6 ? (x > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI, 0.36);
  if (jahreszeit() === 'winter') merke('christbaum', 12.45, BODEN, 10.3, 1.2);
  // Jausentische mit hellblauen Sesseln wie auf dem Foto vor dem Buffet
  for (const z of [13, 19.6, 22.4]) essplatz(b, 12.1, z, 1.5, Math.PI / 2, [[-0.4, 1], [0.4, 1], [-0.4, -1], [0.4, -1]]);
  for (const z of [25.2, 27.1]) { b.zylinder(12.2, BODEN + 0.7, z, 0.4, 0.4, 0.03, 0xf3efe4, { ...deko, seiten: 28 }); b.zylinder(12.2, BODEN, z, 0.035, 0.035, 0.7, F.STAHL, deko); b.zylinder(12.2, BODEN, z, 0.25, 0.27, 0.025, F.STAHL, { ...deko, seiten: 20 }); b.kollision(12.2, BODEN + 0.36, z, 0.7, 0.72, 0.7, undefined, true); stuhl(b, 11.55, BODEN, z + 0.1, -Math.PI / 2 + 0.2, F.SCHWARZ, F.ALU); stuhl(b, 12.85, BODEN, z - 0.1, Math.PI / 2, F.SCHWARZ, F.ALU); }

  // Westseite: Pinnwand, Tischfußball, gestapelte Sessel, Klapptische
  haenge(pinnwand(), x0 + 0.02, BODEN + 1.85, 21.6, Math.PI / 2);
  tischfussball(b, -12.2, BODEN, 25.6);
  for (const [z, n] of [[18.9, 7], [19.5, 6]]) for (let i = 0; i < n; i++) { const y = BODEN + 0.42 + i * 0.07; b.box(-13.3, y, z, 0.4, 0.03, 0.4, 0x1f2125, { ...deko, rund: 0.012 }); b.box(-13.5, y + 0.3, z, 0.03, 0.24, 0.38, 0x1f2125, { ...deko, rund: 0.012 }); if (!i) for (const [p, q] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) b.stab([-13.3 + p, BODEN, z + q], [-13.3 + p, y + 0.1, z + q], 0.024, F.ALU, deko); }
  b.kollision(-13.3, BODEN + 0.7, 19.2, 0.5, 1.4, 1.1, undefined, true);
  tisch(b, -13.2, BODEN, 34.6, 0.7, 1.6, 0xf3efe4, F.STAHL); pflanze(b, 12.9, BODEN, 36.2, 1.5); pflanze(b, -12.9, BODEN, 36.3, 1.4); pflanze(b, -13, BODEN, 10, 1.3);
  for (const x of [-11.5, 11.4]) lautsprecher(b, x, BODEN + 2.9, 9.12, 0);
  haenge(plakat('linol'), x1 - 0.02, BODEN + 1.9, 34.6, -Math.PI / 2); haenge(plakat('scherenschnitt'), x0 + 0.02, BODEN + 1.9, 33, Math.PI / 2);
  if (jahreszeit() === 'winter') christbaum(b, 12.45, BODEN, 10.3, 0.6);

  // Leuchten unter dem Rundgang
  for (const s of [-1, 1]) for (const z of [13.5, 18.5, 23.5, 28.5, 33.5]) rasterleuchte(b, s * 11.5, 3.9, z, 1.5, 'z');
  for (const z of [10.6, 34.8]) for (const x of [-6.5, -2.6, 2.6, 6.5]) rasterleuchte(b, x, 3.9, z, 1.5, 'x');

  // Treppen in den 1. Stock, im Luftraum
  stiegenUnten(b);

  lift(b);
  mobile(b);

  // An den Balkonen: links ein Spruchband, rechts bemalte Kartonformen. Scheinwerfer an den Säulen, grüne Fluchtschilder
  const yb = BODEN + (11 * 4) / 23 + 0.2, px = STIEGE_O.xp - 0.192;
  haenge(spruchband(6.3, 1.06), -px, yb, STIEGE_O.zm - 0.3, Math.PI / 2);
  for (const [z, hb, h, d, f, g] of [[24.2, 0.42, 0.72, 0.3, 0x3553a4, 0xc23a34], [23.2, 0.24, 0.86, 0.1, 0x1f1d22, 0xd86a2a], [22.75, 0.17, 0.52, -0.25, 0x5b3f8f, 0x7a5cb0], [22.3, 0.28, 0.44, -0.12, 0xb82f36, 0xe8e4dc]] as number[][]) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), d), teil = (x: number, u: number, bh: number, bt: number, t: number, c: number) => b.form(new THREE.BoxGeometry(t, bh, bt), new THREE.Matrix4().compose(new THREE.Vector3(0, u, 0).applyQuaternion(q).add(new THREE.Vector3(px - x, yb, z)), q, new THREE.Vector3(1, 1, 1)), c, deko);
    teil(0.05, 0, h, hb, 0.09, f); teil(0.1, h * 0.12, h * 0.34, hb * 0.98, 0.012, g);
  }
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const x = s * 5.62, z = STIEGE_O.zm + k * 3.28; b.box(s * 5.6, 4.35, z, 0.05, 1.25, 0.05, 0x1c1d20, deko);
    for (const [y, an] of [[5.25, false], [4.85, k > 0], [4.45, false]] as [number, boolean][]) scheinwerfer(b, x - s * 0.2, y, z, s > 0 ? Math.PI / 2 : -Math.PI / 2, an);
    if (k > 0) notausgang(b, haenge, s * 5.8, 4.75, z - 0.21, Math.PI);
  }
}
/** Bühnenscheinwerfer mit Torblenden, schaut waagrecht zur Grube und leicht nach unten; n = Seite, auf der die Säule steht */
function scheinwerfer(b: Bauer, x: number, y: number, z: number, n: number, an: boolean) {
  const r = -Math.sign(Math.sin(n)), S = 0x1d1e21;
  b.box(x, y - 0.11, z, 0.26, 0.22, 0.2, S, { ...deko, rund: 0.02 }); b.zylinder(x + r * 0.15, y - 0.03, z, 0.085, 0.085, 0.06, an ? 0xffd9a0 : 0x3a3c40, { ...(an ? licht : deko), kippZ: Math.PI / 2, seiten: 18 });
  for (const s of [-1, 1]) { b.stab([x + r * 0.13, y + s * 0.1, z], [x + r * 0.29, y + s * 0.17, z], 0.012, S, { ...deko, breite: 0.2 }); b.box(x + r * 0.2, y - 0.09, z + s * 0.12, 0.15, 0.18, 0.012, S, deko); }
  b.stab([x, y, z], [x - r * 0.2, y + 0.06, z], 0.035, S, { ...deko, seiten: 6 });
}
/** Spruchband wie auf den Fotos. Dort stehen echte Namen, hier stehen die Unterrichtsfächer. */
const spruchband = (br: number, h: number) => bildSpaeter(br, h, (g, w, hh) => {
  g.fillStyle = '#f4f3f0'; g.fillRect(0, 0, w, hh); const F = ['DEUTSCH', 'ENGLISCH', 'FRANZÖSISCH', 'LATEIN', 'SPANISCH', 'MATHEMATIK', 'PHYSIK', 'CHEMIE', 'BIOLOGIE', 'INFORMATIK', 'GEOGRAPHIE', 'GESCHICHTE', 'MUSIK', 'KUNST', 'WERKEN', 'BEWEGUNG', 'SPORT', 'ETHIK', 'RELIGION', 'PHILOSOPHIE', 'PSYCHOLOGIE'];
  const gr = hh * 0.088; g.fillStyle = '#4a4e63'; g.textBaseline = 'middle'; let i = 0;
  for (let z = 0; z < 7; z++) { let x = w * (0.03 + (z % 3) * 0.012); while (x < w * 0.9) { const t = F[(i * 8 + z * 5) % F.length]; g.font = `${i % 2 ? 400 : 800} ${gr}px ${SCHRIFT}`; g.fillText(t, x, hh * (0.13 + z * 0.123)); x += g.measureText(t).width + gr * 0.6; g.font = `800 ${gr}px ${SCHRIFT}`; g.fillText('•', x, hh * (0.13 + z * 0.123)); x += gr * 1.1; i++; } }
}, 160, 0xf4f3f0);

/** Dreieckige Stufenecke: Punkt (x, z) im Winkel, Schenkel dx und dz */
function ecke(b: Bauer, x: number, z: number, dx: number, dz: number, y: number, h: number, farbe: number) {
  const p: P2[] = [[x, z], [x + dx, z], [x, z + dz]], l = Math.hypot(dx, dz), d = Math.atan2(-dz, -dx), mx = x + dx / 2, mz = z + dz / 2, nx = Math.sign(dx) * Math.SQRT1_2, nz = Math.sign(dz) * Math.SQRT1_2;
  boden(b, p, farbe, 'lino', y + h);
  for (const [t, yy, hh, tief, f] of [[-0.004, y, h - 0.03, 0.02, 0xd9b98c], [0.002, y + h - 0.03, 0.034, 0.03, 0x9d8a6c]]) b.box(mx + nx * t, yy, mz + nz * t, l, hh, tief, f, { ...deko, stoff: 'lino', drehung: d });
}

function tischfussball(b: Bauer, x: number, y: number, z: number) {
  merke('wuzzler', x, y, z, 0.9);
  wuzzler(b, x, y, z);
}

// ---------- 1. Stock: Galerie ----------
function decke(b: Bauer, y: number, boden: number, loch = LOCH) {
  // Geschoßdecke rund um den Luftraum: unten weiß, oben Linoleum
  const st: [number, number, number, number][] = [[0, (z0 + loch.z0) / 2, x1 - x0, loch.z0 - z0], [0, (loch.z1 + z1) / 2, x1 - x0, z1 - loch.z1]];
  for (const s of [-1, 1]) st.push([(s * (loch.x + x1)) / 2, (loch.z0 + loch.z1) / 2, x1 - loch.x, loch.z1 - loch.z0]);
  for (const [x, z, bx, tz] of st) { b.box(x, y - 0.4, z, bx, 0.38, tz, F.WEISS, { ...deko, stoff: 'akustik' }); b.box(x, y - 0.02, z, bx, 0.02, tz, boden, { ...deko, stoff: 'lino' }); b.kollision(x, y - 0.2, z, bx, 0.4, tz); }
}
function galerie(b: Bauer, haenge: Haenge) {
  const y = GALERIE, H = RH + 0.38;
  decke(b, y, F.OCKER);
  // Streifen unter den Seitenwänden, an den vier Ecken geht man darüber in den Verteiler
  for (const s of [-1, 1]) b.box(s * (x1 + 0.105), y - 0.02, (z0 + z1) / 2, 0.21, 0.02, z1 - z0, F.OCKER, { ...deko, stoff: 'lino' });
  bruestung(b, 'x', LOCH.z0, -LOCH.x, -3.3, y); bruestung(b, 'x', LOCH.z0, 3.3, LOCH.x, y); for (const s of [-1, 1]) bruestung(b, 'x', LOCH.z1, s > 0 ? STIEGE_U.xo : -LOCH.x, s > 0 ? LOCH.x : -STIEGE_U.xo, y);
  for (const s of [-1, 1]) {
    const rand = STIEGE_O.zs + STIEGE_O.bs / 2 + 0.16; bruestung(b, 'z', s * LOCH.x, LOCH.z0, STIEGE_O.zm - rand, y); bruestung(b, 'z', s * LOCH.x, STIEGE_O.zm + rand, LOCH.z1, y);
    b.box(s * 4.4, y, 31.75, 0.5, 3.58, 0.5, WEISSBETON, { stoff: 'putz', rund: 0.012 }); b.box(s * 3.97, y, 31.75, 0.34, 3.58, 0.44, ROST, { stoff: 'glatt', rund: 0.012 });
  }
  // Wände zu den Räumen; an den vier Ecken bleibt der Gang zu den Verteilern offen
  const seiteZ = (s: 1 | -1) => wand(b, 'z', s * (x1 + 0.15), 9.8, 36.75, y, H, 0.3, F.WEISS, tuerLoecher('galerie', 'z', s * (x1 + 0.15)), F.SOCKEL);
  seiteZ(1); seiteZ(-1);
  for (const z of [z0 - 0.15, z1 + 0.15]) wand(b, 'x', z, -12.1, 12.1, y, H, 0.3, F.WEISS, tuerLoecher('galerie', 'x', z), F.SOCKEL);

  plakate(haenge);
  merke('aussicht', -6.2, y, LOCH.z1, 1.1); merke('aussicht', 6.2, y, LOCH.z1, 1.1); merke('aussicht', LOCH.x, y, 15.6, 1.1);
  haenge(schild(['Galerie: Geschichte der Schmelz'], 3.6, 0.42, '#17324a'), 0, y + 2.75, z0 + 0.02);
  // Verglaste Regiekabine über dem Eingang
  const kx = 3.2, ka = LOCH.z0, ke = 14.4, km = (ka + ke) / 2, G = 0x8b9398;
  b.box(0, y - 0.42, km, 2 * kx + 0.2, 0.4, ke - ka + 0.1, WEISSBETON, { stoff: 'putz' }); b.box(0, y, ke, 2 * kx, 0.85, 0.12, WEISSBETON, { stoff: 'putz' });
  for (const s of [-1, 1]) b.box(s * kx, y, km, 0.12, 0.85, ke - ka, WEISSBETON, { stoff: 'putz' });
  b.box(0, y + 2.6, km, 2 * kx + 0.2, 0.14, ke - ka + 0.2, G, deko); b.box(0, y, ka, 2 * kx, 2.6, 0.08, 0xe9e6de, { stoff: 'putz' });
  tuerZu(b, haenge, -1.8, y, ka - 0.04, Math.PI, F.GELB, 'REGIE');
  b.box(0, y + 0.85, ke, 2 * kx, 1.75, 0.02, 0xcfe8ee, { ...deko, art: 'glas' }); for (const s of [-1, 1]) b.box(s * kx, y + 0.85, km, 0.02, 1.75, ke - ka, 0xcfe8ee, { ...deko, art: 'glas' });
  for (let i = 0; i <= 5; i++) b.box(-kx + (i * 2 * kx) / 5, y + 0.85, ke, 0.07, 1.75, 0.09, G, deko); b.box(0, y + 0.85, ke, 2 * kx, 0.06, 0.1, G, deko); b.box(0, y + 2.05, ke, 2 * kx, 0.05, 0.09, G, deko);
  b.box(0, y + 0.8, ke - 0.45, 4.6, 0.05, 0.6, 0x3a3f45, deko); b.box(-0.8, y + 0.85, ke - 0.5, 1.4, 0.09, 0.45, 0x1c1d20, { ...deko, kippX: -0.12 }); for (let i = 0; i < 12; i++) b.box(-1.4 + i * 0.11, y + 0.95, ke - 0.45, 0.02, 0.02, 0.05, i % 3 ? 0xe8e8e4 : 0xe0483b, deko); b.box(1.2, y + 0.85, ke - 0.35, 0.5, 0.34, 0.03, 0x202327, deko);
  rasterleuchte(b, 0, y + 2.6, km, 1.5, 'x');
  // Bänke, Sofas, Schaumstoff-Requisiten
  for (const x of [-6.6, 6.6]) { bank(b, x, y, 9.42, 1.9, 0.42); for (const k of [-0.8, 0.8]) b.box(x + k, y, 9.42, 0.05, 0.42, 0.36, F.STAHL, deko); }
  sofa(b, -4.6, y, 36.35, 0, 2.1, 0x3b6f9f); sofa(b, 4.6, y, 36.35, 0, 2.1, 0x7d858c); pflanze(b, 7, y, 36.3, 1.3); pflanze(b, -7, y, 36.3, 1.2); pflanze(b, 11.4, y, 9.5, 1.2);

  // Decke des Atriums mit großem Oberlicht, offen über den Stiegen und um den Lift
  const ox = 2.75, a0 = 17.9, a1 = 28.35, dy = OG2 - 0.4, o: BauOpt = { ...deko, stoff: 'akustik' }, D = (ax: number, bx: number, az: number, bz: number) => b.box((ax + bx) / 2, dy, (az + bz) / 2, bx - ax, 0.3, bz - az, F.DECKE, o);
  D(-LOCH.x, LOCH.x, LOCH.z0, a0); D(-LOCH.x, LOCH.x, a1, LIFT.z0);
  for (const s of [-1, 1]) {
    const S = (a: number, e: number, za: number, ze: number) => D(Math.min(s * a, s * e), Math.max(s * a, s * e), za, ze);
    S(LIFT.b, LOCH.x, LIFT.z0, LOCH.z1); S(ox, HAUS_O.x0, a0, a1); S(HAUS_O.x0, LOCH.x, a0, HAUS_O.z0); S(HAUS_O.x0, LOCH.x, HAUS_O.z1, a1);
    b.box(s * (ox + 0.05), dy + 0.3, (a0 + a1) / 2, 0.1, 1.2, a1 - a0, F.WEISS, { ...deko, stoff: 'putz' });
  }
  for (const z of [a0 - 0.05, a1 + 0.05]) b.box(0, dy + 0.3, z, 2 * ox, 1.2, 0.1, F.WEISS, { ...deko, stoff: 'putz' });
  b.box(0, dy + 1.5, (a0 + a1) / 2, 2 * ox, 0.04, a1 - a0, 0xffffff, { ...deko, art: 'fenster' });
  for (let i = 0; i <= 6; i++) b.box(0, dy + 1.34, 18 + i * 1.708, 2 * ox, 0.16, 0.07, 0xdfe4e5, deko); for (const x of [-ox / 2, 0, ox / 2]) b.box(x, dy + 1.38, (a0 + a1) / 2, 0.07, 0.12, a1 - a0, 0xdfe4e5, deko);
  for (const s of [-1, 1]) { for (let z = 14; z < 31; z += 3.4) if (z < HAUS_O.z0 || z > HAUS_O.z1) b.zylinder(s * 6.3, dy - 0.02, z, 0.13, 0.13, 0.03, LAMPE, { ...licht, seiten: 20 }); for (const z of [13.5, 27.5, 32.5]) rasterleuchte(b, s * 12.2, dy, z, 1.5, 'z'); rasterleuchte(b, s * 12.4, dy, 20, 1.5, 'z'); }
  for (const x of [-6.5, 0, 6.5]) rasterleuchte(b, x, dy, 10.8, 1.5, 'x');
  for (const x of [-6.5, -2.6, 2.6, 6.5]) rasterleuchte(b, x, dy, 34.2, 1.5, 'x'); // hinter dem Lift war es finster
}

function plakate(haenge: Haenge) {
  const zO = [27.6, 24.4, 21.2, 18], zW = [18, 21.2, 24.4, 27.6];
  for (let i = 0; i < HISTORIE_ZAHL; i++) { const s = i < 4 ? -1 : 1; haenge(geschichtsplakat(i), s * (x1 - 0.02), GALERIE + 1.95, i < 4 ? zW[i] : zO[i - 4], -s * Math.PI / 2); }
}

// ---------- 2. Stock rund um den Dachgarten ----------
export const HOFTUER = { x: 6.3, br: 1.2 };
/** Fenster zum Dachgarten: [Mitte, Breite] je Wandseite */
export const HOFFENSTER = { lang: [14.3, 16.87, 27.15, 29.72], quer: [-6.3, -3.15, 3.15, 6.3], br: 2.0, unten: 0.9, oben: 2.9 };

function stock2(b: Bauer, haenge: Haenge) {
  const y = OG2, H = RH, W = Math.PI / 2, O = -W;
  const platte = (ax: number, bx: number, az: number, bz: number) => { const x = (ax + bx) / 2, z = (az + bz) / 2; b.in('innen-galerie', 'innen', () => b.box(x, y - 0.4, z, bx - ax, 0.38, bz - az, F.WEISS, { ...deko, stoff: 'akustik' })); b.box(x, y - 0.02, z, bx - ax, 0.02, bz - az, F.OCKER, { ...deko, stoff: 'lino' }); b.kollision(x, y - 0.2, z, bx - ax, 0.4, bz - az); };
  platte(x0, x1, z0, LOCH.z0); platte(x0, x1, LOCH.z1, z1); platte(LOCH.x, x1, LOCH.z0, LOCH.z1);
  platte(x0, -LOCH.x, LOCH.z0, LOCH.z1);
  // Streifen unter den Seitenwänden: An den vier Ecken geht man darüber in den Verteiler
  platte(x1, x1 + 0.2, z0, z1); platte(x0 - 0.2, x0, z0, z1);
  // Brüstung am Stiegenloch: offen ist nur der breite Lauf in der Mitte
  const gelaender = () => { const m = STIEGE_O.bm / 2 + 0.06; for (const s of [-1, 1]) { bruestung(b, 'z', s * (LOCH.x + 0.09), HAUS_O.z0 - 0.02, STIEGE_O.zm - m, y, 0); bruestung(b, 'z', s * (LOCH.x + 0.09), STIEGE_O.zm + m, HAUS_O.z1 + 0.02, y, 0); } };
  gelaender();
  // Von unten sieht man durch die Treppenöffnung. Dafür steht ein schlichter Kopf bereit, solange der 2. Stock selbst nicht gezeichnet wird.
  b.in('innen-kopf', 'innen', () => {
    const kb = -LOCH.x - x0, km = (z0 + z1) / 2, kl = z1 - z0;
    gelaender();
    for (const s of [-1, 1]) {
      const kx = (s * (x1 + LOCH.x)) / 2, hx = s * (LOCH.x + 0.08); b.box(kx, y + H, km, kb, 0.1, kl, F.DECKE, { ...deko, stoff: 'raster' });
      for (const [x, z, bx, bz] of [[s * (x1 + 0.05), km, 0.1, kl], [hx, (LOCH.z0 + HAUS_O.z0) / 2 + 0.03, 0.1, HAUS_O.z0 - LOCH.z0 - 0.02], [hx, (HAUS_O.z1 + LOCH.z1) / 2, 0.1, LOCH.z1 - HAUS_O.z1 - 0.02], [kx, z0 - 0.05, kb, 0.1], [kx, z1 + 0.05, kb, 0.1]]) { b.box(x, y, z, bx, H, bz, F.WEISS, { ...deko, stoff: 'putz' }); b.box(x, y, z, bx + 0.02, 1.02, bz + 0.02, F.SOCKEL, deko); }
      for (const z of [13.5, 18.5, 23.5, 28.5]) rasterleuchte(b, s * 11.7, y + H, z, 1.8, 'z');
    }
  });
  b.box(0, y + H, (z0 + LOCH.z0 - 0.1) / 2, x1 - x0, 0.1, LOCH.z0 - 0.1 - z0, F.DECKE, { stoff: 'raster' }); b.box(0, y + H, (z1 + LOCH.z1 + 0.1) / 2, x1 - x0, 0.1, z1 - LOCH.z1 - 0.1, F.DECKE, { stoff: 'raster' });
  for (const s of [-1, 1]) b.box((s * (LOCH.x + 0.1 + x1)) / 2, y + H, (LOCH.z0 + LOCH.z1) / 2, x1 - LOCH.x - 0.1, 0.1, LOCH.z1 - LOCH.z0 + 0.2, F.DECKE, { stoff: 'raster' });
  // Außenwände des Gangs
  wand(b, 'z', x1 + 0.15, 9.8, 35.65, y, H, 0.3, F.WEISS, [[16, 1.3, 2.4], ...tuerLoecher('stock2', 'z', x1 + 0.15)], F.SOCKEL); wand(b, 'z', x0 - 0.15, 9.8, 36.75, y, H, 0.3, F.WEISS, [[30, 1.3, 2.4], ...tuerLoecher('stock2', 'z', x0 - 0.15)], F.SOCKEL);
  for (const z of [z0 - 0.15, z1 + 0.15]) wand(b, 'x', z, -12.1, 12.1, y, H, 0.3, F.WEISS, tuerLoecher('stock2', 'x', z), F.SOCKEL);
  b.box(x1 + 0.15, y - 0.3, 16, 0.3, 0.3, 1.3, 0x6d7277, { stoff: 'lino' }); b.box(x0 - 0.15, y - 0.3, 30, 0.3, 0.3, 1.3, 0x6d7277, { stoff: 'lino' });
  tuerblatt(b, x1 + 0.3, y, 15.4, 1.3, 1.1); tuerblatt(b, x0 - 0.3, y, 29.4, Math.PI - 1.3, 1.1);
  haenge(nummernschild('R 66|KLASSE'), x1 - 0.012, y + 1.62, 14.9, O); haenge(nummernschild('R 55|KLASSE'), x0 + 0.012, y + 1.62, 28.9, W);
  for (const [z, nr] of [[24.2, 'WC|Mädchen'], [26.2, 'WC|Burschen']] as [number, string][]) tuerZu(b, haenge, x1, y, z, O, 0x9da2a5, nr);
  for (const [z, nr] of [[21.2, 'WC|Mädchen'], [23.2, 'WC|Burschen']] as [number, string][]) tuerZu(b, haenge, x0, y, z, W, 0x9da2a5, nr);
  // Wand zum Dachgarten, Gangseite
  const hw = (laengs: 'x' | 'z', fest: number, a: number, e: number, mitten: number[], tueren: number[]) => {
    const X = laengs === 'x', q = (p: number, l: number, yy: number, h: number, t: number, f: number, o: BauOpt = { stoff: 'putz' }) => b.box(X ? p : fest, y + yy, X ? fest : p, X ? l : t, h, X ? t : l, f, o);
    const HF = HOFFENSTER; let pos = a, tuer = false;
    /** Blauer Anstrich, an den freien Ecken 1 cm weiter als die Wand (bündig würde er flackern) */
    const anstrich = (von: number, bis: number, frei: boolean, h = 1.02) => { const p = von === a || tuer ? von - 0.01 : von, w = bis === e || frei ? bis + 0.01 : bis; q((p + w) / 2, w - p, 0, h, 0.14, F.SOCKEL, { ...deko, stoff: 'glatt' }); const p1 = p < von ? p - 0.01 : p, w1 = w > bis ? w + 0.01 : w; q((p1 + w1) / 2, w1 - p1, 0, 0.1, 0.164, 0x34404c, deko); };
    for (const m of mitten) {
      const t = tueren.includes(m), br = t ? HOFTUER.br : HF.br, un = t ? 0 : HF.unten;
      q((pos + m - br / 2) / 2, m - br / 2 - pos, 0, H, 0.12, F.WEISS); anstrich(pos, m - br / 2, t); tuer = t;
      if (un) { q(m, br, 0, un, 0.12, F.WEISS); q(m, br, 0, un, 0.14, F.SOCKEL, { ...deko, stoff: 'glatt' }); q(m, br, 0, 0.1, 0.164, 0x34404c, deko); q(m, br + 0.1, un, 0.04, 0.34, 0xf6f4ee, { ...deko, rund: 0.012 }); }
      q(m, br, HF.oben, H - HF.oben, 0.12, F.WEISS); pos = m + br / 2;
    }
    q((pos + e) / 2, e - pos, 0, H, 0.12, F.WEISS); anstrich(pos, e, true);
  };
  for (const s of [-1, 1]) { hw('z', s * (LOCH.x + 0.18), LOCH.z0 - 0.24, HAUS_O.z0 + 0.1, HOFFENSTER.lang.filter((z) => z < 20), []); hw('z', s * (LOCH.x + 0.18), HAUS_O.z1, LOCH.z1 + 0.24, HOFFENSTER.lang.filter((z) => z > 20), []); }
  hw('x', LOCH.z0 - 0.18, -LOCH.x - 0.12, LOCH.x + 0.12, HOFFENSTER.quer, []);
  // Südwand mit dem Lift in der Mitte
  for (const s of [-1, 1]) hw('x', LOCH.z1 + 0.18, s > 0 ? LIFT.b : -LOCH.x - 0.12, s > 0 ? LOCH.x + 0.12 : -LIFT.b, HOFFENSTER.quer.filter((x) => x * s > 0), [-HOFTUER.x, HOFTUER.x]);
  for (const s of [-1, 1]) b.box(s * (LIFT.b - 0.01), y, LOCH.z1 + 0.05, 0.06, H, 0.18, F.GRAU, { ...deko, stoff: 'metall' }); b.box(0, y + H, LOCH.z1 + 0.02, 2 * LIFT.b, 0.08, 0.2, F.DECKE, { ...deko, stoff: 'raster' });
  for (const s of [-1, 1]) haenge(schild(['Dachgarten'], 1.1, 0.26, '#7a9a3a'), s * HOFTUER.x, y + 3.15, LOCH.z1 + 0.25, 0);
  for (const s of [-1, 1]) for (const z of [13.5, 18.5, 23.5, 28.5, 33.5]) rasterleuchte(b, s * 11.7, y + H, z, 1.8, 'z');
  for (const z of [10.8, 33.2]) for (const x of [-6.5, 0, 6.5]) rasterleuchte(b, x, y + H, z, 1.8, 'x');
  (['kaltwarm', 'parkett', 'licht', 'punkte', 'spiegel', 'schrift'] as Plakat[]).forEach((n, i) => haenge(plakat(n), -8 + i * 3.2, y + [1.85, 1.79, 1.9, 1.82, 1.88, 1.8][i], z0 + 0.02));
  (['fernblau', 'linie', 'raster', 'kippbild'] as Plakat[]).forEach((n, i) => haenge(plakat(n), [-10.5, -4, 4, 10.5][i], y + 1.85, z1 - 0.02, Math.PI));
  for (const [x, z] of [[-11.6, 9.42], [0, 9.42], [11.6, 9.42]]) { bank(b, x, y, z, 1.9, 0.42); for (const k of [-0.8, 0.8]) b.box(x + k, y, z, 0.05, 0.42, 0.36, F.STAHL, deko); }
  // Spinde an der Ostwand
  for (let i = 0; i < 4; i++) merke('spind', x1 - 0.3, y, 20.5 + i * 0.62, 1.1);
  const sf = [0x3c6590, 0x9aa1a5, 0x55779a]; for (let i = 0; i < 7; i++) { const z = 20.3 + i * 0.42; spind(b, x1 - 0.23, y, z, -Math.PI / 2, sf[Math.floor(i / 3) % 3]); } b.kollision(x1 - 0.22, y + 0.9, 21.56, 0.44, 1.8, 2.95, undefined, true);
  pflanze(b, 10.7, y, 36.6, 1.4); pflanze(b, -9, y, 36.6, 1.2); pflanze(b, 10.6, y, 9.5, 1.2); pflanze(b, -9.75, y, 13.1, 1.1);
  bewohnt2(b, haenge, y);
}
/** Der 2. Stock an einem Schultag: Garderoben, Aushänge und Arbeiten an den langen Wänden. Türen stehen im Raumplan. */
function bewohnt2(b: Bauer, haenge: Haenge, y: number) {
  const W = Math.PI / 2, O = -W;
  // Westgang
  garderobe(b, x0, y, 14.1, W, { saat: 1, l: 2.8 }); streuzettel(haenge, x0, y + 1.72, 16.35, W, 0.85, 1.05, [0, 1, 9, 11], 1);
  korktafel(b, haenge, x0, y + 1.74, 34.9, W, 1.9, 1.1, [8, 0, 12, 10, 19, 1, 21, 9], 7); zettel(haenge, x0, y + 1.6, 24.35, W, [[17, 0, 0, 0.04, 0.8]]);
  garderobe(b, x0, y, 26.6, W, { saat: 2, l: 2.5, voll: 0.5 });
  haenge(plakat('notruf'), x0 + 0.02, y + 1.78, 31.95, W); loescher(b, haenge, x0, y, 31.15, W); streuzettel(haenge, x0, y + 1.7, 33.15, W, 0.8, 0.75, [2, 11, 1], 3);
  notausgang(b, haenge, x0 + 0.06, y + 2.72, 22.2, W); // zeigt nach Norden zum Austritt der Stiege
  // Ostgang
  garderobe(b, x1, y, 12.7, O, { saat: 5, l: 2.8, voll: 0.7 });
  streuzettel(haenge, x1, y + 1.78, 18.6, O, 2.4, 1.05, ARBEITEN, 4, 1.35); uhr(b, x1 - 0.05, y + 2.82, 18.7, O, 0.2);
  garderobe(b, x1, y, 28.9, O, { saat: 6, l: 2.5, voll: 0.45 }); streuzettel(haenge, x1, y + 1.7, 34.3, O, 0.9, 0.75, [0, 12, 2, 1], 9);
  loescher(b, haenge, x1, y, 30.9, O);
  // Auf den Spinden bleibt immer etwas liegen
  b.box(x1 - 0.22, y + 1.8, 20.65, 0.3, 0.2, 0.42, 0x8f7c5e, { ...deko, stoff: 'gewebe', drehung: 0.12 }); stapel(b, x1 - 0.2, y + 1.8, 21.5, 6, 17); b.kugel(x1 - 0.22, y + 1.91, 22.4, 0.11, 0x8c5a3c, { ...deko, fein: 2 });
  // Nord- und Südgang: Zwischen den gerahmten Bildern hängen Zettel und Unterrichtsblätter
  streuzettel(haenge, -6.4, y + 1.72, z0, 0, 0.62, 0.75, UNTERRICHT, 2); streuzettel(haenge, 6.4, y + 1.76, z0, 0, 0.62, 1.05, ARBEITEN, 12); zettel(haenge, -11.6, y + 1.66, z0, 0, [[12, -0.2, 0.04, 0.02, 1.6], [19, 0.24, -0.03, -0.03, 1.25]]);
  korktafel(b, haenge, 11.3, y + 1.74, z0, 0, 1.6, 1.05, ZETTEL, 13);
  streuzettel(haenge, -7.3, y + 1.74, z1, Math.PI, 2.2, 0.75, [3, 22, 4, 20, 14], 15, 1.3); streuzettel(haenge, 6.7, y + 1.72, z1, Math.PI, 1.6, 1.05, UNTERRICHT, 16);
  papierkorb(b, x0 + 0.24, y, 19.6, 0x4a5158, 3); papierkorb(b, x1 - 0.24, y, 19.9, 0x4a5158, 6); papierkorb(b, 1.35, y, z0 + 0.3, 0x4a5158, 8);
}

// ---------- Südgang und Verbindung zum Turnsaal ----------
function suedgang(b: Bauer, haenge: Haenge) {
  const a0 = 37.3, a1 = 43.7, X = 13.9;
  for (const [a, e, c, d] of [[-X, X, a0, 39.93], [-4.94, 1.68, 39.93, a1], [10.47, X, 39.93, a1], [-X, -11.67, 39.93, a1]]) { b.box((a + e) / 2, 0, (c + d) / 2, e - a, BODEN, d - c, F.OCKER, { stoff: 'lino' }); b.box((a + e) / 2, BODEN + RH, (c + d) / 2, e - a, 0.15, d - c, F.DECKE, { stoff: 'raster' }); }
  // An der Fassade stehen R 10 und R 11 (stockwerke.ts), dazwischen bleibt der Durchgang zu den Turnsälen
  wand(b, 'x', a1 + 0.07, -4.98, 1.7, BODEN, RH, 0.14, F.WEISS, [[0, 2.7, 2.6]], F.SOCKEL);
  for (const s of [-1, 1]) { const [a, e] = s > 0 ? [10.5, 14] : [-14, -11.65]; wand(b, 'x', a1 + 0.07, a, e, BODEN, RH, 0.14, F.WEISS, [], F.SOCKEL); }
  // Spinde in Blau und Grau in der Nische neben dem Durchgang
  const f = [0x3c6590, 0x9aa1a5, 0x55779a, 0xc3c7c8]; for (let i = 0; i < 7; i++) spind(b, -4.7 + i * 0.42, BODEN, a1 - 0.23, Math.PI, f[Math.floor(i / 2) % 4]); b.kollision(-3.44, BODEN + 0.9, a1 - 0.22, 2.95, 1.8, 0.44, undefined, true);
  stapel(b, -4.2, BODEN + 1.8, a1 - 0.22, 5, 61); b.box(-2.7, BODEN + 1.8, a1 - 0.22, 0.5, 0.24, 0.32, 0x8f7c5e, { ...deko, stoff: 'gewebe', drehung: -0.08 });
  const w0 = 39.86; korktafel(b, haenge, 5.8, BODEN + 1.74, w0, Math.PI, 2.2, 1.1, ZETTEL, 51); streuzettel(haenge, 3.4, BODEN + 1.72, w0, Math.PI, 1.6, 0.75, UNTERRICHT, 54, 1.1); streuzettel(haenge, -7.4, BODEN + 1.78, w0, Math.PI, 2.7, 1.1, ARBEITEN, 53, 1.4); loescher(b, haenge, -5.5, BODEN, w0, Math.PI);
  bank(b, 12.3, BODEN, a1 - 0.35, 1.9, 0.42); for (const s of [-0.8, 0.8]) b.box(12.3 + s, BODEN, a1 - 0.35, 0.05, 0.42, 0.36, F.STAHL, deko);
  for (let x = -13.5; x <= 13.5; x += 4.5) rasterleuchte(b, x, BODEN + RH, 38.65, 2.4, 'x');
  haenge(schild(['↑ Turnsäle'], 1.9, 0.36, '#c98a10'), 0, BODEN + 2.95, a1 - 0.02, Math.PI);
  // Glasgang zum Turnsaal
  b.box(0, 0, 50.35, 2.9, BODEN, 13.3, F.OCKER, { stoff: 'lino' });
  for (const s of [-1, 1]) {
    b.box(s * 1.4, BODEN, 50.34, 0.1, 0.9, 12.9, F.WEISS, { ...deko, stoff: 'putz' }); b.kollision(s * 1.42, 2, 50.5, 0.1, 4, 13.2);
    b.box(s * 1.4, BODEN + 0.9, 50.5, 0.02, 2.4, 13.2, 0xcfe8ee, { ...deko, art: 'glas' });
    for (let z = 44.4; z < 57; z += 2) b.box(s * 1.4, BODEN + 0.9, z, 0.09, 2.4, 0.08, 0xdfe4e5, deko); b.box(s * 1.38, BODEN + 0.88, 50.33, 0.18, 0.04, 12.86, 0xf6f4ee, deko);
  }
  b.box(0, BODEN + 3.3, 50.5, 2.9, 0.12, 13.2, F.DECKE, { stoff: 'akustik' });
  for (let z = 46; z < 57; z += 3) rasterleuchte(b, 0, BODEN + 3.3, z, 1.5, 'z');
}
