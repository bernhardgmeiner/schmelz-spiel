// Zeigt beim Eintippen einer Lösung, wie das Spiel die Zahl versteht: „1.125“ ist auf Deutsch 1125, auf Englisch 1,125.

import type { Zeile } from '../aufgaben/daten';
import { alsLoesung, leseLoesung, zeigeZahl, type Zahlloesung } from '../aufgaben/zahl';
import { ohneStrich } from '../aufgaben/lesen';
import { l, sprache } from '../i18n';
import { el, knopf } from '../ui/dom';

const T = (de: string, en: string) => l({ de, en });
/** Schreibweise, in der Zahlen dieser Aufgabe gelesen und gezeigt werden */
export const zahlSprache = (z: Zeile): string => z.sprache || sprache();

export interface Deutung { /** eindeutig, so wird gespeichert. Unlesbares bleibt stehen, dann meldet sich maengel(). */ richtig: string; zahl: Zahlloesung | null; welche: number }
export function deuteZahl(eingabe: string, sp: string, welche = 0): Deutung {
  const zahl = leseLoesung(eingabe, sp);
  return { richtig: zahl ? alsLoesung(zahl, welche) : ohneStrich(eingabe.trim()), zahl, welche };
}
/** „Das Spiel liest: 1125“ und, wenn es zwei Möglichkeiten gibt, ein Knopf für die andere. Leer, wenn es nichts zu erklären gibt. */
export function lesartZeile(d: Deutung, eingabe: string, sp: string, setze: (richtig: string) => void): HTMLElement[] {
  if (!d.zahl || !/\d[\s.,'’]\d{3}/.test(eingabe)) return [];
  const zahl = d.zahl, w = zahl.werte, name = (i: number) => zeigeZahl(w[i], sp), box = el('p', 'hinweis-klein lesart-zeile'); box.setAttribute('role', 'status');
  const male = (i: number) => {
    const andere = w.length > 1 ? knopf(T(`Ich meine ${name(1 - i)}`, `I mean ${name(1 - i)}`), 'klein', () => { setze(alsLoesung(zahl, 1 - i)); male(1 - i); box.querySelector('button')?.focus(); }) : null;
    box.replaceChildren(el('span', '', T(`Das Spiel liest: ${name(i)}`, `The game reads: ${name(i)}`)), ...(andere ? [' ', andere] : []));
  };
  male(Math.min(d.welche, w.length - 1));
  return [box];
}
