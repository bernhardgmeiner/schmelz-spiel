// Der Uhu vom Dach. Am Haus sitzt er als Kunststoff-Attrappe auf der Dachkante und soll Tauben fernhalten. Im Eulenflug (spiel/eulenflug.ts) fliegt er.
// Alles aus Code: ein Körper, darauf einzelne Federn wie Dachziegel, dazu Schwingen mit gebänderten Schwungfedern. Vorn ist -z, der Rumpf liegt in Flughaltung.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pseudoZufall } from './bauer';

type V3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const F = { ocker: 0xa87b45, hell: 0xcba66c, dunkel: 0x2e2118, braun: 0x5d4228, grau: 0x8c7a62, weiss: 0xe4dac6, bauch: 0xbd9152 };
const farbe = (h: number) => new THREE.Color(h);

/** Sammelt Dreiecke mit Farbe und Normale */
class Netz {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  ecke(o: THREE.Vector3, n: THREE.Vector3, f: THREE.Color) { this.p.push(o.x, o.y, o.z); this.n.push(n.x, n.y, n.z); this.c.push(f.r, f.g, f.b); return this.p.length / 3 - 1; }
  /**
   * Eine Feder: Wurzel o, Richtung d, auf der Fläche mit der Normale n. Länge l, größte Breite b, krumm = so weit senkt sich die Spitze.
   * ton(u, v): Farbe an der Stelle u (0 Wurzel, 1 Spitze) und v (-1 bis 1 quer). hart: jedes Feld eine eigene Farbe, für scharfe Bänder.
   */
  feder(o: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, l: number, b: number, ton: (u: number, v: number) => THREE.Color, k = 4, krumm = 0.08, hart = false, spitz = 0.3) {
    const q = d.clone().cross(n).normalize(), P = (u: number, v: number) => o.clone().addScaledVector(d, l * u).addScaledVector(n, 0.004 - krumm * l * u * u - Math.abs(v) * b * 0.1).addScaledVector(q, v * b * 0.5 * Math.min(1, 0.35 + u * 2.6) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, u - (1 - spitz)) / spitz, 2) * (0.93 - 0.05 * (1 - Math.abs(v))))));
    const N = (v: number) => n.clone().addScaledVector(q, v * 0.28).normalize();
    if (!hart) {
      const r: number[][] = []; for (let i = 0; i <= k; i++) { const u = i / k; r.push([-1, 0, 1].map((v) => this.ecke(P(u, v), N(v), ton(u, v)))); }
      for (let i = 0; i < k; i++) for (let j = 0; j < 2; j++) this.i.push(r[i][j], r[i][j + 1], r[i + 1][j], r[i][j + 1], r[i + 1][j + 1], r[i + 1][j]); return;
    }
    for (let i = 0; i < k; i++) for (let j = 0; j < 2; j++) { const u0 = i / k, u1 = (i + 1) / k, v0 = j - 1, v1 = j, f = ton((u0 + u1) / 2, (v0 + v1) / 2), a = [[u0, v0], [u0, v1], [u1, v0], [u1, v1]].map(([u, v]) => this.ecke(P(u, v), N(v), f)); this.i.push(a[0], a[1], a[2], a[1], a[3], a[2]); }
  }
  /** Glatter Körper aus Ringen: punkt(t, w) liefert den Ort, Normalen ergeben sich aus der Form */
  huelle(punkt: (t: number, w: number) => THREE.Vector3, ton: (t: number, w: number) => THREE.Color, nt = 12, nw = 20) {
    const g = new THREE.BufferGeometry(), p: number[] = [], c: number[] = [], ix: number[] = [];
    for (let i = 0; i <= nt; i++) for (let j = 0; j <= nw; j++) { const w = (j / nw) * Math.PI * 2, q = punkt(i / nt, w), f = ton(i / nt, w); p.push(q.x, q.y, q.z); c.push(f.r, f.g, f.b); }
    for (let i = 0; i < nt; i++) for (let j = 0; j < nw; j++) { const a = i * (nw + 1) + j, b = a + nw + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); this.dazu(g);
  }
  dazu(g: THREE.BufferGeometry, m?: THREE.Matrix4, f?: THREE.Color) {
    if (m) g.applyMatrix4(m); const v = this.p.length / 3, n = g.getAttribute('position').count; this.p.push(...(g.getAttribute('position').array as Float32Array)); this.n.push(...(g.getAttribute('normal').array as Float32Array));
    const c = g.getAttribute('color'); if (c && !f) this.c.push(...(c.array as Float32Array)); else { const q = f ?? farbe(0xffffff); for (let i = 0; i < n; i++) this.c.push(q.r, q.g, q.b); }
    if (g.index) for (const i of g.index.array) this.i.push(i + v); else for (let i = 0; i < n; i++) this.i.push(i + v);
  }
  fertig() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}

// ---------- Rumpf: t = 0 am Hals (vorn), 1 am Bürzel (hinten); w = 0 rechts, Viertel oben (Rücken), drei Viertel unten (Bauch) ----------
const LANG = 0.37;
const dicke = (t: number) => { t = Math.max(0, t); const s = Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.86 + 0.14), 0.86)); return 0.03 + 0.09 * Math.pow(Math.max(0, s), 0.6); };
const rumpfP = (t: number, w: number, auf = 0) => { const r = dicke(t) + auf; return V(Math.cos(w) * r * 1.04, Math.sin(w) * r * (Math.sin(w) < 0 ? 1.02 : 0.86) - 0.012 * Math.sin(Math.PI * t), -0.15 + t * LANG); };
const rumpfN = (t: number, w: number) => { const e = 0.01, a = rumpfP(Math.min(1, t + e), w).sub(rumpfP(Math.max(0, t - e), w)), b = rumpfP(t, w + e).sub(rumpfP(t, w - e)); return b.cross(a).normalize(); };
/** wie viel Rücken: 1 oben, 0 am Bauch */
const ruecken = (w: number) => THREE.MathUtils.smoothstep(Math.sin(w), -0.25, 0.3);

function rumpf(fein: boolean): THREE.BufferGeometry {
  const z = new Netz(), r = pseudoZufall(31), du = farbe(F.dunkel), br = farbe(F.braun), oc = farbe(F.ocker), ba = farbe(F.bauch), he = farbe(F.hell), we = farbe(F.weiss);
  const grund = (t: number, w: number) => { const k = ruecken(w), f = ba.clone().lerp(he, 0.25).lerp(br, k); if (!fein) f.multiplyScalar(0.72 + 0.5 * Math.abs(Math.sin(w * 11 + Math.sin(t * 34) * 2)) * (0.5 + 0.5 * Math.sin(t * 46))); return f; };
  z.huelle((t, w) => (t ? rumpfP(t, w, fein ? -0.006 : 0.004) : V(0, 0, -0.158)), grund, 16, 24);
  if (fein) for (let i = 15; i >= 0; i--) {
    const t = -0.02 + i * 0.065, um = Math.max(7, Math.round((dicke(Math.max(0, t)) * 6.3) / 0.033));
    for (let j = 0; j < um; j++) {
      const w = ((j + (i % 2) * 0.5 + (r() - 0.5) * 0.35) / um) * Math.PI * 2, k = ruecken(w), n = rumpfN(Math.max(0, t), w), o = rumpfP(t, w, 0.001), d = rumpfP(Math.min(1.05, t + 0.05), w).sub(o).normalize().addScaledVector(n, 0.12).normalize();
      const L = (0.06 + 0.018 * t) * (0.9 + r() * 0.25), B = 0.036 + 0.008 * k, heller = 0.86 + r() * 0.3, brust = 1 - THREE.MathUtils.smoothstep(t, 0.15, 0.5), a = ba.clone().lerp(he, r() * 0.5).multiplyScalar(heller), kehle = k < 0.1 && t < 0;
      // Brust: kräftige dunkle Schaftstriche. Bauch: feine Querbänder. Rücken: dunkel mit ockerfarbenen Flecken am Rand
      z.feder(o, d, n, L, B, (u, v) => {
        if (kehle) return we.clone().lerp(he, 0.35 + 0.5 * u);
        const vorn = Math.abs(v) < 0.5 ? a.clone().lerp(du, u > 0.3 ? 0.4 + brust * 0.5 : 0.1) : a.clone().multiplyScalar(u > 0.9 ? 1.12 : 0.96); if (Math.abs(v) >= 0.5 && Math.round(u * 4) % 2 === 1) vorn.lerp(br, 0.35 * (1 - brust));
        const hinten = Math.abs(v) < 0.5 ? du.clone().multiplyScalar(heller) : (Math.round(u * 4) % 2 ? oc : br).clone().multiplyScalar(heller); return vorn.lerp(hinten, k);
      }, 5, 0.05, false, 0.24);
    }
  }
  return z.fertig();
}

/** Stoß: zehn gebänderte Federn, leicht gefächert. Ursprung am Bürzel */
function stoss(): THREE.BufferGeometry {
  const z = new Netz(), oc = farbe(F.ocker), du = farbe(F.dunkel);
  for (const i of [0, 9, 1, 8, 2, 7, 3, 6, 4, 5]) { const s = (i - 4.5) / 4.5, w = s * 0.3, L = 0.18 - Math.abs(s) * 0.016; z.feder(V(s * 0.03, 0.004 - Math.abs(s) * 0.012, 0), V(Math.sin(w), -0.03, Math.cos(w)).normalize(), V(-s * 0.18, 1, 0).normalize(), L, 0.052, (u, v) => (Math.floor(u * 7.5 + 0.4 + (i % 3) * 0.12) % 2 ? du.clone().lerp(farbe(F.braun), 0.3) : oc.clone().multiplyScalar(v * s > 0 ? 1.12 : 0.92)), 13, 0.05, true, 0.16); }
  for (let i = 0; i < 7; i++) { const s = (i - 3) / 3; z.feder(V(s * 0.03, 0.014, -0.03), V(s * 0.2, 0, 1).normalize(), V(-s * 0.2, 1, 0).normalize(), 0.09, 0.042, (u, v) => (Math.abs(v) < 0.5 ? farbe(F.braun) : oc.clone().multiplyScalar(0.8 + 0.3 * u)), 4, 0.1); }
  return z.fertig();
}

// ---------- Kopf: Ursprung am Hals, Gesicht nach -z ----------
const KR = 0.083;
const kopfP = (a: number, h: number, r = KR) => V(Math.sin(a) * Math.cos(h) * r * 1.08, Math.sin(h) * r * 0.93 + 0.055, -Math.cos(a) * Math.cos(h) * r * 0.94 - 0.012);
function kopf(fein: boolean): THREE.BufferGeometry {
  const z = new Netz(), r = pseudoZufall(77), du = farbe(F.dunkel), br = farbe(F.braun), oc = farbe(F.ocker), he = farbe(F.hell), we = farbe(F.weiss);
  z.huelle((t, w) => { const h = Math.PI / 2 - t * Math.PI; return V(Math.cos(w) * Math.cos(h) * KR * 1.06, Math.sin(h) * KR * 0.93 + 0.055, Math.sin(w) * Math.cos(h) * KR * 0.94 - 0.012); }, (t, w) => { const vorn = -Math.sin(w); return vorn > 0.35 && t > 0.3 ? oc.clone().lerp(he, 0.4) : br.clone().lerp(oc, 0.35 + 0.3 * Math.sin(w * 13 + t * 20)); }, 12, 20);
  // Scheitel, Nacken und Wangen
  const rund = fein ? 9 : 0; for (let i = rund; i >= 0 && fein; i--) { const h = 1.35 - i * 0.27, um = Math.max(5, Math.round(Math.cos(h) * 19)); for (let j = 0; j < um; j++) { const a = ((j + (i % 2) * 0.5) / um) * Math.PI * 2; if (Math.cos(a) > 0.52 && h < 0.72) continue; const o = kopfP(a, h), n = o.clone().sub(V(0, 0.055, -0.012)).normalize(), d = kopfP(a, h - 0.2).sub(o).addScaledVector(V(0, 0, 1), 0.01).normalize(), g = 0.85 + r() * 0.3; z.feder(o, d, n, 0.036, 0.026, (u, v) => (Math.abs(v) < 0.5 ? du : u > 0.6 ? he : oc).clone().multiplyScalar(g), 3, 0.1); } }
  // Gesichtsschleier: um jedes Auge ein Kranz feiner Federn, außen dunkel gesäumt, zur Mitte hin heller
  for (const s of [-1, 1]) {
    const m = V(s * 0.0345, 0.066, -0.0835), nach = V(s * 0.42, 0.04, -1).normalize(), x = V(0, 1, 0).cross(nach).normalize(), y = nach.clone().cross(x).normalize(), K = fein ? 30 : 16;
    for (const lage of fein ? [0, 1] : [0]) for (let i = 0; i < K; i++) {
      const w = ((i + lage * 0.5) / K) * Math.PI * 2, d = x.clone().multiplyScalar(Math.cos(w)).addScaledVector(y, Math.sin(w)), aussen = d.x * s, oben = d.y, L = (lage ? 0.03 : 0.047) * (aussen < -0.3 ? 0.62 : 1) * (oben > 0.6 ? 0.8 : 1);
      z.feder(m.clone().addScaledVector(d, 0.009).addScaledVector(nach, 0.002 + lage * 0.002), d.clone().addScaledVector(nach, -0.34).normalize(), nach.clone().addScaledVector(d, 0.3).normalize(), L, 0.0125, (u, v) => { const g = (aussen < 0 ? we.clone().lerp(he, 0.62).lerp(oc, 0.12) : he.clone().lerp(oc, 0.5)).multiplyScalar(0.9 + 0.16 * ((i % 3) - 1)); if (u < 0.15) g.lerp(du, 0.55); if (!lage && u > 0.8 && aussen > -0.1) g.lerp(du, 0.85); else if (Math.abs(v) < 0.5) g.multiplyScalar(0.9); return g; }, 4, 0.02);
    }
    // Brauen laufen in die Federohren aus
    for (let i = 0; i < 7; i++) { const t = i / 6; z.feder(V(s * (0.012 + t * 0.042), 0.094 + t * 0.02, -0.088 + t * 0.022), V(s * (0.75 - t * 0.35), 0.42 + t * 0.7, 0.35).normalize(), V(s * 0.2, 0.55, -1).normalize(), 0.03 + t * 0.016, 0.013, (u) => (u > 0.45 ? du : br).clone(), 3, 0.05); }
    for (let i = 0; i < 9; i++) { const q = (i % 3) - 1, k = Math.floor(i / 3), L = 0.078 - k * 0.014 - Math.abs(q) * 0.012; z.feder(V(s * (0.045 + q * 0.008), 0.108 - k * 0.003, -0.045 + k * 0.012), V(s * (0.42 + q * 0.16), 1, 0.28 + k * 0.16).normalize(), V(s * 0.25, 0.1, -1).normalize(), L, 0.021, (u, v) => (Math.abs(v) < 0.5 || u > 0.75 ? du : oc).clone(), 4, 0.06); }
  }
  // Borsten und weiße Kehle unter dem Schnabel
  for (let i = 0; i < 11; i++) { const s = (i - 5) / 5; z.feder(V(s * 0.02, 0.046 - Math.abs(s) * 0.004, -0.089), V(s * 0.75, -0.9, -0.1).normalize(), V(s * 0.3, 0.2, -1).normalize(), 0.021 + (1 - Math.abs(s)) * 0.008, 0.012, (u) => we.clone().lerp(he, 0.35).multiplyScalar(0.85 + 0.15 * u), 3, 0.1); }
  // Schnabel: kurz, kräftig, nach unten gebogen
  z.huelle((t, w) => { const g = t * 1.5, rr = 0.0118 * Math.pow(1 - t, 0.62); return V(Math.cos(w) * rr * 0.85, 0.066 - Math.sin(g) * 0.031 + Math.sin(w) * rr * Math.cos(g), -0.086 - Math.cos(g * 0.95) * 0.02 * Math.min(1, t * 4) - t * 0.002 + Math.sin(w) * rr * 0.5 * Math.sin(g)); }, () => farbe(0x1f1c1a), 8, 12);
  return z.fertig();
}
/** Augen: orange Iris, große schwarze Pupille, dunkler Lidrand */
function augen(): THREE.BufferGeometry {
  return mergeGeometries([-1, 1].map((s) => { const g = new THREE.SphereGeometry(0.0172, 26, 24).rotateX(-Math.PI / 2), p = g.getAttribute('position'), c: number[] = []; for (let i = 0; i < p.count; i++) { const a = Math.acos(THREE.MathUtils.clamp(-p.getZ(i) / 0.0172, -1, 1)), f = farbe(a < 0.36 ? 0x050505 : a < 0.46 ? 0xb04a08 : a < 0.82 ? 0xf08a12 : a < 0.95 ? 0xc25a0a : 0x0d0b0a); c.push(f.r, f.g, f.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g.rotateY(-s * 0.16).translate(s * 0.0345, 0.066, -0.078); }))!;
}
const lid = () => new THREE.SphereGeometry(0.0183, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);

// ---------- Angelegte Flügel in Ruhehaltung, liegen seitlich am Rumpf ----------
function angelegt(fein: boolean): THREE.BufferGeometry {
  const z = new Netz(), r = pseudoZufall(5), du = farbe(F.dunkel), br = farbe(F.braun), oc = farbe(F.ocker), he = farbe(F.hell);
  for (const s of [-1, 1]) {
    const P = (t: number, w: number, auf: number) => { const q = rumpfP(t, w, auf); q.x *= s; return q; };
    // lange Schwungfedern, darüber drei Reihen Decken
    for (let i = 0; i < 9; i++) { const w = -0.32 + i * 0.15, o = P(0.34, w, 0.012), e = P(0.98, w * 0.55 + 0.42, 0.016 + i * 0.002), d = e.sub(o), L = d.length() * 1.12; d.normalize(); const n = rumpfN(0.6, w); n.x *= s; z.feder(o, d, n, L, 0.052, (u, v) => (Math.floor(u * 8 + i * 0.5) % 2 ? du : br.clone().lerp(oc, v * s > 0 ? 0.55 : 0.25)).clone(), 12, 0.02, true, 0.18); }
    for (let k = fein ? 5 : 2; k >= 0; k--) { const t = 0.06 + k * (fein ? 0.095 : 0.2), um = 8; for (let j = 0; j < um; j++) { const w = -0.42 + (j + (k % 2) * 0.5) * 0.19, o = P(t, w, 0.02), n = rumpfN(t, w); n.x *= s; const d = P(t + 0.08, w * 0.9 + 0.03, 0.02).sub(o).normalize().addScaledVector(n, 0.1).normalize(), g = 0.85 + r() * 0.3, punkt = r() < 0.4; z.feder(o, d, n, fein ? 0.075 + k * 0.006 : 0.12, 0.04, (u, v) => (Math.abs(v) < 0.5 ? du : u > 0.55 && punkt ? he : Math.round(u * 4) % 2 ? oc : br).clone().multiplyScalar(g), 4, 0.05); } }
  }
  return z.fertig();
}

// ---------- Ausgebreitete Schwingen: Armteil bis zum Handgelenk, Handteil mit den langen Handschwingen ----------
export const ARM = 0.37, BUG = -0.075;
function schwinge(s: 1 | -1): { arm: THREE.BufferGeometry; hand: THREE.BufferGeometry } {
  const arm = new Netz(), hand = new Netz(), r = pseudoZufall(9), du = farbe(F.dunkel), br = farbe(F.braun), oc = farbe(F.ocker), he = farbe(F.hell), auf = V(0, 1, 0), unten = V(0, -1, 0);
  const band = (i: number, hell: THREE.Color, n: number) => (u: number, v: number) => (Math.floor(u * n + (i % 2) * 0.22 + i * 0.08) % 2 ? du.clone().lerp(br, 0.5) : hell.clone().lerp(br, v * s < 0 ? 0.15 : 0.5)).multiplyScalar(0.9 + 0.12 * ((i * 7) % 3 - 1) * 0.6);
  const ri = (w: number) => V(Math.sin(w) * s, 0, Math.cos(w));
  // Armschwingen, von innen nach außen; die Hinterkante ist gerundet
  for (let i = 0; i < 13; i++) { const x = 0.012 + i * 0.0295, L = 0.232 + Math.sin(i * 0.28) * 0.018; arm.feder(V(x * s, -0.0016 * (i % 3), -0.005), ri(-0.1 + i * 0.022), auf, L, 0.05, band(i, oc, 7), 13, 0.05, true, 0.14); }
  // Handschwingen: gefingert, die zweite bis vierte ist die längste
  const WL = [[0.1, 0.245], [0.2, 0.262], [0.32, 0.285], [0.45, 0.312], [0.59, 0.338], [0.74, 0.36], [0.9, 0.374], [1.06, 0.372], [1.22, 0.345], [1.37, 0.285]];
  WL.forEach(([w, L], i) => hand.feder(V((0.004 + i * 0.0085) * s, -0.0018 * i, -0.012 - i * 0.0045), ri(w), auf, L, 0.05 - i * 0.0012, band(i, he.clone().lerp(oc, 0.55), 8), 15, 0.045, true, 0.2));
  // Decken oben dunkel gefleckt, unten hell. Die Hautfalte vorn rundet die Flügelkante
  const decke = (z: Netz, von: number, bis: number, zz: number, L: number, n: number, seite: 1 | -1, w0: number, w1: number, B: number) => { for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1), g = 0.82 + r() * 0.32, punkt = r() < 0.45; z.feder(V((von + (bis - von) * t) * s, seite * (0.005 + (zz + 0.08) * -0.03) + seite * 0.006, zz), ri(w0 + (w1 - w0) * t).addScaledVector(auf, seite * 0.04).normalize(), seite > 0 ? auf : unten, L * (0.92 + r() * 0.16), B, (u, v) => (seite > 0 ? (Math.abs(v) < 0.5 ? du : u > 0.6 && punkt ? he : Math.round(u * 4) % 2 ? oc : br).clone().multiplyScalar(g) : (Math.abs(v) < 0.5 && u > 0.4 ? oc : he).clone().multiplyScalar(g)), 4, 0.08); } };
  for (const q of [1, -1] as const) { decke(arm, -0.01, ARM, -0.015, 0.115, 15, q, -0.05, 0.12, 0.044); decke(arm, -0.01, ARM, -0.042, 0.085, 17, q, -0.05, 0.15, 0.038); decke(arm, -0.015, ARM, -0.068, 0.058, 19, q, -0.05, 0.2, 0.032); decke(hand, 0, 0.1, -0.03, 0.15, 8, q, 0.12, 1.15, 0.042); decke(hand, -0.01, 0.105, -0.052, 0.095, 9, q, 0.15, 1.2, 0.036); decke(hand, -0.01, 0.1, -0.07, 0.06, 9, q, 0.2, 1.2, 0.03); }
  const rolle = (z: Netz, a: V3, e: V3, d0: number, d1: number) => z.huelle((t, w) => { const k = Math.sin(Math.PI * Math.min(1, t * 1.02)) * 0.0 + 1, d = (d0 + (d1 - d0) * t) * k * (t > 0.97 ? 0.4 : 1); return V((a[0] + (e[0] - a[0]) * t) * s, a[1] + (e[1] - a[1]) * t + Math.sin(w) * d * 0.55, a[2] + (e[2] - a[2]) * t + Math.cos(w) * d); }, (t, w) => (Math.sin(w) > 0 ? br : he).clone().multiplyScalar(0.85 + 0.25 * Math.sin(t * 40)), 10, 10);
  rolle(arm, [-0.03, 0, -0.045], [ARM, 0, -0.06], 0.036, 0.022); rolle(hand, [0, 0, -0.06], [0.135, -0.004, -0.045], 0.022, 0.008);
  return { arm: arm.fertig(), hand: hand.fertig() };
}

/** Befiederte Läufe und Krallen; Ursprung an der Hüfte, in Sitzhaltung (Füße bei y = -0.085) */
function beine(): THREE.BufferGeometry {
  const z = new Netz(), he = farbe(F.hell), kr = farbe(0x1a1715);
  for (const s of [-1, 1]) { const x = s * 0.042; z.huelle((t, w) => V(x + Math.cos(w) * (0.044 - t * 0.02), 0.045 - t * 0.115, Math.sin(w) * (0.046 - t * 0.02)), (t) => he.clone().multiplyScalar(0.8 + 0.2 * Math.sin(t * 30)), 6, 12);
    for (const w of [-0.5, 0, 0.5, Math.PI]) { const l = w === Math.PI ? 0.035 : 0.05, d = V(Math.sin(w), 0, -Math.cos(w)); z.huelle((t, q) => V(x, -0.074, 0).addScaledVector(d, 0.008 + t * l).add(V(Math.cos(q) * Math.cos(w) * (0.0115 - t * 0.003), Math.sin(q) * (0.0105 - t * 0.003), Math.cos(q) * Math.sin(w) * (0.0115 - t * 0.003))), () => he.clone().multiplyScalar(0.85), 4, 8); z.huelle((t, q) => { const rr = 0.0052 * (1 - t); return V(x, -0.073 - Math.pow(t, 1.6) * 0.02, 0).addScaledVector(d, 0.006 + l + Math.sin(t * 1.5) * 0.02).add(V(Math.cos(q) * rr, Math.sin(q) * rr, 0)); }, () => kr, 5, 6); } }
  return z.fertig();
}

let stoffe: { feder: THREE.MeshLambertMaterial; auge: THREE.MeshPhongMaterial } | null = null;
const stoff = () => (stoffe ??= { feder: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0xb0b0ae }), auge: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 140, specular: 0x999999 }) });
/** So hoch liegt die Rumpfmitte über den Füßen, wenn der Uhu sitzt, und so weit richtet er sich auf */
const SITZ_Y = 0.262, AUFRECHT = 1.12;
/** Hals und Bürzel am Rumpf */
const HALS: V3 = [0, 0.006, -0.118], BUERZEL: V3 = [0, 0, LANG - 0.17];

/** Lebendige Eule mit Gelenken. Ursprung: im Sitzen zwischen den Füßen, im Flug in der Körpermitte */
export class Eule {
  readonly gruppe = new THREE.Group();
  private leib = new THREE.Group(); private kopf = new THREE.Group(); private stoss: THREE.Mesh; private zu: THREE.Mesh; private beine: THREE.Mesh; private fl: { arm: THREE.Group; hand: THREE.Mesh }[] = []; private lider: THREE.Mesh[] = [];
  private blinzel = 3;
  constructor(schatten = true) {
    const { feder, auge } = stoff(), netz = (g: THREE.BufferGeometry, m: THREE.Material = feder) => { const n = new THREE.Mesh(g, m); n.castShadow = schatten; n.receiveShadow = true; return n; };
    this.leib.add(netz(rumpf(true))); this.zu = netz(angelegt(true)); this.leib.add(this.zu);
    this.stoss = netz(stoss()); this.stoss.position.set(...BUERZEL); this.leib.add(this.stoss);
    this.kopf.position.set(...HALS); this.kopf.add(netz(kopf(true)), netz(augen(), auge)); this.leib.add(this.kopf);
    const lg = lid(), n = lg.getAttribute('position').count, c = farbe(0x8a6a42); lg.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    for (const s of [-1, 1]) { const l = netz(lg); l.castShadow = false; l.position.set(s * 0.0345, 0.066, -0.078); l.rotation.order = 'YXZ'; l.rotation.y = -s * 0.16; this.lider.push(l); this.kopf.add(l); }
    for (const s of [-1, 1] as const) { const g = schwinge(s), arm = new THREE.Group(), hand = netz(g.hand); arm.position.set(s * 0.062, 0.05, -0.055); hand.position.set(s * ARM, 0, 0); arm.add(netz(g.arm), hand); this.leib.add(arm); this.fl.push({ arm, hand }); }
    this.beine = netz(beine()); this.gruppe.add(this.leib, this.beine); this.gruppe.name = 'eule'; this.stelle(0, 0, 0, 0);
  }
  /**
   * flug 0 = sitzt, 1 = fliegt. schlag = Winkel der Arme, nach = Winkel der Hände (läuft nach), faecher = Stoß gespreizt (0 bis 1), fuss = Beine vorgestreckt (Landung)
   */
  stelle(flug: number, schlag: number, nach: number, faecher: number, fuss = 0, zieh = 0) {
    const auf = AUFRECHT * (1 - flug), offen = THREE.MathUtils.smoothstep(flug, 0.12, 0.6); this.leib.rotation.x = auf; this.leib.position.set(0, SITZ_Y * (1 - flug), 0.02 * (1 - flug));
    this.zu.visible = flug < 0.3; this.stoss.scale.x = 0.55 + faecher * 0.95; this.stoss.rotation.x = -0.3 * (1 - flug);
    this.fl.forEach(({ arm, hand }, i) => { const s = i ? 1 : -1; arm.visible = offen > 0.01; arm.scale.setScalar(Math.max(0.05, offen)); arm.rotation.set(0.06 * flug - 0.5 * (1 - flug), s * (-zieh * 0.5 - (1 - offen) * 1.1), s * schlag, 'YZX'); hand.rotation.set(0, s * (-zieh * 0.85 - Math.max(0, -nach) * 0.3), s * nach); });
    const b = this.beine, f = flug * (1 - fuss); b.position.set(0, 0.085 * (1 - flug) + flug * -0.045, 0.03 * (1 - flug) + flug * (0.07 - fuss * 0.09)); b.rotation.x = f * -1.5 + fuss * 0.5; b.scale.y = 1 - 0.25 * f;
  }
  /** Kopf: gier links und rechts, nick auf und ab, neige zur Seite. Er bleibt ruhig, auch wenn sich der Körper legt */
  blick(gier: number, nick: number, neige: number, flug: number) { this.kopf.rotation.set(-AUFRECHT * (1 - flug) - nick, gier, neige, 'YXZ'); if (flug < 1) { /* aufgerichtet dreht er um die Hochachse der Welt, nicht um die des Rumpfs */ const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.leib.rotation.x, 0, 0)), w = new THREE.Quaternion().setFromEuler(new THREE.Euler(nick, gier, neige, 'YXZ')); this.kopf.quaternion.copy(q.multiply(w)); } else this.kopf.rotation.set(nick, gier, neige, 'YXZ'); }
  lebe(dt: number) { if ((this.blinzel -= dt) < -0.26) this.blinzel = 2.5 + Math.random() * 5; const z = this.blinzel < 0 ? Math.sin((-this.blinzel / 0.26) * Math.PI) : 0; for (const l of this.lider) l.rotation.x = THREE.MathUtils.lerp(0.62, -0.95, z); }
}

/** Die Attrappe: eine starre Figur, aus der Ferne in einfacher Fassung. Steht auf einem runden Kunststofffuß */
export function attrappe(): THREE.LOD {
  const baue = (fein: boolean) => {
    const H = 0.02, auf = new THREE.Matrix4().makeRotationX(AUFRECHT).setPosition(0, SITZ_Y + H, 0.02), an = (g: THREE.BufferGeometry, m = auf) => { const q = g.index ? g.toNonIndexed() : g; return q.applyMatrix4(m); };
    const hals = V(...HALS).applyMatrix4(auf), st = new THREE.Matrix4().makeRotationX(-0.42).scale(V(0.55, 1, 0.82)).setPosition(...BUERZEL).premultiply(auf), sockel = new THREE.CylinderGeometry(0.085, 0.095, 0.022, 20).translate(0, 0.011, 0), c = farbe(0x2b2d2e); sockel.deleteAttribute('uv'); sockel.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: sockel.getAttribute('position').count * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    const g = mergeGeometries([an(rumpf(fein)), an(angelegt(fein)), an(stoss(), st), an(kopf(fein), new THREE.Matrix4().makeTranslation(hals.x, hals.y, hals.z)), an(beine(), new THREE.Matrix4().makeTranslation(0, 0.085 + H, 0.03)), an(sockel, new THREE.Matrix4())])!;
    const gr = new THREE.Group(), n = new THREE.Mesh(g, stoff().feder), a = new THREE.Mesh(augen(), stoff().auge); a.position.copy(hals); n.castShadow = true; n.receiveShadow = true; gr.add(n, a); return gr;
  };
  const l = new THREE.LOD(); l.addLevel(baue(true), 0); l.addLevel(baue(false), 22); l.name = 'attrappe'; return l;
}
