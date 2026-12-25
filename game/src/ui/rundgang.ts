// „Nur umschauen“: Ortswahl vor dem Rundgang und was die Leute dabei sagen.

import { l, t } from '../i18n';
import { BEREICHE, type Bereich, type Charakter, type Zweisprachig } from '../spiel/orte';
import { el, knopf, oeffneFenster } from './dom';
import { sagt, sprich } from './gespraech';

const z = (de: string, en: string): Zweisprachig => ({ de, en });
/** Die übrigen Orte stehen auf der Karte */
const ORTE: [Zweisprachig, string[]][] = [
  [z('Draußen', 'Outside'), ['vorplatz', 'garten', 'stadion', 'kleingaerten']],
  [z('Erdgeschoß', 'Ground floor'), ['atrium', 'bibliothek', 'klasse', 'labor', 'musik', 'turnsaal']],
  [z('Oben', 'Upstairs'), ['galerie', 'dach']],
];

export function waehleOrt(los: (b: Bereich) => void) {
  const w = oeffneFenster({ titel: t().umschauenWo });
  w.inhalt.append(el('p', '', t().umschauenText), ...ORTE.flatMap(([name, ids]) => [
    el('h3', '', l(name)),
    el('div', 'orte-wahl', ...ids.map((id) => {
      const b = BEREICHE.find((x) => x.id === id)!, k = knopf(l(b.name), 'ort-knopf', () => { w.schliessen(); los(b); });
      k.style.setProperty('--farbe', b.farbe);
      return k;
    })),
  ]));
  requestAnimationFrame(() => (w.inhalt.querySelector('.ort-knopf') as HTMLElement | null)?.focus({ preventScroll: true }));
}

const SAGT: Record<string, Zweisprachig> = {
  brandl: z('Schau dich in Ruhe um, es ist alles offen. Wenn du lieber etwas zu tun hast: Im Menü gibt es das Spiel mit Aufgaben.', 'Take your time and look around, everything’s open. If you’d rather have something to do, you’ll find the game with tasks in the menu.'),
  novak: z('Nimm dir Zeit. In einer Bibliothek muss niemand schnell sein.', 'Take your time. Nobody has to hurry in a library.'),
  yildiz: z('Schau dir im Labor an, was du willst. Nur gegessen und getrunken wird hier nicht.', 'Look at anything you like in the lab. Just no eating or drinking in here.'),
  okafor: z('Hör einmal hin, wie der Raum klingt. Leise ist er nur, wenn keine Klasse da ist.', 'Listen to how this room sounds. It’s only quiet when there’s no class in here.'),
  winkler: z('Keine Sorge, heute frage ich niemanden ab.', 'Don’t worry, I’m not testing anyone today.'),
  sanja: z('Wenn du werfen willst, wirf. Es zählt niemand mit.', 'If you feel like shooting some hoops, go ahead. Nobody’s counting.'),
  ferdl: z('Servus. Im Garten geht alles ein bisserl langsamer, das ist ja das Schöne daran.', 'Servus! Everything’s a bit slower in the garden. That’s the nice thing about it.'),
  pokorny: z('Auf den Postern hier siehst du, was auf der Schmelz schon alles war. Lies ruhig, du musst dir nichts merken.', 'These posters show you everything the Schmelz has been over the years. Have a read, you don’t have to remember any of it.'),
};
export const plaudere = (c: Charakter) => sprich(c, [sagt(SAGT[c.id])]);
