// Übungen, wie sie vor allem auf Sprachblättern stehen: eigener Schlüssel je Übung, zwei Listen zum Verbinden,
// „go / goes“ im Satz, durcheinandergeworfene Wörter, Antworten ohne Buchstaben. Jede wird in die übliche Form gebracht.
import type { Zeilen1 } from './gewohnheiten';
import { jedeUebungFuerSich } from './gliedern';
import { schreibweisen } from './schreibweisen';
import { istWfKopf, KASTEN, MONATSNAME } from './arbeitsblatt';

const LUECKE = /_{3,}|\.{5,}|…{2,}/, KURZ = 240;
const blank = (s: string) => s.replace(/\*\*/g, '').trim();
const NUMMER = /^\(?(\d{1,2})\s?[.)]\s+(\S.*)$/;
const KOPF = /^(?:#{1,4}\s*)?(?:exercise|ex\.?|(?:ü|ue)bung|aufgabe|task|teil|part)\s*(?:\d{1,2}|[A-H])\s*(?:[:.)–-]\s*|$)(.*)$/i;
/** „Nr.“ in einer eigenen Spalte ohne Überschrift: „1⇥Wien liegt an der Donau.“ wird „1. Wien liegt an der Donau.“ Die Zeilen bleiben, wo sie sind. */
export function ohneNummernspalte(roh: string): string {
  const z = roh.split('\n');
  // „1 | airport | a | planes land here“: Nummer und Buchstabe haben in der Tabelle eine eigene Spalte
  const VIER = /^\s*(\d{1,2})\s?(?:[.)]\s*|(?=\t))\t?([^\t]*[^\t\s])\s*\t+\s*\(?([a-mA-M])\s?[.)]?\t\s*([^\t]*\S)\s*$/;
  for (let i = 0; i < z.length; i++) {
    const m: RegExpExecArray[] = [];
    for (let j = i; j < z.length && m.length < 13; j++) { const t = z[j].length < 1000 ? VIER.exec(z[j]) : null; if (!t || +t[1] !== m.length + 1 || m.some((x) => x[3].toLowerCase() === t[3].toLowerCase())) break; m.push(t); }
    if (m.length > 1) { m.forEach((t, j) => { z[i + j] = `${t[1]}. ${t[2]}\t${t[3].toLowerCase()}) ${t[4]}`; }); i += m.length - 1; }
  }
  for (let i = 0; i < z.length; i++) {
    const m: RegExpExecArray[] = [];
    for (let j = i; j < z.length && m.length < 100; j++) { const t = z[j].length < 1000 ? /^\s*(\d{1,2})\s?[.)]?\t([^\t]*\S)\s*$/.exec(z[j]) : null; if (!t || +t[1] !== m.length + 1) break; m.push(t); }
    if (m.length > 1 && !z[i - 1]?.includes('\t') && !z[i + m.length]?.includes('\t')) { m.forEach((t, j) => { z[i + j] = `${t[1]}. ${t[2].trim()}`; }); i += m.length - 1; }
  }
  return z.join('\n');
}

const VORNE = /^((?:#{1,4}\s*)?(?:(?:exercise|ex\.?|(?:ü|ue)bung|aufgabe|task|teil|part)\s*(?:\d{1,2}|[A-H])\s*[:.)–-]*\s+|[A-H]\s?[.)]\s+)?)(.*)$/i;
/** Anweisung über Aussagen, in welchen Worten auch immer: „Read the text and decide if the sentences are true or false.“, „R/F“, „Circle T or F.“ */
function istWf(s: string): boolean {
  if (s.length > 160 || LUECKE.test(s) || new RegExp(KASTEN).test(s)) return false;
  return istWfKopf(s) || /^[RWT]\s*\/\s*F[.:]?$/.test(s) || ((/\b(?:richtig|wahr|true|right)\b.{0,30}\b(?:falsch|unwahr|false|wrong)\b/i.test(s) || /\b[RWT]\b.{0,30}\bF\b/.test(s))
    && /(?:^|[.?!:,]\s+|\band\s+|\bund\s+)(?:kreuze?|entscheide?|schreibe?|notiere?|beurteile?|bestimme?|markiere?|lies|sind|stimm(?:t|en)|write|read|decide|tick|circle|say|mark|choose|put|label|are)\b/i.test(s));
}
/** „1. saw 2. bought“, „1b, 2a“: Nummern der Reihe nach ab 1, jede mit einer Lösung */
function eintraege(s: string): string[] | null {
  const m = [...s.matchAll(/(?:^|[\s,;])\(?(\d{1,2})\s?[.):]?\s*(?=[^\d\s.,):])/g)];
  if (!m.length || m[0].index !== 0 || !m.every((x, i) => +x[1] === i + 1)) return null;
  const w = m.map((x, i) => s.slice(x.index! + x[0].length, m[i + 1]?.index).replace(/[\s,;]+$/, '').trim());
  return w.every(Boolean) ? w : null;
}
interface Schluessel { i: number; ende: number; werte: string[] }

export function uebungen<T extends Zeilen1>(alt: T[], istSchluessel: RegExp): T[] {
  alt = schreibweisen(alt, istSchluessel);
  // „Answer key 1 table 2 Berlin“ ohne Doppelpunkt
  alt = alt.map((x) => (x.s.length < 1000 && /^(?:answer key|answers|solutions|key|l(?:ö|oe)sungen)\s+\(?1(?:\s?[.):]|[a-h]?\s|[a-h](?:[,;]|$))/i.test(x.s) ? { ...x, s: x.s.replace(/^(answer key|\S+)\s+/i, '$1: ') } : x));
  // „Ex 1: 1 in, 2 at“ und „Ex 2: 1 T, 2 F“ ganz unten, ohne „Key:“ darüber
  let von = alt.length; while (von && (!alt[von - 1].s || (KOPF.test(blank(alt[von - 1].s)) && /^\(?1(?:\s?[.):]|[a-h]\b|\s)\s*\S.*?[\s,;]\(?2(?:\s?[.):]|[a-h]\b|\s)/i.test(KOPF.exec(blank(alt[von - 1].s))![1])))) von--;
  while (von < alt.length && !alt[von].s) von++;
  if (alt.slice(von).filter((x) => x.s).length > 1 && !alt.some((x) => istSchluessel.test(blank(x.s)))) alt = [...alt.slice(0, von), { ...alt[von], s: '' }, { ...alt[von], s: 'Key:' }, ...alt.slice(von)];
  // „(1 in, 2 on, 3 at)“ in der letzten Zeile ist der Schlüssel, „Lösung: wrote, begin, taken“ unter drei Lücken gilt für alle drei
  const allein = !alt.some((x) => istSchluessel.test(blank(x.s))), punkte = alt.filter((x) => NUMMER.test(blank(x.s))), wo = alt.map((x) => !!x.s).lastIndexOf(true), ganz = wo > 0 ? /^\((.*)\)$/.exec(blank(alt[wo].s)) : null;
  if (allein && ganz && punkte.length > 1 && eintraege(ganz[1])?.length === punkte.length) alt = alt.map((x, i) => (i === wo ? { ...x, s: `Key: ${ganz[1]}` } : x));
  const reihum = wo > 0 ? /^(?:l(?:ö|oe)sung|answer|solution)\s*:\s*(\S.*)$/i.exec(blank(alt[wo].s)) : null;
  if (reihum && punkte.length > 1 && alt.filter((x) => istSchluessel.test(blank(x.s)) || /^(?:l(?:ö|oe)sung|answer|solution)\s*:/i.test(blank(x.s))).length === 1 && punkte.every((x) => (x.s.match(/_{3,}|\.{5,}|…{2,}/g) ?? []).length === 1) && !/\d/.test(reihum[1]) && reihum[1].split(/\s*[,;]\s*/).filter(Boolean).length === punkte.length) alt = alt.map((x, i) => (i === wo ? { ...x, s: `Lösungen: ${reihum[1]}` } : x));
  // „Exercise 3 (Listening)“
  alt = alt.map((x) => { const t = x.s.length < 80 ? /^((?:exercise|ex\.?|(?:ü|ue)bung|aufgabe|task|part)\s*(?:\d{1,2}|[A-H]))\s*[:.)–-]?\s*\((?!.*(?:richtig|falsch|true|false|\/))[^()]*\)$/i.exec(blank(x.s)) : null; return t ? { ...x, s: t[1] } : x; });
  // Eine einzige Aufgabe auf dem Blatt: „Key: b“, „Lösung: 1a“, „Key: 1. Good morning“
  const nr = alt.filter((x) => NUMMER.test(blank(x.s))), k = alt.map((x) => x.s.length < KURZ && istSchluessel.test(blank(x.s))).lastIndexOf(true);
  if (k > 0 && nr.filter((x) => alt.indexOf(x) < k).length === 1 && nr.length === 1 && !istWf(NUMMER.exec(blank(nr[0].s))![2]) && !alt.slice(k + 1).some((x) => x.s) && !alt.some((x) => KOPF.test(blank(x.s)))) {
    const n = NUMMER.exec(blank(nr[0].s))![1], m = istSchluessel.exec(blank(alt[k].s))![1], t = new RegExp(`^\\(?${n}(?:\\s?[.):]\\s*|\\s?(?=[a-h]\\)?$)|\\s+(?=\\p{L}))(\\S.*)$`, 'u').exec(m);
    if (t ? !/^\(?a\)?\s?[.)]?\s.*\s\(?b\s?[.)]?\s/i.test(t[1]) && !MONATSNAME.test(t[1]) && !/^(?:platz|klasse|stock|jahrhundert|weltkrieg|bezirk|jh)\b/i.test(t[1]) : /^\(?[a-h]\)?$/i.test(m)) alt = alt.map((x, i) => (i === k ? { ...x, s: `Lösung: ${t ? t[1] : m}` } : x));
    // „Welcher Fluss? Donau / Mur“: Die Auswahl steht hinter der Frage
    const wahl = /^(.*\?)\s+([^?_]{1,60}\s\/\s[^?_]{1,60})$/.exec(nr[0].s), o = wahl?.[2].split(/\s+\/\s+/) ?? [], r = o.findIndex((x) => x.toLowerCase() === (t?.[1] ?? m).toLowerCase());
    if (wahl && o.length < 7 && r >= 0) alt = alt.flatMap((x, i) => (x === nr[0] ? [{ ...x, s: wahl[1] }, ...o.map((y, j) => ({ ...x, s: `${'abcdefgh'[j]}) ${y}` }))] : [i === k ? { ...x, s: `Lösung: ${'abcdefgh'[r]}` } : x]));
  }
  const tief = verschachtelt(alt, istSchluessel), so = tief && jedeUebungFuerSich(tief, istSchluessel, (teil) => liesEine(teil, istSchluessel)); if (so) return so;
  return jedeUebungFuerSich(alt, istSchluessel, (teil) => liesEine(teil, istSchluessel)) ?? liesEine(alt, istSchluessel);
}
/** „1 Complete the sentences. a) … b) …“, „2 Match. 1 … 2 …“ mit „Key: 1 a) milk b) tea; 2 1c, 2a“: Aus den Nummern außen werden Übungen, aus a) b) c) innen Nummern. */
const AUFTRAG_VORNE = /^(?:complete|match|fill|choose|circle|tick|true|right|read|put|write|underline|find|answer|translate|correct|which word|ordne|verbinde|erg(?:ä|ae)nze|setze?|kreuze?|w(?:ä|ae)hle?|richtig|wahr|schreib|beantworte|(?:ü|ue)bersetze|bilde|unterstreiche|was passt|f(?:ü|ue)lle|trag)\b/i;
function verschachtelt<T extends Zeilen1>(alt: T[], istSchluessel: RegExp): T[] | null {
  const s = alt.map((x) => (x.s.length < 1000 ? blank(x.s) : '')), k = s.findIndex((x) => istSchluessel.test(x)); if (k < 0 || s.filter((x) => istSchluessel.test(x)).length > 1) return null;
  const AUSSEN = /^\(?(\d{1,2})\s?[.):]?\s+(\S.*)$/, oben: number[] = [];
  for (let i = 0; i < k; i++) { const m = AUSSEN.exec(s[i]); if (m && +m[1] === oben.length + 1 && AUFTRAG_VORNE.test(m[2]) && !LUECKE.test(m[2])) oben.push(i); }
  if (oben.length < 2 || s.slice(0, oben[0]).some((x) => AUSSEN.test(x))) return null;
  // Schlüssel zerlegen: „1“ zählt nur, wenn danach „a“ oder „1“ kommt
  const text = [istSchluessel.exec(s[k])![1], ...s.slice(k + 1)].filter(Boolean).join(' '), orte: { n: number; von: number; bis: number }[] = [];
  for (let n = 1, ab = 0; n <= oben.length; n++) { const m = new RegExp(`(?:^|[;,\\s])\\(?${n}\\s?[.):]?\\s+(?=\\(?(?:a\\s?[.):]|1\\s?[.):]?\\s?\\S))`).exec(text.slice(ab)); if (m) { orte.push({ n, von: ab + m.index, bis: ab + m.index + m[0].length }); ab += m.index + m[0].length; }
    else if (new RegExp(`(?:^|[;,\\s])\\(?${n}\\s?[.):]\\s*\\S`).test(text.slice(ab))) return null; } // „2. Rom“ hinter „1. a) … b) …“: Die Lösung gehört zu Nummer 2 und nicht mehr zu b)
  if (!orte.length || orte[0].von !== 0) return null;
  const aus = alt.slice(0, k).map((x) => ({ ...x })), zahl = (t: string) => t.toLowerCase().charCodeAt(0) - 96;
  for (const [j, i] of oben.entries()) {
    const m = AUSSEN.exec(s[i])!; aus[i].s = `Exercise ${j + 1}: ${m[2]}`;
    const bis = oben[j + 1] ?? k, o = orte.find((x) => x.n === j + 1), innen = o && /^\(?a\s?[.):]/.test(text.slice(o.bis)) ? /^\(?([a-m])\s?[.):]\s+(\S.*)$/ : /^\(?(\d{1,2})\s?[.):]?\s+(\S.*)$/; let n = 0;
    for (let q = i + 1; q < bis; q++) { const t = s[q].includes('\t') && /^\t|[☐☒☑]/.test(s[q]) ? null : innen.exec(s[q]); if (t && (/\d/.test(t[1]) ? +t[1] : zahl(t[1])) === n + 1) { n++; aus[q].s = `${n}. ${t[2].replace(/(\t+|\s{3,})\(?([a-m])\s?[.):]?\s+(?=\S)/, '$1$2) ')}`; } }
    if (o && !n) return null;
    // „3. Wie hoch ist …?“ nach a) und b) zählt außen weiter: Das Blatt ist gemischt, seine Nummern gelten, wie sie dastehen
    if (j === oben.length - 1) for (let q = i + 1; q < bis; q++) if (aus[q].s === alt[q].s && +(NUMMER.exec(s[q])?.[1] ?? 0) === oben.length + 1) return null;
  }
  const zeile = alt[k];
  return [...aus, { ...zeile, s: '' }, { ...zeile, s: 'Key:' }, ...orte.map((o, i) => { let t = text.slice(o.bis, orte[i + 1]?.von).replace(/[\s;,]+$/, ''); if (/^\(?a\s?[.):]/.test(t)) { let n = 0; t = t.replace(/(^|[\s,;])\(?([a-m])\s?[.):]\s*/g, (g, v, b) => (zahl(b) === n + 1 ? `${v}${++n}. ` : g)); } return { ...zeile, s: `Exercise ${o.n}: ${t}` }; })];
}
function liesEine<T extends Zeilen1>(alt: T[], istSchluessel: RegExp): T[] {
  // „Exercise 3“ allein über „Tick the correct picture.“ und „1. …“: Die Zeile dazwischen ist die Anweisung, keine Aufgabe
  alt = alt.map((x, i) => {
    const t = blank(x.s); if (!KOPF.test(t) || KOPF.exec(t)![1]) return x;
    const da = alt.slice(i + 1).filter((y) => y.s).slice(0, 2).map((y) => blank(y.s));
    return da.length > 1 && !/\?|_{3,}|\d\s*$/.test(da[0]) && da[0].length < 160 && !NUMMER.test(da[0]) && /^\(?1\s?[.)]\s/.test(da[1]) ? { ...x, s: '' } : x;
  });
  let z = alt.map((x) => ({ ...x }));
  const neu = (x: T, s: string, abschnitt = false): T => ({ ...x, s, abschnitt });
  const weiter = (i: number) => { let j = i; while (j < z.length && !z[j].s) j++; return j; };
  const lauf = (i: number, r: RegExp) => { const m: RegExpExecArray[] = []; for (let j = i; j < z.length; j++) { const t = z[j].s.length < KURZ ? r.exec(blank(z[j].s)) : null; if (!t) break; m.push(t); } return m; };
  const schluessel = (): Schluessel[] => z.flatMap((x, i) => {
    const m = x.s.length < 1000 ? istSchluessel.exec(blank(x.s)) : null; if (!m) return [];
    let ende = i + 1; while (ende < z.length && z[ende].s && !KOPF.test(blank(z[ende].s))) ende++;
    const werte = eintraege([m[1], ...z.slice(i + 1, ende).map((y) => blank(y.s))].filter(Boolean).join(' ')); return werte ? [{ i, ende, werte }] : [];
  });

  // Zwei Listen mit Leerzeilen zwischen den Einträgen: Die Leerzeilen kommen dahinter
  const dicht = (i: number, r: RegExp, erste: (t: string) => boolean): number => {
    const da: number[] = []; let j = i;
    for (; j < z.length; j++) { if (!z[j].s) continue; const t = z[j].s.length < KURZ ? r.exec(blank(z[j].s)) : null; if (!t || (da.length ? !folgtAuf(da.length, t[1]) : !erste(t[1]))) break; da.push(j); }
    if (da.length < 2) return 0;
    const ende = da[da.length - 1] + 1, teil = z.slice(i, ende); z.splice(i, ende - i, ...teil.filter((x) => x.s), ...teil.filter((x) => !x.s)); return da.length;
  };
  const folgtAuf = (n: number, t: string) => (/\d/.test(t) ? +t === n + 1 : t.toLowerCase().charCodeAt(0) === 97 + n), PAAR = /^\(?(\d{1,2})(?:\s?[.)])?\s+\S.*?(?:\s{2,}|\t+)_*\s*\(?(?:[A-M]\s?[.)]?|[a-m]\s?[.)])\s+\S/, BU = /^\(?([A-Ma-m])\s?[.)]\s+\S/;
  for (let i = 0; i < z.length; i++) {
    if (!z[i].s) continue; const s1 = blank(z[i].s);
    if (PAAR.test(s1)) { i += Math.max(0, dicht(i, PAAR, (t) => t === '1') - 1); continue; }
    if (!/^\(?1\s?[.)]\s/.test(s1)) continue;
    let j = i, n = 0; while (j < z.length && (!z[j].s || (z[j].s.length < KURZ && NUMMER.exec(blank(z[j].s))?.[1] === String(n + 1)))) { if (z[j].s) n++; j++; }
    const auswahl = j > i && !!z[j - 1].s && z.slice(i, j).some((x) => !x.s); // „… 2. Satz, Leerzeile, 3. Frage, a) b) c)“: Die Buchstaben gehören zur letzten Nummer
    if (n > 1 && !auswahl && j < z.length && /^\(?[Aa]\s?[.)]\s/.test(blank(z[j].s))) { let q = j, b = 0; while (q < z.length && (!z[q].s || (z[q].s.length < KURZ && folgtAuf(b, BU.exec(blank(z[q].s))?.[1] ?? '')))) { if (z[q].s) b++; q++; } if (b >= n) { dicht(i, NUMMER, (t) => t === '1'); dicht(weiter(i + n), BU, (t) => /a/i.test(t)); i = q - 1; } }
  }

  // „richtig (R) oder falsch (F)“: Die Buchstaben gehören zur Anweisung und sind keine Lösung
  const wfWort = /\b(richtig|wahr|stimmt|true|right|falsch|false|wrong)\s*\(\s*[rwtfx✓✔✗✘+–-]\s*\)/gi;
  z.forEach((x) => { if (x.s.length < 160 && (x.s.match(wfWort)?.length ?? 0) > 1) x.s = x.s.replace(wfWort, '$1'); });
  const wfUm = /\b[TRWF]\s*\(\s*(richtig|wahr|true|right|falsch|false|wrong)\s*\)/g;
  z.forEach((x) => { if (x.s.length < 160 && (x.s.match(wfUm)?.length ?? 0) > 1) x.s = x.s.replace(wfUm, '$1'); });
  // Dieselbe Anweisung in anderen Worten: „Read the text. Are the sentences true or false? (4 points)“
  z.forEach((x, i) => {
    const s = blank(x.s); if (!s || s.length > 160) return;
    const folgt = blank(z[weiter(i + 1)]?.s ?? ''), nr = /^\(?\d{1,2}\s?[.)]\s+(.*)$/.exec(s), m = VORNE.exec(nr ? nr[1] : s); if (!m || !folgt || (nr && !/^(?:_{2,}\s*)?\(?1\s?[.)]\s/.test(folgt))) return;
    const kern = m[2].replace(/\s*[([][\s_/]*\d{1,2}\s*(?:p|pts?|punkte?|points?)?\.?\s*[)\]]$/i, '').trim(); if (!istWf(kern) || (!nr && kern === m[2] && istWfKopf(kern) && !/\//.test(kern))) return;
    x.s = `${m[1]}${istWfKopf(kern) && !/\//.test(kern) ? kern : /\b(?:true|false|right|wrong|write|circle|tick|or)\b/i.test(kern) ? 'True or false?' : 'Richtig oder falsch?'}`;
  });
  // „She (...) home.“, „She [ ] home.“, „She .... home.“: auch das sind Lücken
  z.forEach((x) => {
    if (x.s.length > KURZ || !/^\(?\d{1,2}\s?[.)]?\s/.test(blank(x.s)) || LUECKE.test(x.s)) return;
    const r = /(\S\s+)(?:\(\s*(?:\.{3}|…)\s*\)|\[\s*(?:\.{3}|…)?\s*\]|\.{4}(?=\s+\S))(?=\s+\S|[.,;!?])/g, m = x.s.match(r); if (m?.length === 1 && !/^\(?\d{1,2}\s?[.)]?\s/.test(m[0]) && !/^\(?\d{1,2}\s?[.)]?\s+\[/.test(blank(x.s)) && (x.s.match(/\[\s*[xX]?\s*\]/g)?.length ?? 0) < 2) x.s = x.s.replace(r, '$1___');
  });
  // „Lösungen: 1b) Rom, 2a) Thames“: jede Lösung in ihre Zeile
  z = z.flatMap((x, i) => {
    let j = i; while (j > 0 && z[j].s && !istSchluessel.test(blank(z[j].s))) j--;
    const m = x.s.length < 2000 && z[j].s ? istSchluessel.exec(blank(z[j].s)) : null; if (!m) return [x];
    const s = j === i ? m[1] ?? '' : blank(x.s), t = [...s.matchAll(/(?:^|[\s,;])(\d{1,2})\s?[.):]?\s?\(?[a-h]\)\s+(?=\S)/g)];
    if (t.length < 2 || t[0].index !== 0 || !t.every((y, k) => !k || +y[1] === +t[k - 1][1] + 1)) return [x];
    return [...(j === i ? [neu(x, 'Lösungen:', x.abschnitt)] : []), ...t.map((y, k) => neu(x, s.slice(y.index!, t[k + 1]?.index).replace(/^[\s,;]+|[\s,;]+$/g, '')))];
  });
  // „Klimawandel: richtig oder falsch?“ über den Aussagen
  z.forEach((x, i) => { const m = x.s.length < 80 ? /^(?:[^\s:]+\s){0,3}[^\s:]+:\s*((?:richtig|wahr) oder falsch|true or false|right or wrong)\s*[?.!]?$/i.exec(blank(x.s)) : null; if (m && !/\d/.test(x.s) && !KOPF.test(blank(x.s)) && !NUMMER.test(blank(x.s)) && z[weiter(i + 1)]?.s) x.s = `${m[1]}?`; });
  // „London is in England. ___“ unter „True or false?“: Auf den Strich kommt nur T oder F
  const kasten = new RegExp(`\\s*(${KASTEN})\\s*`, 'g'), JA = /^(?:richtig|wahr|stimmt|true|right|ja|yes|[RWT])\.?$/i, NEIN = /^(?:falsch|stimmt nicht|unwahr|false|wrong|nein|no|F)\.?$/i;
  // Oder der Schlüssel besteht nur aus richtig und falsch, was immer darüber steht
  const nurWf = schluessel().some((k) => k.werte.length > 1 && k.werte.every((w) => JA.test(w) || NEIN.test(w)));
  // „a) … b) …“ unter „Richtig oder falsch?“ und „a) r b) f“ im Schlüssel: Zahlen statt Buchstaben
  if (z.some((x) => istWf(VORNE.exec(blank(x.s))?.[2] ?? '')) && !z.some((x) => NUMMER.test(blank(x.s)))) {
    const kz = z.findIndex((x) => x.s.length < KURZ && istSchluessel.test(blank(x.s))), text = kz < 0 ? '' : istSchluessel.exec(blank(z[kz].s))![1], e = [...text.matchAll(/(?:^|[\s,;])\(?([a-m])\s?[.):]?\s+([a-zäöü]+)(?=[\s,;]|$)/gi)];
    const bu = z.slice(0, Math.max(0, kz)).filter((x) => /^\(?[a-m]\)\s/.test(blank(x.s)));
    if (e.length > 1 && e.length === bu.length && e.every((t, i) => t[1].toLowerCase().charCodeAt(0) === 97 + i && (JA.test(t[2]) || NEIN.test(t[2])))) { bu.forEach((x, i) => { x.s = x.s.replace(/^\(?[a-m]\)/, `${i + 1}.`); }); z[kz].s = `Lösungen: ${e.map((t, i) => `${i + 1}. ${t[2]}`).join('  ')}`; }
  }
  // „2. false (Belfast)“: Die Verbesserung steht im Schlüssel dabei, gefragt ist nur richtig oder falsch
  const mitText = /^(richtig|wahr|true|right|falsch|false|wrong|[RTWF])\s*(?:\(.*\)|(?:[–:-]|→|=)\s*\S.*)$/i;
  if (z.some((x) => istWf(VORNE.exec(blank(x.s))?.[2] ?? ''))) for (const k of schluessel().reverse()) if (k.werte.some((w) => mitText.test(w)) && k.werte.every((w) => JA.test(w) || NEIN.test(w) || mitText.test(w))) { const x = z[k.i]; z.splice(k.i, k.ende - k.i, neu(x, 'Lösungen:'), ...k.werte.map((w, i) => neu(x, `${i + 1}. ${mitText.exec(w)?.[1] ?? w}`))); }
  // Eine Aufgabe mit a) b) c) mitten unter Aussagen ist eine Auswahl
  let wfAn = false;
  z = z.flatMap((x, i) => {
    const s = blank(x.s); if (!s) return [x]; if (istWf(VORNE.exec(s)?.[2] ?? '')) { wfAn = true; return [x]; }
    if (!wfAn || !NUMMER.test(s) || NUMMER.exec(s)![1] === '1' || !/^\(?a\s?[.)]\s/i.test(blank(z[i + 1]?.s ?? '')) || !/^\(?b\s?[.)]\s/i.test(blank(z[i + 2]?.s ?? ''))) return [x];
    wfAn = false; return [neu(x, '---'), x];
  });
  let unterWf = false;
  z.forEach((x) => {
    const s = blank(x.s); if (!s) return;
    const m = /^(?:_{2,}\s*)?(\(?(?:\d{1,2}|[a-h])\s?[.)]\s+\S.*?)\s*$/.exec(s.slice(0, KURZ)); if (!m || s.length > KURZ) { unterWf = istWf(VORNE.exec(s)?.[2] ?? s); return; }
    if (unterWf || (nurWf && /[.!]\s*(?:_{2,}|\s[TRW]\s+F)$/.test(m[1]))) { const kern = m[1].replace(/\s*(?:_{2,}|\.{5,}|…{2,}|\(\s*\)|\[\s*\]|☐|□|\(?\s*[TRW]\s*[/|]\s*F\s*\)?|\s[TRW]\s+F)\s*$/, ''); if (!LUECKE.test(kern) && !/\?$/.test(kern)) x.s = kern; }
  });
  // „• Wien liegt an der Donau.“ unter „Richtig oder falsch?“: Punkte vor Aussagen sind keine Antworten zur Auswahl
  z.forEach((x, i) => {
    if (!istWf(VORNE.exec(blank(x.s))?.[2] ?? '')) return;
    const ab = weiter(i + 1), m = lauf(ab, /^[-•*–]\s+(\S.*)$/);
    if (m.length > 1 && m.every((t) => t[1].length > 12 && /\s/.test(t[1]) && !/[?*]$/.test(t[1]) && !/^(?:richtig|falsch|true|false)\b/i.test(t[1]))) m.forEach((t, j) => { z[ab + j].s = t[1]; });
  });
  // „Die Donau mündet ins Schwarze Meer.  ☒ richtig ☐ falsch“: jede Zeile eine Aussage. Stehen andere Wörter da, ist es eine Auswahl.
  z = z.flatMap((x) => {
    if (x.s.length > 400 || /\t/.test(x.s) || new RegExp(`^(?:${KASTEN})`).test(x.s)) return [x];
    const orte = [...x.s.matchAll(kasten)]; if (orte.length < 2) return [x];
    const satz = x.s.slice(0, orte[0].index).trim(), wort = orte.map((m, i) => x.s.slice(m.index! + m[0].length, orte[i + 1]?.index).trim()); if (satz.length < 6 || wort.some((w) => !w || w.length > 60)) return [x];
    if (orte.length === 2 && JA.test(wort[0]) && NEIN.test(wort[1]) && !/\?$/.test(satz)) return [neu(x, ''), neu(x, `${satz} ${orte[0][1]} richtig ${orte[1][1]} falsch`), neu(x, '')];
    return [neu(x, ''), neu(x, satz), ...wort.map((w, i) => neu(x, `${orte[i][1]} ${w}`)), neu(x, '')];
  });
  // „☐ Krakau ☒ Warschau ☐ Danzig“ in einer Zeile
  z = z.flatMap((x) => { const t = x.s.length < KURZ && /^[☐☑☒□]/.test(x.s) ? x.s.split(/\s+(?=[☐☑☒□]\s*\S)/) : []; return t.length > 1 ? t.map((s) => neu(x, s)) : [x]; });
  // „Lösung: 1a“ oder „Lösung: 1. Budapest“ ganz am Ende gehört zu Aufgabe 1 und nicht zur letzten. „Richtig: 1b, 2a“ ist ein Schlüssel.
  let schluss = z.length - 1; while (schluss > 0 && !z[schluss].s) schluss--;
  const wort = /^(l(?:ö|oe)sung|antwort|answer|solution|key|richtig|correct)\s*:\s*(\S.*)$/i.exec(blank(z[schluss]?.s.slice(0, 1000) ?? '')), nummern = z.slice(0, schluss).flatMap((x) => { const t = NUMMER.exec(blank(x.s)); return t ? [+t[1]] : []; });
  if (wort && nummern.length > 1 && new Set(nummern).size === nummern.length && !z.slice(0, schluss).some((x) => /^(?:l(?:ö|oe)sung|antwort|answer|solution|key|richtig|correct)\s*:/i.test(blank(x.s)))) {
    const e = /^\(?(\d{1,2})(?:\s?[a-h]\)?\s*$|\s?[.)]\s+(\S.*)$)/i.exec(wort[2]), reihe = /^(?:\(?\d{1,2}\s?[.):]?\s?\(?[a-h]\)?[\s,;]*){2,}$/i.test(wort[2]);
    // „Lösung: 8. Mai“ und „Lösung: 3. Platz“ bei der letzten Aufgabe sind keine Nummern
    if (reihe || (e && nummern.includes(+e[1]) && !MONATSNAME.test(e[2] ?? '') && !/^(?:platz|klasse|stock|jahrhundert|weltkrieg|bezirk|jh)\b/i.test(e[2] ?? ''))) z[schluss].s = `Lösungen: ${wort[2]}`;
  }

  // „2b, 1a“ und „1ab, 2ac“: der Reihe nach und mit Beistrichen
  const letzte = istSchluessel.exec(blank(z[schluss]?.s.slice(0, 1000) ?? ''))?.[1] ?? '';
  if (/^(?:\d{1,2}[a-h]{1,4}[\s,;]*){2,}$/i.test(letzte)) {
    const e = [...letzte.matchAll(/(\d{1,2})([a-h]+)/gi)].map((t) => [+t[1], t[2].toLowerCase()] as const);
    if (new Set(e.map(([n]) => n)).size === e.length && e.every(([n, b]) => nummern.includes(n) && [...b].every((c, i) => !i || c > b[i - 1]))) z[schluss].s = `Lösungen: ${[...e].sort((a, b) => a[0] - b[0]).map(([n, b]) => (e.some((x) => x[1].length > 1) ? `${n}. ${[...b].join(', ')}` : `${n}${b}`)).join(e.some((x) => x[1].length > 1) ? '  ' : ', ')}`;
  }

  // „Find the odd one out.“ mit „1. apple – pear – carrot“: Auswahl und keine Paare
  const fremdes = /odd (?:one|word) out|passt nicht|geh(?:ö|oe)rt nicht|(?:doesn['’]t|does not|doesn) (?:belong|fit)/i;
  z = z.flatMap((x, i) => {
    let k = i; while (k > 0 && (NUMMER.test(blank(z[k].s)) || !z[k].s)) k--;
    const n = k < i && fremdes.test(z[k].s) && z[k].s.length < 160 && x.s.length < KURZ ? NUMMER.exec(blank(x.s)) : null, w = n ? n[2].replace(/\.$/, '').split(/\s+[–—-]\s+|\s*[/|,;]\s*|\t+|\s{3,}/).map((s) => s.trim()).filter(Boolean) : [];
    if (w.length > 2 && w.length < 9 && w.every((s) => s.length < 40) && new Set(w).size === w.length) return [neu(x, `${n![1]}. ${(KOPF.exec(blank(z[k].s))?.[1] || blank(z[k].s)).replace(/:$/, '')}`), ...w.map((s, j) => neu(x, `${'abcdefgh'[j]}) ${s}`))];
    return [x];
  });
  z.forEach((x, i) => { if (fremdes.test(x.s) && !NUMMER.test(blank(x.s)) && blank(z[weiter(i + 1)]?.s ?? '').startsWith('1. ') && fremdes.test(z[weiter(i + 1)].s)) x.s = KOPF.test(blank(x.s)) ? /^.*?\d{1,2}|^.*?\b[A-H]\b/.exec(blank(x.s))?.[0] ?? '' : ''; });

  // „1. Liegt Wien an der Donau? Ja / Nein“: Dahinter steht die Auswahl und nicht die Lösung. Ohne Schlüssel gilt das nur für Ja und Nein.
  const abSchluessel = z.map((x) => x.s.length < 1000 && istSchluessel.test(blank(x.s))).lastIndexOf(true), glatt = (s: string) => ` ${s.toLowerCase().replace(/[.):,;\s]+/g, ' ').trim()} `;
  const alleWerte = abSchluessel < 0 ? '' : glatt(z.slice(abSchluessel).map((x) => blank(x.s)).join(' ')), klein = (s: string) => s.toLowerCase().replace(/[.\s]+$/, '');
  z = z.flatMap((x) => {
    const m = x.s.length < KURZ ? /^(\(?(\d{1,2})\s?[.)]\s+[^?]*\?)\s+\(?([^?_()=]{1,120}?)\)?$/.exec(blank(x.s)) : null, o = m ? m[3].split(/\s*\/\s*/).map((s) => s.trim()) : [];
    if (!m || o.length < 2 || o.length > 6 || o.some((s) => !s || s.length > 40) || new Set(o.map(klein)).size < o.length) return [x];
    const jaNein = o.every((s) => /^(?:ja|nein|yes|no|vielleicht|maybe)$/i.test(s)), wert = o.some((s) => alleWerte.includes(` ${m[2]}${glatt(s)}`));
    return jaNein || wert ? [neu(x, m[1], x.abschnitt), ...o.map((s, i) => neu(x, `${'abcdef'[i]}) ${s}`))] : [x];
  });

  // „Articles: a, an or the?“ über „1. She is ___ teacher.“ ist eine Überschrift und keine Frage
  z.forEach((x, i) => { const s = blank(x.s), t = NUMMER.exec(blank(z[weiter(i + 1)]?.s ?? '')); if (s && s.length < 80 && /\?$/.test(s) && !NUMMER.test(s) && !/^[-•*]/.test(s) && t && +t[1] === 1 && (LUECKE.test(t[2]) || /\?$/.test(t[2]))) x.s = s.replace(/\s*\?$/, ''); });

  // Zwei Listen und „1B, 2A, 3C“ darunter: Der Schlüssel macht daraus Paare
  for (let i = 0; i < z.length; i++) {
    const nr = lauf(i, NUMMER); if (nr.length < 2) continue;
    const ab = weiter(i + nr.length), bu = lauf(ab, /^\(?([A-Ma-m])\s?[.)]\s+(\S.*)$/), folge = weiter(ab + bu.length), k = schluessel().find((s) => s.i === folge);
    if (k && bu.length === nr.length && k.werte.length === nr.length && nr.every((t, j) => +t[1] === j + 1 && !LUECKE.test(t[2]) && !/\s=\s/.test(t[2])) && bu.every((t, j) => t[1].toLowerCase().charCodeAt(0) === 97 + j)
      && k.werte.every((w) => /^\(?[a-m]\)?\.?$/i.test(w)) && new Set(k.werte.map((w) => w.replace(/\W/g, '').toLowerCase())).size === nr.length) {
      const wo = k.werte.map((w) => w.replace(/\W/g, '').toLowerCase().charCodeAt(0) - 97); if (wo.some((w) => w >= bu.length)) continue;
      nr.forEach((t, j) => { z[i + j].s = `${t[2]} = ${bu[wo[j]][2]}`; });
      z.splice(i + nr.length, k.ende - i - nr.length); i += nr.length - 1; continue;
    }
    i += nr.length - 1;
  }
  // Dasselbe nebeneinander: „1. dog    A. Katze“
  for (let i = 0; i < z.length; i++) {
    const m = lauf(i, /^\(?(\d{1,2})(?:\s?[.)])?\s+(\S.*?)(?:\s{2,}|\t+)_*\s*\(?([A-M]\s?[.)]?|[a-m]\s?[.)])\s+(\S.*)$/); if (m.length < 2) continue;
    const k = schluessel().find((s) => s.i === weiter(i + m.length)), wo = k?.werte.map((w) => w.replace(/\W/g, '').toLowerCase()) ?? [];
    if (k && wo.length === m.length && new Set(wo).size === m.length && wo.every((w) => m.some((t) => t[3].replace(/\W/g, '').toLowerCase() === w))) {
      const paar = m.map((t, j) => `${t[2]} = ${m.find((u) => u[3].replace(/\W/g, '').toLowerCase() === wo[j])![4]}`);
      paar.forEach((s, j) => { z[i + j].s = s; }); z.splice(i + m.length, k.ende - i - m.length);
    }
    i += m.length - 1;
  }

  // Jede Übung zählt neu von 1 und hat ihren Schlüssel gleich darunter: durchzählen, ein Schlüssel am Schluss
  const alle = schluessel();
  if (alle.length > 1) {
    const teile = alle.map((k, n) => ({ k, von: n ? alle[n - 1].ende : 0 })), punkte = teile.map(({ k, von }) => z.slice(von, k.i).flatMap((x, j) => { const t = NUMMER.exec(blank(x.s)); return t ? [{ i: von + j, n: +t[1], text: t[2] }] : []; }));
    const letzter = alle[alle.length - 1];
    if (punkte.every((p, n) => p.length >= alle[n].werte.length && p.every((x, j) => x.n === j + 1)) && !z.slice(letzter.ende).some((x) => NUMMER.test(blank(x.s))) && punkte.flat().length < 61) {
      const zahl: string[] = []; let versatz = 0; const weg = new Set<number>();
      punkte.forEach((p, n) => { p.forEach((x) => { z[x.i].s = `${x.n + versatz}. ${x.text}`; }); alle[n].werte.forEach((w, j) => zahl.push(`${j + 1 + versatz}. ${w}`)); for (let i = alle[n].i; i < alle[n].ende; i++) weg.add(i); versatz += p.length; });
      const x = z[letzter.i]; z = [...z.map((y, i) => (weg.has(i) ? neu(y, '') : y)), neu(x, ''), neu(x, 'Lösungen:'), ...zahl.map((s) => neu(x, s))];
    }
  }

  // „Exercise 1: Past simple“ vor „1. …“ ist eine Überschrift und keine Aufgabe. Zählt der Schlüssel selbst nach Übungen, bleibt sie stehen.
  const geteilt = z.some((x, i) => istSchluessel.test(blank(x.s)) && z.slice(i + 1).some((y) => KOPF.test(blank(y.s)))), durch = alle.length > 1 && z.some((x) => x.s === 'Lösungen:');
  if (!geteilt) z.forEach((x, i) => { if (durch && x.s.length < 120) { const t = KOPF.exec(blank(x.s)); if (t && !LUECKE.test(t[1]) && !/[?=]/.test(t[1])) { x.s = t[1]; x.abschnitt = !!t[1]; return; } } const m = x.s.length < 120 ? KOPF.exec(blank(x.s)) : null; if (m?.[1] && !LUECKE.test(m[1]) && !/[?=]/.test(m[1]) && /^(?:\(?\d{1,2}\s?[.)]?|(?:frage|question)\s*\d{1,2}\s?[.:)]?)\s/i.test(blank(z[weiter(i + 1)]?.s ?? ''))) { x.s = m[1]; x.abschnitt = true; } });

  const loesung = () => { const k = schluessel(); return k.length === 1 ? k[0] : null; };
  const aus: T[] = []; let auftrag = '', art = '', zeile: T | null = null;
  const zuletzt = loesung(), verbraucht = new Set<number>();
  for (let i = 0; i < z.length; i++) {
    const x = z[i], s = blank(x.s), n = NUMMER.exec(s);
    if (zuletzt && i >= zuletzt.i) { aus.push(x); continue; }
    if (s && !n) {
      const da = /\?$|^[-•*☐□[]|^\(?[a-h]\s?[.)]/i.test(s) ? null : s;
      if (da !== null) { auftrag = s; zeile = x; art = /\b(?:words?|sentences?|w(?:ö|oe)rter|s(?:ä|ae)tze?)\b/i.test(s) && /\border\b|unscramble|scrambled|reihenfolge|bilde|ordne/i.test(s) ? 'satz' : /\b(?:circle|underline|choose|tick|cross out|delete|kreise|unterstreiche|markiere|w(?:ä|ae)hle|streiche)\b/i.test(s) ? 'wahl' : ''; }
    }
    // „She go / goes to school.“: ein Wort gegen ein anderes
    const wahl = art === 'wahl' && n && s.length < KURZ && !LUECKE.test(s) ? /^((?:.*?[^\p{L}\p{N}'’-])?)([\p{L}'’-]+(?:\s?\/\s?[\p{L}'’-]+){1,3})(?![\p{L}'’-])(.*)$/u.exec(n[2]) : null;
    if (wahl && /\($/.test(wahl[1]) && /^\)/.test(wahl[3])) { wahl[1] = wahl[1].slice(0, -1); wahl[3] = wahl[3].slice(1); }
    if (wahl && !wahl[1].includes('/') && !wahl[3].includes('/') && (wahl[1].trim() || wahl[3].trim())) {
      const o = wahl[2].split(/\s?\/\s?/); if (new Set(o).size === o.length) { if (zeile) zeile.abschnitt = true; 
        // Dieselbe Nummer gab es weiter oben schon, und der Schlüssel meint die Aufgabe dort: Die Nummer fällt weg, sonst passt er zu keiner
        const doppelt = zuletzt && z.slice(0, i).some((y) => NUMMER.exec(blank(y.s))?.[1] === n![1]) && !o.includes(zuletzt.werte[+n![1] - 1] ?? '');
        aus.push(...(doppelt ? [neu(x, '')] : []), neu(x, `${doppelt ? '' : `${n![1]}. `}${wahl[1]}___${wahl[3]}`), ...o.map((w, j) => neu(x, `${'abcd'[j]}) ${w}`))); continue; }
    }
    // „always / breakfast / has / she“: Der Schlüssel sagt, wie der Satz geht
    const w = art === 'satz' && n && s.length < KURZ ? n[2].replace(/[.?!]$/, '').split(/\s*[/|]\s*/).filter(Boolean) : [];
    if (n && w.length > 2) {
      const satz = zuletzt?.werte[+n[1] - 1] ?? '', eben = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}'’ ]/gu, '').replace(/\s+/g, ' ').trim();
      let rest = eben(satz); const folge: string[] = [], frei = [...w];
      while (rest && frei.length) { const j = frei.map((y, q) => [eben(y), q] as const).filter(([y]) => y && (rest === y || rest.startsWith(`${y} `))).sort((a, b) => b[0].length - a[0].length)[0]; if (!j) break; folge.push(...frei.splice(j[1], 1)); rest = rest.slice(j[0].length).trim(); }
      const fertig = !rest && !frei.length && satz !== '';
      if (zeile) zeile.s = '';
      aus.push(neu(x, ''), neu(x, `Reihenfolge: ${auftrag.replace(/[.:]$/, '')}`), ...(fertig ? folge : w).map((y) => neu(x, `- ${y}`)), ...(fertig ? [] : [neu(x, 'Prüfen: die Reihenfolge der Wörter, sie steht nicht auf dem Blatt')]), neu(x, '')); if (fertig) verbraucht.add(+n[1]);
      continue;
    }
    aus.push(x);
  }
  z = aus;
  const k = verbraucht.size ? loesung() : null;
  if (k) { const uebrig = k.werte.flatMap((w, j) => (verbraucht.has(j + 1) ? [] : [`${j + 1}. ${w}`])), x = z[k.i]; z.splice(k.i, k.ende - k.i, ...(uebrig.length ? [neu(x, 'Lösungen:'), ...uebrig.map((s) => neu(x, s))] : [])); }

  // Frage, darunter kurze Zeilen ohne Zeichen davor: Antworten zum Ankreuzen, wenn es mehrmals so aussieht
  const bloecke: [number, number][] = [];
  z.forEach((x, i) => {
    if (x.s.length > KURZ || !/\?$/.test(blank(x.s))) return;
    let e = i + 1; while (e < z.length && z[e].s && e - i < 8) e++;
    const o = z.slice(i + 1, e).map((y) => blank(y.s));
    if (o.length > 1 && o.length < 7 && (e >= z.length || !z[e].s) && o.every((y) => y.length < 46 && !LUECKE.test(y) && !/[?:=]|\t|\.$|^[-•*☐□○[(#]|^\(?(?:\d{1,2}|[a-h])\s?[.)]|^[oO]\s|^(?:l(?:ö|oe)sung|antwort|answer|key|w(?:ö|oe)rter|words|hinweis|hint|tipp)\b/i.test(y))) bloecke.push([i + 1, e]);
  });
  if (bloecke.length > 1 && (bloecke.every(([a, e]) => e - a > 2) || bloecke.every(([a, e]) => z.slice(a, e).some((x) => /\s\*$/.test(x.s))))) for (const [a, e] of bloecke) for (let i = a; i < e; i++) z[i].s = `- ${z[i].s}`;
  return z;
}
