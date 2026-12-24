// Gelände: Wiese mit den Farben des Luftbilds, darüber Straßen, Wege und Plätze in Lagen.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRUPPE_WAND } from './bauer';
import { LUFT, type P2 } from './karte';
import { ATRIUM } from './masse';
import { belege, stoffNr, type Stoff } from './stoffe';
import type { Jahreszeit } from './jahr';

/** Flache Schichten am Boden. Höhere Ebene liegt oben, ohne zu flimmern. */
export class Lagen {
  private stapel = new Map<number, THREE.BufferGeometry[]>();
  private lege(pos: number[], farbe: number, stoff: Stoff, ebene: number) {
    const g = new THREE.BufferGeometry(), n = pos.length / 3, c = new THREE.Color(farbe), uv = new Float32Array(n * 2), f = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { uv[i * 2] = pos[i * 3]; uv[i * 2 + 1] = pos[i * 3 + 2]; f[i * 3] = c.r; f[i * 3 + 1] = c.g; f[i * 3 + 2] = c.b; nor[i * 3 + 1] = 1; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(f, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('stoff', new THREE.BufferAttribute(new Float32Array(n).fill(stoffNr(stoff)), 1));
    let l = this.stapel.get(ebene); if (!l) this.stapel.set(ebene, (l = [])); l.push(g);
  }
  private h = (e: number) => 0.004 + e * 0.004;
  flaeche(g: P2[], farbe: number, stoff: Stoff, ebene: number, loecher: P2[][] = []) {
    const v = g.map(([x, z]) => new THREE.Vector2(x, z)), lo = loecher.map((l) => l.map(([x, z]) => new THREE.Vector2(x, z)));
    if (!THREE.ShapeUtils.isClockWise(v)) v.reverse(); lo.forEach((l) => { if (THREE.ShapeUtils.isClockWise(l)) l.reverse(); });
    const alle = [...v, ...lo.flat()], pos: number[] = [];
    for (const t of THREE.ShapeUtils.triangulateShape(v, lo)) for (const i of t) pos.push(alle[i].x, this.h(ebene), alle[i].y);
    // Umlaufsinn so, dass die Fläche nach oben schaut
    for (let i = 0; i < pos.length; i += 9) { const s = (pos[i + 5] - pos[i + 2]) * (pos[i + 6] - pos[i]) - (pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]); if (s < 0) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; } }
    this.lege(pos, farbe, stoff, ebene);
  }
  /** Unregelmäßiger Fleck Restschnee auf einer geräumten Fläche */
  schnee(x: number, z: number, r: number, zufall: () => number) {
    const n = 12, w0 = zufall() * 6.283, lang = 0.8 + zufall() * 0.6, c = Math.cos(w0), s = Math.sin(w0);
    this.flaeche(Array.from({ length: n }, (_, i): P2 => { const w = (i / n) * 6.283, rr = r * (0.78 + zufall() * 0.34), p = Math.cos(w) * rr * lang, q = Math.sin(w) * rr; return [x + p * c - q * s, z + p * s + q * c]; }), 0xe6edf0, 'putz', 13);
  }
  rechteck(x: number, z: number, b: number, t: number, farbe: number, stoff: Stoff, ebene: number, d = 0) {
    const s = Math.sin(d), c = Math.cos(d);
    this.flaeche(([[-b / 2, -t / 2], [b / 2, -t / 2], [b / 2, t / 2], [-b / 2, t / 2]] as P2[]).map(([p, q]) => [x + p * c + q * s, z - p * s + q * c]), farbe, stoff, ebene);
  }
  /** Band entlang einer Linie; versatz verschiebt es seitlich */
  band(g: P2[], breite: number, farbe: number, stoff: Stoff, ebene: number, versatz = 0, zu = false) {
    const p = g.filter((q, i) => !i || Math.hypot(q[0] - g[i - 1][0], q[1] - g[i - 1][1]) > 0.05), n = p.length, pos: number[] = [], l: P2[] = [], r: P2[] = [];
    if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const a = p[zu ? (i + n - 1) % n : Math.max(0, i - 1)], m = p[i], e = p[zu ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const u = (q: P2, w: P2): P2 => { const d = Math.hypot(w[0] - q[0], w[1] - q[1]) || 1; return [(w[0] - q[0]) / d, (w[1] - q[1]) / d]; };
      const d0 = a === m ? u(m, e) : u(a, m), d1 = e === m ? d0 : u(m, e), nx = -(d0[1] + d1[1]), nz = d0[0] + d1[0], nl = Math.hypot(nx, nz) || 1, k = Math.min(2, 1 / Math.max(0.3, (nx / nl) * -d0[1] + (nz / nl) * d0[0]));
      const s = (w: number): P2 => [m[0] + (nx / nl) * k * w, m[1] + (nz / nl) * k * w];
      l.push(s(versatz + breite / 2)); r.push(s(versatz - breite / 2));
    }
    const y = this.h(ebene);
    for (let i = 0; i < n - (zu ? 0 : 1); i++) { const j = (i + 1) % n; pos.push(l[i][0], y, l[i][1], l[j][0], y, l[j][1], r[i][0], y, r[i][1], r[i][0], y, r[i][1], l[j][0], y, l[j][1], r[j][0], y, r[j][1]); }
    this.lege(pos, farbe, stoff, ebene);
  }
  fertig(): THREE.Group {
    const gr = new THREE.Group();
    for (const [e, geos] of [...this.stapel].sort((a, b) => a[0] - b[0])) {
      const m = new THREE.Mesh(mergeGeometries(geos), belege(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -e * 0.6, polygonOffsetUnits: -e * 6 }), { art: 'aussen', rand: true }));
      geos.forEach((g) => g.dispose()); m.receiveShadow = true; m.renderOrder = 0.6 - e * 0.02; /* zuletzt und von oben nach unten, damit Verdecktes nichts kostet */ m.matrixAutoUpdate = false; gr.add(m);
    }
    return gr;
  }
}

/** Wiese in den Farben des Luftbilds, je Jahreszeit umgefärbt */
export function wiese(bild: HTMLImageElement, zeit: Jahreszeit): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bild, 0, 0, 512, 512); const d = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < d.data.length; i += 4) {
    let [r, gr, b] = [d.data[i], d.data[i + 1], d.data[i + 2]]; const gruen = THREE.MathUtils.clamp((gr - (r + b) / 2) / 14, 0, 1), h = (r + gr + b) / 3;
    const k = 0.75 + (h / 95) * 0.35, ziel = { fruehling: [98, 124, 60], sommer: [100, 118, 58], herbst: [124, 118, 64], winter: [214, 222, 228] }[zeit];
    const w = zeit === 'winter' ? 0.9 : 0.35 + gruen * 0.55; r = r * 1.2 * (1 - w) + ziel[0] * k * w; gr = gr * 1.2 * (1 - w) + ziel[1] * k * w; b = b * 1.16 * (1 - w) + ziel[2] * k * w;
    d.data[i] = r; d.data[i + 1] = gr; d.data[i + 2] = b;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const { x0, x1, z0, z1 } = ATRIUM, R = 720, form = new THREE.Shape([[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => new THREE.Vector2(x, y)));
  form.holes.push(new THREE.Path([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const geo = new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), p = geo.getAttribute('position'), uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + LUFT) / (2 * LUFT), 1 - (p.getZ(i) + LUFT) / (2 * LUFT));
  const m = new THREE.Mesh(geo, belege(new THREE.MeshLambertMaterial({ map: t }), { art: 'aussen', stoff: zeit === 'winter' ? 'putz' : 'gras', trampel: zeit !== 'winter' }));
  m.position.y = -0.02; m.receiveShadow = true; m.renderOrder = 0.8; m.updateMatrix(); m.matrixAutoUpdate = false;
  return m;
}

/** Begehbarer Boden (mit Loch für die Atriumsgrube) und unsichtbarer Rand der Welt */
export const RAND = { x0: -190, x1: 196, z0: -228, z1: 158 };
export function bodenPhysik(physik: RAPIER.World) {
  const { x0, x1, z0, z1 } = ATRIUM, W = 700;
  const platte = (x: number, z: number, b: number, t: number) => physik.createCollider(RAPIER.ColliderDesc.cuboid(b / 2, 1, t / 2).setTranslation(x, -1, z).setCollisionGroups(GRUPPE_WAND));
  platte(x0 - W / 2, 0, W, 2 * W); platte(x1 + W / 2, 0, W, 2 * W); platte((x0 + x1) / 2, z0 - W / 2, x1 - x0, W); platte((x0 + x1) / 2, z1 + W / 2, x1 - x0, W);
  const mx = (RAND.x0 + RAND.x1) / 2, mz = (RAND.z0 + RAND.z1) / 2, bx = RAND.x1 - RAND.x0, bz = RAND.z1 - RAND.z0;
  for (const [x, z, b, t] of [[mx, RAND.z0, bx, 2], [mx, RAND.z1, bx, 2], [RAND.x0, mz, 2, bz], [RAND.x1, mz, 2, bz]]) physik.createCollider(RAPIER.ColliderDesc.cuboid(b / 2, 20, t / 2).setTranslation(x, 20, z).setCollisionGroups(GRUPPE_WAND));
}
