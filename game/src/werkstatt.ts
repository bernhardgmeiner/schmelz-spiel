// Aufgaben-Werkstatt: Lehrkräfte schreiben Aufgaben im Formular statt in der Rohtabelle.
// Gearbeitet wird direkt auf den Zeilen der Tabelle, damit Import und Export nichts verlieren.

import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './stil.css';
import './seite.css';
import Papa from 'papaparse';
import { zeigeAufgabe } from './aufgaben/ansicht';
import { ENTWURF, ladeDialoge, ladeEinstellungen, ladeEntwurf, ladeZeilen, leseAufgaben, leseCsv, medienUrl, SPALTEN, type AufgabenTyp, type DialogSchritt, type Zeile } from './aufgaben/daten';
import { BEREICHE, PLAETZE } from './spiel/orte';
import { speichereDatei } from './ui/datei';
import { el, frage, knopf, meldung } from './ui/dom';

const TYPEN: Record<AufgabenTyp, string> = {
  multiple_choice: 'Auswahl (eine oder mehrere richtig)', wahr_falsch: 'Wahr oder falsch', lueckentext: 'Lückentext', zuordnen: 'Zuordnen',
  reihenfolge: 'Reihenfolge', zahl: 'Zahl', bild_klick: 'Stelle im Bild anklicken', dialog: 'Gespräch',
};
const HILFE: Record<AufgabenTyp, string> = {
  multiple_choice: 'Hak die richtigen Antworten an. Das Spiel mischt die Reihenfolge.',
  wahr_falsch: 'Schreib eine Aussage in das Aufgabenfeld.',
  lueckentext: 'Setz im Aufgabentext drei Unterstriche ___ für jede Lücke.',
  zuordnen: 'Links steht der Begriff, rechts das Gegenstück. Das Spiel mischt die rechte Seite.',
  reihenfolge: 'Schreib die Einträge in der richtigen Reihenfolge auf. Das Spiel mischt sie.',
  zahl: 'Komma und Punkt gelten beide als Dezimalzeichen.',
  bild_klick: 'Trag oben ein Bild ein und klick dann auf die richtige Stelle.',
  dialog: 'Gespräche stehen in der Tabelle dialoge.csv. Hier wählst du aus, welches gespielt wird.',
};

const $ = (id: string) => document.getElementById(id)!;
let zeilen: Zeile[] = ladeEntwurf(), aktiv = zeilen.length ? 0 : -1;
let dialoge = new Map<string, DialogSchritt[]>();
const teile = (s = '') => (s ? s.split('|').map((x) => x.trim()) : []);
/** Trennzeichen der Tabelle dürfen nicht im Text stehen */
const sauber = (s: string) => s.replace(/\|/g, '/');

function speichere() {
  try { localStorage.setItem(ENTWURF, JSON.stringify(zeilen)); }
  catch { meldung('Entwurf nicht gespeichert', 'Der Speicher dieses Browsers ist voll oder gesperrt. Lade die Tabelle herunter.'); }
}

/** Was fehlt, damit die Aufgabe im Spiel funktioniert? */
function maengel(z: Zeile): string[] {
  const m: string[] = [], a = teile(z.antworten).filter(Boolean), r = teile(z.richtig).filter(Boolean), luecken = (z.frage ?? '').split(/_{3,}/).length - 1;
  if (!z.id?.trim()) m.push('Die Kennung fehlt.');
  else if (zeilen.filter((x) => x.id?.trim() === z.id.trim()).length > 1) m.push('Die Kennung kommt doppelt vor.');
  if (!z.paket?.trim()) m.push('Der Paketname fehlt. Ohne Paket erscheint die Aufgabe nirgends.');
  if (!z.fach?.trim()) m.push('Das Fach fehlt.');
  if (!(z.typ in TYPEN)) m.push('Die Aufgabenart ist unbekannt.');
  if (!z.frage?.trim()) m.push(z.typ === 'dialog' ? 'Wähl ein Gespräch aus.' : 'Der Aufgabentext fehlt.');
  if (z.ort && !(z.ort.toLowerCase() in PLAETZE)) m.push('Diesen Platz gibt es im Spiel nicht.');
  switch (z.typ) {
    case 'multiple_choice':
      if (a.length < 2) m.push('Es braucht mindestens zwei Antworten.');
      if (!r.length) m.push('Hak mindestens eine richtige Antwort an.');
      if (new Set(a).size < a.length) m.push('Zwei Antworten sind gleich.');
      if (r.some((x) => !a.includes(x))) m.push('Eine richtige Antwort steht nicht in der Liste.');
      break;
    case 'wahr_falsch': if (!['wahr', 'falsch'].includes(r[0]?.toLowerCase())) m.push('Leg fest, ob die Aussage stimmt.'); break;
    case 'lueckentext':
      if (!luecken) m.push('Im Text fehlt eine Lücke (drei Unterstriche ___).');
      else if (r.length !== luecken) m.push(`Es gibt ${luecken} Lücken, aber ${r.length} Lösungen.`);
      if (a.length && r.some((x) => !x.split('/').some((y) => a.includes(y.trim())))) m.push('Eine Lösung fehlt in der Auswahlliste.');
      break;
    case 'zuordnen': if (a.length < 2 || a.some((x) => !/\S\s*=\s*\S/.test(x))) m.push('Es braucht mindestens zwei vollständige Paare.'); break;
    case 'reihenfolge': if (a.length < 3) m.push('Es braucht mindestens drei Einträge.'); break;
    case 'zahl': if (!/^\s*-?\d+([.,]\d+)?\s*((±|\+-)\s*\d+([.,]\d+)?)?\s*$/.test(r[0] ?? '')) m.push('Die richtige Zahl fehlt.'); break;
    case 'bild_klick':
      if (!z.medien) m.push('Das Bild fehlt.');
      if ((r[0] ?? '').split(',').filter((x) => x.trim() !== '' && Number.isFinite(+x)).length !== 3) m.push('Klick die richtige Stelle im Bild an.');
      break;
    case 'dialog': if (z.frage && !dialoge.has(z.frage)) m.push(`Das Gespräch „${z.frage}“ gibt es nicht.`); break;
  }
  return m;
}

// ---------- Liste ----------
function zeigeListe() {
  $('listen-titel').textContent = zeilen.length ? `Aufgaben (${zeilen.length})` : 'Aufgaben';
  $('liste').replaceChildren(...(zeilen.length ? zeilen.map((z, i) => {
    const n = maengel(z).length;
    const b = el('button', i === aktiv ? 'an' : '', el('strong', '', z.titel || z.frage?.slice(0, 44) || 'Ohne Titel'), el('small', '', n ? `${n} ${n === 1 ? 'Punkt' : 'Punkte'} offen` : `${z.fach} · ${z.paket}`));
    b.type = 'button'; b.onclick = () => { aktiv = i; zeigeAlles(); };
    if (i === aktiv) b.setAttribute('aria-current', 'true');
    return el('li', n ? 'fehler' : '', b);
  }) : [el('li', 'hinweis-klein', 'Noch keine Aufgaben. Leg eine neue an oder lade die Aufgaben des Spiels als Vorlage.')]));
}

function neueKennung(fach: string) {
  const f = (fach || 'aufgabe').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 3) || 'auf';
  let n = 1;
  while (zeilen.some((z) => z.id === `${f}-neu-${String(n).padStart(2, '0')}`)) n++;
  return `${f}-neu-${String(n).padStart(2, '0')}`;
}
function neu(vorlage?: Zeile) {
  const alt = zeilen[aktiv];
  const z: Zeile = vorlage ? { ...vorlage } : { ...Object.fromEntries(SPALTEN.map((s) => [s, ''])), paket: alt?.paket ?? '', fach: alt?.fach ?? '', sprache: alt?.sprache ?? 'de', typ: 'multiple_choice', punkte: '10' };
  z.id = neueKennung(z.fach);
  zeilen.push(z); aktiv = zeilen.length - 1;
  speichere(); zeigeAlles();
}

// ---------- Formular ----------
let pruefKasten: HTMLElement;
function geaendert() { speichere(); zeigeListe(); zeigeMaengel(); }
function zeigeMaengel() {
  const z = zeilen[aktiv], m = z ? maengel(z) : [];
  pruefKasten.replaceChildren(m.length ? el('ul', 'maengel', ...m.map((x) => el('li', '', x))) : el('p', 'passt', 'Die Aufgabe ist vollständig.'));
  document.querySelectorAll<HTMLButtonElement>('.nur-fertig').forEach((b) => { b.disabled = m.length > 0; });
}

function feld(name: string, spalte: string, klasse = '', o: { hilfe?: string; lang?: boolean; liste?: string[]; platzhalter?: string } = {}) {
  const z = zeilen[aktiv], i = o.lang ? el('textarea') : el('input');
  i.value = z[spalte] ?? '';
  if (o.lang) (i as HTMLTextAreaElement).rows = 3;
  if (o.platzhalter) i.placeholder = o.platzhalter;
  const kinder: HTMLElement[] = [el('span', '', name), i];
  if (o.liste) {
    const d = el('datalist'); d.id = `liste-${spalte}`;
    d.append(...[...new Set(o.liste)].filter(Boolean).map((x) => { const p = el('option'); p.value = x; return p; }));
    i.setAttribute('list', d.id); kinder.push(d);
  }
  if (o.hilfe) kinder.push(el('small', 'hinweis-klein', o.hilfe));
  i.oninput = () => { z[spalte] = i.value; if (spalte === 'frage' && z.typ === 'lueckentext') zeigeAntworten(); if (spalte === 'medien' && z.typ === 'bild_klick') zeigeAntworten(); geaendert(); };
  return el('label', klasse, ...kinder);
}
function auswahl(name: string, wert: string, werte: [string, string][], f: (v: string) => void, klasse = '') {
  const s = el('select');
  s.append(...werte.map(([v, n]) => { const o = el('option', '', n); o.value = v; return o; }));
  s.value = wert; s.onchange = () => f(s.value);
  return el('label', klasse, el('span', '', name), s);
}

/** Wiederholbare Zeilen mit „Dazu“ und „Weg“ */
function zeilenfeld<T>(werte: T[], leer: T, klasse: string, bau: (w: T, setze: (n: T) => void, nr: number) => HTMLElement[], sichern: (w: T[]) => void, dazu: string) {
  const box = el('div', 'eintraege'), rahmen = el('div', '', box);
  const zeichne = (fokus = -1) => {
    box.replaceChildren(...werte.map((w, i) => el('div', `eintrag-zeile ${klasse}`, ...bau(w, (n) => { werte[i] = n; sichern(werte); }, i),
      (() => { const b = knopf('Weg', 'klein', () => { werte.splice(i, 1); sichern(werte); zeichne(); }); b.setAttribute('aria-label', `Eintrag ${i + 1} entfernen`); return b; })())));
    if (fokus >= 0) box.children[fokus]?.querySelector<HTMLElement>('input:not([type="checkbox"])')?.focus();
  };
  zeichne();
  rahmen.append(knopf(dazu, 'klein', () => { werte.push(structuredClone(leer)); zeichne(werte.length - 1); }));
  return rahmen;
}
const textfeld = (wert: string, name: string, f: (v: string) => void) => { const i = el('input'); i.value = wert; i.setAttribute('aria-label', name); i.oninput = () => f(sauber(i.value)); return i; };

let antwortBox: HTMLElement;
function zeigeAntworten() {
  const z = zeilen[aktiv], a = teile(z.antworten), r = teile(z.richtig);
  const kopf = [el('div', 'name', 'Antworten'), el('p', 'hinweis-klein', HILFE[z.typ as AufgabenTyp] ?? '')];
  const setze = (antworten: string, richtig: string) => { z.antworten = antworten; z.richtig = richtig; geaendert(); };
  let inhalt: HTMLElement[] = [];
  switch (z.typ) {
    case 'multiple_choice': {
      const w = (a.length ? a : ['', '', '']).map((text) => ({ text, ok: !!text && r.includes(text) }));
      inhalt = [zeilenfeld(w, { text: '', ok: false }, 'haken', (x, s, i) => {
        const h = el('input'); h.type = 'checkbox'; h.checked = x.ok; h.setAttribute('aria-label', `Antwort ${i + 1} ist richtig`);
        h.onchange = () => { x.ok = h.checked; s(x); };
        return [h, textfeld(x.text, `Antwort ${i + 1}`, (v) => { x.text = v; s(x); })];
      }, (l) => { const v = l.filter((x) => x.text.trim()); setze(v.map((x) => x.text).join('|'), v.filter((x) => x.ok).map((x) => x.text).join('|')); }, 'Antwort dazu')];
      break;
    }
    case 'wahr_falsch': inhalt = [auswahl('Die Aussage', r[0]?.toLowerCase() ?? '', [['', 'bitte wählen'], ['wahr', 'stimmt'], ['falsch', 'stimmt nicht']], (v) => setze('', v))]; break;
    case 'lueckentext': {
      const n = (z.frage ?? '').split(/_{3,}/).length - 1, l = Array.from({ length: n }, (_, i) => r[i] ?? '');
      inhalt = [
        ...l.map((x, i) => el('label', '', el('span', '', `Lücke ${i + 1}`), textfeld(x, `Lösung für Lücke ${i + 1}`, (v) => { l[i] = v; setze(z.antworten, l.join('|')); }))),
        el('p', 'hinweis-klein', 'Mehrere gültige Lösungen trennst du mit einem Schrägstrich: colour/color'),
        el('label', '', el('span', '', 'Auswahlliste (freiwillig)'), (() => { const i = textfeld(a.join('; '), 'Auswahlliste', (v) => setze(v.split(';').map((x) => x.trim()).filter(Boolean).join('|'), l.join('|'))); i.placeholder = 'goes; go; going'; return i; })()),
        el('p', 'hinweis-klein', 'Mit Liste wählt man aus, ohne Liste tippt man. Einträge mit Strichpunkt trennen, die Lösungen gehören dazu.'),
      ];
      break;
    }
    case 'zuordnen': {
      const w = (a.length ? a : ['', '', '']).map((x) => { const i = x.indexOf('='); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });
      inhalt = [zeilenfeld(w, ['', ''], 'paarung', (x, s, i) => [textfeld(x[0], `Begriff ${i + 1}`, (v) => { x[0] = v.replace(/=/g, ':'); s(x); }), textfeld(x[1], `Gegenstück ${i + 1}`, (v) => { x[1] = v; s(x); })],
        (l) => setze(l.filter((x) => x[0].trim() || x[1].trim()).map((x) => `${x[0]} = ${x[1]}`).join('|'), ''), 'Paar dazu')];
      break;
    }
    case 'reihenfolge': inhalt = [zeilenfeld(a.length ? a : ['', '', ''], '', '', (x, s, i) => [textfeld(x, `Eintrag ${i + 1}`, s)], (l) => setze(l.filter((x) => x.trim()).join('|'), ''), 'Eintrag dazu')]; break;
    case 'zahl': {
      const [w = '', t = ''] = (r[0] ?? '').replace('+-', '±').split('±').map((x) => x.trim()), v = [w, t], s = () => setze('', v[0].trim() + (v[1].trim() ? `±${v[1].trim()}` : ''));
      inhalt = [el('div', 'eintrag-zeile paarung', el('label', '', el('span', '', 'Richtige Zahl'), textfeld(w, 'Richtige Zahl', (x) => { v[0] = x; s(); })), el('label', '', el('span', '', 'Erlaubte Abweichung'), textfeld(t, 'Erlaubte Abweichung', (x) => { v[1] = x; s(); })))];
      break;
    }
    case 'bild_klick': {
      if (!z.medien) break;
      const p = (r[0] ?? '').split(',').map(Number), k = p.length === 3 && p.every(Number.isFinite) ? p : [NaN, NaN, 8];
      const bild = el('img'), punkt = el('i'), rahmen = el('div', 'klickbild', bild, punkt);
      bild.src = medienUrl(z.medien); bild.alt = 'Bild der Aufgabe';
      bild.onerror = () => rahmen.replaceChildren(el('p', 'hinweis-klein', 'Dieses Bild wurde nicht gefunden. Es muss im Ordner medien des Spiels liegen oder eine https-Adresse haben.'));
      const male = () => { punkt.hidden = Number.isNaN(k[0]); Object.assign(punkt.style, { left: `${k[0]}%`, top: `${k[1]}%`, width: `${k[2] * 2}%`, aspectRatio: '1' }); };
      const sichern = () => { male(); if (!Number.isNaN(k[0])) setze('', k.map((x) => +x.toFixed(1)).join(',')); };
      rahmen.onclick = (e) => { const b = bild.getBoundingClientRect(); if (!b.width) return; k[0] = ((e.clientX - b.left) / b.width) * 100; k[1] = ((e.clientY - b.top) / b.height) * 100; sichern(); };
      const g = el('input'); g.type = 'range'; g.min = '2'; g.max = '25'; g.value = String(k[2]); g.oninput = () => { k[2] = +g.value; sichern(); };
      male();
      inhalt = [rahmen, el('label', '', el('span', '', 'Größe des Zielbereichs'), g)];
      break;
    }
    case 'dialog': inhalt = [auswahl('Gespräch', z.frage, [['', 'bitte wählen'], ...[...dialoge.keys()].map((d) => [d, `${d} (${dialoge.get(d)![0]?.sprecher ?? ''})`] as [string, string])], (v) => { z.frage = v; geaendert(); })]; break;
  }
  antwortBox.replaceChildren(...kopf, ...inhalt);
}

const PLATZNAMEN: [string, string][] = Object.keys(PLAETZE).map((p) => {
  const [b, nr] = p.split('-'), name = b === 'aula' ? 'Atrium' : BEREICHE.find((x) => x.id === b)?.name.de ?? b;
  return [p, `${name} ${nr}`];
});

function zeigeEditor() {
  const z = zeilen[aktiv], box = $('editor');
  pruefKasten = el('div'); antwortBox = el('div', 'breit');
  if (!z) { box.replaceChildren(el('h2', '', 'So geht es'), el('p', '', 'Leg links eine neue Aufgabe an. Such dir eine Aufgabenart aus, schreib den Text und die Antworten, und schau dir die Vorschau an.'), el('p', '', 'Verwende nur eigene oder frei lizenzierte Texte, Bilder und Töne. Das Spiel ist öffentlich, Scans aus Schulbüchern gehören nicht hinein.')); return; }
  const f = el('div', 'formular',
    feld('Titel', 'titel', 'halb', { platzhalter: 'Steht über der Aufgabe' }),
    auswahl('Aufgabenart', z.typ, Object.entries(TYPEN), (v) => { z.typ = v; z.antworten = z.richtig = ''; if (v === 'dialog') z.frage = ''; geaendert(); zeigeEditor(); }, 'halb'),
    z.typ === 'dialog' ? null : feld('Aufgabentext', 'frage', 'breit', { lang: true }),
    feld('Bild, Ton oder Video (freiwillig)', 'medien', 'breit', { hilfe: 'Dateiname aus dem Ordner medien, eine https-Adresse oder Töne wie klang:C4,E4,G4' }),
    antwortBox,
    feld('Tipp nach einem Fehler', 'hinweis', 'halb', { lang: true }),
    feld('Gut zu wissen, nach dem Lösen', 'wissen', 'halb', { lang: true }),
    feld('Fach', 'fach', '', { liste: zeilen.map((x) => x.fach) }),
    feld('Paket', 'paket', '', { liste: zeilen.map((x) => x.paket), platzhalter: '6b-englisch-unit3' }),
    auswahl('Platz', z.ort?.toLowerCase() ?? '', [['', 'automatisch'], ...PLATZNAMEN], (v) => { z.ort = v; geaendert(); }),
    feld('Punkte', 'punkte'),
    auswahl('Sprache der Aufgabe', z.sprache ?? '', [['', 'keine Angabe'], ['de', 'Deutsch'], ['en', 'Englisch'], ['fr', 'Französisch'], ['es', 'Spanisch'], ['it', 'Italienisch'], ['la', 'Latein']], (v) => { z.sprache = v; geaendert(); }),
    feld('Person statt Pult (erfunden)', 'figur'),
    feld('Quelle und Lizenz', 'quelle', 'halb'),
    feld('Kennung', 'id', 'halb', { hilfe: 'Muss eindeutig sein und steht im Abschlusscode.' }));
  const vorschau = knopf('Vorschau', 'haupt nur-fertig', () => { const { aufgaben } = leseAufgaben([z]); if (aufgaben[0]) void zeigeAufgabe(aufgaben[0], dialoge, false); });
  box.replaceChildren(el('h2', '', 'Aufgabe bearbeiten'), f, pruefKasten, el('div', 'reihe', vorschau, knopf('Kopie anlegen', '', () => neu(z)),
    knopf('Löschen', 'warn', () => frage('Aufgabe löschen?', `„${z.titel || z.id}“ wird aus deinem Entwurf entfernt.`, 'Löschen', () => { zeilen.splice(zeilen.indexOf(z), 1); aktiv = Math.min(aktiv, zeilen.length - 1); speichere(); zeigeAlles(); }))));
  zeigeAntworten(); zeigeMaengel();
}

// ---------- Tabelle laden und speichern ----------
function nimmAuf(neue: Zeile[], woher: string) {
  const gut = neue.filter((z) => z.id?.trim() && z.typ), da = new Set(zeilen.map((z) => z.id));
  const frisch = gut.filter((z) => !da.has(z.id)).map((z) => ({ ...z, typ: z.typ.trim().toLowerCase() }));
  if (!gut.length) { meldung('Keine Aufgaben gefunden', 'Die Tabelle braucht die Spalten id und typ.'); return; }
  zeilen.push(...frisch); if (aktiv < 0) aktiv = 0;
  speichere(); zeigeAlles();
  const doppelt = gut.length - frisch.length;
  meldung(`${frisch.length} Aufgaben ${woher}`, doppelt ? `${doppelt} waren schon da und bleiben unverändert.` : '');
}

const datei = el('input'); datei.type = 'file'; datei.accept = '.csv,text/csv';
datei.onchange = async () => { const f = datei.files?.[0]; if (f) nimmAuf(leseCsv(await f.text()), 'geladen'); datei.value = ''; };

$('leiste').append(
  knopf('Im Spiel ausprobieren', 'haupt', () => {
    const n = zeilen.filter((z) => !maengel(z).length).length;
    if (!n) { meldung('Noch nichts zum Spielen', 'Mach zuerst eine Aufgabe fertig.'); return; }
    window.open('./index.html?paket=probe', '_blank', 'noopener');
  }),
  knopf('Tabelle herunterladen', '', () => {
    if (!zeilen.length) { meldung('Der Entwurf ist leer'); return; }
    const spalten = [...SPALTEN, ...new Set(zeilen.flatMap((z) => Object.keys(z)).filter((s) => !SPALTEN.includes(s)))];
    speichereDatei('aufgaben.csv', '﻿' + Papa.unparse(zeilen, { columns: spalten }), 'text/csv');
    const offen = zeilen.filter((z) => maengel(z).length).length;
    meldung('aufgaben.csv gespeichert', offen ? `${offen} Aufgaben sind noch nicht vollständig.` : '');
  }),
  knopf('Tabelle öffnen', '', () => datei.click()),
  knopf('Aufgaben des Spiels laden', '', async () => {
    try { nimmAuf(await ladeZeilen((await ladeEinstellungen()).aufgabenQuelle), 'aus dem Spiel geladen'); }
    catch { meldung('Laden hat nicht geklappt', 'Prüf die Internetverbindung.'); }
  }),
);
$('listen-knoepfe').append(knopf('Neue Aufgabe', 'haupt', () => neu()), knopf('Alle entfernen', 'warn klein', () => {
  if (zeilen.length) frage('Entwurf leeren?', 'Alle Aufgaben verschwinden aus diesem Browser. Lade die Tabelle vorher herunter, wenn du sie noch brauchst.', 'Leeren', () => { zeilen = []; aktiv = -1; speichere(); zeigeAlles(); });
}));

function zeigeAlles() { zeigeListe(); zeigeEditor(); }
zeigeAlles();
ladeEinstellungen().then((e) => ladeDialoge(e.dialogQuelle)).then((d) => { dialoge = d; zeigeListe(); if (zeilen[aktiv]) zeigeEditor(); }).catch(() => { /* Gespräche sind dann nicht wählbar */ });
