// Die Seiten des Spiels: Karte, Journal, Menü, Einstellungen, Figur, Hilfe, Abschlusscode.

import { ladeKarte, type Karte } from '../welt/karte';
import { STADION, stockwerk } from '../welt/masse';
import type { Fortschritt } from '../fortschritt';
import { l, setzeSprache, sprache, t } from '../i18n';
import { erzeugeCode } from '../code';
import type { Aufgabe } from '../aufgaben/daten';
import { jahreszeit, speichere, stand, type Einstellungen } from '../kern/stand';
import { lautstaerke, spieleNoten } from '../kern/ton';
import { FRISUREN, HAAR, HAUT, HOSE, JACKE, KOERPER, RUCKSACK } from '../welt/figur2';
import { auftragsListe, siegelLeiste, type Geschichte } from '../spiel/geschichte';
import { LEXIKON } from '../spiel/lexikon';
import { SPIELNAMEN, wertText } from '../spiel/minispiele';
import { BEREICHE, KIPFERL, TAFELN, type Bereich, type P3 } from '../spiel/orte';
import type { Station } from '../spiel/stationen';
import { el, frage, knopf, oeffneFenster, symbol, type Symbolname } from './dom';

export interface Spielsicht {
  paket: string;
  pakete: string[];
  aufgaben: Aufgabe[];
  fortschritt: Fortschritt;
  geschichte: Geschichte;
  stationen: Station[];
  touch: () => boolean;
  ort: () => { x: number; y: number; z: number; blick: number };
  reise: (ziel: P3, blick: number) => void;
  neueFigur: () => void;
  figurKamera: (an: boolean) => void;
  einstellungGeaendert: (k: keyof Einstellungen) => void;
  neustart: () => void;
  foto: () => void;
}

export const paketName = (p: string) => (p === 'abenteuer' ? t().abenteuer : p === 'demo' ? t().demo : p === 'probe' ? 'Probe' : p);

// ---------- Karte ----------
type Sicht = 'eg' | 'og1' | 'og2' | 'umgebung';
const RAHMEN: Record<Sicht, [x: number, z: number, breite: number, hoehe: number]> = { eg: [-27, -27, 54, 142], og1: [-27, 4, 54, 38], og2: [-27, 4, 54, 38], umgebung: [-118, -226, 330, 400] };

/** Weltkoordinaten (x = Osten, z = Süden) zu Karte. Sonst ist Norden oben; das lange Erdgeschoß liegt im Querformat, dann ist Norden links. */
let quer = true;
const kx = (x: number, z: number) => (quer ? z : x), ky = (x: number, z: number) => (quer ? -x : z);
let gelaende: Promise<Karte> | null = null;
const NS = 'http://www.w3.org/2000/svg';
function s<K extends keyof SVGElementTagNameMap>(tag: K, attr: Record<string, string | number>, text = ''): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, String(v));
  if (text) e.textContent = text;
  return e;
}

export function zeigeKarte(sp: Spielsicht) {
  const w = oeffneFenster({ titel: t().karte, unter: t().karteHilfe, klasse: 'weit karte-fenster' });
  const ort = sp.ort();
  const breit = innerWidth > 760, hier = stockwerk(ort.y);
  let sicht: Sicht = hier === 2 ? 'og2' : hier === 1 ? 'og1' : Math.abs(ort.x) < 26 && ort.z > -26 && ort.z < 114 ? 'eg' : 'umgebung';
  const reiter = el('div', 'reiter'), bild = el('div', 'karte-bild'), liste = el('div', 'karte-liste');
  reiter.setAttribute('role', 'tablist');
  const reise = (b: Bereich) => { w.schliessen(); sp.reise(b.reise, b.blick); };
  const inSicht = (b: Bereich) => (sicht === 'umgebung' ? b.stock === 0 : sicht === 'og1' ? b.stock === 1 : sicht === 'og2' ? b.stock === 2 : b.stock === 0 && b.flaeche[0] > -26 && b.flaeche[2] < 26 && b.flaeche[3] - b.flaeche[1] < 60);
  const zeichne = () => {
    quer = breit && sicht === 'eg';
    reiter.replaceChildren(...(['eg', 'og1', 'og2', 'umgebung'] as Sicht[]).map((x) => {
      const b = knopf(x === 'eg' ? t().erdgeschoss : x === 'og1' ? t().stock1 : x === 'og2' ? t().stock2 : l({ de: 'Umgebung', en: 'Surroundings' }), x === sicht ? 'an' : '', () => { sicht = x; zeichne(); (reiter.querySelector('.an') as HTMLElement).focus(); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(x === sicht));
      return b;
    }));
    const [x0, z0, bw, bh] = RAHMEN[sicht];
    const [vb, vh] = quer ? [bh, bw] : [bw, bh], vx = quer ? z0 : x0, vy = quer ? -(x0 + bw) : z0;
    const svg = s('svg', { viewBox: `${vx} ${vy} ${vb} ${vh}`, class: 'plan' });
    const e = quer ? bw / 72 : sicht === 'umgebung' ? (breit ? 3.6 : 4.4) : bh / (sicht === 'eg' ? 105 : 62); // Größeneinheit
    const rechteck = (ax: number, az: number, bx: number, bz: number) => ({ x: Math.min(kx(ax, az), kx(bx, bz)), y: Math.min(ky(ax, az), ky(bx, bz)), width: quer ? bz - az : bx - ax, height: quer ? bx - ax : bz - az });
    if (sicht === 'umgebung') {
      const land = s('g', { class: 'plan-land' });
      svg.append(land);
      gelaende ??= ladeKarte();
      gelaende.then((k) => {
        const pfad = (g: [number, number][], zu = true) => `M${g.map(([x, z]) => `${x.toFixed(1)} ${z.toFixed(1)}`).join('L')}${zu ? 'Z' : ''}`;
        for (const p of k.plaetze) land.append(s('path', { d: pfad(p.g), fill: p.art === 'pitch' ? '#d98a6a' : '#cfe0b4' }));
        for (const w of k.wege) land.append(s('path', { d: pfad(w.g, false), fill: 'none', stroke: w.k ? '#ffffff' : '#f3e7cf', 'stroke-width': w.b, 'stroke-linejoin': 'round' }));
        land.append(s('path', { d: k.haeuser.map((h) => pfad(h.g)).join(''), fill: '#d8cbb6', stroke: '#b9a98e', 'stroke-width': 0.5 }));
        land.append(s('path', { d: k.huetten.map(([x, z, b, q]) => `M${x - b / 2} ${z - q / 2}h${b}v${q}h${-b}Z`).join(''), fill: '#c9b48f' }));
      }).catch(() => { gelaende = null; });
      svg.append(s('rect', { ...rechteck(-22, 0, 22, 83), rx: 2, fill: '#e6bb8c', stroke: '#17324a', 'stroke-width': 1 }));
      const { x: ux, gerade, zN, zS } = STADION, ur = 37;
      svg.append(s('path', { d: `M${ux + ur} ${zN}V${zN - gerade}A${ur} ${ur} 0 0 0 ${ux - ur} ${zS}V${zN}A${ur} ${ur} 0 0 0 ${ux + ur} ${zN}Z`, fill: '#a9c98a', stroke: '#c9573c', 'stroke-width': 9, opacity: 0.9 }));
      svg.append(s('text', { x: kx(0, 41), y: ky(0, 41) + e, class: 'plan-text', 'font-size': e * 3.4, 'text-anchor': 'middle' }, l({ de: 'Schule', en: 'School' })));
    }
    for (const b of BEREICHE.filter(inSicht).sort((p, q) => groesse(q) - groesse(p))) {
      if (sicht === 'umgebung' && Math.abs(b.reise[0]) < 26 && b.id !== 'garten' && b.id !== 'stadion') continue;
      const [ax, az, bx, bz] = b.flaeche, g = s('g', { class: 'plan-ort', tabindex: -1 });
      g.append(s('rect', { ...rechteck(ax, az, bx, bz), rx: e * 1.2, fill: b.farbe, 'fill-opacity': b.id === 'dach' ? 0.75 : 0.26, stroke: b.farbe, 'stroke-width': e * 0.5 }));
      const mx = (ax + bx) / 2, mz = b.id === 'galerie' || b.id === 'stock2' ? 34 : b.id === 'gang' ? (quer ? 47 : 41) : (az + bz) / 2;
      const cx = kx(mx, mz), cy = ky(mx, mz);
      g.append(s('text', { x: cx, y: cy, class: 'plan-text', 'font-size': sicht === 'og1' ? Math.min(e * 3, 13 / l(b.kurz).length) : e * 3, 'text-anchor': 'middle' }, l(b.kurz)));
      const z = sp.stationen.filter((x) => x.bereich === b.id);
      if (z.length) g.append(s('text', { x: cx, y: cy + e * 3, class: 'plan-zahl', 'font-size': e * 2.4, 'text-anchor': 'middle' }, `${z.filter((x) => sp.fortschritt.istGeloest(x.aufgabe.id)).length}/${z.length}`));
      g.addEventListener('click', () => reise(b));
      svg.append(g);
    }
    const stockPasst = (y: number) => stockwerk(y) === (sicht === 'og2' ? 2 : sicht === 'og1' ? 1 : 0);
    for (const st of sp.stationen) {
      if (!stockPasst(st.pos.y)) continue;
      const r = e * 0.95, x = kx(st.pos.x, st.pos.z), y = ky(st.pos.x, st.pos.z);
      svg.append(s('path', { d: `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`, fill: sp.fortschritt.istGeloest(st.aufgabe.id) ? '#3fae72' : '#ffa62b', stroke: '#17324a', 'stroke-width': e * 0.25, 'pointer-events': 'none' }));
    }
    const ziel = sp.geschichte.ziel(ort).ort;
    if (ziel && stockPasst(ziel[1])) svg.append(s('circle', { cx: kx(ziel[0], ziel[2]), cy: ky(ziel[0], ziel[2]), r: e * 2.1, fill: 'none', stroke: '#e0483b', 'stroke-width': e * 0.6, class: 'plan-ziel' }));
    if (stockPasst(ort.y)) {
      // Figur schaut bei blick 0 nach Norden
      const grad = (quer ? -90 : 0) - (ort.blick * 180) / Math.PI;
      svg.append(s('path', { d: `M0 ${-e * 2.4}L${e * 1.7} ${e * 1.8}L0 ${e * 0.9}L${-e * 1.7} ${e * 1.8}Z`, fill: '#17324a', stroke: '#fdf8ee', 'stroke-width': e * 0.45, transform: `translate(${kx(ort.x, ort.z)} ${ky(ort.x, ort.z)}) rotate(${grad})`, 'pointer-events': 'none' }));
    }
    svg.append(s('text', { x: vx + vb - e * 2, y: vy + e * 4.5, class: 'plan-text', 'font-size': e * 3, 'text-anchor': 'end' }, l(quer ? { de: '← Norden', en: '← North' } : { de: '↑ Norden', en: '↑ North' })));
    bild.replaceChildren(svg);
    liste.replaceChildren(...BEREICHE.filter((b) => (sicht === 'umgebung' ? !inSichtEg(b) && b.stock === 0 : inSicht(b))).map((b) => {
      const k = knopf(l(b.name), 'ort-knopf', () => reise(b));
      k.style.setProperty('--farbe', b.farbe);
      return k;
    }));
  };
  const groesse = (b: Bereich) => (b.flaeche[2] - b.flaeche[0]) * (b.flaeche[3] - b.flaeche[1]);
  const inSichtEg = (b: Bereich) => b.stock === 0 && b.flaeche[0] > -26 && b.flaeche[2] < 26 && b.flaeche[3] - b.flaeche[1] < 60;
  zeichne();
  w.inhalt.append(reiter, el('div', 'karte-reihe', bild, liste), el('p', 'hilfe', l({ de: 'Die Räume sind für das Spiel erfunden und zeigen nicht den echten Plan der Schule.', en: 'The rooms are invented for the game and do not show the school’s real floor plan.' })));
}

// ---------- Journal ----------
export function zeigeJournal(sp: Spielsicht, start: 'auftraege' | 'lexikon' | 'erfolge' = sp.geschichte.aktiv ? 'auftraege' : 'erfolge') {
  const w = oeffneFenster({ titel: t().journal, klasse: 'weit' });
  const reiter = el('div', 'reiter'), seite = el('div', 'journal-seite');
  reiter.setAttribute('role', 'tablist');
  const seiten = (sp.geschichte.aktiv ? ['auftraege', 'lexikon', 'erfolge'] : ['lexikon', 'erfolge']) as (typeof start)[];
  const zeige = (x: typeof start, fokus = false) => {
    reiter.replaceChildren(...seiten.map((n) => {
      const b = knopf(t()[n], n === x ? 'an' : '', () => zeige(n, true));
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(n === x));
      return b;
    }));
    if (fokus) (reiter.querySelector('.an') as HTMLElement).focus();
    seite.replaceChildren();
    if (x === 'auftraege') seite.append(siegelLeiste(), auftragsListe(sp.geschichte));
    if (x === 'lexikon') {
      seite.append(el('p', 'hilfe', l({ de: `Tafeln mit blauer Raute findest du drinnen und draußen: ${stand.tafeln.length} von ${TAFELN.length} gelesen.`, en: `You’ll find signs with a blue diamond indoors and outdoors: ${stand.tafeln.length} of ${TAFELN.length} read.` })));
      for (const e of LEXIKON) {
        if (!stand.tafeln.includes(e.id)) { seite.append(el('div', 'lexikon zu', symbol('schloss'), el('span', '', t().nichtGefunden))); continue; }
        seite.append(el('details', 'lexikon', el('summary', '', l(e.titel)), el('p', '', l(e.text)), el('p', 'quelle', `${t().quelle}: ${e.quelle}`)));
      }
    }
    if (x === 'erfolge') {
      const r = sp.fortschritt.rang, e = sp.fortschritt.erfahrung;
      const bal = el('div', 'rang-balken', el('i'));
      (bal.firstElementChild as HTMLElement).style.width = `${r.bis === null ? 100 : ((e - r.von) / (r.bis - r.von)) * 100}%`;
      seite.append(
        el('div', 'rang', el('span', '', `${t().rang} ${r.nr + 1}`), el('strong', '', l(r.name)), bal, el('small', '', r.bis === null ? `${e}` : `${e} / ${r.bis}`)),
        el('div', 'zahlen',
          zahl(sp.fortschritt.punkte, t().punkte), zahl(`${sp.fortschritt.anzahlGeloest}/${sp.aufgaben.length}`, t().stationen),
          zahl(`${stand.kipferl.length}/${KIPFERL.length}`, t().kipferl), zahl(`${stand.tafeln.length}/${TAFELN.length}`, t().tafeln)),
        el('h3', '', t().bestwert),
        el('div', 'bestliste', ...Object.keys(SPIELNAMEN).map((k) => el('div', '', el('span', '', l(SPIELNAMEN[k])), el('b', '', stand.best[k] === undefined ? '–' : wertText(k, stand.best[k]))))),
        el('h3', '', t().abzeichen),
        el('div', 'abzeichen', ...sp.fortschritt.abzeichen().map((a) => el('div', a.da ? 'da' : '', symbol(a.symbol), el('span', '', l(a.name))))));
    }
  };
  zeige(start);
  w.inhalt.append(reiter, seite);
}
const zahl = (n: number | string, text: string) => el('div', '', el('b', '', String(n)), el('span', '', text));

export function zeigeTafel(id: string) {
  const e = LEXIKON.find((x) => x.id === id);
  if (!e) return;
  const w = oeffneFenster({ titel: l(e.titel), klasse: 'schmal' });
  w.inhalt.append(el('p', 'tafel-text', l(e.text)), el('p', 'quelle', `${t().quelle}: ${e.quelle}`));
  const b = knopf(t().weiter, 'haupt', w.schliessen);
  w.fuss.append(b);
  setTimeout(() => b.focus(), 30);
}

// ---------- Einstellungen ----------
export function zeigeEinstellungen(sp: Spielsicht) {
  const w = oeffneFenster({ titel: t().einstellungen });
  const e = stand.einst;
  const setze = <K extends keyof Einstellungen>(k: K, v: Einstellungen[K]) => { e[k] = v; speichere(); sp.einstellungGeaendert(k); };
  const regler = (name: string, k: 'musik' | 'effekte' | 'maus' | 'schrift', min: number, max: number, stufe: number) => {
    const i = el('input');
    i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(stufe); i.value = String(e[k]);
    i.oninput = () => { setze(k, parseFloat(i.value)); if (k === 'musik' || k === 'effekte') lautstaerke(); };
    if (k === 'effekte') i.onchange = () => spieleNoten('E5');
    return el('label', 'zeile', el('span', '', name), i);
  };
  const wahl = <K extends 'qualitaet' | 'zeit' | 'jahreszeit' | 'hilfe'>(name: string, k: K, werte: [Einstellungen[K], string][], danach?: () => void) => {
    const sel = el('select');
    werte.forEach(([v, n]) => sel.append(new Option(n, v)));
    sel.value = e[k];
    sel.onchange = () => { setze(k, sel.value as Einstellungen[K]); danach?.(); };
    return el('label', 'zeile', el('span', '', name), sel);
  };
  const schalter = (name: string, k: 'umkehrenY' | 'mausFangen' | 'ruhig' | 'minikarte' | 'kameraFolgt') => {
    const i = el('input');
    i.type = 'checkbox'; i.className = 'schalter'; i.checked = e[k];
    i.onchange = () => setze(k, i.checked);
    return el('label', 'zeile', el('span', '', name), i);
  };
  const jzVorher = jahreszeit();
  const laden = el('div', 'hinweis-neu', el('span', '', t().jzHinweis), knopf(t().neuLaden, '', () => location.reload()));
  laden.hidden = true;
  const x = t();
  w.inhalt.append(
    el('h3', '', l({ de: 'Ton', en: 'Sound' })), regler(x.musik, 'musik', 0, 1, 0.05), regler(x.effekte, 'effekte', 0, 1, 0.05),
    el('h3', '', l({ de: 'Bild', en: 'Picture' })),
    wahl(x.qualitaet, 'qualitaet', [['auto', x.auto], ['niedrig', x.niedrig], ['mittel', x.mittel], ['hoch', x.hoch2]]),
    wahl(x.zeit, 'zeit', [['tag', x.tag], ['morgen', x.morgen], ['abend', x.abend], ['nacht', x.nacht], ['echt', x.echt]]),
    wahl(x.jahreszeit, 'jahreszeit', [['auto', x.jzAuto], ['fruehling', x.fruehling], ['sommer', x.sommer], ['herbst', x.herbst], ['winter', x.winter]], () => { laden.hidden = jahreszeit() === jzVorher; }),
    laden,
    el('h3', '', x.steuerungTitel), regler(x.maus, 'maus', 0.3, 2.5, 0.1), schalter(l({ de: 'Kamera folgt mir', en: 'Camera follows me' }), 'kameraFolgt'), schalter(x.umkehren, 'umkehrenY'),
    ...(sp.touch() ? [] : [schalter(x.mausFangen, 'mausFangen')]),
    el('h3', '', l({ de: 'Lesbarkeit', en: 'Readability' })), regler(x.schriftgroesse, 'schrift', 0.85, 1.4, 0.05), schalter(x.ruhig, 'ruhig'), 
    el('h3', '', l({ de: 'Orientierung', en: 'Finding your way' })), wahl(x.wegweiser, 'hilfe', [['bedarf', l({ de: 'Bei Bedarf (Taste H)', en: 'On demand (key H)' })], ['immer', l({ de: 'Immer', en: 'Always' })], ['aus', l({ de: 'Aus', en: 'Off' })]]),
    ...(sp.touch() ? [] : [schalter(l({ de: 'Minikarte', en: 'Minimap' }), 'minikarte')]),
  );
  w.fuss.append(knopf(x.fertig, 'haupt', w.schliessen));
}

// ---------- Figur ----------
const HUTNAMEN: Record<string, { de: string; en: string }> = {
  keiner: { de: 'Nichts', en: 'Nothing' }, haube: { de: 'Haube', en: 'Beanie' }, kappe: { de: 'Kappe', en: 'Cap' }, brille: { de: 'Brille', en: 'Glasses' },
  kopfhoerer: { de: 'Kopfhörer', en: 'Headphones' }, kochhut: { de: 'Kochhaube', en: 'Chef’s hat' }, zylinder: { de: 'Zylinder', en: 'Top hat' }, krone: { de: 'Krone', en: 'Crown' },
};
const FRISURNAMEN: Record<string, { de: string; en: string }> = {
  kurz: { de: 'Kurz', en: 'Short' }, locken: { de: 'Locken', en: 'Curls' }, lang: { de: 'Lang', en: 'Long' }, dutt: { de: 'Pferdeschwanz', en: 'Ponytail' },
  zopf: { de: 'Zopf', en: 'Braid' }, tuch: { de: 'Kopftuch', en: 'Headscarf' }, undercut: { de: 'Undercut', en: 'Undercut' }, glatze: { de: 'Glatze', en: 'Bald' },
};
export const hutName = (h: string) => l(HUTNAMEN[h]);

export function zeigeFigur(sp: Spielsicht) {
  sp.figurKamera(true);
  const w = oeffneFenster({ titel: t().figur, klasse: 'seitlich', beiZu: () => sp.figurKamera(false) });
  const f = stand.figur;
  const geaendert = () => { speichere(); sp.neueFigur(); };
  const farben = (name: string, k: 'haut' | 'haar' | 'jacke' | 'hose' | 'rucksack', werte: number[]) => {
    const reihe = el('div', 'farben');
    reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-label', name);
    const male = () => reihe.replaceChildren(...werte.map((v, i) => {
      const b = el('button', f[k] === i ? 'farbe an' : 'farbe');
      b.type = 'button'; b.style.background = `#${v.toString(16).padStart(6, '0')}`;
      b.setAttribute('aria-label', `${name} ${i + 1}`); b.setAttribute('aria-pressed', String(f[k] === i));
      b.onclick = () => { f[k] = i; geaendert(); male(); (reihe.children[i] as HTMLElement).focus(); };
      return b;
    }));
    male();
    return el('div', 'wahl', el('span', '', name), reihe);
  };
  const karten = (name: string, k: 'frisur' | 'koerper', werte: [string, string, boolean][]) => {
    const f = stand.figur as typeof stand.figur & { koerper?: string }; // Grundkörper statt Hut (Figuren 3.0)
    const reihe = el('div', 'karten');
    reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-label', name);
    const male = () => reihe.replaceChildren(...werte.map(([id, text, offen], i) => {
      const b = el('button', f[k] === id ? 'an' : '', !offen ? symbol('schloss') : null, el('span', '', text));
      b.type = 'button'; b.disabled = !offen; b.setAttribute('aria-pressed', String(f[k] === id));
      b.onclick = () => { f[k] = id; geaendert(); male(); (reihe.children[i] as HTMLElement).focus(); };
      return b;
    }));
    male();
    return el('div', 'wahl', el('span', '', name), reihe);
  };
  const x = t();
  w.inhalt.append(
    karten(l({ de: 'Gestalt', en: 'Build' }), 'koerper', KOERPER.map(([id, name]) => [id, l(name), true])),
    farben(x.haut, 'haut', HAUT), karten(x.frisur, 'frisur', FRISUREN.map((h) => [h, l(FRISURNAMEN[h]), true])), farben(x.haar, 'haar', HAAR),
    farben(x.jacke, 'jacke', JACKE), farben(x.hose, 'hose', HOSE), farben(x.rucksack, 'rucksack', RUCKSACK),
  );
  w.fuss.append(
    knopf(l({ de: 'Zufall', en: 'Random' }), '', () => {
      const z = (m: number) => Math.floor(Math.random() * m);
      Object.assign(f, { haut: z(HAUT.length), haar: z(HAAR.length), jacke: z(JACKE.length), hose: z(HOSE.length), rucksack: z(RUCKSACK.length), frisur: FRISUREN[z(FRISUREN.length)] });
      geaendert(); w.schliessen(); zeigeFigur(sp);
    }, 'neu'),
    knopf(x.fertig, 'haupt', w.schliessen));
}

// ---------- Hilfe ----------
export function zeigeHilfe(sp: Spielsicht) {
  const w = oeffneFenster({ titel: t().hilfe });
  const pc: [string, string][] = sprache() === 'de'
    ? [['W A S D', 'Gehen (oder Pfeiltasten)'], ['Umschalt', 'Laufen'], ['Leertaste', 'Springen'], ['Maus ziehen', 'Umsehen'], ['Mausrad', 'Abstand'], ['E', 'Öffnen, reden, lesen'], ['M', 'Karte und Schnellreise'], ['J', 'Journal'], ['P', 'Fotomodus'], ['Esc', 'Menü']]
    : [['W A S D', 'Walk (or arrow keys)'], ['Shift', 'Run'], ['Space', 'Jump'], ['Drag mouse', 'Look around'], ['Wheel', 'Distance'], ['E', 'Open, talk, read'], ['M', 'Map and fast travel'], ['J', 'Journal'], ['P', 'Photo mode'], ['Esc', 'Menu']];
  const touch: [string, string][] = sprache() === 'de'
    ? [['Linker Daumen', 'Gehen, ganz außen laufen'], ['Rechter Daumen', 'Umsehen'], ['Orange Taste', 'Öffnen, reden, lesen'], ['Pfeil nach oben', 'Springen'], ['Karte', 'Schnellreise']]
    : [['Left thumb', 'Walk, push to the edge to run'], ['Right thumb', 'Look around'], ['Orange button', 'Open, talk, read'], ['Up arrow', 'Jump'], ['Map', 'Fast travel']];
  w.inhalt.append(
    el('dl', 'tasten-liste', ...(sp.touch() ? touch : pc).flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)])),
    el('h3', '', l({ de: 'So funktioniert es', en: 'How it works' })),
    el('p', '', sp.geschichte.aktiv
      ? l({ de: 'Leuchtende Rauten sind Stationen mit einer Aufgabe. Löse in einem Bereich drei davon und rede dann mit der Person dort: Sie gibt dir ein Siegel. Mit sieben Siegeln öffnest du die Zeitkapsel am Dach.', en: 'Glowing diamonds are stations with a task. Solve three in one area, then talk to the person there to get a seal. With seven seals you can open the time capsule on the roof.' })
      : l({ de: 'Leuchtende Rauten sind Stationen mit einer Aufgabe. Wenn du fertig bist, holst du dir im Menü den Abschlusscode.', en: 'Glowing diamonds are stations with a task. When you’re done, get your completion code from the menu.' })),
    el('p', '', l({ de: 'Volle Punkte gibt es im ersten Versuch, die Hälfte im zweiten, danach ein Viertel. Rosa Rauten sind Minispiele, blaue Rauten Wissenstafeln.', en: 'You get full points on the first try, half on the second and a quarter after that. Pink diamonds are mini-games, blue diamonds are information signs.' })),
    el('p', 'hilfe', l({ de: 'Dein Spielstand liegt nur in diesem Browser. Das Spiel sendet nichts und braucht kein Konto. Die Geschichte und alle Figuren sind erfunden, die Räume sind nicht der echte Plan der Schule.', en: 'Your progress is stored in this browser only. The game sends nothing and needs no account. The story and all characters are made up, and the rooms are not the school’s real floor plan.' })),
  );
  w.fuss.append(knopf(t().fertig, 'haupt', w.schliessen));
}

// ---------- Abschlusscode ----------
export function zeigeCode(sp: Spielsicht) {
  const w = oeffneFenster({ titel: t().abschlussTitel });
  const f = sp.fortschritt, feld = el('input', 'textfeld');
  feld.type = 'text'; feld.maxLength = 40; feld.value = f.kuerzel; feld.autocomplete = 'off';
  const code = el('div', 'code-feld');
  code.tabIndex = 0;
  const neu = () => {
    f.kuerzel = feld.value.trim();
    code.textContent = erzeugeCode({
      paket: sp.paket, kuerzel: f.kuerzel, datum: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna' }).format(new Date()),
      loesungen: sp.aufgaben.filter((a) => f.istGeloest(a.id)).map((a) => [a.id, f.geloest[a.id].punkte, f.geloest[a.id].versuche]),
    });
  };
  feld.oninput = neu;
  neu();
  const kopieren = knopf(t().kopieren, 'haupt', async () => {
    try { await navigator.clipboard.writeText(code.textContent ?? ''); kopieren.lastElementChild!.textContent = t().kopiert; }
    catch { const r = document.createRange(); r.selectNodeContents(code); getSelection()?.removeAllRanges(); getSelection()?.addRange(r); }
  });
  w.inhalt.append(
    el('div', 'zahlen', zahl(paketName(sp.paket), t().paket), zahl(`${f.anzahlGeloest}/${sp.aufgaben.length}`, t().stationen), zahl(f.punkte, t().punkte)),
    el('p', '', t().abschlussText), el('label', 'feld', el('span', '', t().kuerzel), feld), code);
  w.fuss.append(kopieren);
}

// ---------- Menü ----------
export function zeigeMenue(sp: Spielsicht) {
  const w = oeffneFenster({ titel: t().menue, klasse: 'schmal' });
  const punkt = (name: string, sym: Symbolname, f: () => void) => knopf(name, 'menuepunkt', () => { w.schliessen(); f(); }, sym);
  const x = t();
  const paket = el('select');
  sp.pakete.forEach((p) => paket.append(new Option(paketName(p), p)));
  paket.value = sp.paket;
  paket.onchange = () => { location.search = `?paket=${encodeURIComponent(paket.value)}`; };
  const link = (text: string, href: string) => { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  w.inhalt.append(
    el('div', 'menue-liste',
      punkt(x.weiterspielen, 'raute', () => {}), punkt(x.karte, 'karte', () => zeigeKarte(sp)), punkt(x.journal, 'journal', () => zeigeJournal(sp)),
      punkt(x.figur, 'figur', () => zeigeFigur(sp)), punkt(x.foto, 'foto', sp.foto), punkt(x.einstellungen, 'regler', () => zeigeEinstellungen(sp)),
      punkt(x.abschluss, 'code', () => zeigeCode(sp)), punkt(x.hilfe, 'hilfe', () => zeigeHilfe(sp)),
      punkt(x.sprache, 'sprache', () => setzeSprache(sprache() === 'de' ? 'en' : 'de')),
      punkt(x.neustart, 'neu', () => frage(x.neustart, x.neustartFrage, x.neustart, sp.neustart))),
    el('h3', '', x.lehrkraefte),
    el('label', 'zeile', el('span', '', x.paket), paket),
    el('p', 'verweise', link(x.werkstatt, 'werkstatt.html'), link(x.pruefseite, 'pruefung.html')),
  );
}
