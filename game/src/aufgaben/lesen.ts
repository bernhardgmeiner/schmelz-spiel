// Liest eingefügtes Material: Text aus Word, PDF, Teams oder von einem KI-Werkzeug, dazu Tabellen aus Excel.
// Die Schreibweise ist absichtlich locker. Was nicht gelesen wurde, steht mit Zeilennummer in den Hinweisen.

import Papa from 'papaparse';
import { l } from '../i18n';
import { SPALTEN, TYPEN, type AufgabenTyp, type Zeile } from './daten';
import { maengel } from './pruefen';
import { bereinigeZeile, erlaubtesMedium, GRENZEN } from './quest';

export interface Hinweis { zeile: number; text: string; /** true: hier fehlt eine Aufgabe */ ernst: boolean }
export interface Gelesen {
  zeilen: Zeile[];
  /** Zeilennummer, an der jede Aufgabe beginnt */
  von: number[];
  hinweise: Hinweis[];
  titel: string;
  art: 'text' | 'tabelle';
  /** Tabelle mit genau zwei Spalten: Die Lehrperson wählt, was daraus wird */
  zweispaltig: boolean;
}

const T = (de: string, en: string) => l({ de, en });
/** | trennt in der Tabelle die Einträge. Im Text wird daraus ein gleich aussehendes Zeichen. */
export const ohneStrich = (s: string) => s.replace(/\|/g, '∣');
const verbinde = (x: string[]) => x.map((s) => ohneStrich(s.trim())).join('|');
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
  const ende = /\s*(?:[✓✔]|\((?:richtig|korrekt|stimmt|correct|right|x)\)|<?[-–←]+\s*(?:richtig|correct))\s*$/i;
  const ohne = /[^*]\*\s*$/.test(o.text) ? o.text.replace(/\s*\*\s*$/, '') : o.text.replace(ende, '');
  if (ohne !== o.text && ohne.trim()) { o.text = ohne; o.ok = true; }
  const fett = /^\*\*(.+?)\*\*[.;]?$/.exec(o.text.trim());
  if (fett) { o.fett = true; o.text = fett[1]; }
  o.text = o.text.replace(/\*\*/g, '').trim();
  return o;
}

export function liesText(roh: string): Gelesen {
  // „Frage? a) eins b) zwei“ in einer Zeile: Die Frage kommt in eine eigene Zeile, die Nummern bleiben richtig
  const zeilen = roh.replace(/\r\n?/g, '\n').split('\n').map((z) => putze(z).trim()), nummern = zeilen.map((_, i) => i + 1);
  for (let i = zeilen.length - 1; i >= 0; i--) {
    const m = /^(.*[^\s(])\s+(\(?a[).]\s*\S.*?\s\(?b[).]\s*\S.*)$/i.exec(zeilen[i]);
    if (m && inEinerZeile(m[2], 0)) { zeilen.splice(i, 1, m[1], m[2]); nummern.splice(i, 0, nummern[i]); }
  }
  const aus: Gelesen = { zeilen: [], von: [], hinweise: [], titel: '', art: 'text', zweispaltig: false };
  const sagt = (zeile: number, text: string, ernst = true) => aus.hinweise.push({ zeile, text, ernst });
  const vorgabe: Record<string, string> = {}; // Fach und Sprache vor der ersten Aufgabe gelten für alle
  let b: Block | null = null, leer = false, zaeltPunkte = false, modus: AufgabenTyp | '' = '';
  const neu = (nr: number, typ: AufgabenTyp | '' = '', nummeriert = false): Block => {
    schliesse(); zaeltPunkte = false;
    return (b = { von: nr, typ, nummeriert, text: [], optionen: [], punkte: [], loesung: [], woerter: [], wf: '', gespraech: [], felder: {}, pruefen: '' });
  };
  const schliesse = () => { const x = b; b = null; if (x) werteAus(x, aus, sagt, vorgabe); };
  const voll = (x: Block) => !!(x.optionen.length || x.loesung.length || x.wf || x.gespraech.length || x.punkte.length || /\{[^{}]+\}/.test(x.text.map((t) => t.s).join(' ')));
  const paarLauf = (x: Block) => x.text.length > 2 && x.text.slice(-2).every((t) => PAAR.test(t.s));
  const naechste = (i: number) => zeilen.slice(i + 1).find((z) => z !== '') ?? '';

  zeilen.forEach((z0, i) => {
    const nr = nummern[i];
    let z = z0;
    if (!z) { leer = true; return; }
    if (/^```/.test(z)) return;
    if (/^([-_*=~–—]\s*){3,}$/.test(z) && !/^_{3,}$/.test(z)) { schliesse(); modus = ''; leer = true; return; }
    const nachLeer = leer; leer = false;

    // # Titel
    const kopf = /^(#{1,6})\s+(.+)$/.exec(z);
    if (kopf) {
      const s = kopf[2].replace(/\*\*/g, '').trim();
      if (kopf[1].length === 1 && !aus.titel && !aus.zeilen.length && !b) { aus.titel = s; return; }
      z = s; // Markdown-Überschrift über einer Aufgabe
    }
    const nackt = z.replace(/^\*\*(.+?)\*\*/, '$1');

    // Aufgabe 3: … / Frage: …
    const auf = /^(?:frage|aufgabe|question|task|übung|exercise|nr\.?)\s*(?:(\d{1,3})\s*[a-z]?\s*[:.)–-]?|[:.])\s*(.*)$/i.exec(nackt);
    if (auf && !(b?.typ === 'dialog')) {
      neu(nr, '', true); modus = '';
      if (!auf[2]) return;
      z = auf[2];
      const h = trenneKopf(z);
      if (h) { b!.typ = h.typ; z = h.rest; if (!z) return; }
      b!.text.push({ s: z, nr }); pruefeWf(b!);
      return;
    }

    // Kennwörter mit Doppelpunkt: Tipp, Lösung, Fach …
    const dp = /^([^:]{2,24}?)\s*:\s*(.*)$/.exec(nackt.replace(/^(?:[-•*]\s+)(?=[A-Za-zÄÖÜäöü ]{3,24}:)/, ''));
    const feld = dp && FELDER.find(([r]) => r.test(dp[1].trim()));
    if (dp && feld) {
      const wert = dp[2].replace(/\*\*/g, '').trim(), art = feld[1];
      if ((art === 'fach' || art === 'sprache') && (!b || (nachLeer && voll(b)))) { schliesse(); vorgabe[art] = wert; return; }
      if (art === 'titel' && !b && !aus.zeilen.length && !aus.titel) { aus.titel = wert; return; }
      if (art === 'titel' && (!b || voll(b) || (nachLeer && b.text.length))) neu(nr);
      if (!b) { sagt(nr, T(`„${kurz(z)}“ gehört zu keiner Aufgabe.`, `“${kurz(z)}” does not belong to a task.`)); return; }
      const x: Block = b;
      if (art === 'loesung') { if (wert) x.loesung.push(wert); return; }
      if (art === 'woerter') { x.woerter.push(...wert.split(/\s*[;,/|]\s*/).filter(Boolean)); return; }
      if (art === 'pruefen') { x.pruefen = wert || '?'; return; }
      x.felder[art] = x.felder[art] ? `${x.felder[art]} ${wert}` : wert;
      return;
    }

    // Aufgabenart am Zeilenanfang: Zuordnen: …
    const h = trenneKopf(nackt);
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
      const liste = x && (x.typ === 'reihenfolge' || x.typ === 'zuordnen' || (x.typ === 'multiple_choice' && !!x.text.length));
      const eigene = /[?？]\s*$|\{[^{}]+\}|_{3,}/.test(rest) || !!wfEnde(rest) || !!alsOption(folgt, 0) || (() => { const d = /^([^:]{2,24}?)\s*:/.exec(folgt); return !!d && FELDER.some(([r]) => r.test(d[1].trim())) && !zaeltPunkte && n === 1; })();
      if (liste || (x && !x.nummeriert && x.text.length && !voll({ ...x, punkte: [] }) && !eigene && (n === 1 || zaeltPunkte))) {
        zaeltPunkte = true;
        x!.punkte.push(kennzeichen({ text: rest, ok: false, stern: false, fett: false, zeichen: String(n), nr }));
        return;
      }
      const typ = modus; neu(nr, typ, true);
      const kopf2 = trenneKopf(rest);
      if (kopf2) { b!.typ = kopf2.typ; if (kopf2.rest) b!.text.push({ s: kopf2.rest, nr }); return; }
      b!.text.push({ s: rest, nr }); pruefeWf(b!);
      return;
    }

    // Mehrere Antworten in einer Zeile: a) Wien  b) Graz  c) Linz
    const reihe = b && !(b as Block).optionen.length ? inEinerZeile(z, nr) : null;
    if (reihe) { b!.optionen.push(...reihe); return; }

    // Antwortzeilen
    const o = alsOption(z, nr);
    if (o && !(o.zeichen === '-' && !b && !alsOption(naechste(i), 0))) {
      if (!b) { sagt(nr, T(`Zu „${kurz(z)}“ fehlt die Frage darüber.`, `“${kurz(z)}” has no question above it.`)); return; }
      const x: Block = b;
      if (x.typ === 'reihenfolge' || x.typ === 'zuordnen') { x.punkte.push(o); return; }
      if (nachLeer && x.loesung.length) { sagt(nr, T(`„${kurz(z)}“ steht nach der Lösung und gehört zu keiner Aufgabe.`, `“${kurz(z)}” comes after the solution and does not belong to a task.`)); return; }
      if (modus === 'wahr_falsch' && wfEnde(o.text)) { neu(nr, modus); b!.text.push({ s: o.text, nr }); pruefeWf(b!); return; }
      x.optionen.push(o);
      return;
    }

    // Gewöhnlicher Text
    if (b && !nachLeer && (b as Block).optionen.length && !(b as Block).loesung.length && /^[a-zäöüß,;(]/.test(z)) {
      const letzte = (b as Block).optionen[(b as Block).optionen.length - 1]; // umgebrochene Antwortzeile aus einem PDF
      letzte.text += ` ${z}`; kennzeichen(letzte); return;
    }
    if (!b || voll(b) || (nachLeer && (paarLauf(b) || (b.typ === 'zuordnen' && b.text.length > 1) || (b.typ === 'lueckentext' && b.text.length)))) {
      const t: AufgabenTyp | '' = nachLeer ? '' : modus; // „Wahr oder falsch:“ gilt für alle Zeilen direkt darunter
      neu(nr, modus === 'wahr_falsch' ? modus : t);
    }
    const y = b as unknown as Block;
    if (nachLeer && y.text.length) y.text.push({ s: '', nr });
    y.text.push({ s: z.replace(/\*\*/g, ''), nr }); pruefeWf(y);
  });
  schliesse();
  aus.hinweise.sort((x, y) => x.zeile - y.zeile);
  begrenze(aus);
  return aus;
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

/** „1.344,5“, „3,14“ oder „12 000“ als Zahl mit Punkt. */
function zahlText(s: string): string | null {
  let z = s.replace(/[\s'’]/g, '');
  if (/^[-−]/.test(z)) z = `-${z.slice(1)}`;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(z)) z = z.replace(/\./g, '');
  else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(z)) z = z.replace(/,/g, '');
  z = z.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(z) ? z : null;
}
export function alsZahl(s: string): { wert: string; einheit: string } | null {
  const m = /^(?:ca\.?|etwa|rund|≈|~)?\s*([-−]?\d[\d.,'’\s]*?)\s*(?:(?:±|\+\s?\/?\s?-)\s*(\d[\d.,]*))?\s*([^\d\s,;/–-][^\d,;]{0,14})?$/i.exec(s.trim());
  if (!m) return null;
  const w = zahlText(m[1]), t = m[2] ? zahlText(m[2]) : '';
  return w === null || t === null ? null : { wert: w + (t ? `±${t}` : ''), einheit: (m[3] ?? '').trim() };
}

function werteAus(b: Block, aus: Gelesen, sagt: (zeile: number, text: string, ernst?: boolean) => void, vorgabe: Record<string, string>) {
  const z: Zeile = Object.fromEntries(SPALTEN.map((s) => [s, '']));
  Object.assign(z, vorgabe, b.felder); z.punkte = b.felder.punkte?.replace(/\D/g, '') || '10';
  let text = b.text.map((t) => t.s).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  let opt = b.optionen, typ: AufgabenTyp | '' = b.typ;
  const loes = b.loesung.join('; ').trim();
  const nimm = (t: AufgabenTyp) => { typ = t; };

  // Alle Zeilen beginnen mit *: Dann ist * nur das Aufzählungszeichen
  const sterne = opt.filter((o) => o.stern).length;
  if (sterne && !(sterne === opt.length && sterne > 1)) opt.forEach((o) => { if (o.stern) o.ok = true; });
  if (opt.length && !opt.some((o) => o.ok) && !loes) {
    const f = opt.filter((o) => o.fett);
    if (f.length && f.length < opt.length) { f.forEach((o) => { o.ok = true; }); sagt(b.von, T('Die fett geschriebene Antwort wurde als richtig gelesen. Schau kurz nach.', 'The answer in bold was read as the correct one. Please check.'), false); }
  }
  // Nummerierte Liste ohne Angabe der Art
  if (b.punkte.length && !typ) {
    if (b.punkte.some((p) => p.ok) || loes) { opt = [...opt, ...b.punkte]; b.punkte = []; }
    else { sagt(b.von, T(`„${kurz(text || b.punkte[0].text)}“: Ist das eine Reihenfolge? Dann schreib „Reihenfolge:“ davor. Oder kennzeichne die richtige Antwort mit *.`, `“${kurz(text || b.punkte[0].text)}”: Is this a sequence? Then write “Order:” in front. Or mark the correct answer with *.`)); return; }
  }

  // Lücken: {goes}, [goes] oder ___ mit Lösung
  const inKlammer: string[] = [];
  const ersetze = (r: RegExp) => { text = text.replace(r, (ganz: string, innen: string, ort: number) => {
    const vor = text.slice(Math.max(0, ort - 12), ort);
    if (/[\^_}]$|\\[a-zA-Z]+$/.test(vor) || !innen.trim()) return ganz; // Formel, keine Lücke
    inKlammer.push(innen.trim().replace(/\s*[|/]\s*/g, '/')); return '___';
  }); };
  if (!opt.length && (!typ || typ === 'lueckentext' || typ === 'zahl')) {
    ersetze(/\{([^{}\n]{1,80})\}/g);
    if (!inKlammer.length && (typ === 'lueckentext' || !loes)) ersetze(/\[((?!\s*(?:x|\d+|…|\.{3})\s*\])[^[\]\n]{1,60})\]/gi);
  }
  if (typ !== 'multiple_choice' || !opt.length) text = text.replace(LUECKE, '___');
  const anzahl = (text.match(/_{3,}/g) ?? []).length;

  // Paare
  const paarText = b.text.filter((t) => t.s);
  let paare: [string, string][] = [];
  const trenne = (s: string, locker: boolean): [string, string] | null => {
    const m = PAAR.exec(s) ?? (locker ? /^(.*?\S)(?:\t+|\s+[-–—]\s+|\s*:\s+|\s{3,})(\S.*)$/.exec(s) : null);
    return m ? [m[1].trim().replace(/=/g, ':'), m[2].trim()] : null;
  };
  const quelle = [...b.punkte, ...opt].map((o) => o.text);
  if (typ === 'zuordnen') {
    if (quelle.length) paare = quelle.map((s) => trenne(s, true)).filter((p): p is [string, string] => !!p);
    else {
      const ab = paarText.findIndex((t) => trenne(t.s, t.nr !== b.von));
      if (ab >= 0) { paare = paarText.slice(ab).map((t) => trenne(t.s, true)).filter((p): p is [string, string] => !!p); text = paarText.slice(0, ab).map((t) => t.s).join('\n'); }
    }
    const verloren = (quelle.length || paarText.length) - paare.length - (quelle.length ? 0 : text ? text.split('\n').length : 0);
    if (verloren > 0) sagt(b.von, T(`Beim Zuordnen hat ${verloren === 1 ? 'eine Zeile' : `${verloren} Zeilen`} kein Gegenstück. Schreib die Paare so: Hund = dog`, `${verloren === 1 ? 'One line has' : `${verloren} lines have`} no counterpart. Write pairs like this: Hund = dog`));
  } else if (!typ && !loes && !anzahl && !inKlammer.length) {
    if (opt.length > 1 && !opt.some((o) => o.ok) && opt.every((o) => trenne(o.text, false))) { nimm('zuordnen'); paare = opt.map((o) => trenne(o.text, false)!); }
    else if (!opt.length) {
      let ab = paarText.length;
      while (ab > 0 && trenne(paarText[ab - 1].s, false)) ab--;
      if (paarText.length - ab >= 2) { nimm('zuordnen'); paare = paarText.slice(ab).map((t) => trenne(t.s, false)!); text = paarText.slice(0, ab).map((t) => t.s).join('\n'); }
    }
  }

  if (typ === 'zuordnen') {
    z.antworten = verbinde(paare.slice(0, GRENZEN.eintraege).map(([x, y]) => `${x} = ${y}`)); text ||= T('Was gehört zusammen?', 'What belongs together?');
  } else if (typ === 'reihenfolge') {
    const liste = b.punkte.length || opt.length, frage = paarText[0]?.nr === b.von ? 1 : 0;
    const e = liste ? [...b.punkte, ...opt].sort((p, q) => p.nr - q.nr).map((p) => p.text) : paarText.slice(frage).map((t) => t.s);
    if (!liste) text = frage ? paarText[0].s : '';
    z.antworten = verbinde(e.length === 1 ? e[0].split(/\s*(?:→|->|>|;)\s*/) : e); text ||= T('Bring die Einträge in die richtige Reihenfolge.', 'Put the items in the right order.');
  } else if (typ === 'dialog') {
    z.antworten = verbinde(b.gespraech); z.figur = b.gespraech.find((s) => !/^[*-]/.test(s))?.split(':')[0] ?? '';
  } else if (inKlammer.length || (anzahl && !opt.length && typ !== 'zahl')) {
    nimm('lueckentext');
    let r = inKlammer;
    if (!r.length && loes) {
      const teile = [/\s*[;|]\s*|\s*\n\s*/, /\s*,\s*/, /\s+/].map((t) => loes.replace(/(?:^|\s)\(?\d+[.)]\s*/g, '; ').replace(/^[;\s]+/, '').split(t).filter(Boolean));
      r = anzahl === 1 ? [loes.replace(/\s*[;|]\s*/g, '/')] : teile.find((t) => t.length === anzahl) ?? teile[0];
    }
    z.richtig = verbinde(r);
    if (b.woerter.length) z.antworten = verbinde([...new Set([...r.map((x) => x.split('/')[0].trim()), ...b.woerter.map((w) => w.trim())])]);
  } else if (opt.length) {
    const w = opt.map((o) => o.text);
    if (loes) for (const teil of loes.split(/\s*[;,]\s*|\s+(?:und|and|&)\s+/).concat(loes)) {
      const s = teil.replace(/^\(|[).]+$/g, '').trim(), buchstabe = /^[a-hA-H]$/.test(s) ? s.toLowerCase() : '';
      const i = buchstabe ? (opt.some((o) => o.zeichen === buchstabe) ? opt.findIndex((o) => o.zeichen === buchstabe) : buchstabe.charCodeAt(0) - 97)
        : opt.findIndex((o) => o.text.toLowerCase() === s.toLowerCase() || o.zeichen === s || `${o.zeichen}) ${o.text}`.toLowerCase() === teil.trim().toLowerCase());
      if (opt[i]) opt[i].ok = true;
    }
    const ok = opt.filter((o) => o.ok);
    if (opt.length === 2 && ok.length === 1 && opt.some((o) => /^(?:wahr|richtig|stimmt|true|right|correct)$/i.test(o.text)) && opt.some((o) => /^(?:falsch|stimmt nicht|unwahr|false|wrong|incorrect)$/i.test(o.text))) { nimm('wahr_falsch'); z.richtig = WAHR.test(ok[0].text) ? 'wahr' : 'falsch'; }
    else { nimm('multiple_choice'); z.antworten = verbinde(w); z.richtig = verbinde(ok.map((o) => o.text)); }
  } else if (!typ && /^(?:ja|nein|yes|no)\.?$/i.test(loes)) {
    nimm('multiple_choice'); z.antworten = /^(?:ja|nein)/i.test(loes) ? 'Ja|Nein' : 'Yes|No'; z.richtig = z.antworten.split('|')[/^(?:ja|yes)/i.test(loes) ? 0 : 1];
  } else if (b.wf || typ === 'wahr_falsch' || (loes && !typ && (WAHR.test(loes) || FALSCH.test(loes)))) {
    nimm('wahr_falsch');
    z.richtig = b.wf || (WAHR.test(loes) ? 'wahr' : FALSCH.test(loes) ? 'falsch' : '');
  } else if (loes) {
    const stelle = /^\d+([.,]\d+)?\s*[,;]\s*\d+([.,]\d+)?\s*[,;]\s*\d+([.,]\d+)?$/.test(loes) && z.medien, n = alsZahl(loes);
    if (stelle) { nimm('bild_klick'); z.richtig = loes.replace(/;/g, ',').replace(/\s/g, ''); }
    else if (n) {
      nimm('zahl'); z.richtig = n.wert;
      if (n.einheit && !text.toLowerCase().includes(n.einheit.toLowerCase())) sagt(b.von, T(`„${n.einheit}“ steht nur in der Lösung. Schreib die Einheit auch in die Frage, zum Beispiel „in ${n.einheit}“.`, `“${n.einheit}” only appears in the solution. Add the unit to the question too, for example “in ${n.einheit}”.`), false);
    } else { nimm('lueckentext'); text = `${text}\n___`; z.richtig = verbinde([loes.replace(/\s*[;|]\s*/g, '/')]); }
  } else {
    if (text || b.gespraech.length) sagt(b.von, typ ? T(`Zu „${kurz(text)}“ fehlt die Lösung.`, `“${kurz(text)}” has no solution.`) : T(`„${kurz(text.split('\n')[0])}“ wurde nicht als Aufgabe gelesen: Es gibt keine Antworten und keine Lösung dazu.`, `“${kurz(text.split('\n')[0])}” was not read as a task: it has no answers and no solution.`));
    return;
  }

  z.typ = typ; z.frage = text;
  if (z.medien) { const m = z.medien; z.medien = erlaubtesMedium(m); if (!z.medien) sagt(b.von, T(`„${kurz(m)}“ ist keine erlaubte Bildadresse. Erlaubt sind Adressen mit https. Eigene Bilder fügst du nach dem Übernehmen bei der Aufgabe ein.`, `“${kurz(m)}” is not an allowed picture address. Only https addresses work. You can add your own pictures to the task after adding it.`), false); }
  if (b.pruefen) sagt(b.von, T(`Bitte prüfen: ${b.pruefen}`, `Please check: ${b.pruefen}`), false);
  uebernimm(aus, z, b.von, sagt);
}

const ids = (aus: Gelesen) => new Set(aus.zeilen.map((z) => z.id));
function uebernimm(aus: Gelesen, roh: Zeile, von: number, sagt: (zeile: number, text: string, ernst?: boolean) => void) {
  const z = bereinigeZeile(roh, ids(aus));
  if (!z) return;
  const m = maengel(z);
  if (m.length) sagt(von, `${T('Aufgabe', 'Task')} „${kurz((z.frage || z.titel).split('\n')[0])}“: ${m.join(' ')}`);
  aus.zeilen.push(z); aus.von.push(von);
}
function begrenze(aus: Gelesen) {
  const n = aus.zeilen.length;
  if (n <= GRENZEN.aufgaben) return;
  aus.hinweise.unshift({ zeile: aus.von[GRENZEN.aufgaben], ernst: true, text: T(`Eine Quest hat höchstens ${GRENZEN.aufgaben} Aufgaben, hier sind es ${n}. Ab dieser Zeile kommt nichts mehr mit. Mach aus dem Rest eine zweite Quest.`, `A quest has at most ${GRENZEN.aufgaben} tasks, this has ${n}. Everything from this line on is left out. Make a second quest from the rest.`) });
  aus.zeilen.length = aus.von.length = GRENZEN.aufgaben;
}

// ---------- Tabellen ----------
const KOPF: [RegExp, string][] = [
  [/^(?:frage|question|aufgabe|aufgabentext|aussage|text)\b/i, 'frage'], [/^(?:richtig|correct|l(?:ö|oe)sung|solution|right|richtige antwort)/i, 'richtig'],
  [/^(?:falsch|wrong|distra[ck]tor)/i, 'falsch'], [/^(?:antwort|answer|option|auswahl)/i, 'option'], [/^(?:tipp?|hinweis|hint)/i, 'hinweis'], [/^(?:wissen|erkl|info|expl)/i, 'wissen'],
  [/^(?:bild|medien|image|picture)/i, 'medien'], [/^(?:fach|subject)/i, 'fach'], [/^(?:titel|title)/i, 'titel'], [/^(?:punkte|points)/i, 'punkte'], [/^(?:begriff|wort|term|word|links|vokabel)/i, 'links'], [/^(?:gegenst|(?:ü|ue)bersetzung|translation|definition|bedeutung|rechts|meaning)/i, 'rechts'],
];

/** Sieht der eingefügte Text wie eine Tabelle aus (Zellen aus Excel sind mit Tabulator getrennt)? */
export function istTabelle(roh: string): boolean {
  const z = roh.split(/\r?\n/).filter((x) => x.trim());
  if (!z.length) return false;
  if (/^\uFEFF?"?id"?[,;\t]/i.test(z[0]) && /typ/i.test(z[0])) return true;
  const k = z[0].split(/[;,\t]/).map((x) => x.replace(/"/g, '').trim());
  if (z.length > 1 && k.length > 1 && k.every((x) => x.length < 30) && k.map((x) => KOPF.find(([r]) => r.test(x))?.[1]).filter(Boolean).length >= 2) return true;
  const n = z.filter((x) => x.includes('\t') && !/^\s*(?:[-•·▪◦‣●○o]|\(?[a-zA-Z0-9]{1,3}[.)])\t/.test(x)).length;
  return n >= 2 && n / z.length > 0.7;
}

export function liesTabelle(roh: string, zwei: 'paare' | 'fragen' | '' = ''): Gelesen {
  const aus: Gelesen = { zeilen: [], von: [], hinweise: [], titel: '', art: 'tabelle', zweispaltig: false };
  const sagt = (zeile: number, text: string, ernst = true) => aus.hinweise.push({ zeile, text, ernst });
  const sauber = roh.replace(/^\uFEFF/, '').replace(/\s+$/, '');
  if (!sauber) return aus;
  const alle = (Papa.parse<string[]>(sauber, { delimiter: sauber.split('\n', 1)[0].includes('\t') ? '\t' : '' }).data).map((r, i) => ({ r: r.map((c) => putze(String(c)).trim()), nr: i + 1 })).filter((x) => x.r.some(Boolean));
  if (!alle.length) return aus;
  const kopf = alle[0].r.map((c) => c.toLowerCase());

  // Eigene Tabelle des Spiels
  if (kopf.includes('typ') && kopf.includes('frage')) {
    for (const { r, nr } of alle.slice(1)) {
      const z = Object.fromEntries(kopf.map((k, i) => [k, r[i] ?? ''])) as Zeile;
      if (!TYPEN.includes((z.typ ?? '').toLowerCase() as AufgabenTyp)) { sagt(nr, T(`Die Aufgabenart „${kurz(z.typ ?? '')}“ gibt es nicht.`, `There is no task type “${kurz(z.typ ?? '')}”.`)); continue; }
      if (z.medien && !erlaubtesMedium(z.medien)) sagt(nr, T('Die Bildadresse ist nicht erlaubt und fällt weg.', 'The picture address is not allowed and is left out.'), false);
      uebernimm(aus, z, nr, sagt);
    }
    begrenze(aus);
    return aus;
  }

  const rollen = kopf.map((k) => KOPF.find(([r]) => r.test(k))?.[1] ?? ''), hatKopf = rollen.filter(Boolean).length >= 2 && kopf.every((k) => k.length < 50 && !k.endsWith('?'));
  const daten = hatKopf ? alle.slice(1) : alle, breite = Math.max(...daten.map((x) => x.r.length));
  if (!daten.length) return aus;
  if (breite < 2) { sagt(1, T('Die Tabelle hat nur eine Spalte. Es braucht mindestens Frage und Lösung.', 'The table has only one column. It needs at least a question and a solution.')); return aus; }

  const frage = Math.max(0, hatKopf ? rollen.findIndex((x) => x === 'frage' || x === 'links') : 0);
  const optSpalten = hatKopf ? rollen.flatMap((x, i) => (x === 'option' ? [i] : [])) : [];
  if (breite === 2 || (hatKopf && rollen.includes('links')) || (hatKopf && !rollen.includes('falsch') && optSpalten.length < 2 && rollen.filter((x) => ['frage', 'richtig', 'option', 'links', 'rechts'].includes(x)).length === 2)) {
    const loes = hatKopf ? rollen.findIndex((x) => ['richtig', 'rechts', 'option'].includes(x)) : 1, sp = loes < 0 ? (frage ? 0 : 1) : loes;
    aus.zweispaltig = true;
    const reihen = daten.filter((x) => { const ok = x.r[frage] && x.r[sp]; if (!ok) sagt(x.nr, T('In dieser Zeile fehlt eine Zelle.', 'A cell is missing in this row.')); return ok; });
    const lang = reihen.filter((x) => /[?？]$|_{3,}/.test(x.r[frage]) || x.r[frage].length > 45).length > reihen.length / 3;
    if ((zwei || (lang ? 'fragen' : 'paare')) === 'paare') {
      // Gleich große Gruppen zu höchstens sechs Paaren
      const g = Math.max(1, Math.ceil(reihen.length / 6));
      if (reihen.length < 2) sagt(1, T('Zum Zuordnen braucht es mindestens zwei Zeilen.', 'Matching needs at least two rows.'));
      else for (let i = 0; i < g; i++) {
        const t = reihen.slice(Math.round((i * reihen.length) / g), Math.round(((i + 1) * reihen.length) / g));
        uebernimm(aus, { typ: 'zuordnen', frage: T('Was gehört zusammen?', 'What belongs together?'), antworten: verbinde(t.map((x) => `${x.r[frage].replace(/=/g, ':')} = ${x.r[sp]}`)) }, t[0].nr, sagt);
      }
    } else for (const { r, nr } of reihen) {
      const dazu = Object.fromEntries((hatKopf ? rollen : []).flatMap((x, i) => (['hinweis', 'wissen', 'medien', 'fach', 'titel', 'punkte'].includes(x) && r[i] ? [[x, r[i]]] : [])));
      uebernimm(aus, { ...dazu, ...ausFrage(r[frage], r[sp]) }, nr, sagt);
    }
    begrenze(aus);
    return aus;
  }

  const rand = daten.map((x) => x.r[breite - 1] ?? ''), buchstaben = !hatKopf && breite >= 4 && rand.every((c) => /^[a-h1-8]$/i.test(c));
  for (const { r, nr } of daten) {
    const f = r[frage];
    if (!f) { sagt(nr, T('In dieser Zeile fehlt die Frage.', 'The question is missing in this row.')); continue; }
    const z: Zeile = { typ: 'multiple_choice', frage: f };
    let opt: string[], ok: string[];
    if (hatKopf) {
      const je = (x: string) => rollen.flatMap((y, i) => (y === x && r[i] ? [r[i]] : []));
      for (const s of ['hinweis', 'wissen', 'medien', 'fach', 'titel', 'punkte']) z[s] = je(s)[0] ?? '';
      const auswahl = optSpalten.map((i) => r[i] ?? ''), l0 = je('richtig');
      if (!je('option').length && !je('falsch').length) { uebernimm(aus, { ...z, ...ausFrage(f, l0[0] ?? '') }, nr, sagt); continue; }
      opt = auswahl.filter(Boolean);
      const kurzform = l0.length > 0 && l0.every((x) => /^[a-h1-8](\s*[,;]\s*[a-h1-8])*$/i.test(x)) && !l0.every((x) => opt.includes(x));
      ok = kurzform ? l0.flatMap((x) => x.split(/[,;]/)).map((x) => auswahl[platz(x)] ?? '').filter(Boolean) : l0;
      opt = [...new Set([...opt, ...ok, ...je('falsch')])];
      if (!l0.length && !je('falsch').length) ok = [];
    } else if (buchstaben) { const a = r.slice(1, breite - 1); opt = a.filter(Boolean); ok = [a[platz(r[breite - 1])] ?? ''].filter(Boolean); }
    else { opt = r.slice(1).filter(Boolean); ok = opt.slice(0, 1); }
    uebernimm(aus, opt.length < 2 ? { ...z, ...ausFrage(f, ok[0] ?? opt[0] ?? '') } : { ...z, antworten: verbinde(opt), richtig: verbinde(ok) }, nr, sagt);
  }
  if (!hatKopf && !buchstaben) sagt(1, T('So wurde die Tabelle gelesen: erste Spalte Frage, zweite Spalte richtige Antwort, danach falsche Antworten.', 'This is how the table was read: first column question, second column correct answer, then wrong answers.'), false);
  begrenze(aus);
  return aus;
}
const platz = (x: string) => { const s = x.trim().toLowerCase(); return /\d/.test(s) ? +s - 1 : s.charCodeAt(0) - 97; };
/** Frage und Lösung ohne Auswahl: Zahl, stimmt / stimmt nicht oder ein Wort zum Eintippen. */
function ausFrage(frage: string, loesung: string): Zeile {
  const n = alsZahl(loesung);
  if (WAHR.test(loesung) || FALSCH.test(loesung)) return { typ: 'wahr_falsch', frage, richtig: WAHR.test(loesung) ? 'wahr' : 'falsch' };
  if (n && !n.einheit && !/_{3,}/.test(frage)) return { typ: 'zahl', frage, richtig: n.wert };
  return { typ: 'lueckentext', frage: /_{3,}/.test(frage) ? frage : `${frage}\n___`, richtig: verbinde([loesung.replace(/\s*;\s*/g, '/')]) };
}

export const liesMaterial = (roh: string, zwei: 'paare' | 'fragen' | '' = ''): Gelesen => (istTabelle(roh) ? liesTabelle(roh, zwei) : liesText(roh));
