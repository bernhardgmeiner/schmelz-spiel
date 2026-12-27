// Winterkleidung für die Figuren, gerechnet aus dem Körper selbst: Hemd und nackte Arme werden zur Jacke
// (etwas dicker, bis zum Handgelenk), um den Hals kommt ein Schal, auf den Kopf eine Haube.
// Es braucht keine eigenen Dateien und keinen zusätzlichen Zeichenaufruf.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Was vom Körper dafür gebraucht wird. raum = vom Netz in den Raum der Figur (Meter, vorn ist +z), kante = Höhe des Haubenrands je z */
export interface Leib { raum: THREE.Matrix4; namen: string[]; auge: number; schaedel: { x: number; oben: number; vorn: number; hinten: number }; hals: { z: number; lagen: number[][] } }
type Ton = [number, number, number];
/** Lagen des Schals: Höhe unter den Augen, Dicke, Neigung nach vorn */
const LAGEN = [[-0.171, 0.026, 0.27], [-0.152, 0.021, 0.18]], ECKEN = 24;

const HAUBEN = [0x6e3a33, 0x34495c, 0x8a7448, 0x45594a, 0x4f4358, 0x6a6e73, 0x2b323a]; // gedeckte Wolle, keine Signalfarben
export const haubenfarbe = (samen: number) => HAUBEN[(Math.imul(Math.floor(samen), 2654435761) >>> 12) % HAUBEN.length];
/** Eine selbst gewählte Schalfarbe bleibt erkennbar, leuchtet aber nicht */
export const gedaempft = (hex: number) => { const c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return c.setHSL(h.h, Math.min(h.s, 0.42), THREE.MathUtils.clamp(h.l, 0.05, 0.24)).getHex(); };
export const alsTon = (hex: number): Ton => { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; };

/** Maße des Schädels über der Stirn, für die Haube */
export function leib(g: THREE.BufferGeometry, raum: THREE.Matrix4, namen: string[], auge: number): Leib {
  const p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), kopf = namen.indexOf('Head'), v = new THREE.Vector3(), s = { x: 0, oben: 0, vorn: -9, hinten: 9 }, h = { x: 0, vorn: -9, hinten: 9 }, nacken = namen.indexOf('neck_01');
  for (let i = 0; i < p.count; i++) {
    if (si.getX(i) === nacken && sw.getX(i) > 0.5) { v.fromBufferAttribute(p, i).applyMatrix4(raum); if (Math.abs(v.y - auge + 0.165) < 0.02) { h.x = Math.max(h.x, Math.abs(v.x)); h.vorn = Math.max(h.vorn, v.z); h.hinten = Math.min(h.hinten, v.z); } continue; }
    if (si.getX(i) !== kopf || sw.getX(i) < 0.6) continue;
    v.fromBufferAttribute(p, i).applyMatrix4(raum); if (v.y < auge + 0.045) continue;
    s.x = Math.max(s.x, Math.abs(v.x)); s.oben = Math.max(s.oben, v.y); s.vorn = Math.max(s.vorn, v.z); s.hinten = Math.min(s.hinten, v.z);
  }
  if (h.vorn < h.hinten) Object.assign(h, { x: 0.055, vorn: 0.06, hinten: -0.06 });
  // Umfang von Hals und Kragen je Lage und Richtung, damit der Schal außen liegt und nicht im Hemd steckt
  const z = (h.vorn + h.hinten) / 2, rumpf = namen.map((x) => /^(neck|spine|clavicle)/.test(x)), lagen = LAGEN.map(([y, , neig]) => {
    const r = new Array<number>(ECKEN).fill(0);
    for (let i = 0; i < p.count; i++) {
      if (!rumpf[si.getX(i)]) continue; v.fromBufferAttribute(p, i).applyMatrix4(raum); v.z -= z;
      const d = Math.hypot(v.x, v.z); if (d > 0.11 || Math.abs(v.y - auge - y + neig * v.z) > 0.014) continue;
      const e = Math.round((Math.atan2(v.x, v.z) / (Math.PI * 2)) * ECKEN + ECKEN) % ECKEN; r[e] = Math.max(r[e], d);
    }
    let q = r.map((x) => Math.max(x, 0.05)); q = q.map((x, i) => Math.max(x, q[(i + 1) % ECKEN] * 0.96, q[(i + ECKEN - 1) % ECKEN] * 0.96));
    for (let k = 0; k < 3; k++) q = q.map((x, i) => (q[(i + 1) % ECKEN] + 2 * x + q[(i + ECKEN - 1) % ECKEN]) / 4);
    return q;
  });
  return { raum, namen, auge, schaedel: s, hals: { z, lagen } };
}
/** Unterkante der Haube: vorn auf der Stirn, hinten tiefer */
const kante = (l: Leib, z: number) => { const s = l.schaedel, m = (s.vorn + s.hinten) / 2; return l.auge + 0.038 + 0.3 * (z - m); };

/** Macht aus dem gefärbten Körper die Winterfassung. bereich(i) nennt den Stoff des Eckpunkts, die Farben stehen schon in color. */
export function winterjacke(g: THREE.BufferGeometry, l: Leib, bereich: (i: number) => string, jacke: Ton) {
  const alt = g.getAttribute('position'), nor = g.getAttribute('normal'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), col = g.getAttribute('color'), n = alt.count, pos = new Float32Array(n * 3), v = new THREE.Vector3(), m = l.raum.getMaxScaleOnAxis();
  const zurueck = l.raum.clone().invert(), art = l.namen.map((x) => (/^(upperarm|lowerarm|clavicle)/.test(x) ? 1 : /^(hand|index|middle|ring|pinky|thumb)/.test(x) ? 2 : 0)), ss = THREE.MathUtils.smoothstep;
  for (let i = 0; i < n; i++) {
    let arm = 0, hand = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), a = art[si.getComponent(i, k)]; if (a === 1) arm += w; else if (a === 2) hand += w; }
    const b = bereich(i); let d = 0;
    if (b === 'jacke') d = 0.007;
    else if (b === 'haut' && arm + hand > 0.5) { d = 0.017 * (1 - ss(hand, 0.05, 0.6)); if (hand < 0.42) col.setXYZ(i, jacke[0] / 255, jacke[1] / 255, jacke[2] / 255); }
    else if (b === 'haut') {
      if (v.fromBufferAttribute(alt, i).applyMatrix4(l.raum).y < l.auge - 0.15) { d = 0.004; col.setXYZ(i, jacke[0] / 255, jacke[1] / 255, jacke[2] / 255); } // Ausschnitt geschlossen
    }
    if (b === 'riemen') { // die Riemen liegen über der dicken Jacke: vom Rumpf weg nach außen, an der Schulter nach oben
      let fest = 0; for (let k = 0; k < 4; k++) if (l.namen[si.getComponent(i, k)] === 'Sack') fest += sw.getComponent(i, k);
      v.fromBufferAttribute(alt, i).applyMatrix4(l.raum); const q = new THREE.Vector3(v.x * 0.35, v.y - Math.min(v.y, l.auge - 0.36), v.z).normalize().multiplyScalar(0.018 * (1 - 0.3 * fest));
      v.add(q).applyMatrix4(zurueck); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; continue;
    }
    d /= m; pos[i * 3] = alt.getX(i) + nor.getX(i) * d; pos[i * 3 + 1] = alt.getY(i) + nor.getY(i) * d; pos[i * 3 + 2] = alt.getZ(i) + nor.getZ(i) * d;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}

/** Haare unter der Haube weglassen, der Rest hängt darunter heraus */
export function haareUnterHaube(g: THREE.BufferGeometry, l: Leib, rand = (z: number) => kante(l, z)) {
  const p = g.getAttribute('position'), ix = g.index!, oben = new Uint8Array(p.count), v = new THREE.Vector3(), neu: number[] = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(l.raum); oben[i] = +(v.y > rand(v.z) + 0.012); }
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!oben[a] && !oben[b] && !oben[c]) neu.push(a, b, c); }
  g.setIndex(neu);
}

/** Gestrickte Haube mit umgeschlagenem Rand. uv = Stelle der Textur mit schlichtem Stoff. Passt in dieselbe Geometrie wie der Körper. */
export function haube(l: Leib, farbe: Ton, uv: [number, number], fern: boolean): THREE.BufferGeometry {
  const s = l.schaedel, N = fern ? 12 : 36, mz = (s.vorn + s.hinten) / 2, X = s.x + 0.013, Z = (s.vorn - s.hinten) / 2 + 0.013, y0 = l.auge + 0.038, H = s.oben + 0.022 - y0;
  // Reihen: Zuschlag zum Umfang, Höhe über der Kante; danach die Kuppel
  const reihen: [number, number][] = [[-0.012, -0.006], [0.006, -0.009], [0.011, 0], [0.011, 0.034], [0.003, 0.042]], K = fern ? 4 : 8, w0 = Math.asin(0.05 / H);
  const pos: number[] = [], c: number[] = [], ix: number[] = [], R = reihen.length + K;
  for (let r = 0; r < R; r++) for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, rand = r < reihen.length, w = rand ? w0 * Math.max(0, reihen[r][1] / 0.05) : w0 + ((r - reihen.length + 1) / K) * (Math.PI / 2 - w0), q = Math.pow(Math.cos(w), 0.75), zu = rand ? reihen[r][0] : 0.003 * (1 - (r - reihen.length) / K);
    const x = Math.sin(t) * (X * q + zu), z = Math.cos(t) * (Z * q + zu), h = rand ? reihen[r][1] : H * Math.sin(w);
    pos.push(x, y0 + h + 0.3 * z * (1 - Math.sin(w)), mz + z);
    const f = (i % 2 ? 0.8 : 1) * (rand ? 0.86 : 1); c.push(farbe[0] * f, farbe[1] * f, farbe[2] * f);
    if (r && i) { const b = r * (N + 1) + i, a = b - N - 1; ix.push(a - 1, a, b, a - 1, b, b - 1); }
  }
  return stueck(l, pos, c, ix, R, N, uv, [['Head', 255]]);
}

/** Schal: zwei Lagen um den Hals. offen = langes offenes Haar, das hinten darüber fällt */
export function schal(l: Leib, farbe: Ton, uv: [number, number], fern: boolean, offen = false): THREE.BufferGeometry {
  const h = l.hals, N = fern ? 12 : 24, M = fern ? 5 : 8, teile: THREE.BufferGeometry[] = [];
  LAGEN.forEach(([y, dick, neig], lage) => {
    const pos: number[] = [], c: number[] = [], ix: number[] = [];
    for (let r = 0; r <= M; r++) for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2, a = (r / M) * Math.PI * 2, d = dick * (1 + 0.1 * Math.sin(t * 5 + y * 90)), q = h.lagen[lage][Math.round((i / N) * ECKEN) % ECKEN] * (offen ? 1 - 0.3 * Math.max(0, -Math.cos(t)) : 1) + d * 0.4 + (lage ? 0 : 0.008 + 0.008 * Math.cos(t)) + Math.cos(a) * d * 0.75, z = Math.cos(t) * q;
      pos.push(Math.sin(t) * q, l.auge + y + Math.sin(a) * d - neig * z, h.z + z);
      const f = (r % 2 ? 0.86 : 1) * (0.94 + 0.06 * Math.sin(t * 9)); c.push(farbe[0] * f, farbe[1] * f, farbe[2] * f);
      if (r && i) { const b = r * (N + 1) + i, e = b - N - 1; ix.push(e - 1, e, b, e - 1, b, b - 1); }
    }
    teile.push(stueck(l, pos, c, ix, M + 1, N, uv, [['neck_01', 115], ['spine_03', 140]]));
  });
  return teile.length > 1 ? mergeGeometries(teile, false)! : teile[0];
}

/** Netz aus R Reihen mit je N + 1 Punkten im Raum der Figur, passend zu den Eigenschaften der Körpernetze */
function stueck(l: Leib, pos: number[], c: number[], ix: number[], R: number, N: number, uv: [number, number], halt: [string, number][]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  const n = pos.length / 3, nor = g.getAttribute('normal');
  for (let r = 0; r < R; r++) { const a = r * (N + 1), b = a + N, x = nor.getX(a) + nor.getX(b), y = nor.getY(a) + nor.getY(b), z = nor.getZ(a) + nor.getZ(b), d = Math.hypot(x, y, z) || 1; for (const i of [a, b]) nor.setXYZ(i, x / d, y / d, z / d); } // Naht
  g.applyMatrix4(l.raum.clone().invert());
  const voll = (w: number[], t: Uint8Array | Uint16Array, norm: boolean) => { for (let i = 0; i < n; i++) t.set(w, i * w.length); return new THREE.BufferAttribute(t, w.length, norm); };
  const ni = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) ni[i] = Math.round(nor.array[i] * 127);
  g.setAttribute('normal', new THREE.BufferAttribute(ni, 3, true));
  g.setAttribute('skinIndex', voll([0, 1, 2, 3].map((i) => (halt[i] ? l.namen.indexOf(halt[i][0]) : 0)), new Uint8Array(n * 4), false)); g.setAttribute('skinWeight', voll([0, 1, 2, 3].map((i) => halt[i]?.[1] ?? 0), new Uint8Array(n * 4), true));
  g.setAttribute('uv', voll([Math.round(uv[0] * 65535), Math.round(uv[1] * 65535)], new Uint16Array(n * 2), true));
  g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(c), 3, true));
  return g;
}
/** Fügt Schal und Haube an den Körper: ein Netz, ein Zeichenaufruf */
export function dazu(g: THREE.BufferGeometry, teile: THREE.BufferGeometry[]): THREE.BufferGeometry { return mergeGeometries([g, ...teile], false) ?? g; }
