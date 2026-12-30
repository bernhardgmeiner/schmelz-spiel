// Verzeichnis aller Dinge, mit denen man etwas anstellen kann. Möbel und Geräte melden sich beim Aufstellen selbst an,
// so sitzt jede kleine Aktion am richtigen Platz. Was dort passiert, steht in spiel/kleinigkeiten.ts.

import * as THREE from 'three';
import { BODEN, GALERIE, GRUBE, imDachhof, imHaus, OG2 } from './masse';

export interface Stelle {
  art: string;
  /** Ort am Boden, h = Höhe des Dings darüber */
  x: number; y: number; z: number; h: number;
  /** Richtung, in die das Ding zeigt (0 = nach Süden, +z), bei Sitzen die Blickrichtung der Figur */
  n: number;
  /** Breite oder ein anderer Wert zum Ding */
  g: number;
  netz?: THREE.Object3D;
}
export const STELLEN: Stelle[] = [];
/**
 * Versatz für ganze Einrichtungen: Was in b.versetzt(...) gebaut wird, steht verschoben und um d gedreht in der Welt.
 * Bauer, merke() und merkeTisch() rechnen damit, der Code der Einrichtung bleibt in seinen eigenen Koordinaten.
 */
export interface Versatz { x: number; y: number; z: number; d: number; m: THREE.Matrix4; q: THREE.Quaternion }
let versatz: Versatz | null = null;
export const versatzJetzt = () => versatz;
export const setzeVersatz = (v: Versatz | null) => { versatz = v; };
/** Während die Vorlage eines Möbelsatzes entsteht, merkt sich niemand Stellen */
let stumm = false; export const setzeStumm = (s: boolean) => { stumm = s; };
export const machVersatz = (x: number, y: number, z: number, d = 0): Versatz => { if (versatz) { [x, y, z] = welt(x, y, z); d += versatz.d; } const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d); return { x, y, z, d, q, m: new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(x, y, z) }; };
/** Ort in der Welt */
export function welt(x: number, y: number, z: number): [number, number, number] { const v = versatz; if (!v) return [x, y, z]; const c = Math.cos(v.d), s = Math.sin(v.d); return [v.x + x * c + z * s, v.y + y, v.z - x * s + z * c]; }
/** Tischplatten: Mitte, Höhe der Oberkante, Breite, Tiefe, Drehung. Wer davor sitzt, legt die Arme darauf. */
export const TISCHE: { x: number; y: number; z: number; br: number; t: number; d: number }[] = [];
export function merkeTisch(x: number, y: number, z: number, br: number, t: number, d: number) { if (stumm) return; const [a, b, c] = welt(x, y, z); TISCHE.push({ x: a, y: b, z: c, br, t, d: d + (versatz?.d ?? 0) }); }
/** Tisch vor einem Sitzplatz: ab = Abstand zur vorderen Kante, y = Höhe der Platte in der Welt */
export function tischVor(x: number, y: number, z: number, n: number): { ab: number; y: number } | null {
  const rx = -Math.sin(n), rz = -Math.cos(n); let best: { ab: number; y: number } | null = null;
  for (const t of TISCHE) {
    if (Math.abs(t.x - x) > 2 || Math.abs(t.z - z) > 2 || t.y < y + 0.05 || t.y > y + 0.45) continue;
    const c = Math.cos(t.d), s = Math.sin(t.d);
    for (let ab = 0.02; ab < 0.52; ab += 0.02) { const dx = x + rx * ab - t.x, dz = z + rz * ab - t.z, u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) < t.br / 2 && Math.abs(v) < t.t / 2) { if (!best || ab < best.ab) best = { ab, y: t.y }; break; } }
  }
  return best;
}

/** In der Sitzhaltung liegt das Becken 26 cm hinter dem Ort der Figur. So weit rückt sie vor, damit sie auf der Sitzfläche sitzt und nicht in der Lehne. */
export const SITZ_VOR = 0.17;
/** Wo man auf einem Sessel wirklich sitzt: Steht er weit weg vom Tisch, rutscht man noch bis zu 10 cm nach vorn, sonst reichen die Arme nicht. Auf dem Sofa schauen die Knie über den Polster. */
export function sitzplatz(s: Stelle): { x: number; z: number; g: number } {
  const t = s.art === 'sitz' ? tischVor(s.x, s.y + s.g + 0.03, s.z, s.n) : null, vor = s.art === 'sofa' ? 0.31 : SITZ_VOR + (t ? Math.min(0.1, Math.max(0, t.ab - 0.25)) : 0);
  return { x: s.x - Math.sin(s.n) * vor, z: s.z - Math.cos(s.n) * vor, g: s.art === 'sofa' ? 0.47 : s.g };
}

/** Boden unter einem Ding: Stockwerk im Haus, sonst die Wiese */
function boden(x: number, y: number, z: number): number {
  if (imDachhof(x, y, z)) return OG2;
  if (!imHaus(x, y, z)) return 0;
  return y > OG2 - 0.6 ? OG2 : y > GALERIE - 0.6 ? GALERIE : y < 0 ? GRUBE : BODEN;
}
export function merke(art: string, x: number, y: number, z: number, h = 1, n = 0, g = 1): Stelle {
  if (stumm) return { art, x, y, z, h, n, g };
  [x, y, z] = welt(x, y, z); n += versatz?.d ?? 0;
  const b = boden(x, y, z), s = { art, x, y: b, z, h: Math.min(h + y - b, 2.1), n, g };
  STELLEN.push(s); return s;
}
