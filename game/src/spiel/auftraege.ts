// Pausenaufträge: Drei kleine Vorschläge sind immer offen, ist einer erledigt, rückt der nächste nach.
// Sie bündeln die Kleinigkeiten aus taten.ts, zählen nicht zur Geschichte und laufen nicht ab.

import { l } from '../i18n';
import { speichere, stand } from '../kern/stand';
import { klang } from '../kern/ton';
import { meldung } from '../ui/dom';
import { STELLEN } from '../welt/stellen';
import { BEREICHE, type Zweisprachig } from './orte';
import { TATEN } from './taten';

interface Auftrag {
  id: string;
  text: Zweisprachig;
  /** Arten aus taten.ts, die zählen; „person“ steht für die Leute im Haus */
  arten: string[];
  anzahl: number;
  /** Jedes Ding zählt einzeln. Sonst zählt jede Art nur einmal. */
  einzeln?: boolean;
  /** Nur in diesem Bereich */
  wo?: string;
}

/** In dieser Reihenfolge kommen sie dran. Neue nur ans Ende, der Mitnahme-Code zählt die Plätze (AUFTRAG in mitnehmen.ts). */
export const AUFTRAEGE: Auftrag[] = [
  { id: 'leute', text: { de: 'Mit drei Leuten im Haus reden', en: 'Talk to three people in the building' }, arten: ['person'], anzahl: 3, einzeln: true },
  { id: 'buecher', text: { de: 'In der Bibliothek aus drei Regalen ein Buch ziehen', en: 'Pull a book from three shelves in the library' }, arten: ['regal'], anzahl: 3, einzeln: true, wo: 'bibliothek' },
  { id: 'wuzzler', text: { de: 'Eine Runde am Wuzzler im Atrium spielen', en: 'Play a round of table football in the atrium' }, arten: ['wuzzler'], anzahl: 1 },
  { id: 'instrumente', text: { de: 'Im Musiksaal drei Instrumente anspielen', en: 'Try three instruments in the music room' }, arten: ['schlagzeug', 'trommel', 'gitarre', 'egitarre'], anzahl: 3 },
  { id: 'tiere', text: { de: 'Draußen die Katze streicheln und die Krähen füttern', en: 'Stroke the cat and feed the crows outside' }, arten: ['katze', 'kraehen'], anzahl: 2 },
  { id: 'labor', text: { de: 'Im Labor Kolben, Mikroskop und Skelett ausprobieren', en: 'Try the flask, the microscope and the skeleton in the lab' }, arten: ['kolben', 'mikroskop', 'skelett'], anzahl: 3 },
  { id: 'rufen', text: { de: 'Von der Galerie ins Atrium hinunterrufen', en: 'Shout down into the atrium from the gallery' }, arten: ['aussicht'], anzahl: 1 },
  { id: 'kreide', text: { de: 'Auf zwei Tafeln etwas zeichnen', en: 'Draw something on two boards' }, arten: ['tafel', 'whiteboard'], anzahl: 2, einzeln: true },
  { id: 'turnen', text: { de: 'Im Turnsaal Sprossenwand, Kasten und Matten ausprobieren', en: 'Try the wall bars, the vault box and the mats in the gym' }, arten: ['sprossenwand', 'kasten', 'matten'], anzahl: 3 },
  { id: 'uhren', text: { de: 'Drei Uhren im Haus vergleichen', en: 'Compare three clocks in the building' }, arten: ['uhr'], anzahl: 3, einzeln: true },
  { id: 'welt', text: { de: 'Im Klassenzimmer den Globus drehen und Wien auf der Karte finden', en: 'Spin the globe in the classroom and find Vienna on the map' }, arten: ['globus', 'weltkarte'], anzahl: 2 },
  { id: 'garten', text: { de: 'Im Schulgarten vier verschiedene Dinge ausprobieren', en: 'Try four different things in the school garden' }, arten: ['hochbeet', 'huette', 'glashaus', 'bienen', 'teich', 'tonne', 'kompost', 'scheuche', 'gartenzaun'], anzahl: 4 },
  { id: 'schuss', text: { de: 'Draußen einmal aufs Tor schießen und einmal auf den Korb werfen', en: 'Shoot once at a goal and once at a hoop outside' }, arten: ['tor', 'korb'], anzahl: 2 },
  { id: 'kanzlei', text: { de: 'Im Sekretariat läuten und die eigene Hand kopieren', en: 'Ring the bell in the school office and copy your hand' }, arten: ['klingel', 'kopierer'], anzahl: 2 },
  { id: 'raeder', text: { de: 'Am Vorplatz an zwei Fahrrädern klingeln', en: 'Ring the bells of two bikes on the forecourt' }, arten: ['rad'], anzahl: 2, einzeln: true },
  { id: 'bus', text: { de: 'An der Haltestelle dem Bus winken', en: 'Wave at the bus at the bus stop' }, arten: ['haltestelle'], anzahl: 1 },
];

export const offeneAuftraege = () => AUFTRAEGE.filter((a) => !stand.auftraege.includes(a.id)).slice(0, 3);
export const auftragZahl = (a: Auftrag) => Math.min(a.anzahl, stand.auftragTeil[a.id]?.length ?? 0);
export const auftragStand = (a: Auftrag) => (a.anzahl > 1 ? l({ de: `${auftragZahl(a)} von ${a.anzahl}`, en: `${auftragZahl(a)} of ${a.anzahl}` }) : '');

/** Etwas wurde ausprobiert: Zählt es für einen offenen Auftrag? Sonst sagt der Raum bei der Hälfte und am Ende, wie weit man ist. */
export function auftragTat(art: string, ding: string, bereich: string, neueArt: boolean) {
  let gezaehlt = false;
  for (const a of offeneAuftraege()) {
    if (!a.arten.includes(art) || (a.wo && a.wo !== bereich)) continue;
    const teil = (stand.auftragTeil[a.id] ??= []), was = a.einzeln ? ding : art;
    if (teil.includes(was)) continue;
    teil.push(was); gezaehlt = true;
    if (teil.length >= a.anzahl) {
      stand.auftraege.push(a.id); delete stand.auftragTeil[a.id];
      const neu = offeneAuftraege()[2];
      klang.fund();
      meldung(l({ de: 'Pausenauftrag erledigt', en: 'Break-time task done' }), neu ? l({ de: `Neu dazu: ${neu.text.de}`, en: `New one: ${neu.text.en}` }) : l(a.text), 'haken');
    }
    speichere(); // der Zwischenstand steht oben links beim Ziel
  }
  if (gezaehlt || !neueArt || !artenIn(bereich).has(art)) return;
  const [da, alle] = raumStand(bereich), name = BEREICHE.find((b) => b.id === bereich)!.name;
  if (alle < 4 || (da !== alle && da !== Math.ceil(alle / 2))) return;
  if (da === alle) klang.fund();
  meldung(l(name), da === alle ? l({ de: `Alles ausprobiert, ${alle} von ${alle}`, en: `Everything tried, ${alle} of ${alle}` }) : l({ de: `${da} von ${alle} Dingen ausprobiert`, en: `${da} of ${alle} things tried` }), 'raute');
}

// ---------- Was es in einem Bereich gibt ----------
const inhalt = new Map<string, Set<string>>();
/** Arten von Dingen je Bereich. Wird beim ersten Mal ausgezählt, dann stehen alle Möbel. */
function artenIn(id: string): Set<string> {
  let m = inhalt.get(id);
  if (!m) {
    const b = BEREICHE.find((x) => x.id === id); m = new Set();
    if (b) for (const s of STELLEN) if (TATEN[s.art] && (s.y > 7 ? 2 : s.y > 3.5 ? 1 : 0) === b.stock && s.x >= b.flaeche[0] && s.x <= b.flaeche[2] && s.z >= b.flaeche[1] && s.z <= b.flaeche[3]) m.add(s.art);
    inhalt.set(id, m);
  }
  return m;
}
/** Wie viele Arten von Dingen in diesem Bereich schon ausprobiert sind */
export function raumStand(id: string): [da: number, alle: number] {
  const m = [...artenIn(id)];
  return [m.filter((art) => stand.klein.some((k) => k.startsWith(`${art}.`))).length, m.length];
}
/** Bereiche, in denen es genug zu tun gibt */
export const raeumeMitDingen = () => BEREICHE.filter((b) => artenIn(b.id).size >= 4);

/** Ein offener Auftrag, für den es hier etwas zu tun gibt */
export function auftragHier(bereich: string): Auftrag | undefined {
  const da = artenIn(bereich);
  return offeneAuftraege().find((a) => (!a.wo || a.wo === bereich) && a.arten.some((art) => (art === 'person' ? ['atrium', 'gang', 'vorplatz', 'stock2'].includes(bereich) : da.has(art)) && (a.einzeln || !stand.auftragTeil[a.id]?.includes(art))));
}
