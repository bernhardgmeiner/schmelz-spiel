// Spielfigur mit Schulterblick-Kamera, Kollision über Rapier.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Eingabe } from './eingabe';
import { alsSpieler, ausWahl, baueFigur, bewege, entsorge, schritte, type Figur } from './welt/figur2';
import { FILTER_KAMERA } from './welt/bauer';
import { stand } from './kern/stand';
import { klang, type Untergrund } from './kern/ton';
import { BODEN, imDachhof, STADION } from './welt/masse';
import type { P3 } from './spiel/orte';

const RADIUS = 0.32;
const HALBE_HOEHE = 0.5; // Zylinderteil der Kapsel
/** Bezugswerte der Gangart; Minispiele rechnen damit. */
const GEHEN = 3.4;
const LAUFEN = 7.0;
/** Tempo und Kamera im freien Spiel: drinnen ruhiger als draußen */
const FREI = { gehInnen: 2.9, laufInnen: 4.8, gehAussen: 3.5, laufAussen: 6.2, sprung: 5.2, schulter: 0.38, folgt: 0.9, folgtMax: 1.1, abstandInnen: 3.0, abstand: 3.8 };
const wickel = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const SCHWERKRAFT = -20;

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
  /** Grundwert für das Sichtfeld; beim Laufen geht es etwas auf. */
  sichtfeld = 62;
  private weite = 0;
  private neigt = 0;
  private nick = 0;
  private sturz = 0;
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
  private ohneBlick = 9;
  private seiteAkt = 0;
  private sprungMerker = 0;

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
    this.figur = baueFigur(ausWahl(stand.figur)); alsSpieler(this.figur);
    if (alt) { this.figur.gruppe.position.copy(alt.gruppe.position); this.figur.gruppe.rotation.copy(alt.gruppe.rotation); entsorge(alt); }
    this.szene.add(this.figur.gruppe);
  }

  /** Sofort an einen Ort setzen. blick = Drehung der Figur (0 = Norden). */
  versetze([x, y, z]: P3, blick?: number) {
    const m = { x, y: y + HALBE_HOEHE + RADIUS + 0.03, z };
    this.koerper.setTranslation(m, true);
    this.fallen = 0; this.tempo.set(0, 0, 0);
    this.figur.gruppe.position.set(x, y, z);
    if (blick !== undefined) { this.gierwinkel = blick; this.figur.gruppe.rotation.y = blick; }
    this.blickpunkt.set(x, y + 1.5, z); this.nick = this.sturz = 0;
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
      this.neigung = THREE.MathUtils.clamp(this.neigung + e.blickY * stand.einst.maus * inv, -0.35, 0.95);
      this.abstand = THREE.MathUtils.clamp(this.abstand + e.zoom, 1.8, 10);
    }
    const an = this.steuerbar;
    const vor = new THREE.Vector3(-Math.sin(this.gierwinkel), 0, -Math.cos(this.gierwinkel));
    const rechts = new THREE.Vector3(-vor.z, 0, vor.x);
    const wunsch = new THREE.Vector3();
    if (an) wunsch.addScaledVector(vor, e.vor).addScaledVector(rechts, e.seite);
    const s = Math.min(1, wunsch.length());
    if (s > 0.01) wunsch.normalize();
    const frei = this.tempoFaktor === 1;
    const v = (frei ? (e.laufen ? (this.innen ? FREI.laufInnen : FREI.laufAussen) : (this.innen ? FREI.gehInnen : FREI.gehAussen)) : (e.laufen ? LAUFEN : GEHEN)) * s * this.tempoFaktor;
    this.ohneBlick = Math.abs(e.blickX) + Math.abs(e.blickY) > 1e-4 ? 0 : this.ohneBlick + dt;
    this.tempo.lerp(wunsch.clone().multiplyScalar(v), 1 - Math.exp(-dt * (!this.amBoden ? 3.5 : s > 0.01 ? 9 : 13)));

    // Springen mit kleiner Nachsicht nach der Kante
    this.luftzeit = this.amBoden ? 0 : this.luftzeit + dt;
    this.sprungMerker = e.springen ? 0.1 : this.sprungMerker - dt;
    if (an && this.sprungMerker > 0 && this.luftzeit < 0.12) { this.fallen = FREI.sprung; this.sprungMerker = 0; this.luftzeit = 1; klang.sprung(); this.regler.disableSnapToGround(); }
    else if (this.amBoden && this.fallen <= 0) { this.fallen = -1; this.regler.enableSnapToGround(0.4); }
    else this.fallen = Math.max(this.fallen + SCHWERKRAFT * dt, -30);

    this.regler.computeColliderMovement(this.form, { x: this.tempo.x * dt, y: this.fallen * dt, z: this.tempo.z * dt });
    const k = this.regler.computedMovement();
    if (this.fallen > 0 && k.y < this.fallen * dt * 0.4) this.fallen = 0; // Kopf angestoßen
    const vorher = this.amBoden;
    this.amBoden = this.regler.computedGrounded();
    if (this.amBoden && !vorher && this.sturz < -4) { this.nick = Math.min(0.24, -this.sturz * 0.017); klang.schritt(this.untergrund(), 1.8); }
    this.sturz = this.amBoden ? 0 : this.fallen;
    const p = this.koerper.translation();
    // Außer der Figur bewegt sich nichts in der Physik, deshalb braucht es keinen Weltschritt je Bild
    this.koerper.setTranslation({ x: p.x + k.x, y: p.y + k.y, z: p.z + k.z }, true);
    this.physik.propagateModifiedBodyPositionsToColliders();
    this.geschwindigkeit = Math.hypot(k.x, k.z) / Math.max(dt, 1e-4);

    const g = this.figur.gruppe, pos = this.position;
    if (pos.y < -8) this.versetze([0, 0.1, -14], Math.PI);
    g.position.x = pos.x; g.position.z = pos.z;
    g.position.y = THREE.MathUtils.lerp(g.position.y, pos.y, Math.min(1, dt * (this.amBoden ? 18 : 40)));
    if (s > 0.01) {
      const ziel = Math.atan2(wunsch.x, wunsch.z) + Math.PI, d = ziel - g.rotation.y;
      const dreh = Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 11));
      g.rotation.y += dreh;
      // Kamera dreht sich sanft hinter die Figur, wenn man nicht selbst schaut
      if (frei && stand.einst.kameraFolgt && !this.kameraFrei && this.ohneBlick > (e.touch ? 1.5 : 0.7) && this.amBoden) {
        const ab = wickel(ziel - this.gierwinkel);
        if (Math.abs(ab) < 2.5) this.gierwinkel += THREE.MathUtils.clamp(ab * FREI.folgt, -FREI.folgtMax, FREI.folgtMax) * dt * Math.min(1, this.geschwindigkeit / 2.5);
      }
      // In die Kurve legen
      this.neigt = THREE.MathUtils.lerp(this.neigt, THREE.MathUtils.clamp((dreh / Math.max(dt, 1e-3)) * this.geschwindigkeit * 0.0065, -0.16, 0.16), Math.min(1, dt * 7));
    } else this.neigt = THREE.MathUtils.lerp(this.neigt, 0, Math.min(1, dt * 7));
    const real = Math.min(1.7, this.geschwindigkeit / GEHEN);
    this.staerke = THREE.MathUtils.lerp(this.staerke, real, Math.min(1, dt * 10));
    this.schritt += dt * this.geschwindigkeit * THREE.MathUtils.lerp(3.15, 1.75, THREE.MathUtils.clamp((this.geschwindigkeit - GEHEN) / (LAUFEN - GEHEN), 0, 1));
    bewege(this.figur, this.schritt, this.staerke < 0.05 ? 0 : this.staerke, zeit, !this.amBoden && this.luftzeit > 0.14);
    this.figur.koerper.rotation.z = this.neigt;
    const tritt = schritte(this.figur), nr = tritt >= 0 ? tritt : Math.floor(this.schritt / Math.PI); // die neue Figur zählt ihre Schritte selbst
    if (this.amBoden && this.staerke > 0.2 && nr !== this.zuletztSchritt) { this.zuletztSchritt = nr; klang.schritt(this.untergrund(), 0.65 + 0.35 * this.staerke); }

    if (!this.kameraFrei) this.kameraNachziehen(dt);
  }

  /** Worauf steht die Figur? Bestimmt das Schrittgeräusch. */
  private untergrund(): Untergrund {
    const { x, y, z } = this.figur.gruppe.position;
    if (imDachhof(x, y, z)) return 'gras';
    if (this.innen) return z > 57 && y < BODEN + 2 ? 'holz' : 'lino';
    if (Math.hypot(x - STADION.x, (z < STADION.zS ? z - STADION.zS : z > STADION.zN ? z - STADION.zN : 0)) < 31.5 && z < -45) return 'gras';
    return Math.abs(x) < 17 && z > 90 && z < 113 ? 'gras' : 'stein';
  }

  private kameraNachziehen(dt: number) {
    const ziel = this.figur.gruppe.position.clone().add(new THREE.Vector3(0, 1.62, 0));
    // Weich nachziehen, die Kamera hängt beim Antritt leicht zurück
    const folge = 1 - Math.exp(-dt * 12);
    this.blickpunkt.x += (ziel.x - this.blickpunkt.x) * folge; this.blickpunkt.z += (ziel.z - this.blickpunkt.z) * folge;
    this.nick *= Math.exp(-dt * 8);
    const ruhig = stand.einst.ruhig, lauf = THREE.MathUtils.clamp((this.geschwindigkeit - GEHEN) / (LAUFEN - GEHEN), 0, 1);
    this.weite = THREE.MathUtils.lerp(this.weite, ruhig ? 0 : lauf * 4, Math.min(1, dt * 4));
    if (Math.abs(this.kamera.fov - this.sichtfeld - this.weite) > 0.02) { this.kamera.fov = this.sichtfeld + this.weite; this.kamera.updateProjectionMatrix(); }
    this.blickpunkt.y = THREE.MathUtils.lerp(this.blickpunkt.y, ziel.y, Math.min(1, dt * 12));
    {
      // Schulterblick, Figur steht links der Mitte; an Wänden rückt die Kamera zur Mitte
      const re = new THREE.Vector3(Math.cos(this.gierwinkel), 0, -Math.sin(this.gierwinkel));
      const hs = this.physik.castRay(new RAPIER.Ray(this.blickpunkt, re), FREI.schulter + 0.3, true, undefined, FILTER_KAMERA, this.form, this.koerper);
      const soll = hs ? Math.max(0, hs.timeOfImpact - 0.3) : FREI.schulter;
      this.seiteAkt = THREE.MathUtils.lerp(this.seiteAkt, soll, Math.min(1, dt * 6));
      this.blickpunkt.addScaledVector(re, this.seiteAkt);
    }
    const r = new THREE.Vector3(Math.sin(this.gierwinkel) * Math.cos(this.neigung), Math.sin(this.neigung), Math.cos(this.gierwinkel) * Math.cos(this.neigung));
    const wunsch = this.innen ? Math.min(this.abstand, FREI.abstandInnen) : Math.max(1.8, this.abstand - 0.8);
    const h = this.physik.castRay(new RAPIER.Ray(this.blickpunkt, r), wunsch + 0.3, true, undefined, FILTER_KAMERA, this.form, this.koerper);
    const frei = h ? Math.max(0.5, h.timeOfImpact - 0.28) : wunsch;
    this.aktAbstand = frei < this.aktAbstand ? THREE.MathUtils.lerp(this.aktAbstand, frei, Math.min(1, dt * 25)) : THREE.MathUtils.lerp(this.aktAbstand, frei, Math.min(1, dt * 4));
    if (h && this.aktAbstand > h.timeOfImpact - 0.1) this.aktAbstand = frei;
    this.kamera.position.copy(this.blickpunkt).addScaledVector(r, this.aktAbstand);
    if (!ruhig) this.kamera.position.y += Math.abs(Math.cos(this.schritt)) * 0.022 * lauf - this.nick;
    this.kamera.lookAt(this.blickpunkt.x, this.blickpunkt.y - (ruhig ? 0 : this.nick * 0.6), this.blickpunkt.z);
    this.figur.gruppe.visible = this.aktAbstand > 0.95;
    this.blickpunkt.addScaledVector(new THREE.Vector3(Math.cos(this.gierwinkel), 0, -Math.sin(this.gierwinkel)), -this.seiteAkt);
  }
}
