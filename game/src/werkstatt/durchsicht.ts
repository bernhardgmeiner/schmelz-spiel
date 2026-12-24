// „Alle Aufgaben durchsehen“: jede Aufgabe so, wie die Klasse sie sieht, mit eingetragener Lösung.
// Hier bestätigt die Lehrperson auch, was die Werkstatt nur mit Zweifel gelesen hat.

import { mitLoesung } from '../aufgaben/ansicht';
import { leseAufgaben, type AufgabenTyp } from '../aufgaben/daten';
import { maengel, TYPNAMEN } from '../aufgaben/pruefen';
import { fassung, GRENZEN, type Quest } from '../aufgaben/quest';
import { l } from '../i18n';
import { el, knopf, meldung, oeffneFenster } from '../ui/dom';
import { bearbeite } from './formular';

const T = (de: string, en: string) => l({ de, en });
export const zweifel = (q: Quest, id: string) => (q.ansehen && Object.hasOwn(q.ansehen, id) ? q.ansehen[id] : '');
export const bestaetige = (q: Quest, id: string) => { if (q.ansehen) { delete q.ansehen[id]; if (!Object.keys(q.ansehen).length) delete q.ansehen; } };
/** Aufgaben, die noch „Bitte ansehen“ tragen */
export const zweifelhafte = (q: Quest) => q.zeilen.filter((z) => zweifel(q, z.id));
export const bilder = (q: Quest, ausser?: Quest['zeilen'][number]) => q.zeilen.reduce((s, z) => s + (z !== ausser && z.medien.startsWith('data:') ? z.medien.length : 0), 0);
export const istDurchgesehen = (q: Quest) => q.durchgesehen === fassung(q, q.zeilen);

const spielbare = (q: Quest) => (q.tabelle ? [] : q.zeilen.filter((z) => !maengel(z).length));
export const merkeGeteilt = (q: Quest) => { q.geteilt = fassung(q, spielbare(q)); };
/** Seit dem Weitergeben geändert: Links und Dateien, die schon verteilt sind, zeigen die alte Fassung. */
export const alteFassung = (q: Quest) => !!q.geteilt && q.geteilt !== fassung(q, spielbare(q));
export const alteFassungHinweis = () => T('Du hast die Quest geändert, seit du sie weitergegeben hast. Links und Dateien, die schon verteilt sind, zeigen weiter die alte Fassung.', 'You have changed the quest since you shared it. Links and files you have already given out still show the old version.');

/** geaendert: nach jeder Änderung an der Quest. zu: wenn das Fenster zugeht */
export function sieheDurch(q: Quest, geaendert: () => void, zu: () => void, ab = 0) {
  let i = ab;
  const namen = TYPNAMEN(), gesehen = new Set<string>();
  const w = oeffneFenster({ titel: T('Alle Aufgaben durchsehen', 'Review all tasks'), klasse: 'weit durchsicht', beiZu: zu });
  const stelle = el('p', 'stelle'), blatt = el('div', 'blatt'); stelle.setAttribute('role', 'status');
  const zurueck = knopf(T('Zurück', 'Back'), '', () => { i--; male(); }), aendern = knopf(T('Ändern', 'Edit'), '', () => bearbeite(q.zeilen[i], false, GRENZEN.bilder - bilder(q, q.zeilen[i]), (z) => { q.zeilen[i] = z; bestaetige(q, z.id); geaendert(); male(); }));
  const weiter = knopf('', 'haupt', () => {
    const z = q.zeilen[i];
    gesehen.add(z.id); if (zweifel(q, z.id)) { bestaetige(q, z.id); geaendert(); }
    if (i < q.zeilen.length - 1) { i++; male(); return; }
    // Wer mittendrin anfängt, hat die ersten Aufgaben noch nicht gesehen
    const fehlt = q.zeilen.findIndex((x) => !gesehen.has(x.id));
    if (fehlt >= 0) { i = fehlt; male(); return; }
    q.durchgesehen = fassung(q, q.zeilen); geaendert(); w.schliessen();
    meldung(T('Alle Aufgaben durchgesehen', 'All tasks reviewed'));
  });
  const male = () => {
    const z = q.zeilen[i], m = maengel(z), s = zweifel(q, z.id), a = m.length ? null : leseAufgaben([{ ...z, id: z.id || 'durchsicht' }]).aufgaben[0];
    stelle.textContent = T(`Aufgabe ${i + 1} von ${q.zeilen.length} · ${namen[z.typ as AufgabenTyp]}`, `Task ${i + 1} of ${q.zeilen.length} · ${namen[z.typ as AufgabenTyp]}`);
    blatt.replaceChildren(...(s ? [el('p', 'ansehen', el('strong', '', T('Bitte ansehen: ', 'Please check: ')), s)] : []),
      ...(z.titel ? [el('h3', '', z.titel)] : []), ...(a ? [mitLoesung(a)] : [el('p', 'frage', z.frage), ...m.map((x) => el('p', 'offen', x)), el('p', '', T('So fehlt die Aufgabe im Spiel.', 'Like this, the task is missing in the game.'))]));
    zurueck.disabled = !i; aendern.hidden = !!q.tabelle;
    const letzte = i === q.zeilen.length - 1 && q.zeilen.every((x) => x === z || gesehen.has(x.id));
    weiter.lastElementChild!.textContent = m.length ? (letzte ? T('Fertig', 'Done') : T('Weiter', 'Next')) : letzte ? T('Passt, fertig', 'Correct, done') : T('Passt, weiter', 'Correct, next');
    w.inhalt.scrollTo({ top: 0 }); weiter.focus({ preventScroll: true });
  };
  w.inhalt.append(stelle, blatt); w.fuss.append(zurueck, aendern, weiter);
  male();
}
