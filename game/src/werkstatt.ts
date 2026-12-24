// Quest-Werkstatt: Lehrkräfte machen aus eigenem Material eine Quest.
// Startansicht mit gespeicherten Quests, dann drei Schritte: Material, Quest, Weitergeben.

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
import { beiSprachwechsel, l, setzeSprache, sprache, t } from './i18n';
import { el, frage, knopf, meldung, oeffneFenster } from './ui/dom';
import { gemerkterText, meldeUebernommen, schrittMaterial, restUnveraendert, textUngesichert, uebernimmOffenes, vergissText, ziehTextUm } from './werkstatt/material';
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
  if (neu && p !== location.pathname + location.search) history.pushState(null, '', p); else history.replaceState(null, '', p);
}
function oeffne(q: Quest, s = 1, neu = true) { quest = q; gesehen = nurHier.has(q.id) ? fassungVon.get(q.id)! : q.geaendert; schritt = s; if (neu) adresse(true); zeige(true); }
async function schliesse(neu = true) {
  const q = quest;
  if (q) {
    // Geht das Speichern nicht, legt schreibe() die Quest in nurHier ab
    if (hatInhalt(q)) { if (uhr) await sichere(); else await reihe; }
    else if (speicherGeht) { clearTimeout(uhr); uhr = 0; await reihe; await entferne('bibliothek', q.id).catch(() => {}); }
  }
  quest = null; if (neu) adresse(true); zeige(true);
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
function kopf(): HTMLElement {
  const a = (text: string, href: string) => { const x = el('a', '', text); x.href = href; return x; };
  return el('nav', '', a(T('Zum Spiel', 'To the game'), './index.html'), a(t().pruefseite, './pruefung.html'), knopf(t().sprache, 'nur-text', () => setzeSprache(sprache() === 'de' ? 'en' : 'de')));
}
function zeige(nachOben = false) {
  adresse();
  document.title = `${quest?.titel || t().werkstatt} · Schmelz`;
  const imBild = seite.contains(document.activeElement);
  if (quest) zeigeSchritte(quest); else void zeigeStart();
  if (nachOben) scrollTo(0, 0);
  // Der angeklickte Knopf ist weg: Tastatur und Vorlesegerät machen bei der Überschrift weiter
  if (nachOben || (imBild && !seite.contains(document.activeElement))) seite.querySelector('h1')?.focus({ preventScroll: true });
}

const SCHRITTE = (): string[] => [T('Material', 'Material'), T('Quest', 'Quest'), T('Weitergeben', 'Share')];
function geheZu(n: number) {
  if (!quest) return;
  if (schritt === 1) {
    const r = quest.zeilen.length && restUnveraendert() ? null : uebernimmOffenes(quest);
    if (r?.erkannt) { merke(); meldeUebernommen(r); }
    // Hier fehlt noch etwas: stehen bleiben und zeigen, was. Der nächste Klick geht weiter.
    if (r && !r.erkannt && !quest.zeilen.length) { meldung(T('Noch keine Aufgabe erkannt', 'No task recognised yet'), T('Dein Text steht noch im Feld. Rechts siehst du, was fehlt.', 'Your text is still in the field. The preview shows what is missing.')); return; }
    if (r?.neu && (r.ohneLoesung || r.unsicher)) { zeige(); seite.querySelector('.aufgaben')?.scrollIntoView({ block: 'start' }); seite.querySelector<HTMLElement>('.nachtrag :is(button, input, select), .ansehen button')?.focus({ preventScroll: true }); return; }
  }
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
  const name = () => (schritt === 1 ? T('Weiter: Quest benennen', 'Next: name the quest') : T('Weiter: an die Klasse geben', 'Next: share with your class'));
  const weiter = schritt < 3 ? knopf(name(), 'haupt gross weiter', () => geheZu(schritt + 1)) : null;
  const umgebung = { merke, neuZeichnen: () => zeige(), titel: () => { h1.textContent = q.titel || T('Neue Quest', 'New quest'); },
    weiter: (haupt: boolean, uebernimmt: boolean) => { weiter?.classList.toggle('haupt', haupt); if (weiter) weiter.lastElementChild!.textContent = uebernimmt ? T('Übernehmen und weiter', 'Add and continue') : name(); } };
  const inhalt = schritt === 1 ? schrittMaterial(q, umgebung) : schritt === 2 ? schrittQuest(q, umgebung) : schrittWeitergeben(q, speicherGeht, umgebung);
  seite.replaceChildren(kopf(), el('div', 'quest-kopf', h1, anzeige, knopf(T('Alle Quests', 'All quests'), 'klein', () => void schliesse())), el('div', 'schritt-leiste', leiste), inhalt,
    el('div', 'schritt-fuss', zurueck, weiter));
}

// ---------- Startansicht ----------
/** fokus: Quest, deren Karte danach den Fokus bekommt. Eine Zahl meint die Stelle in der Liste. */
async function zeigeStart(fokus: string | number = '') {
  const liste = el('div', 'quest-karten');
  const datei = el('input'); datei.type = 'file'; datei.accept = '.json,.schmelz,application/json,text/plain'; datei.hidden = true;
  datei.onchange = () => { const f = datei.files?.[0]; datei.value = ''; if (f) void hole_(() => leseDatei(f, (n) => meldung(n === 1 ? T('Eine Aufgabe fehlt', 'One task is missing') : T(`${n} Aufgaben fehlen`, `${n} tasks are missing`), T(`Eine Quest hat höchstens ${GRENZEN.aufgaben} Aufgaben, und unbekannte Aufgabenarten kommen nicht mit. Heb die Datei auf.`, `A quest has at most ${GRENZEN.aufgaben} tasks, and unknown task types are left out. Keep the file.`)))); };
  const h1 = el('h1', '', t().werkstatt); h1.tabIndex = -1;
  const karte = (nr: string, titel: string, text: string) => el('li', '', el('b', '', nr), el('div', '', el('strong', '', titel), el('span', '', text)));
  seite.replaceChildren(kopf(), h1,
    el('p', 'einleitung', T('Mach aus deinem Arbeitsblatt eine Quest im 3D-Schulhaus. Deine Aufgaben stehen an den Stationen, deine Klasse spielt über einen Link. Ohne Konto, ohne Installation.', 'Turn your worksheet into a quest in the 3D school. Your tasks stand at the stations and your class plays through a link. No account, no installation.')),
    el('ol', 'ablauf',
      karte('1', T('Material einfügen', 'Add material'), T('Text, Tabelle, Umwandlung mit KI oder einzeln schreiben', 'Text, table, conversion with AI or one by one')),
      karte('2', T('Quest benennen', 'Name the quest'), T('Titel, Begrüßung, mit oder ohne Geschichte', 'Title, greeting, with or without the story')),
      karte('3', T('Weitergeben', 'Share'), T('Link, QR-Code oder Datei', 'Link, QR code or file'))),
    el('div', 'reihe', knopf(T('Neue Quest', 'New quest'), 'haupt gross', () => { oeffne(leereQuest()); }),
      knopf(T('Beispiel ansehen', 'Look at an example'), 'gross', () => {
        const g = liesText(BEISPIEL());
        oeffne({ ...leereQuest(), titel: g.titel, zeilen: g.zeilen, gruss: T('Hallo! In dieser Quest geht es um Wetter und Klima. Viel Spaß beim Suchen!', 'Hello! This quest is about weather and climate. Have fun searching!'), schluss: T('Gut gemacht. Schick mir bitte deinen Abschlusscode.', 'Well done. Please send me your completion code.') }); merke();
      }),
      knopf(T('Link oder Datei öffnen', 'Open a link or file'), 'gross', () => fensterOeffnen(datei)), datei),
    liste,
    el('p', 'hinweis-klein', T('Deine Quests liegen nur in diesem Browser. Lade wichtige Quests als Datei herunter, dann hast du sie auch auf anderen Geräten.', 'Your quests are only stored in this browser. Download important quests as a file, then you also have them on other devices.')));
  let quests: Quest[] = [], warnung: HTMLElement | null = null;
  try { quests = await alle('bibliothek'); } catch { warnung = (el('p', 'warnkasten', T('Dieser Browser lässt das Speichern nicht zu, zum Beispiel in einem privaten Fenster. Du kannst trotzdem arbeiten, sicher deine Quest aber als Datei.', 'This browser does not allow storing data, for example in a private window. You can still work, but save your quest as a file.'))); }
  quests = [...nurHier.values(), ...quests.filter((q) => !nurHier.has(q.id))];
  if (quest) return;
  if (warnung) liste.replaceChildren(warnung);
  if (!quests.length) { if (fokus !== '') h1.focus({ preventScroll: true }); return; }
  liste.replaceChildren(...(warnung ? [warnung] : []), el('h2', '', T('Deine Quests', 'Your quests')), ...quests.map((q) => {
    const titel = knopf(q.titel || t().ohneTitel, 'quest-titel', () => oeffne(q));
    const spiel = el('a', 'knopf-klein', T('Spielen', 'Play')); spiel.href = `./index.html?probe=${q.id}`; spiel.target = '_blank';
    const n = q.zeilen.length;
    const karte = el('div', 'quest-karte', el('div', '', titel, el('small', '', `${n === 1 ? T('1 Aufgabe', '1 task') : T(`${n} Aufgaben`, `${n} tasks`)} · ${new Intl.DateTimeFormat(sprache() === 'de' ? 'de-AT' : 'en-GB', { dateStyle: 'medium' }).format(q.geaendert)}${gemerkterText(q.id).trim() ? ` · ${T('Text noch nicht übernommen', 'text not added yet')}` : ''}${nurHier.has(q.id) ? ` · ${T('nicht gespeichert, nur solange diese Seite offen ist', 'not saved, only while this page is open')}` : ''}`)),
      el('div', 'reihe', n && !nurHier.has(q.id) ? spiel : null, knopf(T('Bearbeiten', 'Edit'), 'klein', () => oeffne(q)),
        knopf(T('Weitergeben', 'Share'), 'klein', () => oeffne(q, 3)),
        knopf(T('Kopie', 'Copy'), 'klein', async () => { const k: Quest = { ...structuredClone(q), geteilt: '', id: neueKennung(), titel: kopieName(q.titel), geaendert: Date.now() }; await lege('bibliothek', k).catch(() => nurHier.set(k.id, k)); void zeigeStart(k.id); }),
        knopf(T('Löschen', 'Delete'), 'klein warn', () => frage(T('Quest löschen?', 'Delete quest?'), T(`„${q.titel || t().ohneTitel}“ verschwindet aus diesem Browser und lässt sich nicht zurückholen. Links und Dateien, die du schon verteilt hast, funktionieren weiter.`, `“${q.titel || t().ohneTitel}” disappears from this browser and cannot be restored. Links and files you have already shared keep working.`), T('Löschen', 'Delete'), async () => { nurHier.delete(q.id); await entferne('bibliothek', q.id).catch(() => {}); vergissText(q.id); void zeigeStart(quests.indexOf(q)); }))));
    karte.dataset.quest = q.id; return karte;
  }));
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
beiSprachwechsel(() => { zeige(); seite.querySelector<HTMLElement>('nav button')?.focus({ preventScroll: true }); });
void start();
