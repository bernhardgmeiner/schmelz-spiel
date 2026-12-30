// Was die Spielfigur alles kann: Liste der Bewegungen, Tafel zum Auswählen, Tasten und was die Leute dazu sagen.

import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { l } from '../i18n';
import type { Spieler } from '../spieler';
import type { Eingabe } from '../eingabe';
import type { Welt } from '../welt';
import { klang, laut } from '../kern/ton';
import { el, symbol } from '../ui/dom';
import { blickZu, dreheZu, ladeKoennen, winke } from '../welt/figur2';
import { Freiball } from './freiball';

type Z = { de: string; en: string };
interface Eintrag { id: string; n: Z; art: 'pose' | 'geste' | 'rad' | 'eigen'; taste?: string; rate?: number; tu?: (k: Koennen) => void }
const e = (id: string, de: string, en: string, art: Eintrag['art'], o: Partial<Eintrag> = {}): Eintrag => ({ id, n: { de, en }, art, ...o });
export const GRUPPEN: { n: Z; l: Eintrag[] }[] = [
  { n: { de: 'Bewegen', en: 'Moves' }, l: [
    e('ducken', 'Ducken und schleichen', 'Crouch and sneak', 'eigen', { taste: 'X', tu: (k) => k.spieler.duck() }), e('rolle', 'Rolle vorwärts', 'Forward roll', 'eigen', { taste: 'V', tu: (k) => k.spieler.rolle() }),
    e('strecksprung', 'Grätschsprung', 'Star jump', 'pose'), e('drehsprung', 'Drehsprung', 'Spin jump', 'pose'), e('rad', 'Rad schlagen', 'Cartwheel', 'rad'), e('handstand', 'Handstand', 'Handstand', 'pose'),
    e('bodensitz', 'Auf den Boden setzen', 'Sit on the floor', 'pose'), e('knien', 'Knien', 'Kneel', 'pose'), e('hinlegen', 'Hinlegen', 'Lie down', 'pose'), e('schlafen', 'Dösen', 'Snooze', 'pose')] },
  { n: { de: 'Turnen', en: 'Workout' }, l: [
    e('hampelmann', 'Hampelmann', 'Jumping jacks', 'pose'), e('kniebeugen', 'Kniebeugen', 'Squats', 'pose'), e('liegestuetz', 'Liegestütze', 'Push-ups', 'pose'), e('situps', 'Sit-ups', 'Sit-ups', 'pose'), e('dehnen', 'Dehnen', 'Stretch', 'pose'), e('baum', 'Baum (Yoga)', 'Tree (yoga)', 'pose')] },
  { n: { de: 'Gesten', en: 'Gestures' }, l: [
    e('winken', 'Winken', 'Wave', 'eigen', { taste: '1', tu: (k) => { winke(k.spieler.figur, 2); k.gelungen('winken'); } }), e('klatschen', 'Klatschen', 'Clap', 'geste', { taste: '2' }), e('daumen', 'Daumen hoch', 'Thumbs up', 'geste', { taste: '3' }), e('jubeln', 'Jubeln', 'Cheer', 'geste', { taste: '4' }), e('herz', 'Herz', 'Heart', 'geste', { taste: '5' }),
    e('ja', 'Nicken', 'Nod', 'geste'), e('nein', 'Kopf schütteln', 'Shake head', 'geste'), e('achsel', 'Achselzucken', 'Shrug', 'geste'), e('stirn', 'Hand an die Stirn', 'Facepalm', 'geste'), e('denken', 'Nachdenken', 'Think', 'geste'), e('ausschau', 'Ausschau halten', 'Look around', 'geste'), e('rufen', 'Rufen', 'Shout', 'geste'),
    e('huefte', 'Hände in die Hüften', 'Hands on hips', 'geste'), e('arme', 'Arme verschränken', 'Fold arms', 'geste'), e('dab', 'Dab', 'Dab', 'geste'), e('verbeugen', 'Verbeugen', 'Bow', 'pose')] },
  { n: { de: 'Tanzen', en: 'Dance' }, l: [e('tanzen', 'Tanzen', 'Dance', 'pose', { taste: '6' }), e('disco', 'Disco', 'Disco', 'pose', { taste: '7' })] },
  { n: { de: 'Ball', en: 'Ball' }, l: [e('ball', 'Ball holen oder weglegen', 'Get or put away the ball', 'eigen', { taste: 'B', tu: (k) => k.ballKnopf() })] },
];
const ALLE = GRUPPEN.flatMap((g) => g.l);
/** Was ohne Tafel geht, steht als Zeile darunter */
const VONSELBST: { pc: Z[]; touch: Z[] } = {
  pc: [{ de: 'Leertaste vor Tisch, Kasten oder Mauer: hinaufklettern', en: 'Space in front of a table, box or wall: climb on' }, { de: 'Leertaste vor Boulderwand oder Sprossenwand: klettern', en: 'Space at the climbing wall or wall bars: climb' }, { de: 'Laufen und Leertaste: Weitsprung. Laufen und X: rutschen', en: 'Run and Space: long jump. Run and X: slide' }, { de: 'F am Ball: antippen hebt auf oder wirft, halten schießt oder zielt', en: 'F near the ball: tap to pick up or throw, hold to kick or aim' }],
  touch: [{ de: 'Springen vor Tisch, Kasten oder Mauer: hinaufklettern', en: 'Jump in front of a table, box or wall: climb on' }, { de: 'Springen vor Boulderwand oder Sprossenwand: klettern', en: 'Jump at the climbing wall or wall bars: climb' }, { de: 'Laufen und Springen: Weitsprung. Laufen und Ducken: rutschen', en: 'Run and jump: long jump. Run and crouch: slide' }, { de: 'Ballknopf: antippen hebt auf oder wirft, halten schießt oder zielt', en: 'Ball button: tap to pick up or throw, hold to kick or aim' }],
};
/** Wer in der Nähe steht, reagiert: gruss = winkt zurück, staunt = klatscht */
const ECHO: Record<string, 'gruss' | 'staunt'> = { winken: 'gruss', herz: 'gruss', verbeugen: 'gruss', rad: 'staunt', handstand: 'staunt', tanzen: 'staunt', disco: 'staunt', drehsprung: 'staunt', oben: 'staunt', jubeln: 'gruss' };
const SPRUCH: Record<string, Z> = { oben: { de: 'Ganz oben!', en: 'Made it to the top!' }, korb: { de: 'Korb!', en: 'Basket!' }, tor: { de: 'Tor!', en: 'Goal!' }, pass: { de: 'Gefangen!', en: 'Caught it!' } };

export class Koennen {
  readonly ball: Freiball; offen = false;
  private tafel = document.getElementById('koennen')!; private echoIn = 0; private frei = false;
  constructor(szene: THREE.Scene, physik: RAPIER.World, readonly spieler: Spieler, private eingabe: Eingabe, private welt: Welt, private sage: (s: string) => void) {
    void ladeKoennen();
    this.ball = new Freiball(szene, physik, spieler, () => welt.leben.personen);
    this.ball.beiTreffer = (art, zahl) => { this.sage(l(SPRUCH[art]) + (art === 'pass' || zahl < 2 ? '' : ` ${zahl}`)); if (art !== 'pass') this.gelungen('jubeln'); };
    spieler.beiTat = (n) => this.gelungen(n);
    document.getElementById('mehr')!.onclick = () => this.schalte();
    document.getElementById('hocke')!.addEventListener('pointerdown', (x) => { x.preventDefault(); if (this.frei) spieler.duck(); });
    this.beschrifte();
  }
  beschrifte() {
    const zu = el('button', 'koennen-zu', symbol('zu')); zu.type = 'button'; zu.setAttribute('aria-label', l({ de: 'Schließen', en: 'Close' })); zu.onclick = () => this.schalte(false);
    this.tafel.replaceChildren(el('div', 'koennen-kopf', el('strong', '', l({ de: 'Was kannst du?', en: 'What can you do?' })), zu), ...GRUPPEN.map((g) => el('section', '', el('h3', '', l(g.n)), el('div', 'koennen-liste', ...g.l.map((x) => {
      const b = el('button', '', l(x.n), ...(x.taste ? [el('kbd', '', x.taste)] : [])); b.type = 'button'; b.dataset.id = x.id; b.onclick = () => { klang.klick(); this.schalte(false); this.tu(x.id); }; return b;
    })))), el('ul', '', ...VONSELBST[this.eingabe.touch ? 'touch' : 'pc'].map((z) => el('li', '', l(z)))));
    this.tafel.setAttribute('aria-label', l({ de: 'Bewegungen und Gesten', en: 'Moves and gestures' }));
    for (const [id, z] of [['mehr', { de: 'Bewegungen und Gesten', en: 'Moves and gestures' }], ['hocke', { de: 'Ducken', en: 'Crouch' }], ['ballknopf', { de: 'Ball', en: 'Ball' }]] as [string, Z][]) document.getElementById(id)!.setAttribute('aria-label', l(z));
    for (const [id, z] of [['mehr', { de: 'Gesten', en: 'Moves' }], ['hocke', { de: 'Ducken', en: 'Crouch' }], ['ballknopf', { de: 'Ball', en: 'Ball' }], ['sprung', { de: 'Springen', en: 'Jump' }]] as [string, Z][]) document.getElementById(id)!.dataset.wort = l(z);
    document.getElementById('mehr')!.replaceChildren(symbol('turnen')); document.getElementById('hocke')!.replaceChildren(symbol('ducken')); document.getElementById('ballknopf')!.replaceChildren(symbol('ball'));
  }
  schalte(an = !this.offen) {
    if (an && !this.frei) return; if (an === this.offen) return; this.offen = an; this.tafel.hidden = !an; document.body.classList.toggle('koennen-offen', an); klang.oeffnen();
    if (an) { this.tafel.scrollTop = 0; if (!this.eingabe.touch) (this.tafel.querySelector('.koennen-liste button') as HTMLElement).focus({ preventScroll: true }); } else (document.activeElement as HTMLElement | null)?.blur();
  }
  /** Tastendruck; true = gehört hierher */
  taste(c: string): boolean {
    if (c === 'KeyG') { this.schalte(); return true; }
    if (c === 'Escape' && this.offen) { this.schalte(false); return true; }
    if (c === 'KeyX') { this.tu('ducken'); return true; }
    if (c === 'KeyV') { this.tu('rolle'); return true; }
    if (c === 'KeyB') { this.tu('ball'); return true; }
    const x = /^Digit(\d)$/.exec(c), t = x && ALLE.find((q) => q.taste === x[1]); if (t) { this.tu(t.id); return true; }
    return false;
  }
  tu(id: string): boolean {
    const x = ALLE.find((q) => q.id === id); if (!x || !this.frei) return false;
    if (x.tu) { x.tu(this); return true; }
    if (this.ball.inHand) { const p = this.spieler.position, r = this.spieler.figur.gruppe.rotation.y; this.ball.lege(p.x + Math.cos(r) * 0.75, p.y, p.z - Math.sin(r) * 0.75); }
    // dieselbe Geste noch einmal: aufhören
    if (x.art === 'geste' && this.spieler.figur.tat?.name === id) { this.spieler.figur.tat = undefined; return true; }
    const ok = this.spieler.mach(id, x.art as 'pose' | 'geste' | 'rad', x.rate); if (ok && id === 'rufen') laut.summen(); this.gesteBis = x.art === 'geste' ? 5 : 0; return ok;
  }
  private klatschIn = 0; private gesteBis = 0;
  ballKnopf() { const b = this.ball; if (b.inHand) b.weg(); else b.hole(); }
  gelungen(n: string) {
    const a = SPRUCH[n]; if (a) this.sage(l(a));
    const art = ECHO[n]; if (!art || this.echoIn > 0) return; this.echoIn = 3;
    const p = this.spieler.position, da = this.welt.leben.personen.filter((q) => q.f.gruppe.visible && q.f.gruppe.position.distanceTo(p) < (art === 'gruss' ? 6 : 8)).slice(0, art === 'gruss' ? 2 : 5);
    da.forEach((q, i) => setTimeout(() => { if (q.f.weg) return; blickZu(q.f, p.clone().setY(p.y + 1.4)); if (!q.f.sitzt && !q.eilig) dreheZu(q.f, p, 0.5); winke(q.f, 1.2 + i * 0.2); setTimeout(() => blickZu(q.f, null), 3000); }, 450 + i * 170));
    if (art === 'staunt' && da.length > 1) setTimeout(() => laut.applaus(), 900);
  }
  update(dt: number, frei: boolean, minispiel: boolean) {
    if (minispiel) { if (this.ball.inHand) this.ball.weg(); if (this.spieler.hocke) this.spieler.duck(); }
    this.frei = frei; this.echoIn -= dt; if (!frei && this.offen) this.schalte(false);
    const f = this.spieler.figur;
    if (this.gesteBis > 0 && (this.gesteBis -= dt) <= 0 && f.tat && !this.spieler.inPose && ALLE.some((x) => x.id === f.tat!.name && x.art === 'geste')) f.tat = undefined; // Gesten in Schleife enden von selbst
    if (f.tat?.name === 'klatschen') { this.klatschIn -= dt; if (this.klatschIn <= 0) { this.klatschIn = 0.28; laut.klatsch(); } }
    this.ball.update(dt, this.eingabe.ballHalten, frei);
    const k = document.getElementById('ballknopf')!, an = frei && (this.ball.inHand || this.ball.nah); if (k.classList.contains('an') !== an) k.classList.toggle('an', an);
    const h = document.getElementById('hocke')!; if (h.classList.contains('aktiv') !== this.spieler.hocke) h.classList.toggle('aktiv', this.spieler.hocke);
  }
}
