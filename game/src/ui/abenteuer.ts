// Die Auswahl: frei herumgehen oder eines der beiden Abenteuer. Dieselben Angaben stehen am Startbildschirm, im Menü und bei Frau Brandl.

import { l, t } from '../i18n';
import { abenteuerStand } from '../kern/stand';
import type { Zweisprachig } from '../spiel/orte';
import { el, knopf, oeffneFenster } from './dom';

const z = (de: string, en: string): Zweisprachig => ({ de, en });
export type Stueckname = 'frei' | 'abend' | 'seiten';
export type Abenteuername = Exclude<Stueckname, 'frei'>;

export interface Auswahl {
  /** Was gerade läuft oder gewählt ist, '' bei Quests und Übungspaketen */
  jetzt: () => Stueckname | '';
  waehle: (s: Stueckname) => void;
  /** Lädt die Schule noch? Dann geht „Sieben Seiten“ erst danach los. */
  bereit: () => boolean;
  /** Spielstand vom anderen Gerät holen (nur, wo „Sieben Seiten“ schon geladen ist) */
  laden?: () => void;
}

export const ABENTEUER: Record<Abenteuername, { titel: Zweisprachig; kurz: Zweisprachig; text: Zweisprachig; umfang: Zweisprachig; bild: string; paket: 'abend' | 'abenteuer'; von: number }> = {
  abend: {
    titel: z('Der offene Abend', 'The open evening'), kurz: z('Mach Licht im finsteren Haus', 'Light up a dark school'), bild: './start/abend.webp', paket: 'abend', von: 12,
    text: z('Um halb acht kommen Gäste, und vier Räume sind noch finster. Jede Aufgabe, die du löst, macht Licht und hängt als Tafel an der Wand. Dann fragen die Gäste nach, und irgendwo im Haus fehlt ein Kind.', 'Guests are coming at half past seven, and four rooms are still in the dark. Every task you solve brings light and goes up on the wall as a board. Then the guests start asking questions, and somewhere in the building a child’s gone missing.'),
    umfang: z('12 Aufgaben in 4 Räumen', '12 tasks in 4 rooms'),
  },
  seiten: {
    titel: z('Sieben Seiten', 'Seven pages'), kurz: z('Öffne die Zeitkapsel von 1973', 'Open the 1973 time capsule'), bild: './start/seiten.webp', paket: 'abenteuer', von: 7,
    text: z('Am Schuldach steht eine Zeitkapsel von 1973. Sie hätte 1998 geöffnet werden sollen. Im Kapselbuch fehlen sieben Seiten. Finde heraus, warum.', 'There’s a time capsule from 1973 on the school roof. It should’ve been opened in 1998. Seven pages are missing from the capsule book. Find out why.'),
    umfang: z('36 Aufgaben im ganzen Haus, für Unterstufe oder Oberstufe', '36 tasks all over the building, for lower or upper school'),
  },
};
/** „4 von 7 Siegeln“, „3 von 12 Aufgaben“ oder, wenn noch nichts begonnen ist, worum es geht */
export function wieWeit(a: Abenteuername): string {
  const s = abenteuerStand(ABENTEUER[a].paket), von = ABENTEUER[a].von;
  if (s.fertig) return l(z('Fertig gespielt', 'Finished'));
  if (!s.begonnen) return '';
  return a === 'seiten' ? l(z(`${s.siegel} von ${von} Siegeln`, `${s.siegel} of ${von} seals`)) : l(z(`${Math.min(von, s.geloest)} von ${von} Aufgaben`, `${Math.min(von, s.geloest)} of ${von} tasks`));
}

/** Zwei Bildkacheln für den Startbildschirm */
export const kacheln = (o: Auswahl) => (['abend', 'seiten'] as const).map((a) => {
  const x = ABENTEUER[a], b = el('button', `abenteuer-kachel ${a}`, el('span', '', el('strong', '', l(x.titel)), el('small', '', wieWeit(a) || l(x.kurz))));
  b.type = 'button'; b.style.setProperty('--bild', `url("${new URL(x.bild, document.baseURI).href}")`); b.onclick = () => zeigeEines(o, a);
  return b;
});

/** Ein Abenteuer mit Bild, Handlung und Startknopf */
export function zeigeEines(o: Auswahl, a: Abenteuername) {
  const x = ABENTEUER[a], s = abenteuerStand(x.paket), w = oeffneFenster({ titel: l(x.titel), klasse: 'schmal abenteuer-fenster' }), bild = el('div', 'abenteuer-bild'); bild.style.backgroundImage = `url("${x.bild}")`;
  const los = knopf('', 'haupt', () => { w.schliessen(); o.waehle(a); }, 'los'), schrift = los.lastElementChild as HTMLElement;
  const male = () => { const warten = a === 'seiten' && !o.bereit(); los.disabled = warten; schrift.textContent = warten ? t().laden : s.begonnen ? t().weiterspielen : t().beginnen; return warten; };
  if (male()) { const uhr = window.setInterval(() => { if (!w.wurzel.isConnected || !male()) clearInterval(uhr); }, 200); }
  w.inhalt.append(bild, el('p', '', l(x.text)), el('p', 'abenteuer-umfang', wieWeit(a) || l(x.umfang)));
  if (a === 'seiten' && o.laden) w.fuss.append(knopf(t().mitnehmenKurz, 'still', () => { w.schliessen(); o.laden!(); }, 'mitnehmen'));
  w.fuss.append(los); requestAnimationFrame(() => los.focus({ preventScroll: true }));
}

/** Alles auf einen Blick, aus dem Menü oder von Frau Brandl */
export function zeigeAuswahl(o: Auswahl) {
  const w = oeffneFenster({ titel: l(z('Was möchtest du tun?', 'What would you like to do?')) }), hier = o.jetzt();
  const zeile = (s: Stueckname, titel: string, text: string, bild: string, unter: string, knopfText: string) => {
    const b = el('div', 'abenteuer-bild'); if (bild) b.style.backgroundImage = `url("${bild}")`;
    const k = s === hier ? el('span', 'abenteuer-hier', l(z('Hier bist du gerade', 'You’re here now'))) : knopf(knopfText, s === 'frei' ? '' : 'betont', () => { w.schliessen(); if (s === 'frei') o.waehle(s); else zeigeEines(o, s); });
    return el('div', `abenteuer-zeile ${s}`, b, el('div', '', el('h3', '', titel), el('p', '', text), unter && el('small', '', unter), k));
  };
  w.inhalt.append(zeile('frei', l(z('Frei herumgehen', 'Walk around freely')), l(z('Alle Räume sind offen, die Karte bringt dich überallhin. Es gibt Tafeln, Fundstücke und vier Spiele, aber keine Aufgaben.', 'Every room’s open and the map takes you anywhere. There are signs, finds and four games, but no tasks.')), './start/frei.webp', '', l(z('Losgehen', 'Off you go'))),
    ...(['abend', 'seiten'] as const).map((a) => zeile(a, l(ABENTEUER[a].titel), l(ABENTEUER[a].kurz) + '.', ABENTEUER[a].bild, wieWeit(a) || l(ABENTEUER[a].umfang), l(z('Ansehen', 'Take a look')))),
    werkstattZeile(),
    el('p', 'hilfe', l(z('Dein Stand bleibt überall erhalten, du kannst jederzeit wechseln.', 'Your progress is kept everywhere, so you can switch at any time.'))));
}

/** Selbst bauen gehört zur Auswahl dazu, auch mitten im Spiel */
function werkstattZeile() {
  const bild = el('div', 'abenteuer-bild'), a = el('a', 'knopf-link', l(z('Zur Werkstatt', 'Open the workshop')));
  bild.style.backgroundImage = 'url("./start/aufgabe.webp")'; a.href = './werkstatt.html';
  return el('div', 'abenteuer-zeile werkstatt', bild, el('div', '', el('h3', '', l(z('Eigene Quest bauen', 'Build your own quest'))), el('p', '', l(z('Aus deinen Fragen oder einem Arbeitsblatt wird ein Spiel im Schulhaus.', 'Your questions or a worksheet become a game set in the school.'))), a));
}
