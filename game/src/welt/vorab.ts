// Meldet die großen Grafikprogramme gleich zu Beginn des Ladens an. Die Grafikkarte übersetzt sie, während die Welt gebaut wird;
// später finden die echten Materialien ihr fertiges Programm im Zwischenspeicher von three.js.
// Ein Eintrag muss dieselben Merkmale haben wie das echte Material (Karte, Eckfarben, Seiten, Durchsicht), sonst nützt er nichts, schadet aber auch nicht.
import * as THREE from 'three';
import type { Bauer } from './bauer';
import { bildflaeche } from './bauer';
import { figurVorab } from './figur2';
import { hausMaterial } from './haeuser';
import { beleuchte, belege } from './stoffe';
import { jahreszeit } from '../kern/stand';

/** Gibt eine unsichtbar kleine Gruppe zurück. Sie wird nie gezeichnet, muss aber bis zum Ende des Ladens leben, damit die Programme nicht freigegeben werden. */
export function vorabGruppe(bauer: Bauer): THREE.Group {
  const g = new THREE.Group(), form = new THREE.BoxGeometry(0.01, 0.01, 0.01), leer = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), L = THREE.MeshLambertMaterial;
  leer.colorSpace = THREE.SRGBColorSpace;
  const m = (mat: THREE.Material) => { const n = new THREE.Mesh(form, mat); g.add(n); };
  for (const x of bauer.vorab()) m(x);
  // Boden und Häuser
  m(belege(new L({ map: leer }), { art: 'aussen', stoff: jahreszeit() === 'winter' ? 'schnee' : 'gras', trampel: true }));
  m(belege(new L({ vertexColors: true, polygonOffset: true }), { art: 'aussen', rand: true, spuren: true }));
  m(beleuchte(new L({ map: leer, vertexColors: true, transparent: true }))); m(beleuchte(new L({ alphaMap: leer, alphaTest: 0.012, transparent: true }))); m(beleuchte(new L({ alphaMap: leer, transparent: true, side: THREE.DoubleSide, forceSinglePass: true })));
  m(hausMaterial());
  // Schilder, Kleinteile, Möbel
  m(bildflaeche(0.01, 0.01, () => {}).material as THREE.Material);
  for (const stoff of [null, 'glatt', 'holz', 'metall'] as const) m(belege(new L({ color: 1 }), { art: 'beide', stoff }));
  m(belege(new L({ vertexColors: true }), { art: 'beide', stoff: 'gewebe' })); m(belege(new L({ vertexColors: true }), { art: 'beide' })); m(belege(new L({ vertexColors: true }), { art: 'aussen', stoff: 'glatt' }));
  m(new L({ color: 1 })); m(new L({ vertexColors: true })); m(new L({ map: leer })); m(new L({ color: 1, side: THREE.DoubleSide }));
  // Menschen
  for (const x of figurVorab(leer)) g.add(new THREE.SkinnedMesh(form, x));
  return g;
}
