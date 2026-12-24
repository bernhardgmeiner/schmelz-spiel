// Nach dem Schluss liegen die Dinge aus der Kapsel in den Räumen, passend zu dem, was die Leute
// erzählen (NACHHER in schluss.ts). Beim leisen Weg hat Frau Brandl vier davon versteckt: Die sieht man nicht.

import * as THREE from 'three';
import { baueDing, type Ding } from './kapsel';
import { stand } from '../kern/stand';

const LIEGT = -Math.PI / 2;
const VERSTECKT: Ding[] = ['heft', 'zeitung', 'kerne', 'seil'];
/** Ding, Ort, Drehung (x, y, z in der Reihenfolge YXZ) */
const PLAETZE: [Ding, [number, number, number], [number, number, number]][] = [
  ['buch', [18.7, 1.062, 17.5], [LIEGT, 1.9, 0]],
  ['roehrchen', [-16.6, 1.236, 13.72], [0, 0.5, LIEGT]],
  ['heft', [19.36, 1.05, 34.76], [LIEGT, 2.8, 0]],
  ['noten', [-15.9, 1.56, 33.655], [-0.25, Math.PI, 0]],
  ['zeitung', [6.15, 4.782, 9.4], [LIEGT, 0.35, 0]],
  ['kerne', [5.8, 0.66, 97.2], [LIEGT, 2.7, 0]],
  ['seil', [9.56, 1.75, 70.6], [0, -Math.PI / 2, 0]],
];

export class Nachlass {
  private dinge: THREE.Group[] = [];
  constructor(private szene: THREE.Scene) {}
  /** Legt die Dinge hin, sobald die Geschichte zu Ende ist. */
  zeige(da: boolean) {
    if (da && !this.dinge.length) this.dinge = PLAETZE.map(([d, ort, [x, y, z]]) => {
      const g = new THREE.Group(); g.name = `nachlass-${d}`;
      const ding = baueDing(d); g.add(ding);
      if (d === 'kerne') ding.remove(...ding.children.slice(1)); // Die Kerne sind gesetzt, nur das Kuvert steckt noch da
      g.position.set(...ort); g.rotation.set(x, y, z, 'YXZ');
      this.szene.add(g);
      return g;
    });
    this.dinge.forEach((g, i) => { g.userData.da = da && !(stand.entscheidung === 'leise' && VERSTECKT.includes(PLAETZE[i][0])); });
  }
  update(nah: (p: THREE.Vector3, weit: number) => boolean) { for (const g of this.dinge) g.visible = g.userData.da && nah(g.position, 22); }
}
