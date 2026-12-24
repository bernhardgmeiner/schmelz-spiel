// Weltmatrizen nur für das, was sichtbar ist. three.js rechnet sonst in jedem Bild alle rund 3300 Knoten durch,
// davon 2500 Knochen von Figuren, die gerade niemand sieht. Auf schwachen Rechnern sind das mehrere Millisekunden.

import * as THREE from 'three';

/** Wie Object3D.updateMatrixWorld, lässt aber Unsichtbares aus. Wird es wieder sichtbar, rechnet es sich im selben Bild neu. */
export function matrizen(o: THREE.Object3D, zwang = false) {
  if ((o as THREE.Camera).isCamera || (o as THREE.SkinnedMesh).isSkinnedMesh) { o.updateMatrixWorld(zwang); return; } // rechnen selbst mehr als nur die Matrix
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || zwang) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix);
    o.matrixWorldNeedsUpdate = false; zwang = true;
  }
  const k = o.children;
  for (let i = 0; i < k.length; i++) if (k[i].visible) matrizen(k[i], zwang); else if (zwang) k[i].matrixWorldNeedsUpdate = true;
}

/** Steht fest: Matrizen einmal rechnen, danach nie wieder. */
export function festsetzen(o: THREE.Object3D) {
  o.updateWorldMatrix(true, true);
  o.traverse((x) => { x.updateMatrix(); x.matrixAutoUpdate = false; });
  o.updateMatrixWorld(true);
}
