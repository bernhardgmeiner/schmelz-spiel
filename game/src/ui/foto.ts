// Fotomodus: Kamera um die Figur drehen, Filter wählen, Bild speichern.

import { NAME } from '../name';
import * as THREE from 'three';
import type { Eingabe } from '../eingabe';
import type { Spieler } from '../spieler';
import { l, t, type Lang } from '../i18n';
import { klang } from '../kern/ton';
import { bewege, winke } from '../welt/figur2';
import { el, knopf, meldung } from './dom';

const FILTER: [Record<Lang, string>, string][] = [
  [{ de: 'Normal', en: 'Normal' }, 'none'],
  [{ de: 'Sommer', en: 'Summer' }, 'saturate(1.35) sepia(.18) brightness(1.05)'],
  [{ de: '1973', en: '1973' }, 'sepia(.55) contrast(.92) brightness(1.08) saturate(1.2)'],
  [{ de: 'Zeitung', en: 'Newspaper' }, 'grayscale(1) contrast(1.25)'],
];

export class Fotomodus {
  an = false;
  private winkel = 0;
  private hoehe = 0.12;
  private abstand = 3.2;
  private filter = 0;
  private winkt = true;
  constructor(private renderer: THREE.WebGLRenderer, private szene: THREE.Scene, private kamera: THREE.PerspectiveCamera, private spieler: Spieler, private eingabe: Eingabe, private beiEnde: () => void) {}

  starte() {
    this.an = true;
    this.spieler.steuerbar = false; this.spieler.kameraFrei = true;
    this.hoehe = 0.12; this.abstand = 3.2;
    // Die Kamera steht vor der Figur. Ist dort eine Wand, dreht sie in Achtelschritten weiter, bis Platz ist
    const vorn = this.spieler.figur.gruppe.rotation.y + Math.PI + 0.35; let bester = 0;
    this.winkel = vorn;
    for (const d of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const frei = this.frei(vorn + (d * Math.PI) / 4);
      if (frei > bester + 0.01) { bester = frei; this.winkel = vorn + (d * Math.PI) / 4; }
      if (frei >= 1.5) break;
    }
    this.nah = Math.min(this.abstand, bester);
    this.leiste();
  }

  private leiste() {
    const box = document.getElementById('foto')!;
    box.hidden = false;
    const f = knopf(`${t().filter}: ${l(FILTER[this.filter][0])}`, '', () => { this.filter = (this.filter + 1) % FILTER.length; this.leiste(); });
    const w = knopf(t().winken, this.winkt ? 'an' : '', () => { this.winkt = !this.winkt; this.leiste(); });
    w.setAttribute('aria-pressed', String(this.winkt));
    box.replaceChildren(el('p', '', this.eingabe.touch ? t().fotoHilfeTouch : t().fotoHilfe), el('div', 'foto-leiste', f, w, knopf(t().ausloesen, 'haupt', () => this.ausloesen(), 'foto'), knopf(t().fertig, '', () => this.ende())));
    this.renderer.domElement.style.filter = FILTER[this.filter][1];
  }

  private nah = 3.2;
  private mitte() { return this.spieler.figur.gruppe.position.clone().add(new THREE.Vector3(0, 1.25, 0)); }
  private blick(winkel: number) { return new THREE.Vector3(Math.sin(winkel) * Math.cos(this.hoehe), Math.sin(this.hoehe), Math.cos(winkel) * Math.cos(this.hoehe)); }
  /** Freier Weg vom Körper zur Kamera: Wände und Decken halten sie auf */
  private frei(winkel: number) { return this.spieler.freiBis(this.mitte(), this.blick(winkel), this.abstand); }

  update(dt: number, zeit: number) {
    const e = this.eingabe;
    this.winkel -= e.blickX + e.seite * 1.2 * dt;
    this.hoehe = THREE.MathUtils.clamp(this.hoehe + e.blickY + e.vor * -0.72 * dt, -0.25, 1.2);
    this.abstand = THREE.MathUtils.clamp(this.abstand + e.zoom, 1.4, 12);
    const g = this.spieler.figur.gruppe;
    g.visible = true;
    const m = this.mitte(), r = this.blick(this.winkel), frei = Math.max(0.6, this.frei(this.winkel));
    this.nah = frei < this.nah ? frei : this.nah + (frei - this.nah) * Math.min(1, dt * 6);
    // Kamera steht auf der Seite, in die die Figur schaut (winkel = Blickrichtung + 180 Grad)
    this.kamera.position.set(m.x + r.x * this.nah, Math.max(g.position.y + 0.15, m.y + r.y * this.nah), m.z + r.z * this.nah);
    this.kamera.lookAt(m);
    // Im Fotomodus steht das Spiel: die Figur hier weiterbewegen, sonst friert sie ein und winkt nicht
    const f = this.spieler.figur;
    bewege(f, 0, 0, zeit);
    if (this.winkt) { winke(f, 0.3); if (!f.neu) { f.arme[1].rotation.set(0.25, 0, 2.35); f.ellbogen[1].rotation.set(0.2, 0, 0.55 + Math.sin(zeit * 7) * 0.38); } }
  }

  ausloesen() {
    klang.foto();
    // Zeichnen und Auslesen müssen im selben Bild passieren
    this.renderer.render(this.szene, this.kamera);
    const q = this.renderer.domElement, c = document.createElement('canvas');
    c.width = q.width; c.height = q.height;
    const g = c.getContext('2d')!;
    if ('filter' in g) g.filter = FILTER[this.filter][1];
    g.drawImage(q, 0, 0);
    if ('filter' in g) g.filter = 'none';
    const r = Math.round(c.width / 90);
    g.fillStyle = '#ffa62b'; g.save(); g.translate(r * 3, c.height - r * 3); g.rotate(Math.PI / 4); g.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); g.restore();
    g.fillStyle = '#fff'; g.font = `700 ${r * 2}px "Bricolage Grotesque Variable", sans-serif`; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = r;
    g.fillText(NAME, r * 5, c.height - r * 3);
    const blitz = document.getElementById('foto')!;
    blitz.classList.remove('blitz'); void blitz.offsetWidth; blitz.classList.add('blitz');
    c.toBlob((b) => {
      if (!b) return;
      const a = el('a');
      a.href = URL.createObjectURL(b); a.download = `schmelz-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      meldung(t().speichernBild, '', 'foto');
    }, 'image/png');
  }

  ende() {
    this.an = false;
    this.spieler.steuerbar = true; this.spieler.kameraFrei = false;
    this.renderer.domElement.style.filter = '';
    document.getElementById('foto')!.hidden = true;
    this.beiEnde();
  }
}
