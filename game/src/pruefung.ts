// Codes prüfen: liest Abschlusscodes und zeigt sie als Tabelle.
// Eigene Quests erkennt die Seite am Kürzel q-…; Titel und Aufgaben kommen aus der Werkstatt in diesem Browser.

import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './stil.css';
import './seite.css';
import Papa from 'papaparse';
import { leseCode } from './code';
import { ladeEinstellungen, ladeAufgaben, type Aufgabe } from './aufgaben/daten';
import { istQuestPaket, questPaket } from './aufgaben/quest';
import { spielbar } from './aufgaben/sheet';
import { alle } from './aufgaben/speicher';
import { beiSprachwechsel, l, setzeSprache, sprache, t } from './i18n';
import { el, knopf } from './ui/dom';
import { speichereDatei } from './ui/datei';

const T = (de: string, en: string) => l({ de, en });
let aufgaben: Aufgabe[] = [];
const quests = new Map<string, { titel: string; aufgaben: Aufgabe[] }>();
const bereit = Promise.all([
  ladeEinstellungen().then((e) => ladeAufgaben(e.aufgabenQuelle)).then((r) => { aufgaben = r.aufgaben; }).catch(() => { /* ohne Tabelle: nur Codes anzeigen */ }),
  // Eigene Fassung zuletzt, sie gilt vor einer nur geöffneten
  (async () => { for (const regal of ['gespielt', 'bibliothek'] as const) for (const q of await alle(regal)) quests.set(questPaket(q.id), { titel: q.titel || t().ohneTitel, aufgaben: spielbar(q.zeilen) }); })().catch(() => { /* ohne Speicher: Quests ohne Titel */ }),
]);

const $ = (id: string) => document.getElementById(id)!;
let export_: Record<string, string | number>[] = [];

function texte() {
  document.title = `${t().pruefseite} · Schmelz`;
  $('n-spiel').textContent = T('Zum Spiel', 'To the game'); $('n-werkstatt').textContent = t().werkstatt; $('titel').textContent = t().pruefseite;
  $('text').textContent = T('Füge die Abschlusscodes deiner Klasse ein, zum Beispiel aus Teams kopiert. Text rundherum stört nicht. Alles bleibt in diesem Browser, nichts wird gesendet.', 'Paste the completion codes of your class, for example copied from Teams. Other text around them does not matter. Everything stays in this browser, nothing is sent.');
  $('code-eingabe').setAttribute('aria-label', T('Abschlusscodes', 'Completion codes'));
  $('pruefen').textContent = T('Prüfen', 'Check'); $('speichern').textContent = T('Als Tabelle speichern', 'Save as a table');
  $('fuss').textContent = T('Die Prüfsumme erkennt Tippfehler und einfaches Herumbasteln. Ein Fälschungsschutz ist sie nicht, für Noten eignet sich der Code daher nicht.', 'The checksum detects typing errors and simple tampering. It does not protect against forgery, so the code is not suitable for grades.');
  $('tabelle').querySelector('thead tr')!.replaceChildren(...[T('Kürzel', 'Initials'), T('Quest oder Paket', 'Quest or pack'), T('Datum', 'Date'), T('Gelöst', 'Solved'), t().punkte, T('Prüfsumme', 'Checksum'), T('Aufgaben', 'Tasks')].map((x) => el('th', '', x)));
  document.querySelector('nav')!.querySelector('button')?.remove();
  document.querySelector('nav')!.append(knopf(t().sprache, 'nur-text', () => setzeSprache(sprache() === 'de' ? 'en' : 'de')));
}

async function pruefe() {
  await bereit;
  // Teams und Mails brechen lange Codes gern um: Zeilen, die nur aus Codezeichen bestehen, wieder anhängen
  const text = ($('code-eingabe') as HTMLTextAreaElement).value.replace(/(SCHMELZ-[0-9A-Z]{6}-)\s+/g, '$1').replace(/([A-Za-z0-9_-]{40,})[ \t]*\r?\n[ \t]*(?!SCHMELZ-)(?=[A-Za-z0-9_-]{20,}\s*(?:\n|\r|$))/g, '$1');
  const codes = [...new Set(text.match(/SCHMELZ-[0-9A-Z]{6}-[A-Za-z0-9_-]+/g) ?? [])];
  const body = $('tabelle').querySelector('tbody')!;
  body.replaceChildren();
  export_ = [];
  const fehl = new Map<string, number>(), stimmt = T('stimmt', 'valid'), nicht = T('stimmt nicht', 'not valid');
  let gueltig = 0, fremd = false;
  for (const c of codes) {
    const r = leseCode(c);
    // Ein gebastelter Code darf nicht die Tabelle der ganzen Klasse verhindern
    if (!r || typeof r.inhalt.paket !== 'string' || typeof r.inhalt.datum !== 'string' || typeof r.inhalt.kuerzel !== 'string' || !Array.isArray(r.inhalt.loesungen)
      || !r.inhalt.loesungen.every((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1]) && Number.isFinite(x[2]))) {
      const td = el('td', '', T(`Beginnt mit ${c.slice(0, 22)}…`, `Starts with ${c.slice(0, 22)}…`)); td.colSpan = 5;
      body.append(el('tr', '', td, el('td', 'nein', T('nicht lesbar', 'not readable')), el('td', '', T('Unvollständig kopiert?', 'Copied incompletely?'))));
      continue;
    }
    const { inhalt: i, echt } = r;
    i.kuerzel = i.kuerzel.slice(0, 40); i.datum = i.datum.slice(0, 10); i.paket = i.paket.slice(0, 80); i.loesungen = i.loesungen.slice(0, 500).map(([id, p, v]) => [id.slice(0, 40), p, v]);
    const quest = quests.get(i.paket);
    if (echt) gueltig++;
    if (istQuestPaket(i.paket) && !quest) fremd = true;
    const imPaket = quest?.aufgaben ?? aufgaben.filter((a) => a.pakete.includes(i.paket)), punkte = i.loesungen.reduce((s, x) => s + x[1], 0);
    const paket = quest?.titel ?? (istQuestPaket(i.paket) ? T(`Eigene Quest (${i.paket.slice(2)})`, `Own quest (${i.paket.slice(2)})`) : i.paket);
    const name = (id: string) => { const a = imPaket.find((x) => x.id === id); return a?.titel || (quest && a?.frage.split('\n')[0].slice(0, 70)) || id; };
    if (echt) for (const [id, , v] of i.loesungen) if (v > 1 && imPaket.some((x) => x.id === id)) fehl.set(name(id), (fehl.get(name(id)) ?? 0) + 1);
    body.append(el('tr', '',
      el('td', '', i.kuerzel || T('ohne', 'none')), el('td', '', paket), el('td', '', i.datum.split('-').reverse().join('.')),
      el('td', '', imPaket.length ? `${i.loesungen.length}/${imPaket.length}` : String(i.loesungen.length)), el('td', '', String(punkte)),
      el('td', echt ? 'ok' : 'nein', echt ? stimmt : nicht),
      el('td', '', el('details', '', el('summary', '', T(`${i.loesungen.filter((x) => x[2] === 1).length} im ersten Versuch`, `${i.loesungen.filter((x) => x[2] === 1).length} at the first try`)), el('ul', '', ...i.loesungen.map(([id, p, v]) => el('li', '', T(`${name(id)}: ${p} Punkte, ${v}. Versuch`, `${name(id)}: ${p} points, try ${v}`))))))));
    export_.push({ [T('Kürzel', 'Initials')]: i.kuerzel, [T('Quest oder Paket', 'Quest or pack')]: paket, [T('Datum', 'Date')]: i.datum, [T('Gelöst', 'Solved')]: i.loesungen.length, [T('Aufgaben', 'Tasks')]: imPaket.length || '', [t().punkte]: punkte, [T('Prüfsumme', 'Checksum')]: echt ? stimmt : nicht });
  }
  const z = (wert: string | number, name: string) => el('div', '', el('b', '', String(wert)), el('span', '', name));
  const schwer = [...fehl].sort((a, b) => b[1] - a[1])[0];
  $('uebersicht').replaceChildren(...(codes.length ? [
    z(codes.length, codes.length === 1 ? T('Code gefunden', 'code found') : T('Codes gefunden', 'codes found')), z(gueltig, T('mit gültiger Prüfsumme', 'with a valid checksum')),
    ...(schwer ? [z(schwer[0], T(`brauchte am öftesten mehrere Versuche (${schwer[1]}×)`, `most often needed several tries (${schwer[1]}×)`))] : []),
    ...(fremd ? [el('p', 'hinweis-klein', T('Titel und Aufgaben eigener Quests erscheinen nur in dem Browser, in dem die Quest gespeichert ist. Öffne sie zuerst in der Quest-Werkstatt, über den Link oder die Datei.', 'Titles and tasks of your own quests only appear in the browser where the quest is stored. Open it in the quest workshop first, using the link or the file.'))] : []),
  ] : [el('p', '', T('In diesem Text steckt kein Abschlusscode. Er beginnt mit SCHMELZ-.', 'There is no completion code in this text. It starts with SCHMELZ-.'))]));
  $('tabelle-wrap').hidden = !codes.length;
  $('speichern').hidden = !export_.length;
}

$('pruefen').onclick = () => void pruefe();
// Strichpunkt und BOM, damit Excel auf Deutsch die Spalten und Umlaute erkennt
$('speichern').onclick = () => speichereDatei('schmelz-codes.csv', '\uFEFF' + Papa.unparse(export_, { delimiter: ';', escapeFormulae: true }), 'text/csv');
texte();
beiSprachwechsel(() => { texte(); if (!$('tabelle-wrap').hidden) void pruefe(); });
