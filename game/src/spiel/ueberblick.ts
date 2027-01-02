// Der Überblick: Wer weit genug hinauszoomt, sieht die Schule und das Grätzl von oben. Ziehen verschiebt, zwei Finger oder die rechte Maustaste drehen,
// ein Tipp auf einen Ort oder auf den Boden bringt einen hinunter. Wer wieder hineinzoomt, landet dort, wo er hinschaut.
import * as THREE from 'three';
import type { Eingabe } from '../eingabe';
import { l } from '../i18n';
import { el, symbol } from '../ui/dom';
import { imHaus } from '../welt/masse';
import { BEREICHE, type Bereich, type P3 } from './orte';

const NAH = 34, FERN = 250, AB = 30, KX = 130, KZ0 = -230, KZ1 = 170;
/** Zuerst die großen Ziele, danach kommen die einzelnen Räume, sobald Platz ist */
const REIHE = ['vorplatz', 'atrium', 'dach', 'garten', 'turnsaal', 'hartplatz', 'stadion', 'kleingaerten', 'bibliothek', 'musik', 'labor', 'speise', 'turnsaal2', 'sekretariat', 'direktion', 'physik', 'chemie', 'be1', 'werk', 'klasse', 'klasse1a', 'lehrer', 'nachmittag', 'klasse1b', 'be2', 'trakt', 'verteiler', 'verteilerw'];

const SCHULE = new THREE.Vector3(0, 0, 34);
interface Schild { b: Bereich; e: HTMLButtonElement; p: THREE.Vector3; breit: number; hoch: number; an: boolean; frei: boolean }
export class Ueberblick {
  an = false;
  readonly mitte = new THREE.Vector3();
  /** Kameraplatz und Blickpunkt für dieses Bild */
  readonly ort = new THREE.Vector3(); readonly blick = new THREE.Vector3();
  private d = 95; private dSoll = 95; private gier = 0; private neigung = 0.95; private nSoll = 0.95; private gSoll = 0; private mSoll = new THREE.Vector3(); private uhr = 0; private landet = false;
  private schilder: Schild[] = []; private du: HTMLElement; private v = new THREE.Vector3();
  private ebene = el('div', ''); private zurueck: HTMLButtonElement;

  constructor(private kamera: THREE.PerspectiveCamera, private tun: { lande: (o: P3, blick: number, drinnen: boolean) => void; heim: () => void; erlaubt: (b: Bereich) => boolean }) {
    this.ebene.id = 'ueberblick'; this.ebene.hidden = true; this.zurueck = el('button', 'haupt'); this.zurueck.type = 'button'; this.zurueck.onclick = () => this.ende();
    this.du = el('i', 'ueberblick-du'); document.body.append(this.ebene);
  }
  starte(pos: THREE.Vector3, gier: number) {
    if (this.an) return; this.an = true; this.landet = false; this.mitte.set(pos.x, 0, pos.z); this.klemme(this.mitte); this.mSoll.copy(this.mitte); if (Math.hypot(pos.x, pos.z - 36) < 75) this.mSoll.lerp(SCHULE, 0.55);
    this.gier = this.gSoll = gier; this.neigung = this.nSoll = 0.92; this.d = 46; this.dSoll = innerWidth < innerHeight ? 165 : 105; this.uhr = 0;
    this.schilder = REIHE.map((id) => BEREICHE.find((b) => b.id === id)!).filter(Boolean).map((b) => {
      const [x0, z0, x1, z1] = b.flaeche, x = b.id === 'kleingaerten' ? b.reise[0] + 14 : (x0 + x1) / 2, z = (z0 + z1) / 2, frei = this.tun.erlaubt(b), e = el('button', 'ort-schild' + (b.innen ? ' innen' : ''), l(b.kurz)); e.type = 'button'; e.disabled = !frei; e.style.setProperty('--ort', b.farbe);
      e.onclick = () => this.fliege(b.reise, b.blick, b.innen); return { b, e, p: new THREE.Vector3(x, b.innen ? (z > 56 ? 9.5 : 13.5) : b.id === 'dach' ? 9 : 2, z), breit: 0, hoch: 0, an: false, frei };
    });
    this.du.textContent = l({ de: 'Du', en: 'You' }); this.zurueck.replaceChildren(symbol('runter'), el('span', '', l({ de: 'Zurück zu dir', en: 'Back to you' })));
    this.ebene.replaceChildren(...this.schilder.map((s) => s.e), this.du, this.zurueck); this.ebene.hidden = false; document.body.classList.add('von-oben');
    for (const s of this.schilder) { s.breit = s.e.offsetWidth; s.hoch = s.e.offsetHeight; }
  }
  /** Ohne Landung zurück zur Figur */
  ende() { if (!this.an || this.landet) return; this.aus(); this.tun.heim(); }
  aus() { this.an = false; this.landet = false; this.ebene.hidden = true; document.body.classList.remove('von-oben'); }
  /** Erst über den Ort, dann hinunter. Im Haus geht dabei kurz das Licht aus, sonst flöge man durch das Dach */
  fliege(o: P3, blick: number, drinnen: boolean) {
    if (!this.an || this.landet) return; this.landet = true; this.mSoll.set(o[0], 0, o[2]); this.gSoll = this.gier + Math.atan2(Math.sin(blick - this.gier), Math.cos(blick - this.gier));
    if (drinnen) { this.dSoll = AB; setTimeout(() => this.tun.lande(o, blick, true), 380); } else this.tun.lande(o, blick, false);
  }
  /** Ein Tipp irgendwohin: auf dem Boden landen, auf dem Haus beim nächsten Raum darunter */
  tipp(strahl: THREE.Ray, boden: (von: THREE.Vector3, hin: THREE.Vector3, weit: number) => P3 | null) {
    if (this.landet) return; let o = boden(strahl.origin, strahl.direction, 500); const p = o ? this.v.set(...o) : strahl.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), this.v); if (!p) return;
    if (imHaus(p.x, 1, p.z)) { const s = this.naechster(p, true); if (s) this.fliege(s.b.reise, s.b.blick, s.b.innen); return; }
    // Auf ein Dach, einen Baum oder ins Gebüsch getippt: am nächsten freien Fleck daneben landen, ein Tipp geht nie ins Leere
    const { x, z } = p, ab = new THREE.Vector3(0, -1, 0);
    for (let r = 1; (!o || o[1] > 2.5) && r < 16; r += 1.5) for (let k = 0; k < 8 && (!o || o[1] > 2.5); k++) { const qx = x + Math.cos(k * 0.785) * r, qz = z + Math.sin(k * 0.785) * r; if (!imHaus(qx, 1, qz)) o = boden(new THREE.Vector3(qx, 60, qz), ab, 90); }
    if (o && o[1] <= 2.5 && Math.abs(o[0]) < 210 && this.schilder.some((s) => s.b.id === 'vorplatz' && s.frei)) this.fliege(o, this.gier, false);
  }
  private naechster(p: THREE.Vector3, haus: boolean) { let b: Schild | null = null, n = 30; for (const s of this.schilder) { if (!s.frei || (haus && !s.b.innen && s.b.id !== 'dach')) continue; const d = Math.hypot(s.p.x - p.x, s.p.z - p.z) * (s.an ? 0.7 : 1); if (d < n) { n = d; b = s; } } return b; }
  private klemme(p: THREE.Vector3) { p.x = Math.max(-KX, Math.min(KX, p.x)); p.z = Math.max(KZ0, Math.min(KZ1, p.z)); }

  /** Nimmt der Figur die Eingabe weg und verschiebt damit den Ausschnitt */
  update(dt: number, e: Eingabe, figur: THREE.Vector3, ruhig: boolean) {
    const g = this.gier, je = (2 * this.d * Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2))) / innerHeight, px = e.blickX / e.proPunkt, py = e.blickY / e.proPunkt;
    if (!this.landet) {
      const schieb = (r: number, v: number) => { this.mSoll.x += Math.cos(g) * r - Math.sin(g) * v; this.mSoll.z += -Math.sin(g) * r - Math.cos(g) * v; };
      if (e.rechts) { this.gSoll -= e.blickX; this.nSoll = THREE.MathUtils.clamp(this.nSoll + e.blickY, 0.42, 1.45); } else if (px || py) { schieb(-px * je, (py * je) / Math.sin(this.neigung)); this.klemme(this.mSoll); this.mitte.copy(this.mSoll); }
      this.gSoll += e.drehung; if (e.vor || e.seite) { const v = this.d * 0.75 * dt; schieb(e.seite * v, e.vor * v); this.klemme(this.mSoll); }
      this.dSoll = Math.min(FERN, this.dSoll * Math.exp(e.zoom * 0.17));
      if (this.dSoll < NAH) { const n = this.naechster(this.mSoll, false), o = this.schilder[0]?.frei && !imHaus(this.mSoll.x, 1, this.mSoll.z); this.dSoll = NAH; if (e.zoom < 0) { this.einwaerts -= e.zoom; if (this.einwaerts > 0.5) { this.einwaerts = 0; if (o && this.beiBoden) { const b = this.beiBoden(this.mSoll); if (b) { this.fliege(b, this.gier, false); return this.leer(e); } } if (n) this.fliege(n.b.reise, n.b.blick, n.b.innen); else this.ende(); } } } else this.einwaerts = 0;
    }
    this.leer(e);
    const k = ruhig ? 1 : 1 - Math.exp(-dt * 7), kd = ruhig ? 1 : 1 - Math.exp(-dt * (this.landet ? 8 : 5)); this.mitte.lerp(this.mSoll, k); this.gier += (this.gSoll - this.gier) * k; this.neigung += (this.nSoll - this.neigung) * k; this.d *= Math.pow(this.dSoll / this.d, kd);
    const c = Math.cos(this.neigung); this.ort.set(this.mitte.x + Math.sin(this.gier) * c * this.d, 1 + Math.sin(this.neigung) * this.d, this.mitte.z + Math.cos(this.gier) * c * this.d); this.blick.copy(this.mitte).setY(1); this.figur.copy(figur);
  }
  private einwaerts = 0; private figur = new THREE.Vector3();
  /** Fester Boden unter dieser Stelle, falls man dort stehen kann */
  beiBoden: ((p: THREE.Vector3) => P3 | null) | null = null;
  private leer(e: Eingabe) { e.vor = e.seite = e.blickX = e.blickY = e.zoom = 0; e.springen = e.sprungHalten = e.halten = e.haltenOhneMaus = e.ballHalten = e.laufen = false; }

  /** Nach dem Stellen der Kamera: die Namen an ihre Orte setzen. Überlappen sich zwei, bleibt der wichtigere */
  beschrifte() {
    const B = innerWidth, H = innerHeight, neu = this.uhr++ % 8 === 0, belegt: [number, number, number, number][] = neu ? [[B / 2 - 110, H - 90, B / 2 + 110, H], [B - 210, 0, B, 76]] : [];
    const wo = (p: THREE.Vector3): [number, number] | null => { this.v.copy(p).applyMatrix4(this.kamera.matrixWorldInverse); if (this.v.z > -1) return null; this.v.applyMatrix4(this.kamera.projectionMatrix); return [((this.v.x + 1) / 2) * B, ((1 - this.v.y) / 2) * H]; };
    const setze = (e: HTMLElement, x: number, y: number) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; };
    const d = wo(this.v.copy(this.figur).setY(imHaus(this.figur.x, this.figur.y, this.figur.z) ? 13.5 : this.figur.y + 2).clone()); if (d) { setze(this.du, d[0], d[1]); if (neu) belegt.push([d[0] - 26, d[1] - 40, d[0] + 26, d[1] + 4]); } this.du.style.visibility = d ? '' : 'hidden';
    for (const s of this.schilder) {
      const w = wo(s.p); if (neu) { const r: [number, number, number, number] | null = w && [w[0] - s.breit / 2 - 5, w[1] - s.hoch - 10, w[0] + s.breit / 2 + 5, w[1] + 3], gut = !!r && r[0] > 4 && r[2] < B - 4 && r[1] > 4 && r[3] < H - 4 && !belegt.some((b) => b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]); if (gut) belegt.push(r!); if (gut !== s.an) { s.an = gut; s.e.classList.toggle('an', gut); } }
      if (w) setze(s.e, w[0], w[1]);
    }
  }
}
