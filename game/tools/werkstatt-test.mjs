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
const module = ['aufgaben/antwort', 'aufgaben/pruefen', 'aufgaben/quest', 'aufgaben/packen', 'aufgaben/lesen', 'aufgaben/beispiel', 'aufgaben/daten', 'aufgaben/sheet', 'werkstatt/material', 'mitnehmen', 'i18n', ...['aufgaben/zahl', 'aufgaben/adresse', 'werkstatt/zahlfeld'].filter(da)];
await build({
  stdin: { contents: module.map((m) => `export * as ${m.replace('/', '_')} from '${src}/${m}.ts';`).join('\n'), resolveDir: spiel, loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: aus, logLevel: 'error', nodePaths: [join(spiel, 'node_modules')], define: { 'import.meta.env': '{"BASE_URL":"./"}' },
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
console.log(fehler ? `${fehler} Fehler, ${gut} gut` : `Alles gut (${gut} Prüfungen)`);
process.exit(fehler ? 1 : 0);
