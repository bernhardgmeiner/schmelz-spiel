// Probestück „Der offene Abend“ (?paket=abend): Die Bibliothek ist finster. Jede gelöste Aufgabe macht dort Licht und hängt als
// Tafel an der Wand. Zum Schluss kommt ein Gast und fragt zuerst nach dem, was beim ersten Versuch danebenging.
// Alles hier ist frei erfunden, auch die Personen.

import * as THREE from 'three';
import type { Aufgabe } from '../aufgaben/daten';
import { inSprache } from '../aufgaben/daten';
import type { Fortschritt } from '../fortschritt';
import { beiSprachwechsel, fachName, l, sprache } from '../i18n';
import { setzeStunde, speichere, stand } from '../kern/stand';
import { ABEND } from '../kern/stueck';
import { klang } from '../kern/ton';
import { el, knopf, meldung, oeffneFenster } from '../ui/dom';
import { sagt, sprich, type Schritt } from '../ui/gespraech';
import { plaudere } from '../ui/rundgang';
import { bildflaeche, SCHRIFT } from '../welt/bauer';
import { baueFigur, bewege, eiltMit } from '../welt/figur2';
import { BODEN } from '../welt/masse';
import { gemeinsam } from '../welt/stoffe';
import { Geschichte } from './geschichte';
import { BLICK, BRANDL_ORTE, CHARAKTERE, type Charakter, type P3, type Zweisprachig } from './orte';
import type { Bewohner, Station } from './stationen';

const z = (de: string, en: string): Zweisprachig => ({ de, en });

/** Was der Gast zu einer Tafel wissen will. Die erste Antwort ist die richtige, gezeigt werden sie gemischt. */
interface Nachfrage { frage: Zweisprachig; antworten: [Zweisprachig, Zweisprachig, Zweisprachig]; danke: Zweisprachig }
interface Stueck { aufgabe: Aufgabe; nachfrage: Nachfrage; tafel: { x: number; z: number; blick: number }; gast: [number, number]; /** Dort steht man beim Reden: Hinter dem Gast ist dann die Tafel zu sehen, und die Kamera hat hinter einem Platz vor den Regalen */ ich: [number, number]; lampe: number }

const aufgabe = (a: Partial<Aufgabe> & Pick<Aufgabe, 'id' | 'typ' | 'fach' | 'ort'>): Aufgabe => ({
  pakete: ['abend'], sprache: 'de', figur: '', frage: '', antworten: [], richtig: [], medien: '', hinweis: '', punkte: 10, quelle: '', titel: '', wissen: '', stufe: '', ...a,
});

const NORD = 0.5, SUED = 6.74;
const STUECKE: Stueck[] = [
  {
    aufgabe: aufgabe({
      id: 'abend-1', typ: 'reihenfolge', fach: 'Geschichte', ort: 'bibliothek-1', titel: 'Vom Ton zum Schirm', frage: 'Worauf haben Menschen gelesen? Ordne von alt nach neu.',
      antworten: ['Tontafel', 'Papyrusrolle', 'Gedrucktes Buch', 'E-Book'], hinweis: 'Papyrus wächst am Nil, Ton gibt es fast überall. Mit Ton haben die Menschen angefangen.',
      wissen: 'Keilschrift auf Tontafeln gab es schon um 3300 v. Chr., beschriebenen Papyrus rund 700 Jahre später. Papier kommt aus China und ist viel jünger.',
      en: { titel: 'From clay to screen', frage: 'What have people read from? Put these in order, oldest first.', antworten: ['Clay tablet', 'Papyrus scroll', 'Printed book', 'E-book'], hinweis: 'Papyrus grows along the Nile, clay is found almost everywhere. Clay is where people started.', wissen: 'Cuneiform on clay tablets goes back to about 3300 BC. Written papyrus came some 700 years later. Paper comes from China and is much younger.' },
    }),
    nachfrage: {
      frage: z('Meine Tochter sagt, die Ägypter haben das Papier erfunden. Stimmt das?', 'My daughter says the Egyptians invented paper. Is that right?'),
      antworten: [z('Nein, die hatten Papyrus. Papier kommt aus China.', 'No, they had papyrus. Paper comes from China.'), z('Ja, Papyrus und Papier sind dasselbe.', 'Yes, papyrus and paper are the same thing.'), z('Nein, das erste Papier waren Tontafeln.', 'No, the first paper was clay tablets.')],
      danke: z('Dann muss ich daheim etwas richtigstellen. Sie wird sich freuen, sie streitet gern.', 'Then I’ve got something to put right at home. She’ll be pleased, she loves a good argument.'),
    },
    tafel: { x: 25.35, z: SUED, blick: Math.PI }, gast: [25.12, 5.15], ich: [24.72, 3.75], lampe: 0,
  },
  {
    aufgabe: aufgabe({
      id: 'abend-2', typ: 'zahl', fach: 'Deutsch', ort: 'bibliothek-2', titel: 'Die lange Nummer', frage: 'Fast jedes neue Buch hat auf der Rückseite eine ISBN, damit man es überall findet. Wie viele Ziffern hat sie heute?',
      richtig: ['13'], einheit: 'Ziffern', hinweis: 'Nimm ein Buch aus deiner Schultasche und zähl nach. Die Bindestriche zählen nicht.',
      wissen: 'Seit 1. Jänner 2007 hat eine ISBN 13 Ziffern. Davor waren es zehn Stellen, und die letzte konnte auch ein X sein.',
      en: { titel: 'The long number', frage: 'Nearly every new book has an ISBN on the back so that you can find it anywhere. How many digits does it have today?', einheit: 'digits', hinweis: 'Take a book out of your school bag and count. Hyphens don’t count.', wissen: 'Since 1 January 2007 an ISBN has had 13 digits. Before that it had ten characters, and the last one could be an X.' },
    }),
    nachfrage: {
      frage: z('Ich hab daheim einen Roman, da hat die Nummer nur zehn Stellen. Ist das ein Druckfehler?', 'I’ve got a novel at home, and its number has only ten digits. Is that a misprint?'),
      antworten: [z('Nein, der ist vor 2007 erschienen.', 'No, it came out before 2007.'), z('Ja, es waren immer schon 13.', 'Yes, it’s always been 13.'), z('Nein, Romane haben immer zehn.', 'No, novels always have ten.')],
      danke: z('Stimmt, den hab ich noch als Schülerin gekauft. Jetzt fühle ich mich alt.', 'True, I bought it when I was still at school. Now I feel old.'),
    },
    tafel: { x: 28.0, z: NORD, blick: 0 }, gast: [28.35, 1.68], ich: [28.1, 2.9], lampe: 1,
  },
  {
    aufgabe: aufgabe({
      id: 'abend-3', typ: 'multiple_choice', fach: 'Englisch', ort: 'bibliothek-3', titel: 'Borrow oder lend?', frage: 'Can I ___ this book from you until Friday?',
      antworten: ['lend', 'borrow', 'give'], richtig: ['borrow'], hinweis: 'Schau auf das Wort „from“: Das Buch kommt zu dir.',
      wissen: 'Wer etwas bekommt, sagt borrow: I borrow a book from you. Wer es hergibt, sagt lend: I lend you a book.',
      en: { titel: 'Borrow or lend?', hinweis: 'Look at the word “from”: the book is coming to you.', wissen: 'If you get something, you borrow it: I borrow a book from you. If you hand it over, you lend it: I lend you a book.' },
    }),
    nachfrage: {
      frage: z('Und umgekehrt? Wenn ich dir mein Buch gebe, sag ich dann: I borrow you my book?', 'What about the other way round? If I give you my book, do I say: I borrow you my book?'),
      antworten: [z('Nein: I lend you my book.', 'No: I lend you my book.'), z('Ja, borrow passt immer.', 'Yes, borrow always works.'), z('Nein: I give you my book from you.', 'No: I give you my book from you.')],
      danke: z('Lend. Das hab ich dreißig Jahre lang falsch gesagt, und niemand hat etwas gesagt.', 'Lend. I’ve been getting that wrong for thirty years, and nobody ever told me.'),
    },
    tafel: { x: 31.3, z: NORD, blick: 0 }, gast: [31.0, 1.68], ich: [31.07, 2.9], lampe: 2,
  },
];
export const ABEND_AUFGABEN = STUECKE.map((s) => s.aufgabe);

/** Start im Verteiler Ost, mit Blick auf Frau Brandl und die finstere Bibliothek */
export const ABEND_START: { ort: P3; blick: number } = { ort: [18.1, BODEN, 3.35], blick: BLICK.O };
const TUER: [number, number] = [21.0, 3.35];
if (ABEND) {
  setzeStunde(23, 19.3);
  BRANDL_ORTE.vorplatz = { ort: [20.75, BODEN, 2.35], blick: BLICK.W };
  // Ms Novak hat an diesem Abend anderswo zu tun, sonst stünde sie allein im Finstern
  const n = CHARAKTERE.find((c) => c.id === 'novak')!; n.ort = [17.4, BODEN, -4.1]; n.blick = BLICK.N; n.bereich = 'speise';
}

const GAST: Charakter = {
  id: 'gast', name: 'Frau Lindner', rolle: z('Gast', 'Guest'), bereich: 'bibliothek', ort: [TUER[0], BODEN, TUER[1]], blick: BLICK.O,
  aussehen: { haut: 0xf0c4a0, haar: 0x5a3823, frisur: 'lang', jacke: 0x7a4a3a, hose: 0x2d3444, schal: 0x2f9c95 },
};

export const ABEND_TEXTE = {
  marke: z('Probestück in der Bibliothek', 'Sample in the library'),
  titel: z('Der offene Abend', 'Open Evening'),
  unter: z('Drei Aufgaben, drei Tafeln, ein Gast', 'Three tasks, three boards, one guest'),
  vorspann: z('Am Abend kommen Gäste, und in der Bibliothek ist es noch finster. Jede Aufgabe, die du löst, macht dort Licht und hängt als Tafel an der Wand.', 'Guests are coming this evening, and the library’s still in the dark. Every task you solve lights up part of it and goes up on the wall as a board.'),
};

// ---------------------------------------------------------------- Tafeln
const BREIT = 1.1, HOCH = 1.56;
/** Zeichnet die Tafel zu einer Aufgabe. Sie nimmt nur, was in jeder Aufgabe steht; mit Material von Lehrkräften ginge das genauso. */
function maleTafel(a0: Aufgabe, g: CanvasRenderingContext2D, w: number, h: number) {
  const a = inSprache(a0, sprache()), r = w * 0.085, b = w - 2 * r, TINTE = '#05101a', AKZENT = '#a5320f', LEISE = '#1f2b35';
  const schreibe = (text: string, x: number, y: number, breit: number, gr: number, o: { dick?: number; farbe?: string; mal?: number; malen?: boolean } = {}) => {
    g.font = `${o.dick ?? 500} ${gr}px ${SCHRIFT}`; g.fillStyle = o.farbe ?? TINTE; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const zeilen = ['']; for (const wort of text.split(' ')) { const n = zeilen[zeilen.length - 1]; if (n && g.measureText(`${n} ${wort}`).width > breit) zeilen.push(wort); else zeilen[zeilen.length - 1] = n ? `${n} ${wort}` : wort; }
    if (o.malen !== false) zeilen.forEach((s, i) => g.fillText(s, x, y + i * gr * (o.mal ?? 1.28)));
    return zeilen.length * gr * (o.mal ?? 1.28);
  };
  g.fillStyle = '#d6cfc0'; g.fillRect(0, 0, w, h); g.fillStyle = TINTE; g.fillRect(0, 0, w, h * 0.022);
  let y = h * 0.085; schreibe(fachName(a.fach), r, y, b, w * 0.046, { dick: 750, farbe: AKZENT });
  y += w * 0.1; y += schreibe(a.titel, r, y, b, w * 0.09, { dick: 750, mal: 1.1 });
  const satz = a.typ === 'multiple_choice' && a.frage.includes('___'); // Der Satz mit der Lücke steht weiter unten groß da, die Frage wäre doppelt
  y += w * 0.005; if (!satz) y += schreibe(a.frage, r, y, b, w * 0.05, { dick: 550, farbe: LEISE }) + w * 0.02; else y += w * 0.04;
  // Das Wissen steht unten, dazwischen gehört der Platz der Lösung
  const wGr = w * 0.05, wH = schreibe(a.wissen, r, 0, b, wGr, { dick: 550, malen: false }), unten = h - h * 0.05 - wH; g.fillStyle = '#9d9583'; g.fillRect(r, unten - wGr * 1.5, b, 2);
  schreibe(a.wissen, r, unten + wGr * 0.2, b, wGr, { dick: 550 });
  const oben = y, platz = unten - wGr * 2 - oben;
  if (a.typ === 'reihenfolge') {
    const n = a.antworten.length, s = platz / n, x = r + w * 0.045; g.strokeStyle = AKZENT; g.lineWidth = w * 0.008; g.beginPath(); g.moveTo(x, oben + s * 0.5); g.lineTo(x, oben + s * (n - 0.5)); g.stroke();
    a.antworten.forEach((t, i) => {
      const m = oben + s * (i + 0.5), k = w * 0.042; g.fillStyle = AKZENT; g.beginPath(); g.arc(x, m, k, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = `700 ${k * 1.15}px ${SCHRIFT}`; g.textAlign = 'center'; g.fillText(String(i + 1), x, m + k * 0.4); schreibe(t, x + w * 0.085, m + w * 0.022, b - w * 0.12, w * 0.062, { dick: 650 });
    });
  } else if (satz) {
    const [vor, nach] = a.frage.split('___'), gr = w * 0.092, wort = a.richtig[0]; let x = r, zy = oben + gr * 1.5;
    for (const [t, neu] of [...vor.trim().split(' ').map((s) => [s, false] as const), [wort, true] as const, ...nach.trim().split(' ').map((s) => [s, false] as const)]) {
      g.font = `${neu ? 750 : 550} ${gr}px ${SCHRIFT}`; g.textAlign = 'left'; const br = g.measureText(t).width; if (x + br > r + b) { x = r; zy += gr * 1.42; }
      if (neu) { g.fillStyle = '#ffd98a'; g.beginPath(); g.roundRect(x - gr * 0.12, zy - gr * 0.92, br + gr * 0.24, gr * 1.24, gr * 0.14); g.fill(); }
      g.fillStyle = neu ? '#8f3214' : TINTE; g.fillText(t, x, zy); x += br + gr * 0.3;
    }
  } else {
    const wert = a.richtig.join(', ').replace(/±.*/, ''); let gr = w * 0.42; do { g.font = `750 ${gr}px ${SCHRIFT}`; gr *= 0.94; } while (g.measureText(wert).width > b || gr > platz * 0.95);
    g.fillStyle = AKZENT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(wert, r - gr * 0.03, oben + platz / 2 + gr * 0.05); const br = g.measureText(wert).width;
    if (a.einheit) schreibe(a.einheit, r + br + w * 0.03, oben + platz / 2 + gr * 0.36, b, w * 0.075, { dick: 650 });
  }
}
const mischung = (n: number) => [[1, 0, 2], [2, 1, 0], [1, 2, 0]][n % 3];

interface Hang { s: Stueck; gruppe: THREE.Group; blatt: THREE.Mesh; faellt: number }
const MITTE = BODEN + 1.76;

// ---------------------------------------------------------------- Ablauf
export class Abend extends Geschichte {
  private tafeln: Hang[] = [];
  private licht = [0, 0, 0];
  private gast: Bewohner | null = null;
  /** Schon beim Laden gebaut, sonst käme sie in ihrer groben ersten Fassung zur Tür herein */
  private figur = baueFigur({ ...GAST.aussehen, koerper: 'ew', alter: 40, art: 'w' }, 0.75);
  private weg: [number, number][] = [];
  private phase = 0;
  private tempo = 0;
  private uhr = 0;
  /** Solange eine Tafel aufgeht, schaut die Kamera hin */
  blick: { ort: THREE.Vector3; ziel: THREE.Vector3; rest: number } | null = null;
  /** Bei wie vielen Tafeln der Gast ein zweites Mal hinschauen musste */
  private nochmals = 0;

  constructor(private o: { szene: THREE.Scene; stationen: () => Station[]; fortschritt: Fortschritt; bewohner: Bewohner[]; nachher: () => void; regie: ConstructorParameters<typeof Geschichte>[4]; lichtNeu: () => void; /** Mit kurzer Blende an diese Stelle, Blick zum Punkt */ stelle: (ort: [number, number], zu: [number, number], dann: () => void) => void; vonVorn: () => void }) {
    super(false, o.stationen, o.fortschritt.istGeloest, o.nachher, o.regie, null);
    for (const s of STUECKE) {
      const gruppe = new THREE.Group(), blatt = bildflaeche(BREIT, HOCH, (g, w, h) => maleTafel(s.aufgabe, g, w, h), 640);
      const leiste = bildflaeche(BREIT + 0.06, 0.045, (g, w, h) => { g.fillStyle = '#7d5f40'; g.fillRect(0, 0, w, h); }), schnur = (x: number) => { const m = bildflaeche(0.008, 1.2, (g, w, h) => { g.fillStyle = '#3a3a38'; g.fillRect(0, 0, w, h); }); m.position.set(x, HOCH / 2 + 0.61, 0.004); return m; };
      leiste.position.set(0, HOCH / 2 + 0.01, 0.012); blatt.position.z = 0.006;
      gruppe.add(blatt, leiste, schnur(-BREIT * 0.4), schnur(BREIT * 0.4));
      gruppe.position.set(s.tafel.x, MITTE, s.tafel.z); gruppe.rotation.y = s.tafel.blick; o.szene.add(gruppe);
      beiSprachwechsel(() => { const neu = bildflaeche(BREIT, HOCH, (g, w, h) => maleTafel(s.aufgabe, g, w, h), 640), m = blatt.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.map = (neu.material as THREE.MeshLambertMaterial).map; neu.geometry.dispose(); });
      this.tafeln.push({ s, gruppe, blatt, faellt: this.da(s) ? 1 : 0 });
    }
    this.figur.gruppe.position.set(16.9, BODEN, 1.9); this.figur.gruppe.visible = false; o.szene.add(this.figur.gruppe); if (stand.einst.qualitaet !== 'niedrig') void eiltMit(this.figur);
    STUECKE.forEach((s) => { this.licht[s.lampe] = this.da(s) ? 1 : 0; });
    gemeinsam.uAbend.value.fromArray(this.licht);
    if (this.alles && !this.durch) this.holeGast(true);
  }

  private da = (s: Stueck) => this.o.fortschritt.istGeloest(s.aufgabe.id);
  private get alles() { return STUECKE.every(this.da); }
  private gefragt = (s: Stueck) => stand.gesprochen.includes(`gast:${s.aufgabe.id}`);
  /** Der Gast hat alle drei Tafeln gesehen */
  private get durch() { return STUECKE.every(this.gefragt); }
  private get aus() { return stand.gesprochen.includes('ende'); }
  /** Zuerst das, was am meisten Versuche gebraucht hat */
  private get reihe(): Stueck[] { return STUECKE.map((s, i) => ({ s, i, v: this.versuche(s) })).sort((a, b) => b.v - a.v || a.i - b.i).map((x) => x.s); }
  private versuche(s: Stueck) { const x = this.o.fortschritt.geloest[s.aufgabe.id]; return x ? x.versuche + (x.gezeigt ? 5 : 0) : 0; }
  private get naechstes() { return this.reihe.find((s) => !this.gefragt(s)); }

  override ziel(pos: { x: number; y: number; z: number }): { text: string; unter: string; ort: P3 | null } {
    const wo = l(z('Bibliothek', 'Library')), brandl = this.o.bewohner.find((b) => b.c.id === 'brandl')!.c;
    if (!stand.gesprochen.includes('brandl')) return { text: l(z('Mit Frau Brandl reden', 'Talk to Frau Brandl')), unter: l(z('Vor der Bibliothek', 'Outside the library')), ort: brandl.ort };
    if (!this.alles) {
      const offen = this.o.stationen().filter((s) => !this.o.fortschritt.istGeloest(s.aufgabe.id)).sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never))[0], n = STUECKE.filter(this.da).length;
      return { text: l(z('Bibliothek herrichten', 'Get the library ready')), unter: l(z(`${n} von 3 Tafeln hängen`, `${n} of 3 boards are up`)), ort: offen ? (offen.pos.toArray() as P3) : null };
    }
    const n = this.naechstes;
    if (n) return { text: l(z('Frau Lindner die Tafeln zeigen', 'Show Frau Lindner the boards')), unter: sprache() === 'de' ? `„${n.aufgabe.titel}“` : `“${inSprache(n.aufgabe, 'en').titel}”`, ort: [n.gast[0], BODEN, n.gast[1]] };
    if (!this.aus) return { text: l(z('Mit Frau Brandl reden', 'Talk to Frau Brandl')), unter: l(z('Vor der Bibliothek', 'Outside the library')), ort: brandl.ort };
    return { text: l(z('Der Abend ist vorbei', 'The evening is over')), unter: wo, ort: null };
  }
  override ruft(id: string) { return id === 'brandl' ? !stand.gesprochen.includes('brandl') || (this.durch && !this.aus) : id === 'gast' && !!this.naechstes; }
  private merke(k: string) { if (!stand.gesprochen.includes(k)) stand.gesprochen.push(k); speichere(); this.o.nachher(); }

  override rede = (c: Charakter) => {
    if (c.id === 'gast') { this.fuehrung(c); return; }
    if (c.id === 'novak') { sprich(c, [sagt(z('Geh du ruhig in die Bibliothek. Ich schneide hier noch den Kuchen auf.', 'You go on to the library. I’m still cutting the cake here.'))]); return; }
    if (c.id !== 'brandl') { plaudere(c); return; }
    if (!stand.gesprochen.includes('brandl')) { sprich(c, ANFANG, () => { this.merke('brandl'); klang.fund(); meldung(l(z('Schlüsselbund', 'Bunch of keys')), l(z('Heute hast du Gangaufsicht.', 'You’re on corridor duty tonight.')), 'buch'); }); return; }
    if (!this.alles) { const n = 3 - STUECKE.filter(this.da).length; sprich(c, [sagt(n === 1 ? z('Eine Ecke ist noch finster. Dann können sie kommen.', 'One corner’s still dark. Then they can come.') : z(`${n} Tafeln fehlen noch. Geh nur hinein, die Schirme siehst du auch im Finstern.`, `${n} boards to go. Just walk in, you can see the screens even in the dark.`))]); return; }
    if (!this.durch) { sprich(c, [sagt(z('Sie wartet schon auf dich. Hab keine Angst vor ihren Fragen, sie fragt nur, was sie selbst nicht weiß.', 'She’s waiting for you. Don’t be afraid of her questions. She only asks what she doesn’t know herself.'))]); return; }
    if (this.aus) { sprich(c, [sagt(z('Geh heim, es ist spät. Ich sperre zu.', 'Go home, it’s late. I’ll lock up.'))], () => this.schluss()); return; }
    sprich(c, ENDE, () => { this.merke('ende'); this.schluss(); });
  };

  /** Eine Tafel nach der anderen: Der Gast fragt nach, eine falsche Antwort schickt beide noch einmal zur Tafel. */
  private fuehrung(c: Charakter) {
    const s = this.naechstes;
    if (s && !this.weg.length) this.o.stelle(s.ich, [this.gast!.pos.x, this.gast!.pos.z], () => this.fragt(c, s)); else if (!s) this.fragt(c, s);
  }
  private fragt(c: Charakter, s: Stueck | undefined) {
    if (!s) { sprich(c, [sagt(z('Danke dir. Ich schau mir das noch in Ruhe an.', 'Thank you. I’ll just have another quiet look round.'))]); return; }
    const erste = !STUECKE.some(this.gefragt), schwer = this.versuche(s) > 1, n = s.nachfrage, titel = inSprache(s.aufgabe, sprache()).titel, folge: Schritt[] = [];
    if (erste) folge.push(sagt(z('Guten Abend. Meine Tochter kommt im Herbst in die erste Klasse, darum schau ich mir alles genau an.', 'Good evening. My daughter’s starting here in autumn, so I’m having a good look at everything.')));
    folge.push(sagt(schwer ? z(`Bei der Tafel „${titel}“ hab ich selbst zuerst falsch geraten. Da frag ich gleich nach.`, `I got the board “${titel}” wrong myself at first. So let me ask about that one.`) : erste ? z(`Fangen wir bei „${titel}“ an?`, `Shall we start with “${titel}”?`) : z(`Und hier, „${titel}“.`, `And this one, “${titel}”.`)));
    folge.push(sagt(n.frage));
    let zweimal = false;
    const danke = sagt(n.danke), wahl = (): Schritt => ({ wahl: mischung(STUECKE.indexOf(s)).map((i) => ({ text: n.antworten[i], tu: () => { if (i) { zweimal = true; klang.falsch(); } else klang.richtig(); }, get folgt() { return i ? falsch() : [danke]; } })) // erst beim Antippen, sonst rufen sich die beiden endlos auf
    });
    const falsch = (): Schritt[] => { const a = s.aufgabe; return [sagt(z('Hm. Auf deiner Tafel steht das anders. Lesen wir noch einmal nach.', 'Hm. That’s not what your board says. Let’s read it again.')), sagt({ de: a.wissen, en: a.en?.wissen ?? a.wissen }, z('Die Tafel', 'The board')), wahl()]; };
    folge.push(wahl());
    sprich(c, folge, () => {
      if (zweimal) this.nochmals++;
      this.merke(`gast:${s.aufgabe.id}`);
      const w = this.naechstes; if (w) this.schicke(w); else this.verabschiede(c);
    });
  }
  private verabschiede(c: Charakter) {
    setTimeout(() => sprich(c, [
      sagt(this.nochmals ? z('Danke für die Führung. Dass wir einmal nachlesen mussten, macht nichts. Dafür hängen die Tafeln ja da.', 'Thank you for the tour. It doesn’t matter that we had to check something. That’s what the boards are for.') : z('Danke für die Führung. Du hast mir nichts vorgelesen, du hast es gewusst.', 'Thank you for the tour. You didn’t read anything out, you knew it.')),
      sagt(z('Ich geh jetzt zum Kuchen. Meine Tochter hat sicher schon das dritte Stück.', 'I’m off to find the cake. I’m sure my daughter’s on her third slice.')),
    ], () => { this.weg = [[25.2, 3.1], [22.8, 3.35], [19.4, 3.35], [17.0, 1.6]]; this.o.nachher(); }), 350);
  }

  override pruefeSeiten() {
    if (!this.alles || this.gast || this.durch) return;
    setTimeout(() => { klang.gong(); meldung(l(z('Halb acht', 'Half past seven')), l(z('Die Gäste kommen.', 'The guests are here.')), 'buch'); this.holeGast(false); }, 4200);
  }
  private holeGast(gleich: boolean) {
    const n = this.naechstes; if (this.gast || !n) return;
    const ort: P3 = gleich ? [n.gast[0], BODEN, n.gast[1]] : [16.9, BODEN, 1.9], f = this.figur;
    this.gast = { c: { ...GAST, ort }, f, pos: new THREE.Vector3(...ort), gruss: 0, daheim: { ort, blick: GAST.blick } };
    f.gruppe.position.copy(this.gast.pos); f.gruppe.rotation.y = GAST.blick; f.gruppe.visible = true;
    if (gleich) this.o.bewohner.push(this.gast); else this.schicke(n);
    this.o.nachher();
  }
  /** Gang im Norden der Regale (z 3,1) verbindet Tür und alle drei Tafeln */
  private schicke(s: Stueck) {
    const p = this.gast!.pos, w: [number, number][] = [];
    if (p.x < 21) w.push([19.2, 3.2], [22.9, 3.3]); else if (Math.abs(p.z - 3.1) > 0.3) w.push([p.x, 3.15]);
    if (Math.abs(s.gast[0] - p.x) > 0.6) w.push([s.gast[0], 3.15]);
    this.weg = [...w, s.gast];
  }

  /** Einmal je Bild */
  update(dt: number, zeit: number, zeigt: (p: THREE.Vector3) => boolean, ruhig: boolean) {
    // Licht und Tafel folgen der Lösung, mit einer kleinen Pause: Das Aufgabenfenster muss erst zu sein
    let anders = false;
    for (const t of this.tafeln) {
      if (this.da(t.s)) {
        if (t.faellt === 0) { this.uhr += dt; if (this.uhr < 0.7) continue; this.uhr = 0; klang.klick(); klang.tick(); setTimeout(() => klang.spur(), 500); this.schauHin(t); }
        const vor = this.licht[t.s.lampe]; t.faellt = ruhig ? 1 : Math.min(1, t.faellt + dt / 1.5);
        const an = Math.min(1, t.faellt / 0.35); this.licht[t.s.lampe] = an; if (an !== vor) { anders = true; if (an === 1) this.o.lichtNeu(); }
      }
      // Das Blatt rollt sich nach unten auf, sobald das Licht da ist
      const k = THREE.MathUtils.smoothstep(t.faellt, 0.35, 1); t.blatt.visible = k > 0; t.blatt.scale.y = Math.max(k, 0.001); t.blatt.position.y = ((1 - k) * HOCH) / 2;
      t.gruppe.visible = zeigt(t.gruppe.position);
    }
    if (this.blick && (this.blick.rest -= dt) <= 0) this.blick = null;
    if (anders) gemeinsam.uAbend.value.fromArray(this.licht);
    this.geh(dt, zeit, zeigt);
  }
  private schauHin(t: Hang) {
    const { x, z: zz } = t.gruppe.position, vor = t.s.tafel.blick ? -1 : 1, hoch = innerHeight > innerWidth, d = hoch ? 2.5 : 2.2;
    this.blick = { ort: new THREE.Vector3(x + (vor < 0 ? -0.62 : hoch ? 0 : 0.35), MITTE + 0.12, zz + vor * d), ziel: new THREE.Vector3(x, MITTE - 0.02, zz), rest: 3.4 };
  }
  private geh(dt: number, zeit: number, zeigt: (p: THREE.Vector3) => boolean) {
    const g = this.gast; if (!g) return;
    const liste = this.o.bewohner, i = liste.indexOf(g);
    if (!this.weg.length) { if (i < 0 && !this.durch) liste.push(g); if (this.durch && i < 0) { g.f.gruppe.visible = false; } return; }
    if (i >= 0) liste.splice(i, 1); // solange sie geht, dreht und bewegt sie niemand sonst
    const [x, zz] = this.weg[0], dx = x - g.pos.x, dz = zz - g.pos.z, d = Math.hypot(dx, dz), r = g.f.gruppe.rotation;
    if (d < 0.12) { this.weg.shift(); if (!this.weg.length) { this.tempo = 0; g.c.ort = g.pos.toArray() as P3; const s = this.naechstes; if (s) { r.y = Math.atan2(s.tafel.x - g.pos.x, s.tafel.z - g.pos.z) + Math.PI; g.daheim = { ort: g.c.ort, blick: r.y }; } bewege(g.f, 0, 0, zeit); } return; }
    const diff = Math.atan2(Math.sin(Math.atan2(dx, dz) + Math.PI - r.y), Math.cos(Math.atan2(dx, dz) + Math.PI - r.y)); r.y += Math.sign(diff) * Math.min(Math.abs(diff), 3.4 * dt);
    const letzte = this.weg.length === 1 ? Math.min(1, d / 0.7 + 0.25) : 1; this.tempo += THREE.MathUtils.clamp(1.3 * letzte - this.tempo, -3 * dt, 1.6 * dt);
    const s = Math.min(d, this.tempo * dt * THREE.MathUtils.clamp(1.2 - Math.abs(diff) * 0.6, 0.2, 1)); g.pos.x += (dx / d) * s; g.pos.z += (dz / d) * s; this.phase += s * 4.4;
    g.f.gruppe.position.copy(g.pos); g.f.gruppe.visible = zeigt(g.pos); bewege(g.f, this.phase, 0.8, zeit);
  }

  private schluss() {
    const w = oeffneFenster({ titel: l(z('Der Abend ist vorbei', 'The evening is over')), klasse: 'schmal' }), f = this.o.fortschritt;
    w.inhalt.append(el('p', '', l(z('Das war das Probestück: ein Raum von vielen. Drei Tafeln hängen, und du hast sie erklärt.', 'That was the sample: one room out of many. Three boards are up, and you’ve explained them all.'))),
      el('ul', 'abend-liste', ...STUECKE.map((s) => { const v = f.geloest[s.aufgabe.id]; return el('li', '', el('strong', '', inSprache(s.aufgabe, sprache()).titel), el('span', '', v?.gezeigt ? l(z('Lösung angeschaut', 'solution shown')) : (v?.versuche ?? 1) > 1 ? l(z(`${v!.versuche} Versuche`, `${v!.versuche} tries`)) : l(z('beim ersten Versuch', 'first try')))); })));
    w.fuss.append(knopf(l(z('Von vorn', 'Start again')), '', () => { w.schliessen(); this.o.vonVorn(); }, 'neu'), knopf(l(z('Noch umschauen', 'Look around')), 'haupt', w.schliessen));
  }
}

const ANFANG: Schritt[] = [
  sagt(z('Da bist du ja. Um halb acht kommen die Gäste, und da drin ist es noch finster.', 'There you are. The guests are coming at half past seven, and it’s still dark in there.')),
  sagt(z('Drei Stationen sind noch offen. Bist du mit einer fertig, lasse ich die Tafel dazu herunter und drehe dir dort das Licht auf. Das geht alles vom Schaltkasten aus.', 'There are still three stations to do. When you finish one, I’ll let down its board and switch the light on for you there. I can do it all from the control box.')),
  { wahl: [
    { text: z('Warum nicht gleich alle Lichter?', 'Why not switch on all the lights now?'), folgt: [sagt(z('Weil es dann nichts zu sehen gibt als leere Wände. Licht gibt es bei mir für etwas, das man herzeigen kann.', 'Because then all you’d see is empty walls. I switch the lights on when there’s something to show.'))] },
    { text: z('Und wenn ich etwas falsch mache?', 'What if I get something wrong?'), folgt: [sagt(z('Dann weißt du es nachher am besten. Und genau danach werden sie dich fragen, das war noch jedes Jahr so.', 'Then that’s the one you’ll know best afterwards. And that’s exactly what they’ll ask you about. It’s the same every year.'))] },
  ] },
  sagt(z('Da, der Schlüsselbund. Heute hast du Gangaufsicht.', 'Here, take the keys. You’re on corridor duty tonight.')),
];
const ENDE: Schritt[] = [
  sagt(z('So. Jetzt sitzen alle beim Kuchen, und hier ist es zum ersten Mal ruhig.', 'There. They’re all at the cake now, and it’s quiet in here for the first time.')),
  sagt(z('Die Tafeln lasse ich hängen. Morgen sollen die anderen sehen, was du gemacht hast.', 'I’m leaving the boards up. I want the others to see tomorrow what you’ve done.')),
  { wahl: [
    { text: z('Hier sind die Schlüssel.', 'Here are the keys.'), folgt: [sagt(z('Behalt sie. Das Labor ist auch noch finster.', 'Keep them. The lab’s still dark too.'))] },
    { text: z('Wer macht das sonst alles?', 'Who normally does all this?'), folgt: [sagt(z('Ich. Seit vielen Jahren, und meistens allein. Heute war es schöner. Die Schlüssel behältst du.', 'I do. I have for many years, and mostly on my own. Tonight was nicer. You keep the keys.'))] },
  ] },
];
