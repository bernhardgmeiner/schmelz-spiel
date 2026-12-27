// Kleidung und Accessoires der eigenen Figur, gerechnet aus ihrem Körper: Schnitte (Hoodie, Hemd, Rock …), Kopfbedeckungen, Schmuck.
// Alles hängt am selben Netz wie der Körper: keine eigenen Dateien, kein zusätzlicher Zeichenaufruf. Muster und Motive malt haut.ts.
// Raum der Figur: Meter, vorn ist +z, oben +y. Winkel laufen von vorn (0) über +x.

import * as THREE from 'three';
import { alsTon, dazu, schal, type Leib } from './winterkleid';
import type { Aufmachung } from './ausstattung';

type Ton = [number, number, number];
type P3 = [number, number, number];
type Halt = [string, number][];
/** Stoffnummer im Merkmal „ton“ (siehe haut.ts) */
export const STOFF = { oberteil: 0, jacke: 26, hose: 51, nylon: 102, strick: 204, hart: 230 };
export interface Teil { g: THREE.BufferGeometry; stoff: number }
const S = THREE.MathUtils.smoothstep, mische = THREE.MathUtils.lerp;
const ECKEN = 32, RUND = Math.PI * 2;

/** Schnitte: wie dick der Stoff aufträgt (Rumpf, bisher nackter Arm) */
const SCHNITT: Record<string, { rumpf: number; arm: number }> = {
  shirt: { rumpf: 0, arm: 0 }, lang: { rumpf: 0.001, arm: 0.005 }, hemd: { rumpf: 0.003, arm: 0.008 }, strick: { rumpf: 0.006, arm: 0.010 },
  hoodie: { rumpf: 0.010, arm: 0.014 }, jacke: { rumpf: 0.007, arm: 0.012 }, college: { rumpf: 0.010, arm: 0.014 },
};

/** Lage aller Punkte des angezogenen Körpers, zum Anlegen von Teilen */
export interface Mass {
  l: Leib; hoch: number; ort: (n: string) => THREE.Vector3; n: number; P: Float32Array; art: Uint8Array; netz: THREE.BufferGeometry; haar: number[];
  saum: number; /** Halsausschnitt: Höhe und Tiefe vorn und hinten */ kragen: [number, number, number, number]; ohr: Record<'l' | 'r', THREE.Vector3>; augen: [number, number, number][];
}
const RUMPF = 1, BEIN = 2, KOPF = 3, ARM = 4, SACK = 5;
export function messe(g: THREE.BufferGeometry, l: Leib, invers: THREE.Matrix4[], bereich: (i: number) => string, augen: P3[], haar: number[], hoch: number): Mass {
  const p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), n = p.count, P = new Float32Array(n * 3), art = new Uint8Array(n), v = new THREE.Vector3(), m = new THREE.Matrix4();
  const gelenk = l.namen.map((x) => (/^(pelvis|spine|clavicle)/.test(x) ? RUMPF : /^(thigh|calf|foot|ball)/.test(x) ? BEIN : /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/.test(x) ? ARM : KOPF));
  const aus: [number, number, number, number] = [-9, 0, -9, 0]; let saum = 9; const ohr = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(l.raum); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
    let b = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, b)) b = k;
    const w = bereich(i); art[i] = w === 'riemen' || w === 'rucksack' ? SACK : gelenk[si.getComponent(i, b)];
    if (w === 'jacke' && art[i] !== ARM) saum = Math.min(saum, v.y);
    if (w === 'jacke' && Math.abs(v.x) < 0.03) { const a = v.z > l.hals.z ? 0 : 2; if (v.y > aus[a]) { aus[a] = v.y; aus[a + 1] = v.z; } }
    if (art[i] === KOPF && w === 'haut' && Math.abs(v.y - l.auge + 0.01) < 0.035) { const o = v.x > 0 ? ohr.l : ohr.r; if (Math.abs(v.x) > Math.abs(o.x)) o.copy(v); }
  }
  const ort = (name: string) => { const i = l.namen.indexOf(name); return new THREE.Vector3().setFromMatrixPosition(m.copy(invers[Math.max(0, i)]).invert().premultiply(l.raum)); };
  // Tiefe Ausschnitte (offener Hemdkragen) zählen nicht: Kragen und Kapuze gehören an den Hals
  const soll = (z: number) => l.auge - 0.171 * Math.max(0.86, hoch) - 0.27 * (z - l.hals.z); aus[0] = THREE.MathUtils.clamp(aus[0], soll(aus[1]) - 0.018, soll(aus[1]) + 0.03); aus[2] = THREE.MathUtils.clamp(aus[2], soll(aus[3]) - 0.02, soll(aus[3]) + 0.03);
  return { l, hoch, ort, n, P, art, netz: g, haar, saum, kragen: aus, ohr, augen };
}
/** Vorderste Stelle des Rumpfs an einem Punkt */
function brust(m: Mass, x: number, y: number): number {
  for (const r of [0.027, 0.045, 0.08]) { let z = -9; for (let i = 0; i < m.n; i++) if (m.art[i] === RUMPF && Math.abs(m.P[i * 3] - x) < r && Math.abs(m.P[i * 3 + 1] - y) < r) z = Math.max(z, m.P[i * 3 + 2]); if (z > -1) return z; }
  return 0.1;
}
/** Gewichte des nächstgelegenen Punkts am Körper: Das Teil bewegt sich wie der Stoff darunter */
function wieDort(m: Mass, x: number, y: number, z: number): Halt {
  let b = 0, d = 9; for (let i = 0; i < m.n; i++) { if (m.art[i] === SACK) continue; const e = (m.P[i * 3] - x) ** 2 + (m.P[i * 3 + 1] - y) ** 2 + (m.P[i * 3 + 2] - z) ** 2; if (e < d) { d = e; b = i; } }
  const si = m.netz.getAttribute('skinIndex'), sw = m.netz.getAttribute('skinWeight'), h: Halt = []; for (let k = 0; k < 4; k++) if (sw.getComponent(b, k) > 0) h.push([m.l.namen[si.getComponent(b, k)], sw.getComponent(b, k)]); return h;
}
/** Umfang um eine senkrechte Achse: größter Abstand je Richtung, geglättet. nimm sagt, welche Punkte zählen */
function umfang(m: Mass, mx: number, mz: number, nimm: (x: number, y: number, z: number, art: number) => boolean, mindest: number, haar = false): number[] {
  const r = new Array<number>(ECKEN).fill(0), tu = (x: number, y: number, z: number, a: number) => { if (!nimm(x, y, z, a)) return; const e = Math.round((Math.atan2(x - mx, z - mz) / RUND) * ECKEN + ECKEN) % ECKEN; r[e] = Math.max(r[e], Math.hypot(x - mx, z - mz)); };
  for (let i = 0; i < m.n; i++) tu(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2], m.art[i]);
  if (haar) for (let i = 0; i < m.haar.length; i += 3) tu(m.haar[i], m.haar[i + 1], m.haar[i + 2], KOPF);
  let q = r.map((x) => Math.max(x, mindest)); q = q.map((x, i) => Math.max(x, q[(i + 1) % ECKEN] * 0.95, q[(i + ECKEN - 1) % ECKEN] * 0.95));
  for (let k = 0; k < 2; k++) q = q.map((x, i) => (q[(i + 1) % ECKEN] + 2 * x + q[(i + ECKEN - 1) % ECKEN]) / 4);
  return q;
}
const bei = (r: number[], w: number) => { const n = r.length, x = (((w / RUND) % 1) + 1) % 1 * n, i = Math.floor(x); return mische(r[i % n], r[(i + 1) % n], x - i); };

interface Bahn { R: number; N: number; punkt: (r: number, i: number) => P3; halt: Halt | ((p: P3, r: number, i: number) => Halt); ton: Ton | ((r: number, i: number) => Ton); stoff: number; /** rundum geschlossen */ zu?: boolean; /** von innen zu sehen */ beide?: boolean; /** wohin die Fläche schaut; ohne Angabe von der Mitte jeder Reihe weg */ aussen?: P3 }
/** Fläche aus R + 1 Reihen mit je N + 1 Punkten, passend zu den Eigenschaften der Körpernetze */
function bahn(m: Mass, uv: [number, number], b: Bahn): Teil {
  const { R, N } = b, n = (R + 1) * (N + 1), pos = new Float32Array(n * 3), c = new Uint8Array(n * 3), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), ix: number[] = [];
  for (let r = 0; r <= R; r++) for (let i = 0; i <= N; i++) {
    const k = r * (N + 1) + i, p = b.punkt(r, b.zu && i === N ? 0 : i), f = typeof b.ton === 'function' ? b.ton(r, i) : b.ton, h = (typeof b.halt === 'function' ? b.halt(p, r, i) : b.halt).slice(0, 4), s = h.reduce((x, y) => x + y[1], 0) || 1;
    pos.set(p, k * 3); for (let a = 0; a < 3; a++) c[k * 3 + a] = Math.max(0, Math.min(255, f[a]));
    let rest = 255; h.forEach(([name, w], j) => { const q = j === h.length - 1 ? rest : Math.min(rest, Math.round((w / s) * 255)); I[k * 4 + j] = Math.max(0, m.l.namen.indexOf(name)); W[k * 4 + j] = q; rest -= q; });
    if (r && i) { const a = k - N - 1; ix.push(a - 1, a, k, a - 1, k, k - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  const nor = g.getAttribute('normal') as THREE.BufferAttribute; let wahl = 0;
  if (b.zu) for (let r = 0; r <= R; r++) { const a = r * (N + 1), e = a + N, v = new THREE.Vector3(nor.getX(a) + nor.getX(e), nor.getY(a) + nor.getY(e), nor.getZ(a) + nor.getZ(e)).normalize(); for (const i of [a, e]) nor.setXYZ(i, v.x, v.y, v.z); }
  for (let r = 0; r <= R; r++) { // Umlauf prüfen: Die Fläche muss nach außen schauen
    let x = 0, y = 0, z = 0; for (let i = 0; i <= N; i++) { const k = (r * (N + 1) + i) * 3; x += pos[k]; y += pos[k + 1]; z += pos[k + 2]; } x /= N + 1; y /= N + 1; z /= N + 1;
    for (let i = 0; i <= N; i++) { const k = r * (N + 1) + i; wahl += b.aussen ? nor.getX(k) * b.aussen[0] + nor.getY(k) * b.aussen[1] + nor.getZ(k) * b.aussen[2] : nor.getX(k) * (pos[k * 3] - x) + nor.getY(k) * (pos[k * 3 + 1] - y) + nor.getZ(k) * (pos[k * 3 + 2] - z); }
  }
  const dreh = () => { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } for (let i = 0; i < nor.array.length; i++) nor.array[i] *= -1; };
  if (wahl < 0) dreh();
  g.setIndex(ix.slice());
  const fertig = (q: THREE.BufferGeometry) => {
    q.applyMatrix4(m.l.raum.clone().invert()); const no = q.getAttribute('normal'), ni = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) ni[i] = Math.round(no.array[i] * 127);
    q.setAttribute('normal', new THREE.BufferAttribute(ni, 3, true)); q.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
    const u = new Uint16Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = Math.round(uv[0] * 65535); u[i * 2 + 1] = Math.round(uv[1] * 65535); } q.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); q.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); return q;
  };
  if (!b.beide) return { g: fertig(g), stoff: b.stoff };
  dreh(); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3)); h.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nor.array), 3)); h.setIndex(ix.slice());
  for (let i = 0; i < nor.array.length; i++) nor.array[i] *= -1;
  return { g: dazu(fertig(g), [fertig(h)]), stoff: b.stoff };
}
/** Röhre entlang eines Wegs; flach < 1 drückt sie in Richtung quer zusammen */
function rohr(m: Mass, uv: [number, number], weg: THREE.Vector3[], dick: number | ((t: number) => number), halt: Bahn['halt'], ton: Ton, stoff: number, ring = false, M = 6, flach = 1, quer = new THREE.Vector3(0, 1, 0)): Teil {
  const L = weg.length - 1, t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  return bahn(m, uv, { R: L, N: M, zu: true, halt, ton, stoff, punkt: (r, i) => {
    t.subVectors(weg[ring ? (r + 1) % L : Math.min(L, r + 1)], weg[ring ? (r - 1 + L) % L : Math.max(0, r - 1)]).normalize(); a.crossVectors(t, quer); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); b.crossVectors(a, t);
    const w = (i / M) * RUND, d = typeof dick === 'number' ? dick : dick(r / L), p = weg[ring && r === L ? 0 : r]; return [p.x + (a.x * Math.cos(w) * flach + b.x * Math.sin(w)) * d, p.y + (a.y * Math.cos(w) * flach + b.y * Math.sin(w)) * d, p.z + (a.z * Math.cos(w) * flach + b.z * Math.sin(w)) * d];
  } });
}
/** Drehkörper um eine Achse: Reihen aus [Radius, Höhe auf der Achse] */
function drehteil(m: Mass, uv: [number, number], mitte: THREE.Vector3, achse: THREE.Vector3, reihen: [number, number][], N: number, halt: Halt, ton: Bahn['ton'], stoff: number): Teil {
  const A = achse.clone().normalize(), a = new THREE.Vector3(0, 1, 0); if (Math.abs(A.y) > 0.9) a.set(0, 0, 1); a.cross(A).normalize(); const b = new THREE.Vector3().crossVectors(A, a);
  const q = bahn(m, uv, { R: reihen.length - 1, N, zu: true, halt, ton, stoff, punkt: (r, i) => { const w = (i / N) * RUND, [d, h] = reihen[r]; return [mitte.x + (a.x * Math.cos(w) + b.x * Math.sin(w)) * d + A.x * h, mitte.y + (a.y * Math.cos(w) + b.y * Math.sin(w)) * d + A.y * h, mitte.z + (a.z * Math.cos(w) + b.z * Math.sin(w)) * d + A.z * h]; } });
  return q;
}
const kugel = (m: Mass, uv: [number, number], o: THREE.Vector3, r: number, halt: Halt, ton: Ton, stoff: number) => drehteil(m, uv, o, new THREE.Vector3(0, 1, 0), [[0.0001, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0.0001, r]], 8, halt, ton, stoff);

// ---------------------------------------------------------------- Zuschnitt am Körpernetz
export interface Zuschnitt { /** 0 = wie der Bereich, 1 = Haut, 2 = Socke, 3 = Leggings */ zwang: Uint8Array; /** Merkmal g und b: Ärmel (0 bis 255) und Weg am Arm entlang */ aermel: Uint8Array; schnitte: Schnittlinie[] }
/** Saubere Kante zwischen zwei Stoffen: wert je Eckpunkt, geschnitten wird bei 0. Fern der Kante steht NaN */
export interface Schnittlinie { wert: Float32Array; /** so weit steht die Seite über 0 ab (m) */ dick: number }
/** Teilt Dreiecke an der Linie. Beide Seiten bekommen eigene Punkte mit den Farben ihrer Seite, sonst franst die Kante an den Dreiecken aus */
export function trenne(g: THREE.BufferGeometry, s: Schnittlinie): THREE.BufferGeometry {
  const ix = g.index!, W = s.wert, neu: number[] = [], extra: { a: number; b: number; t: number; oben: boolean }[] = [], n = g.getAttribute('position').count, da = new Map<string, number>();
  const w = (i: number) => (i < W.length ? W[i] : NaN), punkt = (a: number, b: number, oben: boolean) => { const [u, v] = w(a) >= 0 ? [a, b] : [b, a], key = u + ',' + v + (oben ? 'o' : 'u'); let k = da.get(key); if (k === undefined) { k = n + extra.length; extra.push({ a: u, b: v, t: w(u) / (w(u) - w(v)), oben }); da.set(key, k); } return k; };
  for (let i = 0; i < ix.count; i += 3) {
    const d = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], o = d.map((x) => w(x) >= 0), z = +o[0] + +o[1] + +o[2]; if (z === 0 || z === 3 || d.some((x) => Number.isNaN(w(x)))) { neu.push(...d); continue; }
    const j = o.findIndex((x) => x === (z === 1)), a = d[j], b = d[(j + 1) % 3], c = d[(j + 2) % 3], e = o[j]; // a steht allein
    neu.push(a, punkt(a, b, e), punkt(a, c, e), punkt(a, b, !e), b, c, punkt(a, b, !e), c, punkt(a, c, !e));
  }
  if (!extra.length) return g;
  const aus = new THREE.BufferGeometry(), N = n + extra.length, p = g.getAttribute('position'), nor = g.getAttribute('normal'); let mass = 0; { const b = new THREE.Vector3(); for (let c = 0; c < 3; c++) b.setComponent(c, nor.getComponent(0, c)); mass = s.dick / (b.length() || 1); }
  for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
    const z = a.itemSize, T = a.array.constructor as new (n: number) => Uint8Array, f = new T(N * z); f.set(a.array as Uint8Array);
    extra.forEach((x, k) => { const mein = x.oben ? x.a : x.b, gew = x.t < 0.5 ? x.a : x.b; for (let c = 0; c < z; c++) f[(n + k) * z + c] = name === 'position' ? p.getComponent(x.a, c) * (1 - x.t) + p.getComponent(x.b, c) * x.t + (x.oben ? nor.getComponent(gew, c) * mass : 0) : a.array[(name.startsWith('skin') ? gew : mein) * z + c]; });
    aus.setAttribute(name, new THREE.BufferAttribute(f, z, a.normalized));
  }
  aus.setIndex(N > 65535 ? new THREE.BufferAttribute(Uint32Array.from(neu), 1) : new THREE.BufferAttribute(Uint16Array.from(neu), 1)); aus.userData = { ...g.userData, mehr: ((g.userData.mehr as number | undefined) ?? 0) + neu.length - ix.count }; g.dispose(); return aus;
}
export interface Stoffe { jacke: Ton; hose: Ton; haut: Ton; zweit: Ton }
/** Ärmel, kurze Hosen, Leggings: verschiebt und färbt die Punkte des Körpers */
export function schneide(g: THREE.BufferGeometry, l: Leib, invers: THREE.Matrix4[], hoch: number, bereich: (i: number) => string, o: Aufmachung, f: Stoffe, warm: boolean): Zuschnitt {
  const alt = g.getAttribute('position'), nalt = g.getAttribute('normal'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), col = g.getAttribute('color'), n = alt.count, pos = new Float32Array(n * 3), nor = nalt.clone() as THREE.BufferAttribute;
  const zurueck = l.raum.clone().invert(), nm = new THREE.Matrix3().getNormalMatrix(l.raum), nz = new THREE.Matrix3().getNormalMatrix(zurueck), v = new THREE.Vector3(), u = new THREE.Vector3(), m = new THREE.Matrix4();
  const ort = (name: string) => new THREE.Vector3().setFromMatrixPosition(m.copy(invers[Math.max(0, l.namen.indexOf(name))]).invert().premultiply(l.raum));
  const seiten = ['l', 'r'].map((s) => { const h = ort('hand_' + s), a = ort('upperarm_' + s), e = ort('lowerarm_' + s); return { x: Math.sign(h.x), a, h, e, dir: h.clone().sub(a).normalize(), L: h.distanceTo(a), hueft: ort('thigh_' + s), knie: ort('calf_' + s), fuss: ort('foot_' + s) }; });
  const art = l.namen.map((x) => (/^(upperarm|lowerarm)/.test(x) ? 1 : /^(hand|index|middle|ring|pinky|thumb)/.test(x) ? 2 : /^clavicle/.test(x) ? 3 : 0));
  const armlinie = new Float32Array(n).fill(NaN), socke = new Float32Array(n).fill(NaN); let geschnitten = false;
  const zwang = new Uint8Array(n), aermel = new Uint8Array(n * 2), d0 = SCHNITT[o.schnitt ?? 'shirt'] ?? SCHNITT.shirt, lang = !warm && (o.schnitt ?? 'shirt') !== 'shirt', kurz = !warm && !lang, frei = o.hosenart === 'shorts' || o.hosenart === 'rock';
  const farbe = (i: number, t: Ton) => col.setXYZ(i, t[0] / 255, t[1] / 255, t[2] / 255);
  /** auf eine schlanke Röhre um die Achse ziehen */
  const anlegen = (i: number, a: THREE.Vector3, b: THREE.Vector3, r: (t: number) => number, auchWeiter = 0) => {
    u.subVectors(b, a); const t = THREE.MathUtils.clamp(v.clone().sub(a).dot(u) / u.lengthSq(), 0, 1), q = a.clone().addScaledVector(u, t), w = v.clone().sub(q); w.addScaledVector(u, -w.dot(u) / u.lengthSq()); const d = w.length(), soll = r(t) * hoch;
    if (d > soll) v.addScaledVector(w, (soll - d) / d); else if (auchWeiter && d > 1e-4) v.addScaledVector(w, (auchWeiter * (soll - d)) / d); if (d > 1e-4) { w.divideScalar(d).applyMatrix3(nz).normalize(); nor.setXYZ(i, w.x, w.y, w.z); }
  };
  // Nackte Beine: Hautstelle im Bild, sonst schiene die Waschung der Jeans durch
  const uv0 = g.getAttribute('uv'), uvN = frei ? new Float32Array(uv0.count * 2) : null; let hautUv: [number, number] = [0, 0];
  if (uvN) { for (let i = 0; i < n; i++) { uvN[i * 2] = uv0.getX(i); uvN[i * 2 + 1] = uv0.getY(i); } hautUv = hautstelle(g, l, seiten.map((s) => s.e), bereich); }
  const wade = (t: number) => (t < 0.28 ? mische(0.052, 0.054, t / 0.28) : t < 0.62 ? mische(0.054, 0.041, (t - 0.28) / 0.34) : mische(0.041, 0.034, (t - 0.62) / 0.38));
  /** Lange Ärmel sind überall gleich weit, egal ob darunter ein kurzer Ärmel oder nackte Haut lag. Gibt zurück, wie stark */
  const ausgleich = (i: number, s: (typeof seiten)[0], weg: number, hand: number) => {
    const t = S(weg / s.L, 0.04, 0.24) * (1 - S(hand, 0.05, 0.5)); if (t <= 0) return 0; const x = v.clone(), LE = s.a.distanceTo(s.e), oben = weg < LE, w = warm ? 0.017 : d0.arm - 0.005; const sx = nor.getX(i), sy = nor.getY(i), sz = nor.getZ(i);
    anlegen(i, oben ? s.a : s.e, oben ? s.e : s.h, oben ? (q) => mische(0.060, 0.046, q) + w : (q) => mische(0.046, 0.032, q) + w, 1); v.lerpVectors(x, v.clone(), t); nor.setXYZ(i, mische(sx, nor.getX(i), t), mische(sy, nor.getY(i), t), mische(sz, nor.getZ(i), t)); return t;
  };
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(alt, i).applyMatrix4(l.raum); u.fromBufferAttribute(nalt, i).applyMatrix3(nm).normalize(); const nx = u.x, ny = u.y, nzz = u.z;
    let arm = 0, hand = 0, schulter = 0, fest = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), j = si.getComponent(i, k), a = art[j]; if (a === 1) arm += w; else if (a === 2) hand += w; else if (a === 3) schulter += w; if (l.namen[j] === 'Sack') fest += w; }
    const b = bereich(i), s = seiten[v.x * seiten[0].x > 0 ? 0 : 1], istArm = arm + hand > 0.5, weg = v.clone().sub(s.a).dot(s.dir);
    let d = 0;
    if (!warm) aermel[i * 2] = Math.round(255 * THREE.MathUtils.clamp(Math.min((arm + hand) * 9, 0.5 + (Math.abs(v.x) - Math.abs(s.a.x) * 0.98) / 0.06), 0, 1)); // weicher Verlauf, damit die Naht am Arm glatt läuft
    if (warm) { aermel[i * 2 + 1] = 255; if (istArm && weg > 0.06 && (b === 'jacke' || b === 'haut') && hand < 0.42) ausgleich(i, s, weg, hand); } // Winterjacke: kein Muster, kein Motiv, überall gleich weit
    else if (arm + hand > 0.12) { aermel[i * 2 + 1] = THREE.MathUtils.clamp(Math.round((weg / 0.85) * 255), 0, 255); }
    if (!warm && b === 'jacke') {
      if (kurz && arm + hand > 0.3) armlinie[i] = s.L * 0.44 - weg;
      if (kurz && istArm && weg > s.L * 0.44) { geschnitten = true; zwang[i] = 1; farbe(i, f.haut); anlegen(i, weg > s.a.distanceTo(s.e) ? s.e : s.a, weg > s.a.distanceTo(s.e) ? s.h : s.e, weg > s.a.distanceTo(s.e) ? (t) => mische(0.041, 0.027, t) : () => 0.046); }
      else { d = d0.rumpf; if (lang && istArm && weg > 0.06) { d = d0.rumpf * (1 - ausgleich(i, s, weg, hand)); } }
    } else if (lang && b === 'haut' && arm + hand + schulter > 0.5 && istArm) { armlinie[i] = weg > s.L * 0.7 ? s.L * 0.985 - weg : NaN; if (weg < s.L * 0.985) { d = d0.arm * (1 - ausgleich(i, s, weg, 0)); farbe(i, f.jacke); } else geschnitten = true; }
    else if (!warm && b === 'riemen') { const h = (1 - fest) * (d0.rumpf ? d0.rumpf + 0.010 : 0); u.set(v.x * 0.35, v.y - Math.min(v.y, l.auge - 0.36), v.z).normalize(); v.addScaledVector(u, h); }
    else if (b === 'hose' && frei) {
      const saum = s.knie.y + (o.hosenart === 'rock' ? 0.16 : 0.10); socke[i] = v.y < s.knie.y - 0.03 && o.hosenart === 'shorts' ? s.fuss.y + 0.075 - v.y : NaN;
      if (v.y < saum) {
        const unter = v.y < s.knie.y; anlegen(i, unter ? s.knie : s.hueft, unter ? s.fuss : s.knie, unter ? wade : (t) => mische(0.075, 0.052, S(t, 0.4, 1)));
        if (o.hosenart === 'rock') { zwang[i] = 3; farbe(i, f.hose.map((x) => x * 0.35 + 5) as Ton); }
        else if (v.y < s.fuss.y + 0.075) { zwang[i] = 2; farbe(i, [190, 188, 182]); } else { zwang[i] = 1; farbe(i, f.haut); }
        uvN![i * 2] = hautUv[0]; uvN![i * 2 + 1] = hautUv[1];
      }
    }
    if (d) { v.x += nx * d; v.y += ny * d; v.z += nzz * d; }
    v.applyMatrix4(zurueck); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', nor);
  if (uvN) { const u = new Uint16Array(uvN.length); for (let i = 0; i < u.length; i++) u[i] = Math.round(THREE.MathUtils.clamp(uvN[i], 0, 1) * 65535); g.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); }
  const schnitte: Schnittlinie[] = []; if (geschnitten) schnitte.push({ wert: armlinie, dick: 0.004 }); if (o.hosenart === 'shorts') schnitte.push({ wert: socke, dick: 0.0025 });
  return { zwang, aermel, schnitte };
}
/** Bildstelle nackter Haut: Unterarm, bei langärmeligen Körpern der Hals */
function hautstelle(g: THREE.BufferGeometry, l: Leib, ellbogen: THREE.Vector3[], bereich: (i: number) => string): [number, number] {
  const p = g.getAttribute('position'), uv = g.getAttribute('uv'), v = new THREE.Vector3(); let b = 0, d = 9;
  for (let i = 0; i < p.count; i++) { if (uv.getX(i) > 0.5 || bereich(i) !== 'haut') continue; v.fromBufferAttribute(p, i).applyMatrix4(l.raum); for (const e of ellbogen) { const q = v.distanceTo(e); if (q < d) { d = q; b = i; } } }
  return [uv.getX(b), uv.getY(b)];
}
/** Offenes Haar fällt über die Kapuze statt durch sie hindurch */
export function ueberKapuze(g: THREE.BufferGeometry, m: Mass) {
  const l = m.l, [yv, zv, yh, zh] = m.kragen, neig = THREE.MathUtils.clamp((yh - yv) / Math.max(0.05, zv - zh), 0.1, 0.5), y0 = yv + neig * (zv - l.hals.z), p = g.getAttribute('position'), n = new Float32Array(p.count * 3), v = new THREE.Vector3(), zu = l.raum.clone().invert();
  const ring = umfang(m, 0, l.hals.z, (x, y, z, a) => a !== SACK && a !== ARM && Math.abs(y - (y0 - 0.006 - neig * (z - l.hals.z))) < 0.011 && Math.hypot(x, z - l.hals.z) < 0.12, 0.045);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(l.raum); const z = v.z - l.hals.z, w = Math.atan2(v.x, z), hinten = S(-Math.cos(w), -0.75, 0.9), d = mische(0.010, 0.034, hinten), mitte = y0 - neig * z, h = (v.y - mitte) / (d * 1.7), q = Math.hypot(v.x, z);
    if (h < 1.15) { const aus = bei(ring, w) + d * 0.77 + d * (h > 0 ? Math.sqrt(Math.max(0, 1 - Math.min(1, h) ** 2)) : 1) + 0.005 + 0.012 * hinten - 0.03 * S(-h, 1, 5), voll = S(1.15 - h, 0, 0.3); if (q < aus && q > 0.01) { const f = 1 + (aus / q - 1) * voll; v.x *= f; v.z = l.hals.z + z * f; } }
    v.applyMatrix4(zu).toArray(n, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(n, 3));
}
/** Haare unter einem Hut liegen am Kopf an, darunter kommen sie weich heraus */
export function unterDenHut(g: THREE.BufferGeometry, l: Leib, kante: (z: number) => number) {
  const p = g.getAttribute('position'), n = new Float32Array(p.count * 3), v = new THREE.Vector3(), zu = l.raum.clone().invert(), s = l.schaedel, mz = (s.vorn + s.hinten) / 2, X = s.x + 0.008, Z = (s.vorn - s.hinten) / 2 + 0.008;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(l.raum); const w = S(v.y - kante(v.z), -0.03, -0.002), q = Math.hypot(v.x / X, (v.z - mz) / Z);
    if (w > 0) { const hoch = Math.max(0, (v.y - kante(v.z)) / Math.max(0.02, s.oben - kante(mz))), soll = Math.sqrt(Math.max(0.02, 1 - Math.min(1, hoch) ** 2 * 0.9)); if (q > soll) { const f = 1 + (soll / q - 1) * w; v.x *= f; v.z = mz + (v.z - mz) * f; } if (v.y > s.oben - 0.004) v.y = s.oben - 0.004; }
    v.applyMatrix4(zu).toArray(n, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(n, 3));
}

// ---------------------------------------------------------------- Teile
export interface Farben extends Stoffe { deckel: Ton; hals: Ton }
const mal = (t: Ton, f: number): Ton => [t[0] * f, t[1] * f, t[2] * f];
const GOLD = alsTon(0xc79a45), DUNKEL = alsTon(0x24272b), HELL = alsTon(0xd9d6ce);
const kopf: Halt = [['Head', 255]], nacken: Halt = [['neck_01', 70], ['spine_03', 185]];
/** Unterkante der Kopfbedeckung über den Augen, je Tiefe z. Darüber verschwinden die Haare */
export function hutkante(l: Leib, art?: string): ((z: number) => number) | null {
  const s = l.schaedel, mz = (s.vorn + s.hinten) / 2;
  if (art === 'haube') return (z) => l.auge + 0.038 + 0.3 * (z - mz);
  if (art === 'kappe' || art === 'kappe2') return (z) => l.auge + 0.052 + (art === 'kappe' ? 0.16 : 0.10) * (z - mz);
  if (art === 'fischer') return (z) => l.auge + 0.05 + 0.14 * (z - mz);
  return null;
}
export function teile(m: Mass, o: Aufmachung, f: Farben, uv: [number, number], fern: boolean, warm: boolean, offen: boolean, tuch: boolean): Teil[] {
  const T: Teil[] = [], l = m.l, h = l.hals, s = l.schaedel, mz = (s.vorn + s.hinten) / 2, N = fern ? 12 : 32, A = l.auge, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const [yv, zv, yh, zh] = m.kragen, neig = THREE.MathUtils.clamp((yh - yv) / Math.max(0.05, zv - zh), 0.1, 0.5), yHals = yv + neig * (zv - h.z),
    ringBei = (hoeher: number, weit: number) => umfang(m, 0, h.z, (x, y, z, a) => a !== SACK && a !== ARM && Math.abs(y - (yHals + hoeher - neig * (z - h.z))) < 0.011 && Math.hypot(x, z - h.z) < weit, 0.045), ring = ringBei(-0.006, 0.12), ringO = ringBei(0.032, 0.085), hals = (w: number) => bei(ring, w),
    /** eng = 0 am Ausschnitt, 1 am Hals darüber */ aufHals = (w: number, aus: number, y: number, eng = 0): P3 => { const q = mische(hals(w), Math.min(hals(w), bei(ringO, w) + 0.004), eng) + aus, z = Math.cos(w) * q; return [Math.sin(w) * q, yHals + y - neig * z, h.z + z]; };
  const B = (b: Bahn) => T.push(bahn(m, uv, b)), wie = (p: P3) => wieDort(m, ...p);
  const schnitt = warm ? 'winter' : o.schnitt ?? 'shirt';
  // Oberteil
  if (schnitt === 'hoodie') {
    const K = fern ? 5 : 10;
    B({ R: K, N, zu: true, stoff: 0, ton: (r) => mal(f.jacke, r > K * 0.15 && r < K * 0.4 ? 0.8 : 0.97), halt: nacken, punkt: (r, i) => { const w = (i / N) * RUND, a = (r / K) * RUND, hinten = S(-Math.cos(w), -0.75, 0.9), d = mische(0.010, 0.034, hinten), p = aufHals(w, d * 0.75 + 0.002 + Math.cos(a) * d, 0, 0.35); return [p[0], p[1] + Math.sin(a) * d * mische(1.1, 1.5, hinten) - 0.012 * hinten + 0.004 * Math.sin(w * 6) * hinten, p[2] - 0.012 * hinten]; } });
    if (!fern) {
      for (const x of [-0.024, 0.024]) { const oben = yHals - neig * hals(0) - 0.002, weg = Array.from({ length: 9 }, (_, i) => { const y = oben - (0.095 * i) / 8; return V(x * (1 + i * 0.03), y, brust(m, x, y) + (i > 1 ? 0.005 : 0.016 - i * 0.005)); }); T.push(rohr(m, uv, weg, (t) => (t > 0.92 ? 0.0032 : 0.0021), wie, HELL, STOFF.strick)); }
      const y0 = m.saum + 0.045, y1 = y0 + 0.155;
      B({ R: 6, N: 14, stoff: 0, aussen: [0, 0, 1], ton: (r, i) => mal(f.jacke, i < 1 || i > 13 || r > 5 ? 0.72 : 0.93), halt: wie, punkt: (r, i) => { const t = r / 6, y = mische(y0, y1, t), b = mische(0.128, 0.082, S(t, 0.25, 1)), x = (i / 14 - 0.5) * 2 * b, rand = r === 0 || i === 0 || i === 14; return [x, y, brust(m, x, y) + (rand ? 0.0005 : 0.008)]; } });
    }
  } else if (schnitt === 'hemd') {
    const g = 0.17, reihen = [[0, -0.012, 0], [0.008, 0.004, 0.9], [0.007, 0.024, 1], [0.013, 0.027, 1], [0.030, -0.001, 1]];
    B({ R: 4, N, stoff: 0, beide: true, halt: nacken, ton: (r) => mal(f.jacke, r < 2 ? 0.85 : 1), punkt: (r, i) => { const w = g + (i / N) * (RUND - 2 * g), spitz = S(Math.cos(w), 0.72, 0.97), [aus, y, eng] = reihen[r], z = r === 4 ? spitz : 0; const p = aufHals(w, aus + z * 0.010, y - z * 0.034, eng); if (r === 4 && p[2] > 0) p[2] = Math.max(p[2], brust(m, p[0], p[1]) + 0.005); return p; } });
  } else if (schnitt === 'strick' || schnitt === 'jacke' || schnitt === 'college') {
    const reihen: P3[] = schnitt === 'strick' ? [[0, -0.014, 0], [0.012, 0.003, 0.9], [0.007, 0.040, 1], [0.010, 0.046, 1], [0.015, 0.041, 1], [0.018, 0.012, 1], [0.013, 0.004, 1]] : schnitt === 'jacke' ? [[0, -0.014, 0], [0.012, 0.004, 0.9], [0.010, 0.038, 1], [0.006, 0.040, 1], [0.004, 0.018, 1]] : [[0, -0.014, 0], [0.013, 0.003, 0.85], [0.012, 0.020, 1], [0.008, 0.024, 1], [0.004, 0.010, 1]];
    const auf = schnitt === 'college' && offen ? 0.34 : 0; // über dem offenen Hemdkörper bleibt das Bündchen vorn offen
    B({ R: reihen.length - 1, N, zu: !auf, beide: true, stoff: schnitt === 'jacke' ? STOFF.jacke : STOFF.strick, halt: nacken, ton: (r) => (schnitt === 'college' && r ? f.zweit : f.jacke), punkt: (r, i) => aufHals(auf + (i / N) * (RUND - 2 * auf), ...reihen[r]) });
  }
  // Hose und Rock
  if (o.hosenart === 'rock' || o.hosenart === 'shorts') {
    const bein = (x: number, y: number, z: number, a: number) => a === BEIN || a === RUMPF, R = fern ? 4 : 9;
    if (o.hosenart === 'rock') {
      const oben = m.saum + 0.03, knie = m.ort('calf_l').y, unten = knie + 0.085, cz = m.ort('pelvis').z, seite = Math.sign(m.ort('thigh_l').x), ringe: number[][] = [];
      for (let r = 0; r <= R; r++) { const y = mische(oben, unten, r / R), u = umfang(m, 0, cz, (x, q, z, a) => bein(x, q, z, a) && Math.abs(q - y) < 0.022, 0.07); ringe.push(r ? u.map((x, i) => Math.max(x, ringe[r - 1][i] * 0.985)) : u); }
      B({ R, N: fern ? 16 : 48, zu: true, beide: true, stoff: STOFF.hose, ton: (r, i) => mal(f.hose, (r === R ? 0.86 : 1) * (1 - 0.1 * (r / R) * Math.sin((i / (fern ? 16 : 48)) * RUND * 11))), halt: (p, r) => { const t = S(r / R, 0, 0.75) * 0.88, x = S(p[0] * seite, -0.07, 0.07); return [['pelvis', 1 - t], ['thigh_l', t * x], ['thigh_r', t * (1 - x)]]; },
        punkt: (r, i) => { const w = (i / (fern ? 16 : 48)) * RUND, t = r / R, q = (bei(ringe[r], w) + 0.004 + 0.008 * S(t, 0, 0.15) + 0.034 * t) * (1 + 0.035 * t * Math.sin(w * 11)); return [Math.sin(w) * q, mische(oben, unten, t), cz + Math.cos(w) * q]; } });
    } else for (const c of ['l', 'r'] as const) {
      const hueft = m.ort('thigh_' + c), knie = m.ort('calf_' + c), unten = knie.y + 0.055, oben = mische(knie.y, hueft.y, 0.72), seite = Math.sign(hueft.x), achse = (y: number) => { const t = (y - knie.y) / (hueft.y - knie.y); return [mische(knie.x, hueft.x, t), mische(knie.z, hueft.z, t)]; }, Q = fern ? 3 : 10;
      const ringe = Array.from({ length: Q + 1 }, (_, r) => { const y = mische(oben, unten, r / Q), [x, z] = achse(y); return umfang(m, x, z, (px, py, pz, a) => a === BEIN && px * seite > 0 && Math.abs(py - y) < 0.022, 0.05); });
      B({ R: Q + 1, N: fern ? 10 : 24, zu: true, stoff: STOFF.hose, beide: true, ton: (r) => mal(f.hose, r >= Q ? 0.85 : 1), halt: [['thigh_' + c, 255]], punkt: (r, i) => { const t = Math.min(1, r / Q), w = (i / (fern ? 10 : 24)) * RUND, y = mische(oben, unten, t) - (r > Q ? 0.003 : 0), [x, z] = achse(y), innen = S(-Math.sin(w) * seite, 0.2, 0.9), q = Math.max(bei(ringe[Math.min(r, Q)], w), bei(ringe[0], w) * 0.9) - 0.012 + (0.020 + 0.014 * t) * (1 - 0.4 * innen) * S(t, 0, 0.6) - (r > Q ? 0.004 : 0); return [x + Math.sin(w) * q, y, z + Math.cos(w) * q]; } });
    }
  }
  // Hals
  if (!tuch) {
    if (o.hals === 'schal') T.push({ g: schal(l, f.hals, uv, fern, offen), stoff: STOFF.strick });
    else if (o.hals === 'halstuch') {
      const K = fern ? 4 : 7; B({ R: K, N, zu: true, stoff: STOFF.hose, halt: nacken, ton: (r, i) => mal(f.hals, 0.9 + 0.1 * Math.sin(i * 1.7 + r)), punkt: (r, i) => { const w = (i / N) * RUND, a = (r / K) * RUND, d = 0.011; return aufHals(w, d + 0.012 + Math.cos(a) * d * 0.8, Math.sin(a) * d * 1.3 + 0.004 + 0.003 * Math.sin(w * 3), 0.7); } });
      if (!fern) B({ R: 7, N: 10, stoff: STOFF.hose, aussen: [0, 0, 1], halt: wie, ton: (r, i) => mal(f.hals, (r + i) % 2 ? 1 : 0.93), punkt: (r, i) => { const t = r / 7, b = 0.075 * (1 - t) + 0.003, x = (i / 10 - 0.5) * 2 * b, y = yHals - neig * hals(0) + 0.006 - 0.125 * t + 0.03 * (Math.abs(x) / 0.08); return [x, y, brust(m, x, y) + 0.008 + 0.006 * (1 - t)]; } });
    } else if (o.hals === 'kette' && !fern && !warm) {
      const kragen = schnitt === 'strick' || schnitt === 'jacke' || schnitt === 'hoodie' || schnitt === 'college' ? 0.014 : 0.003, ab = schnitt === 'shirt' || schnitt === 'lang' || schnitt === 'hemd' ? 0.045 : 0.12, L = 48;
      const weg = Array.from({ length: L + 1 }, (_, i) => { const w = (i / L) * RUND, c = S(Math.cos(w), -0.1, 1), p = aufHals(w, kragen * 1.4, 0.010 - ab * c * c, 0.85); p[0] *= 1 - 0.25 * S(c, 0.1, 0.8); p[2] = mische(p[2], brust(m, p[0], p[1]) + 0.004, S(Math.cos(w), 0.2, 0.7)); return V(...p); });
      T.push(rohr(m, uv, weg, 0.0015, wie, GOLD, STOFF.hart, true, 5)); const u = weg[0].clone(); u.y -= 0.009; u.z += 0.002; T.push(drehteil(m, uv, u, V(0, 0.15, 1), [[0.0001, 0.002], [0.007, 0.002], [0.008, 0], [0.007, -0.002]], 12, wie([u.x, u.y, u.z]), GOLD, STOFF.hart));
    } else if (o.hals === 'kopfhoerer' && o.deckel !== 'kopfhoerer') {
      const aus = schnitt === 'hoodie' || warm ? 0.032 : 0.014, w0 = 1.05, weg = Array.from({ length: 15 }, (_, i) => { const w = w0 + (i / 14) * (RUND - 2 * w0), p = aufHals(w, aus, 0.006 + 0.012 * S(-Math.cos(w), 0, 1)); return V(...p); });
      T.push(rohr(m, uv, weg, 0.0062, nacken, DUNKEL, STOFF.hart, false, 6));
      for (const p of [weg[0], weg[14]]) { const x = Math.sign(p.x), o1 = V(p.x + x * 0.004, p.y - 0.022, p.z + 0.018); o1.z = Math.max(o1.z, brust(m, o1.x, o1.y) + 0.016); muschel(o1, V(x * 0.55, 0.1, 0.85), nacken); }
    }
  }
  function muschel(o1: THREE.Vector3, achse: THREE.Vector3, halt: Halt) { T.push(drehteil(m, uv, o1, achse, [[0.0001, -0.013], [0.024, -0.013], [0.033, -0.008], [0.035, 0], [0.031, 0.005], [0.030, 0.011], [0.022, 0.014], [0.0001, 0.014]], fern ? 8 : 20, halt, (r) => (r < 4 ? mal(DUNKEL, 0.7) : r > 4 ? f.deckel : DUNKEL), STOFF.hart)); }
  // Kopf
  const art = tuch ? 'keiner' : o.deckel ?? 'keiner', kante = hutkante(l, art);
  if (kante) {
    const X = s.x + 0.012, Z = (s.vorn - s.hinten) / 2 + 0.012, K = fern ? 5 : 10, y0 = kante(mz), H = s.oben + (art === 'haube' ? 0.024 : art === 'kappe' || art === 'kappe2' ? 0.014 : 0.012) - y0, stoff = art === 'haube' ? STOFF.strick : STOFF.hose, voll = art === 'haube' ? 0.75 : art === 'fischer' ? 0.42 : 0.62;
    const rand: [number, number][] = art === 'haube' ? [[-0.012, -0.006], [0.006, -0.009], [0.011, 0], [0.011, 0.034], [0.003, 0.042]] : [[-0.010, 0.004], [0.001, -0.001], [0.002, 0.004]], w0 = Math.asin(Math.min(0.9, (rand[rand.length - 1][1] + 0.008) / H));
    const steig = (kante(mz + 1) - y0), M = fern ? 14 : 40, naehte = art === 'haube' ? 0 : 6;
    B({ R: rand.length + K - 1, N: M, zu: true, stoff, halt: kopf, ton: (r, i) => { const nah = naehte ? Math.abs(((i / M) * naehte + 0.5) % 1 - 0.5) * M / naehte : 9; return mal(f.deckel, art === 'haube' ? (i % 2 ? 0.82 : 1) * (r < rand.length ? 0.86 : 1) : (nah < 0.6 && !fern ? 0.8 : 1) * (r < 2 ? 0.85 : 1)); },
      punkt: (r, i) => { const w = (i / M) * RUND, unten = r < rand.length, c = unten ? 0 : w0 + ((r - rand.length + 1) / K) * (Math.PI / 2 - w0), q = unten ? 1 : Math.pow(Math.cos(c), voll), aus = unten ? rand[r][0] : 0.003 * (1 - (r - rand.length) / K), x = Math.sin(w) * (X * q + aus), z = Math.cos(w) * (Z * q + aus); return [x, y0 + (unten ? rand[r][1] : H * Math.sin(c)) + steig * z * (1 - (unten ? 0 : Math.sin(c))), mz + z]; } });
    if (art === 'kappe' || art === 'kappe2') {
      const vor = art === 'kappe' ? 1 : -1, D = 5, E = fern ? 6 : 16; B({ R: D, N: E, beide: true, aussen: [0, 1, 0], stoff, halt: kopf, ton: (r) => mal(f.deckel, r === D ? 0.75 : 0.9), punkt: (r, i) => { const w = (i / E - 0.5) * 2.05, t = r / D, x0 = Math.sin(w) * X, z0 = Math.cos(w) * Z, lang = 0.068 * Math.pow(Math.max(0, Math.cos(w * 1.5)), 0.55) * t, z = z0 + lang; return [x0 * (1 + 0.02 * t), y0 + 0.003 + steig * z0 * vor - 0.016 * t * t - 0.018 * Math.sin(w) ** 2 * (0.4 + t), mz + z * vor]; } });
      if (!fern) T.push(kugel(m, uv, V(0, y0 + H + 0.001, mz), 0.0065, kopf, mal(f.deckel, 0.85), stoff));
    } else if (art === 'fischer') B({ R: 4, N: M, zu: true, beide: true, aussen: [0, 1, 0], stoff, halt: kopf, ton: (r) => mal(f.deckel, r === 4 ? 0.8 : r % 2 ? 0.93 : 1), punkt: (r, i) => { const w = (i / M) * RUND, t = r / 4, x = Math.sin(w) * (X + 0.001 + 0.048 * t), z = Math.cos(w) * (Z + 0.001 + 0.048 * t); return [x, y0 + 0.003 + steig * z - 0.036 * t, mz + z]; } });
  } else if (art === 'band') {
    const y0 = A + 0.05, st = 0.25, huelle = umfang(m, 0, mz, (x, y, z, a) => a === KOPF && Math.abs(y - (y0 + 0.018 + st * (z - mz))) < 0.022, 0.05, true), reihen = [[-0.003, 0], [0.003, 0.003], [0.0045, 0.018], [0.003, 0.033], [-0.003, 0.036]];
    B({ R: 4, N, zu: true, stoff: STOFF.strick, halt: kopf, ton: (r, i) => mal(f.deckel, i % 2 ? 0.88 : 1), punkt: (r, i) => { const w = (i / N) * RUND, q = bei(huelle, w) + reihen[r][0], z = Math.cos(w) * q; return [Math.sin(w) * q, y0 + reihen[r][1] + st * z, mz + z]; } });
  } else if (art === 'reif' || art === 'kopfhoerer') { // Bogen von Ohr zu Ohr über Kopf und Haar
    const my = A + 0.02, zp = art === 'reif' ? mz + 0.03 : mz + 0.004, bogen = 25, q = new Array<number>(bogen).fill(0), ende = art === 'reif' ? 1.55 : 1.66;
    const miss = (x: number, y: number, z: number) => { if (Math.abs(z - zp) > 0.016) return; const w = Math.atan2(x, y - my); if (Math.abs(w) > ende + 0.06) return; const e = Math.round(((w / ende + 1) / 2) * (bogen - 1)); if (e >= 0 && e < bogen) q[e] = Math.max(q[e], Math.hypot(x, y - my)); };
    for (let i = 0; i < m.n; i++) if (m.art[i] === KOPF) miss(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); for (let i = 0; i < m.haar.length; i += 3) miss(m.haar[i], m.haar[i + 1], m.haar[i + 2]);
    let g = q.map((x) => Math.max(x, s.x * 0.9)); for (let k = 0; k < 3; k++) g = g.map((x, i) => Math.max(k ? 0 : x, ((g[i - 1] ?? x) + 2 * x + (g[i + 1] ?? x)) / 4));
    const weg = g.map((r, i) => { const w = ((i / (bogen - 1)) * 2 - 1) * ende, d = r + (art === 'reif' ? 0.002 : 0.007); return V(Math.sin(w) * d, my + Math.cos(w) * d, zp); });
    if (art === 'reif') T.push(rohr(m, uv, weg, 0.0075, kopf, f.deckel, STOFF.strick, false, 6, 0.4, V(0, 0, 1)));
    else {
      T.push(rohr(m, uv, weg, 0.0085, kopf, DUNKEL, STOFF.hart, false, 6, 0.6, V(0, 0, 1)));
      for (const c of ['l', 'r'] as const) { const x = Math.sign(m.ohr[c].x), aus = Math.max(Math.abs(m.ohr[c].x), Math.abs(weg[x > 0 ? bogen - 1 : 0].x) - 0.006); muschel(V(x * (aus + 0.006), m.ohr[c].y - 0.002, zp), V(x, 0, 0), kopf); }
    }
  }
  // Gesicht und Schmuck
  if (o.brille && o.brille !== 'keine' && m.augen.length === 2) {
    const [a, b] = m.augen, ab = Math.abs(a[0] - b[0]), eckig = o.brille !== 'rund', rx = ab * (eckig ? 0.42 : 0.38), ry = ab * (eckig ? 0.30 : 0.36), dunkel = o.brille === 'sonne', ton = dunkel ? alsTon(0x17191c) : o.brille === 'rund' ? alsTon(0x6d5a45) : alsTon(0x23201e), hochz = eckig ? 0.55 : 1, z0 = a[2] + (eckig ? 0.029 : 0.025), y = a[1] - 0.003, form = (w: number, x: number): THREE.Vector3 => { const q = (c: number) => Math.sign(c) * Math.abs(c) ** hochz; const px = x + q(Math.sin(w)) * rx; return V(px, y + q(Math.cos(w)) * ry, z0 - 0.10 * Math.max(0, Math.abs(px) - ab * 0.35)); };
    for (const [x] of m.augen) {
      if (!fern) T.push(rohr(m, uv, Array.from({ length: 33 }, (_, i) => form((i / 32) * RUND, x)), eckig ? 0.0019 : 0.0013, kopf, ton, STOFF.hart, true, 6, 1, V(0, 0, 1)));
      if (dunkel) B({ R: 1, N: fern ? 10 : 24, zu: true, stoff: STOFF.hart, aussen: [0, 0, 1], halt: kopf, ton: (r) => (r ? alsTon(0x101316) : alsTon(0x2a2f33)), punkt: (r, i) => { const p = form((i / (fern ? 10 : 24)) * RUND, x); return r ? [p.x, p.y, p.z] : [x, y, z0 + 0.001]; } });
      if (!fern) { const sx = Math.sign(x), ohr = m.ohr[(m.ohr.l.x > 0) === (sx > 0) ? 'l' : 'r'], vorn = form((sx * Math.PI) / 2.3, x), aus = Math.max(Math.abs(ohr.x) - 0.006, Math.abs(vorn.x) + 0.001); T.push(rohr(m, uv, [vorn, V(sx * mische(Math.abs(vorn.x), aus, 0.5), vorn.y + 0.001, vorn.z - 0.022), V(sx * mische(Math.abs(vorn.x), aus, 0.9), vorn.y, (vorn.z + ohr.z) / 2), V(sx * (aus - 0.004), vorn.y - 0.001, ohr.z + 0.008), V(sx * (aus - 0.012), vorn.y - 0.004, ohr.z - 0.002)], eckig ? 0.0017 : 0.0012, kopf, ton, STOFF.hart, false, 5)); }
    }
    if (!fern) { const x = ab / 2 - rx; T.push(rohr(m, uv, [V(-x, y + 0.004, z0), V(0, y + 0.007, z0 + 0.002), V(x, y + 0.004, z0)], 0.0014, kopf, ton, STOFF.hart, false, 5)); }
  }
  if (!fern && !tuch && o.ohr && o.ohr !== 'nichts' && art !== 'kopfhoerer') for (const c of ['l', 'r'] as const) {
    const e = m.ohr[c], x = Math.sign(e.x); let p = V(e.x, e.y, e.z), tief = 9; // Ohrläppchen: tiefster Punkt der Ohrmuschel
    for (let i = 0; i < m.n; i++) if (m.art[i] === KOPF && m.P[i * 3] * x > Math.abs(e.x) - 0.014 && Math.abs(m.P[i * 3 + 2] - e.z) < 0.03 && m.P[i * 3 + 1] > A - 0.062 && m.P[i * 3 + 1] < tief) { tief = m.P[i * 3 + 1]; p = V(m.P[i * 3], tief, m.P[i * 3 + 2]); }
    p.y += 0.004; p.x += x * 0.0015;
    if (o.ohr === 'stecker') T.push(kugel(m, uv, p, 0.0034, kopf, GOLD, STOFF.hart)); else T.push(rohr(m, uv, Array.from({ length: 21 }, (_, i) => { const w = (i / 20) * RUND; return V(p.x, p.y - 0.011 + Math.cos(w) * 0.012, p.z + Math.sin(w) * 0.012); }), 0.0012, kopf, GOLD, STOFF.hart, true, 5, 1, V(1, 0, 0)));
  }
  if (!fern && !warm) {
    const langarm = schnitt !== 'shirt';
    const reif = (c: 'l' | 'r', t: number, dick: number, breit: number, ton: Ton, stoff: number) => {
      const e = m.ort('lowerarm_' + c), hd = m.ort('hand_' + c), ax = hd.clone().sub(e), L = ax.length(); ax.normalize(); const o1 = e.clone().addScaledVector(ax, L * t), sx = Math.sign(hd.x), a = V(sx, 0.9, 0); a.addScaledVector(ax, -a.dot(ax)).normalize(); const b1 = V(0, 0, 0).crossVectors(ax, a), r = new Array<number>(16).fill(0), v = V(0, 0, 0), halt: Halt = t > 0.97 ? [['lowerarm_' + c, 150], ['hand_' + c, 105]] : [['lowerarm_' + c, 255]];
      for (let i = 0; i < m.n; i++) { if (m.art[i] !== ARM) continue; v.set(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]).sub(o1); if (Math.abs(v.dot(ax)) > 0.014 || v.lengthSq() > 0.006) continue; const x = v.dot(a), y = v.dot(b1), k = Math.round((Math.atan2(y, x) / RUND) * 16 + 16) % 16; r[k] = Math.max(r[k], Math.hypot(x, y)); }
      let q = r.map((x) => Math.max(x, 0.02)); for (let k = 0; k < 2; k++) q = q.map((x, i) => Math.max(k ? 0 : x, (q[(i + 1) % 16] + 2 * x + q[(i + 15) % 16]) / 4)); const an = (w: number, aus: number, h1: number) => o1.clone().addScaledVector(ax, h1).addScaledVector(a, Math.cos(w) * (bei(q, w) + aus)).addScaledVector(b1, Math.sin(w) * (bei(q, w) + aus)), rand: [number, number][] = [[-0.001, -breit], [dick, -breit], [dick, breit], [-0.001, breit]];
      T.push(bahn(m, uv, { R: 3, N: 24, zu: true, stoff, halt, ton, punkt: (k, i) => { const p = an((i / 24) * RUND, rand[k][0], rand[k][1]); return [p.x, p.y, p.z]; } }));
      return { p: an(0, dick * 0.5, 0), a, halt };
    };
    if (langarm) for (const c of ['l', 'r'] as const) reif(c, schnitt === 'hemd' ? 0.93 : 0.92, schnitt === 'hemd' ? 0.002 : 0.0035, schnitt === 'hemd' ? 0.024 : 0.026, schnitt === 'college' ? f.zweit : mal(f.jacke, 0.93), schnitt === 'hemd' ? 0 : STOFF.strick);
    if (o.arm === 'uhr' || o.arm === 'beides') { const u = reif('l', langarm ? 1.05 : 0.93, 0.003, 0.0085, DUNKEL, STOFF.nylon); T.push(drehteil(m, uv, u.p, u.a, [[0.018, -0.002], [0.0185, 0.004], [0.0165, 0.0065], [0.0155, 0.0062], [0.0001, 0.0062]], 20, u.halt, (r) => (r < 3 ? alsTon(0x9aa0a6) : alsTon(0x15181b)), STOFF.hart)); }
    if (o.arm === 'baender' || o.arm === 'beides') [[0.86, f.zweit], [0.905, GOLD], [0.95, f.deckel]].forEach(([t, ton]) => reif('r', (t as number) + (langarm ? 0.165 : 0), 0.0032, 0.0026, ton as Ton, STOFF.strick));
  }
  return T;
}
