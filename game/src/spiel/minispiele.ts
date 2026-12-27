// Vier Minispiele, jedes an seinem Ort: Freiwürfe und Turnen im Takt im Turnsaal, die Runde im Stadion (in der Welt)
// und das Klavier-Echo am Flügel (als Fenster). Ein Durchgang am Flügel oder beim Korb zählt in der
// Geschichte als eine Spur.

import * as THREE from 'three';
import type { Eingabe } from '../eingabe';
import type { Spieler } from '../spieler';
import { l, sprache, t } from '../i18n';
import { ABZEICHEN_AB, type Abzeichen } from '../fortschritt';
import { bestwert, speichere, stand } from '../kern/stand';
import { klang, klavier, laut, tonStart } from '../kern/ton';
import { el, knopf, oeffneFenster, symbol } from '../ui/dom';
import { BODEN, FREIE_MATTE, FREIWURF_Z, MATTEN_MITTE, STADION } from '../welt/masse';
import { KORB } from '../welt/turnsaal';
import { augenhoehe, baueFigur, bewege, blickZu, entsorge, legeSackAb, spiele, tatInfo, type Wurf } from '../welt/figur2';
import { bahnPunkt } from '../welt/umgebung';
import { PUNKTE, type Zweisprachig } from './orte';

export const SPIELNAMEN: Record<string, Zweisprachig> = {
  freiwurf: { de: 'Freiwürfe', en: 'Free throws' },
  lauf: { de: 'Uni-Runde', en: 'Campus lap' },
  klavier: { de: 'Klavier-Echo', en: 'Piano echo' },
  takt: { de: 'Turnen im Takt', en: 'Workout in time' },
};
const ANLEITUNG: Record<string, { pc: Zweisprachig; touch: Zweisprachig }> = {
  freiwurf: {
    pc: { de: 'Zehn Würfe von fünf Plätzen. Halte E, die Leertaste oder die Maustaste, bis der Balken im grünen Feld ist, dann lass los. Der Freiwurf zählt 1, aus dem Feld 2, von hinter der roten Linie 3. Wer genau in die Mitte trifft, bekommt einen Punkt dazu.', en: 'Ten shots from five spots. Hold E, space or the mouse button until the bar is in the green zone, then let go. A free throw scores 1, a shot from the field 2, from behind the red line 3. Hit the exact middle for an extra point.' },
    touch: { de: 'Zehn Würfe von fünf Plätzen. Halte den Aktionsknopf, bis der Balken im grünen Feld ist, dann lass los. Der Freiwurf zählt 1, aus dem Feld 2, von hinter der roten Linie 3. Wer genau in die Mitte trifft, bekommt einen Punkt dazu.', en: 'Ten shots from five spots. Hold the action button until the bar is in the green zone, then let go. A free throw scores 1, a shot from the field 2, from behind the red line 3. Hit the exact middle for an extra point.' },
  },
  lauf: {
    pc: { de: 'Eine Runde durch alle Tore. Halte E oder die Leertaste für einen Sprint. Die Ausdauer erholt sich, wenn du loslässt. Auf der Bahn läuft eine Schrittmacherin mit: zuerst in 52 Sekunden, danach in deiner Bestzeit.', en: 'One lap through all the gates. Hold E or space to sprint. Your stamina recovers when you let go. A pacemaker runs with you: first in 52 seconds, after that in your best time.' },
    touch: { de: 'Eine Runde durch alle Tore. Halte den Aktionsknopf für einen Sprint. Die Ausdauer erholt sich, wenn du loslässt. Auf der Bahn läuft eine Schrittmacherin mit: zuerst in 52 Sekunden, danach in deiner Bestzeit.', en: 'One lap through all the gates. Hold the action button to sprint. Your stamina recovers when you let go. A pacemaker runs with you: first in 52 seconds, after that in your best time.' },
  },
  klavier: {
    pc: { de: 'Hör zu und spiel die Töne nach. Jede Runde kommt einer dazu. Die Zifferntasten 1 bis 8 funktionieren auch.', en: 'Listen and play the notes back. Each round adds one. The number keys 1 to 8 work too.' },
    touch: { de: 'Hör zu und spiel die Töne nach. Jede Runde kommt einer dazu.', en: 'Listen and play the notes back. Each round adds one.' },
  },
  takt: {
    pc: { de: 'Vier Übungen, jede achtmal, gemeinsam mit der Gruppe. Drück E, die Leertaste oder die Maustaste, wenn der Balken im grünen Feld ist: genau an der Stelle, an der die Übung am schwersten ist. Ganz genau zählt 2, knapp daneben 1. Es wird langsam schneller.', en: 'Four exercises, eight times each, together with the group. Press E, space or the mouse button when the bar is in the green zone: right where the exercise is hardest. Spot on scores 2, close scores 1. It slowly gets faster.' },
    touch: { de: 'Vier Übungen, jede achtmal, gemeinsam mit der Gruppe. Tipp auf den Aktionsknopf, wenn der Balken im grünen Feld ist: genau an der Stelle, an der die Übung am schwersten ist. Ganz genau zählt 2, knapp daneben 1. Es wird langsam schneller.', en: 'Four exercises, eight times each, together with the group. Tap the action button when the bar is in the green zone: right where the exercise is hardest. Spot on scores 2, close scores 1. It slowly gets faster.' },
  },
};
const HOCH: Record<string, boolean> = { freiwurf: true, lauf: false, klavier: true, takt: true };
export function wertText(id: string, w: number): string {
  if (!HOCH[id]) return `${w.toFixed(1).replace('.', sprache() === 'de' ? ',' : '.')} s`;
  const einheit = { freiwurf: { de: 'Punkte', en: 'points' }, klavier: { de: 'Töne', en: 'notes' }, takt: { de: 'Punkte', en: 'points' } }[id]!;
  return `${w} ${l(einheit)}`;
}

export interface Umfeld {
  szene: THREE.Scene;
  kamera: THREE.PerspectiveCamera;
  spieler: Spieler;
  eingabe: Eingabe;
  /** Gibt der Übungsgruppe im Turnsaal den Takt vor, null lässt sie wieder allein turnen */
  gruppe: (v: { name: string; t: number } | null) => void;
  /** nach jedem Spielende: Zählt der Durchgang als Spur? Anzeige auffrischen */
  /** Nach jedem Durchgang. Gibt die neuen Abzeichen zurück, sie stehen dann im Ergebnis. */
  nachher: () => Abzeichen[];
}

/** Stufen der Uni-Runde in Sekunden, die erste gibt das Abzeichen */
const STUFEN: [ab: number, name: Zweisprachig][] = [[ABZEICHEN_AB.lauf, { de: 'Gold', en: 'Gold' }], [50, { de: 'Silber', en: 'Silver' }], [56, { de: 'Bronze', en: 'Bronze' }]];
/** Tempo der Schrittmacherin, solange es keine eigene Bestzeit gibt */
const ERSTE_ZEIT = 52;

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
    const los = knopf(t().beginnen, 'haupt', () => { w.schliessen(); tonStart(); this.starte(id); });
    w.fuss.append(knopf(t().zurueck, '', w.schliessen), los);
    setTimeout(() => los.focus(), 30);
  }

  starte(id: string) {
    this.id = id;
    if (id === 'klavier') { klavierEcho((n) => this.ergebnis(n)); return; }
    this.u.eingabe.loslassen();
    document.body.classList.add('minispiel'); document.body.classList.toggle('mini-lauf', id === 'lauf');
    document.getElementById('mini-titel')!.textContent = l(SPIELNAMEN[id]);
    zeigeBalken(null); unten().textContent = '';
    document.getElementById('aktion')!.lastElementChild!.textContent = id === 'freiwurf' ? t().werfen : id === 'takt' ? t().jetzt : t().sprint;
    this.lauf = { freiwurf, lauf: stadion, takt: imTakt }[id as 'freiwurf' | 'lauf' | 'takt'](this.u);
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
    // Ein Durchgang zählt in der Geschichte auch mit null Punkten
    if (!stand.gespielt.includes(id)) { stand.gespielt.push(id); speichere(); }
    klang.stufe();
    const neu = this.u.nachher();
    const w = oeffneFenster({ titel: rekord ? t().rekord : l(SPIELNAMEN[id]), unter: rekord ? l(SPIELNAMEN[id]) : undefined, klasse: 'schmal' });
    w.inhalt.append(el('p', 'ergebnis-zahl', wertText(id, wert)));
    if (stand.best[id] !== undefined) w.inhalt.append(el('p', 'bestwert', `${t().bestwert}: ${wertText(id, stand.best[id])}`));
    if (id === 'lauf') {
      const i = STUFEN.findIndex(([ab]) => wert < ab), naechste = STUFEN[(i < 0 ? STUFEN.length : i) - 1];
      w.inhalt.append(el('p', 'bestwert', [i < 0 ? '' : `${l(STUFEN[i][1])}.`, naechste ? l({ de: `${naechste[1].de} gibt es unter ${naechste[0]} Sekunden.`, en: `${naechste[1].en} is for times under ${naechste[0]} seconds.` }) : ''].filter(Boolean).join(' ')));
    }
    if (neu.length) w.inhalt.append(el('h3', '', t().abzeichenNeu(neu.length)), el('div', 'abzeichen', ...neu.map((a) => el('div', 'da', symbol(a.symbol), el('span', '', l(a.name))))));
    else if (id !== 'lauf' && HOCH[id] ? (stand.best[id] ?? 0) < ABZEICHEN_AB[id] : (stand.best[id] ?? Infinity) >= ABZEICHEN_AB[id]) w.inhalt.append(el('p', 'bestwert', t().abzeichenAb(id, ABZEICHEN_AB[id])));
    // Wer beim Zieleinlauf noch die Leertaste oder den Knopf drückt, soll das Ergebnis nicht gleich wegklicken
    const seit = performance.now(), erst = (f: () => void) => () => { if (performance.now() - seit > 500) f(); };
    const nochmal = knopf(t().nochmal, '', erst(() => { w.schliessen(); this.starte(id); }), 'neu');
    const fertig = knopf(t().fertig, 'haupt', erst(w.schliessen));
    w.fuss.append(nochmal, fertig);
    setTimeout(() => { if (w.wurzel.isConnected) fertig.focus(); }, 520);
  }
}

// ---------- Turnen im Takt ----------
/** Name der Bewegung, Anzeige, Tempo am Anfang und am Ende, Stelle des Schlags im Durchgang (0 bis 1) */
const UEBUNGEN: [name: string, text: Zweisprachig, von: number, bis: number, schlag: number][] = [
  ['kniebeugen', { de: 'Kniebeugen', en: 'Squats' }, 0.75, 1, 0.5],
  ['hampelmann', { de: 'Hampelmann', en: 'Jumping jacks' }, 0.5, 0.72, 0.5],
  ['liegestuetz', { de: 'Liegestütze', en: 'Push-ups' }, 0.75, 1, 0.5],
  ['situps', { de: 'Sit-ups', en: 'Sit-ups' }, 0.95, 1.3, 0.485],
];
const MAL = 8, GENAU = 0.075, KNAPP = 0.16, VORLAUF = 2.6;

function imTakt({ szene, kamera, spieler, eingabe, gruppe }: Umfeld): Lauf {
  const f = spieler.figur, [mx, mz, w] = FREIE_MATTE;
  spieler.versetze([mx, BODEN + 0.03, mz], w); spieler.steuerbar = false; spieler.kameraFrei = true;
  // Mit Rucksack turnt niemand: Er steht so lange neben der Matte
  const sack = legeSackAb(f); if (sack) { sack.position.set(mx + Math.cos(w) * 0.85 + Math.sin(w) * 0.5, BODEN, mz - Math.sin(w) * 0.85 + Math.cos(w) * 0.5); sack.rotation.y = w + 2.6; szene.add(sack); }
  let nr = 0, mal = 0, phase = 0, warte = VORLAUF, punkte = 0, serie = 0, gedrueckt = true, fertig = false, getippt = false, geschlagen = false, hinten = 0, ruf = '', rufZeit = 0, letzte = 0;
  const ort = new THREE.Vector3(), blick = new THREE.Vector3(), mitte = new THREE.Vector3(MATTEN_MITTE[0], BODEN, MATTEN_MITTE[1]);
  const werte = (p: number, text: Zweisprachig) => { punkte += p; serie = p ? serie + 1 : 0; ruf = l(text); rufZeit = 0.7; if (p === 2) klang.richtig(); else if (p) klang.klick(); else hinten = 1; if (serie === 8) laut.applaus(); };
  const daneben = () => werte(0, { de: 'Daneben', en: 'Missed' });
  return {
    update(dt) {
      // Schräg von hinten zwischen zwei Matten hindurch, am Handy hochkant weiter weg
      const eng = innerWidth < innerHeight, a = w - (eng ? 0.62 : 0.86), r = eng ? 5.2 : 4.3;
      ort.set(mitte.x + Math.sin(a) * r, BODEN + (eng ? 2.5 : 1.95), mitte.z + Math.cos(a) * r); blick.set(mitte.x, BODEN + 0.75, mitte.z).lerp(spieler.position, eng ? 0.6 : 0.35).setY(BODEN + 0.75);
      kamera.position.copy(ort); kamera.lookAt(blick);
      if (Math.abs(kamera.fov - spieler.sichtfeld) > 0.01) { kamera.fov = spieler.sichtfeld; kamera.updateProjectionMatrix(); }
      rufZeit -= dt; hinten = Math.max(0, hinten - dt * 1.4);
      const tipp = eingabe.halten && !gedrueckt; gedrueckt = eingabe.halten; zahl().textContent = String(punkte);
      if (warte > 0) { // verschnaufen, dann drei Schläge zum Einzählen
        const vor = Math.ceil(warte / 0.6); warte -= dt; const n = Math.ceil(warte / 0.6); if (n < vor && n > 0 && n <= 3 && !fertig) klang.tick();
        f.tat = undefined; gruppe({ name: '', t: 0 }); zeigeBalken(null);
        if (fertig) { unten().textContent = l({ de: 'Geschafft!', en: 'Done!' }); return warte > 0 ? null : punkte; }
        unten().textContent = `${l(UEBUNGEN[nr][1])}${n > 0 && n <= 3 ? ` · ${n}` : ''}`;
        if (warte <= 0) { phase = 0; mal = 0; getippt = geschlagen = false; klang.start(); }
        return null;
      }
      const [name, text, von, bis, schlag] = UEBUNGEN[nr], dauer = tatInfo(f, name)?.dauer ?? 1.2, tempo = von + (bis - von) * (mal / (MAL - 1)), sek = dauer / tempo;
      phase += dt / sek;
      const ab = (phase - schlag) * sek; // Sekunden vor oder nach dem Schlag
      if (!geschlagen && ab >= 0) { geschlagen = true; laut.klatsch(); }
      if (tipp && !getippt) { getippt = true; const d = Math.abs(ab); if (d <= GENAU) werte(2, { de: 'Genau!', en: 'Spot on!' }); else if (d <= KNAPP) werte(1, ab < 0 ? { de: 'Etwas früh', en: 'A bit early' } : { de: 'Etwas spät', en: 'A bit late' }); else daneben(); }
      if (!getippt && ab > KNAPP) { getippt = true; daneben(); }
      if (phase >= 1) { phase -= 1; mal++; getippt = geschlagen = false; if (mal >= MAL) { nr++; fertig = nr >= UEBUNGEN.length; warte = fertig ? 1.6 : VORLAUF; f.tat = undefined; if (fertig) laut.applaus(); return null; } }
      // Die Gruppe turnt genau im Takt, wer daneben tippt, hängt kurz nach
      const t0 = phase * dauer; gruppe({ name, t: t0 });
      if (f.tat?.name !== name) { spiele(f, name, { rate: 0, rasch: 7 }); letzte = 0; }
      const nach = Math.max(0, t0 - hinten * 0.22 * dauer); letzte = phase < 0.1 ? nach : Math.max(letzte, nach); if (f.tat) f.tat.t = Math.min(dauer - 0.002, letzte);
      zeigeBalken(phase, [schlag - KNAPP / sek, schlag + KNAPP / sek]);
      unten().textContent = rufZeit > 0 ? `${ruf}${serie > 2 ? l({ de: ` · Serie ${serie}`, en: ` · streak ${serie}` }) : ''}` : `${l(text)} · ${mal + 1} / ${MAL}`;
      return null;
    },
    ende() { gruppe(null); legeSackAb(f, true); if (sack) { sack.removeFromParent(); (sack.children[0] as THREE.Mesh).geometry.dispose(); } f.tat = undefined; f.blick = undefined; },
  };
}

// ---------- Freiwurf ----------
const WINKEL = (58 * Math.PI) / 180, G = 9.81, ZIEL = 0.66;
/** Fünf Plätze zu je zwei Würfen: Ort am Boden und Punkte. Die rote Linie liegt sechs Meter vor dem Korb. */
const PLAETZE: [x: number, z: number, punkte: number][] = ([[0, FREIWURF_Z, 1], [-3.1, 78.2, 2], [3.1, 78.2, 2], [-4.4, 76.1, 3], [0, 74.25, 3]] as [number, number, number][]).map(([x, z, p]) => [KORB.x + x, z, p]);

function freiwurf({ szene, kamera, spieler, eingabe }: Umfeld): Lauf {
  spieler.steuerbar = false; spieler.kameraFrei = true;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 12), new THREE.MeshPhongMaterial({ color: 0xe07a2c, shininess: 12 }));
  // Abwurf über der Stirn, so hoch die Arme der Figur reichen; die Baukastenfigur wirft wie bisher neben dem Kopf
  const f = spieler.figur, neu = !!f.neu, hoch = neu ? augenhoehe(f) : 1.5;
  const hand = new THREE.Vector3(), brust = new THREE.Vector3(), stirn = new THREE.Vector3(), hin = new THREE.Vector3(), quer = new THREE.Vector3(), platz = new THREE.Vector3(), kOrt = new THREE.Vector3(), kBlick = new THREE.Vector3();
  let D = 0, ideal = 0, wert = 1, kZeit = 9;
  /** Zum nächsten Platz gehen: Alle Maße hängen an der Richtung zum Korb */
  const stelle = (n: number) => {
    const [x, z, p] = PLAETZE[n]; wert = p; platz.set(x, BODEN, z);
    hin.set(KORB.x - x, 0, KORB.z - z).normalize(); quer.set(hin.z, 0, -hin.x);
    const setze = (v: THREE.Vector3, q: number, h: number, w: number) => v.copy(platz).addScaledVector(quer, q).addScaledVector(hin, w).setY(BODEN + h);
    if (neu) setze(hand, -0.05, Math.min(1.98, hoch + 0.42), 0.34); else setze(hand, 0.18, 1.95, 0.3);
    setze(brust, -0.02, hoch - 0.42, 0.34); setze(stirn, -0.05, hoch + 0.2, 0.24);
    D = Math.hypot(KORB.x - hand.x, KORB.z - hand.z);
    ideal = Math.sqrt((G * D * D) / (2 * Math.cos(WINKEL) ** 2 * (D * Math.tan(WINKEL) - (KORB.y - hand.y))));
    spieler.versetze([x, BODEN, z], Math.atan2(-hin.x, -hin.z)); kZeit = 0;
    if (wurf) blickZu(f, new THREE.Vector3(KORB.x, KORB.y, KORB.z));
  };
  const wurf: Wurf | undefined = neu ? { ball: new THREE.Vector3(), hoch: 0, frei: 0, knie: 0 } : undefined;
  stelle(0); kZeit = 9;
  if (wurf) { wurf.ball.copy(brust); f.wurf = wurf; }
  /** Zeit seit dem Loslassen der Taste, bis die Arme gestreckt sind und der Ball fliegt */
  const STRECKEN = 0.1; let streckt = 0;
  const glatt = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1);
  const halte = (dt: number) => { // Ball und Haltung, solange er in den Händen liegt
    if (!wurf) { ball.position.copy(hand); return; }
    const ziel = ladend ? glatt(kraft / 0.3) : 0; wurf.frei = 0;
    wurf.hoch += (ziel - wurf.hoch) * (ladend ? 1 : Math.min(1, dt * 7)); wurf.knie = 0.1 * glatt(kraft / 0.5) * wurf.hoch;
    ball.position.lerpVectors(brust, stirn, wurf.hoch); ball.position.addScaledVector(hin, Math.sin(wurf.hoch * Math.PI) * 0.09); ball.position.y -= wurf.knie;
    wurf.ball.copy(ball.position);
  };
  szene.add(ball);
  // Das Netz zuckt beim Treffer nach und schwingt aus
  const netz = szene.getObjectByName('korbnetz'); let zuckt = 9;
  const bewegeNetz = (dt: number) => {
    if (!netz || zuckt > 1.2) return;
    zuckt += dt; const a = zuckt > 1.2 ? 0 : Math.exp(-zuckt * 4.5) * Math.cos(zuckt * 17);
    netz.scale.set(1 + a * 0.16, 1 - a * 0.3, 1 + a * 0.16); netz.updateMatrix(); netz.updateMatrixWorld(true);
  };
  const v = new THREE.Vector3(), von = new THREE.Vector3();
  let wuerfe = 0, punkte = 0, serie = 0, kraft = 0, ladend = false, fliegt = false, treffer = false, beruehrt = false, pause = 0.4, flugzeit = 0, genau = false;
  // Ab drei Treffern hintereinander wird es etwas schneller und enger
  const zone = () => (serie >= 3 ? 0.06 : 0.075), tempo = () => (serie >= 3 ? 1 : 0.85);
  const text = () => {
    zahl().textContent = String(punkte); const n = Math.min(10, wuerfe + 1);
    unten().textContent = treffer ? (genau ? l({ de: `Genau in die Mitte: ${wert} + 1`, en: `Exact middle: ${wert} + 1` }) : `+ ${wert}`)
      : l({ de: `Wurf ${n} von 10 · zählt ${wert}${serie > 1 ? ` · Serie ${serie}` : ''}`, en: `Shot ${n} of 10 · scores ${wert}${serie > 1 ? ` · streak ${serie}` : ''}` });
  };
  const SCHRITT = 1 / 120;
  let rest = 0;
  const fliege = (dt: number) => {
    flugzeit += dt;
    const vorherY = ball.position.y;
    v.y -= G * dt;
    ball.position.addScaledVector(v, dt);
    ball.rotation.x -= dt * 7;
    if (!treffer && v.y < 0 && vorherY >= KORB.y && ball.position.y < KORB.y) {
      const d = Math.hypot(ball.position.x - KORB.x, ball.position.z - KORB.z);
      if (d < 0.25) {
        treffer = true; genau = d < 0.07 && !beruehrt; serie++; punkte += wert + (genau ? 1 : 0); klang.korb(); zuckt = 0; if (serie === 3) laut.applaus(); text();
        v.x *= 0.15; v.z *= 0.15; v.y *= 0.6;
      } else if (d < 0.46 && !beruehrt) { beruehrt = true; klang.ring(); v.y = 2.2; v.z = (ball.position.z - KORB.z) * 4; v.x = (Math.random() - 0.5) * 2; }
    }
    if (ball.position.z > KORB.z + 0.42 && ball.position.z < KORB.z + 0.7 && Math.abs(ball.position.x) < 0.95 && ball.position.y > KORB.y - 0.2 && ball.position.y < KORB.y + 1.1 && v.z > 0) { v.z *= -0.45; klang.ring(); }
    if (ball.position.y < BODEN + 0.12 && v.y < 0) { ball.position.y = BODEN + 0.12; v.y *= -0.55; v.x *= 0.7; v.z *= 0.7; }
  };
  text();
  return {
    update(dt) {
      // Am Handy im Querformat ist der Korb sonst nur ein paar Pixel groß
      const flach = innerHeight < 520 && innerWidth > innerHeight, fov = flach ? 40 : spieler.sichtfeld;
      if (Math.abs(kamera.fov - fov) > 0.01) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
      // Beim Platzwechsel zieht die Kamera nach
      kZeit += dt; bewegeNetz(dt); const nach = kZeit > 1.4 || stand.einst.ruhig ? 1 : 1 - Math.exp(-dt * 6);
      kOrt.lerp(new THREE.Vector3().copy(platz).addScaledVector(quer, 1.25).addScaledVector(hin, -3.3).setY(BODEN + 2.3), nach);
      kBlick.lerp(new THREE.Vector3(KORB.x, BODEN + (flach ? 2.2 : 2.15), KORB.z).addScaledVector(quer, -0.05), nach);
      kamera.position.copy(kOrt); kamera.lookAt(kBlick);
      const { arme: arm, ellbogen } = f;
      if (!neu) { arm[0].rotation.set(2.45, 0, 0.12); arm[1].rotation.set(2.55, 0, -0.05); ellbogen[0].rotation.set(0.5, 0, 0); ellbogen[1].rotation.set(0.35, 0, 0); }
      pause = Math.max(0, pause - dt);
      if (streckt > 0 && wurf) { // Knie und Arme strecken, der Ball geht mit bis zum Abwurf
        streckt = Math.max(0, streckt - dt); const e = 1 - streckt / STRECKEN;
        wurf.knie *= 1 - e; ball.position.lerpVectors(von, hand, e * e); wurf.ball.copy(ball.position);
        if (streckt > 0) return null;
        fliegt = true; klang.wurf();
      }
      if (!fliegt) {
        halte(dt); ball.visible = true;
        if (wuerfe >= 10) return pause > 0 ? null : punkte;
        if (!ladend && eingabe.halten && pause <= 0) { ladend = true; kraft = 0; }
        if (ladend) {
          kraft += dt * tempo();
          if (!eingabe.halten || kraft >= 1) {
            // Kraft im grünen Feld trifft; daneben wird der Wurf zu kurz oder zu weit
            // Von weiter weg wirkt dieselbe Abweichung stärker, deshalb zählt sie im grünen Feld nach der Entfernung
            const d = Math.min(1, kraft) - ZIEL, Z = zone(), f = ideal * (1 + (d > Z ? 0.19 + d * 0.3 : d < -Z ? d * 0.55 : (d * (d < 0 ? 0.26 : 0.32) * 3.9) / D));
            v.set(((KORB.x - hand.x) / D) * Math.cos(WINKEL) * f, Math.sin(WINKEL) * f, ((KORB.z - hand.z) / D) * Math.cos(WINKEL) * f);
            ladend = false; treffer = beruehrt = false; flugzeit = rest = 0;
            if (wurf) { streckt = STRECKEN; von.copy(ball.position); zeigeBalken(Math.min(1, kraft), [ZIEL - Z, ZIEL + Z]); return null; }
            fliegt = true; klang.wurf();
          }
        }
        zeigeBalken(ladend ? Math.min(1, kraft) : 0, [ZIEL - zone(), ZIEL + zone()]);
        return null;
      }
      // Der Flug läuft in festen Schritten: Er ist bei jeder Bildrate gleich
      if (wurf) { wurf.frei = Math.min(1, wurf.frei + dt * 9); wurf.hoch = flugzeit < 0.75 ? 1 : wurf.hoch * Math.exp(-dt * 5); wurf.knie = 0; wurf.ball.lerpVectors(brust, hand, flugzeit < 0.75 ? 1 : wurf.hoch); }
      for (rest = Math.min(rest + dt, 0.25); rest >= SCHRITT && flugzeit <= 2; rest -= SCHRITT) fliege(SCHRITT);
      if (flugzeit > 2) { fliegt = false; wuerfe++; if (!treffer) serie = 0; treffer = false; pause = 0.25; if (wuerfe < 10 && wuerfe % 2 === 0) { stelle(wuerfe / 2); if (wurf) wurf.hoch = 0; } text(); }
      return null;
    },
    ende() { zuckt = 1.19; bewegeNetz(1); if (wurf) { wurf.aus = true; f.blick = undefined; } ball.removeFromParent(); ball.geometry.dispose(); (ball.material as THREE.Material).dispose(); },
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
  // Schrittmacherin auf der Bahn daneben: läuft die eigene Bestzeit Tor für Tor nach, sonst gleichmäßig
  const best = stand.best.lauf, passt = stand.tore.length === TORE && best !== undefined && Math.abs(stand.tore[TORE - 1] - best) < 0.11;
  const ganz = best ?? ERSTE_ZEIT, s0 = (STADION.zN - PUNKTE.lauf[2]) / umfang, weg = (i: number) => (i < 0 ? s0 : anfang + (i + 1) / TORE), lang = weg(TORE - 1);
  const soll = Array.from({ length: TORE }, (_, i) => (passt ? stand.tore[i] : (ganz * (weg(i) - s0)) / (lang - s0)));
  const zeiten: number[] = [], SPUR = R + 1.7;
  const sie = baueFigur({ haut: 0xe3b48f, haar: 0x3b2a20, frisur: 'zopf', jacke: 0x9c3f38, hose: 0x2b3138, art: 'w', alter: 17 }, 0.6);
  let phase = 0, vorherS = s0, abstand = '', abstandBis = 0;
  const setzeSie = (s: number, zeit: number, dt: number) => {
    const [x, z] = bahnPunkt(SPUR, s), [a, b] = bahnPunkt(SPUR, s + 0.002), v = ((s - vorherS) * umfang) / Math.max(dt, 1e-3); vorherS = s;
    sie.gruppe.position.set(x, spieler.position.y, z); sie.gruppe.rotation.y = Math.atan2(a - x, b - z) + Math.PI;
    phase += v * dt * 2.2; bewege(sie, phase, Math.min(1, v / 4), zeit);
  };
  /** Ort zur Zeit t; nach dem letzten Tor läuft sie noch aus */
  const ortBei = (z: number) => { const i = soll.findIndex((x) => x > z); if (i < 0) return lang + Math.min(0.02, ((z - soll[TORE - 1]) * 4) / umfang); const v = i ? soll[i - 1] : 0; return weg(i - 1) + ((z - v) / Math.max(0.01, soll[i] - v)) * (weg(i) - weg(i - 1)); };
  szene.add(sie.gruppe);
  return {
    update(dt, zeit) {
      faerbe(tore, n, zeit);
      if (start > 0) {
        start -= dt; setzeSie(s0, zeit, dt);
        const z = Math.ceil(start);
        if (z !== letzte && z > 0 && z < 4) { letzte = z; klang.tick(); }
        zahl().textContent = z > 0 ? String(z) : l({ de: 'Los', en: 'Go' });
        unten().textContent = l({ de: 'Auf die Plätze', en: 'On your marks' });
        zeigeBalken(1);
        if (start <= 0) { klang.start(); spieler.steuerbar = true; }
        return null;
      }
      zeitlauf += dt; setzeSie(ortBei(zeitlauf), zeit, dt);
      const sprint = eingabe.haltenOhneMaus && ausdauer > 0.02;
      // Im Stand kostet der Sprint nichts
      ausdauer = THREE.MathUtils.clamp(ausdauer + (sprint && spieler.geschwindigkeit > 0.5 ? -0.2 : 0.085) * dt, 0, 1);
      eingabe.laufen = true; eingabe.springen = false; // die Leertaste ist hier der Sprint
      spieler.tempoFaktor = sprint ? 1.62 : 1.18;
      const p = spieler.position, ziel = tore[n].position;
      spieler.kameraZiel = ziel;
      if (Math.hypot(p.x - ziel.x, p.z - ziel.z) < 3.4) {
        zeiten.push(Math.round(zeitlauf * 100) / 100); const d = zeitlauf - soll[n]; n++; klang.tor();
        abstand = l({ de: `${Math.abs(d).toFixed(1).replace('.', ',')} s ${d < 0 ? 'Vorsprung' : 'Rückstand'}`, en: `${Math.abs(d).toFixed(1)} s ${d < 0 ? 'ahead' : 'behind'}` }); abstandBis = zeitlauf + 1.8;
        if (n >= TORE) { const w = Math.round(zeitlauf * 10) / 10; if (w < (stand.best.lauf ?? Infinity)) stand.tore = zeiten; return w; } // gespeichert wird mit der Bestzeit
      }
      zahl().textContent = wertText('lauf', zeitlauf);
      unten().textContent = zeitlauf < abstandBis ? abstand : l({ de: `Tor ${n + 1} von ${TORE}`, en: `Gate ${n + 1} of ${TORE}` });
      zeigeBalken(ausdauer);
      return null;
    },
    ende() { spieler.kameraZiel = null; entferne(tore); entsorge(sie); sie.gruppe.removeFromParent(); },
  };
}

// ---------- Klavier-Echo ----------
const NOTEN = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
const NAMEN = { de: ['C', 'D', 'E', 'F', 'G', 'A', 'H', 'C'], en: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'] };

function klavierEcho(fertig: (n: number) => void) {
  let folge: number[] = [], stelle = 0, dran = false, runde = 0, vorbei = false, gemeldet = false;
  /** Das Ergebnis kommt genau einmal, egal ob man wartet oder das Fenster gleich schließt */
  const melde = () => { if (!gemeldet && (vorbei || runde > 0)) { gemeldet = true; fertig(runde); } };
  const uhren: number[] = [];
  const spaeter = (f: () => void, ms: number) => { uhren.push(window.setTimeout(f, ms)); };
  const w = oeffneFenster({ titel: l(SPIELNAMEN.klavier), klasse: 'klavier', beiZu: () => { uhren.forEach(clearTimeout); removeEventListener('keydown', taste); melde(); } });
  const text = el('p', 'klavier-text'); text.setAttribute('aria-live', 'polite');
  const tasten = NOTEN.map((_, i) => {
    const b = el('button', 'taste', el('span', '', NAMEN[sprache()][i]));
    b.type = 'button';
    b.style.setProperty('--ton', `hsl(34 ${48 + i * 4}% ${78 - i * 3}%)`);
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
      spaeter(w.schliessen, 1500);
      return;
    }
    if (++stelle === folge.length) { dran = false; runde = folge.length; spaeter(vorspielen, 650); }
  };
  w.inhalt.append(text, el('div', 'tasten', ...tasten));
  folge = [];
  vorspielen();
}

