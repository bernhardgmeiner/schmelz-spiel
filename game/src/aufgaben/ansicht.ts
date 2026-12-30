// Zeigt eine Aufgabe als Fenster über der Spielwelt und prüft die Antwort.
// Wird auch von der Aufgaben-Werkstatt als Vorschau benutzt.

import { fachName, sprache, t } from '../i18n';
import { punkteFuer } from '../fortschritt';
import { stand } from '../kern/stand';
import { klang, spieleNoten } from '../kern/ton';
import { beiStimmen, kannVorlesen, liesVor, stopp } from '../kern/vorlesen';
import { el, knopf, oeffneFenster, symbol, type Fenster } from '../ui/dom';
import { norm, notenNamen, pruefeLuecke, pruefeWahl, pruefeZahl } from './antwort';
import { gespraechAus, inSprache, medienUrl, type Aufgabe, type DialogSchritt } from './daten';
import { leseLoesung, zeigeZahl } from './zahl';

export interface Ergebnis {
  geloest: boolean;
  versuche: number;
  /** „Lösung zeigen“ statt selbst gelöst */
  gezeigt?: boolean;
}
/** Was das Spiel über frühere Besuche an dieser Station weiß */
export interface Lage {
  /** Fehlversuche, bevor das Fenster geschlossen wurde */
  fehler?: number;
  beiFehler?: (n: number) => void;
  /** Sofort, nicht erst beim Schließen: Wer nach „Richtig!“ den Tab schließt, behält die Lösung */
  beiLoesung?: (versuche: number, gezeigt: boolean) => void;
  /** Ergebnis der gelösten Aufgabe */
  loesung?: { punkte: number; versuche: number; gezeigt?: boolean };
}

interface Urteil {
  ok: boolean;
  /** Knapp daneben oder nicht lesbar: ein Hinweis, der keinen Versuch kostet */
  frei?: string;
  /** Was genau stimmt oder fehlt */
  genauer?: string;
}
interface Pruefer {
  el: HTMLElement;
  /** Prüft und kennzeichnet jeden Teil der Antwort. */
  pruefe: () => Urteil;
  /** trägt die richtige Antwort ein */
  loese: () => void;
  /** Kennzeichnet leere Felder und gibt sie zurück. */
  leere: () => HTMLElement[];
  /** Text zum Vorlesen, zusätzlich zur Frage */
  text: () => string[];
}

function mischen<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

function mischenAnders<T>(a: T[]): T[] {
  if (a.length < 2) return [...a];
  let b = mischen(a);
  for (let i = 0; i < 10 && b.every((x, k) => x === a[k]); i++) b = mischen(a);
  return b;
}

const rollen = (e: Element, block: ScrollLogicalPosition = 'nearest') => e.scrollIntoView({ block, behavior: stand.einst.ruhig ? 'auto' : 'smooth' });

// ---------- Kennzeichen an den Teilen einer Antwort: Zeichen, Rand und Text, nie nur Farbe ----------
type Marke = 'richtig' | 'falsch' | 'fast' | 'leer';
const MARKENTEXT = () => ({ richtig: t().markeRichtig, falsch: t().markeFalsch, fast: t().markeFast, leer: t().markeLeer });
function markiere(teil: HTMLElement, marke: Marke | null, feld?: HTMLElement) {
  teil.querySelector(':scope > .marke')?.remove();
  if (!marke) { delete teil.dataset.marke; feld?.removeAttribute('aria-invalid'); return; }
  teil.dataset.marke = marke;
  if (feld) { if (marke === 'richtig') feld.removeAttribute('aria-invalid'); else feld.setAttribute('aria-invalid', 'true'); }
  const m = el('span', 'marke', marke === 'richtig' ? symbol('haken') : marke === 'falsch' ? symbol('zu') : el('i', '', marke === 'fast' ? '≈' : '?'), el('span', 'nur-ton', MARKENTEXT()[marke]));
  m.lang = sprache();
  m.querySelector('i')?.setAttribute('aria-hidden', 'true');
  teil.append(m);
}
const hilfe = (text: string) => { const p = el('p', 'hilfe', text); p.lang = sprache(); return p; };

// ---------- Bild, Ton, Video ----------
/** Knopf, der einen Text zum Hören ein- und ausblendet. */
function textAlternative(name: string, inhalt: HTMLElement): HTMLElement[] {
  inhalt.hidden = !stand.einst.hoertext;
  const b = knopf(name, 'still', () => { inhalt.hidden = !inhalt.hidden; b.setAttribute('aria-expanded', String(!inhalt.hidden)); });
  b.setAttribute('aria-expanded', String(!inhalt.hidden));
  return [b, inhalt];
}

function medium(datei: string): HTMLElement | null {
  if (!datei) return null;
  if (datei.startsWith('klang:')) {
    // Töne, die das Spiel selbst erzeugt: „klang:C4,E4“ nacheinander, „klang:C4+E4+G4“ gleichzeitig
    const b = el('button', 'klang-knopf', symbol('ton'), el('span', '', t().anhoeren));
    b.type = 'button';
    b.onclick = () => spieleNoten(datei.slice(6));
    const n = notenNamen(datei.slice(6), sprache() === 'de'), kasten = el('div', 'klang', b, ...textAlternative(t().noten, el('p', 'noten', n.zugleich ? t().notenZugleich(n.text) : t().notenFolge(n.text))));
    kasten.lang = sprache();
    return kasten;
  }
  const url = medienUrl(datei);
  const endung = datei.startsWith('data:') ? '' : datei.replace(/[?#].*$/, '').split('.').pop()?.toLowerCase() ?? '';
  const film = ['mp4', 'webm'].includes(endung);
  if (film || ['mp3', 'ogg', 'wav', 'm4a'].includes(endung)) {
    // Für Ton und Video gibt es kein referrerPolicy am Element, dort gilt <meta name="referrer"> der Seite
    const m = film ? el('video', 'medium') : el('audio', 'medium');
    m.controls = true; m.preload = 'metadata'; m.src = url;
    if (m instanceof HTMLVideoElement) m.playsInline = true;
    const kasten = el('div', 'klang', m);
    // Liegt neben der Datei ein gleichnamiger Text (durchsage.wav, durchsage.txt), gibt es ihn auf Wunsch zu lesen
    if (!/^https?:/.test(datei)) void fetch(url.replace(/\.\w+$/, '.txt')).then(async (r) => {
      if (!r.ok || !r.headers.get('content-type')?.startsWith('text/plain')) return;
      kasten.append(...textAlternative(t().hoertext, el('p', 'hoertext', (await r.text()).trim())));
    }).catch(() => { /* ohne Text bleibt nur der Ton */ });
    return kasten;
  }
  const i = el('img', 'medium');
  i.referrerPolicy = 'no-referrer'; i.alt = t().bildZurAufgabe; i.src = url;
  i.onerror = () => i.replaceWith(hilfe(t().bildFehlt));
  return i;
}

// ---------- einzelne Aufgabentypen ----------

function optionen(name: string, art: 'radio' | 'checkbox', werte: [string, string][], box: HTMLElement): HTMLInputElement[] {
  const alle: HTMLElement[] = [];
  return werte.map(([wert, text]) => {
    const inp = el('input');
    inp.type = art; inp.name = name; inp.value = wert;
    const zeile = el('label', 'option', inp, el('span', '', text));
    alle.push(zeile);
    // Bei einer einzigen Lösung bleibt sichtbar, was schon ausgeschlossen ist
    inp.addEventListener('change', () => { markiere(zeile, null, inp); if (art === 'radio') alle.forEach((z) => { if (z.dataset.marke === 'leer') markiere(z, null); }); });
    box.append(zeile);
    return inp;
  });
}
const zeileVon = (i: HTMLInputElement) => i.parentElement as HTMLElement;
const leereAuswahl = (inputs: HTMLInputElement[]) => (inputs.some((i) => i.checked) ? [] : [inputs[0]]);

function multipleChoice(a: Aufgabe): Pruefer {
  const mehrere = a.richtig.length > 1;
  const box = el('div', 'optionen');
  if (mehrere) box.append(hilfe(t().mehrere));
  const inputs = optionen(`mc-${a.id}`, mehrere ? 'checkbox' : 'radio', mischen(a.antworten).map((o) => [o, o]), box);
  // Steht die Lösung wörtlich in der Liste, zählt auch die Großschreibung („das“ und „Das“ sind dann zwei Antworten)
  const genau = a.richtig.every((r) => a.antworten.includes(r)), soll = genau ? a.richtig : a.richtig.map(norm);
  const stimmt = (v: string) => soll.includes(genau ? v : norm(v));
  return {
    el: box,
    pruefe: () => {
      const gewaehlt = inputs.filter((i) => i.checked), gut = gewaehlt.filter((i) => stimmt(i.value)).length, fehlen = inputs.filter((i) => stimmt(i.value)).length - gut;
      for (const i of inputs) if (i.checked) markiere(zeileVon(i), stimmt(i.value) ? 'richtig' : 'falsch', i);
      const ok = !fehlen && gut === gewaehlt.length;
      return { ok, genauer: mehrere && !ok ? [t().teilsRichtig(gut, gewaehlt.length), fehlen ? t().nochRichtige(fehlen) : ''].join(' ').trim() : '' };
    },
    loese: () => inputs.forEach((i) => { i.checked = stimmt(i.value); markiere(zeileVon(i), i.checked ? 'richtig' : null, i); }),
    leere: () => leereAuswahl(inputs),
    text: () => inputs.map((i) => i.value),
  };
}

function wahrFalsch(a: Aufgabe): Pruefer {
  const box = el('div', 'optionen reihe');
  const inputs = optionen(`wf-${a.id}`, 'radio', [['wahr', t().wahr], ['falsch', t().falschAntwort]], box);
  box.lang = sprache();
  const soll = ['wahr', 'true', 'richtig', 'ja', 'yes'].includes(norm(a.richtig[0] ?? '')) ? 'wahr' : 'falsch';
  return {
    el: box,
    pruefe: () => {
      const i = inputs.find((x) => x.checked)!, ok = i.value === soll;
      markiere(zeileVon(i), ok ? 'richtig' : 'falsch', i);
      return { ok };
    },
    loese: () => inputs.forEach((i) => { i.checked = i.value === soll; markiere(zeileVon(i), i.checked ? 'richtig' : null, i); }),
    leere: () => leereAuswahl(inputs),
    text: () => [],
  };
}

function auswahl(werte: string[], name: string): HTMLSelectElement {
  const s = el('select');
  s.append(new Option(t().waehlen, ''));
  werte.forEach((w) => s.append(new Option(w, w)));
  s.setAttribute('aria-label', name);
  return s;
}

type Feld = HTMLInputElement | HTMLSelectElement;
function leereFelder(felder: Feld[], teil: (f: Feld) => HTMLElement): HTMLElement[] {
  const leer = felder.filter((f) => f.value.trim() === '');
  leer.forEach((f) => markiere(teil(f), 'leer', f));
  return leer;
}
/** Zusammenfassung mehrerer Teile. Ist alles richtig oder nur vertippt, kostet das keinen Versuch. */
function zusammen(teile: Marke[]): Urteil {
  const gut = teile.filter((x) => x === 'richtig').length, ok = gut === teile.length;
  if (!ok && !teile.includes('falsch')) return { ok, frei: t().fastSchrift };
  return { ok, genauer: ok || teile.length < 2 ? '' : t().teilsRichtig(gut, teile.length) };
}

/** „Read the notice: … Which statement is true?“: Der Lesetext steht für sich, die Frage darunter */
function fragetext(s: string): HTMLElement[] {
  const m = /^([\s\S]{90,}?[.!:](?:["“”»'’]\s|\s))\s*([^.!?:\n]{8,}\?)$/.exec(s.trim());
  return m ? [el('p', 'lesetext', m[1].trim()), el('p', 'frage', m[2])] : [el('p', 'frage', s)];
}

function lueckentext(a: Aufgabe): Pruefer {
  // Lücken im Fragetext: ___ (drei oder mehr Unterstriche)
  const box = el('div', 'lueckentext');
  const teile = a.frage.replace(/\n\s*\n/g, '\n').split(/_{3,}/);
  const felder: Feld[] = [];
  const teil = (f: Feld) => f.parentElement as HTMLElement;
  teile.forEach((text, i) => {
    box.append(document.createTextNode(text));
    if (i === teile.length - 1) return;
    let f: Feld;
    if (a.antworten.length) f = auswahl(mischen(a.antworten), t().luecke(i + 1));
    else {
      f = el('input');
      f.type = 'text'; f.autocomplete = 'off'; f.spellcheck = false;
      f.setAttribute('autocapitalize', 'off'); f.setAttribute('autocorrect', 'off');
      f.setAttribute('aria-label', t().luecke(i + 1));
      f.size = Math.max(4, (a.richtig[i] ?? '').split('/')[0].length + 2);
    }
    f.classList.add('luecke');
    felder.push(f);
    f.addEventListener('input', () => markiere(teil(f), null, f));
    box.append(el('span', 'luecke-box', f));
  });
  let einheitFehlt = false;
  const urteil = (f: Feld, i: number): Marke => {
    // aus einer Liste kann man sich nicht vertippen
    if (f instanceof HTMLSelectElement) return pruefeWahl(f.value, a.richtig[i] ?? '', a.antworten, a.sprache);
    const u = pruefeLuecke(f.value, a.richtig[i] ?? '', a.frage, teile[i + 1] ?? '', a.sprache);
    if (u === 'einheit') { einheitFehlt = true; return 'fast'; }
    return u;
  };
  return {
    el: box,
    pruefe: () => { einheitFehlt = false; const z = zusammen(felder.map((f, i) => { const m = urteil(f, i); markiere(teil(f), m, f); return m; })); return z.frei && einheitFehlt ? { ...z, frei: t().einheitFehlt } : z; },
    loese: () => felder.forEach((f, i) => { f.value = (a.richtig[i] ?? '').split('/')[0].trim(); markiere(teil(f), 'richtig', f); }),
    leere: () => leereFelder(felder, teil),
    text: () => [teile.map((x, i) => x + (i < felder.length ? ` ${felder[i].value || t().vorleseLuecke} ` : '')).join(''), ...(a.antworten.length ? [a.antworten.join(', ')] : [])],
  };
}

function zuordnen(a: Aufgabe): Pruefer {
  // antworten: "Begriff = Gegenstück | …"
  const paare = a.antworten.map((p) => {
    const [links, ...r] = p.split('=');
    return [links.trim(), r.join('=').trim()] as [string, string];
  });
  const rechts = mischen([...new Set(paare.map((p) => p[1]))]);
  const box = el('div', 'zuordnen', hilfe(t().zuordnenHilfe));
  const teil = (f: Feld) => f.parentElement as HTMLElement;
  const selects = paare.map(([links]) => {
    const s = auswahl(rechts, links);
    s.addEventListener('change', () => markiere(teil(s), null, s));
    box.append(el('div', 'paar', el('span', 'links', links), s));
    return s;
  });
  return {
    el: box,
    pruefe: () => zusammen(selects.map((s, i) => { const m = s.value === paare[i][1] ? 'richtig' : 'falsch'; markiere(teil(s), m, s); return m; })),
    loese: () => selects.forEach((s, i) => { s.value = paare[i][1]; markiere(teil(s), 'richtig', s); }),
    leere: () => leereFelder(selects, teil),
    text: () => [paare.map((p) => p[0]).join('. '), rechts.join('. ')],
  };
}

/** Die längste Teilfolge, die schon in der richtigen Abfolge steht. Bei gleich langen zählt, wer auch am richtigen Platz ist. */
function inFolge(ist: string[], soll: string[]): Set<number> {
  const frei = soll.map(() => true);
  const nr = ist.map((x, i) => { const k = x === soll[i] ? i : soll.findIndex((y, j) => y === x && frei[j] && ist[j] !== soll[j]); if (k >= 0) frei[k] = false; return k; });
  const wert: number[] = [], davor: number[] = [];
  nr.forEach((k, i) => {
    wert[i] = 0; davor[i] = -1;
    for (let j = 0; j < i; j++) if (nr[j] < k && wert[j] > wert[i]) { wert[i] = wert[j]; davor[i] = j; }
    wert[i] += k === i ? 1.01 : 1;
  });
  const aus = new Set<number>();
  for (let i = wert.indexOf(Math.max(...wert)); i >= 0; i = davor[i]) aus.add(i);
  return aus;
}

function reihenfolge(a: Aufgabe): Pruefer {
  const box = el('div', 'reihenfolge', hilfe(t().reihenfolgeHilfe));
  const liste = el('ol');
  let ordnung = mischenAnders(a.antworten);
  /** Kennzeichen je Platz; wer verschoben wird, verliert seines */
  let marken: (Marke | null)[] = ordnung.map(() => null);
  const pfeil = (i: number, d: -1 | 1) => {
    const b = el('button', 'klein', symbol(d < 0 ? 'hoch' : 'runter'));
    b.type = 'button';
    b.disabled = i + d < 0 || i + d >= ordnung.length;
    b.setAttribute('aria-label', `${ordnung[i]}: ${d < 0 ? t().hoch : t().runter}`);
    b.onclick = () => {
      [ordnung[i], ordnung[i + d]] = [ordnung[i + d], ordnung[i]];
      marken[i] = marken[i + d] = null;
      klang.klick();
      zeichne();
      const kn = liste.children[i + d].querySelectorAll('button'), ziel = kn[d < 0 ? 0 : 1].disabled ? kn[d < 0 ? 1 : 0] : kn[d < 0 ? 0 : 1];
      ziel.focus();
    };
    return b;
  };
  const zeichne = () => liste.replaceChildren(...ordnung.map((e, i) => {
    const li = el('li', '', el('span', 'eintrag', e), pfeil(i, -1), pfeil(i, 1));
    markiere(li, marken[i]);
    return li;
  }));
  zeichne();
  box.append(liste);
  return {
    el: box,
    pruefe: () => {
      const amPlatz = ordnung.map((x, i) => x === a.antworten[i]), ok = amPlatz.every(Boolean), bleibt = ok ? null : inFolge(ordnung, a.antworten);
      // Ist nur ein Eintrag verrutscht, sind nicht gleich alle falsch: Gekennzeichnet wird, was man noch verschieben muss
      marken = ordnung.map((_, i) => (!bleibt || (bleibt.has(i) && amPlatz[i]) ? 'richtig' : bleibt.has(i) ? null : 'falsch'));
      zeichne();
      return { ok, genauer: bleibt ? t().nochVerschieben(ordnung.length - bleibt.size) : '' };
    },
    loese: () => { ordnung = [...a.antworten]; marken = ordnung.map(() => 'richtig'); zeichne(); },
    leere: () => [],
    text: () => ordnung,
  };
}

function zahl(a: Aufgabe): Pruefer {
  const inp = el('input');
  inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off';
  // Die Zifferntastatur am iPhone hat kein Minus
  if (/^\s*[-−–]/.test(a.richtig[0] ?? '')) inp.inputMode = 'text';
  inp.setAttribute('aria-label', a.einheit ? `${a.frage} (${a.einheit})` : a.frage);
  const einheit = a.einheit ? el('span', 'einheit', a.einheit) : null, box = el('div', 'zahl', inp, einheit);
  let kommaFrei = !!a.einheit; // Kilometer statt Meter: einmal nur ein Hinweis, kein Fehlversuch
  inp.addEventListener('input', () => markiere(box, null, inp));
  return {
    el: box,
    pruefe: () => {
      const u = pruefeZahl(inp.value, a.richtig[0] ?? '0', a.sprache);
      const nurEinheit = u === 'komma' && kommaFrei; if (nurEinheit) kommaFrei = false;
      markiere(box, u === 'richtig' ? 'richtig' : u === 'keine' || nurEinheit ? 'fast' : 'falsch', inp);
      return { ok: u === 'richtig', frei: u === 'keine' ? t().keineZahl : nurEinheit ? t().einheitPruefen(a.einheit!) : undefined, genauer: u === 'komma' ? t().kommaPruefen : u === 'klein' ? t().zuKlein : u === 'gross' ? t().zuGross : '' };
    },
    loese: () => { const z = leseLoesung(a.richtig[0] ?? '', a.sprache)?.werte[0]; inp.value = z ? zeigeZahl(z, sprache()) : a.richtig[0] ?? ''; markiere(box, 'richtig', inp); },
    leere: () => leereFelder([inp], () => box),
    text: () => [],
  };
}

function bildKlick(a: Aufgabe): Pruefer {
  // richtig: "x,y,r" in Prozent der Bildbreite/-höhe (r in Prozent der Breite) oder "x,y,rx,ry,winkel" für eine gedrehte Ellipse
  const [x, y, r, ry = r, winkel = 0] = (a.richtig[0] ?? '50,50,10').split(',').map((s) => parseFloat(s));
  const box = el('div', 'bildklick', hilfe(document.body.classList.contains('touch') ? t().bildHilfeTouch : t().bildHilfe));
  const rahmen = el('div', 'bildrahmen');
  const img = el('img');
  img.referrerPolicy = 'no-referrer'; img.src = medienUrl(a.medien); img.alt = t().bildZurAufgabe; img.draggable = false;
  // Ohne Bild lässt sich nichts anklicken: Dann zählt die Aufgabe nicht als Hürde
  let ohneBild = false;
  img.onerror = () => { ohneBild = true; rahmen.replaceChildren(hilfe(`${t().bildFehlt} ${t().bildUeberspringen}`)); };
  const punkt = el('div', 'markierung');
  punkt.hidden = true;
  let wahl: [number, number] | null = null;
  let fest = false;
  const setze = (px: number, py: number) => {
    wahl = [Math.max(0, Math.min(100, px)), Math.max(0, Math.min(100, py))];
    markiere(punkt, null); markiere(rahmen, null);
    punkt.hidden = false;
    punkt.style.left = `${wahl[0]}%`;
    punkt.style.top = `${wahl[1]}%`;
    rahmen.dispatchEvent(new Event('input', { bubbles: true }));
  };
  rahmen.addEventListener('click', (e) => {
    if (fest) return;
    const b = img.getBoundingClientRect();
    setze(((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 100);
  });
  // auch mit der Tastatur bedienbar: Pfeiltasten bewegen die Markierung, mit Umschalt in feinen Schritten
  rahmen.tabIndex = 0;
  rahmen.setAttribute('role', 'application');
  rahmen.setAttribute('aria-label', t().bildHilfe);
  rahmen.addEventListener('keydown', (e) => {
    const n = e.shiftKey ? 0.5 : 2, d = ({ ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] } as Record<string, number[]>)[e.key];
    if (!d || fest) return;
    e.preventDefault();
    setze((wahl?.[0] ?? 50) + d[0], (wahl?.[1] ?? 50) + d[1]);
  });
  rahmen.append(img, punkt);
  box.append(rahmen);
  return {
    el: box,
    pruefe: () => {
      if (ohneBild) return { ok: true };
      if (!wahl) return { ok: false };
      const seitenverh = img.naturalHeight / Math.max(1, img.naturalWidth);
      const dx = wahl[0] - x, dy = (wahl[1] - y) * seitenverh, w = (winkel * Math.PI) / 180;
      const d = Math.hypot((dx * Math.cos(w) + dy * Math.sin(w)) / r, (dy * Math.cos(w) - dx * Math.sin(w)) / ry);
      fest = d <= 1;
      const knapp = !fest && d <= 1.35;
      markiere(punkt, fest ? 'richtig' : knapp ? 'fast' : 'falsch');
      return { ok: fest, frei: knapp ? t().fastBild : undefined };
    },
    loese: () => { if (!ohneBild) { setze(x, y); markiere(punkt, 'richtig'); } fest = true; },
    leere: () => { if (wahl || ohneBild) return []; markiere(rahmen, 'leer'); return [rahmen]; },
    text: () => [],
  };
}

// ---------- Fenster ----------

const unterzeile = (a: Aufgabe) => [fachName(a.fach), a.titel ? a.figur : ''].filter(Boolean).join(' · ');

const wissenKasten = (text: string) => el('div', 'wissen', el('strong', '', t().gutZuWissen), el('p', '', text));

function wackle(e: HTMLElement) {
  e.classList.remove('wackeln');
  void e.offsetWidth; // Animation neu starten
  e.classList.add('wackeln');
}

/** Rückmeldung im Fuß. Der Hinweis steht darunter, damit das Wichtigste zuerst kommt. */
function melde(text: HTMLElement, art: '' | 'gut' | 'schlecht' | 'frei', ...saetze: (string | undefined)[]) {
  text.className = art ? `rueckmeldung ${art}` : 'rueckmeldung';
  text.textContent = saetze.filter(Boolean).join(' ');
}

/** Knopf im Kopf des Fensters, der den Inhalt vorliest. Erscheint nur, wenn es am Gerät eine passende Stimme gibt. */
function vorleser(w: Fenster, a: Aufgabe, saetze: () => string[]): () => void {
  if (!stand.einst.vorlesen) return () => {};
  const sp = a.sprache || sprache();
  let an = false;
  const b = el('button', 'vorlesen', symbol('ton'), el('span', '', t().vorlesen));
  b.type = 'button';
  const setze = (x: boolean) => { an = x; b.setAttribute('aria-pressed', String(x)); b.lastElementChild!.textContent = x ? t().vorlesenStopp : t().vorlesen; };
  b.onclick = () => { if (an) { stopp(); setze(false); return; } setze(true); liesVor(saetze(), sp, () => setze(false)); };
  const zeige = () => { b.hidden = !kannVorlesen(sp); };
  const weg = beiStimmen(zeige);
  zeige(); setze(false);
  w.wurzel.querySelector('.fenster-kopf')!.insertBefore(b, w.wurzel.querySelector('.zu'));
  return () => { weg(); stopp(); };
}

/** Knöpfe unter einer gelösten Aufgabe */
function fussGeloest(w: Fenster, a: Aufgabe, lage: Lage, ueben: () => void) {
  const text = el('div', 'rueckmeldung gut', lage.loesung?.gezeigt ? t().ergebnisGezeigt(lage.loesung.punkte) : lage.loesung ? t().deinErgebnis(lage.loesung.punkte, lage.loesung.versuche) : t().soGehtEs);
  const zu = knopf(t().weiter, 'haupt', w.schliessen);
  w.fuss.replaceChildren(text, knopf(t().nochmalUeben, '', ueben, 'neu'), zu);
  if (a.wissen) w.inhalt.querySelector('.aufgabe-antwort')!.append(wissenKasten(a.wissen));
  if (a.quelle) w.inhalt.querySelector('.aufgabe-antwort')!.append(el('p', 'quelle', `${t().quelle}: ${a.quelle}`));
  zu.focus({ preventScroll: true });
}

export function zeigeAufgabe(aufgabe: Aufgabe, dialoge: Map<string, DialogSchritt[]>, schonGeloest: boolean, lage: Lage = {}): Promise<Ergebnis> {
  const a = inSprache(aufgabe, sprache());
  if (a.typ === 'dialog') return zeigeDialog(a, a.antworten.length ? gespraechAus(a) : dialoge.get(a.frage) ?? [], schonGeloest, lage);

  return new Promise((fertig) => {
    let versuche = lage.fehler ?? 0;
    let geloest = false, gezeigt = false;
    let lies: () => string[] = () => [], ruhe = () => {};
    const w = oeffneFenster({ titel: a.titel || t().station, unter: unterzeile(a), klasse: 'akte', beiZu: () => { ruhe(); fertig({ geloest, versuche, gezeigt }); } });
    const { inhalt, fuss, schliessen } = w;
    if (a.sprache) inhalt.lang = a.sprache;
    let pruefe = () => {};

    const baue = (modus: 'neu' | 'geloest' | 'uebung') => {
      stopp();
      const links = el('div', 'aufgabe-text'), rechts = el('div', 'aufgabe-antwort');
      if (a.typ !== 'lueckentext') links.append(...fragetext(a.frage));
      const m = a.typ === 'bild_klick' ? null : medium(a.medien);
      if (m) links.append(m);
      const p: Pruefer = {
        multiple_choice: multipleChoice, wahr_falsch: wahrFalsch, lueckentext, zuordnen, reihenfolge, zahl, bild_klick: bildKlick,
      }[a.typ as Exclude<typeof a.typ, 'dialog'>](a);
      rechts.append(p.el);
      inhalt.replaceChildren(...(links.childNodes.length ? [links] : []), rechts);
      inhalt.scrollTo({ top: 0 });
      let zuEnde = modus === 'geloest';
      lies = () => (zuEnde && a.wissen ? [a.typ === 'lueckentext' ? '' : a.frage, ...p.text(), a.wissen] : [a.typ === 'lueckentext' ? '' : a.frage, ...p.text()]);
      const sperre = () => {
        rechts.querySelectorAll('input, select, button').forEach((x) => { (x as HTMLInputElement).disabled = true; });
        p.el.classList.add('geloest');
      };
      if (modus === 'geloest') {
        p.loese(); sperre();
        pruefe = schliessen;
        fussGeloest(w, a, lage, () => baue('uebung'));
        return;
      }

      const uebung = modus === 'uebung';
      let n = uebung ? 0 : versuche, geaendert = true;
      const text = el('div', 'rueckmeldung', uebung ? t().uebung : '');
      text.setAttribute('aria-live', 'polite');
      const loesung = el('button', '', t().aufloesen);
      loesung.type = 'button'; loesung.hidden = n < 3;
      const weiter = el('button', 'haupt', t().pruefen);
      weiter.type = 'button';
      fuss.replaceChildren(text, loesung, weiter);
      // Solange noch nichts gewählt ist, bleibt der Knopf ruhig. Er geht trotzdem und sagt dann, was fehlt.
      const reif = () => weiter.classList.toggle('wartet', !zuEnde && p.leere().length > 0);
      for (const e of ['input', 'change']) p.el.addEventListener(e, () => { geaendert = true; reif(); });
      p.el.addEventListener('click', (e) => { if ((e.target as Element).closest('button')) { geaendert = true; reif(); } });
      reif();

      let seit = 0;
      const abschliessen = (nachricht: string) => {
        zuEnde = true; seit = performance.now();
        if (!uebung) { geloest = true; versuche = n; lage.beiLoesung?.(n, gezeigt); }
        melde(text, 'gut', nachricht, uebung ? '' : t().punkteErhalten(punkteFuer(a.punkte, n)));
        weiter.textContent = t().weiter; weiter.classList.remove('wartet');
        loesung.hidden = true;
        sperre();
        if (a.wissen) rechts.append(wissenKasten(a.wissen));
        if (a.quelle) rechts.append(el('p', 'quelle', `${t().quelle}: ${a.quelle}`));
        if (rechts.lastElementChild !== p.el) rollen(rechts.querySelector('.wissen') ?? rechts.lastElementChild!);
        weiter.focus({ preventScroll: true });
      };
      pruefe = () => {
        // Ein Doppelklick auf „Prüfen“ soll nicht gleich „Weiter“ treffen und das Ergebnis verschlucken
        if (zuEnde) { if (performance.now() - seit > 500) schliessen(); return; }
        const leer = p.leere(), hinweis = a.hinweis ? `${t().hinweis}: ${a.hinweis}` : '';
        if (leer.length) {
          melde(text, 'frei', leer[0].matches('.luecke, .paar select') ? t().fehltNoch(leer.length) : t().fehltNochWas);
          wackle(p.el); leer[0].focus(); rollen(leer[0]);
          return;
        }
        if (!geaendert) { melde(text, 'schlecht', t().erstAendern, hinweis); wackle(p.el); return; }
        const u = p.pruefe();
        geaendert = false;
        if (u.ok) { n++; klang.richtig(); abschliessen(t().richtig); return; }
        if (u.frei) { klang.klick(); melde(text, 'frei', u.frei, t().zaehltNicht); (p.el.querySelector('[data-marke="fast"] :is(input, select)') as HTMLElement | null)?.focus(); return; }
        n++;
        if (!uebung) { versuche = n; lage.beiFehler?.(n); }
        klang.falsch();
        wackle(p.el);
        melde(text, 'schlecht', t().falsch, u.genauer, hinweis);
        if (n >= 3) loesung.hidden = false;
        const falsch = p.el.querySelector('[data-marke="falsch"]');
        if (falsch) rollen(falsch);
      };
      weiter.onclick = () => pruefe();
      // Aufgelöste Aufgaben zählen wie viele Fehlversuche und geben nur ein Viertel der Punkte
      loesung.onclick = () => { n = Math.max(n, 4); gezeigt = !uebung; p.loese(); abschliessen(t().aufgeloest); };
      if (uebung || matchMedia('(pointer: fine)').matches) (inhalt.querySelector(uebung ? 'input, select, .reihenfolge button:not(:disabled), .bildrahmen' : 'input[type="text"]') as HTMLElement | null)?.focus({ preventScroll: true });
    };
    inhalt.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.repeat && (e.target instanceof HTMLInputElement || (e.target as HTMLElement).classList.contains('bildrahmen'))) { e.preventDefault(); pruefe(); }
    });
    baue(schonGeloest ? 'geloest' : 'neu');
    ruhe = vorleser(w, a, () => lies());
  });
}

/** Die Aufgabe, wie die Klasse sie sieht, mit eingetragener Lösung. Zum Durchsehen in der Werkstatt. */
export function mitLoesung(a: Aufgabe): HTMLElement {
  const box = el('div', 'mit-loesung'); if (a.sprache) box.lang = a.sprache;
  if (a.typ === 'dialog') {
    if (a.frage) box.append(el('p', 'frage', a.frage));
    box.append(...a.antworten.map((x) => { const ok = x[0] === '*', nein = x[0] === '-'; const z = el('p', ok || nein ? 'option' : 'satz', ok || nein ? el('span', '', x.slice(1).trim()) : x); if (ok) markiere(z, 'richtig'); return z; }));
  } else {
    if (a.typ !== 'lueckentext') box.append(...fragetext(a.frage));
    const m = a.typ === 'bild_klick' ? null : medium(a.medien); if (m) box.append(m);
    const pr = { multiple_choice: multipleChoice, wahr_falsch: wahrFalsch, lueckentext, zuordnen, reihenfolge, zahl, bild_klick: bildKlick }[a.typ](a);
    pr.loese(); pr.el.classList.add('geloest'); pr.el.querySelectorAll('input, select, button').forEach((x) => { (x as HTMLInputElement).disabled = true; });
    // Weitere gültige Lösungen sieht die Klasse nicht, die Lehrkraft schon
    const auch = a.typ === 'lueckentext' ? a.richtig.filter((r) => r.includes('/')) : [];
    box.append(pr.el); if (auch.length) box.append(el('p', 'auch', `${t().giltAuch} ${auch.map((r) => r.replace(/\//g, ' / ')).join('; ')}`));
  }
  if (a.hinweis) box.append(el('p', 'tipp', `${t().hinweis}: ${a.hinweis}`));
  if (a.wissen) box.append(wissenKasten(a.wissen));
  return box;
}

function zeigeDialog(a: Aufgabe, schritte: DialogSchritt[], schonGeloest: boolean, lage: Lage): Promise<Ergebnis> {
  return new Promise((fertig) => {
    let versuche = 1 + (lage.fehler ?? 0);
    let geloest = false;
    let ruhe = () => {}, lies: () => string[] = () => [];
    const w = oeffneFenster({ titel: a.titel || a.figur || t().station, unter: unterzeile(a), klasse: 'akte', beiZu: () => { ruhe(); fertig({ geloest, versuche }); } });
    const { inhalt, fuss, schliessen } = w;
    if (a.sprache) inhalt.lang = a.sprache;
    let tasten: HTMLButtonElement[] = [];

    const baue = (modus: 'neu' | 'geloest' | 'uebung') => {
      stopp();
      const uebung = modus === 'uebung';
      const text = el('div', 'rueckmeldung', uebung ? t().uebung : '');
      text.setAttribute('aria-live', 'polite');
      fuss.replaceChildren(text);
      const verlauf = el('div', 'dialog-verlauf'), wahl = el('div', 'dialog-optionen'), kasten = el('div', 'aufgabe-antwort', verlauf, wahl);
      verlauf.setAttribute('role', 'log'); // neue Sätze werden vorgelesen, die alten nicht noch einmal
      if (!schritte.length) { const f = el('p', 'fehler', t().dialogFehlt); f.lang = sprache(); verlauf.append(f); }
      inhalt.replaceChildren();
      const m = medium(a.medien);
      if (m) inhalt.append(m);
      if (a.antworten.length && a.frage) inhalt.append(el('p', 'frage', a.frage));
      inhalt.append(kasten);
      const sprechblase = (wer: string, was: string, eigen = false) => {
        const b = el('div', eigen ? 'blase eigen' : 'blase', wer ? el('div', 'sprecher', wer) : null, el('div', '', was));
        verlauf.append(b);
        verlauf.scrollTop = verlauf.scrollHeight; // am Handy quer läuft das Gespräch in einer eigenen Spalte
        return b;
      };
      if (modus === 'geloest') {
        for (let s = schritte[0] as DialogSchritt | undefined, i = 0; s && i <= schritte.length; i++) {
          sprechblase(s.sprecher, s.text);
          const o = s.optionen.find((x) => x.richtig), weiter = o ? o.weiter : s.danach;
          if (o) markiere(sprechblase('', o.text, true), 'richtig');
          s = weiter ? schritte.find((x) => x.schritt === weiter) : undefined;
        }
        lies = () => [...verlauf.querySelectorAll('.blase > div:not(.sprecher)')].map((x) => x.textContent ?? '');
        fussGeloest(w, a, lage, () => baue('uebung'));
        inhalt.scrollTo({ top: 0 }); verlauf.scrollTop = 0;
        return;
      }
      const ende = () => {
        if (!uebung) { geloest = true; lage.beiLoesung?.(versuche, false); }
        klang.richtig();
        melde(text, 'gut', t().richtig, uebung ? '' : t().punkteErhalten(punkteFuer(a.punkte, versuche)));
        if (a.wissen) wahl.append(wissenKasten(a.wissen));
        const b = el('button', 'haupt', t().weiter);
        b.type = 'button'; b.onclick = schliessen;
        fuss.append(b); b.focus({ preventScroll: true });
        inhalt.scrollTo({ top: inhalt.scrollHeight, behavior: stand.einst.ruhig ? 'auto' : 'smooth' });
      };
      const zeige = (id: string, erster = false) => {
        const s = schritte.find((x) => x.schritt === id);
        wahl.replaceChildren(); tasten = [];
        if (!schritte.length) return;
        if (s) sprechblase(s.sprecher, s.text);
        // Endet eine richtige Antwort ohne nächsten Schritt, ist das Gespräch geschafft
        if (!s) { ende(); return; }
        if (s.danach) { zeige(s.danach, erster); return; }
        if (!s.optionen.length) { ende(); return; }
        for (const o of mischen(s.optionen)) {
          const b = el('button', 'antwort', el('span', '', o.text));
          b.type = 'button';
          b.onclick = () => {
            if (o.richtig) {
              klang.klick();
              melde(text, '');
              sprechblase('', o.text, true);
              zeige(o.weiter);
            } else {
              if (!uebung) { lage.beiFehler?.(versuche); versuche++; }
              klang.falsch();
              markiere(b, 'falsch');
              b.disabled = true;
              melde(text, 'schlecht', t().falsch, s.hinweis ? `${t().hinweis}: ${s.hinweis}` : '');
              tasten.find((x) => !x.disabled)?.focus();
            }
          };
          tasten.push(b);
          wahl.append(b);
        }
        tasten.forEach((b, i) => { b.dataset.nr = String(i + 1); });
        const letzter = s;
        lies = () => [letzter.text, ...tasten.filter((b) => !b.disabled).map((b) => b.firstElementChild!.textContent ?? '')];
        rollen(wahl);
        // Beim Öffnen bleibt der Fokus am Fenster, sonst löst dieselbe Taste gleich eine Antwort aus
        if (!erster) tasten[0]?.focus({ preventScroll: true });
      };
      zeige(schritte[0]?.schritt ?? '', !uebung);
    };
    w.wurzel.addEventListener('keydown', (e) => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= tasten.length && !e.repeat && !tasten[n - 1].disabled) { e.preventDefault(); tasten[n - 1].click(); }
    });
    baue(schonGeloest ? 'geloest' : 'neu');
    ruhe = vorleser(w, a, () => lies());
  });
}
