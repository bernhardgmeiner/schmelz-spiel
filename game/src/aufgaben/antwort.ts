// Vergleicht getippte Antworten: Was ist richtig, was nur vertippt, was falsch? Ohne Oberfläche, damit es sich einzeln prüfen lässt.

export function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[’‘`´]/g, "'").replace(/∣/g, '|').replace(/[¼½¾⅓⅔⅛]/g, (c) => c.normalize('NFKC')).replace(/\s*[⁄/]\s*/g, '/');
}
/** Satzzeichen und Anführungszeichen am Rand zählen nicht (Handytastaturen setzen Punkte selbst), außer sie sind die ganze Antwort. */
function ohneRand(s: string): string {
  const k = s.replace(/^[\s"„“”«»(]+/, '').replace(/[\s.,;:!?…"„“”«»)]+$/, '');
  return k || s;
}
const alsZahl = (s: string) => (/^[-−]?\d+([.,]\d+)?$/.test(s) ? +s.replace('−', '-').replace(',', '.') : NaN);

export type Treffer = 'richtig' | 'fast' | 'falsch';

/** loesung: eine oder mehrere gültige Lösungen, mit Schrägstrich getrennt. */
export function pruefeWort(eingabe: string, loesung: string): Treffer {
  const e = ohneRand(norm(eingabe)), gueltig = [...loesung.split('/'), loesung].map((x) => ohneRand(norm(x))).filter(Boolean);
  if (gueltig.some((x) => x === e || alsZahl(x) === alsZahl(e))) return 'richtig';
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
function lesarten(s: string, sprache: string): number[] | null {
  const z = s.replace(/[−–]/g, '-'), m = /[-+]?\s*\d[\d\s.,'’]*/.exec(z);
  if (!m || /(^|[^a-z²³])\d/i.test(z.slice(m.index + m[0].length))) return null;
  const k = m[0].replace(/[\s'’]/g, '').replace(/[.,]+$/, ''), w: number[] = [];
  // 1.344 und 1.344,5 sind deutsche Schreibweise mit Tausenderpunkt; „1.344“ kann auch 1,344 heißen: beides zählt
  if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(k)) w.push(+k.replace(/\./g, '').replace(',', '.'));
  if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(k) && (k.includes('.') || k.split(',').length > 2 || sprache.startsWith('en'))) w.push(+k.replace(/,/g, ''));
  if (/^[-+]?\d+([.,]\d+)?$/.test(k)) w.push(+k.replace(',', '.'));
  return w.length ? w : null;
}
/** richtig: „42“, „42±2“ oder „42+-2“ */
export function pruefeZahl(eingabe: string, richtig: string, sprache = ''): Zahlurteil {
  const [wertS, tolS] = richtig.replace('+-', '±').split('±'), soll = parseFloat(wertS.replace(/\s/g, '').replace('−', '-').replace(',', '.'));
  const tol = (tolS ? Math.abs(parseFloat(tolS.replace(',', '.'))) : 0) + 1e-9, w = lesarten(eingabe, sprache);
  if (!w) return 'keine';
  if (w.some((v) => Math.abs(v - soll) <= tol)) return 'richtig';
  if (soll && w.some((v) => [0.001, 0.01, 0.1, 10, 100, 1000].some((f) => Math.abs(v * f - soll) <= tol))) return 'komma';
  return w[0] < soll ? 'klein' : 'gross';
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
