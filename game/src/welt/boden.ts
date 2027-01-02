// Gelände: Wiese mit den Farben des Luftbilds, darüber Straßen, Wege und Plätze in Lagen.

import * as THREE from 'three';
import { gibBildFrei } from '../kern/speicher';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRUPPE_WAND, pseudoZufall } from './bauer';
import { LUFT, type P2 } from './karte';
import { ATRIUM } from './masse';
import { belege, beleuchte, stoffNr, type Stoff } from './stoffe';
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
  private h = (e: number) => 0.003 + e * 0.0014; // flach: Bälle und Füße stehen auf 0, gegen Flimmern hilft der Versatz in der Tiefe
  flaeche(g: P2[], farbe: number, stoff: Stoff, ebene: number, loecher: P2[][] = []) {
    const v = g.map(([x, z]) => new THREE.Vector2(x, z)), lo = loecher.map((l) => l.map(([x, z]) => new THREE.Vector2(x, z)));
    if (!THREE.ShapeUtils.isClockWise(v)) v.reverse(); lo.forEach((l) => { if (THREE.ShapeUtils.isClockWise(l)) l.reverse(); });
    const alle = [...v, ...lo.flat()], pos: number[] = [];
    for (const t of THREE.ShapeUtils.triangulateShape(v, lo)) for (const i of t) pos.push(alle[i].x, this.h(ebene), alle[i].y);
    // Umlaufsinn so, dass die Fläche nach oben schaut
    for (let i = 0; i < pos.length; i += 9) { const s = (pos[i + 5] - pos[i + 2]) * (pos[i + 6] - pos[i]) - (pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]); if (s < 0) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; } }
    this.lege(pos, farbe, stoff, ebene);
  }
  private flecken: number[][] = [];
  /** Fleck Restschnee auf einer geräumten Fläche: ein Viereck mit einem von vier Bildern, das zum Rand hin körnig ausläuft */
  schnee(x: number, z: number, r: number, zufall: () => number, y = this.h(13), nass = false, dicht = 1) {
    const f = [x, z, r * 1.6, zufall() * 6.283, 0.8 + zufall() * 0.7, Math.floor(zufall() * 4), 0.9 + zufall() * 0.1, y, dicht]; this.flecken.push(f);
    if (nass) this.nasses.push([f[0], f[1], f[2] * 1.22 + 0.12, f[3], f[4], f[5], 0.05, y - 0.001]); // Schmelzwasser: dunkler Saum in der Form des Flecks
  }
  private nasses: number[][] = [];
  /** Dünner Schleier aus großen, sehr durchsichtigen Flecken: Er verbindet die einzelnen Reste, sonst wirken sie von oben wie aufgeklebt */
  reif(x: number, z: number, r: number, zufall: () => number) { this.schnee(x, z, r, zufall, this.h(13) - 0.002, false, 0.2 + zufall() * 0.2); }
  /** Fußspuren im Schnee entlang einer Linie: kleine schattige Abdrücke, abwechselnd links und rechts */
  fussspur(g: P2[], zufall: () => number, y = this.h(13)) {
    const k = new THREE.CatmullRomCurve3(g.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.round(k.getLength() / 0.62), p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const u = (i + (zufall() - 0.5) * 0.16) / n; if (u < 0) continue; k.getPointAt(u, p); k.getTangentAt(u, t); const s = (i % 2 ? 1 : -1) * (0.1 + zufall() * 0.03); this.flecken.push([p.x - t.z * s, p.z + t.x * s, 0.1, Math.atan2(-t.z, t.x) + (i % 2 ? -1 : 1) * 0.12 + (zufall() - 0.5) * 0.2, 1.9, Math.floor(zufall() * 4), 0.5 + zufall() * 0.12, y]); }
  }
  private schneeNetz(): THREE.Mesh {
    const pos: number[] = [], uv: number[] = [], f: number[] = [], nor: number[] = [];
    const nr = this.nasses.length;
    for (const [j, [x, z, r, w, lang, bild, hell, y, dicht = 1]] of [...this.nasses, ...this.flecken].entries()) {
      const c = Math.cos(w), s = Math.sin(w), u0 = (bild % 2) / 2, v0 = Math.floor(bild / 2) / 2;
      for (const [p, q] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) { const a = p * r * lang, b = q * r; pos.push(x + a * c + b * s, y, z - a * s + b * c); uv.push(u0 + (p + 1) / 4, v0 + (q + 1) / 4); f.push(hell, hell, hell, j < nr ? 0.42 : dicht); nor.push(0, 1, 0); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(f, 4));
    const m = new THREE.Mesh(g, beleuchte(new THREE.MeshLambertMaterial({ map: schneeBild(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6.8, polygonOffsetUnits: -80 })));
    m.receiveShadow = true; m.renderOrder = 1.1; m.matrixAutoUpdate = false; return m;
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
      const m = new THREE.Mesh(mergeGeometries(geos), belege(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -e * 0.6, polygonOffsetUnits: -e * 6 }), { art: 'aussen', rand: true, spuren: true }));
      geos.forEach((g) => g.dispose()); m.receiveShadow = true;  m.renderOrder = 0.6 - e * 0.02; /* zuletzt und von oben nach unten, damit Verdecktes nichts kostet */ m.matrixAutoUpdate = false; gr.add(m);
    }
    if (this.flecken.length) gr.add(this.schneeNetz());
    return gr;
  }
}

/** Vier Schneeflecken in einem Bild: innen geschlossene, leicht wellige Decke, außen löst sie sich in Körner und Matsch auf */
function schneeBild(): THREE.Texture {
  const S = 512, H = S / 2, d = new Uint8Array(S * S * 4), r = pseudoZufall(91);
  const N = 64, feld = Float32Array.from({ length: N * N }, () => r()), weich = (t: number) => t * t * (3 - 2 * t);
  const rausch = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), a = weich(x - i), b = weich(y - j), q = (m: number, n: number) => feld[((n % N) + N) % N * N + ((m % N) + N) % N]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const bild = Math.floor(x / H) + 2 * Math.floor(y / H), u = ((x % H) + 0.5) / H * 2 - 1, v = ((y % H) + 0.5) / H * 2 - 1, o = bild * 17.3;
    const grob = rausch(u * 1.7 + o, v * 1.7 + o) * 0.6 + rausch(u * 4.3 + o, v * 4.3 - o) * 0.28 + rausch(u * 11 - o, v * 11 + o) * 0.12, korn = rausch(u * 34 + o, v * 34) * 0.5 + r() * 0.5;
    const dicke = 0.5 - Math.hypot(u, v) * 0.95 + (grob - 0.3) * 1.15, rand = THREE.MathUtils.smoothstep(1 - Math.max(Math.abs(u), Math.abs(v)), 0.02, 0.2);
    const a = THREE.MathUtils.smoothstep(dicke + (korn - 0.5) * 0.34, 0, 0.34) * rand, hell = 0.86 + 0.14 * THREE.MathUtils.smoothstep(dicke, 0.05, 0.5) - (1 - grob) * 0.05 + (korn - 0.5) * 0.05 + THREE.MathUtils.clamp((rausch((u - 0.03) * 4.3 + o, (v - 0.03) * 4.3 - o) - rausch((u + 0.03) * 4.3 + o, (v + 0.03) * 4.3 - o)) * 0.3, -0.12, 0.05), i = (y * S + x) * 4;
    d[i] = 232 * hell; d[i + 1] = 239 * hell; d[i + 2] = Math.min(255, 246 * hell); d[i + 3] = 245 * a;
  }
  // Als Rohdaten statt über eine Zeichenfläche: Die vergisst die Farbe durchsichtiger Bildpunkte, und der Rand der Flecken wird schmutzig dunkel
  const t = new THREE.DataTexture(d, S, S); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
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
  const t = gibBildFrei(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const { x0, x1, z0, z1 } = ATRIUM, R = 720, form = new THREE.Shape([[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => new THREE.Vector2(x, y)));
  form.holes.push(new THREE.Path([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const geo = new THREE.ShapeGeometry(form).rotateX(-Math.PI / 2), p = geo.getAttribute('position'), uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + LUFT) / (2 * LUFT), 1 - (p.getZ(i) + LUFT) / (2 * LUFT));
  const m = new THREE.Mesh(geo, belege(new THREE.MeshLambertMaterial({ map: t }), { art: 'aussen', stoff: zeit === 'winter' ? 'schnee' : 'gras', trampel: true }));
  m.position.y = -0.02; m.receiveShadow = true; m.renderOrder = 0.8; m.updateMatrix(); m.matrixAutoUpdate = false;
  // Schulgarten: Auf der Karte läuft dort die Straße durch. Das Luftbild der Wiese davor wird gespiegelt weitergelegt, mit Loch für den Teich
  const G0 = 97, FALTE = 8, teile: THREE.BufferGeometry[] = [];
  for (const [z0g, z1g] of [[G0, G0 + FALTE], [G0 + FALTE, 112.6]]) {
    const s = new THREE.Shape([[-17.5, z0g], [17.5, z0g], [17.5, z1g], [-17.5, z1g]].map(([x, z]) => new THREE.Vector2(x, -z))); if (z0g === G0) s.holes.push(new THREE.Path(Array.from({ length: 28 }, (_, i) => new THREE.Vector2(-0.2 + Math.cos(i * 0.2244) * 2.12, -102.5 + Math.sin(i * 0.2244) * 2.12))));
    const q = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), o = q.getAttribute('position'), w = q.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < o.count; i++) { const d = o.getZ(i) - G0, z = G0 - (d <= FALTE ? d : 2 * FALTE - d); w.setXY(i, (o.getX(i) + LUFT) / (2 * LUFT), 1 - (z + LUFT) / (2 * LUFT)); } teile.push(q);
  }
  const garten = new THREE.Mesh(mergeGeometries(teile), belege(new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -4.1, polygonOffsetUnits: -41 }), { art: 'aussen', stoff: zeit === 'winter' ? 'schnee' : 'gras', trampel: true }));
  garten.position.y = 0.0325; garten.receiveShadow = true; garten.renderOrder = 0.46; m.add(garten); garten.updateMatrix(); garten.matrixAutoUpdate = false;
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
