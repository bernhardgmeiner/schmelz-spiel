// Spielfeldlinien als Textur mit Verkleinerungen: Schmale Bänder aus Dreiecken zerfallen in der Ferne in Striche und flimmern beim Gehen.

import * as THREE from 'three';
import { gibBildFrei } from '../kern/speicher';
import { beleuchte } from './stoffe';

export interface Stift {
  g: CanvasRenderingContext2D;
  /** Deckkraft, Breite in Metern, Strichmuster in Metern */
  stil: (deckung: number, breite: number, strich?: number[]) => void;
  li: (x0: number, z0: number, x1: number, z1: number) => void;
  bogen: (x: number, z: number, r: number, w0?: number, w1?: number) => void;
}

/**
 * Linien eines Platzes, der in beide Richtungen spiegelgleich ist: Gezeichnet wird nur das Viertel im Südosten (0,0 = Mitte, Angaben in Metern).
 * Die Textur enthält nur die Deckung, die Farbe kommt aus dem Material. So wird keine Farbe doppelt abgedunkelt, und die Ränder bleiben sauber.
 */
export function linienNetz(cx: number, cz: number, breite: number, laenge: number, y: number, farbe: number, male: (s: Stift) => void): THREE.Mesh {
  const B = 1024, H = 2048, c = document.createElement('canvas'); c.width = B; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, B, H); g.scale(B / (breite / 2), H / (laenge / 2)); g.lineCap = 'butt';
  male({ g,
    stil: (d, b, strich = []) => { g.strokeStyle = `rgba(255,255,255,${d})`; g.lineWidth = b; g.setLineDash(strich); },
    li: (x0, z0, x1, z1) => { g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); },
    bogen: (x, z, r, w0 = 0, w1 = Math.PI * 2) => { g.beginPath(); g.arc(x, z, r, w0, w1); g.stroke(); } });
  const t = gibBildFrei(new THREE.CanvasTexture(c)); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 16; t.flipY = false;
  const geo = new THREE.PlaneGeometry(breite, laenge).rotateX(-Math.PI / 2).translate(cx, y, cz), uv = geo.getAttribute('uv') as THREE.BufferAttribute, p = geo.getAttribute('position');
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.getX(k) - cx) / (breite / 2), (p.getZ(k) - cz) / (laenge / 2));
  // alphaTest: Wo nichts gezeichnet ist (fast überall), bricht der Bildpunkt vor der Beleuchtung ab
  const m = beleuchte(new THREE.MeshLambertMaterial({ color: farbe, alphaMap: t, alphaTest: 0.012, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -80 }));
  const netz = new THREE.Mesh(geo, m); netz.receiveShadow = true; netz.renderOrder = 1; netz.matrixAutoUpdate = false; return netz;
}
