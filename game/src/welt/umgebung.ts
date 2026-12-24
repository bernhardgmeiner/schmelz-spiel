// Alles rund um die Schule: Vorplatz, Universität Schmelz mit Laufbahn, Hartplatz,
// Schulgarten, Kleingärten, Straßen und Häuser. Lage nach offenen Kartendaten
// (siehe karte.ts); Vorplatz-Möbel und Garten sind für das Spiel erfunden.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Bauer, bildflaeche, pseudoZufall, schild, SCHRIFT, type BauOpt } from './bauer';
import { Baeume, Gras, type Baum } from './baeume';
import { bodenPhysik, Lagen, wiese } from './boden';
import { baueHaeuser } from './haeuser';
import type { Himmel } from './himmel';
import { ladeBild, ladeKarte, Maske, type Karte, type P2 } from './karte';
import { gemeinsam, LAMPEN } from './stoffe';
import { HARTPLATZ, STADION } from './masse';
import { christbaum, blumen } from './schmuck';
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

export interface Draussen { gruppe: THREE.Group; update: (p: THREE.Vector3) => void }

export async function baueUmgebung(b: Bauer, physik: RAPIER.World, himmel: Himmel, renderer: THREE.WebGLRenderer): Promise<Draussen> {
  const [karte, luft] = await Promise.all([ladeKarte(), ladeBild('daten/boden.jpg')]);
  const zeit = jahreszeit(), winter = zeit === 'winter', zufall = pseudoZufall(15), gruppe = new THREE.Group(), lagen = new Lagen(), maske = new Maske();
  bodenPhysik(physik);
  karte.huetten = karte.huetten.filter(([x, z]) => Math.abs(x) > 19 || z < 82 || z > 116); // Dort liegt im Spiel der Schulgarten
  gruppe.add(wiese(luft, zeit), baueHaeuser(karte, physik, winter));
  wegeUndPlaetze(lagen, maske, karte, winter);
  b.in('aussen', 'matt', () => {
    LAMPEN.length = 0; vorplatz(b, winter); universitaet(b, lagen, gruppe, winter); hartplatz(b, lagen, winter); sportplaetze(b, karte);
    schulgarten(b, winter); kleingaerten(b, karte, zufall, winter); haltestelle(b); laternen(b, himmel);
    if (winter) christbaum(b, 11.5, 0, -14.5, 1.15);
  });
  gruppe.add(lagen.fertig());
  const liste = baumliste(karte), baeume = new Baeume(renderer, physik, liste, zeit), gras = new Gras(maske, zeit, liste);
  gemeinsam.uMaske.value = maske.textur();
  gruppe.add(baeume.gruppe, gras.gruppe); huegel(gruppe, winter);
  return { gruppe, update: (p) => { baeume.update(p); gras.update(p); } };
}

// ---------- Bäume aus Kataster und Luftbild ----------
function baumliste(k: Karte): Baum[] {
  const { x: sx } = STADION, frei = (x: number, z: number) => {
    if (Math.abs(x) < 34 && z > -3 && z < 62) return false; // Haus
    if (Math.abs(x) < 17.5 && z > 55 && z < 114) return false; // Turnsaal und Garten
    if (Math.abs(x) < 15.5 && z > -23 && z < 0) return false; // Vorplatz
    if (Math.abs(x - sx) < 45 && z < -34 && z > -216) return Math.hypot(Math.max(0, Math.abs(x - sx) - 0), Math.max(0, -80 - z > 0 && z > -170 ? 0 : z > -80 ? z + 80 : -170 - z)) > 47;
    if (x > HARTPLATZ.x - 19 && x < HARTPLATZ.x + 19 && z > 0 && z < 66) return false;
    return !(x > 47 && x < 54 && z > -30 && z < 120 && Math.abs(x - 51) < 1.6);
  };
  return k.baeume.filter(([x, z]) => frei(x, z)).map(([x, z, h, a]) => [x, z, Math.max(3.2, Math.min(h, 21)), a]);
}

// ---------- Straßen, Wege, Plätze ----------
const ASPHALT = 0x77736c, WEG = 0xb9b2a4, TARTAN = 0xb5533f;
function wegeUndPlaetze(l: Lagen, m: Maske, k: Karte, winter: boolean) {
  const s = (f: number) => (winter ? new THREE.Color(f).lerp(new THREE.Color(0xe6ebef), 0.45).getHex() : f);
  for (const h of k.haeuser) m.flaeche(h.g); for (const [x, z, b, t, w] of k.huetten) { const c = Math.cos(w), q = Math.sin(w); m.flaeche(([[-b, -t], [b, -t], [b, t], [-b, t]] as P2[]).map(([p, r]) => [x + (p * c - r * q) / 1.9, z + (p * q + r * c) / 1.9])); }
  m.rechteck(-34, -2, 34, 60); m.rechteck(-12, 55, 12, 84.5);
  for (const p of k.plaetze) {
    if (/track|swimming/.test(p.art) || (p.art === 'soccer' && p.g.some(([x, z]) => x > -52 && x < 24 && z > -178 && z < -68)) || (p.art === 'multi' && p.g.some(([x, z]) => x < -62 && x > -102 && z > 0 && z < 67))) continue;
    if (p.art === 'athletics' && p.g.some(([x, z]) => x > -60 && x < 40 && z > -205 && z < -44)) continue;
    const [f, st] = /soccer|hockey/.test(p.art) ? [0x5f8a3e, 'gras'] : p.belag === 'sand' ? [0xd9c08e, 'erde'] : p.art === 'playground' ? [0xc2ab80, 'erde'] : p.belag === 'concrete' ? [0x9a9a96, 'beton'] : p.belag === 'clay' ? [0xb8704a, 'erde'] : p.art === 'tennis' ? [0x4a7f9a, 'tartan'] : p.g.some(([x]) => x > 100) && p.art === 'multi' ? [0x3f6f42, 'gras'] : [TARTAN, 'tartan'];
    l.flaeche(p.g, winter && f !== TARTAN ? s(f as number) : (f as number), st as 'gras', 3); if (st !== 'gras' || p.belag !== 'grass') m.flaeche(p.g);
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
  // Leitstreifen aus dunkleren Steinen zum Eingang (statt bunter Rauten)
  l.rechteck(0, -12.2, 0.6, 17.4, s(0x7f7a72), 'pflaster', 8);
  l.band([[-160, -23.5], [54, -23.5]], 3.4, s(WEG), 'kies', 4); m.band([[-160, -23.5], [54, -23.5]], 3.6);
  // Schulgarten
  l.rechteck(0, 86.6, 13, 5, s(0x9f9a90), 'pflaster', 7); m.rechteck(-6.5, 84, 6.5, 89.2);
  // Kieswege zwischen den Beeten, dazwischen Wiese
  for (const [x, z, br, t] of [[0, 94, 3, 10], [0, 111, 3, 5], [0, 95.8, 30, 1.7], [0, 105.4, 30, 1.7], [-8, 100.6, 1.7, 10], [8, 100.6, 1.7, 10]]) { l.rechteck(x, z, br, t, s(0xcbb387), 'erde', 8); m.rechteck(x - br / 2, z - t / 2, x + br / 2, z + t / 2); }
  for (const [x, z] of [[-10.5, 94], [-10.5, 97.6], [-5.4, 97.6], [10.5, 97.6], [5.4, 97.6], [10.5, 107.5], [5.4, 107.5], [-5.4, 107.5]]) m.rechteck(x - 1.8, z - 0.8, x + 1.8, z + 0.8);
  m.rechteck(-15.2, 102, -9.6, 109); m.rechteck(-2.9, 99.8, 2.5, 105.2); m.rechteck(11.5, 89.3, 15.5, 92.7); l.band([[-39, 86], [17, 86], [48, 86]], 2.6, s(WEG), 'kies', 6); m.band([[-39, 86], [48, 86]], 2.8);
}
function striche(l: Lagen, g: P2[]) {
  let rest = 0;
  for (let i = 0; i < g.length - 1; i++) { const [a, e] = [g[i], g[i + 1]], d = Math.hypot(e[0] - a[0], e[1] - a[1]), u: P2 = [(e[0] - a[0]) / d, (e[1] - a[1]) / d]; let t = rest; for (; t + 2.5 < d; t += 7) l.band([[a[0] + u[0] * t, a[1] + u[1] * t], [a[0] + u[0] * (t + 2.5), a[1] + u[1] * (t + 2.5)]], 0.13, 0xe9e7de, 'putz', 7); rest = Math.max(0, t - d); }
}

// ---------- Vorplatz ----------
function vorplatz(b: Bauer, winter: boolean) {
  // Radständer mit Rädern
  const rad = (x: number, z: number, c: number) => {
    for (const s of [-1, 1]) b.form(new THREE.TorusGeometry(0.31, 0.025, 5, 16).rotateY(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, 0.34, z + s * 0.5), 0x2b2f36, deko);
    b.box(x, 0.55, z, 0.04, 0.04, 0.75, c, deko); b.box(x, 0.32, z - 0.15, 0.04, 0.5, 0.04, c, { ...deko, kippX: 0.35 }); b.box(x, 0.34, z + 0.42, 0.04, 0.62, 0.04, c, deko);
    b.box(x, 0.84, z - 0.27, 0.13, 0.05, 0.24, 0x2b2f36, deko); b.box(x, 0.96, z + 0.42, 0.44, 0.04, 0.04, 0x2b2f36, deko);
  };
  for (let i = 0; i < 6; i++) {
    const x = -14.6 + i * 0.95;
    for (const z of [-3, -3.9]) b.box(x, 0, z, 0.05, 0.75, 0.05, 0xb8bcc0, deko);
    b.box(x, 0.72, -3.45, 0.05, 0.05, 0.95, 0xb8bcc0, deko);
    if (i % 3 !== 2) rad(x + 0.2, -3.45, [0xe0633c, 0x3f77b5, 0x2f9c95, 0xf0b63a][i % 4]);
  }
  b.kollision(-12.2, 0.5, -3.45, 5.6, 1, 1.4, undefined, true);
  // Bänke
  for (const [x, z, d] of [[-10, -12, 0], [10, -9.5, 0], [-6.4, -16.6, Math.PI / 2], [6.4, -16.6, Math.PI / 2]] as number[][]) {
    b.box(x, 0.42, z, 2, 0.08, 0.5, 0xb07a45, { moebel: true, drehung: d, stoff: 'holz', rund: 0.02 });
    for (const s of [-0.75, 0.75]) b.box(x + Math.cos(d) * s, 0, z - Math.sin(d) * s, 0.1, 0.42, 0.44, 0x5d6b75, { ...deko, drehung: d });
  }
  // Beet mit Stauden am Wegrand
  for (const s of [-1, 1]) {
    b.box(s * 12.8, 0, -17.2, 5, 0.32, 2.2, 0xb9b0a0);
    b.box(s * 12.8, 0.3, -17.2, 4.7, 0.04, 1.9, winter ? 0xf2f6f8 : 0x6f5138, flach);
    blumen(b, s * 12.8, 0.33, -17.2, 4.3, 1.5, 110, winter, s + 9);
  }
  // Mistkübel, Anschlagtafel
  b.zylinder(5.2, 0, -5.6, 0.25, 0.22, 0.8, 0xe0633c, { kollision: true });
  // Schneemann im Winter
  if (winter) {
    b.kugel(-9.6, 0.5, -15.2, 0.62, 0xffffff, { fein: 2 }); b.kugel(-9.6, 1.3, -15.2, 0.44, 0xffffff, { fein: 2 }); b.kugel(-9.6, 1.93, -15.2, 0.31, 0xffffff, { fein: 2 });
    b.zylinder(-9.6, 1.98, -15.47, 0.005, 0.045, 0.3, 0xe88a3a, { kippX: -Math.PI / 2 });
    for (const s of [-0.1, 0.1]) b.kugel(-9.6 + s, 2.02, -15.48, 0.035, 0x22252c);
    for (const y of [1.15, 1.35, 1.52]) b.kugel(-9.6, y, -15.62 + Math.abs(y - 1.3) * 0.3, 0.035, 0x22252c);
    b.zylinder(-9.6, 2.17, -15.2, 0.33, 0.33, 0.04, 0x22252c); b.zylinder(-9.6, 2.2, -15.2, 0.2, 0.22, 0.32, 0x22252c);
    b.kollision(-9.6, 1, -15.2, 1, 2, 1, undefined, true);
  }
}


// ---------- Universität Schmelz: Laufbahn, Wiese, Tribüne ----------
function universitaet(b: Bauer, l: Lagen, gruppe: THREE.Group, winter: boolean) {
  const { r: R, zN, zS, x: SX } = STADION, W = winter ? 0x8fa6b2 : 0xf2efe6, ring = (r: number): P2[] => Array.from({ length: 128 }, (_, i) => bahnPunkt(r, i / 128));
  l.band(ring(R + 1.6), 3.2, winter ? 0xd9dfe2 : 0xb0a996, 'beton', 7, 0, true);
  l.flaeche(ring(R), TARTAN, 'tartan', 8); l.flaeche(ring(R - 10), winter ? 0xe6edf0 : 0x5f8c3c, winter ? 'putz' : 'gras', 9);
  for (let k = 0; k <= 8; k++) l.band(ring(R - 10 + k * 1.25), 0.06, 0xf2ece0, 'putz', 11, 0, true);
  const fz = (zN + zS) / 2, fl = 100, fb = 58;
  if (!winter) for (let k = 0; k < 10; k += 2) l.rechteck(SX, fz - fl / 2 + (k + 0.5) * 10, fb, 10, 0x6d9a46, 'gras', 10);
  const li = (x: number, z: number, w: number, t: number) => l.rechteck(SX + x, z, w, t, W, 'putz', 11);
  li(0, fz + fl / 2, fb, 0.14); li(0, fz - fl / 2, fb, 0.14); li(fb / 2, fz, 0.14, fl); li(-fb / 2, fz, 0.14, fl); li(0, fz, fb, 0.14);
  l.band(Array.from({ length: 48 }, (_, i): P2 => [SX + Math.cos(i * 0.1309) * 9.15, fz + Math.sin(i * 0.1309) * 9.15]), 0.14, W, 'putz', 11, 0, true);
  for (const s of [1, -1]) {
    const tz = fz + (s * fl) / 2;
    li(0, tz - s * 16.5, 40, 0.14); for (const x of [-20, 20]) li(x, tz - s * 8.25, 0.14, 16.5); li(0, tz - s * 5.5, 18.3, 0.14); for (const x of [-9.15, 9.15]) li(x, tz - s * 2.75, 0.14, 5.5);
    tor(b, SX, tz, s, 7.32, 2.44, [0xf4f2ec, 0xf4f2ec], 0xffffff);
  }
  // Tribüne im Osten der Bahn, überdacht
  for (let k = 0; k < 4; k++) { b.box(SX + 48.4 + k * 0.9, 0, -125, 0.9, 0.42 * (k + 1), 44, 0xc2beb4, { stoff: 'beton' }); b.box(SX + 48.5 + k * 0.9, 0.42 * (k + 1), -125, 0.42, 0.07, 43, k % 2 ? 0x2f5f9e : 0x3a78b4, { ...deko, rund: 0.02 }); }
  for (let z = -146; z <= -104; z += 7) { b.stab([SX + 52.6, 0, z], [SX + 52.6, 4.6, z], 0.16, 0x7d868b, { ...deko, stoff: 'metall' }); b.stab([SX + 52.6, 4.5, z], [SX + 47.4, 4.1, z], 0.12, 0x7d868b, { ...deko, stoff: 'metall' }); } b.box(SX + 50, 4.35, -125, 5.8, 0.1, 45, 0xdfe3e4, { ...deko, kippZ: 0.075, stoff: 'metall' });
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
  // Flutlicht, Geländer um die Bahn
  for (const [x, z] of [[47, -75], [-47, -75], [47, -178], [-47, -178]]) { LAMPEN.push(new THREE.Vector4(SX + x * 0.98, 16.4, z, 2)); b.zylinder(SX + x, 0, z, 0.12, 0.24, 17, 0x9aa3a8, { kollision: true, stoff: 'metall' }); for (let i = 0; i < 6; i++) b.box(SX + x + ((i % 3) - 1) * 0.75 * Math.cos(0.7), 16.2 + Math.floor(i / 3) * 0.7, z - Math.sign(x) * ((i % 3) - 1) * 0.75 * Math.sin(0.7), 0.6, 0.5, 0.28, 0xdfe5e6, { ...deko, drehung: Math.sign(x) * 0.7, rund: 0.04 }); }
  const g = ring(R + 3.4); for (let i = 0; i < 128; i += 2) { const [x, z] = g[i], [x2, z2] = g[(i + 2) % 128]; if (z > -62 && x > SX + 8 && x < SX + 46) continue; b.stab([x, 0, z], [x, 1.05, z], 0.05, 0xb9c0c2, { ...deko, stoff: 'metall' }); for (const y of [0.55, 1.05]) b.stab([x, y, z], [x2, y, z2], 0.04, 0xb9c0c2, { ...deko, stoff: 'metall' }); }
}

/** Fußballtor mit Netz */
function tor(b: Bauer, x: number, z: number, s: number, w: number, h: number, f: [number, number], netz: number, tiefe = 1.6) {
  const n = Math.round(h / 0.4), q = Math.round(w / 0.4);
  for (const e of [-1, 1]) { for (let i = 0; i < n; i++) b.zylinder(x + (e * w) / 2, (i * h) / n, z, 0.055, 0.055, h / n, f[i % 2], { ...deko, seiten: 12, verlauf: false }); b.kollision(x + (e * w) / 2, h / 2, z, 0.14, h, 0.14, undefined, true); b.stab([x + (e * w) / 2, h, z], [x + (e * w) / 2, 0.02, z + s * tiefe], 0.045, 0xd9dcdc, deko); b.stab([x + (e * w) / 2, 0.03, z], [x + (e * w) / 2, 0.03, z + s * tiefe], 0.045, 0xd9dcdc, deko); }
  for (let i = 0; i < q; i++) b.stab([x - w / 2 + (i * w) / q, h, z], [x - w / 2 + ((i + 1) * w) / q, h, z], 0.11, f[i % 2], { ...deko, seiten: 12 });
  const O: BauOpt = { ...deko, schatten: false }, m = Math.round(w / 0.22);
  for (let i = 0; i <= m; i++) b.stab([x - w / 2 + (i * w) / m, h, z], [x - w / 2 + (i * w) / m, 0.02, z + s * tiefe], 0.012, netz, { ...O, seiten: 3 });
  for (let i = 0; i <= 11; i++) { const t = i / 11, y = h * (1 - t), zz = z + s * tiefe * t; b.stab([x - w / 2, y, zz], [x + w / 2, y, zz], 0.012, netz, { ...O, seiten: 3 }); for (const e of [-1, 1]) b.stab([x + (e * w) / 2, y, zz], [x + (e * w) / 2, y, z], 0.012, netz, { ...O, seiten: 3 }); }
}

// ---------- Hartplatz nach Foto: roter Tartan, orange und weiße Linien, grüne Netze ----------
function hartplatz(b: Bauer, l: Lagen, winter: boolean) {
  const { x: hx, z: hz, b: hb, l: hl } = HARTPLATZ, WL = 0xf2efe6, OL = 0xe8862e;
  l.rechteck(hx, hz, hb, hl, TARTAN, 'tartan', 8);
  const li = (x: number, z: number, w: number, t: number, f = WL) => l.rechteck(hx + x, hz + z, w, t, f, 'putz', 11);
  const [ib, il] = [20, 40]; li(0, il / 2, ib, 0.08); li(0, -il / 2, ib, 0.08); li(ib / 2, 0, 0.08, il); li(-ib / 2, 0, 0.08, il); li(0, 0, ib, 0.08);
  for (const s of [1, -1]) {
    l.band(Array.from({ length: 25 }, (_, i): P2 => { const w = (i / 24) * Math.PI; return [hx + Math.cos(w) * 6 * 1.25, hz + s * (il / 2 - Math.sin(w) * 6)]; }), 0.08, WL, 'putz', 11);
    li(0, s * 13.5, 14, 0.06, OL); li(0, s * 4, 14, 0.06, OL); li(7, s * 8.75, 0.06, 9.5, OL); li(-7, s * 8.75, 0.06, 9.5, OL); li(0, s * 8.75, 14, 0.06, OL);
    tor(b, hx, hz + (s * il) / 2, s, 3, 2, [0xd23a2c, 0xf6f3ec], 0x3f9a5a, 1.1);
    for (const e of [-1, 1]) korb(b, hx + e * (hb / 2 - 1.3), hz + s * 10, -e);
  }
  // Hohe Ballfangzäune mit schrägen Streben
  const hoehe = 5, G = 0x8d9598, seite = (a: P2, e: P2, luecke?: [number, number]) => {
    const d = Math.hypot(e[0] - a[0], e[1] - a[1]), n = Math.round(d / 3.2), p = (t: number): P2 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t], quer = Math.abs(e[0] - a[0]) > Math.abs(e[1] - a[1]);
    for (let i = 0; i <= n; i++) { const [x, z] = p(i / n); b.stab([x, 0, z], [x, hoehe, z], 0.075, G, { ...deko, stoff: 'metall' }); if (i % 3 === 0) { const s = quer ? Math.sign(z - hz) : Math.sign(x - hx); b.stab([x, hoehe * 0.72, z], quer ? [x, 0, z + s * 1.5] : [x + s * 1.5, 0, z], 0.06, G, { ...deko, stoff: 'metall' }); } }
    for (let i = 0; i < n; i++) {
      const [x, z] = p((i + 0.5) / n), [q0, q1] = [p(i / n), p((i + 1) / n)], t = (i + 0.5) / n; const offen = luecke && t > luecke[0] && t < luecke[1];
      for (const y of offen ? [2.5, hoehe] : [0.08, 2.5, hoehe]) b.stab([q0[0], y, q0[1]], [q1[0], y, q1[1]], 0.05, G, { ...deko, stoff: 'metall' });
      if (!offen) { b.kollision(x, hoehe / 2, z, quer ? d / n : 0.1, hoehe, quer ? 0.1 : d / n, undefined, true); }
      gitter(b, q0, q1, offen ? 2.5 : 0.08, hoehe);
    }
  };
  const [x0, x1, z0, z1] = [hx - hb / 2 - 0.6, hx + hb / 2 + 0.6, hz - hl / 2 - 0.6, hz + hl / 2 + 0.6];
  seite([x0, z0], [x1, z0]); seite([x0, z1], [x1, z1]); seite([x0, z0], [x0, z1]); seite([x1, z0], [x1, z1], [0.58, 0.67]);
  void winter;
  // Oranges Klettergerüst neben dem Platz
  const kx = hx + 27, kz = hz + 22, OR = 0xe2701e; for (const [i, k] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]) { b.stab([kx + i * 1.5, 0, kz + k * 1.5], [kx + i * 1.5, 2.4, kz + k * 1.5], 0.07, OR, deko); b.kollision(kx + i * 1.5, 1.2, kz + k * 1.5, 0.1, 2.4, 0.1, undefined, true); }
  for (const y of [1.2, 2.4]) { for (const k of [0, 1]) b.stab([kx, y, kz + k * 1.5], [kx + 3, y, kz + k * 1.5], 0.06, OR, deko); for (const i of [0, 1, 2]) b.stab([kx + i * 1.5, y, kz], [kx + i * 1.5, y, kz + 1.5], 0.06, OR, deko); } for (let i = 1; i < 8; i++) b.stab([kx + i * 0.375, 2.4, kz], [kx + i * 0.375, 2.4, kz + 1.5], 0.04, 0x3b4147, deko);
}

/** Maschendraht: dünnes Glas mit Draht aus dem Shader wäre teuer, daher feine Stäbe in großem Raster */
function gitter(b: Bauer, a: P2, e: P2, y0: number, y1: number) {
  const O: BauOpt & { seiten: number } = { ...deko, schatten: false, seiten: 3 }, f = 0x9aa2a4, h = y1 - y0, n = 6;
  for (let i = -n; i < n; i++) { const t0 = Math.max(0, i / n), t1 = Math.min(1, (i + n) / n); if (t1 <= t0) continue; const y = (t: number) => y0 + (t - i / n) * h, P = (t: number, yy: number) => [a[0] + (e[0] - a[0]) * t, yy, a[1] + (e[1] - a[1]) * t]; b.stab(P(t0, y(t0)), P(t1, y(t1)), 0.013, f, O); b.stab(P(1 - t0, y(t0)), P(1 - t1, y(t1)), 0.013, f, O); }
}

/** Basketballkorb auf grauem Mast; s = Richtung ins Feld (x) */
function korb(b: Bauer, x: number, z: number, s: number) {
  b.stab([x, 0, z], [x, 3.6, z], 0.15, 0x8d9598, { ...deko, stoff: 'metall' }); b.kollision(x, 1.8, z, 0.2, 3.6, 0.2, undefined, true); b.stab([x, 3.45, z], [x + s * 1.1, 3.45, z], 0.1, 0x8d9598, { ...deko, stoff: 'metall' });
  b.box(x + s * 1.15, 2.95, z, 0.04, 1.05, 1.8, 0xf6f6f2, { ...deko, rund: 0.01 }); for (const [y, h, w] of [[3.1, 0.04, 0.6], [3.5, 0.04, 0.6]]) b.box(x + s * 1.175, y, z, 0.01, h, w, 0xd8482c, deko); for (const e of [-0.28, 0.28]) b.box(x + s * 1.175, 3.1, z + e, 0.01, 0.44, 0.04, 0xd8482c, deko);
  b.form(new THREE.TorusGeometry(0.23, 0.018, 8, 24).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(x + s * 1.45, 3.05, z), 0xe0522c, deko);
  for (let i = 0; i < 12; i++) { const w = i * 0.5236; b.stab([x + s * 1.45 + Math.cos(w) * 0.23, 3.05, z + Math.sin(w) * 0.23], [x + s * 1.45 + Math.cos(w + 0.5) * 0.13, 2.65, z + Math.sin(w + 0.5) * 0.13], 0.01, 0xf2f2ee, { ...deko, seiten: 3, schatten: false }); }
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
      const r = 0xd8482c, g = 0xf0b63a, bl = 0x2f77b5;
      b.box(mx, 1.5, mz, 1.6, 0.1, 1.6, 0xb58a5a, { stoff: 'holz' }); for (const [e, f] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) b.box(mx + e, 0, mz + f, 0.12, 3, 0.12, 0x8a5f38, { ...moebel, stoff: 'holz' }); b.box(mx, 3, mz - 0.45, 2, 0.06, 1.15, r, { ...deko, kippX: -0.6 }); b.box(mx, 3, mz + 0.45, 2, 0.06, 1.15, r, { ...deko, kippX: 0.6 });
      b.box(mx + 2.35, 0.75, mz, 3.3, 0.05, 0.6, g, { ...moebel, kippZ: -0.46 }); for (const s of [-0.3, 0.3]) b.box(mx + 2.35, 0.78, mz + s, 3.3, 0.18, 0.04, g, { ...deko, kippZ: -0.46 }); for (let i = 0; i < 5; i++) b.stab([mx - 0.95 - i * 0.02, 0.3 + i * 0.28, mz - 0.4], [mx - 0.95 - i * 0.02, 0.3 + i * 0.28, mz + 0.4], 0.05, bl, deko);
      for (const s of [-2, 2]) for (const f of [-0.9, 0.9]) b.stab([mx + s, 0, mz + 6 + f], [mx + s, 2.5, mz + 6], 0.09, bl, deko); b.stab([mx - 2, 2.5, mz + 6], [mx + 2, 2.5, mz + 6], 0.09, bl, deko); for (const s of [-0.9, 0.9]) { for (const e of [-0.22, 0.22]) b.stab([mx + s + e, 0.5, mz + 6.1], [mx + s + e, 2.5, mz + 6], 0.018, 0x2a2d31, deko); b.box(mx + s, 0.47, mz + 6.1, 0.5, 0.05, 0.2, 0x22252c, deko); }
    }
  }
}

// ---------- Schulgarten hinter dem Turnsaal ----------
function schulgarten(b: Bauer, winter: boolean) {
  const r = pseudoZufall(5);
  // Hochbeete aus Paletten
  const beet = (x: number, z: number, art: number) => {
    b.box(x, 0, z, 3.4, 0.62, 1.4, 0x7a5a38, { ...moebel, stoff: 'holz' });
    for (let k = 0; k < 3; k++) b.box(x, 0.06 + k * 0.2, z, 3.46, 0.12, 1.46, k % 2 ? 0xa87f52 : 0xb58c5e, { ...deko, stoff: 'holz' });
    for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + p * 1.7, 0, z + q * 0.7, 0.1, 0.72, 0.1, 0x8f6b43, { ...deko, stoff: 'holz' });
    b.box(x, 0.6, z, 3.2, 0.05, 1.2, winter ? 0xf4f7f9 : 0x4a3524, { ...flach, stoff: 'erde' });
    if (winter && art !== 1) return;
    for (let i = 0; i < 5; i++) for (const s of [-0.3, 0.3]) {
      const px = x - 1.3 + i * 0.65, pz = z + s;
      if (art === 0) { b.kugel(px, 0.76, pz, 0.2, 0x5da24f, { sy: 0.7, fein: 0 }); b.kugel(px + 0.12, 0.72, pz - 0.12, 0.07, 0xe0373f); } // Erdbeeren
      if (art === 1) { b.kugel(px, 0.8, pz, 0.24, i % 2 ? 0x7fc26a : 0x8e6bb0, { sy: 0.75, fein: 1 }); } // Kohl
      if (art === 2) { b.box(px, 0.62, pz, 0.04, 1.1, 0.04, 0xc9a56a, deko); for (let k = 0; k < 3; k++) { b.kugel(px, 0.95 + k * 0.28, pz, 0.17, 0x4f9a48, { fein: 0 }); b.kugel(px + 0.13, 0.9 + k * 0.28, pz - 0.1, 0.065, k ? 0xe04a34 : 0xf0a03a); } } // Paradeiser
      if (art === 3) { b.box(px, 0.62, pz, 0.03, 0.45 + r() * 0.4, 0.03, 0x5da24f, deko); b.kugel(px, 1.15 + r() * 0.3, pz, 0.12, [0xf4c542, 0xe85f7a, 0xb16bd0, 0xffffff][i % 4], { fein: 0 }); } // Blumen
    }
  };
  [[-10.5, 94, 0], [-10.5, 97.6, 2], [-5.4, 97.6, 1], [10.5, 97.6, 3], [5.4, 97.6, 0], [10.5, 107.5, 2], [5.4, 107.5, 1], [-5.4, 107.5, 3]].forEach(([x, z, a]) => beet(x, z, a));
  // Gerätehütte
  b.box(13.5, 0, 91, 3.6, 2.3, 3, 0xa9794a, { stoff: 'holz' }); for (let i = 0; i < 12; i++) b.box(11.68, 0.05, 89.62 + i * 0.25, 0.03, 2.2, 0.21, i % 2 ? 0xa57648 : 0xb38554, { ...deko, stoff: 'holz' }); b.box(11.64, 0, 91, 0.06, 1.95, 1, 0x3f7a5c, { ...deko, stoff: 'holz' }); b.kugel(11.6, 1, 91.36, 0.035, 0x22252c);
  b.box(12.55, 2.45, 91, 2.35, 0.12, 3.5, 0xa9523c, { ...deko, kippZ: 0.35 }); b.box(14.45, 2.45, 91, 2.35, 0.12, 3.5, 0xa9523c, { ...deko, kippZ: -0.35 });
  // Gewächshaus
  b.box(-12.4, 0, 105.5, 5, 0.4, 6, 0xc9c3b8); b.box(-12.4, 0.4, 105.5, 4.9, 2, 5.9, 0xd2f0ee, { art: 'glas' });
  for (const s of [-1, 1]) b.box(-12.4 + s * 1.28, 2.8, 105.5, 2.75, 0.05, 6.1, 0xd2f0ee, { kollision: false, art: 'glas', kippZ: -s * 0.38 });
  for (const x of [-14.8, -12.4, -10]) for (const z of [102.6, 105.5, 108.4]) b.box(x, 0.4, z, 0.08, x === -12.4 ? 2.95 : 2, 0.08, 0xfaf8f2, deko);
  for (let i = 0; i < 12; i++) { b.zylinder(-14 + (i % 3) * 1.6, 0.4, 103.2 + Math.floor(i / 3) * 1.5, 0.16, 0.12, 0.24, 0xcf7a5e); b.kugel(-14 + (i % 3) * 1.6, 0.85, 103.2 + Math.floor(i / 3) * 1.5, 0.26, [0x5da24f, 0x7fc26a, 0x4c8f56][i % 3], { sy: 1.3, fein: 0 }); }
  // Bienenstöcke
  for (let i = 0; i < 3; i++) { const x = 11 + i * 1.7; b.box(x, 0, 103.2, 0.8, 0.35, 0.7, 0x8a6a48, deko); b.box(x, 0.35, 103.2, 0.75, 0.75, 0.65, [0xf0c64a, 0x6fa9d6, 0xe88a5a][i], moebel); b.box(x, 1.1, 103.2, 0.9, 0.1, 0.8, 0xfaf6ec, deko); b.box(x, 0.45, 102.86, 0.4, 0.05, 0.05, 0x3a2f28, deko); }
  // Teich mit Steinen, Regentonne, Kompost
  b.zylinder(-0.2, 0.0, 102.5, 2.2, 2.2, 0.05, winter ? 0xcfe6f2 : 0x35606b, { seiten: 40, verlauf: false, stoff: 'metall' });
  for (let i = 0; i < 16; i++) { const w = (i / 16) * Math.PI * 2; b.kugel(-0.2 + Math.cos(w) * 2.35, 0.1, 102.5 + Math.sin(w) * 2.35, 0.26 + r() * 0.16, i % 2 ? 0xb9b3a8 : 0xa39d92, { sy: 0.7, fein: 0 }); }
  if (!winter) for (const [x, z] of [[-0.9, 102], [0.7, 103.2], [0.3, 101.6]]) b.zylinder(x, 0.05, z, 0.28, 0.28, 0.02, 0x6fb457, { seiten: 9 });
  b.kollision(-0.2, 0.3, 102.5, 3.2, 0.6, 3.2, undefined, true);
  b.zylinder(11.2, 0, 93.4, 0.42, 0.38, 1.05, 0x3f8f6a, { kollision: true });
  b.box(14.8, 0, 96, 1.6, 0.9, 1.6, 0x9a744a, moebel); b.box(14.8, 0.85, 96, 1.4, 0.08, 1.4, 0x5f4530, deko);
  // Zaun, Vogelscheuche
  for (let x = -17; x <= 17; x += 1.0) b.box(x, 0, 112.6, 0.12, 1.05, 0.06, 0xe9dcc2, deko);
  for (const y of [0.3, 0.75]) b.box(0, y, 112.66, 34, 0.08, 0.05, 0xd8c7a4, deko);
  b.kollision(0, 0.6, 112.6, 34, 1.2, 0.2, undefined, true);
  b.box(-7.8, 0, 110.4, 0.1, 1.9, 0.1, 0x8a6a48, deko); b.box(-7.8, 1.3, 110.4, 1.5, 0.22, 0.22, 0x3f77b5, deko); b.box(-7.8, 0.75, 110.4, 0.6, 0.75, 0.3, 0x3f77b5, deko);
  b.kugel(-7.8, 1.85, 110.4, 0.24, 0xe8c98a, { fein: 2 }); b.zylinder(-7.8, 1.98, 110.4, 0.45, 0.45, 0.04, 0xc99a4a); b.zylinder(-7.8, 2.0, 110.4, 0.16, 0.22, 0.25, 0xc99a4a);
}


// ---------- Kleingärten: echte Hüttenplätze und Parzellen ----------
function kleingaerten(b: Bauer, k: Karte, zufall: () => number, winter: boolean) {
  const wandF = [0xf0e4cc, 0xd9b48c, 0xc4d2d4, 0xead79a, 0x9a6f48, 0x7f5a3a, 0xc9d6b8, 0xe8e6de], dachF = [0x9a4a36, 0xa8604a, 0x5d6468, 0x7a3f32, 0x4a5a5e], T = [0x3f7a58, 0x2f5f96, 0x8a4a32, 0xf2efe6];
  for (const [x, z, br, tf, w] of k.huetten) {
    const lang = br >= tf, B = lang ? br : tf, D = lang ? tf : br, d = -w + (lang ? 0 : Math.PI / 2), c = Math.cos(d), s = Math.sin(d), fern = Math.hypot(x - 60, z - 40) > 150;
    const H = 2.3 + zufall() * 0.5 + (B > 7 ? 0.5 : 0), G = D * 0.32, P = (p: number, q: number): [number, number] => [x + p * c + q * s, z - p * s + q * c], f = wandF[Math.floor(zufall() * 8)], holz = f === 0x9a6f48 || f === 0x7f5a3a;
    b.box(x, 0, z, B, H, D, f, { drehung: d, kollision: x > 40 && x < 200 && z > -225 && z < 160, stoff: holz ? 'holz' : 'putz' });
    const df = winter ? 0xeef3f6 : dachF[Math.floor(zufall() * 5)], l = Math.hypot(D / 2 + 0.35, G), win = Math.atan2(G, D / 2);
    if (D < 2.6 || B > 14) b.box(x, H, z, B + 0.4, 0.14, D + 0.4, df, { ...deko, drehung: d });
    else {
      for (const e of [-1, 1]) { const [px, pz] = P(0, e * (D / 4 + 0.09)); b.box(px, H + G / 2 - 0.1, pz, B + 0.5, 0.09, l, df, { ...deko, drehung: d, kippX: e * win, stoff: 'glatt' }); }
      const gf = new THREE.Shape([[-D / 2, 0], [D / 2, 0], [0, G]].map(([p, q]) => new THREE.Vector2(p, q))); b.form(new THREE.ExtrudeGeometry(gf, { depth: B, bevelEnabled: false }).translate(0, 0, -B / 2).rotateY(Math.PI / 2), new THREE.Matrix4().makeRotationY(d).setPosition(x, H, z), f, { ...deko, stoff: holz ? 'holz' : 'putz' });
    }
    if (fern) continue;
    // Türen und Fenster auf beiden Längsseiten
    for (const e of [-1, 1]) {
      const auf = (p: number, y: number, bb: number, h: number, t: number, farbe: number) => { const [px, pz] = P(p, e * (D / 2 + t / 2)); b.box(px, y, pz, bb, h, t, farbe, { ...deko, drehung: d }); };
      if (e > 0) auf(-B * 0.22, 0, 0.9, 2, 0.05, T[Math.floor(zufall() * 4)]);
      for (const p of e > 0 ? [B * 0.2] : [-B * 0.22, B * 0.22]) { auf(p, 0.95, 1.05, 1.05, 0.05, 0xf2efe8); auf(p - 0.24, 1.02, 0.42, 0.9, 0.07, 0x5d7f8f); auf(p + 0.24, 1.02, 0.42, 0.9, 0.07, 0x5d7f8f); }
    }
    if (x < 135 && zufall() < 0.8) { // Beete, Regentonne, Gartentisch
      const [px, pz] = P((zufall() - 0.5) * B, D / 2 + 2.6 + zufall() * 1.5);
      for (let i = 0; i < 3; i++) { const [qx, qz] = [px + s * i * 1.1, pz + c * i * 1.1]; b.box(qx, 0, qz, 2.8, 0.16, 0.7, winter ? 0xe9eef1 : 0x5f4530, { ...deko, drehung: d, stoff: 'erde' }); if (!winter) for (let j = 0; j < 6; j++) b.kugel(qx + c * (j - 2.5) * 0.45, 0.24, qz - s * (j - 2.5) * 0.45, 0.13 + zufall() * 0.09, [0x5f8f3f, 0x7fa84a, 0xc9503a, 0xe0b040, 0x8a5fa0][(i * 2 + (j % 2) + Math.floor(zufall() * 2)) % 5], { ...deko, sy: 0.8, fein: 0, stoff: 'gras' }); }
      const [tx, tz] = P(B / 2 + 0.5, -D / 4); b.zylinder(tx, 0, tz, 0.32, 0.29, 0.95, [0x2f6f4a, 0x2f5f96][Math.floor(zufall() * 2)], { ...deko, seiten: 16 });
    }
  }
  // Hecken und Zäune entlang der echten Parzellengrenzen
  const HF = winter ? 0x5f6a4e : 0x4a6f38;
  for (const z of k.zaeune) for (let i = 0; i < z.g.length - 1; i++) {
    const [a, e] = [z.g[i], z.g[i + 1]], l = Math.hypot(e[0] - a[0], e[1] - a[1]), mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2, d = -Math.atan2(e[1] - a[1], e[0] - a[0]); if (l < 0.6 || (mx < 50 && z.k === 1 && Math.abs(mx) < 45 && mz > -30)) continue;
    const nah = Math.hypot(mx - 60, mz - 40) < 130, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d), art = z.k === 0 || (mx > 56 && zufall() < 0.62) ? 'hecke' : 'zaun';
    if (z.k === 2) { b.box(mx, 0, mz, l, 1.8, 0.25, 0xb9b3a6, { drehung: d, stoff: 'beton' }); continue; }
    if (mx > 40 && mx < 200) b.kollision(mx, 0.7, mz, l, 1.4, 0.3, q, true);
    if (art === 'hecke') { const n = Math.max(1, Math.round(l / 2.2)); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; b.box(a[0] + (e[0] - a[0]) * t, 0, a[1] + (e[1] - a[1]) * t, l / n + 0.12, 1.15 + zufall() * 0.4, 0.62 + zufall() * 0.18, HF + (Math.floor(zufall() * 3) << 9), { ...deko, drehung: d + (zufall() - 0.5) * 0.05, stoff: 'gras', rund: nah ? 0.14 : undefined }); } }
    else if (nah) { const n = Math.max(1, Math.round(l / 2.4)); for (let j = 0; j <= n; j++) b.box(a[0] + ((e[0] - a[0]) * j) / n, 0, a[1] + ((e[1] - a[1]) * j) / n, 0.07, 1.2, 0.07, 0x5f6a62, { ...deko, drehung: d }); for (const y of [0.1, 0.6, 1.12]) b.box(mx, y, mz, l, 0.035, 0.03, 0x5f6a62, { ...deko, drehung: d, schatten: false }); }
  }
}

// ---------- Haltestelle an der Hauptstraße ----------
function haltestelle(b: Bauer) {
  const x = -30, z = 103.4, w = -0.26, c = Math.cos(w), s = Math.sin(w), P = (p: number, q: number): [number, number] => [x + p * c + q * s, z - p * s + q * c], box = (p: number, y: number, q: number, bb: number, h: number, t: number, f: number, o: BauOpt = deko) => { const [px, pz] = P(p, q); b.box(px, y, pz, bb, h, t, f, { ...o, drehung: w }); };
  box(0, 0, 0, 6, 0.12, 2.4, 0xb9b4a8, { stoff: 'beton' }); for (const p of [-2, 0, 2]) box(p, 0.12, -0.9, 0.08, 2.4, 0.08, 0x4b535a); box(0, 0.4, -0.92, 4, 1.9, 0.02, 0xcfe4ea, { art: 'glas' }); for (const p of [-2, 2]) box(p, 0.4, -0.3, 0.02, 1.9, 1.2, 0xcfe4ea, { ...deko, art: 'glas' });
  box(0, 2.5, -0.2, 4.6, 0.1, 1.9, 0x4b535a, { ...deko, rund: 0.03 }); box(0, 0.55, -0.6, 2.4, 0.05, 0.4, 0xb07a45, { ...moebel, stoff: 'holz' }); const [mx, mz] = P(3, 0.6); b.zylinder(mx, 0, mz, 0.04, 0.04, 2.8, 0x9aa3a8, { kollision: true }); box(3, 2.3, 0.6, 0.6, 0.55, 0.05, 0xd4312b, { ...deko, rund: 0.02 });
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
  const l = (x: number, z: number) => { b.zylinder(x, 0, z, 0.05, 0.09, 3.7, 0x3a4a56, { kollision: true, seiten: 8 }); b.zylinder(x, 3.95, z, 0.26, 0.2, 0.07, 0x3a4a56); kugeln.push([x, 3.8, z]); };
  for (const s of [-1, 1]) { l(s * 5.6, -11); l(s * 14.6, -10); l(s * 5.6, -20.5); }
  for (let x = -120; x <= 130; x += 25) if (Math.abs(x) > 10) l(x, -21.2);
  for (let z = 0; z < 120; z += 24) { l(44, z); if (z < 80) l(-45.6, z); }
  for (const x of [-15, 15]) { l(x, 88.4); l(x, 111); }
  const mat = new THREE.MeshLambertMaterial({ color: 0xfff6e0, emissive: 0xffd98a, emissiveIntensity: 0 });
  himmel.leuchtend.push({ mat, staerke: 1.6 });
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 10, 8), mat, kugeln.length);
  for (const [x, y, z] of kugeln) LAMPEN.push(new THREE.Vector4(x, y, z, 1));
  for (const x of [-2.5, 2.5]) LAMPEN.push(new THREE.Vector4(x, 3, -1.8, 0.8)); // Licht aus der Eingangshalle
  LAMPEN.push(new THREE.Vector4(0, 2.9, 85.5, 0.8), new THREE.Vector4(-4, 11.2, 14.5, 0.2), new THREE.Vector4(4, 11.2, 14.5, 0.2));
  const m = new THREE.Matrix4();
  kugeln.forEach(([x, y, z], i) => { inst.setMatrixAt(i, m.makeTranslation(x, y, z)); });
  inst.frustumCulled = false;
  b.szene.add(inst);
}


void bildflaeche; void SCHRIFT;
