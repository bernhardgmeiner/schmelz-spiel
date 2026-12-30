// Fragen nach Schulstufe und Länge von „Sieben Seiten“: im Figurenfenster vor dem ersten Start und als Zeilen in den Einstellungen.

import type { Stufe } from '../aufgaben/stufe';
import { t } from '../i18n';
import { speichere, stand } from '../kern/stand';
import { el } from './dom';

const werte = (): [Exclude<Stufe, ''>, string, string][] => [['unter', t().unterstufe, t().unterstufeAlter], ['ober', t().oberstufe, t().oberstufeAlter]];

const laengen = (): [boolean, string, string][] => [[false, t().ganz, t().ganzUnter], [true, t().kurz, t().kurzUnter]];

/** Zwei Knöpfe nebeneinander, Pfeiltasten wandern */
function paar<T>(name: string, werte: [T, string, string][], ist: () => T, setze: (id: T) => void): HTMLElement {
  const reihe = el('div', 'karten gross');
  reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-label', name);
  const knoepfe = werte.map(([id, name, alter], i) => {
    const b = el('button', '', el('span', '', name, el('br'), el('small', '', alter)));
    b.type = 'button';
    b.onclick = () => { setze(id); speichere(); male(); };
    b.onkeydown = (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
      e.preventDefault(); knoepfe[(i + d + knoepfe.length) % knoepfe.length].focus();
    };
    return b;
  });
  const male = () => knoepfe.forEach((b, i) => { const an = ist() === werte[i][0]; b.classList.toggle('an', an); b.setAttribute('aria-pressed', String(an)); });
  male();
  reihe.append(...knoepfe);
  return el('div', 'wahl', el('span', '', name), reihe);
}
/** Ohne Auswahl bleibt die Stufe offen, das Figurenfenster setzt dann beim Schließen die Unterstufe. */
export const stufenFrage = () => paar<Stufe>(t().stufenFrage, werte(), () => stand.stufe, (id) => { stand.stufe = id; });
export const laengenFrage = () => paar(t().laengenFrage, laengen(), () => stand.kurz, (k) => { stand.kurz = k; });
export function laengenZeile(geaendert: () => void): HTMLElement {
  const g = el('div', 'segment'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', t().laenge);
  laengen().forEach(([k, name, unter]) => { const i = el('input'); i.type = 'radio'; i.name = 'einst-laenge'; i.checked = stand.kurz === k; i.onchange = () => { stand.kurz = k; speichere(); geaendert(); }; g.append(el('label', '', i, el('span', '', name, el('small', '', unter)))); });
  return el('div', 'zeile breit', el('span', '', t().laenge, el('small', '', t().laengenHilfe)), g);
}

export function stufenZeile(geaendert: () => void): HTMLElement[] {
  const g = el('div', 'segment'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', t().stufe);
  werte().forEach(([id, name, alter]) => {
    const i = el('input'); i.type = 'radio'; i.name = 'einst-stufe'; i.checked = (stand.stufe || (stand.einfuehrung ? 'ober' : 'unter')) === id; // Spielstände von früher haben keine Angabe und die Aufgaben der Oberstufe
    i.onchange = () => { stand.stufe = id; speichere(); geaendert(); };
    g.append(el('label', '', i, el('span', '', name, el('small', '', alter))));
  });
  return [el('div', 'zeile breit', el('span', '', t().stufe, el('small', '', t().stufenHilfe)), g)];
}
