// „Der offene Abend“ (?paket=abend): Vier Räume sind finster. Jede gelöste Aufgabe macht dort Licht und hängt als Tafel im Raum.
// Hängen alle drei, kommt ein Gast und fragt zuerst nach dem, was am meisten Versuche gebraucht hat. Alle vier Gäste haben Ida gesehen,
// das Kind mit dem gelben Schal, und am Ende fehlt genau die. Texte und Orte stehen in abendstoff.ts, das Dunkel macht welt/stoffe.ts.
// Alles hier ist frei erfunden, auch die Personen.

import * as THREE from 'three';
import { inSprache } from '../aufgaben/daten';
import type { Fortschritt } from '../fortschritt';
import { l, sprache } from '../i18n';
import { setzeStunde, speichere, stand } from '../kern/stand';
import { ABEND } from '../kern/stueck';
import { klang } from '../kern/ton';
import { el, knopf, meldung, oeffneFenster } from '../ui/dom';
import { sagt, sprich, type Antwort, type Schritt } from '../ui/gespraech';
import { plaudere } from '../ui/rundgang';
import { baueFigur, bewege, eiltMit, type Figur, type FigurOpt } from '../welt/figur2';
import { BODEN } from '../welt/masse';
import { gemeinsam } from '../welt/stoffe';
import { IDA, IDA_KOERPER, RAEUME, type Abendraum, type Punkt2, type Stueck } from './abendstoff';
import { baueTafel, HOCH } from './abendtafel';
import { Geschichte, type Abendbuch } from './geschichte';
import { BLICK, BRANDL_ORTE, CHARAKTERE, type Charakter, type P3, type Zweisprachig } from './orte';
import type { Bewohner, Station } from './stationen';

const z = (de: string, en: string): Zweisprachig => ({ de, en });
const STUECKE: Stueck[] = RAEUME.flatMap((r) => r.stuecke);
const raumVon = (s: Stueck) => RAEUME.find((r) => r.stuecke.includes(s))!;
export const ABEND_AUFGABEN = STUECKE.map((s) => s.aufgabe);

/** Start im Verteiler Ost, mit Blick auf Frau Brandl und die finstere Bibliothek */
export const ABEND_START: { ort: P3; blick: number } = { ort: [18.1, BODEN, 3.35], blick: BLICK.O };
if (ABEND) {
  setzeStunde(23, 19.3);
  BRANDL_ORTE.vorplatz = { ort: [20.75, BODEN, 2.35], blick: BLICK.W };
  BRANDL_ORTE.atrium = { ort: [0.5, BODEN, 9.65], blick: BLICK.S };
  // Wer sonst in den vier Räumen unterrichtet, steht an diesem Abend draußen, sonst stünden alle allein im Finstern
  for (const { lehrkraft: k } of RAEUME) Object.assign(CHARAKTERE.find((c) => c.id === k.id)!, { ort: k.ort, blick: k.blick, bereich: k.bereich });
}

/** Wo die Gäste nach ihrer Runde im Atrium stehen, und wo die Lehrkräfte am Schluss dazukommen */
const IM_ATRIUM: Record<string, Punkt2> = {
  // Ida und ihre Mutter dicht bei Frau Brandl: Beim Schluss sieht man am Handy nur einen schmalen Ausschnitt
  ida: [-0.42, 9.6], lindner: [0.15, 8.0], berger: [-2.1, 7.7], haddad: [-1.7, 8.8], moser: [2.1, 8.1],
  novak: [2.0, 9.7], winkler: [3.5, 10.0], okafor: [-2.3, 10.0], yildiz: [-3.6, 9.9],
};
/** Hier steht man beim letzten Gespräch: hinter einem ist die Grube, da hat die Kamera Platz */
const FINALE: Punkt2 = [0.15, 10.9];
/** Alle schauen zu dieser Stelle. Ausgerechnet, weil von Hand gesetzte Winkel schon einmal seitenverkehrt waren. */
const zurMitte = ([x, zz]: Punkt2) => Math.atan2(x - FINALE[0], zz - FINALE[1]);

const mischung = (n: number) => [[1, 0, 2], [2, 1, 0], [1, 2, 0]][n % 3];

interface Hang { s: Stueck; gruppe: THREE.Group; blatt: THREE.Mesh; faellt: number }
interface Besuch { r: Abendraum; f: Figur; b: Bewohner; weg: Punkt2[]; danach: (() => void) | null; phase: number; tempo: number; da: boolean }
/** Mitte der Tafeln über dem Boden */
const MITTE = 1.76;

/** Weg im Raum: zur Gehlinie, an ihr entlang, von ihr weg. So geht niemand durch Tische. */
function entlang(linie: Punkt2[], von: Punkt2, nach: Punkt2): Punkt2[] {
  const naechst = (p: Punkt2) => { let best = { d: 1e9, s: 0, i: 0, q: linie[0] }; for (let i = 0, s0 = 0; i + 1 < linie.length; i++) { const [a, b] = [linie[i], linie[i + 1]], lx = b[0] - a[0], lz = b[1] - a[1], len = Math.hypot(lx, lz), t = THREE.MathUtils.clamp(((p[0] - a[0]) * lx + (p[1] - a[1]) * lz) / (len * len), 0, 1), q: Punkt2 = [a[0] + lx * t, a[1] + lz * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best.d) best = { d, s: s0 + t * len, i, q }; s0 += len; } return best; };
  const a = naechst(von), b = naechst(nach), ecken: Punkt2[] = []; if (a.s < b.s) for (let i = a.i + 1; i <= b.i; i++) ecken.push(linie[i]); else for (let i = a.i; i > b.i; i--) ecken.push(linie[i]);
  return [a.q, ...ecken, b.q, nach].filter((p, i, alle) => { const v = i ? alle[i - 1] : von; return Math.hypot(p[0] - v[0], p[1] - v[1]) > 0.25 || i === alle.length - 1; });
}

// ---------------------------------------------------------------- Ablauf
export class Abend extends Geschichte {
  private tafeln: Hang[] = [];
  private licht = RAEUME.map(() => [0, 0, 0]);
  private besuche = new Map<string, Besuch>();
  private figuren = new Map<string, Figur>();
  private uhr = 0;
  /** Solange eine Tafel aufgeht, schaut die Kamera hin */
  blick: { ort: THREE.Vector3; ziel: THREE.Vector3; rest: number } | null = null;
  /** Bei wie vielen Tafeln ein Gast ein zweites Mal hinschauen musste, je Raum */
  private nochmals = new Map<string, number>();

  constructor(private o: { szene: THREE.Scene; stationen: () => Station[]; fortschritt: Fortschritt; bewohner: Bewohner[]; nachher: () => void; regie: ConstructorParameters<typeof Geschichte>[4]; lichtNeu: () => void; /** Mit kurzer Blende an diese Stelle, Blick zum Punkt */ stelle: (ort: P3, zu: Punkt2, dann: () => void) => void; vonVorn: () => void; /** Frau Brandl an ihren neuen Platz, mit Blende */ umstellen: () => void }) {
    super(false, o.stationen, o.fortschritt.istGeloest, o.nachher, o.regie, null);
    for (const s of STUECKE) {
      const { gruppe, blatt } = baueTafel(s.aufgabe), r = raumVon(s);
      gruppe.position.set(s.tafel.x, r.y + MITTE, s.tafel.z); gruppe.rotation.y = s.tafel.blick; o.szene.add(gruppe);
      this.tafeln.push({ s, gruppe, blatt, faellt: this.da(s) ? 1 : 0 });
    }
    RAEUME.forEach((r, i) => r.stuecke.forEach((s) => { this.licht[i][s.lampe] = this.da(s) ? 1 : 0; }));
    this.zeigeLicht();
    for (const r of RAEUME) { if (r.stuecke.some(this.da)) this.figur(r.gast, r.koerper); if (this.fertig3(r)) { if (this.durch(r)) this.insAtrium(r); else this.holeGast(r, true); } }
    if (RAEUME.filter(this.fertig3).length > 1) this.figur(IDA, IDA_KOERPER);
    if (this.alleDurch && !this.gesagt('ida')) this.holeIda(); if (this.gesagt('ida')) this.versammle();
  }

  private zeigeLicht() { this.licht.forEach((x, i) => gemeinsam.uAbend.value[i].fromArray(x)); }
  private da = (s: Stueck) => this.o.fortschritt.istGeloest(s.aufgabe.id);
  private gesagt = (k: string) => stand.gesprochen.includes(k);
  private gefragt = (s: Stueck) => this.gesagt(`gast:${s.aufgabe.id}`);
  /** Alle drei Tafeln hängen */
  private fertig3 = (r: Abendraum) => r.stuecke.every(this.da);
  private versuche(s: Stueck) { const x = this.o.fortschritt.geloest[s.aufgabe.id]; return x ? x.versuche + (x.gezeigt ? 5 : 0) : 0; }
  /** Zwei Tafeln je Raum: die mit den meisten Versuchen, bei Gleichstand der Reihe nach */
  private fragen(r: Abendraum): Stueck[] { return r.stuecke.map((s, i) => ({ s, i, v: this.versuche(s) })).sort((a, b) => b.v - a.v || a.i - b.i).slice(0, 2).map((x) => x.s); }
  private naechstes(r: Abendraum) { return this.fragen(r).find((s) => !this.gefragt(s)); }
  /** Der Gast ist mit dem Raum fertig und hat von Ida erzählt */
  private durch = (r: Abendraum) => this.gesagt(`spur:${r.id}`);
  private get alleDurch() { return RAEUME.every(this.durch); }
  private get aus() { return this.gesagt('abschluss'); }
  override get brandlOrt() { return this.alleDurch ? 'atrium' as const : 'vorplatz' as const; }

  override get abendbuch(): Abendbuch {
    return { spuren: RAEUME.map((r) => ({ wer: r.gast.name, text: r.ida, da: this.durch(r) })), raeume: RAEUME.map((r) => ({ name: r.name, tafeln: r.stuecke.filter(this.da).length, durch: this.durch(r) })) };
  }

  override ziel(pos: { x: number; y: number; z: number }): { text: string; unter: string; ort: P3 | null } {
    const brandl = this.o.bewohner.find((b) => b.c.id === 'brandl')!.c;
    if (!this.gesagt('brandl')) return { text: l(z('Mit Frau Brandl reden', 'Talk to Frau Brandl')), unter: l(z('Vor der Bibliothek', 'Outside the library')), ort: brandl.ort };
    if (!this.alleDurch) {
      // Wer wartet, geht vor, sofern man schon im selben Stock ist; sonst das Nächste
      const fern = (p: P3) => Math.hypot(p[0] - pos.x, p[2] - pos.z) + Math.abs(p[1] - pos.y) * 7;
      const gaeste = RAEUME.filter((r) => this.fertig3(r) && !this.durch(r)).map((r) => { const s = this.naechstes(r) ?? this.fragen(r)[1], ort: P3 = [s.gast[0], r.y, s.gast[1]]; return { d: fern(ort) - 12, ort, text: l(z(`${r.gast.name.replace('Herr ', 'Herrn ')} die Tafeln zeigen`, `Show ${r.gast.name} the boards`)), unter: l(r.name) }; });
      const offen = this.o.stationen().filter((s) => !this.o.fortschritt.istGeloest(s.aufgabe.id)).map((s) => { const r = RAEUME.find((q) => q.stuecke.some((x) => x.aufgabe.id === s.aufgabe.id))!, n = r.stuecke.filter(this.da).length, ort = s.pos.toArray() as P3; return { d: fern(ort), ort, text: l(z(`${r.name.de} herrichten`, `Get the ${r.name.en.toLowerCase()} ready`)), unter: l(z(`${n} von 3 Tafeln hängen`, `${n} of 3 boards are up`)) }; });
      const n = [...gaeste, ...offen].sort((a, b) => a.d - b.d)[0]; if (n) return n;
    }
    if (!this.gesagt('ida-ort')) return { text: l(z('Mit Frau Brandl reden', 'Talk to Frau Brandl')), unter: l(z('Sie steht im Atrium', 'She’s in the atrium')), ort: brandl.ort };
    if (!this.gesagt('ida')) return { text: l(z('Ida suchen', 'Look for Ida')), unter: l(z('Am Dachgarten', 'In the roof garden')), ort: IDA.ort };
    if (!this.aus) return { text: l(z('Mit Frau Brandl reden', 'Talk to Frau Brandl')), unter: l(z('Alle sind im Atrium', 'Everyone’s in the atrium')), ort: brandl.ort };
    return { text: l(z('Der Abend ist vorbei', 'The evening is over')), unter: l(z('Alle zwölf Tafeln hängen', 'All twelve boards are up')), ort: null };
  }
  override ruft(id: string) {
    if (id === 'brandl') return !this.gesagt('brandl') || (this.alleDurch && !this.gesagt('ida-ort')) || (this.gesagt('ida') && !this.aus);
    if (id === 'ida') return this.gesagt('ida-ort') && !this.gesagt('ida');
    const r = RAEUME.find((x) => x.gast.id === id); return !!r && this.fertig3(r) && !this.durch(r);
  }
  private merke(k: string) { if (!this.gesagt(k)) stand.gesprochen.push(k); speichere(); this.o.nachher(); }

  // ---------- Gespräche ----------
  override rede = (c: Charakter) => {
    const r = RAEUME.find((x) => x.gast.id === c.id), k = RAEUME.find((x) => x.lehrkraft.id === c.id);
    if (r) { if (this.durch(r)) sprich(c, [sagt(this.aus || this.gesagt('ida') ? DANACH[r.id] : BEIM_KUCHEN[r.id])]); else this.fuehrung(r); return; }
    if (k) { sprich(c, [sagt(this.fertig3(k) ? k.lehrkraft.nachher : k.lehrkraft.vorher)]); return; }
    if (c.id === 'ida') { this.idaRedet(c); return; }
    if (c.id in NEBENBEI) { sprich(c, [sagt(NEBENBEI[c.id])]); return; }
    if (c.id !== 'brandl') { plaudere(c, () => {}); return; }
    this.brandlRedet(c);
  };
  private brandlRedet(c: Charakter) {
    if (!this.gesagt('brandl')) { sprich(c, ANFANG, () => { this.merke('brandl'); klang.fund(); meldung(l(z('Schlüsselbund', 'Bunch of keys')), l(z('Heute hast du Gangaufsicht.', 'You’re on corridor duty tonight.')), 'buch'); }); return; }
    if (!this.alleDurch) {
      const finster = RAEUME.filter((r) => !this.fertig3(r)), wartet = RAEUME.find((r) => this.fertig3(r) && !this.durch(r)), n = finster.length;
      sprich(c, [sagt(wartet ? z(`${wartet.gast.name} wartet ${wartet.wo.de} auf dich. Hab keine Angst vor den Fragen.`, `${wartet.gast.name}’s waiting for you ${wartet.wo.en}. Don’t be afraid of the questions.`)
        : n === 4 ? z('Vier Räume, und du fängst an, wo du willst. Die Bibliothek ist gleich da hinter mir.', 'Four rooms, and you can start wherever you like. The library’s right behind me.')
        : z(`Noch finster: ${finster.map((r) => r.name.de).join(', ')}. Geh nur hinein, die Schirme siehst du auch im Finstern.`, `Still dark: ${finster.map((r) => r.name.en.toLowerCase()).join(', ')}. Just walk in, you can see the screens even in the dark.`))]);
      return;
    }
    if (!this.gesagt('ida-ort')) { this.woIstIda(c); return; }
    if (!this.gesagt('ida')) { sprich(c, [sagt(z('Der Dachgarten ist im 2. Stock in der Mitte. Ich bleib da, falls sie von selbst herunterkommt.', 'The roof garden’s in the middle of the second floor. I’ll stay here in case she comes down on her own.'))]); return; }
    if (this.aus) { sprich(c, [sagt(z('Geh heim, es ist spät. Ich sperre zu.', 'Go home, it’s late. I’ll lock up.'))], () => this.schluss()); return; }
    this.abschied(c);
  }

  /** Vier Leute haben Ida gesehen. Aus dem, was sie erzählt haben, ergibt sich der Ort. */
  private woIstIda(c: Charakter) {
    const nein = (text: Zweisprachig): Schritt[] => [sagt(text), sagt(z('Denk noch einmal nach. Es steht auch in deinen Notizen.', 'Think again. It’s in your notes, too.')), wahl()];
    const wahl = (): Schritt => ({ wahl: [
      { text: z('Im Speisesaal, beim Kuchen.', 'In the canteen, where the cake is.'), get folgt() { klang.falsch(); return nein(z('Dort ist es am lautesten. Ihre Mutter sagt, sie geht weg, wenn es laut wird.', 'That’s the noisiest place of all. Her mother says she goes off when it gets noisy.')); } },
      { text: z('Am Dachgarten.', 'In the roof garden.'), tu: () => klang.richtig(), folgt: [sagt(z('Hinaus, ohne hinauszugehen. Und Sterne. Natürlich!', 'Outside without leaving. And stars. Of course!')), sagt(z('Du hast die Schlüssel, geh du hinauf. Ich sag ihrer Mutter, dass wir sie gleich haben.', 'You’ve got the keys, so you go up. I’ll tell her mother we’ve nearly found her.'))] },
      { text: z('Im Turnsaal.', 'In the gym.'), get folgt() { klang.falsch(); return nein(z('Da sieht man höchstens Neonröhren und keinen einzigen Stern.', 'All you can see there is strip lights, not a single star.')); } },
    ] as Antwort[] });
    sprich(c, [
      sagt(z('Alle vier Räume sind hell, und die Leute reden über deine Tafeln. Nur eine fehlt: Ida.', 'All four rooms are lit, and people are talking about your boards. There’s just one person missing: Ida.')),
      sagt(z('Zehn Jahre, gelber Schal. Jeder von deinen Gästen hat sie gesehen, und jedem hat sie etwas anderes erzählt.', 'Ten years old, yellow scarf. Every one of your guests has seen her, and she told each of them something different.')),
      sagt(z('Wo suchen wir zuerst?', 'Where do we look first?')), wahl(),
    ], () => { this.merke('ida-ort'); this.holeIda(); });
  }
  private idaRedet(c: Charakter) {
    if (this.gesagt('ida')) { sprich(c, [sagt(z('Zwölf. Ich hab richtig gezählt.', 'Twelve. I counted right.'))]); return; }
    if (!this.gesagt('ida-ort')) { sprich(c, [sagt(z('Psst. Ich zähle.', 'Shh. I’m counting.'))]); return; }
    sprich(c, IDA_OBEN, () => this.o.stelle([FINALE[0], BODEN, FINALE[1]], [0.5, 9.65], () => {
      this.merke('ida'); this.versammle();
      const b = this.o.bewohner.find((x) => x.c.id === 'brandl')!; setTimeout(() => this.abschied(b.c), 700);
    }));
  }
  private abschied(c: Charakter) { sprich(c, ENDE, () => { this.merke('abschluss'); klang.siegel(); this.schluss(); }); }

  /** Eine Tafel nach der anderen: Der Gast fragt nach, eine falsche Antwort schickt beide noch einmal zur Tafel. */
  private fuehrung(r: Abendraum) {
    const s = this.naechstes(r), v = this.besuche.get(r.id)!;
    if (v.weg.length) return;
    if (!s) { this.verabschiede(r); return; }
    this.o.stelle([s.ich[0], r.y, s.ich[1]], [v.b.pos.x, v.b.pos.z], () => this.fragt(r, v.b.c, s));
  }
  private fragt(r: Abendraum, c: Charakter, s: Stueck) {
    const erste = !this.fragen(r).some(this.gefragt), schwer = this.versuche(s) > 1, n = s.nachfrage, titel = inSprache(s.aufgabe, sprache()).titel, folge: Schritt[] = [];
    if (erste) folge.push(sagt(r.gruss));
    folge.push(sagt(schwer ? (erste ? z(`Bei der Tafel „${titel}“ hab ich selbst zuerst falsch geraten. Da frag ich gleich nach.`, `I got the board “${titel}” wrong myself at first. So let me ask about that one.`) : z(`„${titel}“ ist auch nicht leicht. Da hab ich noch eine Frage.`, `“${titel}” isn’t easy either. I’ve got a question about it.`)) : erste ? z(`Fangen wir bei „${titel}“ an?`, `Shall we start with “${titel}”?`) : z(`Und hier, „${titel}“.`, `And this one, “${titel}”.`)));
    folge.push(sagt(n.frage));
    let zweimal = false;
    const danke = sagt(n.danke), wahl = (): Schritt => ({ wahl: mischung(STUECKE.indexOf(s)).map((i) => ({ text: n.antworten[i], tu: () => { if (i) { zweimal = true; klang.falsch(); } else klang.richtig(); }, get folgt() { return i ? falsch() : [danke]; } })) // erst beim Antippen, sonst rufen sich die beiden endlos auf
    });
    const falsch = (): Schritt[] => { const a = s.aufgabe; return [sagt(z('Hm. Auf deiner Tafel steht das anders. Lesen wir noch einmal nach.', 'Hm. That’s not what your board says. Let’s read it again.')), sagt({ de: a.wissen, en: a.en?.wissen ?? a.wissen }, z('Die Tafel', 'The board')), wahl()]; };
    folge.push(wahl());
    sprich(c, folge, () => {
      if (zweimal) this.nochmals.set(r.id, (this.nochmals.get(r.id) ?? 0) + 1);
      this.merke(`gast:${s.aufgabe.id}`);
      const w = this.naechstes(r), v = this.besuche.get(r.id)!; if (w) this.schicke(v, w); else setTimeout(() => this.verabschiede(r), 350);
    });
  }
  private verabschiede(r: Abendraum) {
    const v = this.besuche.get(r.id)!;
    sprich(v.b.c, [
      sagt(this.nochmals.get(r.id) ? z('Dass wir einmal nachlesen mussten, macht nichts. Dafür hängen die Tafeln ja da.', 'It doesn’t matter that we had to check something. That’s what the boards are for.') : z('Du hast mir nichts vorgelesen, du hast es gewusst.', 'You didn’t read anything out, you knew it.')),
      sagt(r.ab), sagt(r.ida),
    ], () => {
      const p = v.b.pos; v.weg = [...entlang(r.linie, [p.x, p.z], r.herein[r.herein.length - 1]), ...[...r.herein].reverse().slice(1)]; v.danach = () => this.insAtrium(r);
      this.merke(`spur:${r.id}`);
      const n = RAEUME.filter(this.durch).length;
      setTimeout(() => { klang.fund(); if (n === 4) { meldung(l(z('Frau Brandl sucht dich', 'Frau Brandl is looking for you')), l(z('Sie steht im Atrium.', 'She’s in the atrium.')), 'buch'); this.o.umstellen(); this.holeIda(); } else meldung(l(z(`${n} von 4 Räumen fertig`, `${n} of 4 rooms done`)), l(z('Etwas über Ida steht in deinen Notizen.', 'There’s something about Ida in your notes.')), 'buch'); }, 900);
    });
  }

  // ---------- Gäste ----------
  private figur(c: Charakter, koerper: Partial<FigurOpt>): Figur {
    // Schon bei der ersten Tafel gebaut, sonst käme der Gast in seiner groben ersten Fassung zur Tür herein
    let f = this.figuren.get(c.id); if (f) return f;
    f = baueFigur({ ...c.aussehen, ...koerper } as FigurOpt, 0.75); f.gruppe.position.set(...c.ort); f.gruppe.visible = false; this.o.szene.add(f.gruppe); if (stand.einst.qualitaet !== 'niedrig') void eiltMit(f);
    this.figuren.set(c.id, f); return f;
  }
  private setze(c: Charakter, f: Figur, ort: P3, blick: number): Bewohner {
    const liste = this.o.bewohner; let b = liste.find((x) => x.c.id === c.id);
    if (!b) { b = { c: { ...c }, f, pos: new THREE.Vector3(), gruss: 0, daheim: { ort, blick } }; liste.push(b); }
    b.c.ort = ort; b.c.blick = blick; b.c.bereich = ort[1] > 6 ? 'dach' : 'atrium'; b.pos.set(...ort); b.daheim = { ort, blick }; f.gruppe.position.copy(b.pos); f.gruppe.rotation.y = blick; f.gruppe.visible = true;
    return b;
  }
  private insAtrium(r: Abendraum) { const p = IM_ATRIUM[r.gast.id]; this.setze(r.gast, this.figur(r.gast, r.koerper), [p[0], BODEN, p[1]], zurMitte(p)); this.o.nachher(); }
  private holeIda() { if (!this.gesagt('ida')) this.setze(IDA, this.figur(IDA, IDA_KOERPER), IDA.ort, IDA.blick); }
  /** Zum Schluss stehen alle beisammen */
  private versammle() {
    const i = IM_ATRIUM.ida; this.setze(IDA, this.figur(IDA, IDA_KOERPER), [i[0], BODEN, i[1]], zurMitte(i));
    for (const { lehrkraft: k } of RAEUME) { const b = this.o.bewohner.find((q) => q.c.id === k.id), p = IM_ATRIUM[k.id]; if (b) this.setze(b.c, b.f, [p[0], BODEN, p[1]], zurMitte(p)); }
  }

  override pruefeSeiten() {
    for (const r of RAEUME) {
      if (!this.fertig3(r) || this.besuche.has(r.id) || this.durch(r)) continue;
      const erster = !this.besuche.size && !RAEUME.some(this.durch); this.besuche.set(r.id, null!); // vorgemerkt, damit niemand zweimal kommt
      setTimeout(() => { klang.gong(); meldung(erster ? l(z('Halb acht', 'Half past seven')) : l(z('Besuch', 'A visitor')), erster ? l(z('Die Gäste kommen.', 'The guests are here.')) : `${r.gast.name}, ${l(r.name)}`, 'buch'); this.holeGast(r, false); }, 4200);
    }
  }
  private holeGast(r: Abendraum, gleich: boolean) {
    if (this.besuche.get(r.id)) return; const n = this.naechstes(r) ?? this.fragen(r)[1];
    const [x, zz] = gleich ? n.gast : r.herein[0], f = this.figur(r.gast, r.koerper), c: Charakter = { ...r.gast, ort: [x, r.y, zz] };
    const v: Besuch = { r, f, b: { c, f, pos: new THREE.Vector3(x, r.y, zz), gruss: 0, daheim: { ort: c.ort, blick: c.blick } }, weg: [], danach: null, phase: 0, tempo: 0, da: false };
    this.besuche.set(r.id, v); f.gruppe.position.copy(v.b.pos); f.gruppe.rotation.y = r.gast.blick; f.gruppe.visible = true;
    if (gleich) this.kommtAn(v); else { v.weg = [...r.herein.slice(1), ...entlang(r.linie, r.herein[r.herein.length - 1], n.gast)]; }
    this.o.nachher();
  }
  private schicke(v: Besuch, s: Stueck) { const p = v.b.pos; v.weg = entlang(v.r.linie, [p.x, p.z], s.gast); v.danach = null; }
  private kommtAn(v: Besuch) {
    const g = v.b, s = this.naechstes(v.r), r = g.f.gruppe.rotation; g.c.ort = g.pos.toArray() as P3;
    if (s) r.y = Math.atan2(s.tafel.x - g.pos.x, s.tafel.z - g.pos.z) + Math.PI;
    g.daheim = { ort: g.c.ort, blick: r.y }; if (!this.o.bewohner.includes(g)) this.o.bewohner.push(g);
  }

  /** Einmal je Bild */
  update(dt: number, zeit: number, zeigt: (p: THREE.Vector3) => boolean, ruhig: boolean) {
    // Licht und Tafel folgen der Lösung, mit einer kleinen Pause: Das Aufgabenfenster muss erst zu sein
    let anders = false;
    for (const t of this.tafeln) {
      if (this.da(t.s)) {
        const r = raumVon(t.s), teil = this.licht[RAEUME.indexOf(r)];
        if (t.faellt === 0) { this.uhr += dt; if (this.uhr < 0.7) continue; this.uhr = 0; klang.klick(); klang.tick(); setTimeout(() => klang.spur(), 500); this.schauHin(t, r); this.figur(r.gast, r.koerper); if (RAEUME.filter(this.fertig3).length > 1) this.figur(IDA, IDA_KOERPER); }
        const vor = teil[t.s.lampe]; t.faellt = ruhig ? 1 : Math.min(1, t.faellt + dt / 1.5);
        const an = Math.min(1, t.faellt / 0.35); teil[t.s.lampe] = an; if (an !== vor) { anders = true; if (an === 1) this.o.lichtNeu(); }
      }
      // Das Blatt rollt sich nach unten auf, sobald das Licht da ist
      const k = THREE.MathUtils.smoothstep(t.faellt, 0.35, 1); t.blatt.visible = k > 0; t.blatt.scale.y = Math.max(k, 0.001); t.blatt.position.y = ((1 - k) * HOCH) / 2;
      t.gruppe.visible = zeigt(t.gruppe.position);
    }
    if (this.blick && (this.blick.rest -= dt) <= 0) this.blick = null;
    if (anders) this.zeigeLicht();
    for (const v of this.besuche.values()) if (v?.weg.length) this.geh(v, dt, zeit, zeigt);
  }
  private schauHin(t: Hang, r: Abendraum) {
    const { x, z: zz } = t.gruppe.position, w = t.s.tafel.blick, hoch = innerHeight > innerWidth, d = hoch ? 2.5 : 2.2, q = t.s.tafel.seite ?? (hoch ? 0 : 0.35), y = r.y + MITTE;
    this.blick = { ort: new THREE.Vector3(x + Math.sin(w) * d + Math.cos(w) * q, y + 0.12, zz + Math.cos(w) * d - Math.sin(w) * q), ziel: new THREE.Vector3(x, y - 0.02, zz), rest: 3.4 };
  }
  private geh(v: Besuch, dt: number, zeit: number, zeigt: (p: THREE.Vector3) => boolean) {
    const g = v.b, liste = this.o.bewohner, i = liste.indexOf(g); if (i >= 0) liste.splice(i, 1); // solange der Gast geht, dreht und bewegt ihn niemand sonst
    const [x, zz] = v.weg[0], dx = x - g.pos.x, dz = zz - g.pos.z, d = Math.hypot(dx, dz), r = g.f.gruppe.rotation;
    if (d < 0.12) { v.weg.shift(); if (!v.weg.length) { v.tempo = 0; bewege(g.f, 0, 0, zeit); if (v.danach) { v.danach(); v.danach = null; } else this.kommtAn(v); } return; }
    const soll = Math.atan2(dx, dz) + Math.PI - r.y, diff = Math.atan2(Math.sin(soll), Math.cos(soll)); r.y += Math.sign(diff) * Math.min(Math.abs(diff), 3.4 * dt);
    const letzte = v.weg.length === 1 && !v.danach ? Math.min(1, d / 0.7 + 0.25) : 1; v.tempo += THREE.MathUtils.clamp(1.3 * letzte - v.tempo, -3 * dt, 1.6 * dt);
    const s = Math.min(d, v.tempo * dt * THREE.MathUtils.clamp(1.2 - Math.abs(diff) * 0.6, 0.2, 1)); g.pos.x += (dx / d) * s; g.pos.z += (dz / d) * s; v.phase += s * 4.4;
    g.f.gruppe.position.copy(g.pos); g.f.gruppe.visible = zeigt(g.pos); bewege(g.f, v.phase, 0.8, zeit);
  }

  private schluss() {
    const w = oeffneFenster({ titel: l(z('Der Abend ist vorbei', 'The evening is over')), klasse: 'schmal' }), f = this.o.fortschritt, erste = STUECKE.filter((s) => { const v = f.geloest[s.aufgabe.id]; return v && !v.gezeigt && v.versuche <= 1; }).length;
    w.inhalt.append(el('p', '', l(z(`Zwölf Tafeln hängen, ${erste} davon auf Anhieb. Vier Gäste haben nachgefragt, und Ida ist wieder da.`, `Twelve boards are up, ${erste} of them at the first try. Four guests asked their questions, and Ida’s back.`))));
    for (const r of RAEUME) w.inhalt.append(el('h3', 'abend-raum', l(r.name)), el('ul', 'abend-liste', ...r.stuecke.map((s) => { const v = f.geloest[s.aufgabe.id]; return el('li', '', el('strong', '', inSprache(s.aufgabe, sprache()).titel), el('span', '', v?.gezeigt ? l(z('Lösung angeschaut', 'solution shown')) : (v?.versuche ?? 1) > 1 ? l(z(`${v!.versuche} Versuche`, `${v!.versuche} tries`)) : l(z('auf Anhieb', 'first try')))); })));
    w.fuss.append(knopf(l(z('Von vorn', 'Start again')), '', () => { w.schliessen(); this.o.vonVorn(); }, 'neu'), knopf(l(z('Noch umschauen', 'Look around')), 'haupt', w.schliessen));
  }
}

const ANFANG: Schritt[] = [
  sagt(z('Da bist du ja. Um halb acht kommen die Gäste, und vier Räume sind noch finster.', 'There you are. The guests are coming at half past seven, and four rooms are still dark.')),
  sagt(z('Die Bibliothek, das Klassenzimmer hinter dem Atrium und im 2. Stock der BIO-Saal und der Musiksaal. In jedem sind drei Stationen offen.', 'The library, the classroom behind the atrium, and on the second floor the biology room and the music room. There are three stations to do in each.')),
  sagt(z('Bist du mit einer fertig, lasse ich die Tafel dazu herunter und drehe dir dort das Licht auf. Das geht alles vom Schaltkasten aus.', 'When you finish one, I’ll let down its board and switch the light on for you there. I can do it all from the control box.')),
  { wahl: [
    { text: z('Warum nicht gleich alle Lichter?', 'Why not switch on all the lights now?'), folgt: [sagt(z('Weil es dann nichts zu sehen gibt als leere Wände. Licht gibt es bei mir für etwas, das man herzeigen kann.', 'Because then all you’d see is empty walls. I switch the lights on when there’s something to show.'))] },
    { text: z('Und wenn ich etwas falsch mache?', 'What if I get something wrong?'), folgt: [sagt(z('Dann weißt du es nachher am besten. Und genau danach werden sie dich fragen, das war noch jedes Jahr so.', 'Then that’s the one you’ll know best afterwards. And that’s exactly what they’ll ask you about. It’s the same every year.'))] },
  ] },
  sagt(z('Da, der Schlüsselbund. Heute hast du Gangaufsicht.', 'Here, take the keys. You’re on corridor duty tonight.')),
];

const IDA_OBEN: Schritt[] = [
  sagt(z('Psst. Da oben ist gerade ein Loch in den Wolken.', 'Shh. There’s a gap in the clouds up there right now.')),
  sagt(z('Ich hab mitgezählt. Zwölfmal ist im Haus ein Licht angegangen, eins nach dem anderen. Ich wollte wissen, wer das macht.', 'I’ve been counting. Twelve times a light’s come on in the building, one after another. I wanted to know who’s doing it.')),
  { wahl: [
    { text: z('Das war ich.', 'That was me.'), folgt: [sagt(z('Mit zwölf Aufgaben? Dann weißt du heute Abend zwölf Sachen mehr als heute Nachmittag.', 'With twelve tasks? Then tonight you know twelve more things than you did this afternoon.'))] },
    { text: z('Frau Brandl und ich.', 'Frau Brandl and I.'), folgt: [sagt(z('Die mit den Schlüsseln? Die hat mich nicht gesehen. Ich sie schon.', 'The one with the keys? She didn’t see me. But I saw her.'))] },
  ] },
  sagt(z('Unten ist es mir zu laut. Aber hier könnte ich im Herbst in der Pause sitzen, oder?', 'It’s too noisy for me downstairs. But I could sit here at break in autumn, couldn’t I?')),
  { wahl: [
    { text: z('Ja. Ich zeig dir die ruhigste Bank.', 'Yes. I’ll show you the quietest bench.'), folgt: [sagt(z('Gut. Dann komm ich in diese Schule.', 'Good. Then I’m coming to this school.'))] },
    { text: z('Komm, deine Mutter sucht dich.', 'Come on, your mother’s looking for you.'), folgt: [sagt(z('Die weiß doch, dass ich vorausgehe. Na gut. Gehst du mit?', 'But she knows I like to go ahead. All right then. Are you coming too?'))] },
  ] },
];

const FRAU_LINDNER = z('Frau Lindner', 'Frau Lindner'), IDA_NAME = z('Ida', 'Ida');
const ENDE: Schritt[] = [
  sagt(z('Ida! Wo warst du denn?', 'Ida! Where on earth were you?'), FRAU_LINDNER),
  sagt(z('Oben. Man kann hier hinaus, ohne hinauszugehen.', 'Upstairs. You can be outside here without leaving.'), IDA_NAME),
  sagt(z('So. Jetzt sind alle da, und zum ersten Mal heute Abend muss ich nirgends hin.', 'There. Everyone’s here now, and for the first time tonight there’s nowhere I have to be.')),
  sagt(z('Die Tafeln lasse ich hängen. Morgen sollen die anderen sehen, was du gemacht hast.', 'I’m leaving the boards up. I want the others to see tomorrow what you’ve done.')),
  { wahl: [
    { text: z('Hier sind die Schlüssel.', 'Here are the keys.'), folgt: [sagt(z('Behalt sie. Wer ein Kind findet, das alle suchen, darf auch aufsperren.', 'Keep them. Anyone who can find a child everyone’s looking for can be trusted to unlock a door.'))] },
    { text: z('Wer macht das sonst alles?', 'Who normally does all this?'), folgt: [sagt(z('Ich. Seit vielen Jahren, und meistens allein. Heute war es schöner. Die Schlüssel behältst du.', 'I do. I have for many years, and mostly on my own. Tonight was nicer. You keep the keys.'))] },
  ] },
];

/** Was die Gäste im Atrium sagen, wenn ihre Runde vorbei ist */
const BEIM_KUCHEN: Record<string, Zweisprachig> = {
  bibliothek: z('Ich wart hier auf Ida. Weit kann sie nicht sein.', 'I’m waiting for Ida here. She can’t be far away.'),
  klasse: z('Vier Zentimeter, zwei Kilometer. Ich rechne das gerade noch einmal durch.', 'Four centimetres, two kilometres. I’m just working it out again.'),
  labor: z('Setz dich einmal hin, du bist den ganzen Abend gelaufen. Das sag ich beruflich.', 'Sit down for a minute, you’ve been on your feet all evening. That’s my professional advice.'),
  musik: z('Gute Akustik habt ihr da in der Mitte. Da gehört eine Trompete hin.', 'You’ve got good acoustics in the middle here. It needs a trumpet.'),
};
const DANACH: Record<string, Zweisprachig> = {
  bibliothek: z('Sie hat mir die ganze Stiege herunter erklärt, warum sie hierher will. Danke fürs Suchen.', 'All the way down the stairs she was telling me why she wants to come here. Thank you for looking for her.'),
  klasse: z('Man kann also doch hinaus, ohne hinauszugehen. Wieder etwas gelernt.', 'So you can be outside without leaving. I’ve learned something new again.'),
  labor: z('Am Dach! An die frische Luft hab ich sie also selbst geschickt.', 'On the roof! So I was the one who sent her out into the fresh air.'),
  musik: z('Zwölf Lichter hat sie gezählt? Ich hab nur gemerkt, dass es hell war.', 'She counted twelve lights? All I noticed was that it was bright.'),
};
/** Wer an dem Abend anderswo Dienst hat */
const NEBENBEI: Record<string, Zweisprachig> = {
  sanja: z('Bei mir dürfen sie nachher auf die Slackline. Schick alle herüber, die nicht mehr sitzen können.', 'They can try the slackline here later. Send me everyone who can’t sit still any more.'),
  ferdl: z('Ich war damals auch bei so einem Abend. Da hat es Leberkäs gegeben, sonst weiß ich nichts mehr.', 'I went to an evening like this myself, back in the day. There was hot meat loaf. That’s all I can remember.'),
  pokorny: z('Von hier oben sieht man, wohin die Leute gehen. Immer zuerst dorthin, wo Licht ist.', 'From up here you can see where people go. Always to where the light is first.'),
};
