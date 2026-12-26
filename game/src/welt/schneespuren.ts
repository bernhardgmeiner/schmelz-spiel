// Alte Spuren auf den verschneiten Wiesen: wer vor uns da war. Menschen, Hunde an ihrer Seite, Feldhasen, Krähen; dazu Zweige unter den Bäumen.
import * as THREE from 'three';
import { pseudoZufall } from './bauer';
import type { Baum } from './baeume';

/** Vier Abdrücke nebeneinander: Schuh, Pfote, Hase (ein ganzer Satz), Krähe. Die Gehrichtung zeigt im Bild nach oben. */
function abdruecke(): THREE.CanvasTexture {
  const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S; const g = c.getContext('2d')!;
  const oval = (x: number, y: number, a: number, b: number, w = 0) => { for (let i = 5; i >= 0; i--) { g.fillStyle = `rgba(255,255,255,${0.14 + (5 - i) * 0.045})`; g.beginPath(); g.ellipse(x, y, a + i * 0.9 - 1, b + i * 0.9 - 1, w, 0, 7); g.fill(); } };
  oval(64, 40, 20, 33, 0.06); oval(61, 99, 15, 19); oval(62, 72, 12, 16); // Schuh, vom Tauen schon weich
  oval(192, 78, 24, 19); for (const [x, y, w] of [[-29, -8, -0.4], [-11, -31, -0.12], [11, -31, 0.12], [29, -8, 0.4]]) oval(192 + x, 70 + y, 9, 13, w); // Pfote
  oval(294, 30, 8, 21, 0.1); oval(346, 34, 8, 21, -0.1); oval(318, 82, 6, 9); oval(323, 112, 6, 9); // Hase: Hinterläufe setzen vor den Vorderläufen auf
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineCap = 'round'; g.lineWidth = 8; for (const [x, y] of [[-26, -40], [0, -54], [26, -40], [0, 46]]) { g.beginPath(); g.moveTo(448, 72); g.lineTo(448 + x, 72 + y); g.stroke(); } // Krähe
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

export function schneespuren(frei: (x: number, z: number) => boolean, baeume: Baum[]): THREE.Group {
  const r = pseudoZufall(613), pos: number[] = [], uv: number[] = [], ix: number[] = [], gruppe = new THREE.Group();
  /** Ein Abdruck: vor = Richtung (Winkel), b und l in Metern */
  const druck = (art: number, x: number, z: number, vor: number, b: number, l: number, kipp = false) => {
    if (!frei(x, z)) return; const k = pos.length / 3, fx = Math.sin(vor), fz = Math.cos(vor);
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + (-fz * p * b + fx * q * l) / 2, 0.011, z + (fx * p * b + fz * q * l) / 2); uv.push((art + (kipp ? 1 - (p + 1) / 2 : (p + 1) / 2)) / 4, (q + 1) / 2); }
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  /** Geschwungener Weg; jeder Punkt kommt mit seiner Richtung */
  const weg = (x: number, z: number, w: number, schritt: number, n: number, biegt: number, f: (x: number, z: number, w: number, i: number) => void) => {
    let dreh = (r() - 0.5) * biegt; for (let i = 0; i < n; i++) { dreh += (r() - 0.5) * biegt * 0.35; dreh *= 0.95; w += dreh; x += Math.sin(w) * schritt; z += Math.cos(w) * schritt; f(x, z, w, i); }
  };
  const start = (): [number, number, number] => { for (let i = 0; i < 40; i++) { const nah = r() < 0.72, x = nah ? -62 + r() * 112 : -120 + r() * 175, z = nah ? -52 + r() * 78 : -52 + r() * 165; if (frei(x, z)) return [x, z, r() * 6.28]; } return [0, -40, 0]; };
  for (let i = 0; i < 62; i++) { // Menschen, jede dritte Person mit Hund
    const [x, z, w] = start(), schuh = 0.13 + r() * 0.035, schritt = 0.6 + r() * 0.16, hund = i % 3 === 0;
    weg(x, z, w, schritt, 50 + Math.floor(r() * 60), 0.05, (a, b, v, k) => {
      const s = k % 2 ? 1 : -1; druck(0, a + Math.cos(v) * s * 0.085, b - Math.sin(v) * s * 0.085, v - s * 0.12 + (r() - 0.5) * 0.08, schuh, schuh * 2.45, s < 0);
      if (hund) for (let h = 0; h < 2; h++) { const q = Math.sin(k * 0.21) * 0.5 + 0.95, t = (h ? 1 : -1) * 0.055, u = h * 0.33; druck(1, a + Math.cos(v) * (q + t) + Math.sin(v) * u, b - Math.sin(v) * (q + t) + Math.cos(v) * u, v + (r() - 0.5) * 0.2, 0.085, 0.09); }
    });
  }
  for (let i = 0; i < 22; i++) { const [x, z, w] = start(); weg(x, z, w, 0.85 + r() * 0.5, 34 + Math.floor(r() * 40), 0.16, (a, b, v) => druck(2, a, b, v + (r() - 0.5) * 0.12, 0.24, 0.42)); }
  for (let i = 0; i < 70; i++) { const [x, z, w] = start(); weg(x, z, w, 0.17, 16 + Math.floor(r() * 34), 0.35, (a, b, v, k) => druck(3, a + Math.cos(v) * (k % 2 ? 0.03 : -0.03), b - Math.sin(v) * (k % 2 ? 0.03 : -0.03), v, 0.075, 0.1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const n = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: abdruecke(), color: new THREE.Color(0.13, 0.19, 0.32), transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -80 }));
  n.renderOrder = 1.1; gruppe.add(n);

  // Abgebrochene Zweige unter den Laubbäumen, halb eingesunken
  const zp: number[] = [], zi: number[] = [];
  const stab = (a: THREE.Vector3, b: THREE.Vector3, d0: number, d1: number) => { const k = zp.length / 3, q = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x).normalize(); for (const [m, d] of [[a, d0], [b, d1]] as [THREE.Vector3, number][]) for (const [s, h] of [[-1, 0], [0, 1.3], [1, 0]]) zp.push(m.x + q.x * s * d, m.y + h * d, m.z + q.z * s * d); for (const s of [0, 1]) zi.push(k + s, k + s + 1, k + s + 4, k + s, k + s + 4, k + s + 3); };
  for (const [x, z, h, art] of baeume) {
    if (art !== 0 && art !== 2 || h < 5 || x < -140 || x > 60 || z < -70 || z > 125) continue;
    for (let i = 0; i < 5; i++) {
      const w = r() * 6.28, d = 0.7 + r() * h * 0.3, a = new THREE.Vector3(x + Math.cos(w) * d, 0.006, z + Math.sin(w) * d); if (!frei(a.x, a.z)) continue;
      let v = r() * 6.28, dick = 0.004 + r() * 0.006; const l = 0.18 + r() * 0.5; let p = a;
      for (let k = 0; k < 3; k++) { v += (r() - 0.5) * 0.7; const e = p.clone().add(new THREE.Vector3(Math.cos(v) * l / 3, k === 1 ? r() * 0.03 : 0, Math.sin(v) * l / 3)); stab(p, e, dick, dick * 0.7); if (k) { const s = v + (r() < 0.5 ? 0.8 : -0.8); stab(p, p.clone().add(new THREE.Vector3(Math.cos(s) * l * 0.24, r() * 0.03, Math.sin(s) * l * 0.24)), dick * 0.6, dick * 0.25); } p = e; dick *= 0.7; }
    }
  }
  const zg = new THREE.BufferGeometry(); zg.setAttribute('position', new THREE.Float32BufferAttribute(zp, 3)); zg.setIndex(zi); zg.computeVertexNormals();
  const zm = new THREE.Mesh(zg, new THREE.MeshLambertMaterial({ color: 0x4a3b30, side: THREE.DoubleSide })); zm.receiveShadow = true; gruppe.add(zm);
  return gruppe;
}
