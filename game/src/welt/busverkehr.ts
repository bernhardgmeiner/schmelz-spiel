// Zwei Linienbusse auf der Hauptstraße. Sie fahren niemanden um: Wer ihnen in den Weg kommt, bringt sie zum Bremsen,
// zur Vollbremsung oder, wenn der Weg dafür nicht mehr reicht, zum Ausweichen.

import * as THREE from 'three';
import { HINDERNISSE, type Hindernis } from './hindernis';
import { HAUPTSTRASSE } from './umgebung';

export type Busfall = 'vollbremsung' | 'ausweichen' | 'wartet' | 'vorbei' | 'haelt' | 'zurueck';
const LAENGE = 12, SPUR = 1.9, HART = 8.5, SANFT = 2.2, N = 900, HALT = new THREE.Vector3(-30, 0, 103.4);
interface Bus { g: THREE.Group; s: number; v: number; dir: 1 | -1; quer: number; vq: number; steht: number; hupt: number; hart: number; umfaehrt: number; halt: number; hielt: boolean; nick: number; h: Hindernis; licht: THREE.MeshBasicMaterial; rad: number; zurueck: boolean; will: boolean; seite: number }

export class Busverkehr {
  readonly busse: Bus[] = [];
  /** Meldet, was gerade passiert ist (für Hupe, Sprechblase und Zählung) */
  beiFall: (f: Busfall, ort: THREE.Vector3, abstand: number) => void = () => {};
  private pkt: THREE.Vector3[] = []; private tan: THREE.Vector3[] = [];
  readonly lang: number; private tempo: number; private haltS: number;

  constructor(gruppen: THREE.Group[]) {
    const k = new THREE.CatmullRomCurve3(HAUPTSTRASSE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.12);
    k.arcLengthDivisions = 600; this.lang = k.getLength(); this.tempo = this.lang / 62;
    for (let i = 0; i <= N; i++) { this.pkt.push(k.getPointAt(i / N)); this.tan.push(k.getTangentAt(i / N)); }
    this.haltS = this.stelle(HALT).s;
    gruppen.forEach((g, i) => {
      const h: Hindernis = { x: 0, z: 0, halbB: 1.25, halbL: LAENGE / 2, d: 0, an: false }; HINDERNISSE.push(h);
      const licht = (g.getObjectByName('bremslicht') as THREE.Mesh).material as THREE.MeshBasicMaterial; g.rotation.order = 'YXZ';
      this.busse.push({ g, s: (i ? 0.55 : 0) * this.lang, v: this.tempo, dir: i ? -1 : 1, quer: SPUR, vq: 0, steht: 0, hupt: 0, hart: 0, umfaehrt: 0, halt: 0, hielt: false, nick: 0, h, licht, rad: 0, zurueck: false, will: false, seite: 0 });
    });
  }

  /** Wo an der Straße liegt ein Punkt? s = Meter entlang der Straße, q = Meter rechts der Mitte (in Zeichenrichtung) */
  stelle(p: THREE.Vector3): { s: number; q: number } {
    let b = 0, bd = Infinity;
    for (let i = 0; i <= N; i += 6) { const d = (this.pkt[i].x - p.x) ** 2 + (this.pkt[i].z - p.z) ** 2; if (d < bd) { bd = d; b = i; } }
    for (let i = Math.max(0, b - 6), e = Math.min(N, b + 6); i <= e; i++) { const d = (this.pkt[i].x - p.x) ** 2 + (this.pkt[i].z - p.z) ** 2; if (d < bd) { bd = d; b = i; } }
    const a = this.pkt[b], t = this.tan[b], dx = p.x - a.x, dz = p.z - a.z;
    return { s: (b / N) * this.lang + dx * t.x + dz * t.z, q: -dx * t.z + dz * t.x };
  }
  private ort(s: number, aus: THREE.Vector3, richt: THREE.Vector3) {
    const f = THREE.MathUtils.clamp(s / this.lang, 0.002, 0.998) * N, i = Math.floor(f);
    aus.lerpVectors(this.pkt[i], this.pkt[i + 1], f - i); richt.lerpVectors(this.tan[i], this.tan[i + 1], f - i).normalize();
  }

  private p = new THREE.Vector3(); private t = new THREE.Vector3();
  update(dtRoh: number, spieler: THREE.Vector3, zeigt: (p: THREE.Vector3) => boolean) {
    const dt = Math.min(dtRoh, 0.1), ich = spieler.y < 1.2 ? this.stelle(spieler) : null;
    for (const b of this.busse) {
      const anderer = this.busse[b.dir > 0 ? 1 : 0];
      let wunschV = this.tempo, zug = SANFT, wunschQ = SPUR;
      b.hupt -= dt; b.hart -= dt;
      const frei = (b.dir * (anderer.s - b.s) < -LAENGE || b.dir * (anderer.s - b.s) > 60);
      // Die Spieler:in im Fahrweg? vorne = freier Weg bis zu ihr, seitlich = Abstand zur Mitte des Busses
      const vorne = ich ? b.dir * (ich.s - b.s) - LAENGE / 2 : Infinity, qIch = ich ? b.dir * ich.q : 99, seitlich = qIch - b.quer;
      const nah = this.p.copy(b.g.position).distanceTo(spieler);
      const gefahr = vorne > -LAENGE && vorne < 45 && Math.abs(seitlich) < 1.25 + (vorne > 0 ? 0.75 : 0.35);
      if (gefahr && vorne > -0.5) {
        const platz = Math.max(0.05, vorne - 1.7), noetig = (b.v * b.v) / (2 * platz);
        if (b.umfaehrt <= 0) { if (noetig > 1.3 || vorne < 4) { wunschV = 0; zug = THREE.MathUtils.clamp(noetig * 1.12, SANFT, HART); } }
        if (noetig > 4.2 && b.v > 2.5 && b.hart <= 0) {
          const aus = noetig > HART;
          b.hart = 6; this.beiFall(aus ? 'ausweichen' : 'vollbremsung', b.g.position, nah);
          if (aus) b.umfaehrt = 1.6;
        }
        // Steht jemand länger davor: hupen, dann langsam außen herum
        if (b.v < 0.2) { b.steht += dt; if (b.steht > 2 && b.hupt <= 0) { b.hupt = 5; this.beiFall('wartet', b.g.position, nah); } if (b.steht > 6 && frei) { b.umfaehrt = 9; b.steht = 0; b.zurueck = true; this.beiFall('zurueck', b.g.position, nah); } }
      } else if (b.steht > 0) { if (b.steht > 1.5) this.beiFall('vorbei', b.g.position, nah); b.steht = 0; }
      if (b.umfaehrt > 0) {
        b.umfaehrt -= dt;
        // nach links über die Mitte, wenn dort Platz ist, sonst nach rechts an den Rand
        const links = qIch - 2.9, rechts = qIch + 2.9;
        if (!b.seite) b.seite = frei && (qIch > 1 || rechts > 3.4) ? -1 : 1; // einmal entschieden, dabei bleibt es
        wunschQ = b.seite < 0 ? Math.max(-3.4, links) : Math.min(3.6, rechts);
        const seitwaerts = Math.abs(seitlich) >= 2.35; wunschV = seitwaerts ? 4 : Math.min(b.v, 3.2); zug = HART;
        if (b.v < 1.9) wunschV = 2;
        // Zu knapp davor zum Ausscheren: erst ein Stück zurücksetzen
        if (b.zurueck) { if (vorne > 6.8 || seitwaerts) b.zurueck = false; else { wunschV = -1.4; wunschQ = b.quer; zug = SANFT; } }
        if (vorne > -LAENGE - 2 && vorne < 14) b.umfaehrt = Math.max(b.umfaehrt, 0.6);
      } else b.seite = 0;
      // Haltestelle: Der Bus auf ihrer Seite bleibt kurz stehen, der andere nur, wenn man ihm gewunken hat
      const hs = b.dir * (this.haltS - b.s); if (Math.abs(hs) > 60) b.hielt = false;
      if (b.halt > 0) { b.halt -= dt; wunschV = 0; zug = HART; if (b.halt <= 0) b.hielt = true; }
      else if (!b.hielt && (b.dir === (this.stelle0 > 0 ? 1 : -1) || b.will) && hs > 0 && hs < 45) {
        const n = (b.v * b.v) / (2 * Math.max(0.1, hs - 0.2)); if (n > 1.6 || hs < 2) { if (wunschV > 0) { wunschV = Math.min(wunschV, hs < 0.8 ? 0 : 1.2); zug = Math.max(zug, n); } }
        if (hs < 0.8 && b.v < 1.3) { b.halt = 6; b.will = false; this.beiFall('haelt', b.g.position, nah); }
      }
      const vVor = b.v;
      b.v += THREE.MathUtils.clamp(wunschV - b.v, -zug * dt, 1.6 * dt);
      // Letzte Sicherheit: Der Bug kommt nie näher als einen Schritt heran
      if (gefahr && vorne > -0.5 && Math.abs(seitlich) < 1.7) b.v = Math.min(b.v, Math.max(0, (vorne - 0.7) / dt));
      const vq = THREE.MathUtils.clamp((wunschQ - b.quer) * 2.2, -3.4, 3.4) * THREE.MathUtils.clamp(b.v / 2, 0, 1);
      b.vq += (vq - b.vq) * Math.min(1, dt * 7);
      // Seitlich nie in die Spieler:in hinein
      if (ich && vorne < 0.5 && vorne > -LAENGE - 0.5 && Math.sign(b.vq) === Math.sign(seitlich) && Math.abs(seitlich) < 1.75) b.vq = 0;
      b.quer += b.vq * dt; b.s += b.dir * b.v * dt;
      if (b.dir > 0 ? b.s > this.lang * 0.998 : b.s < this.lang * 0.002) { b.s = this.lang * (b.dir > 0 ? 0.002 : 0.998); b.quer = SPUR; }
      this.ort(b.s, this.p, this.t); this.t.multiplyScalar(b.dir);
      const g = b.g; g.position.set(this.p.x - this.t.z * b.quer, 0, this.p.z + this.t.x * b.quer);
      // Mit dem Kasten nachgemessen: Kommt er der Spieler:in seitlich zu nah, rückt er von ihr ab, statt zu streifen
      if (ich && b.v > 0.05) {
        const w = g.rotation.y, dx = spieler.x - g.position.x, dz = spieler.z - g.position.z, q = dx * Math.cos(w) - dz * Math.sin(w), l = dx * Math.sin(w) + dz * Math.cos(w);
        if (Math.abs(q) < 1.25 + 0.45 && Math.abs(l) < LAENGE / 2 + 0.4) { const ab = Math.sign(q) * 2.6 * dt; b.quer -= ab; b.s -= b.dir * b.v * dt * 0.75; g.position.x += this.t.z * ab; g.position.z -= this.t.x * ab; }
      }
      const lenk = Math.atan2(b.vq, Math.max(b.v, 2)) * 0.75;
      b.nick += (THREE.MathUtils.clamp((vVor - b.v) / Math.max(dt, 1e-3), -2, 9) * 0.0035 - b.nick) * Math.min(1, dt * 6);
      g.rotation.set(-b.nick, Math.atan2(-this.t.x, -this.t.z) - lenk, b.vq * 0.012);
      b.licht.color.setHex(vVor - b.v > 0.02 * dt || b.v < 0.1 ? 0xff3020 : 0xa0141a);
      b.h.x = g.position.x; b.h.z = g.position.z; b.h.d = g.rotation.y; b.h.an = nah < 30;
      g.visible = g.position.distanceToSquared(spieler) < 240 * 240 && zeigt(g.position);
      b.rad -= (b.v * dt) / 0.48;
      if (g.visible) for (const r of g.children) if (r.name === 'rad') r.rotation.x = b.rad;
    }
  }
  /** Auf welcher Straßenseite liegt die Haltestelle? */
  private get stelle0() { return (this._seite ??= this.stelle(HALT).q); }
  private _seite?: number;
  /** Winken an der Haltestelle: Der nächste Bus, der darauf zufährt, hält sicher */
  winken(): boolean {
    const b = this.busse.filter((x) => x.dir * (this.haltS - x.s) > 12).sort((a, c) => a.dir * (this.haltS - a.s) - c.dir * (this.haltS - c.s))[0];
    if (!b) return false; b.will = true; b.hielt = false; return true;
  }
}
