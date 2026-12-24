// Verteilt eigenes Material auf die Räume. Ohne Three.js, damit auch die Werkstatt die Übersicht zeigen kann.

import type { Aufgabe } from '../aufgaben/daten';
import { PLAETZE } from './orte';

/** Reihenfolge der Bereiche für eigenes Material: Beim Deckblatt am Vorplatz beginnt die Geschichte, dann kommen die sieben Räume, dann das Atrium. */
const QUEST_BEREICHE: [string, string][] = [['vorplatz', 'vorplatz'], ['bibliothek', 'bibliothek'], ['klasse', 'klasse'], ['labor', 'labor'], ['musik', 'musik'], ['galerie', 'galerie'], ['turnsaal', 'turnsaal'], ['garten', 'garten'], ['atrium', 'aula']];

/** Verteilt eigenes Material gleichmäßig auf die Bereiche der Geschichte. Aufgaben, die aufeinander folgen, landen im selben Raum.
 *  Plätze, die die Lehrperson selbst gewählt hat, bleiben. */
export function verteileQuest<A extends Pick<Aufgabe, 'ort'>>(aufgaben: A[]): { zuteilung: [A, string][]; warnungen: string[] } {
  const frei = new Set(Object.keys(PLAETZE)), fest = new Map<A, string>();
  for (const a of aufgaben) { const ort = a.ort.toLowerCase(); if (frei.delete(ort)) fest.set(a, ort); }
  const rest = aufgaben.filter((a) => !fest.has(a));
  const plaetze = QUEST_BEREICHE.map(([, p]) => Object.keys(PLAETZE).filter((x) => x.startsWith(`${p}-`)));
  const belegt = plaetze.map((p) => p.filter((x) => !frei.has(x)).length), dazu = plaetze.map(() => 0);
  // Reihum immer dorthin, wo am wenigsten steht
  for (let n = rest.length; n > 0; n--) {
    const offen = plaetze.map((p, i) => ({ i, n: belegt[i] + dazu[i], voll: belegt[i] + dazu[i] >= p.length })).filter((x) => !x.voll);
    if (!offen.length) break;
    dazu[offen.reduce((a, b) => (b.n < a.n ? b : a)).i]++;
  }
  const ziele = [...plaetze.flatMap((p, i) => p.filter((x) => frei.has(x)).slice(0, dazu[i])), ...[...frei].filter((x) => !plaetze.some((p) => p.includes(x)))];
  rest.forEach((a, i) => { if (ziele[i]) fest.set(a, ziele[i]); });
  return { zuteilung: aufgaben.flatMap((a) => (fest.has(a) ? [[a, fest.get(a)!] as [A, string]] : [])), warnungen: aufgaben.length > fest.size ? ['Mehr Aufgaben als Stationsplätze'] : [] };
}
/** Wie viele Aufgaben in welchem Bereich stehen (für die Übersicht in der Werkstatt). */
export const bereichDesPlatzes = (platz: string) => (platz.startsWith('aula') ? 'atrium' : platz.split('-')[0]);
