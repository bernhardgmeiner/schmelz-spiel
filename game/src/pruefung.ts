import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './stil.css';
import './seite.css';
import Papa from 'papaparse';
import { leseCode } from './code';
import { ladeEinstellungen, ladeAufgaben, type Aufgabe } from './aufgaben/daten';
import { el } from './ui/dom';
import { speichereDatei } from './ui/datei';

let aufgaben: Aufgabe[] = [];
const bereit = ladeEinstellungen()
  .then((e) => ladeAufgaben(e.aufgabenQuelle))
  .then((r) => { aufgaben = r.aufgaben; })
  .catch(() => { /* ohne Tabelle: nur Codes anzeigen */ });

const $ = (id: string) => document.getElementById(id)!;
let export_: Record<string, string | number>[] = [];

async function pruefe() {
  await bereit;
  // Teams und Mails brechen lange Codes gern um: Zeilen, die nur aus Codezeichen bestehen, wieder anhängen
  const text = ($('code-eingabe') as HTMLTextAreaElement).value.replace(/(SCHMELZ-[0-9A-Z]{6}-)\s+/g, '$1').replace(/([A-Za-z0-9_-]{40,})[ \t]*\r?\n[ \t]*(?!SCHMELZ-)(?=[A-Za-z0-9_-]{20,}\s*(?:\n|\r|$))/g, '$1');
  const codes = [...new Set(text.match(/SCHMELZ-[0-9A-Z]{6}-[A-Za-z0-9_-]+/g) ?? [])];
  const body = $('tabelle').querySelector('tbody')!;
  body.replaceChildren();
  export_ = [];
  const fehl = new Map<string, number>();
  let gueltig = 0;
  for (const c of codes) {
    const r = leseCode(c);
    if (!r) {
      const td = el('td', '', `Beginnt mit ${c.slice(0, 22)}…`); td.colSpan = 5;
      body.append(el('tr', '', td, el('td', 'nein', 'nicht lesbar'), el('td', '', 'Unvollständig kopiert?')));
      continue;
    }
    const { inhalt: i, echt } = r;
    if (echt) gueltig++;
    const imPaket = aufgaben.filter((a) => a.pakete.includes(i.paket)).length, punkte = i.loesungen.reduce((s, x) => s + x[1], 0);
    const name = (id: string) => aufgaben.find((a) => a.id === id)?.titel || id;
    if (echt) for (const [id, , v] of i.loesungen) if (v > 1) fehl.set(id, (fehl.get(id) ?? 0) + 1);
    body.append(el('tr', '',
      el('td', '', i.kuerzel || 'ohne'), el('td', '', i.paket), el('td', '', i.datum.split('-').reverse().join('.')),
      el('td', '', imPaket ? `${i.loesungen.length}/${imPaket}` : String(i.loesungen.length)), el('td', '', String(punkte)),
      el('td', echt ? 'ok' : 'nein', echt ? 'stimmt' : 'stimmt nicht'),
      el('td', '', el('details', '', el('summary', '', `${i.loesungen.filter((x) => x[2] === 1).length} im ersten Versuch`), el('ul', '', ...i.loesungen.map(([id, p, v]) => el('li', '', `${name(id)}: ${p} Punkte, ${v}. Versuch`)))))));
    export_.push({ Kürzel: i.kuerzel, Paket: i.paket, Datum: i.datum, Gelöst: i.loesungen.length, Aufgaben: imPaket || '', Punkte: punkte, Prüfsumme: echt ? 'stimmt' : 'stimmt nicht' });
  }
  const z = (wert: string | number, name: string) => el('div', '', el('b', '', String(wert)), el('span', '', name));
  const schwer = [...fehl].sort((a, b) => b[1] - a[1])[0];
  $('uebersicht').replaceChildren(...(codes.length ? [
    z(codes.length, codes.length === 1 ? 'Code gefunden' : 'Codes gefunden'), z(gueltig, 'mit gültiger Prüfsumme'),
    ...(schwer ? [z(aufgaben.find((a) => a.id === schwer[0])?.titel || schwer[0], `brauchte am öftesten mehrere Versuche (${schwer[1]}-mal)`)] : []),
  ] : [el('p', '', 'In diesem Text steckt kein Abschlusscode. Er beginnt mit SCHMELZ-.')]));
  $('tabelle-wrap').hidden = !codes.length;
  $('speichern').hidden = !export_.length;
}

$('pruefen').onclick = () => void pruefe();
// Strichpunkt und BOM, damit Excel auf Deutsch die Spalten und Umlaute erkennt
$('speichern').onclick = () => speichereDatei('schmelz-codes.csv', '﻿' + Papa.unparse(export_, { delimiter: ';', escapeFormulae: true }), 'text/csv');
