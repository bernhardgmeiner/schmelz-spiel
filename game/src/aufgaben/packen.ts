// Packt eine Quest in den Teil eines Links nach dem # (geht nie an einen Server) oder in eine Datei.
// Aufbau: #q1-<Daten>-<Prüfzahl>. Die 1 heißt deflate, die 0 ungepackt (sehr alte Browser).
// Am Schluss steht die Prüfzahl: Fehlt hinten etwas, fällt es sofort auf.

import { SPALTEN, TYPEN, type AufgabenTyp, type Zeile } from './daten';
import { bereinige, fnv, GRENZEN, type Quest } from './quest';

export type Ladefehler = 'kaputt' | 'gross' | 'alt' | 'neuer' | 'leer' | 'tabelle' | 'fehlt';
export class QuestFehler extends Error { constructor(public art: Ladefehler) { super(art); } }

// Reihenfolge der Felder im Link. Nur hinten anfügen, sonst werden alte Links unlesbar.
const FELDER = ['id', 'typ', 'frage', 'antworten', 'richtig', 'titel', 'hinweis', 'wissen', 'medien', 'fach', 'sprache', 'ort', 'figur', 'punkte', 'quelle'] as const;

function kompakt(q: Quest): unknown[] {
  const zeilen = q.tabelle ? [] : q.zeilen.map((z) => {
    const w: (string | number)[] = FELDER.map((f) => (f === 'typ' ? TYPEN.indexOf(z.typ as AufgabenTyp) : f === 'punkte' && z.punkte === '10' ? '' : z[f] ?? ''));
    while (w.length && w[w.length - 1] === '') w.pop();
    return w;
  });
  return [q.id, q.titel, q.gruss, q.schluss, q.art === 'stationen' ? 1 : 0, q.tabelle, zeilen];
}
function ausKompakt(x: unknown): Quest | null {
  if (!Array.isArray(x) || !Array.isArray(x[6])) return null;
  const zeilen = x[6].slice(0, 500).filter(Array.isArray).map((w: unknown[]) => Object.fromEntries(FELDER.map((f, i) => [f, f === 'typ' ? TYPEN[w[i] as number] ?? '' : w[i] ?? ''])));
  return bereinige({ id: x[0], titel: x[1], gruss: x[2], schluss: x[3], art: x[4] === 1 ? 'stationen' : 'geschichte', tabelle: x[5], zeilen });
}

const zuB64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const vonB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Liest einen Strom bis zur Grenze. Wächst er darüber hinaus (Zip-Bombe, riesige Tabelle), wird abgebrochen. */
export async function leseBegrenzt(strom: ReadableStream<Uint8Array>, grenze: number): Promise<string> {
  const leser = strom.getReader(), teile: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    n += value.length;
    if (n > grenze) { void leser.cancel().catch(() => {}); throw new QuestFehler('gross'); }
    teile.push(value);
  }
  const alles = new Uint8Array(n);
  let ab = 0;
  for (const t of teile) { alles.set(t, ab); ab += t.length; }
  return new TextDecoder().decode(alles);
}

function deflate(): CompressionStream | null { try { return new CompressionStream('deflate-raw'); } catch { return null; } }
function inflate(): DecompressionStream | null { try { return new DecompressionStream('deflate-raw'); } catch { return null; } }

export async function packe(q: Quest): Promise<string> {
  const roh = new TextEncoder().encode(JSON.stringify(kompakt(q))), c = deflate();
  let daten = roh;
  if (c) daten = new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(c)).arrayBuffer());
  const b = zuB64(daten);
  return `#q${c ? 1 : 0}-${b}-${fnv(b)}`;
}

export const istQuestLink = (hash: string) => /^#q\d/i.test(hash);

export async function entpacke(hash: string): Promise<Quest> {
  if (hash.length > GRENZEN.link) throw new QuestFehler('gross');
  let h = hash;
  try { h = decodeURIComponent(hash); } catch { /* dann so, wie es ist */ }
  h = h.replace(/[\s\u200b\u2060\ufeff]+/g, '');
  const v = /^#q(\d+)-/.exec(h);
  if (v && +v[1] > 1) throw new QuestFehler('neuer');
  // Satzzeichen, die beim Kopieren hinten hängen bleiben, stören nicht
  const m = /^#q([01])-([A-Za-z0-9_-]+)-([0-9a-z]{7})[^A-Za-z0-9_-]*$/.exec(h);
  if (!m || fnv(m[2]) !== m[3]) throw new QuestFehler('kaputt');
  let text: string;
  try {
    const bytes = vonB64(m[2]);
    if (m[1] === '0') text = new TextDecoder().decode(bytes);
    else {
      const d = inflate();
      if (!d) throw new QuestFehler('alt');
      text = await leseBegrenzt(new Blob([bytes]).stream().pipeThrough(d) as ReadableStream<Uint8Array>, GRENZEN.entpackt);
    }
  } catch (e) { throw e instanceof QuestFehler ? e : new QuestFehler('kaputt'); }
  if (text.length > GRENZEN.entpackt) throw new QuestFehler('gross');
  let q: Quest | null = null;
  try { q = ausKompakt(JSON.parse(text)); } catch { /* unten gemeldet */ }
  if (!q) throw new QuestFehler('kaputt');
  return q;
}

const ganz = (teil: string) => { const m = /^#q\d+-([A-Za-z0-9_-]+)-([0-9a-z]{7})$/.exec(teil); return !!m && fnv(m[1]) === m[2]; };
/** Holt aus eingefügtem Text den Teil ab #q, auch wenn eine ganze Nachricht darum herum steht.
 *  Mailprogramme brechen lange Links um: Zeilen aus lauter Linkzeichen gehören dazu. Der Text wird nur einmal durchlaufen. */
export function linkTeil(text: string): string {
  const m = /#q\d+-[A-Za-z0-9_-]+/.exec(text);
  if (!m) return '';
  let laenge = m[0].length, proben = 0;
  const stuecke = [m[0]], weiter = /[ \t]*\r?\n[ \t]*([A-Za-z0-9_-]+)(?=[ \t]*(?:\r?\n|$))/y;
  weiter.lastIndex = m.index + m[0].length;
  // Die nächste Zeile kann schon der nächste Satz sein („Danke“): Dort entscheidet die Prüfzahl
  const fertig = (dazu = '') => /-[0-9a-z]{7}$/.test(stuecke.slice(-2).join('').slice(-8) + dazu) && ++proben <= 50 && ganz(stuecke.join('') + dazu);
  for (let x = weiter.exec(text); x && laenge <= GRENZEN.link && !fertig(); x = weiter.exec(text)) {
    if (x[1].length < 8 && !fertig(x[1])) break;
    stuecke.push(x[1]); laenge += x[1].length;
  }
  return stuecke.join('');
}

// ---------- Datei ----------
export function alsDatei(q: Quest): string {
  const zeilen = q.zeilen.map((z) => Object.fromEntries(SPALTEN.filter((s) => s !== 'paket' && z[s]).map((s) => [s, z[s]])));
  return JSON.stringify({ 'schmelz-quest': 1, id: q.id, titel: q.titel, gruss: q.gruss, schluss: q.schluss, art: q.art, ...(q.tabelle ? { tabelle: q.tabelle } : {}), ...(q.ansehen && Object.keys(q.ansehen).length ? { ansehen: q.ansehen } : {}), zeilen }, null, 1);
}
/** fehlen: bekommt die Zahl der Aufgaben, die nicht mitkommen (unlesbar oder zu viele) */
export async function leseDatei(f: Blob, fehlen?: (n: number) => void): Promise<Quest> {
  if (f.size > GRENZEN.datei) throw new QuestFehler('gross');
  const text = await f.text();
  let x: Record<string, unknown> | null = null;
  try { x = JSON.parse(text); } catch { const teil = linkTeil(text); if (teil) return entpacke(teil); }
  if (!x || typeof x !== 'object' || !('schmelz-quest' in x)) throw new QuestFehler('kaputt');
  if (x['schmelz-quest'] !== 1) throw new QuestFehler('neuer');
  const q = bereinige({ ...x, durchgesehen: '', geteilt: '' });
  if (!q) throw new QuestFehler('kaputt');
  if (Array.isArray(x.zeilen) && x.zeilen.length > q.zeilen.length) fehlen?.(x.zeilen.length - q.zeilen.length);
  return q;
}
export const dateiname = (titel: string, endung: string) => `${(titel || 'quest').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'quest'}.${endung}`;

/** Die Zeilen einer Quest als Paketzeilen für die Tabelle des Spiels. */
export const mitPaket = (zeilen: Zeile[], paket: string): Zeile[] => zeilen.map((z) => ({ ...z, paket }));
