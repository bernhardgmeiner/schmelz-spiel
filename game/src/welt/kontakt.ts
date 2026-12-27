// Kontaktschatten unter Möbeln: Für das Erdgeschoß liegt eine berechnete Bodenkarte bei (siehe licht.ts), für die Stockwerke nicht.
// Hier entsteht sie beim Laden aus den Umrissen der Möbel und wandert in die freien Farbkanäle derselben Textur (Grün = 1., Blau = 2. Stock).

import type * as THREE from 'three';
import { GALERIE, KARTE, OG2 } from './masse';
import { gemeinsam } from './stoffe';

const B = KARTE.b, T = KARTE.t, ZELLE = KARTE.zelle, X0 = KARTE.x0, Z0 = KARTE.z0;

/** Weichzeichnen mit laufender Summe, einmal waagrecht und einmal senkrecht */
function weich(a: Float32Array, r: number): Float32Array {
  const lauf = (q: Float32Array, n: number, m: number, s: number, t: number) => {
    const z = new Float32Array(q.length), k = 1 / (2 * r + 1);
    for (let j = 0; j < m; j++) { let sum = 0; for (let i = 0; i < r; i++) sum += q[j * t + i * s]; for (let i = 0; i < n; i++) { if (i + r < n) sum += q[j * t + (i + r) * s]; if (i - r - 1 >= 0) sum -= q[j * t + (i - r - 1) * s]; z[j * t + i * s] = sum * k; } }
    return z;
  };
  return lauf(lauf(a, B, T, 1, B), T, B, B, 1);
}

/** Wie stark verdeckt das, was knapp über dem Boden steht? 1 = frei */
function karte(kaesten: THREE.Box3[], boden: number): Float32Array {
  const a = new Float32Array(B * T);
  for (const { min, max } of kaesten) {
    const unten = min.y - boden, oben = max.y - boden;
    if (oben < 0.03 || unten > 0.95 || unten < -0.6) continue; // Belag, Lampen, Bilder, Teile des Stockwerks darunter
    const kraft = 1 - 0.62 * Math.max(0, unten) / 0.75, x0 = (min.x - X0) / ZELLE, x1 = (max.x - X0) / ZELLE, z0 = (min.z - Z0) / ZELLE, z1 = (max.z - Z0) / ZELLE;
    if (kraft <= 0 || (x1 - x0) * (z1 - z0) > 9000) continue;
    for (let z = Math.max(0, Math.floor(z0)); z < Math.min(T, z1); z++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(B, x1); x++) {
      const f = (Math.min(x1, x + 1) - Math.max(x0, x)) * (Math.min(z1, z + 1) - Math.max(z0, z)) * kraft, i = z * B + x; a[i] = Math.min(1, Math.max(a[i], f) + Math.min(a[i], f) * 0.4);
    }
  }
  const eng = weich(weich(a, 1), 1), weit = weich(weich(a, 3), 3);
  return a.map((_, i) => 1 - Math.min(0.8, eng[i] * 0.6 + weit[i] * 0.7));
}

export function kontaktSchatten(stapel: Map<string, THREE.BufferGeometry[]>, saetze: Map<string, { zone: string; m: THREE.Matrix4 }[]>) {
  const t = gemeinsam.uBoden.value as THREE.DataTexture, d = t.image.data as unknown as Uint8Array;
  if (t.image.width !== B) return; // Raumlicht fehlt
  // Umrisse aller Innenteile, auch der Möbelsätze an jedem ihrer Plätze; karte() nimmt sich je Stockwerk, was knapp über dem Boden steht
  const alle: THREE.Box3[] = [];
  for (const [k, geos] of stapel) { const n = k.split('|')[0].split(':')[0]; if (!/\|innen\|/.test(k)) continue; if (n.startsWith('satz-')) { for (const { m } of saetze.get(n.slice(5)) ?? []) for (const g of geos) alle.push(g.boundingBox!.clone().applyMatrix4(m)); } else for (const g of geos) alle.push(g.boundingBox!); }
  const og1 = karte(alle, GALERIE), og2 = karte(alle, OG2);
  for (let i = 0; i < B * T; i++) { d[i * 4 + 1] = og1[i] * 255; d[i * 4 + 2] = og2[i] * 255; }
  t.needsUpdate = true;
}
