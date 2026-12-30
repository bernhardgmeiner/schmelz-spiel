// Quest-Werkstatt: Lehrkräfte machen aus eigenem Material eine Quest.
// Startansicht mit gespeicherten Quests, dann drei Schritte: Material, Quest, Weitergeben.

import { NAME } from './name';
import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './stil.css';
import './seite.css';
import './werkstatt.css';
import { BEISPIEL } from './aufgaben/beispiel';
import { ENTWURF, ladeEntwurf } from './aufgaben/daten';
import { liesText } from './aufgaben/lesen';
import { alsDatei, entpacke, leseDatei, linkTeil, QuestFehler } from './aufgaben/packen';
import { bereinige, bereinigeZeilen, GRENZEN, leereQuest, neueKennung, type Quest } from './aufgaben/quest';
import { alle, entferne, hole, lege } from './aufgaben/speicher';
import { beiSprachwechsel, l, sprache, t } from './i18n';
import { el, frage, knopf, meldung, oeffneFenster } from './ui/dom';
import { maleLeiste } from './ui/leiste';
import { ablage, abwurf, aufgabenZahl, bereiteVor, eingefuegt, gemerkterText, liesMitMeldung, meldeDatei, PLATZHALTER, type Weg, meldeUebernommen, merkeStart, START, schrittMaterial, restUnveraendert, textUngesichert, uebernimmOffenes, vergissText, ziehTextUm } from './werkstatt/material';
import { formularGeaendert } from './werkstatt/formular';
import { schrittQuest, schrittWeitergeben } from './werkstatt/weitergeben';

const T = (de: string, en: string) => l({ de, en });
const seite = document.getElementById('werkstatt')!;

// ---------- Zustand ----------
let quest: Quest | null = null, schritt = 1, speicherGeht = true, uhr = 0;
const anzeige = el('span', 'gespeichert');
/** Fassung, die dieser Tab zuletzt gelesen oder geschrieben hat: Steht im Speicher eine andere, war ein zweiter Tab am Werk */
let gesehen = 0, reihe: Promise<unknown> = Promise.resolve();
/** Quests, die der Browser nicht speichern konnte. Sie bleiben in der Übersicht, solange die Seite offen ist. */
const nurHier = new Map<string, Quest>(), fassungVon = new Map<string, number>();
const hatInhalt = (q: Quest) => !!(q.zeilen.length || q.titel || q.gruss || q.schluss || q.tabelle || gemerkterText(q.id).trim());
const holeQuest = async (id: string) => nurHier.get(id) ?? await hole('bibliothek', id).catch(() => null);

function merke() {
  clearTimeout(uhr);
  if (!quest) return;
  quest.geaendert = Date.now();
  anzeige.textContent = '';
  uhr = window.setTimeout(() => void sichere(), 250);
}
const sichere = () => { clearTimeout(uhr); uhr = 0; return (reihe = reihe.then(schreibe)); };
async function schreibe() {
  const q = quest;
  if (!q) return;
  try {
    const da = await hole('bibliothek', q.id);
    if (da && da.geaendert !== gesehen) {
      const alt = q.id; q.id = neueKennung(); ziehTextUm(alt, q.id); q.titel = kopieName(q.titel); if (q === quest) zeige();
      meldung(T('In zwei Fenstern geändert', 'Changed in two windows'), T('Diese Fassung ist jetzt eine eigene Kopie. Die andere bleibt, wie sie ist.', 'This version is now a separate copy. The other one stays as it is.'));
    }
    const fassung = structuredClone(q);
    await lege('bibliothek', fassung); gesehen = fassung.geaendert; nurHier.delete(q.id);
    speicherGeht = true; anzeige.textContent = T('In diesem Browser gespeichert', 'Saved in this browser');
  } catch {
    if (hatInhalt(q)) { nurHier.set(q.id, q); fassungVon.set(q.id, gesehen); }
    if (speicherGeht) meldung(T('Speichern geht hier nicht', 'Saving does not work here'), T('Lade deine Quest in Schritt 3 als Datei herunter, bevor du die Seite schließt.', 'Download your quest as a file in step 3 before you close the page.'));
    speicherGeht = false; anzeige.textContent = T('Nicht gespeichert', 'Not saved');
  }
}
addEventListener('visibilitychange', async () => {
  if (document.hidden) { if (uhr) void sichere(); return; }
  // Zurück aus einem anderen Tab: Hat der weitergeschrieben und dieser nicht, gilt die neue Fassung
  const q = quest;
  if (!q || uhr || nurHier.has(q.id)) return;
  await reihe;
  const da = await hole('bibliothek', q.id).catch(() => null);
  if (da && da.geaendert > gesehen && quest === q && !uhr && !document.querySelector('.fenster')) { quest = da; gesehen = da.geaendert; zeige(); }
});

// Schließen oder Neuladen: Der Browser fragt nach, wenn etwas nur in dieser Seite steht
addEventListener('beforeunload', (e) => {
  if (uhr) void sichere();
  if (!nurHier.size && !textUngesichert() && !formularGeaendert()) return;
  e.preventDefault(); e.returnValue = '';
});

/** neu: eigener Eintrag im Verlauf, damit die Zurück-Taste einen Schritt zurückgeht und nicht aus der Werkstatt hinaus */
function adresse(neu = false) {
  const p = location.pathname + (quest ? `?quest=${quest.id}${schritt > 1 ? `&schritt=${schritt}` : ''}` : '');
  if (neu && p !== location.pathname + location.search) history.pushState(null, '', p); else history.replaceState(history.state, '', p);
}
function oeffne(q: Quest, s = 1, neu = true) { quest = q; gesehen = nurHier.has(q.id) ? fassungVon.get(q.id)! : q.geaendert; schritt = s; if (neu) adresse(true); zeige(true); }
async function schliesse(neu = true) {
  const q = quest;
  if (q) {
    // Geht das Speichern nicht, legt schreibe() die Quest in nurHier ab
    if (hatInhalt(q)) { if (uhr) await sichere(); else await reihe; }
    else if (speicherGeht) { clearTimeout(uhr); uhr = 0; await reihe; await entferne('bibliothek', q.id).catch(() => {}); }
  }
  raeumeMeldungen(); quest = null; if (neu) adresse(true); zeige(true);
}
const ausAdresse = () => { const p = new URLSearchParams(location.search); return { id: p.get('quest'), s: Math.min(3, Math.max(1, Math.floor(Number(p.get('schritt'))) || 1)) }; };
addEventListener('popstate', async () => {
  const { id, s } = ausAdresse();
  if (quest && id === quest.id) { schritt = s; zeige(true); return; }
  // Eine Aufgabe ist gerade offen: Die Zurück-Taste nimmt sie nicht weg
  if (quest && document.querySelector('.formular-fenster')) { history.pushState(null, '', `${location.pathname}?quest=${quest.id}${schritt > 1 ? `&schritt=${schritt}` : ''}`); return; }
  await schliesse(false);
  const q = id ? await holeQuest(id) : null;
  if (q) oeffne(q, s, false);
});

// ---------- Gerüst ----------
function zeige(nachOben = false) {
  adresse();
  document.title = `${quest?.titel || t().werkstatt} · ${NAME}`;
  const imBild = seite.contains(document.activeElement);
  abwurf.nimm = null; maleLeiste('quests', quest ? () => void schliesse() : undefined);
  if (quest) zeigeSchritte(quest); else void zeigeStart();
  if (nachOben) scrollTo(0, 0);
  // Der angeklickte Knopf ist weg: Tastatur und Vorlesegerät machen bei der Überschrift weiter
  if (nachOben || (imBild && !seite.contains(document.activeElement))) seite.querySelector('h1')?.focus({ preventScroll: true });
}

const SCHRITTE = (): string[] => [T('Aufgaben', 'Tasks'), T('Gestalten', 'Design'), T('Weitergeben', 'Share')];
/** bleib: der große Knopf unten. Er übernimmt zuerst und zeigt die Liste; weiter geht es mit dem nächsten Klick. */
const raeumeMeldungen = () => document.querySelectorAll<HTMLElement>('#meldungen .meldung-karte').forEach((x) => x.click());
let ruheBis = 0;
function geheZu(n: number, bleib = false) {
  // Ein Doppelklick auf „übernehmen“ soll nicht gleich auch noch weitergehen
  if (!quest || (bleib && performance.now() < ruheBis)) return;
  if (bleib) ruheBis = performance.now() + 500;
  if (schritt === 1) {
    const r = quest.zeilen.length && restUnveraendert() ? null : uebernimmOffenes(quest);
    if (r?.erkannt) { merke(); meldeUebernommen(r); }
    // Hier fehlt noch etwas: stehen bleiben und zeigen, was. Der nächste Klick geht weiter.
    if (r && !r.erkannt && !quest.zeilen.length) { meldung(T('Noch keine Aufgabe erkannt', 'No task recognised yet'), T('Dein Text steht noch im Feld. Daneben steht, was fehlt.', 'Your text is still in the field. Next to it you see what is missing.')); return; }
    if (r?.erkannt && bleib) { zeige(true); seite.querySelector<HTMLElement>('.nachtrag :is(button, input, select), .ansehen button, .aufgaben h2')?.focus({ preventScroll: true }); return; }
    if (r?.neu && (r.ohneLoesung || r.unsicher)) { zeige(); seite.querySelector('.aufgaben')?.scrollIntoView({ block: 'start' }); seite.querySelector<HTMLElement>('.nachtrag :is(button, input, select), .ansehen button')?.focus({ preventScroll: true }); return; }
  }
  raeumeMeldungen();
  schritt = n; adresse(true); zeige(true);
}
function zeigeSchritte(q: Quest) {
  const leiste = el('ol', 'schritte', ...SCHRITTE().map((name, i) => {
    const b = el('button', i + 1 === schritt ? 'an' : '', el('b', '', String(i + 1)), el('span', '', name));
    b.type = 'button'; b.onclick = () => geheZu(i + 1);
    if (i + 1 === schritt) b.setAttribute('aria-current', 'step');
    return el('li', '', b);
  }));
  const h1 = el('h1', '', q.titel || T('Neue Quest', 'New quest')); h1.tabIndex = -1;
  const zurueck = schritt > 1 ? knopf(T('Zurück', 'Back'), '', () => geheZu(schritt - 1)) : null;
  const name = () => (schritt === 1 ? T('Weiter: Gestalten', 'Next: design') : T('Weiter: Link für die Klasse', 'Next: link for your class'));
  const weiter = schritt < 3 ? knopf(name(), 'haupt gross weiter', () => geheZu(schritt + 1, true)) : null;
  const umgebung = { merke, neuZeichnen: () => zeige(), titel: () => { h1.textContent = q.titel || T('Neue Quest', 'New quest'); },
    questDatei: (f: File) => questDatei(f),
    weiter: (haupt: boolean, n: number) => { weiter?.classList.toggle('haupt', haupt); if (weiter) weiter.lastElementChild!.textContent = n ? T(`${aufgabenZahl(n)} übernehmen`, `Add ${aufgabenZahl(n)}`) : name(); } };
  const inhalt = schritt === 1 ? schrittMaterial(q, umgebung) : schritt === 2 ? schrittQuest(q, umgebung) : schrittWeitergeben(q, speicherGeht, umgebung);
  if (anzeige.textContent) anzeige.textContent = speicherGeht ? T('In diesem Browser gespeichert', 'Saved in this browser') : T('Nicht gespeichert', 'Not saved');
  seite.classList.remove('laedt'); seite.replaceChildren(el('div', 'quest-kopf', h1, anzeige), el('div', 'schritt-leiste', leiste), inhalt,
    el('div', weiter ? 'schritt-fuss' : 'schritt-fuss ende', zurueck, weiter));
}

// ---------- Startansicht ----------
const questDatei = (f: File) => void hole_(() => leseDatei(f, (n) => meldung(n === 1 ? T('Eine Aufgabe fehlt', 'One task is missing') : T(`${n} Aufgaben fehlen`, `${n} tasks are missing`), T(`Eine Quest hat höchstens ${GRENZEN.aufgaben} Aufgaben, und unbekannte Aufgabenarten kommen nicht mit. Heb die Datei auf.`, `A quest has at most ${GRENZEN.aufgaben} tasks, and unknown task types are left out. Keep the file.`))));
/** Neue Quest, deren Material schon im Feld steht */
function beginne(text: string, weg: Weg = 'text', hinweis = '') {
  // Der zweite Tipp eines Doppeltipps soll nicht treffen, was jetzt an derselben Stelle liegt
  seite.style.pointerEvents = 'none'; setTimeout(() => { seite.style.pointerEvents = ''; }, 350);
  const q = leereQuest(); bereiteVor(q.id, text, weg, hinweis); oeffne(q); if (text) merke(); }
async function beginneMitDatei(f: File) {
  if (/\.(?:json|schmelz)$/i.test(f.name)) { questDatei(f); return; }
  const g = await liesMitMeldung(f, () => beginne('', 'ki')); if (!g || quest) return;
  beginne(g.text, 'text', g.hinweis); meldeDatei(f, g.hinweis);
}
function beispiel() {
  const g = liesText(BEISPIEL());
  oeffne({ ...leereQuest(), titel: g.titel, zeilen: g.zeilen, gruss: T('Hallo! In dieser Quest geht es um Wetter und Klima. Viel Spaß beim Suchen!', 'Hello! This quest is about weather and climate. Have fun searching!'), schluss: T('Gut gemacht. Schick mir bitte deinen Abschlusscode.', 'Well done. Please send me your completion code.') }); merke();
}
/** fokus: Quest, deren Karte danach den Fokus bekommt. Eine Zahl meint die Stelle in der Liste. */
async function zeigeStart(fokus: string | number = '') {
  const liste = el('section', 'quest-karten');
  const datei = el('input'); datei.type = 'file'; datei.accept = '.json,.schmelz,application/json,text/plain'; datei.hidden = true;
  datei.onchange = () => { const f = datei.files?.[0]; datei.value = ''; if (f) questDatei(f); };
  const h1 = el('h1', '', T('Aus deinem Arbeitsblatt wird ein Spiel im Schulhaus', 'Turn your worksheet into a game at school')); h1.tabIndex = -1;
  abwurf.nimm = (f) => void beginneMitDatei(f);
  // Einfügen genügt: Der Text öffnet gleich die neue Quest. Wer tippt, drückt den Knopf.
  const feld = el('textarea', 'material'); feld.placeholder = PLATZHALTER(); feld.setAttribute('aria-label', T('Dein Material', 'Your material')); feld.spellcheck = false;
  const los = knopf(T('Aufgaben erkennen', 'Find the tasks'), 'haupt gross', () => { const s = feld.value; if (!s.trim()) { feld.focus(); meldung(T('Hier fehlt noch dein Text', 'Your text is still missing'), T('Füg ihn ins Feld ein oder wähl eine Datei.', 'Paste it into the field or choose a file.')); return; } merkeStart(''); beginne(s); });
  // Getipptes bleibt bei Neuladen, Sprachwechsel und Zurück stehen
  feld.value = gemerkterText(START);
  feld.oninput = () => merkeStart(feld.value);
  feld.onpaste = (e) => { const text = eingefuegt(e), teil = linkTeil(text); if (teil && !feld.value.trim()) { e.preventDefault(); void hole_(() => entpacke(teil)); return; } if (!text.trim() || feld.value.trim()) return; e.preventDefault(); beginne(text); };
  const bild = el('img', 'held-bild'); bild.src = './start/aufgabe.webp'; bild.alt = T('So sieht es im Spiel aus: Eine Aufgabe steht im Schulhaus und wird direkt dort gelöst.', 'This is how it looks in the game: a task stands in the school and is solved right there.'); bild.width = 1200; bild.height = 750;
  seite.replaceChildren(
    el('section', 'held', el('div', '', h1, el('p', 'einleitung', T('Deine Aufgaben stehen an Stationen im 3D-Schulhaus. Deine Klasse spielt über einen Link, ohne Konto und ohne Installation.', 'Your tasks stand at stations in the 3D school. Your class plays through a link, without an account or installation.'))), bild),
    el('section', 'kasten start-eingabe', el('div', 'einfuegen leer zweispaltig', el('div', '', feld), ablage((f) => void beginneMitDatei(f))),
      el('div', 'reihe start-los', los, el('p', 'hinweis-klein', T('Ein Stern * kennzeichnet die richtige Antwort. Einen Lösungsschlüssel liest die Werkstatt auch. Hochgeladen wird nichts.', 'An asterisk * marks the correct answer. The workshop also reads an answer key. Nothing is uploaded.')))),
    el('div', 'andere-wege', el('span', '', T('Andere Wege:', 'Other ways:')), knopf(T('Beispiel ansehen', 'Look at an example'), 'klein', beispiel), knopf(T('Mit KI umwandeln', 'Convert with AI'), 'klein', () => beginne('', 'ki')), knopf(T('Leer beginnen', 'Start empty'), 'klein', () => beginne('', 'einzeln')), knopf(T('Fertige Quest öffnen', 'Open a finished quest'), 'klein', () => fensterOeffnen(datei)), datei),
    liste,
    el('p', 'hinweis-klein', T('Deine Quests liegen nur in diesem Browser. Lade wichtige Quests als Datei herunter, dann hast du sie auch auf anderen Geräten.', 'Your quests are only stored in this browser. Download important quests as a file, then you also have them on other devices.')));
  let quests: Quest[] = [], warnung: HTMLElement | null = null;
  try { quests = await alle('bibliothek'); } catch { warnung = (el('p', 'warnkasten', T('Dieser Browser lässt das Speichern nicht zu, zum Beispiel in einem privaten Fenster. Du kannst trotzdem arbeiten, sicher deine Quest aber als Datei.', 'This browser does not allow storing data, for example in a private window. You can still work, but save your quest as a file.'))); }
  quests = [...nurHier.values(), ...quests.filter((q) => !nurHier.has(q.id))];
  if (quest) return;
  // Wer schon Quests hat, braucht keine Einführung mehr, sondern Platz
  seite.classList.toggle('mit-quests', quests.length > 0); seite.classList.remove('laedt');
  if (quests.length) h1.textContent = T('Neue Quest', 'New quest');
  if (warnung) liste.replaceChildren(warnung);
  if (!quests.length) { if (fokus !== '') h1.focus({ preventScroll: true }); return; }
  liste.replaceChildren(...(warnung ? [warnung] : []), el('h2', '', T('Deine Quests', 'Your quests')), el('div', 'karten-gitter', ...quests.map((q) => {
    const titel = knopf(q.titel || t().ohneTitel, 'quest-titel', () => oeffne(q));
    const spiel = el('a', 'knopf-klein', T('Ausprobieren', 'Try it')); spiel.href = `./index.html?probe=${q.id}`; spiel.target = '_blank';
    const n = q.zeilen.length; let kopiert = false; // ein Doppelklick macht nur eine Kopie
    const karte = el('div', 'quest-karte', el('div', '', titel, el('small', '', `${n === 1 ? T('1 Aufgabe', '1 task') : T(`${n} Aufgaben`, `${n} tasks`)} · ${new Intl.DateTimeFormat(sprache() === 'de' ? 'de-AT' : 'en-GB', { dateStyle: 'medium' }).format(q.geaendert)}${gemerkterText(q.id).trim() ? ` · ${T('Text noch nicht übernommen', 'text not added yet')}` : ''}${nurHier.has(q.id) ? ` · ${T('nicht gespeichert, nur solange diese Seite offen ist', 'not saved, only while this page is open')}` : ''}`)),
      el('div', 'reihe', knopf(T('Bearbeiten', 'Edit'), 'klein', () => oeffne(q)), n ? knopf(T('Weitergeben', 'Share'), 'klein betont', () => oeffne(q, 3)) : null, n && !nurHier.has(q.id) ? spiel : null,
        knopf(T('Kopie', 'Copy'), 'klein', async () => { if (kopiert) return; kopiert = true; const k: Quest = { ...structuredClone(q), geteilt: '', id: neueKennung(), titel: kopieName(q.titel), geaendert: Date.now() }; await lege('bibliothek', k).catch(() => nurHier.set(k.id, k)); void zeigeStart(k.id); }),
        knopf(T('Löschen', 'Delete'), 'klein warn', () => frage(T('Quest löschen?', 'Delete quest?'), T(`„${q.titel || t().ohneTitel}“ verschwindet aus diesem Browser und lässt sich nicht zurückholen. Links und Dateien, die du schon verteilt hast, funktionieren weiter.`, `“${q.titel || t().ohneTitel}” disappears from this browser and cannot be restored. Links and files you have already shared keep working.`), T('Löschen', 'Delete'), async () => { nurHier.delete(q.id); await entferne('bibliothek', q.id).catch(() => {}); vergissText(q.id); void zeigeStart(quests.indexOf(q)); }))));
    karte.dataset.quest = q.id; return karte;
  })));
  const karten = [...liste.querySelectorAll<HTMLElement>('.quest-karte')];
  (typeof fokus === 'number' ? karten[Math.min(fokus, karten.length - 1)] : karten.find((x) => fokus && x.dataset.quest === fokus))?.querySelector<HTMLElement>('.quest-titel')?.focus();
}
const kopieName = (s: string) => `${(s || t().ohneTitel).slice(0, GRENZEN.titel - 9)} (${T('Kopie', 'copy')})`;

function fensterOeffnen(datei: HTMLInputElement) {
  const w = oeffneFenster({ titel: T('Link oder Datei öffnen', 'Open a link or file'), klasse: 'schmal' }), feld = el('textarea');
  feld.rows = 4; feld.placeholder = 'https://…#q1-…'; feld.setAttribute('aria-label', T('Quest-Link', 'Quest link'));
  const los = () => { const teil = linkTeil(feld.value); if (!teil) { meldetFehler(new QuestFehler('kaputt')); return; } w.schliessen(); void hole_(() => entpacke(teil)); };
  w.inhalt.append(el('p', '', T('Füg einen Quest-Link ein oder wähl eine Quest-Datei. Du kannst sie dann ändern und neu weitergeben.', 'Paste a quest link or choose a quest file. You can then change it and share it again.')), feld);
  w.fuss.append(knopf(T('Datei wählen', 'Choose file'), '', () => { w.schliessen(); datei.click(); }), knopf(T('Link öffnen', 'Open link'), 'haupt', los));
  feld.focus();
}
const meldetFehler = (e: unknown) => {
  const art = e instanceof QuestFehler ? e.art : 'kaputt';
  const w = oeffneFenster({ titel: T('Das hat nicht geklappt', 'That did not work'), klasse: 'schmal' });
  w.inhalt.append(el('p', '', art === 'kaputt' ? T('Darin steckt keine lesbare Quest. Vielleicht fehlt beim Link das Ende, oder es ist eine andere Datei.', 'There is no readable quest in it. Maybe the end of the link is missing, or it is a different file.') : t().questFehler[art]));
  w.fuss.append(knopf(t().fertig, 'haupt', w.schliessen));
};
/** Zurückgeladene Quest: Gleiches öffnet das Vorhandene, Abweichendes kommt als Kopie dazu. Nichts wird überschrieben. */
async function hole_(f: () => Promise<Quest>) {
  let q: Quest;
  try { q = await f(); } catch (e) { meldetFehler(e); return; }
  const da = await holeQuest(q.id);
  if (da && alsDatei(da) === alsDatei(q)) { oeffne(da); return; }
  if (da) { q.id = neueKennung(); q.titel = kopieName(q.titel); meldung(T('Als Kopie geöffnet', 'Opened as a copy'), T('In diesem Browser gibt es schon eine andere Fassung dieser Quest.', 'This browser already has a different version of this quest.')); }
  oeffne(q); merke();
}

// ---------- Früherer Entwurf ----------
/** Aufgaben aus der alten Werkstatt kommen einmal als eigene Quest dazu, der alte Eintrag bleibt liegen. */
async function altenEntwurfHolen() {
  try {
    if (localStorage.getItem(`${ENTWURF}:quest`)) return;
    const alt = ladeEntwurf();
    for (let i = 0; i < alt.length; i += GRENZEN.aufgaben) {
      const q = bereinige({ ...leereQuest(), titel: T('Mein Entwurf', 'My draft') + (i ? ` ${i / GRENZEN.aufgaben + 1}` : ''), zeilen: bereinigeZeilen(alt.slice(i, i + GRENZEN.aufgaben)) });
      if (q?.zeilen.length) await lege('bibliothek', q);
    }
    localStorage.setItem(`${ENTWURF}:quest`, '1');
  } catch { /* dann bleibt der alte Entwurf, wo er ist */ }
}

async function start() {
  await altenEntwurfHolen();
  const { id, s } = ausAdresse(), q = id ? await hole('bibliothek', id).catch(() => null) : null;
  if (q) oeffne(q, s, false); else zeige();
}
beiSprachwechsel(() => { zeige(); document.querySelector<HTMLElement>('#leiste button')?.focus({ preventScroll: true }); });

// Eine Datei darf überall auf der Seite losgelassen werden, nicht nur genau im Feld
const mitDatei = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
let zieht = 0;
const ziehen = (an: boolean) => { clearTimeout(zieht); document.body.classList.toggle('zieht', an && !!abwurf.nimm && !document.querySelector('.fenster')); if (an) zieht = window.setTimeout(() => ziehen(false), 400); };
addEventListener('dragover', (e) => { if (!mitDatei(e)) return; e.preventDefault(); ziehen(true); });
addEventListener('drop', (e) => {
  if (!mitDatei(e)) return;
  e.preventDefault(); ziehen(false); const f = e.dataTransfer!.files[0]; if (!f || document.querySelector('.fenster')) return;
  if (abwurf.nimm) abwurf.nimm(f); else meldung(T('Dateien kommen in Schritt 1 dazu', 'Add files in step 1'), T('Dort ziehst du dein Arbeitsblatt einfach auf die Seite.', 'There you simply drag your worksheet onto the page.'));
});
void start();
