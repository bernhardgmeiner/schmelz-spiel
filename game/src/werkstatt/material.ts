// Schritt 1: Material hereinholen und Aufgaben ordnen.

import { BEISPIEL, KI_PROMPT, MUSTER } from '../aufgaben/beispiel';
import { ladeDialoge, ladeEinstellungen, ladeZeilen, TYPEN, type AufgabenTyp, type DialogSchritt, type Zeile } from '../aufgaben/daten';
import { liesMaterial, mitBruch, ohneStrich, type Gelesen, type Hinweis } from '../aufgaben/lesen';
import { QuestFehler } from '../aufgaben/packen';
import { brauchtLoesung, luecken, maengel, teile, TYPNAMEN } from '../aufgaben/pruefen';
import { bereinigeZeile, googleAdresse, GRENZEN, neueKennung, type Quest } from '../aufgaben/quest';
import { ladeSheet } from '../aufgaben/sheet';
import { DATEIARTEN, DateiFehler, liesDokument, mitHochzahlen } from './dateien';
import { l, t } from '../i18n';
import { el, frage, knopf, meldung, oeffneFenster, symbol } from '../ui/dom';
import { deuteZahl, lesartZeile, zahlSprache } from './zahlfeld';
import { bearbeite, leereZeile, vorschau } from './formular';
import { lesarten, leseLoesung, zeigeZahl } from '../aufgaben/zahl';
import { alteFassung, alteFassungHinweis, bestaetige, bilder, sieheDurch, zweifel, zweifelhafte } from './durchsicht';

const T = (de: string, en: string) => l({ de, en });
export interface Umgebung {
  merke: () => void; neuZeichnen: () => void; titel: () => void;
  /** Der Knopf unten: orange nur, wenn „Weiter“ wirklich der nächste Schritt ist. nimmt: so viele Aufgaben aus dem Textfeld kommen mit */
  weiter: (haupt: boolean, nimmt: number) => void;
  /** Jemand hat eine Quest-Datei statt eines Arbeitsblatts gewählt */
  questDatei: (f: File) => void;
}

export type Weg = 'text' | 'ki' | 'tabelle' | 'einzeln';
/** Das Eingabefeld ist aufgeklappt, obwohl schon Aufgaben da sind */
let mehr = false;
/** Nimmt eine Datei entgegen, die irgendwo auf die Seite gezogen wurde. Die gerade sichtbare Ansicht trägt sich hier ein. */
export const abwurf: { nimm: ((f: File) => void) | null } = { nimm: null };
/** Vor dem Öffnen: Text und Weg, mit denen Schritt 1 beginnt */
export function bereiteVor(id: string, text: string, w: Weg = 'text', hinweis = '') { offenFuer = id; zwei = ''; zuletzt = rest = ''; weg = w; mehr = w !== 'text'; merkeText(id, text); dateiHinweis = hinweis; }
let weg: Weg = 'text';
/** eingefügter Text, der noch nicht übernommen wurde */
let offen = '', offenFuer = '', zwei: 'paare' | 'fragen' | '' = '';
/** zuletzt übernommener Text, falls man ihn noch einmal braucht */
let zuletzt = '';
/** Was nach dem Übernehmen im Feld geblieben ist: „Weiter“ versucht es nicht noch einmal */
let rest = '';
export const restUnveraendert = () => !!rest && offen.trim() === rest;
/** Texte, die der Browser nicht speichern konnte (zu lang oder gesperrt). Sie stehen nur in dieser Seite. */
const nurHier = new Map<string, string>();
export const textUngesichert = () => nurHier.size > 0;

// Der Text im Feld übersteht Neuladen und die Zurück-Taste, bis er übernommen ist
const TEXT = 'schmelz:material:';
function merkeText(id: string, s: string) { offen = s; if (!s.trim()) dateiHinweis = ''; nurHier.delete(id); try { if (s.trim()) localStorage.setItem(TEXT + id, s); else localStorage.removeItem(TEXT + id); } catch { if (s.trim()) nurHier.set(id, s); } }
/** Text im Feld der Startansicht, noch ohne Quest */
export const START = 'start';
export function merkeStart(s: string) { offenFuer = START; merkeText(START, s); }
/** Die Quest hat eine neue Kennung bekommen, der offene Text geht mit. */
export function ziehTextUm(alt: string, neu: string) { if (offenFuer !== alt) return; offenFuer = neu; nurHier.delete(alt); merkeText(neu, offen); }
export const gemerkterText = (id: string) => { if (nurHier.has(id)) return nurHier.get(id)!; try { return localStorage.getItem(TEXT + id) ?? ''; } catch { return ''; } };
export const vergissText = (id: string) => { nurHier.delete(id); if (offenFuer === id) offenFuer = offen = ''; try { localStorage.removeItem(TEXT + id); } catch { /* nichts gemerkt */ } };

export const aufgabenZahl = (n: number) => (n === 1 ? T('1 Aufgabe', '1 task') : T(`${n} Aufgaben`, `${n} tasks`));
const gleicheMenge = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const links = (x: string) => x.replace(/\s*=.*$/s, ''), rechts = (x: string) => x.replace(/^[^=]*=?\s*/, '');
/** Steht alles aus z schon in da? Dann geht nichts verloren, wenn z wegbleibt. Fehlt z eine Lösung oder ein Tipp, den da inzwischen hat, ist es dieselbe Aufgabe. */
export function enthalten(z: Zeile, da: Zeile): boolean {
  if (z.typ !== da.typ || z.frage !== da.frage || ['medien', 'titel', 'hinweis', 'wissen', 'quelle'].some((s) => z[s] && z[s] !== da[s])) return false;
  const a = teile(z.antworten), b = teile(da.antworten), r = teile(z.richtig), s = teile(da.richtig);
  if (z.typ === 'zuordnen') {
    // Vom Blatt kommen die Paare gemischt, die Gegenstücke stehen dann einzeln in „richtig“
    if (!r.length) return gleicheMenge(a, b);
    return gleicheMenge(a.map(links), b.map(links)) && gleicheMenge(r, s.length ? s : b.map(rechts));
  }
  if (z.typ === 'reihenfolge') return r[0] === '?' ? gleicheMenge(a, b) : z.antworten === da.antworten;
  return z.antworten === da.antworten && (z.typ === 'multiple_choice' ? !r.length || gleicheMenge(r, s) : r.every((x, i) => !x || x === s[i]));
}
/** fertig: Nummern der Zeilen, die jetzt in der Liste stehen. jede: auch Gleiches noch einmal (von Hand geschrieben oder angehakt) */
export function nimm(q: Quest, alle: Zeile[], jede = false, unsicher?: Map<number, string[]>): { neu: number; doppelt: number; fertig: Set<number> } {
  // Zweimal dasselbe eingefügt: Was schon in der Liste steht, kommt nicht noch einmal
  const vorher = [...q.zeilen], ids = new Set(q.zeilen.map((z) => z.id)), fertig = new Set<number>();
  let neu = 0, doppelt = 0;
  alle.forEach((z, i) => {
    if (!jede && vorher.some((da) => enthalten(z, da))) { doppelt++; fertig.add(i); return; }
    if (q.zeilen.length >= GRENZEN.aufgaben) return;
    const y = bereinigeZeile(z, ids); if (!y) return;
    q.zeilen.push(y); neu++; fertig.add(i);
    const s = unsicher?.get(i); if (s) (q.ansehen ??= {})[y.id] = s.join(' ').slice(0, GRENZEN.kurz);
  });
  return { neu, doppelt, fertig };
}
const VOLL = () => [T(`Höchstens ${GRENZEN.aufgaben} Aufgaben je Quest`, `At most ${GRENZEN.aufgaben} tasks per quest`), T('Der Rest wurde nicht übernommen. Mach daraus eine zweite Quest.', 'The rest was not added. Make a second quest from it.')] as const;
/** Wer „Weiter“ drückt, ohne vorher zu übernehmen, verliert nichts. null: Es gab keinen Text. erkannt 0: Der Text bleibt im Feld. */
export interface Uebernommen { neu: number; erkannt: number; ohneLoesung: number; /** Aufgaben mit „Bitte ansehen“ */ unsicher: number; doppelt: number; /** Im Feld steht noch, was nicht mitkam */ rest: boolean }
export function uebernimmOffenes(q: Quest): Uebernommen | null {
  if (!offen.trim() || offenFuer !== q.id || q.tabelle) return null;
  const g = liesMaterial(offen, zwei), erkannt = g.zeilen.length;
  if (!erkannt) return { neu: 0, erkannt, ohneLoesung: 0, unsicher: 0, doppelt: 0, rest: true };
  const { neu, doppelt, fertig } = nimm(q, g.zeilen, false, g.unsicher); q.titel ||= g.titel.slice(0, GRENZEN.titel);
  const bleibt = g.rest((i) => fertig.has(i)).trim();
  // Aus einer Tabelle mit zwei Spalten soll auch der Rest dasselbe werden
  if (neu || doppelt) { zuletzt = offen; if (!bleibt) zwei = ''; else if (g.zweispaltig) zwei ||= g.zeilen[0].typ === 'zuordnen' ? 'paare' : 'fragen'; merkeText(q.id, bleibt); }
  rest = neu || doppelt ? bleibt : offen.trim(); mehr = neu + doppelt < erkannt; // Ein übriger Titel soll die Liste nicht verdecken
  return { neu, erkannt, doppelt, rest: !!bleibt, ohneLoesung: q.zeilen.filter((z) => maengel(z).length).length, unsicher: zweifelhafte(q).length };
}
/** Was nach dem Übernehmen zu sagen ist, gleich für beide Knöpfe. */
export function meldeUebernommen(r: Uebernommen) {
  const zuviel = r.neu + r.doppelt < r.erkannt;
  if (!r.neu && !zuviel) { meldung(T('Nichts Neues', 'Nothing new'), T('Diese Aufgaben stehen schon in der Liste.', 'These tasks are already in the list.')); return; }
  if (zuviel) meldung(VOLL()[0], T(`${r.neu ? `${aufgabenZahl(r.neu)} übernommen. ` : ''}Der Rest steht noch im Textfeld. Mach daraus eine zweite Quest.`, `${r.neu ? `${aufgabenZahl(r.neu)} added. ` : ''}The rest is still in the text field. Make a second quest from it.`));
  else if (r.rest) meldung(T(`${aufgabenZahl(r.neu)} übernommen`, `${aufgabenZahl(r.neu)} added`), T('Was nicht mitkam, steht über der Liste.', 'What was left out is shown above the list.'));
  if (r.doppelt) meldung(r.doppelt === 1 ? T('Eine Aufgabe war schon da', 'One task was already there') : T(`${r.doppelt} Aufgaben waren schon da`, `${r.doppelt} tasks were already there`), T('Sie stehen nicht doppelt in der Liste.', 'They are not in the list twice.'));
  if (!zuviel && !r.rest) meldung(T(`${aufgabenZahl(r.neu)} übernommen`, `${aufgabenZahl(r.neu)} added`), r.ohneLoesung ? T('Trag in der Liste die fehlenden Lösungen ein.', 'Fill in the missing solutions in the list.') : r.unsicher ? T('Schau dir die Aufgaben mit „Bitte ansehen“ an.', 'Look at the tasks marked “Please check”.') : T('Schau sie in der Liste noch einmal an.', 'Take another look at them in the list.'));
}

export function schrittMaterial(q: Quest, u: Umgebung): HTMLElement {
  if (offenFuer !== q.id) { offen = gemerkterText(q.id); offenFuer = q.id; zwei = ''; zuletzt = rest = ''; weg = 'text'; mehr = false; if (q.zeilen.length && offen.trim() && !liesMaterial(offen).zeilen.length) rest = offen.trim(); if (!offen.trim()) dateiHinweis = ''; }
  const box = el('div', 'schritt');
  const flaeche = el('section', 'kasten eingabe'), liste = el('section', 'aufgaben');
  const stand = (gelesen = 0) => { const n = q.tabelle || restUnveraendert() ? 0 : gelesen; u.weiter(q.zeilen.length > 0 || n > 0, n); };
  /** Dateien laufen in dasselbe Textfeld wie Eingefügtes: So sieht man, was gelesen wurde, und kann es ausbessern */
  const nimmDatei = async (f: File) => {
    if (/\.(?:json|schmelz)$/i.test(f.name)) { u.questDatei(f); return; }
    const g = await liesMitMeldung(f, () => { weg = 'ki'; mehr = true; male(); }); if (!g || offenFuer !== q.id) return;
    const los = () => { if (offen.trim()) zuletzt = offen; merkeText(q.id, g.text); dateiHinweis = g.hinweis; rest = ''; zwei = ''; weg = 'text'; mehr = true; u.merke(); male(); meldeDatei(f, g.hinweis); flaeche.querySelector<HTMLElement>('.vorschau h2')?.focus({ preventScroll: true }); };
    if (offen.trim() && offen.trim() !== g.text) frage(T('Text im Feld ersetzen?', 'Replace the text in the field?'), T('Im Feld steht noch Text, den du nicht übernommen hast. Die Datei tritt an seine Stelle. Geh zurück, wenn du ihn noch brauchst.', 'There is still text in the field that you have not added. The file takes its place. Go back if you still need it.'), T('Ersetzen', 'Replace'), los); else los();
  };
  const uebrig = el('div', 'uebrig');
  let male = (_fokus = false) => {};
  const zeichneListe = () => { maleListe(liste, q, u, zeichneListe); male(); };
  abwurf.nimm = q.tabelle ? null : (f) => void nimmDatei(f);
  if (q.tabelle) box.append(sheetVerbunden(q, u), liste);
  else {
    const reiter = el('div', 'reiter wege'), auf = knopf(T('Mehr Material hinzufügen', 'Add more material'), 'mehr-material', () => { mehr = true; male(); flaeche.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true }); }, 'plus'); reiter.setAttribute('role', 'tablist'); reiter.setAttribute('aria-label', T('Wie kommt dein Material herein?', 'How do you want to add your material?'));
    const wege: [Weg, string][] = [['text', T('Text oder Datei', 'Text or file')], ['ki', T('Mit KI umwandeln', 'Convert with AI')], ['einzeln', T('Einzeln schreiben', 'Write one by one')], ['tabelle', 'Google Sheet']];
    male = (fokus = false) => {
      // Sind Aufgaben da und das Feld ist leer, gehört die Seite der Liste
      const zu = q.zeilen.length > 0 && !mehr && (!offen.trim() || restUnveraendert()); auf.hidden = !zu; reiter.hidden = flaeche.hidden = zu; uebrig.hidden = !zu || !offen.trim();
      if (!uebrig.hidden) {
        const z = offen.split('\n').map((s) => s.trim()).filter(Boolean), erste = z[0].length > 90 ? `${z[0].slice(0, 88)}…` : z[0];
        uebrig.replaceChildren(el('p', '', el('strong', '', T('Nicht übernommen: ', 'Left out: ')), `„${erste}“`, z.length > 1 ? T(` und ${z.length - 1} weitere ${z.length === 2 ? 'Zeile' : 'Zeilen'}`, ` and ${z.length - 1} more ${z.length === 2 ? 'line' : 'lines'}`) : ''),
          el('div', 'reihe', knopf(T('Ansehen', 'View'), 'klein', () => { mehr = true; weg = 'text'; male(); flaeche.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true }); }), knopf(T('Verwerfen', 'Discard'), 'klein', () => { zuletzt = offen; merkeText(q.id, ''); rest = ''; u.merke(); male(); auf.focus({ preventScroll: true }); })));
      }
      if (zu) { stand(); return; }
      reiter.replaceChildren(...wege.map(([w, name], i) => {
        const b = knopf(name, w === weg ? 'an' : '', () => { weg = w; male(true); });
        b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(w === weg)); b.tabIndex = w === weg ? 0 : -1;
        b.onkeydown = (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { weg = wege[(i + d + wege.length) % wege.length][0]; male(true); } };
        return b;
      }));
      if (fokus) reiter.querySelector<HTMLElement>('.an')?.focus();
      // Aus der KI zurück: Die Antwort ersetzt den alten Text, denn der steckt schon darin
      flaeche.replaceChildren(...(weg === 'text' ? wegText(q, u, stand, () => { weg = 'ki'; male(true); }, (f) => void nimmDatei(f)) : weg === 'ki' ? wegKi((antwort) => { offen = antwort; zwei = ''; merkeText(q.id, offen); weg = 'text'; male(); flaeche.querySelector('textarea')?.focus(); }) : weg === 'tabelle' ? wegTabelle(q, u) : wegEinzeln(q, u, zeichneListe)));
      if (weg !== 'text') stand(offen.trim() ? liesMaterial(offen, zwei).zeilen.length : 0);
    };
    male();
    flaeche.setAttribute('role', 'tabpanel');
    box.append(auf, uebrig, reiter, flaeche, liste);
  }
  maleListe(liste, q, u, zeichneListe); if (q.tabelle) stand();
  return box;
}

// ---------- Einfügen mit Vorschau ----------
function wegText(q: Quest, u: Umgebung, stand: (n?: number) => void, zurKi: () => void, nimmDatei: (f: File) => void): HTMLElement[] {
  const feld = el('textarea', 'material'), rechts = el('div', 'vorschau');
  feld.value = offen; feld.spellcheck = false;
  feld.placeholder = PLATZHALTER();
  feld.setAttribute('aria-label', T('Dein Material', 'Your material'));
  let uhr = 0;
  const lies = () => {
    if (feld.value !== offen) merkeText(q.id, feld.value);
    const leer = !offen.trim(); wurzel.classList.toggle('leer', leer);
    if (leer) {
      stand();
      rechts.replaceChildren(ablage(nimmDatei), el('div', 'reihe', knopf(T('Beispiel einsetzen', 'Insert an example'), 'klein', () => { feld.value = BEISPIEL(); zwei = ''; lies(); feld.focus(); }),
        zuletzt ? knopf(T('Letzten Text zurückholen', 'Bring back the last text'), 'klein', () => { feld.value = zuletzt; lies(); feld.focus(); }) : null));
      return;
    }
    const g = liesMaterial(offen, zwei);
    stand(g.zeilen.length);
    rechts.replaceChildren(...maleVorschau(g, feld, (w) => { zwei = w; lies(); rechts.querySelector<HTMLElement>('.wahl-zwei .an')?.focus(); }, zurKi, q.zeilen.length > 0));
  };
  feld.oninput = () => { merkeText(q.id, feld.value); u.merke(); clearTimeout(uhr); uhr = window.setTimeout(lies, 200); };
  // Chrome braucht für sehr lange Texte viele Sekunden zum Einfügen, der direkte Weg nicht
  feld.onpaste = (e) => {
    const text = eingefuegt(e); if (text.length < 15000 && text === (e.clipboardData?.getData('text/plain') ?? '').replace(/\r\n?/g, '\n')) return;
    e.preventDefault(); feld.setRangeText(text, feld.selectionStart, feld.selectionEnd, 'end'); feld.dispatchEvent(new Event('input'));
  };
  const wurzel = el('div', 'zweispaltig einfuegen');
  lies();
  const hilfe = el('details', 'schreibweise', el('summary', '', T('So schreibst du Aufgaben auf', 'How to write tasks')),
    el('p', 'hinweis-klein', T('Zwischen zwei Aufgaben steht eine leere Zeile. Die richtige Antwort bekommt einen Stern.', 'Leave an empty line between two tasks. The correct answer gets an asterisk.')),
    el('dl', '', ...MUSTER().flatMap(([name, text]) => [el('dt', '', name), el('dd', '', el('pre', '', text))])));
  wurzel.append(el('div', '', feld, hilfe), rechts);
  return [wurzel];
}
export const PLATZHALTER = () => T('Text hier einfügen, zum Beispiel aus Word, Teams oder einer Mail.\n\nWas ist die Hauptstadt von Italien?\n- Mailand\n- Rom *\n- Turin', 'Paste your text here, for example from Word, Teams or an email.\n\nWhat is the capital of Italy?\n- Milan\n- Rome *\n- Turin');
/** Feld für eine Datei: anklicken oder hineinziehen */
export function ablage(nimm_: (f: File) => void): HTMLElement {
  const wahl = el('input'); wahl.type = 'file'; wahl.accept = DATEIARTEN; wahl.hidden = true;
  wahl.onchange = () => { const f = wahl.files?.[0]; wahl.value = ''; if (f) nimm_(f); };
  const b = el('button', 'ablage', symbol('datei'), el('strong', '', T('Datei wählen', 'Choose a file')), el('span', 'nur-maus', T('oder hierher ziehen', 'or drag it here')), el('small', '', 'Word, PDF, Excel, CSV'));
  b.type = 'button'; b.onclick = () => wahl.click();
  return el('div', '', b, wahl);
}
/** Liest eine Datei und sagt, wenn es nicht geht. zurKi: Scans und Fotos kann ein KI-Werkzeug abschreiben */
export async function liesMitMeldung(f: File, zurKi: () => void): Promise<{ text: string; hinweis: string } | null> {
  document.body.classList.add('liest');
  try { return await liesDokument(f); } catch (e) {
    const x = e instanceof DateiFehler ? e : new DateiFehler(T('Diese Datei lässt sich nicht lesen', 'This file cannot be read'), T('Öffne sie, markier alles, kopier es und füg es hier ein.', 'Open it, select everything, copy it and paste it here.'));
    const w = oeffneFenster({ titel: x.titel, klasse: 'schmal' }); w.inhalt.append(el('p', 'datei-name', f.name), el('p', '', x.hilfe));
    w.fuss.append(...(x.ki ? [knopf(t().fertig, '', w.schliessen), knopf(T('Mit KI umwandeln', 'Convert with AI'), 'haupt', () => { w.schliessen(); zurKi(); })] : [knopf(t().fertig, 'haupt', w.schliessen)]));
    return null;
  } finally { document.body.classList.remove('liest'); }
}
/** Was beim Lesen der Datei auf der Strecke blieb, steht über der Vorschau, bis der Text weg ist */
let dateiHinweis = '';
/** Eingefügter Text samt Hochzahlen, die im reinen Text fehlen */
export const eingefuegt = (e: ClipboardEvent) => mitHochzahlen((e.clipboardData?.getData('text/plain') ?? '').replace(/\r\n?/g, '\n'), e.clipboardData?.getData('text/html') ?? '');
export const meldeDatei = (f: File, hinweis: string) => meldung(T(`„${f.name.slice(0, 60)}“ gelesen`, `“${f.name.slice(0, 60)}” read`), hinweis || T('Alles ist in diesem Browser geblieben.', 'Everything stayed in this browser.'));

function maleVorschau(g: Gelesen, feld: HTMLTextAreaElement, waehle: (w: 'paare' | 'fragen') => void, zurKi: () => void, schonWelche = false): HTMLElement[] {
  const n = g.zeilen.length, namen = TYPNAMEN(), aus: HTMLElement[] = [], kiZuerst = g.offeneFragen > n || !n;
  const h2 = el('h2', '', n ? T(`${aufgabenZahl(n)} erkannt`, `${aufgabenZahl(n)} recognised`) : schonWelche ? T('Hier steht keine weitere Aufgabe', 'There is no further task here') : T('Noch keine Aufgabe erkannt', 'No task recognised yet')); h2.tabIndex = -1;
  aus.push(el('div', 'vorschau-kopf', h2));
  if (dateiHinweis && feld.value.trim()) aus.push(el('p', 'warnkasten', dateiHinweis));
  if (g.zweispaltig) {
    const paare = g.zeilen.some((z) => z.typ === 'zuordnen');
    const b = (name: string, an: boolean, w: 'paare' | 'fragen') => { const x = knopf(name, an ? 'klein an' : 'klein', () => waehle(w)); x.setAttribute('aria-pressed', String(an)); return x; };
    aus.push(el('div', 'reihe wahl-zwei', el('span', '', T('Was soll aus der Tabelle werden?', 'What should the table become?')), b(T('Zuordnen', 'Matching'), paare, 'paare'), b(g.breit ? T('Fragen mit Auswahl', 'Multiple choice') : T('Eintippen', 'Type the answer'), !paare, 'fragen')));
  }
  // Zwei Spalten ohne Schlüssel sind gelesen, es fehlt nur die Bestätigung
  const paareOffen = g.zeilen.filter(nurBestaetigen).length, ohne = g.zeilen.filter(brauchtLoesung).length - paareOffen;
  if (paareOffen) aus.push(el('p', 'warnkasten', T(`${paareOffen === 1 ? 'Eine Aufgabe zum Zuordnen hat' : `${paareOffen} Aufgaben zum Zuordnen haben`} keinen Lösungsschlüssel. Nach dem Übernehmen bestätigst du die Paare mit einem Klick oder ordnest sie zu.`, `${paareOffen === 1 ? 'One matching task has' : `${paareOffen} matching tasks have`} no answer key. After adding, confirm the pairs with one click or match them yourself.`)));
  if (ohne) aus.push(el('p', 'warnkasten', T(`${ohne === 1 ? 'Bei einer Aufgabe' : `Bei ${ohne} Aufgaben`} fehlt die Lösung. Übernimm sie trotzdem, danach trägst du die Lösung in der Liste ein.`, `${ohne === 1 ? 'One task has' : `${ohne} tasks have`} no solution yet. Add ${ohne === 1 ? 'it' : 'them'} anyway, then fill in the solution in the list.`)));
  const zweifel_ = g.zeilen.filter((_, i) => g.unsicher.has(i)).length;
  if (zweifel_) aus.push(el('p', 'warnkasten', T(`${zweifel_ === 1 ? 'Eine Aufgabe wurde' : `${zweifel_} Aufgaben wurden`} vielleicht falsch gelesen. Schau dort nach, wo „Bitte ansehen“ steht.`, `${zweifel_ === 1 ? 'One task may' : `${zweifel_} tasks may`} have been read incorrectly. Look where it says “Please check”.`)));
  if (g.offeneFragen || (!n && feld.value.trim().length > 60)) {
    aus.push(el('div', 'warnkasten', el('p', '', g.offeneFragen
      ? T(`${g.offeneFragen === 1 ? 'Eine offene Frage kommt' : `${g.offeneFragen} offene Fragen kommen`} nicht mit, denn freie Antworten kann das Spiel nicht prüfen. Eine KI kann daraus Aufgaben zum Ankreuzen machen.`, `${g.offeneFragen === 1 ? 'One open question is' : `${g.offeneFragen} open questions are`} left out, because the game cannot check free answers. An AI can turn them into multiple choice.`)
      : T('Das Spiel findet hier keine Aufgaben. Eine KI kann den Text umwandeln. Oder schau unten nach, wie man Aufgaben schreibt.', 'The game finds no tasks here. An AI can convert the text. Or see below how to write tasks.')),
    knopf(T('Mit KI umwandeln', 'Convert with AI'), kiZuerst && !n ? 'haupt' : 'klein', zurKi)));
  }
  const springe = (nr: number) => {
    const z = feld.value.split('\n'), ab = z.slice(0, nr - 1).join('\n').length + (nr > 1 ? 1 : 0);
    feld.focus(); feld.setSelectionRange(ab, ab + (z[nr - 1]?.length ?? 0));
    feld.scrollTop = Math.max(0, (nr / z.length) * feld.scrollHeight - feld.clientHeight / 2);
  };
  const zeigen = g.hinweise.filter((h) => !h.loesung);
  if (zeigen.length) {
    aus.push(el('ul', 'hinweise', ...zeigen.slice(0, 30).map((h) => {
      const b = knopf(T(`Zeile ${h.zeile}`, `Line ${h.zeile}`), 'nur-text', () => springe(h.zeile));
      return el('li', h.ernst ? 'ernst' : '', b, el('span', '', h.text));
    })));
  }
  aus.push(el('ol', 'erkannt', ...g.zeilen.map((z, i) => { const s = g.unsicher.get(i); return el('li', maengel(z).length ? 'offen' : '', el('small', '', namen[z.typ as AufgabenTyp]), el('strong', '', ohneLuecke(z)), kurzLoesung(z, !s), s ? el('p', 'ansehen', el('strong', '', T('Bitte ansehen: ', 'Please check: ')), s.join(' ')) : null); })));
  return aus;
}
/** Lückentexte mit eingesetzter Lösung, alles andere als Fragetext. */
const ohneLuecke = (z: Zeile) => (z.frage || z.titel).trim();
/** Paare vom Blatt: Die rechte Spalte kann gemischt sein, das sagt nur die Lehrkraft */
const nurBestaetigen = (z: Zeile) => z.typ === 'zuordnen' && teile(z.richtig).length > 1 && teile(z.richtig).length === teile(z.antworten).length;
export function kurzLoesung(z: Zeile, sicher = true): HTMLElement {
  const a = teile(z.antworten), r = teile(z.richtig), p = el('div', sicher ? 'loesung' : 'loesung unsicher');
  if (z.typ === 'multiple_choice') a.forEach((x) => p.append(el('span', r.includes(x) ? 'ok' : '', x)));
  else if (z.typ === 'wahr_falsch') p.append(el('span', 'ok', r[0] === 'wahr' ? T('stimmt', 'true') : r[0] ? T('stimmt nicht', 'false') : '?'));
  else if (z.typ === 'zuordnen') a.forEach((x, i) => p.append(el('span', '', nurBestaetigen(z) && !rechts(x) ? `${links(x)} – ${r[i]}?` : x)));
  else if (z.typ === 'reihenfolge') a.forEach((x, i) => p.append(el('span', '', `${i + 1}. ${x}`)));
  else if (z.typ === 'dialog') a.forEach((x) => p.append(el('span', x[0] === '*' ? 'ok' : '', x.replace(/^[*-]/, ''))));
  else if (z.typ === 'bild_klick') p.append(el('span', '', T('Stelle im Bild', 'Spot in the picture')));
  else if (z.typ === 'zahl') {
    const n = leseLoesung(r[0] ?? '', zahlSprache(z)), zeig = (x: (typeof n & object)['werte'][number]) => zeigeZahl(x, zahlSprache(z));
    p.append(el('span', 'ok', n ? n.werte.map(zeig).join(T(' oder ', ' or ')) + (n.ab ? ` ± ${zeig(n.ab)}` : '') : r[0] ?? '?'));
    if (n && n.werte.length > 1) p.append(el('small', '', T('Die Zahl ist mehrdeutig, beides gilt. Leg sie unter „Ändern“ fest.', 'The number is ambiguous, both count. Settle it under “Edit”.')));
  } else r.forEach((x) => {
    p.append(el('span', 'ok', x.replace(/\//g, ' / ')));
    // Im Lückentext bleibt „1.000“ stehen. Hier steht, was damit gemeint ist.
    const n = a.length ? [] : x.split('/').map((y) => lesarten(y, zahlSprache(z))).filter((y, i) => /[\s.,'’]\d{3}/.test(x.split('/')[i]) && y.length).flat();
    if (n.length) p.append(el('small', '', T('zählt als ', 'counts as ') + n.map((y) => zeigeZahl(y, zahlSprache(z))).join(T(' und ', ' and '))));
  });
  return p;
}

// ---------- KI ----------
function wegKi(weiter: (antwort: string) => void): HTMLElement[] {
  const dabei = offen.trim(), p = el('textarea', 'prompt'); p.value = KI_PROMPT() + (dabei ? `\n${dabei}\n` : ''); p.readOnly = true; p.setAttribute('aria-label', T('Text für das KI-Werkzeug', 'Text for the AI tool'));
  const kopiere = knopf(T('Auftrag kopieren', 'Copy instructions'), 'haupt', async () => {
    try { await navigator.clipboard.writeText(p.value); } catch { p.focus(); p.select(); document.execCommand('copy'); }
    kopiere.lastElementChild!.textContent = t().kopiert;
  });
  // Die Antwort kommt gleich hier hinein. Danach geht es mit der Vorschau im ersten Reiter weiter.
  const antwort = el('textarea', 'antwort'); antwort.rows = 4; antwort.spellcheck = false; antwort.placeholder = T('Antwort der KI hier einfügen', 'Paste the answer of the AI here'); antwort.setAttribute('aria-label', antwort.placeholder);
  const los = knopf(T('Aufgaben erkennen', 'Find the tasks'), 'haupt', () => weiter(antwort.value)); los.hidden = true; antwort.oninput = () => { los.hidden = !antwort.value.trim(); };
  antwort.onpaste = (e) => { const s = eingefuegt(e); if (!s.trim() || antwort.value.trim()) return; e.preventDefault(); weiter(s); };
  return [el('h2', '', T('Arbeitsblatt von einer KI umwandeln lassen', 'Let an AI convert your worksheet')),
    el('ol', 'ki-schritte',
      el('li', '', el('div', '', el('strong', '', T('Auftrag kopieren', 'Copy the instructions')), p, el('div', 'reihe', kopiere))),
      el('li', '', el('div', '', el('strong', '', T('In ein KI-Werkzeug deiner Wahl einfügen', 'Paste them into an AI tool of your choice')), el('p', '', dabei ? T('Dein eingefügter Text steht schon am Ende. Lies vorher nach, dass keine Namen darin sind.', 'The text you pasted is already at the end. Check first that it contains no names.') : T('Häng dein Arbeitsblatt an, zum Beispiel als Foto, Scan oder PDF.', 'Attach your worksheet, for example as a photo, scan or PDF.')))),
      el('li', '', el('div', '', el('strong', '', T('Antwort zurückbringen', 'Bring back the answer')), antwort, el('div', 'reihe', los)))),
    el('ul', 'achtung',
      el('li', '', T('Gib keine Namen, Noten oder andere Daten von Schüler:innen ein.', 'Do not enter names, grades or other data about students.')),
      el('li', '', T('Lies jede Aufgabe und jede Lösung nach. KI macht Fehler.', 'Check every task and every solution. AI makes mistakes.')),
      el('li', '', T('Nimm nur Material, das du verwenden darfst. Scans aus Schulbüchern gehören nicht in ein KI-Werkzeug und nicht in einen Link für alle.', 'Only use material you are allowed to use. Scans of textbooks do not belong in an AI tool or in a link for everyone.')))];
}

// ---------- Google Sheet ----------
function wegTabelle(q: Quest, u: Umgebung): HTMLElement[] {
  const adresse = el('input'); adresse.type = 'text'; adresse.placeholder = 'https://docs.google.com/spreadsheets/d/e/…'; adresse.setAttribute('aria-label', T('Adresse des Google Sheets', 'Address of the Google Sheet'));
  const status = el('p', 'hinweis-klein'); status.setAttribute('role', 'status');
  const lade = async (verbinden: boolean) => {
    const url = googleAdresse(adresse.value);
    if (!url) { status.textContent = T('Das ist nicht die Adresse zum Veröffentlichen. Sie beginnt mit https://docs.google.com/spreadsheets/d/e/', 'This is not the publishing address. It starts with https://docs.google.com/spreadsheets/d/e/'); return; }
    status.textContent = T('Die Tabelle wird geladen …', 'Loading the table …');
    try {
      let fehlen: Hinweis[] = [];
      const z = await ladeSheet(url, (h) => { fehlen = h; });
      if (!z.length) { status.textContent = T('In der Tabelle wurde keine Aufgabe erkannt.', 'No task was recognised in the table.'); return; }
      if (verbinden) {
        const los = () => { q.tabelle = url; q.zeilen = z; u.merke(); u.neuZeichnen(); meldeSheet(fehlen); };
        if (q.zeilen.length) frage(T('Aufgaben ersetzen?', 'Replace tasks?'), T('Eine verbundene Quest hat nur die Aufgaben aus dem Sheet. Die Aufgaben in der Liste fallen weg.', 'A connected quest only has the tasks from the sheet. The tasks in the list are removed.'), T('Ersetzen', 'Replace'), los); else los();
      } else {
        const n = nimm(q, z); u.merke(); u.neuZeichnen(); meldung(T(`${aufgabenZahl(n.neu)} übernommen`, `${aufgabenZahl(n.neu)} added`), n.doppelt ? T('Was schon in der Liste stand, kommt nicht noch einmal.', 'What was already in the list is not added again.') : '');
        if (n.fertig.size < z.length) meldung(...VOLL());
        meldeSheet(fehlen);
      }
    } catch (e) { status.textContent = e instanceof QuestFehler && e.art === 'gross' ? T('Diese Tabelle ist zu groß.', 'This table is too large.') : T('Die Tabelle ist nicht erreichbar. Ist sie veröffentlicht?', 'The table cannot be reached. Is it published?'); }
  };
  return [
    el('div', 'schmale-spalte', el('h2', '', T('Aufgaben aus einem Google Sheet', 'Tasks from a Google Sheet')),
      el('ol', 'anleitung', el('li', '', T('Im Sheet: Datei, Freigeben, Im Web veröffentlichen', 'In the sheet: File, Share, Publish to web')), el('li', '', T('Das Tabellenblatt wählen, Format „Kommagetrennte Werte (.csv)“, veröffentlichen', 'Choose the sheet and “Comma-separated values (.csv)”, then publish')), el('li', '', T('Die Adresse hier einfügen', 'Paste the address here'))),
      adresse, el('div', 'reihe', knopf(T('Verbinden', 'Connect'), 'haupt', () => void lade(true)), knopf(T('Nur einmal übernehmen', 'Import once'), '', () => void lade(false))), status,
      el('p', 'hinweis-klein', T('Verbunden heißt: Änderungen im Sheet gelten beim nächsten Start des Spiels, der Link bleibt gleich. Dafür lädt das Spiel die Tabelle bei jedem Start von Google. Ein veröffentlichtes Sheet kann jede Person mit der Adresse lesen, auch die Lösungen.', 'Connected means: changes in the sheet apply the next time the game starts, the link stays the same. For this, the game loads the table from Google at every start. Anyone with the address can read a published sheet, including the solutions.')))];
}
/** Zeilen, die das Spiel im Sheet nicht lesen kann oder die zu viel sind */
const meldeSheet = (h: Hinweis[]) => { if (h.length) meldung(T('Nicht alles aus dem Sheet kommt mit', 'Not everything from the sheet is included'), h.slice(0, 2).map((x) => T(`Zeile ${x.zeile}: ${x.text}`, `Row ${x.zeile}: ${x.text}`)).join(' ') + (h.length > 2 ? T(` Und ${h.length - 2} weitere Stellen.`, ` And ${h.length - 2} more places.`) : '')); };
function sheetVerbunden(q: Quest, u: Umgebung): HTMLElement {
  const status = el('p', 'hinweis-klein'); status.setAttribute('role', 'status');
  return el('section', 'kasten', el('h2', '', T('Mit einem Google Sheet verbunden', 'Connected to a Google Sheet')),
    el('p', '', T('Die Aufgaben kommen bei jedem Start aus dem Sheet. Ändern kannst du sie dort.', 'The tasks come from the sheet at every start. You can change them there.')), el('p', 'adresse-zeile', q.tabelle),
    el('div', 'reihe', knopf(T('Neu laden', 'Reload'), 'haupt', async () => {
      try { let fehlen: Hinweis[] = []; const z = await ladeSheet(q.tabelle, (h) => { fehlen = h; }); if (z.length) q.zeilen = z; u.merke(); u.neuZeichnen(); meldung(T(`${aufgabenZahl(z.length)} geladen`, `${aufgabenZahl(z.length)} loaded`)); meldeSheet(fehlen); } catch { status.textContent = T('Die Tabelle ist gerade nicht erreichbar.', 'The table cannot be reached right now.'); }
    }), knopf(T('Verbindung lösen, Aufgaben behalten', 'Disconnect, keep the tasks'), '', () => { q.tabelle = ''; u.merke(); u.neuZeichnen(); })), status);
}

// ---------- Einzeln ----------
function wegEinzeln(q: Quest, u: Umgebung, fertig: () => void): HTMLElement[] {
  const namen = TYPNAMEN();
  return [el('h2', '', T('Welche Aufgabe soll es sein?', 'What kind of task do you want?')),
    el('div', 'typen', ...TYPEN.map((typ) => knopf(namen[typ], '', () => q.zeilen.length >= GRENZEN.aufgaben ? meldung(VOLL()[0], T('Entfern zuerst eine Aufgabe oder mach eine zweite Quest.', 'Remove a task first or make a second quest.')) : bearbeite(leereZeile(typ), true, GRENZEN.bilder - bilder(q), (z) => { if (nimm(q, [z], true).neu) { u.merke(); fertig(); } })))),
    el('h2', '', T('Oder aus dem Spiel nehmen', 'Or take some from the game')),
    el('p', '', T('Die Aufgaben, die im Spiel schon eingebaut sind, kannst du mit deinen mischen.', 'You can mix the tasks that are already built into the game with your own.')),
    knopf(T('Aufgaben des Spiels ansehen', 'Browse the built-in tasks'), '', () => void ausSpiel(q, u, fertig))];
}
/** Gespräch aus der Tabelle dialoge.csv als Text in der Aufgabe. null, wenn es verzweigt. */
function gespraechText(s: DialogSchritt[] | undefined): string | null {
  const aus: string[] = []; let id = s?.[0]?.schritt ?? '';
  for (let n = 0; id && n < 20; n++) {
    const x = s!.find((y) => y.schritt === id); if (!x) break;
    aus.push(`${x.sprecher}: ${x.text}`, ...x.optionen.map((o) => (o.richtig ? '*' : '-') + o.text));
    const w = new Set(x.optionen.filter((o) => o.richtig).map((o) => o.weiter));
    if (w.size > 1) return null;
    id = [...w][0] ?? '';
  }
  return aus.length ? aus.map((x) => x.replace(/\|/g, '∣')).join('|') : null;
}
async function ausSpiel(q: Quest, u: Umgebung, fertig: () => void) {
  let zeilen: Zeile[], dialoge: Map<string, DialogSchritt[]>;
  try { const e = await ladeEinstellungen(); [zeilen, dialoge] = await Promise.all([ladeZeilen(e.aufgabenQuelle), ladeDialoge(e.dialogQuelle)]); }
  catch { meldung(T('Laden hat nicht geklappt', 'Loading did not work'), T('Prüf die Internetverbindung.', 'Check your internet connection.')); return; }
  const brauchbar = zeilen.flatMap((z) => {
    if (!z.id || !TYPEN.includes(z.typ as AufgabenTyp)) return [];
    const k: Zeile = { ...z, ort: '', id: neueKennung() };
    if (k.typ === 'dialog') { const g = gespraechText(dialoge.get(z.frage)); if (!g) return []; k.antworten = g; k.frage = ''; }
    return maengel(k).length ? [] : [k];
  });
  const w = oeffneFenster({ titel: T('Aufgaben des Spiels', 'Built-in tasks'), klasse: 'weit' }), gewaehlt = new Set<Zeile>();
  const los = knopf('', 'haupt', () => { w.schliessen(); if (nimm(q, [...gewaehlt], true).neu < gewaehlt.size) meldung(...VOLL()); u.merke(); fertig(); });
  const stand = () => { los.disabled = !gewaehlt.size; los.lastElementChild!.textContent = T(`${aufgabenZahl(gewaehlt.size)} übernehmen`, `Add ${aufgabenZahl(gewaehlt.size)}`); };
  for (const fach of [...new Set(brauchbar.map((z) => z.fach))].sort()) {
    w.inhalt.append(el('details', 'fach', el('summary', '', `${fach} (${brauchbar.filter((z) => z.fach === fach).length})`), ...brauchbar.filter((z) => z.fach === fach).map((z) => {
      const h = el('input'); h.type = 'checkbox'; h.onchange = () => { if (h.checked) gewaehlt.add(z); else gewaehlt.delete(z); stand(); };
      return el('label', 'nimm', h, el('span', '', el('strong', '', z.titel || z.frage.slice(0, 60)), el('small', '', z.frage.slice(0, 140))));
    })));
  }
  stand(); w.fuss.append(knopf(T('Abbrechen', 'Cancel'), '', w.schliessen), los);
}

// ---------- Liste ----------
function maleListe(box: HTMLElement, q: Quest, u: Umgebung, neu: () => void) {
  const namen = TYPNAMEN(), n = q.zeilen.length, fest = !!q.tabelle;
  const geaendert = (fokus = -1) => { u.merke(); neu(); if (fokus >= 0) box.querySelectorAll<HTMLElement>('.aufgabe')[fokus]?.querySelector<HTMLElement>('button')?.focus(); };
  if (!n) { box.replaceChildren(); return; }
  const fehlt = el('p', 'warnkasten'), zaehle = () => {
    const k = fest ? 0 : q.zeilen.filter(brauchtLoesung).length; fehlt.hidden = !k;
    fehlt.textContent = T(`${k === 1 ? 'Bei einer Aufgabe' : `Bei ${k} Aufgaben`} fehlt noch die Lösung. Trag sie gleich hier ein. Ohne Lösung fehlt die Aufgabe im Spiel.`, `${k === 1 ? 'One task still needs' : `${k} tasks still need`} a solution. Fill it in right here. Without a solution, the task is missing in the game.`);
  };
  zaehle();
  const h2 = el('h2', '', T(`Deine Aufgaben (${n})`, `Your tasks (${n})`)), k = zweifelhafte(q).length; h2.tabIndex = -1;
  box.replaceChildren(el('div', 'vorschau-kopf', h2, el('div', 'reihe', knopf(T('Alle durchsehen', 'Review all'), 'klein', () => sieheDurch(q, u.merke, () => { neu(); box.querySelector<HTMLElement>('.vorschau-kopf button')?.focus({ preventScroll: true }); })))), fehlt,
    ...(k ? [el('p', 'warnkasten', T(`${k === 1 ? 'Eine Aufgabe wurde' : `${k} Aufgaben wurden`} vielleicht falsch gelesen. Prüf sie und drück „Passt so“ oder „Ändern“.`, `${k === 1 ? 'One task may' : `${k} tasks may`} have been read incorrectly. Check and press “Correct as it is” or “Edit”.`))] : []),
    ...(alteFassung(q) ? [el('p', 'warnkasten', `${alteFassungHinweis()} ${T('Den neuen Link gibt es in Schritt 3.', 'You get the new link in step 3.')}`)] : []),
    el('ol', 'aufgaben-karten', ...q.zeilen.map((z, i) => {
      const m = maengel(z), wort = `${T('Aufgabe', 'Task')} ${i + 1}`;
      const sym = (name: 'hoch' | 'runter' | 'korb', text: string, f: () => void, aus = false) => { const b = knopf('', 'klein nur-symbol', f, name); b.setAttribute('aria-label', `${wort}: ${text}`); b.title = text; b.disabled = aus; return b; };
      const tausche = (j: number) => { [q.zeilen[i], q.zeilen[j]] = [q.zeilen[j], q.zeilen[i]]; geaendert(j); };
      const bild = z.medien.startsWith('data:') ? el('img', 'bild-klein') : null; if (bild) { bild.src = z.medien; bild.alt = ''; }
      const zeig = knopf(T('Vorschau', 'Preview'), 'klein', () => vorschau(z)); zeig.disabled = m.length > 0;
      const karte = el('li', m.length ? 'aufgabe offen' : 'aufgabe'), nach = !fest && brauchtLoesung(z);
      const mangel = nach ? [] : m.map((x) => el('p', 'offen', x));
      const eingetragen = () => { u.merke(); const gut = !maengel(z).length; karte.classList.toggle('offen', !gut); zeig.disabled = !gut; zaehle(); };
      const s = zweifel(q, z.id), passt = s ? knopf(T('Passt so', 'Correct as it is'), 'klein', () => {
        bestaetige(q, z.id); geaendert();
        (box.querySelector<HTMLElement>('.ansehen button') ?? box.querySelectorAll<HTMLElement>('.aufgabe')[i]?.querySelector<HTMLElement>('button'))?.focus();
      }) : null; passt?.setAttribute('aria-label', `${wort}: ${T('Passt so', 'Correct as it is')}`);
      if (s) karte.classList.add('zweifel');
      karte.append(el('div', 'aufgabe-text', el('small', '', `${i + 1} · ${namen[z.typ as AufgabenTyp]}${z.fach ? ` · ${z.fach}` : ''}`), el('strong', '', z.titel || z.frage || namen[z.typ as AufgabenTyp]), nach ? nachtragen(z, wort, eingetragen) : kurzLoesung(z, !s), ...mangel, s ? el('div', 'ansehen', el('span', '', el('strong', '', T('Bitte ansehen: ', 'Please check: ')), s), passt) : null), ...(bild ? [bild] : []),
        el('div', 'reihe', fest ? null : knopf(T('Ändern', 'Edit'), 'klein', () => bearbeite(z, false, GRENZEN.bilder - bilder(q, z), (x) => { q.zeilen[i] = x; bestaetige(q, x.id); geaendert(i); })), zeig,
          ...(fest ? [] : [sym('hoch', T('nach oben', 'move up'), () => tausche(i - 1), i === 0), sym('runter', T('nach unten', 'move down'), () => tausche(i + 1), i === n - 1), sym('korb', T('entfernen', 'remove'), () => { const [weg_] = q.zeilen.splice(i, 1); geaendert(Math.min(i, q.zeilen.length - 1)); rueckgaengig(box, q, weg_, i, geaendert); })])));
      return karte;
    })),
    fest || n < 2 ? '' : el('div', 'liste-ende', knopf(T('Alle entfernen', 'Remove all'), 'klein warn', () => frage(T('Alle Aufgaben entfernen?', 'Remove all tasks?'), T('Die Liste ist danach leer. Titel und Begrüßung bleiben.', 'The list will be empty. Title and greeting stay.'), T('Entfernen', 'Remove'), () => { q.zeilen = []; delete q.ansehen; geaendert(); box.querySelector<HTMLElement>('h2')?.focus(); }))));
}
/** Fehlende Lösung gleich in der Liste: anklicken oder eintippen. Die Karte bleibt stehen, damit der Fokus nicht springt. */
function nachtragen(z: Zeile, wort: string, fertig: () => void): HTMLElement {
  const box = el('div', 'nachtrag');
  // Eingabetaste springt zur nächsten offenen Stelle
  box.onkeydown = (e) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    const alle = [...document.querySelectorAll<HTMLElement>('.nachtrag :is(input, select, button)')];
    alle.slice(alle.indexOf(e.target) + 1).find((x) => !(x instanceof HTMLInputElement) || !x.value)?.focus();
  };
  const waehlbar = (texte: [string, string][], mehrere: boolean) => {
    const knoepfe = texte.map(([wert, text]) => {
      const b = knopf(text, 'klein', () => {
        const an = b.getAttribute('aria-pressed') !== 'true';
        if (!mehrere) knoepfe.forEach((x) => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', String(an));
        z.richtig = texte.filter((_, i) => knoepfe[i].getAttribute('aria-pressed') === 'true').map(([w]) => w).join('|'); fertig();
      });
      b.dataset.wert = wert; b.setAttribute('aria-pressed', 'false'); return b;
    });
    box.append(...knoepfe);
  };
  if (z.typ === 'multiple_choice') { box.append(el('span', 'hinweis-klein', T('Klick an, was richtig ist:', 'Click what is correct:'))); waehlbar(teile(z.antworten).map((x) => [x, x]), true); return box; }
  if (z.typ === 'wahr_falsch') { waehlbar([['wahr', T('stimmt', 'true')], ['falsch', T('stimmt nicht', 'false')]], false); return box; }
  if (z.typ === 'reihenfolge') {
    // Schritte vom Blatt, dort oft gemischt: ordnen und bestätigen
    const male = () => {
      const e = teile(z.antworten), zeile = (x: string, i: number) => { const b = knopf('', 'klein nur-symbol', () => { [e[i - 1], e[i]] = [e[i], e[i - 1]]; z.antworten = e.join('|'); fertig(); male(); box.querySelectorAll('button')[Math.max(1, i - 1)]?.focus(); }, 'hoch'); b.disabled = !i; b.setAttribute('aria-label', `${x}: ${T('nach oben', 'move up')}`); return el('li', '', b, el('span', '', x)); };
      const ja = knopf(T('So stimmt die Reihenfolge', 'This order is correct'), 'klein', () => { z.richtig = z.richtig ? '' : '?'; ja.setAttribute('aria-pressed', String(!z.richtig)); fertig(); }); ja.setAttribute('aria-pressed', String(!z.richtig));
      box.replaceChildren(el('ol', 'nachtrag-folge', ...e.map(zeile)), ja);
    };
    male(); return box;
  }
  if (z.typ === 'zuordnen') {
    const links = teile(z.antworten).map((x) => x.replace(/\s*=.*$/, '')), rechts = teile(z.richtig), wahl = links.map((_, i) => teile(z.antworten)[i].replace(/^[^=]*=\s*/, ''));
    const felder = links.map((x, i) => {
      const s = el('select'); s.append(new Option(T('bitte wählen', 'please choose'), ''), ...[...new Set(rechts)].map((r) => new Option(r, r))); s.value = wahl[i];
      s.setAttribute('aria-label', `${wort}: ${x}`); s.onchange = () => { wahl[i] = s.value; sichern(); };
      return s;
    });
    // Erst wenn jedes Paar steht, fällt die Liste der Gegenstücke weg
    const sichern = () => { z.antworten = links.map((x, i) => `${x} = ${wahl[i]}`).join('|'); z.richtig = wahl.every(Boolean) ? '' : rechts.join('|'); fertig(); };
    const blatt = el('p', 'hinweis-klein', T(`Auf dem Blatt steht nebeneinander: ${links.map((x, i) => `${x} – ${rechts[i] ?? ''}`).join(', ')}.`, `Side by side on the sheet: ${links.map((x, i) => `${x} – ${rechts[i] ?? ''}`).join(', ')}.`));
    box.append(blatt, ...links.map((x, i) => el('label', 'nachtrag-paar', el('span', '', x), felder[i])),
      knopf(T('Passt so, wie es auf dem Blatt steht', 'Correct as it stands on the sheet'), 'klein', () => { rechts.forEach((r, i) => { wahl[i] = felder[i].value = r; }); sichern(); }));
    return box;
  }
  const lesart = el('div', 'lesart'), n = z.typ === 'zahl' ? 1 : luecken(z.frage), liste = teile(z.antworten), r = Array.from({ length: n }, (_, i) => teile(z.richtig)[i] ?? '');
  for (let i = 0; i < n; i++) {
    const name = n > 1 ? T(`Lücke ${i + 1}`, `Gap ${i + 1}`) : T('Lösung', 'Solution');
    let f: HTMLInputElement | HTMLSelectElement;
    if (liste.length) { f = el('select'); f.append(new Option(name, ''), ...liste.map((x) => new Option(x, x))); }
    else { f = el('input'); f.type = 'text'; f.placeholder = name; f.maxLength = GRENZEN.kurz; f.autocomplete = 'off'; }
    f.value = r[i]; f.setAttribute('aria-label', `${wort}: ${name}`);
    f.oninput = () => {
      if (z.typ === 'zahl') { const d = deuteZahl(f.value, zahlSprache(z)); r[0] = d.richtig; lesart.replaceChildren(...lesartZeile(d, f.value, zahlSprache(z), (x) => { z.richtig = x; fertig(); })); }
      else r[i] = mitBruch(ohneStrich(f.value.trim()));
      z.richtig = r.join('|'); fertig();
    };
    box.append(f);
  }
  if (z.typ === 'zahl') box.append(lesart);
  return box;
}
function rueckgaengig(box: HTMLElement, q: Quest, z: Zeile, i: number, geaendert: () => void) {
  const zeile = el('div', 'rueckgaengig', el('span', '', T('Aufgabe entfernt.', 'Task removed.')), knopf(T('Zurückholen', 'Undo'), 'klein', () => { q.zeilen.splice(i, 0, z); geaendert(); }));
  zeile.setAttribute('role', 'status'); box.querySelector('.vorschau-kopf, h2')?.after(zeile);
}
