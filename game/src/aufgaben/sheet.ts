// Spielbare Aufgaben aus Zeilen und aus einem veröffentlichten Google Sheet. Werkstatt und Spiel benutzen denselben Weg.

import { leseAufgaben, type Aufgabe, type Zeile } from './daten';
import { liesTabelle, type Hinweis } from './lesen';
import { leseBegrenzt, QuestFehler } from './packen';
import { maengel } from './pruefen';
import { bereinigeZeilen, googleAdresse, GRENZEN } from './quest';

/** Aufgaben, die im Spiel funktionieren. Unvollständige fallen weg, damit niemand an ihnen hängen bleibt. */
export const spielbar = (zeilen: Zeile[]): Aufgabe[] => leseAufgaben(zeilen.filter((z) => !maengel(z, { has: () => false }).length)).aufgaben;

/** Lädt ein veröffentlichtes Google Sheet. Die Adresse wird hier noch einmal geprüft. fehlen: bekommt, was nicht mitkommt */
export async function ladeSheet(adresse: string, fehlen?: (h: Hinweis[]) => void): Promise<Zeile[]> {
  const url = googleAdresse(adresse);
  if (!url) throw new QuestFehler('tabelle');
  try {
    const r = await fetch(url, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(15000) });
    if (!r.ok || !r.body) throw new QuestFehler('tabelle');
    const g = liesTabelle(await leseBegrenzt(r.body, GRENZEN.tabelle)), ernst = [...g.hinweise.filter((h) => h.ernst), ...[...g.unsicher].map(([i, s]) => ({ zeile: g.von[i], text: s.join(' '), ernst: true }))];
    if (ernst.length) fehlen?.(ernst);
    return bereinigeZeilen(g.zeilen);
  } catch (e) { throw e instanceof QuestFehler ? e : new QuestFehler('tabelle'); }
}
