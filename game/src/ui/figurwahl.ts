// Die Auswahl im Fenster „Deine Figur“: Reiter mit Farben, Schnitten und Accessoires. Was gerade nichts bewirkt, wird nicht gezeigt.

import { l } from '../i18n';
import { jahreszeit } from '../kern/stand';
import { eigenerSchnitt, FARBEN, OUTFITS, VORGABE, WAHLEN, type Farbfeld, type Wahlfeld } from '../welt/ausstattung';
import type { Wahl } from '../welt/figur2';
import { el, knopf } from './dom';

export type Figurblick = 'ganz' | 'kopf' | 'oben' | 'beine';
type Reiter = 'figur' | 'gesicht' | 'haare' | 'kleidung' | 'dazu';
type T2 = { de: string; en: string };
const T = (de: string, en: string): T2 => ({ de, en });
/** Ein Feld: Name, wohin die Kamera schaut, wie weit sich die Figur dreht, und wann es überhaupt etwas bewirkt */
interface Feld { k: Wahlfeld | Farbfeld; name: T2; blick: Figurblick; dreh?: number; wenn?: (f: Wahl) => boolean }
const mitKopf = (f: Wahl) => f.frisur !== 'tuch', mitHaar = (f: Wahl) => !['tuch', 'glatze', 'stoppeln'].includes(f.frisur);

const REITER: [Reiter, T2, Figurblick, Feld[]][] = [
  ['figur', T('Körper', 'Body'), 'ganz', [
    { k: 'haut', name: T('Hautfarbe', 'Skin colour'), blick: 'ganz' }, { k: 'groesse', name: T('Größe', 'Height'), blick: 'ganz' }, { k: 'gang', name: T('Gangart', 'Way of walking'), blick: 'ganz' }]],
  ['gesicht', T('Gesicht', 'Face'), 'kopf', [
    { k: 'gesicht', name: T('Gesichtsform', 'Face shape'), blick: 'kopf' }, { k: 'auge', name: T('Augenfarbe', 'Eye colour'), blick: 'kopf' }, { k: 'sprossen', name: T('Sommersprossen', 'Freckles'), blick: 'kopf' }, { k: 'brille', name: T('Brille', 'Glasses'), blick: 'kopf' }]],
  ['haare', T('Haare', 'Hair'), 'kopf', [
    { k: 'frisur', name: T('Frisur', 'Hairstyle'), blick: 'kopf' }, { k: 'haar', name: T('Haarfarbe', 'Hair colour'), blick: 'kopf', wenn: (f) => mitKopf(f) && f.frisur !== 'glatze' },
    { k: 'straehne', name: T('Zweite Haarfarbe', 'Second hair colour'), blick: 'kopf', wenn: mitHaar }, { k: 'strfarbe', name: T('Farbe dafür', 'Its colour'), blick: 'kopf', wenn: (f) => mitHaar(f) && (f.straehne ?? 'keine') !== 'keine' },
    { k: 'deckelfarbe', name: T('Farbe des Kopftuchs', 'Headscarf colour'), blick: 'kopf', wenn: (f) => f.frisur === 'tuch' }]],
  ['kleidung', T('Kleidung', 'Clothes'), 'ganz', [
    { k: 'schnitt', name: T('Oberteil', 'Top'), blick: 'oben' }, { k: 'jacke', name: T('Farbe', 'Colour'), blick: 'oben' }, { k: 'muster', name: T('Muster', 'Pattern'), blick: 'oben' }, { k: 'motiv', name: T('Motiv', 'Motif'), blick: 'oben' },
    { k: 'zweit', name: T('Zweite Farbe', 'Second colour'), blick: 'oben', wenn: (f) => (f.muster ?? 'uni') !== 'uni' || (f.motiv ?? 'keines') !== 'keines' || f.schnitt === 'college' },
    { k: 'hosenart', name: T('Hose oder Rock', 'Trousers or skirt'), blick: 'beine' }, { k: 'hose', name: T('Farbe', 'Colour'), blick: 'beine' }, { k: 'schuhe', name: T('Schuhe', 'Shoes'), blick: 'beine' }]],
  ['dazu', T('Extras', 'Extras'), 'oben', [
    { k: 'deckel', name: T('Auf dem Kopf', 'On the head'), blick: 'kopf', wenn: mitKopf }, { k: 'deckelfarbe', name: T('Farbe', 'Colour'), blick: 'kopf', wenn: (f) => mitKopf(f) && (f.deckel ?? 'keiner') !== 'keiner' },
    { k: 'hals', name: T('Um den Hals', 'Around the neck'), blick: 'oben' }, { k: 'halsfarbe', name: T('Farbe', 'Colour'), blick: 'oben', wenn: (f) => ['schal', 'halstuch', 'kopfhoerer'].includes(f.hals ?? '') },
    { k: 'ohr', name: T('Ohrschmuck', 'Earrings'), blick: 'kopf', dreh: 0.6, wenn: mitKopf }, { k: 'arm', name: T('Am Handgelenk', 'On the wrist'), blick: 'ganz' },
    { k: 'sack', name: T('Rucksack', 'Backpack'), blick: 'oben', dreh: 2.5 }, { k: 'rucksack', name: T('Farbe', 'Colour'), blick: 'oben', dreh: 2.5, wenn: (f) => f.sack !== 'nein' }]],
];

/** Ein neues Aussehen aus dem Hut. Geschlecht, Alter, Größe und Gangart bleiben. */
export function wuerfle(f: Wahl) {
  const z = (n: number) => Math.floor(Math.random() * n), w = (p: number) => Math.random() < p, aus = (k: Wahlfeld, ab = 0) => WAHLEN[k][ab + z(WAHLEN[k].length - ab)][0], oft = (k: Wahlfeld, p: number) => (w(p) ? aus(k, 1) : WAHLEN[k][0][0]);
  const neu: Record<string, string | number | boolean> = { selbst: true };
  for (const k of Object.keys(FARBEN) as Farbfeld[]) neu[k] = z(FARBEN[k].length);
  const muster = oft('muster', 0.5);
  Object.assign(neu, { gesicht: aus('gesicht'), sprossen: oft('sprossen', 0.3), brille: oft('brille', 0.35), frisur: aus('frisur'), straehne: oft('straehne', 0.3), schnitt: aus('schnitt'), muster, motiv: muster === 'uni' ? oft('motiv', 0.6) : 'keines', hosenart: aus('hosenart'), deckel: oft('deckel', 0.4), hals: oft('hals', 0.35), ohr: oft('ohr', 0.35), arm: oft('arm', 0.5), sack: w(0.8) ? 'ja' : 'nein' });
  Object.assign(f, neu);
}

/** Baut Reiter und Felder. geaendert speichert und zieht die Figur um, zeig richtet die Kamera aus. */
export function figurwahl(f: Wahl, geaendert: () => void, zeig: (blick: Figurblick, dreh: number) => void): { wurzel: HTMLElement; zeichne: () => void } {
  let offen: Reiter = 'figur';
  const leiste = el('div', 'reiter'), seite = el('div', 'figur-seite'), ist = (k: string) => (f as unknown as Record<string, string | number | undefined>)[k];
  // Geschlecht und Alter gehören nur zum ersten Reiter
  leiste.setAttribute('role', 'tablist'); leiste.setAttribute('aria-label', l(T('Bereiche', 'Sections'))); seite.setAttribute('role', 'tabpanel');
  const setze = (k: string, v: string | number, feld?: Feld) => {
    (f as unknown as Record<string, string | number | boolean>)[k] = v; if (k === 'frisur') f.selbst = true;
    if (feld) zeig(feld.blick, feld.dreh ?? 0); geaendert(); zeichne(`${k}:${v}`);
  };
  /** Pfeiltasten wandern durch eine Reihe */
  const pfeile = (reihe: HTMLElement) => reihe.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0, i = [...reihe.children].indexOf(document.activeElement as HTMLElement); if (!d || i < 0) return;
    e.preventDefault(); (reihe.children[(i + d + reihe.children.length) % reihe.children.length] as HTMLElement).focus();
  });
  const reihe = (name: string, klasse: string, knoepfe: HTMLElement[]) => { const r = el('div', klasse, ...knoepfe); r.setAttribute('role', 'group'); r.setAttribute('aria-label', name); pfeile(r); return el('div', 'wahl', el('span', '', name), r); };
  const feld = (x: Feld) => {
    const name = l(x.name);
    if (Object.hasOwn(FARBEN, x.k)) {
      const jetzt = ist(x.k) ?? 0;
      // Haut von hell nach dunkel. Die Nummern im Spielstand bleiben, nur die Anzeige ist sortiert.
      const hell = (v: number) => 0.3 * (v >> 16) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255), alle = FARBEN[x.k as Farbfeld].map((v, i) => ({ v, i })); if (x.k === 'haut') alle.sort((p, q) => hell(q.v) - hell(p.v));
      return reihe(name, x.k === 'haut' ? 'farben zehn' : 'farben', alle.map(({ v, i }, nr) => {
        const b = el('button', jetzt === i ? 'farbe an' : 'farbe'); b.type = 'button'; b.dataset.id = `${x.k}:${i}`; b.style.background = `#${v.toString(16).padStart(6, '0')}`;
        b.setAttribute('aria-label', `${name} ${nr + 1}`); b.setAttribute('aria-pressed', String(jetzt === i)); b.onclick = () => setze(x.k, i, x); return b;
      }));
    }
    const jetzt = ist(x.k) ?? (x.k === 'schnitt' ? eigenerSchnitt(f.koerper) : VORGABE[x.k as Wahlfeld]);
    return reihe(name, 'karten', WAHLEN[x.k as Wahlfeld].map(([id, text]) => {
      const b = el('button', jetzt === id ? 'an' : '', el('span', '', l(text))); b.type = 'button'; b.dataset.id = `${x.k}:${id}`; b.setAttribute('aria-pressed', String(jetzt === id)); b.onclick = () => setze(x.k, id, x); return b;
    }));
  };
  function zeichne(fokus?: string) {
    wurzel.dataset.reiter = offen;
    leiste.replaceChildren(...REITER.map(([id, name, blick]) => {
      const b = knopf(l(name), id === offen ? 'an' : '', () => { offen = id; zeig(blick, 0); zeichne(`reiter:${id}`); wurzel.closest('.fenster-inhalt')?.scrollTo(0, 0); }); b.dataset.id = `reiter:${id}`;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === offen)); b.tabIndex = id === offen ? 0 : -1; return b;
    }));
    const felder = REITER.find(([id]) => id === offen)![3].filter((x) => !x.wenn || x.wenn(f)).map(feld);
    if (offen === 'kleidung') {
      felder.unshift(reihe(l(T('Fertige Outfits', 'Ready-made outfits')), 'karten', OUTFITS.map(([id, name, was]) => {
        const b = el('button', '', el('span', '', l(name))); b.type = 'button'; b.dataset.id = `outfit:${id}`; b.onclick = () => { Object.assign(f, was); zeig('ganz', 0); geaendert(); zeichne(`outfit:${id}`); }; return b;
      })));
      if (jahreszeit() === 'winter') felder.push(el('p', 'hilfe', l(T('Draußen trägst du im Winter eine Jacke darüber.', 'In winter you wear a coat over it outdoors.'))));
    }
    seite.replaceChildren(...felder); seite.setAttribute('aria-label', l(REITER.find(([id]) => id === offen)![1]));
    if (fokus) (wurzel.querySelector(`[data-id="${fokus}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  }
  pfeile(leiste);
  const wurzel = el('div', 'figurwahl', leiste, seite);
  zeichne();
  return { wurzel, zeichne: () => zeichne() };
}
