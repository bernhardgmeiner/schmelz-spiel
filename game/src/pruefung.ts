// Codes prüfen: liest Abschlusscodes und zeigt sie als Tabelle.
// Eigene Quests erkennt die Seite am Kürzel q-…; Titel und Aufgaben kommen aus der Werkstatt in diesem Browser.

import { NAME } from './name';
import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './stil.css';
import './seite.css';
import Papa from 'papaparse';
import { erzeugeCode, findeCodes, leseCode } from './code';
import { ladeEinstellungen, ladeAufgaben, type Aufgabe } from './aufgaben/daten';
import { istQuestPaket, questPaket } from './aufgaben/quest';
import { spielbar } from './aufgaben/sheet';
import { fuerStufe, hatStufen, type Stufe } from './aufgaben/stufe';
import { alle } from './aufgaben/speicher';
import { beiSprachwechsel, l, t } from './i18n';
import { paketName } from './paketname';
import { el } from './ui/dom';
import { maleLeiste } from './ui/leiste';
import { speichereDatei } from './ui/datei';

const T = (de: string, en: string) => l({ de, en });
let aufgaben: Aufgabe[] = [];
const quests = new Map<string, { titel: string; aufgaben: Aufgabe[] }>();
const bereit = Promise.all([
  ladeEinstellungen().then((e) => ladeAufgaben(e.aufgabenQuelle)).then((r) => { aufgaben = r.aufgaben; }).catch(() => { /* ohne Tabelle: nur Codes anzeigen */ }),
  // Eigene Fassung zuletzt, sie gilt vor einer nur geöffneten
  (async () => { for (const regal of ['gespielt', 'bibliothek'] as const) for (const q of await alle(regal)) quests.set(questPaket(q.id), { titel: q.titel || t().ohneTitel, aufgaben: spielbar(q.zeilen) }); })().catch(() => { /* ohne Speicher: Quests ohne Titel */ }),
]);

const kuerze = (s: string) => (s.length <= 70 ? s : `${s.slice(0, 68).replace(/\s+\S*$/, '')} …`);
const $ = (id: string) => document.getElementById(id)!;
let export_: Record<string, string | number>[] = [];

function texte() {
  document.title = `${t().pruefseite} · ${NAME}`;
  maleLeiste('ergebnisse'); $('titel').textContent = t().pruefseite;
  $('text').textContent = T('Füg die Abschlusscodes deiner Klasse ein, zum Beispiel aus Teams kopiert. Text rundherum stört nicht. Alles bleibt in diesem Browser.', 'Paste the completion codes of your class, for example copied from Teams. Other text around them does not matter. Everything stays in this browser.');
  $('code-eingabe').setAttribute('aria-label', T('Abschlusscodes', 'Completion codes'));
  $('pruefen').textContent = T('Codes auswerten', 'Evaluate codes'); $('speichern').textContent = T('Als Tabelle speichern', 'Save as a table');
  $('beispiel').textContent = T('Beispielklasse ansehen', 'See a sample class');
  $('ablauf').replaceChildren(...[
    [T('Die Klasse spielt', 'Your class plays'), T('Am Ende bekommt jede Person im Menü ihren Abschlusscode.', 'At the end everyone gets a completion code in the menu.')],
    [T('Codes einsammeln', 'Collect the codes'), T('Zum Beispiel als Antwort in Teams oder per Mail.', 'For example as replies in Teams or by e-mail.')],
    [T('Hier einfügen', 'Paste them here'), T('Du siehst, wer was gelöst hat und woran die Klasse hing.', 'You see who solved what and where the class got stuck.')],
  ].map(([a, b], i) => el('li', '', el('b', '', String(i + 1)), el('span', '', el('strong', '', a), el('small', '', b)))));
  // Was man am Ende sieht, bevor der erste Code da ist: drei erfundene Zeilen
  const reihe = (wer: string, da: number, punkte: number) => { const b = el('i', 'kost-balken'); b.style.setProperty('--teil', `${(da / 8) * 100}%`); return el('li', '', el('strong', '', wer), b, el('span', '', T(`${da} von 8`, `${da} of 8`)), el('span', '', `${punkte} ${t().punkte}`)); };
  $('kostprobe').replaceChildren(el('figcaption', '', el('small', '', T('Beispiel', 'Example')), el('strong', '', T('Wetter und Klima', 'Weather and climate'))),
    el('ul', '', reihe('ANNH', 8, 75), reihe('BENK', 6, 50), reihe('CLAS', 7, 60)), el('p', '', el('strong', '', T('Daran hing die Klasse: ', 'Where the class got stuck: ')), T('„Womit misst man den Luftdruck?“', '“What do you measure air pressure with?”')));
  $('fuss').textContent = T('Beschädigte Codes erkennt die Seite. Vor Fälschung schützt das nicht, für Noten eignet sich der Code daher nicht.', 'This page detects damaged codes. That does not protect against forgery, so the code is not suitable for grades.');
  $('tabelle').querySelector('thead tr')!.replaceChildren(...[T('Kürzel', 'Initials'), T('Quest oder Paket', 'Quest or pack'), T('Datum', 'Date'), T('Gelöst', 'Solved'), t().punkte, T('Code', 'Code'), T('Aufgaben', 'Tasks')].map((x) => el('th', '', x)));
}

async function pruefe() {
  await bereit;
  const oft = new Map<string, number>(), codes = findeCodes(($('code-eingabe') as HTMLTextAreaElement).value, oft), gleiche = [...oft.values()].filter((n) => n > 1);
  const body = $('tabelle').querySelector('tbody')!;
  body.replaceChildren();
  export_ = [];
  const fehl = new Map<string, number>(), namen = new Map<string, string>(), stimmt = T('stimmt', 'valid'), nicht = T('stimmt nicht', 'not valid');
  let gueltig = 0, fremd = false; const anteil: number[] = [];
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
    i.offen = i.offen.slice(0, 500).map(([id, n]) => [id.slice(0, 40), Math.max(1, Math.round(n))]);
    const alleImPaket = quest?.aufgaben ?? aufgaben.filter((a) => a.pakete.includes(i.paket)), punkte = i.loesungen.reduce((s, x) => s + x[1], 0);
    const paket = quest?.titel ?? (istQuestPaket(i.paket) ? T(`Eigene Quest (${i.paket.slice(2)})`, `Own quest (${i.paket.slice(2)})`) : paketName(i.paket));
    // Im Abenteuer gehört zu jedem Ort nur eine Fassung. Codes von früher haben keine Stufe, dort gelten die Aufgaben von damals.
    const mitStufe = !quest && i.paket === 'abenteuer' && hatStufen(alleImPaket), geloest = new Set(i.loesungen.map((x) => x[0]));
    const imPaket = mitStufe ? fuerStufe(alleImPaket, i.stufe, (id) => geloest.has(id)) : alleImPaket;
    const stufenName = (s: Stufe) => (s === 'unter' ? t().unterstufe : t().oberstufe), stufe = mitStufe ? stufenName(i.stufe) : '';
    // Mehrere Aufgaben unter derselben Anweisung: Den Unterschied macht die letzte Zeile, sonst die Nummer
    const zeile = (a: (typeof alleImPaket)[number], letzte: boolean) => { const s = a.frage.split('\n').filter((x) => x.trim() && !/^_+$/.test(x.trim())); return kuerze((letzte ? s[s.length - 1] : s[0]) ?? ''); };
    const name = (id: string) => {
      const a = alleImPaket.find((x) => x.id === id); if (!a || a.titel || !quest) return a?.titel || id;
      for (const letzte of [false, true]) { const s = zeile(a, letzte); if (s && !alleImPaket.some((x) => x !== a && !x.titel && zeile(x, letzte) === s)) return s; }
      return `${zeile(a, false) || id} (${T('Aufgabe', 'task')} ${alleImPaket.indexOf(a) + 1})`;
    };
    // Wer die Stufe gewechselt hat, behält gelöste Aufgaben der anderen. Bei Codes von früher gab es nichts zu wechseln.
    const fremdeStufe = (id: string) => { const s = mitStufe && i.stufe && alleImPaket.find((x) => x.id === id)?.stufe; return s && s !== i.stufe ? ` (${stufenName(s)})` : ''; };
    const angesehen = i.loesungen.filter((x) => x[2] === 0).length, unklar = i.loesungen.filter((x) => x[2] < 0).length, selbst = i.loesungen.length - angesehen - unklar, offen = Math.max(0, imPaket.length - i.loesungen.length);
    const wie = (v: number) => (v === 0 ? T('Lösung angesehen', 'looked at the solution') : v < 0 ? T(`${-v}. Versuch oder Lösung angesehen`, `try ${-v} or looked at the solution`) : T(`${v}. Versuch`, `try ${v}`));
    if (echt && imPaket.length) anteil.push(Math.min(1, i.loesungen.length / imPaket.length));
    if (echt) for (const [id, v] of [...i.loesungen.map(([id, , v]): [string, number] => [id, v]), ...i.offen.map(([id]): [string, number] => [id, 0])]) if (v !== 1 && alleImPaket.some((x) => x.id === id)) { const k = `${i.paket} ${id}`; fehl.set(k, (fehl.get(k) ?? 0) + 1); namen.set(k, name(id)); }
    body.append(el('tr', '',
      el('td', '', i.kuerzel || T('ohne', 'none')), el('td', '', stufe ? `${paket} (${stufe})` : paket), el('td', '', i.datum.split('-').reverse().join('.')),
      el('td', '', balken(i.loesungen.length, imPaket.length), imPaket.length ? `${i.loesungen.length}/${imPaket.length}` : String(i.loesungen.length)), el('td', '', String(punkte)),
      el('td', echt ? 'ok' : 'nein', echt ? stimmt : T('Code beschädigt', 'damaged code')),
      el('td', '', el('details', '', el('summary', '', [
        T(`${selbst} selbst gelöst`, `${selbst} solved without help`), ...(angesehen ? [T(`${angesehen} Lösung angesehen`, `${angesehen} looked at the solution`)] : []),
        ...(unklar ? [T(`${unklar} unklar`, `${unklar} unclear`)] : []), ...(imPaket.length ? [T(`${offen} offen`, `${offen} open`)] : [])].join(', ')),
      el('p', '', T(`${i.loesungen.filter((x) => x[2] === 1).length} im ersten Versuch`, `${i.loesungen.filter((x) => x[2] === 1).length} at the first try`)),
      el('ul', '', ...i.loesungen.map(([id, p, v]) => el('li', '', `${name(id)}${fremdeStufe(id)}: ${T(`${p} ${p === 1 ? 'Punkt' : 'Punkte'}`, `${p} ${p === 1 ? 'point' : 'points'}`)}, ${wie(v)}`)),
        ...i.offen.map(([id, n]) => el('li', '', T(`${name(id)}: noch offen, ${n} ${n === 1 ? 'Fehlversuch' : 'Fehlversuche'}`, `${name(id)}: still open, ${n} wrong ${n === 1 ? 'try' : 'tries'}`))))))));
    export_.push({ [T('Kürzel', 'Initials')]: i.kuerzel, [T('Quest oder Paket', 'Quest or pack')]: paket, [t().stufe]: stufe, [T('Datum', 'Date')]: i.datum, [T('Gelöst', 'Solved')]: i.loesungen.length, [T('Aufgaben', 'Tasks')]: imPaket.length || '', [T('Selbst gelöst', 'Solved without help')]: selbst, [T('Lösung angesehen', 'Looked at the solution')]: angesehen, [T('Unklar (alter Code)', 'Unclear (old code)')]: unklar, [T('Offen mit Fehlversuchen', 'Open with wrong tries')]: i.offen.length, [t().punkte]: punkte, [T('Code', 'Code')]: echt ? stimmt : nicht });
  }
  const z = (wert: string | number, name: string) => el('div', '', el('b', '', String(wert)), el('span', '', name));
  // Woran die Klasse hing: nicht im ersten Versuch gelöst, angesehen oder offen geblieben
  const schwer = [...fehl].sort((a, b) => b[1] - a[1]).slice(0, 5), kasten = $('schwer'); kasten.hidden = !schwer.length || gueltig < 2;
  kasten.replaceChildren(el('h2', '', T('Daran hing die Klasse', 'Where the class got stuck')), el('p', 'hinweis-klein', T('Nicht im ersten Versuch gelöst, Lösung angesehen oder offen geblieben', 'Not solved at the first try, solution looked at or left open')),
    el('ol', 'schwer-liste', ...schwer.map(([k, n]) => el('li', '', el('span', '', namen.get(k) ?? ''), balken(n, gueltig), el('b', '', T(`${n} von ${gueltig}`, `${n} of ${gueltig}`))))));
  $('uebersicht').replaceChildren(...(codes.length ? [
    z(codes.length, codes.length === 1 ? T('Code gefunden', 'code found') : T('Codes gefunden', 'codes found')), z(gueltig, T('davon unbeschädigt', 'of them undamaged')),
    ...(anteil.length ? [z(`${Math.round((100 * anteil.reduce((s, x) => s + x, 0)) / anteil.length)} %`, T('im Schnitt gelöst', 'solved on average'))] : []),
    // Ohne Kürzel sieht der Code zweier Personen mit demselben Ergebnis gleich aus
    ...(gleiche.length ? [el('p', 'hinweis-klein doppelt', T(`${gleiche.length === 1 ? `Ein Code kommt ${gleiche[0]}-mal vor und zählt` : `${gleiche.length} Codes kommen mehrmals vor und zählen`} nur einmal. Haben zwei Personen am selben Tag dasselbe Ergebnis und kein Kürzel eingetragen, ist ihr Code gleich. Mit Kürzel zählt jede Person.`, `${gleiche.length === 1 ? `One code appears ${gleiche[0]} times and counts` : `${gleiche.length} codes appear more than once and count`} only once. If two people have the same result on the same day and entered no initials, their codes are identical. With initials, everyone counts.`))] : []),
    ...(fremd ? [el('p', 'hinweis-klein', T('Titel und Aufgaben eigener Quests erscheinen nur in dem Browser, in dem die Quest gespeichert ist. Öffne sie zuerst in der Quest-Werkstatt, über den Link oder die Datei.', 'Titles and tasks of your own quests only appear in the browser where the quest is stored. Open it in the quest workshop first, using the link or the file.'))] : []),
  ] : !($('code-eingabe') as HTMLTextAreaElement).value.trim() ? [] : [el('p', '', T('In diesem Text steckt kein Abschlusscode. Er beginnt mit SCHMELZ-.', 'There is no completion code in this text. It starts with SCHMELZ-.'))]));
  $('tabelle-wrap').hidden = !codes.length; $('ablauf').hidden = $('beispiel').hidden = codes.length > 0; $('code-eingabe').classList.toggle('voll', codes.length > 0);
  $('speichern').hidden = !export_.length;
}

const balken = (n: number, von: number) => { if (!von) return null; const i = el('i'); i.style.setProperty('--w', String(Math.min(1, n / von))); const b = el('span', 'balken', i); b.setAttribute('aria-hidden', 'true'); return b; };
$('pruefen').onclick = async () => {
  await pruefe(); const feld = $('code-eingabe') as HTMLTextAreaElement; if (feld.value.trim()) return;
  $('uebersicht').replaceChildren(el('p', '', T('Füg zuerst die Codes deiner Klasse oben ein.', 'Paste the codes from your class above first.'))); feld.focus();
};
// Eingefügt ist geprüft: Der Knopf bleibt für alle, die ihn suchen
let uhr = 0;
/** Erfundene Klasse, damit man die Auswertung sieht, bevor es Codes gibt */
$('beispiel').onclick = async () => {
  const [{ BEISPIEL }, { liesText }] = await Promise.all([import('./aufgaben/beispiel'), import('./aufgaben/lesen')]);
  await bereit; const g = liesText(BEISPIEL()), da = spielbar(g.zeilen), paket = questPaket('beispiel'), datum = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna' }).format(new Date());
  quests.set(paket, { titel: g.titel, aufgaben: da });
  // je Aufgabe: 1 = im ersten Versuch, 2 und 3 = später, 0 = Lösung angesehen, - = noch offen
  const codes = [['Ada', '11121111'], ['Emil', '1123111-'], ['Lena', '12101211'], ['Yusuf', '112-1---'], ['Zoe', '11131112']].map(([kuerzel, wie]) => { const v = da.map((x, i) => [x.id, wie[i] ?? '1']);
    return erzeugeCode({ paket, kuerzel, datum, stufe: '', loesungen: v.filter(([, x]) => x !== '-').map(([id, x]): [string, number, number] => [id, x === '1' ? 10 : x === '0' ? 2 : 6, +x]), offen: v.filter(([, x]) => x === '-').slice(0, 1).map(([id]): [string, number] => [id, 2]) }); });
  ($('code-eingabe') as HTMLTextAreaElement).value = codes.join('\n\n'); await pruefe();
  $('uebersicht').prepend(el('p', 'beispiel-hinweis', T('Das ist eine erfundene Klasse.', 'This is an invented class.'), leeren())); $('uebersicht').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};
const leeren = () => { const b = el('button', 'klein', T('Beispiel entfernen', 'Remove the sample')); b.type = 'button'; b.onclick = () => { const f = $('code-eingabe') as HTMLTextAreaElement; f.value = ''; void pruefe(); f.focus(); }; return b; };
$('code-eingabe').oninput = () => { clearTimeout(uhr); uhr = window.setTimeout(() => void pruefe(), 300); };
// Strichpunkt und BOM, damit Excel auf Deutsch die Spalten und Umlaute erkennt
$('speichern').onclick = () => speichereDatei('schmelz-codes.csv', '\uFEFF' + Papa.unparse(export_, { delimiter: ';', escapeFormulae: true }), 'text/csv');
texte();
beiSprachwechsel(() => { texte(); if (!$('tabelle-wrap').hidden) void pruefe(); });
