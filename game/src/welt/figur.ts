// Figuren: Spieler:in, erfundene Charaktere und Passant:innen aus einem Baukasten.
// Jede Figur ist ein einziges Netz mit Skelett: Schultern, Ellbogen, Hüften, Knie,
// Füße und Lider bewegen sich weich. Vorne ist -z, Körpergröße bei Größe 1: 1,72 m.

import * as THREE from 'three';
import type { FigurWahl } from '../kern/stand';
import { belege, stoffNr, type Stoff } from './stoffe';
import { mitMittelfassung, zeigeFassung } from '../kern/vereinfache';
import { leere } from '../kern/speicher';

export const HAUT = [0xf0c8aa, 0xdba27c, 0xb87b52, 0x8a5636, 0x5c3824, 0xf5d8c4];
export const HAAR = [0x1d1512, 0x46291a, 0x86532a, 0xc99a4c, 0x9a3a22, 0x85898f, 0x345f98, 0xb04a7c];
export const JACKE = [0x34659c, 0xc8532f, 0x34785a, 0xdb9f2c, 0x764a9a, 0xbf4060, 0x2a3440, 0xe6dfd0];
export const HOSE = [0x28324a, 0x4c6484, 0x6a5540, 0x74797f, 0x2f4234];
export const RUCKSACK = [0x2f3640, 0x27857e, 0xb93c30, 0x58498f, 0xd6ae3a, 0xd07428]; // erster Wert ist der Standard: dunkel und unauffällig
export const FRISUREN = ['kurz', 'locken', 'lang', 'dutt', 'zopf', 'tuch', 'undercut', 'glatze'];
/** Kopfbedeckungen und wie viele Kipferl man dafür braucht. */
export const HUETE: [string, number][] = [['keiner', 0], ['haube', 3], ['kappe', 6], ['brille', 9], ['kopfhoerer', 13], ['kochhut', 18], ['zylinder', 24], ['krone', 30]];

const material = belege(new THREE.MeshLambertMaterial({ vertexColors: true }), { art: 'beide' });
const schattenMat = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, v = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  // reines Schwarz: kann den Boden nie aufhellen (nachts lag sonst ein bläulicher Fleck unter der Figur)
  v.addColorStop(0, 'rgba(0,0,0,.6)'); v.addColorStop(0.45, 'rgba(0,0,0,.32)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: bild, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60 });
  // Ohne Nachbearbeitung mischt die Karte in Bildschirmwerten (siehe DUENN in baeume.ts): gleiche Dunkelheit, weniger Deckkraft
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'if(linearToOutputTexel(vec4(.5)).r>.6) diffuseColor.a=1.-pow(1.-diffuseColor.a,.4545);'); }; m.customProgramCacheKey = () => 'bodenfleck'; return m;
})();
const schattenGeo = new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2);

export interface Figur {
  gruppe: THREE.Group;
  koerper: THREE.Group;
  kopf: THREE.Object3D;
  arme: THREE.Object3D[];
  beine: THREE.Object3D[];
  ellbogen: THREE.Object3D[];
  knie: THREE.Object3D[];
  fuesse: THREE.Object3D[];
  huefte: THREE.Object3D;
  brust: THREE.Object3D;
  lider: THREE.Object3D;
  takt: number;
}

export interface FigurOpt {
  haut: number; haar: number; frisur: string; jacke: number; hose: number;
  rucksack?: number; hut?: string; groesse?: number; brille?: boolean; schuhe?: number; schal?: number; kittel?: boolean;
}

export function ausWahl(w: FigurWahl): FigurOpt {
  return { haut: HAUT[w.haut] ?? HAUT[0], haar: HAAR[w.haar] ?? HAAR[0], frisur: w.frisur, jacke: JACKE[w.jacke] ?? JACKE[0], hose: HOSE[w.hose] ?? HOSE[0], rucksack: RUCKSACK[w.rucksack] ?? RUCKSACK[0], hut: w.hut };
}

// ---------- Skelett ----------
const KNOCHEN = ['huefte', 'bauch', 'brust', 'kopf', 'lider', 'armL', 'unterL', 'armR', 'unterR', 'beinL', 'knieL', 'fussL', 'beinR', 'knieR', 'fussR'] as const;
type K = (typeof KNOCHEN)[number];
const nr = (k: K) => KNOCHEN.indexOf(k);
const KOPF_Y = 1.595, AUGE = 0.018, KS = 1.13;
const LAGE: Record<K, [K | null, number, number, number]> = { // Elternknochen und Gelenk in Körperkoordinaten
  huefte: [null, 0, 0.92, 0], bauch: ['huefte', 0, 1.04, 0], brust: ['bauch', 0, 1.2, 0], kopf: ['brust', 0, 1.49, 0.01], lider: ['kopf', 0, KOPF_Y + 0.012 * KS, -0.078 * KS],
  armL: ['brust', -0.185, 1.395, 0], unterL: ['armL', -0.185, 1.13, 0], armR: ['brust', 0.185, 1.395, 0], unterR: ['armR', 0.185, 1.13, 0],
  beinL: ['huefte', -0.088, 0.9, 0], knieL: ['beinL', -0.088, 0.49, 0], fussL: ['knieL', -0.088, 0.09, 0], beinR: ['huefte', 0.088, 0.9, 0], knieR: ['beinR', 0.088, 0.49, 0], fussR: ['knieR', 0.088, 0.09, 0],
};

/** Sammelt Teile mit Farbe, Oberfläche und Knochengewichten zu einem Netz. */
class Leib {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; st: number[] = []; si: number[] = []; sw: number[] = []; ix: number[] = [];
  /** f darf je Punkt eine Farbe liefern, gew je Punkt [Knochen, Knochen, Anteil des zweiten] */
  add(g: THREE.BufferGeometry, f: number | ((x: number, y: number, z: number) => THREE.Color), k: K | ((x: number, y: number, z: number) => [K, K, number]), stoff: Stoff = 'glatt') {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), u = g.getAttribute('uv'), ab = this.pos.length / 3, fest = typeof f === 'number' ? new THREE.Color(f) : null, s = stoffNr(stoff);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], c = fest ?? (f as (x: number, y: number, z: number) => THREE.Color)(x, y, z), w = typeof k === 'string' ? [k, k, 0] as [K, K, number] : k(x, y, z);
      this.pos.push(x, y, z); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.uv.push(u ? u.getX(i) * 1.7 : x, u ? u.getY(i) * 1.7 : y); this.col.push(c.r, c.g, c.b); this.st.push(s); this.si.push(nr(w[0]), nr(w[1]), 0, 0); this.sw.push(1 - w[2], w[2], 0, 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.ix.push(g.index.getX(i) + ab); else for (let i = 0; i < p.count; i++) this.ix.push(i + ab);
    g.dispose();
  }
  /** Knapp gepackt (40 statt 72 Byte je Punkt): Bis die schönen Figuren da sind, stehen davon rund 40 im Haus. Nach dem Hochladen braucht der Rechner nur Lage und Dreiecke (für die Mittelfassung) */
  netz(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3, nor = new Int8Array(n * 4), fs = new Uint16Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127); fs[i * 4 + k] = Math.round(Math.min(1, Math.max(0, this.col[i * 3 + k])) * 65535); }
      fs[i * 4 + 3] = this.st[i]; sw[i * 4 + 1] = Math.round(this.sw[i * 4 + 1] * 255); sw[i * 4] = 255 - sw[i * 4 + 1]; // zusammen immer 255
    }
    const paar = new THREE.InterleavedBuffer(fs, 4), nurOben = { normal: new THREE.BufferAttribute(nor, 4, true), uv: new THREE.Float32BufferAttribute(this.uv, 2), skinIndex: new THREE.Uint8BufferAttribute(this.si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) };
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    for (const [name, a] of Object.entries(nurOben)) { a.onUpload(leere); g.setAttribute(name, a); }
    (paar as unknown as THREE.BufferAttribute).onUpload(leere); g.setAttribute('color', new THREE.InterleavedBufferAttribute(paar, 3, 0, true)); g.setAttribute('stoff', new THREE.InterleavedBufferAttribute(paar, 1, 3)); g.setIndex(this.ix);
    return g;
  }
}

/** Feinheit der Netze: 1 für die Spielfigur, weniger für Figuren im Hintergrund */
let feinheit = 1;
const teil = (n: number, min: number) => Math.max(min, Math.round(n * feinheit));
const ball = (r: number, w: number, h: number, ...rest: number[]) => new THREE.SphereGeometry(r, teil(w, 6), teil(h, 4), ...rest);
const reif = (r: number, d: number, a: number, b: number, bogen?: number) => new THREE.TorusGeometry(r, d, teil(a, 4), teil(b, 8), bogen);

/** Schlauch durch Ringe [x, y, z, rx, rz]; Enden geschlossen */
function schlauch(r: number[][], n = 14, form = 1): THREE.BufferGeometry {
  n = teil(n, 7);
  const pos: number[] = [], uv: number[] = [], ix: number[] = [];
  r.forEach(([x, y, z, rx, rz], i) => { for (let k = 0; k <= n; k++) { const w = (k / n) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), q = (v: number) => Math.sign(v) * Math.abs(v) ** form; pos.push(x + q(c) * rx, y, z + q(s) * rz); uv.push((k / n) * rx * 6, y); if (i && k < n) { const a = i * (n + 1) + k, b = a - n - 1; ix.push(b, a, b + 1, a, a + 1, b + 1); } } });
  const oben = r[0][1] > r[r.length - 1][1]; if (oben) for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
  for (const [i, auf] of [[0, !oben], [r.length - 1, oben]] as [number, boolean][]) { const m = pos.length / 3; pos.push(r[i][0], r[i][1], r[i][2]); uv.push(0, 0); for (let k = 0; k < n; k++) { const a = i * (n + 1) + k; if (auf) ix.push(m, a, a + 1); else ix.push(m, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  // Naht: erste und letzte Spalte teilen sich die Normale
  const N = g.getAttribute('normal'); for (let i = 0; i < r.length; i++) { const a = i * (n + 1), b = a + n, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
/** Röhre entlang einer Kurve (Riemen, Bänder) */
const riemen = (p: number[][], r: number, flach = 1) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([x, y, z]) => new THREE.Vector3(x, y, z))), teil(14, 6), r, teil(7, 4)).scale(1, 1, flach);
const kugel = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, s = 14) => ball(r, s, Math.round(s * 0.7)).scale(sx, sy, sz).translate(x, y, z);
const G = (x: number, m: number, s: number) => Math.exp(-(((x - m) / s) ** 2));

// ---------- Kopf ----------
/** Punkt der Kopfform in Richtung d (Mitte des Kopfes = Ursprung) */
function kopfPunkt(d: THREE.Vector3, haar = 0): THREE.Vector3 {
  let { x, y, z } = d;
  const unten = Math.max(0, -y), vorn = Math.max(0, -z);
  let rx = 0.081, ry = 0.112, rz = 0.096;
  rx *= 1 - 0.30 * unten ** 1.8; rz *= 1 - 0.10 * unten * Math.max(0, z);
  const p = new THREE.Vector3(x * rx, y * ry, z * rz);
  if (!haar) {
    p.z += 0.007 * vorn ** 3 * (1 - unten * 0.4); // Gesicht etwas flacher
    p.z -= vorn * (0.021 * G(x, 0, 0.13) * G(y, -0.13, 0.17) + 0.007 * G(x, 0, 0.1) * G(y, 0.05, 0.2)); // Nase
    p.z += vorn * 0.007 * (G(x, 0.4, 0.17) + G(x, -0.4, 0.17)) * G(y, 0.1, 0.13); // Augenhöhlen
    p.z -= vorn * 0.005 * G(x, 0, 0.3) * G(y, -0.86, 0.16); // Kinn
    p.z -= vorn * 0.0045 * G(x, 0, 0.24) * G(y, -0.46, 0.09); // Lippen
    p.x += Math.sign(x) * 0.003 * G(Math.abs(x), 0.75, 0.25) * G(y, -0.2, 0.3); // Wangen
  }
  return p.multiplyScalar(1 + haar);
}
const amKopf = (p: THREE.Vector3) => p.multiplyScalar(KS).add(new THREE.Vector3(0, KOPF_Y, 0));

function kopf(l: Leib, o: FigurOpt) {
  const haut = new THREE.Color(o.haut), rot = haut.clone().lerp(new THREE.Color(0xc9483a), 0.3), lippe = haut.clone().lerp(new THREE.Color(0xa8383a), 0.5);
  const g = ball(1, 48, 36), p = g.getAttribute('position'), f: THREE.Color[] = [], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const vorn = Math.max(0, -v.z), c = haut.clone();
    c.lerp(rot, vorn * 0.34 * (G(Math.abs(v.x), 0.52, 0.18) * G(v.y, -0.2, 0.16) + G(v.x, 0, 0.12) * G(v.y, -0.2, 0.1))); 
    c.multiplyScalar(1 - 0.16 * Math.max(0, -v.y - 0.55) - 0.10 * vorn * G(Math.abs(v.x), 0.4, 0.15) * G(v.y, 0.12, 0.1)); f.push(c);
    const q = amKopf(kopfPunkt(v)); p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals(); let i = 0; l.add(g, () => f[i++], 'kopf');
  l.add(schlauch([[0, 1.40, 0.012, 0.062, 0.06], [0, 1.46, 0.012, 0.051, 0.053], [0, 1.53, 0.012, 0.05, 0.056]], 14), () => haut.clone().multiplyScalar(0.86), (_x, y) => ['brust', 'kopf', THREE.MathUtils.clamp((y - 1.43) / 0.09, 0, 1)]);
  const mund = (k: number, y: number, tief: number) => [-1, -0.55, 0, 0.55, 1].map((t) => { const d = new THREE.Vector3(t * 0.022 / 0.081, 0, 0); d.y = -0.47 + y + k * t * t; d.z = -Math.sqrt(Math.max(0, 1 - d.x * d.x - d.y * d.y)); const p = kopfPunkt(d.normalize()); p.z -= tief * (1 - t * t * 0.8); return amKopf(p).toArray(); });
  l.add(riemen(mund(0.05, 0.028, 0.0008), 0.0036), lippe.clone().multiplyScalar(0.92).getHex(), 'kopf'); l.add(riemen(mund(0.075, -0.032, 0.0012), 0.0044), lippe.getHex(), 'kopf'); l.add(riemen(mund(0.06, 0.0, 0.0022), 0.0014), lippe.clone().multiplyScalar(0.42).getHex(), 'kopf');
  const dunkel = o.frisur === 'tuch' ? 0x2a1d18 : new THREE.Color(o.haar).multiplyScalar(0.62).getHex();
  for (const s of [-1, 1]) {
    const m = amKopf(new THREE.Vector3(s * 0.0305, 0.012, -0.0765)), E = AUGE;
    l.add(ball(E, 16, 12).translate(m.x, m.y, m.z), 0xf4f0ea, 'kopf');
    const blick = (r: number, tiefe: number, farbe: number) => l.add(ball(E * tiefe, 16, 5, 0, Math.PI * 2, 0, r).rotateX(-Math.PI / 2).rotateY(-s * 0.06).translate(m.x, m.y, m.z), farbe, 'kopf');
    blick(0.62, 1.02, o.haut === HAUT[0] || o.haut === HAUT[5] ? 0x4a7a92 : 0x4f3220); blick(0.32, 1.035, 0x08080a);
    l.add(kugel(0.0026, m.x + 0.005, m.y + 0.006, m.z - E * 1.03, 1, 1, 0.5, 6), 0xffffff, 'kopf');
    // Lider: oberes klappt beim Blinzeln herunter
    l.add(ball(E * 1.13, 16, 8, 0, Math.PI * 2, 0, 1.12).rotateX(0.16).translate(m.x, m.y, m.z), haut.clone().multiplyScalar(0.9).getHex(), 'lider');
    l.add(reif(E * 1.13, 0.0014, 5, 18, Math.PI * 0.92).rotateX(-Math.PI / 2).rotateY(0).rotateZ(Math.PI).rotateY(0).rotateX(0.42).translate(m.x, m.y + 0.0035, m.z), 0x1a1210, 'lider');
    l.add(ball(E * 1.09, 14, 6, 0, Math.PI * 2, 2.2, 0.95).rotateX(0.1).translate(m.x, m.y, m.z), haut.clone().multiplyScalar(0.94).getHex(), 'kopf');
    // Braue und Ohr
    const br = [[0.013, 0.040], [0.026, 0.0455], [0.042, 0.044], [0.053, 0.037]].map(([x, y]) => amKopf(new THREE.Vector3(s * x, y, -0.0985 + x * x * 7.5)).toArray()); l.add(riemen(br, 0.0032), dunkel, 'kopf');
    if (o.frisur !== 'tuch') { const e = amKopf(new THREE.Vector3(s * 0.083, -0.004, 0.008)); l.add(kugel(0.024, 0, 0, 0, 0.36, 1.25, 0.8, 12).rotateY(s * 0.35).translate(e.x, e.y, e.z), haut.clone().multiplyScalar(0.95).getHex(), 'kopf'); l.add(reif(0.019, 0.0045, 6, 14, 4.6).rotateZ(-0.9).rotateY(Math.PI / 2 + s * 0.35).scale(1, 1.25, 1).translate(e.x + s * 0.004, e.y, e.z), rot.clone().lerp(haut, 0.6).getHex(), 'kopf'); }
  }
}

// ---------- Haare ----------
/** Haarkappe: Winkel des Haaransatzes vorne, seitlich, hinten; Fülle; Länge der Strähnen darunter */
function kappe(l: Leib, farbe: number, vorn: number, seite: number, hinten: number, dick: number, lang = 0, welle = 0.0035, ab = 0) {
  const n = teil(72, 26), m = teil(16, 7), ex = lang ? teil(9, 5) : 0, pos: number[] = [], ix: number[] = [], c = new THREE.Color(farbe), f: THREE.Color[] = [], h = (k: number) => { const s = Math.sin((k % n) * 91.7) * 43758.5; return s - Math.floor(s); };
  for (let i = 0; i <= m + ex; i++) for (let k = 0; k <= n; k++) {
    const w = (k / n) * Math.PI * 2, vz = -Math.cos(w), vx = Math.sin(w), t = Math.min(1, i / m); // w = 0 vorne
    const a = Math.max(0, -vz), b = Math.max(0, vz), q = 1 - a - b > 0 ? 1 - a ** 1.4 - b ** 1.4 : 0, rand = vorn * a ** 1.4 + hinten * b ** 1.4 + seite * Math.max(0, q), th = ab + (rand - ab) * t;
    const d = new THREE.Vector3(Math.sin(th) * vx, Math.cos(th), Math.sin(th) * vz), str = Math.sin(w * 23 + h(k) * 2) * 0.5 + h(k) - 0.5;
    const p = kopfPunkt(d, dick * (0.35 + 0.65 * Math.sin(Math.min(1, (1 - t) * 1.6 + 0.12) * 1.57)) + (welle / 0.09) * str * (0.3 + t * 0.7));
    if (i > m) { const e = (i - m) / ex, frei = THREE.MathUtils.smoothstep(vz, -0.35, 0.15); p.y -= lang * e * frei; p.z += frei * 0.012 * Math.sin(e * 3); p.x *= 1 + 0.1 * Math.sin(e * 2.6) * frei; p.multiplyScalar(1 - 0.02 * e); if (e > 0.9) { p.x *= 0.97; } }
    const r = amKopf(p); pos.push(r.x, r.y, r.z); f.push(c.clone().multiplyScalar(0.78 + 0.34 * h(k * 3 + 1) + 0.16 * (1 - t) + 0.12 * str));
    if (i && k < n) { const x = i * (n + 1) + k, y = x - n - 1; ix.push(y, y + 1, x, x, y + 1, x + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.getAttribute('normal'); for (let i = 0; i <= m + ex; i++) { const a = i * (n + 1), b = a + n, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  // Innenseite mitzeichnen, damit lange Strähnen von vorne nicht verschwinden
  if (lang) { const innen = ix.slice(m * n * 6), z: number[] = []; for (let i = 0; i < innen.length; i += 3) z.push(innen[i], innen[i + 2], innen[i + 1]); g.setIndex([...ix, ...z]); }
  let i = 0; l.add(g, () => f[i++], lang ? (_x, y) => ['kopf', 'brust', THREE.MathUtils.clamp((KOPF_Y - 0.12 - y) / 0.16, 0, 0.75)] : 'kopf');
}

function haare(l: Leib, o: FigurOpt) {
  const h = o.haar, P = (x: number, y: number, z: number) => amKopf(new THREE.Vector3(x, y, z)), c = new THREE.Color(h), hell = c.clone().multiplyScalar(1.15).getHex(), tief = c.clone().multiplyScalar(0.8).getHex();
  switch (o.frisur) {
    case 'glatze': l.add(kugel(0.001, 0, KOPF_Y, 0, 1, 1, 1, 4), h, 'kopf'); { for (const s of [-1, 1]) { const e = P(s * 0.078, 0.012, 0.03); l.add(kugel(0.03, e.x, e.y, e.z, 0.5, 0.75, 1.2, 10), h, 'kopf'); } const e = P(0, -0.012, 0.088); l.add(kugel(0.05, e.x, e.y, e.z, 1.5, 0.55, 0.4, 12), h, 'kopf'); } break;
    case 'locken': {
      kappe(l, h, 0.95, 1.55, 2.15, 0.2, 0, 0.004);
      const zahl = teil(130, 60), dick = Math.sqrt(130 / zahl); for (let i = 0; i < zahl; i++) { const y = 1 - (i / zahl) * 1.35, w = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.cos(w) * q, y, Math.sin(w) * q); if (d.z < -0.25 && d.y < 0.62) continue; if (Math.abs(d.x) > 0.75 && d.z < 0.1 && d.y < 0.05) continue; const p = amKopf(kopfPunkt(d, 0.3 + 0.12 * Math.sin(i * 7.3))); l.add(kugel((0.021 + 0.007 * Math.sin(i * 3.1)) * dick, p.x, p.y, p.z, 1, 1, 1, 7), i % 3 ? h : i % 2 ? hell : tief, 'kopf'); }
      break;
    }
    case 'lang': kappe(l, h, 0.88, 1.75, 2.2, 0.15, 0.2, 0.0045); break;
    case 'dutt': { kappe(l, h, 0.82, 1.5, 2.2, 0.1, 0, 0.0028); const p = P(0, 0.108, 0.062); l.add(kugel(0.043, p.x, p.y, p.z, 1.1, 0.95, 1.1, 16), h, 'kopf'); for (let i = 0; i < 3; i++) l.add(reif(0.036 - i * 0.008, 0.012, 7, 20).rotateX(1.1).rotateZ(i).translate(p.x, p.y + i * 0.011, p.z + i * 0.004), i % 2 ? hell : tief, 'kopf'); break; }
    case 'zopf': { kappe(l, h, 0.84, 1.52, 2.15, 0.1, 0, 0.0028); const p = P(0, 0.05, 0.105); l.add(reif(0.018, 0.009, 7, 14).rotateX(0.5).translate(p.x, p.y, p.z), 0xc9483a, 'kopf'); const r: number[][] = []; for (let i = 0; i <= 12; i++) { const t = i / 12; r.push([p.x, p.y + 0.012 - t * 0.26, p.z + 0.012 + Math.sin(t * 2.6) * 0.045, 0.014 + Math.sin(Math.min(1, t * 1.25) * 3) * 0.02, 0.014 + Math.sin(Math.min(1, t * 1.25) * 3) * 0.018]); } l.add(schlauch(r, 12), (x, y) => c.clone().multiplyScalar(0.9 + 0.22 * Math.sin(x * 600 + y * 40)), (_x, y) => ['kopf', 'brust', THREE.MathUtils.clamp((p.y - 0.05 - y) / 0.3, 0, 0.6)]); break; }
    case 'tuch': { // Tuch umschließt das Gesicht, fällt weich auf die Schultern
      const n = teil(48, 24), m = teil(14, 8), pos: number[] = [], ix: number[] = [], falte: number[] = [];
      for (let i = 0; i <= m; i++) for (let k = 0; k <= n; k++) { const w = (k / n) * Math.PI * 2, t = i / m, a = 0.86 + (Math.PI - 0.86) * t, d = new THREE.Vector3(Math.sin(a) * Math.cos(w) * (0.92 + 0.08 * t), Math.sin(a) * Math.sin(w) * 1.02 + 0.02, -Math.cos(a)).normalize(), F = Math.sin(w * 7 + t * 5) * 0.012 * t; const p = amKopf(kopfPunkt(d, 0.1 + 0.09 * Math.sin(Math.min(1, t * 2.2) * 1.57) + F)); pos.push(p.x, p.y, p.z); falte.push(0.92 + F * 8); if (i && k < n) { const x = i * (n + 1) + k, y = x - n - 1; ix.push(y, y + 1, x, x, y + 1, x + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([...ix, ...ix.slice(0, n * 6).reduce<number[]>((q, _v, i, A) => (i % 3 ? q : (q.push(A[i], A[i + 2], A[i + 1]), q)), [])]); g.computeVertexNormals(); let i = 0; l.add(g, () => c.clone().multiplyScalar(falte[i++]), 'kopf', 'gewebe');
      l.add(schlauch([[0, 1.545, 0.0, 0.075, 0.086], [0, 1.50, 0.0, 0.092, 0.094], [0, 1.455, 0.0, 0.125, 0.112], [0, 1.40, 0.0, 0.172, 0.128], [0, 1.345, 0.0, 0.19, 0.138], [0, 1.31, 0.0, 0.18, 0.13]], 30), (x, y, z) => c.clone().multiplyScalar(0.9 + 0.13 * Math.sin(Math.atan2(z, x) * 5 + y * 60)), (_x, y) => ['kopf', 'brust', THREE.MathUtils.clamp((1.54 - y) / 0.09, 0, 1)], 'gewebe'); break;
    }
    case 'undercut': { kappe(l, new THREE.Color(h).multiplyScalar(0.72).getHex(), 0.9, 1.45, 2.05, 0.035, 0, 0.0008); kappe(l, h, 0.86, 0.72, 0.95, 0.24, 0, 0.007); const p = P(0.012, 0.098, -0.078); l.add(kugel(0.036, p.x, p.y, p.z, 1.55, 0.72, 0.95, 14), hell, 'kopf'); break; }
    default: { kappe(l, h, 0.86, 1.42, 2.1, 0.14, 0, 0.005); for (let i = 0; i < 9; i++) { const p = P(-0.05 + i * 0.0125, 0.082 + Math.sin(i * 1.9) * 0.004, -0.079 + Math.abs(i - 4) * 0.0025); l.add(kugel(0.016, 0, 0, 0, 0.75, 1.5, 0.7, 9).rotateZ(0.5 - i * 0.05).translate(p.x, p.y, p.z), i % 2 ? h : hell, 'kopf'); } }
  }
}

function hut(l: Leib, art: string | undefined) {
  // Maße der Hüte beziehen sich auf einen Kopf mit Radius 0,24
  const M = 0.535, H = (g: THREE.BufferGeometry, f: number, stoff: Stoff = 'glatt') => l.add(g.scale(M * 0.99, M, M * 1.06).translate(0, KOPF_Y + 0.012, 0.004), f, 'kopf', stoff);
  const k = (r: number, w: number, d: number, x: number, y: number, z: number) => ball(r, 28, 14, 0, Math.PI * 2, 0, w).rotateX(d).translate(x, y, z), q = (b: number, h: number, t: number, x: number, y: number, z: number) => new THREE.BoxGeometry(b, h, t).translate(x, y, z);
  switch (art) {
    case 'haube': H(k(0.285, 1.42, 0.2, 0, 0.03, 0.01), 0xb93a30, 'gewebe'); H(reif(0.265, 0.045, 10, 30).rotateX(Math.PI / 2 + 0.2).translate(0, 0.07, 0), 0xeee4d2, 'gewebe'); for (let i = 0; i < 18; i++) H(kugel(0.036, Math.cos(i * 2.4) * 0.05 * Math.sin(i), 0.35 + 0.05 * Math.cos(i * 1.3), 0.06 + Math.sin(i * 2.4) * 0.05 * Math.sin(i), 1, 1, 1, 7), 0xf2ead8); break;
    case 'kappe': H(k(0.283, 1.4, 0.1, 0, 0.04, 0), 0x2f62a0, 'gewebe'); H(new THREE.CylinderGeometry(0.21, 0.21, 0.022, 28, 1, false, Math.PI / 2, Math.PI).scale(1, 1, 1.15).rotateX(0.12).translate(0, 0.085, -0.2), 0x244c80, 'gewebe'); H(kugel(0.02, 0, 0.325, -0.02), 0x244c80); break;
    case 'brille': for (const s of [-1, 1]) { H(reif(0.062, 0.0085, 8, 26).scale(1.08, 0.92, 1).translate(s * 0.066, 0.005, -0.215), 0x17212b); H(q(0.008, 0.012, 0.2, s * 0.148, 0.02, -0.115), 0x17212b); H(q(0.03, 0.012, 0.012, s * 0.138, 0.02, -0.21), 0x17212b); } H(q(0.03, 0.01, 0.012, 0, 0.018, -0.225), 0x17212b); break;
    case 'kopfhoerer': H(reif(0.272, 0.021, 10, 34, Math.PI).translate(0, 0.0, 0.02), 0x26303c); for (const s of [-1, 1]) { H(new THREE.CylinderGeometry(0.078, 0.082, 0.07, 22).rotateZ(Math.PI / 2).translate(s * 0.235, -0.01, 0.02), 0xc8532f); H(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 18).rotateZ(Math.PI / 2).translate(s * 0.242, -0.01, 0.02), 0x26303c); } break;
    case 'kochhut': H(new THREE.CylinderGeometry(0.262, 0.252, 0.18, 30).translate(0, 0.23, 0.02), 0xf6f4ee, 'gewebe'); for (let i = 0; i < 9; i++) H(kugel(0.14, Math.cos(i * 0.698) * 0.17, 0.4, 0.02 + Math.sin(i * 0.698) * 0.17, 1, 0.85, 1, 12), 0xf8f6f0, 'gewebe'); H(kugel(0.22, 0, 0.42, 0.02, 1, 0.6, 1, 16), 0xf8f6f0, 'gewebe'); break;
    case 'zylinder': H(new THREE.CylinderGeometry(0.4, 0.4, 0.022, 40).translate(0, 0.165, 0.02), 0x15171b); H(new THREE.CylinderGeometry(0.262, 0.248, 0.38, 36).translate(0, 0.35, 0.02), 0x15171b); H(new THREE.CylinderGeometry(0.256, 0.253, 0.07, 36).translate(0, 0.215, 0.02), 0xa52e38); break;
    case 'krone': H(new THREE.CylinderGeometry(0.262, 0.25, 0.1, 36, 1, true).translate(0, 0.21, 0.02), 0xdca528, 'metall'); H(new THREE.CylinderGeometry(0.25, 0.262, 0.1, 36, 1, true).scale(-0.97, 1, 0.97).translate(0, 0.21, 0.02), 0xb98a1c, 'metall'); for (let i = 0; i < 9; i++) { const w = (i / 9) * Math.PI * 2, x = Math.sin(w) * 0.245, z = 0.02 + Math.cos(w) * 0.245; H(new THREE.ConeGeometry(0.05, 0.14, 4).rotateY(w).translate(x, 0.32, z), 0xdca528, 'metall'); H(kugel(0.02, x, 0.4, z, 1, 1, 1, 8), i % 3 ? 0xc9382f : 0x2f62a0); } break;
  }
}

// ---------- Körper ----------
function rumpf(l: Leib, o: FigurOpt) {
  const J = new THREE.Color(o.kittel ? 0xf4f2ea : o.jacke), D = J.clone().multiplyScalar(0.8), B = 'gewebe' as Stoff, geb = (y: number): [K, K, number] => (y < 1.06 ? ['huefte', 'bauch', THREE.MathUtils.clamp((y - 0.92) / 0.14, 0, 1)] : ['bauch', 'brust', THREE.MathUtils.clamp((y - 1.08) / 0.18, 0, 1)]);
  const faltig = (x: number, y: number, z: number, c: THREE.Color) => c.clone().multiplyScalar(0.96 + 0.05 * Math.sin(y * 90 + x * 25) * Math.sin(x * 40 + z * 30));
  // Rumpf: Kapuzenpulli mit Bund
  l.add(schlauch([[0, 0.865, 0, 0.142, 0.098], [0, 0.868, 0, 0.162, 0.116], [0, 0.905, 0, 0.164, 0.118], [0, 0.915, 0, 0.175, 0.127], [0, 0.97, 0, 0.172, 0.123], [0, 1.05, 0, 0.163, 0.114], [0, 1.14, 0, 0.168, 0.114], [0, 1.24, -0.002, 0.181, 0.12], [0, 1.32, -0.002, 0.187, 0.119], [0, 1.375, 0.002, 0.178, 0.107], [0, 1.415, 0.006, 0.145, 0.092], [0, 1.445, 0.01, 0.1, 0.078], [0, 1.462, 0.012, 0.072, 0.069], [0, 1.455, 0.012, 0.055, 0.056]], 30, 0.9), (x, y, z) => (y < 0.908 ? D.clone().multiplyScalar(0.93 + 0.12 * Math.sign(Math.sin(Math.atan2(z, x) * 40))) : faltig(x, y, z, J)), (_x, y) => geb(y), B);
  if (o.kittel) { // offener Laborkittel über dem Pulli
    l.add(schlauch([[0, 0.60, 0, 0.19, 0.142], [0, 0.61, 0, 0.215, 0.165], [0, 0.75, 0, 0.202, 0.152], [0, 0.9, 0, 0.184, 0.136], [0, 0.95, 0, 0.178, 0.13]], 28), (x, y, z) => faltig(x, y, z, J), 'huefte', B);
    l.add(new THREE.BoxGeometry(0.055, 0.5, 0.012, 1, 8, 1).translate(0, 1.18, -0.121), o.jacke, (_x, y) => geb(y), B); for (const s of [-1, 1]) l.add(new THREE.BoxGeometry(0.05, 0.2, 0.012).rotateZ(s * 0.2).translate(s * 0.05, 1.33, -0.122), D.getHex(), 'brust', B);
    l.add(new THREE.BoxGeometry(0.07, 0.075, 0.008).translate(0.09, 1.25, -0.122), D.getHex(), 'brust', B); l.add(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 6).translate(0.1, 1.285, -0.128), 0x2f62a0, 'brust');
  } else {
    l.add(ball(1, 22, 12).scale(0.112, 0.066, 0.02).translate(0, 1.0, -0.112), D.clone().lerp(J, 0.55).getHex(), (_x, y) => geb(y), B);
    // Kapuze im Nacken, Bänder
    l.add(reif(0.083, 0.032, 10, 26, Math.PI * 1.35).rotateZ(-Math.PI * 0.175).rotateX(-Math.PI / 2 - 0.35).scale(1.05, 0.85, 1).translate(0, 1.45, 0.022), D.clone().lerp(J, 0.6).getHex(), 'brust', B); l.add(kugel(0.075, 0, 1.4, 0.098, 1.15, 0.95, 0.5, 16), D.clone().lerp(J, 0.7).getHex(), 'brust', B);
    for (const s of [-1, 1]) l.add(riemen([[s * 0.032, 1.43, -0.072], [s * 0.036, 1.38, -0.105], [s * 0.034, 1.3, -0.122]], 0.0034), 0xeee9dc, 'brust');
  }
  // Arme
  for (const s of [-1, 1]) {
    const x = s * 0.185, A: K = s < 0 ? 'armL' : 'armR', U: K = s < 0 ? 'unterL' : 'unterR';
    const gew = (_x: number, y: number): [K, K, number] => (y > 1.3 ? [A, 'brust', THREE.MathUtils.clamp((y - 1.345) / 0.1, 0, 0.85)] : [A, U, THREE.MathUtils.clamp((1.175 - y) / 0.09, 0, 1)]);
    l.add(schlauch([[x * 0.86, 1.44, 0.002, 0.022, 0.03], [x * 0.92, 1.43, 0.002, 0.046, 0.052], [x * 0.96, 1.4, 0.0, 0.057, 0.06], [x * 1.0, 1.35, 0, 0.057, 0.061], [x * 1.03, 1.27, 0, 0.053, 0.057], [x * 1.05, 1.19, 0, 0.053, 0.056], [x * 1.04, 1.13, 0, 0.052, 0.054], [x * 1.04, 1.07, 0, 0.051, 0.052], [x * 1.04, 0.97, -0.004, 0.044, 0.046], [x * 1.04, 0.925, -0.004, 0.046, 0.048], [x * 1.04, 0.915, -0.004, 0.035, 0.037], [x * 1.04, 0.87, -0.004, 0.034, 0.036], [x * 1.04, 0.868, -0.004, 0.02, 0.022]], 16), (a, y, z) => (y < 0.918 ? D : faltig(a, y, z, J)), gew, B);
    // Hand mit Fingern
    const hx = x * 1.04, haut = new THREE.Color(o.haut), hf = haut.clone().multiplyScalar(0.97).getHex();
    l.add(kugel(0.032, hx, 0.836, -0.006, 0.52, 1.3, 1.08, 14), hf, U); for (let i = 0; i < 4; i++) { const z = -0.032 + i * 0.0165, L = [0.052, 0.06, 0.056, 0.044][i]; l.add(new THREE.CapsuleGeometry(0.0076, L * 0.55, 4, 8).rotateZ(s * -0.1).translate(hx - s * 0.002, 0.8 - L * 0.32, z), hf, U); l.add(new THREE.CapsuleGeometry(0.007, L * 0.42, 4, 8).rotateZ(s * -0.5).translate(hx - s * 0.011, 0.8 - L * 0.93, z), hf, U); } l.add(new THREE.CapsuleGeometry(0.0088, 0.032, 4, 8).rotateX(-0.55).rotateZ(s * -0.25).translate(hx - s * 0.006, 0.826, -0.041), hf, U);
  }
  // Hose
  const H = new THREE.Color(o.hose), Hf = (x: number, y: number, z: number) => H.clone().multiplyScalar(0.94 + 0.1 * G(y, 0.62, 0.16) * Math.max(0, -Math.sign(z)) + 0.06 * Math.sin(y * 120 + x * 30) * G(y, 0.12, 0.09));
  l.add(schlauch([[0, 0.79, 0.002, 0.05, 0.06], [0, 0.8, 0.002, 0.105, 0.09], [0, 0.84, 0.002, 0.148, 0.106], [0, 0.9, 0.002, 0.155, 0.11]], 24, 0.92), Hf, 'huefte', B);
  for (const s of [-1, 1]) {
    const x = s * 0.088, T: K = s < 0 ? 'beinL' : 'beinR', N: K = s < 0 ? 'knieL' : 'knieR', F: K = s < 0 ? 'fussL' : 'fussR';
    l.add(schlauch([[x * 0.86, 0.915, 0.002, 0.06, 0.085], [x * 0.9, 0.88, 0.002, 0.084, 0.104], [x * 0.95, 0.8, 0.002, 0.086, 0.1], [x, 0.7, 0, 0.077, 0.088], [x, 0.6, -0.002, 0.068, 0.076], [x, 0.53, -0.003, 0.063, 0.069], [x, 0.49, -0.003, 0.061, 0.067], [x, 0.44, 0, 0.059, 0.066], [x, 0.36, 0.005, 0.058, 0.067], [x, 0.24, 0.005, 0.052, 0.058], [x, 0.14, 0.003, 0.053, 0.06], [x, 0.088, 0.002, 0.056, 0.066], [x, 0.085, 0.002, 0.03, 0.035]], 18), Hf, (_x, y) => (y > 0.7 ? [T, 'huefte', THREE.MathUtils.clamp((y - 0.8) / 0.12, 0, 0.7)] : [T, N, THREE.MathUtils.clamp((0.545 - y) / 0.11, 0, 1)]), B);
    // Turnschuh: helle Sohle, Oberteil, Streifen, Schuhbänder
    const sf = o.schuhe ?? [0xf0ede6, 0x2a2f38, 0xc8c2b4, 0xe4e0d6][Math.abs(o.hose + o.jacke) % 4], sohle = new THREE.Shape(); sohle.moveTo(-0.034, 0.075); sohle.quadraticCurveTo(0, 0.098, 0.034, 0.075); sohle.bezierCurveTo(0.044, 0.02, 0.03, -0.04, 0.046, -0.1); sohle.bezierCurveTo(0.05, -0.165, 0.02, -0.19, -0.006, -0.188); sohle.bezierCurveTo(-0.044, -0.18, -0.05, -0.12, -0.044, -0.08); sohle.bezierCurveTo(-0.034, -0.02, -0.042, 0.03, -0.034, 0.075);
    l.add(new THREE.ExtrudeGeometry(sohle, { depth: 0.02, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 }).rotateX(Math.PI / 2).scale(s, 1, 1).translate(x, 0.026, 0), 0xe9e6de, F);
    const u = ball(1, 22, 14), p = u.getAttribute('position'); for (let i = 0; i < p.count; i++) { let [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)]; const t = (c + 1) / 2; b = b < 0 ? b * 0.3 : b; p.setXYZ(i, x + a * (0.041 + 0.005 * (1 - t)) * (1 - 0.15 * t), 0.034 + Math.max(-0.01, b * (0.036 + 0.056 * THREE.MathUtils.smoothstep(t, 0.3, 0.85))), -0.05 + c * 0.134); } u.computeVertexNormals(); l.add(u, sf, F, B);
    for (let i = 0; i < 4; i++) l.add(new THREE.CapsuleGeometry(0.0032, 0.036, 3, 6).rotateZ(Math.PI / 2).translate(x, 0.087 + i * 0.0085, -0.082 + i * 0.019), sf === 0x2a2f38 ? 0xf4f2ec : 0xffffff, F); for (const e of [-1, 1]) l.add(new THREE.BoxGeometry(0.003, 0.02, 0.055).rotateX(0.5).translate(x + e * 0.0405, 0.058, -0.03), o.jacke, F);
  }
}

function beiwerk(l: Leib, o: FigurOpt) {
  if (o.schal !== undefined) { const c = new THREE.Color(o.schal), s = (x: number, y: number, z: number) => c.clone().multiplyScalar(0.9 + 0.14 * Math.sin(Math.atan2(z, x) * 9 + y * 160)); l.add(reif(0.088, 0.036, 12, 28).rotateX(Math.PI / 2 + 0.1).translate(0, 1.465, 0.004), s, 'brust', 'gewebe'); l.add(new THREE.BoxGeometry(0.075, 0.27, 0.026, 2, 6, 1).rotateZ(0.06).translate(0.055, 1.31, -0.128), s, 'brust', 'gewebe'); }
  if (o.rucksack !== undefined) {
    const c = new THREE.Color(o.rucksack), d = c.clone().multiplyScalar(0.72).getHex(), B = 'gewebe' as Stoff, k: K = 'brust';
    l.add(schlauch([[0, 1.005, 0.19, 0.09, 0.045], [0, 1.01, 0.19, 0.128, 0.068], [0, 1.08, 0.196, 0.14, 0.082], [0, 1.2, 0.196, 0.138, 0.082], [0, 1.31, 0.186, 0.124, 0.07], [0, 1.37, 0.172, 0.085, 0.048], [0, 1.385, 0.165, 0.03, 0.02]], 26, 0.62), (x, y, z) => c.clone().multiplyScalar(0.95 + 0.05 * Math.sin(y * 60 + x * 40 + z * 20)), k, B);
    l.add(schlauch([[0, 1.035, 0.27, 0.07, 0.018], [0, 1.045, 0.27, 0.098, 0.034], [0, 1.13, 0.272, 0.1, 0.036], [0, 1.18, 0.268, 0.085, 0.02]], 20, 0.6), d, k, B); l.add(riemen([[-0.085, 1.185, 0.292], [0, 1.195, 0.305], [0.085, 1.185, 0.292]], 0.0045), 0x23262b, k); l.add(reif(0.026, 0.007, 7, 14, Math.PI).translate(0, 1.383, 0.165), d, k);
    for (const s of [-1, 1]) l.add(riemen([[s * 0.085, 1.355, 0.14], [s * 0.1, 1.452, 0.05], [s * 0.108, 1.44, -0.045], [s * 0.112, 1.34, -0.118], [s * 0.128, 1.2, -0.115], [s * 0.168, 1.1, -0.02], [s * 0.12, 1.06, 0.14]], 0.0165, 1), d, (_x, y) => ['brust', 'bauch', THREE.MathUtils.clamp((1.22 - y) / 0.2, 0, 0.6)], B);
  }
}

/** Auf der niedrigen Stufe bleiben diese Figuren stehen. Zwölf Leute im Atrium hatten zusammen mehr Dreiecke als das Atrium, auch in 38 m Entfernung.
 *  Ab hier zeigt jede eine gröbere Fassung. Gerechnet wird sie erst, wenn eine Figur wirklich so weit weg im Bild war, eine nach der anderen. */
const KURZ_AB = 7, kuerzen = new Set<THREE.SkinnedMesh>(), ort = new THREE.Vector3();
export function kuerzeNaechste() {
  const [n] = kuerzen; if (!n) return; kuerzen.delete(n); n.geometry.userData.kurz = true; if (n.parent) mitMittelfassung(n.geometry, 0.25, 0.01);
}

export function baueFigur(o: FigurOpt, fein = 1): Figur {
  feinheit = fein;
  const gruppe = new THREE.Group(), koerper = new THREE.Group(), l = new Leib();
  rumpf(l, o); kopf(l, o); if (o.hut !== 'haube' && o.hut !== 'kochhut' && o.hut !== 'zylinder' || o.frisur !== 'locken') haare(l, o); else haare(l, { ...o, frisur: 'kurz' });
  beiwerk(l, o); hut(l, o.hut); if (o.brille) hut(l, 'brille');
  const kn = KNOCHEN.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
  KNOCHEN.forEach((n, i) => { const [e, x, y, z] = LAGE[n]; if (e) { const p = LAGE[e]; kn[nr(e)].add(kn[i]); kn[i].position.set(x - p[1], y - p[2], z - p[3]); } else { koerper.add(kn[i]); kn[i].position.set(x, y, z); } });
  gruppe.add(koerper); gruppe.updateMatrixWorld(true);
  const netz = new THREE.SkinnedMesh(l.netz(), material);
  netz.bind(new THREE.Skeleton(kn), new THREE.Matrix4());
  netz.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); netz.castShadow = true; netz.receiveShadow = true; netz.name = 'leib';
  netz.onBeforeRender = (_r, _s, k) => { const d = k.position.distanceTo(ort.setFromMatrixPosition(netz.matrixWorld)); if (d > KURZ_AB && !netz.geometry.userData.kurz) kuerzen.add(netz); zeigeFassung(netz.geometry, d < KURZ_AB); };
  const sch = new THREE.Mesh(schattenGeo, schattenMat); sch.position.y = 0.012; sch.renderOrder = 1;
  gruppe.add(netz, sch); gruppe.scale.setScalar(o.groesse ?? 1);
  const k = (n: K) => kn[nr(n)];
  const f: Figur = { gruppe, koerper, kopf: k('kopf'), arme: [k('armL'), k('armR')], beine: [k('beinL'), k('beinR')], ellbogen: [k('unterL'), k('unterR')], knie: [k('knieL'), k('knieR')], fuesse: [k('fussL'), k('fussR')], huefte: k('huefte'), brust: k('brust'), lider: k('lider'), takt: (o.haar % 97) + (o.jacke % 53) };
  bewege(f, 0, 0, f.takt); return f;
}

export function entsorge(f: Figur) {
  f.gruppe.removeFromParent();
  f.gruppe.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isMesh && m.geometry !== schattenGeo) { m.geometry.dispose(); m.skeleton?.dispose(); } });
}

/** Blinzeln und Atmen */
function lebe(f: Figur, zeit: number) {
  const b = (zeit * 0.9 + f.takt * 1.37) % 3.7; f.lider.rotation.x = b < 0.16 ? -Math.sin((b / 0.16) * Math.PI) * 1.05 : 0;
  f.brust.scale.setScalar(1 + 0.006 * Math.sin(zeit * 1.6 + f.takt));
}

/** Hinsetzen: Die Gruppe steht danach 0,81 m unter der Sitzfläche. */
export const SITZ = 0.81;
export function sitze(f: Figur, zeit = 0) {
  for (const i of [0, 1]) { const s = i ? 1 : -1; f.beine[i].rotation.set(1.42, 0, s * 0.09); f.knie[i].rotation.x = -1.3 - 0.1 * i; f.fuesse[i].rotation.x = -0.08; f.arme[i].rotation.set(0.55, 0, s * 0.1); f.ellbogen[i].rotation.set(0.85, 0, s * -0.35); }
  f.brust.rotation.x = -0.05; lebe(f, zeit);
}

/** Geh- und Ruhebewegung. phase läuft mit dem Weg, staerke 0 = steht, 1 = geht, 1.6 = läuft. */
export function bewege(f: Figur, phase: number, staerke: number, zeit: number, luft = false) {
  lebe(f, zeit);
  const lauf = THREE.MathUtils.clamp((staerke - 1.05) / 0.6, 0, 1), a = Math.min(1, staerke) * (0.5 + lauf * 0.34), s = Math.sin(phase), T = zeit + f.takt;
  if (luft) {
    f.beine[0].rotation.set(0.95, 0, -0.05); f.knie[0].rotation.x = -1.25; f.beine[1].rotation.set(-0.12, 0, 0.05); f.knie[1].rotation.x = -0.65; f.fuesse[0].rotation.x = f.fuesse[1].rotation.x = -0.45;
    f.arme[0].rotation.set(0.35, 0, -0.75); f.arme[1].rotation.set(-0.25, 0, 0.75); f.ellbogen[0].rotation.set(0.7, 0, 0); f.ellbogen[1].rotation.set(0.7, 0, 0); f.brust.rotation.set(-0.1, 0, 0); f.koerper.position.y = 0;
    return;
  }
  for (const i of [0, 1]) {
    const v = i ? -1 : 1, p = phase + (i ? Math.PI : 0), seite = i ? 1 : -1;
    const vor = Math.sin(p) * a + 0.1 * a, schwung = Math.max(0, Math.cos(p - 0.25)), knie = a * (0.16 + (1.15 + lauf * 0.75) * schwung ** 1.6) + 0.02;
    f.beine[i].rotation.set(vor + knie * 0.14, 0, seite * 0.015); f.knie[i].rotation.x = -knie; f.fuesse[i].rotation.x = THREE.MathUtils.clamp(-(vor - knie) * 0.55 - Math.max(0, -Math.cos(p + 0.9)) * a * 0.5, -0.6, 0.5);
    const ruhe = 1 - Math.min(1, staerke * 3);
    f.arme[i].rotation.set(-v * s * a * (0.75 + lauf * 0.35) + 0.04 * ruhe * Math.sin(T * 0.8), 0, seite * (0.1 + 0.05 * lauf + 0.012 * Math.sin(T * 1.6)));
    f.ellbogen[i].rotation.set(0.16 + 0.22 * a + lauf * 1.05 + Math.max(0, -v * s) * a * 0.35, 0, -seite * 0.06);
  }
  const r = 1 - Math.min(1, staerke * 3);
  f.koerper.position.y = staerke > 0.05 ? (Math.abs(Math.cos(phase)) - 0.75) * 0.045 * Math.min(1.4, staerke) - 0.012 * a : -0.004;
  f.huefte.rotation.set(0, s * 0.1 * a, Math.cos(phase) * 0.035 * a + 0.022 * r * Math.sin(T * 0.45)); f.huefte.position.x = 0.012 * r * Math.sin(T * 0.45);
  f.brust.rotation.set(-(0.045 * Math.min(1, staerke) + 0.16 * lauf), -s * 0.2 * a, -Math.cos(phase) * 0.03 * a - 0.02 * r * Math.sin(T * 0.45));
  f.kopf.rotation.set(0.03 * staerke + 0.02 * r * Math.sin(T * 0.7), s * 0.1 * a + 0.16 * r * Math.sin(T * 0.31) * Math.sin(T * 0.13), 0);
}
