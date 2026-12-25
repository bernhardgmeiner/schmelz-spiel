// Bewegliche Hindernisse (Busse). Sie stehen nicht in der Physik, weil die außer der Figur nichts Bewegtes kennt:
// Die Spielfigur wird einfach aus dem Rechteck hinausgeschoben.
export interface Hindernis { x: number; z: number; halbB: number; halbL: number; d: number; an: boolean }
export const HINDERNISSE: Hindernis[] = [];
/** Wie weit muss ein Punkt mit Radius r verschoben werden, damit er außerhalb liegt? null = er liegt schon draußen */
export function hinaus(x: number, z: number, r: number): [number, number] | null {
  for (const h of HINDERNISSE) {
    if (!h.an) continue;
    const dx = x - h.x, dz = z - h.z, c = Math.cos(h.d), s = Math.sin(h.d);
    const q = dx * c - dz * s, l = dx * s + dz * c, uq = h.halbB + r - Math.abs(q), ul = h.halbL + r - Math.abs(l);
    if (uq <= 0 || ul <= 0) continue;
    const [vq, vl] = uq < ul ? [(Math.sign(q) || 1) * uq, 0] : [0, (Math.sign(l) || 1) * ul];
    return [vq * c + vl * s, -vq * s + vl * c];
  }
  return null;
}
