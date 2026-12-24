// Konfetti und Feuerwerk für Siegel und Zeitkapsel.

import * as THREE from 'three';
import { stand } from '../kern/stand';
import { klang } from '../kern/ton';

const FARBEN = [0xffa62b, 0x4f7cab, 0xd94f70, 0x3fae72, 0xf0c64a, 0x8a5bb0].map((f) => new THREE.Color(f));

export class Fest {
  private konfetti: THREE.InstancedMesh | null = null;
  private teile: { p: THREE.Vector3; v: THREE.Vector3; d: THREE.Vector3 }[] = [];
  private raketen: { punkte: THREE.Points; v: Float32Array; alter: number }[] = [];
  private rest = 0;
  private naechste = 0;
  private ort = new THREE.Vector3();
  private konfettiRest = 0;
  constructor(private szene: THREE.Scene) {}

  wirfKonfetti(ort: THREE.Vector3, n = 140) {
    if (stand.einst.ruhig) return;
    this.konfettiWeg();
    this.teile = Array.from({ length: n }, () => ({
      p: ort.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.6, (Math.random() - 0.5) * 0.6)),
      v: new THREE.Vector3((Math.random() - 0.5) * 5, 3.5 + Math.random() * 4, (Math.random() - 0.5) * 5),
      d: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
    }));
    this.konfetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), n);
    this.teile.forEach((_, i) => this.konfetti!.setColorAt(i, FARBEN[i % FARBEN.length]));
    this.konfetti.frustumCulled = false;
    this.szene.add(this.konfetti);
    this.konfettiRest = 5;
  }

  feuerwerk(ort: THREE.Vector3, dauer = 12) {
    if (stand.einst.ruhig) return;
    this.ort.copy(ort); this.rest = dauer; this.naechste = 0;
  }

  private rakete() {
    const n = 130, p = new Float32Array(n * 3), v = new Float32Array(n * 3);
    const m = this.ort.clone().add(new THREE.Vector3((Math.random() - 0.5) * 44, 13 + Math.random() * 14, 14 + Math.random() * 30));
    for (let i = 0; i < n; i++) {
      const r = new THREE.Vector3().randomDirection().multiplyScalar(6 + Math.random() * 2.5);
      m.toArray(p, i * 3); r.toArray(v, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const punkte = new THREE.Points(g, new THREE.PointsMaterial({ color: FARBEN[Math.floor(Math.random() * FARBEN.length)], size: 0.42, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    punkte.frustumCulled = false;
    this.szene.add(punkte);
    this.raketen.push({ punkte, v, alter: 0 });
    klang.wurf();
  }

  private konfettiWeg() {
    if (!this.konfetti) return;
    this.konfetti.removeFromParent(); this.konfetti.geometry.dispose(); (this.konfetti.material as THREE.Material).dispose(); this.konfetti.dispose();
    this.konfetti = null;
  }

  update(dt: number) {
    if (this.konfetti) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), eins = new THREE.Vector3(1, 1, 1);
      this.konfettiRest -= dt;
      this.teile.forEach((k, i) => {
        k.v.y = Math.max(-1.5, k.v.y - 9 * dt); k.v.x *= 1 - dt * 1.2; k.v.z *= 1 - dt * 1.2;
        k.p.addScaledVector(k.v, dt); k.d.x += dt * 6; k.d.y += dt * 4;
        m.compose(k.p, q.setFromEuler(e.set(k.d.x, k.d.y, k.d.z)), eins);
        this.konfetti!.setMatrixAt(i, m);
      });
      this.konfetti.instanceMatrix.needsUpdate = true;
      if (this.konfettiRest <= 0) this.konfettiWeg();
    }
    if (this.rest > 0) {
      this.rest -= dt; this.naechste -= dt;
      if (this.naechste <= 0) { this.rakete(); this.naechste = 0.35 + Math.random() * 0.5; }
    }
    for (const r of [...this.raketen]) {
      r.alter += dt;
      const p = r.punkte.geometry.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array;
      for (let i = 0; i < a.length; i += 3) {
        r.v[i + 1] -= 3 * dt;
        for (let k = 0; k < 3; k++) { r.v[i + k] *= 1 - dt * 0.9; a[i + k] += r.v[i + k] * dt; }
      }
      p.needsUpdate = true;
      const mat = r.punkte.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, 1 - r.alter / 2.1);
      if (r.alter > 2.1) { r.punkte.removeFromParent(); r.punkte.geometry.dispose(); mat.dispose(); this.raketen.splice(this.raketen.indexOf(r), 1); }
    }
  }
}
