// Hintippen und hingehen: Ein Tipp auf den Boden schickt die Figur dorthin, ein Tipp auf eine Person oder ein Ding geht hin und fängt gleich damit an.
// Den Weg um Ecken und über Stiegen kennt die Wegsuche. Jede eigene Bewegung bricht ab.
import * as THREE from 'three';
import type { P3 } from './orte';
import type { Wegsuche } from './wege';

export interface Gehziel { ort: P3; /** laufen statt gehen */ schnell: boolean; /** Ding oder Person, mit der es dort losgeht */ id?: string }

const NEU = 0.22, HAENGT = 1.1;
export class Hingehen {
  ziel: Gehziel | null = null;
  private uhr = 0; private weg: P3 | null = null; private amZiel = false; private nah = Infinity; private steht = 0; private seit = 0;
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; private puls = 0;
  /** -1 bis 1 in der Welt, 0 = nicht unterwegs */
  private vorher = new THREE.Vector3();
  readonly richtung = new THREE.Vector3(); staerke = 0;

  constructor(szene: THREE.Scene, private suche: Wegsuche) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffa62b, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 40), m); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.ring.renderOrder = 3; this.ring.matrixAutoUpdate = true; szene.add(this.ring);
  }
  los(z: Gehziel) {
    this.ziel = z; this.uhr = 0; this.nah = Infinity; this.steht = 0; this.seit = 0; this.amZiel = false; this.puls = 0; this.weg = null;
    this.ring.visible = true; this.ring.position.set(z.ort[0], z.ort[1] + 0.035, z.ort[2]);
  }
  ab() { this.ziel = null; this.staerke = 0; }
  /** Rechnet die Richtung fürs nächste Bild. Gibt zurück, womit man angekommen ist (''  = am Boden, sonst die Kennung des Dings), oder null, solange es weitergeht */
  update(dt: number, pos: THREE.Vector3, naheId: string | null, ruhig: boolean): string | null {
    const r = this.ring, z = this.ziel; this.puls += dt;
    const soll = z ? 0.85 : 0; r.material.opacity += (soll - r.material.opacity) * (1 - Math.exp(-dt * (z ? 14 : 7))); if (!z && r.material.opacity < 0.02) r.visible = false;
    if (r.visible) { const g = ruhig ? 1 : 1 + Math.max(0, 0.9 * Math.exp(-this.puls * 7)) + 0.06 * Math.sin(this.puls * 4); r.scale.setScalar(g); r.updateMatrix(); r.updateMatrixWorld(true); }
    const sprang = this.vorher.distanceToSquared(pos) > 9; this.vorher.copy(pos); if (!z) return null;
    if (sprang) { this.ab(); return null; } // versetzt (Karte, Lift, Blende): Der alte Weg gilt nicht mehr
    this.seit += dt; this.uhr -= dt;
    const d = Math.hypot(z.ort[0] - pos.x, z.ort[2] - pos.z), gleich = Math.abs(z.ort[1] - pos.y) < 1.2;
    if (z.id && naheId === z.id && gleich && d < 1.5) { this.ab(); return z.id; }
    if (gleich && d < (z.id ? 0.55 : 0.16)) { this.ab(); return z.id ?? ''; }
    if (this.uhr <= 0 || !this.weg) { this.uhr = NEU; const s = this.suche.suche(pos, z.ort); this.weg = s.ort; this.amZiel = s.amZiel; const lang = s.lang; if (lang < this.nah - 0.12) { this.nah = lang; this.steht = this.seit; } }
    // Kommt die Figur nicht weiter (Möbel, Leute), bleibt sie stehen, statt gegen die Wand zu laufen
    if (this.seit - this.steht > HAENGT) { const id = z.id && naheId === z.id ? z.id : null; this.ab(); return id; }
    this.richtung.set(this.weg[0] - pos.x, 0, this.weg[2] - pos.z); const l = this.richtung.length(); if (l > 1e-3) this.richtung.divideScalar(l);
    // Kurze Wege gehen, weite im Trab; vor dem Ziel rollt sie aus
    this.staerke = this.amZiel && d < 0.9 ? Math.max(0.28, d / 0.9 * 0.6) : d < 3.2 && !z.schnell ? 0.6 : 1;
    return null;
  }
}
