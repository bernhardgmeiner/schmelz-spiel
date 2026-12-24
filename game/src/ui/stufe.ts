// Frage nach der Schulstufe: im Figurenfenster vor dem ersten Start und als Zeile in den Einstellungen.

import type { Stufe } from '../aufgaben/stufe';
import { t } from '../i18n';
import { speichere, stand } from '../kern/stand';
import { el } from './dom';

const werte = (): [Exclude<Stufe, ''>, string, string][] => [['unter', t().unterstufe, t().unterstufeAlter], ['ober', t().oberstufe, t().oberstufeAlter]];

/** Zwei Knöpfe. Ohne Auswahl bleibt die Stufe offen, das Figurenfenster setzt dann beim Schließen die Unterstufe. */
export function stufenFrage(): HTMLElement {
  const reihe = el('div', 'karten gross');
  reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-label', t().stufenFrage);
  const knoepfe = werte().map(([id, name, alter], i) => {
    const b = el('button', '', el('span', '', name, el('br'), el('small', '', alter)));
    b.type = 'button';
    b.onclick = () => { stand.stufe = id; speichere(); male(); };
    b.onkeydown = (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
      e.preventDefault(); knoepfe[(i + d + knoepfe.length) % knoepfe.length].focus();
    };
    return b;
  });
  const male = () => knoepfe.forEach((b, i) => { const an = stand.stufe === werte()[i][0]; b.classList.toggle('an', an); b.setAttribute('aria-pressed', String(an)); });
  male();
  reihe.append(...knoepfe);
  return el('div', 'wahl', el('span', '', t().stufenFrage), reihe);
}

export function stufenZeile(geaendert: () => void): HTMLElement[] {
  const sel = el('select');
  werte().forEach(([id, name, alter]) => sel.append(new Option(`${name} (${alter})`, id)));
  sel.value = stand.stufe || 'ober'; // Spielstände von früher haben keine Angabe und die Aufgaben der Oberstufe
  sel.onchange = () => { stand.stufe = sel.value as Stufe; speichere(); geaendert(); };
  const hilfe = el('p', 'hilfe', t().stufenHilfe); hilfe.style.marginTop = '.5rem';
  return [el('h3', '', t().stufenTitel), el('label', 'zeile', el('span', '', t().stufe), sel), hilfe];
}
