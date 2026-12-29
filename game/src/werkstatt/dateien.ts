// Liest Dateien der Lehrkräfte als Text: Word, Excel, PDF, CSV und Klartext. Alles passiert im Browser, nichts wird hochgeladen.
// Der Text geht danach denselben Weg wie eingefügtes Material (aufgaben/lesen.ts).

import Papa from 'papaparse';
import { l } from '../i18n';

const T = (de: string, en: string) => l({ de, en });
export const DATEIARTEN = '.docx,.pdf,.xlsx,.csv,.tsv,.txt,.md,.json,application/json,application/pdf,text/csv,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Eine Datei, aus der sich nichts lesen lässt. ki: Ein KI-Werkzeug könnte helfen (Scan, Foto) */
export class DateiFehler extends Error { constructor(public titel: string, public hilfe: string, public ki = false) { super(titel); } }
export interface Gelesenes { text: string; /** was die Lehrperson wissen soll */ hinweis: string }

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

// ---------- Word ----------
interface Absatz { text: string; liste: string; hervor: boolean }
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
  const text = (e: Element): string => { let s = ''; for (const k of e.children) switch (k.localName) {
    case 't': s += k.textContent; break; case 'tab': s += '\t'; break; case 'br': case 'cr': s += '\n'; break; case 'noBreakHyphen': s += '-'; break;
    case 'sym': s += /^F0(?:A8|6F|71|2A)$/i.test(wert(k, 'char')) ? '☐' : /^F0(?:FE|FC|52|54)$/i.test(wert(k, 'char')) ? '☑' : ''; break;
    case 'del': case 'pPr': case 'rPr': case 'instrText': case 'Fallback': case 'moveFrom': break; case 'txbxContent': s += `\n${bloecke(k).map((a) => a.text).join('\n')}\n`; break; default: s += text(k); } return s; };
  const absatz = (p: Element): Absatz => {
    const pr = kinder(p, 'pPr')[0], num = pr && (kinder(pr, 'numPr')[0] ?? ausVorlage(wert(kinder(pr, 'pStyle')[0]))), id = num ? wert(kinder(num, 'numId')[0]) : '', stufe = num ? wert(kinder(num, 'ilvl')[0]) || '0' : '0', k = `${id}/${stufe}`;
    let liste = '';
    if (id && id !== '0') {
      const f = art.get(k) || 'bullet', n = (zaehler.get(k) ?? (start.get(k) ?? 1) - 1) + 1; zaehler.set(k, n);
      for (const x of zaehler.keys()) if (x.startsWith(`${id}/`) && Number(x.split('/')[1]) > Number(stufe)) zaehler.delete(x);
      liste = /letter/i.test(f) && n <= 26 ? `${String.fromCharCode((/upper/i.test(f) ? 64 : 96) + n)}) ` : /decimal/i.test(f) ? `${n}. ` : '- ';
    }
    // Fett oder farbig hinterlegt über den ganzen Absatz: So markieren viele Lehrkräfte die richtige Antwort
    const laeufe = alleVon(p, 'r').filter((r) => text(r).trim());
    const an = (r: Element) => { const q = kinder(r, 'rPr')[0]; if (!q) return false; const fett = kinder(q, 'b')[0], hell = kinder(q, 'highlight')[0], fuell = kinder(q, 'shd')[0]; return (!!fett && !/^(?:0|false)$/.test(wert(fett))) || (!!hell && wert(hell) !== 'none') || (!!fuell && !/^(?:auto|ffffff)?$/i.test(wert(fuell, 'fill'))); };
    return { text: text(p).trimEnd(), liste, hervor: laeufe.length > 0 && laeufe.every(an) };
  };
  function tabelle(tbl: Element): Absatz[] {
    const zeilen = kinder(tbl, 'tr').map((tr) => kinder(tr, 'tc').map((tc) => bloecke(tc).map((a) => a.liste + a.text).join('\n').trim()));
    // Eine Tabelle mit einer Spalte ist meist nur ein Rahmen
    if (zeilen.every((z) => z.length < 2)) return zeilen.flat().flatMap((s) => s.split('\n')).map((s) => ({ text: s, liste: '', hervor: false }));
    return [{ text: '', liste: '', hervor: false }, ...zeilen.map((z) => ({ text: z.map((s) => s.replace(/\s+/g, ' ')).join('\t'), liste: '', hervor: false })), { text: '', liste: '', hervor: false }];
  }
  function bloecke(e: Element): Absatz[] { return [...e.children].flatMap((k) => k.localName === 'p' ? [absatz(k)] : k.localName === 'tbl' ? tabelle(k) : ['sdt', 'sdtContent', 'ins', 'customXml', 'smartTag'].includes(k.localName) ? bloecke(k) : []); }
  const koerper = alleVon(xml, 'body')[0]; if (!koerper) throw kaputt();
  const z = bloecke(koerper), hinweis = setzeSterne(z);
  return { text: z.map((a) => a.liste + a.text).join('\n'), hinweis };
}
const OPTION = /^(?:[-–•*☐□]\s*|\(?[a-hA-H]\s?[).]\s+)\S/;
/** Steht in einer Reihe von Antworten nicht jede, aber mindestens eine fett oder markiert, bekommt sie einen Stern. */
function setzeSterne(z: Absatz[]): string {
  let n = 0;
  for (let i = 0; i < z.length; i++) {
    const ist = (a?: Absatz) => !!a && OPTION.test(a.liste + a.text); if (!ist(z[i])) continue;
    let j = i; while (ist(z[j])) j++;
    const reihe = z.slice(i, j), an = reihe.filter((a) => a.hervor);
    if (reihe.length > 1 && an.length && an.length < reihe.length && !reihe.some((a) => /\*\s*$/.test(a.text))) for (const a of an) { a.text += ' *'; n++; }
    i = j;
  }
  return n ? T(`${n === 1 ? 'Eine fett gesetzte oder markierte Antwort gilt' : `${n} fett gesetzte oder markierte Antworten gelten`} als richtig.`, `${n === 1 ? 'One bold or highlighted answer counts' : `${n} bold or highlighted answers count`} as correct.`) : '';
}

// ---------- Excel ----------
async function liesExcel(b: Uint8Array, zip: Map<string, Eintrag>): Promise<Gelesenes> {
  const lies = async (name: string) => { const e = zip.get(name); return e ? alsXml(await packeAus(b, e)) : null; };
  const buch = await lies('xl/workbook.xml'), bez = await lies('xl/_rels/workbook.xml.rels'), woerter = await lies('xl/sharedStrings.xml'); if (!buch) throw kaputt();
  const reintext = (e: Element) => alleVon(e, 't').filter((t) => !t.closest('rPh')).map((t) => t.textContent).join(''), wort = woerter ? alleVon(woerter, 'si').map(reintext) : [];
  const ziel = new Map(bez ? alleVon(bez, 'Relationship').map((r) => [wert(r, 'Id'), wert(r, 'Target')]) : []);
  const blaetter = alleVon(buch, 'sheet').filter((s) => wert(s, 'state') !== 'hidden').map((s) => ({ name: wert(s, 'name'), pfad: (ziel.get(wert(s, 'id')) ?? '').replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/') }));
  const voll: { name: string; text: string }[] = [];
  for (const { name, pfad } of blaetter) {
    const d = await lies(pfad); if (!d) continue;
    const zeilen = alleVon(d, 'row').map((r) => {
      const aus: string[] = [];
      for (const c of kinder(r, 'c')) {
        const spalte = [...(wert(c, 'r').match(/^[A-Z]+/)?.[0] ?? '')].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0) - 1, v = kinder(c, 'v')[0]?.textContent ?? '', art = wert(c, 't');
        const s = art === 's' ? wort[Number(v)] ?? '' : art === 'inlineStr' ? reintext(c) : art === 'b' ? (v === '1' ? T('wahr', 'true') : T('falsch', 'false')) : art === '' || art === 'n' ? zahl(v) : v;
        if (spalte >= 0 && spalte < 200) aus[spalte] = s; else aus.push(s);
      }
      return Array.from(aus, (s) => { const x = (s ?? '').trim(); return /[\t\n"]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; }).join('\t').trimEnd();
    }).filter((s) => s.trim());
    if (zeilen.length) voll.push({ name, text: zeilen.join('\n') });
  }
  if (!voll.length) throw new DateiFehler(T('In dieser Tabelle steht nichts', 'This table is empty'), T('Prüf, ob es die richtige Datei ist.', 'Check whether it is the right file.'));
  return { text: voll[0].text, hinweis: voll.length > 1 ? T(`Gelesen wurde das Blatt „${voll[0].name}“. Die anderen Blätter kannst du kopieren und hier einfügen.`, `The sheet “${voll[0].name}” was read. You can copy the other sheets and paste them here.`) : '' };
}
/** Excel speichert 0,1 als 0.10000000000000001 */
const zahl = (v: string) => { const n = Number(v); return v && Number.isFinite(n) ? String(Number(n.toPrecision(15))).replace('.', T(',', '.')) : v; };

// ---------- PDF ----------
interface Stueck { x: number; y: number; ende: number; hoehe: number; s: string }
async function liesPdf(b: ArrayBuffer): Promise<Gelesenes> {
  // Der PDF-Leser wiegt rund 1,5 MB und kommt nur, wenn jemand wirklich ein PDF öffnet
  const [pdf, helfer] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
  pdf.GlobalWorkerOptions.workerSrc = helfer.default;
  const auftrag = pdf.getDocument({ data: new Uint8Array(b), isEvalSupported: false, disableFontFace: true, verbosity: 0 });
  try {
    const d = await auftrag.promise, seiten: string[] = [], bis = Math.min(d.numPages, 40);
    for (let i = 1; i <= bis; i++) {
      const s = await d.getPage(i), { items } = await s.getTextContent(), stuecke: Stueck[] = [];
      for (const it of items) if ('str' in it && it.str) { const [, , c, e, x, y] = it.transform as number[], h = Math.hypot(c, e) || it.height || 10; stuecke.push({ x, y, ende: x + it.width, hoehe: h, s: it.str }); }
      seiten.push(alsZeilen(stuecke, s.getViewport({ scale: 1 }).width)); s.cleanup();
    }
    const text = seiten.join('\n\n').trim();
    if (text.replace(/\s/g, '').length < 20 * Math.min(bis, 3)) throw new DateiFehler(T('In diesem PDF steckt kein Text', 'This PDF contains no text'), T('Es ist vermutlich ein Scan. Ein KI-Werkzeug kann ihn abschreiben.', 'It is probably a scan. An AI tool can transcribe it.'), true);
    return { text, hinweis: d.numPages > bis ? T(`Gelesen wurden die ersten ${bis} von ${d.numPages} Seiten.`, `The first ${bis} of ${d.numPages} pages were read.`) : '' };
  } catch (e) {
    if (e instanceof DateiFehler) throw e;
    if ((e as Error)?.name === 'PasswordException') throw new DateiFehler(T('Dieses PDF ist mit einem Passwort geschützt', 'This PDF is protected with a password'), T('Speicher es ohne Passwort oder kopier den Text heraus.', 'Save it without a password or copy the text.'));
    throw kaputt();
  } finally { void auftrag.destroy(); }
}
/** Aus einzelnen Textstücken mit Lage werden Zeilen von oben nach unten. Zwei Spalten liest es nacheinander, breite Lücken werden Tabulatoren. */
export function alsZeilen(stuecke: Stueck[], breite: number): string {
  const echte = stuecke.filter((s) => s.s.trim()); if (!echte.length) return '';
  // Zwei Spalten: In der Mitte bleibt über die ganze Seite ein Streifen frei, links und rechts davon beginnen viele Zeilen
  const mitte = breite / 2, quer = echte.filter((s) => s.x < mitte - 6 && s.ende > mitte + 6), rechtsStart = echte.filter((s) => s.x >= mitte - 6);
  const spalten = rechtsStart.length > 12 && echte.length - rechtsStart.length > 12 && quer.length <= 2 && new Set(rechtsStart.map((s) => Math.round(s.x / 4))).size < rechtsStart.length / 3;
  if (spalten) {
    const kopf = quer.length ? Math.min(...quer.map((s) => s.y)) - 1 : Infinity, oben = echte.filter((s) => s.y >= kopf), rest = echte.filter((s) => s.y < kopf);
    return [oben, rest.filter((s) => s.x < mitte - 6), rest.filter((s) => s.x >= mitte - 6)].map(zeilenVon).filter(Boolean).join('\n\n');
  }
  return zeilenVon(echte);
}
function zeilenVon(stuecke: Stueck[]): string {
  const reihen: Stueck[][] = [];
  for (const s of [...stuecke].sort((a, b) => b.y - a.y || a.x - b.x)) { const r = reihen[reihen.length - 1]; if (r && Math.abs(r[0].y - s.y) < Math.max(2.5, Math.min(r[0].hoehe, s.hoehe) * 0.45)) r.push(s); else reihen.push([s]); }
  let aus = '', y = 0, vorherTabelle = false;
  const abstaende = reihen.slice(1).map((r, i) => reihen[i][0].y - r[0].y).sort((a, b) => a - b), ueblich = abstaende[Math.floor(abstaende.length * 0.35)] || 14;
  reihen.forEach((r, i) => {
    r.sort((a, b) => a.x - b.x);
    let z = '', ende = r[0].x;
    for (const s of r) { const luecke = s.x - ende; if (z) z += luecke > s.hoehe * 2.2 ? '\t' : luecke > s.hoehe * 0.16 && !/\s$/.test(z) && !/^\s/.test(s.s) ? ' ' : ''; z += s.s; ende = Math.max(ende, s.ende); }
    // Tabellenzeilen stehen oft weit auseinander und gehören trotzdem zusammen
    const tabelle = z.includes('\t'); if (i) aus += y - r[0].y > ueblich * (tabelle && vorherTabelle ? 3 : 1.45) ? '\n\n' : '\n';
    aus += z.trim(); y = r[0].y; vorherTabelle = tabelle;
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
  } else if (u[0] === 0xd0 && u[1] === 0xcf) throw new DateiFehler(T('Das ist ein altes Office-Format', 'This is an old Office format'), T('Speicher die Datei in Word als .docx oder in Excel als .xlsx.', 'Save the file as .docx in Word or .xlsx in Excel.'));
  else if (/^image\//.test(f.type) || /\.(?:jpe?g|png|heic|webp|gif)$/i.test(f.name)) throw new DateiFehler(T('Aus einem Bild liest die Werkstatt keinen Text', 'The workshop cannot read text from a picture'), T('Ein KI-Werkzeug kann das Blatt abschreiben und umwandeln.', 'An AI tool can transcribe and convert the worksheet.'), true);
  else {
    let s = new TextDecoder(u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(b);
    if (s.includes('\ufffd')) s = new TextDecoder('windows-1252').decode(b); // Excel speichert CSV oft ohne UTF-8
    if (/[\u0000-\u0008]/.test(s.slice(0, 4000))) throw kaputt();
    // Excel trennt CSV im Deutschen mit Strichpunkt. Mit Tabulatoren erkennt der Leser die Tabelle immer.
    if (/\.csv$/i.test(f.name) || f.type === 'text/csv') { const { data } = Papa.parse<string[]>(s.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' }); if (data.length && data.every((z) => z.length > 1)) s = Papa.unparse(data, { delimiter: '\t', newline: '\n' }); }
    g = { text: s, hinweis: '' };
  }
  const text = g.text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();
  if (!text) throw new DateiFehler(T('In dieser Datei steht kein Text', 'There is no text in this file'), T('Prüf, ob es die richtige Datei ist.', 'Check whether it is the right file.'));
  if (text.length > TEXT) throw new DateiFehler(T('Diese Datei ist zu lang', 'This file is too long'), T('Kopier nur den Teil mit den Aufgaben und füg ihn hier ein.', 'Copy only the part with the tasks and paste it here.'));
  return { text, hinweis: g.hinweis };
}
