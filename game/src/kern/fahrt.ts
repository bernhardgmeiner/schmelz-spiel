// Übergänge der Kamera. Wer die Kamera gerade führt (Startbild, Gespräch, Figur), stellt sie jedes Bild dorthin, wo sie hingehört.
// Wechselt die Führung, gleitet das Bild von der alten Stelle dorthin, statt zu springen. Das Ziel darf sich dabei bewegen: Gehen und Umsehen wirken sofort.
import * as THREE from 'three';

interface Lage { p: THREE.Vector3; q: THREE.Quaternion; fov: number }
const lage = (): Lage => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 50 });
const merke = (l: Lage, k: THREE.PerspectiveCamera) => { l.p.copy(k.position); l.q.copy(k.quaternion); l.fov = k.fov; };

export class Kamerafahrt {
  private t = 1; private dauer = 1; private gemischt = false;
  private von = lage(); private echt = lage();
  get laeuft() { return this.t < 1; }
  starte(k: THREE.PerspectiveCamera, dauer: number) { merke(this.von, k); this.t = 0; this.dauer = dauer; }
  ende() { this.t = 1; }
  /** Vor dem Rechnen: Die Kamera steht wieder dort, wo ihre Führung sie zuletzt haben wollte */
  vor(k: THREE.PerspectiveCamera) {
    if (!this.gemischt) return; this.gemischt = false; k.position.copy(this.echt.p); k.quaternion.copy(this.echt.q);
    if (k.fov !== this.echt.fov) { k.fov = this.echt.fov; k.updateProjectionMatrix(); }
  }
  /** Nach dem Rechnen: einen Teil des alten Blicks dazumischen */
  nach(k: THREE.PerspectiveCamera, dt: number) {
    if (this.t >= 1) return; this.t = Math.min(1, this.t + dt / this.dauer); if (this.t >= 1) return;
    const u = this.t, e = u * u * u * (u * (u * 6 - 15) + 10); merke(this.echt, k); this.gemischt = true;
    k.position.lerpVectors(this.von.p, this.echt.p, e); k.quaternion.slerpQuaternions(this.von.q, this.echt.q, e);
    const fov = this.von.fov + (this.echt.fov - this.von.fov) * e; if (Math.abs(fov - k.fov) > 0.01) { k.fov = fov; k.updateProjectionMatrix(); }
  }
}
