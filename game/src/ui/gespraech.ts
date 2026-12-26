// Gespräche als Untertitel: kurze Sätze, dazwischen Antworten zur Auswahl.
// Bedienung: E, Leertaste, Eingabe oder ein Tipp irgendwohin blättern weiter; Antworten mit
// den Ziffern, mit den Pfeiltasten oder mit Tab und Eingabe.

import { l, t } from '../i18n';
import { stand } from '../kern/stand';
import { klang, setzeSprechen } from '../kern/ton';
import type { Charakter, Zweisprachig } from '../spiel/orte';
import { redetNoch, redeZu, type Rede } from '../welt/lippen';
import { el, istOben, knopf, oeffneFenster, raeumePapier } from './dom';

export interface Antwort {
  text: Zweisprachig;
  /** Was nach dieser Antwort gesagt wird */
  folgt?: Schritt[];
  /** Was diese Antwort bewirkt */
  tu?: () => void;
}
export type Schritt =
  | { text: Zweisprachig; /** anderer Sprecher als die Figur, z. B. eine Seite aus dem Buch */ wer?: Zweisprachig; /** wird ausgeführt, sobald der Satz erscheint */ tu?: () => void }
  | { wahl: Antwort[] };

/** Kamera und Bildschirm stellen sich auf das Gespräch ein. art 'kapsel' behält die Kamera an der Zeitkapsel. */
export type Gespraechsart = 'schulter' | 'kapsel';
let beiGespraech: (c: Charakter | null, art: Gespraechsart) => void = () => {};
export const setzeGespraechKamera = (f: (c: Charakter | null, art: Gespraechsart) => void) => { beiGespraech = f; };

/** Der Mund spricht den Satz, der gerade dasteht; beim Vorlesen eines fremden Texts bleibt er zu. */
let satz: Rede | null = null;
export const satzJetzt = () => satz;
export const mundOffen = () => redetNoch(satz);

const sagt = (text: Zweisprachig, wer?: Zweisprachig): Schritt => ({ text, wer });
export { sagt };

/** Führt ein Gespräch. ende() wird nur gerufen, wenn es bis zum Schluss geführt wurde.
 *  fest = true: lässt sich nicht mit Esc abbrechen (Schluss der Geschichte). */
export function sprich(c: Charakter, schritte: Schritt[], ende: () => void = () => {}, art: Gespraechsart = 'schulter', fest = false) {
  const offen = [...schritte];
  let zeichen = 0, timer = 0, fertig = false, ganz = '', waehlt = false;
  beiGespraech(c, art); setzeSprechen(true); raeumePapier();
  const w = oeffneFenster({ titel: c.name, klasse: 'gespraech', zubar: !fest, beiZu: () => { clearInterval(timer); document.removeEventListener('keydown', taste); setzeSprechen(false); beiGespraech(null, art); if (fertig) ende(); } });
  const name = w.wurzel.querySelector('.fenster-titel') as HTMLElement;
  const text = el('p', 'gespraech-text'), wahl = el('div', 'gespraech-wahl');
  // Der Satz erscheint buchstabenweise. Vorleseprogramme bekommen ihn einmal ganz.
  const ton = el('div', 'nur-ton');
  // Der noch nicht gezeigte Rest steht unsichtbar dahinter: So ist das Feld von Anfang an so hoch wie der Satz und wächst nicht beim Schreiben
  const da = document.createTextNode(''), rest = el('span', 'gespraech-rest'); text.append(da, rest);
  const zeige = (n: number) => { da.data = ganz.slice(0, n); rest.textContent = ganz.slice(n); };
  text.setAttribute('aria-hidden', 'true'); ton.setAttribute('aria-live', 'polite');
  const hoehe = 0.8 + ([...c.id].reduce((s, z) => s + z.charCodeAt(0), 0) % 7) * 0.09;
  const weiter = knopf(t().weiter, 'haupt', () => {
    if (waehlt) return;
    if (zeichen < ganz.length) { zeichen = ganz.length; clearInterval(timer); zeige(zeichen); return; }
    naechster();
  });
  const naechster = () => {
    const s = offen.shift();
    if (!s) { fertig = true; w.schliessen(); return; }
    if ('wahl' in s) { zeigeWahl(s.wahl); return; }
    s.tu?.();
    name.textContent = s.wer ? l(s.wer) : c.name;
    name.classList.toggle('fremd', !!s.wer);
    ganz = l(s.text); zeichen = 0;
    satz = s.wer ? null : redeZu(ganz);
    ton.textContent = `${name.textContent}: ${ganz}`;
    clearInterval(timer);
    if (stand.einst.ruhig) { zeichen = ganz.length; zeige(zeichen); return; }
    zeige(0);
    let n = 0;
    timer = window.setInterval(() => {
      zeichen = Math.min(ganz.length, zeichen + 2); zeige(zeichen);
      if (++n % 3 === 1 && !s.wer) klang.wort(hoehe);
      if (zeichen >= ganz.length) clearInterval(timer);
    }, 28);
  };
  const zeigeWahl = (antworten: Antwort[]) => {
    const seit = performance.now();
    waehlt = true; weiter.hidden = true; satz = null;
    w.wurzel.classList.add('waehlt');
    wahl.replaceChildren(...antworten.map((a, i) => {
      const b = el('button', 'gespraech-antwort', el('kbd', '', String(i + 1)), el('span', '', l(a.text)));
      b.type = 'button';
      b.onclick = (e) => {
        // Wer am Touchgerät schnell weitertippt, wählt damit nicht gleich eine Antwort
        if ((e as PointerEvent).pointerType === 'touch' && performance.now() - seit < 350) return;
        klang.klick();
        waehlt = false; weiter.hidden = false; wahl.replaceChildren();
        w.wurzel.classList.remove('waehlt');
        a.tu?.();
        if (a.folgt) offen.unshift(...a.folgt);
        naechster();
        weiter.focus();
      };
      return b;
    }));
    setTimeout(() => (wahl.firstElementChild as HTMLElement | null)?.focus(), 30);
  };
  w.inhalt.append(text, ton, wahl);
  w.fuss.append(weiter);
  // Ein Tipp oder Klick irgendwohin blättert weiter. Er muss hier begonnen haben: Das Loslassen des Aktionsknopfs zählt nicht.
  let begonnen = false;
  w.wurzel.addEventListener('pointerdown', () => { begonnen = true; });
  w.wurzel.addEventListener('click', (e) => {
    if (!begonnen || waehlt || (e.target as Element).closest('button') || getSelection()?.toString()) return;
    weiter.click();
  });
  // Am Dokument, damit die Tasten auch nach einem Klick neben das Fenster gelten
  function taste(e: KeyboardEvent) {
    if (!istOben(w) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (waehlt) {
      const k = [...wahl.children] as HTMLElement[], i = k.indexOf(document.activeElement as HTMLElement), n = parseInt(e.key, 10);
      if (n >= 1 && n <= k.length) { e.preventDefault(); k[n - 1].click(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); k[(i + 1) % k.length].focus(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); k[(i + k.length - 1) % k.length].focus(); }
      else if (e.code === 'KeyE' && i >= 0 && !e.repeat) { e.preventDefault(); k[i].click(); }
      return;
    }
    const aufKnopf = document.activeElement instanceof HTMLButtonElement;
    if (e.code === 'KeyE' || ((e.code === 'Space' || e.code === 'Enter') && !aufKnopf)) { e.preventDefault(); if (!e.repeat) weiter.click(); }
  }
  document.addEventListener('keydown', taste);
  naechster();
  setTimeout(() => { if (!waehlt) weiter.focus(); }, 30);
}
