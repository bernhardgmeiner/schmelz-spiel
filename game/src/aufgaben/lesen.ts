// Liest eingefügtes Material: Text aus Word, PDF, Teams oder von einem KI-Werkzeug, dazu Tabellen aus Excel.
// Die Schreibweise ist absichtlich locker. Was nicht gelesen wurde, steht mit Zeilennummer in den Hinweisen.

import Papa from 'papaparse';
import { l, sprache } from '../i18n';
import { einheitVon } from './antwort';
import { dreiMitStrich, lueckenTabelle, ohneAntwortTabs } from './schreibweisen';
import { ohneNummernspalte } from './uebungen';
import { hatKreuztabelle, istWfKopf, MONATSNAME, vorbereite, WF_FRAGE, type Blatt } from './arbeitsblatt';
import { SPALTEN, TYPEN, type AufgabenTyp, type Zeile } from './daten';
import { brauchtLoesung, maengel } from './pruefen';
import { bereinigeZeile, erlaubtesMedium, gekuerzt, GRENZEN } from './quest';
import { alsLoesung, leseLoesung, zeigeZahl, type Zahlloesung } from './zahl';

export interface Hinweis { zeile: number; text: string; /** true: hier fehlt eine Aufgabe */ ernst: boolean; /** nur die Lösung fehlt, sie lässt sich in der Liste nachtragen */ loesung?: boolean }
export interface Gelesen {
  zeilen: Zeile[];
  /** Zeilennummer, an der jede Aufgabe beginnt */
  von: number[];
  hinweise: Hinweis[];
  titel: string;
  art: 'text' | 'tabelle';
  /** Tabelle mit genau zwei Spalten: Die Lehrkraft wählt, was daraus wird */
  zweispaltig: boolean;
  /** Fragen, auf die es keine eindeutig prüfbare Antwort gibt */
  offeneFragen: number;
  /** Aufgaben, deren Lösung aus dem Schlüssel kommt */
  schluesselWoher?: number[];
  /** Tabelle mit mehr als zwei Spalten: Wahl zwischen Zuordnen und Auswahl */
  breit?: boolean;
  /** Aufgaben, bei denen etwas zu lang war und gekürzt wurde */
  gekuerzt: Set<number>;
  /** Gelesen, aber mit Zweifel: Nummer der Aufgabe und was daran zu prüfen ist. Diese Aufgaben bekommen keinen grünen Haken. */
  unsicher: Map<number, string[]>;
  /** Der Teil des Materials, aus dem nichts übernommen wurde: Aufgaben, für die fertig() false sagt, und alles Ungelesene */
  rest: (fertig: (nr: number) => boolean) => string;
}

const T = (de: string, en: string) => l({ de, en });
/** | trennt in der Tabelle die Einträge. Im Text wird daraus ein gleich aussehendes Zeichen. */
export const ohneStrich = (s: string) => s.replace(/\|/g, '∣');
const verbinde = (x: string[]) => x.map((s) => ohneStrich(s.trim())).join('|');
/** 3/4 und km/h sind eine Lösung, colour/color sind zwei: Der Bruchstrich bekommt ein eigenes Zeichen. */
export const mitBruch = (s: string) => s.replace(/(\d)\s*\/\s*(?=\d)/g, (m, d: string, i: number, g: string) => (/\d:\d\d$/.test(g.slice(0, i + 1)) ? m : `${d}⁄`)) // 3:00 / 15:00 sind zwei Lösungen
  .replace(/\b(und|and)\s*\/\s*(?=(?:oder|or)\b)/gi, '$1⁄')
  .replace(/(^|[^a-zäöüß])(km|m|dm|cm|mm|kg|g|mg|t|l|ml|€|N|J|kJ|W|kW|kWh|mol|MB|GB)\s*\/\s*(?=(?:h|s|min|mm|m|cm|dm|l|ml|kg|g|km|mol|K|Tag|Jahr|100\s?km)[²³23]?(?:$|[^a-zäöüß\d]))/gi, '$1$2⁄');
const kurz = (s: string) => (s.length > 46 ? `${s.slice(0, 45)}…` : s);

const putze = (s: string) => s.replace(/[\u00a0\u2007\u202f\u2002-\u2005]/g, ' ').replace(/[\u200b\u2060\ufeff\u00ad\uf0b7\uf0a7]/g, (c) => (c > '\uf000' ? '•' : ''))
  .replace(/\\([*_[\]{}#|+\-.()])/g, '$1');

const WAHR = /^(?:wahr|richtig|stimmt|ja|korrekt|true|right|yes|correct|r|w|t)\.?$/i, FALSCH = /^(?:falsch|stimmt nicht|nein|unwahr|false|wrong|no|incorrect|f)\.?$/i;
const FELDER: [RegExp, string][] = [
  [/^(?:tipp?|hinweis|hilfe|hint)$/i, 'hinweis'], [/^(?:wissen|gut zu wissen|erkl(?:ä|ae)rung|info|explanation|good to know)$/i, 'wissen'],
  [/^(?:fach|subject)$/i, 'fach'], [/^(?:titel|title|(?:ü|ue)berschrift)$/i, 'titel'], [/^(?:quelle|source)$/i, 'quelle'],
  [/^(?:bild|foto|image|picture|medien|ton|audio|video|sound)$/i, 'medien'], [/^(?:punkte|points)$/i, 'punkte'], [/^(?:sprache|language)$/i, 'sprache'],
  [/^(?:l(?:ö|oe)sung(?:en)?|(?:richtige )?antwort(?:en)?|richtig|answers?|solutions?|correct(?: answers?)?)$/i, 'loesung'],
  [/^(?:w(?:ö|oe)rter|wortliste|auswahlliste|words|word ?(?:bank|list))$/i, 'woerter'], [/^(?:pr(?:ü|ue)fen|check)$/i, 'pruefen'],
];
const KOEPFE: [RegExp, AufgabenTyp][] = [
  [/^(?:zuordnen|zuordnung|paare|verbinden?|match(?:ing)?|pairs)$/i, 'zuordnen'], [/^(?:reihenfolge|ordnen|sortieren|order|sequence|put in order)$/i, 'reihenfolge'],
  [/^(?:l(?:ü|ue)ckentext|l(?:ü|ue)cken?|gap ?(?:text|fill)|gaps?|cloze)$/i, 'lueckentext'], [/^(?:zahl|rechnen|rechnung|sch(?:ä|ae)tzen|number|calculate)$/i, 'zahl'],
  [/^(?:(?:wahr|richtig|stimmt)(?: es)?\s*(?:oder|\/|,)\s*(?:falsch|nicht|stimmt nicht)|true\s*(?:or|\/)\s*false)$/i, 'wahr_falsch'],
  [/^(?:gespr(?:ä|ae)ch|dialog(?:ue)?|conversation)$/i, 'dialog'], [/^(?:auswahl|ankreuzen|multiple[ -]?choice|mc|choice|quiz)$/i, 'multiple_choice'],
];
const MONAT = /^(?:j(?:ä|a)n|feb|m(?:ä|a)r|apr|ma[iy]|jun|jul|aug|sep|o[kc]t|nov|de[zc])/i;
const PAAR = /^(.*?\S)\s*(?:<?=+>|<?-+>|[→⇒↔⟶]|=)\s*(\S.*)$/;
const LUECKE = /_{3,}|(?:_ ){2,}_|\.{5,}|…{2,}/g;

interface Option { text: string; ok: boolean; stern: boolean; fett: boolean; zeichen: string; nr: number }
interface Block {
  von: number; typ: AufgabenTyp | ''; nummeriert: boolean;
  text: { s: string; nr: number }[]; optionen: Option[]; punkte: Option[];
  loesung: string[]; woerter: string[]; wf: '' | 'wahr' | 'falsch';
  gespraech: string[];
  /** Nummer auf dem Arbeitsblatt, dazu passt der Lösungsschlüssel */
  marke: string; schreib: number;
  /** Teilaufgabe a), b) unter einer Anweisung: Mit dem nächsten ganzen Satz ist sie zu Ende */
  teil: boolean;
  /** Die Aufgabenart kommt nur aus einer Anweisung wie „Ordne zu“ */
  vermutet: boolean;
  felder: Record<string, string>; pruefen: string;
}

/** Trennt „a) Text“, „- Text“, „☐ Text“ und Ähnliches. null: Das ist keine Antwortzeile. */
function alsOption(z: string, nr: number): Option | null {
  let ok = false, stern = false, zeichen = '', m: RegExpExecArray | null, s = z;
  if ((m = /^(?:[-•*]\s*)?\[\s*([xX✓✔ ]?)\s*\]\s+(\S.*)$/.exec(s))) { ok = m[1].trim() !== ''; s = m[2]; zeichen = '['; }
  else if ((m = /^([☐☑☒✓✔✗✘□❑])\s*(\S.*)$/.exec(s))) { ok = '☑☒✓✔'.includes(m[1]); s = m[2]; zeichen = '['; }
  else if ((m = /^\(?([a-hA-H])\s?[).:]\s+(\S.*)$/.exec(s)) || (m = /^\(?([a-h])\)(\S.*)$/.exec(s))) { s = m[2]; zeichen = m[1].toLowerCase(); }
  else if ((m = /^\+\s+(\S.*)$/.exec(s))) { ok = true; s = m[1]; zeichen = '-'; }
  else if ((m = /^\*(?!\*)\s*(\S.*)$/.exec(s))) { stern = true; s = m[1]; zeichen = '*'; }
  else if ((m = /^[-–—•·▪◦‣●○■]\s*(\S.*)$/.exec(s)) || (m = /^o\t\s*(\S.*)$/.exec(s))) { s = m[1]; zeichen = '-'; }
  else return null;
  if (zeichen !== '*' && (m = /^\*(?!\*)\s*(\S.*)$/.exec(s))) { ok = true; s = m[1]; }
  return kennzeichen({ text: s, ok, stern, fett: false, zeichen, nr });
}
function kennzeichen(o: Option): Option {
  o.text = o.text.replace(/\s*[✗✘]\s*$/, '');
  const ende = /\s*(?:[✓✔]|\((?:richtig|korrekt|stimmt|correct|right|x)\)|<?[-–←]+\s*(?:richtig|correct))\s*$/i;
  const ohne = /[^*]\*\s*$/.test(o.text) ? o.text.replace(/\s*\*\s*$/, '') : o.text.replace(ende, '');
  if (ohne !== o.text && ohne.trim()) { o.text = ohne; o.ok = true; }
  const fett = /^\*\*(.+?)\*\*[.;]?$/.exec(o.text.trim());
  if (fett) { o.fett = true; o.text = fett[1]; }
  o.text = o.text.replace(/\*\*/g, '').trim();
  return o;
}

const ZUORDNEN = /^(?:ordne\b.*\b(?:zu|zusammen)\b|verbinde\b|match\b|connect\b|was (?:geh(?:ö|oe)rt|passt) zusammen|finde (?:die|das) (?:passende|paare|gegenteil)|find the (?:pairs|matching))/i;
const ORDNEN = /\b(?:richtigen?|correct|right) (?:reihenfolge|order)\b|^ordne\b.*\bnach\b|^nummeriere\b/i;
/** Darauf gibt es viele richtige Antworten, das kann kein Programm prüfen. */
const OFFEN = /^(?:warum|wieso|weshalb|wozu|inwiefern|beschreib|erkl(?:ä|ae)r|erl(?:ä|ae)uter|begr(?:ü|ue)nd|diskutier|vergleich|beurteil|bewert|interpretier|fass|nimm|zeichne|skizzier|recherchier|(?:ü|ue)berleg|nenne|z(?:ä|ae)hle?\b|schreib(?:e|t)? (?:einen|eine|ein|(?:ü|ue)ber)\b|was (?:denkst|meinst|h(?:ä|ae)ltst|w(?:ü|ue)rdest)|wie (?:denkst|findest|ver(?:ä|ae)nder|wirkt|kam)|welche (?:folgen|gr(?:ü|ue)nde|vorteile|nachteile)|why|describe|explain|discuss|compare|give reasons|summari[sz]e|draw|list|write (?:a|an|about)\b|what do you think|how do you|name (?:two|three|some))/i;
const AUFTRAG = /^(?:berechne|rechne|erg(?:ä|ae)nze|kreuze|setze|bilde|(?:ü|ue)bersetze|beantworte|unterstreiche|w(?:ä|ae)hle|bringe?|calculate|complete|fill|translate|choose|answer|circle|underline)\b/i;
/** Sieht die Zeile aus wie eine eigene Aufgabe? Ein Fragezeichen zählt nur mit frage. */
function wieAufgabe(s: string, frage = true): boolean {
  const nummer = /^\(?(\d{1,2})\s?[.)]\s+(\S.*)$/.exec(s);
  return (frage && /[?？]\s*$/.test(s)) || /_{3,}/.test(s) || /^(?:aufgabe|frage|(?:ü|ue)bung|task|question|exercise)\s*\d/i.test(s) || /^(?:l(?:ö|oe)sung(?:en)?|answer key|key|answers?|solutions?)\s*:/i.test(s)
    || (!!nummer && !MONAT.test(nummer[2])) || (s.split(/\s+/).length > 2 && (ZUORDNEN.test(s) || ORDNEN.test(s) || OFFEN.test(s) || AUFTRAG.test(s)));
}
/** „1. Italien 2. Frankreich“, „a) … b) …“ oder „1b, 2a“: Da stecken mehrere Lösungen in einer. */
const mehrereLoesungen = (s: string) => /\S\s+\(?\d{1,2}\)\s*\S/.test(s) || /(?:^|\s)\(?(?:\d{1,2}|[a-h])\s?[.)]\s*[^\s\d].*?[\s,;]\(?(?:\d{1,2}|[a-h])\s?[.)]\s*\S/i.test(s) || /(?:^|\s)\(?\d{1,2}\s?[.)]\s+\S.*?[\s,;]\(?\d{1,2}\s?[.)]\s+\S/.test(s) || /(?:^|[\s,;])\d{1,2}\s?[a-hrfwt](?=$|[\s,;]).*[\s,;]\d{1,2}\s?[a-hrfwt](?=$|[\s,;])/i.test(s);

const KREUZCHEN = /^[xX✓✔☒☑]$/;
/** „Was zeigt das Bild?“, „Beschrifte die Abbildung.“, „Look at the picture.“ */
const BILD = /\b(?:(?:zeigt|siehst du auf|auf|in|im|am|unter|neben|zu|betrachte|beschrifte|schau dir)\s+(?:dem|der|das|die|diesem|dieser|dieses)?\s*|(?:in|on|at|under|show(?:s|n in)?|label|does)\s+(?:the|this)\s+)(?:bild(?:es|er|ern)?|foto|abbildung|skizze|grafik|picture|photo|image|drawing)\b/i;
/** Was an einer gelesenen Aufgabe nicht zusammenpasst. Im Zweifel lieber einmal zu oft nachfragen. */
function zweifel(z: Zeile): string[] {
  const g: string[] = [], a = z.antworten ? z.antworten.split('|') : [], r = z.richtig ? z.richtig.split('|') : [], zeilen = z.frage.split('\n').map((s) => s.trim()).filter((s) => s && s !== '___');
  const fremd = (s: string) => g.push(T(`„${kurz(s)}“ sieht aus wie eine eigene Aufgabe.`, `“${kurz(s)}” looks like a task of its own.`)), fragt = (s: string) => /[?？]\s*$/.test(s);
  if (z.typ === 'multiple_choice') { const alle = a.every(fragt), x = a.find((s) => wieAufgabe(s, !alle)); if (x) fremd(x); }
  // Ein Gespräch zum Ordnen enthält Fragen. Verdächtig ist nur eine einzelne am Schluss.
  if (z.typ === 'reihenfolge') { const x = a.find((s, i) => wieAufgabe(s, i === a.length - 1 && a.filter(fragt).length === 1)); if (x) fremd(x); }
  if (z.typ === 'zuordnen') for (const x of a) {
    const i = x.indexOf('='), links = x.slice(0, i).trim(), rechts = x.slice(i + 1).trim();
    if (wieAufgabe(links, !!rechts && !fragt(rechts) && a.filter((y) => fragt(y.slice(0, y.indexOf('=')).trim())).length === 1)) { fremd(links); break; }
    if (wieAufgabe(rechts, false)) { fremd(rechts); break; }
  }
  if (zeilen.filter((s) => /[?？](?:\s|$)/.test(s)).length > 1) g.push(T('Im Aufgabentext stehen mehrere Fragen.', 'The task text contains several questions.'));
  else { const x = zeilen.slice(1).find((s) => wieAufgabe(s, false) && !(z.typ === 'lueckentext' && /_{3,}/.test(s) && !/^\(?\d{1,2}\s?[.)]\s/.test(s)) || /^\(?[a-h]\)\s/i.test(s)); if (x) fremd(x); }
  if (z.typ === 'wahr_falsch' && zeilen.length && fragt(zeilen[zeilen.length - 1])) g.push(T('Eine Frage kann nicht stimmen oder nicht stimmen.', 'A question cannot be true or false.'));
  if (!z.medien && BILD.test(z.frage)) g.push(T('Die Aufgabe spricht von einem Bild, es ist aber keines dabei.', 'The task mentions a picture, but there is none.'));
  if ((z.typ === 'lueckentext' && r.some((s) => KREUZCHEN.test(s))) || (z.typ === 'zuordnen' && a.some((s) => KREUZCHEN.test(s.slice(s.indexOf('=') + 1).trim())))) g.push(T('Als Lösung steht hier nur ein Kreuz.', 'The solution here is only a tick or a cross.'));
  if (z.typ === 'lueckentext') {
    const x = r.find(mehrereLoesungen);
    if (x) g.push(T(`In der Lösung „${kurz(x)}“ stecken mehrere Lösungen.`, `The solution “${kurz(x)}” contains several solutions.`));
    else if (!a.length) {
      const liste = r.find((s) => /\S,\s+\S/.test(s)), b = r.find((s) => /^[a-hrtw]$/i.test(s));
      if (liste) g.push(T(`„${kurz(liste)}“ müsste genau so eingetippt werden. Ist das wirklich eine einzige Lösung?`, `“${kurz(liste)}” would have to be typed exactly like this. Is it really one solution?`));
      if (b) g.push(T(`Die Lösung ist nur der Buchstabe „${b}“.`, `The solution is only the letter “${b}”.`));
    }
  }
  return g;
}

export function liesText(roh: string, zwei: 'paare' | 'fragen' | '' = '', ohneSchluessel = false): Gelesen {
  const blatt = vorbereite(roh, putze, ohneSchluessel);
  // „Frage? a) eins b) zwei“ in einer Zeile: Die Frage kommt in eine eigene Zeile, die Nummern bleiben richtig
  const stuecke = blatt.stuecke.flatMap((x) => {
    const m = x.frisch || x.tabelle ? null : /^(.*[^\s(])\s+(\(?a[).]\s*\S.*?\s\(?b[).]\s*\S.*)$/i.exec(x.s);
    return m && inEinerZeile(m[2], 0) ? [{ ...x, s: m[1] }, { ...x, s: m[2] }] : [x];
  });
  const aus: Gelesen = { zeilen: [], von: [], hinweise: [], titel: '', art: 'text', zweispaltig: false, offeneFragen: 0, gekuerzt: new Set(), unsicher: new Map(), rest: () => '' };
  const sagt = (zeile: number, text: string, ernst = true) => aus.hinweise.push({ zeile, text, ernst });
  const vorgabe: Record<string, string> = {}; // Fach und Sprache vor der ersten Aufgabe gelten für alle
  let b: Block | null = null, leer = false, zaeltPunkte = false, modus: AufgabenTyp | '' = '', wfNr = '';
  const neu = (nr: number, typ: AufgabenTyp | '' = '', nummeriert = false): Block => {
    schliesse(); zaeltPunkte = false;
    return (b = { von: nr, typ, nummeriert, text: [], optionen: [], punkte: [], loesung: [], woerter: [], wf: '', gespraech: [], marke: '', schreib: 0, teil: false, vermutet: false, felder: {}, pruefen: '' });
  };
  // Merkt sich, wo jede Aufgabe im Text steht, damit nach dem Übernehmen nur der Rest im Feld bleibt.
  // „kopf“ gilt für alles bis zum nächsten Kopf (Anweisung, Zwischentitel) und bleibt nur mit einer Aufgabe darunter stehen.
  const teile: Teil[] = [], einzeln = new Set<number>(), benutzt = new Map<string, number>();
  const kopfAb = (nr: number, immer = false) => { if (!teile.some((x) => x.kopf && x.nr === nr)) teile.push({ nr, kopf: true, immer, marke: '', aufgaben: [] }); };
  const schliesse = () => {
    const x = b, n = aus.zeilen.length; b = null; if (!x) return;
    if (!blatt.schluessel.has(x.marke) && blatt.schluessel.has(x.marke.replace(/^\d+/, ''))) x.marke = x.marke.replace(/^\d+/, ''); // Schlüssel nur mit a) b) c)
    if (x.marke && blatt.schluessel.has(x.marke)) benutzt.set(x.marke, (benutzt.get(x.marke) ?? 0) + 1);
    const verloren = werteAus(x, aus, sagt, vorgabe, blatt); verloren.forEach((nr) => einzeln.add(nr));
    if (aus.zeilen.length === n && !x.text.some((y) => y.s) && !voll(x) && !Object.keys(x.felder).length) kopfAb(x.von);
    else teile.push({ nr: x.von, kopf: false, immer: false, marke: x.marke, aufgaben: aus.zeilen.slice(n).map((_, i) => n + i) });
  };
  /** Neuer Fragetext: „Ordne zu“ oder „richtige Reihenfolge“ sagt, was es wird */
  const deute = (x: Block) => {
    if (x.typ || x.text.length !== 1) return;
    const s = x.text[0].s, w = /^(.*?(?:\S(?=\s*[-–—])|[.!:“”"»«](?=\s)))(?:\s*[-–—]\s*|\s+)\(?(?:ist das |is this |is that )?(?:wahr|richtig|true|right|stimmt(?: das)?)\s*(?:oder|or|\/)\s*(?:falsch|false|wrong|nicht)\s*\??\)?$/i.exec(s);
    const davor = /^(?:(?:wahr|richtig|stimmt(?: es)?)\s*(?:oder|\/)\s*(?:falsch|nicht)|true\s*(?:or|\/)\s*false)\s*[?:]\s*(\S.*[^?])$/i.exec(s);
    if (davor) { x.typ = 'wahr_falsch'; x.text[0].s = davor[1]; }
    else if (w) { x.typ = 'wahr_falsch'; x.text[0].s = w[1].replace(/^[„“"»](.*)[“”"«]$/, '$1'); }
    else if (ZUORDNEN.test(s)) { x.typ = 'zuordnen'; x.vermutet = true; }
    else if (ORDNEN.test(s) && !/\?$/.test(s)) { x.typ = 'reihenfolge'; x.vermutet = true; }
  };
  const voll = (x: Block) => !!(x.optionen.length || x.loesung.length || x.wf || x.gespraech.length || x.punkte.length || /\{[^{}]+\}/.test(x.text.map((t) => t.s).join(' ')) || (!x.typ && x.text.length === 1 && x.text[0].s.length < 300 && ECKIG.test(x.text[0].s)));
  /** Einträge einer Liste, die nicht selbst nummeriert sind, ohne die Anweisung darüber */
  const einfach = (x: Block) => x.text.slice(x.vermutet || x.text[0]?.nr === x.von ? 1 : 0);
  const listenart = (x: Block | null) => !!x && (x.typ === 'reihenfolge' || x.typ === 'zuordnen');
  const paarLauf = (x: Block) => x.text.length > 1 && x.text.slice(-2).every((t) => PAAR.test(t.s));
  const naechste = (i: number) => stuecke.slice(i + 1).find((x) => x.s !== '')?.s ?? '';

  stuecke.forEach((stueck, i) => {
    const nr = stueck.nr;
    let z = stueck.s;
    if (stueck.abschnitt) {
      schliesse(); kopfAb(nr); modus = ''; leer = true;
      if (!z || !(istWfKopf(z) || ZUORDNEN.test(z) || ORDNEN.test(z) || /\?$|_{3,}/.test(z))) return;
    }
    if (stueck.schreib) { if (b) (b as Block).schreib += stueck.schreib; return; }
    if (!z) { leer = true; return; }
    if (stueck.tabelle) {
      const x = b as Block | null, reihen = z.split('\n'), zellen = reihen.map((s) => s.split('\t').filter((c) => c.trim())), ab = istKopfzeile(zellen) ? 1 : 0;
      // „Match the verbs“ über drei benannten Spalten: Jede Spalte wird eine Aufgabe
      const breit = x?.typ === 'zuordnen' && ab === 1 && zellen.length > 2 && zellen.every((r) => r.length > 2 && !/^\(?\d{1,2}[.)]?$/.test(r[0]));
      if (x?.typ === 'zuordnen' && !breit) {
        // „Fluss  Mündung“ über den Spalten
        reihen.slice(ab).forEach((s, j) => x.text.push({ s, nr: nr + ab + j })); return;
      }
      // „Ergänze die Tabelle.“ braucht es nicht mehr. Eine Lücke, Frage oder Aussage darüber ist aber eine eigene Aufgabe.
      const nurAnweisung = !!x && !voll(x) && (!x.typ || (breit && x.text.length === 1)) && x.text.length > 0 && x.text.every((y) => y.s.length < 160 && !/_{3,}|\?/.test(y.s)) && (x.text.length === 1 && !/[.!]$/.test(x.text[0].s) || x.text.every((y) => !y.s || AUFTRAG.test(y.s) || ZUORDNEN.test(y.s) || ORDNEN.test(y.s) || OFFEN.test(y.s) || /:$|\b(?:tabelle|table|liste|spalten?|zeilen?)\b/i.test(y.s)));
      if (nurAnweisung) { b = null; kopfAb(x!.von); } else schliesse();
      const g = liesTabelle(stueck.tabelle, breit ? 'paare' : zwei), n = aus.zeilen.length;
      g.zeilen.forEach((y, j) => uebernimm(aus, y, g.von[j] + nr - 1, sagt));
      g.gekuerzt.forEach((j) => aus.gekuerzt.add(n + j));
      teile.push({ nr, kopf: false, immer: false, marke: '', aufgaben: g.zeilen.map((_, j) => n + j), tabelle: (fertig) => g.rest((j) => fertig(n + j)) });
      aus.hinweise.push(...g.hinweise.filter((h) => !h.ernst || !g.zeilen.length).map((h) => ({ ...h, zeile: h.zeile + nr - 1 })));
      aus.zweispaltig ||= g.zweispaltig; aus.breit ||= g.breit; leer = true; return;
    }
    if (stueck.frisch) {
      const x = neu(nr, stueck.frisch.wf ? 'wahr_falsch' : '', true); modus = ''; leer = false;
      if (stueck.frisch.ab !== undefined) kopfAb(stueck.frisch.ab);
      x.marke = stueck.frisch.marke; x.teil = !stueck.frisch.wf;
      if (stueck.frisch.anweisung) x.text.push({ s: stueck.frisch.anweisung, nr });
      x.text.push({ s: z, nr }); pruefeWf(x); return;
    }
    if (/^([-_*=~–—]\s*){3,}$/.test(z) && !/^_{3,}$/.test(z)) { schliesse(); modus = ''; leer = true; return; }
    const nachLeer = leer; leer = false;

    // # Titel
    const kopf = /^(#{1,6})\s+(.+)$/.exec(z);
    if (kopf) {
      const s = kopf[2].replace(/\*\*/g, '').trim();
      const aufgabe = /^(?:\d|frage|aufgabe|question|task|exercise|(?:ü|ue)bung)|\?$/i.test(s) || (!!trenneKopf(s) && !/^quiz\b/i.test(s)) || ZUORDNEN.test(s) || ORDNEN.test(s) || WF_FRAGE.test(s);
      if ((kopf[1].length === 1 || !aufgabe) && !aus.titel && !aus.zeilen.length && !b) { aus.titel = s; return; }
      if (!aufgabe) { schliesse(); kopfAb(nr); modus = ''; leer = true; return; } // Zwischentitel
      z = s; // Markdown-Überschrift über einer Aufgabe
    }
    const nackt = z.replace(/^\*\*(.+?)\*\*/, '$1');

    // „Aufgabe 1: Richtig oder falsch?“, „5. Richtig oder falsch? Kreuze an.“: Darunter stehen die Aussagen
    const wfTeil = /^(?:\(?(\d{1,2})\s?[.)]\s+|(?:frage|aufgabe|question|task|(?:ü|ue)bung|exercise|nr\.?)\s*(\d{1,2})\s*[:.)–-]?\s+)?(\S.*)$/i.exec(nackt)!;
    if (b?.typ !== 'dialog' && istWfKopf(wfTeil[3])) { schliesse(); kopfAb(nr); modus = 'wahr_falsch'; wfNr = wfTeil[1] ?? wfTeil[2] ?? ''; return; }

    // Aufgabe 3: … / Frage: …
    const auf = /^(?:frage|aufgabe|question|task|übung|exercise|nr\.?)\s*(?:(\d{1,3})\s*[a-z]?\s*[:.)–-]?|[:.])\s*(.*)$/i.exec(nackt);
    if (auf && !(b?.typ === 'dialog')) {
      neu(nr, '', true); modus = '';
      b!.marke = auf[1] ?? '';
      if (!auf[2]) return;
      z = auf[2];
      const h = trenneKopf(z);
      if (h) { b!.typ = h.typ; z = h.rest; if (!z) return; }
      b!.text.push({ s: z, nr }); pruefeWf(b!); deute(b!);
      return;
    }

    // Kennwörter mit Doppelpunkt: Tipp, Lösung, Fach …
    const dp = /^([^:]{2,24}?)\s*:\s*(.*)$/.exec(nackt.replace(/^(?:[-•*]\s+)(?=[A-Za-zÄÖÜäöü ]{3,24}:)/, ''));
    const feld = dp && FELDER.find(([r]) => r.test(dp[1].trim()));
    if (dp && feld) {
      const wert = dp[2].replace(/\*\*/g, '').trim(), art = feld[1];
      if ((art === 'fach' || art === 'sprache') && (!b || (nachLeer && voll(b)))) { schliesse(); kopfAb(nr, true); vorgabe[art] = wert; return; }
      if (art === 'titel' && !b && !aus.zeilen.length && !aus.titel) { aus.titel = wert; return; }
      if (art === 'titel' && (!b || voll(b) || (nachLeer && b.text.length))) neu(nr);
      if (!b) { einzeln.add(nr); sagt(nr, T(`„${kurz(z)}“ gehört zu keiner Aufgabe.`, `“${kurz(z)}” does not belong to a task.`)); return; }
      const x: Block = b;
      if (art === 'loesung' && /^[_.…\s]{3,}$/.test(wert)) { x.schreib++; return; }
      if (art === 'loesung') { if (wert) x.loesung.push(wert); return; }
      if (art === 'woerter') { x.woerter.push(...woerter(wert)); return; }
      if (art === 'pruefen') { x.pruefen = wert || '?'; return; }
      x.felder[art] = x.felder[art] ? `${x.felder[art]} ${wert}` : wert;
      return;
    }

    // Aufgabenart am Zeilenanfang: Zuordnen: …
    const h = trenneKopf(nackt);
    // „Multiple Choice: Kreuze an.“ oder „Quiz: Die EU“ über nummerierten Fragen ist eine Überschrift. Als Aufgabe gelesen, würden alle Antworten darunter zu einer einzigen Frage.
    if (h?.rest && !['wahr_falsch', 'zuordnen', 'reihenfolge', 'dialog'].includes(h.typ)) {
      const [erste, zweite] = stuecke.slice(i + 1).map((x) => x.s.trim()).filter(Boolean), frage = /^\(?\d{1,3}\s?[.)]\s*(\S.*)$/.exec((erste ?? '').replace(/\*\*/g, ''));
      if (frage && (/^(?:\(?[a-hA-H]\s?[.)]|[-•*☐□○]|\[)\s*\S/.test(zweite ?? '') || inEinerZeile(frage[1], nr) || (!/\?$/.test(h.rest) && /\?\s*$|_{3,}|\{[^{}]+\}/.test(frage[1])))) {
        if (/^quiz\b/i.test(nackt) && !aus.titel && !aus.zeilen.length && !b) { aus.titel = h.rest; return; }
        schliesse(); kopfAb(nr); modus = ''; leer = true; return;
      }
    }
    if (h) { neu(nr, h.typ); modus = h.typ === 'wahr_falsch' ? h.typ : ''; if (h.rest) { b!.text.push({ s: h.rest, nr }); pruefeWf(b!); } return; }

    // Gespräch: „Name: Satz“, * richtige und - falsche Antwort
    if (b?.typ === 'dialog') {
      const o = alsOption(z, nr);
      if (o) { b.gespraech.push(`${o.ok || o.stern ? '*' : '-'}${o.text}`); return; }
      if (dp && dp[1].length <= 24) { b.gespraech.push(`${dp[1].trim()}: ${dp[2].trim()}`); return; }
      if (nachLeer && b.gespraech.length) { neu(nr); b!.text.push({ s: z, nr }); return; }
      if (!b.gespraech.length) b.text.push({ s: z, nr }); else b.gespraech[b.gespraech.length - 1] += ` ${z}`;
      return;
    }


    // 1. / 2) Nummerierte Zeile: neue Aufgabe oder Eintrag einer Liste
    const num = /^\(?(\d{1,3})\s?[.)]\s+(\S.*)$/.exec(nackt) ?? /^(\d{1,3})\)(\S.*)$/.exec(nackt);
    if (num && !MONAT.test(num[2])) {
      const n = +num[1], rest = num[2], x: Block | null = b, folgt = naechste(i);
      // Aufgabe 5 nach Aufgabe 4 ist kein weiterer Eintrag, außer die Liste zählt gerade selbst bis 5
      const danach = !!(x?.punkte.length !== n - 1 && trenneKopf(rest)) || !!x?.marke && n === +x.marke + 1 && x.punkte.length + x.optionen.length > 0 && x.punkte[x.punkte.length - 1]?.zeichen !== String(n - 1);
      // „Ordne zu:“ mit Paaren ohne Nummern darunter: Die nächste Nummer ist die nächste Aufgabe
      const naechsteAufgabe = !!x && listenart(x) && (einfach(x).filter((t) => t.s).length > 1 || (n !== 1 && (einfach(x).some((t) => t.s) || (!x.punkte.length && !!x.marke && n === +x.marke + 1)))
        || (x.punkte.length > 0 && !/^\d/.test(x.punkte[x.punkte.length - 1].zeichen)) || (x.punkte.length > 0 && !!x.marke && n === +x.marke + 1 && (nachLeer || wieAufgabe(rest) || !!wfEnde(rest) || !!alsOption(folgt, 0))));
      const liste = x && !danach && !naechsteAufgabe && (x.typ === 'reihenfolge' || x.typ === 'zuordnen' || (x.typ === 'multiple_choice' && !!x.text.length));
      const eigene = /[?？]\s*$|\{[^{}]+\}|_{3,}/.test(rest) || !!wfEnde(rest) || !!alsOption(folgt, 0) || (() => { const d = /^([^:]{2,24}?)\s*:/.exec(folgt); return !!d && FELDER.some(([r]) => r.test(d[1].trim())) && !zaeltPunkte && n === 1; })();
      if (liste || (x && !x.nummeriert && x.text.length && !voll({ ...x, punkte: [] }) && !eigene && (n === 1 || zaeltPunkte))) {
        zaeltPunkte = true;
        x!.punkte.push(kennzeichen({ text: rest, ok: false, stern: false, fett: false, zeichen: String(n), nr }));
        return;
      }
      // Unter „Richtig oder falsch“ beginnt mit „6. Erkläre …“ etwas Neues
      if (modus === 'wahr_falsch' && !wfEnde(rest) && wieAufgabe(rest)) modus = '';
      const typ = modus; neu(nr, typ, true); b!.marke = String(n);
      const kopf2 = trenneKopf(rest);
      if (kopf2) { b!.typ = kopf2.typ; if (kopf2.rest) { b!.text.push({ s: kopf2.rest, nr }); pruefeWf(b!); } return; }
      b!.text.push({ s: rest.replace(/\*\*/g, ''), nr }); pruefeWf(b!); deute(b!);
      return;
    }

    // Mehrere Antworten in einer Zeile: a) Wien  b) Graz  c) Linz
    const reihe = b && !(b as Block).optionen.length ? inEinerZeile(z, nr) : null;
    if (reihe) { b!.optionen.push(...reihe); return; }

    // Antwortzeilen
    const o = alsOption(z, nr);
    // Aussagen a) b) c) unter „Richtig oder falsch?“
    if (o && modus === 'wahr_falsch' && /^[a-h]$/.test(o.zeichen) && (!b || ((b as Block).typ === modus && !(b as Block).optionen.length))) { const x = neu(nr, modus, true); x.marke = wfNr + o.zeichen; x.text.push({ s: o.text, nr }); pruefeWf(x); return; }
    if (o && !(o.zeichen === '-' && !b && !alsOption(naechste(i), 0))) {
      if (!b) { einzeln.add(nr); sagt(nr, T(`Zu „${kurz(z)}“ fehlt die Frage darüber.`, `“${kurz(z)}” has no question above it.`)); return; }
      const x: Block = b;
      if (x.typ === 'reihenfolge' || x.typ === 'zuordnen') { x.punkte.push(o); return; }
      if (nachLeer && x.loesung.length) { einzeln.add(nr); sagt(nr, T(`„${kurz(z)}“ steht nach der Lösung und gehört zu keiner Aufgabe.`, `“${kurz(z)}” comes after the solution and does not belong to a task.`)); return; }
      if (modus === 'wahr_falsch' && wfEnde(o.text)) { neu(nr, modus); b!.text.push({ s: o.text, nr }); pruefeWf(b!); return; }
      x.optionen.push(o);
      return;
    }

    // Gewöhnlicher Text
    const anderes = !wfEnde(z) && z.split(/\s+/).length > 2 && (ZUORDNEN.test(z) || AUFTRAG.test(z) || OFFEN.test(z) || (ORDNEN.test(z) && /:$|^(?:bring|ordne|nummerier|sortier|schreib|setz|put|order|number|arrange)/i.test(z)));
    if (modus === 'wahr_falsch' && (/\?$/.test(z) || anderes)) { modus = ''; if (b) schliesse(); } // hier beginnt etwas Neues
    if (modus === 'wahr_falsch' && b && (b as Block).typ === modus && /[.!]$/.test((b as Block).text[(b as Block).text.length - 1]?.s ?? '')) schliesse(); // jede Zeile eine Aussage
    if (b && !nachLeer && (b as Block).optionen.length && !(b as Block).loesung.length && /^[a-zäöüß,;(]/.test(z)) {
      const letzte = (b as Block).optionen[(b as Block).optionen.length - 1]; // umgebrochene Antwortzeile aus einem PDF
      letzte.text += ` ${z}`; kennzeichen(letzte); return;
    }
    // Hinter einer offenen Frage oder einer Aussage ohne Lösung beginnt mit der nächsten Frage etwas Neues
    const davor = b ? (b as Block).text : [], offene = davor.length === 1 && /\?$/.test(z) && /[.!?]$/.test(davor[0].s) && OFFEN.test(davor[0].s), ohneWf = b?.typ === 'wahr_falsch' && nachLeer && davor.length > 0;
    // „b) They ____ a film.“ und darunter „Which city …?“: Die Frage gehört nicht mehr zu b) und übernimmt auch dessen Anweisung nicht
    const nachTeil = !!b && (b as Block).teil && !/^[a-zäöüß,;(]/.test(z) && (/[?？]\s*$/.test(z) || /(?:[.!?:)“”"]|_{3,})$/.test(davor[davor.length - 1]?.s ?? ''));
    // Über „Ordne … zu“ oder „Hauptstadt von Italien? a) Rom“ steht schon eine ganze Aufgabe mit Lücke oder Paaren: Hier beginnt die nächste
    const fertig = !!b && davor.some((t) => /_{3,}/.test(t.s)), paareDa = !!b && !voll(b) && ((b.typ === 'zuordnen' && davor.length > 2) || paarLauf(b)), wahlFolgt = /\?$/.test(z) && !!alsOption(naechste(i), 0);
    const neueAufgabe = (fertig && (anderes && !/_{3,}/.test(z) || wahlFolgt)) || (paareDa && wahlFolgt);
    if (!b || neueAufgabe || offene || ohneWf || nachTeil || voll(b) || (nachLeer && (paarLauf(b) || /\?$/.test((b as Block).text[(b as Block).text.length - 1]?.s ?? '') || (b.typ === 'zuordnen' && b.text.length > 1) || (b.typ === 'lueckentext' && b.text.length) || (b.typ === 'reihenfolge' && einfach(b).length > 1 && einfach(b).slice(-2).every((t) => t.s))))) {
      const t: AufgabenTyp | '' = nachLeer ? '' : modus; // „Wahr oder falsch:“ gilt für alle Zeilen direkt darunter
      neu(nr, modus === 'wahr_falsch' ? modus : t);
    }
    const y = b as unknown as Block;
    if (nachLeer && y.text.length) y.text.push({ s: '', nr });
    y.text.push({ s: z.replace(/\*\*/g, ''), nr }); pruefeWf(y); deute(y);
  });
  schliesse();
  // Zwei Übungen mit denselben Nummern, aber nur ein Schlüssel: Niemand weiß, welche gemeint ist. Dann lieber keine Lösung als eine falsche.
  if ([...benutzt.values()].some((n) => n > 1)) return liesText(roh, zwei, true);
  if (ohneSchluessel) {
    blatt.schluesselZeilen.forEach((nr) => einzeln.add(nr));
    sagt(blatt.schluesselAb, T('Nummern kommen auf dem Blatt mehrmals vor. Der Lösungsschlüssel lässt sich nicht sicher zuteilen und bleibt im Feld. Trag die Lösungen in der Liste ein.', 'Some numbers appear more than once on the sheet. The answer key cannot be matched safely and stays in the field. Fill in the solutions in the list.'));
  } else {
    const marken = new Set(teile.map((x) => x.marke)), uebrig = [...blatt.schluessel.keys()].filter((k) => !benutzt.has(k) && !marken.has(k));
    if (uebrig.length) sagt(blatt.schluesselAb, T(`Im Lösungsschlüssel steht etwas zu ${uebrig.slice(0, 8).join(', ')}, dazu gibt es keine Aufgabe. Schau nach, ob die Lösungen richtig zugeteilt sind.`, `The answer key has entries for ${uebrig.slice(0, 8).join(', ')} without a matching task. Check that the solutions are assigned correctly.`));
    if (uebrig.length) aus.schluesselWoher?.forEach((i) => zweifle(aus, i, T('Der Lösungsschlüssel passt nicht genau zu den Nummern auf dem Blatt.', 'The answer key does not quite match the numbers on the sheet.')));
  }
  if (blatt.weg.length) sagt(blatt.weg[0], T('Kopfzeilen, Seitenzahlen und Text rund um die Aufgaben wurden weggelassen.', 'Headers, page numbers and text around the tasks were left out.'), false);
  for (const nr of blatt.lang) { einzeln.add(nr); sagt(nr, T('Diese Zeile ist zu lang, der Schluss wurde nicht gelesen. Teil sie auf.', 'This line is too long, its end was not read. Split it up.')); }
  // „Kreuze die richtige Antwort an.“ steckt schon in der Aufgabenart. Dafür braucht es weder Meldung noch Rest.
  if (aus.zeilen.length) {
    const zeilen = roh.split('\n'), klar = new Set(teile.filter((x) => !x.aufgaben.length && NUR_AUFTRAG.test((zeilen[x.nr - 1] ?? '').replace(/\*\*/g, '').trim())).map((x) => x.nr));
    aus.hinweise = aus.hinweise.filter((h) => h.ernst || !klar.has(h.zeile)); blatt.weg.push(...klar);
  }
  aus.hinweise.sort((x, y) => x.zeile - y.zeile);
  begrenze(aus);
  aus.rest = (fertig) => restText(roh, blatt, teile, einzeln, (i) => fertig(i) && !aus.gekuerzt.has(i));
  return aus;
}

const NUR_AUFTRAG = /^(?:(?:kreuze?|wähle?|markiere?|kreise?|umkreise?|unterstreiche?)\b.{0,12}\b(?:richtige|passende|korrekte|zutreffende)[nr]?\b.{0,3}\b(?:antwort(?:en)?|lösung(?:en)?|wort|wörter|form|artikel)\b.{0,4}(?:an|aus|ein)?|(?:choose|tick|circle|select|mark|underline)\s+the\s+(?:correct|right|best)\s+(?:answers?|options?|words?|forms?|articles?)(?:\s*[,:(]?\s*a,? b(?:,?(?: or)? c)?(?:,?(?: or)? d)?\)?)?|(?:ergänze|setze|fülle)\s+(?:die\s+lücken\s*)?(?:aus|ein)?|fill in(?:\s+the gaps)?|complete the sentences|multiple[ -]choice)\s*[.:!]?$/i;
interface Teil { nr: number; kopf: boolean; /** gilt für das ganze Blatt (Fach, Sprache) */ immer: boolean; marke: string; aufgaben: number[]; tabelle?: (fertig: (nr: number) => boolean) => string }
function restText(roh: string, blatt: Blatt, teile: Teil[], einzeln: Set<number>, fertig: (nr: number) => boolean): string {
  const zeilen = roh.split(/\r\n?|\n/), weg = new Set(blatt.weg), ende = Math.min(zeilen.length + 1, blatt.schluesselAb);
  const sortiert = [...teile].sort((x, y) => x.nr - y.nr || +y.kopf - +x.kopf), anfaenge = [...new Set(sortiert.map((x) => x.nr))];
  const nimm = (von: number, bis: number) => { const s: string[] = []; for (let n = von; n < bis; n++) if (!weg.has(n) && !/^\s*```/.test(zeilen[n - 1])) s.push(zeilen[n - 1]); return s.join('\n').replace(/^(?:[ \t]*\n)+|\s+$/g, ''); };
  const stuecke: string[] = [], einzelne = [...einzeln].sort((x, y) => x - y);
  let kopf = '', nachKopf = false, schluessel = false, letzte = 0, k = 0;
  const allein = (x: Teil) => /^\d+$/.test(x.marke) && +(/^\s*\(?(\d{1,2})\s?[.)]/.exec(kopf)?.[1] ?? NaN) + 1 === +x.marke && wieAufgabe(zeilen[x.nr - 1].trim().replace(/^\(?\d{1,2}\s?[.)]\s*/, ''));
  const immer: string[] = [];
  sortiert.forEach((x) => {
    while (anfaenge[k] < x.nr) k++;
    const bis = Math.min(ende, anfaenge[k + 1] ?? ende);
    if (x.immer) { immer.push(nimm(x.nr, x.nr + 1)); return; }
    if (x.kopf) { kopf = [nachKopf ? kopf : '', nimm(x.nr, bis)].filter(Boolean).join('\n'); nachKopf = true; return; }
    nachKopf = false;
    if (x.aufgaben.length && x.aufgaben.every(fertig)) { for (const nr of einzelne) if (nr >= x.nr && nr < bis && nr !== letzte) stuecke.push(nimm(nr, nr + 1)); return; }
    if (letzte === x.nr) return; // zwei Aufgaben in einer Zeile
    letzte = x.nr; schluessel ||= blatt.schluessel.has(x.marke);
    if (allein(x)) kopf = ''; // „5. Richtig oder falsch?“ gehört nicht zu „6. Erkläre …“
    if (kopf) { stuecke.push(kopf); kopf = ''; }
    stuecke.push(x.tabelle ? x.tabelle(fertig) : nimm(x.nr, bis));
  });
  // Was vor der ersten Aufgabe allein steht
  const vorn = einzelne.filter((nr) => nr < (anfaenge[0] ?? Infinity)).map((nr) => nimm(nr, nr + 1)), s = [...vorn, ...stuecke].filter(Boolean);
  if (!s.length) return '';
  return [...immer, ...s, ...(schluessel ? [nimm(blatt.schluesselAb, zeilen.length + 1)] : [])].filter(Boolean).join('\n\n');
}
/** Trennt eine Wortliste. Stehen Strichpunkte da, bleiben Beistriche (2,5) in den Wörtern. */
function woerter(s: string): string[] {
  const w = mitBruch(s);
  return w.split(/[;|]/.test(w) ? /\s*[;|]\s*/ : /,\s/.test(w) ? /\s*,\s+|\s*\/\s*/ : /\s*[,/]\s*/).map((x) => x.trim()).filter(Boolean);
}

function trenneKopf(z: string): { typ: AufgabenTyp; rest: string } | null {
  const m = /^([^:]{2,30}?)\s*(?:\([^)]*\)\s*)?:\s*(.*)$/.exec(z), kopf = (m ? m[1] : z.replace(/\?$/, '')).trim();
  const t = KOEPFE.find(([r]) => r.test(kopf));
  // Ohne Doppelpunkt nur eindeutige Köpfe, die allein in der Zeile stehen
  return t && (m || kopf.length === z.replace(/\?$/, '').trim().length) ? { typ: t[1], rest: m ? m[2].trim() : '' } : null;
}
function wfEnde(s: string): { text: string; wert: 'wahr' | 'falsch' } | null {
  const m = /^(.*\S)\s*(?:\(\s*([^()]{1,13})\s*\)|(?:\s[-–=]|[=→]|->)\s*([a-zA-Z ]{4,13}))\s*[.!]?$/.exec(s);
  if (!m) return null;
  const w = (m[2] ?? m[3]).trim();
  if (WAHR.test(w)) return { text: m[1], wert: 'wahr' };
  return FALSCH.test(w) ? { text: m[1], wert: 'falsch' } : null;
}
function pruefeWf(b: Block) {
  const letzte = b.text[b.text.length - 1], w = letzte && wfEnde(letzte.s);
  if (!w || (b.typ && b.typ !== 'wahr_falsch')) return;
  letzte.s = w.text; b.wf = w.wert;
}
function inEinerZeile(z: string, nr: number): Option[] | null {
  const t = z.split(/(?:^|\s+)(?=\(?[a-hA-H][).]\s*\S)/).filter((x) => x.trim());
  if (t.length < 2 || !t.every((x, i) => new RegExp(`^\\(?${'abcdefgh'[i]}[).]`, 'i').test(x.trim()))) return null;
  const o = t.map((x) => alsOption(x.trim().replace(/^(\(?[a-hA-H][).])\s*/, '$1 '), nr));
  return o.every(Boolean) ? (o as Option[]) : null;
}

const EINHEITEN = /^(?:[µnmcdhk]?[mglLsV]|dm|dag|dkg|min|h|d|t|ha|[hdcm]l|[kMGT]?W|[kMGT]?Wh|[kMG]?Hz|[kM]?J|[kM]?N|[km]?A|[kMh]?Pa|[kMGT]B|mol|bar|px|ct|cal|kcal|ft|in|yd|mi|mph|lb|oz|am|pm|[kKm]?m\/h|m\/s)$/;
/** Ist das hinter der Zahl eine Einheit? „3a“, „5x“ und „4x²“ sind Terme, „4B“ ist eine Klasse. */
function istEinheit(e: string, abstand: boolean, frage: string): boolean {
  if (!e || /^[%€$£°‰]/.test(e)) return true;
  if (/^[A-Za-zµ]{1,3}(?:[²³⁰-⁹\d^+*·-].*)?$/.test(e) && /vereinfach|zusammenfass|fass\b|term|ausmultipl|klammer|faktori|ausklamm|simplif|expand|\b\d*[a-z][²³]?\s*[+−*·-]\s*\d*[a-z]\b/i.test(frage)) return false;
  const k = e.replace(/[²³]/g, '').replace(/\.$/, '');
  if (EINHEITEN.test(k)) return abstand || !/^[A-Z]$/.test(k) || /[VW]/.test(k);
  return abstand ? k.length > 1 || new RegExp(`\\b${k.replace(/[^\wäöü]/g, '.')}\\b`).test(frage) : k.length > 3;
}
/** „1.344,5“, „3,14 m“ oder „12 000“ als Zahl. sprache entscheidet, ob 1.125 tausend und etwas ist. */
export function alsZahl(s: string, sp = sprache() as string, frage = ''): { wert: string; einheit: string; zahl: Zahlloesung } | null {
  const m = /^(?:ca\.?|etwa|rund|≈|~)?\s*([-−–]?\s?[.,]?\d[\d.,'’\s]*?)\s*(?:(?:±|\+\s?\/?\s?-)\s*(\d[\d.,]*))?\s*([^\d\s,;/–-][^\d,;]{0,14})?$/i.exec(s.trim());
  // „26. Oktober“, „18. Jahrhundert“, „3. Platz“, „25 December“ und „26th“ sind keine Mengen
  if (m && (/^\.\s*\p{L}/u.test(m[3] ?? '') || /^(?:st|nd|rd|th)\b/i.test(m[3] ?? '') || MONATSNAME.test(m[3] ?? '') || /^(?:jan|feb|mar|m(?:ä|ae)r|apr|jun|jul|aug|sept?|o[ck]t|nov|de[cz])\b/i.test(m[3] ?? ''))) return null;
  if (!m || /^[⁰¹²³⁴-⁹⁻]/.test(m[3] ?? '') || !istEinheit((m[3] ?? '').trim(), /\d\s+[^\d\s]*$/.test(s.trim()), frage)) return null; // 10² ist nicht 10
  const zahl = leseLoesung(m[2] ? `${m[1]}±${m[2]}` : m[1], sp);
  return zahl && { wert: alsLoesung(zahl), einheit: (m[3] ?? '').trim(), zahl };
}
/** „1. am 2. is“ ohne die Nummern. „3.798“, „8.00“ und „15. Mai“ sind keine: Nummern zählen von 1 an. */
/** „Der Fluss heißt [Donau].“: eine Lücke mit Lösung, kein Kästchen und kein Verweis wie [1] */
const ECKIG = /(?:^|[\s„“"(])\[(?!\s*(?:x|\d+|…|\.{3}|sic)?\s*\])[^[\]\n]{1,60}\]/i;
function ohneNummern(s: string): string {
  const nr = /(^|\s)\(?(\d{1,2})[.)](?!\d)\s*/g, da = [...s.matchAll(nr)];
  return da.length && da.every((m, i) => +m[2] === i + 1 && !MONATSNAME.test(s.slice(m.index! + m[0].length))) ? s.replace(nr, '; ').replace(/[\s,;]*;\s*/g, '; ').replace(/^[;\s]+/, '') : s;
}
type Sagt = (zeile: number, text: string, ernst?: boolean) => void;
/** „1.125“ kann zweierlei heißen: sagen, wie es gelesen wurde. */
function sagtLesart(z: Zahlloesung, roh: string, nr: number, sp: string, sagt: Sagt) {
  if (z.werte.length < 2) return;
  const [a, b] = z.werte.map((x) => zeigeZahl(x, sp));
  sagt(nr, T(`„${kurz(roh)}“ wurde als ${a} gelesen. Ist ${b} gemeint, ändere die Lösung nach dem Übernehmen.`, `“${kurz(roh)}” was read as ${a}. If you mean ${b}, change the solution after adding the task.`), false);
}

/** Gibt die Zeilen zurück, die zur Aufgabe gehören, aber nicht mitkommen. */
function werteAus(b: Block, aus: Gelesen, sagt: Sagt, vorgabe: Record<string, string>, blatt: Blatt): number[] {
  const { schluessel } = blatt, zweifelhaft: string[] = [];
  let verlorene: number[] = [];
  const z: Zeile = Object.fromEntries(SPALTEN.map((s) => [s, '']));
  Object.assign(z, vorgabe, b.felder); z.punkte = b.felder.punkte?.replace(/\D/g, '') || '10';
  let text = b.text.map((t) => t.s).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  let opt = b.optionen, typ: AufgabenTyp | '' = b.typ;
  const ausSchluessel = !b.loesung.join('').trim() && !!b.marke && schluessel.has(b.marke), schonOk = [...b.optionen, ...b.punkte].filter((o) => o.ok);
  let loes = (b.loesung.join('; ').trim() || (b.marke && schluessel.get(b.marke)) || '').replace(/^[„“"»‚](.*)[“”"«‘]$/, '$1').trim();
  const nimm = (t: AufgabenTyp) => { typ = t; };
  // Eine Frage unter „Wahr oder falsch“ ist keine Aussage mehr, dort beginnt schon das Nächste
  if (typ === 'wahr_falsch' && !b.wf && (loes ? !WAHR.test(loes) && !FALSCH.test(loes) : /\?$/.test(text) || OFFEN.test(text))) typ = '';

  // Alle Zeilen beginnen mit *: Dann ist * nur das Aufzählungszeichen
  const sterne = opt.filter((o) => o.stern).length;
  if (sterne && !(sterne === opt.length && sterne > 1)) opt.forEach((o) => { if (o.stern) o.ok = true; });
  if (opt.length && !opt.some((o) => o.ok) && !loes) {
    const f = opt.filter((o) => o.fett);
    if (f.length && f.length < opt.length) { f.forEach((o) => { o.ok = true; }); zweifelhaft.push(T('Die fett geschriebene Antwort wurde als richtig gelesen.', 'The answer in bold was read as the correct one.')); }
  }
  // „Ordne …“ war doch eine Frage mit Antworten zur Auswahl
  if (b.vermutet && [...opt, ...b.punkte].some((o) => o.ok)) { typ = ''; opt = [...opt, ...b.punkte]; b.punkte = []; }
  // Nummerierte Liste ohne Angabe der Art
  if (b.punkte.length && !typ) {
    if (b.punkte.length > 1 && b.punkte.every((p) => PAAR.test(p.text) && !p.ok) && !loes) typ = 'zuordnen';
    else if (b.punkte.some((p) => p.ok) || loes) { opt = [...opt, ...b.punkte]; b.punkte = []; }
    else { sagt(b.von, T(`„${kurz(text || b.punkte[0].text)}“: Ist das eine Reihenfolge? Dann schreib „Reihenfolge:“ davor. Oder kennzeichne die richtige Antwort mit *.`, `“${kurz(text || b.punkte[0].text)}”: Is this a sequence? Then write “Order:” in front. Or mark the correct answer with *.`)); return []; }
  }

  // Lücken: {goes}, [goes] oder ___ mit Lösung
  const inKlammer: string[] = [];
  const ersetze = (r: RegExp) => { text = text.replace(r, (ganz: string, innen: string, ort: number) => {
    const vor = text.slice(Math.max(0, ort - 12), ort);
    if (/[\^_}]$|\\[a-zA-Z]+$/.test(vor) || !innen.trim()) return ganz; // Formel, keine Lücke
    inKlammer.push(mitBruch(innen.trim()).replace(/\s*[|/]\s*/g, '/')); return '___';
  }); };
  if (!opt.length && (!typ || typ === 'lueckentext' || typ === 'zahl')) {
    ersetze(/\{([^{}\n]{1,80})\}/g);
    if (!inKlammer.length && (typ === 'lueckentext' || !loes)) ersetze(/\[((?!\s*(?:x|\d+|…|\.{3})\s*\])[^[\]\n]{1,60})\]/gi);
  }
  if (typ !== 'multiple_choice' || !opt.length) text = text.replace(LUECKE, '___');
  // „I have ___ (be) to London. (been)“: vorne die Vorgabe, hinter dem Satz die Lösung. Steht nur eine Klammer da, kann sie beides sein.
  if (!opt.length && !loes && !inKlammer.length && (text.match(/_{3,}/g) ?? []).length === 1) {
    const m = /^([\s\S]*___\s*\([^()\n]{1,40}\)[^()\n]*[.!?])\s*\(([^()\n]{1,60})\)$/.exec(text.trim());
    if (m) { text = m[1]; inKlammer.push(mitBruch(m[2].trim()).replace(/\s*[|/]\s*/g, '/')); }
  }
  const anzahl = (text.match(/_{3,}/g) ?? []).length;

  // Paare
  const paarText = b.text.filter((t) => t.s);
  let paare: [string, string][] = [];
  const trenne = (s: string, locker: boolean): [string, string] | null => {
    if (/_{2,}/.test(s)) return null; // Lücke zum Ausfüllen, kein Paar
    const m = PAAR.exec(s) ?? (locker ? /^(.*?\S)(?:\t+|\s+[-–—]\s+|\s*:\s+|\s{3,})(\S.*)$/.exec(s) : null);
    return m ? [m[1].trim().replace(/=/g, ':'), m[2].trim()] : null;
  };
  const quelle = [...b.punkte, ...opt].map((o) => o.text);
  // „Wie viele Meter“, „Wie viel Prozent“: Die Einheit steht als Wort in der Frage
  const sagtEinheit = (e: string) => { if (e && !text.toLowerCase().includes(e.toLowerCase()) && !text.split(/[\s?!.,;:()]+/).some((w) => w && einheitVon(w) === einheitVon(e))) sagt(b.von, T(`„${e}“ steht nur in der Lösung. Schreib die Einheit auch in die Frage, zum Beispiel „in ${e}“.`, `“${e}” only appears in the solution. Add the unit to the question too, for example “in ${e}”.`), false); };
  if (typ === 'zuordnen') {
    if (quelle.length) paare = quelle.map((s) => trenne(s, true)).filter((p): p is [string, string] => !!p);
    else {
      const ab = paarText.findIndex((t, i) => trenne(t.s, t.nr !== b.von && !(b.vermutet && !i)));
      if (ab >= 0) { paare = paarText.slice(ab).map((t) => trenne(t.s, true)).filter((p): p is [string, string] => !!p); text = paarText.slice(0, ab).map((t) => t.s).join('\n'); }
    }
    const verloren = (quelle.length || paarText.length) - paare.length - (quelle.length ? 0 : text ? text.split('\n').length : 0);
    if (verloren > 0) verlorene = (quelle.length ? [...b.punkte, ...opt].map((o) => ({ s: o.text, nr: o.nr })) : paarText.filter((t, i) => t.nr !== b.von && !(b.vermutet && !i))).filter((t) => !trenne(t.s, true)).map((t) => t.nr);
    if (verloren > 0) sagt(b.von, T(`Beim Zuordnen ${verloren === 1 ? 'hat eine Zeile' : `haben ${verloren} Zeilen`} kein Gegenstück. Schreib die Paare so: Hund = dog`, `${verloren === 1 ? 'One line has' : `${verloren} lines have`} no counterpart. Write pairs like this: Hund = dog`));
  } else if (!typ && !loes && !anzahl && !inKlammer.length) {
    if (opt.length > 1 && !opt.some((o) => o.ok) && opt.every((o) => trenne(o.text, false))) { nimm('zuordnen'); paare = opt.map((o) => trenne(o.text, false)!); }
    else if (!opt.length) {
      let ab = paarText.length;
      while (ab > 0 && trenne(paarText[ab - 1].s, false)) ab--;
      if (paarText.length - ab >= 2) { nimm('zuordnen'); paare = paarText.slice(ab).map((t) => trenne(t.s, false)!); text = paarText.slice(0, ab).map((t) => t.s).join('\n'); }
    }
  }

  // Auf dem Blatt stehen Paare und Schritte meistens gemischt: Die Lehrkraft bestätigt sie in der Liste
  let gemischt = false;
  if (b.vermutet && typ === 'zuordnen' && paare.length > 1 && ![...quelle, ...paarText.map((t) => t.s)].some((s) => PAAR.test(s))) gemischt = true;
  if (typ === 'zuordnen') {
    z.antworten = verbinde(paare.map(([x, y]) => `${x} = ${gemischt ? '' : y}`));
    if (gemischt) z.richtig = verbinde(paare.map((p) => p[1])); text ||= T('Was gehört zusammen?', 'What belongs together?');
  } else if (typ === 'reihenfolge') {
    const liste = b.punkte.length || opt.length, frage = b.vermutet || paarText[0]?.nr === b.von ? 1 : 0;
    const e = liste ? [...b.punkte, ...opt].sort((p, q) => p.nr - q.nr).map((p) => p.text) : paarText.slice(frage).map((t) => t.s);
    if (!liste) text = frage ? paarText[0].s : '';
    e.forEach((s, i) => { e[i] = s.replace(/^_+\s*|\s*_{2,}$/g, '') || s; }); // „__ Mauerfall“: Strich für die Nummer
    z.antworten = verbinde(e.length === 1 ? e[0].split(/\s*(?:→|->|>|;)\s*/) : e); if (b.vermutet || /Reihenfolge der Wörter/.test(b.pruefen)) z.richtig = '?'; text ||= T('Bring die Einträge in die richtige Reihenfolge.', 'Put the items in the right order.');
  } else if (typ === 'dialog') {
    z.antworten = verbinde(b.gespraech); z.figur = b.gespraech.find((s) => !/^[*-]/.test(s))?.split(':')[0] ?? '';
  } else if (!typ && anzahl === 1 && !inKlammer.length && !opt.length && !b.woerter.length && /\?\s*_{3,}\s*$/.test(text) && alsZahl(loes, z.sprache || sprache(), text)?.einheit) {
    // „Wie hoch ist der Großglockner? ______“ mit „3798 m“: Der Strich ist nur Platz zum Schreiben, gefragt ist eine Zahl
    text = text.replace(/\s*_{3,}\s*$/, ''); const n = alsZahl(loes, z.sprache || sprache(), text) ?? alsZahl(loes)!;
    nimm('zahl'); z.richtig = n.wert; sagtLesart(n.zahl, loes, b.von, z.sprache || sprache(), sagt); sagtEinheit(n.einheit);
  } else if (inKlammer.length || (anzahl && !opt.length && typ !== 'zahl')) {
    nimm('lueckentext');
    let r = inKlammer;
    if (!r.length && loes) {
      const loes_ = mitBruch(loes), teile = [/\s*[;|]\s*|\s*\n\s*/, /\s*(?:\.{2,}|…)\s*/, /\s*,\s+/, /\s*,\s*/, /[\s,]+/].map((t) => ohneNummern(loes_).split(t).filter(Boolean));
      const schraeg = loes_.split(/\s+\/\s+/).filter(Boolean); // „neun / Wien“ zu zwei Lücken
      r = anzahl === 1 ? [loes_.replace(/\s*[;|]\s*/g, '/')] : teile.find((t, i) => t.length === anzahl && !(i === 4 && schraeg.length === anzahl)) ?? (schraeg.length === anzahl ? schraeg : teile[0]);
      if (anzahl > 1 && r === schraeg) zweifelhaft.push(T(`„${kurz(loes)}“ wurde der Reihe nach auf die Lücken verteilt. Schau nach, ob das stimmt.`, `“${kurz(loes)}” was assigned to the gaps in order. Check that this is right.`));
    }
    // „Lösung: 1 gets, 2 has“: Die Nummern zählen die Lücken und gehören nicht zur Antwort
    const NR = /^\(?(\d{1,2})\s?(?:[.):=–—-]\s*|\s)(?=\S)/, ohneNr = r.map((x) => x.replace(NR, ''));
    if (!inKlammer.length && r.length > 1 && r.every((x, i) => NR.exec(x)?.[1] === String(i + 1))) {
      if (new Set(ohneNr.map((x) => x.slice(0, 3).toLowerCase())).size < r.length && r.length === 2) zweifelhaft.push(T('Die Zahlen vor den Lösungen wurden als Nummern der Lücken gelesen. Schau nach, ob das stimmt.', 'The numbers in front of the solutions were read as gap numbers. Check that this is right.'));
      r = ohneNr;
    } else if (!inKlammer.length && r.length === 1 && anzahl === 1 && /^1\s?[):=]?\s+\p{L}/u.test(r[0])) {
      if (/\(1\)/.test(text)) r = ohneNr; else zweifelhaft.push(T(`Gehört die 1 zur Lösung „${kurz(r[0])}“, oder ist sie die Nummer der Lücke?`, `Is the 1 part of the solution “${kurz(r[0])}”, or is it the number of the gap?`));
    }
    // „2500 m“ in „2,5 km = ___ m“: Die Einheit steht schon da
    const danach = text.split(/_{3,}/).slice(1).map((s) => s.trim().split(/\s/)[0]);
    r = r.map((x, i) => (danach[i] && x.endsWith(` ${danach[i]}`) ? x.slice(0, -danach[i].length).trim() : danach[i] && /^[\d.,\s]*\d\s*\D+$/.test(x) && einheitVon(x.replace(/^[\d.,\s]+/, '')) === einheitVon(danach[i].replace(/[.,;:!?]+$/, '')) ? x.replace(/\s*\D+$/, '') : x));
    // „4 However“ im Schlüssel, „however“ im Kasten: Es gilt die Schreibung im Kasten. Stünden beide zur Wahl, verriete der große Buchstabe die Lösung.
    if (b.woerter.length) r = r.map((x) => x.split('/').map((s) => { const t = s.trim(); return b.woerter.some((w) => w.trim() === t) ? t : b.woerter.find((w) => w.trim().toLowerCase() === t.toLowerCase())?.trim() ?? t; }).join('/'));
    z.richtig = verbinde(r);
    if (b.woerter.length) z.antworten = verbinde([...new Set([...r.map((x) => x.split('/')[0].trim()), ...b.woerter.map((w) => w.trim())])]);
  } else if (opt.length) {
    const w = opt.map((o) => o.text), fehlt: string[] = [], gleich = (x: string, y: string) => x.toLowerCase().replace(/[.\s]+$/, '') === y.toLowerCase().replace(/[.\s]+$/, '');
    // „a“ kann der Buchstabe sein oder der Artikel. Stehen im Schlüssel sonst Wörter, ist es der Artikel.
    const nurWort = /^[a-h]$/i.test(loes) && opt.some((o) => gleich(o.text, loes)) && [...schluessel.values()].some((v) => opt.some((o) => o.text.length > 1 && gleich(o.text, v)));
    if (/^[a-h]$/i.test(loes)) { const nachZeichen = opt.find((o) => o.zeichen === loes.toLowerCase()), nachWort = opt.find((o) => gleich(o.text, loes)); if (nachZeichen && nachWort && nachZeichen !== nachWort) zweifelhaft.push(T(`Die Lösung „${loes}“ kann Antwort ${loes}) oder das Wort „${nachWort.text}“ meinen. Schau nach, ob das stimmt.`, `The solution “${loes}” can mean answer ${loes}) or the word “${nachWort.text}”. Check that this is right.`)); }
    if (nurWort) opt.find((o) => gleich(o.text, loes))!.ok = true;
    else if (loes) for (const teil of loes.split(/\s*[;,]\s*|\s+(?:und|and|&)\s+/).concat(loes)) {
      const s = teil.replace(/^\(|[).]+$/g, '').trim(), mitText = /^\(?([a-h])\s?(?:[.):]\s*|\s*(?=\())\(?(.*?)\)?$/i.exec(teil.trim()), buchstabe = /^[a-hA-H]$/.test(s) ? s.toLowerCase() : mitText?.[2] ? mitText[1].toLowerCase() : '';
      const i = buchstabe ? (opt.some((o) => o.zeichen === buchstabe) ? opt.findIndex((o) => o.zeichen === buchstabe) : buchstabe.charCodeAt(0) - 97)
        : opt.findIndex((o) => gleich(o.text, s) || o.zeichen === s || `${o.zeichen}) ${o.text}`.toLowerCase() === teil.trim().toLowerCase());
      if (opt[i]) opt[i].ok = true; else if (teil !== loes) fehlt.push(teil);
      // „B (went)“: Buchstabe und Wort müssen dieselbe Antwort meinen
      if (opt[i] && buchstabe && mitText?.[2] && !gleich(opt[i].text, mitText[2])) zweifelhaft.push(T(`Die Lösung „${kurz(teil)}“ passt nicht zu Antwort ${buchstabe}.`, `The solution “${kurz(teil)}” does not match answer ${buchstabe}.`));
    }
    const ganz = opt.some((o) => gleich(o.text, loes));
    // „1) 2  2) 3  3) 4“ und „Lösung: 3“: Nummer oder Antwort?
    const platz3 = /^\d$/.test(loes) ? opt[+loes - 1] : undefined; if (platz3 && ganz && !gleich(platz3.text, loes)) zweifelhaft.push(T(`Als Lösung wurde die Antwort „${loes}“ gelesen, nicht die ${loes}. Antwort. Schau nach, ob das stimmt.`, `The solution was read as the answer “${loes}”, not as answer number ${loes}. Check that this is right.`));
    if (loes && opt.some((o) => o.ok) && ((fehlt.length && !ganz) || mehrereLoesungen(loes))) zweifelhaft.push(T(`Von der Lösung „${kurz(loes)}“ passt nicht alles zu den Antworten.`, `Not all of the solution “${kurz(loes)}” matches the answers.`));
    if (loes && schonOk.length && opt.some((o) => o.ok && !schonOk.includes(o))) zweifelhaft.push(T('Die Kennzeichnung bei den Antworten und die Lösung sagen Verschiedenes.', 'The marked answers and the solution say different things.'));
    const ok = opt.filter((o) => o.ok);
    if (opt.length === 2 && ok.length === 1 && opt.some((o) => /^(?:wahr|richtig|stimmt|true|right|correct)$/i.test(o.text)) && opt.some((o) => /^(?:falsch|stimmt nicht|unwahr|false|wrong|incorrect)$/i.test(o.text))) { nimm('wahr_falsch'); z.richtig = WAHR.test(ok[0].text) ? 'wahr' : 'falsch'; }
    else { nimm('multiple_choice'); z.antworten = verbinde(w); z.richtig = verbinde(ok.map((o) => o.text)); }
  } else if (!typ && /^(?:ja|nein|yes|no)\.?$/i.test(loes)) {
    nimm('multiple_choice'); z.antworten = /^(?:ja|nein)/i.test(loes) ? 'Ja|Nein' : 'Yes|No'; z.richtig = z.antworten.split('|')[/^(?:ja|yes)/i.test(loes) ? 0 : 1];
  } else if (b.wf || typ === 'wahr_falsch' || (loes && !typ && (WAHR.test(loes) || FALSCH.test(loes)))) {
    nimm('wahr_falsch');
    z.richtig = b.wf || (WAHR.test(loes) ? 'wahr' : FALSCH.test(loes) ? 'falsch' : '');
  } else if (loes) {
    // „x = 5“: Getippt wird nur, was hinter dem Gleichheitszeichen steht
    const gleich = /^([A-Za-zα-ω][₀-₉]?)\s*=\s*([^=]+)$/.exec(loes); if (gleich) loes = gleich[2].trim();
    const stelle = /^\d+([.,]\d+)?\s*[,;]\s*\d+([.,]\d+)?\s*[,;]\s*\d+([.,]\d+)?$/.test(loes) && z.medien, sp = z.sprache || sprache(), n = alsZahl(loes, sp, text);
    if (stelle) { nimm('bild_klick'); z.richtig = loes.replace(/;/g, ',').replace(/\s/g, ''); }
    else if (n) {
      nimm('zahl'); z.richtig = n.wert; sagtLesart(n.zahl, loes, b.von, sp, sagt);
      sagtEinheit(n.einheit);
    } else { nimm('lueckentext'); text = `${text}\n${gleich ? `${gleich[1]} = ` : ''}___`; z.richtig = verbinde([mitBruch(loes).replace(/\s*[;|]\s*/g, '/')]); }
  } else if (!typ && text && (OFFEN.test(text) || b.schreib > 1 || ((b.schreib || b.marke || /\?$/.test(text)) && text.split(/[.!?:]\s+|\n/).some((s) => OFFEN.test(s.trim()))))) {
    aus.offeneFragen++;
    sagt(b.von, T(`„${kurz(text.split('\n')[0])}“ ist eine offene Frage.`, `“${kurz(text.split('\n')[0])}” is an open question.`));
    return [];
  } else if (!typ && text && (/\?$/.test(text) || b.marke || b.schreib)) {
    // Frage ohne Lösung: kommt mit, die Lehrkraft trägt die Lösung nach
    nimm('lueckentext'); text = `${text}\n___`;
  } else if (!typ && text) {
    sagt(b.von, T(`„${kurz(text.split('\n')[0])}“ ist Text ohne Frage und kommt nicht mit.`, `“${kurz(text.split('\n')[0])}” is text without a question and is left out.`), false);
    return [];
  } else {
    if (text || b.gespraech.length) sagt(b.von, typ ? T(`Zu „${kurz(text)}“ fehlt die Lösung.`, `“${kurz(text)}” has no solution.`) : T(`„${kurz(text.split('\n')[0])}“ wurde nicht als Aufgabe gelesen: Es gibt keine Antworten und keine Lösung dazu.`, `“${kurz(text.split('\n')[0])}” was not read as a task: it has no answers and no solution.`));
    return [];
  }

  z.typ = typ; z.frage = text;
  // Sicherheitsnetz: Was so aussieht, ist beim Lesen zusammengerutscht
  if (/[☐☑☒]|\[\s?[xX]?\s?\]/.test(text) && typ !== 'lueckentext') zweifelhaft.push(T('Im Text stehen noch Kästchen. Vielleicht sind es mehrere Aufgaben.', 'There are still boxes in the text. This may be more than one task.'));
  else if (typ === 'wahr_falsch' && /\b(?:richtig|wahr|true|right)\b.{0,12}\b(?:oder|or)\b.{0,8}\b(?:falsch|false|wrong)\b/i.test(text)) zweifelhaft.push(T('Das sieht nach einer Anweisung aus und nicht nach einer Aussage.', 'This looks like an instruction, not a statement.'));
  if (z.medien) { const m = z.medien; z.medien = erlaubtesMedium(m); if (!z.medien) sagt(b.von, T(`„${kurz(m)}“ ist keine erlaubte Bildadresse. Erlaubt sind Adressen mit https. Eigene Bilder fügst du nach dem Übernehmen bei der Aufgabe ein.`, `“${kurz(m)}” is not an allowed picture address. Only https addresses work. You can add your own pictures to the task after adding it.`), false); }
  if (b.pruefen && !/^Hinter der Frage stehen mehrere/.test(b.pruefen)) sagt(b.von, T(`Bitte prüfen: ${b.pruefen}`, `Please check: ${b.pruefen}`), false);
  if (/^Hinter der Frage stehen mehrere/.test(b.pruefen)) zweifelhaft.push(T('Hinter der Frage stehen mehrere Wörter, und alle gelten als richtig. Ist nur eines richtig, ändere die Lösung.', 'There are several words after the question, and all of them count as correct. If only one is right, change the solution.'));
  if (ausSchluessel && blatt.geraten) zweifelhaft.push(T('Der Lösungsschlüssel ist nicht eindeutig nummeriert. Die Lösung wurde der Reihe nach zugeteilt.', 'The answer key is not clearly numbered. The solution was assigned by position.'));
  if (uebernimm(aus, z, b.von, sagt)) {
    const i = aus.zeilen.length - 1; zweifelhaft.forEach((s) => zweifle(aus, i, s));
    if (ausSchluessel) (aus.schluesselWoher ??= []).push(i);
  }
  return verlorene;
}

const zweifle = (aus: Gelesen, i: number, s: string) => { const da = aus.unsicher.get(i) ?? []; if (!da.includes(s)) aus.unsicher.set(i, [...da, s]); };
const ids = (aus: Gelesen) => new Set(aus.zeilen.map((z) => z.id));
function uebernimm(aus: Gelesen, roh: Zeile, von: number, sagt: Sagt): boolean {
  const z = bereinigeZeile(roh, ids(aus));
  if (!z) return false;
  const zuLang = gekuerzt(roh, z);
  if (zuLang.length) { aus.gekuerzt.add(aus.zeilen.length); sagt(von, T(`Zu lang, der Schluss fehlt: ${zuLang.map(feldName).join(', ')}. Kürz den Text oder teil ihn auf.`, `Too long, the end is missing: ${zuLang.map(feldName).join(', ')}. Shorten the text or split it up.`)); }
  const m = maengel(z);
  if (m.length) { sagt(von, `„${kurz((z.frage || z.titel).replace(/\n/g, ' '))}“: ${m.join(' ')}`); aus.hinweise[aus.hinweise.length - 1].loesung = brauchtLoesung(z); }
  zweifel(z).forEach((s) => zweifle(aus, aus.zeilen.length, s));
  aus.zeilen.push(z); aus.von.push(von);
  return true;
}
const feldName = (s: string) => ({ frage: T('Aufgabentext', 'task text'), antworten: T('Antworten', 'answers'), richtig: T('Lösung', 'solution'), titel: T('Titel', 'title'), hinweis: T('Tipp', 'hint'), wissen: T('Wissen', 'info'), fach: T('Fach', 'subject'), figur: T('Person', 'person'), quelle: T('Quelle', 'source') })[s] ?? s;
function begrenze(aus: Gelesen) {
  const n = aus.zeilen.length;
  if (n <= GRENZEN.aufgaben) return;
  aus.hinweise.unshift({ zeile: aus.von[GRENZEN.aufgaben], ernst: true, text: T(`Eine Quest hat höchstens ${GRENZEN.aufgaben} Aufgaben, hier sind es ${n}. Was ab dieser Zeile steht, kommt nicht mit. Mach aus dem Rest eine zweite Quest.`, `A quest has at most ${GRENZEN.aufgaben} tasks, this has ${n}. Everything from this line on is left out. Make a second quest from the rest.`) });
  aus.zeilen.length = aus.von.length = GRENZEN.aufgaben;
  for (const i of [...aus.unsicher.keys()]) if (i >= GRENZEN.aufgaben) aus.unsicher.delete(i);
}

// ---------- Tabellen ----------
const KOPF: [RegExp, string][] = [
  [/^(?:frage|question|aufgabe|aufgabentext|aussage|text)\b/i, 'frage'], [/^(?:richtig|korrekt|correct|l(?:ö|oe)sung|musterl|solution|right|key\b|stimmt\b|wahr\b|true\b)/i, 'richtig'],
  [/^(?:falsch|wrong|distra[ck]tor)/i, 'falsch'], [/^(?:antwort|answer|option|auswahl)/i, 'option'], [/^(?:tipp?|hinweis|hint)/i, 'hinweis'], [/^(?:wissen|erkl|info|expl)/i, 'wissen'],
  [/^(?:bild|medien|image|picture)/i, 'medien'], [/^(?:fach|subject)/i, 'fach'], [/^(?:titel|title)/i, 'titel'], [/^(?:punkte|points)/i, 'punkte'], [/^(?:begriff|wort|term|word|links|vokabel)/i, 'links'], [/^(?:gegenst|(?:ü|ue)bersetzung|translation|definition|bedeutung|rechts|meaning)/i, 'rechts'],
];

/** Sieht der eingefügte Text wie eine Tabelle aus (Zellen aus Excel sind mit Tabulator getrennt)? */
export function istTabelle(roh: string): boolean {
  const z = roh.split(/\r?\n/).filter((x) => x.trim());
  // Kästchen „richtig / falsch“ und Text über der Tabelle liest liesText
  if (!z.length || z.some((x) => /[☐☑☒□]/.test(x)) || hatKreuztabelle(z) || (/\t/.test(roh) && !z[0].includes('\t'))) return false;
  if (/^\uFEFF?"?id"?[,;\t]/i.test(z[0]) && /typ/i.test(z[0])) return true;
  const k = z[0].split(/[;,\t]/).map((x) => x.replace(/"/g, '').trim());
  if (z.length > 1 && k.length > 1 && k.every((x) => x.length < 30) && k.map((x) => KOPF.find(([r]) => r.test(x))?.[1]).filter(Boolean).length >= 2) return true;
  const n = z.filter((x) => x.includes('\t') && !/^\s*(?:[-•·▪◦‣●○o]|\(?[a-zA-Z0-9]{1,3}[.)])\t/.test(x)).length;
  return n >= 2 && n / z.length > 0.7;
}

export function liesTabelle(roh: string, zwei: 'paare' | 'fragen' | '' = ''): Gelesen {
  const aus: Gelesen = { zeilen: [], von: [], hinweise: [], titel: '', art: 'tabelle', zweispaltig: false, offeneFragen: 0, gekuerzt: new Set(), unsicher: new Map(), rest: () => roh };
  const sagt = (zeile: number, text: string, ernst = true) => aus.hinweise.push({ zeile, text, ernst });
  const sauber = roh.replace(/^\uFEFF/, '').replace(/\s+$/, '');
  if (!sauber) return aus;
  const roheZeilen = Papa.parse<string[]>(sauber, { delimiter: sauber.split('\n', 1)[0].includes('\t') ? '\t' : '' }).data;
  const alle = roheZeilen.map((r, i) => ({ r: r.slice(0, 30).map((c) => putze(String(c).slice(0, GRENZEN.antworten + 1)).trim()), nr: i + 1 })).filter((x) => x.r.some(Boolean));
  if (!alle.length) return aus;
  // Zeilen, aus denen jede Aufgabe entstanden ist, und Zeilen ohne Aufgabe: So bleibt nach dem Übernehmen nur der Rest im Feld
  const woher: number[][] = [], ohne = new Set<number>(), fehlt = (nr: number, text: string) => { ohne.add(nr); sagt(nr, text); };
  const nimm = (z: Zeile, zeilen: number[]) => { if (uebernimm(aus, z, zeilen[0], sagt)) woher.push(zeilen); else zeilen.forEach((nr) => ohne.add(nr)); };
  let mitKopf = false;
  aus.rest = (fertig) => {
    const da = new Set(ohne); woher.forEach((zeilen, i) => { if (!fertig(i) || aus.gekuerzt.has(i)) zeilen.forEach((nr) => da.add(nr)); });
    if (!da.size) return '';
    return Papa.unparse(roheZeilen.filter((_, i) => da.has(i + 1) || (mitKopf && i + 1 === alle[0].nr)), { delimiter: '\t', newline: '\n' });
  };
  // Nummern in der ersten Spalte gehören nicht zum Inhalt
  const nummeriert = (ab: number) => alle.length - ab > 1 && alle.slice(ab).every((x, i) => new RegExp(`^${i + 1}\\s?[.)]?$`).test(x.r[0]) && x.r.filter(Boolean).length > 2);
  if (nummeriert(0) || (/^(?:nr\.?|no\.?|#|)$/i.test(alle[0].r[0]) && nummeriert(1))) for (const x of alle) x.r.shift();
  const kopf = alle[0].r.map((c) => c.toLowerCase());

  // Beim Export steht vor = + - @ ein Hochkomma, damit Excel daraus keine Formel macht
  for (const x of alle) x.r = x.r.map((c) => c.replace(/^'(?=[=+\-@])/, ''));

  // Eigene Tabelle des Spiels
  if (kopf.includes('typ') && kopf.includes('frage')) {
    mitKopf = true;
    for (const { r, nr } of alle.slice(1)) {
      const z = Object.fromEntries(kopf.map((k, i) => [k, r[i] ?? ''])) as Zeile;
      if (!TYPEN.includes((z.typ ?? '').toLowerCase() as AufgabenTyp)) { fehlt(nr, T(`Die Aufgabenart „${kurz(z.typ ?? '')}“ gibt es nicht.`, `There is no task type “${kurz(z.typ ?? '')}”.`)); continue; }
      if (z.medien && !erlaubtesMedium(z.medien)) sagt(nr, T('Die Bildadresse ist nicht erlaubt und fällt weg.', 'The picture address is not allowed and is left out.'), false);
      if ((z.typ ?? '').toLowerCase() === 'lueckentext') { z.richtig = mitBruch(z.richtig ?? ''); z.antworten = mitBruch(z.antworten ?? ''); }
      nimm(z, [nr]);
    }
    begrenze(aus);
    return aus;
  }

  const benannt = kopf.map((k) => KOPF.find(([r]) => r.test(k))?.[1] ?? '');
  // „Frage, A, B, C, Richtig“: Einzelne Buchstaben sind neben einer Fragespalte die Antworten
  const rollen = benannt.includes('frage') ? benannt.map((x, i) => x || (/^\(?[a-h][.)]?$/i.test(kopf[i]) ? 'option' : '')) : benannt, hatKopf = rollen.filter(Boolean).length >= 2 && (rollen.filter(Boolean).length > 3 || kopf.every((k) => k.length < 50 && !k.endsWith('?')));
  // „Frage | Antwort | Falsch 1 | Falsch 2“: Neben falschen Antworten ist die eine übrige die richtige
  if (rollen.includes('falsch') && !rollen.includes('richtig') && rollen.filter((x) => x === 'option').length === 1) rollen[rollen.indexOf('option')] = 'richtig';
  if (hatKopf && !rollen.includes('richtig') && !rollen.includes('falsch') && !rollen.includes('links')) {
    // „A | B | C | Antwort“: Neben mehreren Antworten ist die eine „Antwort“ die Lösung. Sonst verrät es der Inhalt.
    const da = rollen.flatMap((x, i) => (x === 'option' ? [i] : [])), genau = da.filter((i) => /^(?:antwort|answer)$/.test(kopf[i]));
    const passt = (i: number, opt: number[]) => alle.slice(1).every((x) => !x.r[i] || /^[a-h1-8](?:\s*[,;]\s*[a-h1-8])*$/i.test(x.r[i]) || opt.some((j) => x.r[j] === x.r[i])) && alle.slice(1).some((x) => x.r[i]);
    const fremd = rollen.flatMap((x, i) => (!x && kopf[i] && !/^(?:nr|no|#|zeit|time|id)\b/.test(kopf[i]) && passt(i, da) ? [i] : []));
    if (genau.length === 1 && da.length > 2) rollen[genau[0]] = 'richtig'; else if (da.length > 1 && fremd.length === 1) rollen[fremd[0]] = 'richtig';
  }
  const namen = !hatKopf && istKopfzeile(alle.map((x) => x.r)) ? alle[0].r : null;
  mitKopf = hatKopf || !!namen;
  const daten = mitKopf ? alle.slice(1) : alle, breite = Math.max(...daten.map((x) => x.r.length));
  if (!daten.length) return aus;
  if (breite < 2) { sagt(1, T('Die Tabelle hat nur eine Spalte. Es braucht mindestens Frage und Lösung.', 'The table has only one column. It needs at least a question and a solution.')); return aus; }

  // Was keine Aufgabe braucht, fällt weg, aber nicht still
  const ueber = hatKopf ? kopf.flatMap((k, i) => (!rollen[i] && k && !/^(?:nr\.?|no\.?|#|id)$/.test(k) && daten.some((x) => x.r[i]) ? [`„${kurz(alle[0].r[i])}“`] : [])) : [];
  if (ueber.length) sagt(alle[0].nr, T(`${ueber.length === 1 ? `Die Spalte ${ueber[0]} kommt` : `Die Spalten ${ueber.join(', ')} kommen`} nicht mit.`, `${ueber.length === 1 ? `The column ${ueber[0]} is` : `The columns ${ueber.join(', ')} are`} left out.`), false);
  const frage = Math.max(0, hatKopf ? rollen.findIndex((x) => x === 'frage' || x === 'links') : 0);
  const optSpalten = hatKopf ? rollen.flatMap((x, i) => (x === 'option' ? [i] : [])) : [];
  if (breite === 2 || (hatKopf && rollen.includes('links')) || (hatKopf && !rollen.includes('falsch') && optSpalten.length < 2 && rollen.filter((x) => ['frage', 'richtig', 'option', 'links', 'rechts'].includes(x)).length === 2)) {
    const loes = hatKopf ? rollen.findIndex((x) => ['richtig', 'rechts', 'option'].includes(x)) : 1, sp = loes < 0 ? (frage ? 0 : 1) : loes;
    aus.zweispaltig = true;
    const reihen = daten.filter((x) => { const ok = x.r[frage] && x.r[sp]; if (!ok) fehlt(x.nr, T('In dieser Zeile fehlt eine Zelle.', 'A cell is missing in this row.')); return ok; });
    // Könnte die erste Zeile eine Überschrift sein, die niemand kennt? Dann sagt es ein Satz dazu
    const [e1, e2] = [reihen[0]?.r[frage] ?? '', reihen[0]?.r[sp] ?? ''];
    const ersteSagen = !mitKopf && reihen.length > 2 && [e1, e2].every((c) => /^\p{Lu}[^\d]*$/u.test(c) && c.length < 30);
    const lang = reihen.filter((x) => /[?？]$|_{3,}/.test(x.r[frage]) || x.r[frage].length > 45).length > reihen.length / 3 || reihen.every((x) => WAHR.test(x.r[sp]) || FALSCH.test(x.r[sp])); // Aussage | richtig
    if ((zwei || (lang ? 'fragen' : 'paare')) === 'paare') {
      // Gleich große Gruppen zu höchstens sechs Paaren
      const g = Math.max(1, Math.ceil(reihen.length / 6));
      if (reihen.length < 2) fehlt(reihen[0]?.nr ?? 1, T('Zum Zuordnen braucht es mindestens zwei Zeilen.', 'Matching needs at least two rows.'));
      if (reihen.length > 1 && ersteSagen) sagt(reihen[0].nr, T(`Die erste Zeile zählt als Paar: „${e1} = ${e2}“. Ist sie die Überschrift, entfern das Paar nach dem Übernehmen.`, `The first row counts as a pair: “${e1} = ${e2}”. If it is the heading, remove the pair after adding.`), false);
      if (reihen.length > 1) for (let i = 0; i < g; i++) {
        const t = reihen.slice(Math.round((i * reihen.length) / g), Math.round(((i + 1) * reihen.length) / g));
        nimm({ typ: 'zuordnen', frage: paarFrage(namen, frage, sp), antworten: verbinde(t.map((x) => `${x.r[frage].replace(/=/g, ':')} = ${x.r[sp]}`)) }, t.map((x) => x.nr));
      }
    } else for (const { r, nr } of reihen) {
      const dazu = Object.fromEntries((hatKopf ? rollen : []).flatMap((x, i) => (['hinweis', 'wissen', 'medien', 'fach', 'titel', 'punkte'].includes(x) && r[i] ? [[x, r[i]]] : [])));
      nimm({ ...dazu, ...ausFrage(r[frage], r[sp], nr, sagt) }, [nr]);
    }
    begrenze(aus);
    return aus;
  }

  // Sachtabelle (Land, Hauptstadt, Fluss …) oder Fragen mit richtigen und falschen Antworten?
  if (!hatKopf) {
    aus.zweispaltig = aus.breit = true;
    const fragen = daten.filter((x) => /[?？:]$|_{3,}/.test(x.r[0]) || x.r[0].length > 25).length > daten.length / 3 || daten.every((x) => /^[a-h1-8]$/i.test(x.r[breite - 1] ?? ''));
    if ((zwei || (fragen ? 'fragen' : 'paare')) === 'paare') {
      const ab = namen && /^(?:nr|no|#)\.?$/i.test(namen[0]) ? 1 : 0;
      for (let sp = ab + 1; sp < breite && aus.zeilen.length <= GRENZEN.aufgaben; sp++) {
        const reihen = daten.filter((x) => x.r[ab] && x.r[sp]);
        if (reihen.length < 2 || new Set(reihen.map((x) => x.r[sp])).size < 2) continue;
        const g = Math.ceil(reihen.length / 6);
        for (let i = 0; i < g; i++) {
          const t = reihen.slice(Math.round((i * reihen.length) / g), Math.round(((i + 1) * reihen.length) / g));
          nimm({ typ: 'zuordnen', frage: paarFrage(namen, ab, sp), antworten: verbinde(t.map((x) => `${x.r[ab].replace(/=/g, ':')} = ${x.r[sp]}`)) }, t.map((x) => x.nr));
        }
      }
      if (aus.zeilen.length > 1) sagt(1, T('Jede Spalte wurde mit der ersten Spalte zu einer Aufgabe. Was du nicht brauchst, entfernst du nach dem Übernehmen.', 'Each column became a task together with the first column. Remove what you do not need after adding.'), false);
      begrenze(aus);
      return aus;
    }
  }

  const rand = daten.map((x) => x.r[breite - 1] ?? ''), buchstaben = !hatKopf && breite >= 4 && rand.every((c) => /^[a-h1-8]$/i.test(c));
  for (const { r, nr } of daten) {
    const f = r[frage];
    if (!f) { fehlt(nr, T('In dieser Zeile fehlt die Frage.', 'The question is missing in this row.')); continue; }
    const z: Zeile = { typ: 'multiple_choice', frage: f };
    let opt: string[], ok: string[];
    if (hatKopf) {
      const je = (x: string) => rollen.flatMap((y, i) => (y === x && r[i] ? [r[i]] : []));
      for (const s of ['hinweis', 'wissen', 'medien', 'fach', 'titel', 'punkte']) z[s] = je(s)[0] ?? '';
      const auswahl = optSpalten.map((i) => r[i] ?? ''), l0 = je('richtig');
      if (!je('option').length && !je('falsch').length) { nimm({ ...z, ...ausFrage(f, l0[0] ?? '', nr, sagt) }, [nr]); continue; }
      opt = auswahl.filter(Boolean);
      // Ohne eigene Spalten für A, B, C steht unter „Richtig“ die Antwort selbst, auch wenn sie „2“ oder „a“ heißt
      const kurzform = auswahl.some(Boolean) && l0.length > 0 && l0.every((x) => /^[a-h1-8](\s*[,;]\s*[a-h1-8])*$/i.test(x)) && !l0.every((x) => opt.includes(x));
      ok = kurzform ? l0.flatMap((x) => x.split(/[,;]/)).map((x) => auswahl[platz(x)] ?? '').filter(Boolean) : l0;
      opt = [...new Set([...opt, ...ok, ...je('falsch')])];
      if (!l0.length && !je('falsch').length) ok = [];
      // Unter „Richtig“ steht 1, und 1 ist auch eine Antwort: gemeint sein kann die Antwort oder ihre Spalte
      if (l0.length === 1 && /^[1-8]$/.test(l0[0]) && auswahl.includes(l0[0]) && (auswahl[platz(l0[0])] ?? l0[0]) !== l0[0]) zweifle(aus, aus.zeilen.length, T(`Als Lösung wurde die Antwort „${l0[0]}“ gelesen, nicht die ${l0[0]}. Spalte.`, `The answer “${l0[0]}” was read as the solution, not column ${l0[0]}.`));
    } else if (buchstaben) { const a = r.slice(1, breite - 1); opt = a.filter(Boolean); ok = [a[platz(r[breite - 1])] ?? ''].filter(Boolean); }
    else { opt = r.slice(1).filter(Boolean); ok = opt.slice(0, 1); }
    nimm(opt.length < 2 ? { ...z, ...ausFrage(f, ok[0] ?? opt[0] ?? '', nr, sagt) } : { ...z, antworten: verbinde(opt), richtig: verbinde(ok) }, [nr]);
  }
  if (!hatKopf && !buchstaben) sagt(1, T('So wurde die Tabelle gelesen: erste Spalte Frage, zweite Spalte richtige Antwort, danach falsche Antworten.', 'This is how the table was read: first column question, second column correct answer, then wrong answers.'), false);
  begrenze(aus);
  return aus;
}
const paarFrage = (namen: string[] | null, a: number, b: number) => T('Was gehört zusammen?', 'What belongs together?') + (namen?.[a] && namen[b] ? ` ${namen[a]} – ${namen[b]}` : '');
const SPALTENNAME = /^(?:nr\.?$|(?:bundes)?land$|l(?:ä|ae)nder$|staat$|(?:landes)?hauptstadt$|stadt$|kontinent$|fluss$|m(?:ü|ue)ndung$|berg$|gebirge$|person$|erfindung$|einwohner|fl(?:ä|ae)che|jahr$|ereignis$|datum$|date$|event$|komponist(?::?in)?$|autor(?::?in)?$|k(?:ü|ue)nstler(?::?in)?$|erfinder(?::?in)?$|werk$|buch$|titel$|symbol$|element$|begriff$|bedeutung$|definition$|beispiel$|epoche$|organ$|funktion$|partei$|sprache$|w(?:ä|ae)hrung$|formel$|einheit$|gr(?:ö|oe)(?:ß|ss)e$|hauptwerk$|composer$|author$|inventor$|country$|capital$|word$|meaning$|name$|tier$|pflanze$|wort$|deutsch$|englisch$|franz(?:ö|oe)sisch$|latein$|italienisch$|spanisch$|german$|english$|french$|infinitive?$|grundform$|(?:simple )?past\b|pr(?:ä|ae)teritum$|perfekt$|partizip|country$|capital$|city$|year$|event$|singular$|plural$|einzahl$|mehrzahl$|element$|symbol$|formel$|gr(?:ö|oe)(?:ß|ss)e$|einheit$|unit$|beispiel$|example$|merkmal|funktion$|function$|organ$|vokabel$|word$|meaning$|begriff$|erkl(?:ä|ae)rung$|bedeutung$|definition$)/i;
/** Überschriften über den Spalten: bekannte Wörter, oder über lauter Zahlen steht ein Wort. */
function istKopfzeile(r: string[][]): boolean {
  if (r.length < 3 || r[0].some((c) => c.length > 40 || /\?$/.test(c))) return false;
  const zahl = (c = '') => /^[\d.,:/\s%-]+(?:Uhr)?$/.test(c) && /\d/.test(c), da = r[0].filter(Boolean), rest = r.slice(1); // auch Datum und Uhrzeit
  // „Land | country“ über „Stadt | city“ ist die erste Vokabel und keine Überschrift
  if (da.length === 2 && WORTPAARE.some((w) => da.every((c) => w.includes(c.toLowerCase())))) return false;
  if (da.filter((c) => SPALTENNAME.test(c)).length >= Math.min(2, da.length)) return true;
  if (r[0].some((c, i) => c && !/\d/.test(c) && rest.every((x) => zahl(x[i])))) return true;
  if (da.length < 2 || !da.every((c) => /^\p{Lu}[^\d=]*$/u.test(c))) return false;
  // Ein Oberbegriff über lauter Einträgen, die selbst keine sind; oder oben alles groß und darunter alles klein
  const name = (c = '') => SPALTENNAME.test(c) || OBERBEGRIFF.test(c);
  return r[0].some((c, i) => name(c) && !rest.some((x) => name(x[i]))) || r[0].every((c, i) => !c || rest.every((x) => /^\p{Ll}/u.test(x[i] ?? '')));
}
const WORTPAARE = [['land', 'country'], ['stadt', 'city', 'town'], ['fluss', 'river'], ['berg', 'mountain'], ['tier', 'animal'], ['pflanze', 'plant'], ['wort', 'word'], ['jahr', 'year'], ['beruf', 'job'], ['sprache', 'language'], ['buch', 'book'], ['farbe', 'colour', 'color'], ['obst', 'fruit'], ['essen', 'food'], ['hauptstadt', 'capital'], ['meer', 'sea'], ['kontinent', 'continent'], ['beispiel', 'example'], ['titel', 'title'], ['person', 'people'], ['ort', 'place'], ['werkzeug', 'tool'], ['produkt', 'product'], ['monat', 'month'], ['bedeutung', 'meaning']];
const OBERBEGRIFF = /^(?:tiere?|animals?|lebensraum|habitat|nahrung|food|futter|verb(?:en|s)?|nomen|noun|adje[ck]tive?|adverb|(?:ir)?regular verbs?|(?:base|basic) form|(?:simple )?past(?: simple| participle)?|present(?: simple| perfect)?|comparative|superlative|komparativ|superlativ|positiv|gegenteil|opposite|antonym|synonym|language|nationality|nationalit(?:ä|ae)t|sehensw(?:ü|ue)rdigkeit(?:en)?|sights?|landmark|monument|klimazone|climate(?: zone)?|klima|vegetation(?:szone)?|landschaft|beruf|job|profession|(?:wirtschafts)?sektor|sector|industry|branche|betrieb|unternehmen|firma|company|produkt|product|rohstoff|raw material|material|verwendung|use|meer|sea|ocean|ozean|gew(?:ä|ae)sser|lake|river|mountain|gipfel|peak|h(?:ö|oe)he|height|region|place|ort|lage|location|continent|planet|entdecker|explorer|entdeckung|discovery|invention|figur|character|rolle|eigenschaft|merkmal|feature|farbe|colou?r|form|shape|sportart|sport|ger(?:ä|ae)t|equipment|tool|werkzeug|instrument|stil|jahrhundert|century|monat|month|feiertag|holiday|festival|brauch|currency|flagge|flag|gericht|dish|speise|zutat|ingredient|obst|gem(?:ü|ue)se|k(?:ö|oe)rperteil|body part|krankheit|disease|ursache|cause|folge|wirkung|effect|vorteil|nachteil|advantage|disadvantage|fachbegriff|fachwort|erkl(?:ä|ae)rung|explanation|(?:ü|ue)bersetzung|translation|phrase|ausdruck|expression|idiom|satzglied|wortart|zeitform|tense|signalwort|signal word|preposition|pr(?:ä|ae)position|gott|g(?:ö|oe)ttin|herrscher(?::?in)?|abk(?:ü|ue)rzung|abbreviation|stoff|aggregatzustand|energietr(?:ä|ae)ger|energiequelle|verkehrsmittel|zeitzone|bundesland|nachbarland)$/i;
const platz = (x: string) => { const s = x.trim().toLowerCase(); return /\d/.test(s) ? +s - 1 : s.charCodeAt(0) - 97; };
/** Frage und Lösung ohne Auswahl: Zahl, stimmt / stimmt nicht oder ein Wort zum Eintippen. */
function ausFrage(frage: string, loesung: string, nr: number, sagt: Sagt): Zeile {
  const n = alsZahl(loesung, undefined, frage);
  if (WAHR.test(loesung) || FALSCH.test(loesung)) return { typ: 'wahr_falsch', frage, richtig: WAHR.test(loesung) ? 'wahr' : 'falsch' };
  if (n && !n.einheit && !/_{3,}/.test(frage)) { sagtLesart(n.zahl, loesung, nr, sprache(), sagt); return { typ: 'zahl', frage, richtig: n.wert }; }
  return { typ: 'lueckentext', frage: /_{3,}/.test(frage) ? frage : `${frage}\n___`, richtig: verbinde([mitBruch(loesung).replace(/\s*;\s*/g, '/')]) };
}

/** Mehr als das ergibt nie eine Quest, macht aber den Browser langsam. */
const ZEICHEN = 200_000, ZEILEN = 4000;
/** Eine leere Spalte links fällt weg. Stehen darunter Nummern, bekommt sie die Überschrift „Nr“. Sonst verrutscht der Kopf um eine Spalte. */
function ohneLeereSpalte(text: string): string {
  if (!/(?:^|\n)\t/.test(text)) return text;
  const z = text.split('\n');
  for (let i = 0; i < z.length; i++) {
    if (!z[i].includes('\t')) continue;
    let j = i; while (j < z.length && z[j].includes('\t')) j++;
    while (z.slice(i, j).every((s) => s.startsWith('\t')) && z.slice(i, j).some((s) => s.trim())) for (let k = i; k < j; k++) z[k] = z[k].slice(1);
    const ab = z.slice(i, j).findIndex((s) => !s.startsWith('\t'));
    if (ab > 0 && z.slice(i + ab, j).every((s) => /^\d{1,3}[.)]?\t/.test(s)) && z[i + ab - 1].split('\t').filter((s) => s.trim()).length > 1) { z[i + ab - 1] = `Nr${z[i + ab - 1]}`; for (let k = i; k < i + ab - 1; k++) z[k] = z[k].replace(/^\t+/, ''); }
    i = j;
  }
  return z.join('\n');
}
export function liesMaterial(eingabe: string, zwei: 'paare' | 'fragen' | '' = ''): Gelesen {
  const ganz = ohneNummernspalte(lueckenTabelle(dreiMitStrich(ohneAntwortTabs(ohneLeereSpalte(eingabe.normalize('NFC').replace(/\r\n?/g, '\n'))))));
  const roh = ganz.slice(0, ZEICHEN).split('\n', ZEILEN).join('\n');
  const g = istTabelle(roh) ? liesTabelle(roh, zwei) : liesText(roh, zwei);
  if (roh.length < ganz.trimEnd().length) { const rest = g.rest; g.rest = (fertig) => `${rest(fertig)}\n${ganz.slice(roh.length)}`.trim(); g.hinweise.unshift({ zeile: roh.split('\n').length, ernst: true, text: T('Der Text ist sehr lang. Ab hier wurde nichts mehr gelesen. Füg ihn in Teilen ein.', 'The text is very long. Nothing was read from here on. Paste it in parts.') }); }
  return g;
}
