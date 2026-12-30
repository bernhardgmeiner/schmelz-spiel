// Spielstand außerhalb der Aufgaben: Geschichte, Fundstücke, Bestwerte, Figur,
// Einstellungen. Liegt nur im Browser (localStorage), nichts wird gesendet.

import type { Stufe } from '../aufgaben/stufe';

export type Zeit = 'tag' | 'morgen' | 'abend' | 'nacht' | 'echt';
export type Jahreszeit = 'auto' | 'fruehling' | 'sommer' | 'herbst' | 'winter';

export interface FigurWahl {
  haut: number;
  haar: number;
  frisur: string;
  jacke: number;
  hose: number;
  rucksack: number;
  hut: string;
}

export interface Einstellungen {
  musik: number;
  effekte: number;
  maus: number;
  umkehrenY: boolean;
  mausFangen: boolean;
  qualitaet: 'auto' | 'niedrig' | 'mittel' | 'hoch';
  /** Bilder je Sekunde: ruhige 60, ruhige 30 oder was das Gerät schafft */
  bildrate: 'auto' | '60' | '30';
  zeit: Zeit;
  jahreszeit: Jahreszeit;
  schrift: number;
  ruhig: boolean;
  hilfe: 'immer' | 'bedarf' | 'aus';
  minikarte: boolean;
  kameraFolgt: boolean;
  /** Anzeigen in der Welt mit deckendem Grund und kräftigen Rändern */
  kontrast: boolean;
  /** Seite des Joysticks am Touchgerät, die Knöpfe stehen gegenüber */
  stick: 'rechts' | 'links';
  /** Vorlese-Knopf in den Aufgaben (nur mit Stimmen, die auf dem Gerät liegen) */
  vorlesen: boolean;
  /** Hör-Aufgaben zeigen ihren Text oder ihre Noten von selbst */
  hoertext: boolean;
}

export interface SpielStand {
  siegel: string[];
  gesprochen: string[];
  kapsel: boolean;
  kipferl: number[];
  tafeln: string[];
  /** Fundstücke von 1973 (ids aus spiel/orte.ts) */
  fund: string[];
  fundFertig: boolean;
  /** Entdeckte Kleinigkeiten (spiel/taten.ts), „Art.Nummer“ */
  klein: string[];
  /** Erledigte Pausenaufträge (spiel/auftraege.ts) und was bei den offenen schon gezählt hat */
  auftraege: string[];
  auftragTeil: Record<string, string[]>;
  /** Frau Brandl hat erzählt, was 1998 war */
  wende: boolean;
  /** Wie die Kapsel geöffnet wurde: zu zweit, mit allen sieben, oder Frau Brandl selbst */
  entscheidung: '' | 'leise' | 'alle' | 'selbst';
  /** Bereiche, zu denen jemand einen Hinweis gegeben hat */
  spuren: string[];
  /** Was die Spieler:in in die Kapsel gelegt hat */
  beitrag: string;
  /** Abschnitt des Schlusses am Dach, 9 = der letzte Bildschirm war zu sehen */
  finale: number;
  /** Was man Frau Brandl nach ihrem Geständnis gesagt hat, sie kommt am Dach darauf zurück */
  haltung: '' | 'feig' | 'verstehe' | 'warum';
  /** Mit wem man nach dem Schluss schon geredet hat */
  nachher: string[];
  /** Stand des Formats, für die Übernahme alter Spielstände */
  v: number;
  besucht: string[];
  best: Record<string, number>;
  /** Zeiten der besten Uni-Runde an jedem Tor, für die Schrittmacherin */
  tore: number[];
  /** Minispiele, die einmal zu Ende gespielt wurden, auch mit null Punkten */
  gespielt: string[];
  figur: FigurWahl;
  einst: Einstellungen;
  einfuehrung: boolean;
  /** „Sieben Seiten“ in der kurzen Fassung: eine Aufgabe je Seite statt drei */
  kurz: boolean;
  /** Wen man in „Sieben Seiten“ verdächtigt (Kennung der Figur), solange man es noch nicht weiß */
  verdacht: string;
  /** Schulstufe im Abenteuer. Leer in Spielständen von früher: Dort bleiben die Aufgaben, wie sie waren. */
  stufe: Stufe;
  /** Letzter Aufenthaltsort: x, y, z, Blickrichtung */
  ort: [number, number, number, number] | null;
}

const SCHLUESSEL = 'schmelz:v2:spiel';

export const STANDARD_EINST: Einstellungen = {
  musik: 0.35, effekte: 0.7, maus: 1, umkehrenY: false, mausFangen: false,
  qualitaet: 'auto', bildrate: 'auto', zeit: 'tag', jahreszeit: 'auto', schrift: 1,
  ruhig: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  hilfe: 'bedarf', minikarte: false, kameraFolgt: true,
  stick: 'rechts',
  kontrast: typeof matchMedia !== 'undefined' && matchMedia('(prefers-contrast: more)').matches,
  vorlesen: false, hoertext: false,
};

function neu(): SpielStand {
  return {
    siegel: [], gesprochen: [], kapsel: false, kipferl: [], tafeln: [], fund: [], fundFertig: false, klein: [], auftraege: [], auftragTeil: {}, wende: false, entscheidung: '', spuren: [], beitrag: '', finale: 0, haltung: '', nachher: [], v: 3, besucht: [], best: {}, tore: [], gespielt: [],
    figur: { haut: 1, haar: 1, frisur: 'kurz', jacke: 0, hose: 0, rucksack: 0, hut: 'keiner' },
    einst: { ...STANDARD_EINST }, einfuehrung: false, kurz: false, verdacht: '', stufe: '', ort: null,
  };
}

function lade(schluessel = SCHLUESSEL): SpielStand {
  const n = neu();
  try {
    const roh = localStorage.getItem(schluessel);
    if (roh) {
      const s = JSON.parse(roh);
      return uebernimm({ ...n, ...s, figur: { ...n.figur, ...s.figur }, einst: { ...n.einst, ...s.einst } }, s);
    }
  } catch { /* ohne Speicher gilt der Stand nur bis zum Neuladen */ }
  return n;
}

/** Spielstände aus Version 2 (ohne Feld v): Siegel, Gespräche, Tafeln, Bestwerte und der Ort bleiben.
 *  Kipferl und Hüte gibt es nicht mehr. Wer die Kapsel schon offen hatte, kennt die Wende;
 *  Entscheidung und Beitrag am Dach sind dann noch offen. */
function uebernimm(s: SpielStand, roh: Partial<SpielStand>): SpielStand {
  if (roh.v === 3) { if (roh.finale === undefined && s.beitrag) s.finale = 9; return s; } // vor 3.1 gab es das Feld nicht
  s.v = 3; s.figur.hut = 'keiner';
  s.fund = []; s.spuren = []; s.entscheidung = ''; s.beitrag = '';
  s.wende = !!s.kapsel;
  return s;
}

// ---------- Speichern: Fehler melden, nur ein offener Tab schreibt ----------
/** 'voll': Der Browser speichert nicht. 'tab': Das Spiel läuft inzwischen in einem anderen Fenster. */
export type Speicherfehler = 'voll' | 'tab';
let beiFehler: (art: Speicherfehler) => void = () => {};
export const setzeSpeicherFehler = (f: (art: Speicherfehler) => void) => { beiFehler = f; };
const ICH = Math.random().toString(36).slice(2);
let besitz = '', gesperrt = false, gemeldet = false;
const verloren = () => { try { const wer = localStorage.getItem(besitz); return !!wer && wer !== ICH; } catch { return false; } };
function sperre() { if (!gesperrt) { gesperrt = true; beiFehler('tab'); } }

/** Geht das Speichern überhaupt? (gesperrte Websitedaten, voller Speicher) */
export function speicherGeht(): boolean {
  try { localStorage.setItem('schmelz:probe', '1'); localStorage.removeItem('schmelz:probe'); return true; } catch { return false; }
}
/** Dieser Tab übernimmt den Spielstand. Ältere Tabs mit demselben Stand schreiben ab jetzt nicht mehr. */
export function uebernimmTab() {
  besitz = `schmelz:tab${quest && `:${quest}`}`;
  try { localStorage.setItem(besitz, ICH); } catch { return; }
  addEventListener('storage', (e) => { if ((e.key === besitz || e.key === null) && verloren()) sperre(); });
  // Safari holt Seiten manchmal aus dem Verlauf zurück, ohne sie neu zu laden
  addEventListener('pageshow', () => { if (verloren()) sperre(); });
}
/** Einziger Weg in den Speicher für Spielstand und Fortschritt. */
export function schreibe(schluessel: string, wert: string): boolean {
  if (gesperrt || (besitz && verloren())) { sperre(); return false; }
  try { localStorage.setItem(schluessel, wert); return true; } catch {
    if (!gemeldet) { gemeldet = true; beiFehler('voll'); }
    return false;
  }
}

export const stand: SpielStand = lade();

/** Kennung der laufenden Quest. Jede Quest hat ihren eigenen Stand der Geschichte, Figur und Einstellungen gelten für alle. */
let quest = '';
export function standFuerQuest(kennung: string) {
  quest = kennung;
  const { figur, einst } = stand;
  Object.assign(stand, lade(`${SCHLUESSEL}:${quest}`), { figur, einst });
}

/** Freies Herumgehen hat einen eigenen Stand (Ort, Funde, Bestwerte). Der Stand von „Sieben Seiten“ liegt so lange hier. */
let daheim = '';
const FREI = `${SCHLUESSEL}:frei`;
export const imRundgang = () => !!daheim;
/** besucht = alle Orte: Auf der Karte ist von Anfang an alles offen */
export function rundgang(an: boolean, besucht: string[] = []) {
  if (an === !!daheim) return;
  const { figur, einst } = stand;
  if (an) { daheim = JSON.stringify(stand); Object.assign(stand, freierStand ?? lade(FREI), { figur, einst, besucht }); }
  else { freierStand = JSON.parse(JSON.stringify(stand)); const s = JSON.parse(daheim); daheim = ''; Object.assign(stand, s, { figur, einst }); }
}

/** Zwischenstand, wenn man in derselben Sitzung wechselt und der Browser nichts speichert */
let freierStand: SpielStand | null = null;
/** Letzter Ort beim freien Herumgehen, für den Startbildschirm */
export const freierOrt = () => (freierStand ?? lade(FREI)).ort;
/** Wie weit ist jemand in einem Abenteuer? Gelesen wird, was gespeichert ist, ohne den laufenden Stand anzurühren. */
export function abenteuerStand(paket: 'abenteuer' | 'abend'): { begonnen: boolean; siegel: number; geloest: number; fertig: boolean } {
  const s = paket === 'abend' ? (quest === 'abend' ? stand : lade(`${SCHLUESSEL}:abend`)) : daheim ? (JSON.parse(daheim) as SpielStand) : quest ? lade() : stand;
  let geloest = 0; try { geloest = Object.keys(JSON.parse(localStorage.getItem(`schmelz:v1:${paket}`) ?? '{}').geloest ?? {}).length; } catch { /* ohne Speicher */ }
  return { begonnen: s.einfuehrung && (s.gesprochen.length > 0 || geloest > 0), siegel: s.siegel.length, geloest, fertig: paket === 'abend' ? s.gesprochen.includes('abschluss') : s.finale >= 9 };
}

export function speichere() {
  if (daheim) {
    const { figur, einst, ...rest } = stand; schreibe(FREI, JSON.stringify(rest));
    const s = JSON.stringify({ ...JSON.parse(daheim), figur: stand.figur, einst: stand.einst });
    if (s !== daheim) { daheim = s; schreibe(SCHLUESSEL, s); }
    return;
  }
  if (!quest) { schreibe(SCHLUESSEL, JSON.stringify(stand)); return; }
  const { figur, einst, ...rest } = stand;
  if (schreibe(`${SCHLUESSEL}:${quest}`, JSON.stringify(rest))) schreibe(SCHLUESSEL, JSON.stringify({ ...lade(), figur, einst }));
}

/** Löscht den Abenteuer-Fortschritt, behält Figur und Einstellungen. */
export function neuesAbenteuer() {
  const { figur, einst } = stand;
  Object.assign(stand, neu(), { figur, einst });
  speichere();
}

/** Bestwert eintragen. hoch = größer ist besser. Gibt true zurück, wenn es ein Rekord ist. */
export function bestwert(id: string, wert: number, hoch = true): boolean {
  const alt = stand.best[id];
  if (alt === undefined || (hoch ? wert > alt : wert < alt)) {
    stand.best[id] = wert; speichere();
    return true;
  }
  return false;
}

export function jahreszeit(): Exclude<Jahreszeit, 'auto'> {
  if (stand.einst.jahreszeit !== 'auto') return stand.einst.jahreszeit;
  const m = new Date().getMonth();
  return m === 11 || m < 2 ? 'winter' : m < 5 ? 'fruehling' : m < 8 ? 'sommer' : 'herbst';
}

/** Feste Uhrzeit für ein Stück, das am Abend spielt. Die Einstellung der Spieler:in bleibt unberührt. */
let feste: number | null = null, zeiger = 0;
/** licht = Stunde für Himmel und Lampen, uhr = was die Uhren zeigen (im Winter ist es um halb acht schon ganz finster) */
export const setzeStunde = (licht: number, uhr: number) => { feste = licht; zeiger = uhr; };
export const uhrzeit = () => (feste === null ? stunde() : zeiger);
/** Stunde für den Sonnenstand (0 bis 24). */
export function stunde(): number {
  if (feste !== null) return feste;
  switch (stand.einst.zeit) {
    case 'morgen': return 7.2;
    case 'abend': return 19.1;
    case 'nacht': return 23;
    case 'echt': {
      const [h, m] = new Intl.DateTimeFormat('de-AT', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit', hour12: false })
        .format(new Date()).split(':').map(Number);
      return (h % 24) + m / 60;
    }
    default: return 10.5;
  }
}
