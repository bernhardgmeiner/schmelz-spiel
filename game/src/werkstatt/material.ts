// Schritt 1: Material hereinholen und Aufgaben ordnen.

import { BEISPIEL, KI_PROMPT, MUSTER } from '../aufgaben/beispiel';
import { ladeDialoge, ladeEinstellungen, ladeZeilen, TYPEN, type AufgabenTyp, type DialogSchritt, type Zeile } from '../aufgaben/daten';
import { liesMaterial, type Gelesen } from '../aufgaben/lesen';
import { QuestFehler } from '../aufgaben/packen';
import { maengel, teile, TYPNAMEN } from '../aufgaben/pruefen';
import { bereinigeZeile, googleAdresse, GRENZEN, neueKennung, type Quest } from '../aufgaben/quest';
import { ladeSheet } from '../aufgaben/sheet';
import { l, t } from '../i18n';
import { el, frage, knopf, meldung, oeffneFenster } from '../ui/dom';
import { bearbeite, leereZeile, vorschau } from './formular';

const T = (de: string, en: string) => l({ de, en });
export interface Umgebung { merke: () => void; neuZeichnen: () => void; titel: () => void }

type Weg = 'text' | 'ki' | 'tabelle' | 'einzeln';
let weg: Weg = 'text';
/** eingefügter Text, der noch nicht übernommen wurde */
let offen = '', offenFuer = '', zwei: 'paare' | 'fragen' | '' = '';

export const aufgabenZahl = (n: number) => (n === 1 ? T('1 Aufgabe', '1 task') : T(`${n} Aufgaben`, `${n} tasks`));
const nimm = (q: Quest, zeilen: Zeile[]): number => {
  const ids = new Set(q.zeilen.map((z) => z.id)), frei = GRENZEN.aufgaben - q.zeilen.length;
  const neue = zeilen.slice(0, Math.max(0, frei)).map((z) => bereinigeZeile(z, ids)).filter((z): z is Zeile => !!z);
  q.zeilen.push(...neue);
  if (neue.length < zeilen.length) meldung(T(`Höchstens ${GRENZEN.aufgaben} Aufgaben je Quest`, `At most ${GRENZEN.aufgaben} tasks per quest`), T('Der Rest wurde nicht übernommen. Mach daraus eine zweite Quest.', 'The rest was not added. Make a second quest from it.'));
  return neue.length;
};
/** Wer „Weiter“ drückt, ohne vorher zu übernehmen, verliert nichts. */
export function uebernimmOffenes(q: Quest) {
  if (!offen.trim() || offenFuer !== q.id || q.tabelle) return;
  const g = liesMaterial(offen, zwei);
  nimm(q, g.zeilen); q.titel ||= g.titel.slice(0, GRENZEN.titel);
  offen = ''; zwei = '';
}
const bilder = (q: Quest, ausser?: Zeile) => q.zeilen.reduce((s, z) => s + (z !== ausser && z.medien.startsWith('data:') ? z.medien.length : 0), 0);

export function schrittMaterial(q: Quest, u: Umgebung): HTMLElement {
  if (offenFuer !== q.id) { offen = ''; offenFuer = q.id; zwei = ''; weg = 'text'; }
  const box = el('div', 'schritt');
  const flaeche = el('section', 'kasten eingabe'), liste = el('section', 'aufgaben');
  const zeichneListe = () => { maleListe(liste, q, u, zeichneListe); };
  if (q.tabelle) box.append(sheetVerbunden(q, u), liste);
  else {
    const reiter = el('div', 'wege'); reiter.setAttribute('role', 'tablist'); reiter.setAttribute('aria-label', T('Wie kommt dein Material herein?', 'How do you want to add your material?'));
    const wege: [Weg, string][] = [['text', T('Einfügen', 'Paste')], ['ki', T('Mit KI umwandeln', 'Convert with AI')], ['tabelle', T('Datei oder Google Sheet', 'File or Google Sheet')], ['einzeln', T('Einzeln schreiben', 'Write one by one')]];
    const male = (fokus = false) => {
      reiter.replaceChildren(...wege.map(([w, name], i) => {
        const b = knopf(name, w === weg ? 'an' : '', () => { weg = w; male(true); });
        b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(w === weg)); b.tabIndex = w === weg ? 0 : -1;
        b.onkeydown = (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { weg = wege[(i + d + wege.length) % wege.length][0]; male(true); } };
        return b;
      }));
      if (fokus) reiter.querySelector<HTMLElement>('.an')?.focus();
      flaeche.replaceChildren(...(weg === 'text' ? wegText(q, u, zeichneListe) : weg === 'ki' ? wegKi(() => { weg = 'text'; male(); flaeche.querySelector('textarea')?.focus(); }) : weg === 'tabelle' ? wegTabelle(q, u, (s) => { offen = s; weg = 'text'; male(); }) : wegEinzeln(q, u, zeichneListe)));
    };
    male();
    flaeche.setAttribute('role', 'tabpanel');
    box.append(reiter, flaeche, liste);
  }
  zeichneListe();
  return box;
}

// ---------- Einfügen mit Vorschau ----------
function wegText(q: Quest, u: Umgebung, fertig: () => void): HTMLElement[] {
  const feld = el('textarea', 'material'), rechts = el('div', 'vorschau');
  feld.value = offen; feld.spellcheck = false;
  feld.placeholder = T('Füg hier dein Arbeitsblatt ein, aus Word, PDF, Teams oder Excel.\n\nWas ist die Hauptstadt von Italien?\n- Mailand\n- Rom *\n- Turin', 'Paste your worksheet here, from Word, PDF, Teams or Excel.\n\nWhat is the capital of Italy?\n- Milan\n- Rome *\n- Turin');
  feld.setAttribute('aria-label', T('Dein Material', 'Your material'));
  let uhr = 0;
  const lies = () => {
    offen = feld.value;
    feld.classList.toggle('kurz', !offen.trim() && q.zeilen.length > 0);
    if (!offen.trim()) {
      rechts.replaceChildren(el('h2', '', T('Vorschau', 'Preview')), el('p', 'hinweis-klein', T('Hier siehst du beim Tippen, welche Aufgaben das Spiel erkennt.', 'While you type, you see here which tasks the game recognises.')),
        knopf(T('Beispiel einsetzen', 'Insert an example'), 'klein', () => { feld.value = BEISPIEL(); zwei = ''; lies(); }));
      return;
    }
    const g = liesMaterial(offen, zwei);
    rechts.replaceChildren(...maleVorschau(g, feld, (w) => { zwei = w; lies(); }, () => {
      const vor = q.zeilen.length; uebernimmOffenes(q); feld.value = ''; lies(); u.titel(); u.merke(); fertig();
      const n = q.zeilen.length - vor; meldung(T(`${aufgabenZahl(n)} übernommen`, `${aufgabenZahl(n)} added`), T('Du findest sie unten in der Liste.', 'You find them in the list below.'));
    }));
  };
  feld.oninput = () => { offen = feld.value; clearTimeout(uhr); uhr = window.setTimeout(lies, 200); };
  lies();
  const hilfe = el('details', 'schreibweise', el('summary', '', T('So schreibst du Aufgaben auf', 'How to write tasks')),
    el('p', 'hinweis-klein', T('Zwischen zwei Aufgaben steht eine leere Zeile. Die richtige Antwort bekommt einen Stern.', 'Leave an empty line between two tasks. The correct answer gets an asterisk.')),
    el('dl', '', ...MUSTER().flatMap(([name, text]) => [el('dt', '', name), el('dd', '', el('pre', '', text))])));
  return [el('div', 'zweispaltig', el('div', '', feld, hilfe), rechts)];
}

function maleVorschau(g: Gelesen, feld: HTMLTextAreaElement, waehle: (w: 'paare' | 'fragen') => void, nehmen: () => void): HTMLElement[] {
  const n = g.zeilen.length, namen = TYPNAMEN(), aus: HTMLElement[] = [];
  aus.push(el('div', 'vorschau-kopf', el('h2', '', n ? T(`${aufgabenZahl(n)} erkannt`, `${aufgabenZahl(n)} recognised`) : T('Noch keine Aufgabe erkannt', 'No task recognised yet')),
    n ? knopf(T('Übernehmen', 'Add to quest'), 'haupt', nehmen) : el('span')));
  if (g.zweispaltig) {
    const paare = g.zeilen.some((z) => z.typ === 'zuordnen');
    const b = (name: string, an: boolean, w: 'paare' | 'fragen') => { const x = knopf(name, an ? 'klein an' : 'klein', () => waehle(w)); x.setAttribute('aria-pressed', String(an)); return x; };
    aus.push(el('div', 'reihe wahl-zwei', el('span', '', T('Was soll aus der Tabelle werden?', 'What should the table become?')), b(T('Zuordnen', 'Matching'), paare, 'paare'), b(T('Eintippen', 'Type the answer'), !paare, 'fragen')));
  }
  const springe = (nr: number) => {
    const z = feld.value.split('\n'), ab = z.slice(0, nr - 1).join('\n').length + (nr > 1 ? 1 : 0);
    feld.focus(); feld.setSelectionRange(ab, ab + (z[nr - 1]?.length ?? 0));
    feld.scrollTop = Math.max(0, (nr / z.length) * feld.scrollHeight - feld.clientHeight / 2);
  };
  if (g.hinweise.length) {
    aus.push(el('ul', 'hinweise', ...g.hinweise.slice(0, 30).map((h) => {
      const b = knopf(T(`Zeile ${h.zeile}`, `Line ${h.zeile}`), 'nur-text', () => springe(h.zeile));
      return el('li', h.ernst ? 'ernst' : '', b, el('span', '', h.text));
    })));
  }
  aus.push(el('ol', 'erkannt', ...g.zeilen.map((z) => el('li', maengel(z).length ? 'offen' : '', el('small', '', namen[z.typ as AufgabenTyp]), el('strong', '', ohneLuecke(z)), kurzLoesung(z)))));
  return aus;
}
/** Lückentexte mit eingesetzter Lösung, alles andere als Fragetext. */
const ohneLuecke = (z: Zeile) => (z.frage || z.titel).trim();
export function kurzLoesung(z: Zeile): HTMLElement {
  const a = teile(z.antworten), r = teile(z.richtig), p = el('div', 'loesung');
  if (z.typ === 'multiple_choice') a.forEach((x) => p.append(el('span', r.includes(x) ? 'ok' : '', x)));
  else if (z.typ === 'wahr_falsch') p.append(el('span', 'ok', r[0] === 'wahr' ? T('stimmt', 'true') : r[0] ? T('stimmt nicht', 'false') : '?'));
  else if (z.typ === 'zuordnen') a.forEach((x) => p.append(el('span', '', x)));
  else if (z.typ === 'reihenfolge') a.forEach((x, i) => p.append(el('span', '', `${i + 1}. ${x}`)));
  else if (z.typ === 'dialog') a.forEach((x) => p.append(el('span', x[0] === '*' ? 'ok' : '', x.replace(/^[*-]/, ''))));
  else if (z.typ === 'bild_klick') p.append(el('span', '', T('Stelle im Bild', 'Spot in the picture')));
  else r.forEach((x) => p.append(el('span', 'ok', x.replace(/\//g, ' / '))));
  return p;
}

// ---------- KI ----------
function wegKi(weiter: () => void): HTMLElement[] {
  const p = el('textarea', 'prompt'); p.value = KI_PROMPT(); p.readOnly = true; p.setAttribute('aria-label', T('Text für das KI-Werkzeug', 'Text for the AI tool'));
  const kopiere = knopf(T('Text kopieren', 'Copy text'), 'haupt', async () => {
    try { await navigator.clipboard.writeText(p.value); } catch { p.focus(); p.select(); document.execCommand('copy'); }
    kopiere.lastElementChild!.textContent = t().kopiert;
  });
  return [el('h2', '', T('Arbeitsblatt von einer KI umwandeln lassen', 'Let an AI convert your worksheet')),
    el('ol', 'anleitung', el('li', '', T('Kopier den Text unten in ein KI-Werkzeug deiner Wahl.', 'Copy the text below into an AI tool of your choice.')), el('li', '', T('Häng dein Arbeitsblatt an oder füg es darunter ein.', 'Attach your worksheet or paste it underneath.')), el('li', '', T('Kopier die Antwort und füg sie hier unter „Einfügen“ ein.', 'Copy the answer and paste it here under “Paste”.'))),
    p, el('div', 'reihe', kopiere, knopf(T('Antwort einfügen', 'Paste the answer'), '', weiter)),
    el('ul', 'achtung',
      el('li', '', T('Gib keine Namen, Noten oder andere Daten von Schüler:innen ein.', 'Do not enter names, grades or other data about students.')),
      el('li', '', T('Lies jede Aufgabe und jede Lösung nach. KI macht Fehler.', 'Check every task and every solution. AI makes mistakes.')),
      el('li', '', T('Nimm nur Material, das du verwenden darfst. Scans aus Schulbüchern gehören nicht in ein KI-Werkzeug und nicht in einen Link für alle.', 'Only use material you are allowed to use. Scans of textbooks do not belong in an AI tool or in a link for everyone.')))];
}

// ---------- Datei und Google Sheet ----------
function wegTabelle(q: Quest, u: Umgebung, text: (s: string) => void): HTMLElement[] {
  const wahl = el('input'); wahl.type = 'file'; wahl.accept = '.csv,.tsv,.txt,text/csv,text/plain'; wahl.hidden = true;
  wahl.onchange = async () => {
    const f = wahl.files?.[0]; wahl.value = ''; if (!f) return;
    if (f.size > GRENZEN.tabelle) { meldung(T('Diese Datei ist zu groß', 'This file is too large')); return; }
    const b = await f.arrayBuffer(); let s = new TextDecoder('utf-8').decode(b);
    if (s.includes('\ufffd')) s = new TextDecoder('windows-1252').decode(b); // Excel speichert CSV oft ohne UTF-8
    if (/^PK|^%PDF/.test(s)) { meldung(T('Diese Datei lässt sich nicht direkt lesen', 'This file cannot be read directly'), T('Öffne sie, markier alles, kopier es und füg es unter „Einfügen“ ein.', 'Open it, select everything, copy it and paste it under “Paste”.')); return; }
    text(s);
  };
  const adresse = el('input'); adresse.type = 'text'; adresse.placeholder = 'https://docs.google.com/spreadsheets/d/e/…'; adresse.setAttribute('aria-label', T('Adresse des Google Sheets', 'Address of the Google Sheet'));
  const status = el('p', 'hinweis-klein'); status.setAttribute('role', 'status');
  const lade = async (verbinden: boolean) => {
    const url = googleAdresse(adresse.value);
    if (!url) { status.textContent = T('Das ist nicht die Adresse zum Veröffentlichen. Sie beginnt mit https://docs.google.com/spreadsheets/d/e/', 'This is not the publishing address. It starts with https://docs.google.com/spreadsheets/d/e/'); return; }
    status.textContent = T('Die Tabelle wird geladen …', 'Loading the table …');
    try {
      const z = await ladeSheet(url);
      if (!z.length) { status.textContent = T('In der Tabelle wurde keine Aufgabe erkannt.', 'No task was recognised in the table.'); return; }
      if (verbinden) {
        const los = () => { q.tabelle = url; q.zeilen = z; u.merke(); u.neuZeichnen(); };
        if (q.zeilen.length) frage(T('Aufgaben ersetzen?', 'Replace tasks?'), T('Eine verbundene Quest hat nur die Aufgaben aus dem Sheet. Die Aufgaben in der Liste fallen weg.', 'A connected quest only has the tasks from the sheet. The tasks in the list are removed.'), T('Ersetzen', 'Replace'), los); else los();
      } else { const n = nimm(q, z); u.merke(); u.neuZeichnen(); meldung(T(`${aufgabenZahl(n)} übernommen`, `${aufgabenZahl(n)} added`)); }
    } catch (e) { status.textContent = e instanceof QuestFehler && e.art === 'gross' ? T('Diese Tabelle ist zu groß.', 'This table is too large.') : T('Die Tabelle ist nicht erreichbar. Ist sie veröffentlicht?', 'The table cannot be reached. Is it published?'); }
  };
  return [el('div', 'zweispaltig gleich',
    el('div', '', el('h2', '', T('Tabelle als Datei', 'Table as a file')),
      el('p', '', T('Speicher deine Tabelle in Excel als CSV und öffne sie hier. Kopieren und unter „Einfügen“ einsetzen geht auch.', 'Save your table as CSV in Excel and open it here. Copying it and pasting it under “Paste” also works.')),
      el('p', 'hinweis-klein', T('Spalten: Frage, richtige Antwort, falsche Antworten. Oder zwei Spalten: Begriff und Gegenstück.', 'Columns: question, correct answer, wrong answers. Or two columns: term and counterpart.')),
      wahl, knopf(T('CSV-Datei wählen', 'Choose CSV file'), 'haupt', () => wahl.click())),
    el('div', '', el('h2', '', 'Google Sheet'),
      el('ol', 'anleitung', el('li', '', T('Im Sheet: Datei, Freigeben, Im Web veröffentlichen', 'In the sheet: File, Share, Publish to web')), el('li', '', T('Das Tabellenblatt wählen, Format „Kommagetrennte Werte (.csv)“, veröffentlichen', 'Choose the sheet and “Comma-separated values (.csv)”, then publish')), el('li', '', T('Die Adresse hier einfügen', 'Paste the address here'))),
      adresse, el('div', 'reihe', knopf(T('Verbinden', 'Connect'), 'haupt', () => void lade(true)), knopf(T('Nur einmal übernehmen', 'Import once'), '', () => void lade(false))), status,
      el('p', 'hinweis-klein', T('Verbunden heißt: Änderungen im Sheet gelten beim nächsten Start des Spiels, der Link bleibt gleich. Dafür lädt das Spiel die Tabelle bei jedem Start von Google. Ein veröffentlichtes Sheet kann jede Person mit der Adresse lesen, auch die Lösungen.', 'Connected means: changes in the sheet apply the next time the game starts, the link stays the same. For this, the game loads the table from Google at every start. Anyone with the address can read a published sheet, including the solutions.'))))];
}
function sheetVerbunden(q: Quest, u: Umgebung): HTMLElement {
  const status = el('p', 'hinweis-klein'); status.setAttribute('role', 'status');
  return el('section', 'kasten', el('h2', '', T('Mit einem Google Sheet verbunden', 'Connected to a Google Sheet')),
    el('p', '', T('Die Aufgaben kommen bei jedem Start aus dem Sheet. Ändern kannst du sie dort.', 'The tasks come from the sheet at every start. You can change them there.')), el('p', 'adresse-zeile', q.tabelle),
    el('div', 'reihe', knopf(T('Neu laden', 'Reload'), 'haupt', async () => {
      try { const z = await ladeSheet(q.tabelle); if (z.length) q.zeilen = z; u.merke(); u.neuZeichnen(); meldung(T(`${aufgabenZahl(z.length)} geladen`, `${aufgabenZahl(z.length)} loaded`)); } catch { status.textContent = T('Die Tabelle ist gerade nicht erreichbar.', 'The table cannot be reached right now.'); }
    }), knopf(T('Verbindung lösen, Aufgaben behalten', 'Disconnect, keep the tasks'), '', () => { q.tabelle = ''; u.merke(); u.neuZeichnen(); })), status);
}

// ---------- Einzeln ----------
function wegEinzeln(q: Quest, u: Umgebung, fertig: () => void): HTMLElement[] {
  const namen = TYPNAMEN();
  return [el('h2', '', T('Welche Aufgabe soll es sein?', 'What kind of task do you want?')),
    el('div', 'typen', ...TYPEN.map((typ) => knopf(namen[typ], '', () => bearbeite(leereZeile(typ), true, GRENZEN.bilder - bilder(q), (z) => { if (nimm(q, [z])) { u.merke(); fertig(); } })))),
    el('h2', '', T('Oder aus dem Spiel nehmen', 'Or take some from the game')),
    el('p', '', T('Die Aufgaben, die im Spiel schon eingebaut sind, kannst du mit deinen mischen.', 'You can mix the tasks that are already built into the game with your own.')),
    knopf(T('Aufgaben des Spiels ansehen', 'Browse the built-in tasks'), '', () => void ausSpiel(q, u, fertig))];
}
/** Gespräch aus der Tabelle dialoge.csv als Text in der Aufgabe. null, wenn es verzweigt. */
function gespraechText(s: DialogSchritt[] | undefined): string | null {
  const aus: string[] = []; let id = s?.[0]?.schritt ?? '';
  for (let n = 0; id && n < 20; n++) {
    const x = s!.find((y) => y.schritt === id); if (!x) break;
    aus.push(`${x.sprecher}: ${x.text}`, ...x.optionen.map((o) => (o.richtig ? '*' : '-') + o.text));
    const w = new Set(x.optionen.filter((o) => o.richtig).map((o) => o.weiter));
    if (w.size > 1) return null;
    id = [...w][0] ?? '';
  }
  return aus.length ? aus.map((x) => x.replace(/\|/g, '∣')).join('|') : null;
}
async function ausSpiel(q: Quest, u: Umgebung, fertig: () => void) {
  let zeilen: Zeile[], dialoge: Map<string, DialogSchritt[]>;
  try { const e = await ladeEinstellungen(); [zeilen, dialoge] = await Promise.all([ladeZeilen(e.aufgabenQuelle), ladeDialoge(e.dialogQuelle)]); }
  catch { meldung(T('Laden hat nicht geklappt', 'Loading did not work'), T('Prüf die Internetverbindung.', 'Check your internet connection.')); return; }
  const brauchbar = zeilen.flatMap((z) => {
    if (!z.id || !TYPEN.includes(z.typ as AufgabenTyp)) return [];
    const k: Zeile = { ...z, ort: '', id: neueKennung() };
    if (k.typ === 'dialog') { const g = gespraechText(dialoge.get(z.frage)); if (!g) return []; k.antworten = g; k.frage = ''; }
    return maengel(k).length ? [] : [k];
  });
  const w = oeffneFenster({ titel: T('Aufgaben des Spiels', 'Built-in tasks'), klasse: 'weit' }), gewaehlt = new Set<Zeile>();
  const los = knopf('', 'haupt', () => { w.schliessen(); nimm(q, [...gewaehlt]); u.merke(); fertig(); });
  const stand = () => { los.disabled = !gewaehlt.size; los.lastElementChild!.textContent = T(`${aufgabenZahl(gewaehlt.size)} übernehmen`, `Add ${aufgabenZahl(gewaehlt.size)}`); };
  for (const fach of [...new Set(brauchbar.map((z) => z.fach))].sort()) {
    w.inhalt.append(el('details', 'fach', el('summary', '', `${fach} (${brauchbar.filter((z) => z.fach === fach).length})`), ...brauchbar.filter((z) => z.fach === fach).map((z) => {
      const h = el('input'); h.type = 'checkbox'; h.onchange = () => { if (h.checked) gewaehlt.add(z); else gewaehlt.delete(z); stand(); };
      return el('label', 'nimm', h, el('span', '', el('strong', '', z.titel || z.frage.slice(0, 60)), el('small', '', z.frage.slice(0, 140))));
    })));
  }
  stand(); w.fuss.append(knopf(T('Abbrechen', 'Cancel'), '', w.schliessen), los);
}

// ---------- Liste ----------
function maleListe(box: HTMLElement, q: Quest, u: Umgebung, neu: () => void) {
  const namen = TYPNAMEN(), n = q.zeilen.length, fest = !!q.tabelle;
  const geaendert = (fokus = -1) => { u.merke(); neu(); if (fokus >= 0) box.querySelectorAll<HTMLElement>('.aufgabe')[fokus]?.querySelector<HTMLElement>('button')?.focus(); };
  if (!n) { box.replaceChildren(el('h2', '', T('Deine Aufgaben', 'Your tasks')), el('p', 'leer', T('Noch leer. Füg oben dein Material ein.', 'Still empty. Add your material above.'))); return; }
  box.replaceChildren(el('div', 'vorschau-kopf', el('h2', '', T(`Deine Aufgaben (${n})`, `Your tasks (${n})`)),
    fest ? el('span') : knopf(T('Alle entfernen', 'Remove all'), 'klein warn', () => frage(T('Alle Aufgaben entfernen?', 'Remove all tasks?'), T('Die Liste ist danach leer. Titel und Begrüßung bleiben.', 'The list will be empty. Title and greeting stay.'), T('Entfernen', 'Remove'), () => { q.zeilen = []; geaendert(); }))),
    el('ol', 'aufgaben-karten', ...q.zeilen.map((z, i) => {
      const m = maengel(z), wort = `${T('Aufgabe', 'Task')} ${i + 1}`;
      const sym = (name: 'hoch' | 'runter' | 'zu', text: string, f: () => void, aus = false) => { const b = knopf('', 'klein nur-symbol', f, name); b.setAttribute('aria-label', `${wort}: ${text}`); b.title = text; b.disabled = aus; return b; };
      const tausche = (j: number) => { [q.zeilen[i], q.zeilen[j]] = [q.zeilen[j], q.zeilen[i]]; geaendert(j); };
      const bild = z.medien.startsWith('data:') ? el('img', 'bild-klein') : null; if (bild) { bild.src = z.medien; bild.alt = ''; }
      const zeig = knopf(T('Vorschau', 'Preview'), 'klein', () => vorschau(z)); zeig.disabled = m.length > 0;
      return el('li', m.length ? 'aufgabe offen' : 'aufgabe', el('div', 'aufgabe-text', el('small', '', `${i + 1} · ${namen[z.typ as AufgabenTyp]}${z.fach ? ` · ${z.fach}` : ''}`), el('strong', '', z.titel || z.frage || namen[z.typ as AufgabenTyp]), kurzLoesung(z), ...m.map((x) => el('p', 'offen', x))), bild,
        el('div', 'reihe', fest ? null : knopf(T('Ändern', 'Edit'), 'klein', () => bearbeite(z, false, GRENZEN.bilder - bilder(q, z), (x) => { q.zeilen[i] = x; geaendert(i); })), zeig,
          ...(fest ? [] : [sym('hoch', T('nach oben', 'move up'), () => tausche(i - 1), i === 0), sym('runter', T('nach unten', 'move down'), () => tausche(i + 1), i === n - 1), sym('zu', T('entfernen', 'remove'), () => { const [weg_] = q.zeilen.splice(i, 1); geaendert(Math.min(i, q.zeilen.length - 1)); rueckgaengig(box, q, weg_, i, geaendert); })])));
    })));
}
function rueckgaengig(box: HTMLElement, q: Quest, z: Zeile, i: number, geaendert: () => void) {
  const zeile = el('div', 'rueckgaengig', el('span', '', T('Aufgabe entfernt.', 'Task removed.')), knopf(T('Zurückholen', 'Undo'), 'klein', () => { q.zeilen.splice(i, 0, z); geaendert(); }));
  zeile.setAttribute('role', 'status'); box.querySelector('.vorschau-kopf, h2')?.after(zeile);
}
