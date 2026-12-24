// Baukasten für die Spielwelt. Alle festen Teile werden gesammelt und am Ende
// pro Zone zu wenigen großen Netzen verschmolzen: Farben liegen in den
// Eckpunkten, dadurch braucht die ganze Schule nur ein paar Dutzend Zeichenaufrufe.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** matt = Außenlicht · innen = eingebackenes Raumlicht · leucht = Lampen · glas · fenster = Tageslicht durchs Fenster */
export type Art = 'matt' | 'innen' | 'leucht' | 'glas' | 'fenster';

export interface BauOpt {
  kollision?: boolean;
  /** Möbel bremsen die Figur, aber nicht die Kamera. */
  moebel?: boolean;
  schatten?: boolean;
  art?: Art;
  drehung?: number;
  kippX?: number;
  kippZ?: number;
  /** unten etwas dunkler (weiche Kontaktschatten) */
  verlauf?: boolean;
}

// Kollisionsgruppen: 1 = Wände/Boden, 2 = Möbel
export const GRUPPE_WAND = (0x0001 << 16) | 0xffff;
export const GRUPPE_MOEBEL = (0x0002 << 16) | 0xffff;
/** Filter für die Kamera: nur Wände */
export const FILTER_KAMERA = (0xffff << 16) | 0x0001;

const ZELLE = 80;

export class Bauer {
  gruppe = new THREE.Group();
  zone = 'aussen';
  standard: Art = 'matt';
  private stapel = new Map<string, THREE.BufferGeometry[]>();
  private wuerfel = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  readonly material = {
    matt: new THREE.MeshLambertMaterial({ vertexColors: true }),
    innen: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    leucht: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    glas: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
    fenster: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };

  constructor(public szene: THREE.Scene, public physik: RAPIER.World) {
    szene.add(this.gruppe);
  }

  /** Alles innerhalb von f gehört zu dieser Zone und nutzt diese Standardart. */
  in(zone: string, art: Art, f: () => void) {
    const [z, a] = [this.zone, this.standard];
    this.zone = zone; this.standard = art;
    f();
    this.zone = z; this.standard = a;
  }

  /** Quader, Bezugspunkt unten in der Mitte. */
  box(x: number, y: number, z: number, b: number, h: number, t: number, farbe: number, opt: BauOpt = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(opt.kippX ?? 0, opt.drehung ?? 0, opt.kippZ ?? 0, 'YXZ'));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), q, new THREE.Vector3(b, h, t));
    this.form(this.wuerfel, m, farbe, opt);
    if (opt.kollision ?? true) this.kollision(x, y + h / 2, z, b, h, t, q, opt.moebel);
  }

  kollision(x: number, y: number, z: number, b: number, h: number, t: number, q?: THREE.Quaternion, moebel = false) {
    const d = RAPIER.ColliderDesc.cuboid(b / 2, h / 2, t / 2).setTranslation(x, y, z)
      .setCollisionGroups(moebel ? GRUPPE_MOEBEL : GRUPPE_WAND);
    if (q) d.setRotation(q);
    this.physik.createCollider(d);
  }

  zylinder(x: number, y: number, z: number, ro: number, ru: number, h: number, farbe: number, opt: BauOpt & { seiten?: number } = {}) {
    const g = new THREE.CylinderGeometry(ro, ru, h, opt.seiten ?? 10);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(opt.kippX ?? 0, opt.drehung ?? 0, opt.kippZ ?? 0, 'YXZ'));
    this.form(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), q, new THREE.Vector3(1, 1, 1)), farbe, opt);
    if (opt.kollision) {
      this.physik.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, Math.max(ro, ru)).setTranslation(x, y + h / 2, z)
        .setCollisionGroups(opt.moebel === false ? GRUPPE_WAND : GRUPPE_MOEBEL));
    }
  }

  kugel(x: number, y: number, z: number, r: number, farbe: number, opt: BauOpt & { sx?: number; sy?: number; sz?: number; fein?: number } = {}) {
    const g = new THREE.IcosahedronGeometry(r, opt.fein ?? 1);
    this.form(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(opt.sx ?? 1, opt.sy ?? 1, opt.sz ?? 1)), farbe, opt);
  }

  /** Beliebige Geometrie einfärben und einreihen. */
  form(geo: THREE.BufferGeometry, m: THREE.Matrix4, farbe: number, opt: BauOpt = {}) {
    const art = opt.art ?? this.standard;
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const nor = g.getAttribute('normal') as THREE.BufferAttribute;
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const hoehe = bb.max.y - bb.min.y;
    const verlauf = (opt.verlauf ?? hoehe > 0.4) && art !== 'leucht' && art !== 'fenster';
    const c = new THREE.Color(farbe);
    const farben = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let f = 1;
      if (verlauf) f *= 0.86 + 0.14 * Math.min(1, (pos.getY(i) - bb.min.y) / Math.min(hoehe, 2.2));
      if (art === 'innen') {
        const nx = Math.abs(nor.getX(i)), ny = nor.getY(i), nz = nor.getZ(i);
        f *= ny > 0.5 ? 1 : ny < -0.5 ? 0.9 : 0.96 - 0.11 * Math.abs(nz) - 0.03 * nx;
      }
      farben[i * 3] = c.r * f; farben[i * 3 + 1] = c.g * f; farben[i * 3 + 2] = c.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(farben, 3));
    const schatten = (opt.schatten ?? true) && art === 'matt';
    let zone = this.zone;
    if (zone === 'aussen') zone += `:${Math.floor((bb.min.x + bb.max.x) / 2 / ZELLE)}:${Math.floor((bb.min.z + bb.max.z) / 2 / ZELLE)}`;
    const k = `${zone}|${art}|${schatten ? 1 : 0}`;
    let l = this.stapel.get(k);
    if (!l) this.stapel.set(k, (l = []));
    l.push(g);
  }

  /** Verschmilzt alles; danach sind die Netze in Gruppen je Zone abgelegt. */
  fertig(): Map<string, THREE.Group> {
    const zonen = new Map<string, THREE.Group>();
    for (const [k, geos] of this.stapel) {
      const [zone, art, s] = k.split('|');
      const name = zone.split(':')[0];
      let g = zonen.get(name);
      if (!g) { g = new THREE.Group(); g.name = name; zonen.set(name, g); this.gruppe.add(g); }
      const netz = new THREE.Mesh(mergeGeometries(geos), this.material[art as Art]);
      geos.forEach((x) => x.dispose());
      netz.castShadow = s === '1';
      netz.receiveShadow = art === 'matt';
      if (art === 'glas') netz.renderOrder = 2;
      netz.matrixAutoUpdate = false;
      g.add(netz);
    }
    this.stapel.clear();
    return zonen;
  }
}

/** Reproduzierbarer Zufall, damit die Welt bei jedem Laden gleich aussieht. */
export function pseudoZufall(saat: number): () => number {
  let s = saat >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Fläche mit gezeichnetem Inhalt (Schilder, Plakate, Tafeln). */
export function bildflaeche(b: number, h: number, zeichne: (g: CanvasRenderingContext2D, w: number, h: number) => void, px = 256): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(b * px); c.height = Math.round(h * px);
  const max = 1024 / Math.max(c.width, c.height);
  if (max < 1) { c.width = Math.round(c.width * max); c.height = Math.round(c.height * max); }
  zeichne(c.getContext('2d')!, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
}

export const SCHRIFT = '"Bricolage Grotesque Variable", system-ui, sans-serif';

/** Beschriftetes Schild. Erste Zeile groß, weitere kleiner. */
export function schild(zeilen: string[], b: number, h: number, hinter = '#17324a', vorne = '#fdf8ee'): THREE.Mesh {
  return bildflaeche(b, h, (g, w, hh) => {
    g.fillStyle = hinter; g.fillRect(0, 0, w, hh);
    g.fillStyle = vorne; g.textAlign = 'center'; g.textBaseline = 'middle';
    const zh = hh / (zeilen.length + 0.5);
    zeilen.forEach((z, i) => {
      let gr = Math.round(zh * (i === 0 ? 0.72 : 0.5));
      const f = () => { g.font = `${i === 0 ? 700 : 500} ${gr}px ${SCHRIFT}`; };
      f();
      while (g.measureText(z).width > w * 0.9 && gr > 8) { gr -= 2; f(); }
      g.fillText(z, w / 2, zh * (i + 0.76));
    });
  });
}
