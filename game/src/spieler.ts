// Spielfigur mit Schulterblick-Kamera, Kollision über Rapier.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Eingabe } from './eingabe';
import { ausWahl, baueFigur, bewege, entsorge, type Figur } from './welt/figur';
import { FILTER_KAMERA } from './welt/bauer';
import { stand } from './kern/stand';
import { klang } from './kern/ton';
import type { P3 } from './spiel/orte';

const RADIUS = 0.32;
const HALBE_HOEHE = 0.5; // Zylinderteil der Kapsel
const GEHEN = 3.6;
const LAUFEN = 7.0;
const SCHWERKRAFT = -20;
const SPRUNG = 7.2;

export class Spieler {
  figur!: Figur;
  /** Kamerarichtung; Minispiele dürfen sie setzen. */
  gierwinkel = 0;
  neigung = 0.26;
  abstand = 4.6;
  /** false = Figur steht still und die Kamera gehört jemand anderem */
  steuerbar = true;
  kameraFrei = false;
  tempoFaktor = 1;
  innen = false;
  geschwindigkeit = 0;
  private koerper: RAPIER.RigidBody;
  private form: RAPIER.Collider;
  private regler: RAPIER.KinematicCharacterController;
  private fallen = 0;
  private amBoden = true;
  private luftzeit = 0;
  private aktAbstand = 4.6;
  private schritt = 0;
  private staerke = 0;
  private blickpunkt = new THREE.Vector3();
  private tempo = new THREE.Vector3();
  private zuletztSchritt = 0;

  constructor(private szene: THREE.Scene, private physik: RAPIER.World, private kamera: THREE.PerspectiveCamera, start: P3, blick: number) {
    this.koerper = physik.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.form = physik.createCollider(RAPIER.ColliderDesc.capsule(HALBE_HOEHE, RADIUS), this.koerper);
    this.regler = physik.createCharacterController(0.02);
    this.regler.enableAutostep(0.42, 0.15, true);
    this.regler.enableSnapToGround(0.4);
    this.regler.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.regler.setApplyImpulsesToDynamicBodies(false);
    this.neueFigur();
    this.versetze(start, blick);
  }

  neueFigur() {
    const alt = this.figur;
    this.figur = baueFigur(ausWahl(stand.figur));
    if (alt) { this.figur.gruppe.position.copy(alt.gruppe.position); this.figur.gruppe.rotation.copy(alt.gruppe.rotation); entsorge(alt); }
    this.szene.add(this.figur.gruppe);
  }

  /** Sofort an einen Ort setzen. blick = Drehung der Figur (0 = Süden). */
  versetze([x, y, z]: P3, blick?: number) {
    const m = { x, y: y + HALBE_HOEHE + RADIUS + 0.03, z };
    this.koerper.setTranslation(m, true);
    this.koerper.setNextKinematicTranslation(m);
    this.fallen = 0; this.tempo.set(0, 0, 0);
    this.figur.gruppe.position.set(x, y, z);
    if (blick !== undefined) { this.gierwinkel = blick; this.figur.gruppe.rotation.y = blick; }
    this.blickpunkt.set(x, y + 1.5, z);
    this.aktAbstand = 2;
    this.physik.propagateModifiedBodyPositionsToColliders();
  }

  get position(): THREE.Vector3 {
    const p = this.koerper.translation();
    return new THREE.Vector3(p.x, p.y - HALBE_HOEHE - RADIUS, p.z);
  }

  update(dt: number, e: Eingabe, zeit: number) {
    if (!this.kameraFrei) {
      const inv = stand.einst.umkehrenY ? -1 : 1;
      this.gierwinkel -= e.blickX * stand.einst.maus;
      this.neigung = THREE.MathUtils.clamp(this.neigung + e.blickY * stand.einst.maus * inv, -0.45, 1.15);
      this.abstand = THREE.MathUtils.clamp(this.abstand + e.zoom, 1.8, 10);
    }
    const an = this.steuerbar;
    const vor = new THREE.Vector3(-Math.sin(this.gierwinkel), 0, -Math.cos(this.gierwinkel));
    const rechts = new THREE.Vector3(-vor.z, 0, vor.x);
    const wunsch = new THREE.Vector3();
    if (an) wunsch.addScaledVector(vor, e.vor).addScaledVector(rechts, e.seite);
    const s = Math.min(1, wunsch.length());
    if (s > 0.01) wunsch.normalize();
    const v = (e.laufen ? LAUFEN : GEHEN) * s * this.tempoFaktor;
    this.tempo.lerp(wunsch.clone().multiplyScalar(v), Math.min(1, dt * (this.amBoden ? 13 : 4)));

    // Springen mit kleiner Nachsicht nach der Kante
    this.luftzeit = this.amBoden ? 0 : this.luftzeit + dt;
    if (an && e.springen && this.luftzeit < 0.12) { this.fallen = SPRUNG; this.luftzeit = 1; klang.sprung(); this.regler.disableSnapToGround(); }
    else if (this.amBoden && this.fallen <= 0) { this.fallen = -1; this.regler.enableSnapToGround(0.4); }
    else this.fallen = Math.max(this.fallen + SCHWERKRAFT * dt, -30);

    this.regler.computeColliderMovement(this.form, { x: this.tempo.x * dt, y: this.fallen * dt, z: this.tempo.z * dt });
    const k = this.regler.computedMovement();
    if (this.fallen > 0 && k.y < this.fallen * dt * 0.4) this.fallen = 0; // Kopf angestoßen
    this.amBoden = this.regler.computedGrounded();
    const p = this.koerper.translation();
    this.koerper.setNextKinematicTranslation({ x: p.x + k.x, y: p.y + k.y, z: p.z + k.z });
    this.geschwindigkeit = Math.hypot(k.x, k.z) / Math.max(dt, 1e-4);

    const g = this.figur.gruppe, pos = this.position;
    if (pos.y < -8) this.versetze([0, 0.1, -14], Math.PI);
    g.position.x = pos.x; g.position.z = pos.z;
    g.position.y = THREE.MathUtils.lerp(g.position.y, pos.y, Math.min(1, dt * (this.amBoden ? 18 : 40)));
    if (s > 0.01) {
      const ziel = Math.atan2(wunsch.x, wunsch.z) + Math.PI, d = ziel - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 13);
    }
    const real = Math.min(1.7, this.geschwindigkeit / GEHEN);
    this.staerke = THREE.MathUtils.lerp(this.staerke, real, Math.min(1, dt * 10));
    this.schritt += dt * this.geschwindigkeit * 2.35;
    bewege(this.figur, this.schritt, this.staerke < 0.05 ? 0 : this.staerke, zeit, !this.amBoden && this.luftzeit > 0.14);
    if (this.amBoden && this.staerke > 0.2 && Math.floor(this.schritt / Math.PI) !== this.zuletztSchritt) { this.zuletztSchritt = Math.floor(this.schritt / Math.PI); klang.schritt(); }

    if (!this.kameraFrei) this.kameraNachziehen(dt);
  }

  private kameraNachziehen(dt: number) {
    const ziel = this.figur.gruppe.position.clone().add(new THREE.Vector3(0, 1.62, 0));
    this.blickpunkt.x = ziel.x; this.blickpunkt.z = ziel.z;
    this.blickpunkt.y = THREE.MathUtils.lerp(this.blickpunkt.y, ziel.y, Math.min(1, dt * 12));
    const r = new THREE.Vector3(Math.sin(this.gierwinkel) * Math.cos(this.neigung), Math.sin(this.neigung), Math.cos(this.gierwinkel) * Math.cos(this.neigung));
    const wunsch = this.innen ? Math.min(this.abstand, 3.8) : this.abstand;
    const h = this.physik.castRay(new RAPIER.Ray(this.blickpunkt, r), wunsch + 0.3, true, undefined, FILTER_KAMERA, this.form, this.koerper);
    const frei = h ? Math.max(0.5, h.timeOfImpact - 0.28) : wunsch;
    this.aktAbstand = frei < this.aktAbstand ? THREE.MathUtils.lerp(this.aktAbstand, frei, Math.min(1, dt * 25)) : THREE.MathUtils.lerp(this.aktAbstand, frei, Math.min(1, dt * 4));
    if (h && this.aktAbstand > h.timeOfImpact - 0.1) this.aktAbstand = frei;
    this.kamera.position.copy(this.blickpunkt).addScaledVector(r, this.aktAbstand);
    this.kamera.lookAt(this.blickpunkt);
    this.figur.gruppe.visible = this.aktAbstand > 0.95;
  }
}
