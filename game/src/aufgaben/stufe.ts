// Schulstufe im Abenteuer: Für einen Ort kann es zwei Fassungen der Aufgabe geben, eine für die Unterstufe und eine für die Oberstufe.
// Die Zahl der Stationen bleibt dabei gleich, Geschichte, Siegel und Zähler merken von der Stufe nichts.

import type { Aufgabe } from './daten';

/** Leer: keine Angabe. In der Tabelle heißt das „für beide“, im Spielstand „von vor der Einführung der Stufen“. */
export type Stufe = '' | 'unter' | 'ober';

export function leseStufe(s: unknown): Stufe {
  const x = typeof s === 'string' ? s.trim().toLowerCase() : '';
  return x.startsWith('unter') ? 'unter' : x.startsWith('ober') ? 'ober' : '';
}

export const hatStufen = (aufgaben: Aufgabe[]) => aufgaben.some((a) => a.stufe);

/**
 * Wählt für jeden Ort die Fassung der Stufe. Was schon gelöst ist, bleibt auch nach einem Wechsel stehen:
 * So geht weder ein Teil einer Seite noch ein Punkt verloren.
 * Ohne Stufe gilt an jedem Ort die Fassung, die in der Tabelle zuerst steht. Das sind die Aufgaben, die es vor den Stufen gab.
 */
export function fuerStufe(aufgaben: Aufgabe[], stufe: Stufe, istGeloest: (id: string) => boolean): Aufgabe[] {
  const orte = new Map<string, Aufgabe[]>();
  for (const a of aufgaben) {
    const ort = a.ort.toLowerCase() || `ohne:${a.id}`;
    orte.set(ort, [...(orte.get(ort) ?? []), a]);
  }
  return [...orte.values()].flatMap((hier) => {
    if (!hatStufen(hier)) return hier;
    const genau = hier.filter((a) => a.stufe === (stufe || hier[0].stufe));
    const gilt = genau.length ? genau : hier.filter((a) => !a.stufe);
    const andere = hier.filter((a) => !gilt.includes(a) && istGeloest(a.id));
    return andere.length && !gilt.some((a) => istGeloest(a.id)) ? andere.slice(0, 1) : gilt;
  });
}
