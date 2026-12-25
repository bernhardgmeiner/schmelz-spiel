// Das Innere der Schule: Eingangshalle, Atrium mit Sitzstufen, breiter Rundgang,
// Galerie im 1. Stock, 2. Stock rund um den Dachgarten. Gestaltung nach Fotos;
// Lage und Einrichtung der meisten Räume sind für das Spiel erfunden und zeigen
// bewusst nicht den echten Plan des Hauses.

import * as THREE from 'three';
import { ABSTURZ, Bauer, bildflaeche, pseudoZufall, schild, SCHRIFT, type BauOpt } from './bauer';
import { baueEingang } from './eingang';
import { TUER_BREITE, TUER_HOEHE } from './gebaeude';
import { ATRIUM, BODEN, GALERIE, GRUBE, LOCH, OG2, RH, STUFE } from './masse';
import { bank, deko, F, LAMPE, licht, lautsprecher, nummernschild, pflanze, rasterleuchte, schriftzug, sofa, stuhl, tisch, tuerblatt, tuerZu, uhr, vorhangLos, wand, type Haenge, type Oeffnung } from './moebel';
import { baueRaeume } from './raeume';
import { geschichtsplakat, HISTORIE_ZAHL, pinnwand, plakat, type Plakat } from './plakate';
import { christbaum } from './schmuck';
import { turnsaal } from './turnsaal';
import { jahreszeit } from '../kern/stand';
import { merke } from './stellen';

const { x0, x1, z0, z1 } = ATRIUM;
/** Zone → Schilder und Plakate darin */
export type Schilder = Map<string, THREE.Group>;

export function baueInnen(b: Bauer, szene: THREE.Scene): Schilder {
  const schilder: Schilder = new Map();
  const haenge: Haenge = (o, x, y, z, drehung = 0) => {
    let g = schilder.get(b.zone);
    if (!g) { g = new THREE.Group(); g.name = `schilder-${b.zone}`; schilder.set(b.zone, g); szene.add(g); }
    o.position.set(x, y, z); o.rotation.y = drehung; g.add(o); o.updateMatrixWorld(); o.matrixAutoUpdate = false;
  };
  baueEingang(b, haenge);
  b.in('innen-halle', 'innen', () => halle(b, haenge));
  b.in('innen-atrium', 'innen', () => atrium(b, haenge));
  b.in('innen-galerie', 'innen', () => galerie(b, haenge));
  b.in('innen-stock2', 'innen', () => stock2(b, haenge));
  baueRaeume(b, haenge);
  b.in('innen-gang', 'innen', () => suedgang(b, haenge));
  b.in('innen-turnsaal', 'innen', () => turnsaal(b, haenge));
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

/** Brüstung aus Sichtbeton mit Holzhandlauf auf kurzen dunklen Stützen */
export function bruestung(b: Bauer, laengs: 'x' | 'z', fest: number, a: number, e: number, y: number, unter = 0.42) {
  const X = laengs === 'x', m = (a + e) / 2, l = e - a, q = (p: number, yy: number, lx: number, h: number, t: number, f: number, o: BauOpt) => b.box(X ? p : fest, yy, X ? fest : p, X ? lx : t, h, X ? t : lx, f, o);
  q(m, y - unter, l, unter + 0.82, 0.18, F.BETON, { ...deko, stoff: 'beton' });
  for (let p = a + 0.35; p < e; p += 1.35) q(p, y + 0.82, 0.05, 0.12, 0.05, F.SCHWARZ, deko);
  q(m, y + 0.93, l + 0.02, 0.1, 0.17, F.HOLZ, { ...deko, stoff: 'holz', rund: 0.03 });
  b.absturz(X ? [a, y, fest] : [fest, y, a], X ? [e, y, fest] : [fest, y, e]);
}

/** Gerade Treppe entlang z mit Betonwangen und Holzhandlauf */
function treppe(b: Bauer, x: number, zu: number, zo: number, y0: number, y1: number, br: number, tritt: number, oben: number) {
  const n = 23, h = y1 - y0, L = zo - zu, dz = L / n, st = h / n, l = Math.hypot(h, L), w = Math.atan2(h, Math.abs(L)), s = Math.sign(L);
  for (let i = 0; i < n; i++) {
    b.box(x, y0 + i * st - 0.05, zu + (i + 0.5) * dz - s * 0.015, br, st + 0.05, Math.abs(dz) + 0.03, tritt, { ...deko, stoff: 'lino' });
    b.box(x, y0 + (i + 1) * st - 0.015, zu + i * dz - s * 0.01, br - 0.006, 0.02, 0.05, 0x26394d, deko);
  }
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -s * w), mz = (zu + zo) / 2, my = (y0 + y1) / 2;
  const schraeg = (px: number, dy: number, bx: number, hh: number, f: number, o: BauOpt, ll = l) => b.form(new THREE.BoxGeometry(bx, hh, ll), new THREE.Matrix4().compose(new THREE.Vector3(px, my + dy, mz), q, new THREE.Vector3(1, 1, 1)), f, { ...deko, ...o });
  schraeg(x, -0.24, br, 0.2, F.BETON, { stoff: 'beton' });
  b.kollision(x, my - 0.1 / Math.cos(w) + 0.05, mz, br, 0.2, l, q, false);
  for (const k of [-1, 1]) {
    const px = x + k * (br / 2 + 0.08);
    schraeg(px, 0.2, 0.16, 1.02, F.BETON, { stoff: 'beton' });
    for (let i = 1; i < 8; i++) b.box(px, y0 + (h * i) / 8 + 0.78, zu + (L * i) / 8, 0.045, 0.2, 0.045, F.SCHWARZ, deko);
    b.form(new THREE.BoxGeometry(0.15, 0.09, l), new THREE.Matrix4().compose(new THREE.Vector3(px, my + 1.0, mz), q, new THREE.Vector3(1, 1, 1)), F.HOLZ, { ...deko, stoff: 'holz' });
    b.absturz([px, y0, zu], [px, y1, zo], -0.3, ABSTURZ, 0.14);
  }
  void oben;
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

// ---------- Eingangshalle ----------
function halle(b: Bauer, haenge: Haenge) {
  const hx = 7, a0 = 0.3, a1 = z0;
  b.box(0, 0, a1 / 2, 2 * hx, BODEN, a1, F.BLAU, { stoff: 'lino' });
  b.box(0, BODEN, 1.55, 4.8, 0.012, 2.2, 0x33373b, { ...deko, stoff: 'gewebe' }); // Schmutzfangmatte
  for (const k of [-1, 1]) {
    wand(b, 'x', a0, k > 0 ? TUER_BREITE / 2 + 0.03 : -hx, k > 0 ? hx : -TUER_BREITE / 2 - 0.03, BODEN, RH, 0.3, F.WEISS, [], F.SOCKEL);
    wand(b, 'z', k * (hx + 0.15), a0, a1, BODEN, RH, 0.3, F.WEISS, [], F.SOCKEL);
    tuerZu(b, haenge, k * hx, BODEN, 5.4, k > 0 ? -Math.PI / 2 : Math.PI / 2, F.GELB, k > 0 ? 'Schul-|wart:in' : 'Schul-|ärztin');
  }
  b.box(0, TUER_HOEHE - 0.45, a0, TUER_BREITE + 0.1, 0.2, 0.3, F.WEISS, deko);
  b.box(0, BODEN + RH, (a1 + 0.2) / 2, 2 * hx + 0.6, 0.2, a1 - 0.2, F.DECKE, { stoff: 'raster' });
  for (const x of [-4.4, 0, 4.4]) for (const z of [2.7, 6.4]) rasterleuchte(b, x, BODEN + RH, z, 2.4, 'x');
  for (const k of [-1, 1]) {
    bank(b, k * 6.62, BODEN, 2.3, 0.44, 2.6);
    for (const z of [1.2, 2.3, 3.4]) { b.stab([k * 6.45, BODEN, z], [k * 6.45, BODEN + 0.42, z], 0.04, F.STAHL, deko); b.stab([k * 6.8, BODEN, z], [k * 6.8, BODEN + 0.42, z], 0.04, F.STAHL, deko); }
    pflanze(b, k * 6.35, BODEN, 8.2, 1.3);
  }
  haenge(schild(['Willkommen', 'Welcome · Bienvenue · Dobrodošli · Hoş geldiniz'], 2.8, 0.9, '#17324a'), -4.7, BODEN + 2.25, a0 + 0.17);
  haenge(schild(['Sekretariat · Direktion', '1. Stock ↑   Lehrer:innenzimmer 1. Stock ↑'], 2.8, 0.9, '#e0633c'), 4.7, BODEN + 2.25, a0 + 0.17);
  haenge(plakat('perspektive'), -hx + 0.02, BODEN + 1.85, 7.3, Math.PI / 2); haenge(plakat('farbkreis'), hx - 0.02, BODEN + 1.85, 7.3, -Math.PI / 2);
}

// ---------- Atrium, Erdgeschoß ----------
const GRUND = { x: 5.5, z0: 14, z1: 28 }; // blaue Fläche unten
const TIEFE = 0.9; // Auftritt der Sitzstufen
const TREPPE_X = 8.05, TREPPE = { zu: 31.4, zo: 25.4, podest: 23.9 };

function atrium(b: Bauer, haenge: Haenge) {
  const mz = (z0 + z1) / 2, r = pseudoZufall(5);
  // Grube mit Sitzstufen aus hellem Linoleum
  b.box(0, GRUBE - 0.3, mz, x1 - x0, 0.3, z1 - z0, F.BLAU, { stoff: 'lino' });
  streue(b, GRUBE, 21, [[-GRUND.x, GRUND.z0, GRUND.x, 19.2], [-GRUND.x, 22.8, GRUND.x, GRUND.z1]], 0.34);
  for (let k = 1; k <= 4; k++) {
    const oben = k === 4, h = STUFE * k, y = GRUBE, i = (k - 1) * TIEFE, a = k * TIEFE;
    const ix = GRUND.x + i, ax = oben ? x1 : GRUND.x + a, i0 = GRUND.z0 - i, i1 = GRUND.z1 + i, a0 = oben ? z0 : GRUND.z0 - a, a1 = oben ? z1 : GRUND.z1 + a;
    const f = oben ? F.BLAU : k === 2 ? 0xdcbb8e : F.STUFE, o: BauOpt = { stoff: 'lino' };
    b.box(0, y, (a0 + i0) / 2, 2 * ax, h, i0 - a0, f, o); b.box(0, y, (i1 + a1) / 2, 2 * ax, h, a1 - i1, f, o);
    for (const s of [-1, 1]) b.box((s * (ax + ix)) / 2, y, (i0 + i1) / 2, ax - ix, h, i1 - i0, f, o);
    // Stirnseiten und Kantenprofil
    for (const [z, d] of [[i0, 1], [i1, -1]]) { b.box(0, y + h - STUFE, z + d * 0.006, 2 * ix, STUFE - 0.03, 0.012, 0xd9b98c, { ...deko, stoff: 'lino' }); b.box(0, y + h - 0.03, z + d * 0.01, 2 * ix, 0.034, 0.03, 0x9d8a6c, deko); }
    for (const s of [-1, 1]) { b.box(s * (ix - 0.006), y + h - STUFE, (i0 + i1) / 2, 0.012, STUFE - 0.03, i1 - i0, 0xd9b98c, { ...deko, stoff: 'lino' }); b.box(s * (ix - 0.01), y + h - 0.03, (i0 + i1) / 2, 0.03, 0.034, i1 - i0, 0x9d8a6c, deko); }
    // Unregelmäßige Podeste und blaue Trittpolster
    if (oben) continue;
    for (const s of [-1, 1]) for (let z = i0 + 1.2 + r() * 1.5; z < i1 - 1.4; z += 2.6 + r() * 2.6) if (r() < 0.8) b.box(s * (ix + 0.42), y + h, z, 0.5, 0.05, 0.5 + r() * 0.5, r() < 0.75 ? 0x3c6590 : F.CREME, { ...deko, stoff: 'gewebe', rund: 0.02 });
    for (const [z, d] of [[i0, -1], [i1, 1]]) for (let x = -ix + 1 + r() * 1.5; x < ix - 1; x += 2.4 + r() * 2.6) if (r() < 0.8) b.box(x, y + h, z + d * 0.42, 0.5 + r() * 0.5, 0.05, 0.5, r() < 0.75 ? 0x3c6590 : F.CREME, { ...deko, stoff: 'gewebe', rund: 0.02 });
  }
  // Kleine Bühne für das Blitzquiz
  b.zylinder(0, GRUBE, 21, 1.55, 1.6, 0.12, F.ERLE, { seiten: 40, stoff: 'parkett' });

  // Außenwände mit Durchgängen
  const EGH = RH + 0.38, tuerZ: Oeffnung[] = [[16, 2, 2.4], [30, 2, 2.4]];
  for (const s of [-1, 1]) wand(b, 'z', s * (x1 + 0.15), z0, z1, BODEN, EGH, 0.3, F.WEISS, tuerZ, F.SOCKEL);
  wand(b, 'x', z1 + 0.15, x0 - 0.3, x1 + 0.3, BODEN, EGH, 0.3, F.WEISS, [[-6.2, 2.4, 2.5], [6.2, 2.4, 2.5]], F.SOCKEL);
  for (const s of [-1, 1]) wand(b, 'x', z0 - 0.15, s > 0 ? 7 : x0, s > 0 ? x1 : -7, BODEN, EGH, 0.3, F.WEISS, [], F.SOCKEL);
  for (const s of [-1, 1]) { for (const z of [16, 30]) b.box(s * (x1 + 0.15), 0, z, 0.3, BODEN, 2, 0x6d7277, { stoff: 'lino' }); b.box(s * 6.2, 0, z1 + 0.15, 2.4, BODEN, 0.3, 0x6d7277, { stoff: 'lino' }); }
  // Offene gelbe Türblätter und Raumschilder
  for (const s of [-1, 1]) for (const z of [16, 30]) for (const k of [-1, 1]) tuerblatt(b, s * (x1 + 0.3), BODEN, z + k * 0.94, s > 0 ? (k > 0 ? -1.25 : 1.25) : Math.PI + (k > 0 ? 1.25 : -1.25), 0.92);
  const tuer = (text: string, nr: string, farbe: string, s: number, z: number) => { haenge(schild([text], 1.9, 0.36, farbe), s * (x1 - 0.02), BODEN + 2.7, z, -s * Math.PI / 2); haenge(nummernschild(nr), s * (x1 - 0.012), BODEN + 1.62, z - 1.35, -s * Math.PI / 2); };
  tuer('Bibliothek', '14|BIBLIOTHEK', '#2f9c95', 1, 16); tuer('Klassenzimmer', '21|KLASSE', '#3f77b5', 1, 30);
  tuer('Labor', '37|LABOR', '#8a5bb0', -1, 16); tuer('Musiksaal', '52|MUSIKSAAL', '#d94f70', -1, 30);
  haenge(schild(['Turnsaal →'], 1.9, 0.36, '#c98a10'), 6.2, BODEN + 2.78, z1 - 0.02, Math.PI); haenge(schild(['← Turnsaal'], 1.9, 0.36, '#c98a10'), -6.2, BODEN + 2.78, z1 - 0.02, Math.PI);

  // Mächtige weiße Betonsäulen, durch beide Geschoße
  for (const s of [-1, 1]) for (const z of [12.3, 23.45, 31.75]) {
    b.box(s * 9.3, BODEN, z, 0.62, 7.6, 0.62, F.BETON, { stoff: 'beton', rund: 0.02 });
    if (z < 30) strahler(b, s * 8.85, 3.1, z, s > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const s of [-1, 1]) for (const z of [12.3, 31.75]) b.box(s * 4.4, BODEN, z, 0.62, RH, 0.62, z < 20 ? F.ROTBRAUN : F.BETON, { stoff: z < 20 ? 'glatt' : 'beton', rund: 0.02 });
  notausgang(b, haenge, -4.4, BODEN + 2.75, 12.64, 0); notausgang(b, haenge, 4.4, BODEN + 2.75, 31.42, Math.PI);
  // Schwarze Bühnenvorhänge zwischen den Säulen am Eingang
  for (const s of [-1, 1]) { vorhangLos(b, haenge, 12.25, s * 4.75, s * 6.4, BODEN + 0.04, RH - 0.1, 0x2d3037); vorhangLos(b, haenge, 12.25, s * 8.95, s * 7.9, BODEN + 0.04, RH - 0.1, 0x2d3037); b.box(s * 6.85, BODEN + RH - 0.1, 12.25, 4.4, 0.05, 0.08, 0x2a2c30, deko); }
  uhr(b, 0, 3.42, 14.52, 0, 0.36); uhr(b, 0, 3.42, 14.45, Math.PI, 0.36);

  // Buffet: Theke, Rollladen, Regal, Schriftzug
  const bz = 21.6;
  merke('buffet', x1 - 0.7, BODEN, bz - 0.9, 1.2, -Math.PI / 2); merke('kaffee', x1 - 0.7, BODEN, bz + 1.2, 1.2, -Math.PI / 2);
  merke('stapel', -13.3, BODEN, 19.2, 0.9); merke('pinnwand', x0, BODEN, 21.6, 1.7); merke('buehne', 0, GRUBE, 21, 0.4);
  for (const z of [25.2, 27.1]) merke('stehtisch', 12.2, BODEN, z, 0.8);
  for (const [x, z] of [[-6.62, 21.5], [6.62, 22.6], [-3, 29.12], [4.2, 29.12], [-6.62, 24]]) merke('stufe', x, GRUBE, z, 0.8, Math.abs(x) > 6 ? (x > 0 ? Math.PI / 2 : -Math.PI / 2) : 0, 0.36);
  if (jahreszeit() === 'winter') merke('christbaum', 12.45, BODEN, 10.3, 1.2);
  b.box(x1 - 0.55, BODEN, bz, 0.7, 1.02, 3.8, 0x9a5d48, { moebel: true, stoff: 'glatt' }); b.box(x1 - 0.55, BODEN + 1.02, bz, 0.86, 0.045, 3.95, 0xe9e4d8, { ...deko, rund: 0.015 });
  for (let i = 0; i < 14; i++) b.box(x1 - 0.05, BODEN + 2.62 - i * 0.045, bz, 0.05, 0.04, 3.62, i % 2 ? 0xb9bfc2 : 0xaab1b5, { ...deko, stoff: 'metall' });
  b.box(x1 - 0.02, BODEN + 1.05, bz, 0.05, 1.0, 3.6, 0x4a3426, { ...deko, stoff: 'holz' });
  for (let e = 0; e < 2; e++) { b.box(x1 - 0.14, BODEN + 1.32 + e * 0.36, bz, 0.22, 0.02, 3.5, F.ERLE, { ...deko, stoff: 'holz' }); for (let i = 0; i < 22; i++) { const f = [0xd9443a, 0x3f8f6a, 0xf0b63a, 0x3f77b5, 0xf4efe2, 0x8a4a2a][Math.floor(r() * 6)]; if (r() < 0.55) b.zylinder(x1 - 0.14, BODEN + 1.34 + e * 0.36, bz - 1.68 + i * 0.16, 0.032, 0.036, 0.21, f, { ...deko, seiten: 10 }); else b.box(x1 - 0.14, BODEN + 1.34 + e * 0.36, bz - 1.68 + i * 0.16, 0.1, 0.13 + r() * 0.08, 0.11, f, deko); } }
  b.box(x1 - 0.62, BODEN + 1.065, bz - 1.0, 0.44, 0.02, 0.9, 0xd8dcde, { ...deko, stoff: 'metall' });
  for (let i = 0; i < 8; i++) b.form(new THREE.TorusGeometry(0.075, 0.035, 8, 14, 4.2), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x1 - 0.72 + (i % 2) * 0.2, BODEN + 1.115, bz - 1.33 + Math.floor(i / 2) * 0.22), 0xc98430, deko);
  b.box(x1 - 0.55, BODEN + 1.065, bz + 1.2, 0.42, 0.42, 0.4, 0x2a2d31, { ...deko, rund: 0.03 }); b.zylinder(x1 - 0.8, BODEN + 1.065, bz + 1.2, 0.04, 0.035, 0.09, 0xfafafa, { ...deko, seiten: 12 });
  haenge(schriftzug('Buffet', 1.7, 0.5, '#c9502f', '#f4f1e9'), x1 - 0.02, BODEN + 3.05, bz, -Math.PI / 2);
  for (const z of [25.2, 27.1]) { b.zylinder(12.2, BODEN + 0.7, z, 0.4, 0.4, 0.03, 0xf3efe4, { ...deko, seiten: 28 }); b.zylinder(12.2, BODEN, z, 0.035, 0.035, 0.7, F.STAHL, deko); b.zylinder(12.2, BODEN, z, 0.25, 0.27, 0.025, F.STAHL, { ...deko, seiten: 20 }); b.kollision(12.2, BODEN + 0.36, z, 0.7, 0.72, 0.7, undefined, true); stuhl(b, 11.55, BODEN, z + 0.1, -Math.PI / 2 + 0.2, F.SCHWARZ, F.ALU); stuhl(b, 12.85, BODEN, z - 0.1, Math.PI / 2, F.SCHWARZ, F.ALU); }

  // Westseite: Pinnwand, Tischfußball, gestapelte Sessel, Klapptische
  haenge(pinnwand(), x0 + 0.02, BODEN + 1.85, 21.6, Math.PI / 2);
  tischfussball(b, -12.2, BODEN, 25.6);
  for (const [z, n] of [[18.9, 7], [19.5, 6]]) for (let i = 0; i < n; i++) { const y = BODEN + 0.42 + i * 0.07; b.box(-13.3, y, z, 0.4, 0.03, 0.4, 0x1f2125, { ...deko, rund: 0.012 }); b.box(-13.5, y + 0.3, z, 0.03, 0.24, 0.38, 0x1f2125, { ...deko, rund: 0.012 }); if (!i) for (const [p, q] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) b.stab([-13.3 + p, BODEN, z + q], [-13.3 + p, y + 0.1, z + q], 0.024, F.ALU, deko); }
  b.kollision(-13.3, BODEN + 0.7, 19.2, 0.5, 1.4, 1.1, undefined, true);
  tisch(b, -13.2, BODEN, 34.6, 0.7, 1.6, 0xf3efe4, F.STAHL); pflanze(b, 12.9, BODEN, 36.2, 1.5); pflanze(b, -12.9, BODEN, 36.3, 1.4); pflanze(b, -13, BODEN, 10, 1.3);
  for (const x of [-11.5, 11.4]) lautsprecher(b, x, BODEN + 2.9, 9.12, 0);
  for (const s of [-1, 1]) haenge(plakat(s > 0 ? 'linol' : 'scherenschnitt'), s * 10.4, BODEN + 1.95, z1 - 0.02, Math.PI);
  if (jahreszeit() === 'winter') christbaum(b, 12.45, BODEN, 10.3, 0.6);

  // Leuchten unter dem Rundgang
  for (const s of [-1, 1]) for (const z of [13.5, 18.5, 23.5, 28.5, 33.5]) rasterleuchte(b, s * 11.5, 3.9, z, 1.5, 'z');
  for (const z of [10.6, 34.8]) for (const x of [-6.5, -2.6, 2.6, 6.5]) rasterleuchte(b, x, 3.9, z, 1.5, 'x');

  // Treppen in den 1. Stock, im Luftraum
  for (const s of [-1, 1]) treppe(b, s * TREPPE_X, TREPPE.zu, TREPPE.zo, BODEN, GALERIE, 1.36, F.BLAU, 0);

  lift(b);
}

function tischfussball(b: Bauer, x: number, y: number, z: number) {
  merke('wuzzler', x, y, z, 0.9);
  b.box(x, y + 0.6, z, 0.78, 0.3, 1.42, 0x6b3f25, { moebel: true, stoff: 'holz', rund: 0.02 }); b.box(x, y + 0.86, z, 0.64, 0.045, 1.28, 0x3f9a55, deko);
  for (const [ex, ez] of [[-0.31, -0.6], [0.31, -0.6], [-0.31, 0.6], [0.31, 0.6]]) b.box(x + ex, y, z + ez, 0.08, 0.6, 0.08, 0x2a2c30, deko);
  for (let k = 0; k < 8; k++) { const q = z - 0.56 + k * 0.16, rot = [0, 1, 3, 5].includes(k); b.stab([x - 0.62, y + 0.96, q], [x + 0.62, y + 0.96, q], 0.018, 0xc4cacc, { ...deko, stoff: 'metall' }); b.stab([x + (k % 2 ? 0.56 : -0.56), y + 0.96, q], [x + (k % 2 ? 0.7 : -0.7), y + 0.96, q], 0.04, 0x1c1d20, deko); for (let i = 0; i < [1, 2, 3, 5, 5, 3, 2, 1][k]; i++) b.box(x + (i - ([1, 2, 3, 5, 5, 3, 2, 1][k] - 1) / 2) * 0.115, y + 0.9, q, 0.028, 0.11, 0.025, rot ? 0xc9362c : 0x2f5f9e, deko); }
}

/** Jedes Geschoß zeichnet sein Stück Schacht in der eigenen Zone, damit der Lift auch im 2. Stock dasteht. */
function lift(b: Bauer) {
  const lz = 35.6, H = OG2 + RH;
  b.kollision(0, H / 2, lz, 2.4, H, 2.4);
  ([['atrium', BODEN, GALERIE - 0.4], ['galerie', GALERIE, OG2 - 0.4], ['stock2', OG2, H]] as [string, number, number][]).forEach(([zone, y, o]) => b.in(`innen-${zone}`, 'innen', () => {
    const h = o - y;
    for (const s of [-1, 1]) b.box(s * 1.18, y, lz, 0.03, h, 2.3, 0xbfe3ea, { ...deko, art: 'glas' });
    b.box(0, y, lz + 1.18, 2.3, h, 0.03, 0xbfe3ea, { ...deko, art: 'glas' });
    for (const [ex, ez] of [[-1.2, 1.2], [1.2, 1.2]]) b.box(ex, y, lz + ez, 0.1, h, 0.1, F.GRAU, { ...deko, stoff: 'metall' });
    for (let q = y + 1.3; q < o; q += 1.33) for (const [ex, ez, bx, bz] of [[-1.2, 0, 0.06, 2.3], [1.2, 0, 0.06, 2.3], [0, 1.2, 2.3, 0.06]]) b.box(ex, q, lz + ez, bx, 0.06, bz, F.GRAU, { ...deko, stoff: 'metall' });
    if (zone === 'atrium') b.box(0, y, lz, 1.8, 2.3, 1.8, 0xc3c9cc, { ...deko, stoff: 'metall' });
    b.box(0, y + 2.25, lz - 1.21, 2.5, h - 2.25, 0.1, F.BETON, { ...deko, stoff: 'beton' });
    for (const s of [-1, 1]) { b.box(s * 0.925, y, lz - 1.21, 0.65, 2.25, 0.1, F.BETON, { ...deko, stoff: 'beton' }); b.box(s * 0.3, y + 0.02, lz - 1.22, 0.59, 2.16, 0.05, 0xb3babe, { ...deko, stoff: 'metall' }); b.box(s * 0.62, y, lz - 1.25, 0.05, 2.25, 0.07, 0x555c62, deko); }
    b.box(0.86, y + 1.0, lz - 1.27, 0.09, 0.2, 0.02, 0x2a2d31, deko); b.zylinder(0.86, y + 1.12, lz - 1.285, 0.022, 0.022, 0.012, 0xffb347, { ...licht, kippX: Math.PI / 2 });
  }));
}

// ---------- 1. Stock: Galerie ----------
function decke(b: Bauer, y: number, boden: number, loch = LOCH) {
  // Geschoßdecke rund um den Luftraum: unten weiß, oben Linoleum
  const st: [number, number, number, number][] = [[0, (z0 + loch.z0) / 2, x1 - x0, loch.z0 - z0], [0, (loch.z1 + z1) / 2, x1 - x0, z1 - loch.z1]];
  for (const s of [-1, 1]) st.push([(s * (loch.x + x1)) / 2, (loch.z0 + loch.z1) / 2, x1 - loch.x, loch.z1 - loch.z0]);
  for (const [x, z, bx, tz] of st) { b.box(x, y - 0.4, z, bx, 0.38, tz, F.WEISS, { ...deko, stoff: 'akustik' }); b.box(x, y - 0.02, z, bx, 0.02, tz, boden, { ...deko, stoff: 'lino' }); b.kollision(x, y - 0.2, z, bx, 0.4, tz); }
}
/** Treppe in den 2. Stock im westlichen Gang */
const AUF = { x: -9.95, br: 1.4, zu: 22.7, zo: 16.7 };

function galerie(b: Bauer, haenge: Haenge) {
  const y = GALERIE, H = RH + 0.38;
  decke(b, y, F.OCKER);
  bruestung(b, 'x', LOCH.z0, -LOCH.x, -3.3, y); bruestung(b, 'x', LOCH.z0, 3.3, LOCH.x, y); bruestung(b, 'x', LOCH.z1, -LOCH.x, LOCH.x, y);
  for (const s of [-1, 1]) {
    bruestung(b, 'z', s * LOCH.x, LOCH.z0, TREPPE.podest, y); bruestung(b, 'z', s * LOCH.x, TREPPE.zo, LOCH.z1, y);
    // Podest der Treppe
    const pm = (TREPPE.zo + TREPPE.podest) / 2, pl = TREPPE.zo - TREPPE.podest;
    b.box(s * 8.03, y - 0.3, pm, 1.75, 0.28, pl, F.BETON, { stoff: 'beton' }); b.box(s * 8.03, y - 0.02, pm, 1.75, 0.02, pl, F.OCKER, { stoff: 'lino' });
    bruestung(b, 'x', TREPPE.podest, s > 0 ? 7.2 : -8.85, s > 0 ? 8.85 : -7.2, y, 0.3); bruestung(b, 'z', s * 7.24, TREPPE.podest + 0.012, TREPPE.zo - 0.015, y, 0.3);
  }
  // Wände: Osten mit offenen Räumen, Westen Werkräume
  wand(b, 'z', x1 + 0.15, z0, z1, y, H, 0.3, F.WEISS, [[16, 2, 2.4], [27, 1.3, 2.4], [33.2, 1.3, 2.4]], F.SOCKEL);
  wand(b, 'z', x0 - 0.15, z0, z1, y, H, 0.3, F.WEISS, [], F.SOCKEL);
  wand(b, 'x', z0 - 0.15, x0 - 0.3, x1 + 0.3, y, H, 0.3, F.WEISS, [], F.SOCKEL); wand(b, 'x', z1 + 0.15, x0 - 0.3, x1 + 0.3, y, H, 0.3, F.WEISS, [], F.SOCKEL);
  for (const [z, br] of [[16, 2], [27, 1.3], [33.2, 1.3]]) b.box(x1 + 0.15, y - 0.3, z, 0.3, 0.3, br, 0x6d7277, { stoff: 'lino' });
  const O = -Math.PI / 2, W = Math.PI / 2;
  for (const k of [-1, 1]) tuerblatt(b, x1 + 0.3, y, 16 + k * 0.94, k > 0 ? -1.25 : 1.25, 0.92);
  tuerblatt(b, x1 + 0.3, y, 26.4, 1.3, 1.1); tuerblatt(b, x1 + 0.3, y, 32.6, 1.3, 1.1, 0xd9dee0);
  const tuer = (t: string, nr: string, f: string, z: number, d: number) => { haenge(schild([t], 1.9, 0.36, f), x1 - 0.02, y + 2.7, z, O); haenge(nummernschild(nr), x1 - 0.012, y + 1.62, z - d, O); };
  tuer('Lehrer:innenzimmer', '101|LEHRER:INNEN', '#4c8a4a', 16, 1.35); tuer('Direktion', '104|DIREKTION', '#8a5a34', 27, 1.0); tuer('Sekretariat', '105|SEKRETARIAT', '#e0633c', 33.2, 1.0);
  // Textiles Werken: gelbe Wand mit Buchstaben
  b.box(x0 + 0.012, y + 1.034, 33.2, 0.02, RH - 1.034, 7, 0xd9cfae, { ...deko, stoff: 'putz' });
  haenge(schriftzug('TEXTILES WERKEN', 4.6, 0.55, '#fbf9f2', '#d9cfae'), x0 + 0.03, y + 2.72, 33.2, W);
  tuerZu(b, haenge, x0, y, 33.6, W, F.GELB, '112|TEXTILES|WERKEN'); tuerZu(b, haenge, x0, y, 11.4, W, F.GELB, '110|WERKEN');
  (['leinwand', 'koeper', 'kreuzstich', 'blaudruck'] as Plakat[]).forEach((n, i) => haenge(plakat(n), x0 + 0.03, y + 1.75, 30.4 + (i > 1 ? 4.6 : 0) + (i % 2) * 0.95, W));

  plakate(haenge);
  merke('aussicht', -3.8, y, LOCH.z1, 1.1); merke('aussicht', 3.8, y, LOCH.z1, 1.1); merke('aussicht', LOCH.x, y, 19, 1.1);
  haenge(schild(['Galerie: Geschichte der Schmelz'], 3.6, 0.42, '#17324a'), 0, y + 2.75, z0 + 0.02);
  // Verglaste Regiekabine über dem Eingang
  const kx = 3.2, ka = LOCH.z0, ke = 14.4, km = (ka + ke) / 2, G = 0x8b9398;
  b.box(0, y - 0.42, km, 2 * kx + 0.2, 0.4, ke - ka + 0.1, F.BETON, { stoff: 'beton' }); b.box(0, y, ke, 2 * kx, 0.85, 0.12, F.BETON, { stoff: 'beton' });
  for (const s of [-1, 1]) b.box(s * kx, y, km, 0.12, 0.85, ke - ka, F.BETON, { stoff: 'beton' });
  b.box(0, y + 2.6, km, 2 * kx + 0.2, 0.14, ke - ka + 0.2, G, deko); b.box(0, y, ka, 2 * kx, 2.6, 0.08, 0xe9e6de, { stoff: 'putz' });
  tuerZu(b, haenge, -1.8, y, ka - 0.04, Math.PI, F.GELB, 'REGIE');
  b.box(0, y + 0.85, ke, 2 * kx, 1.75, 0.02, 0xcfe8ee, { ...deko, art: 'glas' }); for (const s of [-1, 1]) b.box(s * kx, y + 0.85, km, 0.02, 1.75, ke - ka, 0xcfe8ee, { ...deko, art: 'glas' });
  for (let i = 0; i <= 5; i++) b.box(-kx + (i * 2 * kx) / 5, y + 0.85, ke, 0.07, 1.75, 0.09, G, deko); b.box(0, y + 0.85, ke, 2 * kx, 0.06, 0.1, G, deko); b.box(0, y + 2.05, ke, 2 * kx, 0.05, 0.09, G, deko);
  b.box(0, y + 0.8, ke - 0.45, 4.6, 0.05, 0.6, 0x3a3f45, deko); b.box(-0.8, y + 0.85, ke - 0.5, 1.4, 0.09, 0.45, 0x1c1d20, { ...deko, kippX: -0.12 }); for (let i = 0; i < 12; i++) b.box(-1.4 + i * 0.11, y + 0.95, ke - 0.45, 0.02, 0.02, 0.05, i % 3 ? 0xe8e8e4 : 0xe0483b, deko); b.box(1.2, y + 0.85, ke - 0.35, 0.5, 0.34, 0.03, 0x202327, deko);
  rasterleuchte(b, 0, y + 2.6, km, 1.5, 'x');
  // Bänke, Sofas, Schaumstoff-Requisiten
  for (const x of [-6.6, 6.6]) { bank(b, x, y, 9.42, 1.9, 0.42); for (const k of [-0.8, 0.8]) b.box(x + k, y, 9.42, 0.05, 0.42, 0.36, F.STAHL, deko); }
  sofa(b, -4.6, y, 36.35, 0, 2.1, 0x3b6f9f); sofa(b, 4.6, y, 36.35, 0, 2.1, 0x7d858c); pflanze(b, 7, y, 36.3, 1.3); pflanze(b, -7, y, 36.3, 1.2); pflanze(b, 13, y, 9.7, 1.2);

  // Decke des Atriums mit großem Oberlicht
  const ox = 3.7, a0 = 17.9, a1 = 31.1, dy = OG2 - 0.4, o: BauOpt = { ...deko, stoff: 'akustik' };
  b.box(0, dy, (LOCH.z0 + a0) / 2, 2 * LOCH.x, 0.3, a0 - LOCH.z0, F.DECKE, o); b.box(0, dy, (a1 + LOCH.z1) / 2, 2 * LOCH.x, 0.3, LOCH.z1 - a1, F.DECKE, o);
  for (const s of [-1, 1]) { b.box((s * (LOCH.x + ox)) / 2, dy, (a0 + a1) / 2, LOCH.x - ox, 0.3, a1 - a0, F.DECKE, o); b.box(s * (ox + 0.05), dy + 0.3, (a0 + a1) / 2, 0.1, 1.2, a1 - a0, F.WEISS, { ...deko, stoff: 'putz' }); }
  for (const z of [a0 - 0.05, a1 + 0.05]) b.box(0, dy + 0.3, z, 2 * ox, 1.2, 0.1, F.WEISS, { ...deko, stoff: 'putz' });
  b.box(0, dy + 1.5, (a0 + a1) / 2, 2 * ox, 0.04, a1 - a0, 0xffffff, { ...deko, art: 'fenster' });
  for (let i = 0; i <= 8; i++) b.box(0, dy + 1.34, 18 + i * 1.625, 2 * ox, 0.16, 0.07, 0xdfe4e5, deko); for (const x of [-1.85, 0, 1.85]) b.box(x, dy + 1.38, (a0 + a1) / 2, 0.07, 0.12, a1 - a0, 0xdfe4e5, deko);
  for (const s of [-1, 1]) { for (let z = 14; z < 31; z += 3.4) b.zylinder(s * 6.3, dy - 0.02, z, 0.13, 0.13, 0.03, LAMPE, { ...licht, seiten: 20 }); for (const z of [13.5, 27.5, 32.5]) rasterleuchte(b, s * 12.2, dy, z, 1.5, 'z'); rasterleuchte(b, s * 12.4, dy, 20, 1.5, 'z'); }
  for (const z of [10.8, 34.2]) for (const x of [-6.5, 0, 6.5]) if (x || z < 20) rasterleuchte(b, x, dy, z, 1.5, 'x');
  treppe(b, AUF.x, AUF.zu, AUF.zo, GALERIE, OG2, AUF.br, F.BLAU, 1);
}

function plakate(haenge: Haenge) {
  const zO = [30, 23.6, 21, 18.7], zW = [15.6, 19.4, 23.9, 28.2];
  for (let i = 0; i < HISTORIE_ZAHL; i++) { const s = i < 4 ? -1 : 1; haenge(geschichtsplakat(i), s * (x1 - 0.02), GALERIE + 1.95, i < 4 ? zW[i] : zO[i - 4], -s * Math.PI / 2); }
}

// ---------- 2. Stock rund um den Dachgarten ----------
export const HOFTUER = { x: 6.3, br: 1.2 };
/** Fenster zum Dachgarten: [Mitte, Breite] je Wandseite */
export const HOFFENSTER = { lang: Array.from({ length: 7 }, (_, i) => LOCH.z0 + 1.7 + i * 2.57), quer: [-6.3, -3.15, 0, 3.15, 6.3], br: 2.0, unten: 0.9, oben: 2.9 };

function stock2(b: Bauer, haenge: Haenge) {
  const y = OG2, H = RH, W = Math.PI / 2, O = -W;
  // Boden mit Öffnung für die Treppe
  const tz0 = AUF.zo, tz1 = AUF.zu - 1.1, tx0 = AUF.x - AUF.br / 2 - 0.1, tx1 = AUF.x + AUF.br / 2 + 0.1;
  const platte = (ax: number, bx: number, az: number, bz: number) => { const x = (ax + bx) / 2, z = (az + bz) / 2; b.in('innen-galerie', 'innen', () => b.box(x, y - 0.4, z, bx - ax, 0.38, bz - az, F.WEISS, { ...deko, stoff: 'akustik' })); b.box(x, y - 0.02, z, bx - ax, 0.02, bz - az, F.OCKER, { ...deko, stoff: 'lino' }); b.kollision(x, y - 0.2, z, bx - ax, 0.4, bz - az); };
  platte(x0, x1, z0, LOCH.z0); platte(x0, x1, LOCH.z1, z1); platte(LOCH.x, x1, LOCH.z0, LOCH.z1);
  platte(x0, -LOCH.x, LOCH.z0, tz0); platte(x0, -LOCH.x, tz1, LOCH.z1); platte(x0, tx0, tz0, tz1); platte(tx1, -LOCH.x, tz0, tz1);
  const gelaender = () => { bruestung(b, 'z', tx0 - 0.08, tz0, tz1, y); bruestung(b, 'x', tz1 + 0.08, tx0 - 0.16, -9.14, y); };
  gelaender();
  // Von unten sieht man durch die Treppenöffnung. Dafür steht ein schlichter Kopf bereit, solange der 2. Stock selbst nicht gezeichnet wird.
  b.in('innen-kopf', 'innen', () => {
    const kx = (x0 - LOCH.x) / 2, kb = -LOCH.x - x0, km = (z0 + z1) / 2, kl = z1 - z0;
    gelaender(); b.box(kx, y + H, km, kb, 0.1, kl, F.DECKE, { ...deko, stoff: 'raster' });
    for (const [x, z, bx, bz] of [[x0 - 0.05, km, 0.1, kl], [-LOCH.x - 0.05, (LOCH.z0 + LOCH.z1) / 2, 0.1, LOCH.z1 - LOCH.z0], [kx, z0 - 0.05, kb, 0.1], [kx, z1 + 0.05, kb, 0.1]]) { b.box(x, y, z, bx, H, bz, F.WEISS, { ...deko, stoff: 'putz' }); b.box(x, y, z, bx + 0.02, 1.02, bz + 0.02, F.SOCKEL, deko); }
    for (const z of [13.5, 18.5, 23.5]) rasterleuchte(b, -11.7, y + H, z, 1.8, 'z');
  });
  b.box(0, y + H, (z0 + LOCH.z0 - 0.1) / 2, x1 - x0, 0.1, LOCH.z0 - 0.1 - z0, F.DECKE, { stoff: 'raster' }); b.box(0, y + H, (z1 + LOCH.z1 + 0.1) / 2, x1 - x0, 0.1, z1 - LOCH.z1 - 0.1, F.DECKE, { stoff: 'raster' });
  for (const s of [-1, 1]) b.box((s * (LOCH.x + 0.1 + x1)) / 2, y + H, (LOCH.z0 + LOCH.z1) / 2, x1 - LOCH.x - 0.1, 0.1, LOCH.z1 - LOCH.z0 + 0.2, F.DECKE, { stoff: 'raster' });
  // Außenwände des Gangs mit gelben Klassentüren
  wand(b, 'z', x1 + 0.15, z0, z1, y, H, 0.3, F.WEISS, [[16, 1.3, 2.4]], F.SOCKEL); wand(b, 'z', x0 - 0.15, z0, z1, y, H, 0.3, F.WEISS, [[30, 1.3, 2.4]], F.SOCKEL);
  wand(b, 'x', z0 - 0.15, x0 - 0.3, x1 + 0.3, y, H, 0.3, F.WEISS, [], F.SOCKEL); wand(b, 'x', z1 + 0.15, x0 - 0.3, x1 + 0.3, y, H, 0.3, F.WEISS, [], F.SOCKEL);
  b.box(x1 + 0.15, y - 0.3, 16, 0.3, 0.3, 1.3, 0x6d7277, { stoff: 'lino' }); b.box(x0 - 0.15, y - 0.3, 30, 0.3, 0.3, 1.3, 0x6d7277, { stoff: 'lino' });
  tuerblatt(b, x1 + 0.3, y, 15.4, 1.3, 1.1); tuerblatt(b, x0 - 0.3, y, 29.4, Math.PI - 1.3, 1.1);
  haenge(nummernschild('201|2B'), x1 - 0.012, y + 1.62, 14.9, O); haenge(nummernschild('214|6A'), x0 + 0.012, y + 1.62, 28.9, W);
  for (const [z, nr] of [[21.5, '202|3A'], [27, '203|3C'], [33, '204|4B']] as [number, string][]) tuerZu(b, haenge, x1, y, z, O, F.GELB, nr);
  for (const [z, nr] of [[11.6, '211|5A'], [19, '212|5C'], [24.5, '213|7B'], [35, '215|8A']] as [number, string][]) tuerZu(b, haenge, x0, y, z, W, F.GELB, nr);
  // Wand zum Dachgarten, Gangseite
  const hw = (laengs: 'x' | 'z', fest: number, a: number, e: number, mitten: number[], tueren: number[]) => {
    const X = laengs === 'x', q = (p: number, l: number, yy: number, h: number, t: number, f: number, o: BauOpt = { stoff: 'putz' }) => b.box(X ? p : fest, y + yy, X ? fest : p, X ? l : t, h, X ? t : l, f, o);
    const HF = HOFFENSTER; let pos = a, tuer = false;
    /** Blauer Anstrich, an den freien Ecken 1 cm weiter als die Wand (bündig würde er flackern) */
    const anstrich = (von: number, bis: number, frei: boolean, h = 1.02) => { const p = von === a || tuer ? von - 0.01 : von, w = bis === e || frei ? bis + 0.01 : bis; q((p + w) / 2, w - p, 0, h, 0.14, F.SOCKEL, { ...deko, stoff: 'glatt' }); const p1 = p < von ? p - 0.01 : p, w1 = w > bis ? w + 0.01 : w; q((p1 + w1) / 2, w1 - p1, 0, 0.1, 0.164, 0x34404c, deko); };
    for (const m of mitten) {
      const t = tueren.includes(m), br = t ? HOFTUER.br : HF.br, un = t ? 0 : HF.unten;
      q((pos + m - br / 2) / 2, m - br / 2 - pos, 0, H, 0.12, F.WEISS); anstrich(pos, m - br / 2, t); tuer = t;
      if (un) { q(m, br, 0, un, 0.12, F.WEISS); q(m, br, 0, un, 0.14, F.SOCKEL, { ...deko, stoff: 'glatt' }); q(m, br, 0, 0.1, 0.164, 0x34404c, deko); q(m, br + 0.1, un, 0.04, !X && fest < 0 && Math.abs(m - AUF.zo) < 1 ? 0.18 : 0.34, 0xf6f4ee, { ...deko, rund: 0.012 }); }
      q(m, br, HF.oben, H - HF.oben, 0.12, F.WEISS); pos = m + br / 2;
    }
    q((pos + e) / 2, e - pos, 0, H, 0.12, F.WEISS); anstrich(pos, e, true);
  };
  for (const s of [-1, 1]) hw('z', s * (LOCH.x + 0.18), LOCH.z0 - 0.24, LOCH.z1 + 0.24, HOFFENSTER.lang, []);
  hw('x', LOCH.z0 - 0.18, -LOCH.x - 0.12, LOCH.x + 0.12, HOFFENSTER.quer, []); hw('x', LOCH.z1 + 0.18, -LOCH.x - 0.12, LOCH.x + 0.12, HOFFENSTER.quer, [-HOFTUER.x, HOFTUER.x]);
  for (const s of [-1, 1]) haenge(schild(['Dachgarten'], 1.1, 0.26, '#7a9a3a'), s * HOFTUER.x, y + 3.15, LOCH.z1 + 0.25, 0);
  for (const s of [-1, 1]) for (const z of [13.5, 18.5, 23.5, 28.5, 33.5]) rasterleuchte(b, s * 11.7, y + H, z, 1.8, 'z');
  for (const z of [10.8, 33.2]) for (const x of [-6.5, 0, 6.5]) rasterleuchte(b, x, y + H, z, 1.8, 'x');
  (['kaltwarm', 'parkett', 'licht', 'punkte', 'spiegel', 'schrift'] as Plakat[]).forEach((n, i) => haenge(plakat(n), -8 + i * 3.2, y + 1.85, z0 + 0.02));
  (['fernblau', 'linie', 'raster', 'kippbild'] as Plakat[]).forEach((n, i) => haenge(plakat(n), [-10.5, -4, 4, 10.5][i], y + 1.85, z1 - 0.02, Math.PI));
  for (const [x, z] of [[-11.6, 9.42], [0, 9.42], [11.6, 9.42]]) { bank(b, x, y, z, 1.9, 0.42); for (const k of [-0.8, 0.8]) b.box(x + k, y, z, 0.05, 0.42, 0.36, F.STAHL, deko); }
  // Spinde an der Ostwand
  for (let i = 0; i < 4; i++) merke('spind', x1 - 0.3, y, 23.2 + i * 0.75, 1.1);
  const sf = [0x3c6590, 0x9aa1a5, 0x55779a]; for (let i = 0; i < 7; i++) { const z = 23 + i * 0.42; b.box(x1 - 0.22, y, z, 0.42, 1.8, 0.4, sf[Math.floor(i / 3) % 3], { ...deko, rund: 0.01 }); b.box(x1 - 0.44, y + 0.98, z + 0.13, 0.02, 0.1, 0.02, F.ALU, deko); for (let k = 0; k < 4; k++) b.box(x1 - 0.434, y + 1.5 + k * 0.05, z, 0.006, 0.012, 0.2, 0x1d2a36, deko); } b.kollision(x1 - 0.22, y + 0.9, 24.26, 0.44, 1.8, 2.95, undefined, true);
  pflanze(b, 13, y, 36.3, 1.4); pflanze(b, -13, y, 36.3, 1.2); pflanze(b, 13, y, 9.7, 1.2); pflanze(b, -9.7, y, 13.4, 1.1);
}

// ---------- Südgang und Verbindung zum Turnsaal ----------
function suedgang(b: Bauer, haenge: Haenge) {
  const a0 = 37.3, a1 = 43.7, X = 21, m = (a0 + a1) / 2;
  b.box(0, 0, m, 2 * X, BODEN, a1 - a0, F.OCKER, { stoff: 'lino' });
  b.box(0, BODEN + RH, m, 2 * X, 0.15, a1 - a0, F.DECKE, { stoff: 'raster' });
  for (const s of [-1, 1]) {
    b.box(s * (X + 0.1), BODEN, m, 0.2, RH, a1 - a0, F.WEISS, { stoff: 'putz' }); b.box(s * (X - 0.01), BODEN, m, 0.03, 1.015, a1 - a0, F.SOCKEL, deko); b.box(s * (X - 0.015), BODEN, m, 0.046, 0.097, a1 - a0, 0x34404c, deko);
    b.box((s * (X + 13.9)) / 2, BODEN, a0 - 0.05, X - 13.9, RH, 0.1, F.WEISS, { stoff: 'putz' }); b.box((s * (X + 13.89)) / 2, BODEN, a0 + 0.01, X - 13.89, 1.02, 0.03, F.SOCKEL, deko); b.box((s * (X + 13.88)) / 2, BODEN, a0 + 0.015, X - 13.88, 0.1, 0.046, 0x34404c, deko); b.box((s * (X + 13.885)) / 2, BODEN + 1.02, a0 + 0.012, X - 13.885, 0.014, 0.036, 0x2f4f72, deko);
    b.box(s * (X - 0.02), BODEN + 1.02, m, 0.02, 1.95, 4.4, 0xffffff, { ...deko, art: 'fenster' });
    for (const d of [-2.2, -0.73, 0.73, 2.2]) b.box(s * (X - 0.06), BODEN + 1.0, m + d, 0.1, 2, 0.08, F.WEISS, deko); for (const d of [1, 2.3, 2.95]) b.box(s * (X - 0.06), BODEN + d, m, 0.1, 0.07, 4.5, F.WEISS, deko);
    b.box(s * (X - 0.14), BODEN + 0.96, m, 0.3, 0.045, 4.7, 0xf6f4ee, { ...deko, rund: 0.012 });
    pflanze(b, s * 20.4, BODEN, 38, 1.3);
  }
  wand(b, 'x', a1 + 0.07, -X, X, BODEN, RH, 0.14, F.WEISS, [[0, 2.7, 2.6]], F.SOCKEL);
  // Rückwand der Atriumwand im Gang
  const f = [0x3c6590, 0x9aa1a5, 0x55779a, 0xc3c7c8, 0x2f4f72, 0x868e94]; // Spinde in Blau und Grau
  for (const s of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const x = s * (2.9 + i * 0.44); b.box(x, BODEN + 0.08, a1 - 0.25, 0.425, 1.8, 0.46, f[(Math.floor(i / 3) + (s > 0 ? 0 : 3)) % 6], { ...deko, rund: 0.01 });
      b.box(x + 0.14, BODEN + 1.0, a1 - 0.49, 0.02, 0.1, 0.03, F.ALU, deko); for (let k = 0; k < 4; k++) b.box(x, BODEN + 1.55 + k * 0.05, a1 - 0.484, 0.2, 0.012, 0.006, 0x1d2a36, deko);
    }
    b.box(s * 6.64, BODEN, a1 - 0.25, 7.95, 0.08, 0.42, 0x2a2c30, deko); b.kollision(s * 6.64, BODEN + 0.94, a1 - 0.25, 7.95, 1.88, 0.46, undefined, true);
  }
  for (const x of [-19, -13.5, 13.5, 19]) { bank(b, x, BODEN, a1 - 0.35, 1.9, 0.42); for (const s of [-0.8, 0.8]) b.box(x + s, BODEN, a1 - 0.35, 0.05, 0.42, 0.36, F.STAHL, deko); }
  for (let x = -18; x <= 18; x += 4.5) rasterleuchte(b, x, BODEN + RH, m, 2.4, 'x');
  haenge(schild(['↑ Turnsaal'], 1.9, 0.36, '#c98a10'), 0, BODEN + 2.95, a1 - 0.02, Math.PI);
  (['wasser', 'planeten', 'herz', 'magnet', 'wurf', 'jahresringe'] as Plakat[]).forEach((n, i) => haenge(plakat(n), [-19.4, -17.5, -15.6, 15.6, 17.5, 19.4][i], BODEN + 1.9, a0 + 0.03));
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
