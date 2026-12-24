// Spielstand außerhalb der Aufgaben: Geschichte, Fundstücke, Bestwerte, Figur,
// Einstellungen. Liegt nur im Browser (localStorage), nichts wird gesendet.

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
  zeit: Zeit;
  jahreszeit: Jahreszeit;
  schrift: number;
  ruhig: boolean;
  hilfe: 'immer' | 'bedarf' | 'aus';
  minikarte: boolean;
  kameraFolgt: boolean;
}

export interface SpielStand {
  siegel: string[];
  gesprochen: string[];
  kapsel: boolean;
  kipferl: number[];
  tafeln: string[];
  fund: string[];
  fundFertig: boolean;
  besucht: string[];
  best: Record<string, number>;
  figur: FigurWahl;
  einst: Einstellungen;
  einfuehrung: boolean;
  /** Letzter Aufenthaltsort: x, y, z, Blickrichtung */
  ort: [number, number, number, number] | null;
}

const SCHLUESSEL = 'schmelz:v2:spiel';

export const STANDARD_EINST: Einstellungen = {
  musik: 0.35, effekte: 0.7, maus: 1, umkehrenY: false, mausFangen: false,
  qualitaet: 'auto', zeit: 'tag', jahreszeit: 'auto', schrift: 1,
  ruhig: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  hilfe: 'bedarf', minikarte: false, kameraFolgt: true,
};

function neu(): SpielStand {
  return {
    siegel: [], gesprochen: [], kapsel: false, kipferl: [], tafeln: [], fund: [], fundFertig: false, besucht: [], best: {},
    figur: { haut: 1, haar: 1, frisur: 'kurz', jacke: 0, hose: 0, rucksack: 0, hut: 'keiner' },
    einst: { ...STANDARD_EINST }, einfuehrung: false, ort: null,
  };
}

function lade(): SpielStand {
  const n = neu();
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (roh) {
      const s = JSON.parse(roh);
      return { ...n, ...s, figur: { ...n.figur, ...s.figur }, einst: { ...n.einst, ...s.einst } };
    }
  } catch { /* ohne Speicher gilt der Stand nur bis zum Neuladen */ }
  return n;
}

export const stand: SpielStand = lade();

export function speichere() {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(stand)); } catch { /* egal */ }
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

/** Stunde für den Sonnenstand (0 bis 24). */
export function stunde(): number {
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
