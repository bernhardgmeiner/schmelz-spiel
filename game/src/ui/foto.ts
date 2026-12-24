// Fotomodus: Kamera um die Figur drehen, Filter wählen, Bild speichern.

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
    this.winkel = this.spieler.figur.gruppe.rotation.y + Math.PI + 0.35;
    this.hoehe = 0.12; this.abstand = 3.2;
    this.leiste();
  }

  private leiste() {
    const box = document.getElementById('foto')!;
    box.hidden = false;
    const f = knopf(`${t().filter}: ${l(FILTER[this.filter][0])}`, '', () => { this.filter = (this.filter + 1) % FILTER.length; this.leiste(); });
    const w = knopf(t().winken, this.winkt ? 'an' : '', () => { this.winkt = !this.winkt; this.leiste(); });
    w.setAttribute('aria-pressed', String(this.winkt));
    box.replaceChildren(el('p', '', t().fotoHilfe), el('div', 'foto-leiste', f, w, knopf(t().ausloesen, 'haupt', () => this.ausloesen(), 'foto'), knopf(t().fertig, '', () => this.ende())));
    this.renderer.domElement.style.filter = FILTER[this.filter][1];
  }

  update(_dt: number, zeit: number) {
    const e = this.eingabe;
    this.winkel -= e.blickX + e.seite * 0.02;
    this.hoehe = THREE.MathUtils.clamp(this.hoehe + e.blickY + e.vor * -0.012, -0.25, 1.2);
    this.abstand = THREE.MathUtils.clamp(this.abstand + e.zoom, 1.4, 12);
    const g = this.spieler.figur.gruppe;
    g.visible = true;
    const m = g.position.clone().add(new THREE.Vector3(0, 1.25, 0));
    // Kamera steht auf der Seite, in die die Figur schaut (winkel = Blickrichtung + 180 Grad)
    this.kamera.position.set(m.x + Math.sin(this.winkel) * Math.cos(this.hoehe) * this.abstand, Math.max(g.position.y + 0.15, m.y + Math.sin(this.hoehe) * this.abstand), m.z + Math.cos(this.winkel) * Math.cos(this.hoehe) * this.abstand);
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
    g.fillText('Schmelz', r * 5, c.height - r * 3);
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
