// Bäume und Gras. Nahe Bäume haben Äste und Blattbüschel, ferne sind Bilder, die
// das Spiel beim Laden von den nahen Bäumen selbst aufnimmt. Beides wandert mit.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pseudoZufall } from './bauer';
import { RAND } from './boden';
import type { Maske } from './karte';
import type { Jahreszeit } from './jahr';
import { durchsichtig } from './sicht';
import { belege, gemeinsam, LATERNEN_GLSL } from './stoffe';

/** x, z, Höhe in Metern, Art (0 Laub, 1 Nadel, 2 Birke, 3 Schwarzkiefer), eigene Farbe, Versatz nach unten (Sträucher) */
export type Baum = [number, number, number, number, number?, number?];
const NAH = 46, LAUB: Record<Jahreszeit, number[]> = {
  fruehling: [0x8db24e, 0xa3c05a, 0x7da648, 0xb5c766, 0xe8c4d0, 0x94b858], sommer: [0x5f8a3a, 0x6d9640, 0x557f38, 0x7a9c48, 0x648c3e, 0x4f7636],
  herbst: [0xd98a2e, 0xc9682a, 0xdfae38, 0xa8542a, 0xa9a044, 0xe0b94a], winter: [0x5d5650, 0x504a45, 0x67605a, 0x5a534d, 0x5f5852, 0x4d4843],
};
const NADEL = [0x465c3e, 0x3c5138, 0x506645], KIEFER = [0x4a5a40, 0x415038, 0x536147];

/** Astwerk der Schwarzkiefer (Art 3), Baumhöhe = 1: unten kahl, darüber Etagen fast waagrechter Äste, oben rund. Stamm und Krone bauen beide darauf. */
function kiefernAeste(): { a: THREE.Vector3; e: THREE.Vector3 }[] {
  const r = pseudoZufall(41), aus: { a: THREE.Vector3; e: THREE.Vector3 }[] = [], weit = [0.2, 0.27, 0.25, 0.29, 0.24, 0.2, 0.13];
  for (let k = 0; k < 7; k++) {
    const y = 0.37 + k * 0.085 + r() * 0.02, n = k < 2 ? 3 : k < 5 ? 4 : 3, w0 = r() * 6.28;
    for (let i = 0; i < n; i++) { const w = w0 + (i / n) * 6.28 + (r() - 0.5) * 0.7, l = weit[k] * (0.6 + r() * 0.5); aus.push({ a: new THREE.Vector3(0, y, 0), e: new THREE.Vector3(Math.cos(w) * l, y + l * (0.12 + r() * 0.2), Math.sin(w) * l) }); }
  }
  return aus;
}

/** Kahler Ast im Winter: verzweigt sich von unten nach oben, Schnee auf den Oberseiten */
function kahlerAst(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = pseudoZufall(23);
  g.fillStyle = 'rgba(120,120,120,0.004)'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  const ast = (x: number, y: number, w: number, l: number, d: number, tiefe: number) => {
    const n = 5; for (let i = 0; i < n; i++) {
      w += (r() - 0.5) * 0.28; const nx = x + Math.cos(w) * (l / n), ny = y + Math.sin(w) * (l / n), h = 105 + Math.round(r() * 30);
      g.strokeStyle = `rgb(${h},${h},${h})`; g.lineWidth = d; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      if (d > 3.4) { g.strokeStyle = 'rgb(250,250,250)'; g.lineWidth = d * 0.38; g.beginPath(); g.moveTo(x, y - d * 0.34); g.lineTo(nx, ny - d * 0.34); g.stroke(); }
      x = nx; y = ny; d *= 0.93;
      if (tiefe && (i > 0 || tiefe < 3)) for (const s of r() < 0.6 ? [-1, 1] : [r() < 0.5 ? -1 : 1]) ast(x, y, w + s * (0.38 + r() * 0.42), l * (0.42 + r() * 0.2), Math.max(1.1, d * 0.6), tiefe - 1);
    }
  };
  ast(S / 2, S - 4, -Math.PI / 2, S * 0.8, 6.8, 3);
  // Zweige laufen über den Rand hinaus: seitlich und oben dünner werden lassen, sonst endet der Ast am Himmel an einer geraden Kante
  g.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, x1, y1] of [[0, 0, S * 0.16, 0], [S, 0, S * 0.84, 0], [0, 0, 0, S * 0.14]]) { const v = g.createLinearGradient(x0, y0, x1, y1); v.addColorStop(0, '#000'); v.addColorStop(0.12, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, S, S); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Nadelpolster der Schwarzkiefer von oben: viele kurze Triebe, jeder ein Büschel langer Nadeln, das nach außen aufgeht. Zum Rand hin wird es locker */
function polster(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = pseudoZufall(17);
  g.fillStyle = 'rgba(80,80,80,0.004)'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const w = i * 0.9 + r() * 0.5; g.strokeStyle = 'rgb(58,58,58)'; g.lineWidth = 7; g.beginPath(); g.moveTo(S / 2, S / 2); g.quadraticCurveTo(S / 2 + Math.cos(w + 0.3) * S * 0.2, S / 2 + Math.sin(w + 0.3) * S * 0.2, S / 2 + Math.cos(w) * S * 0.38, S / 2 + Math.sin(w) * S * 0.38); g.stroke(); }
  const N = 120, punkte = Array.from({ length: N }, (_, i) => { const w = i * 2.39996 + r() * 0.5; return { w, d: Math.sqrt((i + 0.5) / N) * S * (0.4 + 0.045 * Math.sin(w * 3 + 1) + 0.03 * Math.sin(w * 7)) * (0.9 + r() * 0.16), hell: r() }; }).sort((p, q) => p.hell - q.hell);
  for (const { w, d, hell } of punkte) {
    const x = S / 2 + Math.cos(w) * d, y = S / 2 + Math.sin(w) * d, ri = w + (r() - 0.5) * 1.3, zx = Math.cos(ri), zy = Math.sin(ri), tl = 26 + r() * 16, grund = 78 + hell * 92;
    g.strokeStyle = `rgb(${Math.round(grund * 0.6)},${Math.round(grund * 0.6)},${Math.round(grund * 0.6)})`; g.lineWidth = 15; g.beginPath(); g.moveTo(x - zx * tl, y - zy * tl); g.lineTo(x + zx * 4, y + zy * 4); g.stroke();
    for (let k = 0; k < 52; k++) { const u = k / 52, bx = x - zx * tl * (1 - u), by = y - zy * tl * (1 - u), s = k % 2 ? 1 : -1, a = ri + s * (1.35 - u * 0.95) * (0.35 + r() * 0.85), l = 25 + r() * 17, h = Math.round(grund * (0.76 + u * 0.4) + r() * 58); g.strokeStyle = `rgb(${h},${h},${h})`; g.lineWidth = 2.1; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.cos(a) * l * 0.55, by + Math.sin(a) * l * 0.55, bx + Math.cos(a - s * 0.2) * l, by + Math.sin(a - s * 0.2) * l); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}


function bueschel(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = pseudoZufall(3);
  // Grundfarbe unter den Blättern, damit verkleinerte Bilder keinen dunklen Rand bekommen
  g.fillStyle = 'rgba(150,150,150,0.004)'; g.fillRect(0, 0, S, S);
  { g.strokeStyle = '#6b6b6b'; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const w = r() * 6.28, l = S * (0.2 + r() * 0.27); let x = S / 2, y = S / 2; g.lineWidth = 2.5; for (let k = 0; k < 4; k++) { const nx = x + Math.cos(w + (r() - 0.5) * 0.9) * l * 0.25, ny = y + Math.sin(w + (r() - 0.5) * 0.9) * l * 0.25; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; } } }
  for (let i = 0; i < 620; i++) {
    const w = r() * 6.28, d = Math.pow(r(), 0.62) * S * 0.44 * (0.72 + 0.28 * Math.sin(w * 5 + 1)), x = S / 2 + Math.cos(w) * d, y = S / 2 + Math.sin(w) * d, h = Math.round(58 + (i / 620) * 128 + r() * 62), l = 10 + r() * 8;
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${Math.min(255, h * 1.04)},${h},${h * 0.84})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.strokeStyle = `rgba(255,255,255,.28)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Fichtenzweig von oben: Mitteltrieb mit Seitentrieben, daran dicht kurze Nadeln. Unten ist der Ansatz am Stamm, oben die Spitze. */
function fichtenzweig(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = pseudoZufall(29);
  g.fillStyle = 'rgba(110,110,110,0.004)'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  const trieb = (x: number, y: number, w: number, l: number, stufe: number) => {
    const n = Math.max(4, Math.round(l / 3)), hell = 60 + r() * 62, p: [number, number, number][] = [];
    for (let i = 0; i <= n; i++) { p.push([x, y, w]); w += (r() - 0.5) * 0.05; x += Math.cos(w) * (l / n); y += Math.sin(w) * (l / n); }
    if (stufe) for (let i = 2; i < n; i += (stufe === 2 ? 11 : 9) * (0.75 + r() * 0.5)) { const u = i / n, q = p[Math.round(i)] ?? p[n], lang = stufe === 2 ? S * 0.5 * Math.sin(Math.min(1, u * 1.5 + 0.16) * 1.57) * (1 - u * 0.86) : l * 0.42 * (1 - u * 0.8); for (const s of [-1, 1]) if (lang > 9 && r() < 0.93) trieb(q[0], q[1], q[2] + s * (0.78 + r() * 0.3), lang * (0.66 + r() * 0.5), stufe - 1); }
    g.strokeStyle = '#554f4a'; g.lineWidth = stufe === 2 ? 4 : 1.6; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
    g.lineWidth = 1.5; for (const [i, [a, b, v]] of p.entries()) for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1, z = v + s * (0.95 - (i / n) * 0.55) * (0.55 + r() * 0.6), nl = (6.5 + r() * 5) * (i > n - 2 ? 0.8 : 1), h = Math.round(hell + (i / n) * 50 + r() * 62); g.strokeStyle = `rgb(${h},${h},${h})`; g.beginPath(); g.moveTo(a, b); g.lineTo(a + Math.cos(z) * nl, b + Math.sin(z) * nl); g.stroke(); }
  };
  trieb(S / 2, S - 2, -Math.PI / 2, S * 0.95, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Krone aus Blattkarten, Baumhöhe = 1 */
function krone(art: number, saat: number, kahl = false): THREE.BufferGeometry {
  const r = pseudoZufall(saat), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [];
  const karte = (m: THREE.Vector3, n: THREE.Vector3, b: number, h: number, dreh: number, hell: number, mitte: THREE.Vector3) => {
    const a = new THREE.Vector3(0, 1, 0); if (Math.abs(n.y) > 0.95) a.set(1, 0, 0); const u = a.clone().cross(n).normalize(), v = n.clone().cross(u); const c = Math.cos(dreh), s = Math.sin(dreh), U = u.clone().multiplyScalar(c).addScaledVector(v, s), V = v.clone().multiplyScalar(c).addScaledVector(u, -s), k = pos.length / 3;
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = m.clone().addScaledVector(U, (p * b) / 2).addScaledVector(V, (q * h) / 2), nn = e.clone().sub(mitte).normalize().lerp(new THREE.Vector3(0, 1, 0), 0.18).normalize(); pos.push(e.x, e.y, e.z); nor.push(nn.x, nn.y, nn.z); uv.push((p + 1) / 2, (q + 1) / 2); col.push(hell, hell, hell); }
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  if (art === 3) { // Schwarzkiefer: flache Polster an den Astenden, dazwischen Luft
    const oben = new THREE.Vector3(0, 1, 0), pad = (m: THREE.Vector3, g: number, hell: number) => {
      const M = m.clone().add(new THREE.Vector3(0, -g * 0.5, 0)), w = r() * 3.14;
      karte(m, new THREE.Vector3((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize(), g, g, r() * 6.28, hell, M);
      karte(m.clone().add(new THREE.Vector3(0, -g * 0.16, 0)), new THREE.Vector3((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize(), g * 0.8, g * 0.8, r() * 6.28, hell * 0.62, M);
      for (const v of [w, w + 1.57]) karte(m.clone().add(new THREE.Vector3(0, -g * 0.02, 0)), new THREE.Vector3(Math.cos(v), 0.12, Math.sin(v)).normalize(), g * 0.95, g * 0.46, 0, hell * 0.82, M);
    };
    for (const { a, e } of kiefernAeste()) {
      const l = e.distanceTo(a), q = e.clone().sub(a).cross(oben).normalize();
      pad(e, 0.15 + l * 0.25 + r() * 0.03, 0.8 + r() * 0.3);
      if (l > 0.13) pad(a.clone().lerp(e, 0.58).addScaledVector(q, (r() - 0.5) * l * 0.7).add(new THREE.Vector3(0, 0.012, 0)), 0.13 + l * 0.18, 0.7 + r() * 0.25);
      if (l > 0.2) pad(a.clone().lerp(e, 0.85).addScaledVector(q, (r() < 0.5 ? -1 : 1) * l * 0.42), 0.12 + l * 0.16, 0.75 + r() * 0.25);
    }
    for (let i = 0; i < 4; i++) pad(new THREE.Vector3(Math.cos(i * 1.6) * 0.045 * Math.min(i, 1), 0.955 + (i ? r() * 0.02 : 0.03), Math.sin(i * 1.6) * 0.045 * Math.min(i, 1)), 0.15, 1.05);
  } else if (art === 1) { // Fichte: Astquirle, unten hängend und an der Spitze wieder aufgerichtet, nach oben immer steiler
    const Q = 19; for (let e = 0; e < Q; e++) {
      const o = e / (Q - 1), y = 0.13 + 0.8 * (1 - (1 - o) ** 1.35), weit = 0.265 * (1 - o) ** 0.86 + 0.026, n = Math.round(9 - o * 4);
      for (let i = 0; i < n; i++) {
        const w = (i / n) * 6.283 + e * 0.83 + (r() - 0.5) * 0.35, l = weit * (0.82 + r() * 0.3), haengt = 0.42 - o * 0.95 + (r() - 0.5) * 0.12, auf = 0.3 - o * 0.1, d = new THREE.Vector3(Math.cos(w), 0, Math.sin(w)), quer = new THREE.Vector3(-d.z, 0, d.x), hell = 0.78 + r() * 0.3;
        for (const roll of [0.42, -0.42]) {
          const c = Math.cos(roll), s = Math.sin(roll), k = pos.length / 3, b = l * 0.36;
          for (let j = 0; j <= 3; j++) { const u = j / 3, h = y + l * (-haengt * u + auf * u * u);
            for (const q of [-1, 1]) { const x = q * b; pos.push(d.x * l * u + quer.x * x * c, h + x * s - Math.abs(x) * 0.16, d.z * l * u + quer.z * x * c); const nn = new THREE.Vector3(d.x * 0.45 + quer.x * q * 0.2, 0.47 + 0.27 * u, d.z * 0.45 + quer.z * q * 0.2).normalize(); nor.push(nn.x, nn.y, nn.z); uv.push((q + 1) / 2, u); const he = hell * (0.3 + 0.75 * u); col.push(he, he, he); }
            if (j) ix.push(k + j * 2 - 2, k + j * 2 - 1, k + j * 2 + 1, k + j * 2 - 2, k + j * 2 + 1, k + j * 2);
          }
        }
      }
    }
    for (let i = 0; i < 3; i++) karte(new THREE.Vector3(0, 0.955, 0), new THREE.Vector3(Math.cos(i * 1.047), 0, Math.sin(i * 1.047)), 0.05, 0.1, 0, 1, new THREE.Vector3(0, 0.8, 0));
  } else {
    const [cy, rx, ry, n] = art === 2 ? [0.62, 0.2, 0.35, 48] : [0.63, 0.34, 0.34, 72], M = new THREE.Vector3(0, cy, 0);
    if (kahl) for (let i = 0; i < 26; i++) { // höher und runder, damit die Krone aus der Ferne kein flacher Schirm ist
      const y = 0.98 - (1.5 * i) / 26, w = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.cos(w) * q, y * 0.9 + 0.25, Math.sin(w) * q).normalize();
      const nn = d.clone().cross(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(), a = Math.abs(nn.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = a.cross(nn).normalize(), v = nn.clone().cross(u), g = (art === 2 ? 0.26 : 0.34) * (0.8 + r() * 0.4);
      karte(new THREE.Vector3(d.x * rx * 0.56, cy - 0.03 + d.y * ry * 0.74, d.z * rx * 0.56), nn, g, g, Math.atan2(-d.dot(u), d.dot(v)), 0.75 + 0.25 * r(), M);
    }
    const ballen = Array.from({ length: 9 }, (_, i) => { const w = i * 2.4 + r(), h = (i % 3) * 0.55 - 0.45; return new THREE.Vector3(Math.cos(w) * rx * 0.66 * Math.sqrt(1 - h * h * 0.6), cy + h * ry * 0.88, Math.sin(w) * rx * 0.66 * Math.sqrt(1 - h * h * 0.6)); }); // Laubballen weiter auseinander: dazwischen sieht man Äste und Himmel
    if (!kahl) for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, w = i * 2.39996, q = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(w) * q, y, Math.sin(w) * q), b = ballen[i % 9], t = 0.55 + r() * 0.4;
      const m = b.clone().add(new THREE.Vector3(d.x * rx * t * 0.5, d.y * ry * t * 0.44, d.z * rx * t * 0.5)), aus = Math.hypot((m.x) / rx, (m.y - cy) / ry, m.z / rx), g = (art === 2 ? 0.16 : 0.2) * (0.75 + r() * 0.6);
      karte(m, d.clone().add(new THREE.Vector3((r() - 0.5) * 1.3, (r() - 0.5) * 0.9, (r() - 0.5) * 1.3)).normalize(), g, g, r() * 6.28, Math.min(1.12, 0.3 + 0.58 * aus + 0.26 * ((m.y - cy) / ry)), M);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}

/** Rohr entlang einer Linie. dick = Halbmesser je Punkt, form = Abweichung vom Kreis (Wurzelanlauf). Glatte Normalen, Rinde läuft ohne Naht herum. */
function rohr(p: THREE.Vector3[], dick: number[], seiten: number, form?: (y: number, w: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], um = Math.max(1, Math.round(dick[Math.min(dick.length - 1, 4)] * 82)); let lang = 0;
  const T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
  p.forEach((m, i) => {
    T.copy(p[Math.min(i + 1, p.length - 1)]).sub(p[Math.max(i - 1, 0)]).normalize(); if (!i) U.set(1, 0, 0); U.addScaledVector(T, -U.dot(T)); if (U.lengthSq() < 1e-4) U.set(0, 0, 1).addScaledVector(T, -T.z); U.normalize(); V.crossVectors(T, U);
    if (i) lang += m.distanceTo(p[i - 1]);
    for (let k = 0; k <= seiten; k++) { const w = (k / seiten) * Math.PI * 2, r = dick[i] * (form ? form(m.y, w) : 1), c = Math.cos(w) * r, s = Math.sin(w) * r; pos.push(m.x + U.x * c + V.x * s, m.y + U.y * c + V.y * s, m.z + U.z * c + V.z * s); uv.push((k / seiten) * um, lang * 13); }
    if (i) for (let k = 0; k < seiten; k++) { const o = (i - 1) * (seiten + 1) + k, q = o + seiten + 1; ix.push(o, o + 1, q, q, o + 1, q + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.getAttribute('normal'); for (let i = 0; i < p.length; i++) { const o = i * (seiten + 1), q = o + seiten; V.fromBufferAttribute(n, o).add(U.fromBufferAttribute(n, q)).normalize(); n.setXYZ(o, V.x, V.y, V.z); n.setXYZ(q, V.x, V.y, V.z); } // Naht
  return g;
}

function stamm(art: number): THREE.BufferGeometry {
  const t: THREE.BufferGeometry[] = [], v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), r = pseudoZufall(60 + art);
  // Am Boden läuft der Stamm in Wurzeln aus: fünf Rippen, die nach oben rasch verschwinden
  const anlauf = (y: number) => 1 + 0.42 * Math.exp(-Math.max(0, y) / 0.012) + 0.2 * Math.exp(-Math.max(0, y) / 0.05), wurzel = (y: number, w: number) => 1 + Math.exp(-Math.max(0, y) / 0.017) * (0.2 * Math.cos(w * 5 + 0.6) + 0.14 * Math.cos(w * 3 + 2)) + 0.025 * Math.cos(w * 2 + y * 30);
  const haupt = (r0: number, r1: number, hoch: number, biegung: number, seiten: number) => { const hs = [-0.012, 0, 0.006, 0.014, 0.028, 0.055, 0.11, 0.2, 0.3, 0.42, 0.56, 0.7, 0.85, 1].map((q) => (q <= 0.06 ? q : q * hoch)); t.push(rohr(hs.map((y) => v(Math.sin(y * 7 + 0.4) * biegung * Math.min(1, y * 5), y, Math.cos(y * 5) * biegung * Math.min(1, y * 5))), hs.map((y) => (r0 + (r1 - r0) * Math.min(1, Math.max(0, y) / hoch) ** 0.85) * anlauf(y)), seiten, wurzel)); };
  // Gebogener Ast: geht schräg weg und richtet sich zum Licht auf
  const zweig = (a: THREE.Vector3, d: THREE.Vector3, l: number, r0: number, auf: number, seiten: number, teile: number): THREE.Vector3[] => { const p = [a.clone()], q = d.clone().normalize(); for (let i = 0; i < teile; i++) { q.y += auf / teile; q.x += (r() - 0.5) * 0.3; q.z += (r() - 0.5) * 0.3; q.normalize(); p.push(p[i].clone().addScaledVector(q, l / teile)); } t.push(rohr(p, p.map((_, i) => r0 * (1 - (0.82 * i) / teile) * (i ? 1 : 1.35)), seiten)); return p; };
  if (art === 3) {
    haupt(0.019, 0.004, 0.96, 0.004, 14);
    for (const { a, e } of kiefernAeste()) { const d = e.clone().sub(a), l = d.length(), m = a.clone().lerp(e, 0.5).add(v(0, -l * 0.09, 0)); t.push(rohr([a, m, e], [0.0035 + l * 0.018, 0.003 + l * 0.008, 0.0015], 6)); for (const s of [-1, 1]) t.push(rohr([m.clone().lerp(e, 0.2), m.clone().lerp(e, 0.55).add(v(-d.z * s * 0.22, l * 0.06, d.x * s * 0.22))], [0.002 + l * 0.005, 0.001], 4)); }
  } else if (art === 1) haupt(0.017, 0.001, 0.95, 0.001, 10);
  else {
    const d = art === 2 ? 0.013 : 0.0185; haupt(d * 1.1, d * 0.16, 0.86, art === 2 ? 0.007 : 0.011, 14);
    const n = art === 2 ? 8 : 9;
    for (let i = 0; i < n; i++) {
      const w = i * 2.4 + r() * 0.5, y = 0.3 + (i / n) * 0.36, l = (art === 2 ? 0.22 : 0.33) * (1 - (i / n) * 0.45) * (0.85 + r() * 0.3), steil = art === 2 ? 0.9 : 0.55, x0 = Math.sin(y * 7 + 0.4) * 0.009;
      const p = zweig(v(x0, y, Math.cos(y * 5) * 0.009), v(Math.cos(w), steil, Math.sin(w)), l, d * (0.5 - (i / n) * 0.2), 0.75, 7, 4);
      for (let k = 1; k <= 3; k++) { const s = k % 2 ? 1 : -1, q = p[k + 1].clone().sub(p[k]).normalize(), seit = v(-q.z, 0.2, q.x).multiplyScalar(s * (0.7 + r() * 0.4)); zweig(p[k], q.clone().add(seit), l * (0.52 - k * 0.07), d * (0.21 - k * 0.03), 0.5, 4, 2); }
    }
  }
  return mergeGeometries(t);
}

/**
 * Kahle Zweige sind dünner als ein Bildpunkt. Mit fester Schwelle verschwinden sie oder ballen sich zu schwarzem Laub, und ausgewürfelte Bildpunkte
 * flimmern weiß vor dem hellen Himmel. Darum mischt die Grafikkarte den Anteil, den sie vom Bildpunkt bedecken, selbst: durchscheinend gezeichnet,
 * ohne Tiefe zu schreiben. Weil alle Zweige gleich dunkel sind, fällt die fehlende Reihenfolge nicht auf.
 */
// Auf „Niedrig“ zeichnet das Spiel direkt auf den Schirm; dort mischt die Karte in Bildschirmwerten, und Dunkles vor Hellem gerät zu schwarz. Darum weniger Deckkraft.
const DUENN = 'if(diffuseColor.a<.04) discard; if(linearToOutputTexel(vec4(.5)).r>.6) diffuseColor.a=pow(diffuseColor.a,1.45);';
const schleier = (m: THREE.Material) => { m.transparent = true; m.depthWrite = false; return m; };

/** Blätter wiegen sich leicht im Wind. */
function wind(m: THREE.Material, staerke: number, duckt = false, schnee = false, zweige = false) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uZeit = gemeinsam.uZeit; s.uniforms.uLampen = gemeinsam.uLampen; s.uniforms.uNacht = gemeinsam.uNacht;
    s.vertexShader = 'uniform float uZeit; varying float vSchnee; varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vSchnee=normal.y;
      { vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float p=uZeit*1.3+o.x*.23+o.z*.31; float a=${staerke.toFixed(3)}*position.y; transformed.x+=a*(sin(p)+.4*sin(p*2.7+position.z*20.)); transformed.z+=a*(cos(p*.8)+.4*sin(p*3.1+position.x*20.));
        ${duckt ? /* von steil oben sähe man nur Striche: dort ducken sich die Halme weg, der Rasen selbst trägt das Bild */ 'vec3 zu=cameraPosition-o; transformed.y*=1.-smoothstep(.4,.74,zu.y/length(zu));' : ''} }`);
    // Licht scheint durch die Blätter: beide Seiten gleich hell
    // Schnee liegt auf allem, was nach oben schaut
    // Laternen beleuchten auch Laub und Halme, sonst stehen nachts helle Stämme unter schwarzen Kronen
    s.fragmentShader = LATERNEN_GLSL + 'uniform float uNacht; varying vec3 vWP;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `if(uNacht>.05) outgoingLight+=diffuseColor.rgb*laternen(vWP,vec3(0.,${duckt ? '1.' : '0.'},0.))*uNacht*${duckt ? '1.25' : '2.6'};\n#include <opaque_fragment>`);
    if (schnee) s.fragmentShader = `varying float vSchnee;
      float sz(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
      float schneeFleck(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(sz(i),sz(i+vec3(1,0,0)),f.x),mix(sz(i+vec3(0,1,0)),sz(i+vec3(1,1,0)),f.x),f.y),mix(mix(sz(i+vec3(0,0,1)),sz(i+vec3(1,0,1)),f.x),mix(sz(i+vec3(0,1,1)),sz(i+1.),f.x),f.y),f.z); }
` + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.93,.97),smoothstep(.5,.95,vSchnee)*smoothstep(.40,.66,sampledDiffuseColor.r*.62+schneeFleck(vWP*1.3)*.30+schneeFleck(vWP*9.)*.22)*mix(.16,.86,smoothstep(-.2,.35,normalize(cross(dFdx(vWP),dFdy(vWP))).y)));');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <alphatest_fragment>', zweige ? DUENN : 'diffuseColor.a=clamp((diffuseColor.a-.42)/max(fwidth(diffuseColor.a),.0001)+.5,0.,1.);\n#include <alphatest_fragment>');
  };
  m.customProgramCacheKey = () => `wind${staerke}${duckt}${schnee}${zweige}`;
}

export class Baeume {
  readonly gruppe = new THREE.Group();
  private nah: { stamm: THREE.InstancedMesh; krone: THREE.InstancedMesh; fern: THREE.InstancedMesh; liste: number[] }[] = [];
  private letzte = new THREE.Vector3(1e6, 0, 0);
  private farben: THREE.Color[];

  constructor(renderer: THREE.WebGLRenderer, physik: RAPIER.World, private liste: Baum[], zeit: Jahreszeit) {
    const winter = zeit === 'winter', r = pseudoZufall(5);
    this.farben = liste.map(([, , , a, f]) => new THREE.Color(f ? f : a === 1 ? NADEL[Math.floor(r() * 3)] : a === 2 && zeit === 'herbst' ? 0xe3c04a : LAUB[zeit][Math.floor(r() * (zeit === 'fruehling' ? 6 : 6))]).multiplyScalar(0.92 + r() * 0.2));
    liste.forEach((b, i) => { if (b[3] === 3 && b[4] === undefined) this.farben[i].setHex(KIEFER[i % 3]).multiplyScalar(0.92 + r() * 0.16); });
    const tex = [winter ? kahlerAst() : bueschel(), fichtenzweig(), polster()];
    for (let art = 0; art < 4; art++) {
      const mein = liste.map((b, i) => [b, i] as const).filter(([b]) => b[3] === art).map(([, i]) => i), n = Math.max(1, mein.length), max = Math.min(n, 260);
      const map = tex[art === 3 ? 2 : art === 1 ? 1 : 0], kg = krone(art, 7 + art, winter), sg = stamm(art);
      const km = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5 }); if (winter && (art === 0 || art === 2)) schleier(km);
      wind(km, 0.006, false, winter && art !== 0 && art !== 2, winter && (art === 0 || art === 2)); durchsichtig(km, false);
      const rinde = durchsichtig(belege(new THREE.MeshLambertMaterial({ color: art === 2 ? 0xd8d4ca : art === 3 ? 0x6b6058 : winter ? 0x6a5f55 : 0x7b7064 }), { art: 'aussen', stoff: 'rinde', rund: true }));
      const S = new THREE.InstancedMesh(sg, rinde, max), K = new THREE.InstancedMesh(kg, km, max);
      K.setColorAt(0, this.farben[0]); // legt den Farbpuffer an
      const F = this.fernNetz(this.aufnahme(renderer, kg, sg, map, winter ? (art === 1 || art === 3 ? 1 : 2) : 0), n, art === 2, winter && (art === 0 || art === 2));
      for (const m of [S, K]) { m.castShadow = true; m.frustumCulled = false; } S.receiveShadow = true; F.frustumCulled = false; if (winter && (art === 0 || art === 2)) K.renderOrder = F.renderOrder = -1; // vor allem Glas
      this.gruppe.add(S, K, F); this.nah.push({ stamm: S, krone: K, fern: F, liste: mein });
    }
    for (const [x, z, h] of liste) if (x > RAND.x0 && x < RAND.x1 && z > RAND.z0 && z < RAND.z1) physik.createCollider(RAPIER.ColliderDesc.cylinder(1.5, Math.max(0.12, h * 0.024)).setTranslation(x, 1.5, z).setCollisionGroups((0x0002 << 16) | 0xffff));
  }

  /** Nimmt einen nahen Baum von der Seite auf: rot = Helligkeit, grün = Rinde */
  private aufnahme(renderer: THREE.WebGLRenderer, kg: THREE.BufferGeometry, sg: THREE.BufferGeometry, map: THREE.Texture, winter = 0): THREE.Texture {
    const ziel = new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }), s = new THREE.Scene();
    const VS = 'varying vec2 vU; varying vec3 vN; varying float vC; attribute vec3 color; void main(){ vU=uv; vN=normal; vC=color.r; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
    const kr = new THREE.ShaderMaterial({ uniforms: { t: { value: map } }, side: THREE.DoubleSide, toneMapped: false, vertexShader: VS, fragmentShader: 'varying vec2 vU; varying vec3 vN; varying float vC; uniform sampler2D t; void main(){ vec4 a=texture2D(t,vU); if(a.a<' + (winter === 2 ? '.02' : '.42') + ') discard; float l=(.62+.38*vN.y)*(.86+.2*vN.x)*vC*pow(a.r,.8)*1.25; gl_FragColor=vec4(l' + (winter === 2 ? '*1.15' : '') + ',0.,' + (winter === 1 ? 'smoothstep(.5,.95,vN.y)*smoothstep(.5,.75,fract(sin(dot(floor(vU*5.+vN.xz*9.),vec2(12.98,78.23)))*43758.5))*.8' : '0.') + ',1.)' + (winter === 2 ? '*a.a' : '') + '; }' });
    const st = new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying vec3 vN; void main(){ vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vN; void main(){ gl_FragColor=vec4(.55+.25*vN.x,1.,0.,1.); }' });
    if (winter === 2) { kr.transparent = true; kr.depthWrite = false; kr.blending = THREE.CustomBlending; kr.blendSrc = THREE.OneFactor; kr.blendDst = THREE.OneMinusSrcAlphaFactor; } // Zweige nach ihrem Anteil am Bildpunkt übereinanderlegen, sonst wird die ferne Krone ein schwarzer Klumpen
    s.add(new THREE.Mesh(kg, kr), new THREE.Mesh(sg, st));
    const k = new THREE.OrthographicCamera(-0.55, 0.55, 1.08, -0.02, 0, 10); k.position.set(0, 0, 5);
    const alt = renderer.getRenderTarget(), f = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha();
    renderer.setRenderTarget(ziel); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(s, k); renderer.setRenderTarget(alt); renderer.setClearColor(f, a);
    kr.dispose(); st.dispose(); return ziel.texture;
  }

  private fernNetz(t: THREE.Texture, n: number, birke: boolean, zweige: boolean) {
    const g = new THREE.PlaneGeometry(1.1, 1.1).translate(0, 0.53, 0), m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, }); if (zweige) schleier(m);
    m.onBeforeCompile = (s) => {
      s.uniforms.uBaumL = gemeinsam.uBaumL;
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', /* glsl */ `
        vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float hh=length(instanceMatrix[1].xyz), bb=length(instanceMatrix[0].xyz)*(fract(o.x*7.3)>.5?1.:-1.); vec2 q=normalize(cameraPosition.xz-o.xz+vec2(1e-4)); vec3 re=vec3(q.y,0.,-q.x);
        vec4 mvPosition=viewMatrix*vec4(o.xyz+re*position.x*bb+vec3(0.,position.y*hh,0.),1.); gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader = 'uniform vec3 uBaumL;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tt=texture2D(map,vMapUv); vec3 c2=tt.rgb/max(tt.a,.02); diffuseColor.a=tt.a; ' + (zweige ? '' : 'diffuseColor.a=clamp((tt.a-.4)/max(fwidth(tt.a),.001)+.5,0.,1.);')).replace('#include <color_fragment>', `diffuseColor.rgb=mix(mix(vColor,vec3(${birke ? '.62,.6,.55' : zweige ? '.135,.115,.10' : '.18,.13,.09'}),c2.g)*c2.r,vec3(.9,.93,.97)*(.55+.5*c2.r),c2.b)*uBaumL;`);
      if (zweige) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', DUENN);
    };
    m.customProgramCacheKey = () => `fern${birke}${zweige}`;
    const F = new THREE.InstancedMesh(g, m, n); F.setColorAt(0, this.farben[0] ?? new THREE.Color());
    // Beim Blick von oben werfen auch ferne Bäume Schatten (siehe schattenWeit): dieselbe Tafel, aber zur Sonne gedreht statt zur Kamera
    const sch = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.4, side: THREE.DoubleSide });
    sch.onBeforeCompile = (s) => {
      s.uniforms.uSonneR = gemeinsam.uSonneR;
      s.vertexShader = 'uniform vec3 uSonneR;\n' + s.vertexShader.replace('#include <project_vertex>', /* glsl */ `
        vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float hh=length(instanceMatrix[1].xyz), bb=length(instanceMatrix[0].xyz); vec2 q=normalize(uSonneR.xz+vec2(1e-4));
        vec4 mvPosition=viewMatrix*vec4(o.xyz+vec3(q.y,0.,-q.x)*position.x*bb+vec3(0.,position.y*hh,0.),1.); gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', zweige ? 'if(diffuseColor.a<.1+.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;' : 'if(diffuseColor.a<.4) discard;');
    };
    sch.customProgramCacheKey = () => `fernschatten${zweige}`; F.customDepthMaterial = sch; m.shadowSide = THREE.DoubleSide; /* sonst zeichnet three nur die Rückseite der Tafel */ return F;
  }
  /** Werfen auch die fernen Bäume Schatten? Nur beim Blick von oben, am Boden reicht das Schattenbild nicht so weit */
  schattenWeit(an: boolean) { for (const a of this.nah) a.fern.castShadow = an; }

  /** Nach größeren Schritten neu verteilen: wer ist nah, wer fern? */
  update(p: THREE.Vector3, sofort = false) {
    if (!sofort && Math.hypot(p.x - this.letzte.x, p.z - this.letzte.z) < 5) return;
    this.letzte.copy(p); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), o = new THREE.Vector3(), g = new THREE.Vector3();
    for (const a of this.nah) {
      let i0 = 0, i1 = 0;
      for (const i of a.liste) {
        const [x, z, h, art, , tief = 0] = this.liste[i], b = h * (art === 1 ? 1 : 0.92 + ((i * 7) % 10) * 0.025), d = Math.hypot(x - p.x, z - p.z);
        m.compose(o.set(x, -0.03 - tief, z), q.setFromAxisAngle(Y, i * 1.7), g.set(b, h, b));
        if (d < NAH && i0 < a.krone.instanceMatrix.count) { a.stamm.setMatrixAt(i0, m); a.krone.setMatrixAt(i0, m); a.krone.setColorAt(i0++, this.farben[i]); }
        else { a.fern.setMatrixAt(i1, m); a.fern.setColorAt(i1++, this.farben[i]); }
      }
      a.stamm.count = a.krone.count = i0; a.fern.count = i1;
      for (const n of [a.stamm, a.krone, a.fern]) { n.instanceMatrix.needsUpdate = true; if (n.instanceColor) n.instanceColor.needsUpdate = true; n.visible = n.count > 0; }
    }
  }
}

// ---------- Gras rund um die Figur ----------
export class Gras {
  readonly netz: THREE.InstancedMesh; private laub: THREE.InstancedMesh | null = null; readonly gruppe = new THREE.Group();
  private zelle = [1e9, 1e9];
  constructor(private maske: Maske, private zeit: Jahreszeit, private baeume: Baum[]) {
    // Einzelne Halme mit Luft dazwischen, unten dunkler: ein geschlossenes Band liest sich aus der Nähe als Strich
    const SB = 256, S = 128, c = document.createElement('canvas'); c.width = SB; c.height = S; const g = c.getContext('2d')!, r = pseudoZufall(9);
    for (let i = 0; i < 44; i++) {
      const x = 6 + r() * (SB - 12), h = 30 + (0.35 + 0.65 * r() * r()) * 92, n = (r() - 0.5) * 40, b = 1.5 + r() * 1.3, f = Math.round(205 + r() * 50), v = g.createLinearGradient(0, S, 0, S - h);
      v.addColorStop(0, `rgb(${f * 0.7},${f * 0.75},${f * 0.6})`); v.addColorStop(1, `rgb(${f},${f},${f * 0.92})`); g.fillStyle = v;
      g.beginPath(); g.moveTo(x - b, S); g.quadraticCurveTo(x + n * 0.3 - b * 0.7, S - h * 0.6, x + n, S - h); g.quadraticCurveTo(x + n * 0.3 + b * 0.7, S - h * 0.6, x + b, S); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    // Fünf schmale Halmgruppen rund um die Mitte, jede nach außen geneigt. Drei gekreuzte Flächen sahen von oben wie Sterne aus.
    const rz = pseudoZufall(21), teile = [0, 1, 2, 3, 4].map((i) => {
      const w = i * 1.257 + rz() * 0.9, d = 0.05 + rz() * 0.15, b = 0.19 + rz() * 0.12, u0 = rz() * (1 - b / 0.56), neig = 0.05 + rz() * 0.07;
      const p = new THREE.PlaneGeometry(b, 0.19).translate(0, 0.085, 0), pos = p.getAttribute('position') as THREE.BufferAttribute, uv = p.getAttribute('uv') as THREE.BufferAttribute;
      for (let j = 0; j < pos.count; j++) { if (pos.getY(j) > 0.1) pos.setZ(j, neig); uv.setX(j, u0 + uv.getX(j) * (b / 0.56)); }
      return p.rotateY(Math.PI / 2 - w + (rz() - 0.5) * 1.3).translate(Math.cos(w) * d, 0, Math.sin(w) * d);
    }), geo = mergeGeometries(teile), n = geo.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const mat = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide }); wind(mat, 0.12, true);
    this.netz = new THREE.InstancedMesh(geo, mat, 5200); this.netz.setColorAt(0, new THREE.Color()); this.netz.frustumCulled = false; this.netz.receiveShadow = true; this.gruppe.add(this.netz);
    if (zeit === 'herbst' || zeit === 'winter') { // im Winter liegt nur noch wenig, braun und eingerollt
      const f = new THREE.Shape(); f.moveTo(-0.075, 0); f.quadraticCurveTo(0, -0.05, 0.075, 0); f.quadraticCurveTo(0, 0.05, -0.075, 0);
      this.laub = new THREE.InstancedMesh(new THREE.ShapeGeometry(f, 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 2600); this.laub.setColorAt(0, new THREE.Color()); this.laub.frustumCulled = false; this.laub.receiveShadow = true; this.gruppe.add(this.laub);
    }
  }
  update(p: THREE.Vector3) {
    const Z = 0.46, R = 18, cx = Math.floor(p.x / 3), cz = Math.floor(p.z / 3); if (cx === this.zelle[0] && cz === this.zelle[1]) return; this.zelle = [cx, cz];
    const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), f = new THREE.Color(), o = new THREE.Vector3(), g = new THREE.Vector3();
    const winter0 = this.zeit === 'winter';
    const [f0, f1] = this.zeit === 'herbst' ? [0xb0ad62, 0xc2b870] : winter0 ? [0xb39a72, 0xd2bd94] : this.zeit === 'fruehling' ? [0x9cb86a, 0xaec67c] : [0x9fb46c, 0xb2c27e];
    let n = 0, l = 0; const i0 = Math.floor((p.x - R) / Z), i1 = Math.ceil((p.x + R) / Z), k0 = Math.floor((p.z - R) / Z), k1 = Math.ceil((p.z + R) / Z);
    const winter = winter0; // im Schnee nur trockene Halme, in lockeren Gruppen
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const x = (i + h(i, k)) * Z, z = (k + h(k, i + 7)) * Z, d = Math.hypot(x - p.x, z - p.z); if (d > R || !this.maske.frei(x, z)) continue;
      if (winter && h(i + 5, k + 9) > 0.03 + 0.42 * Math.max(0, Math.sin(x * 0.19 + Math.sin(z * 0.13) * 2.2) * Math.sin(z * 0.23 + 1.3) - 0.35)) continue;
      const s = (winter ? 0.75 : 1) * (0.4 + h(i + 3, k) * 0.5 + 0.55 * Math.max(0, Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) * Math.sin(z * 0.37 + 1))) * Math.min(1, (R - d) / 7); if (s < 0.12 || n >= this.netz.instanceMatrix.count) continue;
      m.compose(o.set(x, -0.02, z), q.setFromAxisAngle(Y, h(i, k + 5) * 6.28), winter ? g.set(0.7, s * 1.9 * (0.6 + h(i + 2, k + 4) * 0.8), 0.7) : g.set(0.8 + s * 0.4, s, 0.8 + s * 0.4)); this.netz.setMatrixAt(n, m); this.netz.setColorAt(n++, f.setHex(f0).lerp(new THREE.Color(f1), h(i + 11, k + 2)));
    }
    this.netz.count = n; this.netz.instanceMatrix.needsUpdate = true; this.netz.instanceColor!.needsUpdate = true;
    if (this.laub) {
      for (const [bi, b] of this.baeume.entries()) { if (b[3] === 1 || b[3] === 3 || Math.hypot(b[0] - p.x, b[1] - p.z) > 34) continue; for (let i = 0; i < (winter ? 16 : 70) && l < 2600; i++) { const w = h(i, bi) * 6.28, d = Math.sqrt(h(bi, i + 2)) * b[2] * 0.48; m.compose(o.set(b[0] + Math.cos(w) * d, (winter ? 0.012 : 0.045) + h(i, 3) * 0.03, b[1] + Math.sin(w) * d), q.setFromEuler(new THREE.Euler((h(i, 5) - 0.5) * 0.5, h(i, 7) * 6.28, (h(i, 9) - 0.5) * 0.5)), g.setScalar((winter ? 0.62 : 1) * (0.8 + h(i, 4) * 0.7))); this.laub.setMatrixAt(l, m); this.laub.setColorAt(l++, f.setHex((winter ? [0x6e4e30, 0x7d5a36, 0x5c4230, 0x8a683e] : LAUB.herbst)[(i + bi) % (winter ? 4 : 6)])); } }
      this.laub.count = l; this.laub.instanceMatrix.needsUpdate = true; this.laub.instanceColor!.needsUpdate = true;
    }
  }
}
