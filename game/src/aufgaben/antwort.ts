// Vergleicht getippte Antworten: Was ist richtig, was nur vertippt, was falsch? Ohne Oberfläche, damit es sich einzeln prüfen lässt.

import { lesarten, leseLoesung } from './zahl';

/** Gleich aussehende Zeichen werden gleich: Umlaute aus PDF und vom Mac bestehen aus zwei Zeichen, dazu ﬁ, Gedankenstrich und tiefgestellte Ziffern. */
export function norm(s: string): string {
  // 10^4 und „10 hoch 4“ sind 10⁴
  return s.normalize('NFC').replace(/(?:\s*\^\s*|(\d)\s+hoch\s+)\(?([-−]?\d+)\)?/gi, (_, vor: string | undefined, x: string) => (vor ?? '') + [...x].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] ?? '⁻').join('')).replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '').replace(/[ﬀ-ﬆ₀-₉]|[a-zA-Z][²³¹⁰⁴-⁹]/g, (c) => c.normalize('NFKC')).replace(/[‐‑‒–−]/g, '-')
    .trim().toLowerCase().replace(/\s+/g, ' ').replace(/[’‘`´]/g, "'").replace(/∣/g, '|').replace(/[¼½¾⅓⅔⅛]/g, (c) => c.normalize('NFKC')).replace(/\s*[⁄/]\s*/g, '/');
}
/** Satzzeichen und Anführungszeichen am Rand zählen nicht (Handytastaturen setzen Punkte selbst), außer sie sind die ganze Antwort. */
function ohneRand(s: string): string {
  const k = s.replace(/^[\s"„“”«»(]+/, '').replace(/[\s.,;:!?…"„“”«»)]+$/, '');
  return k || s;
}
/** „1000 km“ und „1.000km“ sind dieselbe Angabe. */
function gleicheZahl(a: string, b: string, sprache: string): boolean {
  const [x, y] = [a, b].map((s) => /^([-+]?[\d.,'\s]*\d)(\D.*)?$/.exec(s));
  if (!x || !y || (x[2] ?? '').replace(/\s/g, '') !== (y[2] ?? '').replace(/\s/g, '')) return false;
  const w = lesarten(y[1], sprache).map((z) => z.wert);
  return lesarten(x[1], sprache).some((z) => w.includes(z.wert));
}

/** 15.05.1955 und 15.5.1955, 08:00 und 8:00 Uhr */
function gleichesDatum(a: string, b: string): boolean {
  const lies = (s: string) => { const d = /^(\d{1,2})\s?([./-])\s?(\d{1,2})\s?\2\s?(\d{4})$/.exec(s), u = /^(\d{1,2}):(\d\d)(?:\s?uhr)?$/.exec(s); return d ? [+d[1], +d[3], +d[4]].join('.') : u ? `${+u[1]}:${u[2]}` : ''; };
  return !!lies(a) && lies(a) === lies(b);
}

export type Treffer = 'richtig' | 'fast' | 'falsch';

const gueltige = (loesung: string) => [...loesung.split('/'), loesung].map((x) => ohneRand(norm(x))).filter(Boolean);
/** Aus einer Liste gewählt: Steht die Lösung wörtlich darin, zählt nur sie („1.500“ und „1,5“ sind dann zwei Antworten). */
export function pruefeWahl(wahl: string, loesung: string, liste: string[], sprache = ''): Treffer {
  const g = gueltige(loesung), da = (x: string) => g.includes(ohneRand(norm(x)));
  return (liste.some(da) ? da(wahl) : pruefeWort(wahl, loesung, sprache) === 'richtig') ? 'richtig' : 'falsch';
}

/** loesung: eine oder mehrere gültige Lösungen, mit Schrägstrich getrennt. */
export function pruefeWort(eingabe: string, loesung: string, sprache = ''): Treffer {
  const e = ohneRand(norm(eingabe)), gueltig = gueltige(loesung);
  if (gueltig.some((x) => x === e || gleicheZahl(x, e, sprache) || gleichesDatum(x, e))) return 'richtig';
  return gueltig.some((x) => vertippt(e, x)) ? 'fast' : 'falsch';
}

function vertippt(e: string, soll: string): boolean {
  const a = e.split(' '), b = soll.split(' ');
  if (a.length !== b.length) return a.join('') === b.join('') && b.join('').length > 5; // nur ein Leerzeichen zu viel oder zu wenig
  const anders = b.map((w, i) => [a[i], w]).filter(([x, y]) => x !== y);
  return anders.length === 1 && wortVertippt(anders[0][0], anders[0][1]);
}

const grund = (s: string) => s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const VOKAL = /[aeiouyäöü]/;
/** Ein Tippfehler, keine andere Wortform: „facse“ für „faces“ ja, „face“ für „faces“ oder „wrote“ für „write“ nein.
 *  Deshalb zählen Abweichungen in den letzten beiden Buchstaben und getauschte Vokale als falsch. */
function wortVertippt(e: string, soll: string): boolean {
  if (/\d/.test(e + soll) || !e) return false;
  if (grund(e) === grund(soll)) return true;
  if (soll.length < 5 || e[0] !== soll[0]) return false;
  let p = 0; while (p < Math.min(e.length, soll.length) && e[p] === soll[p]) p++;
  if (e.length === soll.length) {
    if (e[p] === soll[p + 1] && e[p + 1] === soll[p] && e.slice(p + 2) === soll.slice(p + 2)) return true;
    return e.slice(p + 1) === soll.slice(p + 1) && p < soll.length - 2 && !(VOKAL.test(e[p]) && VOKAL.test(soll[p]));
  }
  const [kurz, lang] = e.length < soll.length ? [e, soll] : [soll, e];
  return lang.length === kurz.length + 1 && lang.slice(p + 1) === kurz.slice(p) && p < lang.length - 2;
}

export type Zahlurteil = 'richtig' | 'keine' | 'komma' | 'klein' | 'gross';
/** Liest „1.344 €“, „€ 1344“, „-5,5 °C“, „1 000 m2“. Null, wenn nicht genau eine Zahl dasteht. */
function eingaben(s: string, sprache: string): number[] | null {
  const z = s.replace(/[−–‐‑]/g, '-').replace(/^([^\d.,]*[\s+-])?([.,])(?=\d)/, (_, vor = '', k) => `${vor}0${k}`), m = /[-+]?\s*\d[\d\s.,'’]*/.exec(z);
  if (!m || /(^|[^a-z²³])\d/i.test(z.slice(m.index + m[0].length))) return null;
  const k = m[0].replace(/[\s'’]/g, '').replace(/[.,]+$/, ''), w = lesarten(k, sprache).map((x) => x.wert);
  // 1.344 und 1.344,5 sind deutsche Schreibweise mit Tausenderpunkt; „1.344“ kann auch 1,344 heißen: beides zählt
  // „1,344“ heißt nur auf Englisch auch 1344
  if (w.length > 1 && k.includes(',') && !k.endsWith('000') && !sprache.startsWith('en')) w.length = 1;
  return w.length ? w : null;
}
/** richtig: „42“, „42±2“ oder „42+-2“ */
export function pruefeZahl(eingabe: string, richtig: string, sprache = ''): Zahlurteil {
  const l = leseLoesung(richtig, sprache), alle = l?.werte.map((x) => x.wert) ?? [parseFloat(richtig)], tol = (l?.ab?.wert ?? 0) + 1e-9, w = eingaben(eingabe, sprache);
  if (!w) return 'keine';
  // Ältere Quests speichern „1.125“ so, wie es getippt wurde: Dann gelten beide Lesarten
  if (alle.some((soll) => w.some((v) => Math.abs(v - soll) <= tol))) return 'richtig';
  if (alle.some((soll) => soll && w.some((v) => [0.001, 0.01, 0.1, 10, 100, 1000].some((f) => Math.abs(v * f - soll) <= tol)))) return 'komma';
  return w[0] < alle[0] ? 'klein' : 'gross';
}

const HALB: Record<string, string> = { e: 'Es', a: 'As', b: 'B', h: 'B' };
/** Notennamen zu „C4,G4“ (nacheinander) oder „A3+C4+E4“ (gleichzeitig), auf Deutsch mit H und Fis, auf Englisch mit B und F♯. */
export function notenNamen(folge: string, deutsch: boolean): { zugleich: boolean; text: string } {
  const noten = folge.split(/[,+]/).map((n) => /^([A-Ha-h])([#b]?)(\d)$/.exec(n.trim())).filter((m) => m !== null);
  const oktaven = new Set(noten.map((m) => m[3])).size > 1;
  const name = ([, n, vz, o]: string[]) => {
    const g = n.toUpperCase();
    const s = deutsch ? (vz === 'b' ? HALB[n.toLowerCase()] ?? `${g}es` : `${g === 'B' ? 'H' : g}${vz ? 'is' : ''}`) : `${g === 'H' ? 'B' : g}${vz === '#' ? '♯' : vz ? '♭' : ''}`;
    return oktaven ? `${s}${o}` : s;
  };
  const zugleich = !folge.includes(',');
  return { zugleich, text: noten.map((m) => name([...m])).join(zugleich ? ' + ' : ', ') };
}
