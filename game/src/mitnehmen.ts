// Spielstand mitnehmen: als kurzer Code zum Abschreiben oder Fotografieren, oder als Datei.
// Der Code packt gelöste Stationen, Fehlversuche und die Geschichte bitweise zusammen (rund 45 Zeichen),
// die Datei enthält zusätzlich Figur, Kürzel und Ort. Beides bleibt beim Kind, nichts wird gesendet.

import type { Aufgabe } from './aufgaben/daten';
import { leseStufe, type Stufe } from './aufgaben/stufe';
import { punkteFuer, type Fortschritt, type Loesung } from './fortschritt';
import { stand, speichere, type SpielStand } from './kern/stand';
import { gueltig } from './welt/ausstattung';

// Diese Listen legen den Platz im Code fest: nichts ergänzen oder umsortieren (Neues kommt ans Ende des Codes), sonst gelten alte Codes nicht mehr.
const RAEUME = ['bibliothek', 'labor', 'klasse', 'musik', 'galerie', 'garten', 'turnsaal'];
const LEUTE = ['brandl', 'novak', 'yildiz', 'okafor', 'winkler', 'sanja', 'ferdl', 'pokorny'];
const BESUCHT = ['vorplatz', 'atrium', 'bibliothek', 'klasse', 'labor', 'musik', 'gang', 'turnsaal', 'garten', 'galerie', 'lehrer', 'direktion', 'sekretariat', 'dach', 'stock2', 'stadion', 'kleingaerten', 'hartplatz'];
// Seit 3.3, nach dem Architektenplan: steht ganz am Ende des Codes, weil in der Mitte jede Ergänzung alles Folgende verschiebt.
const BESUCHT_NEU = ['verteiler', 'speise', 'nachmittag', 'verteilerw', 'klasse1a', 'klasse1b'];
// Seit 3.36, nach der Blaupause
const BESUCHT_336 = ['trakt', 'turnsaal2', 'chemie', 'be1', 'be2', 'werk', 'physik'];
const FUND = ['schilling', 'murmel', 'fahrschein', 'lesezeichen', 'zettel', 'kappe', 'kassette', 'knopf', 'startnummer', 'samen', 'foto', 'schluessel'];
const TAFEL = ['name', 'exerzierplatz', 'friedhof', 'zukunft', 'nibelungen', 'usz', 'schule', 'rapid', 'bezirk', 'wien', 'marcus', 'bienen'];
/** Reihenfolge wie AUFTRAEGE in spiel/auftraege.ts. Steht ganz hinten im Code, Neues nur ans Ende dieser Liste. */
const AUFTRAG = ['leute', 'buecher', 'wuzzler', 'instrumente', 'tiere', 'labor', 'rufen', 'kreide', 'turnen', 'uhren', 'welt', 'garten', 'schuss', 'kanzlei', 'raeder', 'bus'];
/** Seit 3.42: was im offenen Abend und nach den Rückseiten schon geredet ist. Steht am Ende des Codes, Neues nur hinten anfügen. */
const GEREDET = [...Array.from({ length: 12 }, (_, i) => `gast:abend-${i + 1}`), 'spur:bibliothek', 'spur:klasse', 'spur:labor', 'spur:musik', 'ida-ort', 'ida', 'abschluss', 'rueck'];
const HALTUNG = ['', 'feig', 'verstehe', 'warum'] as const;
const SPIELE = ['freiwurf', 'lauf', 'klavier'];
const WEGE = ['', 'leise', 'alle', 'selbst'] as const;
const BEITRAG = ['', 'satz1', 'satz2', 'satz3', ...FUND.map((f) => `fund:${f}`)];
const AUFGABEN = ('en-demo-01 en-demo-02 en-demo-04 gwb-demo-01 gwb-demo-02 gwb-demo-03 bio-demo-01 med-01 en-01 en-02 en-03 de-01 ma-01 ma-02 inf-01 gwb-01 bio-01 che-01 phy-01 '
  + 'bio-02 mus-01 mus-02 kun-01 mus-03 bsp-01 bsp-02 bsp-03 bsp-04 umw-01 gwb-02 ma-03 umw-02 ges-01 ges-02 ges-03 ges-04').split(' ');

/** Ohne I, L, O und U: Die verwechselt man beim Abschreiben mit 1 und 0. */
const ZEICHEN = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const VERSION = 1;

export type Mitnahmefehler = 'kaputt' | 'paket' | 'anders';
export interface Mitgebracht {
  geloest: Record<string, Loesung>;
  fehler: Record<string, number>;
  kuerzel?: string;
  stand: Partial<SpielStand>;
}

function pruefzahl(s: string, bits: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return ((h ^ (h >>> 15)) >>> 0) % 2 ** bits;
}

class Schreiber {
  bits: number[] = [];
  zahl(n: number, breite: number) { const v = Math.max(0, Math.min(2 ** breite - 1, Math.round(n) || 0)); for (let i = breite - 1; i >= 0; i--) this.bits.push(Math.floor(v / 2 ** i) % 2); }
  menge(liste: string[], da: string[]) { liste.forEach((x) => this.zahl(da.includes(x) ? 1 : 0, 1)); }
}
class Leser {
  private i = 0;
  constructor(private bits: number[]) {}
  // Nullen am Ende stehen nicht im Code
  zahl(breite: number) { let v = 0; for (let k = 0; k < breite; k++) v = v * 2 + (this.bits[this.i++] ?? 0); return v; }
  menge(liste: string[]) { return liste.filter(() => this.zahl(1) === 1); }
}

/** 0 offen, 1 bis 3 offen mit so vielen Fehlversuchen, 4 bis 7 gelöst im 1. bis 4. Versuch */
const zustand = (f: Fortschritt, id: string) => (f.istGeloest(id) ? 3 + Math.min(4, Math.max(1, f.geloest[id].versuche)) : Math.min(3, f.fehlversuche(id)));
/** Das Abenteuer hat eine feste Liste, andere Pakete ordnen ihre Aufgaben nach der Kennung. */
const reihe = (paket: string, aufgaben: Aufgabe[]) => (paket === 'abenteuer' ? AUFGABEN : aufgaben.map((a) => a.id).sort());
/** Andere Fassung desselben Orts für die zweite Schulstufe. Beide teilen sich einen Platz im Code. */
const zweitfassung = (paket: string, aufgaben: Aufgabe[], id: string) => {
  const a = paket === 'abenteuer' ? aufgaben.find((x) => x.id === id) : undefined;
  return a?.ort ? aufgaben.find((x) => x.id !== id && x.ort === a.ort && x.stufe && !AUFGABEN.includes(x.id))?.id : undefined;
};
const neuDazu = (paket: string, aufgaben: Aufgabe[]) => {
  if (paket !== 'abenteuer') return [];
  const zweite = AUFGABEN.map((id) => zweitfassung(paket, aufgaben, id));
  return aufgaben.map((a) => a.id).filter((id) => !AUFGABEN.includes(id) && !zweite.includes(id));
};
const STUFEN: Stufe[] = ['', 'unter', 'ober'];

export function spielCode(paket: string, aufgaben: Aufgabe[], f: Fortschritt): string {
  const s = new Schreiber(), liste = reihe(paket, aufgaben);
  s.zahl(VERSION, 3); s.zahl(pruefzahl(paket, 12), 12);
  s.zahl(paket === 'abenteuer' ? 0 : pruefzahl(liste.join('|'), 10), 10);
  s.menge(LEUTE, stand.gesprochen); s.menge(RAEUME, stand.siegel);
  s.zahl(stand.wende ? 1 : 0, 1); s.zahl(stand.kapsel ? 1 : 0, 1); s.zahl(WEGE.indexOf(stand.entscheidung), 2); s.zahl(BEITRAG.indexOf(stand.beitrag), 5); s.zahl(stand.finale, 4);
  s.menge(BESUCHT, stand.besucht); s.menge(FUND, stand.fund); s.menge(TAFEL, stand.tafeln);
  // Von zwei Fassungen zählt die gelöste, sonst die mit Fehlversuchen
  const plaetze = liste.map((id) => { const b = zweitfassung(paket, aufgaben, id); return b && (f.istGeloest(b) || (!zustand(f, id) && zustand(f, b))) ? b : id; });
  plaetze.forEach((id) => s.zahl(zustand(f, id), 3));
  s.menge(RAEUME, stand.spuren); s.menge(SPIELE, [...stand.gespielt, ...Object.keys(stand.best)]);
  s.zahl(stand.best.freiwurf ?? 0, 5); s.zahl((stand.best.lauf ?? 0) * 10, 11); s.zahl(stand.best.klavier ?? 0, 5);
  // Aufgaben, die nach dieser Liste dazugekommen sind, stehen mit einer Kurzzahl hinten
  const extra = neuDazu(paket, aufgaben).filter((id) => zustand(f, id));
  s.zahl(Math.min(31, extra.length), 5); extra.slice(0, 31).forEach((id) => { s.zahl(pruefzahl(id, 14), 14); s.zahl(zustand(f, id), 3); });
  // Seit es Schulstufen gibt: Stufe, welche Fassung, und ob die Lösung angesehen wurde. Codes von früher enden davor und lesen sich als Nullen.
  s.zahl(STUFEN.indexOf(stand.stufe), 2);
  plaetze.forEach((id, i) => { if (zustand(f, id)) s.zahl(id === liste[i] ? 0 : 1, 1); });
  for (const id of [...plaetze, ...extra.slice(0, 31)]) if (zustand(f, id) === 7) { const g = f.geloest[id].gezeigt; s.zahl(g === undefined ? 0 : g ? 2 : 1, 2); }
  s.menge(BESUCHT_NEU, stand.besucht);
  s.zahl((stand.best.freiwurf ?? 0) - 31, 3); // über 31 reicht der Platz oben nicht
  s.menge(AUFTRAG, stand.auftraege);
  s.zahl(stand.best.takt ?? 0, 7);
  s.menge(BESUCHT_336, stand.besucht);
  // Seit 3.42
  s.zahl(stand.kurz ? 1 : 0, 1); s.zahl(LEUTE.indexOf(stand.verdacht) + 1, 4); s.zahl(HALTUNG.indexOf(stand.haltung), 2); s.menge(GEREDET, stand.gesprochen);
  while (s.bits.length && !s.bits[s.bits.length - 1]) s.bits.pop();
  while (s.bits.length % 5) s.bits.push(0);
  let text = '';
  for (let i = 0; i < s.bits.length; i += 5) text += ZEICHEN[parseInt(s.bits.slice(i, i + 5).join(''), 2)];
  const p = pruefzahl(text, 15);
  text += ZEICHEN[p >> 10] + ZEICHEN[(p >> 5) & 31] + ZEICHEN[p & 31];
  return text.replace(/(.{4})(?=.)/g, '$1-');
}

function setzeZustand(m: Mitgebracht, a: Aufgabe | undefined, z: number) {
  if (!a || !z) return;
  if (z < 4) m.fehler[a.id] = z; else m.geloest[a.id] = { punkte: punkteFuer(a.punkte, z - 3), versuche: z - 3 };
}

export function liesSpielCode(eingabe: string, paket: string, aufgaben: Aufgabe[]): Mitgebracht | Mitnahmefehler {
  const roh = eingabe.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
  if (roh.length < 5 || roh.length > 600 || [...roh].some((c) => !ZEICHEN.includes(c))) return 'kaputt';
  const text = roh.slice(0, -3), p = pruefzahl(text, 15);
  if (ZEICHEN[p >> 10] + ZEICHEN[(p >> 5) & 31] + ZEICHEN[p & 31] !== roh.slice(-3)) return 'kaputt';
  const l = new Leser([...text].flatMap((c) => ZEICHEN.indexOf(c).toString(2).padStart(5, '0').split('').map(Number)));
  if (l.zahl(3) !== VERSION) return 'anders';
  if (l.zahl(12) !== pruefzahl(paket, 12)) return 'paket';
  const liste = reihe(paket, aufgaben);
  if (l.zahl(10) !== (paket === 'abenteuer' ? 0 : pruefzahl(liste.join('|'), 10))) return 'anders';
  const m: Mitgebracht = { geloest: {}, fehler: {}, stand: {} }, s = m.stand, finde = (id: string) => aufgaben.find((a) => a.id === id);
  s.gesprochen = l.menge(LEUTE); s.siegel = l.menge(RAEUME);
  s.wende = l.zahl(1) === 1; s.kapsel = l.zahl(1) === 1; s.entscheidung = WEGE[l.zahl(2)]; s.beitrag = BEITRAG[l.zahl(5)] ?? ''; s.finale = l.zahl(4);
  s.besucht = l.menge(BESUCHT); s.fund = l.menge(FUND); s.tafeln = l.menge(TAFEL);
  const zustaende = liste.map(() => l.zahl(3)), dazu: [string, number][] = [];
  s.spuren = l.menge(RAEUME); s.gespielt = l.menge(SPIELE);
  s.best = {};
  const korb = l.zahl(5), lauf = l.zahl(11), klavier = l.zahl(5);
  if (korb) s.best.freiwurf = korb;
  if (lauf) s.best.lauf = lauf / 10;
  if (klavier) s.best.klavier = klavier;
  const neu = neuDazu(paket, aufgaben);
  for (let n = l.zahl(5); n > 0; n--) { const h = l.zahl(14), z = l.zahl(3); dazu.push([neu.find((id) => pruefzahl(id, 14) === h) ?? '', z]); }
  s.stufe = STUFEN[l.zahl(2)] ?? '';
  const plaetze = liste.map((id, i): [string, number] => [zustaende[i] && l.zahl(1) ? zweitfassung(paket, aufgaben, id) ?? '' : id, zustaende[i]]);
  for (const [id, z] of [...plaetze, ...dazu]) { setzeZustand(m, finde(id), z); if (z === 7) { const g = l.zahl(2); if (g && m.geloest[id]) m.geloest[id].gezeigt = g === 2; } }
  s.besucht.push(...l.menge(BESUCHT_NEU));
  const korbDazu = l.zahl(3); if (korb === 31 && korbDazu) s.best.freiwurf = 31 + korbDazu;
  s.auftraege = l.menge(AUFTRAG);
  const takt = l.zahl(7); if (takt) { s.best.takt = takt; s.gespielt.push('takt'); }
  s.besucht.push(...l.menge(BESUCHT_336));
  s.kurz = l.zahl(1) === 1; s.verdacht = LEUTE[l.zahl(4) - 1] ?? ''; s.haltung = HALTUNG[l.zahl(2)]; s.gesprochen.push(...l.menge(GEREDET));
  return m;
}

// ---------- Datei ----------
const ART = 'schmelz-spielstand';
const KOERPER = ['kw', 'km', 'kd', 'ja', 'jm', 'jd'];
export function spielDatei(paket: string, f: Fortschritt): string {
  const { siegel, gesprochen, kapsel, tafeln, fund, wende, entscheidung, spuren, beitrag, finale, besucht, best, gespielt, figur, ort, stufe, auftraege, kurz, verdacht, haltung } = stand;
  const { schrift, ruhig, kontrast, vorlesen, hoertext } = stand.einst;
  return JSON.stringify({ art: ART, version: VERSION, paket, kuerzel: f.kuerzel, geloest: f.geloest, fehler: f.offeneFehler,
    stand: { siegel, gesprochen, kapsel, tafeln, fund, wende, entscheidung, spuren, beitrag, finale, besucht, best, gespielt, figur, ort, stufe, auftraege, kurz, verdacht, haltung }, einst: { schrift, ruhig, kontrast, vorlesen, hoertext } }, null, 1);
}

/** Dateien können aus fremder Hand kommen: Übernommen wird nur, was das Spiel kennt. */
export function liesSpielDatei(text: string, paket: string, aufgaben: Aufgabe[]): Mitgebracht | Mitnahmefehler {
  type Roh = Record<string, unknown>;
  const objekt = (x: unknown): Roh => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Roh) : {});
  let d: Roh;
  try { d = objekt(JSON.parse(text)); } catch { return 'kaputt'; }
  if (d.art !== ART) return 'kaputt';
  if (d.version !== VERSION) return 'anders';
  if (d.paket !== paket) return 'paket';
  const r = objekt(d.stand), menge = (x: unknown, liste: string[]) => (Array.isArray(x) ? [...new Set(x.filter((y): y is string => liste.includes(y as string)))] : []);
  const m: Mitgebracht = { geloest: {}, fehler: {}, kuerzel: typeof d.kuerzel === 'string' ? d.kuerzel.slice(0, 40) : '', stand: {} }, s = m.stand;
  const g = objekt(d.geloest), fe = objekt(d.fehler), ganz = (x: unknown) => (Number.isFinite(x) ? Math.min(99, Math.max(0, Math.round(x as number))) : 0);
  for (const a of aufgaben) {
    if (Object.hasOwn(g, a.id)) { const v = Math.max(1, ganz(objekt(g[a.id]).versuche)); m.geloest[a.id] = { punkte: punkteFuer(a.punkte, v), versuche: v }; const z = objekt(g[a.id]).gezeigt; if (typeof z === 'boolean') m.geloest[a.id].gezeigt = z; }
    else if (Object.hasOwn(fe, a.id) && ganz(fe[a.id])) m.fehler[a.id] = ganz(fe[a.id]);
  }
  s.siegel = menge(r.siegel, RAEUME); s.gesprochen = menge(r.gesprochen, [...LEUTE, ...GEREDET]); s.spuren = menge(r.spuren, RAEUME); s.besucht = menge(r.besucht, [...BESUCHT, ...BESUCHT_NEU, ...BESUCHT_336]);
  s.fund = menge(r.fund, FUND); s.tafeln = menge(r.tafeln, TAFEL); s.gespielt = menge(r.gespielt, [...SPIELE, 'takt']); s.auftraege = menge(r.auftraege, AUFTRAG);
  s.stufe = leseStufe(r.stufe); s.kurz = r.kurz === true; s.verdacht = LEUTE.find((x) => x === r.verdacht) ?? ''; s.haltung = HALTUNG.find((x) => x === r.haltung) ?? ''; s.kapsel = r.kapsel === true; s.wende = r.wende === true;
  s.entscheidung = WEGE.find((w) => w === r.entscheidung) ?? ''; s.beitrag = BEITRAG.find((b) => b === r.beitrag) ?? ''; s.finale = Math.min(9, ganz(r.finale));
  s.best = {};
  for (const k of [...SPIELE, 'takt']) { const w = objekt(r.best)[k]; if (typeof w === 'number' && w > 0 && w < 10000) s.best[k] = w; }
  if (Array.isArray(r.ort) && r.ort.length === 4 && r.ort.every((x) => Number.isFinite(x) && Math.abs(x as number) < 400)) s.ort = r.ort as SpielStand['ort'];
  const figur = Object.entries(objekt(r.figur)).filter(([k, v]) => (k === 'koerper' ? KOERPER.includes(v as string) : gueltig(k, v) || ['ohne', 'gefragt', 'selbst'].includes(k) && typeof v === 'boolean'));
  if (figur.length) s.figur = { ...stand.figur, ...Object.fromEntries(figur) };
  const e = objekt(d.einst), einst = { ...stand.einst };
  if (typeof e.schrift === 'number' && e.schrift >= 0.85 && e.schrift <= 1.6) einst.schrift = e.schrift;
  for (const k of ['ruhig', 'kontrast', 'vorlesen', 'hoertext'] as const) if (typeof e[k] === 'boolean') einst[k] = e[k] as boolean;
  s.einst = einst;
  return m;
}

/** Ersetzt den Stand auf diesem Gerät. Figur und Einstellungen bleiben, wenn die Quelle keine enthält. */
export function uebernimmStand(m: Mitgebracht, f: Fortschritt) {
  Object.assign(stand, { siegel: [], gesprochen: [], kapsel: false, tafeln: [], fund: [], wende: false, entscheidung: '', spuren: [], beitrag: '', finale: 0, haltung: '', nachher: [], besucht: [], best: {}, tore: [], gespielt: [], klein: [], fundFertig: false, auftraege: [], auftragTeil: {}, stufe: '', kurz: false, verdacht: '', ort: null }, m.stand, { einfuehrung: true });
  f.ersetze(m.geloest, m.fehler, m.kuerzel);
  speichere();
}
