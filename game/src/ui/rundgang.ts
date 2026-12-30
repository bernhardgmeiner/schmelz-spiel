// Freies Herumgehen: was die Leute sagen, wenn man sie anspricht. Frau Brandl kennt die beiden Abenteuer.

import type { Charakter, Zweisprachig } from '../spiel/orte';
import { sagt, sprich } from './gespraech';

const z = (de: string, en: string): Zweisprachig => ({ de, en });

const SAGT: Record<string, Zweisprachig> = {
  brandl: z('Schau dich in Ruhe um, es ist alles offen. Wenn du etwas erleben willst: Ich wüsste zwei Geschichten. Eine spielt heute, die andere hat vor fünfzig Jahren angefangen.', 'Take your time and look around, everything’s open. If you’d like something to happen, I know two stories. One of them’s tonight, the other one started fifty years ago.'),
  novak: z('Nimm dir Zeit. In einer Bibliothek muss niemand schnell sein.', 'Take your time. Nobody has to hurry in a library.'),
  yildiz: z('Schau dir im Labor an, was du willst. Nur gegessen und getrunken wird hier nicht.', 'Look at anything you like in the lab. Just no eating or drinking in here.'),
  okafor: z('Hör einmal hin, wie der Raum klingt. Leise ist er nur, wenn keine Klasse da ist.', 'Listen to how this room sounds. It’s only quiet when there’s no class in here.'),
  winkler: z('Keine Sorge, heute frage ich niemanden ab.', 'Don’t worry, I’m not testing anyone today.'),
  sanja: z('Wenn du werfen willst, wirf. Es zählt niemand mit.', 'If you feel like shooting some hoops, go ahead. Nobody’s counting.'),
  ferdl: z('Servus. Im Garten geht alles ein bisserl langsamer, das ist ja das Schöne daran.', 'Servus! Everything’s a bit slower in the garden. That’s the nice thing about it.'),
  pokorny: z('Auf den Postern hier siehst du, was auf der Schmelz schon alles war. Lies ruhig, du musst dir nichts merken.', 'These posters show you everything the Schmelz has been over the years. Have a read, you don’t have to remember any of it.'),
};
export function plaudere(c: Charakter, abenteuer: () => void) {
  if (c.id !== 'brandl') { sprich(c, [sagt(SAGT[c.id])]); return; }
  let will = false;
  sprich(c, [sagt(SAGT.brandl), { wahl: [{ text: z('Welche Geschichten?', 'What stories?'), tu: () => { will = true; } }, { text: z('Ich schau mich noch um.', 'I’ll keep looking around.'), folgt: [sagt(z('Mach das. Vom Dach aus sieht man am weitesten.', 'You do that. You get the best view from the roof.'))] }] }], () => { if (will) abenteuer(); });
}
