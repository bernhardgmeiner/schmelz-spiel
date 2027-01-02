// Die Seiten des Spiels: Karte, Kapselbuch, Menü, Einstellungen, Figur, Hilfe, Abschlusscode, Lehrkräfte.

import { ladeKarte, type Karte } from '../welt/karte';
import { auftragStand, offeneAuftraege, raeumeMitDingen, raumStand } from '../spiel/auftraege';
import { UMRISS } from '../welt/gebaeude';
import { RAUMPLAN } from '../welt/raumplan';
import { STADION, stockwerk } from '../welt/masse';
import type { Fortschritt } from '../fortschritt';
import { l, setzeSprache, sprache, t } from '../i18n';
import { erzeugeCode } from '../code';
import type { Aufgabe } from '../aufgaben/daten';
import { paketName } from '../paketname';
import { figurwahl, wuerfle, type Figurblick } from './figurwahl';
import { laengenFrage, laengenZeile, stufenFrage, stufenZeile } from './stufe';
import { zeigeAuswahl, type Auswahl } from './abenteuer';
import { istQuestPaket } from '../aufgaben/quest';
import { liesSpielCode, liesSpielDatei, spielCode, spielDatei, type Mitgebracht, type Mitnahmefehler } from '../mitnehmen';
import { imRundgang, jahreszeit, speichere, stand, type Einstellungen } from '../kern/stand';
import { lautstaerke, spieleNoten } from '../kern/ton';
import { beiStimmen, kannVorlesen } from '../kern/vorlesen';
import { ALTERSSTUFEN, GESCHLECHTER, STARTFRISUR, holeAuswahl, koerperFuer, koerperWahl, type Altersstufe, type Geschlecht, type Wahl } from '../welt/figur2';
import { kapselbuch, type Geschichte } from '../spiel/geschichte';
import { LEXIKON } from '../spiel/lexikon';
import { SPIELNAMEN, wertText } from '../spiel/minispiele';
import { BEREICHE, bereichBei, FUNDE, linkZumOrt, PUNKTE, TAFELN, type Bereich, type P3, type Zweisprachig } from '../spiel/orte';
import type { Station } from '../spiel/stationen';
import { speichereDatei } from './datei';
import { el, frage, knopf, oeffneFenster, symbol, type Symbolname } from './dom';

export interface Spielsicht {
  paket: string;
  pakete: string[];
  aufgaben: Aufgabe[];
  /** auch die Fassungen der anderen Schulstufe */
  alleAufgaben: Aufgabe[];
  /** Gibt es für dieses Paket eine Wahl der Schulstufe? */
  stufen: boolean;
  neueStufe: () => void;
  fortschritt: Fortschritt;
  geschichte: Geschichte;
  stationen: Station[];
  touch: () => boolean;
  ort: () => { x: number; y: number; z: number; blick: number };
  reise: (ziel: P3, blick: number) => void;
  neueFigur: () => void;
  /** Die geänderte Figur wird noch geholt, zu sehen ist die vorige */
  figurLaedt: () => boolean;
  /** Kamera vor die eigene Figur: ganz, nur Kopf, Oberkörper oder Beine; dreh = wie weit sich die Figur dabei wegdreht */
  figurKamera: (an: boolean, blick?: Figurblick, dreh?: number) => void;
  figurDrehen: (um: number) => void;
  einstellungGeaendert: (k: keyof Einstellungen) => void;
  neustart: () => void;
  /** ersetzt den Spielstand durch einen mitgebrachten und lädt neu */
  uebernimm: (m: Mitgebracht) => void;
  foto: () => void;
  /** Hinauf über das Dach: die Schule und die Umgebung von oben */
  vonOben: () => void;
  /** Mit dem Uhu vom Dach losfliegen */
  eulenflug: () => void;
  /** Wegweiser für ein paar Sekunden einschalten */
  zeigeWeg: () => void;
  /** Frei herumgehen oder ein Abenteuer. null bei Quests: Da bleibt die Klasse bei ihrer Aufgabe. */
  auswahl: () => Auswahl | null;
}

// ---------- Karte ----------
type Sicht = 'eg' | 'og1' | 'og2' | 'umgebung';
const RAHMEN: Record<Sicht, [x: number, z: number, breite: number, hoehe: number]> = { eg: [-36, -27, 72, 142], og1: [-36, -14, 72, 73], og2: [-36, -14, 72, 73], umgebung: [-118, -226, 330, 400] };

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

/** Diese Räume haben auf der Karte einen eigenen Ort (BEREICHE) */
const MIT_ORT = new Set(['labor', 'musik', 'direktion', 'sekretariat', 'lehrer1', 'chemie', 'be1', 'be2', 'werk', 'physik']);
const KURZ: Record<string, Zweisprachig> = { lehrer2: { de: 'Lehrer:innen 2', en: 'Staff 2' }, wagen: { de: 'Laptops', en: 'Laptops' }, nw2: { de: 'Klasse', en: 'Class' } };

export function zeigeKarte(sp: Spielsicht) {
  // Beim Drehen des Geräts wechselt der Plan zwischen Hoch- und Querformat
  const istBreit = () => innerWidth > 760 || innerWidth > innerHeight;
  let breit = istBreit();
  const gedreht = () => { breit = istBreit(); zeichne(); };
  const w = oeffneFenster({ titel: t().karte, klasse: 'weit karte-fenster', taste: 'KeyM', beiZu: () => removeEventListener('resize', gedreht) });
  addEventListener('resize', gedreht);
  const ort = sp.ort();
  const hier = stockwerk(ort.y);
  let sicht: Sicht = hier === 2 ? 'og2' : hier === 1 ? 'og1' : Math.abs(ort.x) < 35 && ort.z > -26 && ort.z < 114 ? 'eg' : 'umgebung';
  const reiter = el('div', 'reiter'), bild = el('div', 'karte-bild'), liste = el('div', 'karte-liste');
  reiter.setAttribute('role', 'tablist');
  // Schnellreise gibt es nur zu Orten, an denen man schon war
  const war = (b: Bereich) => stand.besucht.includes(b.id);
  const reise = (b: Bereich) => { if (!war(b)) return; w.schliessen(); sp.reise(b.reise, b.blick); };
  const inSicht = (b: Bereich) => (sicht === 'umgebung' ? b.stock === 0 : sicht === 'og1' ? b.stock === 1 : sicht === 'og2' ? b.stock === 2 : b.stock === 0 && b.flaeche[0] > -35 && b.flaeche[2] < 35 && b.flaeche[3] - b.flaeche[1] < 60);
  const zeichne = () => {
    quer = breit && sicht === 'eg';
    const was = sp.geschichte.ziel(ort), wo: Sicht | '' = !was.ort ? '' : stockwerk(was.ort[1]) === 2 ? 'og2' : stockwerk(was.ort[1]) === 1 ? 'og1' : Math.abs(was.ort[0]) > 35 || was.ort[2] < 0 || was.ort[2] > 84 ? 'umgebung' : 'eg';
    reiter.replaceChildren(...(['eg', 'og1', 'og2', 'umgebung'] as Sicht[]).map((x) => {
      const b = knopf(x === 'eg' ? t().erdgeschoss : x === 'og1' ? t().stock1 : x === 'og2' ? t().stock2 : l({ de: 'Umgebung', en: 'Surroundings' }), x === sicht ? 'an' : '', () => { sicht = x; zeichne(); (reiter.querySelector('.an') as HTMLElement).focus(); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(x === sicht)); if (x === wo) { b.classList.add('mit-ziel'); b.title = l({ de: 'Hier ist dein Ziel', en: 'Your goal is here' }); b.append(el('span', 'nur-ton', b.title)); }
      return b;
    }));
    const [x0, z0, bw, bh] = RAHMEN[sicht];
    const [vb, vh] = quer ? [bh, bw] : [bw, bh], vx = quer ? z0 : x0, vy = quer ? -(x0 + bw) : z0;
    const svg = s('svg', { viewBox: `${vx} ${vy} ${vb} ${vh}`, class: 'plan' });
    // Der Plan ist je nach Ansicht und Gerät verschieden groß, Schrift und Zeichen sind am Bildschirm immer gleich groß
    bild.replaceChildren(svg);
    const cs = getComputedStyle(svg), px = parseFloat(cs.width) || 600, py = parseFloat(cs.height) || 400, massstab = Math.min(px / vb, py / vh);
    const schrift = (Math.min(innerWidth, innerHeight) < 600 ? 11.5 : 14) * Math.min(1.35, Math.max(1, stand.einst.schrift)) / massstab, e = schrift / 3; // e = Größeneinheit
    const rechteck = (ax: number, az: number, bx: number, bz: number) => ({ x: Math.min(kx(ax, az), kx(bx, bz)), y: Math.min(ky(ax, az), ky(bx, bz)), width: quer ? bz - az : bx - ax, height: quer ? bx - ax : bz - az });
    const haus = (turnsaal = true) => { const ost = UMRISS.slice(0, -1).map(([p]) => p), p: [number, number][] = turnsaal ? [...ost, [1.5, 43.9], [1.5, 56.1], [26.7, 56.1], [26.7, 83.5]] : ost; return `M${[...p, ...[...p].reverse().map(([x, z]): [number, number] => [-x, z])].map(([x, z]) => `${kx(x, z)} ${ky(x, z)}`).join('L')}Z`; };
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
      svg.append(s('path', { d: haus(), fill: '#e6bb8c', stroke: '#17324a', 'stroke-width': 1 }));
      const { x: ux, gerade, zN, zS } = STADION, ur = 37;
      svg.append(s('path', { d: `M${ux + ur} ${zN}V${zN - gerade}A${ur} ${ur} 0 0 0 ${ux - ur} ${zS}V${zN}A${ur} ${ur} 0 0 0 ${ux + ur} ${zN}Z`, fill: '#a9c98a', stroke: '#c9573c', 'stroke-width': 9, opacity: 0.9 }));
      svg.append(s('text', { x: kx(0, 41), y: ky(0, 41) + e, class: 'plan-text', 'font-size': schrift, 'text-anchor': 'middle' }, l({ de: 'Schule', en: 'School' })));
    }
    if (sicht !== 'umgebung') svg.append(s('path', { d: haus(sicht === 'eg'), fill: '#fbf3e2', stroke: '#17324a', 'stroke-width': 1.6 / massstab }));
    // Name im Raum: weicht dem eigenen Standort und dem Ziel aus und fällt weg, wenn er breiter ist als der Raum. In der Liste daneben stehen alle.
    const ziel = sp.geschichte.ziel(ort).ort, zeichen: number[][] = [[ort.x, ort.y, ort.z], ...(ziel ? [ziel] : [])].filter((p) => stockwerk(p[1]) === (sicht === 'og2' ? 2 : sicht === 'og1' ? 1 : 0)).map((p) => [kx(p[0], p[2]), ky(p[0], p[2])]);
    /** Name in einen engen Raum setzen: zwei Zeilen, etwas kleiner oder senkrecht. false: Es passt nicht. */
    const passeEin = (text: SVGTextElement, ganzeBreite: number, hoehe: number): boolean => {
      const breite = ganzeBreite * 0.9; // etwas Luft zum Raumrand
      const ganz = text.textContent ?? '', gr = Number(text.getAttribute('font-size')), x = Number(text.getAttribute('x')), y = Number(text.getAttribute('y')), miss = (s_: string) => { text.textContent = s_; return text.getComputedTextLength(); }, lang = miss(ganz);
      if (lang <= breite * 1.02) return true;
      const w = ganz.split(' '), zeile = Math.max(...w.map(miss)); text.textContent = ganz;
      if (w.length === 2 && w[0].length > 1 && zeile <= breite && hoehe > gr * 2.3) { text.replaceChildren(...w.map((s_, i) => s('tspan', { x, dy: i ? gr * 1.02 : -gr * 0.5 }, s_))); return true; }
      if (breite / lang > 0.74) { text.setAttribute('font-size', String((gr * breite) / lang)); return true; }
      const k = Math.min(1, (hoehe * 0.94) / lang); if (k < 0.8 || breite < gr * k) return false;
      text.setAttribute('font-size', String(gr * k)); text.setAttribute('transform', `rotate(-90 ${x} ${y})`); text.setAttribute('dy', String(gr * k * 0.35)); return true;
    };
    const beschrifte = (text: SVGTextElement, breite: number, hoehe: number, daneben?: () => [number, number, 'start' | 'end']) => {
      if (sicht !== 'umgebung' && !daneben) { if (!passeEin(text, breite, hoehe)) { text.remove(); return; } if (text.hasAttribute('transform')) return; }
      const lang = text.getComputedTextLength(), x = Number(text.getAttribute('x')), y = Number(text.getAttribute('y'));
      if (sicht !== 'umgebung' && lang > breite * 1.04) {
        if (!daneben) return;
        const [nx, ny, anker] = daneben(); text.setAttribute('x', String(nx)); text.setAttribute('y', String(ny)); text.setAttribute('text-anchor', anker); svg.append(text); return;
      }
      const stoert = (cy: number) => zeichen.some(([a, b]) => Math.abs(a - x) < lang / 2 + e * 2 && Math.abs(b - cy + e) < e * 3.4);
      const platz = [0, 1, -1, 1.6, -1.6].map((k) => y + e + k * e * 3.6).find((cy) => !stoert(cy) && Math.abs(cy - y) < hoehe / 2 - e);
      text.setAttribute('y', String(platz ?? y + e));
    };
    // Alle Räume aus dem Raumplan: Umriss und Nummer. Ortsflächen mit eigenem Namen kommen darüber
    if (sicht !== 'umgebung') for (const r of RAUMPLAN) {
      if (r.stock !== (sicht === 'og2' ? 2 : sicht === 'og1' ? 1 : 0) || MIT_ORT.has(r.id)) continue;
      const [ax, az, bx, bz] = r.box, f = rechteck(ax, az, bx, bz), text = s('text', { x: f.x + f.width / 2, y: f.y + f.height / 2 + e * 0.9, class: 'plan-text', 'font-size': schrift * 0.86, 'text-anchor': 'middle' }, l(KURZ[r.id] ?? { de: r.schild.split('|')[0], en: r.schild.split('|')[0] }));
      svg.append(s('rect', { ...f, rx: e * 0.6, fill: '#3f77b5', 'fill-opacity': 0.12, stroke: '#8a9db3', 'stroke-width': e * 0.3 }), text);
      text.setAttribute('y', String(f.y + f.height / 2)); if (!passeEin(text, f.width, f.height)) text.remove(); else if (!text.hasAttribute('transform')) text.setAttribute('dy', String(e * 0.9));
    }
    for (const b of BEREICHE.filter(inSicht).sort((p, q) => groesse(q) - groesse(p))) {
      if (sicht === 'umgebung' && Math.abs(b.reise[0]) < 35 && b.id !== 'garten' && b.id !== 'stadion') continue;
      const [ax, az, bx, bz] = b.flaeche, g = s('g', { class: war(b) ? 'plan-ort' : 'plan-ort fremd', tabindex: -1 });
      g.append(s('rect', { ...rechteck(ax, az, bx, bz), rx: e * 1.2, fill: b.farbe, 'fill-opacity': b.id === 'dach' ? 0.75 : 0.26, stroke: b.farbe, 'stroke-width': e * 0.5 }));
      const mx = b.id === 'gang' ? (10.4 + bx) / 2 : (ax + bx) / 2, mz = b.id === 'galerie' ? 28.5 : b.id === 'stock2' ? 34 : b.id === 'gang' ? (az + bz) / 2 : b.id === 'trakt' ? 66 : (az + bz) / 2;
      const name = s('text', { x: kx(mx, mz), y: ky(mx, mz), class: 'plan-text', 'font-size': schrift, 'text-anchor': 'middle' }, l(b.kurz));
      if (b.id !== 'stock2') g.append(name); // der Stock steht schon im Reiter
      g.addEventListener('click', () => reise(b));
      svg.append(g);
      const f = rechteck(ax, az, bx, bz), rand = vx + vb / 2 + px / massstab / 2 - e;
      // Neben den Räumen oben und der Bibliothek ist Platz für den Namen
      const neben = (): [number, number, 'start' | 'end'] => (quer ? (b.id === 'bibliothek' ? [f.x - e, f.y + f.height / 2 + e, 'end'] : [f.x + f.width + e, f.y + f.height / 2 + e, 'start']) : b.stock ? (f.x + f.width + e + name.getComputedTextLength() < rand ? [f.x + f.width + e, f.y + f.height / 2 + e, 'start'] : [rand, f.y + f.height / 2 + e, 'end']) : f.x + f.width + e + name.getComputedTextLength() < rand + e ? [f.x + f.width + e * 0.7, f.y + f.height / 2 + e, 'start'] : [rand, f.y - e, 'end']);
      if (b.id !== 'stock2') beschrifte(name, b.id === 'gang' ? (quer ? f.width : bx - 10.4) : f.width, b.id === 'gang' && quer ? bx - 10.4 : b.id === 'trakt' && !quer ? f.height * 0.6 : f.height, b.stock === 1 || b.id === 'bibliothek' ? neben : undefined);
    }
    const stockPasst = (y: number) => stockwerk(y) === (sicht === 'og2' ? 2 : sicht === 'og1' ? 1 : 0);
    for (const st of sp.stationen) {
      if (!stockPasst(st.pos.y) || !stand.besucht.includes(st.bereich)) continue;
      if (sicht === 'umgebung' && BEREICHE.find((b) => b.id === st.bereich)?.innen) continue; // die im Haus stehen auf den Stockwerksplänen
      const r = e * 0.95, x = kx(st.pos.x, st.pos.z), y = ky(st.pos.x, st.pos.z);
      svg.append(s('path', { d: `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`, fill: sp.fortschritt.istGeloest(st.aufgabe.id) ? 'none' : '#fdf8ee', stroke: '#17324a', 'stroke-width': e * 0.25, 'pointer-events': 'none' }));
    }
    // Lift und Stiegen: So kommt man in den anderen Stock
    if (sicht !== 'umgebung') {
      const nr = sicht === 'og2' ? 2 : sicht === 'og1' ? 1 : 0;
      const marke = (x: number, z: number, pfad: string, name: string) => {
        const g = s('g', { 'pointer-events': 'none' }), r = e * 1.55, cx = kx(x, z), cy = ky(x, z), titel = s('title', {}, name);
        g.append(titel, s('rect', { x: cx - r, y: cy - r, width: r * 2, height: r * 2, rx: e * 0.5, fill: '#14283d' }), s('path', { d: pfad, transform: `translate(${cx} ${cy}) scale(${r / 10})`, fill: 'none', stroke: '#fff', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); svg.append(g);
      };
      marke(PUNKTE.lift[nr][0], PUNKTE.lift[nr][2], 'M-3.5 -1.5L0 -5.5L3.5 -1.5M-3.5 1.5L0 5.5L3.5 1.5', l({ de: 'Lift', en: 'Lift' }));
      for (const w of [-9.7, 9.7]) marke(w, 22.7, 'M-6 5.5H-2V1.5H2V-2.5H6V-6', l({ de: 'Stiege', en: 'Stairs' }));
    }
    // Ziel wie der Wegweiser: in einem anderen Stock steht es auf dem Plan dort
    if (ziel && stockPasst(ziel[1]) && (sicht !== 'umgebung' || Math.abs(ziel[0]) > 35 || ziel[2] < 0 || ziel[2] > 84)) {
      const zx = kx(ziel[0], ziel[2]), zy = ky(ziel[0], ziel[2]);
      svg.append(s('circle', { cx: zx, cy: zy, r: e * 2.1, fill: 'none', stroke: '#14283d', 'stroke-width': e * 1.15, 'pointer-events': 'none' }), s('circle', { cx: zx, cy: zy, r: e * 2.1, fill: 'none', stroke: '#ffa62b', 'stroke-width': e * 0.7, 'pointer-events': 'none' }), s('circle', { cx: zx, cy: zy, r: e * 0.8, fill: '#ffa62b', stroke: '#14283d', 'stroke-width': e * 0.22, 'pointer-events': 'none' }));
    }
    if (stockPasst(ort.y)) {
      // Figur schaut bei blick 0 nach Norden
      const grad = (quer ? -90 : 0) - (ort.blick * 180) / Math.PI;
      svg.append(s('path', { d: `M0 ${-e * 2.4}L${e * 1.7} ${e * 1.8}L0 ${e * 0.9}L${-e * 1.7} ${e * 1.8}Z`, fill: '#17324a', stroke: '#fdf8ee', 'stroke-width': e * 0.45, transform: `translate(${kx(ort.x, ort.z)} ${ky(ort.x, ort.z)}) rotate(${grad})`, 'pointer-events': 'none' }));
    }
    svg.append(s('text', { x: vx + vb - e * 2, y: vy + e * 4.5, class: 'plan-text', 'font-size': schrift, 'text-anchor': 'end' }, l(quer ? { de: '← Norden', en: '← North' } : px < 420 ? { de: '↑ N', en: '↑ N' } : { de: '↑ Norden', en: '↑ North' })));
    // Wohin es geht, steht über den Orten, auch wenn das Ziel in einem anderen Stock liegt
    const zumZiel = was.ort && !imRundgang() ? el('div', 'karte-ziel', el('small', '', l({ de: 'Dein Ziel', en: 'Your goal' })), el('strong', '', was.text), el('span', '', was.unter), stand.einst.hilfe === 'aus' ? null : knopf(l({ de: 'Weg zeigen', en: 'Show the way' }), 'betont', () => { w.schliessen(); sp.zeigeWeg(); }, 'karte')) : null;
    liste.replaceChildren(...(zumZiel ? [zumZiel] : []), el('p', 'hilfe', imRundgang() ? l({ de: 'Such dir einen Ort aus, du bist sofort dort.', en: 'Pick a place and you are there.' }) : t().karteHilfe), ...BEREICHE.filter((b) => (sicht === 'umgebung' ? !inSichtEg(b) && b.stock === 0 : inSicht(b))).map((b) => {
      const k = knopf(l(b.name).replace('innenzimmer', 'innen\u00adzimmer'), 'ort-knopf', () => reise(b));
      k.style.setProperty('--farbe', b.farbe); k.disabled = !war(b);
      if (!war(b)) { k.title = t().nochNichtDort; k.append(symbol('schloss')); }
      return k;
    }));
  };
  const groesse = (b: Bereich) => (b.flaeche[2] - b.flaeche[0]) * (b.flaeche[3] - b.flaeche[1]);
  const inSichtEg = (b: Bereich) => b.stock === 0 && b.flaeche[0] > -35 && b.flaeche[2] < 35 && b.flaeche[3] - b.flaeche[1] < 60;
  const hinauf = knopf(l({ de: 'Von oben ansehen', en: 'See it from above' }), 'karte-oben', () => { w.schliessen(); sp.vonOben(); }, 'hoch');
  // Beim freien Herumgehen: Link, der andere gleich an diesen Ort bringt
  const da = imRundgang() ? bereichBei(ort.x, ort.y, ort.z) : null, eule = knopf(l({ de: 'Mit der Eule fliegen', en: 'Fly with the owl' }), 'karte-oben', () => { w.schliessen(); sp.eulenflug(); }, 'eule'), unten = el('div', 'karte-tun', hinauf, eule);
  if (da) {
    const name = l({ de: 'Link zu diesem Ort', en: 'Link to this place' }), link = knopf(name, '', async () => {
      const url = linkZumOrt(da.id, location.href), sag = (s: string) => { link.lastElementChild!.textContent = s; setTimeout(() => { link.lastElementChild!.textContent = name; }, 2400); };
      if (matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function') { await navigator.share({ title: l(da.name), url }).catch(() => {}); return; }
      try { await navigator.clipboard.writeText(url); sag(t().kopiert); } catch { const f = el('input'); f.readOnly = true; f.value = url; f.setAttribute('aria-label', name); link.replaceWith(f); f.focus(); f.select(); }
    }, 'link'); link.title = l(da.name); unten.append(link);
  }
  w.inhalt.append(reiter, el('div', 'karte-reihe', el('div', 'karte-links', bild, unten), liste), el('p', 'hilfe', l({ de: 'Lage und Nummern der Räume stimmen mit dem Haus überein. Die Einrichtung ist nachempfunden.', en: 'The rooms are where they are in the real building. The furniture is only modelled loosely.' })));
  zeichne();
}

// ---------- Kapselbuch ----------
type Buchseite = 'buch' | 'abend' | 'lexikon' | 'funde' | 'pausen' | 'stand';
export const buchName = (sp: Spielsicht) => (sp.geschichte.aktiv ? t().buch : t().notizen);
export function zeigeJournal(sp: Spielsicht, start: Buchseite = sp.geschichte.aktiv ? 'buch' : sp.geschichte.abendbuch ? 'abend' : imRundgang() ? 'pausen' : 'stand') {
  const w = oeffneFenster({ titel: buchName(sp), klasse: 'weit', taste: 'KeyJ' });
  const reiter = el('div', 'reiter'), seite = el('div', 'journal-seite');
  reiter.setAttribute('role', 'tablist');
  const abend = sp.geschichte.abendbuch, seiten = (abend ? ['abend', 'lexikon', 'funde', 'pausen', 'stand'] : sp.geschichte.aktiv ? ['buch', 'lexikon', 'funde', 'pausen', 'stand'] : imRundgang() ? ['pausen', 'lexikon', 'funde', 'stand'] : ['lexikon', 'funde', 'pausen', 'stand']) as Buchseite[];
  const zeige = (x: Buchseite, fokus = false) => {
    reiter.replaceChildren(...seiten.map((n) => {
      const b = knopf(n === 'buch' ? l({ de: 'Buch', en: 'Book' }) : n === 'abend' ? l({ de: 'Abend', en: 'Evening' }) : n === 'stand' ? l({ de: 'Stand', en: 'Status' }) : t()[n], n === x ? 'an' : '', () => zeige(n, true));
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(n === x));
      return b;
    }));
    if (fokus) (reiter.querySelector('.an') as HTMLElement).focus();
    seite.replaceChildren();
    if (x === 'buch') {
      seite.append(kapselbuch(sp.geschichte));
      if (!stand.gesprochen.includes('brandl')) seite.append(el('div', 'buch-leer', el('div', 'buch-offen',
        el('div', '', el('small', '', l({ de: 'Zeitkapsel 1973', en: 'Time capsule 1973' })), el('strong', '', buchName(sp)), el('p', '', l({ de: 'Sieben Seiten fehlen.', en: 'Seven pages are missing.' }))),
        el('div', '', el('div', 'leere-seiten', ...['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].map((n) => el('i', '', n))))), el('p', '', t().buchFehlt), stand.einst.hilfe === 'aus' ? null : knopf(l({ de: 'Weg zu Frau Brandl zeigen', en: 'Show me the way' }), 'haupt', () => { w.schliessen(); sp.zeigeWeg(); }, 'karte')));
    }
    if (x === 'abend' && abend) {
      const gehoert = abend.spuren.filter((q) => q.da);
      seite.append(el('div', 'bestliste', ...abend.raeume.map((r) => el('div', '', el('span', '', l(r.name)), el('b', '', r.durch ? l({ de: 'gezeigt', en: 'shown' }) : l({ de: `${r.tafeln} von 3 Tafeln`, en: `${r.tafeln} of 3 boards` }))))),
        el('h3', '', l({ de: 'Was die Gäste erzählen', en: 'What the guests say' })),
        ...(gehoert.length ? gehoert.map((q) => el('div', 'lexikon fund', el('strong', '', q.wer), el('p', '', l(q.text)))) : [el('p', 'hilfe', l({ de: 'Noch nichts. Hängen in einem Raum alle drei Tafeln, kommt jemand und schaut sie sich an.', en: 'Nothing yet. When all three boards are up in a room, someone will come and look at them.' }))]));
    }
    if (x === 'lexikon') {
      seite.append(el('p', 'hilfe', t().tafelnStand(stand.tafeln.length, TAFELN.length)));
      for (const e of LEXIKON) {
        if (!stand.tafeln.includes(e.id)) { seite.append(el('div', 'lexikon zu', symbol('schloss'), el('span', '', t().nichtGefunden))); continue; }
        seite.append(el('details', 'lexikon', el('summary', '', l(e.titel)), el('p', '', l(e.text)), el('p', 'quelle', `${t().quelle}: ${e.quelle}`)));
      }
    }
    if (x === 'funde') {
      seite.append(el('p', 'hilfe', t().fundeStand(stand.fund.length, FUNDE.length)));
      for (const f of FUNDE) {
        if (!stand.fund.includes(f.id)) { seite.append(el('div', 'lexikon zu', symbol('schloss'), el('span', '', t().nichtGefunden))); continue; }
        seite.append(el('div', 'lexikon fund', el('strong', '', l(f.name)), el('p', '', l(f.text))));
      }
    }
    if (x === 'pausen') {
      const offen = offeneAuftraege(), schonDa = raeumeMitDingen().filter((b) => raumStand(b.id)[0] > 0);
      seite.append(el('p', 'hilfe', t().pausenHilfe(stand.auftraege.length)),
        el('div', 'bestliste', ...offen.map((a) => el('div', '', el('span', '', l(a.text)), el('b', '', a.anzahl > 1 ? auftragStand(a) : l({ de: 'offen', en: 'open' }))))),
        el('h3', '', t().ausprobiert),
        schonDa.length ? el('div', 'bestliste raeume', ...schonDa.map((b) => { const [da, alle] = raumStand(b.id); return el('div', '', el('span', '', l(b.name)), el('b', '', `${da}/${alle}`)); })) : el('p', 'hilfe', l({ de: 'Noch nichts. Geh in einen Raum und probier etwas aus.', en: 'Nothing yet. Walk into a room and try something.' })));
    }
    if (x === 'stand') {
      const f = sp.fortschritt, frei = imRundgang();
      seite.append(
        el('div', 'zahlen',
          ...(frei ? [] : [zahl(f.punkte, t().punkte), zahl(`${f.anzahlGeloest}/${sp.aufgaben.length}`, t().stationen)]),
          ...(sp.geschichte.aktiv ? [zahl(`${stand.siegel.length}/7`, t().siegel)] : []),
          zahl(`${stand.fund.length}/${FUNDE.length}`, t().funde), zahl(`${stand.tafeln.length}/${TAFELN.length}`, t().tafeln)),
        el('h3', '', t().bestwert),
        el('div', 'bestliste', ...Object.keys(SPIELNAMEN).map((k) => el('div', '', el('span', '', l(SPIELNAMEN[k])), el('b', '', stand.best[k] === undefined ? '–' : wertText(k, stand.best[k]))))),
        ...(frei ? [] : [el('h3', '', t().abzeichen),
        el('div', 'abzeichen', ...f.abzeichen().map((a) => el('div', a.da ? 'da' : '', symbol(a.symbol), el('span', '', l(a.name)))))]));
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
let einstSeite = 'spiel';
export function zeigeEinstellungen(sp: Spielsicht) {
  let stimmenWeg = () => {};
  const w = oeffneFenster({ titel: t().einstellungen, klasse: 'einstellungen', beiZu: () => stimmenWeg() });
  const e = stand.einst;
  const setze = <K extends keyof Einstellungen>(k: K, v: Einstellungen[K]) => { e[k] = v; speichere(); sp.einstellungGeaendert(k); };
  /** Links Name und Erklärung, rechts das, was man bedient */
  const zeile = (name: string, unter: string, ...bedienung: Node[]) => el('label', 'zeile', el('span', '', name, unter && el('small', '', unter)), ...bedienung);
  const prozent = (v: number) => `${Math.round(v * 100)} %`;
  const regler = (name: string, k: 'musik' | 'effekte' | 'maus' | 'schrift', min: number, max: number, stufe: number) => {
    const i = el('input'), wert = el('output');
    i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(stufe); i.value = String(e[k]);
    const male = () => { wert.textContent = prozent(e[k]); i.style.setProperty('--w', String((e[k] - min) / (max - min))); };
    i.oninput = () => { setze(k, parseFloat(i.value)); male(); if (k === 'musik' || k === 'effekte') lautstaerke(); };
    if (k === 'effekte') i.onchange = () => spieleNoten('E5');
    male();
    return zeile(name, '', el('div', 'regler', i, wert));
  };
  const wahl = <K extends 'zeit' | 'jahreszeit'>(name: string, k: K, werte: [Einstellungen[K], string][], danach?: () => void) => {
    const sel = el('select');
    werte.forEach(([v, n]) => sel.append(new Option(n, v)));
    sel.value = e[k];
    sel.onchange = () => { setze(k, sel.value as Einstellungen[K]); danach?.(); };
    return zeile(name, '', sel);
  };
  /** Wenige Möglichkeiten stehen nebeneinander, dann sieht man alle ohne Aufklappen */
  const segment = <K extends 'qualitaet' | 'bildrate' | 'hilfe' | 'stick'>(name: string, unter: string, k: K, werte: [Einstellungen[K], string][]) => {
    const g = el('div', 'segment'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name);
    werte.forEach(([v, n]) => { const i = el('input'); i.type = 'radio'; i.name = `einst-${k}`; i.checked = e[k] === v; i.onchange = () => setze(k, v); g.append(el('label', '', i, el('span', '', n))); });
    return el('div', 'zeile breit', el('span', '', name, unter && el('small', '', unter)), g);
  };
  const schalter = (name: string, k: 'umkehrenY' | 'mausFangen' | 'ruhig' | 'minikarte' | 'kameraFolgt' | 'kontrast' | 'vorlesen' | 'hoertext', unter = '') => {
    const i = el('input');
    i.type = 'checkbox'; i.className = 'schalter'; i.checked = e[k]; i.setAttribute('role', 'switch');
    i.onchange = () => setze(k, i.checked);
    return zeile(name, unter, i);
  };
  const jzVorher = jahreszeit(), x = t();
  const laden = el('div', 'hinweis-neu', el('span', '', x.jzHinweis), knopf(x.neuLaden, '', () => location.reload()));
  laden.hidden = true;
  // Vorlesen gibt es nur mit Stimmen, die am Gerät liegen; die Liste kommt oft erst nach dem Öffnen
  const vorlesen = el('div');
  const zeigeVorlesen = () => vorlesen.replaceChildren(kannVorlesen('de') || kannVorlesen('en') ? schalter(x.vorlesenEin, 'vorlesen') : el('p', 'hilfe', x.vorlesenKeine));
  stimmenWeg = beiStimmen(zeigeVorlesen); zeigeVorlesen();
  const seiten: Record<string, [name: string, () => (Node | string)[]]> = {
    spiel: [l({ de: 'Spiel', en: 'Game' }), () => [
      ...(sp.stufen ? stufenZeile(sp.neueStufe) : []), ...(sp.stufen && !sp.geschichte.fertig ? [laengenZeile(() => sp.geschichte.pruefeSeiten())] : []),
      segment(x.wegweiser, sp.touch() ? l({ de: 'Bei Bedarf: Tipp oben auf dein Ziel.', en: 'On demand: tap your goal at the top.' }) : l({ de: 'Bei Bedarf: Taste H.', en: 'On demand: press H.' }), 'hilfe', [['bedarf', l({ de: 'Bei Bedarf', en: 'On demand' })], ['immer', l({ de: 'Immer', en: 'Always' })], ['aus', l({ de: 'Aus', en: 'Off' })]]),
      ...(sp.touch() ? [] : [schalter(l({ de: 'Minikarte', en: 'Minimap' }), 'minikarte')]),
      regler(x.musik, 'musik', 0, 1, 0.05), regler(x.effekte, 'effekte', 0, 1, 0.05)]],
    bild: [l({ de: 'Bild', en: 'Picture' }), () => [
      segment(x.qualitaet, l({ de: 'Niedriger läuft auf älteren Geräten flüssiger.', en: 'Lower runs more smoothly on older devices.' }), 'qualitaet', [['auto', x.auto], ['niedrig', x.niedrig], ['mittel', x.mittel], ['hoch', x.hoch2]]),
      segment(l({ de: 'Bilder je Sekunde', en: 'Frames per second' }), l({ de: '60 ist flüssiger, 30 schöner und sparsamer.', en: '60 is smoother, 30 is prettier and saves battery.' }), 'bildrate', [['auto', x.auto], ['60', '60'], ['30', '30']]),
      wahl(x.zeit, 'zeit', [['tag', x.tag], ['morgen', x.morgen], ['abend', x.abend], ['nacht', x.nacht], ['echt', x.echt]]),
      wahl(x.jahreszeit, 'jahreszeit', [['auto', x.jzAuto], ['fruehling', x.fruehling], ['sommer', x.sommer], ['herbst', x.herbst], ['winter', x.winter]], () => { laden.hidden = jahreszeit() === jzVorher; }),
      laden]],
    steuerung: [x.steuerungTitel, () => [
      regler(x.maus, 'maus', 0.3, 2.5, 0.1), schalter(l({ de: 'Kamera folgt mir', en: 'Camera follows me' }), 'kameraFolgt'), schalter(x.umkehren, 'umkehrenY'),
      sp.touch() ? segment('Joystick', '', 'stick', [['links', l({ de: 'Links', en: 'Left' })], ['rechts', l({ de: 'Rechts', en: 'Right' })]]) : schalter(x.mausFangen, 'mausFangen')]],
    lesen: [l({ de: 'Lesen und Hören', en: 'Reading and sound' }), () => [
      regler(x.schriftgroesse, 'schrift', 0.85, 1.6, 0.05), schalter(x.kontrast, 'kontrast'), schalter(x.ruhig, 'ruhig'), vorlesen, schalter(x.hoertextEin, 'hoertext')]],
  };
  const leiste = el('div', 'reiter'), seite = el('div', 'einst-seite');
  leiste.setAttribute('role', 'tablist'); seite.setAttribute('role', 'tabpanel');
  const zeige = (id: string, fokus = false) => {
    einstSeite = id; const ids = Object.keys(seiten);
    leiste.replaceChildren(...ids.map((k, i) => {
      const b = knopf(seiten[k][0], k === id ? 'an' : '', () => zeige(k, true)); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === id)); b.tabIndex = k === id ? 0 : -1;
      b.onkeydown = (ev) => { const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (d) { ev.preventDefault(); zeige(ids[(i + d + ids.length) % ids.length], true); } };
      return b;
    }));
    seite.setAttribute('aria-label', seiten[id][0]); seite.replaceChildren(...seiten[id][1]()); w.inhalt.scrollTo(0, 0);
    if (fokus) (leiste.querySelector('.an') as HTMLElement).focus({ preventScroll: true });
  };
  zeige(einstSeite);
  w.inhalt.append(leiste, seite);
  w.fuss.append(knopf(x.fertig, 'haupt', w.schliessen));
}

// ---------- Figur ----------
/** Muss beim ersten Spielstart noch nach der Figur gefragt werden? */
export const figurOffen = () => !(stand.figur as Wahl).gefragt && !(stand.figur as Wahl).koerper; // wer schon einen Körper gewählt hat (alte Spielstände), wird nicht mehr gefragt

/** Muss vor dem ersten Start noch nach der Schulstufe gefragt werden? Begonnene Spielstände bleiben bei ihren Aufgaben. */
export const stufeOffen = (sp: Spielsicht) => sp.stufen && !stand.stufe && !stand.einfuehrung;

/** Figureneditor. Mit erst öffnet er sich als kurze Frage vor dem ersten Start: nur Geschlecht und Alter,
 *  der Rest lässt sich aufklappen. Wer nichts wählt, startet mit einer neutralen Figur. */
export function zeigeFigur(sp: Spielsicht, erst?: () => void) {
  sp.figurKamera(true);
  const f = stand.figur as Wahl;
  let weiter = erst;
  // Dauert das Laden länger als einen Augenblick, sagt es ein Schild neben der Figur
  const laedt = el('div', 'figur-laedt'); laedt.setAttribute('role', 'status'); let seit = 0; void holeAuswahl();
  const uhr = window.setInterval(() => { seit = sp.figurLaedt() ? seit + 1 : 0; const da = seit > 3; if (da !== !!laedt.firstChild) laedt.replaceChildren(...(da ? [el('i'), l({ de: 'Figur wird geladen …', en: 'Loading character …' })] : [])); }, 150);
  const mitStufe = !!erst && stufeOffen(sp);
  // Vom Startbild aus: Die Startkarte läge über der Figur
  const startKarte = document.getElementById('start'), startVorher = startKarte?.style.visibility ?? '';
  if (startKarte) startKarte.style.visibility = 'hidden';
  const w = oeffneFenster({
    titel: mitStufe ? t().vorStart : erst ? l({ de: 'Deine Figur', en: 'Your character' }) : t().figur, klasse: erst ? 'seitlich figur-erst' : 'seitlich',
    beiZu: () => { clearInterval(uhr); sp.figurKamera(false); if (startKarte) startKarte.style.visibility = startVorher; if (weiter) { const los = weiter; weiter = undefined; f.gefragt = true; if (mitStufe) stand.stufe ||= 'unter'; speichere(); if (mitStufe) sp.neueStufe(); los(); } },
  });
  /** Eine Reihe beschrifteter Knöpfe, von denen höchstens einer gilt. Pfeiltasten wandern durch die Reihe. */
  const karten = <T extends string>(name: string, werte: [T, string][], ist: () => T | null, setze: (id: T) => void, klasse = '') => {
    const reihe = el('div', `karten ${klasse}`);
    reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-label', name);
    const male = () => reihe.replaceChildren(...werte.map(([id, text], i) => {
      const b = el('button', ist() === id ? 'an' : '', el('span', '', text));
      b.type = 'button'; b.setAttribute('aria-pressed', String(ist() === id));
      b.onclick = () => { setze(id); geaendert(); male(); (reihe.children[i] as HTMLElement).focus(); };
      b.onkeydown = (e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
        e.preventDefault(); (reihe.children[(i + d + werte.length) % werte.length] as HTMLElement).focus();
      };
      return b;
    }));
    male();
    return Object.assign(el('div', 'wahl', el('span', '', name), reihe), { male });
  };
  const x = t(), kw = () => koerperWahl(f);
  // Solange die Frisur nicht selbst gewählt wurde, bringt die Wahl von Geschlecht und Alter eine passende mit
  const selbst = () => f.selbst ?? (f.frisur !== 'kurz');
  const start = () => { const k = kw(); if (!selbst() && k.g) { f.frisur = STARTFRISUR[k.g][k.a]; f.selbst = false; } auswahl.zeichne(); };
  // Jede Änderung lässt sich zurücknehmen, auch ein Wurf mit „Zufall“
  const schritte: string[] = []; let zuletzt = JSON.stringify(f);
  const geaendert = () => { const jetzt = JSON.stringify(f); if (jetzt !== zuletzt) { schritte.push(zuletzt); if (schritte.length > 60) schritte.shift(); zuletzt = jetzt; } zurueck.disabled = !schritte.length; speichere(); sp.neueFigur(); };
  const zurueck = knopf(l({ de: 'Rückgängig', en: 'Undo' }), '', () => {
    const alt = schritte.pop(); if (!alt) return; for (const k of Object.keys(f)) delete (f as unknown as Record<string, unknown>)[k]; Object.assign(f, JSON.parse(zuletzt = alt));
    zurueck.disabled = !schritte.length; speichere(); sp.neueFigur(); neuMalen(); if (zurueck.disabled) (w.wurzel.querySelector('.fenster') as HTMLElement).focus({ preventScroll: true });
  });
  zurueck.disabled = true;
  const auswahl = figurwahl(f, geaendert, (blick, dreh) => sp.figurKamera(true, blick, dreh));
  const koerper = [
    karten<Geschlecht>(l({ de: 'Geschlecht (wenn du magst)', en: 'Gender (if you like)' }), GESCHLECHTER.map(([id, name]) => [id, l(name)]), () => kw().g, (g) => { f.koerper = koerperFuer(g, kw().a); f.ohne = false; start(); koerper[1].male(); }, 'gross'),
    karten<Altersstufe>(l({ de: 'Alter', en: 'Age' }), ALTERSSTUFEN.map(([id, name]) => [id, l(name)]), () => (f.koerper ? kw().a : null), (a) => { f.ohne = kw().g === null; f.koerper = koerperFuer(kw().g ?? 'd', a); start(); }, 'gross'),
  ];
  // Wer nur das Alter umstellt, hat damit kein Geschlecht gewählt: Die neutrale Figur gibt es in beiden Größen (f.ohne merkt sich das).
  const neuMalen = () => { for (const k of koerper) k.male(); auswahl.zeichne(); };
  // Drehen: Knöpfe neben der Figur oder daneben ziehen
  const drehen = (d: number, name: string, bild: string) => { const b = el('button', '', el('span', '', bild)); b.type = 'button'; b.setAttribute('aria-label', name); b.onclick = () => sp.figurDrehen(d); return b; };
  w.wurzel.append(laedt, el('div', 'figur-drehen', drehen(-Math.PI / 4, l({ de: 'Figur nach links drehen', en: 'Turn character left' }), '↺'), drehen(Math.PI / 4, l({ de: 'Figur nach rechts drehen', en: 'Turn character right' }), '↻')));
  let zieht = -1, von = 0;
  w.wurzel.addEventListener('pointerdown', (e) => { if (e.target !== w.wurzel) return; zieht = e.pointerId; von = e.clientX; w.wurzel.setPointerCapture(e.pointerId); });
  w.wurzel.addEventListener('pointermove', (e) => { if (e.pointerId !== zieht) return; sp.figurDrehen((e.clientX - von) * 0.012); von = e.clientX; });
  for (const n of ['pointerup', 'pointercancel'] as const) w.wurzel.addEventListener(n, () => { zieht = -1; });
  if (erst) {
    const mehr = el('div', 'figur-mehr', auswahl.wurzel); mehr.hidden = true;
    const auf = knopf(l({ de: 'Aussehen anpassen', en: 'Change the look' }), 'still', () => { mehr.hidden = !mehr.hidden; auf.setAttribute('aria-expanded', String(!mehr.hidden)); if (!mehr.hidden) { mehr.scrollIntoView({ block: 'start' }); (mehr.querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true }); } }, 'figur');
    auf.setAttribute('aria-expanded', 'false');
    w.inhalt.append(
      ...(mitStufe ? [stufenFrage(), laengenFrage(), el('h3', '', l({ de: 'Deine Figur', en: 'Your character' }))] : []),
      ...koerper,
      el('p', 'hilfe', mitStufe ? t().stufenOhne : l({ de: 'Im Menü kannst du alles später ändern.', en: 'You can change everything later in the menu.' })), mehr);
    w.fuss.append(auf,
      knopf(l({ de: 'Los geht’s', en: 'Let’s go' }), 'haupt', w.schliessen));
    // Zuerst die Frage nach der Schulstufe, sonst das Gewählte. Ist noch nichts gewählt, liest die Sprachausgabe das Fenster vor.
    requestAnimationFrame(() => ((mitStufe ? w.inhalt.querySelector('button') : w.inhalt.querySelector('button[aria-pressed="true"]') ?? w.wurzel.querySelector('.fenster')) as HTMLElement | null)?.focus({ preventScroll: true }));
    return;
  }
  const paar = el('div', 'figur-koerper', ...koerper); w.inhalt.append(auswahl.wurzel, paar);
  // Geschlecht und Alter stehen im ersten Reiter ganz oben
  auswahl.wurzel.children[0].after(paar);
  w.fuss.append(zurueck,
    knopf(l({ de: 'Zufall', en: 'Random' }), '', () => { wuerfle(f); geaendert(); neuMalen(); sp.figurKamera(true, 'ganz'); }, 'neu'),
    knopf(x.fertig, 'haupt', w.schliessen));
}

/** Vor dem ersten Mal „Sieben Seiten“, wenn die Figur schon steht: Schulstufe und Länge. Schließen ohne Wahl nimmt die Unterstufe. */
export function zeigeVorSeiten(sp: Spielsicht, dann: () => void) {
  const w = oeffneFenster({ titel: t().vorStart, klasse: 'schmal', beiZu: () => { stand.stufe ||= 'unter'; speichere(); sp.neueStufe(); dann(); } });
  w.inhalt.append(stufenFrage(), laengenFrage(), el('p', 'hilfe', l({ de: 'Beides kannst du später in den Einstellungen ändern.', en: 'You can change both later in the settings.' })));
  w.fuss.append(knopf(l({ de: 'Los geht’s', en: 'Let’s go' }), 'haupt', w.schliessen));
}

// ---------- Hilfe ----------
/** „W A S D“ als vier Tasten, „Maus ziehen“ bleibt ein Wort */
const tasten = (a: string) => (/^([A-Z0-9] )+[A-Z0-9]$/.test(a) ? a.split(' ') : [a]).map((k) => (/^(.|Esc|Umschalt|Shift|Leertaste|Space)$/.test(k) ? el('kbd', '', k) : el('span', '', k)));
export function zeigeHilfe(sp: Spielsicht) {
  const w = oeffneFenster({ titel: t().hilfe });
  // Zuerst, was man in der ersten Minute braucht. Der Rest steht zugeklappt darunter.
  const de = sprache() === 'de', pc: [string, string][] = de
    ? [['Klick auf den Boden', 'Hingehen, noch ein Klick: laufen'], ['W A S D', 'Gehen (oder Pfeiltasten)'], ['Maus ziehen', 'Umsehen'], ['E', 'Untersuchen, ansprechen, lesen'], ['M', 'Karte'], ['O', 'Die Schule von oben'], ['U', 'Mit der Eule vom Dach fliegen'], ['H', 'Weg zum Ziel zeigen'], ['Esc', 'Menü']]
    : [['Click the floor', 'Walk there, click again to run'], ['W A S D', 'Walk (or arrow keys)'], ['Drag mouse', 'Look around'], ['E', 'Examine, talk, read'], ['M', 'Map'], ['O', 'The school from above'], ['U', 'Fly with the owl on the roof'], ['H', 'Show the way to the goal'], ['Esc', 'Menu']];
  const pcMehr: [string, string][] = de
    ? [['Umschalt', 'Laufen'], ['C', 'Langsam gehen'], ['Leertaste', 'Springen, vor Hindernissen klettern'], ['X', 'Ducken, im Laufen rutschen'], ['V', 'Rolle'], ['Mausrad', 'Näher und weiter weg, ganz weit: von oben'], ['Q R', 'Umsehen ohne Maus (Bild auf, Bild ab: neigen)'], ['G', 'Alle Bewegungen und Gesten'], ['1 bis 7', 'Winken, Klatschen, Tanzen …'], ['F', 'Ball aufheben, werfen, schießen'], ['B', 'Ball holen oder weglegen'], ['J', 'Kapselbuch']]
    : [['Shift', 'Run'], ['C', 'Walk slowly'], ['Space', 'Jump, climb obstacles'], ['X', 'Crouch, slide while running'], ['V', 'Roll'], ['Wheel', 'Closer and further, all the way out: from above'], ['Q R', 'Look around without a mouse (Page Up, Page Down: tilt)'], ['G', 'All moves and gestures'], ['1 to 7', 'Wave, clap, dance …'], ['F', 'Pick up, throw, kick the ball'], ['B', 'Get or put away the ball'], ['J', 'Capsule book']];
  const touch: [string, string][] = de
    ? [['Tipp auf den Boden', 'Hingehen, noch ein Tipp: laufen'], ['Joystick', 'Gehen, über den Rand hinaus laufen'], ['Am Bildschirm ziehen', 'Umsehen'], ['Knopf gegenüber vom Joystick', 'Untersuchen, ansprechen, lesen'], ['Zwei Finger zusammen', 'Weiter weg, ganz weit: von oben'], ['Tipp aufs Ziel', 'Weg zeigen'], ['Tipp auf die Eule am Dach', 'Losfliegen (auch auf der Karte)']]
    : [['Tap the floor', 'Walk there, tap again to run'], ['Joystick', 'Walk, pull past the edge to run'], ['Drag the screen', 'Look around'], ['Button opposite the joystick', 'Examine, talk, read'], ['Pinch', 'Further away, all the way out: from above'], ['Tap the goal', 'Show the way'], ['Tap the owl on the roof', 'Take off (also on the map)']];
  const touchMehr: [string, string][] = de
    ? [['Pfeil nach oben', 'Springen, vor Hindernissen klettern'], ['Pfeil nach unten', 'Ducken, im Laufen rutschen'], ['Gesten', 'Alle Bewegungen, Winken, Tanzen'], ['Ball', 'Aufheben, werfen, schießen'], ['Zwei Finger drehen', 'Umsehen']]
    : [['Up arrow', 'Jump, climb obstacles'], ['Down arrow', 'Crouch, slide while running'], ['Moves', 'All moves, waving, dancing'], ['Ball', 'Pick up, throw, kick'], ['Twist two fingers', 'Look around']];
  const liste = (x: [string, string][]) => el('dl', 'tasten-liste', ...x.flatMap(([a, b]) => [el('dt', '', ...(sp.touch() ? [a] : tasten(a))), el('dd', '', b)]));
  w.inhalt.append(
    liste(sp.touch() ? touch : pc),
    el('details', 'hilfe-mehr', el('summary', '', sp.touch() ? l({ de: 'Mehr Bewegungen', en: 'More moves' }) : l({ de: 'Alle anderen Tasten', en: 'All other keys' })), liste(sp.touch() ? touchMehr : pcMehr)),
    el('h3', '', l({ de: 'So funktioniert es', en: 'How it works' })),
    el('p', '', imRundgang() ? t().hilfeUmschauen : !sp.geschichte.aktiv ? t().hilfeFrei : sp.geschichte.eigenes ? t().hilfeQuest : t().hilfeGeschichte),
    ...(imRundgang() ? [] : [el('p', '', t().hilfePunkte)]),
    el('p', 'hilfe', t().hilfeDaten),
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
      loesungen: sp.aufgaben.filter((a) => f.istGeloest(a.id)).map((a) => { const { punkte, versuche: v, gezeigt } = f.geloest[a.id]; return [a.id, punkte, gezeigt ? 0 : gezeigt === undefined && v >= 4 ? -v : v]; }),
      stufe: sp.stufen ? stand.stufe || 'ober' : '',
      offen: sp.aufgaben.filter((a) => f.fehlversuche(a.id)).map((a) => [a.id, f.fehlversuche(a.id)]),
    });
  };
  feld.oninput = neu;
  neu();
  // Ohne eine einzige bearbeitete Station gibt es nichts abzugeben. Ein fertiger Code würde nur leer bei der Lehrkraft landen.
  if (!f.anzahlGeloest && !sp.aufgaben.some((a) => f.fehlversuche(a.id))) {
    w.inhalt.append(el('p', '', el('strong', '', l({ de: 'Noch kein Code', en: 'No code yet' }))), el('p', '', l({ de: 'Lös zuerst eine Station. Dann steht hier dein Code für die Lehrkraft.', en: 'Solve a station first. Then your code for the teacher appears here.' })));
    w.fuss.append(knopf(t().weiterspielen, 'haupt', () => w.schliessen()));
    return;
  }
  let gefragt = false;
  const hilfe = el('small', '', l({ de: 'Ohne Kürzel weiß deine Lehrkraft nicht, von wem der Code ist.', en: 'Without initials your teacher does not know whose code it is.' }));
  const kopieren = knopf(t().kopieren, 'haupt', async () => {
    // Einmal nachfragen, dann geht es auch ohne
    if (!feld.value.trim() && !gefragt) { gefragt = true; hilfe.classList.add('fehlt'); hilfe.textContent = l({ de: 'Hier fehlt dein Kürzel. Ohne Kürzel: noch einmal auf „Code kopieren“.', en: 'Your initials are missing. To go without them, press “Copy code” again.' }); feld.focus(); return; }
    try { await navigator.clipboard.writeText(code.textContent ?? ''); kopieren.lastElementChild!.textContent = t().kopiert; }
    catch { const r = document.createRange(); r.selectNodeContents(code); getSelection()?.removeAllRanges(); getSelection()?.addRange(r); }
  });
  hilfe.setAttribute('aria-live', 'polite');
  w.inhalt.append(
    el('p', '', t().abschlussText), el('label', 'feld', el('span', '', t().kuerzel), feld, hilfe), code,
    el('div', 'zahlen', zahl(`${f.anzahlGeloest}/${sp.aufgaben.length}`, t().stationen), zahl(f.punkte, t().punkte)),
    el('p', 'hilfe', [paketName(sp.paket), !sp.geschichte.eigenes && sp.stufen ? (stand.stufe === 'unter' ? t().unterstufe : t().oberstufe) : ''].filter(Boolean).join(' · ')));
  w.fuss.append(kopieren);
}

// ---------- Spielstand mitnehmen ----------
export function zeigeMitnehmen(sp: Spielsicht) {
  const x = t(), w = oeffneFenster({ titel: stand.einfuehrung ? x.mitnehmen : x.mitnehmenKurz });
  if (stand.einfuehrung) {
    const code = el('div', 'code-feld gross', spielCode(sp.paket, sp.alleAufgaben, sp.fortschritt));
    code.tabIndex = 0; code.setAttribute('role', 'group'); code.setAttribute('aria-label', x.mitnehmenCode);
    const kopieren = knopf(x.kopieren, '', async () => {
      try { await navigator.clipboard.writeText(code.textContent ?? ''); kopieren.lastElementChild!.textContent = x.kopiert; }
      catch { const r = document.createRange(); r.selectNodeContents(code); getSelection()?.removeAllRanges(); getSelection()?.addRange(r); }
    });
    w.inhalt.append(el('p', '', x.mitnehmenText), code,
      el('div', 'knopf-reihe', kopieren, knopf(x.alsDatei, '', () => speichereDatei('schmelz-spielstand.json', spielDatei(sp.paket, sp.fortschritt), 'application/json'), 'mitnehmen')),
      el('p', 'hilfe', x.mitnehmenCodeHilfe), el('h3', '', x.ladenTitel));
  }
  const feld = el('input', 'textfeld'), fehler = el('p', 'fehler');
  feld.type = 'text'; feld.autocomplete = 'off'; feld.spellcheck = false; feld.maxLength = 700; feld.setAttribute('autocapitalize', 'characters');
  fehler.setAttribute('role', 'alert');
  const nimm = (m: Mitgebracht | Mitnahmefehler) => {
    fehler.textContent = typeof m === 'string' ? x.mitnahmeFehler[m] : '';
    if (typeof m === 'string') return;
    const hier = sp.fortschritt.anzahlGeloest, neu = Object.keys(m.geloest).length;
    if (hier || stand.siegel.length) frage(x.ladenFrage, x.ladenFrageText(hier, neu, sp.aufgaben.length), x.ersetzen, () => sp.uebernimm(m)); else sp.uebernimm(m);
  };
  const lade = () => nimm(liesSpielCode(feld.value, sp.paket, sp.alleAufgaben));
  feld.onkeydown = (e) => { if (e.key === 'Enter') lade(); };
  const datei = el('input'); datei.type = 'file'; datei.accept = '.json,application/json'; datei.hidden = true;
  datei.onchange = async () => { const f = datei.files?.[0]; datei.value = ''; if (f) nimm(f.size > 300000 ? 'kaputt' : liesSpielDatei(await f.text(), sp.paket, sp.alleAufgaben)); };
  w.inhalt.append(el('p', '', x.ladenText), el('label', 'feld', el('span', '', x.ladenFeld), feld), datei,
    el('div', 'knopf-reihe', knopf(x.ladenKnopf, stand.einfuehrung ? '' : 'haupt', lade), knopf(x.ladenDatei, '', () => datei.click(), 'buch')), fehler);
  w.fuss.append(knopf(x.fertig, stand.einfuehrung ? 'haupt' : '', w.schliessen));
}

// ---------- Menü ----------
export function zeigeMenue(sp: Spielsicht) {
  const x = t(), frei = imRundgang(), wahl = sp.auswahl(), f = sp.fortschritt, w = oeffneFenster({ titel: x.menue, klasse: 'menue' });
  const punkt = (name: string, sym: Symbolname, tu: () => void, klasse = '') => knopf(name, `menuepunkt ${klasse}`, () => { w.schliessen(); tu(); }, sym);
  requestAnimationFrame(() => (w.inhalt.querySelector('.menuepunkt') as HTMLElement | null)?.focus({ preventScroll: true }));
  // Wo stehe ich? Sieben Siegel oder, bei einer Quest, der Anteil gelöster Stationen
  const siegel = sp.geschichte.aktiv, von = siegel ? 7 : sp.aufgaben.length, da = siegel ? stand.siegel.length : f.anzahlGeloest;
  const balken = el('div', 'menue-balken'); balken.setAttribute('aria-hidden', 'true');
  if (von <= 20) balken.append(...Array.from({ length: von }, (_, i) => el('i', i < da ? 'da' : ''))); else { const i = el('i', 'da'); i.style.flex = '0 0 auto'; i.style.width = `${(100 * da) / von}%`; balken.append(i); }
  const neustart = () => frage(x.neustart, sp.paket === 'abenteuer' || istQuestPaket(sp.paket) ? x.neustartFrage : x.neustartPaket(paketName(sp.paket)), x.neustart, sp.neustart);
  w.inhalt.append(
    ...(frei || !von ? [] : [el('div', 'menue-stand', el('p', '', el('strong', '', siegel ? l({ de: `${da} von 7 Siegeln`, en: `${da} of 7 seals` }) : x.questStand(da, von)), el('span', '', siegel ? `${f.anzahlGeloest}/${sp.aufgaben.length} ${x.stationen} · ${f.punkte} ${x.punkte}` : `${f.punkte} ${x.punkte}`)), balken)]),
    el('div', 'menue-liste',
      punkt(frei ? x.weitergehen : x.weiterspielen, 'los', () => {}, 'haupt gross'), ...(wahl ? [punkt(x.abenteuerWaehlen, 'buch', () => zeigeAuswahl(wahl))] : []),
      el('div', 'menue-kacheln', punkt(x.karte, 'karte', () => zeigeKarte(sp), 'kachel'), punkt(buchName(sp), 'journal', () => zeigeJournal(sp), 'kachel'), punkt(x.figur, 'figur', () => zeigeFigur(sp), 'kachel'), punkt(x.foto, 'foto', sp.foto, 'kachel')),
      el('div', 'menue-gruppe', punkt(x.einstellungen, 'regler', () => zeigeEinstellungen(sp)), punkt(x.hilfe, 'hilfe', () => zeigeHilfe(sp)), punkt(x.sprache, 'sprache', () => setzeSprache(sprache() === 'de' ? 'en' : 'de'))),
      ...(frei ? [] : [el('div', 'menue-gruppe', punkt(x.abschluss, 'code', () => zeigeCode(sp)), punkt(x.mitnehmen, 'mitnehmen', () => zeigeMitnehmen(sp)), punkt(x.neustart, 'neu', neustart, 'gefahr'))])),
  );
}
