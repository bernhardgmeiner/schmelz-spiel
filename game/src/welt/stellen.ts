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
