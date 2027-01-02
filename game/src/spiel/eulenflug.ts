// Der Eulenflug: Der Uhu vom Dach fliegt, gelenkt mit Joystick, Tasten, Maus oder Finger. Er gleitet von selbst dahin, weicht Häusern aus und
// setzt sich auf Laternen, Dächer und den Boden. Die Figur bleibt inzwischen stehen, wo sie ist.
import * as THREE from 'three';
import type { Eingabe } from '../eingabe';
import { l } from '../i18n';
import { flugwind, laut } from '../kern/ton';
import { el, symbol } from '../ui/dom';
import { attrappe, Eule } from '../welt/eule';
import { HAUSKOERPER } from '../welt/haeuser';
import { HAUS_O, imFluegel, LIFT, LOCH } from '../welt/masse';
import { gehende, SICHT } from '../welt/sicht';
import { BAUMORTE, LATERNENORTE } from '../welt/umgebung';
import { BEREICHE, type P3 } from './orte';

/** Stammplatz auf der Dachkante des vorderen Westflügels (von Bernhard eingezeichnet, 2.1.2027); schaut auf den Vorplatz */
export const HEIM = { x: -14.72, y: 13.07, z: -10.7, n: -Math.PI / 2 - 0.25 };
/** Hier dreht die Eule um. Dahinter kommen die Ränder der nachgebauten Gegend */
const REVIER = { x0: -165, x1: 165, z0: -205, z1: 135, hoch: 78 };
/** Aufbauten am Dach: Mitte x, z, Breite, Tiefe, Oberkante (siehe dach() in gebaeude.ts) */
const AUFBAU = [[-17, 3.5, 3.6, 2.8, 14.28], [17.5, 40.5, 4.4, 3.2, 14.08], [0, 40.6, 5.2, 3.4, 14.68], [17, -6, 2.2, 2.2, 13.68], [-28, 40, 2.6, 2, 13.78]];
const MAST = { x: -1.5, z: 41, y: 19.03 };
type P2 = [number, number];
const drinnen = (x: number, z: number, g: P2[]) => { let d = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const a = g[i], b = g[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
/** Oberkante dessen, was hier steht: Schule, Turnsäle, Häuser der Umgebung. 0 = freier Boden */
export function dachhoehe(x: number, z: number): number {
  const a = Math.abs(x);
  if (a < 35 && z > -13 && z < 84) {
    if (imFluegel(a, z, -0.12) || (a < 22 && z > -0.1 && z < 44)) {
      if (a < LOCH.x && z > LOCH.z0 && z < LOCH.z1) return (a > HAUS_O.x0 - 0.1 && z > HAUS_O.z0 && z < HAUS_O.z1) || (a < LIFT.b && z > LIFT.z0 - 0.2) ? 12 : a < 2.95 && z > 17.7 && z < 28.5 ? 9.55 : 8.35;
      for (const [bx, bz, b, t, y] of AUFBAU) if (Math.abs(x - bx) < b / 2 && Math.abs(z - bz) < t / 2) return y;
      return 13.07;
    }
    if (z > 56 && z < 83.7) return a < 10 ? 7.11 : a < 26.85 ? 9.3 : 0;
    if (a < 1.8 && z > 43 && z < 57) return 4.64;
    if (a < 3.6 && z < 0 && z > -3.6) return 4.9;
  }
  for (const h of HAUSKOERPER) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && drinnen(x, z, h.g) && !h.l.some((q) => drinnen(x, z, q))) return h.h;
  return 0;
}
interface Platz { x: number; y: number; z: number; n?: number; art: 'heim' | 'laterne' | 'dach' | 'boden' }
const mitte = (w: number) => Math.atan2(Math.sin(w), Math.cos(w)), klemm = THREE.MathUtils.clamp;

export class Eulenflug {
  an = false;
  /** Ort der Eule: im Flug die Körpermitte, im Sitzen zwischen den Füßen */
  readonly pos = new THREE.Vector3(HEIM.x, HEIM.y, HEIM.z);
  /** Mitte für Schatten und Leben: am Boden, ein Stück voraus */
  readonly mitte = new THREE.Vector3();
  readonly ort = new THREE.Vector3(); readonly blick = new THREE.Vector3(); fov = 0;
  zustand: 'sitzt' | 'fliegt' | 'landet' = 'sitzt';
  /** Steht schon fertig am Dach */
  readonly attrappe = attrappe();
  private eule: Eule | null = null; private spur = new THREE.Object3D();
  private gier = 0; private neig = 0; private roll = 0; private v = 0; private gSoll = 0; private pMaus = 0; private ruheMaus = 9; private kG = 0; private kN = 0; private abstand = 1; private uhr = 0; private zeit = 0;
  private flug = 0; private ph = 0; private kraft = 0; private start = 0; private ziel: Platz | null = null; private von = new THREE.Vector3(); private vonV = new THREE.Vector3(); private vonG = 0; private dauer = 1; private nach = 0; private kopfG = 0; private amRand = false; private nahPlatz: Platz | null = null; private autostart = 0;
  private plaetze: Platz[] = []; private pfosten = new Map<string, number[][]>();
  private ebene = el('div', ''); private wo = el('strong', ''); private hoch = el('span', ''); private tasten = el('p', 'flug-tasten'); private zurueck: HTMLButtonElement; private hier: HTMLButtonElement;
  private vor = new THREE.Vector3(); private a = new THREE.Vector3();

  constructor(private szene: THREE.Scene, private tun: { heim: () => void; hier: (o: P3, blick: number) => void; boden: (x: number, y: number, z: number) => number | null; frei: (x: number, z: number) => P3 | null; wand: (von: THREE.Vector3, hin: THREE.Vector3, weit: number) => number | null; touch: () => boolean }) {
    this.attrappe.position.set(HEIM.x, HEIM.y, HEIM.z); this.attrappe.rotation.y = HEIM.n; szene.add(this.attrappe);
    this.ebene.id = 'eulenflug'; this.ebene.hidden = true; this.zurueck = el('button', ''); this.hier = el('button', ''); for (const [b, f] of [[this.zurueck, () => this.ende()], [this.hier, () => this.steigAus()]] as const) { b.type = 'button'; b.onclick = () => { b.blur(); f(); }; }
    this.ebene.append(el('div', 'flug-wo', this.wo, this.hoch), this.zurueck, this.hier, this.tasten); document.body.append(this.ebene);
  }
  /** Das Modell mit Gelenken entsteht erst vor dem ersten Flug (rund 25 000 Dreiecke) */
  private baue() {
    if (this.eule) return; this.eule = new Eule(); this.szene.add(this.eule.gruppe, this.spur); this.spur.userData.umkreis = 1.15; this.eule.gruppe.rotation.order = 'YXZ';
    this.plaetze = [{ ...HEIM, art: 'heim' }, { ...MAST, art: 'dach' }, ...LATERNENORTE.map(([x, z]): Platz => ({ x, y: 4.08, z, art: 'laterne' })), ...AUFBAU.map(([x, z, , , y]): Platz => ({ x, y, z, art: 'dach' })), ...[-1, 1].flatMap((s) => [[21.66, -12.06], [33.86, 0.14], [33.86, 43.76], [21.66, 56.66], [26.5, 83.3]].map(([x, z]): Platz => ({ x: s * x, y: z > 80 ? 9.06 : 13.07, z, art: 'dach' })))];
    const pf = (x: number, z: number, r: number, h: number) => { const k = `${Math.floor(x / 8)}:${Math.floor(z / 8)}`; let q = this.pfosten.get(k); if (!q) this.pfosten.set(k, (q = [])); q.push([x, z, r, h]); };
    for (const [x, z, h] of BAUMORTE) pf(x, z, 0.3 + h * 0.02, h * 0.5); for (const [x, z] of LATERNENORTE) pf(x, z, 0.3, 4); pf(MAST.x, MAST.z, 0.25, MAST.y - 0.2);
  }
  starte() {
    if (this.an) return; this.baue(); this.an = true; this.nach = 0; this.attrappe.visible = false; this.eule!.gruppe.visible = true; this.setz({ ...HEIM, art: 'heim' }); this.kG = this.gier; this.kN = 0.2; this.abstand = 1; this.zeit = 0; this.uhr = 0; this.autostart = 2.1;
    this.beschrifte(); this.ebene.hidden = false; document.body.classList.add('eulenflug'); gehende.set(this.spur, this.spur.position.clone()); this.stelle(0, false);
  }
  /** Die Sprungtaste ist im Flug der Flügelschlag */
  private sprungwort() { const k = document.getElementById('sprung'), w = l(this.an ? { de: 'Flügel', en: 'Flap' } : { de: 'Springen', en: 'Jump' }); if (k) { k.dataset.wort = w; k.setAttribute('aria-label', w); } }
  beschrifte() {
    if (this.an) this.sprungwort();
    this.zurueck.replaceChildren(symbol('runter'), el('span', '', l({ de: 'Zurück zu dir', en: 'Back to you' }))); this.hier.replaceChildren(symbol('figur'), el('span', '', l({ de: 'Hier weitergehen', en: 'Walk on from here' })));
    const T = this.tun.touch() ? [[l({ de: 'Joystick', en: 'Joystick' }), l({ de: 'lenken', en: 'steer' })], [l({ de: 'Ziehen', en: 'Drag' }), l({ de: 'Blick und Richtung', en: 'look and turn' })]] : [['W A S D', l({ de: 'oder Maus ziehen: lenken', en: 'or drag the mouse: steer' })], [l({ de: 'Leertaste', en: 'Space' }), l({ de: 'Flügelschlag', en: 'flap' })], ['C', l({ de: 'bremsen', en: 'slow down' })], ['Esc', l({ de: 'zurück zu dir', en: 'back to you' })]];
    this.tasten.replaceChildren(...T.map(([a, b]) => el('span', '', el('kbd', '', a), ' ' + b)));
  }
  /** Zurück zur Figur. Die Eule fliegt noch ein Stück weiter und sitzt dann wieder am Dach */
  ende() { if (!this.an) return; this.aus(); this.tun.heim(); }
  aus() { if (!this.an) return; this.an = false; this.nach = 1.6; this.ebene.hidden = true; document.body.classList.remove('eulenflug'); this.sprungwort(); flugwind(0); }
  /** Die Figur geht dort weiter, wo die Eule gerade ist */
  steigAus() { const o = this.ausstieg(); if (!this.an || !o) return; this.aus(); this.tun.hier(o, this.kG); }
  private ausstieg(): P3 | null {
    for (let r = 0; r < 22; r += 2) for (let k = 0; k < (r ? 8 : 1); k++) { const x = this.pos.x + Math.cos(k * 0.785) * r, z = this.pos.z + Math.sin(k * 0.785) * r; if (dachhoehe(x, z)) continue; const o = this.tun.frei(x, z); if (o && o[1] < 1.5) return o; }
    return null;
  }
  private setz(p: Platz) { this.zustand = 'sitzt'; this.pos.set(p.x, p.y, p.z); if (p.n !== undefined) this.gier = p.n; this.gSoll = this.gier; this.v = 0; this.neig = this.roll = this.kraft = 0; this.flug = 0; this.uhr = 0; this.ziel = p; this.autostart = 0; }

  /** Was die Aktionstaste gerade tut */
  aktion(): { id: string; text: string } | null {
    if (this.zustand === 'sitzt') return { id: 'flug:los', text: l({ de: 'Losfliegen', en: 'Take off' }) };
    const p = this.zustand === 'fliegt' ? this.nahPlatz : null; if (!p) return null;
    return { id: 'flug:' + p.art, text: l(p.art === 'laterne' ? { de: 'Auf die Laterne setzen', en: 'Sit on the lamp' } : p.art === 'heim' ? { de: 'Auf den Stammplatz setzen', en: 'Back to your perch' } : { de: 'Hinsetzen', en: 'Sit down' }) };
  }
  tu() { if (this.zustand === 'sitzt') this.hebAb(); else if (this.zustand === 'fliegt' && this.nahPlatz) this.lande(this.nahPlatz); }
  private hebAb() { if (this.zustand !== 'sitzt') return; this.zustand = 'fliegt'; this.start = 1.3; this.v = 4.5; this.gier = this.gSoll = this.kG; this.neig = 0.35; this.pMaus = 0; this.ruheMaus = 9; this.pos.y += 0.12; this.ph = 1.2; this.kraft = 1; laut.fluegel(); }
  private lande(p: Platz) { this.zustand = 'landet'; this.ziel = p; this.uhr = 0; this.von.copy(this.pos); this.richtung(this.vonV).multiplyScalar(this.v); const d = this.pos.distanceTo(this.a.set(p.x, p.y, p.z)); this.dauer = klemm((2 * d) / Math.max(6, this.v), 0.9, 2.4); this.vonG = this.gier; this.zielG = p.n ?? (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) > 0.6 ? Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)) : this.gier); }
  private zielG = 0;
  private richtung(v: THREE.Vector3) { const c = Math.cos(this.neig); return v.set(-Math.sin(this.gier) * c, Math.sin(this.neig), -Math.cos(this.gier) * c); }

  private suchePlatz(): Platz | null {
    let b: Platz | null = null, n = 1e9; const f = this.vor;
    for (const p of this.plaetze) { const dx = p.x - this.pos.x, dy = p.y - this.pos.y, dz = p.z - this.pos.z, d = Math.hypot(dx, dy, dz); if (d > 15 || d < 1.2 || dy > 3) continue; const c = (dx * f.x + dz * f.z) / (Math.hypot(dx, dz) || 1); if (c < 0.55 && d > 3.5) continue; const w = d * (1.9 - c); if (w < n && this.freieBahn(p)) { n = w; b = p; } }
    if (b) return b;
    // sonst dort, wo er in ein paar Metern aufsetzen würde: auf der Wiese, am Platz, auf dem Flachdach
    const weit = 4.5, x = this.pos.x + f.x * weit, z = this.pos.z + f.z * weit, h = dachhoehe(x, z), schule = Math.abs(x) < 35 && z > -13 && z < 84; if (this.pos.y - h > 4.5 || this.pos.y < h + 0.2 || (h > 0 && !schule)) return null;
    const y = h > 0 ? h : this.tun.boden(x, this.pos.y, z); return y === null || y > this.pos.y || this.imPfosten(x, z, y + 0.3) ? null : { x, y, z, art: h > 0 ? 'dach' : 'boden' };
  }
  private freieBahn(p: Platz) { for (let t = 0.15; t < 0.9; t += 0.15) { const y = this.pos.y + (p.y - this.pos.y) * t; if (dachhoehe(this.pos.x + (p.x - this.pos.x) * t, this.pos.z + (p.z - this.pos.z) * t) > y + 0.35) return false; } return true; }
  private imPfosten(x: number, z: number, y: number): number[] | null { const i = Math.floor(x / 8), k = Math.floor(z / 8); for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) for (const q of this.pfosten.get(`${a}:${b}`) ?? []) if (y < q[3] && Math.hypot(x - q[0], z - q[1]) < q[2] + 0.35) return q; return null; }
  /** Wie weit ist es in dieser Richtung bis zur nächsten Wand, und wie hoch ist sie? */
  private voraus(w: number, weit: number): { d: number; h: number } { const sx = -Math.sin(w), sz = -Math.cos(w); for (let d = 1; d < weit; d += 1.2) { const h = dachhoehe(this.pos.x + sx * d, this.pos.z + sz * d); if (h > this.pos.y - 0.45) return { d, h }; } return { d: weit, h: 0 }; }

  /** Nimmt der Figur die Eingabe weg und lenkt damit die Eule */
  update(dt: number, e: Eingabe, ruhig: boolean) {
    this.zeit += dt; this.uhr += dt; const px = e.blickX, py = e.blickY; this.abstand = klemm(this.abstand * Math.exp(e.zoom * 0.12), 0.7, 2.4);
    if (this.zustand === 'sitzt') this.sitze(dt, e, px, py); else if (this.zustand === 'landet') this.setzAuf(dt, px, py); else this.fliege(dt, e, px, py);
    const schub = e.sprungHalten || e.laufen; e.vor = e.seite = e.blickX = e.blickY = e.zoom = 0; e.springen = e.sprungHalten = e.halten = e.haltenOhneMaus = e.ballHalten = e.laufen = e.langsam = false;
    this.haltung(dt, schub); this.stelle(dt, ruhig); if (Math.floor(this.zeit * 5) !== Math.floor((this.zeit - dt) * 5)) this.anzeige();
  }
  private sitze(dt: number, e: Eingabe, px: number, py: number) {
    this.kG -= px; this.kN = klemm(this.kN + py * 0.7, -0.25, 1.1); if (px || py) this.autostart = this.autostart ? Math.max(this.autostart, 0) : 0;
    if (this.uhr > 0.35 && (Math.abs(e.vor) + Math.abs(e.seite) > 0.3 || e.springen || (this.autostart && this.uhr > this.autostart))) { this.hebAb(); return; }
    // Der Kopf schaut mit der Kamera mit, er dreht sich fast bis nach hinten; erst danach rückt der Körper nach
    const w = mitte(this.kG - this.gier); if (Math.abs(w) > 1.9) this.gier += (w - Math.sign(w) * 1.9) * Math.min(1, dt * 4); if (this.uhr > 2.2 && this.uhr - dt <= 2.2 && !this.autostart) laut.uhu();
  }
  private setzAuf(dt: number, px: number, py: number) {
    const p = this.ziel!, t = Math.min(1, this.uhr / this.dauer), T = this.dauer, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 3 * t2 - 2 * t3, h4 = t3 - t2, aus = 0.9; // Hermite: kommt mit dem Schwung des Flugs und setzt fast ohne Tempo auf
    const q = (a: number, va: number, b: number, vb: number) => h1 * a + h2 * va * T + h3 * b + h4 * vb * T, sx = -Math.sin(this.zielG), sz = -Math.cos(this.zielG);
    this.pos.set(q(this.von.x, this.vonV.x, p.x, sx * aus), q(this.von.y, this.vonV.y, p.y, -0.8), q(this.von.z, this.vonV.z, p.z, sz * aus)); this.pos.y = Math.max(this.pos.y, Math.min(p.y, this.von.y)); this.gier = this.vonG + mitte(this.zielG - this.vonG) * THREE.MathUtils.smoothstep(t, 0, 0.8); this.v = (1 - t) * 8;
    this.neig += (0.15 - this.neig) * Math.min(1, dt * 5); this.roll *= Math.exp(-dt * 5); this.kG += mitte(this.gier - this.kG) * Math.min(1, dt * 2.5) - px; this.kN = klemm(this.kN + py * 0.7 + (0.22 - this.kN) * Math.min(1, dt * 2), -0.25, 1.1);
    if (t >= 1) { this.setz({ ...p, n: this.zielG }); laut.rascheln(); }
  }
  private fliege(dt: number, e: Eingabe, px: number, py: number) {
    this.start = Math.max(0, this.start - dt); const bremst = e.langsam, schub = e.sprungHalten || e.laufen || this.start > 0;
    // Lenken: Joystick und Tasten drehen stetig, Maus und Finger drehen so weit, wie man zieht. Nach oben heißt hinauf
    this.gSoll -= e.seite * 1.55 * dt + px * 1.15; if (px || py) this.ruheMaus = 0; else this.ruheMaus += dt;
    this.pMaus = klemm(this.pMaus - py * 1.1, -1, 0.75); if (e.vor) this.pMaus *= Math.exp(-dt * 4); else if (this.ruheMaus > 0.5) this.pMaus *= Math.exp(-dt * 0.9);
    let p = klemm(e.vor * (e.vor > 0 ? 0.62 : 0.85) + this.pMaus + (this.start > 0 ? 0.25 : schub && !e.vor ? 0.1 : 0), -0.95, 0.75);
    // Revier: Am Rand und ganz oben lenkt er sanft zurück
    const r = Math.max(REVIER.x0 - this.pos.x, this.pos.x - REVIER.x1, REVIER.z0 - this.pos.z, this.pos.z - REVIER.z1); this.amRand = r > -6;
    if (r > 0) { const heim = Math.atan2(this.pos.x, this.pos.z - 10); this.gSoll += klemm(mitte(heim - this.gier), -1, 1) * dt * Math.min(5, 1.8 + r * 0.25); } if (this.pos.y > REVIER.hoch - 8) p = Math.min(p, (REVIER.hoch - this.pos.y) / 12);
    // Ausweichen: über niedrige Hindernisse hinweg, um hohe herum
    const weit = Math.max(7, this.v * 1.5), m = this.voraus(this.gier, weit);
    if (m.d < weit) { const noetig = Math.atan2(m.h + 1 - this.pos.y, Math.max(1.5, m.d - 1)); if (noetig < 0.72) p = Math.max(p, noetig + 0.08); else { const li = this.voraus(this.gier + 0.6, weit).d, re = this.voraus(this.gier - 0.6, weit).d; if (Math.abs(li - re) > 0.5 || !this.seite) this.seite = li >= re ? 1 : -1; this.gSoll += this.seite * dt * (1.6 + (3.4 * (weit - m.d)) / weit); p = Math.max(p, 0.3); } } else this.seite = 0;
    this.gSoll = this.gier + klemm(this.gSoll - this.gier, -1.5, 1.5); const alt = this.gier, wende = klemm((this.gSoll - this.gier) * 3.4, -2.3, 2.3); this.gier += wende * dt; const dreht = (this.gier - alt) / Math.max(dt, 1e-3);
    this.neig += (p - this.neig) * Math.min(1, dt * 3.6); this.roll += (klemm(dreht * 0.5, -0.95, 0.95) - this.roll) * Math.min(1, dt * 4.5);
    // Tempo: im Sturzflug schneller, im Steigen langsamer; der Schwung klingt nach
    const s = Math.sin(this.neig), vS = bremst ? 4.3 : 8.4 - s * (s < 0 ? 10.5 : 4) + (schub ? 4.4 : 0); this.v += (vS - this.v) * (1 - Math.exp(-dt * (vS > this.v ? 1.5 : 0.75) * (bremst ? 2.2 : 1)));
    this.richtung(this.vor); this.a.copy(this.pos).addScaledVector(this.vor, this.v * dt); this.stoss(this.a, dt); this.pos.copy(this.a);
    this.kG += mitte(this.gier - this.kG) * (1 - Math.exp(-dt * 4.2)); this.kN += (0.2 - this.neig * 0.62 - this.kN) * (1 - Math.exp(-dt * 3.2));
    if (Math.floor(this.zeit * 8) !== Math.floor((this.zeit - dt) * 8)) this.nahPlatz = this.start > 0 ? null : this.suchePlatz();
  }
  private seite = 0;
  /** Nichts durchdringen: Dächer tragen, Wände und Stämme schieben zur Seite, der Boden federt */
  private stoss(n: THREE.Vector3, dt: number) {
    let h = dachhoehe(n.x, n.z); if (n.y < h + 0.4) {
      if (h - this.pos.y < 0.9) { n.y = Math.min(h + 0.4, Math.max(n.y, this.pos.y) + dt * 9); if (n.y < h + 0.12) { n.x = this.pos.x; n.z = this.pos.z; } } // knapp über die Kante, ohne Sprung
      else { const hx = dachhoehe(n.x, this.pos.z), hz = dachhoehe(this.pos.x, n.z); if (n.y >= hx + 0.4) n.z = this.pos.z; else if (n.y >= hz + 0.4) n.x = this.pos.x; else { n.x = this.pos.x; n.z = this.pos.z; } n.y = Math.max(n.y, this.pos.y) + dt * 2; this.v *= Math.exp(-dt * 3); h = dachhoehe(n.x, n.z); if (n.y < h + 0.4) n.y = Math.min(h + 0.4, n.y + dt * 12); }
      this.neig = Math.max(this.neig, 0.1);
    }
    const q = this.imPfosten(n.x, n.z, n.y); if (q) { const dx = n.x - q[0], dz = n.z - q[1], d = Math.hypot(dx, dz) || 0.01, r = q[2] + 0.36; n.x = q[0] + (dx / d) * r; n.z = q[1] + (dz / d) * r; this.gSoll += Math.sign(this.vor.x * dz - this.vor.z * dx || 1) * dt * -3; }
    if (!h && n.y < 14) { // Mauern, Zäune, Dächer von Hütten: aus der Physik
      const d = this.a.clone().sub(this.pos), L = d.length(), w = L > 1e-4 ? this.tun.wand(this.pos, d.divideScalar(L), L + 0.45) : null; if (w !== null) { n.copy(this.pos).addScaledVector(d, Math.max(0, w - 0.45)); n.y += dt * 4; this.neig = Math.max(this.neig, 0.5); this.v *= Math.exp(-dt * 2); }
      const b = this.tun.boden(n.x, n.y + 0.5, n.z) ?? 0, tief = b + 0.5; if (n.y < tief + 0.9) this.neig = Math.max(this.neig, klemm((tief + 0.5 - n.y) * 0.35, -0.3, 0.2)); if (n.y < tief) n.y = Math.min(tief, Math.max(n.y, this.pos.y) + dt * 9);
    }
  }
  /** Flügel, Körperlage, Kopf */
  private haltung(dt: number, schub: boolean) {
    const E = this.eule!, g = E.gruppe; E.lebe(dt); let fuss = 0, faecher = 0.35, heben = 0;
    if (this.zustand === 'sitzt') { this.flug += (0 - this.flug) * Math.min(1, dt * 9); if (this.flug < 0.01) this.flug = 0; }
    else if (this.zustand === 'landet') { const t = this.uhr / this.dauer; fuss = THREE.MathUtils.smoothstep(t, 0.35, 0.75); faecher = 0.4 + 0.6 * fuss; heben = 0.75 * THREE.MathUtils.smoothstep(t, 0.3, 0.7); this.flug = 1 - 0.75 * THREE.MathUtils.smoothstep(t, 0.82, 1); this.kraft += (0.95 * THREE.MathUtils.smoothstep(t, 0.15, 0.5) - this.kraft) * Math.min(1, dt * 8); }
    else { this.flug += (1 - this.flug) * Math.min(1, dt * 9); const arbeitet = schub || this.start > 0 ? 1 : this.neig > 0.1 ? 0.55 + this.neig * 0.6 : this.v < 6.4 ? 0.75 : this.neig < -0.15 ? 0 : Math.sin(this.zeit * 0.62) > 0.5 ? 0.5 : 0; this.kraft += (arbeitet - this.kraft) * Math.min(1, dt * 3.5); faecher = 0.3 + Math.min(0.6, Math.abs(this.roll) * 0.6 + Math.max(0, 7.2 - this.v) * 0.1); }
    const vorher = this.ph; this.ph += dt * (this.zustand === 'landet' ? 21 : 13 + 4 * this.kraft); const k = this.kraft * this.flug; if (k > 0.3 && Math.floor(vorher / 6.283 + 0.6) !== Math.floor(this.ph / 6.283 + 0.6)) laut.schwinge(k);
    const sturz = klemm(-this.neig * 1.15 - 0.12, 0, 0.8) * this.flug; E.stelle(this.flug, 0.1 + Math.sin(this.ph) * 0.62 * k + (1 - k) * 0.03 * Math.sin(this.zeit * 1.7), 0.02 + Math.sin(this.ph - 0.95) * 0.5 * k - sturz * 0.2, faecher * (1 - sturz * 0.6), fuss, sturz);
    g.position.copy(this.pos); g.position.y -= Math.sin(this.ph) * 0.028 * k; g.rotation.set((this.neig * 0.85 + heben) * this.flug, this.gier, this.roll * this.flug);
    // Kopf: im Flug dreht er in die Kurve und bleibt waagrecht, im Sitzen folgt er dem Blick
    const ziel = this.zustand === 'sitzt' ? klemm(mitte(this.kG - this.gier), -2.1, 2.1) : klemm((this.gSoll - this.gier) * 0.7, -0.7, 0.7); this.kopfG += (ziel - this.kopfG) * Math.min(1, dt * 5); E.blick(this.kopfG, this.flug * (-this.neig * 0.35 - heben - 0.06) - (1 - this.flug) * klemm(this.kN - 0.2, -0.3, 0.35), -this.roll * 0.8 * this.flug, this.flug);
    this.spur.position.set(this.pos.x, this.pos.y - 1.1 + (1 - this.flug) * 0.3, this.pos.z);
  }
  /** Kamera dahinter, nie im Haus und nie unter dem Boden */
  private stelle(dt: number, ruhig: boolean) {
    const sitzt = this.zustand === 'sitzt' ? 1 : 0, hochkant = innerHeight > innerWidth; this.nah += ((sitzt ? 2.1 : hochkant ? 3.5 : 3) + (ruhig ? 0 : (this.v - 8) * 0.035 * (1 - sitzt)) - this.nah) * (dt ? Math.min(1, dt * 2.2) : 1);
    const d = this.nah * this.abstand, c = Math.cos(this.kN), zy = this.pos.y + 0.42 * (1 - this.flug) + 0.12 * this.flug; this.a.set(Math.sin(this.kG) * c, Math.sin(this.kN) + 0.05, Math.cos(this.kG) * c); let w = d;
    const K = this.blick.set(this.pos.x, zy, this.pos.z), wand = this.tun.wand(K, this.a.clone().normalize(), d + 0.3); if (wand !== null) w = Math.min(w, Math.max(0.9, wand - 0.3));
    for (let s = w; s > 0.9; s -= 0.25) { const x = K.x + this.a.x * s, z = K.z + this.a.z * s; if (dachhoehe(x, z) + 0.3 > K.y + this.a.y * s && dachhoehe(x, z) > K.y + 0.6) w = s - 0.25; }
    this.weg += (w - this.weg) * (dt && w > this.weg ? Math.min(1, dt * 3) : 1); this.ort.copy(K).addScaledVector(this.a, this.weg); const u = dachhoehe(this.ort.x, this.ort.z); this.ort.y = Math.max(this.ort.y, 0.35, u < K.y + 0.6 || u - this.ort.y < 1.2 ? u + 0.35 : 0);
    K.x -= Math.sin(this.kG) * 2.4; K.z -= Math.cos(this.kG) * 2.4; K.y += 0.3 - Math.sin(this.kN - 0.2) * 1.9; // der Blick geht über sie hinweg nach vorn
    this.neigeBild = ruhig ? 0 : this.roll * 0.16 * this.flug; this.fov = ruhig ? 0 : klemm((this.v - 8) * 0.9, -2, 9) * this.flug;
    this.mitte.set(this.pos.x - Math.sin(this.kG) * 12, 0, this.pos.z - Math.cos(this.kG) * 12); flugwind(this.zustand === 'sitzt' ? 0.05 : klemm(this.v / 16, 0, 1));
  }
  private nah = 3; private weg = 3; neigeBild = 0;
  /** Nach dem Stellen der Kamera: Laub und Stämme zwischen ihr und der Eule werden durchsichtig */
  sicht() { SICHT.uSicht.value.set(this.pos.x, this.pos.y + 0.1, this.pos.z, 1); }
  /** Nach dem Ende: Sie gleitet davon und sitzt dann wieder als Attrappe am Dach */
  nachlauf(dt: number) {
    if (this.an || !this.nach) return; this.nach = Math.max(0, this.nach - dt); if (this.zustand !== 'sitzt') { this.neig += (0.3 - this.neig) * Math.min(1, dt * 3); this.richtung(this.vor); this.pos.addScaledVector(this.vor, Math.max(6, this.v) * dt); this.zustand = 'fliegt'; this.haltung(dt, true); }
    if (!this.nach) { this.eule!.gruppe.visible = false; this.attrappe.visible = true; gehende.delete(this.spur); }
  }
  private anzeige() {
    const h = dachhoehe(this.pos.x, this.pos.z), { x, z } = this.pos, schule = Math.abs(x) < 35 && z > -13 && z < 84 && h > 0, b = BEREICHE.find((q) => !q.innen && q.id !== 'dach' && x > q.flaeche[0] && z > q.flaeche[1] && x < q.flaeche[2] && z < q.flaeche[3]);
    const wo = l(this.amRand ? { de: 'Hier endet das Revier', en: 'The territory ends here' } : schule ? { de: 'Über der Schule', en: 'Above the school' } : b ? b.name : { de: 'Auf der Schmelz', en: 'Auf der Schmelz' }), m = `${Math.max(0, Math.round(this.pos.y))} m`; if (this.wo.textContent !== wo) this.wo.textContent = wo; if (this.hoch.textContent !== m) this.hoch.textContent = m;
    this.tasten.classList.toggle('weg', this.zeit > 16);
  }
}
