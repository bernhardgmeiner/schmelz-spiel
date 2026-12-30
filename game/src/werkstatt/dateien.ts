// Liest Dateien der Lehrkräfte als Text: Word, Excel, PDF, CSV und Klartext. Alles passiert im Browser, nichts wird hochgeladen.
// Der Text geht danach denselben Weg wie eingefügtes Material (aufgaben/lesen.ts).

import Papa from 'papaparse';
import { l } from '../i18n';

const T = (de: string, en: string) => l({ de, en });
export const DATEIARTEN = '.docx,.pdf,.xlsx,.csv,.tsv,.txt,.md,.json,application/json,application/pdf,text/csv,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Eine Datei, aus der sich nichts lesen lässt. ki: Ein KI-Werkzeug könnte helfen (Scan, Foto) */
export class DateiFehler extends Error { constructor(public titel: string, public hilfe: string, public ki = false) { super(titel); } }
export interface Gelesenes { text: string; /** was die Lehrkraft wissen soll */ hinweis: string }

const GROESSE = 40_000_000, AUSGEPACKT = 30_000_000, TEXT = 1_500_000;
const kaputt = () => new DateiFehler(T('Diese Datei lässt sich nicht lesen', 'This file cannot be read'), T('Öffne sie, markier alles, kopier es und füg es hier ein.', 'Open it, select everything, copy it and paste it here.'));

// ---------- Zip (Word und Excel sind Zip-Dateien) ----------
interface Eintrag { ab: number; laenge: number; art: number }
function inhaltsverzeichnis(b: Uint8Array): Map<string, Eintrag> {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), aus = new Map<string, Eintrag>();
  let e = b.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw kaputt();
  let p = d.getUint32(e + 16, true);
  for (let n = d.getUint16(e + 10, true); n > 0 && p + 46 <= b.length && d.getUint32(p, true) === 0x02014b50; n--) {
    const name = d.getUint16(p + 28, true), extra = d.getUint16(p + 30, true), notiz = d.getUint16(p + 32, true), kopf = d.getUint32(p + 42, true);
    const ab = kopf + 30 + d.getUint16(kopf + 26, true) + d.getUint16(kopf + 28, true);
    aus.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + name)), { ab, laenge: d.getUint32(p + 20, true), art: d.getUint16(p + 10, true) });
    p += 46 + name + extra + notiz;
  }
  return aus;
}
async function packeAus(b: Uint8Array, e: Eintrag): Promise<string> {
  const roh = b.subarray(e.ab, e.ab + e.laenge);
  if (e.art === 0) return new TextDecoder().decode(roh);
  if (e.art !== 8 || typeof DecompressionStream === 'undefined') throw kaputt();
  const leser = new Blob([roh as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), dekoder = new TextDecoder();
  let s = '', n = 0;
  for (;;) {
    const { done, value } = await leser.read(); if (done) return s + dekoder.decode();
    if ((n += value.length) > AUSGEPACKT) { void leser.cancel().catch(() => {}); throw new DateiFehler(T('Diese Datei ist zu groß', 'This file is too large'), T('Kopier nur den Teil mit den Aufgaben und füg ihn hier ein.', 'Copy only the part with the tasks and paste it here.')); }
    s += dekoder.decode(value, { stream: true });
  }
}
const alsXml = (s: string) => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw kaputt(); return d; };
const kinder = (e: Element | Document, name: string) => [...e.children].filter((x) => x.localName === name);
const alleVon = (e: Element | Document, name: string) => [...e.getElementsByTagNameNS('*', name)];
const wert = (e: Element | undefined, name = 'val') => e ? [...e.attributes].find((a) => a.localName === name)?.value ?? '' : '';

// ---------- Hochzahlen und Brüche ----------
const HOCH: Record<string, string> = Object.fromEntries([...'0123456789+-−=()n'].map((c, i) => [c, [...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿ'][i]])), TIEF: Record<string, string> = Object.fromEntries([...'0123456789+-−=()'].map((c, i) => [c, [...'₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎'][i]]));
/** 2 hoch 5 wird 2⁵ und nicht 25. „1st“ bleibt, was kein eigenes Zeichen hat, bekommt ein ^ */
const hoch = (s: string) => { const x = s.trim(); return !x || /^(?:st|nd|rd|th|er|re|e|o|a|®|™|©|\*)$/i.test(x) ? s : [...x].every((c) => HOCH[c]) ? [...x].map((c) => HOCH[c]).join('') : /^[a-z0-9]$/i.test(x) ? `^${x}` : `^(${x})`; };
const tief = (s: string) => { const x = s.trim(); return x && [...x].every((c) => TIEF[c]) ? [...x].map((c) => TIEF[c]).join('') : s; };
const klammer = (s: string) => (/^[\wäöüß.,⁰-⁹²³¹₀-₉√π]*$/i.test(s) ? s : `(${s})`);
/** Beim Kopieren verliert der reine Text Hoch- und Tiefstellung. Im HTML daneben steht sie noch: Dort wird sie geholt und an derselben Stelle eingesetzt. */
export function mitHochzahlen(text: string, html: string): string {
  if (!/<su[pb]\b|vertical-align:\s*(?:super|sub)/i.test(html)) return text;
  const d = new DOMParser().parseFromString(html, 'text/html'); let aus = text, ab = 0, vor = '';
  const eng = (s: string) => s.replace(/\s+/g, '');
  const lauf = (n: Node) => {
    if (n.nodeType === 3) { vor = (vor + eng(n.textContent ?? '')).slice(-12); return; }
    if (n.nodeType !== 1 || /^(?:style|script|head)$/i.test(n.nodeName)) { if (n.nodeName === 'HTML') n.childNodes.forEach(lauf); return; }
    const e = n as HTMLElement, lage = e.nodeName === 'SUP' || e.style.verticalAlign === 'super' ? 'hoch' : e.nodeName === 'SUB' || e.style.verticalAlign === 'sub' ? 'tief' : '';
    const roh = eng(e.textContent ?? '');
    if (!lage || !roh || roh.length > 12) { e.childNodes.forEach(lauf); return; }
    const neu = lage === 'hoch' ? hoch(roh) : tief(roh);
    // Dieselbe Stelle im reinen Text: die Zeichen davor, dann die Hochzahl
    const muster = [...vor.slice(-8), ...roh].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), m = new RegExp(muster).exec(aus.slice(ab));
    if (m && neu !== roh) { const ende = ab + m.index + m[0].length, anfang = ende - (new RegExp(`${[...roh].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*')}$`).exec(m[0])?.[0].length ?? roh.length); aus = aus.slice(0, anfang) + neu + aus.slice(ende); ab = anfang + neu.length; }
    vor = (vor + (m ? eng(neu) : roh)).slice(-12);
  };
  lauf(d.body); return aus;
}

// ---------- Word ----------
interface Zelle { s: string; an: boolean }
/** Fragen mit Antworten in den Spalten, die richtige ist fett oder farbig: Daraus werden Zeilen „Frage“, „- Antwort“. null: keine solche Tabelle */
function markierteTabelle(roh: Zelle[][]): { s: string; option: boolean; an: boolean }[] | null {
  let t = roh.filter((r) => r.some((z) => z.s));
  const erste = t[0]?.map((z) => z.s.toLowerCase()) ?? [], kopf = erste.some((s) => /^(?:frage|question|aufgabe)\b/.test(s)) || (erste.length > 2 && !/\?|_{3,}/.test(erste.join(' ')) && t.slice(1).every((r) => r.some((z) => /\?$/.test(z.s))));
  if (kopf && erste.some((s) => /^(?:richtig|korrekt|correct|right|l(?:ö|oe)sung|solution|key\b)/.test(s))) return null; // Die Spalte sagt es schon
  if (kopf) t = t.slice(1);
  if (t.length && t.every((r) => /^\d{0,3}[.)]?$/.test(r[0]?.s ?? ''))) t = t.map((r) => r.slice(1));
  const zeilen = t.map((r) => ({ frage: r[0]?.s ?? '', opt: r.slice(1).filter((z) => z.s) }));
  if (!zeilen.length || zeilen.some((r) => r.opt.length < 2) || (!kopf && zeilen.filter((r) => /\?$|_{3,}|:$/.test(r.frage)).length * 2 < zeilen.length)) return null;
  const klar = zeilen.filter((r) => r.opt.some((z) => z.an) && !r.opt.every((z) => z.an)).length;
  return klar * 2 >= zeilen.length ? zeilen.flatMap((r) => [{ s: '', option: false, an: false }, { s: r.frage, option: false, an: false }, ...r.opt.map((z) => ({ s: z.s, option: true, an: z.an }))]) : null;
}
interface Absatz { titel?: boolean; text: string; liste: string; hervor: boolean; halb?: boolean }
async function liesWord(b: Uint8Array, zip: Map<string, Eintrag>): Promise<Gelesenes> {
  const haupt = zip.get('word/document.xml'); if (!haupt) throw kaputt();
  const xml = alsXml(await packeAus(b, haupt)), nummern = zip.get('word/numbering.xml'), art = new Map<string, string>(), start = new Map<string, number>();
  if (nummern) {
    const n = alsXml(await packeAus(b, nummern)), abstrakt = new Map(alleVon(n, 'abstractNum').map((a) => [wert(a, 'abstractNumId'), a]));
    for (const x of alleVon(n, 'num')) for (const lvl of kinder(abstrakt.get(wert(kinder(x, 'abstractNumId')[0])) ?? x, 'lvl')) {
      const k = `${wert(x, 'numId')}/${wert(lvl, 'ilvl')}`; art.set(k, wert(kinder(lvl, 'numFmt')[0])); start.set(k, Number(wert(kinder(lvl, 'start')[0]) || 1));
    }
  }
  // Listen hängen oft an der Formatvorlage („Listennummer“), nicht am Absatz selbst
  const vorlagen = zip.get('word/styles.xml'), stile = new Map(vorlagen ? alleVon(alsXml(await packeAus(b, vorlagen)), 'style').map((s) => [wert(s, 'styleId'), s]) : []);
  const ausVorlage = (id: string): Element | undefined => { for (let n = 0; id && n < 12; n++) { const s = stile.get(id); if (!s) return; const pr = kinder(s, 'pPr')[0], num = pr && kinder(pr, 'numPr')[0]; if (num) return num; id = wert(kinder(s, 'basedOn')[0]); } return undefined; };
  const zaehler = new Map<string, number>();
  let bilder = 0, inZeile = 0;
  const text = (e: Element): string => { let s = ''; for (const k of e.children) switch (k.localName) {
    case 'r': { const lage = wert(kinder(kinder(k, 'rPr')[0] ?? k, 'vertAlign')[0]), t = text(k); s += lage === 'superscript' ? hoch(t) : lage === 'subscript' ? tief(t) : t; break; }
    case 'f': { const [o, u] = ['num', 'den'].map((n) => text(kinder(k, n)[0] ?? k).trim()); s += `${/\d$/.test(s) ? ' ' : ''}${klammer(o)}/${klammer(u)}`; break; }
    case 'sSup': case 'sSub': case 'sSubSup': { const t = (n: string) => { const x = kinder(k, n)[0]; return x ? text(x).trim() : ''; }; s += t('e') + tief(t('sub')) + hoch(t('sup')); break; }
    case 'rad': { const t = (n: string) => { const x = kinder(k, n)[0]; return x ? text(x).trim() : ''; }; s += `${hoch(t('deg'))}√${klammer(t('e'))}`; break; }
    case 'd': { const pr = kinder(k, 'dPr')[0], z = (n: string, sonst: string) => { const x = pr && kinder(pr, n)[0]; return x ? wert(x) : sonst; }; s += z('begChr', '(') + kinder(k, 'e').map(text).join('; ') + z('endChr', ')'); break; }
    case 't': s += k.textContent; break; case 'tab': s += '\t'; break; case 'br': case 'cr': s += '\n'; break; case 'noBreakHyphen': s += '-'; break;
    case 'sym': s += /^F0(?:A8|6F|71|2A)$/i.test(wert(k, 'char')) ? '☐' : /^F0(?:FE|FC|52|54)$/i.test(wert(k, 'char')) ? '☑' : ''; break;
    case 'del': case 'pPr': case 'rPr': case 'instrText': case 'Fallback': case 'moveFrom': break; case 'txbxContent': s += `\n${bloecke(k).map((a) => a.text).join('\n')}\n`; break; default: s += text(k); } return s; };
  bilder = Math.max(alleVon(xml, 'blip').length, alleVon(xml, 'imagedata').length); // neuere Dateien enthalten jedes Bild zusätzlich im alten Format
  const absatz = (p: Element): Absatz => {
    const pr = kinder(p, 'pPr')[0], num = pr && (kinder(pr, 'numPr')[0] ?? ausVorlage(wert(kinder(pr, 'pStyle')[0]))), id = num ? wert(kinder(num, 'numId')[0]) : '', stufe = num ? wert(kinder(num, 'ilvl')[0]) || '0' : '0', k = `${id}/${stufe}`;
    let liste = '';
    if (id && id !== '0') {
      const f = art.get(k) || 'bullet', n = (zaehler.get(k) ?? (start.get(k) ?? 1) - 1) + 1; zaehler.set(k, n);
      for (const x of zaehler.keys()) if (x.startsWith(`${id}/`) && Number(x.split('/')[1]) > Number(stufe)) zaehler.delete(x);
      liste = /letter/i.test(f) && n <= 26 ? `${String.fromCharCode((/upper/i.test(f) ? 64 : 96) + n)}) ` : /decimal/i.test(f) ? `${n}. ` : '- ';
    }
    // Fett oder farbig hinterlegt über den ganzen Absatz: So markieren viele Lehrkräfte die richtige Antwort
    // „b) “ steht oft unformatiert davor, und das Satzzeichen dahinter auch: Es zählt der Inhalt der Antwort
    const alleLaeufe = alleVon(p, 'r').filter((r) => text(r).trim()); let davor = '';
    const inhalt = alleLaeufe.filter((r) => { davor += text(r); return !/^\s*(?:\(?[a-hA-H]?\s?[.)]?|[-–•*☐□])\s*$/.test(davor) && /[\p{L}\p{N}]/u.test(text(r)); }), laeufe = inhalt.length ? inhalt : alleLaeufe;
    const an = (r: Element) => { const q = kinder(r, 'rPr')[0]; if (!q) return false; const fett = kinder(q, 'b')[0], unter = kinder(q, 'u')[0], rot = /^(?!(..)\1\1$)[0-9a-f]{6}$/i.test(wert(kinder(q, 'color')[0])), hell = kinder(q, 'highlight')[0], fuell = kinder(q, 'shd')[0]; return rot || (!!unter && wert(unter) !== 'none') || (!!fett && !/^(?:0|false)$/.test(wert(fett))) || (!!hell && wert(hell) !== 'none') || (!!fuell && !/^(?:auto|ffffff)?$/i.test(wert(fuell, 'fill'))); };
    // „a) Mailand  b) Rom  c) Turin“ in einer Zeile: Der Stern kommt hinter die hervorgehobene Antwort
    let ganz = text(p).trimEnd();
    if (laeufe.some(an) && !laeufe.every(an) && /(?:^|\s)\(?a\s?[).]\s*\S.*\s\(?b\s?[).]\s*\S/i.test(ganz) && !/\*\s*$/.test(ganz)) {
      const hell = alleVon(p, 'r').flatMap((r) => { const t = text(r), a = an(r); return [...t].map(() => a); }), zeichen = alleVon(p, 'r').map(text).join('');
      if (zeichen.trimEnd() === ganz && hell.length === [...zeichen].length) {
        const ab = [...ganz.matchAll(/(?:^|\s)(?=\(?[a-h]\s?[).]\s*\S)/gi)].map((m) => m.index! + m[0].length), teile = ab.map((x, i) => [x, ab[i + 1] ?? ganz.length]);
        const treffer = teile.map(([x, y]) => { const t = ganz.slice(x, y), v = /^\(?[a-h]\s?[).]\s*/i.exec(t)?.[0].length ?? 0; let da = 0, alle = true; for (let i = x + v; i < y; i++) if (/[\p{L}\p{N}]/u.test(ganz[i])) { da++; alle &&= hell[i]; } return da > 0 && alle; });
        if (treffer.includes(true) && treffer.includes(false)) { [...teile].reverse().forEach(([x, y], i) => { if (!treffer[teile.length - 1 - i]) return; const t = ganz.slice(x, y).trimEnd(); ganz = `${ganz.slice(0, x)}${t} *${ganz.slice(x + t.length)}`; }); inZeile += treffer.filter(Boolean).length; }
      }
    }
    const stil = pr ? wert(kinder(pr, 'pStyle')[0]) : '', titel = /^(?:title|titel|heading ?1|überschrift ?1)$/i.test(wert(kinder(stile.get(stil) ?? p, 'name')[0]) || stil);
    return { titel, text: ganz, liste, hervor: laeufe.length > 0 && laeufe.every(an), halb: laeufe.some(an) && !laeufe.every(an) };
  };
  /** Umschalt+Eingabe zwischen den Antworten: Jede Zeile wird ein eigener Absatz, sonst geht die Hervorhebung verloren */
  const geteilt = (p: Element): Element[] => {
    if (text(p).split('\n').filter((s) => OPTION.test(s.trim())).length < 2 || [...p.children].some((k) => !['pPr', 'r', 'proofErr', 'bookmarkStart', 'bookmarkEnd'].includes(k.localName))) return [p];
    const neu = () => p.cloneNode(false) as Element, aus = [neu()];
    for (const k of p.children) {
      if (k.localName !== 'r') { if (k.localName === 'pPr') aus[0].append(k.cloneNode(true)); continue; }
      const lauf = () => { const r = k.cloneNode(false) as Element, pr = kinder(k, 'rPr')[0]; if (pr) r.append(pr.cloneNode(true)); aus[aus.length - 1].append(r); return r; };
      let r = lauf(); for (const x of k.children) { if (x.localName === 'br' || x.localName === 'cr') { aus.push(neu()); r = lauf(); } else if (x.localName !== 'rPr') r.append(x.cloneNode(true)); }
    }
    return aus;
  };
  function tabelle(tbl: Element): Absatz[] {
    const leer = { text: '', liste: '', hervor: false }, zellen = kinder(tbl, 'tr').flatMap((tr) => kinder(tr, 'tc').map((tc) => bloecke(tc))), voll = (z: Absatz[]) => z.filter((a) => (a.liste + a.text).trim());
    // Eine Tabelle mit einer Spalte ist nur ein Rahmen, eine mit ganzen Aufgaben in den Zellen nur eine Anordnung am Blatt: Zelle für Zelle lesen
    const einspaltig = kinder(tbl, 'tr').every((tr) => kinder(tr, 'tc').length < 2), blatt = zellen.some((z) => voll(z).length > 1 && voll(z).filter((a) => OPTION.test(a.liste + a.text)).length > 1);
    if (einspaltig || blatt) return [leer, ...zellen.flatMap((z) => (blatt ? [...z, leer] : z)), leer].map((a) => ({ ...a }));
    const marken = markierteTabelle(kinder(tbl, 'tr').map((tr) => kinder(tr, 'tc').map((tc) => { const a = voll(bloecke(tc)); return { s: a.map((x) => x.text.trim()).join(' ').replace(/\s+/g, ' '), an: a.length > 0 && a.every((x) => x.hervor) }; })));
    if (marken) return [leer, ...marken.map((m) => ({ text: m.s, liste: m.option ? '- ' : '', hervor: m.option && m.an })), leer].map((a) => ({ ...a }));
    const zeilen = kinder(tbl, 'tr').map((tr) => kinder(tr, 'tc').map((tc) => bloecke(tc).map((a) => a.liste + a.text).join('\n').trim()));
    return [leer, ...zeilen.map((z) => ({ text: z.map((s) => s.replace(/\s+/g, ' ')).join('\t'), liste: '', hervor: false })), leer].map((a) => ({ ...a }));
  }
  function bloecke(e: Element): Absatz[] { return [...e.children].flatMap((k) => k.localName === 'p' ? geteilt(k).map(absatz) : k.localName === 'tbl' ? tabelle(k) : ['sdt', 'sdtContent', 'ins', 'customXml', 'smartTag'].includes(k.localName) ? bloecke(k) : []); }
  const koerper = alleVon(xml, 'body')[0]; if (!koerper) throw kaputt();
  const z = bloecke(koerper), sterne = setzeSterne(z, () => inZeile);
  // Die Titelzeile ist im Dokument als Titel ausgezeichnet, sonst würde sie zur ersten Frage gezählt
  const erste = z.find((a) => (a.liste + a.text).trim()); if (erste?.titel && !erste.liste && !/[?:]$|\n/.test(erste.text.trim())) erste.text = `# ${erste.text.trim()}\n`;
  return { text: z.map((a) => a.liste + a.text).join('\n'), hinweis: [bilder ? bilderFehlen(bilder) : '', sterne].filter(Boolean).join(' ') };
}
const bilderFehlen = (n: number) => T(`${n === 1 ? 'Das Bild im Blatt kommt' : `${n} Bilder im Blatt kommen`} nicht mit. Füg Bilder später bei der Aufgabe ein.`, `${n === 1 ? 'The picture on the sheet is' : `${n} pictures on the sheet are`} not included. Add pictures to the task later.`);
const OPTION = /^(?:[-–•*☐□]\s*|\(?[a-hA-H]\s?[).]\s+)\S/;
/** Steht in einer Reihe von Antworten nicht jede, aber mindestens eine fett oder markiert, bekommt sie einen Stern. */
function setzeSterne(z: Absatz[], dazu = () => 0): string {
  let n = dazu(), halb = 0;
  for (let i = 0; i < z.length; i++) {
    const ist = (a?: Absatz) => !!a && OPTION.test(a.liste + a.text); if (!ist(z[i])) continue;
    let j = i; while (ist(z[j])) j++;
    const reihe = z.slice(i, j), an = reihe.filter((a) => a.hervor);
    if (reihe.length > 1 && an.length && an.length < reihe.length && !reihe.some((a) => /\*\s*$/.test(a.text))) for (const a of an) { a.text += ' *'; n++; }
    if (reihe.some((a) => a.halb) && !reihe.every((a) => a.hervor || a.halb)) halb++;
    i = j;
  }
  return [n ? T(`${n === 1 ? 'Eine fett gesetzte oder markierte Antwort gilt' : `${n} fett gesetzte oder markierte Antworten gelten`} als richtig.`, `${n === 1 ? 'One bold or highlighted answer counts' : `${n} bold or highlighted answers count`} as correct.`) : '', halb ? T('Bei manchen Antworten ist nur ein Teil hervorgehoben. Sie gelten nicht als richtig, schau dort nach.', 'In some answers only a part is highlighted. They do not count as correct, please check them.') : ''].filter(Boolean).join(' ');
}

// ---------- Excel ----------
async function liesExcel(b: Uint8Array, zip: Map<string, Eintrag>): Promise<Gelesenes> {
  const lies = async (name: string) => { const e = zip.get(name); return e ? alsXml(await packeAus(b, e)) : null; };
  const buch = await lies('xl/workbook.xml'), bez = await lies('xl/_rels/workbook.xml.rels'), woerter = await lies('xl/sharedStrings.xml'); if (!buch) throw kaputt();
  const reintext = (e: Element) => alleVon(e, 't').filter((t) => !t.closest('rPh')).map((t) => t.textContent).join(''), wort = woerter ? alleVon(woerter, 'si').map(reintext) : [];
  const stile = await lies('xl/styles.xml'), hervor = zellmarken(stile);
  const format = await zellformate(stile, alleVon(buch, 'workbookPr').some((x) => /^(?:1|true)$/.test(wert(x, 'date1904'))));
  const ziel = new Map(bez ? alleVon(bez, 'Relationship').map((r) => [wert(r, 'Id'), wert(r, 'Target')]) : []);
  const blaetter = alleVon(buch, 'sheet').filter((s) => wert(s, 'state') !== 'hidden').map((s) => ({ name: wert(s, 'name'), pfad: (ziel.get(wert(s, 'id')) ?? '').replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/') }));
  const voll: { name: string; text: string; marken: number }[] = [];
  for (const { name, pfad } of blaetter) {
    const d = await lies(pfad); if (!d) continue;
    const gitter: Zelle[][] = [];
    const zeilen = alleVon(d, 'row').map((r) => {
      const aus: string[] = [], an: boolean[] = [];
      for (const c of kinder(r, 'c')) {
        const spalte = [...(wert(c, 'r').match(/^[A-Z]+/)?.[0] ?? '')].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0) - 1, v = kinder(c, 'v')[0]?.textContent ?? '', art = wert(c, 't');
        const s = art === 's' ? wort[Number(v)] ?? '' : art === 'inlineStr' ? reintext(c) : art === 'b' ? (v === '1' ? T('wahr', 'true') : T('falsch', 'false')) : art === '' || art === 'n' ? format(v, Number(wert(c, 's') || 0)) : v;
        const hier = spalte >= 0 && spalte < 200 ? spalte : aus.length; aus[hier] = s; an[hier] = hervor(Number(wert(c, 's') || 0));
      }
      gitter.push(Array.from(aus, (s, i) => ({ s: (s ?? '').replace(/\s+/g, ' ').trim(), an: !!an[i] })));
      return Array.from(aus, (s) => { const x = (s ?? '').trim(); return /[\t\n"]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; }).join('\t').trimEnd();
    }).filter((s) => s.trim());
    const marken = markierteTabelle(gitter);
    if (zeilen.length) voll.push({ name, text: marken ? marken.map((m) => (m.option ? `- ${m.s}${m.an ? ' *' : ''}` : m.s)).join('\n') : zeilen.join('\n'), marken: marken?.filter((m) => m.an).length ?? 0 });
  }
  if (!voll.length) throw new DateiFehler(T('In dieser Tabelle steht nichts', 'This table is empty'), T('Prüf, ob es die richtige Datei ist.', 'Check whether it is the right file.'));
  return { text: voll[0].text, hinweis: [voll[0].marken ? T(`Fett oder farbig gesetzte Antworten (${voll[0].marken}) gelten als richtig.`, `Answers in bold or colour (${voll[0].marken}) count as correct.`) : '', voll.length > 1 ? T(`Gelesen wurde das Blatt „${voll[0].name}“. Die anderen Blätter kannst du kopieren und hier einfügen.`, `The sheet “${voll[0].name}” was read. You can copy the other sheets and paste them here.`) : ''].filter(Boolean).join(' ') };
}
const komma = (s: string) => s.replace('.', T(',', '.'));
/** Excel speichert 0,1 als 0.10000000000000001 */
const zahl = (v: string) => { const n = Number(v); return v && Number.isFinite(n) ? komma(String(Number(n.toPrecision(15)))) : v; };
const MONATE = () => T('Jänner Februar März April Mai Juni Juli August September Oktober November Dezember', 'January February March April May June July August September October November December').split(' ');
const TAGE = () => T('Sonntag Montag Dienstag Mittwoch Donnerstag Freitag Samstag', 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday').split(' ');
/** Formate, die Excel nur mit einer Nummer speichert */
const FEST = (): Record<number, string> => ({ 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 12: '# ?/?', 13: '# ??/??', 14: T('dd.mm.yyyy', 'dd/mm/yyyy'), 15: 'd. mmm yy', 16: 'd. mmm', 17: 'mmm yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: T('dd.mm.yyyy h:mm', 'dd/mm/yyyy h:mm'), 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss' });
/** Datum, Uhrzeit, Prozent und Brüche speichert Excel als nackte Zahl. Gelesen wird, was in der Zelle zu sehen ist. */
/** Ist eine Zelle fett, farbig geschrieben oder hinterlegt? */
function zellmarken(stile: Document | null): (stil: number) => boolean {
  if (!stile) return () => false;
  const liste = (n: string, k: string) => { const e = alleVon(stile, n)[0]; return e ? kinder(e, k) : []; }, bunt = (e?: Element) => !!e && /^(?!(..)\1\1$)[0-9a-f]{6}$/i.test(wert(e, 'rgb').slice(-6));
  const schrift = liste('fonts', 'font').map((f) => { const b = kinder(f, 'b')[0]; return (!!b && !/^(?:0|false)$/.test(wert(b))) || bunt(kinder(f, 'color')[0]); });
  const grund = liste('fills', 'fill').map((f) => { const p = kinder(f, 'patternFill')[0]; return !!p && wert(p, 'patternType') === 'solid' && bunt(kinder(p, 'fgColor')[0]); });
  const xfs = liste('cellXfs', 'xf').map((x) => !!schrift[Number(wert(x, 'fontId') || 0)] || !!grund[Number(wert(x, 'fillId') || 0)]);
  return (n) => !!xfs[n];
}
async function zellformate(stile: Document | null, ab1904: boolean): Promise<(v: string, stil: number) => string> {
  if (!stile) return zahl;
  const eigene = new Map(alleVon(stile, 'numFmt').map((f) => [wert(f, 'numFmtId'), wert(f, 'formatCode')])), xfs = alleVon(stile, 'cellXfs')[0], fest = FEST();
  const codes = xfs ? kinder(xfs, 'xf').map((x) => { const id = wert(x, 'numFmtId') || '0'; return eigene.get(id) ?? fest[+id] ?? ''; }) : [];
  return (v, stil) => {
    const n = Number(v), alle = codes[stil] ?? ''; if (!v || !Number.isFinite(n) || !alle || /^(?:General|@)$/i.test(alle)) return zahl(v);
    const teile = alle.split(';'), code = (n < 0 && teile[1]) || teile[0], ohne = code.replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?![hms]+\])[^\]]*\]/gi, '');
    if (/[dy]/i.test(ohne) || /[hs]/i.test(ohne) || /m{1,5}/i.test(ohne)) return alsDatum(n, code, ab1904);
    if (/\?\/|#\/|\/\s*(?:\?|\d)/.test(ohne)) return alsBruch(n, /\/\s*(\d+)/.exec(ohne)?.[1], (/\/\s*(\?+|#+)/.exec(ohne)?.[1].length ?? 1));
    if (!/[0#]/.test(ohne) || /E[+-]/i.test(ohne)) return zahl(v);
    const prozent = ohne.includes('%'), stellen = /\.([0#?]+)/.exec(ohne)?.[1] ?? '', w = prozent ? n * 100 : n;
    let s = Math.abs(w).toFixed(Math.min(10, stellen.length)); if (/[#?]$/.test(stellen)) s = s.replace(/\.?0+$/, '');
    const vorne = /(0+)(?:\.|[^0#,.]|$)/.exec(ohne.split('.')[0])?.[1].length ?? 1; if (!ohne.includes(',')) s = s.replace(/^\d+/, (x) => x.padStart(vorne, '0'));
    // Einheit hinter der Zahl: 0.00 "€" oder 0 "km"
    const einheit = code.replace(/\[\$([^\]-]*)[^\]]*\]/g, '"$1"').replace(/_.|\*./g, '').match(/[0#?](?:\s|%)*((?:"[^"]*"|\\.|[€$£°])+)[^0#]*$/)?.[1].replace(/["\\]/g, '').trim() ?? '';
    return `${w < 0 && Number(s) ? '-' : ''}${komma(s)}${prozent ? ' %' : ''}${einheit ? ` ${einheit}` : ''}`;
  };
}
function alsBruch(n: number, nenner: string | undefined, stellen: number): string {
  const a = Math.abs(n); let ganz = Math.floor(a), best = [0, 1, Infinity];
  for (const q of nenner ? [Number(nenner)] : Array.from({ length: 10 ** Math.min(stellen, 3) - 1 }, (_, i) => i + 1)) { const p = Math.round((a - ganz) * q), f = Math.abs(a - ganz - p / q); if (f < best[2] - 1e-9) best = [p, q, f]; }
  if (best[0] === best[1]) { ganz++; best[0] = 0; }
  return `${n < 0 ? '-' : ''}${best[0] ? `${ganz ? `${ganz} ` : ''}${best[0]}/${best[1]}` : ganz}`;
}
function alsDatum(n: number, roh: string, ab1904: boolean): string {
  const code = roh.replace(/:ss(?:\.0+)?/i, Math.round((n - Math.floor(n)) * 86400) % 60 === 0 && /h/i.test(roh) ? '' : '$&'); // 8:00 statt 8:00:00
  // Excel kennt einen 29. Februar 1900, den es nie gab
  const tag = Math.floor(n), d = new Date(Date.UTC(ab1904 ? 1904 : 1899, ab1904 ? 0 : 11, (ab1904 ? 1 : tag < 60 ? 31 : 30) + tag)), sek = Math.round((n - tag) * 86400), h = Math.floor(sek / 3600) % 24, mi = Math.floor(sek / 60) % 60, zwei = (x: number) => String(x).padStart(2, '0');
  const amPm = /AM\/PM|A\/P/i.test(code), teile = code.replace(/\[\$[^\]]*\]|\[(?![hms]+\])[^\]]*\]/gi, '').match(/"[^"]*"|\\.|\[[hms]+\]|AM\/PM|A\/P|d+|m+|y+|h+|s+(?:\.0+)?|_.|\*.|./gi) ?? [];
  const art = teile.map((x) => x[0].toLowerCase());
  const minute = (i: number) => { for (let j = i - 1; j >= 0; j--) { if ('hs['.includes(art[j])) return art[j] !== 's'; if ('dmy'.includes(art[j])) break; } for (let j = i + 1; j < art.length; j++) { if (art[j] === 's') return true; if ('dmyh'.includes(art[j])) break; } return false; };
  return teile.map((x, i) => {
    const k = x.length, c = art[i];
    if (c === '"') return x.slice(1, -1); if (c === '\\') return x.slice(1); if (c === '_' || c === '*') return '';
    if (/^\[h/i.test(x)) return String(Math.floor(n * 24 + 1e-6)); if (/^\[m/i.test(x)) return String(Math.floor(n * 1440 + 1e-6)); if (/^\[s/i.test(x)) return String(Math.round(n * 86400));
    if (/^(?:AM\/PM|A\/P)$/i.test(x)) return h < 12 ? 'AM' : 'PM';
    if (c === 'd') return k > 3 ? TAGE()[d.getUTCDay()] : k === 3 ? TAGE()[d.getUTCDay()].slice(0, T('2', '3') === '2' ? 2 : 3) : k === 2 ? zwei(d.getUTCDate()) : String(d.getUTCDate());
    if (c === 'y') return k > 2 ? String(d.getUTCFullYear()) : zwei(d.getUTCFullYear() % 100);
    if (c === 'm') return k < 3 && minute(i) ? (k === 2 ? zwei(mi) : String(mi)) : k > 3 ? MONATE()[d.getUTCMonth()] : k === 3 ? MONATE()[d.getUTCMonth()].slice(0, 3) : k === 2 ? zwei(d.getUTCMonth() + 1) : String(d.getUTCMonth() + 1);
    if (c === 'h') { const y = amPm ? h % 12 || 12 : h; return k > 1 ? zwei(y) : String(y); }
    if (c === 's') return zwei(sek % 60);
    return x;
  }).join('').trim();
}

// ---------- PDF ----------
interface Stueck { x: number; y: number; ende: number; hoehe: number; s: string }
async function liesPdf(b: ArrayBuffer): Promise<Gelesenes> {
  // Der PDF-Leser wiegt rund 1,5 MB und kommt nur, wenn jemand wirklich ein PDF öffnet
  const [pdf, helfer] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
  pdf.GlobalWorkerOptions.workerSrc = helfer.default;
  const auftrag = pdf.getDocument({ data: new Uint8Array(b), isEvalSupported: false, disableFontFace: true, verbosity: 0 });
  try {
    offenerKopf = null; const d = await auftrag.promise, seiten: string[] = [], bis = Math.min(d.numPages, 40); let bilder = 0;
    for (let i = 1; i <= bis; i++) {
      const s = await d.getPage(i), { items } = await s.getTextContent(), stuecke: Stueck[] = [];
      for (const it of items) if ('str' in it && it.str) { const [, , c, e, x, y] = it.transform as number[], h = Math.hypot(c, e) || it.height || 10; stuecke.push({ x, y, ende: x + it.width, hoehe: h, s: it.str }); }
      seiten.push(alsZeilen(stuecke, s.getViewport({ scale: 1 }).width));
      const { fnArray } = await s.getOperatorList().catch(() => ({ fnArray: [] as number[] })); bilder += fnArray.filter((f) => f === pdf.OPS.paintImageXObject || f === pdf.OPS.paintInlineImageXObject).length; s.cleanup();
    }
    const text = ohneWiederholtes(seiten).join('\n\n').trim();
    if (text.replace(/\s/g, '').length < 20 * Math.min(bis, 3)) throw new DateiFehler(T('In diesem PDF steckt kein Text', 'This PDF contains no text'), T('Es ist vermutlich ein Scan. Ein KI-Werkzeug kann ihn abschreiben.', 'It is probably a scan. An AI tool can transcribe it.'), true);
    return { text, hinweis: [d.numPages > bis ? T(`Gelesen wurden die ersten ${bis} von ${d.numPages} Seiten.`, `The first ${bis} of ${d.numPages} pages were read.`) : '', bilder ? bilderFehlen(bilder) : ''].filter(Boolean).join(' ') };
  } catch (e) {
    if (e instanceof DateiFehler) throw e;
    if ((e as Error)?.name === 'PasswordException') throw new DateiFehler(T('Dieses PDF ist mit einem Passwort geschützt', 'This PDF is protected with a password'), T('Speicher es ohne Passwort oder kopier den Text heraus.', 'Save it without a password or copy the text.'));
    throw kaputt();
  } finally { void auftrag.destroy(); }
}
// Tabelle „Aussage | richtig | falsch“: Ohne Linien sagt nur die Lage, unter welcher Überschrift ein Kreuz steht
const WAHR_KOPF = /^(?:richtig|wahr|stimmt|ja|true|right|correct|yes|r|w|t|j|y)$/i, FALSCH_KOPF = /^(?:falsch|unwahr|nein|false|wrong|incorrect|no|f|n)$/i, ANKREUZ = /^(?:\[?\s?[xX✓✔✗☒☑■●]\s?\]?|\[\s*\]|[☐□❑○◯⬜])$/;
interface Wort { x: number; ende: number; s: string }
const woerter = (r: Stueck[]): Wort[] => r.flatMap((s) => { const je = (s.ende - s.x) / (s.s.length || 1); return [...s.s.matchAll(/\[\s*\]|\S+/g)].map((m) => ({ x: s.x + m.index! * je, ende: s.x + (m.index! + m[0].length) * je, s: m[0] })); });
let offenerKopf: Stueck[] | null = null;
const mittig = (w: Wort) => (w.x + w.ende) / 2;
/** Liest ab dem Kopf r[ab] eine Ankreuztabelle. null: keine da */
function kreuztabelle(reihen: Stueck[][], ab: number): { zeilen: string[]; bis: number } | null {
  const k = woerter(reihen[ab]), b = k.pop(), a = k.pop(); if (!a || !b || k.length > 4 || reihen[ab].length < 2) return null;
  const um = FALSCH_KOPF.test(a.s) && WAHR_KOPF.test(b.s); if (!um && !(WAHR_KOPF.test(a.s) && FALSCH_KOPF.test(b.s))) return null;
  const [l, r] = [mittig(a), mittig(b)], breite = r - l, rand = l - breite * 0.5 - 2, hoehe = reihen[ab][0].hoehe, nr = /^(?:nr\.?|no\.?|#)$/i.test(k[0]?.s ?? '');
  const zeilen: { text: string; ende: number; marken: [string, string] }[] = [], spaltenEnde = Math.max(0, ...reihen.slice(ab + 1).flatMap((x) => woerter(x).filter((w) => w.x < rand && !ANKREUZ.test(w.s)).map((w) => w.ende)).filter((e) => e < l));
  let i = ab + 1;
  for (; i < reihen.length; i++) {
    const w = woerter(reihen[i]), marken = w.filter((x) => ANKREUZ.test(x.s) && x.x > rand), rest = w.filter((x) => !marken.includes(x)), da = zeilen[zeilen.length - 1];
    if (marken.length > 2 || marken.some((x) => mittig(x) > r + breite) || rest.some((x) => x.ende > l) || reihen[i - 1][0].y - reihen[i][0].y > hoehe * (marken.length ? 6 : 3.2)) break;
    const voll = !!da && (!!da.marken[0] || !!da.marken[1]), text = rest.map((x) => x.s).join(' ');
    // Umbrochene Zelle: Der Satz ist noch offen, und das nächste Wort hätte in die Zeile nicht mehr gepasst
    const weiter = !!da && !(marken.length && voll) && (!rest.length || (!/[.!?]["“”»]?$/.test(da.text) && !/^\(?\d{1,2}[.)]/.test(text) && da.ende + (rest[0].ende - rest[0].x) + hoehe * 0.25 > spaltenEnde - 1));
    const z = weiter ? da : { text: '', ende: 0, marken: ['', ''] as [string, string] }; if (!weiter) { if (!rest.length) break; zeilen.push(z); }
    if (text) { z.text = z.text ? `${z.text} ${text}`.replace(/([a-zäöüß])- (?=[a-zäöü])(?!(?:und|oder|als|sowie|bis|bzw|and|or)(?:\s|$))/, '$1') : text; z.ende = rest[rest.length - 1].ende; }
    for (const m of marken) z.marken[Math.abs(mittig(m) - l) <= Math.abs(mittig(m) - r) ? 0 : 1] = m.s;
  }
  if (!zeilen.some((z) => z.marken[0] || z.marken[1])) return null;
  return { bis: i, zeilen: [`Aussage\t${a.s}\t${b.s}`, ...zeilen.map((z) => `${nr ? z.text.replace(/^(\d{1,2})[.)]?\s+/, '$1. ') : z.text}\t${z.marken.join('\t')}`)] };
}
/** Fehlt einer Tabellenzeile eine Zelle, sagt die Lage, welche. Vorbild ist die vollste Zeile davor. */
function mitLeeren(zellen: Wort[], kopf: Wort[]): string {
  if (zellen.length < 2 || zellen.length >= kopf.length) return zellen.map((z) => z.s).join('\t');
  const wo = zellen.map((z) => { const d = kopf.map((k) => Math.min(Math.abs(k.x - z.x), Math.abs(mittig(k) - mittig(z)))); return d.indexOf(Math.min(...d)); });
  if (wo[0] !== 0 || wo.some((n, i) => i && n <= wo[i - 1])) return zellen.map((z) => z.s).join('\t');
  return kopf.map((_, i) => zellen[wo.indexOf(i)]?.s ?? '').join('\t').trimEnd();
}
/** Kopf- und Fußzeilen stehen auf jeder Seite. Sie bleiben nur beim ersten Mal, sonst landen sie mitten in einer Aufgabe. */
export function ohneWiederholtes(seiten: string[]): string[] {
  const da = new Set<string>(), kern = (s: string) => s.replace(/\b(seite|page|blatt|sheet)\s*\d+/gi, '$1').replace(/\b\d+\s*(?:\/|von|of)\s*\d+$/, '').replace(/ +/g, ' ').trim();
  return seiten.map((s) => {
    const z = s.split('\n'), voll = z.flatMap((x, i) => (x.trim() ? [i] : [])), rand = new Set([...voll.slice(0, 2), ...voll.slice(-2)]), neu: string[] = [];
    // Aufgaben und Antworten dürfen sich wiederholen
    const aus = z.filter((x, i) => { const k = kern(x); if (!rand.has(i) || k.length < 6 || /\t.{0,8}$|^(?:\(?\w{1,2}[.)]|[☐☒☑□•*-])|\?$|_{3,}/.test(k)) return true; if (da.has(k)) return false; neu.push(k); return true; });
    neu.forEach((k) => da.add(k)); return aus.join('\n').trim();
  });
}
/** Aus einzelnen Textstücken mit Lage werden Zeilen von oben nach unten. Zwei Spalten liest es nacheinander, breite Lücken werden Tabulatoren. */
export function alsZeilen(stuecke: Stueck[], breite: number): string {
  const echte = stuecke.filter((s) => s.s.trim()); if (!echte.length) return '';
  // Zwei Spalten: In der Mitte bleibt über die ganze Seite ein Streifen frei, links und rechts davon beginnen viele Zeilen
  const mitte = breite / 2, quer = echte.filter((s) => s.x < mitte - 6 && s.ende > mitte + 6), rechtsStart = echte.filter((s) => s.x >= mitte - 6 && !ANKREUZ.test(s.s.trim()));
  const spalten = rechtsStart.length > 12 && echte.length - rechtsStart.length > 12 && quer.length <= 2 && new Set(rechtsStart.map((s) => Math.round(s.x / 4))).size < rechtsStart.length / 3;
  if (spalten) {
    const kopf = quer.length ? Math.min(...quer.map((s) => s.y)) - 1 : Infinity, oben = echte.filter((s) => s.y >= kopf), rest = echte.filter((s) => s.y < kopf);
    return [oben, rest.filter((s) => s.x < mitte - 6), rest.filter((s) => s.x >= mitte - 6)].map(zeilenVon).filter(Boolean).join('\n\n');
  }
  return zeilenVon(echte);
}
/** Kleine Zeichen, die rechts an einem größeren hängen und höher oder tiefer sitzen: Hochzahl oder Index */
function hochUndTief(stuecke: Stueck[]): Stueck[] {
  const gross = stuecke.map((s) => ({ ...s })), aus: Stueck[] = [];
  for (const s of [...gross].sort((a, b) => a.x - b.x)) {
    const b = s.s.trim().length < 9 ? aus.find((g) => g.hoehe > s.hoehe * 1.2 && Math.abs(s.x - g.ende) < g.hoehe * 0.3 && s.y - g.y < g.hoehe * 0.75 && s.y - g.y > g.hoehe * -0.6 && Math.abs(s.y - g.y) > g.hoehe * 0.04) : undefined;
    if (b && s.s.trim()) { b.s = b.s.trimEnd() + (s.y > b.y ? hoch(s.s.trim()) : tief(s.s.trim())); b.ende = Math.max(b.ende, s.ende); } else aus.push(s);
  }
  return aus;
}
function zeilenVon(lose: Stueck[]): string {
  const stuecke = hochUndTief(lose);
  const reihen: Stueck[][] = [];
  for (const s of [...stuecke].sort((a, b) => b.y - a.y || a.x - b.x)) { const r = reihen[reihen.length - 1]; if (r && Math.abs(r[0].y - s.y) < Math.max(2.5, Math.min(r[0].hoehe, s.hoehe) * 0.45)) r.push(s); else reihen.push([s]); }
  for (const r of reihen) r.sort((a, b) => a.x - b.x);
  // Ankreuztabelle von der vorigen Seite: Der Kopf steht hier nicht noch einmal
  if (offenerKopf && reihen[0]?.length > 1 && reihen[0].slice(1).some((s) => ANKREUZ.test(s.s.trim()))) reihen.unshift(offenerKopf.map((s) => ({ ...s, y: reihen[0][0].y + s.hoehe * 1.5 })));
  offenerKopf = null;
  let aus = '', y = 0, vorherTabelle = false, kopf: Wort[] = [], fertigBis = 0;
  const abstaende = reihen.slice(1).map((r, i) => reihen[i][0].y - r[0].y).sort((a, b) => a - b), ueblich = abstaende[Math.floor(abstaende.length * 0.35)] || 14;
  // Umbrochene Tabellenzelle: Die Zeile beginnt genau unter einer Zelle, und dort war kein Platz mehr für ihr erstes Wort
  let letzte: Wort[] = [], letzteAb = 0, letzteText: string[] = [];
  const rechts = (x: number) => Math.max(0, ...reihen.flatMap((r) => (r.length > 1 ? r.filter((s) => Math.abs(s.x - x) < 4).map((s) => s.ende) : [])));
  const gehoertZu = (zellen: Wort[], abstand: number, hoehe: number): number[] | null => {
    if (!vorherTabelle || letzte.length < 2 || zellen.length > letzte.length || abstand > hoehe * 1.75) return null;
    const wo = zellen.map((z) => letzte.findIndex((l) => Math.abs(l.x - z.x) < 4)); if (wo.includes(-1) || wo.length === letzte.length) return null;
    return zellen.every((z, k) => {
      const l = letzte[wo[k]], je = (z.ende - z.x) / (z.s.length || 1), wort = (z.s.trim().split(/\s+/)[0]?.length ?? 1) * je;
      return !/^(?:\(?\w{1,2}[.)]\s|[☐□○•*-]\s)/.test(z.s) && l.ende + wort + hoehe * 0.25 > rechts(l.x) - 2;
    }) ? wo : null;
  };
  reihen.forEach((r, i) => {
    if (i < fertigBis) return;
    const kreuze = kreuztabelle(reihen, i);
    if (kreuze) {
      aus += `${i ? '\n\n' : ''}${kreuze.zeilen.join('\n')}\n`; fertigBis = kreuze.bis; y = reihen[kreuze.bis - 1][0].y; vorherTabelle = false; kopf = [];
      if (reihen.length - kreuze.bis < 3) offenerKopf = r; // dahinter kommt höchstens eine Fußzeile
      return;
    }
    const zellen: Wort[] = [];
    for (const s of r) {
      const z = zellen[zellen.length - 1], luecke = z ? s.x - z.ende : 0;
      if (!z || luecke > s.hoehe * 2.2) { if (s.s.trim()) zellen.push({ x: s.x, ende: s.ende, s: s.s }); continue; }
      z.s += (luecke > s.hoehe * 0.16 && !/\s$/.test(z.s) && !/^\s/.test(s.s) ? ' ' : '') + s.s; z.ende = Math.max(z.ende, s.ende);
    }
    const wo = i ? gehoertZu(zellen, y - r[0].y, r[0].hoehe) : null;
    if (wo) {
      wo.forEach((n, k) => { const sp = letzteText.length === letzte.length ? n : letzteText.findIndex((t) => t === letzte[n].s.trim()); if (sp >= 0) letzteText[sp] = `${letzteText[sp]} ${zellen[k].s.trim()}`.replace(/([a-zäöüß])- (?=[a-zäöü])(?!(?:und|oder|als|sowie|bis|bzw|and|or)(?:\s|$))/, '$1'); else letzteText.push(zellen[k].s.trim()); letzte[n].ende = zellen[k].ende; letzte[n].s = letzteText[sp] ?? letzte[n].s; });
      aus = aus.slice(0, letzteAb) + letzteText.join('\t'); y = r[0].y; return;
    }
    // Tabellenzeilen stehen oft weit auseinander und gehören trotzdem zusammen
    const tabelle = zellen.length > 1; if (i) aus += y - r[0].y > ueblich * (tabelle && vorherTabelle ? 3 : 1.45) ? '\n\n' : '\n';
    if (!tabelle) kopf = []; else if (!vorherTabelle || zellen.length > kopf.length) kopf = zellen;
    letzteAb = aus.length; aus += mitLeeren(zellen, kopf).trim(); letzte = zellen; letzteText = aus.slice(letzteAb).split('\t').map((s) => s.trim()); y = r[0].y; vorherTabelle = tabelle;
  });
  return aus;
}

// ---------- Eingang ----------
export async function liesDokument(f: File): Promise<Gelesenes> {
  if (f.size > GROESSE) throw new DateiFehler(T('Diese Datei ist zu groß', 'This file is too large'), T('Kopier nur den Teil mit den Aufgaben und füg ihn hier ein.', 'Copy only the part with the tasks and paste it here.'));
  const b = await f.arrayBuffer().catch(() => { throw kaputt(); }), u = new Uint8Array(b), anfang = String.fromCharCode(...u.subarray(0, 8));
  if (!u.length) throw new DateiFehler(T('Diese Datei ist leer', 'This file is empty'), '');
  let g: Gelesenes;
  if (anfang.includes('%PDF')) g = await liesPdf(b);
  else if (anfang.startsWith('PK')) {
    try {
      const zip = inhaltsverzeichnis(u);
      if (zip.has('word/document.xml')) g = await liesWord(u, zip);
      else if (zip.has('xl/workbook.xml')) g = await liesExcel(u, zip);
      else throw new DateiFehler(T('Dieses Format kennt die Werkstatt nicht', 'The workshop does not know this format'), T('Word, Excel, PDF, CSV und Text gehen. Oder kopier den Inhalt und füg ihn hier ein.', 'Word, Excel, PDF, CSV and text work. Or copy the content and paste it here.'));
    } catch (e) { throw e instanceof DateiFehler ? e : kaputt(); }
  } else if (anfang.startsWith('{\\rtf')) throw new DateiFehler(T('Das Format Rich Text (.rtf) liest die Werkstatt nicht', 'The workshop does not read rich text (.rtf)'), T('Öffne die Datei in Word und speicher sie als .docx. Oder kopier den Text und füg ihn hier ein.', 'Open the file in Word and save it as .docx. Or copy the text and paste it here.'));
  else if (u[0] === 0xd0 && u[1] === 0xcf) throw new DateiFehler(T('Diese Datei ist im alten Office-Format oder hat ein Passwort', 'This file is in an old Office format or has a password'), T('Öffne sie in Word oder Excel und speicher sie ohne Passwort als .docx oder .xlsx.', 'Open it in Word or Excel and save it without a password as .docx or .xlsx.'));
  else if (/^image\//.test(f.type) || /\.(?:jpe?g|png|heic|webp|gif)$/i.test(f.name)) throw new DateiFehler(T('Aus einem Bild liest die Werkstatt keinen Text', 'The workshop cannot read text from a picture'), T('Ein KI-Werkzeug kann das Blatt abschreiben und umwandeln.', 'An AI tool can transcribe and convert the worksheet.'), true);
  else {
    let s = new TextDecoder(u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(b);
    if (s.includes('\ufffd')) s = new TextDecoder('windows-1252').decode(b); // Excel speichert CSV oft ohne UTF-8
    if (/[\u0000-\u0008]/.test(s.slice(0, 4000))) throw kaputt();
    // Excel trennt CSV im Deutschen mit Strichpunkt. Mit Tabulatoren erkennt der Leser die Tabelle immer.
    if (/\.csv$/i.test(f.name) || f.type === 'text/csv') { const { data } = Papa.parse<string[]>(s.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' }); if (data.length && data.every((z) => z.length > 1)) s = Papa.unparse(data, { delimiter: '\t', newline: '\n' }); }
    g = { text: s, hinweis: '' };
  }
  const text = g.text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').replace(/^(?:[^\S\n]*\n)+/, '').trimEnd(); // ein Tabulator am Anfang ist eine leere Zelle
  if (!text) throw new DateiFehler(T('In dieser Datei steht kein Text', 'There is no text in this file'), T('Prüf, ob es die richtige Datei ist.', 'Check whether it is the right file.'));
  if (text.length > TEXT) throw new DateiFehler(T('Diese Datei ist zu lang', 'This file is too long'), T('Kopier nur den Teil mit den Aufgaben und füg ihn hier ein.', 'Copy only the part with the tasks and paste it here.'));
  return { text, hinweis: g.hinweis };
}
