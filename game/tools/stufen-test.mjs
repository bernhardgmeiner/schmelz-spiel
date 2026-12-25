// Prüft die Schulstufen im Abenteuer ohne Browser: gleiche Plätze in beiden Stufen, nichts geht beim Wechsel verloren, Codes bleiben lesbar.
// Start im Ordner game: node tools/stufen-test.mjs
import { build } from 'esbuild';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const spiel = resolve(fileURLToPath(import.meta.url), '../..'), src = join(spiel, 'src').replace(/\\/g, '/');
const speicher = new Map(), alles = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : alles), apply: () => alles, construct: () => alles, set: () => true });
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, String(v)), removeItem: (k) => speicher.delete(k) } });
Object.assign(globalThis, { document: alles, addEventListener: () => {}, location: { search: '', hash: '', href: 'http://x/' }, matchMedia: () => ({ matches: false }) });
const aus = join(tmpdir(), `schmelz-stufen-test-${process.pid}.mjs`);
const module = ['aufgaben/daten', 'aufgaben/stufe', 'aufgaben/pruefen', 'fortschritt', 'mitnehmen', 'code', 'kern/stand', 'spiel/orte'];
await build({ stdin: { contents: module.map((m) => `export * as ${m.replace('/', '_')} from '${src}/${m}.ts';`).join('\n'), resolveDir: spiel, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: aus, logLevel: 'error', nodePaths: [join(spiel, 'node_modules')], define: { 'import.meta.env': '{"BASE_URL":"./"}' } });
const m = await import(pathToFileURL(aus)); rmSync(aus);
const { leseCsv, leseAufgaben, aufgabenFuerPaket } = m.aufgaben_daten, { fuerStufe } = m.aufgaben_stufe, { Fortschritt } = m.fortschritt, { spielCode, liesSpielCode, spielDatei, liesSpielDatei, uebernimmStand } = m.mitnehmen, { stand } = m.kern_stand;

let fehler = 0, gut = 0;
const ist = (name, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) gut++; else { fehler++; console.log(`FEHLT  ${name}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`); } };
const zeilen = leseCsv(readFileSync(join(spiel, 'public/daten/aufgaben.csv'), 'utf8')), { aufgaben, warnungen } = leseAufgaben(zeilen), alle = aufgabenFuerPaket(aufgaben, 'abenteuer');
const dialoge = new Set(leseCsv(readFileSync(join(spiel, 'public/daten/dialoge.csv'), 'utf8')).map((z) => z.dialog));
const nie = () => false, plaetze = (l) => l.map((a) => a.ort).sort(), wahl = (s, g = nie) => fuerStufe(alle, s, g);

ist('Tabelle ohne Warnungen', warnungen, []);
for (const z of zeilen) ist(`${z.id} vollständig`, m.aufgaben_pruefen.maengel(z, dialoge), []);
for (const a of alle) {
  ist(`${a.id}: Platz bekannt`, Object.hasOwn(m.spiel_orte.PLAETZE, a.ort), true);
  if (/\.\w+$/.test(a.medien)) ist(`${a.id}: Bild oder Ton da`, existsSync(join(spiel, 'public/medien', a.medien)), true);
  if (a.stufe) ist(`${a.id}: nur im Abenteuer oder Fassung von früher`, a.pakete.length === 1 || alle.find((x) => x.ort === a.ort) === a, true);
}
// Englische Fassung: jede deutsche Aufgabe hat eine, und ihre Lösung zeigt auf dieselbe Antwort wie im Deutschen
for (const a of aufgaben.filter((x) => x.sprache === 'de')) {
  const e = m.aufgaben_daten.inSprache(a, 'en'), n = (s) => s.split(/_{3,}/).length;
  ist(`${a.id}: englisch vollständig`, !!(a.en?.titel && a.en.frage && a.en.hinweis && a.en.wissen), true);
  ist(`${a.id}: gleich viele Antworten`, [e.antworten.length, e.richtig.length, n(e.frage), e.id, e.punkte], [a.antworten.length, a.richtig.length, n(a.frage), a.id, a.punkte]);
  if (a.antworten.length && a.richtig.length) ist(`${a.id}: gleiche Lösung`, e.richtig.map((r) => e.antworten.indexOf(r)), a.richtig.map((r) => a.antworten.indexOf(r)));
  if (a.antworten.length) ist(`${a.id}: alles ist richtig wählbar`, e.richtig.every((r) => e.antworten.includes(r)) && new Set(e.antworten).size === e.antworten.length, true);
  if (/\.\w+$/.test(e.medien)) ist(`${a.id}: englisches Bild da`, existsSync(join(spiel, 'public/medien', e.medien)), true);
}
ist('gleiche Plätze', plaetze(wahl('unter')), plaetze(wahl('ober')));
ist('gleiche Plätze ohne Stufe', plaetze(wahl('')), plaetze(wahl('ober')));
ist('jeder Platz einmal', new Set(plaetze(wahl('unter'))).size, wahl('unter').length);
ist('ohne Stufe: in der Reihenfolge der Tabelle', wahl('').map((a) => a.id), alle.slice(0, wahl('').length).map((a) => a.id));
for (const [a, b] of [['unter', 'ober'], ['ober', 'unter'], ['', 'unter'], ['', 'ober']]) {
  // Jede zweite Station gelöst, dann wechseln: gleiche Plätze, alles Gelöste noch da
  const vorher = wahl(a), da = new Set(vorher.filter((_, i) => i % 2).map((x) => x.id)), nachher = wahl(b, (id) => da.has(id));
  ist(`Wechsel ${a || 'früher'} → ${b}: Plätze`, nachher.map((x) => x.ort), vorher.map((x) => x.ort));
  ist(`Wechsel ${a || 'früher'} → ${b}: Gelöstes`, nachher.filter((x) => da.has(x.id)).length, da.size);
  ist(`Wechsel ${a || 'früher'} → ${b}: Offenes in der neuen Stufe`, nachher.every((x) => da.has(x.id) || !x.stufe || x.stufe === b), true);
}
// Spielstand mitnehmen: Code und Datei, gemischte Fassungen, angesehene Lösungen
for (const stufe of ['unter', 'ober', '']) {
  const f = new Fortschritt('abenteuer', alle), l = wahl(stufe); stand.stufe = stufe;
  l.forEach((a, i) => { if (i % 5 < 3) f.loese(a, i % 5 === 2 ? 4 : i % 5 + 1, i % 10 === 2); else if (i % 5 === 3) f.merkeFehler(a.id, 2); });
  if (stufe === 'unter') f.loese(alle.find((a) => a.stufe === 'ober' && !l.some((b) => b.ort === a.ort && (f.istGeloest(b.id) || f.fehlversuche(b.id)))), 2);
  const soll = JSON.stringify([Object.entries(f.geloest).sort(), Object.entries(f.offeneFehler).sort()]), text = spielCode('abenteuer', alle, f), datei = spielDatei('abenteuer', f);
  for (const [art, r] of [['Code', liesSpielCode(text, 'abenteuer', alle)], ['Datei', liesSpielDatei(datei, 'abenteuer', alle)]]) {
    ist(`${art} ${stufe || 'früher'}: Stufe`, r.stand?.stufe, stufe);
    ist(`${art} ${stufe || 'früher'}: Stand`, JSON.stringify([Object.entries(r.geloest).sort(), Object.entries(r.fehler).sort()]), soll);
  }
  speicher.clear();
}
// Die neuen Räume seit 3.3 kommen im Code und in der Datei mit
{
  const da = ['atrium', 'hartplatz', 'speise', 'klasse1b'], f = new Fortschritt('abenteuer', alle); stand.besucht = [...da];
  ist('neue Räume im Code', JSON.stringify(liesSpielCode(spielCode('abenteuer', alle, f), 'abenteuer', alle).stand?.besucht), JSON.stringify(da));
  ist('neue Räume in der Datei', JSON.stringify(liesSpielDatei(spielDatei('abenteuer', f), 'abenteuer', alle).stand?.besucht), JSON.stringify(da));
  stand.besucht = []; speicher.clear();
}
// Ein Code aus Version 3.0 (vor den Stufen): Stationen da, keine Stufe, unklar ob angesehen
{
  const [alt, ids] = JSON.parse(readFileSync(join(spiel, 'tools/stufen-test-alt.json'), 'utf8')), r = liesSpielCode(alt, 'abenteuer', alle);
  ist('alter Spielcode: Stationen', Object.fromEntries(Object.entries(r.geloest).map(([k, v]) => [k, v.versuche])), ids);
  ist('alter Spielcode: Stufe', r.stand.stufe, '');
  ist('alter Spielcode: keine neuen Räume', r.stand.besucht.some((x) => ['verteiler', 'speise', 'nachmittag', 'verteilerw', 'klasse1a', 'klasse1b'].includes(x)), false);
  ist('alter Spielcode: Lösung unklar', Object.values(r.geloest).every((x) => x.gezeigt === undefined), true);
  uebernimmStand(r, new Fortschritt('abenteuer', alle)); ist('nach dem Laden: heutige Aufgaben', stand.stufe, '');
}
{
  const c = { paket: 'abenteuer', kuerzel: 'ab', datum: '2026-12-24', loesungen: [['en-01', 10, 1], ['ma-u-01', 3, 0]], stufe: 'unter', offen: [['de-01', 2]] };
  ist('Abschlusscode', m.code.leseCode(m.code.erzeugeCode(c)), { inhalt: c, echt: true });
}
console.log(fehler ? `${fehler} Fehler, ${gut} gut` : `Alles gut (${gut} Prüfungen)`); process.exit(fehler ? 1 : 0);
