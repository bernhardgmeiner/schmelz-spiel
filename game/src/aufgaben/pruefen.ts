// Was fehlt einer Aufgabe, damit sie im Spiel funktioniert? Die Werkstatt zeigt es an,
// das Spiel lässt unvollständige Aufgaben einer Quest weg, damit niemand hängen bleibt.

import { l } from '../i18n';
import { PLAETZE } from '../spiel/orte';
import { TYPEN, type AufgabenTyp, type Zeile } from './daten';
import { GRENZEN } from './quest';
import { leseLoesung } from './zahl';

export const teile = (s = '') => (s ? s.split('|').map((x) => x.trim()) : []);
export const luecken = (s = '') => s.split(/_{3,}/).length - 1;
const T = (de: string, en: string) => l({ de, en });

export function maengel(z: Zeile, dialoge?: { has: (n: string) => boolean }): string[] {
  const m: string[] = [], a = teile(z.antworten).filter(Boolean), alleR = teile(z.richtig), r = alleR.filter(Boolean), n = luecken(z.frage);
  if (!TYPEN.includes(z.typ as AufgabenTyp)) m.push(T('Die Aufgabenart ist unbekannt.', 'The task type is unknown.'));
  if (!z.frage?.trim() && !(z.typ === 'dialog' && a.length)) m.push(z.typ === 'dialog' ? T('Schreib das Gespräch auf.', 'Write the conversation.') : T('Der Aufgabentext fehlt.', 'The task text is missing.'));
  if (z.ort && !Object.hasOwn(PLAETZE, z.ort.toLowerCase())) m.push(T('Diesen Platz gibt es im Spiel nicht.', 'This place does not exist in the game.'));
  const viele = Math.max(a.length, alleR.length);
  if (viele > GRENZEN.eintraege) m.push(T(`Das sind zu viele Einträge: ${viele}, höchstens ${GRENZEN.eintraege} gehen. Mach daraus zwei Aufgaben.`, `There are too many items: ${viele}, at most ${GRENZEN.eintraege} work. Make two tasks from them.`));
  switch (z.typ) {
    case 'multiple_choice':
      if (a.length < 2) m.push(T('Es braucht mindestens zwei Antworten.', 'At least two answers are needed.'));
      if (!r.length) m.push(T('Es ist keine richtige Antwort gekennzeichnet.', 'No correct answer is marked.'));
      if (new Set(a).size < a.length) m.push(T('Zwei Antworten sind gleich.', 'Two answers are the same.'));
      if (r.some((x) => !a.includes(x))) m.push(T('Eine richtige Antwort steht nicht in der Liste.', 'A correct answer is not in the list.'));
      break;
    case 'wahr_falsch': if (!['wahr', 'falsch'].includes(r[0]?.toLowerCase())) m.push(T('Leg fest, ob die Aussage stimmt.', 'Say whether the statement is true.')); break;
    case 'lueckentext':
      if (!n) m.push(T('Im Text fehlt eine Lücke (drei Unterstriche ___).', 'The text has no gap (three underscores ___).'));
      else if (!r.length) m.push(T('Die Lösung fehlt noch.', 'The solution is still missing.'));
      else if (r.length !== n || alleR.length !== n) m.push(T(`${n === 1 ? 'Es gibt eine Lücke' : `Es gibt ${n} Lücken`}, aber ${r.length === 1 ? 'eine Lösung' : `${r.length} Lösungen`}.`, `There ${n === 1 ? 'is one gap' : `are ${n} gaps`} but ${r.length === 1 ? 'one solution' : `${r.length} solutions`}.`));
      if (a.length && r.some((x) => !a.includes(x.split('/')[0].trim()))) m.push(T('Eine Lösung fehlt in der Auswahlliste.', 'A solution is missing from the word list.'));
      break;
    case 'zuordnen':
      // Vom Blatt gelesen: Die Paare sind da, nur ob die rechte Spalte gemischt ist, weiß die Lehrkraft
      if (a.length > 1 && r.length === a.length) { m.push(T('Steht rechts schon das passende Gegenstück, oder ist die Spalte gemischt? Bestätige die Paare oder ordne sie zu.', 'Is the right-hand column already in the matching order, or is it shuffled? Confirm the pairs or match them.')); break; }
      if (a.length < 2 || a.some((x) => !/\S\s*=\s*\S/.test(x))) m.push(T('Es braucht mindestens zwei vollständige Paare.', 'At least two complete pairs are needed.')); break;
    case 'reihenfolge': if (r[0] === '?') m.push(T('Prüf die Reihenfolge.', 'Check the order.')); if (a.length < 2) m.push(T('Es braucht mindestens zwei Einträge.', 'At least two items are needed.')); break;
    case 'zahl': if (!leseLoesung(r[0] ?? '', z.sprache)) m.push(T('Die richtige Zahl fehlt.', 'The correct number is missing.')); break;
    case 'bild_klick': {
      if (!z.medien) m.push(T('Das Bild fehlt.', 'The picture is missing.'));
      const p = (r[0] ?? '').split(',');
      if ((p.length !== 3 && p.length !== 5) || p.some((x) => !x.trim() || !Number.isFinite(+x)) || +p[2] <= 0) m.push(T('Klick die richtige Stelle im Bild an.', 'Click the right spot in the picture.'));
      break;
    }
    case 'dialog':
      if (a.length) {
        if (!a.some((x) => x.startsWith('*'))) m.push(T('Im Gespräch fehlt eine richtige Antwort (Zeile mit * am Anfang).', 'The conversation has no correct answer (a line starting with *).'));
        const steht = a.findIndex((x, i) => /^-/.test(x) && !gruppe(a, i).some((y) => y.startsWith('*')));
        if (steht >= 0) m.push(T(`Zu „${a[steht].slice(1).trim()}“ fehlt eine richtige Antwort.`, `“${a[steht].slice(1).trim()}” has no correct answer next to it.`));
        if (/^[*-]/.test(a[0])) m.push(T('Das Gespräch muss mit einem Satz der Figur beginnen.', 'The conversation has to start with a line spoken by the character.'));
      } else if (z.frage && dialoge && !dialoge.has(z.frage)) m.push(T(`Das Gespräch „${z.frage}“ gibt es nicht.`, `There is no conversation called “${z.frage}”.`));
      break;
  }
  return m;
}
/** Die Aufgabe steht, nur die Lösung fehlt: Sie lässt sich gleich in der Liste nachtragen. */
export function brauchtLoesung(z: Zeile): boolean {
  if (!maengel(z).length || !z.frage) return false;
  const a = teile(z.antworten), r = teile(z.richtig);
  if (z.typ === 'zuordnen') return a.length > 1 && r.length === a.length;
  if (z.typ === 'reihenfolge') return a.length > 1 && r[0] === '?';
  if (z.typ === 'multiple_choice') return !r.filter(Boolean).length && a.length > 1 && new Set(a).size === a.length;
  return z.typ === 'wahr_falsch' ? !r[0] : z.typ === 'zahl' ? !r[0] : z.typ === 'lueckentext' && luecken(z.frage) > 0 && r.filter(Boolean).length < luecken(z.frage);
}
/** Alle Antwortzeilen eines Gesprächs, die rund um i zusammengehören. */
function gruppe(a: string[], i: number): string[] {
  let v = i, n = i;
  while (v > 0 && /^[*-]/.test(a[v - 1])) v--;
  while (n < a.length - 1 && /^[*-]/.test(a[n + 1])) n++;
  return a.slice(v, n + 1);
}

export const TYPNAMEN = (): Record<AufgabenTyp, string> => ({
  multiple_choice: T('Auswahl', 'Multiple choice'), wahr_falsch: T('Stimmt oder stimmt nicht', 'True or false'), lueckentext: T('Lückentext', 'Gap text'),
  zuordnen: T('Zuordnen', 'Matching'), reihenfolge: T('Reihenfolge', 'Put in order'), zahl: T('Zahl', 'Number'), bild_klick: T('Stelle im Bild', 'Spot in a picture'), dialog: T('Gespräch', 'Conversation'),
});
