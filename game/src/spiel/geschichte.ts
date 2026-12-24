// Die Rahmengeschichte: sieben Siegel, eine Zeitkapsel. Alles frei erfunden.

import { l, t } from '../i18n';
import { el, knopf, meldung, oeffneFenster, symbol } from '../ui/dom';
import { klang } from '../kern/ton';
import { speichere, stand } from '../kern/stand';
import { bereich, CHARAKTERE, PUNKTE, type Charakter, type P3, type Zweisprachig } from './orte';
import type { Station } from './stationen';

export const WORT = 'SCHMELZ';

export interface Auftrag {
  /** Bereich und zugleich Bezeichnung des Siegels */
  id: string;
  figur: string;
  buchstabe: string;
  titel: Zweisprachig;
  gruss: Zweisprachig;
  warten: Zweisprachig;
  dank: Zweisprachig;
  danach: Zweisprachig;
}

export const AUFTRAEGE: Auftrag[] = [
  { id: 'bibliothek', figur: 'novak', buchstabe: 'S', titel: { de: 'Zwischen den Zeilen', en: 'Between the lines' },
    gruss: { de: 'Hello! Ein Siegel? Das benutze ich seit Jahren als Lesezeichen. Du bekommst es, wenn hier drei Stationen gelöst sind. Fair deal?', en: 'Hello! A seal? I’ve been using it as a bookmark for years. It’s yours once three stations in here are solved. Fair deal?' },
    warten: { de: 'Da fehlt noch etwas. Schau zwischen den Regalen nach.', en: 'Not quite there yet. Have a look between the shelves.' },
    dank: { de: 'Brilliant! Hier ist dein S. Wer genau liest, findet immer etwas.', en: 'Brilliant! Here’s your S. Read closely and you’ll always find something.' },
    danach: { de: 'Falls du ein Buch mitnehmen willst: Das dicke ist meistens das bessere.', en: 'If you want to borrow a book: the thick one is usually the better one.' } },
  { id: 'labor', figur: 'yildiz', buchstabe: 'C', titel: { de: 'Alles eine Frage der Reaktion', en: 'A matter of reaction' },
    gruss: { de: 'Vorsicht, das Blaue ist heiß! Das Siegel klebt an meinem Mikroskop. Löse drei Stationen, dann löse ich den Kleber.', en: 'Careful, the blue one is hot! The seal is stuck to my microscope. You solve three stations, I dissolve the glue.' },
    warten: { de: 'Ein gutes Experiment braucht drei Messungen. Du bist noch nicht so weit.', en: 'A good experiment needs three measurements. You’re not there yet.' },
    dank: { de: 'Sauber gearbeitet. Hier ist das C, wie Kohlenstoff.', en: 'Clean work. Here’s the C, as in carbon.' },
    danach: { de: 'Hände waschen nicht vergessen!', en: 'Don’t forget to wash your hands!' } },
  { id: 'klasse', figur: 'winkler', buchstabe: 'H', titel: { de: 'Die Rechnung geht auf', en: 'It all adds up' },
    gruss: { de: 'Das Siegel? Statistisch gesehen liegt es in meiner Schreibtischlade. Drei gelöste Stationen, und ich sperre auf.', en: 'The seal? Statistically speaking, it’s in my desk drawer. Three solved stations and I’ll unlock it.' },
    warten: { de: 'Drei brauche ich. Rechne nach, es sind noch zu wenige.', en: 'I need three. Do the maths, it’s still too few.' },
    dank: { de: 'Was zu beweisen war! Hier ist das H.', en: 'Quod erat demonstrandum! Here’s the H.' },
    danach: { de: 'Wusstest du, dass du heute wahrscheinlich schon über tausend Schritte gemacht hast?', en: 'Did you know you’ve probably taken more than a thousand steps today?' } },
  { id: 'musik', figur: 'okafor', buchstabe: 'M', titel: { de: 'Der richtige Ton', en: 'The right note' },
    gruss: { de: 'Psst, die Akustik! Das Siegel klemmt im Flügel und schnarrt beim tiefen C. Drei Stationen, dann holen wir es heraus.', en: 'Shh, the acoustics! The seal is stuck in the grand piano and rattles on the low C. Three stations and we’ll get it out.' },
    warten: { de: 'Schöner Anfang, aber das Stück ist noch nicht zu Ende.', en: 'A lovely opening, but the piece isn’t finished yet.' },
    dank: { de: 'Bravo! Hör mal, es schnarrt nicht mehr. Hier ist dein M.', en: 'Bravo! Listen, no more rattling. Here’s your M.' },
    danach: { de: 'Am Flügel gibt es ein Echo-Spiel. Traust du dich?', en: 'There’s an echo game at the piano. Do you dare?' } },
  { id: 'galerie', figur: 'pokorny', buchstabe: 'E', titel: { de: 'Spuren der Schmelz', en: 'Traces of the Schmelz' },
    gruss: { de: 'Willkommen in 700 Jahren Schmelz! Das Siegel ist Teil der Ausstellung. Zeig mir, dass du die Plakate gelesen hast: drei Stationen.', en: 'Welcome to 700 years of the Schmelz! The seal is part of the exhibition. Show me you’ve read the posters: three stations.' },
    warten: { de: 'Geschichte braucht Geduld. Lies noch ein Plakat.', en: 'History takes patience. Read one more poster.' },
    dank: { de: 'Ausgezeichnet. Du weißt jetzt mehr über diesen Ort als die meisten, die hier vorbeifahren. Hier ist das E.', en: 'Excellent. You now know more about this place than most people passing by. Here’s the E.' },
    danach: { de: 'Achte auf die Tafeln draußen. Zwölf gibt es insgesamt.', en: 'Keep an eye out for the signs outside. There are twelve in total.' } },
  { id: 'garten', figur: 'ferdl', buchstabe: 'L', titel: { de: 'Was hier wächst', en: 'What grows here' },
    gruss: { de: 'Servus! Mein Siegel hab ich beim Umgraben gefunden. Hilf mir bei drei Stationen, dann gehört’s dir.', en: 'Servus! I found my seal while digging. Help me with three stations and it’s yours.' },
    warten: { de: 'Gut Ding braucht Weile. Ein bisserl was fehlt noch.', en: 'Good things take time. There’s still a little to do.' },
    dank: { de: 'Fleißig, fleißig! Da hast dein L. Ein bisserl Erde klebt noch dran.', en: 'Well done! Here’s your L. There’s still a bit of soil on it.' },
    danach: { de: 'Die Bienen tun dir nichts, wenn du ihnen nichts tust.', en: 'The bees won’t bother you if you don’t bother them.' } },
  { id: 'turnsaal', figur: 'sanja', buchstabe: 'Z', titel: { de: 'Einwurf', en: 'Throw-in' },
    gruss: { de: 'Hey, gut dass du da bist! Das Siegel hängt an meiner Trillerpfeife. Drei Stationen im Turnsaal, dann fliegt es zu dir.', en: 'Hey, good to see you! The seal is on my whistle. Three stations in the gym and it’s coming your way.' },
    warten: { de: 'Noch nicht aufgeben! Drei brauch ich von dir.', en: 'Don’t give up! I need three from you.' },
    dank: { de: 'Stark! Fang: dein Z.', en: 'Strong! Catch: your Z.' },
    danach: { de: 'Freiwürfe kannst du hier üben, und auf der Universität Schmelz wartet die 400-Meter-Runde.', en: 'You can practise free throws here, and the 400-metre lap is waiting in the stadium.' } },
];

const BRANDL = {
  intro: [
    { de: 'Na endlich, da bist du ja! Ich bin Frau Brandl, die Schulwartin. Ich hab Schlüssel für 112 Türen. Aber oben am Dach steht etwas, das ich nicht aufkriege.', en: 'There you are at last! I’m Ms Brandl, the caretaker. I have keys for 112 doors. But there’s something on the roof I can’t open.' },
    { de: 'Eine Zeitkapsel aus 1973. Die ersten Schüler:innen hier haben sie verschlossen, mit sieben Siegeln. Auf jedem steht ein Buchstabe. Irgendwann haben Leute die Siegel mitgenommen.', en: 'A time capsule from 1973. The first students here locked it with seven seals. Each carries a letter. At some point people took the seals away.' },
    { de: 'Sieben Leute im Haus haben je eines. Aber umsonst rückt das niemand heraus. In jedem Bereich gibt es Stationen: Löse drei, dann rede mit der Person dort.', en: 'Seven people in the building have one each. But nobody gives theirs up for nothing. Every area has stations: solve three, then talk to the person there.' },
    { de: 'Mit der Karte findest du alles. Und wenn du ein goldenes Kipferl siehst: Nimm es mit, die sind vom Buffet. Viel Glück!', en: 'The map shows you everything. And if you see a golden Kipferl, take it, they’re from the snack bar. Good luck!' },
  ] as Zweisprachig[],
  unterwegs: { de: 'Und, wie läuft’s? Die Reihenfolge ist egal. Schau auf die Karte, wenn du nicht weiterweißt.', en: 'So, how’s it going? The order doesn’t matter. Check the map if you’re stuck.' },
  alle: { de: 'Sieben Siegel! Das hat noch niemand geschafft. Nimm den Lift hinter den Treppen im Atrium, ganz nach oben. Die Kapsel wartet.', en: 'Seven seals! Nobody has ever managed that. Take the lift behind the stairs in the atrium, all the way up. The capsule is waiting.' },
  ende: { de: 'Dass ich das noch erleben darf! Danke. Und falls du Zeit hast: Ein paar Kipferl liegen sicher noch herum.', en: 'I never thought I’d see the day! Thank you. And if you have time: there are surely a few Kipferl still lying around.' },
};

const BRIEF: Zweisprachig = {
  de: 'Schmelz, Juni 1973\n\nAn alle, die nach uns kommen!\n\nWir sind die Ersten hier. Es riecht noch nach Farbe, und der Turnsaal hallt. Wir wissen nicht, wie ihr lebt, ob ihr mit Raketen zur Schule fliegt oder immer noch zu spät kommt.\n\nAber eins haben wir im ersten Jahr gelernt: Allein kommt man durch die Tür, zusammen kommt man weiter. Sieben Siegel haben wir verteilt, damit ihr miteinander reden müsst, um das hier zu lesen.\n\nLegt etwas dazu und verschließt die Kapsel wieder.\n\nEure Schüler:innen von damals',
  en: 'Schmelz, June 1973\n\nTo everyone who comes after us!\n\nWe are the first ones here. It still smells of paint, and the gym echoes. We don’t know how you live, whether you fly to school by rocket or still arrive late.\n\nBut we learned one thing in our first year: alone you get through the door, together you get further. We gave away seven seals so that you would have to talk to each other to read this.\n\nAdd something of your own and lock the capsule again.\n\nThe students of back then',
};

export const figur = (id: string) => CHARAKTERE.find((c) => c.id === id)!;

export class Geschichte {
  constructor(public aktiv: boolean, private stationen: () => Station[], private istGeloest: (id: string) => boolean, private nachAenderung: () => void, private finale: () => void) {}

  zaehle(id: string): { geloest: number; noetig: number; gesamt: number } {
    const s = this.stationen().filter((x) => x.bereich === id);
    return { geloest: s.filter((x) => this.istGeloest(x.aufgabe.id)).length, noetig: Math.min(3, s.length), gesamt: s.length };
  }

  get alleSiegel() { return AUFTRAEGE.every((a) => stand.siegel.includes(a.id)); }

  /** Was als Nächstes zu tun ist: Text und Ziel für den Wegweiser. */
  ziel(pos: { x: number; y: number; z: number }): { text: string; unter: string; ort: P3 | null; stand?: [number, number] } {
    if (!this.aktiv) {
      const offen = this.stationen().filter((s) => !this.istGeloest(s.aufgabe.id)).sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never))[0];
      return offen ? { text: offen.aufgabe.titel || offen.aufgabe.fach || t().station, unter: bereichName(offen.bereich), ort: offen.pos.toArray() as P3 } : { text: t().alleGeloest, unter: '', ort: null };
    }
    if (!stand.gesprochen.includes('brandl')) return { text: t().reden('Frau Brandl'), unter: bereichName('vorplatz'), ort: figur('brandl').ort };
    if (stand.kapsel) return { text: l({ de: 'Die Schule gehört dir', en: 'The school is yours' }), unter: l({ de: 'Kipferl, Tafeln und Bestwerte warten', en: 'Kipferl, signs and records await' }), ort: null };
    if (this.alleSiegel) return { text: l({ de: 'Öffne die Zeitkapsel', en: 'Open the time capsule' }), unter: bereichName('dach'), ort: PUNKTE.kapsel };
    // Bereich, in dem man gerade ist oder der am nächsten liegt
    const offen = AUFTRAEGE.filter((a) => !stand.siegel.includes(a.id));
    const abst = (a: Auftrag) => { const o = figur(a.figur).ort; return Math.hypot(o[0] - pos.x, o[2] - pos.z) + Math.abs(o[1] - pos.y) * 4; };
    const a = offen.sort((x, y) => abst(x) - abst(y))[0];
    const z = this.zaehle(a.id);
    if (!stand.gesprochen.includes(a.figur) || z.geloest >= z.noetig) return { text: t().reden(figur(a.figur).name), unter: bereichName(a.id), ort: figur(a.figur).ort, stand: [Math.min(z.geloest, z.noetig), z.noetig] };
    const s = this.stationen().filter((x) => x.bereich === a.id && !this.istGeloest(x.aufgabe.id)).sort((x, y) => x.pos.distanceTo(pos as never) - y.pos.distanceTo(pos as never))[0];
    return { text: l(a.titel), unter: bereichName(a.id), ort: s ? (s.pos.toArray() as P3) : figur(a.figur).ort, stand: [Math.min(z.geloest, z.noetig), z.noetig] };
  }

  /** Hat diese Figur gerade etwas zu sagen? (Ausrufezeichen über dem Kopf) */
  ruft(id: string): boolean {
    if (!this.aktiv) return false;
    if (id === 'brandl') return !stand.gesprochen.includes('brandl');
    if (!stand.gesprochen.includes('brandl')) return false;
    const a = AUFTRAEGE.find((x) => x.figur === id)!;
    if (stand.siegel.includes(a.id)) return false;
    const z = this.zaehle(a.id);
    return !stand.gesprochen.includes(id) || z.geloest >= z.noetig;
  }

  rede(c: Charakter) {
    const merke = () => { if (!stand.gesprochen.includes(c.id)) { stand.gesprochen.push(c.id); speichere(); } this.nachAenderung(); };
    const a = AUFTRAEGE.find((x) => x.figur === c.id);
    if (!this.aktiv) { sprich(c, [a ? a.danach : { de: 'Willkommen! Die leuchtenden Rauten sind Stationen. Viel Erfolg!', en: 'Welcome! The glowing diamonds are stations. Good luck!' }]); return; }
    if (!a) {
      if (!stand.gesprochen.includes('brandl')) sprich(c, BRANDL.intro, () => { merke(); meldung(l({ de: 'Neuer Auftrag', en: 'New quest' }), l({ de: 'Finde die sieben Siegel', en: 'Find the seven seals' }), 'journal'); });
      else sprich(c, [stand.kapsel ? BRANDL.ende : this.alleSiegel ? BRANDL.alle : BRANDL.unterwegs]);
      return;
    }
    if (stand.siegel.includes(a.id)) { sprich(c, [a.danach]); return; }
    const z = this.zaehle(a.id);
    if (z.geloest < z.noetig) { sprich(c, [stand.gesprochen.includes(c.id) ? a.warten : a.gruss], merke); return; }
    sprich(c, stand.gesprochen.includes(c.id) ? [a.dank] : [a.gruss, a.dank], () => {
      stand.siegel.push(a.id);
      merke();
      zeigeSiegel(a, () => { if (this.alleSiegel) meldung(l({ de: 'Alle sieben Siegel!', en: 'All seven seals!' }), l({ de: 'Fahr mit dem Lift aufs Dach', en: 'Take the lift to the roof' }), 'raute'); });
    });
  }

  /** Das Buchstabenschloss am Dach. */
  kapsel() {
    if (stand.kapsel) { zeigeBrief(); return; }
    if (!this.alleSiegel) {
      const w = oeffneFenster({ titel: l({ de: 'Die Zeitkapsel', en: 'The time capsule' }), klasse: 'schmal' });
      w.inhalt.append(el('p', '', l({ de: `Sieben leere Fassungen. Du hast ${stand.siegel.length} von 7 Siegeln.`, en: `Seven empty slots. You have ${stand.siegel.length} of 7 seals.` })), siegelLeiste());
      w.fuss.append(knopf(t().weiter, 'haupt', w.schliessen));
      return;
    }
    const w = oeffneFenster({ titel: l({ de: 'Das Buchstabenschloss', en: 'The letter lock' }), klasse: 'schloss' });
    let vorrat = 'LZEHSMC'.split('').map((b, i) => ({ b, i, da: true }));
    let gelegt: { b: string; i: number }[] = [];
    const faecher = el('div', 'schloss-faecher'), steine = el('div', 'schloss-steine');
    const text = el('p', 'hilfe', l({ de: 'Bring die sieben Buchstaben in die richtige Reihenfolge. Wo bist du hier gerade?', en: 'Put the seven letters in the right order. Where are you standing right now?' }));
    text.setAttribute('aria-live', 'polite');
    const zeichne = () => {
      faecher.replaceChildren(...WORT.split('').map((_, k) => {
        const g = gelegt[k], b = el('button', `siegelstein ${g ? '' : 'leer'}`, el('span', '', g?.b ?? ''));
        b.type = 'button'; b.disabled = !g; b.setAttribute('aria-label', g ? g.b : `${k + 1}`);
        b.onclick = () => { klang.klick(); vorrat[g.i].da = true; gelegt = gelegt.filter((x) => x !== g); zeichne(); };
        return b;
      }));
      steine.replaceChildren(...vorrat.map((v) => {
        const b = el('button', `siegelstein ${v.da ? '' : 'leer'}`, el('span', '', v.da ? v.b : ''));
        b.type = 'button'; b.disabled = !v.da;
        b.onclick = () => {
          klang.klick(); v.da = false; gelegt.push({ b: v.b, i: v.i }); zeichne();
          if (gelegt.length < WORT.length) return;
          if (gelegt.map((g) => g.b).join('') === WORT) {
            stand.kapsel = true; speichere(); klang.siegel();
            faecher.classList.add('offen');
            setTimeout(() => { w.schliessen(); this.nachAenderung(); this.finale(); setTimeout(zeigeBrief, stand.einst.ruhig ? 300 : 4200); }, 900);
          } else {
            klang.falsch(); text.textContent = l({ de: 'Nichts rührt sich. Der Name dieses Ortes ist die Lösung.', en: 'Nothing moves. The name of this place is the answer.' });
            setTimeout(() => { vorrat.forEach((x) => { x.da = true; }); gelegt = []; zeichne(); }, 700);
          }
        };
        return b;
      }));
    };
    zeichne();
    w.inhalt.append(text, faecher, steine);
  }
}

export const bereichName = (id: string) => l(bereich(id).name);

export function siegelLeiste(): HTMLElement {
  return el('div', 'siegel-leiste', ...AUFTRAEGE.map((a) => {
    const da = stand.siegel.includes(a.id);
    const s = el('div', `siegelstein ${da ? '' : 'leer'}`, el('span', '', da ? a.buchstabe : ''));
    s.title = bereichName(a.id);
    s.style.setProperty('--farbe', bereich(a.id).farbe);
    return s;
  }));
}

function zeigeSiegel(a: Auftrag, danach: () => void) {
  klang.siegel();
  const w = oeffneFenster({ titel: l({ de: `Siegel ${stand.siegel.length} von 7`, en: `Seal ${stand.siegel.length} of 7` }), unter: bereichName(a.id), klasse: 'schmal feier', beiZu: danach });
  const s = el('div', 'siegelstein gross', el('span', '', a.buchstabe));
  s.style.setProperty('--farbe', bereich(a.id).farbe);
  w.inhalt.append(s, siegelLeiste());
  w.fuss.append(knopf(t().weiter, 'haupt', w.schliessen));
}

function zeigeBrief() {
  const w = oeffneFenster({ titel: l({ de: 'Der Brief aus der Kapsel', en: 'The letter from the capsule' }), klasse: 'brief' });
  w.inhalt.append(el('div', 'briefpapier', l(BRIEF)), el('p', 'hilfe', l({ de: 'Diese Geschichte und alle Figuren sind erfunden. Die Tafeln und Plakate erzählen, was wirklich war.', en: 'This story and all characters are made up. The signs and posters tell you what really happened.' })));
  w.fuss.append(knopf(t().weiter, 'haupt', w.schliessen));
}

let beiGespraech: (c: Charakter | null) => void = () => {};
export const setzeGespraechKamera = (f: (c: Charakter | null) => void) => { beiGespraech = f; };

/** Gespräch: Text läuft ein, Klick zeigt ihn ganz bzw. blättert weiter. */
function sprich(c: Charakter, texte: Zweisprachig[], ende: () => void = () => {}) {
  let i = 0, zeichen = 0, timer = 0, fertig = false;
  beiGespraech(c);
  const w = oeffneFenster({ titel: c.name, unter: l(c.rolle), klasse: 'gespraech', beiZu: () => { clearInterval(timer); beiGespraech(null); if (fertig) ende(); } });
  const text = el('p', 'gespraech-text'), punkte = el('div', 'punkte-leiste', ...texte.map(() => el('i')));
  const weiter = knopf(t().weiter, 'haupt', () => {
    const ganz = l(texte[i]);
    if (zeichen < ganz.length) { zeichen = ganz.length; text.textContent = ganz; return; }
    if (++i >= texte.length) { fertig = true; w.schliessen(); return; }
    zeige();
  });
  const zeige = () => {
    zeichen = 0;
    const ganz = l(texte[i]);
    text.setAttribute('aria-label', ganz);
    [...punkte.children].forEach((p, k) => p.classList.toggle('an', k <= i));
    punkte.hidden = texte.length < 2;
    clearInterval(timer);
    if (stand.einst.ruhig) { zeichen = ganz.length; text.textContent = ganz; return; }
    text.textContent = '';
    timer = window.setInterval(() => { zeichen = Math.min(ganz.length, zeichen + 2); text.textContent = ganz.slice(0, zeichen); if (zeichen >= ganz.length) clearInterval(timer); }, 28);
  };
  w.inhalt.append(text);
  w.fuss.append(punkte, weiter);
  // E und Leertaste blättern weiter
  w.wurzel.addEventListener('keydown', (e) => { if (e.code === 'KeyE') { e.preventDefault(); weiter.click(); } });
  zeige();
  setTimeout(() => weiter.focus(), 30);
}

export function auftragsListe(g: Geschichte): HTMLElement {
  const kasten = el('div', 'auftraege');
  if (!g.aktiv) return kasten;
  const zeile = (fertig: boolean, titel: string, unter: string, farbe: string, zahl = '') => {
    const e = el('div', `auftrag ${fertig ? 'fertig' : ''}`, el('span', 'auftrag-raute', fertig ? symbol('haken') : null), el('div', '', el('strong', '', titel), el('span', '', unter)), zahl ? el('b', '', zahl) : null);
    e.style.setProperty('--farbe', farbe);
    return e;
  };
  kasten.append(zeile(stand.gesprochen.includes('brandl'), l({ de: 'Die Schulwartin wartet', en: 'The caretaker is waiting' }), l({ de: 'Rede mit Frau Brandl am Vorplatz', en: 'Talk to Frau Brandl on the forecourt' }), bereich('vorplatz').farbe));
  for (const a of AUFTRAEGE) {
    const z = g.zaehle(a.id), da = stand.siegel.includes(a.id);
    kasten.append(zeile(da, l(a.titel), `${bereichName(a.id)} · ${figur(a.figur).name}`, bereich(a.id).farbe, da ? a.buchstabe : `${Math.min(z.geloest, z.noetig)}/${z.noetig}`));
  }
  kasten.append(zeile(stand.kapsel, l({ de: 'Die Zeitkapsel', en: 'The time capsule' }), l({ de: 'Alle sieben Siegel zum Dachgarten bringen', en: 'Take all seven seals to the roof garden' }), bereich('dach').farbe, stand.kapsel ? '' : `${stand.siegel.length}/7`));
  return kasten;
}
