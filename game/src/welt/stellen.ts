// Verzeichnis aller Dinge, mit denen man etwas anstellen kann. Möbel und Geräte melden sich beim Aufstellen selbst an,
// so sitzt jede kleine Aktion am richtigen Platz. Was dort passiert, steht in spiel/kleinigkeiten.ts.

import type * as THREE from 'three';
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
/** Tischplatten: Mitte, Höhe der Oberkante, Breite, Tiefe, Drehung. Wer davor sitzt, legt die Arme darauf. */
export const TISCHE: { x: number; y: number; z: number; br: number; t: number; d: number }[] = [];
/** Tisch vor einem Sitzplatz: ab = Abstand zur vorderen Kante, y = Höhe der Platte in der Welt */
export function tischVor(x: number, y: number, z: number, n: number): { ab: number; y: number } | null {
  const rx = -Math.sin(n), rz = -Math.cos(n); let best: { ab: number; y: number } | null = null;
  for (const t of TISCHE) {
    if (Math.abs(t.x - x) > 2 || Math.abs(t.z - z) > 2 || t.y < y + 0.05 || t.y > y + 0.45) continue;
    const c = Math.cos(t.d), s = Math.sin(t.d);
    for (let ab = 0.12; ab < 0.52; ab += 0.02) { const dx = x + rx * ab - t.x, dz = z + rz * ab - t.z, u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) < t.br / 2 && Math.abs(v) < t.t / 2) { if (!best || ab < best.ab) best = { ab, y: t.y }; break; } }
  }
  return best;
}

/** Boden unter einem Ding: Stockwerk im Haus, sonst die Wiese */
function boden(x: number, y: number, z: number): number {
  if (imDachhof(x, y, z)) return OG2;
  if (!imHaus(x, y, z)) return 0;
  return y > OG2 - 0.6 ? OG2 : y > GALERIE - 0.6 ? GALERIE : y < 0 ? GRUBE : BODEN;
}
export function merke(art: string, x: number, y: number, z: number, h = 1, n = 0, g = 1): Stelle {
  const b = boden(x, y, z), s = { art, x, y: b, z, h: Math.min(h + y - b, 2.1), n, g };
  STELLEN.push(s); return s;
}
