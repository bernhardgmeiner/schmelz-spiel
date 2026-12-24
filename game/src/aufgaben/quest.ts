// Eine Quest ist das eigene Material einer Lehrperson: Titel, Begrüßung, Schlusssatz und bis zu 40 Aufgaben.
// Sie kommt aus einem Link oder einer Datei und gilt deshalb als unvertrauenswürdig:
// bereinige() lässt nur bekannte Felder, erlaubte Adressen und begrenzte Mengen durch.

import { SPALTEN, TYPEN, type AufgabenTyp, type Zeile } from './daten';

export interface Quest {
  /** kurze zufällige Kennung; steht im Abschlusscode und trennt die Spielstände */
  id: string;
  titel: string;
  gruss: string;
  schluss: string;
  art: 'geschichte' | 'stationen';
  zeilen: Zeile[];
  /** Adresse eines veröffentlichten Google Sheets; dann kommen die Aufgaben beim Start von dort */
  tabelle: string;
  /** Zeitpunkt der letzten Änderung (nur im eigenen Browser) */
  geaendert: number;
  /** Kennung einer Aufgabe und was daran nach dem Einlesen zu prüfen ist. Bestätigt die Lehrperson sie, fällt der Eintrag weg. */
  ansehen?: Record<string, string>;
  /** Fassung, die zuletzt ganz durchgesehen wurde, und die zuletzt weitergegebene (nur im eigenen Browser) */
  durchgesehen?: string; geteilt?: string;
}

export const GRENZEN = {
  aufgaben: 40, titel: 80, satz: 600, text: 5000, kurz: 400, eintraege: 60,
  /** Zeichen und Einträge von Antworten, die gespeichert werden. Mehr als „eintraege“ meldet die Werkstatt, abgeschnitten wird dort nichts. */
  antworten: 24_000, eintraegeMax: 400,
  /** Zeichen eines eingebetteten Bildes und aller Bilder zusammen */
  bild: 420_000, bilder: 8_000_000,
  /** Dateigröße, Länge des Links, Größe nach dem Entpacken, Größe einer Google-Tabelle */
  datei: 12_000_000, link: 400_000, entpackt: 1_500_000, tabelle: 1_000_000,
};

/** So heißt das Paket einer Quest in Spielstand und Abschlusscode. */
export const questPaket = (id: string) => `q-${id}`;
export const istQuestPaket = (p: string) => /^q-[a-z0-9]{4,16}$/.test(p);

export function neueKennung(): string {
  const w = crypto.getRandomValues(new Uint8Array(7));
  return [...w].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
}
export const leereQuest = (): Quest => ({ id: neueKennung(), titel: '', gruss: '', schluss: '', art: 'geschichte', zeilen: [], tabelle: '', geaendert: Date.now() });

/** Kurze Prüfzahl aus einem Text (FNV-1a), hält Kennungen von Tabellenzeilen stabil und erkennt abgeschnittene Links. */
export function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).padStart(7, '0');
}

export const EINGEBETTET = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Bild- und Tonangaben: eingebettet, https-Adresse, Töne oder eine Datei, die schon im Spiel liegt. Alles andere fällt weg. */
export function erlaubtesMedium(m: string): string {
  const s = m.trim();
  if (!s) return '';
  if (s.startsWith('data:')) return s.length <= GRENZEN.bild && EINGEBETTET.test(s) ? s : '';
  if (/^klang:[A-Ha-h#b0-9,+ ]{2,200}$/.test(s)) return s;
  if (/^https:\/\//i.test(s)) {
    try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password && s.length <= 1000 ? u.href : ''; } catch { return ''; }
  }
  return /^[\w-]{1,80}\.(?:svg|png|jpe?g|webp|mp3|ogg|wav|m4a|mp4|webm)$/i.test(s) ? s : '';
}

/** Nur veröffentlichte Tabellen auf docs.google.com. Die übliche Adresse der Webansicht wird zur CSV-Adresse. */
export function googleAdresse(roh: string): string {
  try {
    const u = new URL(roh.trim());
    if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com' || u.port || u.username || u.password) return '';
    const m = /^\/spreadsheets\/d\/e\/([\w-]{10,200})\/pub(?:html)?$/.exec(u.pathname);
    if (!m) return '';
    const gid = u.searchParams.get('gid');
    return `https://docs.google.com/spreadsheets/d/e/${m[1]}/pub?${gid && /^\d{1,20}$/.test(gid) ? `gid=${gid}&single=true&` : ''}output=csv`;
  } catch { return ''; }
}

// NFC: Umlaute aus PDF und vom Mac bestehen sonst aus zwei Zeichen und gelten als andere Wörter.
// Steuerzeichen und Zeichen, die die Schreibrichtung überschreiben, haben in Aufgaben nichts verloren
const text = (x: unknown, max: number): string => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').slice(0, max).normalize('NFC')
  .replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim();

/** Prüft eine Zeile aus fremder Quelle. Gibt null zurück, wenn nichts Brauchbares darin steht. */
export function bereinigeZeile(roh: unknown, vergeben: Set<string>): Zeile | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<string, unknown>, z: Zeile = Object.fromEntries(SPALTEN.map((s) => [s, '']));
  const typ = text(r.typ, 30).toLowerCase() as AufgabenTyp;
  if (!TYPEN.includes(typ)) return null;
  z.typ = typ;
  z.frage = text(r.frage, GRENZEN.text); z.wissen = text(r.wissen, GRENZEN.text);
  for (const s of ['antworten', 'richtig'] as const) z[s] = text(r[s], GRENZEN.antworten).split('|').slice(0, GRENZEN.eintraegeMax).map((x) => x.trim()).join('|');
  for (const s of ['titel', 'hinweis', 'quelle'] as const) z[s] = text(r[s], GRENZEN.kurz);
  z.fach = text(r.fach, 40); z.figur = text(r.figur, 40);
  z.ort = text(r.ort, 30).toLowerCase();
  z.sprache = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.exec(text(r.sprache, 10))?.[0] ?? '';
  z.medien = erlaubtesMedium(text(r.medien, GRENZEN.bild + 1));
  z.punkte = String(Math.min(100, Math.max(1, parseInt(text(r.punkte, 6), 10) || 10)));
  let id = text(r.id, 40);
  // „__proto__“ und Ähnliches darf nie als Schlüssel im Spielstand landen
  if (!/^[A-Za-z0-9][\w.-]{0,39}$/.test(id) || vergeben.has(id) || id in {}) id = fnv(z.typ + z.frage + z.antworten);
  for (let n = 2, grund = id; vergeben.has(id); n++) id = `${grund}-${n}`;
  vergeben.add(id); z.id = id;
  return z;
}

/** Felder, die für eine Aufgabe zu lang waren und gekürzt wurden. */
export function gekuerzt(roh: Zeile, z: Zeile): string[] {
  const sauber = (x: unknown) => text(x, Infinity).split('|').map((y) => y.trim()).join('|');
  return ['frage', 'antworten', 'richtig', 'titel', 'hinweis', 'wissen', 'fach', 'figur', 'quelle'].filter((s) => sauber(roh[s]).length > sauber(z[s]).length);
}

export function bereinigeZeilen(roh: unknown): Zeile[] {
  const vergeben = new Set<string>(), aus: Zeile[] = [];
  let bilder = 0;
  for (const x of Array.isArray(roh) ? roh.slice(0, 500) : []) {
    const z = bereinigeZeile(x, vergeben);
    if (!z) continue;
    if (z.medien.startsWith('data:') && (bilder += z.medien.length) > GRENZEN.bilder) z.medien = '';
    aus.push(z);
    if (aus.length >= GRENZEN.aufgaben) break;
  }
  return aus;
}

/** Prüfzahl über alles, was die Klasse sieht. Ändert sie sich, zeigen verteilte Links eine alte Fassung. */
export function fassung(q: Quest, zeilen: Zeile[]): string {
  const felder = SPALTEN.filter((s) => s !== 'id' && s !== 'paket');
  return fnv(JSON.stringify([q.titel, q.gruss, q.schluss, q.art, q.tabelle, ...zeilen.map((z) => felder.map((s) => (z[s] ?? '').split('|').map((x) => x.trim()).join('|')))]));
}

/** Macht aus beliebigen Daten eine sichere Quest oder null. */
export function bereinige(roh: unknown): Quest | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<string, unknown>, id = text(r.id, 20), zeilen = bereinigeZeilen(r.zeilen);
  const ansehen = Object.fromEntries(zeilen.flatMap((z) => { const s = r.ansehen && typeof r.ansehen === 'object' && Object.hasOwn(r.ansehen, z.id) ? text((r.ansehen as Record<string, unknown>)[z.id], GRENZEN.kurz) : ''; return s ? [[z.id, s]] : []; }));
  return {
    id: /^[a-z0-9]{4,16}$/.test(id) ? id : neueKennung(),
    titel: text(r.titel, GRENZEN.titel).replace(/\s+/g, ' '), gruss: text(r.gruss, GRENZEN.satz), schluss: text(r.schluss, GRENZEN.satz),
    art: r.art === 'stationen' ? 'stationen' : 'geschichte',
    zeilen,
    tabelle: googleAdresse(text(r.tabelle, 600)),
    geaendert: typeof r.geaendert === 'number' && Number.isFinite(r.geaendert) ? r.geaendert : Date.now(),
    ...(Object.keys(ansehen).length ? { ansehen } : {}),
    ...(r.durchgesehen ? { durchgesehen: text(r.durchgesehen, 20) } : {}), ...(r.geteilt ? { geteilt: text(r.geteilt, 20) } : {}),
  };
}

/** Fremde Server, von denen Bilder oder Töne dieser Quest geladen werden. */
export const fremdeServer = (zeilen: Zeile[]) => [...new Set(zeilen.filter((z) => /^https:/i.test(z.medien ?? '')).map((z) => new URL(z.medien).hostname))];
