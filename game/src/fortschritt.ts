// Punkte, Abzeichen und Speicherstand (nur lokal im Browser).

import type { Aufgabe } from './aufgaben/daten';
import { fachName } from './i18n';
import { schreibe, stand } from './kern/stand';
import { FUNDE, TAFELN, type Zweisprachig } from './spiel/orte';
import type { Symbolname } from './ui/dom';

export interface Loesung {
  punkte: number;
  versuche: number;
  /** Mit „Lösung zeigen“ abgeschlossen, steht erst ab dem 4. Versuch dabei. Fehlt es dort, stammt die Lösung von früher: Da wurde es nicht gemerkt. */
  gezeigt?: boolean;
}

interface Stand {
  geloest: Record<string, Loesung>;
  kuerzel: string;
  /** Fehlversuche ungelöster Aufgaben: Schließen und neu öffnen setzt sie nicht zurück */
  fehler: Record<string, number>;
}

export interface Abzeichen {
  id: string;
  name: Zweisprachig;
  symbol: Symbolname;
  da: boolean;
}

/** Ab hier gibt es die Abzeichen der Minispiele (Lauf: darunter) */
export const ABZEICHEN_AB: Record<string, number> = { freiwurf: 15, lauf: 45, klavier: 8, takt: 45 };

export function punkteFuer(max: number, versuche: number): number {
  if (versuche <= 1) return max;
  if (versuche === 2) return Math.ceil(max / 2);
  return Math.max(1, Math.ceil(max / 4));
}

export class Fortschritt {
  private stand: Stand = { geloest: {}, kuerzel: '', fehler: {} };
  private schluessel: string;

  constructor(public paket: string, private aufgaben: Aufgabe[]) {
    this.schluessel = `schmelz:v1:${paket}`;
    try {
      const roh = localStorage.getItem(this.schluessel);
      if (roh) {
        const s = JSON.parse(roh);
        if (s && s.geloest && typeof s.geloest === 'object') this.stand = { geloest: s.geloest, kuerzel: s.kuerzel ?? '', fehler: s.fehler && typeof s.fehler === 'object' ? s.fehler : {} };
      }
    } catch { /* ohne Speicher: Fortschritt gilt nur bis zum Neuladen */ }
  }

  /** Andere Auswahl desselben Pakets, wenn die Schulstufe wechselt */
  setzeAufgaben(aufgaben: Aufgabe[]) { this.aufgaben = aufgaben; }

  private speichern() {
    schreibe(this.schluessel, JSON.stringify(this.stand));
  }

  istGeloest = (id: string) => Object.prototype.hasOwnProperty.call(this.stand.geloest, id);

  get geloest() { return this.stand.geloest; }

  /** Punkte aus Aufgaben: nur diese stehen im Abschlusscode. */
  get punkte() {
    return this.aufgaben.reduce((s, a) => s + (this.stand.geloest[a.id]?.punkte ?? 0), 0);
  }

  get anzahlGeloest() {
    return this.aufgaben.filter((a) => this.istGeloest(a.id)).length;
  }

  get kuerzel() { return this.stand.kuerzel; }
  set kuerzel(k: string) { this.stand.kuerzel = k; this.speichern(); }

  /** Bisherige Fehlversuche bei einer Aufgabe */
  fehlversuche(id: string): number { return Object.prototype.hasOwnProperty.call(this.stand.fehler, id) ? this.stand.fehler[id] : 0; }
  merkeFehler(id: string, n: number) {
    if (this.istGeloest(id) || n <= this.fehlversuche(id)) return;
    this.stand.fehler[id] = n; this.speichern();
  }
  get offeneFehler(): Readonly<Record<string, number>> { return this.stand.fehler; }

  /** Übernimmt einen mitgebrachten Stand (siehe mitnehmen.ts). */
  ersetze(geloest: Record<string, Loesung>, fehler: Record<string, number>, kuerzel?: string) {
    this.stand = { geloest, fehler, kuerzel: kuerzel ?? this.stand.kuerzel };
    this.speichern();
  }

  /** Trägt eine Lösung ein. Gibt die Punkte zurück (0, wenn schon gelöst). */
  loese(a: Aufgabe, versuche: number, gezeigt = false): number {
    if (this.istGeloest(a.id)) return 0;
    const punkte = punkteFuer(a.punkte, versuche);
    this.stand.geloest[a.id] = versuche < 4 ? { punkte, versuche } : { punkte, versuche, gezeigt };
    delete this.stand.fehler[a.id];
    this.speichern();
    return punkte;
  }

  /** Auch das Kürzel fällt weg: Auf Schulgeräten beginnt oft jemand anderer neu. */
  zuruecksetzen() {
    this.stand = { geloest: {}, kuerzel: '', fehler: {} };
    this.speichern();
  }

  /** Alle Abzeichen, auch die noch nicht erreichten. */
  abzeichen(): Abzeichen[] {
    const n = this.anzahlGeloest;
    const erste = this.aufgaben.filter((a) => this.stand.geloest[a.id]?.versuche <= 1).length;
    const b = stand.best;
    const liste: Abzeichen[] = [
      { id: 'erste', name: { de: 'Erste Station gelöst', en: 'First station solved' }, symbol: 'raute', da: n >= 1 },
      { id: 'treffsicher', name: { de: 'Dreimal im ersten Versuch', en: 'Three at the first try' }, symbol: 'haken', da: erste >= 3 },
      { id: 'zehn', name: { de: 'Zehnmal im ersten Versuch', en: 'Ten at the first try' }, symbol: 'haken', da: erste >= 10 },
      { id: 'kapsel', name: { de: 'Zeitkapsel geöffnet', en: 'Time capsule opened' }, symbol: 'schloss', da: stand.kapsel },
      { id: 'funde', name: { de: 'Alle Fundstücke von 1973', en: 'All finds from 1973' }, symbol: 'buch', da: stand.fund.length >= FUNDE.length },
      { id: 'tafeln', name: { de: 'Alle Tafeln gelesen', en: 'All signs read' }, symbol: 'buch', da: stand.tafeln.length >= TAFELN.length },
      { id: 'pausen', name: { de: 'Acht Pausenaufträge erledigt', en: 'Eight break-time tasks done' }, symbol: 'haken', da: stand.auftraege.length >= 8 },
      { id: 'korb', name: { de: 'Freiwurf: 15 Punkte', en: 'Free throws: 15 points' }, symbol: 'pokal', da: (b.freiwurf ?? 0) >= ABZEICHEN_AB.freiwurf },
      { id: 'lauf', name: { de: 'Uni-Runde unter 45 Sekunden', en: 'Campus lap under 45 seconds' }, symbol: 'pokal', da: (b.lauf ?? 999) < ABZEICHEN_AB.lauf },
      { id: 'klavier', name: { de: 'Klavier-Echo: 8 Töne', en: 'Piano echo: 8 notes' }, symbol: 'ton', da: (b.klavier ?? 0) >= ABZEICHEN_AB.klavier },
      { id: 'takt', name: { de: 'Turnen im Takt: 45 Punkte', en: 'Workout in time: 45 points' }, symbol: 'pokal', da: (b.takt ?? 0) >= ABZEICHEN_AB.takt },
    ];
    // ein Abzeichen pro Fach, wenn alle Aufgaben des Fachs gelöst sind
    const faecher = new Map<string, Aufgabe[]>();
    for (const a of this.aufgaben) if (a.fach) faecher.set(a.fach, [...(faecher.get(a.fach) ?? []), a]);
    if (faecher.size > 1) {
      for (const [fach, l] of faecher) if (l.length > 1) liste.push({ id: `fach:${fach}`, name: { de: `${fach} komplett`, en: `${fachName(fach, 'en')} complete` }, symbol: 'lehr', da: l.every((a) => this.istGeloest(a.id)) });
    }
    liste.push({ id: 'paket', name: { de: 'Alle Stationen gelöst', en: 'All stations solved' }, symbol: 'pokal', da: this.aufgaben.length > 0 && n === this.aufgaben.length });
    return liste;
  }
}
