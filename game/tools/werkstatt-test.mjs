// Prüft die Werkstatt ohne Browser: Material darf nie still verschwinden, richtige Antworten gelten nie als falsch.
// Start im Ordner game: node tools/werkstatt-test.mjs   (mit einem anderen src-Ordner dahinter prüft es diesen)
import { build } from 'esbuild';
import { readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const spiel = resolve(fileURLToPath(import.meta.url), '../..'), src = resolve(process.argv[2] ?? join(spiel, 'src')).replace(/\\/g, '/');
// Gerade so viel Browser, dass die Module sich laden lassen
const speicher = new Map(); let voll = false;
const alles = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : alles), apply: () => alles, construct: () => alles, set: () => true });
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => { if (voll) throw new Error('voll'); speicher.set(k, String(v)); }, removeItem: (k) => speicher.delete(k) } });
speicher.set('schmelz:sprache', 'de');
Object.assign(globalThis, { document: alles, addEventListener: () => {}, location: { search: '', hash: '', href: 'http://x/' }, matchMedia: () => ({ matches: false }) });

const aus = join(tmpdir(), `schmelz-werkstatt-test-${process.pid}.mjs`), da = (f) => { try { readFileSync(`${src}/${f}.ts`); return true; } catch { return false; } };
const module = ['aufgaben/antwort', 'aufgaben/pruefen', 'aufgaben/quest', 'aufgaben/packen', 'aufgaben/lesen', 'aufgaben/beispiel', 'aufgaben/daten', 'aufgaben/sheet', 'werkstatt/material', 'werkstatt/durchsicht', 'werkstatt/dateien', 'mitnehmen', 'i18n', ...['aufgaben/zahl', 'aufgaben/adresse', 'werkstatt/zahlfeld'].filter(da)];
await build({
  stdin: { contents: module.map((m) => `export * as ${m.replace('/', '_')} from '${src}/${m}.ts';`).join('\n'), resolveDir: spiel, loader: 'ts' },
  external: ['pdfjs-dist/*'], bundle: true, platform: 'node', format: 'esm', outfile: aus, logLevel: 'error', nodePaths: [join(spiel, 'node_modules')], define: { 'import.meta.env': '{"BASE_URL":"./"}' },
  // Zugang zum Textfeld, das sonst nur die Oberfläche kennt
  plugins: [{ name: 'feld', setup(b) { b.onLoad({ filter: /werkstatt[\\/]material\.ts$/ }, (a) => { const s = readFileSync(a.path, 'utf8'); return { loader: 'ts', contents: `${s}\nexport const imFeld = (id: string, s: string) => { offenFuer = id; merkeText(id, s); };${/export (const|function) nimm\b/.test(s) ? '' : '\nexport { nimm };'}` }; }); } }],
});
const m = await import(pathToFileURL(aus)); rmSync(aus);
const { pruefeWort, pruefeZahl } = m.aufgaben_antwort, { maengel } = m.aufgaben_pruefen, { bereinigeZeile, leereQuest } = m.aufgaben_quest, { liesMaterial, liesTabelle } = m.aufgaben_lesen, { packe, entpacke, alsDatei, leseDatei, linkTeil } = m.aufgaben_packen;
const { nimm, imFeld, uebernimmOffenes, gemerkterText } = m.werkstatt_material;

let fehler = 0, gut = 0;
const ist = (name, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) gut++; else { fehler++; console.log(`FEHLT  ${name}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`); } };
const teil = async (name, f) => { const v = fehler; try { await f(); } catch (e) { fehler++; console.log(`FEHLT  ${name}: ${e.message}`); } console.log(`${fehler === v ? 'gut  ' : 'NEIN '} ${name}`); };
const Z = (o) => ({ id: '', typ: '', frage: '', antworten: '', richtig: '', medien: '', hinweis: '', titel: '', wissen: '', punkte: '10', fach: '', sprache: '', ort: '', figur: '', quelle: '', paket: '', ...o });
const zahl = (r) => (typeof r === 'number' ? r : r.neu);
const mitText = (text, q = leereQuest()) => { imFeld(q.id, text); const r = uebernimmOffenes(q); return { q, r, rest: gemerkterText(q.id) }; };

await teil('1 Dubletten: Bild, Lösung und Gegenstücke zählen mit', () => {
  const zwei = (a, b) => { const q = leereQuest(); zahl(nimm(q, [Z(a)])); return zahl(nimm(q, [Z(b)])); };
  const klick = { typ: 'bild_klick', frage: 'Klick auf den Kern.', medien: 'zelle.svg', richtig: '50,50,10' };
  ist('anderes Bild', zwei(klick, { ...klick, medien: 'graph.svg' }), 1);
  ist('andere Stelle', zwei(klick, { ...klick, richtig: '10,10,5' }), 1);
  ist('andere Zahl', zwei({ typ: 'zahl', frage: 'Was zeigt das Bild?', richtig: '1' }, { typ: 'zahl', frage: 'Was zeigt das Bild?', richtig: '2' }), 1);
  const paar = { typ: 'zuordnen', frage: 'Was gehört zusammen?', antworten: 'Hund = dog|Katze = cat' };
  ist('andere Sprache rechts', zwei(paar, { ...paar, antworten: 'Hund = chien|Katze = chat' }), 1);
  ist('anderer Tipp', zwei({ ...paar, hinweis: 'a' }, { ...paar, hinweis: 'b' }), 1);
  ist('Gleiches nur einmal', zwei(klick, klick), 0);
  ist('Lösung inzwischen nachgetragen', zwei({ typ: 'zahl', frage: 'x?', richtig: '5', hinweis: 'neu' }, { typ: 'zahl', frage: 'x?' }), 0);
  ist('Paare inzwischen geordnet', zwei({ ...paar, antworten: 'Hund = dog|Katze = cat' }, { ...paar, antworten: 'Hund = |Katze = ', richtig: 'cat|dog' }), 0);
  ist('Schritte inzwischen geordnet', zwei({ typ: 'reihenfolge', frage: 'x', antworten: 'a|b|c' }, { typ: 'reihenfolge', frage: 'x', antworten: 'c|a|b', richtig: '?' }), 0);
  const q = leereQuest(); nimm(q, [Z(klick)]); ist('von Hand auch zweimal', zahl(nimm(q, [Z(klick)], true)), 1);
});

await teil('2 Zahlen mit Tausenderzeichen und echtem Minus', () => {
  const da = (r, s = '') => maengel(Z({ typ: 'zahl', frage: 'x', richtig: r, sprache: s })).length === 0;
  for (const r of ['1.000', '1.000,5', '1 000', '1\u00a0000', '1\u202f000,5', '−5', '–5', '1,000.5', "1'000", '1.000.000', '1,000,000', '42±2', '42+-2', '1.000 ± 50', '0,125', '-3.5']) ist(`gültig ${r}`, da(r), true);
  for (const r of ['', 'abc', '1.2.3', '1 2', '3/4', '5 m']) ist(`ungültig ${r}`, da(r), false);
  for (const [e, r, soll, s = 'de'] of [['1000', '1.000', 'richtig'], ['1.000', '1.000', 'richtig'], ['1 000', '1.000', 'richtig'], ['1,000', '1.000', 'richtig'], ['1', '1.000', 'komma'], ['12000', '12.000', 'richtig'], ['1000,5', '1.000,5', 'richtig'], ['1000.5', '1,000.5', 'richtig', 'en'], ['1000', '1 000', 'richtig'], ['-5', '−5', 'richtig'], ['−5', '-5', 'richtig'], ['1040', '1.000±50', 'richtig'], ['1060', '1.000±50', 'gross'],
    ['0,125', '0.125', 'richtig'], ['0.125', '0,125', 'richtig'], [',5', '0,5', 'richtig'], ['1,125', '1.1250', 'richtig'], ['1.125', '1.125', 'richtig'], ['1125', '1.125', 'richtig'], ['1,125', '1.125', 'richtig'], ['1,344', '1344', 'komma'], ['1,344', '1344', 'richtig', 'en'], ['5', '0,5', 'komma']]) ist(`${e} bei ${r}`, pruefeZahl(e, r, s), soll);
  for (const [e, r, soll] of [['1000', '1.000', 'richtig'], ['1.000', '1000', 'richtig'], ['1 000', '1000', 'richtig'], ['1', '1.000', 'falsch'], ['1.500', '1500', 'richtig'], ['1000 km', '1.000 km', 'richtig'], ['1000 m', '1.000 km', 'falsch'], ['−5', '-5', 'richtig'], ['1849', '1848', 'falsch'], ['2,0', '2', 'richtig']]) ist(`Lücke ${e} bei ${r}`, pruefeWort(e, r), soll);
  const lies = (l) => liesMaterial(`Wie viel ist es?\nLösung: ${l}`).zeilen[0];
  for (const [l, r] of [['1.000', '1000'], ['1.344,5', '1344.5'], ['1,125', '1.1250'], ['0.125', '0.125'], ['−5', '-5'], ['1,234,567', '1234567'], ['1.125', '1125'], ['1.000 ± 50', '1000±50']]) ist(`gelesen ${l}`, [lies(l).typ, lies(l).richtig], ['zahl', r]);
  ist('Hinweis bei zwei Lesarten', liesMaterial('Wie viel?\nLösung: 1.125').hinweise.some((h) => h.text.includes('1125') && h.text.includes('1,125')), true);
  const { deuteZahl } = m.werkstatt_zahlfeld;
  ist('Lehrperson: deutsch', deuteZahl('1.125', 'de').richtig, '1125'); ist('Lehrperson: englisch', deuteZahl('1.125', 'en').richtig, '1.1250'); ist('Lehrperson: andere Lesart', deuteZahl('1.125', 'de', 1).richtig, '1.1250');
  const { leseLoesung, zeigeZahl } = m.aufgaben_zahl;
  for (const s of ['de', 'en']) for (const x of ['1125', '1.1250', '0.125', '-2.5', '1000', '3.14159', '12.5000']) ist(`hin und zurück ${x} ${s}`, leseLoesung(zeigeZahl(leseLoesung(x, s).werte[0], s), s).werte[0].wert, +x);
});

await teil('3 Bruch und Einheit sind eine Lösung', () => {
  const quellen = { Spielformat: (l) => liesTabelle(`id;typ;frage;richtig\nx1;lueckentext;Wert: ___;${l}`), Tabelle: (l) => liesMaterial(`Frage\tLösung\nWie heißt es richtig?\t${l}\nWas noch?\tetwas`, 'fragen'), Text: (l) => liesMaterial(`Wie heißt es?\nLösung: ${l}`), Klammer: (l) => liesMaterial(`Es heißt {${l}} so.`) };
  for (const [name, f] of Object.entries(quellen)) {
    for (const [l, ...falsch] of [['3/4', '3', '4'], ['km/h', 'km', 'h'], ['und/oder', 'und', 'oder'], ['kWh/Tag', 'kWh'], ['g/cm³', 'g']]) { const r = f(l).zeilen[0].richtig; ist(`${name} ${l}`, pruefeWort(l, r), 'richtig'); for (const x of falsch) ist(`${name} ${l}, Eingabe ${x}`, pruefeWort(x, r), 'falsch'); }
    const r = f('colour/color').zeilen[0].richtig; ist(`${name} zwei Lösungen`, [pruefeWort('colour', r), pruefeWort('color', r)], ['richtig', 'richtig']);
  }
  ist('g/cm³ mit gewöhnlicher Drei', pruefeWort('g/cm3', quellen.Text('g/cm³').zeilen[0].richtig), 'richtig');
  const z = liesMaterial('Rechne: ___\nLösung: 3; 4').zeilen[0].richtig; ist('3; 4 sind zwei Lösungen', [pruefeWort('3', z), pruefeWort('4', z)], ['richtig', 'richtig']);
  const w = liesMaterial('Das Auto fährt 50 ___.\nLösung: km/h\nWörter: km/h; m; 2,5').zeilen[0]; ist('Wortliste bleibt ganz', [w.antworten.split('|').length, maengel(w)], [3, []]);
});

const frage = (i) => `Was ist ${i} plus 1, Aufgabe ${i}?\nLösung: ${i + 1}`;
await teil('5 Der Rest bleibt im Feld', () => {
  const viele = Array.from({ length: 50 }, (_, i) => frage(i + 1)).join('\n\n'), a = mitText(viele);
  ist('40 übernommen', a.q.zeilen.length, 40); ist('10 im Feld', liesMaterial(a.rest).zeilen.map((z) => z.richtig), Array.from({ length: 10 }, (_, i) => String(i + 42)));
  const zweite = mitText(a.rest); ist('zweite Quest', [zweite.q.zeilen.length, zweite.rest], [10, '']);
  const b = mitText('1. Hauptstadt von Italien?\n- Rom *\n- Turin\n\n2. Warum ist der Himmel blau? Erkläre.\n\n3. Hauptstadt von Spanien?\n- Madrid *\n- Porto');
  ist('offene Frage', [b.q.zeilen.length, b.rest], [2, '2. Warum ist der Himmel blau? Erkläre.']);
  const kopf = 'Frage\tRichtig\tFalsch', reihen = Array.from({ length: 45 }, (_, i) => `Wie heißt Ding ${i}?\tja${i}\tnein${i}`), c = mitText([kopf, ...reihen].join('\n'));
  ist('Tabelle', [c.q.zeilen.length, c.rest], [40, [kopf, ...reihen.slice(40)].join('\n')]);
  const d = mitText('Frage\tRichtig\tFalsch\nEins?\tja\tnein\n\tja\tnein\nZwei?\tja\tnein'); ist('Zeile ohne Frage', [d.q.zeilen.length, d.rest], [2, 'Frage\tRichtig\tFalsch\n\tja\tnein']);
  const e = mitText('Zuordnen: Tiere\nHund = dog\nKatze = cat\nMaus'); ist('Zeile ohne Gegenstück', [e.q.zeilen.length, e.rest], [1, 'Maus']);
  const teilaufgaben = ['Aufgabe 1. Berechne:', ...'abcdefgh'.split('').map((x, i) => `${x}) ${i} + 1 = ___`)], q = leereQuest(); q.zeilen = Array.from({ length: 38 }, (_, i) => Z({ id: `n${i}`, typ: 'zahl', frage: `f${i}`, richtig: '1' }));
  const f = mitText(teilaufgaben.join('\n'), q); ist('Anweisung bleibt beim Rest', f.rest, [teilaufgaben[0], ...teilaufgaben.slice(3)].join('\n\n').replace(/^(.*)\n\n/, '$1\n\n'));
  const lang = mitText(`${frage(1)}\n\n${'x'.repeat(199_990)}\n\n${frage(2)}`); ist('Text nach der Lesegrenze', lang.rest.endsWith(frage(2)), true);
  ist('Schlüssel bleibt beim Rest', (() => { const t = `${Array.from({ length: 45 }, (_, i) => `${i + 1}. Was ist Nummer ${i + 1}?\na) eins\nb) zwei`).join('\n\n')}\n\nLösungen:\n${Array.from({ length: 45 }, (_, i) => `${i + 1}b`).join(', ')}`, x = mitText(t); return [x.q.zeilen.length, liesMaterial(x.rest).zeilen.length, x.rest.includes('Lösungen:')]; })(), [40, 5, true]);
  for (const s of ['de', 'en']) { m.i18n.setzeSprache(s); const x = mitText(m.aufgaben_beispiel.BEISPIEL()); ist(`Beispiel ${s} geht ganz auf`, [x.q.zeilen.length, x.rest], [8, '']); }
  m.i18n.setzeSprache('de');
  voll = true; const g = mitText(viele); voll = false; ist('auch ohne Speicher gemerkt', liesMaterial(g.rest).zeilen.length, 10); ist('Warnung beim Schließen', m.werkstatt_material.textUngesichert(), true); m.werkstatt_material.vergissText(g.q.id);
});

await teil('6 Datei als Sicherung: auch Unfertiges', async () => {
  const q = { ...leereQuest(), titel: 'T', zeilen: [Z({ id: 'a', typ: 'zahl', frage: 'x', richtig: '1' }), Z({ id: 'b', typ: 'zahl', frage: 'ohne Lösung' })] };
  ist('hin und zurück', (await leseDatei(new Blob([alsDatei(q)]))).zeilen.length, 2);
  ist('Weitergeben schreibt die ganze Quest', /alsDatei\(\{ \.\.\.q, zeilen: da \}\)/.test(readFileSync(`${src}/werkstatt/weitergeben.ts`, 'utf8')), false);
  ist('das Spiel lässt Unfertiges weg', m.aufgaben_sheet.spielbar(q.zeilen).length, 1);
  let n = 0; await leseDatei(new Blob([JSON.stringify({ 'schmelz-quest': 1, zeilen: Array.from({ length: 43 }, (_, i) => ({ typ: 'zahl', frage: `f${i}` })) })]), (x) => { n = x; }); ist('zu viele in der Datei', n, 3);
});

await teil('7 linkTeil', async () => {
  const q = { ...leereQuest(), titel: 'Lang', zeilen: Array.from({ length: 30 }, (_, i) => Z({ id: `z${i}`, typ: 'zahl', frage: `Frage ${i} ${Math.sin(i)} ${Math.cos(i)}`, richtig: '1' })) }, link = await packe(q), umbruch = (b, e = '\n') => link.replace(new RegExp(`(.{${b}})`, 'g'), `$1${e}`);
  ist('ganz', linkTeil(`Hallo https://x.at/${link} Danke`) === link, true);
  let schlecht = 0; for (let b = 40; b < 140; b++) for (const e of ['\n', '\r\n']) if (linkTeil(`Hallo\nhttps://x.at/${umbruch(b, e)}\nDanke\nMathematik`) !== link) schlecht++;
  ist('jeder Umbruch', schlecht, 0);
  ist('lässt sich öffnen', (await entpacke(linkTeil(umbruch(76)))).zeilen.length, 30);
  for (const s of ['A'.repeat(400_000), `#q1-${'A'.repeat(400_000)}`, `#q1-${'AAAAAAAAAA\n'.repeat(40_000)}`, `#q1-${'A-aaaaaaa\n'.repeat(40_000)}`, '#q1-'.repeat(100_000)]) { const ab = performance.now(); linkTeil(process.argv[2] ? s.slice(0, 20_000) : s); ist(`schnell bei ${s.slice(0, 12).trim()}`, performance.now() - ab < 500, true); }
});

await teil('8 Unicode', () => {
  for (const w of ['Bär', 'Österreich', 'é', 'mañana']) { ist(`${w} NFD in der Lösung`, pruefeWort(w, w.normalize('NFD')), 'richtig'); ist(`${w} NFD in der Eingabe`, pruefeWort(w.normalize('NFD'), w), 'richtig'); }
  for (const [e, l] of [['finden', 'ﬁnden'], ['H2O', 'H₂O'], ['m2', 'm²'], ['1914-1918', '1914–1918'], ['E-Mail', 'E‑Mail'], ['Wörter', 'Wör\u00adter']]) ist(`${e} für ${l}`, pruefeWort(e, l), 'richtig');
  ist('32 ist nicht 3²', pruefeWort('32', '3²'), 'falsch');
  const g = liesMaterial('Wie heißt das Tier?\nLösung: Bär\n\nWähle:\n- Übung *\n- Ärger'.normalize('NFD')); ist('Kennwort und Lösung aus dem PDF', [g.zeilen.length, g.zeilen[0]?.richtig, g.zeilen[1]?.richtig], [2, 'Bär', 'Übung']);
  ist('gespeichert wird NFC', bereinigeZeile({ typ: 'zahl', frage: 'Bär'.normalize('NFD') }, new Set()).frage, 'Bär');
});

await teil('10 Viele Einträge', () => {
  const viele = (n) => Array.from({ length: n }, (_, i) => `s${i}`).join('|'), z = (n) => bereinigeZeile({ typ: 'reihenfolge', frage: 'x', antworten: viele(n) }, new Set());
  ist('30 Schritte', [z(30).antworten.split('|').length, maengel(z(30))], [30, []]);
  ist('90 Schritte: alle da, aber gemeldet', [z(90).antworten.split('|').length, maengel(z(90)).length], [90, 1]);
  ist('aus dem Text', liesMaterial(`Zuordnen: x\n${Array.from({ length: 30 }, (_, i) => `a${i} = b${i}`).join('\n')}`).zeilen[0].antworten.split('|').length, 30);
  const g = mitText(`Was stimmt?\n- ja *\n- nein\nTipp: ${'lang '.repeat(100)}`); ist('zu langer Tipp wird gemeldet und bleibt', [g.r.erkannt, g.rest.includes('Tipp:'), liesMaterial(`Was stimmt?\n- ja *\n- nein\nTipp: ${'lang '.repeat(100)}`).hinweise.some((h) => h.ernst)], [1, true, true]);
});

await teil('11 Figur aus fremder Datei', () => {
  const lies = (figur) => m.mitnehmen.liesSpielDatei(JSON.stringify({ art: 'schmelz-spielstand', version: 1, paket: 'q-x', stand: { figur } }), 'q-x', []).stand.figur;
  ist('constructor als Körper', lies({ koerper: 'constructor', haut: 2 })?.koerper, undefined);
  ist('fremde Felder', Object.keys(lies({ constructor: true, valueof: 'x', haut: 2 }) ?? {}).filter((k) => ['constructor', 'valueof'].includes(k)), []);
  for (const k of ['kw', 'km', 'kd', 'ja', 'jm', 'jd']) ist(`Körper ${k}`, lies({ koerper: k, gefragt: true, haut: 2 }), { ...lies({ haut: 2 }), koerper: k, gefragt: true });
});

await teil('12 Spielstand in der Adresse steht hinter dem #', async () => {
  const { mitStand, standAus, ohneStand } = m.aufgaben_adresse, q = await packe({ ...leereQuest(), zeilen: [Z({ id: 'a', typ: 'zahl', frage: 'x', richtig: '1' })] });
  for (const a of ['https://x.at/spiel/', 'https://x.at/spiel/?paket=demo', `https://x.at/spiel/${q}`, `https://x.at/spiel/?stand=ALT${q}`]) {
    const n = mitStand(a, 'AB12-CD34'), u = new URL(n); ist(`nichts vor dem # (${a.slice(0, 40)})`, u.search.includes('stand'), false); ist('lesbar', standAus(n), 'AB12-CD34'); ist('zweimal gesetzt', standAus(mitStand(n, 'NEU')), 'NEU');
    if (a.includes('#q')) ist('Quest dahinter öffnet sich', (await entpacke(ohneStand(u.hash))).zeilen.length, 1);
    ist('wieder weg', standAus(mitStand(n, '')), null);
  }
  ist('alte Adresse', standAus('https://x.at/?stand=AB12'), 'AB12');
});

await teil('Mitgelieferte Aufgaben bleiben lösbar', () => {
  const zeilen = m.aufgaben_daten.leseCsv(readFileSync(join(spiel, 'public/daten/aufgaben.csv'), 'utf8')), { aufgaben } = m.aufgaben_daten.leseAufgaben(zeilen);
  ist('alle gelesen', aufgaben.length, zeilen.filter((z) => z.id).length);
  for (const a of aufgaben) {
    ist(`${a.id} vollständig`, maengel(zeilen.find((z) => z.id === a.id)), []);
    if (a.typ === 'zahl') { const w = a.richtig[0].split('±')[0]; ist(a.id, [pruefeZahl(w, a.richtig[0], a.sprache), pruefeZahl(w.replace('.', ','), a.richtig[0], a.sprache)], ['richtig', 'richtig']); }
    if (a.typ === 'lueckentext') for (const r of a.richtig) for (const x of r.split('/')) ist(`${a.id} ${x}`, pruefeWort(x, r, a.sprache), 'richtig');
  }
});
// ---------- Echte Arbeitsblätter ----------
// Jede Zeile der Erwartung: [Art, Teil der Frage, Lösung]. Ein ? hinter der Art heißt: Die Aufgabe darf keinen grünen Haken haben,
// sie braucht eine Lösung oder trägt „Bitte ansehen“. Auswahl: richtige Antworten mit * davor.
const ARTEN = { multiple_choice: 'wahl', wahr_falsch: 'wf', lueckentext: 'luecke', zuordnen: 'paar', reihenfolge: 'folge', zahl: 'zahl', dialog: 'dialog', bild_klick: 'bild' };
const gruen = (g, i) => !maengel(g.zeilen[i]).length && !g.unsicher?.has(i);
const loesungVon = (z) => { const r = z.richtig.split('|'); return z.typ === 'multiple_choice' ? z.antworten.split('|').map((x) => (r.includes(x) ? `*${x}` : x)).join('|') : z.typ === 'zuordnen' || z.typ === 'reihenfolge' ? z.antworten : z.richtig; };
const zeigeGelesen = (g) => g.zeilen.map((z, i) => [ARTEN[z.typ] + (gruen(g, i) ? '' : '?'), z.frage, loesungVon(z)]);
const blatt = (name, text, soll, mehr = {}) => {
  const g = liesMaterial(text), da = zeigeGelesen(g), gleich = da.length === soll.length && da.every((d, i) => d[0] === soll[i][0] && d[1].includes(soll[i][1]) && (soll[i][2] === undefined || d[2] === soll[i][2]));
  if (gleich) gut++; else { fehler++; console.log(`FEHLT  ${name}\n   ist  ${da.map((d) => JSON.stringify(d)).join('\n        ')}\n   soll ${soll.map((d) => JSON.stringify(d)).join('\n        ')}`); }
  if (mehr.titel !== undefined) ist(`${name}: Titel`, g.titel, mehr.titel);
  if (mehr.offen !== undefined) ist(`${name}: offene Fragen`, g.offeneFragen, mehr.offen);
  if (mehr.rest !== undefined) ist(`${name}: Rest im Feld`, mitText(text).rest, mehr.rest);
};
await teil('20 Arbeitsblätter', () => {
  blatt('Geografie, Zuordnen vor Auswahl', `1. Ordne zu:
Wien - Österreich
Budapest - Ungarn
Belgrad - Serbien

2. Was ist die Hauptstadt von Italien?
a) Mailand
b) Rom *
c) Turin`, [['paar', 'Ordne zu', 'Wien = Österreich|Budapest = Ungarn|Belgrad = Serbien'], ['wahl', 'Hauptstadt von Italien', 'Mailand|*Rom|Turin']]);
  blatt('Zuordnen, dann offene Zeilen ohne Leerzeile', `1. Ordne zu:
Wien - Österreich
Budapest - Ungarn
Belgrad - Serbien
2. Wie viele Bundesländer hat Österreich?
Lösung: 9`, [['paar', 'Ordne zu', 'Wien = Österreich|Budapest = Ungarn|Belgrad = Serbien'], ['zahl', 'Bundesländer', '9']]);
  blatt('Reihenfolge ohne Nummern, dann Rechnung', `1. Bringe in die richtige Reihenfolge:
Ei
Raupe
Puppe
Schmetterling

2. Wie viel ist 3 + 4?
Lösung: 7`, [['folge?', 'Reihenfolge', 'Ei|Raupe|Puppe|Schmetterling'], ['zahl', '3 + 4', '7']]);
  blatt('Reihenfolge mit eigener Nummerierung', `1. Bringe die Schritte in die richtige Reihenfolge:
1. Teig kneten
2. Teig rasten lassen
3. Ofen vorheizen
4. Brot backen

2. Wie lange rastet der Teig? (in Minuten)
Lösung: 30`, [['folge?', 'Reihenfolge', 'Teig kneten|Teig rasten lassen|Ofen vorheizen|Brot backen'], ['zahl', 'Wie lange', '30']]);
  blatt('Reihenfolge mit Buchstaben', `3) Ordne die Ereignisse nach der Zeit.
a) Französische Revolution
b) Wiener Kongress
c) Erster Weltkrieg
4) Der Wiener Kongress fand 1814/15 statt. (richtig)`, [['folge?', 'Ereignisse', 'Französische Revolution|Wiener Kongress|Erster Weltkrieg'], ['wf', 'Wiener Kongress fand', 'wahr']]);
  blatt('Zwei Zuordnungen hintereinander', `1) Ordne zu.
Hund - dog
Katze - cat
Maus - mouse
2) Verbinde die Gegenteile.
groß - klein
alt - jung
schnell - langsam`, [['paar', 'Ordne zu', 'Hund = dog|Katze = cat|Maus = mouse'], ['paar', 'Gegenteile', 'groß = klein|alt = jung|schnell = langsam']]);
  blatt('Zuordnen mit zwei Spalten und Schlüssel', `1. Match the words with their translations.
1 umbrella      a) Regenschirm
2 suitcase      b) Fahrkarte
3 ticket        c) Koffer

2. She ____ (be) late yesterday.
Lösung: was`, [['paar?', 'Match'], ['luecke', 'She', 'was']]);
  blatt('Schlüssel in einer Zeile ohne Leerzeile', `1. Rom liegt in ____.
2. Paris liegt in ____.
3. Wien liegt in ____.
Lösungen: 1. Italien 2. Frankreich 3. Österreich`, [['luecke', 'Rom', 'Italien'], ['luecke', 'Paris', 'Frankreich'], ['luecke', 'Wien', 'Österreich']]);
  blatt('Schlüssel zeilenweise ohne Leerzeile', `1) Ein Heft kostet 3 €. Wie viel kosten 4 Hefte in €?
2) Wie viel ist 15 % von 200?
3) Runde 3,47 auf eine Dezimalstelle.
4) Wie viele Minuten sind 2,5 Stunden?
Lösungen:
1) 12 €
2) 30
3) 3,5
4) 150`, [['zahl', 'Heft', '12'], ['zahl', '15 %', '30'], ['zahl', 'Runde', '3.5'], ['zahl', 'Minuten', '150']]);
  blatt('Auswahl, Schlüssel mit Buchstaben ohne Leerzeile', `1. Welches Organ pumpt das Blut?
a) Lunge
b) Herz
c) Leber
2. Wo wird Nahrung verdaut?
a) Magen
b) Niere
c) Lunge
Lösungen: 1b, 2a`, [['wahl', 'pumpt', 'Lunge|*Herz|Leber'], ['wahl', 'verdaut', '*Magen|Niere|Lunge']]);
  blatt('Auswahl, Schlüssel untereinander', `Aufgabe 1
Welches Gas atmen Pflanzen tagsüber ein?
a) Sauerstoff
b) Kohlendioxid
c) Stickstoff

Aufgabe 2
Wo findet die Fotosynthese statt?
a) in den Wurzeln
b) in den Blättern

Lösungsschlüssel
Aufgabe 1: b
Aufgabe 2: b`, [['wahl', 'Gas', 'Sauerstoff|*Kohlendioxid|Stickstoff'], ['wahl', 'Fotosynthese', 'in den Wurzeln|*in den Blättern']]);
  blatt('Schlüssel mit Klammern und Text', `1. What is the past of "go"?
A. goed
B. went
C. gone
2. What is the past of "see"?
A. saw
B. seen
C. seed
Answer key:
1. B (went)
2. A (saw)`, [['wahl', '"go"', 'goed|*went|gone'], ['wahl', '"see"', '*saw|seen|seed']]);
  blatt('Englisch, Nummern ohne Punkt', `1 Yesterday I ________ (go) to the cinema.
2 We ________ (see) a film.
3 She ________ (buy) popcorn.

Key: 1 went 2 saw 3 bought`, [['luecke', 'Yesterday', 'went'], ['luecke', 'We', 'saw'], ['luecke', 'She', 'bought']]);
  blatt('Englisch, ganze Unit mit Teilen', `Unit 5 – Holidays
A Complete the sentences.
1 We ________ (fly) to Rome last summer.
2 They ________ (stay) at a hotel.

B Choose the correct answer.
1 Where is the Colosseum?
a) Paris
b) Rome *
c) London
2 What do you need at the airport?
a) a passport *
b) a pillow

C Match.
beach = Strand
luggage = Gepäck
flight = Flug`, [['luecke?', 'We'], ['luecke?', 'They'], ['wahl', 'Colosseum', 'Paris|*Rome|London'], ['wahl', 'airport', '*a passport|a pillow'], ['paar', '', 'beach = Strand|luggage = Gepäck|flight = Flug']], { titel: 'Unit 5 – Holidays' });
  blatt('Zahl am Satzanfang ist keine Nummer', `Lies den Text.

1 Liter Wasser wiegt 1 Kilogramm. (richtig)

2 Liter Milch kosten gleich viel wie 1 Liter. (falsch)`, [['wf', 'Liter Wasser', 'wahr'], ['wf', 'Liter Milch', 'falsch']]);
  blatt('Kopfzeile mit Titel, Name und Datum', `Arbeitsblatt 3B – Bevölkerung          Name: ____________  Datum: ________

1. Wien hat rund ____ Millionen Einwohner.
Lösung: 2
2. Die Bevölkerung der Erde wächst. (richtig)`, [['luecke', 'Wien hat', '2'], ['wf', 'wächst', 'wahr']], { titel: 'Arbeitsblatt 3B – Bevölkerung' });
  blatt('Kopfzeile englisch mit Klasse', `Name: ______________   Class: ______   Date: __________
Simple Past Test

1. I ____ (play) football yesterday.
2. He ____ (eat) an apple.

Answers
1. played
2. ate`, [['luecke', 'I ', 'played'], ['luecke', 'He', 'ate']], { titel: 'Simple Past Test' });
  blatt('Richtig oder falsch dahinter', `1. Wien liegt an der Donau. Richtig oder falsch?
Lösung: richtig
2. Die Donau fließt durch Graz. Wahr oder falsch?
Lösung: falsch
3. The Thames flows through London. True or false?
Lösung: true`, [['wf', 'Wien liegt an der Donau.', 'wahr'], ['wf', 'Graz', 'falsch'], ['wf', 'Thames', 'wahr']]);
  blatt('Richtig oder falsch ohne Lösung', '2. Die Donau fließt durch Wien. Richtig oder falsch?', [['wf?', 'Die Donau fließt durch Wien.']]);
  blatt('Richtig/Falsch-Block mit Schlüssel r und f', `Richtig oder falsch? Kreuze an.
1. Der Mond leuchtet selbst.
2. Die Erde dreht sich um die Sonne.
3. Der Mars ist ein Stern.
Lösungen: 1f 2r 3f`, [['wf', 'Mond', 'falsch'], ['wf', 'Erde', 'wahr'], ['wf', 'Mars', 'falsch']]);
  blatt('True/False mit T und F am Ende', `Are these sentences true or false?
1. London is the capital of Scotland. T / F
2. Edinburgh is in Scotland. T / F

Key: 1 F, 2 T`, [['wf', 'London', 'falsch'], ['wf', 'Edinburgh', 'wahr']]);
  blatt('Richtig/Falsch mit Kästchen', `Kreuze an.
                                        richtig   falsch
a) Bienen haben sechs Beine.               ☒        ☐
b) Spinnen sind Insekten.                  ☐        ☒`, [['wf', 'Bienen', 'wahr'], ['wf', 'Spinnen', 'falsch']]);
  blatt('Richtig/Falsch, danach offene Frage', `5. Richtig oder falsch?
a) In Städten leben mehr Menschen als auf dem Land.  R / F
b) Wien ist kleiner als Graz.  R / F

6. Erkläre, warum viele Menschen in die Städte ziehen.

Lösungen: 5a richtig, 5b falsch`, [['wf', 'Städten', 'wahr'], ['wf', 'Graz', 'falsch']], { offen: 1, rest: '6. Erkläre, warum viele Menschen in die Städte ziehen.' });
  blatt('Aussagen mit Gedankenstrich', `Der Walfisch ist ein Säugetier – richtig
Der Pinguin kann fliegen – falsch`, [['wf', 'Walfisch', 'wahr'], ['wf', 'Pinguin', 'falsch']]);
  blatt('Lückentext mit Wortliste oben', `Setze die Wörter ein: Magen, Darm, Mund

Die Verdauung beginnt im ____. Dann kommt der Brei in den ____ und zuletzt in den ____.
Lösung: Mund, Magen, Darm`, [['luecke', 'Die Verdauung', 'Mund|Magen|Darm']]);
  blatt('Lückentext mit Wortkasten und nummerierten Lösungen', `Aufgabe 1: Ergänze die Wörter.
Blüte    Wurzel    Stängel
Die ____ (1) nimmt Wasser auf. Der ____ (2) trägt die Blätter. Aus der ____ (3) wird die Frucht.
Lösung: 1. Wurzel 2. Stängel 3. Blüte`, [['luecke', 'nimmt Wasser', 'Wurzel|Stängel|Blüte']]);
  blatt('Lücken in geschweiften und eckigen Klammern', `1. Das Wasser {verdunstet} über dem Meer.
2. She [has been] to London twice.`, [['luecke', 'Das Wasser', 'verdunstet'], ['luecke', 'She', 'has been']]);
  blatt('Übung 1, Übung 2', `Übung 1
Wie heißt die Mehrzahl von Haus?
Lösung: Häuser

Übung 2
Welches Wort ist ein Verb?
a) laufen *
b) Lauf
c) schnell`, [['luecke', 'Mehrzahl', 'Häuser'], ['wahl', 'Verb', '*laufen|Lauf|schnell']]);
  blatt('Übung mit Doppelpunkt und Teilaufgaben', `Übung 3: Berechne.
a) 12 + 9 = ____
b) 7 · 8 = ____
c) 100 : 4 = ____

Lösungen: 3a) 21 3b) 56 3c) 25`, [['luecke', '12 + 9', '21'], ['luecke', '7 · 8', '56'], ['luecke', '100 : 4', '25']]);
  blatt('Mehrfachauswahl mit Kästchen', `Was gehört zu den Säugetieren? Kreuze an.
☒ Wal
☒ Fledermaus
☐ Pinguin
☐ Forelle

Welche Tiere legen Eier?
[x] Huhn
[ ] Hund
[x] Schnabeltier`, [['wahl', 'Säugetieren', '*Wal|*Fledermaus|Pinguin|Forelle'], ['wahl', 'Eier', '*Huhn|Hund|*Schnabeltier']]);
  blatt('Auswahl in einer Zeile', `1. Wie viele Beine hat eine Spinne?  a) 6  b) 8  c) 10
2. Wie viele Beine hat eine Biene?  a) 6  b) 8  c) 10

Lösungen: 1. b 2. a`, [['wahl', 'Spinne', '6|*8|10'], ['wahl', 'Biene', '*6|8|10']]);
  blatt('Lösung direkt unter jeder Aufgabe', `1. Hauptstadt von Spanien?
a) Porto
b) Madrid
Lösung: b
2. Hauptstadt von Portugal?
a) Lissabon
b) Faro
Lösung: a`, [['wahl', 'Spanien', 'Porto|*Madrid'], ['wahl', 'Portugal', '*Lissabon|Faro']]);
  blatt('Fragen als Antworten', `Which question is correct?
a) Where do you live? *
b) Where you live?
c) Where lives you?`, [['wahl', 'Which question', '*Where do you live?|Where you live?|Where lives you?']]);
  blatt('Geschichte, Jahreszahlen und offene Frage', `1. Wann begann der Erste Weltkrieg?
Lösung: 1914

2. Warum kam es zum Krieg? Begründe.

3. Ordne die Personen zu.
Franz Joseph I. = Kaiser von Österreich
Wilhelm II. = Deutscher Kaiser`, [['zahl', 'Wann', '1914'], ['paar', 'Personen', 'Franz Joseph I. = Kaiser von Österreich|Wilhelm II. = Deutscher Kaiser']], { offen: 1, rest: '2. Warum kam es zum Krieg? Begründe.' });
  blatt('Tabelle aus Excel mit Kopf', 'Frage\tRichtig\tFalsch\tFalsch\nHauptstadt von Polen?\tWarschau\tKrakau\tDanzig\nHauptstadt von Norwegen?\tOslo\tBergen\tTromsø', [['wahl', 'Polen', '*Warschau|Krakau|Danzig'], ['wahl', 'Norwegen', '*Oslo|Bergen|Tromsø']]);
  blatt('Aufgaben und Tabelle gemischt', `1. Wie heißt der höchste Berg Österreichs?
Lösung: Großglockner

2. Ordne zu.
Fluss\tMündung
Donau\tSchwarzes Meer
Rhein\tNordsee
Rhone\tMittelmeer`, [['luecke', 'Berg', 'Großglockner'], ['paar?', 'Ordne zu', 'Donau =|Rhein =|Rhone =']]);
  blatt('Tabelle mit senkrechten Strichen', `| Deutsch | Englisch |
|---|---|
| Apfel | apple |
| Birne | pear |
| Kirsche | cherry |`, [['paar', 'Was gehört zusammen?', 'Apfel = apple|Birne = pear|Kirsche = cherry']]);
  blatt('Punkte am Rand und Seitenzahl', `Biologie-Test                                   Seite 1 von 2
1. Wie viele Zähne hat ein Erwachsener? (2 P.)
Lösung: 32
2. Das Herz hat vier Kammern. (richtig) ___/1 P.`, [['zahl', 'Zähne', '32'], ['wf', 'Herz', 'wahr']]);
  blatt('Schlüssel mit fremder Reihenfolge', `1. Rom liegt in ____.
2. Oslo liegt in ____.

Lösungen: 2. Norwegen, 1. Italien`, [['luecke', 'Rom', 'Italien'], ['luecke', 'Oslo', 'Norwegen']]);
  blatt('Schlüssel ohne Nummern', `1. Rom liegt in ____.
2. Oslo liegt in ____.
Lösungen: Italien, Norwegen`, [['luecke?', 'Rom', 'Italien'], ['luecke?', 'Oslo', 'Norwegen']]);
  blatt('Zwei Übungen mit gleichen Nummern, ein Schlüssel', `Übung A
1. Rom liegt in ____.
2. Oslo liegt in ____.

Übung B
1. Die Seine fließt durch ____.
2. Die Themse fließt durch ____.

Lösungen: 1. Italien 2. Norwegen`, [['luecke?', 'Rom'], ['luecke?', 'Oslo'], ['luecke?', 'Seine'], ['luecke?', 'Themse']]);
  blatt('Zwei Übungen, Schlüssel je Übung', `Übung 1
a) Rom liegt in ____.
b) Oslo liegt in ____.

Übung 2
a) Die Seine fließt durch ____.
b) Die Themse fließt durch ____.

Lösungen:
Übung 1: a) Italien b) Norwegen
Übung 2: a) Paris b) London`, [['luecke', 'Rom', 'Italien'], ['luecke', 'Oslo', 'Norwegen'], ['luecke', 'Seine', 'Paris'], ['luecke', 'Themse', 'London']]);
  blatt('Physik mit Kopfzeile, Kästchen und lückenhaftem Schlüssel', `Physik 4B, Wiederholung
Name: ____________

1. Die Einheit der Kraft ist
☐ Joule
☒ Newton
☐ Watt

2. 1 kW sind ______ W.

3. Strom fließt nur im geschlossenen Stromkreis.   ○ richtig   ○ falsch

4. Ordne den Größen die Einheiten zu:
Spannung → Volt
Stromstärke → Ampere
Widerstand → Ohm

5. Berechne: Ein Auto fährt 120 km in 2 h. Wie schnell ist es in km/h?

Lösungen: 2. 1000   3. richtig   5. 60`, [['wahl', 'Einheit der Kraft', 'Joule|*Newton|Watt'], ['luecke', '1 kW', '1000'], ['wf', 'Stromkreis', 'wahr'], ['paar', 'Größen', 'Spannung = Volt|Stromstärke = Ampere|Widerstand = Ohm'], ['zahl', '120 km', '60']], { titel: 'Physik 4B, Wiederholung' });
  blatt('Nummern mit Punkt und Klammer, Lsg.', `Chemie
1.) Welches Element hat das Symbol Na?
    a.) Natrium
    b.) Nickel
    c.) Stickstoff
2.) Welches Element hat das Symbol Fe?
    a.) Fluor
    b.) Eisen
Lsg.: 1a, 2b`, [['wahl', 'Na?', '*Natrium|Nickel|Stickstoff'], ['wahl', 'Fe?', 'Fluor|*Eisen']]);
  blatt('Vokabeltest mit Schreibstrichen', `Vokabeltest Unit 3
1. der Baum - ____________
2. das Haus - ____________
3. die Straße - ____________

Lösung:
1. tree
2. house
3. street`, [['luecke', 'Baum', 'tree'], ['luecke', 'Haus', 'house'], ['luecke', 'Straße', 'street']]);
  blatt('Runde Klammern zum Ankreuzen, dicht', `Aufgabe 1 (4 Punkte)
Kreuze die richtige Antwort an.
Welcher Fluss fließt durch Linz?
( ) Inn
(x) Donau
( ) Mur

Aufgabe 2 (2 Punkte)
Bringe die Bundesländer von West nach Ost in die richtige Reihenfolge.
Vorarlberg
Tirol
Salzburg
Aufgabe 3 (1 Punkt)
Wie heißt die Hauptstadt der Steiermark?
Lösung: Graz`, [['wahl', 'Linz', 'Inn|*Donau|Mur'], ['folge?', 'West nach Ost', 'Vorarlberg|Tirol|Salzburg'], ['luecke', 'Steiermark', 'Graz']]);
  blatt('Mehrere richtige im Schlüssel', `1. Welche Aussagen stimmen?
a) Wale atmen mit Lungen.
b) Haie sind Fische.
c) Delfine sind Fische.
2. Welche Aussage ist falsch?
a) Vögel legen Eier.
b) Hunde legen Eier.

Lösungen: 1 a, b  2 b`, [['wahl', 'stimmen', '*Wale atmen mit Lungen.|*Haie sind Fische.|Delfine sind Fische.'], ['wahl', 'falsch', 'Vögel legen Eier.|*Hunde legen Eier.']]);
  blatt('Antworten A, B, C ohne Punkt', `Deutsch: Fälle
1 In welchem Fall steht "dem Hund"?
A Nominativ
B Dativ
C Akkusativ
2 In welchem Fall steht "den Hund"?
A Nominativ
B Dativ
C Akkusativ
Lösungen: 1B 2C`, [['wahl', 'dem Hund', 'Nominativ|*Dativ|Akkusativ'], ['wahl', 'den Hund', 'Nominativ|Dativ|*Akkusativ']]);
  blatt('Lösung in derselben Zeile', `1. Wer schrieb "Faust"? Lösung: Goethe
2. Wer schrieb "Die Räuber"? Lösung: Schiller
3. Wann wurde Goethe geboren? Lösung: 1749`, [['luecke', 'Faust', 'Goethe'], ['luecke', 'Räuber', 'Schiller'], ['zahl', 'geboren', '1749']]);
  blatt('Q und A', `Q: What is the capital of France? A: Paris
Q: What is the capital of Spain? A: Madrid`, [['luecke', 'France', 'Paris'], ['luecke', 'Spain', 'Madrid']]);
  blatt('Schlüssel nur mit Buchstaben', `Setze ein: der, die, das
a) ___ Hund
b) ___ Katze
c) ___ Haus
Lösungen: a) der b) die c) das`, [['luecke', 'Hund', 'der'], ['luecke', 'Katze', 'die'], ['luecke', 'Haus', 'das']]);
  blatt('Drei Lösungen auf eine Frage', `Multiple Choice Test – Volcanoes
1. Hot liquid rock under the ground is called
A) lava B) magma C) ash
2. A volcano that will never erupt again is
A) active B) dormant C) extinct
3. Name three volcanoes in Italy.
Answers: 1-B, 2-C, 3-Etna, Vesuvius, Stromboli`, [['wahl', 'Hot liquid', 'lava|*magma|ash'], ['wahl', 'never erupt', 'active|dormant|*extinct'], ['luecke?', 'Name three']]);
  blatt('Brüche in zwei Spalten, Datum neben dem Titel', `Mathematik 2C                    Datum: ____________
Kürze so weit wie möglich!
a) 4/8 =        b) 6/9 =
c) 10/15 =
Lösungen: a) 1/2 b) 2/3 c) 2/3`, [['luecke', '4/8', '1⁄2'], ['luecke', '6/9', '2⁄3'], ['luecke', '10/15', '2⁄3']], { titel: 'Mathematik 2C' });
  blatt('Aussagen a) b), gemischter Schlüssel', `Aufgabe 1: Richtig oder falsch?
a) Eisen ist ein Metall.
b) Holz leitet Strom.
Aufgabe 2: Wie viele Protonen hat Wasserstoff?
Lösungen: 1a) richtig 1b) falsch 2) 1`, [['wf', 'Eisen', 'wahr'], ['wf', 'Holz', 'falsch'], ['zahl', 'Protonen', '1']]);
  blatt('Aussagen untereinander, dann Auswahl', `Richtig oder falsch?
Eisen ist ein Metall.
Holz leitet Strom.

Was ist richtig?
a) Gold ist teuer. *
b) Gold ist billig.`, [['wf?', 'Eisen ist ein Metall.'], ['wf?', 'Holz leitet Strom.'], ['wahl', 'Was ist richtig', '*Gold ist teuer.|Gold ist billig.']]);
  blatt('Nummern in der ersten Tabellenspalte', `Nr.\tFrage\tAntwort
1\tWhere does Tom live?\tLondon
2\tHow old is he?\t14`, [['luecke', 'Tom', 'London'], ['zahl', 'old', '14']]);
  blatt('Pfeile hinter nummerierten Sätzen', `Zeitformen: Bestimme die Zeit.
1. Ich ging nach Hause. -> Präteritum
2. Ich bin gegangen. -> Perfekt
3. Ich werde gehen. -> Futur`, [['paar', 'Zeitformen', 'Ich ging nach Hause. = Präteritum|Ich bin gegangen. = Perfekt|Ich werde gehen. = Futur']]);
  blatt('Liste zählt bis zur Nummer der nächsten Aufgabe', `2. Bringe in die richtige Reihenfolge:
1. Ei
2. Raupe
3. Puppe
4. Falter
3. Wie viele Flügel hat der Falter?
Lösung: 4
4. Falter sind Insekten. (richtig)`, [['folge?', 'Reihenfolge', 'Ei|Raupe|Puppe|Falter'], ['zahl', 'Flügel', '4'], ['wf', 'Insekten', 'wahr']]);
  blatt('Tagesdaten im Schlüssel', `1. Wann begann der Zweite Weltkrieg?
2. Wann endete er?
3. Wer war Bundeskanzler?
Lösungen:
1. am 1. September 1939
2. am 8. Mai 1945
3. Renner`, [['luecke', 'begann', 'am 1. September 1939'], ['luecke', 'endete', 'am 8. Mai 1945'], ['luecke', 'Bundeskanzler', 'Renner']]);
  blatt('Part A, Part B, durchgehend nummeriert', `Unit 2 Test       Name ________________

Part A – Vocabulary
Match the words.
1. big – groß
2. small – klein
3. tall – hoch

Part B – Grammar
Underline the correct form.
4. He go / goes to school.
5. They was / were happy.

Part C – Reading
6. True or false: Tom has a dog.
7. Where does Tom live?
a. in London
b. in York

Answers: 4 goes, 5 were, 6 true, 7 b`, [['paar', 'Match', 'big = groß|small = klein|tall = hoch'], ['wahl', 'He ___ to school.', 'go|*goes'], ['wahl', 'They ___ happy.', 'was|*were'], ['wf', 'Tom has a dog.', 'wahr'], ['wahl', 'Where does', 'in London|*in York']], { titel: 'Unit 2 Test' });
  blatt('Schlüssel mit „a und c“', `1) Was gehört nicht dazu?
a) Apfel  b) Birne  c) Tisch  d) Kirsche

2) Ergänze: Der Apfel ist eine ________.

3) Welche Früchte sind rot? (2 Antworten)
a) Erdbeere
b) Banane
c) Kirsche

Lösungsblatt:
1) c
2) Frucht
3) a und c`, [['wahl', 'nicht dazu', 'Apfel|Birne|*Tisch|Kirsche'], ['luecke', 'Ergänze', 'Frucht'], ['wahl', 'rot', '*Erdbeere|Banane|*Kirsche']]);
  blatt('Mehrere Lücken und Schlüssel ohne Leerzeile', `1. Fülle die Lücken aus.
Die Hauptstadt von Österreich ist ______. Sie liegt an der ______.
2. Welche Sprache spricht man dort?
Lösungen: 1. Wien, Donau 2. Deutsch`, [['luecke', 'Hauptstadt', 'Wien|Donau'], ['luecke', 'Sprache', 'Deutsch']]);
  blatt('Einzige Aufgabe mit mehreren Lücken', `1. Fülle die Lücken aus.
Die Hauptstadt ist ______. Sie liegt an der ______.
Lösungen: Wien, Donau`, [['luecke', 'Hauptstadt', 'Wien|Donau']]);
  blatt('Zwei Übungen mit gleichen Nummern, englisch', `Ex. 1 Put in the correct form.
1. He ______ (go) home.
2. She ______ (eat) lunch.
Ex. 2 Choose.
1. A cat is a/an
a) animal
b) plant
Key: Ex. 1: 1. went 2. ate; Ex. 2: 1. a`, [['luecke?', 'He'], ['luecke?', 'She'], ['wahl?', 'A cat is']]);
});

await teil('21 Nie still falsch', () => {
  // Antwortzeile, die selbst eine Aufgabe ist, und Lösung mit mehreren nummerierten Lösungen
  const keinHaken = (name, text) => { const g = liesMaterial(text); g.zeilen.forEach((z, i) => ist(`${name}: ${z.typ} „${z.frage.slice(0, 30)}“ ohne Haken`, gruen(g, i), false)); };
  keinHaken('Frage unter den Antworten', 'Was ist ein Säugetier?\n- Wal *\n- Hai\n- Wie viele Beine hat eine Spinne?');
  keinHaken('Nummerierte Frage als Antwort', 'Was ist ein Säugetier?\n- Wal *\n- Hai\n- 2. Nenne die Hauptstadt.');
  keinHaken('Lücke als Antwort', 'Was ist ein Säugetier?\n- Wal *\n- Hai\n- Rom liegt in ____.');
  keinHaken('Mehrere Lösungen in einer', 'Rom liegt in ____.\nLösung: 1. Italien 2. Frankreich 3. Österreich');
  keinHaken('Mehrere Lösungen, Buchstaben', 'Rom liegt in ____.\nLösung: a) Italien b) Frankreich');
  keinHaken('Zweite Nummer mitten in der Lösung', 'Rom liegt in ____.\nLösung: Italien 2) Frankreich');
  keinHaken('Buchstabe und Wort widersprechen sich', 'Hauptstadt von Italien?\na) Mailand\nb) Rom\nLösung: a (Rom)');
  keinHaken('Stern und Lösung widersprechen sich', 'Hauptstadt von Italien?\na) Mailand *\nb) Rom\nLösung: b');
  keinHaken('Fett statt Stern', 'Hauptstadt von Italien?\n- Mailand\n- **Rom**');
  keinHaken('Buchstabe ohne Auswahl', 'Was ist die Hauptstadt von Italien?\nLösung: b');
  keinHaken('Frage als Schritt', 'Reihenfolge: Was kommt zuerst?\nEi\nRaupe\nWie viele Beine hat eine Raupe?');
  keinHaken('Frage als Paar', 'Zuordnen: Was passt?\nHund = dog\nKatze = cat\nWie heißt die Maus? = 2. Übersetze.');
});

await teil('23 Auch Unsinn wird schnell gelesen', () => {
  const faelle = { Nummern: '1. '.repeat(1600), Buchstaben: 'a) '.repeat(1600), Leerraum: `Name${' '.repeat(4900)}x`, Striche: '_'.repeat(4990), Woerter: 'wort '.repeat(990), Fragen: 'Was? '.repeat(990), 'r/f': 'r/f '.repeat(1200), Klammern: '( '.repeat(2400), Lösung: 'Lösung: 1) a 2) b '.repeat(270) };
  for (const [name, s] of Object.entries(faelle)) for (const n of [1, 20]) {
    const text = `1. Rom liegt in ____.\n${Array(n).fill(s).join('\n')}\nLösungen: ${s}`, ab = performance.now(); liesMaterial(text); const ms = performance.now() - ab;
    if (ms > 2500) console.log(`      ${name} x${n}: ${Math.round(ms)} ms`); ist(`${name} x${n} in vertretbarer Zeit`, ms < 8000, true);
  }
});

// Alle Bauweisen gegeneinander: jede Art vor und nach jeder anderen, jede Nummerierung, jede Form des Schlüssels
await teil('22 Kreuz und quer', () => {
  const A = {
    wahl: { frage: 'Welches Tier bellt?', zeilen: ['a) Katze', 'b) Hund', 'c) Maus'], stern: ['a) Katze', 'b) Hund *', 'c) Maus'], key: 'b', loesung: 'Katze|*Hund|Maus' },
    wf: { frage: 'Die Donau fließt durch Wien. (richtig/falsch)', suche: 'Die Donau fließt durch Wien', stern: [], sternFrage: 'Die Donau fließt durch Wien. (richtig)', key: 'richtig', loesung: 'wahr' },
    luecke: { frage: 'Rom liegt in ____.', suche: 'Rom liegt in', key: 'Italien', loesung: 'Italien' },
    zahl: { frage: 'Wie viel ist 6 mal 7?', key: '42', loesung: '42' },
    paar: { frage: 'Ordne zu:', zeilen: ['Haus - house', 'Baum - tree', 'Auto - car'], ohne: true, loesung: 'Haus = house|Baum = tree|Auto = car' },
    folge: { frage: 'Bringe in die richtige Reihenfolge:', zeilen: ['Frühling', 'Sommer', 'Herbst'], ohne: true, loesung: 'Frühling|Sommer|Herbst' },
    offen: { frage: 'Erkläre, wie ein Regenbogen entsteht.', ohne: true, offen: true },
  };
  const NUMMERN = { '1.': (n) => `${n}. `, '1)': (n) => `${n}) `, '1': (n) => `${n} `, '(1)': (n) => `(${n}) `, 'Aufgabe 1:': (n) => `Aufgabe ${n}: `, 'Übung 1': (n) => `Übung ${n}\n`, 'Exercise 1.': (n) => `Exercise ${n}. ` };
  const SCHLUESSEL = {
    keiner: null, darunter: null,
    zeile: (k) => `Lösungen: ${k.map(([n, w]) => `${n}. ${w}`).join(' ')}`, beistrich: (k) => `Lösungen: ${k.map(([n, w]) => `${n}) ${w}`).join(', ')}`,
    untereinander: (k) => `Lösungen:\n${k.map(([n, w]) => `${n}. ${w}`).join('\n')}`, nackt: (k) => `Lösungsschlüssel\n${k.map(([n, w]) => `${n}) ${w}`).join('\n')}`,
    englisch: (k) => `Answer key:\n${k.map(([n, w]) => `${n} ${w}`).join('\n')}`, aufgabe: (k) => `Lösungen\n${k.map(([n, w]) => `Aufgabe ${n}: ${w}`).join('\n')}`,
  };
  let blaetter = 0, aufgaben = 0, haken = 0; const still = [], weg = [], namen = Object.keys(A);
  for (const a of namen) for (const b of namen) for (const c of ['wahl', 'luecke']) for (const [nn, num] of Object.entries(NUMMERN)) for (const [sn, sch] of Object.entries(SCHLUESSEL)) for (const luft of ['\n\n', '\n']) for (const vorKey of sch ? ['\n\n', '\n'] : ['']) {
    const reihe = [a, b, c].map((x) => A[x]), text = reihe.map((x, i) => {
      const s = sn === 'keiner'; const f = s && x.sternFrage ? x.sternFrage : x.frage, z = s && x.stern ? x.stern : x.zeilen ?? [];
      return `${num(i + 1)}${[f, ...z].join('\n')}${sn === 'darunter' && x.key ? `\nLösung: ${x.key}` : ''}`;
    }).join(luft) + (sch ? vorKey + sch(reihe.flatMap((x, i) => (x.key ? [[i + 1, x.key]] : []))) : '');
    const g = liesMaterial(text), wo = `${a}/${b}/${c}, ${nn}, ${sn}${luft === '\n' ? ', dicht' : ''}${vorKey === '\n' ? ', Schlüssel dicht' : ''}`, frei = [...reihe]; blaetter++;
    const rest = g.rest((i) => gruen(g, i));
    g.zeilen.forEach((z, i) => {
      if (!gruen(g, i)) return;
      haken++;
      const j = frei.findIndex((x) => z.frage.startsWith(x.suche ?? x.frage) && loesungVon(z) === x.loesung);
      if (j < 0) still.push(`${wo}: ${JSON.stringify([z.typ, z.frage, loesungVon(z)])}`); else frei.splice(j, 1);
    });
    for (const x of reihe) { aufgaben++; if (frei.includes(x) && !rest.includes(x.frage)) weg.push(`${wo}: ${x.frage}`); }
  }
  ist('still falsch', still.length, 0); still.slice(0, +process.env.ZEIG || 5).forEach((x) => console.log(`   ${x}`));
  ist('still verschwunden', weg.length, 0); weg.slice(0, +process.env.ZEIG || 5).forEach((x) => console.log(`   ${x}`));
  console.log(`      ${blaetter} Blätter, ${aufgaben} Aufgaben, ${haken} mit Haken`);
});
await teil('25 Überschriften und Spalten aus echten Dateien', async () => {
  const fragen = '1. Wo tagt das Parlament?\na) Wien\nb) Straßburg\nLösung: b\n\n2. Seit wann ist Österreich dabei?\na) 1995\nb) 2004\nLösung: a\n';
  for (const k of ['Quiz: Die EU', 'Multiple Choice: Kreuze die richtige Antwort an.', 'Auswahl: Teil A', 'Multiple Choice:', 'Quiz Die EU']) ist(k, liesMaterial(`${k}\n\n${fragen}`).zeilen.map((z) => [z.antworten, z.richtig]), [['Wien|Straßburg', 'Straßburg'], ['1995|2004', '1995']]);
  ist('Quiz wird Titel', liesMaterial(`Quiz: Die EU\n\n${fragen}`).titel, 'Die EU');
  ist('Quiz mit einer Frage', liesMaterial('Quiz: Wie heißt die Hauptstadt von Italien?\n- Rom *\n- Oslo').zeilen.map((z) => z.richtig), ['Rom']);
  ist('Rechnen: Berechne.', liesMaterial('Rechnen: Berechne.\n1. 3+4=?\nLösung: 7\n2. 8-3=?\nLösung: 5').zeilen.map((z) => z.richtig), ['7', '5']);
  ist('Vorgabe und Lösung in Klammern', liesMaterial('1. I have ___ (be) to London twice. (been)').zeilen.map((z) => z.richtig), ['been']);
  ist('Eine Klammer allein bleibt offen', liesMaterial('1. She ___ home yesterday. (go)').zeilen.map((z) => z.richtig), ['']);
  ist('Richtig, Falsch 1 mit Zahlen', liesMaterial('Frage\tRichtig\tFalsch 1\tFalsch 2\nWie viele?\t2\t1\t3\nWas?\ta\tb\tc').zeilen.map((z) => [z.antworten, z.richtig]), [['2|1|3', '2'], ['a|b|c', 'a']]);
  const wf = (s) => liesMaterial(s).zeilen.map((z) => [z.typ, z.richtig]);
  for (const k of ['Aussage\trichtig\tfalsch', 'Aussage\tja\tnein', '\trichtig\tfalsch', 'Aussage\tR\tF']) ist(`Tabelle zum Ankreuzen ${k}`, wf(`${k}\nDer Fuchs lebt im Wald.\tx\t\nFüchse legen Eier.\t\tx\nFüchse fliegen gern.\t\t`), [['wahr_falsch', 'wahr'], ['wahr_falsch', 'falsch'], ['wahr_falsch', '']]);
  ist('Nummern in eigener Spalte', wf('Nr\tAussage\tR\tF\n1\tDer Fuchs lebt im Wald.\tx\t\n2\tFüchse legen Eier.\t\t☒'), [['wahr_falsch', 'wahr'], ['wahr_falsch', 'falsch']]);
  const aussagen = 'Richtig oder falsch?\nDer Fuchs ist ein Raubtier. (richtig)\nFüchse legen Eier. (falsch)\n\n';
  ist('Reihenfolge nach Aussagen', liesMaterial(`${aussagen}Bring die Schritte in die richtige Reihenfolge:\n1. Er sucht einen Bau.\n2. Er bekommt Junge.\n3. Sie verlassen den Bau.`).zeilen.map((z) => [z.typ, z.antworten.split('|').length]), [['wahr_falsch', 1], ['wahr_falsch', 1], ['reihenfolge', 3]]);
  ist('Zuordnen in einer Zeile', liesMaterial(`${aussagen}Ordne den Tieren die Wohnung zu: Fuchs - Bau, Vogel - Nest, Biber - Burg`).zeilen.at(-1).antworten, 'Fuchs = Bau|Vogel = Nest|Biber = Burg');
  for (const [a, b, c] of [['1. 12', '2. 3', '3. 25'], ['1) 12', '2) 3', '3) 25']]) ist(`Schlüssel ${a}  ${b}  ${c}`, liesMaterial(`1. 5+7=___\n2. 9:3=___\n3. 5*5=___\n\nLösungen: ${a}  ${b}  ${c}`).zeilen.map((z) => z.richtig), ['12', '3', '25']);
  ist('Buchstabe hinter dem Satz', wf('Wahr oder falsch? Der Mond ist ein Planet. F\nWelches Tier bellt?\n- Hund *\n- Katze'), [['wahr_falsch', 'falsch'], ['multiple_choice', 'Hund']]);
  ist('Bild fehlt', liesMaterial('1. Was zeigt das Bild?\na) Berg *\nb) See\n\n2. Wer malte das Bild „Der Kuss“?\na) Klimt *\nb) Schiele').unsicher.size, 1);
  const { pruefeWort } = m.aufgaben_antwort;
  const loesungen = (s) => liesMaterial(s).zeilen.map((z) => z.richtig);
  ist('Punkte in der Lösungszeile', loesungen('Der ___ ist der höchste Berg Österreichs, er ist ___ m hoch.\nLösung: Großglockner, 3.798\n\nDie Schule beginnt um ___ und endet um ___.\nLösung: 8.00, 13.30\n\nDer Staatsvertrag wurde im Schloss ___ am ___ unterzeichnet.\nLösung: Belvedere, 15. Mai 1955'), ['Großglockner|3.798', '8.00|13.30', 'Belvedere|15. Mai 1955']);
  ist('Punkte im Schlüssel am Ende', loesungen('1. Der ___ ist ___ m hoch.\n2. Der Staatsvertrag wurde im ___ am ___ unterzeichnet.\n3. Der Krieg endete am ___ in ___.\n\nLösungen:\n1. Großglockner, 3.798\n2. Belvedere, 15. Mai 1955\n3. 8. Mai 1945, Europa'), ['Großglockner|3.798', 'Belvedere|15. Mai 1955', '8. Mai 1945|Europa']);
  ist('Nummern in der Lösungszeile', loesungen('I ___ tired and he ___ too.\nLösung: 1. am 2. is\n\nI ___ tired and he ___ too, but they ___ not.\nLösung: 1) am, 2) is, 3) are\n\n3 + 4,5 = ___ und 2 · 4,2 = ___\nLösung: 7,5, 8,4'), ['am|is', 'am|is|are', '7,5|8,4']);
  const gemischt = (k) => loesungen(`1. Setze ein.\na) Ich ____ (sein) müde.\nb) Du ____ (haben) Hunger.\n2. Wie viele Tage hat eine Woche?\na) 5\nb) 7\nc) 8\n3. Welches Tier bellt?\na) Katze\nb) Maus\nc) Hund\n\nLösungen${k}`);
  for (const k of ['\n1a bin\n1b hast\n2b\n3c', ': 1a) bin 1b) hast 2b 3c', ': 1a bin, 1b hast, 2b, 3c', ': 1a: bin; 1b: hast; 2b; 3c']) ist(`Gemischter Schlüssel ${JSON.stringify(k)}`, gemischt(k), ['bin', 'hast', '7', 'Hund']);
  ist('Englisch-Blatt mit allem', liesMaterial(readFileSync(join(spiel, 'tools/werkstatt-blatt.txt'), 'utf8')).zeilen.map((z) => [z.typ, z.richtig || z.antworten]), [['lueckentext', 'visited'], ['lueckentext', 'have|eaten'], ['lueckentext', 'Did|see'], ['multiple_choice', 'since'], ['multiple_choice', 'went'], ['zuordnen', 'go = went|take = took|write = wrote'], ['zuordnen', 'go = gone|take = taken|write = written'], ['reihenfolge', '?']]);
  const eins = (frage, loes) => { const z = liesMaterial(`${frage}\nLösung: ${loes}`).zeilen[0]; return [z.typ, z.richtig]; };
  for (const [f, l] of [['Vereinfache: 5a - 2a', '3a'], ['Vereinfache: 7x - 2x', '5x'], ['Vereinfache: 5m - 2m', '3m'], ['Fasse zusammen: 2ab + 4ab', '6ab'], ['Berechne x² + 3x²', '4x²'], ['In welche Klasse geht Mia?', '4B']]) ist(`Term oder Name bleibt ganz: ${l}`, eins(f, l), ['lueckentext', l]);
  for (const [f, l, w] of [['Wie lang ist das Becken?', '25 m', '25'], ['Wie lang ist das Becken in m?', '25m', '25'], ['Wie warm ist es?', '20 °C', '20'], ['Wie schnell fährt der Zug?', '230 km/h', '230'], ['Welche Spannung hat die Steckdose?', '230 V', '230'], ['Wie viele kommen?', '12 Personen', '12'], ['Wie viel ist das?', '20%', '20'], ['Wie groß ist das Feld?', '12 m²', '12']]) ist(`Zahl mit Einheit: ${l}`, eins(f, l), ['zahl', w]);
  ist('Zwei Uhrzeiten', ['3:00', '15:00', '3/4'].map((e, i) => pruefeWort(e, eins('Wann beginnt es? ___ Uhr', i < 2 ? '3:00 / 15:00' : '3/4')[1])), ['richtig', 'richtig', 'richtig']);
  const spalten = (s) => liesTabelle(s.replaceAll('|', '\t')).zeilen.map((z) => z.richtig);
  const planeten = 'Größter Planet?|Mars|Jupiter|Venus|B\nKleinster Planet?|Merkur|Saturn|Venus|A';
  for (const k of ['Frage|Antwort A|Antwort B|Antwort C|Korrekt', 'Frage|A|B|C|Antwort', 'Frage|Option 1|Option 2|Option 3|Antwort', 'Frage|A|B|C|Buchstabe', 'Question|Answer A|Answer B|Answer C|Key']) ist(`Lösungsspalte: ${k}`, spalten(`${k}\n${planeten}`), ['Jupiter', 'Merkur']);
  ist('Lösungsspalte mit Text', spalten('Frage|Option 1|Option 2|Option 3|Antwort\nGrößter Planet?|Mars|Jupiter|Venus|Jupiter'), ['Jupiter']);
  ist('Kahoot-Vorlage', spalten('Frage - max. 120 Zeichen|Antwort 1 - max. 75 Zeichen|Antwort 2 - max. 75 Zeichen|Antwort 3 - max. 75 Zeichen|Zeitlimit (Sek.) – 5, 10, 20, 30, 60, 90, 120 oder 240 Sek.|Richtige Antwort(en) – mindestens eine auswählen\nGrößter Planet?|Mars|Jupiter|Venus|20|2\nGesteinsplaneten?|Mars|Jupiter|Venus|20|1,3'), ['Jupiter', 'Mars|Venus']);
  ist('Aussage und Stimmt', spalten('Aussage|Stimmt\nDer Mond ist ein Planet.|falsch\nWien liegt an der Donau.|wahr'), ['falsch', 'wahr']);
  ist('Spalte fällt nicht still weg', liesTabelle('Frage|A|B|Richtig|Kapitel\nWer?|er|sie|A|Buch 3'.replaceAll('|', '\t')).hinweise.some((h) => h.text.includes('„Kapitel“')), true);
  // Mehrdeutige Lösungen werden gemeldet, ein leerer Kopf verschiebt nichts
  const drei = liesMaterial('Wie viele Ecken hat ein Dreieck?\n1) 2\n2) 3\n3) 4\nLösung: 3'); ist('Lösung 3: Antwort, nicht Nummer', [drei.zeilen[0].richtig, drei.unsicher.size], ['3', 1]);
  const kurzer = liesMaterial('1. Was ist 2+2?\na) 3\nb) 4\n\n2. Was ist 3+3?\na) 6\nb) 7\n\n3. Was ist 4+4?\na) 8\nb) 9\n\nLösungen: b, a'); ist('Schlüssel zu kurz', [kurzer.zeilen.map((z) => z.richtig), kurzer.unsicher.size], [['4', '6', ''], 2]);
  ist('Mehrere richtige direkt unter der Frage bleiben', liesMaterial('1. Was ist 2+2?\na) 3\nb) 4\nLösung: b\n\n2. Welche Zahlen sind gerade?\na) 6\nb) 7\nc) 8\nLösung: a, c').zeilen.map((z) => z.richtig), ['4', '6|8']);
  ist('Leere Zelle A1', liesMaterial('\tFrage\tRichtig\tFalsch 1\tFalsch 2\n1\tHauptstadt von Italien?\tRom\tMailand\tTurin\n2\tHauptstadt von Spanien?\tMadrid\tSevilla\tBilbao').zeilen.map((z) => [z.frage, z.richtig]), [['Hauptstadt von Italien?', 'Rom'], ['Hauptstadt von Spanien?', 'Madrid']]);
  ist('Kahoot mit Titelzeilen und Nummern', liesMaterial('\tQuiz template\n\tAdd questions, at least two answer alternatives.\n\tQuestion - max 120 characters\tAnswer 1 - max 75 characters\tAnswer 2 - max 75 characters\tAnswer 3 - max 75 characters\tTime limit (sec) – 5, 10, 20, 30, 60, 90, 120, or 240 secs\tCorrect answer(s) - choose at least one\n1\tWhich planet is red?\tVenus\tMars\tPluto\t20\t2\n2\tWhich are gas giants?\tJupiter\tMars\tSaturn\t20\t1,3\n3\n4').zeilen.map((z) => z.richtig), ['Mars', 'Jupiter|Saturn']);
  ist('Leere Spalte links', liesMaterial('\tEnglisch\tDeutsch\n\tdog\tHund\n\tcat\tKatze').zeilen.map((z) => z.antworten), ['dog = Hund|cat = Katze']);
  // Übungen von Sprachblättern
  const kurzf = (s) => liesMaterial(s).zeilen.map((z) => [z.typ, z.antworten, z.richtig]);
  for (const [n, s] of [['mit Abstand', '1. dog\n2. cat\n3. horse\n\nA. Katze\nB. Hund\nC. Pferd\n\nAnswers: 1B, 2A, 3C'], ['ohne Abstand', '1. dog\n2. cat\n3. horse\nA. Katze\nB. Hund\nC. Pferd\nKey: 1b 2a 3c'], ['nebeneinander', '1. dog\tA. Katze\n2. cat\tB. Hund\n3. horse\tC. Pferd\n\nKey: 1B, 2A, 3C']]) ist(`Zwei Listen und Schlüssel ${n}`, kurzf(`Match the words.\n${s}`), [['zuordnen', 'dog = Hund|cat = Katze|horse = Pferd', '']]);
  ist('Falscher Schlüssel ergibt keine Paare', liesMaterial('Match the words.\n1. dog\n2. cat\nA. Katze\nB. Hund\nKey: 1B, 2B').zeilen.filter((z) => z.antworten).length, 0);
  ist('Schlüssel unter jeder Übung', kurzf('Exercise 1: Past simple\n1. I ___ (see) him.\n2. She ___ (buy) a car.\nKey: 1. saw 2. bought\n\nExercise 2\n1. Which is a fruit?\na) Apple\nb) Carrot\n2. Which is a drink?\na) Bread\nb) Water\nKey: 1a, 2b'), [['lueckentext', '', 'saw'], ['lueckentext', '', 'bought'], ['multiple_choice', 'Apple|Carrot', 'Apple'], ['multiple_choice', 'Bread|Water', 'Water']]);
  ist('Circle the correct form', liesMaterial('Circle the correct form.\n1. She go / goes to school.\n2. They is/are happy.\n\nKey: 1. goes 2. are').zeilen.map((z) => [z.frage, z.richtig]), [['She ___ to school.', 'goes'], ['They ___ happy.', 'are']]);
  ist('Wörter ordnen mit Schlüssel', kurzf('Put the words in the correct order.\n1. always / breakfast / has / she / at seven\n2. to / went / cinema / we / the\n\nKey: 1. She always has breakfast at seven. 2. We went to the cinema.'), [['reihenfolge', 'she|always|has|breakfast|at seven', ''], ['reihenfolge', 'we|went|to|the|cinema', '']]);
  { const g = liesMaterial('Put the words in the correct order.\n1. always / breakfast / has / she\n2. to / went / cinema / we / the'); ist('Wörter ordnen ohne Schlüssel wird gemeldet', [g.zeilen.length, g.zeilen.filter((z, i) => g.unsicher.has(i) || z.richtig === '?').length], [2, 2]); }
  ist('Antworten ohne Zeichen davor', kurzf('1. Hauptstadt von Frankreich?\nLyon\nParis\nNizza\n\n2. Hauptstadt von Italien?\nRom\nMailand\nTurin\n\nLösungen: 1. Paris 2. Rom'), [['multiple_choice', 'Lyon|Paris|Nizza', 'Paris'], ['multiple_choice', 'Rom|Mailand|Turin', 'Rom']]);
  ist('Auswahl hinter der Frage', liesMaterial('1. Liegt Wien an der Donau? Ja / Nein\n2. Ist Graz die Hauptstadt? Ja / Nein\n3. Welcher Fluss ist länger? Donau / Mur\n4. Wie viele Bundesländer hat Österreich?\n5. Wann ist der Nationalfeiertag?\n\nLösungen: 1 Ja, 2 Nein, 3 Donau, 4 9, 5 26. Oktober').zeilen.map((z) => [z.typ, z.richtig]), [['multiple_choice', 'Ja'], ['multiple_choice', 'Nein'], ['multiple_choice', 'Donau'], ['zahl', '9'], ['lueckentext', '26. Oktober']]);
  ist('Ja / Nein ohne Schlüssel bleibt offen', liesMaterial('1. Liegt Wien an der Donau? Ja / Nein\n2. Ist Graz die Hauptstadt? Ja / Nein').zeilen.map((z) => [z.typ, z.antworten, z.richtig]), [['multiple_choice', 'Ja|Nein', ''], ['multiple_choice', 'Ja|Nein', '']]);
  { const g = liesMaterial('Articles: a, an or the?\n\n1. She is ___ teacher.\na) an\nb) the\nc) a\n2. He eats ___ apple.\na) a\nb) the\nc) an\n\nKey: 1. a  2. an'); ist('Artikel a ist nicht Antwort a)', [g.zeilen.map((z) => z.richtig), g.unsicher.has(0)], [['a', 'an'], true]); }
  { const g = liesMaterial('1. I am ___ student.\na) a\nb) an\n2. She is ___ actress.\na) an\nb) a\n\nKey: 1a, 2a'); ist('Schlüssel mit Buchstaben, Antwort a', [g.zeilen.map((z) => z.richtig), g.unsicher.has(1)], [['a', 'an'], true]); }
  ist('Ex 1 und Ex 2 mit Auswahl', liesMaterial('Exercise 1: Fill in.\n1. We ___ (eat) pizza.\n2. She ___ (drink) tea.\n\nExercise 2: Choose the correct answer.\n1. How ___ apples?\na) much\nb) many\nc) any\n2. There isn\'t ___ milk.\na) some\nb) many\nc) any\n\nSolutions:\nEx 1: 1 ate, 2 drank\nEx 2: 1 b, 2 c').zeilen.map((z) => z.richtig), ['ate', 'drank', 'many', 'any']);
  ist('Datum und Rang sind keine Menge', ['26. Oktober', '25 December', '26th December', '18. Jahrhundert', '3. Platz', '25 Dec'].map((l) => liesMaterial(`1. Wann ist das?\nLösung: ${l}`).zeilen.map((z) => [z.typ, z.richtig])[0]), ['26. Oktober', '25 December', '26th December', '18. Jahrhundert', '3. Platz', '25 Dec'].map((l) => ['lueckentext', l]));
  { const g = liesMaterial('1. Welcher Fluss fließt durch Budapest?\na) Donau\nb) Theiß\n2. Beschreibe die Lage von Budapest.\n\nLösung: 1a'); ist('Schlüssel mit nur einem Eintrag', [g.zeilen.map((z) => z.richtig), g.offeneFragen], [['Donau'], 1]); }
  ist('Lösung: 1. Budapest', liesMaterial('1. Wie heißt die Hauptstadt von Ungarn?\n2. Welche Länder grenzen an Ungarn?\n\nLösung: 1. Budapest').zeilen.map((z) => z.richtig), ['Budapest', '']);
  ist('Lösung: 8. Mai bleibt bei der letzten Frage', liesMaterial('1. Wer war Karl Renner?\nLösung: Bundespräsident\n8. Wann endete der Krieg?\nLösung: 8. Mai').zeilen.map((z) => z.richtig), ['Bundespräsident', '8. Mai']);
  ist('Odd one out', liesMaterial('Find the odd one out.\n1. apple – pear – carrot – banana\n2. bus – car – tree – train\n\nKey: 1. carrot 2. tree').zeilen.map((z) => [z.typ, z.richtig]), [['multiple_choice', 'carrot'], ['multiple_choice', 'tree']]);
  ist('Odd one out ohne Schlüssel bleibt offen', liesMaterial('Find the odd one out.\n1. apple – pear – carrot\n2. bus – car – tree').zeilen.map((z) => [z.typ, z.richtig]), [['multiple_choice', ''], ['multiple_choice', '']]);
  ist('Übung allein in der Zeile', liesMaterial('Exercise 1\nFill in the correct form.\n1. If it ___ (rain), we stay.\n2. If I ___ (be) you, I would call.\n\nExercise 2\nFill in at or in.\n1. We met ___ noon.\n2. She lives ___ Graz.\n\nSolutions:\nEx 1: 1 rains, 2 were\nEx 2: 1 at, 2 in').zeilen.map((z) => z.richtig), ['rains', 'were', 'at', 'in']);
  ist('Kästchen in einer Zeile', liesMaterial('Welche Stadt liegt in Polen?\n☐ Krakau ☒ Warschau ☐ Danzig').zeilen.map((z) => [z.antworten, z.richtig]), [['Krakau|Warschau|Danzig', 'Warschau']]);
  ist('Schlüssel verkehrt herum', liesMaterial('1. Fluss in Graz?\na) Mur\nb) Drau\n2. Am westlichsten?\na) Tirol\nb) Vorarlberg\n\nLösungen: 2b, 1a').zeilen.map((z) => z.richtig), ['Mur', 'Vorarlberg']);
  ist('Schlüssel 1ab, 2ac', liesMaterial('1. Skandinavien?\na) Norwegen\nb) Schweden\nc) Polen\n2. Flüsse in Österreich?\na) Donau\nb) Seine\nc) Mur\n\nLösungen: 1ab, 2ac').zeilen.map((z) => z.richtig), ['Norwegen|Schweden', 'Donau|Mur']);
  ist('Schlüssel nur für die erste Übung', liesMaterial('Put the verbs into the past.\n1. I ___ (see) him.\n2. She ___ (buy) a car.\n\nChoose the correct word.\n1. He is good (at / in / on) maths.\n2. I am interested (at / in / on) music.\n\nKey: 1. saw 2. bought').zeilen.map((z) => [z.typ, z.richtig]), [['lueckentext', 'saw'], ['lueckentext', 'bought'], ['multiple_choice', ''], ['multiple_choice', '']]);
  ist('Lesetext unter Fragen wird nicht zur Auswahl', kurzf('Warum ist das so?\nDas weiß niemand\nauch nicht der Lehrer\n\nUnd jetzt?\nWeiter geht es morgen\nmit einem neuen Kapitel').filter((z) => z[0] === 'multiple_choice').length, 0);
  // Nichts verschwindet vor einer Tabelle, und zwei Aufgaben bleiben zwei
  const alle = (s) => liesMaterial(s.replaceAll('|', '\t')).zeilen.map((z) => [z.typ, z.richtig || z.antworten]);
  ist('Lücke vor einer Zuordnung', alle('Der längste Fluss ist die {Donau}. Sie fließt durch ____.\n\nOrdne die Hauptstadt dem Bundesland zu.\nTirol|Klagenfurt\nKärnten|Bregenz\nVorarlberg|Innsbruck').map((x) => x[0]), ['lueckentext', 'zuordnen']);
  ist('Gemischte Paare brauchen eine Bestätigung', liesMaterial('Der längste Fluss ist die ____.\n\nOrdne die Hauptstadt dem Bundesland zu.\nTirol\tKlagenfurt\nKärnten\tBregenz\nVorarlberg\tInnsbruck').zeilen[1].antworten.includes('Tirol = Klagenfurt'), false);
  ist('Lücke vor einer Vokabeltabelle', alle('1. Die Hauptstadt ist ____.\n\nEnglisch|Deutsch\napple|Apfel\npear|Birne').map((x) => x[0]), ['lueckentext', 'zuordnen']);
  ist('Frage mit Zahl vor einer Tabelle', alle('Wann begann der Krieg? 1914\n\nEnglisch|Deutsch\napple|Apfel\npear|Birne').length, 2);
  ist('Aussage vor einer Tabelle', alle('Richtig oder falsch?\n1. Rom liegt in Italien.\n2. Wien liegt in Tirol.\n\nEnglisch|Deutsch\napple|Apfel\npear|Birne').map((x) => x[0]), ['wahr_falsch', 'wahr_falsch', 'zuordnen']);
  ist('Lücke vor „Match“', alle('Fill in: I ____ (go) home.\nMatch the words.\napple|Apfel\npear|Birne').map((x) => x[0]), ['lueckentext', 'zuordnen']);
  ist('Anweisung über der Tabelle bleibt weg', alle('Ergänze die Tabelle.\n\nEnglisch|Deutsch\napple|Apfel\npear|Birne').length, 1);
  ist('Lücke, Leerzeile, Auswahl', alle('Der längste Fluss ist die ____.\n\nHauptstadt von Italien?\na) Rom *\nb) Mailand').map((x) => x[0]), ['lueckentext', 'multiple_choice']);
  ist('Paare, dann Auswahl', alle('Ordne zu:\nHund = dog\nKatze = cat\nWie heißt Maus?\na) mouse *\nb) house').map((x) => x[0]), ['zuordnen', 'multiple_choice']);
  // Schreibweisen von Arbeitsblättern und KI-Antworten (gewohnheiten.ts)
  const loes = (s) => liesMaterial(s).zeilen.map((z) => (z.typ === 'zuordnen' || z.typ === 'reihenfolge' ? z.antworten : z.richtig));
  // Abnahme, dritte Runde
  ist('Nummern der Lücken im Schlüssel', loes('Tom ____ up at seven. Then he ____ breakfast.\nSolution: 1 gets, 2 has'), ['gets|has']);
  ist('… mit Leerzeile und Key', loes('Tom ____ up at seven. Then he ____ breakfast.\n\nKey: 1 gets, 2 has'), ['gets|has']);
  ist('… mit Doppelpunkt', loes('Das Gebirge ist ____ km lang, ____ km breit.\nLösung: 1: 1200, 2: 250'), ['1200|250']);
  ist('… Zahlen ohne Nummern bleiben', loes('Wien hat ____ Bezirke und Graz ____.\nLösung: 23, 17'), ['23|17']);
  ist('Überschrift der Tabelle', loes('Animal\tHabitat\nlion\tsavanna\nfish\twater\npolar bear\tArctic'), ['lion = savanna|fish = water|polar bear = Arctic']);
  ist('… Country/Language', loes('Country\tLanguage\nAustria\tGerman\nItaly\tItalian\nFrance\tFrench'), ['Austria = German|Italy = Italian|France = French']);
  ist('… Vokabel „Land = country“ bleibt', loes('Land\tcountry\nStadt\tcity\nFluss\triver'), ['Land = country|Stadt = city|Fluss = river']);
  ist('Thema vor „true or false?“', loes('Exercise 1: Countries – true or false?\n1. Rome is in Italy.\n2. Oslo is in Sweden.\nKey: 1 T, 2 F'), ['wahr', 'falsch']);
  ist('[Lösung], Leerzeile, nächste Frage', loes('Der längste Fluss Österreichs heißt [Donau].\n\nWie viele Bundesländer hat Österreich?\nLösung: 9'), ['Donau', '9']);
  ist('Schlüssel zählt je Übung neu', loes('Exercise 1: Fill in the preposition.\n1. We arrived ___ London.\n2. She is good ___ maths.\n\nExercise 2: True or false?\n1. London is in Scotland.\n2. The Thames flows through London.\n\nExercise 3: Match.\n1 airport     a) trains stop here\n2 station     b) planes land here\n\nAnswer key\nEx 1: 1 in, 2 at\nEx 2: 1 F, 2 T\nEx 3: 1b, 2a'), ['in', 'at', 'falsch', 'wahr', 'airport = planes land here|station = trains stop here']);
  // Aus der zweiten Runde der Abnahme
  const kurz2 = (s) => { const g = liesMaterial(s); return g.zeilen.map((z, i) => `${z.typ}|${z.frage}|${z.richtig || z.antworten}${g.unsicher.has(i) ? '|?' : ''}`); };
  const DONAU = ['wahr_falsch|Die Donau mündet ins Schwarze Meer.|wahr', 'wahr_falsch|Der Bodensee liegt in Kärnten.|falsch', 'wahr_falsch|Der Inn fließt durch Innsbruck.|wahr'];
  const donau = 'Richtig oder falsch? Kreuze an.\nDie Donau mündet ins Schwarze Meer.  ☒ richtig ☐ falsch\nDer Bodensee liegt in Kärnten.  ☐ richtig ☒ falsch\nDer Inn fließt durch Innsbruck.  ☒ richtig ☐ falsch';
  ist('Kästchen hinter Aussagen ohne Nummer', kurz2(donau), DONAU);
  ist('Eckige Kästchen hinter Aussagen', kurz2(donau.replace(/☒/g, '[x]').replace(/☐/g, '[ ]')), DONAU);
  ist('Kästchen hinter Aussagen ohne Überschrift', kurz2(donau.split('\n').slice(1).join('\n')), DONAU);
  ist('Kästchen hinter Aussagen, ja und nein', kurz2(donau.replace(/richtig(?! oder)/g, 'ja').replace(/ falsch(?!\?)/g, ' nein')), DONAU);
  ist('Kästchen mit Auswahl in einer Zeile', kurz2('Welche Stadt liegt in Tirol?  ☐ Graz ☒ Innsbruck ☐ Linz\nWelcher Fluss fließt durch Graz?  ☒ Mur ☐ Inn ☐ Enns'), ['multiple_choice|Welche Stadt liegt in Tirol?|Innsbruck', 'multiple_choice|Welcher Fluss fließt durch Graz?|Mur']);
  for (const kopf of ['Kreuze an: richtig (r) oder falsch (f)', 'Are these sentences true (T) or false (F)?', 'Decide if the statements are true (T) or false (F).', 'Sind die Aussagen richtig (R) oder falsch (F)?', 'Richtig (R) oder falsch (F)?'])
    for (const strich of ['', ' ___'])
      ist(`„${kopf}“${strich} ist keine Aufgabe`, kurz2(`${kopf}\n1. Wien liegt an der Donau.${strich}\n2. Graz liegt am Inn.${strich}\n\nLösungen: 1 ${kopf.includes('T') ? 'T' : 'R'}, 2 F`), ['wahr_falsch|Wien liegt an der Donau.|wahr', 'wahr_falsch|Graz liegt am Inn.|falsch']);
  ist('Thema vor „richtig oder falsch?“', kurz2('Klimawandel: richtig oder falsch?\nAussage\trichtig\tfalsch\nDer Meeresspiegel steigt.\tx\t\nGletscher wachsen.\t\tx'), ['wahr_falsch|Der Meeresspiegel steigt.|wahr', 'wahr_falsch|Gletscher wachsen.|falsch']);
  ist('Zwei Listen nebeneinander ohne Punkte', loes('Match the words.\n1 drought   A a very strong wind\n2 storm   B a long time without rain\n3 flood   C too much water\n\nKey: 1B 2A 3C'), ['drought = a long time without rain|storm = a very strong wind|flood = too much water']);
  ist('Schlüssel ohne Überschrift', loes('1. Womit misst man Spannung?\n(a) Lineal\n(b) Voltmeter\n2. Einheit der Kraft?\n(a) Joule\n(b) Newton\n\n1(b) 2(b)'), ['Voltmeter', 'Newton']);
  ist('Antwort endet auf Punkt', loes('1) Nenne ein Tier.\n\n2) Was stimmt?\nO Das Herz ist ein Muskel.\nO Das Herz ist ein Knochen.\n\nLösungen: 1) Hund 2) Das Herz ist ein Muskel.'), ['Hund', 'Das Herz ist ein Muskel.']);
  ist('Nummern sind die Antworten', loes('### Frage 1\nWer schrieb „Faust“?\n1. Schiller\n2. Goethe\n3. Lessing\n\n**Richtige Antwort:** 2'), ['Goethe']);
  ist('Reihenfolge in Klammern', loes('Ordne die Schritte:\n( 3 ) Testen\n( 1 ) Verstehen\n( 2 ) Schreiben'), ['Verstehen|Schreiben|Testen']);
  ist('Antwort hinter der Frage', loes('1. Wer war der erste Staatskanzler? Karl Renner\n2. Wie hieß der Vertrag? Saint-Germain'), ['Karl Renner', 'Saint-Germain']);
  ist('Anweisung hinter der Frage ist keine Antwort', loes('1. Wer war das? Begründe deine Antwort.\n2. Was stimmt? Kreuze an.'), loes('1. Wer war das? Begründe deine Antwort.\n2. Was stimmt? Kreuze an.').map(() => ''));
  ist('Rechnungen mit Ergebnis', loes('Rechne im Kopf!\n\na) 7 · 8 = 56\nb) 9 · 6 = 54\nc) 12 · 12 = ____'), ['56', '54', '']);
  ist('Rechnungen zum Beurteilen bleiben', liesMaterial('Welche Rechnung ist richtig?\na) 7 · 8 = 56\nb) 9 · 6 = 55\nLösung: a').zeilen.map((z) => [z.antworten, z.richtig]), [['7 · 8 = 56|9 · 6 = 55', '7 · 8 = 56']]);
  ist('Ergebnis in Klammern', loes('Wandle um:\n2,5 km = ____ m (2500)\n3 h = ____ min (180)'), ['2500', '180']);
  ist('x = 5', liesMaterial('1. Löse: 3x + 5 = 20\nLösung: x = 5').zeilen.map((z) => [z.typ, z.richtig]), [['zahl', '5']]);
  ist('Lösungen ohne Nummer, durch Strichpunkt getrennt', loes('Das BIP steht für\n[ ] Bruttoinlandsprodukt\n[ ] Bankpapier\n\nInflation bedeutet\n[ ] steigende Preise\n[ ] sinkende Preise\n\nLösung: Bruttoinlandsprodukt; steigende Preise'), ['Bruttoinlandsprodukt', 'steigende Preise']);
  ist('Zahl unter der Frage', loes('Wie viel Prozent der Erde sind Wasser?\nca. 71 %'), ['71']);
  const { ohneWiederholtes } = m.werkstatt_dateien;
  ist('Kopf- und Fußzeilen im PDF', ohneWiederholtes(['GWB 2. Klasse, Landwirtschaft\n1. Was ist Milch?\nSeite 1 von 2', 'GWB 2. Klasse, Landwirtschaft\nAufgabe Nummer 34 stimmt.\nSeite 2 von 2', 'Aufgabe Nummer 35 stimmt.\nAussage\trichtig\tfalsch', 'x\nAussage\trichtig\tfalsch']), ['GWB 2. Klasse, Landwirtschaft\n1. Was ist Milch?\nSeite 1 von 2', 'Aufgabe Nummer 34 stimmt.', 'Aufgabe Nummer 35 stimmt.\nAussage\trichtig\tfalsch', 'x\nAussage\trichtig\tfalsch']);
  ist('Frage, Antwort, Falsch 1, Falsch 2', liesTabelle('Frage;Antwort;Falsch1;Falsch2\nHauptstadt von Italien?;Rom;Mailand;Turin').zeilen.map((z) => z.richtig), ['Rom']);
  ist('Kopf über Datumsspalte', liesTabelle('Ereignis\tDatum\nStaatsvertrag\t15.05.1955\nMauerfall\t1989-11-09\nEU-Beitritt\t01.01.1995').zeilen.map((z) => [z.frage, z.antworten]), [['Was gehört zusammen? Ereignis – Datum', 'Staatsvertrag = 15.05.1955|Mauerfall = 1989-11-09|EU-Beitritt = 01.01.1995']]);
  ist('Aussage und Lösung als zwei Spalten', wf('Aussage\tLösung\nWien liegt an der Donau.\trichtig\nGraz liegt am Inn.\tfalsch'), [['wahr_falsch', 'wahr'], ['wahr_falsch', 'falsch']]);
  ist('Leere Kästchen, dann eine Frage', liesMaterial('Richtig oder falsch? Kreuze an.\n\tR\tF\nFichten sind Nadelbäume.\t☐\t☐\nBuchen haben Bucheckern.\t☐\t☐\n\nWie heißt der höchste Baum?\nLösung: Mammutbaum').zeilen.map((z) => z.typ), ['wahr_falsch', 'wahr_falsch', 'lueckentext']);
  ist('Zehnerpotenz als Lösung', liesMaterial('1. Schreibe 100 als Zehnerpotenz.\nLösung: 10²').zeilen.map((z) => [z.typ, z.richtig]), [['lueckentext', '10²']]);
  ist('Datum, Uhrzeit, Hochzahl', [['15.5.1955', '15.05.1955'], ['8:00 Uhr', '08:00'], ['10^4', '10⁴'], ['10 hoch 4', '10⁴'], ['H2O', 'H₂O'], ['16.5.1955', '15.05.1955']].map(([e, l]) => pruefeWort(e, l) === 'richtig'), [true, true, true, true, true, false]);
  ist('Frage, A, B, C, Richtig', liesMaterial('Frage\tA\tB\tC\tRichtig\nWas bellt?\tHund\tKatze\tMaus\tA\nWie viele Beine hat eine Spinne?\t6\t8\t10\tB').zeilen.map((z) => [z.antworten, z.richtig]), [['Hund|Katze|Maus', 'Hund'], ['6|8|10', '8']]);
});
await teil('24 Bitte ansehen, durchgesehen, schon verteilt', async () => {
  const D = m.werkstatt_durchsicht, { bereinige } = m.aufgaben_quest;
  const { q, r } = mitText('1. Welche Stadt liegt an der Donau?\n- Linz *\n- Graz\n- Wie lang ist die Donau?\n2. Wie heißt die Hauptstadt?\n- Wien *\n- Graz');
  ist('übernommen', [r.neu, r.unsicher, D.zweifelhafte(q).length], [2, 1, 1]);
  const id = D.zweifelhafte(q)[0].id, wieder = bereinige(JSON.parse(JSON.stringify(q)));
  ist('bleibt beim Speichern', D.zweifel(wieder, id) === D.zweifel(q, id) && !!D.zweifel(q, id), true);
  ist('steht in der Datei', JSON.parse(alsDatei(q)).ansehen, q.ansehen);
  ist('nicht im Link', JSON.stringify(await entpacke(await packe(q))).includes('ansehen'), false);
  ist('fremde Kennung fällt weg', bereinige({ ...q, ansehen: { gibtsnicht: 'x' } }).ansehen, undefined);
  ist('nie geteilt', D.alteFassung(q), false);
  D.merkeGeteilt(q); ist('gerade geteilt', D.alteFassung(q), false);
  ist('nach dem Laden', D.alteFassung(bereinige(JSON.parse(JSON.stringify(q)))), false);
  D.bestaetige(q, id); ist('Bestätigen ändert nichts für die Klasse', [D.alteFassung(q), q.ansehen], [false, undefined]);
  q.zeilen[0].hinweis = 'Neu'; ist('geändert', D.alteFassung(q), true);
  q.zeilen[0].hinweis = ''; ist('zurückgeändert', D.alteFassung(q), false);
  q.gruss = 'Hallo'; ist('neuer Gruß', D.alteFassung(q), true);
});
await teil('25 Schlüssel, wie sie auf Blättern stehen', async () => {
  const L = (t) => liesMaterial(t).zeilen.map((z) => [z.typ, z.richtig || z.antworten]);
  const WF = 'wahr_falsch', MC = 'multiple_choice', LT = 'lueckentext', ZU = 'zuordnen';
  ist('Verbesserung im Schlüssel', L('Decide if the sentences are true or false. Correct the false ones.\n1. The Thames flows through London.\n2. Dublin is in Northern Ireland.\n3. Edinburgh is the capital of Scotland.\n\nAnswers: 1. true 2. false (Belfast) 3. true'), [[WF, 'wahr'], [WF, 'falsch'], [WF, 'wahr']]);
  ist('Verbesserung mit Strich', L('Richtig oder falsch?\n1. Rom liegt in Italien.\n2. Oslo liegt in Schweden.\nLösungen:\n1. richtig\n2. falsch – Oslo liegt in Norwegen'), [[WF, 'wahr'], [WF, 'falsch']]);
  ist('Haken und Kreuz im Kopf', L('Tick: right (✓) or wrong (✗)\n1. Tom lives in Leeds.\n2. Tom has a dog.'), [[WF, ''], [WF, '']]);
  ist('a) b) unter richtig/falsch', L('Kreise ein: richtig (r) oder falsch (f)?\na) Tom lives in Leeds.\nb) Tom has a dog.\nLösung: a) r  b) f'), [[WF, 'wahr'], [WF, 'falsch']]);
  ist('T F ohne Schrägstrich', liesMaterial('1. Vienna is in Hungary. T F\n2. Graz is bigger than Linz. T F\nKey: 1F 2T').zeilen.map((z) => [z.frage, z.richtig]), [['Vienna is in Hungary.', 'falsch'], ['Graz is bigger than Linz.', 'wahr']]);
  ist('Schlüssel ohne Überschrift', L('Exercise 1: Fill in in or at.\n1. He lives ___ Graz.\n2. School starts ___ 8.\n\nExercise 2: True or false?\n1. Rome is in Italy.\n2. Oslo is in Sweden.\n\nEx 1: 1 in, 2 at\nEx 2: 1 T, 2 F'), [[LT, 'in'], [LT, 'at'], [WF, 'wahr'], [WF, 'falsch']]);
  ist('eine Aufgabe, nur ein Buchstabe', L('1. Which sentence is wrong?\na) She goes home.\nb) She go home.\nKey: b'), [[MC, 'She go home.']]);
  ist('eine Aufgabe, 1a', L('1. Rom liegt in\na) Italien\nb) Spanien\nLösung: 1a'), [[MC, 'Italien']]);
  ist('eine Aufgabe, Auswahl hinter der Frage', L('1. Welcher Fluss fließt durch Graz? Donau / Mur\nLösung: 1 Mur'), [[MC, 'Mur']]);
  ist('eine Aufgabe, Datum', L('1. Wann ist der österreichische Nationalfeiertag?\nLösung: 26. Oktober'), [[LT, '26. Oktober']]);
  ist('Auswahl mitten unter Aussagen', L('True or false?\n1. Dublin is the capital of Ireland.\n2. Norway is a member of the EU.\n\n3. The capital of Portugal is ...\na) Porto\nb) Lisbon\nc) Faro\n\n4. Last summer we ______ (go) to Italy.\n\nKey: 1 T, 2 F, 3 b, 4 went'), [[WF, 'wahr'], [WF, 'falsch'], [MC, 'Lisbon'], [LT, 'went']]);
  ist('lange Vokabelzeile', L('Vokabel Unit 5\nto borrow – ausborgen, (sich) leihen\nto lend - verleihen\nexpensive – teuer\nwell-known – bekannt'), [[ZU, 'to borrow = ausborgen, (sich) leihen|to lend = verleihen|expensive = teuer|well-known = bekannt']]);
  ist('had und be sind Wörter', L("Fill in: be, had, bad\n1. He will ___ late.\n2. She ___ a dog.\n3. That is ___ news.\nKey: 1 be, 2 had, 3 bad\n"), [[LT, 'be'], [LT, 'had'], [LT, 'bad']]);
  ist('1ac neben 2 had', L("1. Welche Flüsse liegen in Österreich?\na) Mur\nb) Seine\nc) Inn\n2. She ___ a cat.\nKey: 1ac, 2 had\n"), [[MC, 'Mur|Inn'], [LT, 'had']]);
  ist('Schlüssel in Klammern', L("Prepositions of time\nFill in: in / on / at\n\n1. My birthday is ___ June.\n2. We have PE ___ Mondays.\n3. The film starts ___ 8 o'clock.\n4. I was born ___ 2012.\n\n(1 in, 2 on, 3 at, 4 in)\n"), [[LT, 'in'], [LT, 'on'], [LT, 'at'], [LT, 'in']]);
  ist('Lösung: a, b, c unter drei Lücken', L("Irregular verbs\n\n1. write - ______ - written\n2. ______ - began - begun\n3. take - took - ______\n\nLösung: wrote, begin, taken\n"), [[LT, 'wrote'], [LT, 'begin'], [LT, 'taken']]);
  ist('Task 2: much, many', L("Task 1: Choose T (true) or F (false).\n1. A triangle has three sides. T/F\n2. A square has five sides. T/F\n\nTask 2: Put in much or many.\n1. How ____ money do you have?\n2. How ____ friends do you have?\n\nAnswers\nTask 1: T, F\nTask 2: much, many\n"), [[WF, 'wahr'], [WF, 'falsch'], [LT, 'much'], [LT, 'many']]);
  ist('Nummer außen, a) innen, 2 1c', L("Unit 5: Healthy living\n\n1 Complete the sentences with the words from the box.\n\nexercise   vegetables   sleep   water\n\na) You should eat more ____________.\nb) Drink at least two litres of ____________ a day.\nc) Teenagers need nine hours of ____________.\nd) Regular ____________ keeps you fit.\n2 Match the sentence halves.\n\n1 If you eat too much sugar,\ta you will feel tired.\n2 If you do not sleep enough,\tb you may get fit.\n3 If you exercise,\tc your teeth will suffer.\n4 If you drink water,\td you stay hydrated.\n\n3 True or false? Tick the correct box.\n\n\tTrue\tFalse\nApples are vegetables.\t☐\t☒\nWater has no calories.\t☒\t☐\nSugar is good for your teeth.\t\tx\n\nKey: 1 a) vegetables b) water c) sleep d) exercise; 2 1c, 2a, 3b, 4d\n").map(([t, r]) => [t, r.split('|')[0]]), [[LT, 'vegetables'], [LT, 'water'], [LT, 'sleep'], [LT, 'exercise'], [ZU, 'If you eat too much sugar, = your teeth will suffer.'], [WF, 'falsch'], [WF, 'wahr'], [WF, 'falsch']]);
  ist('Nummer außen und innen', L("1 Choose the correct form.\n1 She go / goes to school.\n2 They is / are late.\n\n2 Put the verbs into the past simple.\n1 We ______ (see) a film.\n2 I ______ (have) a cold.\n\nAnswers:\n1 1 goes 2 are\n2 1 saw 2 had\n"), [[MC, 'goes'], [MC, 'are'], [LT, 'saw'], [LT, 'had']]);
  ist('jede Übung behält ihre Anweisung', liesMaterial("Exercise 1: Write the opposite.\n1. cheap ↔ ______\n2. early ↔ ______\n\nExercise 2: Write the plural.\n1. child - ______\n2. mouse - ______\n\nExercise 3: Put in much or many.\n1. How ____ money?\n2. How ____ friends?\n\nExercise 4: Choose the correct answer.\n1. The Thames is a\na) river\nb) lake\n\nKey\nEx 1: 1 expensive, 2 late\nEx 2: 1 children, 2 mice\nEx 3: 1 much, 2 many\nEx 4: 1a\n").zeilen.map((z) => z.frage.split('\n')[0]), ['Write the opposite.', 'Write the opposite.', 'Write the plural.', 'Write the plural.', 'Put in much or many.', 'Put in much or many.', 'The Thames is a']);
  const e1 = liesMaterial("Kreuze die richtige Antwort an.\n\n1. Rom liegt in\na) Italien\nb) Spanien\n2. Wien liegt in\na) Ungarn\nb) Österreich\n\nLösung: 1a, 2b\n"); ist('„Kreuze die richtige Antwort an.“ ist kein Rest', [e1.hinweise.length, e1.rest(() => true)], [0, '']);
  ist('zwei Formen, der Schlüssel sagt die Länge', L("Circle the correct form.\n1. I saw / have seen him yesterday.\n2. She has lived / lived here since 2010.\n3. We didn't go / haven't gone there yet.\n4. He is / are tall.\n5. They used to live / lived in Rome.\nKey: 1 saw, 2 has lived, 3 haven't gone, 4 is, 5 lived"), [[MC, 'saw'], [MC, 'has lived'], [MC, "haven't gone"], [MC, 'is'], [MC, 'lived']]);
  ist('zwei Formen, ganze Auswahl', liesMaterial("Circle the correct form.\n1. I saw / have seen him yesterday.\n2. He is / are tall.\nKey: 1 saw, 2 is").zeilen.map((z) => z.antworten), ['saw|have seen', 'is|are']);
  ist('umgebrochener Satz bleibt ganz', liesMaterial('1. Wien liegt an der Donau – das ist der längste\nFluss, der durch Österreich fließt – und heißt auf Latein ______.\nLösung: Vindobona').zeilen.length, 1);
});
await teil('26 „Not given“: drei Antworten zur Auswahl', () => {
  const kurz = (t) => liesMaterial(t).zeilen.map((x) => { const y = x.zeile ?? x; return `${y.typ}:${y.antworten}:${y.richtig}`; }), en = 'multiple_choice:True|False|Not given:', de = 'multiple_choice:Richtig|Falsch|Nicht im Text:';
  ist('Schlüssel in einer Zeile', kurz('True/False/Not given\n1. Tom likes tea.\n2. Tom has a dog.\nKey: 1 True 2 Not given'), [`${en}True`, `${en}Not given`]);
  ist('Abkürzungen', kurz('Are the statements true (T), false (F) or not given (NG)?\n1. Tom likes tea. ____\n2. Tom has a dog. ____\nKey: 1. NG, 2. F'), [`${en}Not given`, `${en}False`]);
  ist('Schlüssel Zeile für Zeile', kurz('True / False / Not Given\n1. Tom likes tea.\n2. Tom has a dog.\nAnswers\n1. False\n2. Not given'), [`${en}False`, `${en}Not given`]);
  ist('Deutsch mit Beistrich, Lösung in Klammer', kurz('Richtig, falsch oder nicht im Text?\n1. Wien liegt an der Donau. (richtig)\n2. Wien hat 23 Bezirke. (nicht im Text)'), [`${de}Richtig`, `${de}Nicht im Text`]);
  ist('ohne Schlüssel bleibt die Lösung offen', kurz('True / False / Not given\n1. Tom likes tea.\n2. Tom has a dog.'), [en, en]);
  ist('nur richtig oder falsch bleibt, wie es war', kurz('True or false?\n1. Tom likes tea.\n2. Tom has a dog.\nKey: 1 T, 2 F'), ['wahr_falsch::wahr', 'wahr_falsch::falsch']);
  const halb = liesMaterial('True / False / Not given\n1. Tom likes tea.\n2. Tom has a dog.\nKey: 1 T'); ist('halber Schlüssel wird gemeldet', halb.zeilen.length > 0 || halb.hinweise.length > 0, true);
});

await teil('27 Abnahme: Rest des Schlüssels, Einheiten, Anweisung über den Lücken', () => {
  const L = (t) => liesMaterial(t).zeilen.map((z) => [z.typ, z.richtig]), kopf = (t) => liesMaterial(t).zeilen.map((z) => z.frage.split('\n')[0]), LT = 'lueckentext', soll1 = [[LT, 'went'], [LT, 'ate'], [LT, 'Do'], [LT, 'Does'], ['zahl', '7']];
  const b1 = '1. Complete the sentences.\na) He ______ (go) home.\nb) They ______ (eat) pizza.\n\n2. Complete the questions.\na) ______ you like tea?\nb) ______ she like tea?\n\n3. How many days are there in a week?\n\nKey:\n';
  ist('Frage 3 nach zwei Übungen mit a) b)', L(`${b1}1. a) went b) ate\n2. a) Do b) Does\n3. 7`), soll1);
  ist('… in einer Zeile', L(`${b1}1. a) went b) ate 2. a) Do b) Does 3. 7`), soll1);
  ist('Rom gehört nicht zu Trockenzeit', L('1. Ergänze die fehlenden Begriffe.\na) Die regenreichste Klimazone liegt am _________.\nb) In der Savanne wechseln sich Regenzeit und __________ ab.\n\n2. Kreuze an: Welche Stadt liegt in der Subtropenzone?\n☐ Oslo\n☐ Rom\n☐ Reykjavik\n\n3. Wie viele Meter hoch ist der Großglockner?\n\nLösungen:\n1. a) Äquator b) Trockenzeit\n2. Rom\n3. 3798'), [[LT, 'Äquator'], [LT, 'Trockenzeit'], ['multiple_choice', 'Rom'], ['zahl', '3798']]);
  const e = liesMaterial('1. Wie hoch ist der Großglockner? ____________\n2. Wie viele Meter sind 4 cm auf einer Karte im Maßstab 1:50 000? ____________\n3. Wie viel Prozent der Erdoberfläche sind Wasser? ____________\n\nLösungen: 1. 3798 m, 2. 2000 m, 3. 71 %');
  ist('Schreibstrich hinter der Frage, Einheit im Schlüssel', [e.zeilen.map((z) => [z.typ, z.richtig]), e.hinweise.length], [[['zahl', '3798'], ['zahl', '2000'], ['zahl', '71']], 1]);
  const { pruefeLuecke: p } = m.aufgaben_antwort;
  ist('Einheit als Wort oder Zeichen', [p('2000 Meter', '2000 m', '', ''), p('71 Prozent', '71 %', '', ''), p('71%', '71 %', '', ''), p('2000 km', '2000 m', '', ''), p('2001 m', '2000 m', '', '')], ['richtig', 'richtig', 'richtig', 'falsch', 'falsch']);
  ist('Einheit fehlt', [p('3798', '3798 m', 'Der Berg ist ___ hoch.', 'hoch.'), p('2000', '2000 m', 'Wie viele Meter sind das: ___', ''), p('2500 m', '2500', '2,5 km = ___ m', ' m'), p('2500 km', '2500', '2,5 km = ___ m', ' m'), p('3', '3 cats', '___', '')], ['einheit', 'richtig', 'richtig', 'falsch', 'falsch']);
  for (const [n, a] of [['Exercise 3', 'Choose will or going to.'], ['Exercise 5', 'Circle the correct word: much or many.'], ['Exercise 3', 'Choose the right preposition: in, on or at.'], ['Übung 2', 'Wähle den richtigen Begriff: Import oder Export.'], ['Exercise 4', 'Opposites']])
    ist(`„${a}“ bleibt stehen`, kopf(`${n}: ${a}\n1. One ____ two.\n2. Three ____ four.\nKey: 1. und 2. oder`), [a, a]);
  ist('„Choose the opposite.“ ohne Nummer', kopf('Choose the opposite.\n1. hot ____\n2. early ____\nKey: 1. cold 2. late'), ['Choose the opposite.', 'Choose the opposite.']);
  ist('Auswahl bleibt Auswahl', L('1. Choose the correct answer.\na) Inn\nb) Donau\nKey: 1b'), [['multiple_choice', 'Donau']]);
  ist('„Tick the correct answer: Which …?“', L('1. Tick the correct answer: Which one is an animal?\n☐ dog\n☐ car\n☐ pen\n2. Choose the right answer: Who wrote Hamlet?\na) Keats\nb) Shakespeare\nKey: 1. dog 2. b'), [['multiple_choice', 'dog'], ['multiple_choice', 'Shakespeare']]);
});

await teil('28 Fünf Einlesefehler', async () => {
  const lies = (t) => liesMaterial(t.replaceAll('|', '\t')), L = (t) => lies(t).zeilen.map((z) => (z.typ === 'zuordnen' ? z.antworten : z.richtig)), F = (t) => lies(t).zeilen.map((z) => z.frage), offen = (t) => [...lies(t).unsicher.keys()];
  // Zuordnen: Nummer und Buchstabe in eigenen Spalten; ohne Schlüssel bestätigt die Lehrkraft, und die Meldung sagt das auch
  const vier = 'Match.\n1|airport|a|you borrow books here\n2|library|b|planes land here\n3|bakery|c|you buy bread here', paare = ['airport = planes land here|library = you borrow books here|bakery = you buy bread here'];
  ist('Tabelle mit vier Spalten', L(`${vier}\n\nKey: 1b, 2a, 3c`), paare);
  ist('Buchstaben in anderer Reihenfolge', L('Match.\n1|airport|b|planes land here\n2|library|a|you borrow books here\n\nKey: 1b, 2a'), ['airport = planes land here|library = you borrow books here']);
  const g = lies('Match the German words.\nEnglish|Deutsch\ndog|Hund\ncat|Katze\nbird|Vogel');
  ist('Tabelle unter der Anweisung: Paare da, Bestätigung offen', [g.zeilen[0].antworten, g.zeilen[0].richtig, /gemischt/.test(g.hinweise[0].text), g.hinweise.length], ['dog =|cat =|bird =', 'Hund|Katze|Vogel', true, 1]);
  ist('Halbe Paare bleiben ein Mangel', /mindestens zwei/.test(m.aufgaben_pruefen.maengel(Z({ typ: 'zuordnen', frage: 'x', antworten: 'a = |b = 2' })).join()), true);
  // „1. a)“ in einer Zeile
  const eins = '1. a) 2,5 · 2,5 = ____\nb) 1,3 · 3,5 = ____';
  for (const k of ['Lösungen: 1. a) 6,25  b) 4,55', 'Lösungen:\n1a) 6,25\n1b) 4,55', 'Lösungen: 1a: 6,25, 1b: 4,55']) ist(`1. a) Rechnung, ${JSON.stringify(k)}`, L(`${eins}\n\n${k}`), ['6,25', '4,55']);
  ist('… zwei solche Nummern', L(`${eins}\n2. a) 12 : 4 = ____\n   b) 15 : 3 = ____\n\nLösungen: 1. a) 6,25 b) 4,55 2. a) 3 b) 5`), ['6,25', '4,55', '3', '5']);
  ist('… die Nummer steht nicht in der Frage', F(eins), ['2,5 · 2,5 = ___', '1,3 · 3,5 = ___']);
  ist('… echte Auswahl bleibt Auswahl', lies('1. a) Rom b) Mailand c) Turin\n2. a) Wien b) Graz c) Linz').zeilen.map((z) => z.typ), ['multiple_choice', 'multiple_choice']);
  // Wortkasten: Die Schreibung im Kasten gilt
  const saetze = '1. ____ it was raining, we went out.\n2. We stayed ____ it was fun.\n3. It was late. ____, we stayed.\n\nKey: 1 Although 2 because 3 However', kasten = (z) => [z.richtig, z.antworten.split('|').sort().join()];
  for (const a of ['Fill in the words.', 'Fill in the gaps with words from the box.']) ist(`Kasten klein, Schlüssel groß: ${a}`, lies(`${a}\nalthough, however, because\n${saetze}`).zeilen.map(kasten), [['although', 'although,because,however'], ['because', 'although,because,however'], ['however', 'although,because,however']]);
  ist('Stehen beide im Kasten, gilt der Schlüssel', L('Setze ein.\nWien, Graz, laufen, Laufen\n1. Wir ____ gern.\n2. Das ____ macht Spaß.\n\nLösungen: 1. laufen 2. Laufen'), ['laufen', 'Laufen']);
  // Gemischter Schlüssel
  const blatt4 = '1. Was ist die Hauptstadt von Österreich?\na) Graz\nb) Wien\nc) Linz\n2. Welche Länder grenzen an Österreich?\na) Italien\nb) Spanien\nc) Ungarn\n3. Österreich hat ____ Bundesländer. Die Hauptstadt ist ____.\n4. Die Donau fließt durch Wien. (richtig/falsch)\n5. Wie viele Planeten hat das Sonnensystem?\n\nLösungen: ', soll4 = ['Wien', 'Italien|Ungarn', 'neun|Wien', 'wahr', '8'];
  for (const k of ['1b, 2a, 2c, 3: neun / Wien, 4 richtig, 5: 8', '1b; 2a, 2c; 3: neun / Wien; 4: richtig; 5: 8', '\n1b\n2a, 2c\n3 neun / Wien\n4 richtig\n5 8', '1b, 2a, 2c, 3. neun / Wien, 4. richtig, 5. 8']) ist(`Gemischt ${JSON.stringify(k)}`, [L(blatt4 + k), offen(blatt4 + k)], [soll4, [2]]);
  const teile4 = '1. Setze ein.\na) She ____ home.\nb) They ____ a film.\n2. Welche Stadt?\na) Graz\nb) Wien\n3. Wie viele Planeten gibt es?\n\nLösungen: ';
  ist('Teilaufgaben, Buchstabe, Zahl', [L(`${teile4}1a: went, 1b: saw, 2b, 3: 8`), offen(`${teile4}1a: went, 1b: saw, 2b, 3: 8`)], [['went', 'saw', 'Wien', '8'], []]);
  const cm = '1. Wandle um.\na) 300 cm = ____\nb) 200 cm = ____\n2. Hauptstadt von Italien?\n3. Fluss in Wien?\n\nLösungen: ';
  ist('Zahl mit Einheit ist keine Nummer', [L(`${cm}1a 3 m, 1b 2 m, 2 Rom, 3 Donau`), L(`${cm}1a 3 cm, 1b 2 cm, 2 Rom, 3 Donau`)], [['3 m', '2 m', 'Rom', 'Donau'], ['3 cm', '2 cm', 'Rom', 'Donau']]);
  ist('Zwei Lücken, Zahlen als Lösung', L('1. Setze ein.\na) Es gibt ____ und ____.\nb) Es ist ____.\n2. Hauptstadt von Italien?\n\nLösungen: 1a: 1, 2; 1b: 5; 2: Rom'), ['1|2', '5', 'Rom']);
  const tee = 'Exercise 1: Complete the questions.\na) ____ you like fish?\nb) ____ she live here?\n\n3. Where do penguins live?\n\nKey: 1a Do 1b Does 3 Antarctica';
  ist('Ohne Trennzeichen: gelesen, aber zum Ansehen', [L(tee), offen(tee)], [['Do', 'Does', 'Antarctica'], [0, 1, 2]]);
  // Frage nach a) und b)
  for (const luft of ['\n', '\n\n']) for (const kopf of ['Complete the sentences.', '1. Complete the sentences.', 'Exercise 1: Complete the sentences.'])
    ist(`Frage nach b) ${JSON.stringify(kopf + luft)}`, F(`${kopf}\na) She ____ home.\nb) They ____ a film.${luft}Where do penguins live?\na) Antarctica *\nb) Arctic`), ['Complete the sentences.\nShe ___ home.', 'Complete the sentences.\nThey ___ a film.', 'Where do penguins live?']);
  ist('Umgebrochener Satz bleibt bei b)', F('1. Setze ein.\na) Sie ____ viel.\nb) Er ____ gern im Garten seiner\nOma mit Freunden.').map((s) => /Oma/.test(s)), [false, true]);
});

console.log(fehler ? `${fehler} Fehler, ${gut} gut` : `Alles gut (${gut} Prüfungen)`);
process.exit(fehler ? 1 : 0);
