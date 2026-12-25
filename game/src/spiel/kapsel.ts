// Was in der Zeitkapsel liegt: einfache Modelle, die beim Auspacken einzeln über der Öffnung gezeigt werden.
// Alle Dinge sind erfunden und ganz aus Code gezeichnet.

import * as THREE from 'three';
import { klavier } from '../kern/ton';
import { SCHRIFT } from '../welt/bauer';

export type Ding = 'buch' | 'roehrchen' | 'heft' | 'noten' | 'zeitung' | 'kerne' | 'seil' | 'zeugnis' | 'seite' | 'brief' | 'zettel' | 'kuvert';

/** Wolfgangs acht Takte: Note und Länge in Achteln (Dreivierteltakt). */
const TAKTE: [string, number][] = [
  ['D4', 2], ['F#4', 2], ['A4', 2], ['B4', 4], ['A4', 2], ['G4', 2], ['F#4', 2], ['E4', 2], ['F#4', 6],
  ['D4', 2], ['F#4', 2], ['A4', 2], ['D5', 3], ['C#5', 1], ['B4', 2], ['A4', 2], ['E4', 2], ['F#4', 2], ['D4', 6],
];
export function spieleTakte() {
  let t = 0.5;
  for (const [note, achtel] of TAKTE) { klavier(note, t, achtel * 0.19 + 0.45); t += achtel * 0.19; }
}

type Maler = (g: CanvasRenderingContext2D, b: number, h: number) => void;
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const matt = (farbe: number) => new THREE.MeshLambertMaterial({ color: farbe });

function bild(b: number, h: number, male: Maler): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / b);
  male(c.getContext('2d')!, c.width, c.height);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: tex });
}
/** Flaches Ding mit bemalter Vorderseite. Es schaut nach +z, also zur Kamera. */
function platte(b: number, h: number, dicke: number, rand: number, male: Maler): THREE.Mesh {
  const r = matt(rand);
  return new THREE.Mesh(new THREE.BoxGeometry(b, h, dicke), [r, r, r, r, bild(b, h, male), r]);
}
const papier = (g: CanvasRenderingContext2D, b: number, h: number, farbe = '#e6dabd') => {
  g.fillStyle = farbe; g.fillRect(0, 0, b, h);
  const v = g.createRadialGradient(b / 2, h / 2, b * 0.2, b / 2, h / 2, b * 0.85);
  v.addColorStop(0, 'rgba(120,80,30,0)'); v.addColorStop(1, 'rgba(120,80,30,.28)'); g.fillStyle = v; g.fillRect(0, 0, b, h);
};
/** Handschrift aus Wellenlinien, wenn der genaue Text nicht lesbar sein muss */
const krakel = (g: CanvasRenderingContext2D, x: number, y: number, breite: number) => {
  g.beginPath(); g.moveTo(x, y);
  for (let k = 0; k < breite; k += 7) g.lineTo(x + k, y + Math.sin(k * 0.9 + y) * 5 * Math.sin(k * 0.13 + x) - (k % 49 < 7 ? 9 : 0));
  g.stroke();
};
const blatt = (zeilen: number, unten = '') => platte(0.2, 0.27, 0.003, 0xe6dabd, (g, b, h) => {
  papier(g, b, h); g.strokeStyle = '#2c3f66'; g.lineWidth = 3;
  for (let i = 0; i < zeilen; i++) krakel(g, 50, 90 + i * 54, i === zeilen - 1 ? b * 0.4 : b - 110);
  if (unten) { g.fillStyle = '#2c3f66'; g.font = `34px ${HAND}`; g.textAlign = 'right'; g.fillText(unten, b - 50, h - 48); }
});

const BAU: Record<Ding, () => THREE.Object3D> = {
  buch: () => {
    const o = new THREE.Group(), deckel = platte(0.19, 0.26, 0.004, 0x8a3b2c, (g, b, h) => {
      g.fillStyle = '#a34a35'; g.fillRect(0, 0, b, h); g.fillStyle = '#e8d9a8'; g.fillRect(36, 40, b - 72, 170);
      g.fillStyle = '#4a2418'; g.textAlign = 'center'; g.font = `700 46px ${SCHRIFT}`; g.fillText('Die Omama', b / 2, 110); g.fillText('im Apfelbaum', b / 2, 166);
      g.fillStyle = '#5b3a22'; g.fillRect(b / 2 - 16, h * 0.68, 32, h * 0.24); g.fillStyle = '#5f8a3e';
      for (const [x, y, r] of [[0, 0.52, 92], [-80, 0.6, 62], [80, 0.6, 62]]) { g.beginPath(); g.arc(b / 2 + x, h * y, r, 0, 7); g.fill(); }
      g.fillStyle = '#d6452f'; for (const [x, y] of [[-90, 0.58], [-30, 0.47], [30, 0.56], [84, 0.61], [48, 0.44]]) { g.beginPath(); g.arc(b / 2 + x, h * y, 13, 0, 7); g.fill(); }
    });
    deckel.position.z = 0.017;
    const seiten = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.248, 0.03), matt(0xe2d5b4)), hinten = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.26, 0.004), matt(0x8a3b2c)), ruecken = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.26, 0.038), matt(0x7c3325));
    hinten.position.z = -0.017; ruecken.position.x = -0.094; o.add(deckel, seiten, hinten, ruecken);
    return o;
  },
  roehrchen: () => {
    const o = new THREE.Group();
    const glas = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.2, 24, 1, true), new THREE.MeshPhongMaterial({ color: 0xd6e8ec, transparent: true, opacity: 0.38, shininess: 120, side: THREE.DoubleSide, depthWrite: false }));
    const boden = new THREE.Mesh(new THREE.SphereGeometry(0.026, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glas.material); boden.position.y = -0.1;
    const erde = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.075, 20), matt(0x5a4029)); erde.position.y = -0.062;
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.03, 20), matt(0x9a7a4e)); sand.position.y = -0.01;
    const kork = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.024, 0.036, 18), matt(0xb98a58)); kork.position.y = 0.108;
    const schild = new THREE.Mesh(new THREE.CylinderGeometry(0.0268, 0.0268, 0.036, 20, 1, true, -0.75, 1.5), new THREE.MeshLambertMaterial({ color: 0xe6dabd, side: THREE.DoubleSide })); schild.position.y = 0.045;
    o.add(erde, sand, kork, schild, boden, glas); o.scale.setScalar(1.25); o.rotation.z = 0.16;
    return o;
  },
  heft: () => {
    // Aufgeschlagen, rechts Seite 12 mit dem Fehler
    const o = new THREE.Group();
    const seite = (inhalt: Maler | null) => platte(0.17, 0.22, 0.006, 0x3f6f9f, (g, b, h) => {
      g.fillStyle = '#cfc4a4'; g.fillRect(0, 0, b, h); g.strokeStyle = 'rgba(90,130,170,.38)'; g.lineWidth = 1.5;
      for (let i = 0; i < b; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
      for (let i = 0; i < h; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(b, i); g.stroke(); }
      inhalt?.(g, b, h);
    });
    const zeilen = (reihen: string[], nr: string): Maler => (g, b, h) => {
      g.fillStyle = '#0d1c40'; g.font = `700 58px ${HAND}`; reihen.forEach((r, i) => g.fillText(r, 62, 110 + i * 96));
      g.strokeStyle = '#a81408'; g.lineWidth = 12; g.lineCap = 'round';
      reihen.forEach((_, i) => { const y = 92 + i * 96; g.beginPath(); g.moveTo(b - 108, y); g.lineTo(b - 90, y + 20); g.lineTo(b - 48, y - 34); g.stroke(); });
      g.fillStyle = '#6a6250'; g.font = `600 30px ${SCHRIFT}`; g.fillText(nr, b - 74, h - 24);
    };
    const links = seite(zeilen(['4 · 6 = 24', '9 · 3 = 27', '8 · 8 = 64', '5 · 7 = 35'], '11')), rechts = seite(zeilen(['6 · 7 = 42', '7 · 8 = 54', '9 · 9 = 81', '3 · 8 = 24'], '12'));
    links.position.x = -0.083; links.rotation.y = 0.22; rechts.position.x = 0.083; rechts.rotation.y = -0.22; o.add(links, rechts);
    return o;
  },
  noten: () => platte(0.27, 0.2, 0.003, 0xe6dabd, (g, b, h) => {
    papier(g, b, h); g.strokeStyle = '#3a3226'; g.fillStyle = '#25406e'; g.lineWidth = 2;
    const stufe: Record<string, number> = { D4: 0, E4: 1, 'F#4': 2, G4: 3, A4: 4, B4: 5, 'C#5': 6, D5: 7 };
    g.font = `34px ${HAND}`; g.fillText('Wolfgang P., 1A', 40, 52);
    for (let r = 0; r < 2; r++) {
      const y0 = 120 + r * 140;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(30, y0 + i * 15); g.lineTo(b - 30, y0 + i * 15); g.stroke(); }
      for (let t = 0; t <= 4; t++) { const x = 52 + (t * (b - 82)) / 4; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + 60); g.stroke(); }
      let achtel = 0;
      for (const [note, l] of TAKTE) {
        if (achtel >= (r + 1) * 24) break;
        achtel += l; if (achtel <= r * 24) continue;
        const pos = achtel - l - r * 24, x = 66 + (pos * (b - 82)) / 24 + 8, y = y0 + 67 - stufe[note] * 7.5;
        g.beginPath(); g.ellipse(x, y, 10, 7, -0.35, 0, 7); if (l === 6 || l === 4) { g.lineWidth = 3.5; g.stroke(); g.lineWidth = 2; } else g.fill();
        g.fillRect(x + 8, y - 46, 2.5, 46);
      }
    }
  }),
  zeitung: () => {
    const o = new THREE.Group(), vorn = platte(0.27, 0.19, 0.006, 0xc9bd9c, (g, b, h) => {
      papier(g, b, h, '#d8ccab'); g.fillStyle = '#2b2620'; g.textAlign = 'center'; g.font = '700 58px Georgia, serif'; g.fillText('Mittagsblatt', b / 2, 66); g.fillRect(24, 82, b - 48, 3);
      g.font = '20px Georgia, serif'; g.fillText('Wien, Juni 1973', b / 2, 106); g.font = '700 34px Georgia, serif'; g.fillText('Am Nachmittag Gewitter', b / 2, 152);
      g.fillStyle = 'rgba(43,38,32,.55)'; for (let s = 0; s < 4; s++) for (let i = 0; i < 12; i++) if (!(s > 1 && i < 6)) g.fillRect(28 + s * 117, 178 + i * 14, i % 5 === 4 ? 70 : 104, 5);
      g.fillStyle = 'rgba(43,38,32,.4)'; g.fillRect(262, 176, 221, 78);
    });
    for (let i = 1; i < 4; i++) { const lage = new THREE.Mesh(new THREE.BoxGeometry(0.266 - i * 0.003, 0.186, 0.004), matt(i % 2 ? 0xcfc3a2 : 0xbdb08e)); lage.position.set(0.002, 0.001 * i, -0.0055 * i); o.add(lage); }
    o.add(vorn); return o;
  },
  kerne: () => {
    const o = new THREE.Group(), kuvert = platte(0.21, 0.13, 0.004, 0xdccfae, (g, b, h) => {
      papier(g, b, h); g.strokeStyle = 'rgba(90,70,40,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(b / 2, h * 0.42); g.lineTo(b, 0); g.stroke();
      g.fillStyle = '#0d1c40'; g.font = `700 38px ${HAND}`; g.textAlign = 'center'; g.fillText('Sonnenblumen', b / 2, h * 0.68); g.fillText('14 Stück, Karl', b / 2, h * 0.86);
    });
    kuvert.position.y = 0.035; o.add(kuvert);
    const kern = new THREE.SphereGeometry(0.0105, 10, 8).scale(0.6, 1.15, 0.38), hell = new THREE.SphereGeometry(0.0106, 6, 8).scale(0.16, 1.12, 0.42), schwarz = matt(0x26221e), streif = matt(0xcfc7b4);
    for (let i = 0; i < 14; i++) {
      const k = new THREE.Group(); k.add(new THREE.Mesh(kern, schwarz)); for (const s of [-0.0028, 0.0028]) { const st = new THREE.Mesh(hell, streif); st.position.x = s; k.add(st); }
      k.position.set((i % 7 - 3) * 0.027 + (i > 6 ? 0.012 : 0), i > 6 ? -0.085 : -0.055, 0.004 + (i % 3) * 0.003); k.rotation.z = i * 1.9; o.add(k);
    }
    return o;
  },
  seil: () => {
    const o = new THREE.Group(), seil = matt(0xc9b27c), holz = matt(0xa8432f);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.078 - (i % 2) * 0.009, 0.0065, 8, 40), seil); r.position.set((i - 1.5) * 0.006, -0.012 + (i % 3) * 0.006, (i - 1.5) * 0.011); r.scale.y = 1.12; o.add(r); }
    for (const s of [-1, 1]) {
      const griff = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0155, 0.12, 14), holz); griff.position.set(s * 0.12, 0.02, 0.012); griff.rotation.z = s * -0.2; o.add(griff);
      const ende = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0065, 8, 16, Math.PI), seil); ende.position.set(s * 0.1, 0.085, 0.012); o.add(ende);
      if (s > 0) for (const y of [-0.005, 0.012]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0158, 0.0162, 0.014, 14), matt(0xe2d8bf)); band.position.set(0.12 + y * 0.2, 0.02 + y, 0.012); band.rotation.z = -0.2; o.add(band); }
    }
    return o;
  },
  zeugnis: () => platte(0.2, 0.27, 0.003, 0xe6dabd, (g, b, h) => {
    papier(g, b, h, '#d3c6a0'); g.strokeStyle = '#3d3626'; g.lineWidth = 3; g.strokeRect(22, 22, b - 44, h - 44);
    g.fillStyle = '#2b2620'; g.textAlign = 'center'; g.font = '700 48px Georgia, serif'; g.fillText('Jahreszeugnis', b / 2, 96); g.font = '26px Georgia, serif'; g.fillText('1972/73, Klasse 1A', b / 2, 136);
    g.fillStyle = '#0d1c40'; g.font = `700 42px ${HAND}`; g.fillText('Gerti B.', b / 2, 196);
    [['Deutsch', 'Gut'], ['Mathematik', 'Befriedigend'], ['Musik', 'Gut'], ['Turnen', 'Sehr gut'], ['Geographie', 'Genügend']].forEach(([f, n], i) => {
      const y = 280 + i * 66; g.textAlign = 'left'; g.fillStyle = '#1a1610'; g.font = '700 32px Georgia, serif'; g.fillText(f, 50, y); g.fillStyle = '#0d1c40'; g.font = `700 32px ${HAND}`; g.fillText(n, 256, y); g.fillStyle = 'rgba(43,38,32,.4)'; g.fillRect(50, y + 14, b - 100, 2);
    });
  }),
  seite: () => blatt(9, 'Gerti B.'),
  brief: () => { const o = new THREE.Group(), unten = blatt(5, 'die 1A'), oben = blatt(4); oben.rotation.z = 0.06; unten.rotation.z = -0.05; unten.position.z = 0.004; o.add(oben, unten); return o; },
  zettel: () => platte(0.17, 0.11, 0.002, 0xf0e9d6, (g, b, h) => { papier(g, b, h, '#f0e9d6'); g.strokeStyle = '#1d3a5a'; g.lineWidth = 4; for (let i = 0; i < 3; i++) krakel(g, 46, 92 + i * 74, i === 2 ? b * 0.45 : b - 100); }),
  kuvert: () => platte(0.2, 0.13, 0.012, 0xcdb98c, (g, b, h) => { papier(g, b, h, '#d9c79c'); g.strokeStyle = 'rgba(90,70,40,.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(b / 2, h * 0.55); g.lineTo(b, 0); g.stroke(); g.fillStyle = '#a34a35'; g.beginPath(); g.arc(b / 2, h * 0.53, 26, 0, 7); g.fill(); }),
};

export const baueDing = (d: Ding): THREE.Object3D => BAU[d]();

/** Zeigt immer höchstens ein Ding: Es steigt aus der Öffnung, das vorige verschwindet wieder darin. */
export class Kapselinhalt {
  readonly gruppe = new THREE.Group();
  private gebaut = new Map<Ding, THREE.Object3D>();
  private hoehe = new Map<Ding, number>();
  aktuell: Ding | null = null;
  /** Dunkles Tuch über der Öffnung, solange ein Ding gezeigt wird: Darauf liegen die Sachen, statt zu schweben */
  private tuch: THREE.Mesh;
  constructor() {
    this.gruppe.name = 'kapselinhalt';
    const g = new THREE.CircleGeometry(0.312, 48, 0).rotateX(-Math.PI / 2), form = new THREE.RingGeometry(0.001, 0.312, 48, 10).rotateX(-Math.PI / 2), p = form.attributes.position; g.dispose();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), w = Math.atan2(z, x); p.setY(i, Math.sin(w * 5 + r * 9) * 0.012 * (r / 0.3) + Math.sin(w * 11 + 2) * 0.006 * (r / 0.3) - 0.03 * Math.cos(r * 5)); }
    form.computeVertexNormals();
    this.tuch = new THREE.Mesh(form, new THREE.MeshLambertMaterial({ color: 0x2b2a2c })); this.tuch.position.y = 1.44; this.tuch.visible = false; this.tuch.receiveShadow = true;
    this.gruppe.add(this.tuch);
  }
  zeige(d: Ding | null) {
    this.aktuell = d;
    if (d && !this.gebaut.has(d)) {
      const halter = new THREE.Group(); halter.add(BAU[d]()); halter.visible = false;
      this.gebaut.set(d, halter); this.hoehe.set(d, 0); this.gruppe.add(halter);
    }
  }
  update(dt: number, ruhig: boolean) {
    let sicht = 0;
    for (const [d, o] of this.gebaut) {
      const da = d === this.aktuell, alt = this.hoehe.get(d)!;
      const h = ruhig ? +da : THREE.MathUtils.clamp(alt + (da ? dt / 0.9 : -dt / 0.3), 0, 1), k = h * h * (3 - 2 * h);
      this.hoehe.set(d, h); o.visible = h > 0.01; sicht = Math.max(sicht, k);
      if (!o.visible) continue;
      // Es wird aus der Öffnung gehoben und angelehnt, in seiner wirklichen Größe
      o.position.set(0, 1.28 + k * 0.25, 0.02 + k * 0.03);
      o.scale.setScalar(0.7 + 0.3 * k);
      o.rotation.set(-0.5 + 0.12 * (1 - k), 0.06, 0);
    }
    this.tuch.visible = sicht > 0.02;
  }
}
