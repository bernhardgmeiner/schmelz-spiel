// Lädt die Aufgabentabelle (CSV) und die Dialogtabelle.
// Quelle ist entweder eine lokale Datei in public/daten/ oder ein als CSV
// veröffentlichtes Google Sheet (Adresse in public/daten/einstellungen.json).

import Papa from 'papaparse';
import { leseStufe, type Stufe } from './stufe';

export type AufgabenTyp =
  | 'multiple_choice'
  | 'wahr_falsch'
  | 'lueckentext'
  | 'zuordnen'
  | 'reihenfolge'
  | 'zahl'
  | 'bild_klick'
  | 'dialog';

export interface Aufgabe {
  id: string;
  pakete: string[];
  fach: string;
  sprache: string;
  typ: AufgabenTyp;
  ort: string;
  figur: string;
  frage: string;
  antworten: string[];
  richtig: string[];
  medien: string;
  hinweis: string;
  punkte: number;
  quelle: string;
  /** freiwillige Spalten: Überschrift und Erklärung nach dem Lösen */
  titel: string;
  wissen: string;
  /** freiwillige Spalte, nur im Abenteuer: Fassung für Unter- oder Oberstufe, leer = für beide */
  stufe: Stufe;
  /** freiwillige Spalte bei Zahlen: steht neben dem Eingabefeld */
  einheit?: string;
  /** Fassung für die englische Oberfläche aus den Spalten titel_en, frage_en …; nur ausgefüllte Felder */
  en?: Partial<Aufgabe>;
}

/** Die Aufgabe in der Sprache der Oberfläche. Kennung und Punkte bleiben, der Spielstand merkt davon nichts. */
export const inSprache = (a: Aufgabe, sprache: string): Aufgabe => (sprache === 'en' && a.en ? { ...a, ...a.en, sprache: 'en' } : a);

export interface DialogSchritt {
  dialog: string;
  schritt: string;
  sprecher: string;
  text: string;
  optionen: { text: string; richtig: boolean; weiter: string }[];
  hinweis: string;
  /** nächster Schritt, wenn es nichts auszuwählen gibt */
  danach?: string;
}

export interface Einstellungen {
  aufgabenQuelle: string;
  dialogQuelle: string;
}

export type Zeile = Record<string, string>;
export const SPALTEN = ['id', 'paket', 'fach', 'sprache', 'typ', 'ort', 'figur', 'titel', 'frage', 'antworten', 'richtig', 'medien', 'hinweis', 'wissen', 'punkte', 'quelle'];
/** Entwurf aus der Aufgaben-Werkstatt, spielbar mit ?paket=probe */
export const PROBE = 'probe', ENTWURF = 'schmelz:werkstatt';

/** Die Reihenfolge steht in Quest-Links: nur hinten ergänzen. */
export const TYPEN: AufgabenTyp[] = [
  'multiple_choice', 'wahr_falsch', 'lueckentext', 'zuordnen',
  'reihenfolge', 'zahl', 'bild_klick', 'dialog',
];

function liste(s: string | undefined): string[] {
  return (s ?? '').split('|').map((x) => x.trim()).filter((x) => x !== '');
}

async function ladeCsv(url: string): Promise<Record<string, string>[]> {
  const antwort = await fetch(url, { cache: 'no-cache' });
  if (!antwort.ok) throw new Error(`${url}: ${antwort.status}`);
  const text = await antwort.text();
  return leseCsv(text);
}

export function leseCsv(text: string): Zeile[] {
  const erg = Papa.parse<Zeile>(text.replace(/^\uFEFF/, '').normalize('NFC'), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
    // Das Hochkomma setzt der Export vor Formelzeichen, damit Excel sie nicht ausführt
    transform: (w) => w.replace(/^'(?=[=+\-@])/, ''),
  });
  return erg.data;
}

function basis(pfad: string): string {
  // relative Pfade beziehen sich auf den Spielordner
  return /^https?:/.test(pfad) ? pfad : new URL(pfad, document.baseURI).href;
}

export async function ladeEinstellungen(): Promise<Einstellungen> {
  const standard = { aufgabenQuelle: 'daten/aufgaben.csv', dialogQuelle: 'daten/dialoge.csv' };
  try {
    const r = await fetch(basis('daten/einstellungen.json'), { cache: 'no-cache' });
    if (!r.ok) return standard;
    const e = await r.json();
    return {
      aufgabenQuelle: e.aufgabenQuelle || standard.aufgabenQuelle,
      dialogQuelle: e.dialogQuelle || standard.dialogQuelle,
    };
  } catch {
    return standard;
  }
}

export async function ladeAufgaben(quelle: string): Promise<{ aufgaben: Aufgabe[]; warnungen: string[] }> {
  return leseAufgaben(await ladeCsv(basis(quelle)));
}

export const ladeZeilen = (quelle: string): Promise<Zeile[]> => ladeCsv(basis(quelle));

export function ladeEntwurf(): Zeile[] {
  try { const z = JSON.parse(localStorage.getItem(ENTWURF) || '[]'); return Array.isArray(z) ? z : []; } catch { return []; }
}

export function leseAufgaben(zeilen: Zeile[]): { aufgaben: Aufgabe[]; warnungen: string[] } {
  const aufgaben: Aufgabe[] = [];
  const warnungen: string[] = [];
  const ids = new Set<string>();
  zeilen.forEach((z, i) => {
    const id = (z.id ?? '').trim();
    const typ = (z.typ ?? '').trim().toLowerCase() as AufgabenTyp;
    if (!id) return; // leere Zeile
    if (ids.has(id)) { warnungen.push(`Zeile ${i + 2}: id "${id}" doppelt`); return; }
    if (!TYPEN.includes(typ)) { warnungen.push(`Zeile ${i + 2}: unbekannter Typ "${z.typ}"`); return; }
    ids.add(id);
    aufgaben.push({
      id,
      pakete: (z.paket ?? '').split(',').map((p) => p.trim().toLowerCase()).filter(Boolean),
      fach: (z.fach ?? '').trim(),
      sprache: (z.sprache ?? '').trim(),
      typ,
      ort: (z.ort ?? '').trim(),
      figur: (z.figur ?? '').trim(),
      frage: (z.frage ?? '').trim(),
      antworten: liste(z.antworten),
      richtig: liste(z.richtig),
      medien: (z.medien ?? '').trim(),
      hinweis: (z.hinweis ?? '').trim(),
      punkte: Math.max(1, parseInt(z.punkte ?? '', 10) || 10),
      quelle: (z.quelle ?? '').trim(),
      titel: (z.titel ?? '').trim(),
      wissen: (z.wissen ?? '').trim(),
      stufe: leseStufe(z.stufe),
      ...((z.einheit ?? '').trim() ? { einheit: z.einheit.trim() } : {}),
      ...((z.frage_en ?? '').trim() ? { en: leseEnglisch(z) } : {}),
    });
  });
  return { aufgaben, warnungen };
}

function leseEnglisch(z: Zeile): Partial<Aufgabe> {
  const en: Partial<Aufgabe> = {};
  for (const k of ['titel', 'frage', 'hinweis', 'wissen', 'medien', 'einheit'] as const) { const w = (z[`${k}_en`] ?? '').trim(); if (w) en[k] = w; }
  for (const k of ['antworten', 'richtig'] as const) { const w = liste(z[`${k}_en`]); if (w.length) en[k] = w; }
  return en;
}

export async function ladeDialoge(quelle: string): Promise<Map<string, DialogSchritt[]>> {
  const karte = new Map<string, DialogSchritt[]>();
  let zeilen: Record<string, string>[] = [];
  try { zeilen = await ladeCsv(basis(quelle)); } catch { return karte; }
  for (const z of zeilen) {
    const dialog = (z.dialog ?? '').trim();
    if (!dialog) continue;
    // Optionen: "*richtige Antwort>nächster Schritt | falsche Antwort"
    const optionen = liste(z.optionen).map((o) => {
      const richtig = o.startsWith('*');
      const [text, weiter] = o.replace(/^\*/, '').split('>');
      return { text: text.trim(), richtig, weiter: (weiter ?? '').trim() };
    });
    const schritt: DialogSchritt = {
      dialog,
      schritt: (z.schritt ?? '').trim(),
      sprecher: (z.sprecher ?? '').trim(),
      text: (z.text ?? '').trim(),
      optionen,
      hinweis: (z.hinweis ?? '').trim(),
    };
    if (!karte.has(dialog)) karte.set(dialog, []);
    karte.get(dialog)!.push(schritt);
  }
  for (const [name, schritte] of karte) for (const s of schritte) for (const o of s.optionen) {
    if (o.richtig && !schritte.some((x) => x.schritt === o.weiter)) console.warn('[Dialoge]', `${name}, Schritt ${s.schritt}: Nach „${o.text}“ fehlt der nächste Schritt, das Gespräch endet dort.`);
  }
  return karte;
}

/** Gespräch, das ganz in der Aufgabe steht: „Name: Satz“, „*richtige Antwort“, „-falsche Antwort“. */
export function gespraechAus(a: Aufgabe): DialogSchritt[] {
  const s: DialogSchritt[] = [];
  let sprecher = a.figur;
  for (const e of a.antworten) {
    if (/^[*-]/.test(e) && s.length) { s[s.length - 1].optionen.push({ text: e.slice(1).trim(), richtig: e[0] === '*', weiter: '' }); continue; }
    const m = /^([^:]{1,24}):\s*(.*)$/.exec(e);
    if (m) sprecher = m[1].trim();
    s.push({ dialog: a.id, schritt: String(s.length + 1), sprecher, text: m ? m[2] : e, optionen: [], hinweis: a.hinweis });
  }
  s.forEach((x, i) => { const n = s[i + 1]?.schritt ?? ''; x.optionen.forEach((o) => { o.weiter = n; }); if (!x.optionen.length) x.danach = n; });
  return s;
}

export function aufgabenFuerPaket(alle: Aufgabe[], paket: string): Aufgabe[] {
  return alle.filter((a) => a.pakete.includes(paket));
}

export function medienUrl(datei: string): string {
  if (datei.startsWith('data:image/')) return datei;
  return basis(/^https?:/.test(datei) ? datei : `medien/${datei}`);
}
