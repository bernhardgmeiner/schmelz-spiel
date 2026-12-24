// Fünf Minispiele: Freiwurf, Uni-Runde, Krähenflug (in der Welt),
// Klavier-Echo und Blitzquiz (als Fenster).

import * as THREE from 'three';
import type { Eingabe } from '../eingabe';
import type { Spieler } from '../spieler';
import { l, sprache, t } from '../i18n';
import { bestwert, stand } from '../kern/stand';
import { klang, klavier, tonStart } from '../kern/ton';
import { el, knopf, oeffneFenster } from '../ui/dom';
import { BODEN, FREIWURF_Z, STADION } from '../welt/masse';
import { KORB } from '../welt/turnsaal';
import { kraehe } from '../welt/leben';
import { bahnPunkt } from '../welt/umgebung';
import { QUIZ } from './quizfragen';
import { PUNKTE, type P3, type Zweisprachig } from './orte';

export const SPIELNAMEN: Record<string, Zweisprachig> = {
  freiwurf: { de: 'Freiwürfe', en: 'Free throws' },
  lauf: { de: 'Uni-Runde', en: 'Campus lap' },
  flug: { de: 'Krähenflug', en: 'Crow flight' },
  klavier: { de: 'Klavier-Echo', en: 'Piano echo' },
  quiz: { de: 'Blitzquiz', en: 'Lightning quiz' },
};
const ANLEITUNG: Record<string, { pc: Zweisprachig; touch: Zweisprachig }> = {
  freiwurf: {
    pc: { de: 'Zehn Würfe. Halte E, die Leertaste oder die Maustaste, bis der Balken im grünen Feld ist, dann lass los. Treffer in Serie zählen mehr.', en: 'Ten shots. Hold E, space or the mouse button until the bar is in the green zone, then let go. Baskets in a row score more.' },
    touch: { de: 'Zehn Würfe. Halte den Aktionsknopf, bis der Balken im grünen Feld ist, dann lass los. Treffer in Serie zählen mehr.', en: 'Ten shots. Hold the action button until the bar is in the green zone, then let go. Baskets in a row score more.' },
  },
  lauf: {
    pc: { de: 'Eine Runde durch alle Tore. Halte E oder die Leertaste für einen Sprint. Die Ausdauer erholt sich, wenn du loslässt.', en: 'One lap through all the gates. Hold E or space to sprint. Your stamina recovers when you let go.' },
    touch: { de: 'Eine Runde durch alle Tore. Halte den Aktionsknopf für einen Sprint. Die Ausdauer erholt sich, wenn du loslässt.', en: 'One lap through all the gates. Hold the action button to sprint. Your stamina recovers when you let go.' },
  },
  flug: {
    pc: { de: 'Flieg durch alle Ringe. A und D lenken, W steigt, S sinkt. Halte E für schnelle Flügelschläge. Jeder verpasste Ring kostet drei Sekunden.', en: 'Fly through all the rings. A and D steer, W climbs, S dives. Hold E to flap faster. Every missed ring costs three seconds.' },
    touch: { de: 'Flieg durch alle Ringe. Der linke Daumen lenkt, nach oben steigt die Krähe. Halte den Aktionsknopf für Tempo. Jeder verpasste Ring kostet drei Sekunden.', en: 'Fly through all the rings. Steer with your left thumb, push up to climb. Hold the action button for speed. Every missed ring costs three seconds.' },
  },
  klavier: {
    pc: { de: 'Hör zu und spiel die Töne nach. Jede Runde kommt einer dazu. Die Zifferntasten 1 bis 8 funktionieren auch.', en: 'Listen and play the notes back. Each round adds one. The number keys 1 to 8 work too.' },
    touch: { de: 'Hör zu und spiel die Töne nach. Jede Runde kommt einer dazu.', en: 'Listen and play the notes back. Each round adds one.' },
  },
  quiz: {
    pc: { de: '60 Sekunden, so viele Behauptungen wie möglich. Falsche Antworten kosten zwei Sekunden. Pfeiltasten: links stimmt, rechts stimmt nicht.', en: '60 seconds, as many statements as you can. Wrong answers cost two seconds. Arrow keys: left is true, right is false.' },
    touch: { de: '60 Sekunden, so viele Behauptungen wie möglich. Falsche Antworten kosten zwei Sekunden.', en: '60 seconds, as many statements as you can. Wrong answers cost two seconds.' },
  },
};
const HOCH: Record<string, boolean> = { freiwurf: true, lauf: false, flug: false, klavier: true, quiz: true };
export function wertText(id: string, w: number): string {
  if (!HOCH[id]) return `${w.toFixed(1).replace('.', sprache() === 'de' ? ',' : '.')} s`;
  const einheit = { freiwurf: { de: 'Punkte', en: 'points' }, klavier: { de: 'Töne', en: 'notes' }, quiz: { de: 'Richtige', en: 'correct' } }[id]!;
  return `${w} ${l(einheit)}`;
}

export interface Umfeld {
  szene: THREE.Scene;
  kamera: THREE.PerspectiveCamera;
  spieler: Spieler;
  eingabe: Eingabe;
  /** nach jedem Spielende: Abzeichen prüfen, HUD auffrischen */
  nachher: () => void;
}

/** Ein Minispiel in der Welt. ende() räumt auf. */
interface Lauf { update: (dt: number, zeit: number) => number | null; ende: () => void }

const zahl = () => document.getElementById('mini-zahl')!, unten = () => document.getElementById('mini-unten')!;
const balken = () => document.getElementById('mini-balken')!;
function zeigeBalken(anteil: number | null, zone?: [number, number]) {
  const b = balken();
  b.hidden = anteil === null;
  if (anteil === null) return;
  b.style.setProperty('--wert', `${anteil * 100}%`);
  b.style.setProperty('--von', `${(zone?.[0] ?? 0) * 100}%`);
  b.style.setProperty('--bis', `${(zone?.[1] ?? 0) * 100}%`);
}

export class Minispiele {
  private lauf: Lauf | null = null;
  private id = '';
  constructor(private u: Umfeld) {
    document.getElementById('mini-ende')!.onclick = () => this.abbrechen();
  }
  get laeuft() { return this.lauf !== null; }

  /** Anleitung zeigen, danach starten. */
  oeffne(id: string) {
    const best = stand.best[id];
    const w = oeffneFenster({ titel: l(SPIELNAMEN[id]), klasse: 'schmal' });
    w.inhalt.append(el('p', '', l(ANLEITUNG[id][this.u.eingabe.touch ? 'touch' : 'pc'])));
    if (best !== undefined) w.inhalt.append(el('p', 'bestwert', `${t().bestwert}: ${wertText(id, best)}`));
    const los = knopf('Los!', 'haupt', () => { w.schliessen(); tonStart(); this.starte(id); });
    if (sprache() === 'en') los.lastElementChild!.textContent = 'Go!';
    w.fuss.append(knopf(t().zurueck, '', w.schliessen), los);
    setTimeout(() => los.focus(), 30);
  }

  starte(id: string) {
    this.id = id;
    if (id === 'klavier') { klavierEcho((n) => this.ergebnis(n)); return; }
    if (id === 'quiz') { blitzquiz((n) => this.ergebnis(n)); return; }
    this.u.eingabe.loslassen();
    document.body.classList.add('minispiel');
    document.getElementById('mini-titel')!.textContent = l(SPIELNAMEN[id]);
    zeigeBalken(null); unten().textContent = '';
    this.lauf = { freiwurf, lauf: stadion, flug }[id as 'freiwurf' | 'lauf' | 'flug'](this.u);
  }

  update(dt: number, zeit: number) {
    if (!this.lauf) return;
    const erg = this.lauf.update(dt, zeit);
    if (erg !== null) { this.raeume(); this.ergebnis(erg); }
  }

  abbrechen() { if (this.lauf) this.raeume(); }

  private raeume() {
    this.lauf?.ende();
    this.lauf = null;
    document.body.classList.remove('minispiel');
    this.u.spieler.steuerbar = true; this.u.spieler.kameraFrei = false; this.u.spieler.tempoFaktor = 1;
    this.u.spieler.figur.gruppe.visible = true;
  }

  private ergebnis(wert: number) {
    const id = this.id, rekord = wert > 0 && bestwert(id, wert, HOCH[id]);
    if (rekord) klang.siegel(); else klang.stufe();
    this.u.nachher();
    const w = oeffneFenster({ titel: rekord ? t().rekord : l(SPIELNAMEN[id]), unter: rekord ? l(SPIELNAMEN[id]) : undefined, klasse: rekord ? 'schmal feier' : 'schmal' });
    w.inhalt.append(el('p', 'ergebnis-zahl', wertText(id, wert)));
    if (stand.best[id] !== undefined) w.inhalt.append(el('p', 'bestwert', `${t().bestwert}: ${wertText(id, stand.best[id])}`));
    const nochmal = knopf(t().nochmal, '', () => { w.schliessen(); this.starte(id); }, 'neu');
    const fertig = knopf(t().fertig, 'haupt', w.schliessen);
    w.fuss.append(nochmal, fertig);
    setTimeout(() => fertig.focus(), 30);
  }
}

// ---------- Freiwurf ----------
const WINKEL = (58 * Math.PI) / 180, G = 9.81, ZIEL = 0.66, ZONE = 0.075;

function freiwurf({ szene, kamera, spieler, eingabe }: Umfeld): Lauf {
  spieler.versetze([0, BODEN, FREIWURF_Z], Math.PI);
  spieler.steuerbar = false; spieler.kameraFrei = true;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 12), new THREE.MeshPhongMaterial({ color: 0xe07a2c, shininess: 12 }));
  const hand = new THREE.Vector3(0.18, BODEN + 1.95, FREIWURF_Z + 0.3);
  szene.add(ball);
  const D = Math.hypot(KORB.x - hand.x, KORB.z - hand.z), H = KORB.y - hand.y;
  const ideal = Math.sqrt((G * D * D) / (2 * Math.cos(WINKEL) ** 2 * (D * Math.tan(WINKEL) - H)));
  const v = new THREE.Vector3();
  let wuerfe = 0, punkte = 0, serie = 0, kraft = 0, ladend = false, fliegt = false, treffer = false, beruehrt = false, pause = 0.4, flugzeit = 0;
  const text = () => { zahl().textContent = String(punkte); unten().textContent = l({ de: `Wurf ${Math.min(10, wuerfe + 1)} von 10${serie > 1 ? ` · Serie ${serie}` : ''}`, en: `Shot ${Math.min(10, wuerfe + 1)} of 10${serie > 1 ? ` · streak ${serie}` : ''}` }); };
  text();
  return {
    update(dt) {
      kamera.position.set(0.95, BODEN + 2.25, FREIWURF_Z - 2.6);
      kamera.lookAt(-0.1, BODEN + 2.35, KORB.z);
      const { arme: arm, ellbogen } = spieler.figur;
      arm[0].rotation.set(2.45, 0, 0.12); arm[1].rotation.set(2.55, 0, -0.05); ellbogen[0].rotation.set(0.5, 0, 0); ellbogen[1].rotation.set(0.35, 0, 0);
      pause = Math.max(0, pause - dt);
      if (!fliegt) {
        ball.position.copy(hand); ball.visible = true;
        if (wuerfe >= 10) return pause > 0 ? null : punkte;
        if (!ladend && eingabe.halten && pause <= 0) { ladend = true; kraft = 0; }
        if (ladend) {
          kraft += dt * 0.85;
          if (!eingabe.halten || kraft >= 1) {
            // Kraft im grünen Feld trifft; daneben wird der Wurf zu kurz oder zu weit
            const f = ideal * (1 + (Math.min(1, kraft) - ZIEL) * 0.32);
            v.set(((KORB.x - hand.x) / D) * Math.cos(WINKEL) * f, Math.sin(WINKEL) * f, ((KORB.z - hand.z) / D) * Math.cos(WINKEL) * f);
            fliegt = true; ladend = false; treffer = beruehrt = false; flugzeit = 0; klang.wurf();
          }
        }
        zeigeBalken(ladend ? Math.min(1, kraft) : 0, [ZIEL - ZONE, ZIEL + ZONE]);
        return null;
      }
      flugzeit += dt;
      const vorherY = ball.position.y;
      v.y -= G * dt;
      ball.position.addScaledVector(v, dt);
      ball.rotation.x -= dt * 7;
      if (!treffer && v.y < 0 && vorherY >= KORB.y && ball.position.y < KORB.y) {
        const d = Math.hypot(ball.position.x - KORB.x, ball.position.z - KORB.z);
        if (d < 0.25) {
          treffer = true; serie++; punkte += Math.min(3, serie); klang.korb();
          v.x *= 0.15; v.z *= 0.15; v.y *= 0.6;
        } else if (d < 0.46 && !beruehrt) { beruehrt = true; klang.ring(); v.y = 2.2; v.z = (ball.position.z - KORB.z) * 4; v.x = (Math.random() - 0.5) * 2; }
      }
      if (ball.position.z > KORB.z + 0.42 && ball.position.z < KORB.z + 0.7 && Math.abs(ball.position.x) < 0.95 && ball.position.y > KORB.y - 0.2 && ball.position.y < KORB.y + 1.1 && v.z > 0) { v.z *= -0.45; klang.ring(); }
      if (ball.position.y < BODEN + 0.12 && v.y < 0) { ball.position.y = BODEN + 0.12; v.y *= -0.55; v.x *= 0.7; v.z *= 0.7; }
      if (flugzeit > 2) { fliegt = false; wuerfe++; if (!treffer) serie = 0; pause = 0.25; text(); }
      else if (treffer) text();
      return null;
    },
    ende() { ball.removeFromParent(); ball.geometry.dispose(); (ball.material as THREE.Material).dispose(); },
  };
}

// ---------- Tore und Ringe ----------
function ring(r: number, pos: THREE.Vector3, richtung: THREE.Vector3): THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.06, 8, 30), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, toneMapped: false }));
  m.position.copy(pos); m.lookAt(pos.clone().add(richtung));
  return m;
}
function faerbe(ringe: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[], n: number, zeit: number) {
  ringe.forEach((r, i) => {
    r.visible = i >= n && i < n + 4;
    r.material.color.setHex(i === n ? 0xffa62b : 0xffffff);
    r.material.opacity = i === n ? 1 : 0.4;
    r.scale.setScalar(i === n && !stand.einst.ruhig ? 1 + Math.sin(zeit * 5) * 0.04 : 1);
  });
}
const entferne = (ms: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) => ms.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); });

// ---------- Uni-Runde ----------
function stadion({ szene, spieler, eingabe }: Umfeld): Lauf {
  const R = 36.6, umfang = 2 * STADION.gerade + 2 * Math.PI * R, TORE = 14, anfang = 4.5 / umfang;
  const punkt = (t0: number) => { const [x, z] = bahnPunkt(R, t0); return new THREE.Vector3(x, 0, z); };
  const tore = Array.from({ length: TORE }, (_, i) => {
    const s = anfang + (i + 1) / TORE, p = punkt(s), q = punkt(s + 0.004);
    return ring(2.6, p.clone().setY(1.1), q.sub(p));
  });
  szene.add(...tore);
  spieler.versetze(PUNKTE.lauf, 0);
  spieler.steuerbar = false;
  let start = 3.2, zeitlauf = 0, n = 0, ausdauer = 1, letzte = 4;
  return {
    update(dt, zeit) {
      faerbe(tore, n, zeit);
      if (start > 0) {
        start -= dt;
        const z = Math.ceil(start);
        if (z !== letzte && z > 0 && z < 4) { letzte = z; klang.tick(); }
        zahl().textContent = z > 0 ? String(z) : l({ de: 'Los!', en: 'Go!' });
        unten().textContent = l({ de: 'Auf die Plätze', en: 'On your marks' });
        zeigeBalken(1);
        if (start <= 0) { klang.start(); spieler.steuerbar = true; }
        return null;
      }
      zeitlauf += dt;
      const sprint = eingabe.halten && ausdauer > 0.02;
      ausdauer = THREE.MathUtils.clamp(ausdauer + (sprint ? -0.2 : 0.085) * dt, 0, 1);
      eingabe.laufen = true; eingabe.springen = false; // die Leertaste ist hier der Sprint
      spieler.tempoFaktor = sprint ? 1.62 : 1.18;
      const p = spieler.position, ziel = tore[n].position;
      if (Math.hypot(p.x - ziel.x, p.z - ziel.z) < 3.4) { n++; klang.tor(); if (n >= TORE) return Math.round(zeitlauf * 10) / 10; }
      zahl().textContent = wertText('lauf', zeitlauf);
      unten().textContent = l({ de: `Tor ${n + 1} von ${TORE}`, en: `Gate ${n + 1} of ${TORE}` });
      zeigeBalken(ausdauer);
      return null;
    },
    ende() { entferne(tore); },
  };
}

// ---------- Krähenflug ----------
export const FLUGRINGE: P3[] = [
  [6, 17, -4], [-4, 21, -30], [-22, 20, -58], [-34, 14, -95], [-20, 9, -140], [6, 8, -160], [30, 11, -135], [38, 15, -90], [34, 18, -48],
  [42, 17, -10], [48, 13, 30], [46, 14, 66], [30, 18, 98], [4, 20, 112], [-18, 22, 92], [-14, 21, 60], [-3, 18, 34],
];
function flug({ szene, kamera, spieler, eingabe }: Umfeld): Lauf {
  const { g, fl } = kraehe();
  g.scale.setScalar(1.7);
  const orte = FLUGRINGE.map((p) => new THREE.Vector3(...p));
  const ringe = orte.map((p, i) => ring(3.1, p, (orte[i + 1] ?? p.clone().multiplyScalar(2).sub(orte[i - 1])).clone().sub(orte[i - 1] ?? new THREE.Vector3(...PUNKTE.flug))));
  szene.add(g, ...ringe);
  spieler.steuerbar = false; spieler.kameraFrei = true;
  g.position.set(PUNKTE.flug[0], PUNKTE.flug[1] + 2.4, PUNKTE.flug[2]);
  let gier = 0, neig = 0.2, rolle = 0, n = 0, verpasst = 0, zeitlauf = 0, tempo = 11, schlag = 0;
  const vorn = new THREE.Vector3(), kam = g.position.clone().add(new THREE.Vector3(0, 1.4, 6));
  klang.kraehe();
  return {
    update(dt, zeit) {
      zeitlauf += dt;
      const s = eingabe.seite, h = eingabe.vor * (stand.einst.umkehrenY ? -1 : 1);
      gier -= s * dt * 1.55;
      neig = THREE.MathUtils.lerp(neig, h * 0.62, Math.min(1, dt * 3.2));
      rolle = THREE.MathUtils.lerp(rolle, -s * 0.75, Math.min(1, dt * 4));
      tempo = THREE.MathUtils.lerp(tempo, (eingabe.halten ? 19 : 13.5) - neig * 3, Math.min(1, dt * 1.8));
      vorn.set(-Math.sin(gier) * Math.cos(neig), Math.sin(neig), -Math.cos(gier) * Math.cos(neig));
      g.position.addScaledVector(vorn, tempo * dt);
      // nicht durch den Boden, nicht durch die Schule, nicht aus der Welt
      const ueberSchule = Math.abs(g.position.x) < 23 && g.position.z > -2 && g.position.z < 86;
      g.position.y = THREE.MathUtils.clamp(g.position.y, ueberSchule ? 13 : 2.2, 48);
      g.position.x = THREE.MathUtils.clamp(g.position.x, -130, 150); g.position.z = THREE.MathUtils.clamp(g.position.z, -225, 170);
      g.rotation.set(neig, gier, rolle, 'YXZ');
      schlag += dt * (eingabe.halten ? 17 : 8 + neig * 6);
      fl[0].rotation.z = -Math.sin(schlag) * 0.7; fl[1].rotation.z = Math.sin(schlag) * 0.7;
      const ziel = g.position.clone().addScaledVector(vorn, -6.2).add(new THREE.Vector3(0, 1.7, 0));
      kam.lerp(ziel, Math.min(1, dt * 5));
      kamera.position.copy(kam); kamera.lookAt(g.position.clone().addScaledVector(vorn, 4));
      faerbe(ringe, n, zeit);
      const r = ringe[n], d = g.position.clone().sub(r.position), achse = new THREE.Vector3(0, 0, 1).applyQuaternion(r.quaternion), tief = d.dot(achse);
      if (d.length() < 3.5) { n++; klang.tor(); }
      else if (tief > 7 && d.length() < 40) { n++; verpasst++; klang.falsch(); }
      if (n >= ringe.length) return Math.round((zeitlauf + verpasst * 3) * 10) / 10;
      zahl().textContent = wertText('flug', zeitlauf + verpasst * 3);
      unten().textContent = l({ de: `Ring ${n + 1} von ${ringe.length}${verpasst ? ` · ${verpasst} verpasst` : ''}`, en: `Ring ${n + 1} of ${ringe.length}${verpasst ? ` · ${verpasst} missed` : ''}` });
      return null;
    },
    ende() { entferne(ringe); g.removeFromParent(); },
  };
}

// ---------- Klavier-Echo ----------
const NOTEN = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
const NAMEN = { de: ['C', 'D', 'E', 'F', 'G', 'A', 'H', 'C'], en: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'] };

function klavierEcho(fertig: (n: number) => void) {
  let folge: number[] = [], stelle = 0, dran = false, runde = 0, vorbei = false;
  const uhren: number[] = [];
  const spaeter = (f: () => void, ms: number) => { uhren.push(window.setTimeout(f, ms)); };
  const w = oeffneFenster({ titel: l(SPIELNAMEN.klavier), klasse: 'klavier', beiZu: () => { uhren.forEach(clearTimeout); removeEventListener('keydown', taste); if (!vorbei && runde > 0) fertig(runde); } });
  const text = el('p', 'klavier-text'); text.setAttribute('aria-live', 'polite');
  const tasten = NOTEN.map((_, i) => {
    const b = el('button', 'taste', el('span', '', NAMEN[sprache()][i]));
    b.type = 'button';
    b.style.setProperty('--ton', `hsl(${i * 43} 62% 58%)`);
    b.onpointerdown = (e) => { e.preventDefault(); druecke(i); };
    b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); druecke(i); } };
    return b;
  });
  const leuchte = (i: number) => { klavier(NOTEN[i]); tasten[i].classList.add('an'); setTimeout(() => tasten[i].classList.remove('an'), 260); };
  const taste = (e: KeyboardEvent) => { const i = parseInt(e.key, 10) - 1; if (i >= 0 && i < 8 && !e.repeat) druecke(i); };
  addEventListener('keydown', taste);
  const vorspielen = () => {
    dran = false; stelle = 0;
    folge.push(Math.floor(Math.random() * 8));
    text.textContent = l({ de: `Runde ${folge.length}: Hör zu …`, en: `Round ${folge.length}: Listen …` });
    const takt = Math.max(300, 620 - folge.length * 28);
    folge.forEach((n, i) => spaeter(() => leuchte(n), 500 + i * takt));
    spaeter(() => { dran = true; text.textContent = l({ de: 'Du bist dran.', en: 'Your turn.' }); }, 500 + folge.length * takt);
  };
  const druecke = (i: number) => {
    if (!dran) return;
    leuchte(i);
    if (i !== folge[stelle]) {
      dran = false; vorbei = true; klang.falsch();
      tasten[folge[stelle]].classList.add('richtig');
      text.textContent = l({ de: `Es wäre das ${NAMEN.de[folge[stelle]]} gewesen.`, en: `It should have been ${NAMEN.en[folge[stelle]]}.` });
      spaeter(() => { w.schliessen(); fertig(runde); }, 1500);
      return;
    }
    if (++stelle === folge.length) { dran = false; runde = folge.length; spaeter(vorspielen, 650); }
  };
  w.inhalt.append(text, el('div', 'tasten', ...tasten));
  folge = [];
  vorspielen();
}

// ---------- Blitzquiz ----------
function blitzquiz(fertig: (n: number) => void) {
  let rest = 60, richtig = 0, i = 0, vorbei = false, sperre = false;
  const stapel = [...QUIZ].sort(() => Math.random() - 0.5);
  const w = oeffneFenster({ titel: l(SPIELNAMEN.quiz), klasse: 'quiz', beiZu: () => { clearInterval(uhr); removeEventListener('keydown', taste); if (!vorbei) { vorbei = true; if (richtig) fertig(richtig); } } });
  const leiste = el('div', 'quiz-zeit', el('i')), frage = el('p', 'quiz-frage'), zaehler = el('p', 'quiz-zahl');
  frage.setAttribute('aria-live', 'polite');
  const zeige = () => { const q = stapel[i % stapel.length]; frage.textContent = sprache() === 'de' ? q[0] : q[1]; zaehler.textContent = String(richtig); };
  const antworte = (a: boolean) => {
    if (vorbei || sperre) return;
    const ok = stapel[i % stapel.length][2] === a;
    if (ok) { richtig++; klang.tor(); } else { rest -= 2; klang.falsch(); }
    frage.className = `quiz-frage ${ok ? 'gut' : 'schlecht'}`;
    sperre = true;
    setTimeout(() => { sperre = false; i++; frage.className = 'quiz-frage'; zeige(); }, ok ? 180 : 420);
  };
  const taste = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') antworte(true); if (e.key === 'ArrowRight') antworte(false); };
  addEventListener('keydown', taste);
  const uhr = window.setInterval(() => {
    rest -= 0.1;
    (leiste.firstElementChild as HTMLElement).style.width = `${Math.max(0, rest / 60) * 100}%`;
    leiste.classList.toggle('knapp', rest < 10);
    if (rest <= 0 && !vorbei) { vorbei = true; w.schliessen(); fertig(richtig); }
  }, 100);
  const ja = el('button', 'haupt gut', t().wahr), nein = el('button', 'haupt warn', t().falschAntwort);
  ja.type = nein.type = 'button';
  ja.onclick = () => antworte(true); nein.onclick = () => antworte(false);
  w.inhalt.append(leiste, zaehler, frage);
  w.fuss.append(ja, nein);
  zeige();
}
