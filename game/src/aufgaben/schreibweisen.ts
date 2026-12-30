// Schreibweisen, die dasselbe meinen: „T / F  1. Satz“, „1 = who; 2 = which“, „F: … A: …“, „Key: A 1. … B 1. …“.
// Jede wird in die Form gebracht, die der Rest des Lesers kennt. Sonst bleibt die Zeile, wie sie ist.
import type { Zeilen1 } from './gewohnheiten';

const KURZ = 240;
const blank = (s: string) => s.replace(/\*\*/g, '').trim();

/** „1.⇥Hauptstadt der Schweiz?⇥a) Zürich⇥b) Bern“ aus Word: Die Antworten stehen nebeneinander, das ist keine Tabelle. */
export function ohneAntwortTabs(roh: string): string {
  if (!/\t\(?a\s?[.)]/i.test(roh)) return roh;
  return roh.split('\n').map((x) => (x.length < 1000 && /^\s*\(?\d{1,2}\s?[.)]\s.*\t\(?a\s?[.)]\s.*\t\(?b\s?[.)]\s/i.test(x) ? x.trim().replace(/^(\(?\d{1,2}\s?[.)])\t+/, '$1 ').replace(/\t+(?=\(?[a-h]\s?[.)]\s)/gi, '   ') : x)).join('\n');
}

/** „go⇥______⇥gone“: Aus jeder Zeile einer Tabelle mit Lücken wird ein Lückensatz. Die Zeilen bleiben, wo sie sind. */
export function lueckenTabelle(roh: string): string {
  const z = roh.split('\n'), zellen = (x: string) => (x.length < 400 && x.includes('\t') && !/[☐☑☒□]/.test(x) ? x.split('\t').map((c) => c.trim()) : null);
  for (let i = 0; i < z.length; i++) {
    let j = i; while (j < z.length && zellen(z[j])) j++;
    if (j - i < 2) { i = Math.max(i, j); continue; }
    const r = z.slice(i, j).map((x) => zellen(x)!), breit = r[0].length, luecke = (c: string) => /^(?:_{2,}|\.{3,}|…+)$/.test(c), mit = r.filter((x) => x.some(luecke));
    if (breit > 1 && r.every((x) => x.length === breit && x.every(Boolean)) && mit.length > 1 && mit.length >= r.length - 1 && mit.every((x) => !x.every(luecke)) && !r.some((x) => /^\(?\d{1,2}\s?[.)]?$/.test(x[0]))) {
      let n = 0; r.forEach((x, k) => { z[i + k] = x.some(luecke) ? `${++n}. ${x.map((c) => (luecke(c) ? '______' : c)).join(' – ')}` : `Ergänze: ${x.join(' – ')}`; });
    }
    i = j;
  }
  return z.join('\n');
}

const JN = /\b(?:yes or no|ja oder nein|yes\s*\/\s*no|ja\s*\/\s*nein|[JY]\s*\((?:ja|yes)\)\s*(?:oder|or|\/|,)\s*N\s*\((?:nein|no)\))/i;

export function schreibweisen<T extends Zeilen1>(alt: T[], istSchluessel: RegExp): T[] {
  let z = alt;
  const s = () => z.map((x) => (x.s.length < 1000 ? blank(x.s) : '')), dazu = (x: T, t: string): T => ({ ...x, s: t });
  // „T / F  1. Vienna is …“ und „( T ) 1. Vienna is …“
  const VOR = /^(\(?\s*[TRW]\s*\/\s*F\s*\)?|[([]\s*[TRWF]\s*[)\]])\s+(\(?\d{1,2}\s?[.)]\s+\S.*)$/;
  if (s().filter((x) => VOR.test(x)).length > 1) z = z.map((x) => { const m = x.s.length < KURZ ? VOR.exec(blank(x.s)) : null; if (!m) return x; const b = m[1].replace(/[^TRWF]/g, ''); return dazu(x, `${m[2]}${b.length > 1 ? ' T/F' : b === 'F' ? ' (falsch)' : ' (wahr)'}`); });

  // „F: Wie heißt …?“ und darunter „A: Mont Blanc“
  { const t = s(), f = t.flatMap((x, i) => (/^F\s?:\s*\S.*\?$/.test(x) && /^A\s?:\s*\S/.test(t[i + 1] ?? '') ? [i] : [])); if (f.length) z = z.map((x, i) => (f.includes(i) ? dazu(x, x.s.replace(/F\s?:\s*/, 'Frage: ')) : f.includes(i - 1) ? dazu(x, x.s.replace(/A\s?:\s*/, 'Lösung: ')) : x)); }

  // „3. Richtig oder falsch?      /4 P.“, „Q1. What …“, „Island ist eine Insel. ✓“, „… Brasilien? → Portugiesisch“
  const nachFrage = s().filter((x) => /\?\s*(?:→|->|=>)\s*\S/.test(x)).length > 0, haken = s().filter((x) => /[.!]\s*[✓✔✗✘]$/.test(x)).length > 1 && s().some((x) => /[✗✘]$/.test(x));
  z = z.map((x) => {
    if (!x.s || x.s.length > KURZ) return x;
    let y = x.s.replace(/\s+\/\s?\d{1,2}\s*(?:P\.?|Pkt\.?|Punkte?|points?|pts?\.?)\s*$/i, '').replace(/^Q\s?(\d{1,2})\s?[.:)]\s+/, '$1. ');
    if (haken) y = y.replace(/([.!])\s*([✓✔✗✘])$/, (_, p: string, h: string) => `${p} (${/[✓✔]/.test(h) ? 'wahr' : 'falsch'})`);
    return y === x.s ? x : dazu(x, y);
  });
  if (nachFrage) z = z.flatMap((x) => { const m = x.s.length < KURZ ? /^(.*\?)\s*(?:→|->|=>)\s*([^_→]*[^_→\s])$/.exec(x.s) : null; return m ? [dazu(x, m[1]), dazu(x, `Lösung: ${m[2]}`)] : [x]; });

  // „Write yes or no.“ über Sätzen ist richtig oder falsch. Über Fragen bleibt es eine Auswahl.
  { const t = s(), i = t.findIndex((x) => x.length < 140 && !/^\(?\d{1,2}\s?[.)]/.test(x) && JN.test(x)), k = t.findIndex((x) => istSchluessel.test(x));
    if (i >= 0) {
      const saetze: number[] = []; for (let j = i + 1; j < (k < 0 ? t.length : k); j++) if (t[j]) { if (new RegExp(`^\\(?${saetze.length + 1}\\s?[.)]\\s`).test(t[j])) saetze.push(j); else break; }
      const wert = k < 0 ? [] : [...istSchluessel.exec(t[k])![1].matchAll(/(?:^|[\s,;])\(?(\d{1,2})\s?[.):]?\s?(yes|no|ja|nein|[JYN])(?=$|[\s,;.])/gi)];
      if (saetze.length > 1 && saetze.every((j) => /[.!]\s*(?:_{2,}|\(\s*\))?$/.test(t[j])) && (k < 0 || (wert.length === saetze.length && wert.every((m, j) => +m[1] === j + 1) && !t.slice(k + 1).some(Boolean)))) {
        z = z.map((x, j) => (j === i ? dazu(x, /yes/i.test(t[i]) ? 'True or false?' : 'Richtig oder falsch?') : j === k ? dazu(x, `Key: ${wert.map((m) => `${m[1]}. ${/^[jy]/i.test(m[2]) ? 'wahr' : 'falsch'}`).join(' ')}`) : x));
      }
    }
  }

  // Zwei Folgen 1, 2, 3 ohne „Lösung“: oben lauter Lücken, unten am Schluss lauter kurze Antworten
  if (!s().some((x) => istSchluessel.test(x) || /^(?:l(?:ö|oe)sung|answer|solution)/i.test(x))) {
    const t = s(), n = t.flatMap((x, i) => { const m = /^\(?(\d{1,2})\s?[.)]\s+(\S.*)$/.exec(x); return m ? [{ i, n: +m[1], t: m[2] }] : []; }), ab = n.findIndex((x, i) => i > 0 && x.n === 1);
    if (ab > 1 && n.length === 2 * ab && n.every((x, i) => x.n === (i % ab) + 1) && n.slice(0, ab).every((x) => /_{3,}|\.{5,}|…{2,}/.test(x.t)) && n.slice(ab).every((x) => x.t.length < 60 && !/_{3,}|\.{5,}|…{2,}|\?$/.test(x.t)) && t.slice(n[ab].i).filter(Boolean).length === ab && !t[n[ab].i - 1]) z = [...z.slice(0, n[ab].i), dazu(z[n[ab].i], 'Key:'), ...z.slice(n[ab].i)];
  }

  // „Ordne zu:“ und darunter „Tropen: Singapur“
  { const t = s(), i = t.findIndex((x) => /^(?:ordne|verbinde|match|connect)\b/i.test(x) && x.length < 160 && !/reihenfolge|order/i.test(x)); let j = i + 1; while (j < t.length && !t[j]) j++;
    let e = j; while (e < t.length && /^[^:=\d][^:=]{1,40}:\s+[^:=]{2,80}$/.test(t[e]) && !istSchluessel.test(t[e]) && !/^(?:l(?:ö|oe)sung|antwort|answer|solution|tipp?|hinweis|hint)/i.test(t[e])) e++;
    if (i >= 0 && e - j > 1) z = z.map((x, q) => (q >= j && q < e ? dazu(x, x.s.replace(/:\s+/, ' = ')) : x)); }

  // „Past simple – regular verbs“ über „play – played“ ist die Überschrift, kein Paar
  { const t = s(), da = t.flatMap((x, i) => (x ? [i] : [])), P = /^(\S[^–—]{0,40}?)\s[–—-]\s\S/;
    if (da.length > 3 && /^[A-ZÄÖÜ]\S*\s\S/.test(P.exec(t[da[0]])?.[1] ?? '') && da.slice(1).every((i) => P.test(t[i]) && /^[a-zäöü]/.test(t[i]))) z = z.map((x, i) => (i === da[0] ? dazu(x, `# ${t[i]}`) : x)); }

  // „Exercise 1: Countries – true or false?“ über nummerierten Sätzen: Das Thema ist keine Aussage
  { const t = s(), T1 = /^((?:(?:exercise|task|activity|aufgabe|(?:ü|ue)bung|ex\.?|nr\.?)\s*\d{1,2}\s?[:.)]?\s+)?)(?!\d|(?:exercise|task|activity|aufgabe|(?:ü|ue)bung|ex\.?|nr\.?)\s*\d|teil\b|part\b|(?:kreuze|entscheide|decide|tick|circle|write|schreib)\b)[^?_:]{1,60}?(?:\s[–—-]\s|:\s)((?:true|right|richtig|wahr)\s*(?:or|oder|\/)\s*(?:false|wrong|falsch))\s*\??$/i;
    z = z.map((x, i) => { const m = x.s.length < 120 ? T1.exec(t[i]) : null; if (!m) return x; let j = i + 1; while (j < t.length && !t[j]) j++; return /^\(?(?:1|a)\s?[.)]\s+\S/i.test(t[j] ?? '') ? dazu(x, `${m[1]}${m[2][0].toUpperCase()}${m[2].slice(1)}?`) : x; }); }

  // „I saw / have seen him.“ mit „Key: 1 saw“: Wie lang die zweite Möglichkeit ist, sagt der Schlüssel oder das Hilfsverb
  { const t = s(), k = t.findIndex((x) => istSchluessel.test(x)), da = t.flatMap((x, i) => (i < k && /^\(?\d{1,2}\s?[.)]\s+\S/.test(x) ? [i] : []));
    if (k > 0 && da.length > 1 && da.every((i, j) => parseInt(t[i].replace('(', ''), 10) === j + 1) && !t.some((x) => /_{3,}/.test(x))) {
      const wert = new Map<number, string>(), roh = t.slice(k).join(' ').replace(/^[^:]*:\s*/, ''); if (roh.length < 1000) for (const m of roh.matchAll(/(?:^|[\s,;])\(?(\d{1,2})\s?[.):]?\s+([^\d;]+?)[,;\s]*(?=$|\s\(?\d{1,2}\s?[.):]?\s)/g)) wert.set(+m[1], m[2].replace(/[.\s]+$/, ''));
      const HILF = /^(?:has|have|had|is|are|was|were|am|do|does|did|will|would|be|been|to|isn't|aren't|wasn't|weren't|don't|doesn't|didn't|hasn't|haven't|hadn't|won't|'ve|'s|'re|used|going)$/i, gleich = (x: string[], y: string[]) => x.join(' ').toLowerCase().replace(/[’`]/g, "'") === y.join(' ').toLowerCase().replace(/[’`]/g, "'");
      const wahl = new Map<number, [string, string[]]>();
      da.forEach((i, j) => {
        const m = /^(\(?\d{1,2}\s?[.)]\s+)([^/]+?)\s+\/\s+([^/]+)$/.exec(t[i]), w = wert.get(j + 1)?.split(/\s+/); if (!m || !w || /[()]/.test(m[2] + m[3])) return;
        const l = m[2].split(/\s+/), r1 = m[3].split(/\s+/), blankes = (x: string[]) => x.map((y, q) => (q === x.length - 1 ? y.replace(/[.,!?]+$/, '') : y)), links = gleich(l.slice(-w.length), w), rechts = gleich(blankes(r1.slice(0, w.length)), w); if (links === rechts) return;
        // Vollverb hinter dem Hilfsverb: „have seen“, „was sleeping“, „don't go“. „is good / well“ und „is a / the“ gehören nicht dazu
        const PART = /(?:ed|en|ing|gone|done|been|had|made|met|got|won|lost|found|bought|brought|thought|taught|caught|left|kept|slept|felt|read|put|cut|run|come|sung|swum|begun|drunk|sent|spent|built|heard|said|told|sold|paid|known|grown|flown|thrown|shown|drawn|worn|torn|born|stood|understood)$/i;
        const paar = (h = '', v = '') => HILF.test(h) && !/^be$/i.test(h) && (/^(?:to|will|would|do|does|did|don't|doesn't|didn't|won't)$/i.test(h) || PART.test(v)), SEIN = /^(?:is|are|was|were|am|isn't|aren't|wasn't|weren't)$/i;
        const andere = links ? r1 : l, h = links ? r1[0] : l[l.length - 2], v = blankes(links ? r1.slice(1, 2) : l.slice(-1))[0]; let n = w.length > 1 && HILF.test(w[0]) ? 1 : w.length;
        const muss = links ? /^(?:(?:don't|doesn't|didn't)\s+)?(?:have|has|had|need|needs|used|ought|(?:is|are|am) going)\s+to\b/i.exec(r1.join(' ')) : /(?:(?:don't|doesn't|didn't)\s+)?(?:have|has|had|need|needs|used|ought)\s+to$/i.exec(l.join(' ')), mussVerb = links ? null : /(?:used|have|has|had|need|needs|ought|going)\s+to\s+\S+$/i.exec(l.join(' '));
        if (muss) n = muss[0].split(/\s+/).length; else if (mussVerb && w.length === 1) n = 3;
        else if (paar(h, v)) { if (w.length === 1 && (HILF.test(w[0]) || (SEIN.test(h ?? '') && /(?:ed|ing)$/i.test(w[0])))) return; n = Math.max(2, w.length); }
        if (n < 2 && w.length < 2) return; // ein Wort gegen ein Wort liest schon der normale Weg
        if (n >= andere.length && links) n = andere.length; if (n > andere.length) return;
        const o = links ? [w.join(' '), blankes(r1.slice(0, n)).join(' ')] : [l.slice(-n).join(' '), w.join(' ')];
        const vor = links ? l.slice(0, -w.length) : l.slice(0, -n), nach = links ? r1.slice(n) : r1.slice(w.length), punkt = (links ? r1[n - 1] : r1[w.length - 1])?.match(/[.,!?]+$/)?.[0] ?? '';
        wahl.set(i, [`${m[1]}${[...vor, `___${punkt}`, ...nach].join(' ')}`, o]);
      });
      if (wahl.size) z = z.flatMap((x, i) => { const q = wahl.get(i); return q ? [dazu(x, q[0]), ...q[1].map((o, j) => dazu(x, `${'ab'[j]}) ${o}`))] : [x]; });
    }
  }

  // „I. Fill in …“, „II. True or false?“ mit „I. 1. works 2. …“ im Schlüssel: römische Nummern sind Übungen
  { const t = s(), ROEM = /^(I|II|III|IV|V|VI|VII|VIII)\s?[.):]\s*(\S.*)$/, folge = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'], k = t.findIndex((x) => istSchluessel.test(x)), da = t.flatMap((x, i) => (ROEM.test(x) ? [i] : [])), oben = da.filter((i) => k < 0 || i < k), unten = da.filter((i) => k >= 0 && i > k);
    if (oben.length > 1 && oben.every((i, j) => ROEM.exec(t[i])![1] === folge[j]) && unten.every((i) => folge.indexOf(ROEM.exec(t[i])![1]) < oben.length)) z = z.map((x, i) => { const m = da.includes(i) ? ROEM.exec(t[i])! : null; return m ? dazu(x, `Exercise ${folge.indexOf(m[1]) + 1}: ${m[2]}`) : x; }); }

  // Schlüssel ohne eine einzige Nummer auf dem Blatt: „Key: am, are, is“, „Key: hot – cold, big – small“, „Key: 2, 1, 3“ unter „___ Satz“
  { const t = s(), k = t.findIndex((x) => istSchluessel.test(x)), text = k > 0 ? istSchluessel.exec(t[k])![1] : '';
    if (text && !t.slice(k + 1).some(Boolean) && !t.some((x) => /^\(?(?:\d{1,2}|[a-h])\s?[.)]\s/i.test(x))) {
      const teile = text.replace(/\.$/, '').split(/\s*[,;]\s*/), luecken = t.slice(0, k).reduce((n, x) => n + (x.match(/_{3,}|\.{5,}|…{2,}/g)?.length ?? 0), 0), paare = teile.map((x) => /^(\S.*?)\s*(?:\s[–—-]\s|=|↔|→)\s*(\S.*)$/.exec(x));
      const vorne = t.flatMap((x, i) => (i < k && /^_{2,}\s+\S/.test(x) ? [i] : [])), stelle = teile.map(Number);
      const zeile = t.flatMap((x, i) => { const m = i < k ? /^(\S.*?)(?:\t+|\s{3,})(\S.*)$/.exec(z[i].s) : null; return m ? [{ i, a: m[1], b: m[2] }] : []; });
      if (vorne.length > 2 && vorne.length === teile.length && [...stelle].sort((a, b) => a - b).every((x, i) => x === i + 1)) { const satz = vorne.map((i) => t[i].replace(/^_{2,}\s+/, '')); z = z.flatMap((x, i) => (i === k ? [] : vorne.includes(i) ? [dazu(x, `- ${satz[stelle.indexOf(vorne.indexOf(i) + 1)]}`)] : [x])).map((x) => (/reihenfolge|\border\b/i.test(x.s) && !/^reihenfolge\s*:/i.test(x.s) ? dazu(x, `Reihenfolge: ${blank(x.s).replace(/:$/, '')}`) : x)); }
      else if (paare.length > 1 && paare.every(Boolean) && zeile.length === paare.length && zeile.every((q) => paare.some((m) => m![1].toLowerCase() === q.a.toLowerCase()) && paare.some((m) => m![2].toLowerCase() === q.b.toLowerCase()))) z = z.flatMap((x, i) => { const q = zeile.find((y) => y.i === i); return i === k ? [] : q ? [dazu(x, `${q.a} = ${paare.find((m) => m![1].toLowerCase() === q.a.toLowerCase())![2]}`)] : [x]; });
      else if (luecken > 0 && luecken === teile.length && (!/\d/.test(text) || (luecken > 1 && teile.every((x, i) => new RegExp(`^\\(?${i + 1}(?:\\s?[.):=]\\s*|\\s+)\\S`).test(x))))) { const z1 = z.map((x, i) => (i === k ? dazu(x, `Lösung: ${teile.join('; ')}`) : x)); let v = k; while (v > 0 && !t[v - 1]) v--; z = t.slice(0, v).filter((x) => /_{3,}|\.{5,}|…{2,}/.test(x)).length === 1 && /_{3,}|\.{5,}|…{2,}/.test(t[v - 1]) ? z1.filter((_, i) => i < v || i >= k) : z1; }
    }
  }

  // „Container: genormter Behälter …“ Zeile für Zeile, höchstens mit einer Überschrift: Begriffe und Erklärungen
  { const t = s(), da = t.flatMap((x, i) => (x ? [i] : [])), P = /^[^:=\d?_][^:=?_]{1,40}:\s+[^:=?_]{2,120}$/, FREMD = /^(?:l(?:ö|oe)sung|antwort|answer|solution|key|tipp?|hinweis|hint|titel|title|thema|topic|fach|subject|name|klasse|class|wissen|info|quelle|source|bild|w(?:ö|oe)rter|words|punkte|sprache|frage|question|aufgabe|task|reihenfolge|richtig|falsch|true|false|[a-z])\b[^:]*:/i, erste = da.length && P.test(t[da[0]]) ? 0 : 1, liste = da.slice(erste);
    if (liste.length > 2 && liste.every((i) => P.test(t[i]) && !FREMD.test(t[i])) && new Set(liste.map((i) => t[i].split(':')[0].toLowerCase())).size === liste.length && (!erste || t[da[0]].length < 80)) z = z.map((x, i) => (liste.includes(i) ? dazu(x, x.s.replace(/:\s+/, ' = ')) : x)); }

  // Schlüssel: „1 = who; 2 = which“ und „1: 1. … 2. …“ unter „Exercise 1“, „A 1. … 2. …  B 1. …“ in einer Zeile
  const t = s(), k = t.findIndex((x) => istSchluessel.test(x));
  if (k >= 0) {
    const kopf = istSchluessel.exec(t[k])![1], gleich = [...kopf.matchAll(/(?:^|[;,\s])(\d{1,2})\s?=\s*(?=\S)/g)];
    if (gleich.length > 1 && gleich[0].index === 0 && gleich.every((m, i) => +m[1] === i + 1)) z = z.map((x, i) => (i === k ? dazu(x, `Key: ${kopf.replace(/(^|[;,\s])(\d{1,2})\s?=\s*(?=\S)/g, '$1$2. ')}`) : x));
    if (/^(?:\(?\d{1,2}\s?(?:[-–—:=→]|->)\s?\(?[A-M]\)?[\s,;/|]*){2,}$/i.test(kopf)) z = z.map((x, i) => (i === k ? dazu(x, `Key: ${[...kopf.matchAll(/(\d{1,2})[^A-Ma-m\d]*([A-Ma-m])/g)].map((m) => `${m[1]}${m[2]}`).join(', ')}`) : x)); // „1 – c, 2 – a“
    if (/^(?:\(?\d{1,2}\s?[.):]?\s?\(?[A-H]\)?\s*[/|]\s*)+\(?\d{1,2}\s?[.):]?\s?\(?[A-H]\)?$/i.test(kopf)) z = z.map((x, i) => (i === k ? dazu(x, `Key: ${kopf.replace(/\s*[/|]\s*/g, ', ')}`) : x)); // „1 B / 2 C“
    const namen = t.slice(0, k).flatMap((x) => { const m = /^(?:exercise|ex\.?|(?:ü|ue)bung|aufgabe|task)\s*(\d{1,2})\b/i.exec(x); return m ? [m[1]] : []; });
    const zeilen = z.slice(k + 1).filter((x) => x.s).map((x) => /^(\d{1,2})\s?[:.)]\s*(\(?1(?:\s?[.):]|[a-h]\b|\s)\s*\S.*|\(?1[a-h]\b.*)$/.exec(blank(x.s)));
    if (namen.length > 1 && !kopf && zeilen.length > 0 && zeilen.every((m) => m && namen.includes(m[1]))) { let j = 0; z = z.map((x, i) => { if (i <= k || !x.s) return x; const m = zeilen[j++]!; return dazu(x, `Ex ${m[1]}: ${m[2]}`); }); }
    const teile = t.slice(0, k).flatMap((x) => /^([A-H])\s?[.):]\s+\S/.exec(x)?.[1] ?? []), stelle = [...kopf.matchAll(/(?:^|[\s;,.])([A-H])\s?[.):]?\s+(?=\(?1(?:\s?[.):]|[a-h]\b|\s))/g)];
    if (stelle.length > 1 && stelle[0].index === 0 && stelle.every((m, i) => m[1] === 'ABCDEFGH'[i] && teile.includes(m[1])) && !t.slice(k + 1).some(Boolean)) {
      z = z.flatMap((x, i) => (i === k ? [dazu(x, 'Key:'), ...stelle.map((m, j) => dazu(x, `${m[1]}: ${kopf.slice(m.index! + m[0].length, stelle[j + 1]?.index).trim()}`))] : [x]));
    }
  }

  // „A Landflucht … 1 Menschen ziehen …“ mit „A2, B3, C1“: Die Buchstaben stehen vorne, die Nummern hinten
  const u = s(), q = u.findIndex((x) => istSchluessel.test(x)), paare = q > 0 ? istSchluessel.exec(u[q])![1].split(/[\s,;]+/).filter(Boolean).map((x) => /^([A-M])\s?[-–:=]?\s?(\d{1,2})$/.exec(x)) : [];
  if (paare.length > 1 && paare.every((m, i) => m && m[1].charCodeAt(0) === 65 + i)) {
    const b = u.flatMap((x, i) => (i < q && /^\(?[A-M]\s?[.)]?\s+\S/.test(x) ? [i] : [])), n = u.flatMap((x, i) => (i < q && /^\(?\d{1,2}\s?[.)]?\s+\S/.test(x) ? [i] : []));
    const reihe = b.length === paare.length && n.length === b.length && b[b.length - 1] < n[0] && b.every((i, j) => u[i].replace(/^\(/, '').charCodeAt(0) === 65 + j) && n.every((i, j) => parseInt(u[i].replace(/^\(/, ''), 10) === j + 1);
    if (reihe) z = z.map((x, i) => (b.includes(i) ? dazu(x, u[i].replace(/^\(?([A-M])\s?[.)]?\s+/, (_, c: string) => `${c.charCodeAt(0) - 64}. `)) : n.includes(i) ? dazu(x, u[i].replace(/^\(?(\d{1,2})\s?[.)]?\s+/, (_, c: string) => `${'abcdefghijklm'[+c - 1]}) `)) : i === q ? dazu(x, `Key: ${paare.map((m, j) => `${j + 1}${'abcdefghijklm'[+m![2] - 1] ?? ''}`).join(', ')}`) : x));
  }

  // „There are ___ people here.   much / many“: Die Auswahl steht mit Abstand hinter dem Satz
  return z.flatMap((x) => {
    const m = x.s.length < KURZ ? /^(\(?\d{1,2}\s?[.)]\s+.*(?:_{3,}|\.{5,}|…{2,}).*?[.?!])(?:\s{3,}|\t+)([^\s/_()][^/_()]{0,24}(?:\s*\/\s*[^/_()]{1,25}){1,3})$/.exec(x.s) : null;
    // „1. Hauptstadt der Schweiz? A Zürich B Bern C Genf“
    const r = x.s.length < KURZ && !m ? /^(\(?\d{1,2}(?:\s?[.)])?\s+.*[?:])\s+A\s+(\S.*?)\s+B\s+(\S.*?)(?:\s+C\s+(\S.*?))?(?:\s+D\s+(\S.*?))?$/.exec(x.s) : null;
    if (r) return [dazu(x, r[1].replace(/^(\(?\d{1,2})\s+(?=\S)/, '$1. ')), ...r.slice(2).filter(Boolean).map((o, i) => dazu(x, `${'abcd'[i]}) ${o}`))];
    return m ? [dazu(x, m[1]), ...m[2].split('/').map((o, i) => dazu(x, `${'abcd'[i]}) ${o.trim()}`))] : [x];
  });
}
