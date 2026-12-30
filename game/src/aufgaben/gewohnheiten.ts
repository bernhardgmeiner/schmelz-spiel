// Schreibweisen, die auf Arbeitsblättern und in KI-Antworten oft vorkommen, in die übliche Form bringen.
// Jede Regel greift nur, wenn das Muster eindeutig ist. Im Zweifel bleibt der Text, wie er ist.

export interface Zeilen1 { s: string; nr: number; abschnitt?: boolean }
const LUECKE = /_{3,}|\.{5,}|…{2,}/g, luecken = (s: string) => s.match(LUECKE)?.length ?? 0;
/** Länger ist keine dieser Zeilen, und Suchmuster rechnen bei langen Zeilen ewig */
const KURZ = 240, kurz = (r: RegExp, s: string) => (s.length > KURZ ? null : r.exec(s));
const blank = (s: string) => s.replace(/\*\*/g, '').trim();

/** Gruppen aufeinanderfolgender Zeilen, die alle zum Muster passen */
function laeufe<T extends Zeilen1>(z: T[], r: RegExp): [number, RegExpExecArray[]][] {
  const aus: [number, RegExpExecArray[]][] = []; let ab = -1, m: RegExpExecArray[] = [];
  z.forEach((x, i) => { const t = kurz(r, x.s); if (t) { if (ab < 0) ab = i; m.push(t); } if ((!t || i === z.length - 1) && ab >= 0) { aus.push([ab, m]); ab = -1; m = []; } });
  return aus;
}
const vor = (z: Zeilen1[], i: number) => { let j = i - 1; while (j >= 0 && !z[j].s) j--; return j; };
const nach = (z: Zeilen1[], i: number) => { let j = i; while (j < z.length && !z[j].s) j++; return j; };

export function gewohnheiten<T extends Zeilen1>(z: T[]): T[] {
  // „1(b) 2(b)“ oder „1b, 2a, 3c“ allein in der letzten Zeile ist der Lösungsschlüssel
  let ende = z.length - 1; while (ende > 0 && !z[ende].s) ende--;
  if (ende > 1 && !z[ende - 1].s && z[ende].s.length < KURZ && /^(?:\(?\d{1,2}[.):]?\s?(?:\([a-h]\)|[a-h])[\s,;]*){2,}$/i.test(z[ende].s) && z.some((x) => /^\(?a\s?[.)]/i.test(x.s))) z[ende].s = `Lösungen: ${[...z[ende].s.matchAll(/(\d{1,2})[.):]?\s?\(?([a-h])/gi)].map((m) => `${m[1]}. ${m[2]}`).join(' ')}`;
  // „Lösung: Bruttoinlandsprodukt; steigende Preise“ unter Fragen ohne Nummer: Jeder Teil steht wörtlich in genau einer Reihe
  const am = /^(?:l(?:ö|oe)sung(?:en)?|answers?|answer key)\s*:\s*([^;]+(?:;[^;]+)+)$/i.exec(z[ende]?.s.length < 1000 ? blank(z[ende].s) : ''), KREUZ = /^(?:\[\s*\]|[☐□○•-])\s*(\S.*)$/;
  if (am) {
    const teile = am[1].split(/\s*;\s*/).filter(Boolean), g = laeufe(z, KREUZ).filter(([, m]) => m.length > 1), wo = teile.map((t) => g.findIndex(([, m]) => m.some((o) => o[1].toLowerCase().replace(/\.$/, '') === t.toLowerCase().replace(/\.$/, ''))));
    if (g.length > 1 && teile.length === g.length && wo.every((w, k) => w === k)) { g.forEach(([ab, m], k) => m.forEach((o, j) => { if (o[1].toLowerCase().replace(/\.$/, '') === teile[k].toLowerCase().replace(/\.$/, '')) z[ab + j].s = `[x] ${o[1]}`; })); z[ende].s = ''; }
  }
  // „O Das Herz ist ein Muskel.“: Der Buchstabe O als Kästchen
  for (const [ab, m] of laeufe(z, /^[Oo○]\s+(\S.*)$/)) if (m.length > 1) m.forEach((t, k) => { z[ab + k].s = `☐ ${t[1]}`; });
  // „- A) CO₂“ oder „**A)** CO₂“: Punkt und Buchstabe zusammen
  for (const [ab, m] of laeufe(z, /^(?:[-•*]\s+)?(?:\*\*)?\(?([A-Ha-h])\s?([).:])(?:\*\*)?\s+(\S.*)$/)) if (m.length > 1 && m.every((t, k) => t[1].toLowerCase().charCodeAt(0) === 97 + k)) m.forEach((t, k) => { if (!/^\(?[A-Ha-h]/.test(z[ab + k].s)) z[ab + k].s = `${t[1]}) ${t[3]}`; });

  // Frage, darunter „1. Schiller 2. Goethe“ und „Richtige Antwort: 2“: Die Nummern sind die Antworten
  for (const [ab, m] of laeufe(z, /^\(?(\d)\s?[.)]\s+(\S.*)$/)) {
    const v = vor(z, ab), n = nach(z, ab + m.length), l = /^(?:(?:richtige?|korrekte?|correct|right)\s+)?(?:antwort|l(?:ö|oe)sung|answer|solution)\s*:\s*\(?(\d)\b\)?[.)]?\s*(.*)$/i.exec(blank(z[n]?.s ?? ''));
    if (!l || m.length < 2 || m.length > 8 || v < 0 || !m.every((t, k) => +t[1] === k + 1 && !luecken(t[2]) && !/\?$/.test(blank(t[2]))) || !/[?:]$|_{3,}/.test(blank(z[v].s)) || +l[1] < 1 || +l[1] > m.length) continue;
    if (l[2] && blank(m[+l[1] - 1][2]).toLowerCase() !== l[2].toLowerCase()) continue;
    const doppelt = !l[2] && m.some((t, k) => blank(t[2]) === l[1] && k !== +l[1] - 1); // die Zahl steht auch als Antwort da
    m.forEach((t, k) => { z[ab + k].s = `${'abcdefgh'[k]}) ${t[2]}`; }); z[n].s = `Lösung: ${doppelt ? l[1] : 'abcdefgh'[+l[1] - 1]}`;
  }

  // „( 3 ) Programm testen“: Die Nummer in der Klammer ist schon die richtige Reihenfolge
  for (const [ab, m] of laeufe(z, /^[([]\s*(\d)\s*[)\]]\s+(\S.*)$/)) {
    const v = vor(z, ab), n = m.map((t) => +t[1]);
    if (m.length < 3 || v < 0 || !/ordne|reihenfolge|sortier|\border\b|sequence/i.test(z[v].s) || [...n].sort((a, b) => a - b).some((x, k) => x !== k + 1) || n.every((x, k) => x === k + 1)) continue;
    z[v].s = `Reihenfolge: ${blank(z[v].s).replace(/^reihenfolge\s*:\s*|:$/gi, '')}`; m.forEach((t) => { z[ab + +t[1] - 1].s = `- ${t[2]}`; });
  }

  // „1. Wer war …? Karl Renner“: Die Antwort steht gleich hinter der Frage. Nur, wenn es mehrmals so ist.
  const HINTER = /^(\(?\d{1,2}\s?[.)]\s+[^?]*\?)\s+([^?_]{1,60})$/, auftrag = /^(?:\(|begründe|erkläre|nenne|beschreibe|kreuze|schreib|notiere|gib|wähle|explain|give|write|tick|choose|circle|why|warum)/i;
  const hinter = z.flatMap((x, i) => { const t = kurz(HINTER, blank(x.s)), w = z[nach(z, i + 1)]?.s ?? ''; return t && !auftrag.test(t[2]) && !/^(?:[-•*☐□[]|\(?[a-hA-H]\s?[.)])|^l(?:ö|oe)sung|^antwort|^answer/i.test(w) && !/\s\(?[a-h]\)\s/i.test(` ${t[2]}`) ? [[i, t] as const] : []; });
  // Fragen mit Antworten zum Ankreuzen zählen nicht mit. Steht nur eine Antwort so da, muss sie eine Zahl sein.
  const offen = z.filter((x, i) => /^\(?\d{1,2}\s?[.)]\s.*\?/.test(blank(x.s)) && !/^(?:[-•*☐□[]|\(?[a-hA-H]\s?[.)])/.test(z[nach(z, i + 1)]?.s ?? '')).length;
  const hinterDa = new Map(hinter.length >= offen * 0.6 && (hinter.length > 1 || hinter.every(([, t]) => /^(?:(?:ca\.?|etwa|rund|about)\s+)?\d[\d.,]*\s?[%°€\p{L}]{0,12}$/u.test(t[2]))) ? hinter : []);

  // „7 · 8 = 56“ und „2,5 km = ___ m (2500)“: Rechnungen, bei denen das Ergebnis dabeisteht
  const RECHNUNG = /^((?:\(?(?:\d{1,2}|[a-h])\s?[.)]\s+)?[\d(][\d\s.,()⁄/:·*×x÷+−–^²³-]*[·*×x÷:+−–/-]\s*[\d(][\d\s.,()⁄/:·*×÷+−–^²³-]*)=\s*([-−]?\d[\d.,]*(?:\s*\/\s*\d+)?)$/;
  const rechnung = new Map(z.flatMap((x, i) => { const t = x.s.includes('=') ? kurz(RECHNUNG, x.s) : null, v = z[vor(z, i)]?.s ?? ''; return t && !/\?$|richtig|falsch|stimmt|kontrollier|fehler|right|wrong|correct|true/i.test(v) ? [[i, t] as const] : []; }));
  if ([...rechnung.keys()].some((i) => /^\(?[a-h]\s?[.)]/.test(z[i].s) && [z[i - 1], z[i + 1]].some((y) => y && !RECHNUNG.test(y.s.slice(0, KURZ)) && /^\(?[a-h]\s?[.)]/.test(y.s) && !luecken(y.s)))) rechnung.clear(); // Antworten zum Ankreuzen
  // Stehen a), b), c) davor, wird jede Rechnung eine eigene Aufgabe
  const reihe = new Set<number>();
  for (const [ab, m] of laeufe(z, /^\(?([a-h])\s?[.)]\s+(\S.*)$/)) if (rechnung.size > 1 && m.some((_, k) => rechnung.has(ab + k)) && m.every((t, k) => rechnung.has(ab + k) || luecken(t[2]) === 1 || /=\s*$/.test(t[2]))) m.forEach((_, k) => reihe.add(ab + k));
  const KLAMMER = /^(.*?(?:_{3,}|\.{5,}|…{2,})[^()]*?)\s*\((\d[\d.,/]*)\)$/;
  const klammer = z.flatMap((x, i) => { const t = x.s.endsWith(')') ? kurz(KLAMMER, x.s) : null; return t && luecken(x.s) === 1 ? [[i, t] as const] : []; }), werte = klammer.map(([, t]) => t[2]);
  const klammerDa = new Map(werte.length > 1 && new Set(werte).size > 1 && werte.some((w) => /\d{2}/.test(w)) ? klammer : []);

  return z.flatMap((x, i) => {
    const h = hinterDa.get(i), r = rechnung.size > 1 ? rechnung.get(i) : undefined, k = klammerDa.get(i);
    if (h) return [{ ...x, s: h[1] }, { ...x, s: `Lösung: ${h[2].replace(/^(?:ca\.?|etwa|rund|about)\s+(?=\d)/i, '')}`, abschnitt: false }, ...(/\p{L} \/ \p{L}/u.test(h[2]) ? [{ ...x, s: 'Prüfen: Hinter der Frage stehen mehrere Wörter, und alle gelten als richtig', abschnitt: false }] : [])];
    if (r || reihe.has(i)) {
      const ohne = (s: string) => (reihe.has(i) ? s.replace(/^\(?[a-h]\s?[.)]\s+/, '') : s).trim(), ende = reihe.has(i) ? [{ ...x, s: '', abschnitt: false }] : [];
      return r ? [{ ...x, s: `${ohne(r[1])} = ___` }, { ...x, s: `Lösung: ${r[2]}`, abschnitt: false }, ...ende] : [{ ...x, s: ohne(x.s).replace(/=\s*$/, '= ___') }, ...ende];
    }
    if (k) return [{ ...x, s: k[1] }, { ...x, s: `Lösung: ${k[2]}`, abschnitt: false }];
    // Unter einem Lückentext: „1 sank 2 hit 3 died“ sind die Lösungen, „sank – hit – died“ ist der Wortkasten
    if (x.s && i && !z[i - 1].s && x.s.length < 1000 && !luecken(x.s)) {
      let n = 0; for (let j = vor(z, i); j >= 0 && z[j].s; j--) n += luecken(z[j].s);
      if (n > 1) {
        const da = [...x.s.matchAll(/(?:^|[\s,;])\(?(\d{1,2})\s?[.):]?\s+(?=\S)/g)];
        if (da.length === n && da[0].index === 0 && da.every((t, j) => +t[1] === j + 1)) return [{ ...x, s: `Lösung: ${da.map((t, j) => x.s.slice(t.index! + t[0].length, da[j + 1]?.index).replace(/[\s,;]+$/, '').trim()).join('; ')}` }];
        const w = x.s.split(/\s+[–—•|/·-]\s+/); if (w.length >= n && w.length < n + 6 && !/^[^:]{3,20}:\s*\(?\d/.test(x.s) && w.every((y) => y.length < 26 && !/[.?!:=]$/.test(y))) return [{ ...x, s: `Wörter: ${w.join(', ')}` }];
      }
    }
    // „Wie viel Prozent …?“, darunter allein „ca. 71 %“
    const nur = x.s.length < 40 && i && !z[i + 1]?.s && /\?$/.test(blank(z[i - 1].s)) ? /^(?:(?:ca\.?|etwa|rund|about)\s+)?(\d[\d.,]*\s?[%°€\p{L}]{0,12})$/u.exec(blank(x.s)) : null;
    if (nur) return [{ ...x, s: `Lösung: ${nur[1]}` }];
    // „Wann begann der Krieg? 1914“ ohne Nummer davor
    const zahl = x.s.length < KURZ && !/^(?:[-•*☐□[]|\(?[a-hA-H]\s?[.)])|^l(?:ö|oe)sung|^antwort|^answer/i.test(z[nach(z, i + 1)]?.s ?? '') ? /^([^?_]{8,}\?)\s+(\d[\d.,]*\s?[%°€\p{L}]{0,12})$/u.exec(blank(x.s)) : null;
    if (zahl && !/^[-•*☐□[]/.test(x.s)) return [{ ...x, s: zahl[1] }, { ...x, s: `Lösung: ${zahl[2]}`, abschnitt: false }];
    // „Wandle um:“ nach einer fertigen Aufgabe mit Lücken beginnt etwas Neues
    if (i && !z[i - 1].s && /^[A-ZÄÖÜ][^?:]{3,60}[:!]$/.test(x.s) && luecken(z[vor(z, i)]?.s ?? '') && luecken(z[nach(z, i + 1)]?.s ?? '')) return [{ ...x, abschnitt: true }];
    return [x];
  });
}

/** „Ex 1: 1 in, 2 at / Ex 2: 1 F, 2 T“: Jede Übung zählt neu von 1. Durchnummeriert ist der Schlüssel eindeutig. */
export function zaehleDurch<T extends Zeilen1>(z: T[], istSchluessel: RegExp): T[] {
  const NAME = /^(?:#{1,4}\s*)?(?:exercise|ex\.?|(?:ü|ue)bung|aufgabe|task|teil|part|section|abschnitt|nr\.?)?\s*(\d{1,2}(?=\s\p{L})|\d{1,2}(?=\s*(?:[:.)–-]|\s{2,}|$))|[A-H](?=\s*(?:[:.)–-]|\s{2,}|$)))\s*[:.)–-]?\s*(.*)$/iu, wort = /^(?:#{1,4}\s*)?(?:exercise|ex|(?:ü|ue)bung|aufgabe|task|teil|part|section|abschnitt|[A-H]\b)/i;
  const k = z.map((x) => istSchluessel.test(blank(x.s))).lastIndexOf(true); if (k < 1) return z;
  // Heißen die Übungen im Schlüssel „Ex 1“, ist „a) much“ keine Überschrift
  const nurZahl = z.slice(k + 1).filter((x) => x.s).every((x) => /\d/.test(NAME.exec(blank(x.s))?.[1] ?? '') && wort.test(blank(x.s)));
  const kopf = z.flatMap((x, i) => { const t = i < k && wort.test(blank(x.s)) ? NAME.exec(blank(x.s)) : null; return t && !(nurZahl && !/\d/.test(t[1])) ? [{ i, name: t[1].toUpperCase() }] : []; });
  const zeilen = z.slice(k + 1).filter((x) => x.s), erste = istSchluessel.exec(blank(z[k].s))?.[1]; if (kopf.length < 2 || !zeilen.length || erste || new Set(kopf.map((x) => x.name)).size < kopf.length) return z;
  const keys = zeilen.map((x) => ({ x, t: wort.test(blank(x.s)) ? NAME.exec(blank(x.s)) : null })); if (!keys.every(({ t }) => t && kopf.some((h) => h.name === t[1].toUpperCase()))) return z;
  const ITEM = /^\(?(\d{1,2})(?:\s?[.)]\s+|\s+)(\S.*)$/, neu = new Map<T, string>(), auftraege: T[] = []; let versatz = 0;
  for (const [j, h] of kopf.entries()) {
    const teil = z.slice(h.i + 1, kopf[j + 1]?.i ?? k), punkte = teil.flatMap((x) => { const t = ITEM.exec(x.s); return t ? [{ x, t }] : []; }), folge = punkte.length > 0 && punkte.every(({ t }, n) => +t[1] === n + 1), key = keys.find(({ t }) => t![1].toUpperCase() === h.name);
    if (!folge) return z;
    punkte.forEach(({ x, t }) => neu.set(x, `${+t[1] + versatz}. ${t[2]}`));
    const uebrig = NAME.exec(blank(z[h.i].s))![2], darunter = z[nach(z, h.i + 1)]; neu.set(z[h.i], uebrig); if (!uebrig && darunter && !ITEM.test(darunter.s)) auftraege.push(darunter);
    if (key) {
      const s = key.t![2], da = [...s.matchAll(/(?:^|[\s,;])\(?(\d{1,2})\s?[.):]?\s*(?=[^\d\s.,)])/g)]; if (!da.length || !da.every((t, n) => +t[1] === n + 1) || da.length > punkte.length) return z;
      neu.set(key.x, da.map((t, n) => `${+t[1] + versatz}. ${s.slice(t.index! + t[0].length, da[n + 1]?.index).replace(/[\s,;]+$/, '').trim()}`).join('\n'));
    }
    versatz += punkte.length;
  }
  if (versatz > 60) return z;
  kopf.forEach((h) => { if (neu.get(z[h.i])) z[h.i].abschnitt = true; }); auftraege.forEach((x) => { x.abschnitt = true; });
  return z.flatMap((x) => (neu.has(x) ? neu.get(x)!.split('\n').map((s) => ({ ...x, s })) : [x]));
}
