// Gescannte Pflanzen (Poly Haven, CC0), verkleinert mit werkzeuge/scans/pflanzen.mjs: Die Farbe liegt in den Eckpunkten,
// so passen sie ohne eigene Bilder ins vorberechnete Raumlicht. Kommt die Datei nicht an, zeichnet moebel.ts die alten Pflanzen.
import * as THREE from 'three';
import type { Bauer, BauOpt } from './bauer';

interface Scan { geo: THREE.BufferGeometry; farben: Float32Array; hoehe: number }
const SCANS = new Map<string, Scan>();
export type Pflanzenart = 'potted_plant_01' | 'potted_plant_02' | 'potted_plant_04';

export async function ladeScans() {
  try {
    const a = await fetch(`${import.meta.env.BASE_URL}modelle/pflanzen.bin`); if (!a.ok) return;
    const d = await a.arrayBuffer(), kl = new DataView(d).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 4, kl))) as { name: string; ecken: number; dreiecke: number; mass: number; hoehe: number }[], c = new THREE.Color();
    let o = 4 + kl; const weiter = (n: number) => { const v = o; o += n + ((4 - (n % 4)) % 4); return v; };
    for (const k of kopf) {
      const n = k.ecken * 3, p = Float32Array.from(new Int16Array(d, weiter(n * 2), n), (v) => (v / 32767) * k.mass), r = Float32Array.from(new Int8Array(d, weiter(n), n), (v) => v / 127), f = new Uint8Array(d, weiter(n), n), farben = new Float32Array(n), geo = new THREE.BufferGeometry();
      for (let i = 0; i < n; i += 3) { c.setRGB(f[i] / 255, f[i + 1] / 255, f[i + 2] / 255, THREE.SRGBColorSpace); farben[i] = c.r; farben[i + 1] = c.g; farben[i + 2] = c.b; }
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(r, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(d, weiter(k.dreiecke * 6), k.dreiecke * 3).slice(), 1));
      SCANS.set(k.name, { geo, farben, hoehe: k.hoehe });
    }
  } catch { /* ohne Scans geht es auch */ }
}
/** Stellt eine Pflanze auf; hoehe in Metern samt Topf. false = Scan fehlt */
export function stelleScan(b: Bauer, art: Pflanzenart, x: number, y: number, z: number, hoehe: number, drehung: number, opt: BauOpt): boolean {
  const s = SCANS.get(art); if (!s) return false;
  const g = hoehe / s.hoehe; b.form(s.geo, new THREE.Matrix4().makeRotationY(drehung).scale(new THREE.Vector3(g, g, g)).setPosition(x, y, z), 0xffffff, { ...opt, farben: s.farben }); return true;
}
/** Fester Zufall aus dem Standort: Dieselbe Stelle bekommt immer dieselbe Pflanze */
export const ortZahl = (x: number, y: number, z: number) => { const v = Math.sin(x * 12.99 + y * 37.7 + z * 78.23) * 43758.5; return v - Math.floor(v); };
