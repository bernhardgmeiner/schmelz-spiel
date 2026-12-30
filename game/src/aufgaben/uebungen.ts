// Übungen, wie sie vor allem auf Sprachblättern stehen: eigener Schlüssel je Übung, zwei Listen zum Verbinden,
// „go / goes“ im Satz, durcheinandergeworfene Wörter, Antworten ohne Buchstaben. Jede wird in die übliche Form gebracht.
import type { Zeilen1 } from './gewohnheiten';
import { MONATSNAME } from './arbeitsblatt';

const LUECKE = /_{3,}|\.{5,}|…{2,}/, KURZ = 240;
const blank = (s: string) => s.replace(/\*\*/g, '').trim();
const NUMMER = /^\(?(\d{1,2})\s?[.)]\s+(\S.*)$/;
const KOPF = /^(?:#{1,4}\s*)?(?:exercise|ex\.?|(?:ü|ue)bung|aufgabe|task|teil|part)\s*(?:\d{1,2}|[A-H])\s*(?:[:.)–-]\s*|$)(.*)$/i;
/** „1. saw 2. bought“, „1b, 2a“: Nummern der Reihe nach ab 1, jede mit einer Lösung */
function eintraege(s: string): string[] | null {
  const m = [...s.matchAll(/(?:^|[\s,;])\(?(\d{1,2})\s?[.):]?\s*(?=[^\d\s.,):])/g)];
  if (!m.length || m[0].index !== 0 || !m.every((x, i) => +x[1] === i + 1)) return null;
  const w = m.map((x, i) => s.slice(x.index! + x[0].length, m[i + 1]?.index).replace(/[\s,;]+$/, '').trim());
  return w.every(Boolean) ? w : null;
}
interface Schluessel { i: number; ende: number; werte: string[] }

export function uebungen<T extends Zeilen1>(alt: T[], istSchluessel: RegExp): T[] {
  let z = alt.map((x) => ({ ...x }));
  const neu = (x: T, s: string, abschnitt = false): T => ({ ...x, s, abschnitt });
  const weiter = (i: number) => { let j = i; while (j < z.length && !z[j].s) j++; return j; };
  const lauf = (i: number, r: RegExp) => { const m: RegExpExecArray[] = []; for (let j = i; j < z.length; j++) { const t = z[j].s.length < KURZ ? r.exec(blank(z[j].s)) : null; if (!t) break; m.push(t); } return m; };
  const schluessel = (): Schluessel[] => z.flatMap((x, i) => {
    const m = x.s.length < 1000 ? istSchluessel.exec(blank(x.s)) : null; if (!m) return [];
    let ende = i + 1; while (ende < z.length && z[ende].s && !KOPF.test(blank(z[ende].s))) ende++;
    const werte = eintraege([m[1], ...z.slice(i + 1, ende).map((y) => blank(y.s))].filter(Boolean).join(' ')); return werte ? [{ i, ende, werte }] : [];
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
    if (w.length > 2 && w.length < 9 && w.every((s) => s.length < 40) && new Set(w).size === w.length) return [neu(x, `${n![1]}. ${blank(z[k].s).replace(/:$/, '')}`), ...w.map((s, j) => neu(x, `${'abcdefgh'[j]}) ${s}`))];
    return [x];
  });
  z.forEach((x, i) => { if (fremdes.test(x.s) && !NUMMER.test(blank(x.s)) && blank(z[weiter(i + 1)]?.s ?? '').startsWith('1. ') && fremdes.test(z[weiter(i + 1)].s)) x.s = ''; });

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
    const m = lauf(i, /^\(?(\d{1,2})\s?[.)]\s+(\S.*?)(?:\s{2,}|\t+)_*\s*\(?([A-Ma-m])\s?[.)]\s+(\S.*)$/); if (m.length < 2) continue;
    const k = schluessel().find((s) => s.i === weiter(i + m.length)), wo = k?.werte.map((w) => w.replace(/\W/g, '').toLowerCase()) ?? [];
    if (k && wo.length === m.length && new Set(wo).size === m.length && wo.every((w) => m.some((t) => t[3].toLowerCase() === w))) {
      const paar = m.map((t, j) => `${t[2]} = ${m.find((u) => u[3].toLowerCase() === wo[j])![4]}`);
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
  if (!geteilt) z.forEach((x, i) => { if (durch && x.s.length < 120) { const t = KOPF.exec(blank(x.s)); if (t && !LUECKE.test(t[1]) && !/[?=]/.test(t[1])) { x.s = t[1]; x.abschnitt = !!t[1]; return; } } const m = x.s.length < 120 ? KOPF.exec(blank(x.s)) : null; if (m?.[1] && !LUECKE.test(m[1]) && !/[?=]/.test(m[1]) && /^\(?\d{1,2}\s?[.)]\s/.test(blank(z[weiter(i + 1)]?.s ?? ''))) { x.s = m[1]; x.abschnitt = true; } });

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
