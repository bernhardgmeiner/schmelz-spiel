// Außenhülle der Schule aus dem GLB, mit selbst gezeichneten Fassaden.
// Koordinaten im ganzen Spiel: Ursprung = Haupteingang, +z = Norden (ins Haus),
// +x = Westen, y = oben, Einheit Meter.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { GRUPPE_WAND } from './bauer';
import type { Himmel } from './himmel';

const HOEHE_KORREKTUR = 1.1;
const EINGANG = new THREE.Vector3(-2.7, 0, -33.055);
const WINKEL = -0.1101;
export const TUER_BREITE = 4.94;
export const TUER_HOEHE = 4.35;

const PUTZ = '#ebe5d8', PUTZ_D = '#d8d0c0', RAHMEN = '#f4f3ee', BLAU = '#2f62b5';

/** Farbe je Netz des Modells; Zeichnung = eigene Fassadentextur. */
const FARBEN: Record<number, number | string> = {
  0: 0xe9e3d6, 1: 0xf1ede3, 2: 0xefbe3d, 3: 'toilette', 4: 'haupt', 5: 0xdfd8ca, 6: 'dazwischen',
  7: 0xc9c7bf, 8: 0x9fd0dc, 9: 0xaab0b3, 10: 0xdcd8ce, 12: 0xdfd8ca, 13: 'turnsaal',
};

type Zeichner = (g: CanvasRenderingContext2D, w: number, h: number, licht: boolean) => void;

function scheibe(g: CanvasRenderingContext2D, x: number, y: number, b: number, h: number, licht: boolean, an: boolean) {
  if (licht) { g.fillStyle = an ? '#ffd98a' : '#1a2233'; g.fillRect(x, y, b, h); return; }
  const v = g.createLinearGradient(x, y, x + b * 0.4, y + h);
  v.addColorStop(0, '#5f97b8'); v.addColorStop(0.5, '#9fcbdc'); v.addColorStop(1, '#6fa5c2');
  g.fillStyle = v; g.fillRect(x, y, b, h);
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.beginPath(); g.moveTo(x + b * 0.15, y); g.lineTo(x + b * 0.4, y); g.lineTo(x + b * 0.18, y + h); g.lineTo(x - 0 + b * 0.0, y + h); g.fill();
}

function putz(g: CanvasRenderingContext2D, w: number, h: number, licht: boolean, y0 = 0, y1 = 1, linien = true) {
  g.fillStyle = licht ? '#000' : PUTZ; g.fillRect(0, y0 * h, w, (y1 - y0) * h);
  if (licht || !linien) return;
  g.fillStyle = PUTZ_D;
  for (let y = y0 * h; y < y1 * h; y += h * 0.038) g.fillRect(0, y, w, Math.max(1.5, h * 0.0035));
}

const ZEICHNER: Record<string, Zeichner> = {
  haupt: (g, w, h, licht) => {
    putz(g, w, h, licht);
    const reihen: [number, number][] = [[0.115, 0.275], [0.415, 0.585], [0.724, 0.89]];
    reihen.forEach(([a, b], r) => {
      const y = a * h, hh = (b - a) * h;
      if (!licht) { g.fillStyle = '#cfc6b4'; g.fillRect(0, y - h * 0.008, w, hh + h * 0.016); }
      for (const [xa, xb, blau] of [[-0.42, 0.44, 0.02], [0.57, 1.43, 0.84]] as [number, number, number][]) {
        const x = xa * w, bb = (xb - xa) * w;
        scheibe(g, x, y, bb, hh, licht, (r + (xa > 0 ? 1 : 0)) % 2 === 0);
        if (licht) continue;
        g.strokeStyle = RAHMEN; g.lineWidth = w * 0.028; g.strokeRect(x, y, bb, hh);
        g.beginPath(); g.moveTo(x, y + hh * 0.24); g.lineTo(x + bb, y + hh * 0.24); g.stroke();
        for (const bx of [blau - (xa > 0 ? 0 : 0.18), xa > 0 ? blau + 1 : blau + 1]) void bx;
        g.strokeStyle = BLAU; g.lineWidth = w * 0.045;
        const fx = xa > 0 ? 0.84 * w : -0.16 * w;
        g.strokeRect(fx, y + hh * 0.26, w * 0.34, hh * 0.72);
        g.beginPath(); g.moveTo(fx + w * 0.17, y + hh * 0.26); g.lineTo(fx + w * 0.17, y + hh * 0.98); g.stroke();
      }
    });
  },
  dazwischen: (g, w, h, licht) => {
    putz(g, w, h, licht, 0, 0.55, false); putz(g, w, h, licht, 0.55, 1);
    for (const x of [0.02, 0.53]) {
      scheibe(g, x * w, 0.02 * h, 0.45 * w, 0.12 * h, licht, x < 0.5);
      if (!licht) { g.strokeStyle = RAHMEN; g.lineWidth = w * 0.012; g.strokeRect(x * w, 0.02 * h, 0.45 * w, 0.12 * h); }
    }
    if (!licht) { g.fillStyle = PUTZ_D; g.fillRect(0, 0.545 * h, w, h * 0.012); }
  },
  toilette: (g, w, h, licht) => {
    putz(g, w, h, licht);
    for (const [x, b] of [[0.1, 0.23], [0.355, 0.27], [0.65, 0.23]]) {
      scheibe(g, x * w, 0.46 * h, b * w, 0.11 * h, licht, x > 0.3);
      if (!licht) { g.strokeStyle = RAHMEN; g.lineWidth = w * 0.012; g.strokeRect(x * w, 0.46 * h, b * w, 0.11 * h); }
    }
    for (const x of [0.355, 0.495]) {
      scheibe(g, x * w, 0.61 * h, 0.13 * w, 0.38 * h, licht, false);
      if (!licht) { g.strokeStyle = BLAU; g.lineWidth = w * 0.014; g.strokeRect(x * w, 0.61 * h, 0.13 * w, 0.38 * h); }
    }
  },
  turnsaal: (g, w, h, licht) => {
    g.fillStyle = licht ? '#000' : '#efbe3d'; g.fillRect(0, 0, w, h);
    if (!licht) { g.fillStyle = PUTZ; g.fillRect(0, h * 0.73, w, h * 0.27); }
    scheibe(g, 0, h * 0.24, w, h * 0.2, licht, true);
    if (!licht) { g.fillStyle = '#bcd3da'; g.fillRect(0, h * 0.44, w, h * 0.21); }
    scheibe(g, 0, h * 0.65, w, h * 0.075, licht, false);
    if (!licht) { g.fillStyle = RAHMEN; for (const x of [0, 0.5]) g.fillRect(x * w, h * 0.23, w * 0.07, h * 0.5); g.fillRect(0, h * 0.435, w, h * 0.012); g.fillRect(0, h * 0.645, w, h * 0.012); }
  },
};
const GROESSE: Record<string, [number, number]> = { haupt: [334, 900], dazwischen: [800, 630], toilette: [600, 420], turnsaal: [260, 800] };

function textur(name: string, vorlage: THREE.Texture, licht: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  [c.width, c.height] = GROESSE[name];
  ZEICHNER[name](c.getContext('2d')!, c.width, c.height, licht);
  const t = new THREE.CanvasTexture(c);
  t.flipY = vorlage.flipY; t.wrapS = vorlage.wrapS; t.wrapT = vorlage.wrapT;
  t.repeat.copy(vorlage.repeat); t.offset.copy(vorlage.offset); t.rotation = vorlage.rotation; t.center.copy(vorlage.center);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export async function ladeGebaeude(szene: THREE.Scene, physik: RAPIER.World, himmel: Himmel, laden: (a: number) => void) {
  const gltf = await new GLTFLoader().loadAsync(new URL('modell/grg15-gebaeude.glb', document.baseURI).href, (e) => e.total && laden(e.loaded / e.total));
  gltf.scene.updateMatrixWorld(true);
  const zuUns = new THREE.Matrix4()
    .compose(EINGANG, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), WINKEL), new THREE.Vector3(1, 1, 1))
    .invert()
    .multiply(new THREE.Matrix4().makeTranslation(0, HOEHE_KORREKTUR, 0));
  const huelle = new THREE.Group();
  huelle.name = 'huelle';
  const netze: THREE.Mesh[] = [];
  gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) netze.push(o as THREE.Mesh); });

  for (const m of netze) {
    const idx = parseInt(/mesh_(\d+)/.exec(m.name)?.[1] ?? '-1', 10);
    if (idx === 11 || idx === 14) continue; // aufgemalte Türen: durch echte ersetzt
    const geo = (m.geometry as THREE.BufferGeometry).clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(zuUns, m.matrixWorld));
    oeffne(geo);
    geo.computeVertexNormals();
    const f = FARBEN[idx] ?? 0xe9e3d6;
    const vorlage = (m.material as THREE.MeshStandardMaterial).map;
    let mat: THREE.MeshLambertMaterial;
    if (typeof f === 'string' && vorlage) {
      mat = new THREE.MeshLambertMaterial({ map: textur(f, vorlage, false), emissive: 0xffffff, emissiveMap: textur(f, vorlage, true), emissiveIntensity: 0 });
      himmel.leuchtend.push({ mat, staerke: 0.95 });
    } else {
      mat = new THREE.MeshLambertMaterial({ color: typeof f === 'number' ? f : 0xe9e3d6 });
    }
    if (idx === 8) {
      Object.assign(mat, { transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
      mat.emissive.setHex(0xffe2a8); mat.emissiveIntensity = 0;
      himmel.leuchtend.push({ mat, staerke: 0.55 });
    }
    const neu = new THREE.Mesh(geo, mat);
    neu.castShadow = idx !== 8; neu.receiveShadow = true;
    huelle.add(neu);

    const pos = geo.getAttribute('position');
    const index = new Uint32Array(geo.index!.array);
    if (index.length >= 3) physik.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pos.array), index).setCollisionGroups(GRUPPE_WAND));
  }
  szene.add(huelle);
  return huelle;
}

/** Entfernt Flächen, wo echte Türen hinkommen: Haupteingang und Rückseite des Turnsaals. */
function oeffne(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute('position');
  const alt = geo.index ? Array.from(geo.index.array) : Array.from({ length: pos.count }, (_, i) => i);
  const neu: number[] = [];
  const v = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < alt.length; i += 3) {
    v.set(0, 0, 0);
    let flach = true;
    for (let k = 0; k < 3; k++) { t.fromBufferAttribute(pos, alt[i + k]); v.add(t); if (Math.abs(t.z - 83) > 0.12) flach = false; }
    v.divideScalar(3);
    const eingang = Math.abs(v.x) < 2.6 && v.y < TUER_HOEHE + 0.05 && Math.abs(v.z) < 0.4;
    const hinten = flach && Math.abs(v.x) < 10 && v.y < 5.72;
    if (!eingang && !hinten) neu.push(alt[i], alt[i + 1], alt[i + 2]);
  }
  geo.setIndex(neu);
}
