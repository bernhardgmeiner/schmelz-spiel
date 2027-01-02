// Spielfigur mit Schulterblick-Kamera, Kollision über Rapier.
// Die Bewegung rechnet in festen Schritten von 1/60 s und zeigt dazwischen Zwischenbilder:
// Sprunghöhe, Antritt und Bremsweg sind damit bei jeder Bildrate gleich.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Eingabe } from './eingabe';
import { sitze, SITZ, alsSpieler, ausWahl, baueFigur, bewege, eiltMit, entsorge, figurenNahe, lande, legeSackAb, schritte, spiele, springe, tatInfo, type Bodentreffer, type Figur } from './welt/figur2';
import { hinaus } from './welt/hindernis';
import { FILTER_KAMERA, SCHMAL } from './welt/bauer';
import { SICHT } from './welt/sicht';
import { stand } from './kern/stand';
import { klang, laut, type Untergrund } from './kern/ton';
import { STELLEN } from './welt/stellen';
import { aufWiese } from './welt/umgebung';
import { BODEN, GALERIE, imDachhof, KLETTERWAENDE, STADION, type Kletterwand } from './welt/masse';
import type { P3 } from './spiel/orte';

const RADIUS = 0.32;
const HALBE_HOEHE = 0.5; // Zylinderteil der Kapsel
/** Bezugswerte der Gangart; Minispiele rechnen damit. */
const GEHEN = 3.4;
const LAUFEN = 7.0;
/** Tempo und Kamera im freien Spiel: drinnen ruhiger als draußen */
/** schritt = natürliches Gehen (Taste C, halber Stick, enge Stellen), trab = volle Taste oder voller Stick, lauf = mit Umschalt */
const FREI = { schritt: 1.4, trabInnen: 3.2, laufInnen: 4.8, trabAussen: 3.5, laufAussen: 6.2, hocke: 1.15, sprung: 5.8, sprungAussen: 6.5, schulter: 0.38, folgt: 0.9, folgtMax: 1.1, abstandInnen: 3.0, abstand: 3.8 };
/** Fester Rechenschritt der Bewegung */
/** Stockwerkshöhe und Stufen je Treppenlauf, wie in welt/innen.ts gebaut */
const STOCK = 4, STUFEN = 23;
const TAKT = 1 / 60;
/** Antritt, Bremsen, Drehen (m/s², 1/s, rad/s) */
const GANG = { an: 9, anZug: 5, brems: 13, bremsZug: 6, luft: 7, luftLos: 1.5, drehStand: 12.5, drehLauf: 8.5 };
const FALL = { hoch: -20, runter: -26, kurz: 0.45 };
/** Abstand, den die Figur zu anderen Figuren hält */
const NEBEN = 0.68, _stufe = new THREE.Vector3();
/** Kapsel in der Hocke: 1,15 m hoch statt 1,64 m, die Füße bleiben, wo sie sind */
const HOCKE_HALB = 0.255, AUGE = 1.62;
const wickel = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const KUGEL = 0.17, DREH0 = { x: 0, y: 0, z: 0, w: 1 };

export class Spieler {
  figur!: Figur;
  /** Kamerarichtung; Minispiele dürfen sie setzen. */
  gierwinkel = 0;
  neigung = 0.26;
  abstand = 4.6;
  /** false = Figur steht still und die Kamera gehört jemand anderem */
  steuerbar = true;
  kameraFrei = false;
  /** Steigung unter den Füßen in Gehrichtung (0 eben, 0,67 Treppe hinauf, negativ hinunter) */
  hang = 0;
  tempoFaktor = 1;
  /** Wohin die Folgekamera im Laufen dreht, wenn niemand selbst schaut (zum Beispiel das nächste Tor einer Runde); null = hinter die Figur */
  kameraZiel: THREE.Vector3 | null = null;
  innen = false;
  geschwindigkeit = 0;
  /** Grundwert für das Sichtfeld; beim Laufen geht es etwas auf. */
  sichtfeld = 56;
  private weite = 0;
  private neigt = 0;
  private beugt = 0;
  private nick = 0;
  private sturz = 0;
  readonly koerper: RAPIER.RigidBody;
  private form: RAPIER.Collider;
  private regler: RAPIER.KinematicCharacterController;
  private kugel = new RAPIER.Ball(KUGEL);
  private kapsel = new RAPIER.Capsule(HALBE_HOEHE, RADIUS - 0.03);
  /** Laufender Schritt auf eine Stufe hinauf */
  private steig: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t: number; dauer: number } | null = null;
  private fallen = 0;
  private amBoden = true;
  private luftzeit = 0;
  private aktAbstand = 4.6;
  /** Meldet jeden Schritt am Boden (Fußspuren) */
  beiTritt: ((u: Untergrund, tempo: number) => void) | null = null;
  private schritt = 0;
  private staerke = 0;
  private blickpunkt = new THREE.Vector3();
  private tempo = new THREE.Vector3();
  private zuletztSchritt = 0;
  private ohneBlick = 9;
  private seiteAkt = 0;
  private hebung = 0;
  /** Um so viel schaut die Kamera flacher, damit sie unter einem Türsturz mit durchkommt */
  private senkung = 0;
  private gedraenge = 0;
  private amTouch = false;
  /** Was der Kamera die Sicht nimmt: Wände, Böden und Möbel, die neben der Figur bis über Schulterhöhe reichen (Regale, Kästen, Spinde). Tische und Sessel nicht. Im Freien auch nichts Schmales: Stämme, Laternen und Pfosten werden stattdessen durchsichtig (welt/sicht.ts). */
  private verdeckt = (c: RAPIER.Collider): boolean => {
    const g = c.collisionGroups() >>> 16, f = c.shape as { halfExtents?: { x: number; y: number; z: number }; halfHeight?: number; radius?: number };
    if (!this.innen && (f.halfExtents ? Math.max(f.halfExtents.x, f.halfExtents.z) : f.radius ?? 9) < SCHMAL) return false;
    if (g & 1) return true;
    const halb = f.halfExtents ? f.halfExtents.y : f.halfHeight;
    if (halb === undefined) return false;
    const y = c.translation().y, fuss = this.blickpunkt.y - this.auge;
    return y + halb > fuss + 1.4 && y - halb < fuss + 1.9;
  };
  private sprungMerker = 0;
  /** Sitzt gerade auf einem Platz in der Welt; jede Bewegung steht wieder auf */
  sitz: { x: number; y: number; z: number; n: number; hoehe: number; seit: number } | null = null;
  /** Rutschpartie: von einem Punkt zum nächsten, danach steht die Figur am Ende */
  private fahrt: { p: THREE.Vector3[]; t: number; dauer: number; n: number } | null = null;
  private davor: P3 = [0, 0, 0];
  /** y = Boden, hoehe = Sitzfläche darüber, n = Blickrichtung */
  setzeDich(x: number, y: number, z: number, n: number, hoehe: number, beine = hoehe) { this.beende(); if (this.hocke) this.stelleEin(false); const p = this.position; this.davor = [p.x, p.y, p.z]; this.tempo.set(0, 0, 0); this.sitz = { x, y: y + hoehe + 0.03 - SITZ, z, n, hoehe: beine, seit: 0 }; }
  /** Rucksack, der neben dem Sitzplatz steht: Mit ihm auf dem Rücken lehnt niemand an der Sessellehne */
  private abgestellt: { f: Figur; sack: THREE.Object3D | null } | null = null;
  private stellSackAb(q: { x: number; y: number; z: number; n: number; hoehe: number }) {
    if (this.abgestellt?.f === this.figur || !this.figur.neu) return; this.nimmSack();
    const sack = legeSackAb(this.figur), sitz = q.y + SITZ - 0.03, rx = Math.cos(q.n), rz = -Math.sin(q.n); if (!sack) { this.abgestellt = { f: this.figur, sack: null }; return; }
    // Neben den Sessel auf den Boden oder auf dieselbe Stufe; ist links und rechts kein Platz (Sofa), vor die Füße
    const ort = (seite: number, vor: number) => { const x = q.x + rx * seite - Math.sin(q.n) * vor, z = q.z + rz * seite - Math.cos(q.n) * vor, t = this.physik.castRay(new RAPIER.Ray({ x, y: sitz + 0.4, z }, { x: 0, y: -1, z: 0 }), 1.6, true, undefined, undefined, undefined, this.koerper); return { x, z, y: t ? sitz + 0.4 - t.timeOfImpact : sitz - q.hoehe }; };
    const frei = [ort(0.4, -0.12), ort(-0.4, -0.12)].filter((o) => Math.abs(o.y - sitz) < 0.05 || Math.abs(o.y - sitz + q.hoehe) < 0.06), voll = (o: { x: number; z: number }) => STELLEN.filter((s) => (s.art === 'sitz' || s.art === 'rucksack') && Math.hypot(s.x - o.x, s.z - o.z) < 0.5).length;
    const o = frei.sort((a, b) => voll(a) - voll(b))[0] ?? ort(0.45, 0.62); sack.position.set(o.x, o.y, o.z); sack.rotation.y = q.n + 0.35; this.szene.add(sack); this.abgestellt = { f: this.figur, sack };
  }
  private nimmSack() { const a = this.abgestellt; if (!a) return; this.abgestellt = null; if (!a.f.weg) legeSackAb(a.f, true); if (!a.sack) return; a.sack.removeFromParent(); (a.sack.children[0] as THREE.Mesh).geometry.dispose(); }
  stehAuf() { if (!this.sitz) return; const a = this.aktAbstand; this.sitz = null; this.versetze(this.davor); this.aktAbstand = a; }
  rutsche(p: THREE.Vector3[], dauer: number) { const a = p[0], b = p[p.length - 1]; this.fahrt = { p, t: 0, dauer, n: Math.atan2(b.x - a.x, b.z - a.z) + Math.PI }; }
  private gesprungen = false;
  /** Absprungtempo des laufenden Sprungs */
  private absprungV = FREI.sprung;
  // ---------- Können ----------
  /** geduckt: kleiner, langsam, passt unter Tische */
  hocke = false;
  private kapselKlein = false;
  /** Bewegung mit eigenem Weg (Rolle, Rutschen, Rad): seit = Winkel zur Blickrichtung */
  private aktion: { name: string; t: number; dauer: number; v0: number; v1: number; winkel: number; dreh: boolean; danach?: () => void } | null = null;
  /** Haltung am Platz (Turnen, Liegen, Tanzen); jeder Schritt beendet sie */
  private pose: { name: string; seit: number; auf: boolean } | null = null;
  /** hängt an einer Kletterwand */
  wand: Kletterwand | null = null;
  private wandOben = false;
  private hinauf: { von: THREE.Vector3; nach: THREE.Vector3; t: number } | null = null;
  /** Augenhöhe, der die Kamera folgt */
  private auge = AUGE;
  /** Meldet, was gerade gelungen ist (für Zuschauer:innen und Abzeichen) */
  beiTat: (name: string) => void = () => {};
  /** Hände voll (Ball): kein Turnen auf den Händen */
  haendeVoll = false;
  // feste Schritte: Ort vor und nach dem letzten Schritt, Rest der Zeit, Richtung der Figur
  private rest = 0;
  private ortVor = new THREE.Vector3();
  private ortNach = new THREE.Vector3();
  private ort = new THREE.Vector3();
  private richtung = 0;
  private richtungVor = 0;
  private drehrate = 0;
  private vVor = 0;
  private wunsch = new THREE.Vector3();
  private strahl = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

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

  /** Figur vor der letzten Änderung, solange die neue noch gebaut wird */
  private alteFigur: Figur | null = null;
  /** Die neue Figur wird noch geholt oder gebaut */
  get figurLaedt() { return !!this.alteFigur; }
  neueFigur() {
    // Die alte Figur bleibt stehen, bis die neue fertig ist, sonst blitzt bei jeder Änderung die Baukastenfigur auf
    const vorher = this.figur, alt = this.alteFigur ?? vorher ?? null; if (vorher && vorher !== alt) entsorge(vorher);
    this.alteFigur = null; const neu = this.figur = baueFigur(ausWahl(stand.figur)); alsSpieler(neu);
    this.figur.boden = this.boden;
    if (vorher) { neu.freundlich = vorher.freundlich; neu.gruppe.position.copy(vorher.gruppe.position); neu.gruppe.rotation.copy(vorher.gruppe.rotation); }
    if (alt) {
      this.alteFigur = alt; neu.koerper.visible = false; let weg = false;
      // Erst tauschen, wenn die neue Figur ihre Haltung hat, sonst steht sie ein Bild lang mit ausgestreckten Armen da
      const wenn = () => { const n = neu.neu; if (!n || n.bild > 3 || neu.weg) tausch(); else { n.gesehen = performance.now(); requestAnimationFrame(wenn); } };
      const tausch = () => { if (weg) return; weg = true; neu.koerper.visible = true; if (this.figur === neu) { this.alteFigur = null; entsorge(alt); } };
      neu.beiFertig = wenn; void eiltMit(neu); setTimeout(tausch, 60000); // nur falls gar nichts kommt
    }
    this.szene.add(this.figur.gruppe);
  }

  /** Boden unter einem Punkt nahe der Figur (für die Füße): nur Böden, Treppen und Wände, keine Möbel */
  private boden = (x: number, y: number, z: number, aus: Bodentreffer): boolean => {
    const s = this.strahl; s.origin.x = x; s.origin.y = y + 0.55; s.origin.z = z;
    const h = this.physik.castRayAndGetNormal(s, 1.15, false, undefined, FILTER_KAMERA, this.form, this.koerper);
    if (!h || h.normal.y < 0.55) return false;
    aus.y = s.origin.y - h.timeOfImpact; aus.nx = h.normal.x; aus.ny = h.normal.y; aus.nz = h.normal.z;
    // Die Treppen im Haus sind für die Physik eine Rampe (33,7 Grad), zu sehen sind 23 Stufen je Stockwerk:
    // der Fuß gehört auf die Trittfläche über der Rampe, waagrecht
    if (aus.ny > 0.815 && aus.ny < 0.85 && this.innen) {
      const stock = BODEN + STOCK * Math.floor((aus.y - 0.05 - BODEN + 0.01) / STOCK), stufe = STOCK / STUFEN;
      aus.y = Math.min(stock + STOCK, stock + (Math.floor((aus.y - 0.05 - stock) / stufe + 1e-3) + 1) * stufe);
      aus.nx = aus.nz = 0; aus.ny = 1;
    }
    return true;
  };

  /** Figur im Stehen drehen, ohne die Kamera mitzunehmen */
  drehe(winkel: number) { this.richtung = this.richtungVor = this.figur.gruppe.rotation.y = winkel; this.drehrate = 0; }

  /** Sofort an einen Ort setzen. blick = Drehung der Figur (0 = Norden). */
  /** Kann man an diesem Ort stehen? Nach einem Umbau liegt ein gespeicherter Ort vielleicht in einer Wand oder in der Luft. */
  passt([x, y, z]: P3): boolean {
    const boden = this.physik.castRay(new RAPIER.Ray({ x, y: y + 0.6, z }, { x: 0, y: -1, z: 0 }), 1.6, true, undefined, undefined, undefined, this.koerper);
    if (!boden) return false;
    const unten = y + 0.6 - boden.timeOfImpact;
    return !this.physik.intersectionWithShape({ x, y: unten + 0.4 + HALBE_HOEHE + RADIUS * 0.8, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(HALBE_HOEHE - 0.2, RADIUS * 0.8), undefined, undefined, undefined, this.koerper);
  }
  /** Wohin zeigt dieser Strahl? Auf freien Boden direkt, sonst auf den nächsten Platz davor, an dem man stehen kann (vor der Wand, neben dem Tisch) */
  bodenBei(von: THREE.Vector3, hin: THREE.Vector3, weit = 70): P3 | null {
    const t = this.physik.castRayAndGetNormal(new RAPIER.Ray(von, hin), weit, true, undefined, undefined, undefined, this.koerper); if (!t) return null;
    const moebel = (c: RAPIER.Collider) => c.collisionGroups() >>> 16 === 2, x = von.x + hin.x * t.timeOfImpact, y = von.y + hin.y * t.timeOfImpact, z = von.z + hin.z * t.timeOfImpact;
    if (t.normal.y > 0.7 && !moebel(t.collider) && this.passt([x, y, z])) return [x, y, z];
    // zurück in Richtung Kamera tasten und dort den Boden suchen
    const l = Math.hypot(hin.x, hin.z) || 1, rx = -hin.x / l, rz = -hin.z / l;
    for (let d = 0.2; d < 2.9; d += 0.3) {
      const qx = x + rx * d, qz = z + rz * d, b = this.physik.castRay(new RAPIER.Ray({ x: qx, y: y + 0.4, z: qz }, { x: 0, y: -1, z: 0 }), 5, true, undefined, undefined, undefined, this.koerper);
      if (!b || moebel(b.collider)) continue; const o: P3 = [qx, y + 0.4 - b.timeOfImpact, qz]; if (this.passt(o)) return o;
    }
    return null;
  }
  versetze([x, y, z]: P3, blick?: number) {
    this.nimmSack(); this.steig = null; this.sitz = null; this.fahrt = null; this.wand = null; this.hinauf = null; this.aktion = null; this.pose = null; if (this.figur) this.figur.tat = undefined; this.hocke = false; this.kapselHoehe(false);
    const m = { x, y: y + HALBE_HOEHE + RADIUS + 0.03, z };
    this.koerper.setTranslation(m, true);
    this.fallen = 0; this.tempo.set(0, 0, 0); this.rest = 0; this.vVor = 0; this.drehrate = 0;
    this.figur.gruppe.position.set(x, y, z);
    this.ortVor.set(x, y + 0.03, z); this.ortNach.copy(this.ortVor); this.ort.copy(this.ortVor);
    if (blick !== undefined) { this.gierwinkel = blick; this.figur.gruppe.rotation.y = blick; }
    this.richtung = this.richtungVor = this.figur.gruppe.rotation.y;
    this.auge = AUGE; this.blickpunkt.set(x, y + AUGE, z); this.nick = this.sturz = 0; this.neigt = this.beugt = 0;
    this.aktAbstand = 2;
    this.physik.propagateModifiedBodyPositionsToColliders();
  }

  /** Alles Besondere beenden, zum Beispiel vor einem Gespräch oder Minispiel */
  beende() {
    if (this.wand) this.lasseLos(false);
    this.aktion = null; this.pose = null; this.figur.tat = undefined; if (this.kapselKlein) this.nachKlein();
  }
  get beschaeftigt() { return !!(this.sitz || this.fahrt || this.aktion || this.wand || this.hinauf); }
  get inPose() { return this.pose?.name ?? ''; }
  private kapselHoehe(klein: boolean) {
    if (klein === this.kapselKlein) return true;
    if (!klein) { const p = this.koerper.translation(); if (this.physik.castShape({ x: p.x, y: p.y - HALBE_HOEHE + HOCKE_HALB, z: p.z }, DREH0, { x: 0, y: 1, z: 0 }, new RAPIER.Capsule(HOCKE_HALB, RADIUS - 0.05), 0, 2 * (HALBE_HOEHE - HOCKE_HALB), true, undefined, undefined, this.form, this.koerper)) return false; }
    this.form.setHalfHeight(klein ? HOCKE_HALB : HALBE_HOEHE); this.form.setTranslationWrtParent({ x: 0, y: klein ? HOCKE_HALB - HALBE_HOEHE : 0, z: 0 });
    this.physik.propagateModifiedBodyPositionsToColliders(); this.kapselKlein = klein; return true;
  }
  /** Taste X: aus dem Lauf rutschen, sonst in die Hocke und wieder hoch */
  duck() {
    if (this.sitz || this.fahrt || this.wand || this.hinauf || this.aktion || !this.steuerbar) return;
    if (!this.hocke && this.amBoden && this.geschwindigkeit > 4.1) { this.rutsch(); return; }
    this.stelleEin(!this.hocke);
  }
  private stelleEin(h: boolean) { this.pose = null; this.hocke = h; if (!h && !this.kapselHoehe(false)) this.hocke = true; else if (h) this.kapselHoehe(true); }
  private starte(name: string, v0: number, v1: number, o: { rate?: number; winkel?: number; dreh?: boolean; ab?: number; bis?: number; klein?: boolean; danach?: () => void } = {}): boolean {
    const i = tatInfo(this.figur, name), rate = o.rate ?? 1; if (!i || !this.amBoden || this.sitz || this.fahrt || this.wand || this.hinauf || !this.steuerbar) return false;
    this.pose = null; if (o.klein) this.kapselHoehe(true);
    spiele(this.figur, name, { t: o.ab ?? 0, rate, rasch: 16 });
    this.aktion = { name, t: 0, dauer: ((o.bis ?? i.dauer) - (o.ab ?? 0)) / rate, v0, v1, winkel: o.winkel ?? 0, dreh: !!o.dreh, danach: o.danach }; return true;
  }
  rolle() { if (this.aktion || this.haendeVoll) return; if (this.starte('rolle', 3.6, 3, { rate: 1.35, ab: 0.05, bis: 1.32, klein: true, danach: () => this.nachKlein() })) { klang.sprung(); this.beiTat('rolle'); } }
  /** Nach Rolle und Rutscher: unter einem Tisch bleibt man geduckt */
  private nachKlein() { if (!this.hocke && !this.kapselHoehe(false)) this.hocke = true; }
  private rutsch() {
    if (!this.starte('rutschAn', this.geschwindigkeit + 0.6, 5, { rate: 2.1, klein: true, danach: () => {
      if (!this.starte('rutscht', 5, 2.2, { bis: 0.55, klein: true, danach: () => { if (!this.starte('rutschAus', 1.8, 1.4, { rate: 1.1, klein: true, danach: () => this.nachKlein() })) this.nachKlein(); } })) this.nachKlein();
    } })) return;
    laut.stoff(); this.beiTat('rutschen');
  }
  /** Turnen, Gesten und Haltungen aus der Liste in spiel/koennen.ts */
  mach(name: string, art: 'pose' | 'geste' | 'rad', rate = 1): boolean {
    if (this.beschaeftigt || !this.steuerbar || !this.amBoden) return false;
    if (art === 'geste') { if (this.pose) this.pose = null; if (!spiele(this.figur, name, { rate, rasch: 10 })) return false; }
    else {
      if (this.hocke) { this.stelleEin(false); if (this.hocke) return false; }
      if (art === 'rad') { if (!this.starte('rad', 1.5, 1.5, { rate: 1.05, winkel: -Math.PI / 2, bis: 1.5 })) return false; }
      else {
        if (!tatInfo(this.figur, name === 'hinlegen' ? 'liegenAuf' : name)) return false;
        if (name === 'hinlegen') { const l = tatInfo(this.figur, 'liegenAuf')!; spiele(this.figur, 'liegenAuf', { t: l.dauer - 0.05, rate: -1, haelt: true, rasch: 9 }); }
        else spiele(this.figur, name, { rate, rasch: 9 });
        this.pose = { name, seit: 0, auf: name === 'hinlegen' || name === 'schlafen' };
      }
    }
    this.beiTat(name); return true;
  }
  /** Kletterwand in Reichweite, vor der die Figur steht */
  private wandHier(): Kletterwand | null {
    const p = this.position, F = -Math.sin(this.richtung);
    return KLETTERWAENDE.find((w) => { const d = (p.x - w.x) * w.n; return d > 0 && d < 1.15 && p.z > w.z0 && p.z < w.z1 && Math.abs(p.y - w.y0) < 0.7 && F * w.n < -0.35; }) ?? null;
  }
  /** An die Wand greifen; ohne Angabe die, vor der man steht */
  klettere(w = this.wandHier()): boolean {
    if (!w || !this.steuerbar || this.sitz || this.fahrt || this.aktion || this.wand || this.haendeVoll || !tatInfo(this.figur, 'klettern')) return false;
    if (this.hocke) this.stelleEin(false);
    this.pose = null; this.wand = w; this.wandOben = false; this.tempo.set(0, 0, 0); this.fallen = 0; this.steig = null; spiele(this.figur, 'klettern', { rate: 0, rasch: 10 }); klang.sprung(); this.beiTat('klettern'); return true;
  }
  private lasseLos(ab: boolean) {
    const w = this.wand; if (!w) return; this.wand = null; this.figur.tat = undefined; this.amBoden = false; this.luftzeit = 1; this.gesprungen = ab; this.rest = 0;
    this.fallen = ab ? 2.2 : 0; this.tempo.set(ab ? w.n * 2.4 : 0, 0, 0); this.regler.disableSnapToGround(); if (ab) { springe(this.figur); klang.sprung(); }
  }
  /** Hindernis vor der Figur, auf das sie steigen kann: Tisch, Kasten, Mauer von 0,45 bis 1,35 m, breit genug und oben frei */
  private hindernis(): THREE.Vector3 | null {
    if (this.haendeVoll) return null;
    const p = this.koerper.translation(), fuss = p.y - HALBE_HOEHE - RADIUS, dx = -Math.sin(this.richtung), dz = -Math.cos(this.richtung), ich = this.form, k = this.koerper;
    let nah = 9; for (const h of [0.3, 0.6, 0.95, 1.2]) { const t = this.physik.castRay(new RAPIER.Ray({ x: p.x, y: fuss + h, z: p.z }, { x: dx, y: 0, z: dz }), RADIUS + 0.6, true, undefined, undefined, ich, k); if (t) nah = Math.min(nah, t.timeOfImpact); }
    if (nah > 5) return null;
    const oben = (weit: number, tief: number) => this.physik.castRayAndGetNormal(new RAPIER.Ray({ x: p.x + dx * weit, y: fuss + 1.75, z: p.z + dz * weit }, { x: 0, y: -1, z: 0 }), tief, true, undefined, undefined, ich, k);
    const t = oben(nah + 0.32, 1.75); if (!t || t.normal.y < 0.9) return null;
    const hoch = 1.75 - t.timeOfImpact; if (hoch < 0.45 || hoch > 1.35) return null;
    // Dahinter geht es tief hinunter: Brüstungen und Geländer sind zum Festhalten da
    const h = oben(nah + 1.1, 3.6); if (!h) return null;
    const z = new THREE.Vector3(p.x + dx * (nah + 0.32), fuss + hoch + 0.03, p.z + dz * (nah + 0.32)), m = z.y + HALBE_HOEHE + RADIUS;
    if (this.physik.castShape(p, DREH0, { x: 0, y: 1, z: 0 }, this.kapsel, 0, hoch + 0.05, true, undefined, undefined, ich, k)) return null;
    if (this.physik.castShape({ x: p.x, y: m + 0.03, z: p.z }, DREH0, { x: dx, y: 0, z: dz }, this.kapsel, 0, nah + 0.32, true, undefined, undefined, ich, k)) return null;
    return z;
  }
  /** Weg, den die Figur selbst nimmt: hinauf aufs Hindernis oder an der Wand. true = dieses Bild ist erledigt */
  private besonders(dt: number, e: Eingabe, zeit: number): boolean {
    const g = this.figur.gruppe; if (this.alteFigur) { this.alteFigur.gruppe.position.copy(g.position); this.alteFigur.gruppe.rotation.copy(g.rotation); this.alteFigur.gruppe.visible = g.visible; }
    if (this.hinauf) {
      const h = this.hinauf; h.t = Math.min(1, h.t + dt / 0.72); const auf = THREE.MathUtils.smoothstep(h.t, 0.05, 0.62), vor = THREE.MathUtils.smoothstep(h.t, 0.42, 0.95);
      this.ort.set(h.von.x + (h.nach.x - h.von.x) * vor, h.von.y + (h.nach.y - h.von.y) * auf, h.von.z + (h.nach.z - h.von.z) * vor);
      if (h.t >= 1) { this.hinauf = null; this.fallen = -1; this.amBoden = true; this.sturz = 0; }
    } else if (this.wand) {
      const w = this.wand, vor = this.steuerbar ? e.vor : 0, seite = this.steuerbar ? e.seite : 0, o = this.ort, y0 = w.y0 + 0.12, y1 = w.y1 - 1.75;
      const zx = w.x + w.n * 0.42, y = o.y + vor * 1.15 * dt, z = THREE.MathUtils.clamp(o.z - seite * w.n * 0.95 * dt, w.z0, w.z1), k = 1 - Math.exp(-dt * 10);
      if (e.springen && this.steuerbar) { this.lasseLos(true); return false; }
      if (vor < -0.3 && o.y <= y0 + 0.01) { this.lasseLos(false); return false; }
      const weg = Math.abs(THREE.MathUtils.clamp(y, y0, y1) - o.y) + Math.abs(z - o.z), hoch = o.y < y0 - 0.02 ? o.y + (y0 - o.y) * k + 0.004 : THREE.MathUtils.clamp(y, y0, y1);
      o.set(o.x + (zx - o.x) * k, hoch, z); this.richtung = this.richtungVor += wickel((w.n < 0 ? -Math.PI / 2 : Math.PI / 2) - this.richtung) * k;
      const T = this.figur.tat; if (T) { const vorher = Math.floor(T.t / 0.6); T.t += weg / 0.62; if (Math.floor(T.t / 0.6) !== vorher) klang.schritt('holz', 0.5); }
      if (!this.wandOben && o.y >= y1 - 0.02) { this.wandOben = true; this.beiTat('oben'); }
    } else return false;
    this.geschwindigkeit = 0; this.vVor = 0; this.rest = 0;
    g.position.copy(this.ort); g.rotation.y = this.richtung; this.figur.koerper.rotation.set(0, 0, 0);
    this.ortVor.copy(this.ort); this.ortNach.copy(this.ort);
    this.koerper.setTranslation({ x: this.ort.x, y: this.ort.y + HALBE_HOEHE + RADIUS, z: this.ort.z }, true); this.physik.propagateModifiedBodyPositionsToColliders();
    bewege(this.figur, this.schritt, 0, zeit, false);
    if (!this.kameraFrei) this.kameraNachziehen(dt); else SICHT.uSicht.value.w = 0;
    return true;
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
    const wunsch = this.wunsch.set(0, 0, 0);
    if (an) wunsch.addScaledVector(vor, e.vor).addScaledVector(rechts, e.seite);
    let s = Math.min(1, wunsch.length());
    if (s > 0.01) wunsch.normalize();
    if (!an && (this.aktion || this.pose || this.wand)) this.beende();
    this.auge += ((this.wand ? 1.5 : this.aktion && this.kapselKlein ? 1.0 : this.hocke ? 1.15 : this.pose ? POSENHOEHE[this.pose.name] ?? 1.5 : AUGE) - this.auge) * (1 - Math.exp(-dt * 6));
    if (this.besonders(dt, e, zeit)) return;
    if (this.pose) { // am Platz: erst nach einem Augenblick beendet der nächste Schritt die Haltung
      const p = this.pose; p.seit += dt;
      if (p.seit > 0.3 && (s > 0.25 || e.springen)) { this.pose = null; if (p.auf) this.starte('liegenAuf', 0, 0, { rate: 1.9 }); else this.figur.tat = undefined; }
      else { s = 0; if (p.seit > 0.4 && !this.figur.tat) this.pose = null; }
    }
    if (this.aktion && (this.aktion.t += dt) >= this.aktion.dauer) { const a = this.aktion; this.aktion = null; if (a.danach) a.danach(); }
    const akt = this.aktion;
    if (akt) { const w = this.richtung + akt.winkel; wunsch.set(-Math.sin(w), 0, -Math.cos(w)); s = akt.v0 + akt.v1 > 0 ? 1 : 0; }
    // Hocke und Schleichen: die Aufnahme läuft im Tempo des Wegs
    if (!akt && !this.pose && this.hocke) {
      const name = this.geschwindigkeit > 0.12 ? 'schleichen' : 'hocke', T = this.figur.tat, i = tatInfo(this.figur, name);
      if (i && (!T || T.name === 'hocke' || T.name === 'schleichen')) { if (T?.name !== name) spiele(this.figur, name, { rasch: 9 }); this.figur.tat!.rate = name === 'schleichen' ? this.geschwindigkeit / 0.75 : 1; }
    } else if (!this.hocke && (this.figur.tat?.name === 'hocke' || this.figur.tat?.name === 'schleichen')) this.figur.tat = undefined;
    if (this.sitz && this.sitz.seit > 0.35 && an && (s > 0.25 || e.springen)) this.stehAuf();
    if (this.sitz || this.fahrt) {
      const g = this.figur.gruppe, q = this.sitz, f = this.fahrt; this.geschwindigkeit = 0; this.figur.koerper.rotation.set(0, 0, 0);
      if (f) {
        f.t = Math.min(1, f.t + dt / f.dauer); const w = f.t * f.t * (f.p.length - 1), i = Math.min(f.p.length - 2, Math.floor(w));
        g.position.lerpVectors(f.p[i], f.p[i + 1], w - i); g.rotation.y = f.n; sitze(this.figur, zeit, 0.2);
        if (f.t >= 1) { const e2 = f.p[f.p.length - 1], a = this.aktAbstand; this.versetze([e2.x, 0.05, e2.z]); this.aktAbstand = a; }
      } else if (q) {
        q.seit += dt; const k = 1 - Math.exp(-dt * 9); g.position.x += (q.x - g.position.x) * k; g.position.y += (q.y - g.position.y) * k; g.position.z += (q.z - g.position.z) * k;
        g.rotation.y += wickel(q.n - g.rotation.y) * k; this.richtung = this.richtungVor = g.rotation.y; sitze(this.figur, zeit, q.hoehe); if (q.seit > 0.3) this.stellSackAb(q);
      }
      if (!this.kameraFrei) this.kameraNachziehen(dt); else SICHT.uSicht.value.w = 0;
      return;
    }
    const frei = this.tempoFaktor === 1;
    // Tempo nach der Gangart: bis zum halben Ausschlag Gehen, darüber Trab; dazwischen ein kurzer Übergang, kein Dauerzustand
    // Dicht neben anderen Figuren wird aus dem Trab ein Gehen
    const trab = THREE.MathUtils.lerp(this.innen ? FREI.trabInnen : FREI.trabAussen, FREI.schritt, this.gedraenge);
    const stufen = e.langsam ? FREI.schritt * s : s <= 0.6 ? FREI.schritt * (s / 0.6) : THREE.MathUtils.lerp(FREI.schritt, trab, THREE.MathUtils.smoothstep(s, 0.6, 0.85));
    const v = akt ? THREE.MathUtils.lerp(akt.v0, akt.v1, akt.t / akt.dauer) : this.hocke ? FREI.hocke * s : frei ? (e.laufen && !e.langsam ? (this.innen ? FREI.laufInnen : FREI.laufAussen) * s : stufen) : (e.laufen ? LAUFEN : GEHEN) * s * this.tempoFaktor;
    this.ohneBlick = Math.abs(e.blickX) + Math.abs(e.blickY) > 1e-4 ? 0 : this.ohneBlick + dt;
    if (e.springen && !akt && !this.pose) {
      if (this.hocke) this.stelleEin(false); // aus der Hocke zuerst aufstehen
      else {
        const w = frei && this.amBoden ? this.wandHier() : null, h = frei && this.amBoden && !w && !this.steig ? this.hindernis() : null;
        if (w && this.klettere(w)) return;
        if (h && spiele(this.figur, 'hinauf', { rate: 0.95, rasch: 14 })) { this.hinauf = { von: this.ortNach.clone(), nach: h, t: 0 }; this.tempo.set(0, 0, 0); klang.sprung(); this.beiTat('hinauf'); }
        else this.sprungMerker = 0.12;
      }
    }

    // Feste Schritte; bei sehr langen Bildern höchstens fünf, der Rest verfällt
    this.rest += dt;
    let n = 0;
    while (this.rest >= TAKT - 1e-9 && n < 5) { this.rechne(TAKT, s, v, an, e.sprungHalten); this.rest -= TAKT; n++; }
    if (n === 5) this.rest = 0;
    const a = THREE.MathUtils.clamp(this.rest / TAKT, 0, 1);
    this.ort.lerpVectors(this.ortVor, this.ortNach, a);

    const g = this.figur.gruppe, pos = this.ort;
    if (this.ortNach.y < -8) { this.versetze([0, 0.1, -14], Math.PI); return; }
    g.position.x = pos.x; g.position.z = pos.z;
    // Stufen nimmt die Kapsel in einem Satz: die Figur zieht weich nach
    g.position.y = Math.abs(g.position.y - pos.y) > 1.2 ? pos.y : THREE.MathUtils.lerp(g.position.y, pos.y, 1 - Math.exp(-dt * (this.amBoden ? 16 : 45)));
    g.rotation.y = this.richtungVor + wickel(this.richtung - this.richtungVor) * a;
    this.amTouch = e.touch;
    // Am Touchgerät dreht die Kamera früher und schon im Gehen nach: so reicht ein Daumen zum Spielen
    if (s > 0.01 && !akt?.winkel && stand.einst.kameraFolgt && !this.kameraFrei && this.ohneBlick > (e.touch ? 0.8 : 0.7) && this.amBoden) {
      // Kamera dreht sich sanft hinter die Figur, wenn man nicht selbst schaut; in einer Runde zum nächsten Tor
      const z = this.kameraZiel, ab = wickel((z ? Math.atan2(z.x - pos.x, z.z - pos.z) : Math.atan2(wunsch.x, wunsch.z)) + Math.PI - this.gierwinkel), f = z ? 2 : 1;
      if (Math.abs(ab) < 2.5 || z) this.gierwinkel += THREE.MathUtils.clamp(ab * FREI.folgt * f, -FREI.folgtMax * f, FREI.folgtMax * f) * dt * Math.min(1, this.geschwindigkeit / (e.touch ? 1.3 : 2.5)) * (e.touch && !z ? 1.5 : 1);
    }
    // In die Kurve legen, beim Antritt vor- und beim Bremsen zurücklehnen
    const k = 1 - Math.exp(-dt * 7);
    this.neigt += (THREE.MathUtils.clamp(this.drehrate * this.geschwindigkeit * 0.0065, -0.16, 0.16) - this.neigt) * k;
    const lauf = THREE.MathUtils.clamp((this.geschwindigkeit - GEHEN) / (LAUFEN - GEHEN), 0, 1);
    const zug = this.amBoden ? THREE.MathUtils.clamp((this.geschwindigkeit - this.vVor) / Math.max(dt, 1e-3), -14, 14) : 0;
    this.vVor += (this.geschwindigkeit - this.vVor) * Math.min(1, dt * 30);
    this.beugt += (THREE.MathUtils.clamp(zug * 0.0085 + lauf * 0.05, -0.1, 0.13) - this.beugt) * k;
    const real = Math.min(1.7, this.geschwindigkeit / GEHEN);
    this.staerke = THREE.MathUtils.lerp(this.staerke, real, Math.min(1, dt * 10));
    this.schritt += dt * this.geschwindigkeit * THREE.MathUtils.lerp(3.15, 1.75, lauf);
    bewege(this.figur, this.schritt, this.staerke < 0.05 ? 0 : this.staerke, zeit, !this.amBoden && (this.luftzeit > 0.14 || this.gesprungen));
    this.figur.koerper.rotation.z = this.neigt;
    this.figur.koerper.rotation.x = this.figur.neu ? -this.beugt : 0;
    const tritt = schritte(this.figur), nr = tritt >= 0 ? tritt : Math.floor(this.schritt / Math.PI); // die neue Figur zählt ihre Schritte selbst
    if (this.amBoden && this.staerke > 0.2 && nr !== this.zuletztSchritt) { this.zuletztSchritt = nr; const u = this.untergrund(); klang.schritt(u, 0.65 + 0.35 * this.staerke); this.beiTritt?.(u, this.geschwindigkeit); }

    if (!this.kameraFrei) this.kameraNachziehen(dt); else SICHT.uSicht.value.w = 0;
  }

  /** Ein fester Schritt der Bewegung. s = Ausschlag der Eingabe 0 bis 1, v = Wunschtempo. */
  private rechne(dt: number, s: number, v: number, an: boolean, haelt: boolean) {
    const wunsch = this.wunsch, t = this.tempo;
    // Drehen: erst zur Wunschrichtung, dann Tempo. Wer aus dem Stand zur Seite oder aus dem Lauf zurück will,
    // dreht sich zuerst und zieht dann an; kleine Richtungswechsel kosten kein Tempo.
    this.richtungVor = this.richtung;
    let zielV = v;
    if (s > 0.01 && !this.aktion?.winkel) {
      const ab = wickel(Math.atan2(wunsch.x, wunsch.z) + Math.PI - this.richtung), betrag = Math.abs(ab);
      const tempoJetzt = Math.hypot(t.x, t.z), rate = THREE.MathUtils.lerp(GANG.drehStand, GANG.drehLauf, THREE.MathUtils.clamp(tempoJetzt / 6, 0, 1));
      const dreh = Math.sign(ab) * Math.min(betrag, Math.min(rate, betrag * 16 + 1.5) * dt);
      this.richtung += dreh; this.drehrate = dreh / dt;
      if (this.amBoden) zielV *= 0.2 + 0.8 * THREE.MathUtils.smoothstep(Math.cos(ab), -0.35, 0.7);
    } else this.drehrate = 0;
    // Tempo: gleichmäßiger Zug plus ein Anteil, der mit dem Abstand zum Wunsch wächst (rasch los, weich an)
    const zx = wunsch.x * zielV, zz = wunsch.z * zielV, dx = zx - t.x, dz = zz - t.z, fehlt = Math.hypot(dx, dz);
    if (fehlt > 1e-5) {
      const bremst = s <= 0.01 || zx * t.x + zz * t.z < 0;
      const zug = !this.amBoden ? (s > 0.01 ? GANG.luft : GANG.luftLos) : bremst ? GANG.brems + GANG.bremsZug * fehlt : GANG.an + GANG.anZug * fehlt;
      const m = Math.min(1, (zug * dt) / fehlt); t.x += dx * m; t.z += dz * m;
    }

    // Springen mit kleiner Nachsicht nach der Kante; wer die Taste kurz antippt, springt niedriger
    this.luftzeit = this.amBoden ? 0 : this.luftzeit + dt;
    this.sprungMerker -= dt;
    if (an && this.sprungMerker > 0 && this.luftzeit < 0.12 && !this.gesprungen) {
      // draußen höher; aus dem vollen Lauf ein weiter Satz
      const lauf = Math.hypot(t.x, t.z), weit = lauf > 4.2; this.absprungV = (this.innen ? FREI.sprung : FREI.sprungAussen) + (weit ? 0.25 : 0);
      if (weit && !this.figur.tat) { spiele(this.figur, 'weitLuft', { haelt: true, rasch: 11 }); this.beiTat('weitsprung'); }
      this.fallen = this.absprungV; this.sprungMerker = 0; this.gesprungen = true; klang.sprung(); springe(this.figur); this.regler.disableSnapToGround();
    } else if (this.amBoden && this.fallen <= 0) { this.fallen = -1; this.gesprungen = false; this.regler.enableSnapToGround(0.4); }
    else {
      if (this.gesprungen && !haelt && this.fallen > this.absprungV * FALL.kurz) this.fallen = this.absprungV * FALL.kurz;
      this.fallen = Math.max(this.fallen + (this.fallen > 0 ? FALL.hoch : FALL.runter) * dt, -30);
    }

    // Andere Figuren: nicht hineinlaufen, sondern seitlich vorbei
    let ax = 0, az = 0;
    const p = this.koerper.translation();
    if (this.steig) {
      // Schritt auf eine Stufe: erst hinauf, dann hinüber, im Tempo des Gehens
      const g = this.steig; g.t = Math.min(1, g.t + dt / g.dauer);
      const h = Math.min(1, g.t * 1.7), e = h * (2 - h), q = { x: g.x0 + (g.x1 - g.x0) * g.t, y: g.y0 + (g.y1 - g.y0) * e, z: g.z0 + (g.z1 - g.z0) * g.t };
      this.koerper.setTranslation(q, true); this.physik.propagateModifiedBodyPositionsToColliders();
      this.geschwindigkeit = Math.hypot(q.x - p.x, q.z - p.z) / dt; this.amBoden = true; this.sturz = 0; this.fallen = -1; this.hang = 0;
      this.ortVor.copy(this.ortNach); this.ortNach.set(q.x, q.y - HALBE_HOEHE - RADIUS, q.z);
      if (g.t >= 1) this.steig = null;
      return;
    }
    figurenNahe(this.ortNach, NEBEN, this.figur, (ex, ez, d) => { const w = (NEBEN - d) / NEBEN, l = d > 1e-3 ? d : 1; ax += (ex / l) * w; az += (ez / l) * w; });
    const eng = ax || az ? Math.min(1, Math.hypot(ax, az) * 2.2) : 0;
    this.gedraenge += (eng - this.gedraenge) * Math.min(1, dt * (eng > this.gedraenge ? 10 : 2.5));
    if (ax || az) {
      const l = Math.hypot(ax, az), nx = ax / l, nz = az / l, hinein = t.x * nx + t.z * nz;
      if (hinein < 0) { const m = Math.min(1, l * 4.5); const quer = t.z * nx - t.x * nz, s = (quer < 0 ? -1 : 1) * -hinein * m * 0.6; t.x += -nx * hinein * m - nz * s; t.z += -nz * hinein * m + nx * s; /* was vorne fehlt, geht zum Teil zur Seite: So kommt man auch frontal vorbei */ }
      ax = nx * Math.min(l, 1) * 1.6 * dt; az = nz * Math.min(l, 1) * 1.6 * dt;
    }

    // Hängt die Kapsel nur mit dem Rand auf einer Kante (Bank, Stufe), schwebt die Figur daneben: im Stehen rutscht sie von der Kante hinunter
    let rutscht = false;
    if (s <= 0.01 && this.amBoden && this.fallen <= 0 && !this.aktion && !this.pose && !ax && !az) {
      const fuss = p.y - HALBE_HOEHE - RADIUS, tiefe = (dx: number, dz: number) => { const h = this.physik.castRay(new RAPIER.Ray({ x: p.x + dx, y: p.y, z: p.z + dz }, { x: 0, y: -1, z: 0 }), HALBE_HOEHE + RADIUS + 0.6, true, undefined, undefined, this.form, this.koerper); return h ? h.timeOfImpact - HALBE_HOEHE - RADIUS : 0.6; };
      if (tiefe(0, 0) > 0.13 && fuss > -1) { let kx = 0, kz = 0; for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4, c = Math.cos(w), q = Math.sin(w); if (tiefe(c * 0.35, q * 0.35) < 0.09) { kx += c; kz += q; } } const l = Math.hypot(kx, kz); if (l > 0.3) { rutscht = true; ax = (-kx / l) * 1.6 * dt; az = (-kz / l) * 1.6 * dt; } }
    }

    // Bus im Weg: Die Figur wird an seiner Seite hinausgeschoben
    const raus = p.y < 3 ? hinaus(p.x, p.z, RADIUS) : null;
    if (raus) { const l = Math.hypot(raus[0], raus[1]) || 1, nx = raus[0] / l, nz = raus[1] / l, rein = t.x * nx + t.z * nz; if (rein < 0) { t.x -= nx * rein; t.z -= nz * rein; } ax += nx * Math.min(l, 5 * dt); az += nz * Math.min(l, 5 * dt); }

    // Schrägen und Treppen: den Schritt gleich entlang des Bodens ansetzen. Sonst frisst der Druck nach unten das Tempo
    // (auf der Treppe blieb nur ein Viertel). Bergauf etwas langsamer, bergab kaum.
    // Am Boden kein Druck nach unten: der hielt die Figur an den Sitzstufen der Atriumgrube fest (Stufen steigen ging nur im Lauf).
    // Das Einrasten am Boden hält sie auch so unten.
    let mx = t.x * dt, mz = t.z * dt, my = rutscht ? -1.8 * dt : this.amBoden && this.fallen <= 0 ? -0.002 : this.fallen * dt;
    this.hang = 0; let unten = -Infinity;
    if (this.amBoden && this.fallen <= 0) {
      const s = this.strahl; s.origin.x = p.x; s.origin.y = p.y; s.origin.z = p.z;
      const h = this.physik.castRayAndGetNormal(s, HALBE_HOEHE + RADIUS + 0.35, false, undefined, FILTER_KAMERA, this.form, this.koerper);
      if (h && h.normal.y >= 0.995) unten = p.y - h.timeOfImpact + HALBE_HOEHE + RADIUS + 0.012;
      if (h && (mx || mz) && h.normal.y > 0.7 && h.normal.y < 0.995) {
        const steigt = -(h.normal.x * mx + h.normal.z * mz) / h.normal.y, lang = Math.hypot(mx, mz), st = steigt / lang;
        const f = st > 0 ? 1 - 0.26 * Math.min(1, st / 0.667) : 1 - 0.1 * Math.min(1, -st / 0.667);
        mx *= f; mz *= f; my = steigt * f - 0.25 * dt; this.hang = st;
      }
    }
    this.regler.computeColliderMovement(this.form, { x: mx + ax, y: my, z: mz + az });
    const k = this.regler.computedMovement();
    // Auf den großen Bodenplatten im Freien rechnet der Regler ungenau und drückt die Figur bis zu 17 cm hinein: Der Boden unter der Mitte gilt
    if (this.regler.computedGrounded() && p.y + k.y < unten) k.y = unten - p.y;
    if (this.fallen > 0 && k.y < this.fallen * dt * 0.4) this.fallen = 0; // Kopf angestoßen
    const vorher = this.amBoden;
    this.amBoden = this.regler.computedGrounded();
    if (this.amBoden && !vorher) {
      if (this.figur.tat?.name === 'weitLuft') this.figur.tat = undefined;
      // Aus großer Höhe im Lauf: abrollen statt aufschlagen
      if (this.sturz < -9 && s > 0.3 && !this.hocke) this.rolle();
      else if (this.sturz < -2.5) lande(this.figur, (-this.sturz - 2) / 11);
      if (this.sturz < -4) { this.nick = Math.min(0.24, -this.sturz * 0.017); klang.schritt(this.untergrund(), 1.8); }
    }
    this.sturz = this.amBoden ? 0 : this.fallen;
    // Stufe im Weg (Sitzstufen im Atrium, Podeste): Die Kapsel kommt im Gehen nicht verlässlich hinauf, also steigt die Figur selbst
    const lang = Math.hypot(mx, mz);
    if (vorher && this.amBoden && this.fallen <= 0 && lang > 0.25 * dt && k.x * mx + k.z * mz < 0.5 * lang * lang) this.stufeHinauf({ x: p.x + k.x, y: p.y + k.y, z: p.z + k.z }, mx / lang, mz / lang, lang / dt);
    // Außer der Figur bewegt sich nichts in der Physik, deshalb braucht es keinen Weltschritt je Bild
    this.koerper.setTranslation({ x: p.x + k.x, y: p.y + k.y, z: p.z + k.z }, true);
    this.physik.propagateModifiedBodyPositionsToColliders();
    this.geschwindigkeit = Math.hypot(k.x, k.z) / dt;
    // An einer Wand bleibt vom Tempo nur, was wirklich gegangen wurde: kein Anlauf gegen die Mauer
    const soll = Math.hypot(mx, mz) / dt;
    if (soll > 0.5 && this.geschwindigkeit < soll * 0.6) t.multiplyScalar(THREE.MathUtils.lerp(1, Math.max(0.35, this.geschwindigkeit / soll), 0.25));
    this.ortVor.copy(this.ortNach);
    this.ortNach.set(p.x + k.x, p.y + k.y - HALBE_HOEHE - RADIUS, p.z + k.z);
  }

  /** Wie weit ist es von einem Punkt in eine Richtung frei? Wände und Böden zählen, Möbel nicht. Für Kameras neben der Verfolgung (Foto). */
  freiBis(von: THREE.Vector3, richtung: THREE.Vector3, weit: number): number {
    const h = this.physik.castShape(von, DREH0, richtung, this.kugel, 0, weit, true, undefined, undefined, this.form, this.koerper, this.verdeckt);
    return h ? Math.max(0, h.time_of_impact) : weit;
  }

  /** Liegt in Gehrichtung eine Stufe bis 42 cm mit Platz darauf, beginnt der Schritt hinauf. */
  private stufeHinauf(p: { x: number; y: number; z: number }, dx: number, dz: number, v: number) {
    const fuss = p.y - HALBE_HOEHE - RADIUS, ich = this.form, k = this.koerper;
    const wand = this.physik.castRayAndGetNormal(new RAPIER.Ray({ x: p.x, y: fuss + 0.06, z: p.z }, { x: dx, y: 0, z: dz }), RADIUS + 0.16, true, undefined, undefined, ich, k);
    if (!wand || wand.normal.x * dx + wand.normal.z * dz > -0.6) return;
    const weit = wand.timeOfImpact + 0.07;
    const tritt = this.physik.castRayAndGetNormal(new RAPIER.Ray({ x: p.x + dx * weit, y: fuss + 0.46, z: p.z + dz * weit }, { x: 0, y: -1, z: 0 }), 0.46, true, undefined, undefined, ich, k);
    if (!tritt || tritt.normal.y < 0.95) return;
    const hoch = 0.46 - tritt.timeOfImpact;
    if (hoch < 0.05 || hoch > 0.42) return;
    if (this.physik.castShape(p, DREH0, { x: 0, y: 1, z: 0 }, this.kapsel, 0, hoch + 0.05, true, undefined, undefined, ich, k)) return;
    if (this.physik.castShape({ x: p.x, y: p.y + hoch + 0.05, z: p.z }, DREH0, { x: dx, y: 0, z: dz }, this.kapsel, 0, weit, true, undefined, undefined, ich, k)) return;
    let besetzt = false; figurenNahe(_stufe.set(p.x + dx * (weit + 0.1), fuss + hoch, p.z + dz * (weit + 0.1)), 0.5, this.figur, (ex, ez) => { if (ex * dx + ez * dz < 0.3) besetzt = true; }); if (besetzt) return; // dort sitzt oder steht schon jemand
    this.steig = { x0: p.x, y0: p.y, z0: p.z, x1: p.x + dx * weit, y1: p.y + hoch + 0.02, z1: p.z + dz * weit, t: 0, dauer: weit / Math.max(1.2, v) };
  }

  /** Worauf steht die Figur? Bestimmt das Schrittgeräusch. */
  private untergrund(): Untergrund {
    const { x, y, z } = this.figur.gruppe.position;
    if (imDachhof(x, y, z)) return 'gras';
    if (this.innen) return z > 57 && Math.abs(x) > 10.2 && y < BODEN + 2 ? 'holz' : 'lino';
    if (Math.hypot(x - STADION.x, (z < STADION.zS ? z - STADION.zS : z > STADION.zN ? z - STADION.zN : 0)) < 31.5 && z < -45) return 'gras';
    return (Math.abs(x) < 17 && z > 90 && z < 113) || (y < 0.6 && aufWiese(x, z)) ? 'gras' : 'stein';
  }

  private kameraNachziehen(dt: number) {
    const g = this.figur.gruppe, bp = this.blickpunkt, zx = g.position.x, zy = g.position.y + this.auge, zz = g.position.z;
    // Weich folgen, aber nie weiter als ein kleines Stück zurückhängen
    const folge = 1 - Math.exp(-dt * 15);
    bp.x += (zx - bp.x) * folge; bp.z += (zz - bp.z) * folge;
    const hx = bp.x - zx, hz = bp.z - zz, h = Math.hypot(hx, hz), HAENGT = 0.42;
    if (h > HAENGT) { bp.x = zx + (hx / h) * HAENGT; bp.z = zz + (hz / h) * HAENGT; }
    // Höhe: im Sprung ruhiger als die Figur, auf Treppen ohne Stufenruck
    bp.y += (zy - bp.y) * (1 - Math.exp(-dt * (this.amBoden ? 10 : 6)));
    if (Math.abs(bp.y - zy) > 0.7) bp.y = zy + Math.sign(bp.y - zy) * 0.7;
    this.nick *= Math.exp(-dt * 8);
    const ruhig = stand.einst.ruhig, lauf = THREE.MathUtils.clamp((this.geschwindigkeit - GEHEN) / (LAUFEN - GEHEN), 0, 1);
    this.weite = THREE.MathUtils.lerp(this.weite, ruhig ? 0 : lauf * 4, Math.min(1, dt * 4));
    if (Math.abs(this.kamera.fov - this.sichtfeld - this.weite) > 0.02) { this.kamera.fov = this.sichtfeld + this.weite; this.kamera.updateProjectionMatrix(); }
    const re = new THREE.Vector3(Math.cos(this.gierwinkel), 0, -Math.sin(this.gierwinkel));
    {
      // Schulterblick, Figur steht links der Mitte; an Wänden rückt die Kamera zur Mitte
      // Mit der Kamerakugel statt einem Strahl, auch ein Stück voraus: So steht der Drehpunkt nie im Türstock
      const platz = (von: THREE.Vector3) => this.physik.castShape(von, DREH0, re, this.kugel, 0, FREI.schulter + 0.1, true, undefined, undefined, this.form, this.koerper, this.verdeckt)?.time_of_impact ?? 9;
      const jetzt = platz(bp), gleich = this.geschwindigkeit > 0.5 ? platz(VORAUS.copy(bp).addScaledVector(this.tempo, 0.22).setY(bp.y)) : 9;
      const soll = this.amTouch ? 0 : THREE.MathUtils.clamp(Math.min(jetzt, gleich) - 0.1, 0, FREI.schulter); // am Touchgerät steht die Figur in der Mitte, frei zwischen Joystick und Knöpfen
      this.seiteAkt = Math.min(THREE.MathUtils.lerp(this.seiteAkt, soll, 1 - Math.exp(-dt * (soll < this.seiteAkt ? 12 : 4))), Math.max(0, jetzt - 0.02));
      bp.addScaledVector(re, this.seiteAkt);
    }
    const r = new THREE.Vector3(Math.sin(this.gierwinkel) * Math.cos(this.neigung), Math.sin(this.neigung), Math.cos(this.gierwinkel) * Math.cos(this.neigung));
    let wunsch = this.innen ? Math.min(this.abstand, FREI.abstandInnen) : Math.max(1.8, this.abstand - 0.8);
    // Türsturz: Ist der Weg zur Kamera oben zu, weiter unten aber frei, senkt sie sich und geht mit durch. Der Blick voraus lässt sie damit beginnen, bevor die Figur in der Tür steht.
    const richte = (n: number) => r.set(Math.sin(this.gierwinkel) * Math.cos(n), Math.sin(n), Math.cos(this.gierwinkel) * Math.cos(n));
    const frei = (von: THREE.Vector3, n: number) => this.physik.castShape(von, DREH0, richte(n), this.kugel, 0, wunsch, true, undefined, undefined, this.form, this.koerper, this.verdeckt)?.time_of_impact ?? wunsch;
    let senke = 0;
    if (this.innen || g.position.z > -3) for (const t of [0, 0.3]) {
      if (t && this.geschwindigkeit < 0.5) break;
      const von = VORAUS.copy(bp).addScaledVector(this.tempo, t); von.y = bp.y; const d0 = frei(von, this.neigung); if (d0 > wunsch - 0.15) continue;
      let bestes = d0 + 0.5; for (let n = this.neigung - 0.09; n > -0.08; n -= 0.09) { const d = frei(von, n); if (d > bestes) { bestes = d + 0.1; senke = Math.max(senke, this.neigung - n + 0.02); } if (d >= wunsch - 0.02) break; }
    }
    this.senkung += (senke - this.senkung) * (1 - Math.exp(-dt * (senke > this.senkung ? 11 : 2.2)));
    const flach = this.neigung - this.senkung; richte(flach);
    // Eng (Rücken zur Wand): Die Kamera steigt über die Figur und schaut hinunter, statt in sie hineinzufahren
    const enge = this.physik.castShape(bp, DREH0, r, this.kugel, 0, 1.8, true, undefined, undefined, this.form, this.koerper, this.verdeckt);
    const eng = enge ? THREE.MathUtils.clamp((1.7 - enge.time_of_impact) / 0.9, 0, 1) : 0;
    this.hebung += (eng - this.hebung) * (1 - Math.exp(-dt * (eng > this.hebung ? 7 : 2.5)));
    const neigung = THREE.MathUtils.lerp(flach, Math.max(this.neigung, 1.25), this.hebung);
    if (this.hebung > 0.002) r.set(Math.sin(this.gierwinkel) * Math.cos(neigung), Math.sin(neigung), Math.cos(this.gierwinkel) * Math.cos(neigung));
    // In den oberen Stockwerken bleibt die Kamera unter der Decke
    if (this.innen && g.position.y > GALERIE - 0.8 && r.y > 0.05) wunsch = Math.min(wunsch, Math.max(0.6, (g.position.y + 3.2 - bp.y) / r.y));
    // Hart: Eine kleine Kugel fährt vom Kopf zur Kamera. Was sie aufhält, hält auch die Kamera auf, sofort.
    let hart = 99; // ohne Hindernis darf der Abstand in Ruhe nachziehen, etwa beim Hereinkommen
    const kh = this.physik.castShape(bp, DREH0, r, this.kugel, 0, wunsch, true, undefined, undefined, this.form, this.koerper, this.verdeckt);
    if (kh) {
      hart = kh.time_of_impact;
      if (hart < 0.05) { const sh = this.physik.castRay(new RAPIER.Ray(bp, r), wunsch + 0.3, true, undefined, undefined, this.form, this.koerper, this.verdeckt); hart = sh ? sh.timeOfImpact - 0.25 : wunsch; }
      hart = Math.max(0.5, hart);
      // Senkt sie sich gerade erst, zählt schon der freie Weg darunter
      if (senke > this.senkung + 0.01 && this.hebung < 0.3) { hart = Math.max(hart, frei(bp, this.neigung - senke)); richte(neigung); }
    }
    // Weich: Fühler links, rechts und unterhalb sehen die Wand kommen, die Kamera weicht ihr vorher aus statt zu springen
    let weich = Math.min(hart, wunsch);
    for (const [gier, neig, mass] of FUEHLER) {
      const w = this.gierwinkel + gier, ng = neigung + neig, d = { x: Math.sin(w) * Math.cos(ng), y: Math.sin(ng), z: Math.cos(w) * Math.cos(ng) };
      const fh = this.physik.castRay(new RAPIER.Ray(bp, d), wunsch, true, undefined, undefined, this.form, this.koerper, this.verdeckt);
      if (fh) weich = Math.min(weich, Math.max(0.9, fh.timeOfImpact * mass));
    }
    this.aktAbstand += (weich - this.aktAbstand) * (1 - Math.exp(-dt * (weich < this.aktAbstand ? 12 : 3.2)));
    // Hart, aber nicht in einem Satz: Die Kugel ist größer als der Abstand zur vorderen Bildebene, also darf die Kamera
    // der Grenze 6 cm nachlaufen, ohne durch die Wand zu sehen. Das nimmt dem Sprung an Ecken die Spitze.
    if (this.aktAbstand > hart) this.aktAbstand = Math.min(hart + 0.06, hart + (this.aktAbstand - hart) * Math.exp(-dt * 30));
    this.kamera.position.copy(bp).addScaledVector(r, this.aktAbstand);
    if (!ruhig) this.kamera.position.y -= this.nick;
    // Steht die Kamera wegen einer Wand hoch, zielt sie vor die Figur: Man sieht, was vor ihr liegt, statt senkrecht auf den Boden
    const vor = this.hebung * 0.75;
    this.kamera.lookAt(bp.x - Math.sin(this.gierwinkel) * vor, bp.y - (ruhig ? 0 : this.nick * 0.6) - vor * 0.25, bp.z - Math.cos(this.gierwinkel) * vor);
    SICHT.uSicht.value.set(g.position.x, bp.y, g.position.z, 1);
    g.visible = this.aktAbstand > 0.62;
    bp.addScaledVector(re, -this.seiteAkt);
  }
}

const VORAUS = new THREE.Vector3();

/** Augenhöhe der Kamera bei Haltungen am Boden */
const POSENHOEHE: Record<string, number> = { hinlegen: 0.75, schlafen: 0.75, bodensitz: 0.95, liegestuetz: 0.85, situps: 0.75, knien: 1.15, handstand: 1.1 };

/** Fühler der Kamera: Abweichung von der Blickachse (Gier, Neigung) und wie stark ein Treffer zählt (größer = schwächer) */
const FUEHLER: [number, number, number][] = [[0.2, 0, 1.1], [-0.2, 0, 1.1], [0.42, 0, 1.7], [-0.42, 0, 1.7], [0, -0.16, 1.1]];
