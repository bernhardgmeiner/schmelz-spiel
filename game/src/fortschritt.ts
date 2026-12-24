// Punkte, Rang, Abzeichen und Speicherstand (nur lokal im Browser).

import type { Aufgabe } from './aufgaben/daten';
import { stand } from './kern/stand';
import { KIPFERL, TAFELN, type Zweisprachig } from './spiel/orte';
import type { Symbolname } from './ui/dom';

export interface Loesung {
  punkte: number;
  versuche: number;
}

interface Stand {
  geloest: Record<string, Loesung>;
  kuerzel: string;
}

export interface Abzeichen {
  id: string;
  name: Zweisprachig;
  symbol: Symbolname;
  da: boolean;
}

export const RAENGE: [number, Zweisprachig][] = [
  [0, { de: 'Frisch auf der Schmelz', en: 'New on the Schmelz' }],
  [40, { de: 'Türschild-Leser:in', en: 'Door-sign reader' }],
  [110, { de: 'Gangprofi', en: 'Corridor pro' }],
  [200, { de: 'Stiegenhaus-Legende', en: 'Stairwell legend' }],
  [320, { de: 'Schlüsselkind', en: 'Keeper of keys' }],
  [450, { de: 'Kipferl-Kenner:in', en: 'Kipferl connoisseur' }],
  [580, { de: 'Hüter:in der Schmelz', en: 'Guardian of the Schmelz' }],
];

export function punkteFuer(max: number, versuche: number): number {
  if (versuche <= 1) return max;
  if (versuche === 2) return Math.ceil(max / 2);
  return Math.max(1, Math.ceil(max / 4));
}

export class Fortschritt {
  private stand: Stand = { geloest: {}, kuerzel: '' };
  private schluessel: string;

  constructor(public paket: string, private aufgaben: Aufgabe[]) {
    this.schluessel = `schmelz:v1:${paket}`;
    try {
      const roh = localStorage.getItem(this.schluessel);
      if (roh) {
        const s = JSON.parse(roh);
        if (s && s.geloest && typeof s.geloest === 'object') this.stand = { geloest: s.geloest, kuerzel: s.kuerzel ?? '' };
      }
    } catch { /* ohne Speicher: Fortschritt gilt nur bis zum Neuladen */ }
  }

  private speichern() {
    try { localStorage.setItem(this.schluessel, JSON.stringify(this.stand)); } catch { /* egal */ }
  }

  istGeloest = (id: string) => Object.prototype.hasOwnProperty.call(this.stand.geloest, id);

  get geloest() { return this.stand.geloest; }

  /** Punkte aus Aufgaben: nur diese stehen im Abschlusscode. */
  get punkte() {
    return this.aufgaben.reduce((s, a) => s + (this.stand.geloest[a.id]?.punkte ?? 0), 0);
  }

  /** Erfahrung für den Rang: Aufgabenpunkte plus Entdeckungen. */
  get erfahrung() {
    return this.punkte + stand.kipferl.length * 4 + stand.tafeln.length * 5 + stand.siegel.length * 10 + (stand.kapsel ? 30 : 0);
  }

  get rang(): { nr: number; name: Zweisprachig; von: number; bis: number | null } {
    const e = this.erfahrung;
    let nr = 0;
    while (nr < RAENGE.length - 1 && RAENGE[nr + 1][0] <= e) nr++;
    return { nr, name: RAENGE[nr][1], von: RAENGE[nr][0], bis: RAENGE[nr + 1]?.[0] ?? null };
  }

  get anzahlGeloest() {
    return this.aufgaben.filter((a) => this.istGeloest(a.id)).length;
  }

  get kuerzel() { return this.stand.kuerzel; }
  set kuerzel(k: string) { this.stand.kuerzel = k; this.speichern(); }

  /** Trägt eine Lösung ein. Gibt die Punkte zurück (0, wenn schon gelöst). */
  loese(a: Aufgabe, versuche: number): number {
    if (this.istGeloest(a.id)) return 0;
    const punkte = punkteFuer(a.punkte, versuche);
    this.stand.geloest[a.id] = { punkte, versuche };
    this.speichern();
    return punkte;
  }

  zuruecksetzen() {
    this.stand = { geloest: {}, kuerzel: this.stand.kuerzel };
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
      { id: 'kipferl10', name: { de: 'Zehn Kipferl', en: 'Ten Kipferl' }, symbol: 'kipferl', da: stand.kipferl.length >= 10 },
      { id: 'kipferlalle', name: { de: 'Alle Kipferl', en: 'All Kipferl' }, symbol: 'kipferl', da: stand.kipferl.length >= KIPFERL.length },
      { id: 'tafeln', name: { de: 'Alle Tafeln gelesen', en: 'All signs read' }, symbol: 'buch', da: stand.tafeln.length >= TAFELN.length },
      { id: 'korb', name: { de: 'Freiwurf: 15 Punkte', en: 'Free throws: 15 points' }, symbol: 'pokal', da: (b.freiwurf ?? 0) >= 15 },
      { id: 'lauf', name: { de: 'Stadionrunde unter 45 Sekunden', en: 'Stadium lap under 45 seconds' }, symbol: 'pokal', da: (b.lauf ?? 999) < 45 },
      { id: 'flug', name: { de: 'Krähenflug unter 60 Sekunden', en: 'Crow flight under 60 seconds' }, symbol: 'pokal', da: (b.flug ?? 999) < 60 },
      { id: 'klavier', name: { de: 'Klavier-Echo: 8 Töne', en: 'Piano echo: 8 notes' }, symbol: 'ton', da: (b.klavier ?? 0) >= 8 },
      { id: 'quiz', name: { de: 'Blitzquiz: 15 Richtige', en: 'Lightning quiz: 15 correct' }, symbol: 'hilfe', da: (b.quiz ?? 0) >= 15 },
    ];
    // ein Abzeichen pro Fach, wenn alle Aufgaben des Fachs gelöst sind
    const faecher = new Map<string, Aufgabe[]>();
    for (const a of this.aufgaben) if (a.fach) faecher.set(a.fach, [...(faecher.get(a.fach) ?? []), a]);
    if (faecher.size > 1) {
      for (const [fach, l] of faecher) if (l.length > 1) liste.push({ id: `fach:${fach}`, name: { de: `${fach} komplett`, en: `${fach} complete` }, symbol: 'lehr', da: l.every((a) => this.istGeloest(a.id)) });
    }
    liste.push({ id: 'paket', name: { de: 'Alle Stationen gelöst', en: 'All stations solved' }, symbol: 'pokal', da: this.aufgaben.length > 0 && n === this.aufgaben.length });
    return liste;
  }
}
