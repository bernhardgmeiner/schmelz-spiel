// Zahlen, wie Menschen sie schreiben: „1.000“, „1 000,5“, „1,000.5“, „−5“. „1.125“ kann 1125 oder 1,125 heißen,
// dann gibt es zwei Lesarten, die wahrscheinlichere zuerst. Gespeichert wird immer eine eindeutige Schreibweise.

/** wert zum Rechnen, text zum Speichern: Punkt als Dezimalzeichen, keine Tausenderzeichen, nie genau drei Stellen hinter „1.“ bis „999.“ */
export interface Lesart { wert: number; text: string }

function lesart(minus: boolean, ganz: string, bruch = ''): Lesart {
  const g = ganz.replace(/^0+(?=\d)/, '');
  // 1.125 sähe aus wie tausend und etwas: Eine Null am Ende macht es eindeutig, der Wert bleibt gleich
  const b = bruch.length === 3 && /^[1-9]\d{0,2}$/.test(g) ? `${bruch}0` : bruch, text = `${minus ? '-' : ''}${g}${b && `.${b}`}`;
  return { wert: +text, text };
}

/** Leer, wenn da keine Zahl steht. Zwei Einträge, wenn die Schreibweise mehrdeutig ist. */
export function lesarten(roh: string, sprache = ''): Lesart[] {
  let z = roh.trim().replace(/[−–‐‑]/g, '-');
  const minus = z[0] === '-'; z = z.replace(/^[-+]\s*/, '');
  if (/^\d{1,3}(?:[\s'’]\d{3})+(?:[.,]\d+)?$/.test(z)) { const [g, b] = z.replace(/[\s'’]/g, '').split(/[.,]/); return [lesart(minus, g, b)]; }
  if (/^\d+$/.test(z)) return [lesart(minus, z)];
  if (/^\d{1,3}(?:(?:\.\d{3})+,\d+|(?:\.\d{3}){2,})$/.test(z)) { const [g, b] = z.replace(/\./g, '').split(','); return [lesart(minus, g, b)]; }
  if (/^\d{1,3}(?:(?:,\d{3})+\.\d+|(?:,\d{3}){2,})$/.test(z)) { const [g, b] = z.replace(/,/g, '').split('.'); return [lesart(minus, g, b)]; }
  const m = /^(\d*)([.,])(\d+)$/.exec(z);
  if (!m) return [];
  const komma = lesart(minus, m[1] || '0', m[3]);
  if (!/^[1-9]\d{0,2}$/.test(m[1]) || m[3].length !== 3) return [komma];
  const tausend = lesart(minus, m[1] + m[3]);
  // Niemand schreibt 1.000 und meint eins. Bei 1,000 ist beides möglich, meistens ist es das englische Tausend.
  if (m[3] === '000') return m[2] === '.' ? [tausend] : [tausend, komma];
  return m[2] === (sprache.startsWith('en') ? ',' : '.') ? [tausend, komma] : [komma, tausend];
}

/** Eine Lösung mit erlaubter Abweichung: „42“, „1.000 ± 50“, „42+-2“ */
export interface Zahlloesung { werte: Lesart[]; ab: Lesart | null }
export function leseLoesung(richtig: string, sprache = ''): Zahlloesung | null {
  const t = richtig.replace(/\+\s?\/?\s?-/, '±').split('±'), werte = lesarten(t[0], sprache), ab = t.length > 1 ? lesarten(t[1], sprache)[0] : null;
  return !werte.length || t.length > 2 || ab === undefined || (ab && ab.wert < 0) ? null : { werte, ab };
}
/** So wird die Lösung gespeichert. welche: 0 für die wahrscheinliche Lesart, 1 für die andere */
export const alsLoesung = (z: Zahlloesung, welche = 0) => (z.werte[welche] ?? z.werte[0]).text + (z.ab ? `±${z.ab.text}` : '');

/** Zum Anzeigen: ohne Tausenderzeichen, mit Komma, auf Englisch mit Punkt */
export function zeigeZahl(x: Lesart, sprache = ''): string {
  const s = x.text.replace(/^(-?[1-9]\d{0,2}\.\d{3})0$/, '$1');
  return sprache.startsWith('en') ? s : s.replace('.', ',');
}
