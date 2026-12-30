// Mehrere Übungen auf einem Blatt, jede mit eigener Zählung: Jede wird für sich gelesen, mit dem Schlüssel, der zu ihr gehört.
// Danach zählen die Aufgaben durch, und es gibt einen einzigen Schlüssel. Geht das nicht ohne Zweifel, bleibt das Blatt, wie es ist.
import { istWfKopf, TEIL_WORT } from './arbeitsblatt';
import type { Zeilen1 } from './gewohnheiten';

const blank = (s: string) => s.replace(/\*\*/g, '').trim();
const PUNKT = /^(?:_{2,}\s*)?\(?(\d{1,2})\s?[.)]\s+(\S.*)$/;
const NAME = /^(?:#{1,4}\s*)?(?:exercise|ex\.?|(?:ü|ue)bung|aufgabe|task|teil|part|section|abschnitt)\s*(\d{1,2}|[A-H])\s*(?:[:.)–-]+\s*|\s+|$)(.*)$/i, BUCHSTABE = /^(?:#{1,4}\s*)?([A-H])\s?[.):]\s+(\S.*)$/;
type Eintrag = [nr: number, wert: string];

/** „1. saw 2. bought“, „4b, 5a“: Nummern der Reihe nach, jede mit einer Lösung. Beginnt die Zählung neu, beginnt eine neue Gruppe. */
function gruppen(s: string): Eintrag[][] | null {
  const m = [...s.matchAll(/(?:^|[\s,;])\(?(\d{1,2})\s?[.):]?(?:-(?=[A-Za-z]))?\s*(?=[^\d\s.,):])/g)]; if (!m.length || m[0].index !== 0) return null;
  const gilt: RegExpMatchArray[] = [];
  for (const t of m) { const vor = gilt.length ? +gilt[gilt.length - 1][1] : null; if (vor === null || +t[1] === vor + 1 || (+t[1] === 1 && vor > 1)) gilt.push(t); }
  const aus: Eintrag[][] = [];
  gilt.forEach((t, i) => { if (!i || +t[1] === 1) aus.push([]); aus[aus.length - 1].push([+t[1], s.slice(t.index! + t[0].length, gilt[i + 1]?.index).replace(/[\s,;]+$/, '').trim()]); });
  return aus.every((g) => g.every(([, w]) => w)) ? aus : null;
}
interface Block { von: number; bis: number; teile: { name: string; werte: Eintrag[][]; liste?: string[] }[] }
interface Uebung { von: number; erste: number; bis: number; name: string; nummern: number[]; werte: Eintrag[] | null }

export function jedeUebungFuerSich<T extends Zeilen1>(z: T[], istSchluessel: RegExp, lies: (teil: T[]) => T[]): T[] | null {
  const s = z.map((x) => (x.s.length > 1000 ? '' : blank(x.s))), nach = (i: number) => { let j = i; while (j < z.length && !s[j]) j++; return j; };
  const eintrag = (t: string) => /^\(?\d{1,2}\s?[.):]?\s*\S/.test(t) && gruppen(t) !== null;
  const benannt = (t: string) => { const m = NAME.exec(t) ?? BUCHSTABE.exec(t); return m ? { name: m[1].toUpperCase(), rest: m[2] } : null; };

  // „C. gone“ unter „B. went“ ist eine Antwort, „B. Match.“ über „1. …“ eine Überschrift
  const antwort = (j: number) => { const m = /^\(?([A-Za-z])\s?[.)]\s/.exec(s[j]); if (!m) return /^[-•*☐☑☒□[]/.test(s[j]); if (m[1] !== m[1].toUpperCase()) return true; const v = s[j - 1] ?? '', c = m[1].charCodeAt(0); return c === 65 ? PUNKT.test(v) : new RegExp(`^\\(?${String.fromCharCode(c - 1)}\\s?[.)]\\s`).test(v); };
  // „Find the odd one out.“ nach einer Leerzeile: Hier beginnt etwas Neues, auch wenn die Nummern weiterlaufen
  const anweisung = (i: number) => !s[i - 1] && s[i].length < 120 && !/_{3,}/.test(s[i]) && (TEIL_WORT.test(s[i]) || istWfKopf(s[i]) || /\b(?:true|richtig|wahr)\b.*\b(?:false|falsch)\b/i.test(s[i]) || /passt nicht|gehört nicht|multiple choice/i.test(s[i]) || (s[i].length < 40 && !/[?!.,;:=\d]/.test(s[i])));
  // „Task 2: much, many“ im Schlüssel, ohne Nummern: der Reihe nach, wenn es genau so viele Aufgaben sind
  const reihum = (t: string, rest: string) => { const w = rest.replace(/\.$/, '').split(/\s*[,;]\s*/); return NAME.test(t) && w.length > 1 && w.every((x) => x && x.length <= 25 && !/[.?!:\d]/.test(x)) ? w : null; };
  // Schlüssel: „Key: 1b 2a“ oder „Key“ mit „Ex 1: …“ in den Zeilen darunter
  const bloecke: Block[] = [];
  for (let i = 0; i < z.length; i++) {
    const m = s[i] ? istSchluessel.exec(s[i]) : null; if (!m || PUNKT.test(s[i])) continue;
    const teile: { name: string; text: string[]; liste?: string[] }[] = []; let j = i + 1;
    const nimm = (t: string) => { const b = benannt(t); if (b && (eintrag(b.rest) || !b.rest)) teile.push({ name: b.name, text: b.rest ? [b.rest] : [] }); else if (b && reihum(t, b.rest)) teile.push({ name: b.name, text: [], liste: reihum(t, b.rest)! }); else if (eintrag(t)) (teile[teile.length - 1] ?? (teile.push({ name: '', text: [] }), teile[0])).text.push(t); else return false; return true; };
    if (m[1] && !nimm(m[1])) return null;
    for (; j < z.length; j++) {
      if (!s[j]) continue;
      const b = benannt(s[j]), folgt = s[nach(j + 1)] ?? '';
      // „Exercise 2“ nach einem fertigen Schlüssel ohne Namen ist die nächste Überschrift
      if (b && teile[0]?.name === '' || b && !b.rest && !eintrag(folgt)) break;
      // „1. She ___ home.“ nach einer Leerzeile gehört nicht mehr dazu
      if (!s[j - 1] && !b && teile.length && /_{3,}|\?$/.test(s[j])) break;
      if (!nimm(s[j])) break;
    }
    const fertig = teile.map((t) => ({ name: t.name, werte: t.liste ? [[]] : gruppen(t.text.join(' ')), liste: t.liste })); if (!fertig.length || fertig.some((t) => !t.werte)) return null;
    bloecke.push({ von: i, bis: j, teile: fertig as Block['teile'] }); i = j - 1;
  }
  if (!bloecke.length) return null;

  // Übungen: Aufgaben der Reihe nach. Fängt die Zählung neu an oder steht eine Überschrift dazwischen, beginnt die nächste.
  const imSchluessel = (i: number) => bloecke.some((b) => i >= b.von && i < b.bis), ue: Uebung[] = [];
  for (let i = 0; i < z.length; i++) {
    const t = !imSchluessel(i) && s[i] ? PUNKT.exec(s[i]) : null; if (!t) continue;
    const letzte = ue[ue.length - 1], n = +t[1], vorige = letzte ? letzte.nummern[letzte.nummern.length - 1] : 0;
    let kopf = i; // Der Absatz über der ersten Aufgabe gehört zu ihr
    const ende = letzte ? Math.max(letzte.bis, ...bloecke.filter((b) => b.von < i).map((b) => b.bis)) : 0;
    let j = i - 1; while (j >= ende && !s[j]) j--;
    for (; j >= ende && s[j] && !antwort(j); j--) kopf = j;
    for (let q = ende; q < kopf; q++) if (NAME.test(s[q])) { kopf = q; break; }
    const name = benannt(s[nach(Math.max(kopf, 0))] ?? ''), neu = !letzte || n === 1 || (kopf < i && !!name && n === vorige + 1) || (kopf < i && n === vorige + 1 && (bloecke.some((b) => b.von >= letzte.bis && b.von < i) || anweisung(kopf)));
    if (!neu) { if (n !== vorige + 1) return null; letzte.nummern.push(n); letzte.bis = i + 1; continue; }
    if (letzte && n !== 1 && n !== vorige + 1) return null;
    ue.push({ von: letzte ? kopf : 0, erste: i, bis: i + 1, name: name?.name ?? '', nummern: [n], werte: null });
  }
  if (!ue.length || (ue.length < 2 && !ue[0].name) || ue.length > 20) return null;

  // Welcher Schlüssel gehört wohin? Nur wenn alles aufgeht.
  let ab = 0;
  for (const b of bloecke) {
    let bis = ab; while (bis < ue.length && ue[bis].erste < b.von) bis++;
    const ziel = ue.slice(ab, bis); ab = bis; if (!ziel.length) return null;
    if (b.teile[0].name) {
      const namen = b.teile.map((t) => t.name); if (new Set(namen).size < namen.length || b.teile.some((t) => t.werte.length !== 1)) return null;
      const da = ziel.every((u) => u.name) && new Set(ziel.map((u) => u.name)).size === ziel.length;
      if (!da && namen.length !== ziel.length) return null;
      // „Ex 1“ im Schlüssel und „A)“ auf dem Blatt: der Reihe nach, wenn es gleich viele sind
      const passt = da && namen.every((n) => ziel.some((u) => u.name === n)); if (!passt && namen.length !== ziel.length) return null;
      const zu = b.teile.map((t, i) => (passt ? ziel.find((u) => u.name === t.name)! : ziel[i]));
      if (b.teile.some((t, i) => t.liste && t.liste.length !== zu[i].nummern.length)) return null;
      b.teile.forEach((t, i) => { zu[i].werte = t.liste ? t.liste.map((w, j) => [zu[i].nummern[j], w]) : t.werte[0]; });
    } else {
      const w = b.teile[0].werte;
      if (w.length === ziel.length) ziel.forEach((u, i) => { u.werte = w[i]; });
      else if (w.length === 1) { const alle = ziel.flatMap((u) => u.nummern); if (new Set(alle).size < alle.length) return null; ziel.forEach((u) => { u.werte = w[0].filter(([n]) => u.nummern.includes(n)); }); if (w[0].some(([n]) => !alle.includes(n))) return null; }
      else return null;
    }
  }
  if (ue.some((u) => u.werte?.some(([n]) => !u.nummern.includes(n))) || !ue.some((u) => u.werte?.length)) return null;

  // Jede Übung wie ein eigenes Blatt lesen, dann weiterzählen
  const aus: T[] = [], loesungen: T[] = []; let versatz = 0;
  const schluesselZeile = z[bloecke[bloecke.length - 1].von], leer = (x: T): T => ({ ...x, s: '' });
  for (const [k, u] of ue.entries()) {
    const teil: T[] = [];
    for (let i = u.von; i < (ue[k + 1]?.von ?? z.length); i++) {
      const x = { ...z[i] }; if (imSchluessel(i)) { teil.push(leer(x)); continue; }
      const t = i >= u.erste ? PUNKT.exec(s[i]) : null, b = i < u.erste && s[i] ? benannt(s[i]) : null;
      if (t) x.s = x.s.replace(/\d{1,2}/, String(+t[1] - u.nummern[0] + 1));
      else if (b) { x.s = b.rest; if (b.rest) x.abschnitt = true; }
      teil.push(x);
    }
    const nr = (n: number) => n - u.nummern[0] + 1;
    if (u.werte?.length) teil.push(leer(schluesselZeile), { ...schluesselZeile, s: 'Lösungen:' }, ...u.werte.map(([n, w]) => ({ ...schluesselZeile, s: `${nr(n)}. ${w}` })));
    const fertig = lies(teil), q = u.werte?.length ? fertig.map((x) => x.s === 'Lösungen:').lastIndexOf(true) : -1;
    const zaehle = (x: T): T => { const t = PUNKT.exec(blank(x.s)); return t ? { ...x, s: x.s.replace(/\d{1,2}/, String(+t[1] + versatz)) } : x; };
    if (k) aus.push({ ...leer(z[u.von]), s: '---' }); // Trennlinie: Was über der vorigen Übung stand, gilt hier nicht mehr
    aus.push(...(q < 0 ? fertig : fertig.slice(0, q)).map(zaehle)); if (q >= 0) loesungen.push(...fertig.slice(q + 1).filter((x) => x.s).map(zaehle));
    versatz += u.nummern.length;
  }
  if (versatz > 90) return null;
  return loesungen.length ? [...aus, leer(schluesselZeile), { ...schluesselZeile, s: 'Lösungen:' }, ...loesungen] : aus;
}
