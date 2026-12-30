// Räumt ein eingefügtes Arbeitsblatt auf, bevor lesen.ts die Aufgaben sucht: Kopfzeilen und Seitenzahlen weg,
// umgebrochene Zeilen zusammen, Lösungsschlüssel und Wortkästen erkannt, Teilaufgaben a) b) c) einzeln.
// Jedes Stück behält die Zeilennummer aus dem Original, damit die Hinweise stimmen.

import { gewohnheiten, zaehleDurch } from './gewohnheiten';
import { uebungen } from './uebungen';
export interface Stueck {
  s: string; nr: number;
  /** Hier beginnt sicher eine Aufgabe: Nummer für den Lösungsschlüssel („2“, „2a“) und Anweisung darüber */
  frisch?: { marke: string; anweisung: string; wf: boolean; /** Zeile, in der die Anweisung dazu beginnt */ ab?: number };
  /** Tabelle mitten im Text, Zellen mit Tabulator */
  tabelle?: string;
  /** leere Schreibzeilen unter einer Frage */
  schreib?: number;
  /** Teil B, „B Choose …“: Das Vorige ist hier sicher zu Ende */
  abschnitt?: boolean;
}
type Zeilen = { s: string; nr: number; abschnitt?: boolean }[];
export interface Blatt { stuecke: Stueck[]; schluessel: Map<string, string>; /** Lösungen nur nach der Reihe oder nach Augenmaß zugeteilt */ geraten: boolean; /** alle Zeilen des Schlüssels */ schluesselZeilen: number[]; /** Zeilen, die nicht zum Material gehören */ weg: number[]; /** erste Zeile des Lösungsschlüssels */ schluesselAb: number; /** Zeilen, die zu lang zum Lesen sind */ lang: number[] }

const ZEILE = 5000;

export const LUECKE_STELLE = /_{3,}|(?:_ ){2,}_|\.{5,}|…{2,}/;
export const KASTEN = '[☐☑☒□■❑✓✔✗✘○◯⬜]|\\[\\s?[xX]?\\s?\\]';
const NUMMER = /^\(?(\d{1,2})\s?[.)]\s+(\S.*)$/, BUCHSTABE = /^\(?([a-h])\s?[.)]\s+(\S.*)$/i;
const FELD = /^(?:tipp?|hinweis|hint|wissen|info|fach|subject|titel|title|quelle|source|bild|l(?:ö|oe)sung(?:en)?|(?:richtige )?antwort(?:en)?|answers?|(?:correct )?(?:solutions?|answers?)|w(?:ö|oe)rter|words|pr(?:ü|ue)fen|check|punkte|sprache)\s*:/i;
const SCHLUESSEL = /^(?:#{1,6}\s*)?(?:l(?:ö|oe)sung(?:en|sschl(?:ü|ue)ssel|sblatt|steil)?|lsg\.?|answer key|answers|solutions?|key|l(?=:))\s*(?::|$)\s*(.*)$/i;
/** Steht in der Mehrzahl oder heißt Schlüssel: gilt für das ganze Blatt, auch ohne Leerzeile davor */
const FUERS_BLATT = /^(?:#{1,6}\s*)?(?:l(?:ö|oe)sung(?:en|sschl(?:ü|ue)ssel|sblatt|steil)|lsg\.?|answer key|answers|solutions|key)(?![a-zäöüß])/i;
const AUFTRAG = /^(?:aufgabe|frage|(?:ü|ue)bung|nr\.?|task|question|exercise|ex\.?)\s*(\d{1,2})\b/i;
/** „A Complete the sentences.“ oder „Teil B: …“ */
const ABSCHNITT = /^(?:[Tt]eil|TEIL|[Pp]art|PART|[Ss]ection|[Aa]bschnitt|Übung|Aufgabe|Exercise|Task)\s+([A-H]|[IVX]{1,4})(?:\s*[.:)–-]\s*|\s+|$)(.*)$/, TEIL = /^([A-H](?=\s?[.):]?\s)|[IVX]{1,4}(?=\s?[.)]))\s?[.):]?\s+([A-ZÄÖÜ].*)$/;
export const TEIL_WORT = /^(?:complete|choose|match|fill|put|read|write|answer|circle|tick|underline|decide|find|correct|translate|use|look|listen|make|true or false|right or wrong|erg(?:ä|ae)nze|ordne|kreuze|verbinde|w(?:ä|ae)hle|setze?|schreib|beantworte|f(?:ü|ue)lle?|lies|unterstreiche|entscheide|finde|bilde|(?:ü|ue)bersetze|berechne|richtig oder falsch|wahr oder falsch|bringe?)\b/i;
const WR = '(?:wahr|richtig|stimmt|true|right|r|w|t)', FA = '(?:falsch|stimmt nicht|false|wrong|f)';
const WF_KOPF = new RegExp(`^(?:(?:aussage|statement|behauptung)\\s*)?(${WR}|${FA})\\s*[\\s/|]\\s*(${WR}|${FA})$`, 'i');
/** Anweisungen, unter denen a) b) c) eigene Aufgaben sind und keine Antworten zur Auswahl */
const ANWEISUNG = /(?:^|[.:]\s*)(?:berechne|rechne|wandle|k(?:ü|ue)rze|erweitere|runde|l(?:ö|oe)se|(?:ü|ue)bersetze|bilde|setze?|erg(?:ä|ae)nze|f(?:ü|ue)lle?|vervollst|schreib|beantworte|calculate|solve|convert|translate|put|fill|complete|write|answer|use)\b/i;
/** Unter diesen stehen auch Antworten zur Auswahl. Sie gelten nur, wenn die Zeilen darunter Lücken haben. */
const MIT_LUECKEN = /(?:^|[.:]\s*)(?:choose|circle|underline|tick|find|correct|decide|make|form|look|read|w(?:ä|ae)hle?|unterstreiche?|umkreise?|kreise?|finde?|entscheide?|verbessere?|korrigiere?|bestimme?|nenne?|trage?|benutze?|verwende?|which|welche[srn]?)\b/i;
export const WF_FRAGE = /^(?:(?:wahr|richtig|stimmt(?: es)?)\s*(?:oder|\/)\s*(?:falsch|nicht)|(?:true|right)\s*(?:or|\/)\s*(?:false|wrong))\s*(?:\(\s*[rwtf]\s*\/\s*[rwtf]\s*\)\s*)?[?.!:]?\s*(.*)$/i;
/** Überschrift über Aussagen: „Richtig oder falsch? Kreuze an.“, „Are these sentences true or false?“ */
export function istWfKopf(s: string): boolean {
  const m = WF_FRAGE.exec(s);
  if (m) return !m[1] || /^(?:kreuz|entscheid|tick|circle|schreib|write|choose|korrigier|correct)/i.test(m[1]);
  return s.length < 100 && /^(?:sind|stimmen|are|is|decide|entscheide?|kreuze?|tick|which|welche|say|say if|sag|richtige? oder)\b.*\b(?:(?:richtig|wahr) oder falsch|true or false|right or wrong)\b.{0,20}$/i.test(s) && !LUECKE_STELLE.test(s);
}

/** Steht das hinter „15.“, ist es ein Datum und keine Nummer */
export const MONATSNAME = /^\s*(?:j(?:ä|ae)nner|januar|feber|februar|m(?:ä|ae)rz|april|mai|juni|juli|august|september|oktober|november|dezember|jahrhundert|jh\b|january|february|march|may|june|july|october|december)/i;
const KREUZ = /^\[?\s?[xX✓✔☒☑■●]\s?\]?$/, LEER = /^(?:\[\s*\]|[☐□❑○◯⬜–-])?$/;
/** Kopf einer Tabelle zum Ankreuzen: „Aussage | richtig | falsch“. Gibt die Spalten zurück. */
function kreuzKopf(s: string): { wahr: number; falsch: number; aussage: number } | null {
  if (!s.includes('\t')) return null;
  const k = s.split('\t').map((x) => x.replace(/["*?:]/g, '').trim()), wahr = k.findIndex((x) => new RegExp(`^(?:${WR}|ja|yes|j|y)$`, 'i').test(x)), falsch = k.findIndex((x) => new RegExp(`^(?:${FA}|nein|no|n)$`, 'i').test(x));
  if (wahr < 0 || falsch < 0 || k.length > 5) return null;
  // Über der Spalte mit den Aussagen steht oft nichts, und ein leeres Feld am Rand fehlt schon
  const aussage = k.findIndex((x, i) => i !== wahr && i !== falsch && !/^(?:nr\.?|no\.?|#|)$/i.test(x)), rand = Math.min(wahr, falsch);
  return aussage >= 0 ? { wahr, falsch, aussage } : rand > 0 ? { wahr, falsch, aussage: rand - 1 } : { wahr: wahr + 1, falsch: falsch + 1, aussage: 0 };
}
/** „Aussage | x | “ wird zu „Aussage (wahr)“. null: Diese Zeile gehört nicht zur Tabelle. */
function kreuzZeile(s: string, k: { wahr: number; falsch: number; aussage: number }): { s: string; nr: string } | null {
  const r = s.split('\t').map((x) => x.replace(/^"(.*)"$/, '$1').trim()), nr = /^\(?(\d{1,2}|[a-h])\s?[.)]?$/i.exec(r[0] ?? '')?.[1] ?? '';
  if (nr && k.aussage === 0 && r.length > 1) r.shift();
  const satz = r[k.aussage] ?? '', w = r[k.wahr] ?? '', f = r[k.falsch] ?? '';
  if (satz.length < 4 || ![w, f].every((x) => KREUZ.test(x) || LEER.test(x))) return null;
  const u = /^\(?(\d{1,2}|[a-h])\s?[.)]\s+(\S.*)$/i.exec(satz), an = KREUZ.test(w) === KREUZ.test(f) ? '' : KREUZ.test(w) ? ' (wahr)' : ' (falsch)';
  return { s: (u?.[2] ?? satz) + an, nr: (u?.[1] ?? nr).toLowerCase() };
}

/** Steht irgendwo im Text eine Tabelle zum Ankreuzen? */
export const hatKreuztabelle = (z: string[]) => z.some((x, i) => { const k = kreuzKopf(x.trim()); return !!k && !!z[i + 1] && !!kreuzZeile(z[i + 1].trim(), k); });

const struktur = (s: string) => /^(?:[-–•*·▪◦‣●+☐☑☒□]|\(?\d{1,3}\s?[.)]|\(?[a-h]\s?[).]\s|\[|#|`|\|)/i.test(s) || /^[^:]{1,24}:(?:\s|$)/.test(s) || FELD.test(s) || /\S\s*(?:=|→|->)\s*\S/.test(s) || s.includes('\t');

/** Kopfzeilen, Seitenzahlen, Namensfelder: gehören zu keinem Arbeitsauftrag. */
function istBeiwerk(s: string): boolean {
  return /^(?:[-–]\s*)?(?:seite|page)\s*\d+(?:\s*(?:von|of|\/)\s*\d+)?(?:\s*[-–])?$/i.test(s) || /^[-–]\s*\d{1,3}\s*[-–]$/.test(s) || /^\d{1,3}$/.test(s)
    || /(?:\s{2,}|\t)(?:seite|page)\s*\d+(?:\s*(?:von|of|\/)\s*\d+)?$/i.test(s) || /^(?:©|\(c\)\s.*(?:\d{4}|verlag|publish))/i.test(s)
    || (/^(?:vor|nach|full )?(?:name|klasse|class|datum|date)\b/i.test(s) && !s.replace(/(?:(?:vor|nach|full )?name|klasse|class|datum|date|nr|gruppe|group|punkte|points|note|grade)\b|[_.…:\s/]/gi, ''));
}
/** Was KI-Werkzeuge vor und nach den Aufgaben schreiben. */
const PLAUDER_VOR = /^(?:gerne?|nat(?:ü|ue)rlich|klar|selbstverst|sure|certainly|of course|absolutely|great|hier (?:sind|ist|kommen|findest)|here(?:’|')?s?\b)/i;
const PLAUDER_NACH = /^(?:m(?:ö|oe)chtest du|soll ich|wenn du (?:willst|m(?:ö|oe)chtest)|sag (?:mir )?|gib (?:mir )?bescheid|viel (?:erfolg|spa(?:ß|ss))|ich hoffe|let me know|would you like|if you(?:’|')?d like|i hope|do you want|feel free|good luck)/i;

/** Kopfzeile mit Titel: „Arbeitsblatt 3B – Bevölkerung    Name: ____  Datum: ____“. Gibt den Titel zurück, null: keine Kopfzeile */
function kopfzeile(s: string): string | null {
  const r = /(?:^|[\s,;|])(?:(?:vor|nach|full )?name|klasse|class|datum|date)\s*:?\s*(?:_{2,}|\.{4,}|…+)/gi, treffer = s.match(r);
  if (!treffer || (treffer.length < 2 && !/:/.test(treffer[0]) && !/(?:^|\s{2,}|\t)name\s*_{4,}$/i.test(s))) return null;
  const vor = s.slice(0, s.search(r)).replace(/[\s,;:|–-]+$/, '');
  return /_{3,}|[.!?]$/.test(vor) ? null : vor;
}

/** Schreibweisen, die nur anders aussehen: „Die Erde ist rund. W“, „1.)“, „( ) Inn“, „A Nominativ“, „Q: … A: …“, „Frage? Lösung: …“ in einer Zeile */
function vereinheitliche(z: Zeilen): Zeilen {
  const abc = (i: number, b: string) => new RegExp(`^${b}\\s+(?![.)])\\S`).test(z[i]?.s ?? '');
  z.forEach((x, i) => {
    x.s = x.s.replace(/^\(?(\d{1,2}|[a-hA-H])\s?\.\)\s*/, '$1) ').replace(/^\(\s?([xX✓✔]?)\s?\)\s+(?=\S)/, (_, k) => (k ? '[x] ' : '[ ] ')).replace(/^lsg\.?\s*:/i, 'Lösung:').replace(/^(?!l(?:ö|oe)sung|answer|key)(.{10,}[a-zäöüß"“)]{2}[.!])\s+\(?([WRFT])\)?$/, (_, p, b) => `${p} (${b === 'F' ? 'falsch' : 'wahr'})`).replace(/^Q\s?:\s*/, 'Frage: ').replace(/^A\s?:\s*(?=\S)/, (m) => (/^Frage: /.test(z[i - 1]?.s ?? '') ? 'Lösung: ' : m));
    // Antworten ohne Punkt: A, B, C direkt untereinander
    if (abc(i, 'A') && abc(i + 1, 'B') && !TEIL_WORT.test(x.s.slice(2)) && i && z[i - 1].s) for (let j = 0; j < 8 && abc(i + j, 'ABCDEFGH'[j]); j++) z[i + j].s = z[i + j].s.replace(/^([A-H])\s+/, '$1) ');
  });
  return z.flatMap((x) => {
    const m = /^(Frage: .*\S)\s+A:\s+(\S.*)$/.exec(x.s) ?? (NUMMER.test(x.s) || AUFTRAG.test(x.s) || /[?？]/.test(x.s) ? /^(.*\S)\s+(?:l(?:ö|oe)sung|lsg\.?|antwort|answer|solution)\s*:\s*(\S.*)$/i.exec(x.s) : null);
    // „Tick the correct answer: Which one is …?“ ist eine Anweisung mit der Frage dahinter, keine Lösung
    if (m && /\?$|_{3,}/.test(m[2]) && !/[?？]/.test(m[1])) return [x];
    return m ? [{ ...x, s: m[1] }, { ...x, s: `Lösung: ${m[2]}` }] : [x];
  });
}

/** „1 Yesterday I ____“, „2 We ____“: Aus der lückenlosen Folge wird „1.“, „2.“. „2 Liter Milch“ bleibt, wie es ist. */
function setzePunkte(z: { s: string }[]) {
  const roh = (s: string) => (/\t|\s{3,}\(?[a-h][.)]\s/i.test(s) ? null : /^(\d{1,2})\s+(\S.*)$/.exec(s));
  const geht = (s: string) => /[a-zäöü]{2}/i.test(s) && (/^["„“‚'»(]?[A-ZÄÖÜ]/.test(s) || LUECKE_STELLE.test(s) || /\?$/.test(s) || /^[^/]+(?:\s\/\s[^/]+){2,}$/.test(s)) || (/^[\d(]/.test(s) && (LUECKE_STELLE.test(s) || /=\s*$/.test(s)));
  const wort = (s: string) => (/^[a-zäöüß]+/i.exec(s)?.[0] ?? '').toLowerCase(), stamm = (s: string) => wort(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 3);
  const HAEUFIG = /^(?:the|a|an|he|she|it|we|they|i|you|my|our|his|her|this|that|these|in|on|at|if|there|der|die|das|den|dem|ein|eine|einen|er|sie|es|wir|ich|du|ihr|im|am|wie|was|wo|wer|wann|womit|wof(?:ü|ue)r|warum|welche[rsnm]?|what|how|where|when|who|why|which|do|does|did|is|are|nenne|berechne|ordne|erkl(?:ä|ae)re|bringe?|setze|put|write)$/;
  const MASS = /^(?:(?:milli|zenti|dezi|kilo|hekto)?(?:meter|gramm|liter)|euro|cent|prozent|tonnen?|sekunden?|minuten?|stunden?|tage?|wochen?|jahre?|grad|st(?:ü|ue)ck|kinder|personen|(?:kilo)?met(?:re|er)s?|lit(?:re|er)s?|pounds?|hours?|minutes?|days?|years?|people)$/;
  let lauf: { x: { s: string }; t: string }[] = [];
  const fertig = () => {
    const gleich = lauf.length > 1 && lauf.every((y) => stamm(y.t) && stamm(y.t) === stamm(lauf[0].t)) && !HAEUFIG.test(wort(lauf[0].t))
      && (MASS.test(wort(lauf[0].t)) || lauf.some((y) => wort(y.t) !== wort(lauf[0].t))); // 1 Apfel, 2 Äpfel
    if (lauf.length > 1 && !gleich) lauf.forEach((y, i) => { y.x.s = `${i + 1}. ${y.t}`; });
    lauf = [];
  };
  for (const x of z) {
    const m = roh(x.s); if (!m || !geht(m[2])) continue;
    if (+m[1] === lauf.length + 1) lauf.push({ x, t: m[2] }); else if (m[1] === '1') { fertig(); lauf.push({ x, t: m[2] }); }
  }
  fertig();
}

/** Sucht 1, 2, 3 … (oder a, b, c …) der Reihe nach. So wird „0,75“ nie für eine Nummer gehalten.
 *  nummern: Aufgaben auf dem Blatt. Fehlt im Schlüssel eine, geht es mit der nächsten weiter, wenn sie dasteht. */
function zerlege(text: string, zahl: boolean, nummern: number[] = []): [string, string][] {
  const aus: [string, string][] = [], name = (n: number) => (zahl ? String(n) : 'abcdefgh'[n - 1]);
  const zeichen = /^\(?(?:\d{1,2}|[a-h])\s?([.):])/i.exec(text)?.[1] ?? '';
  const suche = (n: number, ab: number) => {
    const t = text.slice(ab), r = zahl
      ? new RegExp(`(?:^|[\\s,;|])\\(?${n}\\s?(?:[.](?!\\d)|[):=–-]|(?=(?:[a-h]{1,4}|[rtw])(?:$|[\\s,;+&/]))|(?=\\s+\\S))\\s*`, 'i')
      : new RegExp(`(?:^|[\\s,;|])\\(?${name(n)}\\s?[.):=]\\s*`, 'i');
    // Heißt es „1.“, ist auch die nächste Nummer „2.“. Sonst wird aus „2. 3  3. 25“ die Lösung 3 zur Nummer 3
    const streng = zeichen ? new RegExp(`(?:^|[\\s,;|])\\(?${name(n)}\\s?\\${zeichen}${zeichen === '.' ? '(?!\\d)' : ''}\\s*`, 'i').exec(t) : null;
    // „2. a) 3 b) 5“: Die 3 ist eine Lösung. Ohne Punkt zählt eine Nummer nur, wenn es sie auf dem Blatt gibt.
    if (zahl && !streng && zeichen && nummern.length && !nummern.includes(n)) return null;
    const m = streng ?? r.exec(t); return m && !(zahl && m[0].includes('.') && MONATSNAME.test(t.slice(m.index + m[0].length))) ? { von: ab + m.index, bis: ab + m.index + m[0].length } : null;
  };
  let n = zahl ? +(/^\(?(\d{1,2})/.exec(text)?.[1] ?? 0) : 1, hier = n ? suche(n, 0) : null;
  if (!hier || hier.von > 0) return [];
  while (hier && n < (zahl ? 60 : 9)) {
    let weiter: { von: number; bis: number } | null = n + 1 <= (zahl ? 60 : 8) ? suche(n + 1, hier.bis) : null, k = n + 1;
    if (!weiter) for (const j of nummern) if (j > n + 1 && (weiter = suche(j, hier.bis))) { k = j; break; }
    aus.push([name(n), text.slice(hier.bis, weiter?.von).replace(/[\s,;|]+$/, '').trim()]);
    hier = weiter; n = k;
  }
  return aus;
}
/** Nummern in beliebiger Reihenfolge: „2. Norwegen, 1. Italien“. Leer, wenn eine doppelt vorkommt. */
function verstreut(text: string, nummern: number[]): [string, string][] {
  const t = /^\(?\d{1,2}\s?([.):])/.exec(text)?.[1]; if (!t) return [];
  const orte = [...text.matchAll(new RegExp(`(?:^|[\\s,;|])\\(?(\\d{1,2})\\s?\\${t}(?!\\d)\\s*`, 'g'))].filter((m) => nummern.includes(+m[1]) && !MONATSNAME.test(text.slice(m.index! + m[0].length)));
  if (new Set(orte.map((m) => m[1])).size < orte.length || orte[0]?.index !== 0) return [];
  return orte.map((m, i) => [m[1], text.slice(m.index! + m[0].length, orte[i + 1]?.index).replace(/[\s,;|]+$/, '').trim()]);
}
/** „3a) 21 3b) 56 4) 7“: Nummer und Buchstabe zusammen. Nur, wenn eine Nummer mehrere Buchstaben hat, sonst ist b die Antwort. */
function mitBuchstaben(text: string, nummern: number[]): [string, string][] {
  const muster = (bloss: boolean) => new RegExp(`(?:^|[\\s,;|])\\(?(\\d{1,2})(?:\\s?([a-h])(?:\\s?[.):=]\\s*|(?=\\s+\\S))|([a-h])(?=\\s*(?:$|[,;|]))|\\s?[.)](?!\\d)\\s*${bloss ? '|\\s?[:=]\\s*|(?=\\s+[^\\s,;|])' : ''})`, 'gi');
  const suche = (bloss: boolean) => [...text.matchAll(muster(bloss))].filter((m) => m[2] || m[3] || nummern.includes(+m[1])).map((m) => Object.assign(m, { 2: m[2] ?? m[3] ?? '' }));
  // „1b, 2a, 2c, 3: neun, 4 richtig“: Eine Zahl ohne Punkt ist nur dann eine Nummer, wenn sie genau weiterzählt und nach Beistrich oder Zeilenende steht (oder vor einem Wort, das bleibt eine Vermutung)
  let orte = suche(false);
  const mehr: typeof orte = [];
  for (const m of suche(true)) {
    const davor = mehr.length ? +mehr[mehr.length - 1][1] : 0, n = +m[1], frei = !m[2] && !/^[\s,;|]*\(?\d+\s?[.)]/.test(m[0]);
    if (frei && !(mehr.length && n === nummern.find((x) => x > davor) && (/(?:[,;|]|\n)\s*$/.test(text.slice(0, m.index + 1)) || (/^\s*\p{L}{2}/u.test(text.slice(m.index + m[0].length)) && !new RegExp(`[,;|\\n]\\s*${n}\\s*[:=]?\\s+\\S`).test(text.slice(m.index + m[0].length)))))) continue; // „1b 2 cm, 2 Rom“
    mehr.push(m);
  }
  if (mehr.length > orte.length && mehr.every((m, i) => !i || +m[1] >= +mehr[i - 1][1])) orte = mehr;
  if (orte.length < 2 || orte[0].index !== 0 || !orte.some((m, i) => i && m[2] && orte[i - 1][2] && m[1] === orte[i - 1][1]) || new Set(orte.map((m) => m[1] + m[2].toLowerCase())).size < orte.length) return [];
  const paare = orte.map((m, i): [string, string, string] => [m[1], m[2].toLowerCase(), text.slice(m.index! + m[0].length, orte[i + 1]?.index).replace(/[\s,;|]+$/, '').replace(/\s*\n\s*/g, ' ').trim()]);
  // „1a bin 1b hast 2b“: Steht hinter der Nummer nur ein Buchstabe, ist er die Antwort zu dieser Nummer
  return paare.flatMap(([n, b, wert], i) => {
    const gleiche = paare.filter((x) => x[0] === n), nur = b && gleiche.every((x) => x[1] && !x[2]);
    return nur ? (paare.findIndex((x) => x[0] === n) === i ? [[n, gleiche.map((x) => x[1]).join(', ')] as [string, string]] : []) : [[n + b, wert] as [string, string]];
  });
}
function liesSchluessel(roh: string[], nummern: number[], gibtAntwort: (b: string) => boolean): Map<string, string> {
  const m = new Map<string, string>(), zeilen = roh.map((z) => z.replace(/(^|\s)(?:aufgabe|frage|(?:ü|ue)bung|nr\.?|task|question|exercise|ex\.?)\s*(?=\d)/gi, '$1'));
  // Jede Zeile kann mit ihrer Nummer beginnen, oder alles steht in einer Zeile
  const eintraege = zeilen.length > 1 && zeilen.every((z) => /^\(?(?:\d{1,2}|[a-h][.)])/i.test(z))
    ? zeilen.reduce<string[]>((a, z) => { if (/^\(?\d/.test(z)) a.push(z); else if (a.length) a[a.length - 1] += ` ${z}`; return a; }, []) : [zeilen.join(' ')];
  const paarweise = mitBuchstaben(zeilen.join('\n'), nummern);
  if (paarweise.length) return new Map(paarweise.filter((x) => x[1]));
  const einzeln = eintraege.length > 1 ? nummern.filter((n) => !eintraege.some((e) => parseInt(e.replace(/^\(/, ''), 10) === n)) : nummern;
  for (const [nr, wert] of eintraege.flatMap((e) => {
    // Hat jede Lösung ihre Zeile, ist eine Zahl mitten in der Zeile nur dann eine Nummer, wenn ihre Zeile fehlt
    const n = parseInt(e.replace(/^\(/, ''), 10), reihe = eintraege.length > 1 && !einzeln.includes(n + 1) ? [[String(n), e.replace(/^\(?\d{1,2}\s?(?:[.):=–-]\s*)?/, '').trim()] as [string, string]] : zerlege(e, true, eintraege.length > 1 ? [] : nummern), quer = verstreut(e, nummern);
    return quer.length > reihe.length ? quer : reihe;
  })) {
    const teile = zerlege(wert, false);
    // „ac“ sind zwei Antworten, „had“ und „be“ sind Wörter
    const wort = /^[a-h]{2,}$/i.test(wert) && (!/^a?b?c?d?e?f?g?h?$/i.test(wert) || ![...wert].every(gibtAntwort));
    if (!wort && /^[a-h](?:\s*(?:[,;+&/]|und|and)?\s*[a-h])*$/i.test(wert)) m.set(nr, wert.replace(/und|and/gi, ' ').match(/[a-h]/gi)!.join(', '));
    else if (teile.length > 1) for (const [b, w] of teile) m.set(nr + b, w);
    else if (wert) m.set(nr, wert);
  }
  return m;
}

/** ohneSchluessel: Der Schlüssel passt nicht eindeutig, dann wird er nur weggeschnitten. */
export function vorbereite(roh: string, putze: (s: string) => string, ohneSchluessel = false): Blatt {
  let z: Zeilen = roh.replace(/\r\n?/g, '\n').split('\n')    // Überlange Zeilen und Leerraum begrenzen, sonst rechnen die Suchmuster ewig
    .map((s, i) => ({ s: putze(s.slice(0, ZEILE)).replace(/ {9,}/g, '        ').replace(/\t{30,}/g, '\t').trim(), nr: i + 1 }));
  const lang = roh.length > ZEILE ? roh.split(/\r\n?|\n/).flatMap((s, i) => (s.length > ZEILE ? [i + 1] : [])) : [];
  const weg: number[] = [], wirf = (x: { s: string; nr: number }) => { weg.push(x.nr); x.s = ''; };
  const naechste = (i: number, d = 1) => { let j = i + d; while (z[j] && !z[j].s) j += d; return z[j]; };

  // Steht die KI-Antwort in einem Codeblock, zählt nur, was darin steht
  const zaun = z.flatMap((x, i) => (/^```/.test(x.s) ? [i] : []));
  if (zaun.length > 1) z.forEach((x, i) => { const vor = zaun.filter((j) => j < i).length; if (x.s && !zaun.includes(i) && vor % 2 === 0) wirf(x); });
  for (const i of zaun) z[i].s = '';
  const voll = z.filter((x) => x.s), erste = voll[0], letzte = voll[voll.length - 1];
  if (erste && PLAUDER_VOR.test(erste.s) && /[:!.]$/.test(erste.s)) wirf(erste);
  if (letzte && letzte !== erste && PLAUDER_NACH.test(letzte.s)) wirf(letzte);

  z.forEach((x, i) => {
    if (!x.s) return;
    if (istBeiwerk(x.s) && !(/^\d+$/.test(x.s) && /:$/.test(z[i - 1]?.s ?? ''))) { wirf(x); return; }
    x.s = x.s.replace(/^\*(?![*\s])([^*]{2,24}:)\*/, '$1').replace(/^_([^_]{2,24}:)_/, '$1') // *Lösung:* kursiv
      .replace(/✅|✔\ufe0f/g, '✔').replace(/❌/g, '✗').replace(/^(?:\p{Emoji_Presentation}|\ufe0f)+\s*/u, '')
      .replace(/^✔\s*(?=(?:\*\*)?[^:]{3,24}:)/, '')
      // „___/5 P.“ und „(3 Punkte)“ am Zeilenende
      .replace(/\s*(?:\(\s*_*\s*\/?\s*\d+\s*(?:P\.?|Pkt\.?|Punkte?|points?|pts?\.?)\s*\)|_+\s*\/\s*_*\d+\s*(?:P\.?|Pkt\.?|Punkte?|points?|pts?\.?)?)\s*$/i, '');
    if (/^\|.*\|$/.test(x.s)) x.s = /^[|\s:-]+$/.test(x.s) ? '' : x.s.slice(1, -1).split('|').map((c) => c.trim()).join('\t');
  });

  z = zaehleDurch(gewohnheiten(uebungen(vereinheitliche(z), SCHLUESSEL)), SCHLUESSEL);
  // „Ordne zu: Fuchs - Bau, Vogel - Nest“: Paare in derselben Zeile wie die Anweisung
  z = z.flatMap((x) => {
    const m = /^((?:\(?\d{1,2}\s?[.)]\s+)?(?:ordne|verbinde|match|connect)\b[^:]*:)\s+(\S.*)$/i.exec(x.s), t = m?.[2].replace(/[.]$/, '').split(/\s*[,;]\s+/) ?? [];
    return m && t.length > 1 && t.every((s) => /^[^–—=→]{1,40}?\s*(?:\s[-–—]\s|=|→|->)\s*\S.{0,40}$/.test(s)) ? [{ ...x, s: m[1] }, ...t.map((s) => ({ s: s.replace(/\s+[-–—]\s+/, ' = '), nr: x.nr }))] : [x];
  });
  // Name und Datum neben dem Titel
  for (const x of z.filter((y) => y.s).slice(0, 4)) {
    const t = kopfzeile(x.s); if (t === null) continue;
    if (t && !z.some((y) => /^# /.test(y.s))) x.s = `# ${t}`; else wirf(x);
  }
  // Teil A, B, C eines Blattes
  z.forEach((x, i) => {
    const m = ABSCHNITT.exec(x.s), t = m ? null : TEIL.exec(x.s);
    if (x.abschnitt && !m && !t) return;
    if (t && (!TEIL_WORT.test(t[2]) || new RegExp(`^\\(?${String.fromCharCode(t[1].charCodeAt(0) + 1)}\\b`).test(naechste(i)?.s ?? ''))) return;
    if (m || t) { x.abschnitt = true; x.s = (m ?? t)![2]; }
  });
  setzePunkte(z);

  // Umgebrochene Zeilen aus einem PDF: Trennstrich weg, Satz wieder ganz
  // (eine Vokabelliste „to borrow – ausborgen, (sich) leihen“ ist kein umgebrochener Satz)
  const VOKABEL = /^[^–—?_]{1,40}\s[–—-]\s+\S[^?_]{0,70}$/, voll2 = z.filter((x) => x.s), liste = voll2.filter((x) => VOKABEL.test(x.s)).length >= Math.max(2, voll2.length * 0.6);
  // „although, however, because“ unter „… with the words from the box.“ ist der Wortkasten
  const kasten = (a: string, b: string) => { const w = b.split(/\s*[,;]\s*/); return /[.:!)]$/.test(a) && w.length > 2 && w.every((x) => x && x.length <= 25 && !/[.?!:_]/.test(x) && x.split(' ').length < 4); };
  for (let i = 0; i < z.length - 1; i++) {
    for (let j = i + 1; z[i].s.length >= 30 && z[j]?.s; ) {
      const a = z[i].s, b = z[j].s, klein = /^[a-zäöüß,;]/.test(b);
      if (z[j].abschnitt || kasten(a, b) || struktur(b) || (liste && VOKABEL.test(a) && VOKABEL.test(b)) || a.includes('\t') || /^#/.test(a) || LUECKE_STELLE.test(b.slice(0, 5)) || !(klein || (a.length >= 45 && !/[.!?:;)*}_\]]$/.test(a) && !/\s{3,}/.test(a + b)))) break;
      z[i].s = klein && /[a-zäöüß]-$/.test(a) && !/^(?:und|oder|bzw)\b/.test(b) ? a.slice(0, -1) + b : `${a} ${b}`;
      z.splice(j, 1);
    }
  }

  // Zwei Rechnungen nebeneinander: „a) 2 + 3 = ___    b) 4 + 5 = ___“
  z = z.flatMap((x) => {
    const t = x.s.split(/(?:\s{2,}|\t+)(?=\(?[a-h][.)]\s)/i);
    return t.length > 1 && t.slice(1).every((s) => BUCHSTABE.test(s)) && t.some((s) => LUECKE_STELLE.test(s) || /=\s*$/.test(s)) ? t.map((s) => ({ s, nr: x.nr })) : [x];
  });

  // „1. a) 2,5 · 2,5 = ____“, darunter „b) …“: Die Nummer steht in derselben Zeile wie a) und kommt in eine eigene
  z = z.flatMap((x, i) => {
    const m = x.s.length < 1000 ? /^(\(?\d{1,2}\s?[.)])\s*(\(?a\s?[.)]\s*\S.*)$/i.exec(x.s) : null, b = m ? naechste(i)?.s ?? '' : '', rechnet = (s: string) => LUECKE_STELLE.test(s) || /=\s*$/.test(s);
    return m && !/\s\(?b\s?[.)]\s/i.test(m[2]) && /^\(?b\s?[.)]\s/i.test(b) && rechnet(m[2]) && rechnet(b) ? [{ ...x, s: m[1] }, { ...x, s: m[2].replace(/^(\(?a\s?[.)])\s*/i, '$1 '), abschnitt: false }] : [x];
  });

  // Lösungsschlüssel am Schluss. „Lösung: b“ direkt unter einer Aufgabe ist keiner.
  let schluessel = new Map<string, string>(), schluesselAb = Infinity, geraten = false;
  for (let i = z.length - 1; i >= 0; i--) {
    const m = SCHLUESSEL.exec(z[i].s.replace(/\*\*/g, ''));
    if (!m) continue;
    const luft = !i || !z[i - 1].s || /^(?:[-_*=]\s*){3,}$/.test(z[i - 1].s), fuersBlatt = FUERS_BLATT.test(z[i].s.replace(/\*\*/g, ''));
    // Nummern, die es auf dem Blatt gibt, und Lücken der Aufgabe direkt darüber
    const nummern = [...new Set(z.slice(0, i).flatMap((x) => { const n = NUMMER.exec(x.s) ?? /^\(?(\d{1,2})[.)]/.exec(x.s) ?? AUFTRAG.exec(x.s.replace(/^[#*\s]+/, '')); return n ? [+n[1]] : []; }))].sort((x, y) => x - y);
    let lueckenDavor = 0; for (let j = i - 1; j >= 0 && z[j].s; j--) { lueckenDavor += z[j].s.match(new RegExp(LUECKE_STELLE.source, 'g'))?.length ?? 0; if (NUMMER.test(z[j].s)) break; }
    const rest = [m[1], ...z.slice(i + 1).map((x) => x.s)].filter(Boolean), nackt = rest.join(' ');
    const gibtAntwort = (b: string) => z.some((x) => x.s.length < 1000 && (/^(?:[-•*☐□○]|\[\s*\])\s/.test(x.s) || new RegExp(`(?:^|\\s)\\(?${b}\\s?[.)]\\s`, 'i').test(x.s)));
    let gelesen = liesSchluessel(rest, nummern, gibtAntwort);
    // „a) der b) die“ zu einer Übung mit a), b), c) und Lücken
    const teile = !gelesen.size && fuersBlatt ? zerlege(nackt, false).filter((x) => x[1]) : [];
    if (teile.length > 1 && z.slice(0, i).filter((x) => BUCHSTABE.test(x.s) && (LUECKE_STELLE.test(x.s) || /=\s*$/.test(x.s) || /\/\s*F\)?$/i.test(x.s))).length >= teile.length) { schluessel = new Map(teile); schluesselAb = z[i].nr; z = z.slice(0, i); break; }
    const passt = [...gelesen.keys()].every((k) => nummern.includes(parseInt(k, 10)));
    let ja = !rest.some((r) => /\?$/.test(r)) && (gelesen.size >= 2 ? (luft && (fuersBlatt || passt || !nummern.length)) || (passt && (fuersBlatt || lueckenDavor !== gelesen.size)) : gelesen.size === 1 && passt && fuersBlatt && nummern.length > 1 && /^\(?\d{1,2}\s?[a-h]?\s?[.):]|^\(?\d{1,2}\s?[a-hrfwt]$/i.test(rest[0]));
    // Lösungen ohne Nummern: der Reihe nach, wenn es genau so viele sind wie Aufgaben. Das bleibt eine Vermutung.
    if (!gelesen.size && fuersBlatt && nummern.length > 1 && !/^[([]?[a-h][.)]\s/i.test(nackt)) {
      const w = rest.length > 1 ? rest : nackt.split(/\s*[;|]\s*/).length === nummern.length ? nackt.split(/\s*[;|]\s*/) : nackt.split(/\s*,\s+/);
      if (w.length === nummern.length && lueckenDavor !== w.length) { gelesen = new Map(w.map((x, j) => [String(nummern[j]), x.trim()])); geraten = ja = true; }
      // Zu kurz: Die ersten bekommen ihre Lösung, der Rest bleibt offen. Sonst gälte „b, a“ als zwei richtige Antworten der letzten Frage.
      else if (luft && w.length > 1 && w.length < nummern.length && w.every((x) => /^[a-hrfwt]$/i.test(x.trim())) && !z.slice(0, i).some((x) => SCHLUESSEL.test(x.s.replace(/\*\*/g, '')))) { gelesen = new Map(w.map((x, j) => [String(nummern[j]), x.trim()])); geraten = ja = true; }
    }
    // „1 b 3 Italien“ in einer Zeile: 2 fehlt, und 3 könnte auch zur Lösung gehören
    if (ja && rest.length === 1 && /^\(?\d{1,2}\s+\S/.test(rest[0]) && nummern.some((n) => !gelesen.has(String(n)) && [...gelesen.keys()].some((k) => +k < n) && [...gelesen.keys()].some((k) => +k > n))) geraten = true;
    // „1a Do 1b Does 3 Antarctica“: Die 3 ohne Trennzeichen davor könnte auch zur Lösung von 1b gehören
    if (ja && [...gelesen.keys()].some((k) => /[a-h]$/.test(k)) && rest.some((r) => [...r.matchAll(/(\S*[^\s,;|:.)])\s+(?=(\d{1,2})\s+\p{L}{2})/gu)].some((m) => gelesen.has(m[2]) && !/^\(?\d{0,2}[a-h]$/i.test(m[1])))) geraten = true;
    if (ja) { schluessel = gelesen; schluesselAb = z[i].nr; z = z.slice(0, i); }
    break;
  }
  const schluesselZeilen = Number.isFinite(schluesselAb) ? roh.split(/\r\n?|\n/).flatMap((s, i) => (i + 1 >= schluesselAb && s.trim() && !weg.includes(i + 1) ? [i + 1] : [])) : [];
  if (ohneSchluessel) schluessel = new Map();

  // Titel: erste Zeile, wenn sie keine Aufgabe ist
  const k = z.findIndex((x) => x.s), kopf = z[k], danach = kopf && naechste(k);
  if (kopf && danach && kopf.s.length <= 90 && !new RegExp(KASTEN).test(kopf.s) && !ANWEISUNG.test(kopf.s) && !WF_FRAGE.test(kopf.s) && !/^(?:ordne|verbinde|match|connect|finde|find)\b/i.test(kopf.s) && !struktur(kopf.s.replace(/^(?:arbeitsblatt|(?:ü|ue)bungsblatt|worksheet|test|thema|topic|[^:]{0,14}-?test)\s*:\s*/i, '')) && !/[?.!:…]$|_{3,}|[{}]|\([^)]*\)$|\*$/.test(kopf.s)
    && !kopf.abschnitt && (!z[k + 1].s || z[k + 1].abschnitt || NUMMER.test(z[k + 1].s) || /^(?:aufgabe|task|exercise)\s*\d/i.test(z[k + 1].s) || (/[?？]$/.test(z[k + 1].s) && kopf.s.split(/\s+/).length < 8 && !/[,;]|^(?:aufgabe|frage|übung|uebung|nr|task|question|exercise|teil|part)\b/i.test(kopf.s))) && !(z[k + 1].s === '' && (BUCHSTABE.test(danach.s) || /^[-•*[☐]/.test(danach.s) || FELD.test(danach.s)))) {
    kopf.s = `# ${kopf.s.replace(/^(?:arbeitsblatt|(?:ü|ue)bungsblatt|worksheet)\s*:\s*/i, '').replace(/\s{2,}|\t/g, ', ')}`;
  }

  const aus: Stueck[] = [];
  const vorher = () => { for (let i = aus.length - 1; i >= 0; i--) if (aus[i].s) return aus[i]; }, nimmVorher = () => { while (aus.length && !aus[aus.length - 1].s) aus.pop(); return aus.pop(); };
  let falschZuerst = false;
  for (let i = 0; i < z.length; i++) {
    const { s, nr } = z[i];
    if (z[i].abschnitt) { aus.push({ s, nr, abschnitt: true }); continue; }
    // Schreibzeilen
    if (/^[_\s]{8,}$|^[.…\s]{8,}$/.test(s)) {
      let n = 1; while (/^[_\s]{8,}$|^[.…\s]{8,}$/.test(z[i + 1]?.s ?? '')) { n++; i++; }
      aus.push({ s: '', nr, schreib: n }); continue;
    }
    // Tabelle mit einer Spalte für richtig und einer für falsch
    const kreuz = kreuzKopf(s), erste = kreuz && z[i + 1]?.s ? kreuzZeile(z[i + 1].s, kreuz) : null;
    if (kreuz && erste) {
      if (/^(?:kreuze?\b|entscheide|tick|richtig oder falsch|wahr oder falsch|true or false|stimmt)/i.test(vorher()?.s ?? '')) weg.push(nimmVorher()!.nr); // die Anweisung steckt schon in der Aufgabenart
      const da = aus.length;
      for (let x: ReturnType<typeof kreuzZeile>; z[i + 1]?.s && !z[i + 1].abschnitt && (x = kreuzZeile(z[i + 1].s, kreuz)); i++) aus.push({ s: x.s, nr: z[i + 1].nr, frisch: { marke: x.nr, anweisung: '', wf: true, ...(aus.length === da ? { ab: nr } : {}) } });
      aus.push({ s: '', nr: z[i].nr }); continue;
    }
    // Kopf „richtig   falsch“ über Kästchen
    const kopfWf = WF_KOPF.exec(s.replace(/\t+/g, '  ').trim());
    if (kopfWf && kopfWf[1].toLowerCase() !== kopfWf[2].toLowerCase()) { falschZuerst = new RegExp(`^${FA}$`, 'i').test(kopfWf[1]); continue; }
    // Aussage mit zwei Kästchen dahinter
    const wf = new RegExp(`^(.*\\S)\\s*(${KASTEN})\\s*(?:${WR}\\b)?\\s*(${KASTEN})\\s*(?:${FA}\\b)?$`, 'i').exec(s) ?? /^(.*\S)\s+\(?(?:[RWrw]\s*\/\s*[Ff]|[Tt]\s*\/\s*[Ff]|T\s+(?:or|oder)\s+F|(?:richtig|wahr|true|Richtig|Wahr|True)\s*(?:\/|\s(?:oder|or)\s)\s*(?:falsch|false|Falsch|False))\)?$/.exec(s.replace(/\s*\[\s*(R|W|T)\s*\/\s*F\s*\]$/, ' $1/F'));
    if (wf && wf[1].length > 8) {
      const an = (x = '') => /[☑☒✓✔■xX]/.test(x), lage = an(wf[2]) === an(wf[3]) ? '' : an(wf[2]) !== falschZuerst ? ' (wahr)' : ' (falsch)';
      const u = BUCHSTABE.exec(wf[1]) ?? NUMMER.exec(wf[1]) ?? /^(?:aufgabe|frage|(?:ü|ue)bung|task|question|exercise)\s*(\d{1,2})\s*[.:)–-]?\s+(\S.*)$/i.exec(wf[1]);
      // „3. Richtig oder falsch?“ steht direkt darüber oder über der vorigen Aussage
      const vor = vorher(), oben = u && /[a-h]/i.test(u[1]) ? /^\(?(\d+)/.exec(vor?.frisch?.marke ?? vor?.s ?? '')?.[1] ?? '' : '';
      aus.push({ s: (u?.[2] ?? wf[1]).trim() + lage, nr, frisch: { marke: u ? oben + u[1].toLowerCase() : '', anweisung: '', wf: true } });
      continue;
    }
    // 1 umbrella      a) Regenschirm
    // (steht auch b) in der Zeile, sind es Antworten nebeneinander)
    const lies = (x?: { s: string }) => (/\s\(?a\s?[.)]\s.*\s\(?b\s?[.)]\s/i.test(x?.s ?? '') ? null : /^\(?(\d{1,2})[.)]?\s+(\S.*?)(?:\t+|\s{3,})\(?([a-h])[.)]\s*(\S.*)$/i.exec(x?.s ?? ''));
    if (lies(z[i]) && lies(z[i + 1])) {
      const lauf: RegExpExecArray[] = []; while (lies(z[i])) lauf.push(lies(z[i++])!);
      i--;
      const zu = lauf.map((m) => lauf.find((x) => x[3].toLowerCase() === schluessel.get(m[1])?.toLowerCase())), alles = zu.every(Boolean);
      if (alles) for (const m of lauf) schluessel.delete(m[1]);
      lauf.forEach((m, j) => aus.push({ s: `${m[2]}${alles ? ' = ' : '\t'}${(alles ? zu[j]! : m)[4]}`, nr: nr + j }));
      continue;
    }
    // Vokabeln und Jahreszahlen: „house – Haus“, „1492: Kolumbus“, in Gruppen zu höchstens sechs
    const paar = (x?: { s: string }) => (x && !/[?*{}]|_{2,}|\((?:richtig|wahr|falsch|true|false)\)|\s(?:richtig|wahr|falsch|true|false)\.?$/i.test(x.s) ? /^(?:\(?\d{1,2}\s?[.)]\s+)?([^\s\-–•*(\[#][^:]{0,40}?)\s+[–—-]\s+(\S.{0,70})$/.exec(x.s) ?? /^(\d{3,4}):\s+(\S.{0,90})$/.exec(x.s) : null);
    if (paar(z[i]) && paar(z[i + 1])) {
      const lauf: { m: RegExpExecArray; nr: number }[] = []; while (paar(z[i])) { lauf.push({ m: paar(z[i])!, nr: z[i].nr }); i++; }
      i--;
      const g = Math.ceil(lauf.length / 6);
      lauf.forEach(({ m, nr: n }, j) => { if (j && Math.floor((j * g) / lauf.length) !== Math.floor(((j - 1) * g) / lauf.length)) aus.push({ s: '', nr: n }); aus.push({ s: `${m[1].replace(/=/g, ':')} = ${m[2]}`, nr: n }); });
      continue;
    }
    // Wortkasten zwischen Anweisung und Lückentext
    const vor = vorher(), hinten = /^\(([^()]+)\)$/.exec(s)?.[1].split(/\s*[,;/–]\s*/) ?? [];
    if (vor && hinten.length > 1 && LUECKE_STELLE.test(vor.s)) { aus.push({ s: `Wörter: ${hinten.join('; ')}`, nr }); continue; } // (Magen, Darm) unter dem Text
    if (vor && !vor.tabelle && !LUECKE_STELLE.test(s) && !NUMMER.test(s) && !BUCHSTABE.test(s) && !FELD.test(s) && /w(?:ö|oe)rt|word|box|kasten|k(?:ä|ae)stchen|begriff|verb|setze|erg(?:ä|ae)nz|fill|complete/i.test(vor.s) && !LUECKE_STELLE.test(vor.s)) {
      const w = s.replace(/^[([]|[)\]]$/g, '').split(/\s{2,}|\t+|\s+[–•·|/-]\s+|\s*[,;]\s*/).filter(Boolean);
      if (w.length > 2 && w.every((x) => x.length <= 25 && !/[.?!:]/.test(x) && x.split(' ').length < 4) && z.slice(i + 1, i + 8).some((x) => LUECKE_STELLE.test(x.s))) { aus.push({ s: `Wörter: ${w.join('; ')}`, nr }); continue; }
    }
    // Teilaufgaben unter einer Anweisung. Die zweite Übung eines Blattes zählt weiter: „---“, „Write the plural.“, „3. child – ___“
    const nachStrich = () => { const da = aus.filter((x) => x.s).slice(-2); return da.length === 2 && da[0].s === '---' && da[1].s !== '---' && !NUMMER.test(da[1].s); };
    const art = BUCHSTABE.test(s) && /^\(?a/i.test(s) ? BUCHSTABE : NUMMER.test(s) && (/^\(?1\b/.test(s) || nachStrich()) ? NUMMER : null, start = art === NUMMER ? +NUMMER.exec(s)![1] : 1;
    if (art) {
      const lauf: { t: string; e: string; nr: number }[] = [];
      let j = i;
      for (; j < z.length; j++) {
        if (!z[j].s) { if (art.test(naechste(j)?.s ?? '')) continue; break; }
        const m = art.exec(z[j].s);
        if (m && m[1].toLowerCase() === (art === NUMMER ? String(lauf.length + start) : 'abcdefgh'[lauf.length])) lauf.push({ e: m[1].toLowerCase(), t: m[2], nr: z[j].nr }); else break;
      }
      const luecken = lauf.filter((x) => LUECKE_STELLE.test(x.t) || /=\s*$/.test(x.t)).length, markiert = lauf.some((x) => /\*|\((?:richtig|correct|wahr|falsch|true|false)\)|[{}✓✔]/i.test(x.t));
      const box = vor && /^Wörter: /.test(vor.s) ? vor : null, oben = box ? aus.filter((x) => x.s).at(-2) : vor;
      const text = oben ? oben.s.replace(/^\(?\d{1,2}\s?[.)]$/, '').replace(NUMMER, '$2').replace(/^(?:aufgabe|task|exercise|nr\.?)\s*\d+\s*[.:)]?\s*/i, '').replace(/\*\*/g, '').trim() : '', lueckig = !!oben && luecken * 2 >= lauf.length && !lauf.some((x) => /(?:^|\s)\(?a\s?[.)]\s*\S.*\s\(?b\s?[.)]\s*\S/i.test(x.t)) && !istWfKopf(text) && !/reihenfolge|\border\b|^(?:ordne|verbinde|match|connect)\b/i.test(text) && (MIT_LUECKEN.test(text) || (!!oben.abschnitt && /\p{L}{3}/u.test(text))), anweisung = (ANWEISUNG.test(text) || lueckig) && !/\?$/.test(text);
      if (lauf.length > 1 && !markiert && !FELD.test(z[j]?.s ?? '') && (luecken * 2 >= lauf.length || (art === BUCHSTABE && anweisung)) && (art === BUCHSTABE || anweisung)) {
        // „2. Berechne:“ oder „Aufgabe 2“ in der Zeile darüber
        const davor = aus.filter((x) => x.s).at(box ? -3 : -2), allein = /^(?:aufgabe|(?:ü|ue)bung|task|exercise|nr\.?)\s*(\d{1,2})\s*[.:)]?$/i.exec(davor?.s ?? '');
        const nummer = art === NUMMER ? '' : /^(?:\(?|(?:aufgabe|(?:ü|ue)bung|task|exercise|nr\.?)\s*)(\d{1,2})/i.exec(oben?.s ?? '')?.[1] ?? allein?.[1] ?? '';
        const dazu = oben && !oben.tabelle && !oben.frisch && !/^# /.test(oben.s) && !/[?]$|^Wörter: /.test(text) && text.length < 200;
        const ab = dazu ? Math.min(...[nimmVorher(), box && nimmVorher(), allein && nimmVorher()].flatMap((x) => (x ? [x.nr] : []))) : undefined;
        for (const x of lauf) {
          aus.push({ s: LUECKE_STELLE.test(x.t) ? x.t : `${x.t} ___`, nr: x.nr, frisch: { marke: nummer + x.e, anweisung: dazu ? text : '', wf: false, ab } });
          if (box) aus.push({ s: box.s, nr: box.nr });
        }
        i = j - 1; aus.push({ s: '', nr: z[i].nr }); continue;
      }
    }
    // Tabelle mitten im Text
    const zellen = (x = '') => x.includes('\t') && !/^(?:[-•·▪◦‣●○o]|\(?[a-zA-Z0-9]{1,3}[.)])\t/.test(x);
    if (zellen(s) && zellen(z[i + 1]?.s)) {
      const von = i; while (zellen(z[i + 1]?.s)) i++;
      aus.push({ s: z.slice(von, i + 1).map((x) => x.s).join('\n'), nr, tabelle: z.slice(von, i + 1).map((x) => x.s).join('\n') });
      continue;
    }
    aus.push({ s, nr });
  }
  return { stuecke: aus, schluessel, geraten, schluesselZeilen, weg, schluesselAb, lang };
}
