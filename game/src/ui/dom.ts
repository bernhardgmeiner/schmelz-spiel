// Kleine Helfer für die Oberfläche: Elemente, Symbole, Fenster, Meldungen.

import { t } from '../i18n';
import { klang } from '../kern/ton';

type Kind = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, klasse = '', ...kinder: Kind[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  for (const k of kinder) if (k) e.append(k);
  return e;
}

export function knopf(text: string, klasse: string, f: () => void, symbolName?: Symbolname): HTMLButtonElement {
  const b = el('button', klasse, symbolName && symbol(symbolName), el('span', '', text));
  b.type = 'button';
  b.onclick = () => { klang.klick(); f(); };
  return b;
}

const PFADE = {
  karte: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20"/>',
  journal: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
  foto: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
  menue: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  korb: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v5.5M14 10.5v5.5"/>',
  zu: '<path d="m6 6 12 12M18 6 6 18"/>',
  kopie: '<path d="M9 9h10v11H9zM5 15V4h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  datei: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9.500 14.500 12 12l2.500 2.500"/>',
  los: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',
  schloss: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  haken: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  link: '<path d="M10 13.6a4 4 0 0 0 6 .4l2.6-2.6a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10.4a4 4 0 0 0-6-.4l-2.6 2.6a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
  hoch: '<path d="m6 14.5 6-6 6 6"/>',
  runter: '<path d="m6 9.5 6 6 6-6"/>',
  ton: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  figur: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c.6-4.4 3.3-6.5 7-6.5s6.4 2.1 7 6.5"/>',
  regler: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  hilfe: '<path d="M9 9.3a3 3 0 1 1 4.3 2.7c-.9.5-1.3 1-1.3 2M12 17.500v.1"/><circle cx="12" cy="12" r="9"/>',
  code: '<path d="M5 4h14v16H5zM8.5 9h7M8.5 12.5h7M8.5 16h4"/>',
  sprache: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>',
  neu: '<path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4"/>',
  sprung: '<path d="M12 18V6M6.5 11 12 5.5 17.5 11M6 21h12"/>',
  eule: '<path d="M6.500 4.500 9 7.200c2-.8 4-.8 6 0l2.500-2.700.6 7.500c.3 5-2.400 8.500-6.100 8.500S5.600 17 5.900 12z"/><circle cx="9.400" cy="11" r="1.700"/><circle cx="14.600" cy="11" r="1.700"/><path d="m11.200 13.600.8 1.400.8-1.400"/>',
  turnen: '<circle cx="12" cy="4.500" r="2"/><path d="M4.500 5.500 9.500 9.500h5l5-4M12 9.500V14M12 14l-4 7M12 14l4 7"/>',
  ducken: '<path d="M12 4v11M6.500 10 12 15.500 17.500 10M6 20h12"/>',
  ball: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500v17M6 6c3 3.500 3 8.500 0 12M18 6c-3 3.500-3 8.500 0 12"/>',
  pokal: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.500c0 3 1.200 4.500 3.700 4.800M16 5h3.500c0 3-1.200 4.500-3.700 4.800M12 13v4M8.500 20h7M10 17h4"/>',
  lehr: '<path d="M3 9.5 12 5l9 4.5L12 14zM7 11.5V16c3 2.3 7 2.3 10 0v-4.500M21 9.500V15"/>',
  kipferl: '<path d="M4 15.5C3.500 9 8 5 12 5s8.500 4 8 10.500c-1.500.8-3 .3-3.700-1-.7-2-2.300-3.300-4.300-3.300s-3.600 1.300-4.300 3.300c-.7 1.300-2.200 1.800-3.700 1zM9.300 5.800l1 5.500M14.700 5.800l-1 5.500"/>',
  mitnehmen: '<path d="M5 12v8h14v-8M12 15V4M8 7.500 12 3.500l4 4"/>',
  raute: '<path d="M12 3l8 9-8 9-8-9z"/>',
  buch: '<path d="M12 6.5C10 5 7 4.500 3.500 4.800v13c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700v-13C17 4.500 14 5 12 6.500zM12 6.500v13"/>',
};
export type Symbolname = keyof typeof PFADE;

export function symbol(name: Symbolname): SVGSVGElement {
  const h = document.createElement('div');
  h.innerHTML = `<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">${PFADE[name]}</svg>`;
  return h.firstElementChild as SVGSVGElement;
}

// ---------- Fenster ----------
export interface Fenster {
  wurzel: HTMLElement;
  inhalt: HTMLElement;
  fuss: HTMLElement;
  schliessen: () => void;
}
const stapel: { schliessen: () => void; wurzel: HTMLElement; zubar: boolean; taste?: string }[] = [];
let beiWechsel: (offen: boolean) => void = () => {};
export const setzeFensterWechsel = (f: (offen: boolean) => void) => { beiWechsel = f; };
export const fensterOffen = () => stapel.length > 0;
/** Ist dieses Fenster das oberste? */
export const istOben = (f: Fenster) => stapel[stapel.length - 1]?.wurzel.parentElement === f.wurzel;

// ---------- Zurück-Taste ----------
// Jedes offene Fenster legt einen Eintrag in den Verlauf. „Zurück“ schließt dann das oberste Fenster und verlässt nicht die Seite.
const marke = (): number => Number((globalThis.history?.state as { wache?: number } | null)?.wache) || 0;
let wachen = marke(), schluck = false, raeumUhr = 0;
const stelleWachen = () => { clearTimeout(raeumUhr); while (!schluck && wachen < stapel.length) history.pushState({ wache: ++wachen }, ''); };
/** Fenster mit dem Knopf geschlossen: Der Eintrag im Verlauf geht mit, aber erst, wenn nicht gleich das nächste Fenster kommt */
const raeumeWachen = () => {
  clearTimeout(raeumUhr);
  raeumUhr = window.setTimeout(() => {
    const zuviel = wachen - stapel.length; if (zuviel <= 0 || schluck) return;
    wachen = stapel.length;
    if (marke() === wachen + zuviel) { schluck = true; history.go(-zuviel); }
  }, 250);
};
addEventListener('popstate', (e) => {
  if (schluck) { schluck = false; e.stopImmediatePropagation(); stelleWachen(); return; }
  const da = marke();
  if (!stapel.length || da >= wachen) { wachen = da; if (da) { e.stopImmediatePropagation(); raeumeWachen(); } return; }
  e.stopImmediatePropagation(); wachen = da;
  for (let n = stapel.length; n > da; n = stapel.length) { const f = stapel[n - 1]; if (f.zubar) f.schliessen(); if (stapel.length >= n) break; }
  stelleWachen();
});
if (wachen) raeumeWachen(); // nach dem Neuladen mit offenem Fenster

// Der Hauptknopf hat beim Öffnen schon den Fokus. Den Ring sieht nur, wer mit der Tastatur bedient.
document.addEventListener('keydown', () => document.documentElement.classList.add('mit-tastatur'), true);
document.addEventListener('pointerdown', () => document.documentElement.classList.remove('mit-tastatur'), true);
document.addEventListener('keydown', (e) => {
  const f = stapel[stapel.length - 1];
  if (!f) return;
  // Eine gehaltene Taste löst keinen Knopf aus, der gerade erst unter ihr aufgegangen ist
  if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLButtonElement) { e.preventDefault(); return; }
  if (e.key === 'Escape' && f.zubar) { e.stopPropagation(); e.preventDefault(); f.schliessen(); return; }
  // Dieselbe Taste, die Karte oder Buch geöffnet hat, schließt sie auch
  if (f.taste && e.code === f.taste && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.stopPropagation(); e.preventDefault(); f.schliessen(); return; }
  // Menülisten (Menü, Lift): mit den Pfeilen oder W und S durchgehen
  const liste = f.wurzel.querySelector('.menue-liste'), d = e.key === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.key === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0;
  if (liste && d && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const k = [...liste.querySelectorAll<HTMLElement>('button:not(:disabled)')], i = k.indexOf(document.activeElement as HTMLElement);
    e.preventDefault(); k[i < 0 ? (d > 0 ? 0 : k.length - 1) : (i + d + k.length) % k.length]?.focus();
    return;
  }
  if (e.key !== 'Tab') return;
  const ziele = [...f.wurzel.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], summary, audio[controls], video[controls], [tabindex="0"]')]
    .filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null && (x.tagName === 'SUMMARY' || !x.closest('details:not([open])')));
  if (!ziele.length) return;
  const erste = ziele[0], letzte = ziele[ziele.length - 1], jetzt = document.activeElement as HTMLElement;
  if (!f.wurzel.contains(jetzt) || jetzt === f.wurzel) { (e.shiftKey ? letzte : erste).focus(); e.preventDefault(); }
  else if (e.shiftKey && jetzt === erste) { letzte.focus(); e.preventDefault(); }
  else if (!e.shiftKey && jetzt === letzte) { erste.focus(); e.preventDefault(); }
}, true);

export function oeffneFenster(o: { titel: string; unter?: string; klasse?: string; beiZu?: () => void; zubar?: boolean; /** Taste, die das Fenster auch wieder schließt, z. B. „KeyM“ */ taste?: string; /** false hält das Fenster offen, zum Beispiel für eine Rückfrage */ vorZu?: () => boolean }): Fenster {
  const zurueck = document.activeElement as HTMLElement | null;
  const hinter = el('div', `fenster-hintergrund ${o.klasse ?? ''}`);
  const f = el('div', 'fenster');
  f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', o.titel);
  f.tabIndex = -1;
  const inhalt = el('div', 'fenster-inhalt'), fuss = el('div', 'fenster-fuss');
  const titel = el('div', 'fenster-titelbox', o.unter ? el('div', 'fenster-unter', o.unter) : null, el('h2', 'fenster-titel', o.titel));
  let offen = true;
  const schliessen = () => {
    if (!offen || o.vorZu?.() === false) return;
    offen = false;
    hinter.remove();
    stapel.splice(stapel.findIndex((x) => x.wurzel === f), 1);
    beiWechsel(stapel.length > 0); raeumeWachen();
    // Im Spiel bleibt der Fokus frei, damit E und Leertaste wirken; am Startbildschirm und in der Werkstatt geht er zurück auf den Knopf
    if ((stapel.length || zurueck?.closest('#start, .seite')) && zurueck?.isConnected) zurueck.focus();
    o.beiZu?.();
  };
  const kopf = el('div', 'fenster-kopf', titel);
  if (o.zubar !== false) {
    const zu = el('button', 'zu', symbol('zu'));
    zu.type = 'button'; zu.setAttribute('aria-label', t().schliessen); zu.onclick = schliessen;
    kopf.append(zu);
  }
  f.append(kopf, inhalt, fuss);
  hinter.append(f);
  // Der Klick, dessen Druck noch der Welt oder dem Fenster davor galt, löst hier nichts aus
  const auf = performance.now(); let gedrueckt = false;
  // Der zweite Tipp eines Doppeltipps zählt nicht. timeStamp ist der Augenblick des Tippens, auch wenn das Handy ihn erst später verarbeitet.
  hinter.addEventListener('pointerdown', (e) => { if (e.timeStamp - auf > 300) gedrueckt = true; }, true);
  hinter.addEventListener('click', (e) => { if (!gedrueckt && e.detail > 0 && e.timeStamp - auf < 450) { e.preventDefault(); e.stopPropagation(); } }, true);
  // Ein Klick daneben nimmt dem Fenster nicht den Fokus
  hinter.addEventListener('mousedown', (e) => { if (e.target === hinter) e.preventDefault(); });
  document.body.append(hinter);
  stapel.push({ schliessen, wurzel: f, zubar: o.zubar !== false, taste: o.taste });
  beiWechsel(true); stelleWachen();
  klang.oeffnen();
  requestAnimationFrame(() => { if (offen && !f.contains(document.activeElement)) f.focus({ preventScroll: true }); });
  return { wurzel: hinter, inhalt, fuss, schliessen };
}

/** Rückfrage im Stil des Spiels statt confirm(). */
export function frage(titel: string, text: string, ja: string, f: () => void) {
  const w = oeffneFenster({ titel, klasse: 'schmal' });
  w.inhalt.append(el('p', '', text));
  w.fuss.append(knopf(t().zurueck, '', w.schliessen), knopf(ja, 'haupt warn', () => { w.schliessen(); f(); }));
}

// ---------- Meldungen ----------
interface Karte { karte: HTMLElement; laenge: number }
const wartend: Karte[] = [];
let zeigt = false;
export function meldung(text: string, unter = '', sym?: Symbolname) {
  reiheEin(el('div', 'meldung-karte', sym && symbol(sym), el('div', '', el('strong', '', text), unter && el('span', '', unter))), text.length + unter.length);
}
/** Ein gefundenes Stück Papier: Die Sätze stehen gleich im Bild, nicht erst im Kapselbuch. */
export function papierstreifen(kopf: string, saetze: string[], fuss: string) {
  raeumePapier(kopf);
  const karte = el('div', 'meldung-karte streifen', el('div', '', el('small', '', kopf), ...saetze.map((s) => el('p', '', s)), el('span', '', fuss)));
  karte.dataset.kopf = kopf;
  reiheEin(karte, kopf.length + saetze.join('').length + fuss.length);
}
/** Papierstreifen wegräumen, die von einem neueren Stück derselben Seite überholt sind; ohne Angabe alle. Nachlesen kann man sie im Kapselbuch. */
export function raeumePapier(kopf?: string) {
  const alt = (k: HTMLElement) => k.classList.contains('streifen') && (!kopf || k.dataset.kopf === kopf);
  for (let i = wartend.length - 1; i >= 0; i--) if (alt(wartend[i].karte)) wartend.splice(i, 1);
  for (const k of document.querySelectorAll<HTMLElement>('#meldungen .streifen')) if (alt(k)) k.click();
}
function reiheEin(karte: HTMLElement, laenge: number) {
  if (wartend.length > 5) wartend.shift();
  wartend.push({ karte, laenge });
  if (!zeigt) naechsteMeldung();
}
function naechsteMeldung() {
  // Startbild und offene Fenster nicht überdecken: Meldungen warten, bis man spielt
  if ((stapel.length || document.body.classList.contains('im-start')) && wartend.length) { zeigt = true; setTimeout(naechsteMeldung, 300); return; }
  const m = wartend.shift();
  zeigt = !!m;
  if (!m) return;
  const box = document.getElementById('meldungen')!;
  const e = m.karte;
  box.append(e);
  // So lange, wie man zum Lesen braucht. Der Mauszeiger darauf hält sie an, ein Tipp schließt sie.
  let rest = Math.min(9000, 2200 + 60 * m.laenge) * (wartend.length ? 0.75 : 1), steht = false;
  const weg = () => { if (!uhr) return; clearInterval(uhr); uhr = 0; e.classList.add('weg'); setTimeout(() => { e.remove(); naechsteMeldung(); }, 300); };
  let uhr = window.setInterval(() => { if (!steht && !stapel.length) rest -= 100; if (rest <= 0) weg(); }, 100);
  e.onmouseenter = () => { steht = true; };
  e.onmouseleave = () => { steht = false; };
  e.onclick = weg;
}
