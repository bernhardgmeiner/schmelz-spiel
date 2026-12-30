// Schritt 2 (Quest benennen) und Schritt 3 (an die Klasse geben).

import Papa from 'papaparse';
import { SPALTEN, type Zeile } from '../aufgaben/daten';
import { alsDatei, dateiname, mitPaket, packe } from '../aufgaben/packen';
import { maengel } from '../aufgaben/pruefen';
import { GRENZEN, type Quest } from '../aufgaben/quest';
import { maleQr, qr } from '../aufgaben/qr';
import { l, t } from '../i18n';
import { BEREICHE } from '../spiel/orte';
import { bereichDesPlatzes, verteileQuest } from '../spiel/verteilen';
import { speichereDatei } from '../ui/datei';
import { el, knopf, oeffneFenster, symbol } from '../ui/dom';
import { alteFassung, alteFassungHinweis, istDurchgesehen, merkeGeteilt, sieheDurch, zweifelhafte } from './durchsicht';
import { textfeld } from './formular';
import { aufgabenZahl, gemerkterText, type Umgebung } from './material';

/** Quests, die in dieser Sitzung schon ausprobiert wurden */
const gespielt = new Set<string>();
const T = (de: string, en: string) => l({ de, en });
const gute = (q: Quest) => q.zeilen.filter((z) => !maengel(z).length);

// ---------- Schritt 2 ----------
export function schrittQuest(q: Quest, u: Umgebung): HTMLElement {
  const raeume = el('div', 'raeume');
  const male = () => {
    const z: Zeile[] = gute(q);
    raeume.replaceChildren();
    if (!z.length) { raeume.append(el('p', 'hinweis-klein', T('Sobald Aufgaben da sind, siehst du hier, wo sie stehen.', 'As soon as there are tasks, you see here where they stand.'))); return; }
    if (q.art === 'stationen') { raeume.append(el('p', 'hinweis-klein', T('Die Stationen stehen nah beieinander, beginnend beim Eingang.', 'The stations stand close together, starting at the entrance.'))); return; }
    const zahl = new Map<string, number>();
    for (const [, p] of verteileQuest(z.map((x) => ({ ort: x.ort }))).zuteilung) { const b = bereichDesPlatzes(p); zahl.set(b, (zahl.get(b) ?? 0) + 1); }
    raeume.append(el('div', 'raum-liste', ...[...zahl].map(([b, n]) => el('span', '', `${l(BEREICHE.find((x) => x.id === b)?.kurz ?? { de: b, en: b })} `, el('b', '', String(n))))),
      el('p', 'hinweis-klein', T('Aufgaben, die in der Liste nebeneinander stehen, kommen in denselben Raum. Steht in einem Raum keine Aufgabe, geht es dort mit einem Gespräch weiter. Für jedes Siegel reichen höchstens drei gelöste Stationen.', 'Tasks next to each other in the list go into the same room. If there is no task in a room, a conversation moves the story on. At most three solved stations are needed for each seal.')));
  };
  const karte = (art: Quest['art'], titel: string, text: string) => {
    const r = el('input'); r.type = 'radio'; r.name = 'art'; r.checked = q.art === art; r.onchange = () => { q.art = art; u.merke(); male(); neu(); };
    return el('label', 'art-karte', r, el('span', '', el('strong', '', titel), el('small', '', text)));
  };
  male();
  const wahl = el('fieldset', 'arten', el('legend', '', T('Wie soll deine Klasse spielen?', 'How should your class play?')),
    karte('geschichte', T('Mit Geschichte', 'With the story'), T('„Sieben Seiten“: Eine Zeitkapsel, sieben Personen, sieben Siegel. Deine Aufgaben bringen die Seiten zurück. Braucht mehr Zeit als die Stationen allein.', '“Seven pages”: a time capsule, seven people, seven seals. Your tasks bring back the pages. Takes longer than the stations alone.')),
    karte('stationen', T('Nur Stationen', 'Stations only'), T('Deine Aufgaben stehen im Schulhaus, ohne Handlung. Gut für kurze Übungen.', 'Your tasks stand in the school, without a plot. Good for short practice.')));
  const bild = vorschauStart(q), neu = () => { const b = vorschauStart(q); bild.replaceChildren(...b.childNodes); };
  const felder = el('section', 'kasten quest-felder',
    textfeld(T('Titel', 'Title'), q.titel, (v) => { q.titel = v.trim(); u.titel(); u.merke(); neu(); }, { max: GRENZEN.titel, platzhalter: T('zum Beispiel: Wetter und Klima, 2B', 'for example: Weather and climate, 2B') }),
    textfeld(T('Begrüßung am Startbildschirm (freiwillig)', 'Greeting on the start screen (optional)'), q.gruss, (v) => { q.gruss = v.trim(); u.merke(); neu(); }, { max: GRENZEN.satz, lang: 3, platzhalter: T('Worum geht es? Was sollen alle bis wann machen?', 'What is it about? What should everyone do, and by when?') }),
    textfeld(T('Schlusssatz (freiwillig)', 'Closing words (optional)'), q.schluss, (v) => { q.schluss = v.trim(); u.merke(); neu(); }, { max: GRENZEN.satz, lang: 2, platzhalter: T('zum Beispiel: Gut gemacht. Gib den Abschlusscode in Teams ab.', 'for example: Well done. Hand in your completion code in Teams.') }),
    el('p', 'hinweis-klein', T('Diese Texte stehen im Link. Schreib keine Namen von Schüler:innen hinein.', 'These texts are part of the link. Do not include names of students.')));
  return el('div', 'schritt gestalten', el('div', 'stapel', felder, wahl, el('details', 'kasten', el('summary', '', T('Wo die Aufgaben stehen', 'Where the tasks stand')), raeume)),
    el('aside', 'seitenbild', el('h2', '', T('So sieht es deine Klasse', 'What your class sees')), bild));
}
/** Der Startbildschirm der Quest im Kleinen, mit denselben Texten wie im Spiel (spiel/quest.ts) */
function vorschauStart(q: Quest): HTMLElement {
  const x = t(), n = gute(q).length, b = el('div', 'mini-bilder');
  const los = el('span', 'mini-los', symbol('los'), x.start), ende = q.schluss || T('Alle Stationen gelöst.', 'All stations solved.');
  b.append(el('div', 'mini-start', el('small', '', T('Schmelz · Quest im Schulhaus', 'Schmelz · Quest at school')), el('strong', q.titel.length > 22 ? 'lang' : '', q.titel || x.ohneTitel), el('b', '', n ? x.questUmfang(n, q.art === 'geschichte') : T('Noch keine Aufgaben', 'No tasks yet')), el('p', '', q.gruss || (q.art === 'geschichte' ? x.vorspann : x.vorspannFrei)), los),
    el('div', 'mini-ende', el('small', '', T('Am Ende', 'At the end')), el('p', '', ende), el('span', '', 'SCHMELZ-…')));
  return b;
}

// ---------- Schritt 3 ----------
/** Was ein Link verträgt: bis 900 Zeichen scannt jedes Handy, bis 1800 geht es am großen Bild, darüber hinaus nur kopieren. */
const QR_GUT = 900, QR_GEHT = 1800, LINK_LANG = 8000;
export const spielAdresse = () => new URL('./', location.href).href.split(/[?#]/)[0];

/** Die Datei ist auch die Sicherung: Unfertige Aufgaben sind dabei, das Spiel lässt sie weg. */
const ladeHerunter = (q: Quest, geteilt: () => void) => { geteilt(); speichereDatei(dateiname(q.titel, 'json'), alsDatei(q), 'application/json'); };

export function schrittWeitergeben(q: Quest, gespeichert: boolean, u: Umgebung): HTMLElement {
  // Nur was wirklich draußen ist, kann veralten: Kopieren, Teilen, QR-Code und Datei zählen
  const geteilt = () => { if (!gute(q).length) return; merkeGeteilt(q); u.merke(); };
  const da = gute(q), offen = q.zeilen.length - da.length, box = el('div', 'schritt');
  const textDa = !q.tabelle && gemerkterText(q.id).trim() ? el('p', 'hinweis-klein', T('In Schritt 1 steht noch Text, den du nicht übernommen hast. Er ist nicht in der Datei.', 'There is still text in step 1 that you have not added. It is not in the file.')) : null;
  if (!da.length) {
    box.append(el('section', 'kasten', el('h2', '', T('Noch keine fertige Aufgabe', 'No finished task yet')), el('p', '', T('Füg in Schritt 1 Material ein. Dann bekommst du hier Link, QR-Code und Datei.', 'Add material in step 1. Then you get the link, QR code and file here.')),
      ...(q.zeilen.length || q.titel || q.gruss || q.schluss ? [el('p', '', T('Was du bisher hast, kannst du schon als Sicherung herunterladen.', 'You can already download what you have so far as a backup.')), el('div', 'reihe', knopf(T('Datei herunterladen', 'Download file'), '', () => ladeHerunter(q, geteilt)))] : []), ...(textDa ? [textDa] : [])));
    return box;
  }
  const spielen = el('a', 'knopf-klein', T('Ausprobieren', 'Try it')); spielen.href = `./index.html?probe=${q.id}`; spielen.target = '_blank'; spielen.onclick = () => { gespielt.add(q.id); setTimeout(u.neuZeichnen, 300); };
  const fertig = istDurchgesehen(q), k = zweifelhafte(q).length;
  const durch = knopf(fertig ? T('Noch einmal', 'Again') : T('Durchsehen', 'Review'), fertig ? 'klein' : k ? 'haupt' : 'betont', () => sieheDurch(q, u.merke, () => { u.neuZeichnen(); document.querySelector<HTMLElement>('.probe button')?.focus({ preventScroll: true }); }, k && !fertig ? Math.max(0, q.zeilen.indexOf(zweifelhafte(q)[0])) : 0));
  if (alteFassung(q)) box.append(el('p', 'warnkasten alt', `${alteFassungHinweis()} ${T('Gib den Link oder die Datei von hier neu weiter.', 'Share the link or file from here again.')}`));
  // Zwei Dinge vorher, dann der Link. Orange ist immer nur, was als Nächstes dran ist.
  const punkt = (ok: boolean, titel: string, text: (HTMLElement | string | null)[], ...tun: HTMLElement[]) => el('li', ok ? 'ok' : '', el('i', '', symbol('haken')), el('div', '', el('strong', '', titel), ...text.map((x) => (typeof x === 'string' ? el('p', '', x) : x))), el('div', 'reihe', ...tun));
  box.append(el('section', 'kasten probe', el('h2', '', T('Bevor du sie weitergibst', 'Before you share it'), el('small', '', T('empfohlen', 'recommended'))), el('ul', 'vorher',
    punkt(fertig, fertig ? T(`${aufgabenZahl(q.zeilen.length)} durchgesehen`, `${aufgabenZahl(q.zeilen.length)} reviewed`) : T('Aufgaben durchsehen', 'Review the tasks'),
      [fertig ? null : q.durchgesehen ? T('Seit dem letzten Durchsehen hat sich etwas geändert.', 'Something has changed since your last review.') : T('Du siehst jede Aufgabe wie deine Klasse, mit eingetragener Lösung.', 'You see every task the way your class does, with the solution filled in.'),
        k ? el('p', 'offen', k === 1 ? T('Eine Aufgabe wurde vielleicht falsch gelesen.', 'One task may have been read incorrectly.') : T(`${k} Aufgaben wurden vielleicht falsch gelesen.`, `${k} tasks may have been read incorrectly.`)) : null,
        offen ? el('p', 'offen', offen === 1 ? T('Eine Aufgabe ist unvollständig und fehlt im Spiel. Schau in Schritt 1 nach.', 'One task is incomplete and missing in the game. See step 1.') : T(`${offen} Aufgaben sind unvollständig und fehlen im Spiel. Schau in Schritt 1 nach.`, `${offen} tasks are incomplete and missing in the game. See step 1.`)) : null], durch),
    punkt(gespielt.has(q.id), T('Einmal selbst spielen', 'Play it once yourself'), [T('Öffnet das Spiel in einem neuen Tab. Deine Klasse merkt davon nichts.', 'Opens the game in a new tab. Your class will not notice.')], spielen))));
  const link = el('section', 'kasten teilen');
  const mitBild = !q.tabelle && da.some((z) => z.medien.startsWith('data:'));
  const datei = el('section', 'kasten', el('h2', '', T('Als Datei', 'As a file')),
    el('p', '', T('Deine Klasse wählt am Startbildschirm „Quest-Datei öffnen“. Bilder sind dabei. Die Datei ist auch deine Sicherung.', 'Your class chooses “Open quest file” on the start screen. Pictures are included. The file is also your backup.')),
    el('div', 'reihe', knopf(T('Datei herunterladen', 'Download file'), mitBild && !(k && !fertig) ? 'haupt' : '', () => ladeHerunter(q, geteilt))),
    offen ? el('p', 'hinweis-klein', T('Unfertige Aufgaben sind in der Datei auch dabei, damit nichts verloren geht. Das Spiel lässt sie weg.', 'Unfinished tasks are in the file too, so nothing gets lost. The game leaves them out.')) : null, textDa);
  const zuCodes = el('a', 'knopf-klein', T('Ergebnisse ansehen', 'View results')); zuCodes.href = './pruefung.html';
  const danach = el('section', 'kasten', el('h2', '', T('Nach dem Spielen', 'After the game')),
    el('p', '', T('Am Ende bekommt jede Person einen Abschlusscode. Füg alle Codes auf einmal ein, dann siehst du, wie es gelaufen ist.', 'At the end everyone gets a completion code. Paste all codes at once and you see how it went.')), el('div', 'reihe', zuCodes),
    el('details', '', el('summary', '', T('Aufgaben als Tabelle (CSV)', 'Tasks as a table (CSV)')), el('p', 'hinweis-klein', T('Zum Beispiel für ein Google Sheet. Eingebettete Bilder sind nicht dabei.', 'For example for a Google Sheet. Embedded pictures are not included.')),
      knopf(T('Tabelle herunterladen', 'Download table'), 'klein', () => speichereDatei(dateiname(q.titel, 'csv'), '\ufeff' + Papa.unparse(mitPaket(q.zeilen, dateiname(q.titel, '').replace(/\.$/, '')).map((z) => ({ ...z, medien: z.medien.startsWith('data:') ? '' : z.medien })), { columns: SPALTEN, escapeFormulae: true }), 'text/csv'))));
  box.append(link, el('div', 'zweispaltig gleich', datei, danach));
  // Ohne Speicher findet das Spiel die Quest nicht. Dann nimmt auch die Probe den Link.
  void maleLink(link, { ...q, zeilen: da }, geteilt, k > 0 && !fertig).then((url) => { if (!gespeichert) { if (url) spielen.href = url; else spielen.hidden = true; } });
  return box;
}

/** Kopiert und sagt es am Knopf selbst */
function kopierKnopf(text: string, klasse: string, inhalt: () => string, feld: HTMLInputElement | HTMLTextAreaElement, danach: () => void) {
  const b = knopf(text, klasse, async () => {
    try { await navigator.clipboard.writeText(inhalt()); } catch { feld.focus(); feld.select(); document.execCommand('copy'); }
    danach(); b.classList.add('kopiert'); b.lastElementChild!.textContent = t().kopiert; setTimeout(() => { b.classList.remove('kopiert'); b.lastElementChild!.textContent = text; }, 2500);
  }, 'kopie');
  return b;
}
async function maleLink(box: HTMLElement, q: Quest, geteilt: () => void, vorher: boolean): Promise<string> {
  const titel = el('h2', '', T('Der Link für deine Klasse', 'The link for your class'));
  if (!q.tabelle && q.zeilen.some((z) => z.medien.startsWith('data:'))) {
    box.replaceChildren(titel, el('p', 'warnkasten', T('Deine Quest enthält eigene Bilder. Die sind für einen Link zu groß. Gib die Datei weiter.', 'Your quest contains your own pictures. They are too large for a link. Share the file instead.')));
    return '';
  }
  const url = spielAdresse() + (await packe(q)), n = url.length;
  const feld = el('input'); feld.type = 'text'; feld.readOnly = true; feld.value = url; feld.setAttribute('aria-label', T('Link zur Quest', 'Link to the quest')); feld.onfocus = () => feld.select(); feld.oncopy = geteilt;
  const kopiere = kopierKnopf(T('Link kopieren', 'Copy link'), vorher ? 'betont' : 'haupt', () => url, feld, geteilt);
  const teilen = typeof navigator.share === 'function' ? knopf(T('Teilen', 'Share'), '', () => { geteilt(); void navigator.share({ title: q.titel || t().ohneTitel, url }).catch(() => {}); }, 'mitnehmen') : null;
  // Eine fertige Nachricht für Teams, Classroom oder WebUntis
  const text = el('textarea', 'nachricht'); text.rows = 7; text.setAttribute('aria-label', T('Nachricht an die Klasse', 'Message to the class'));
  text.value = [q.titel || t().ohneTitel, '', q.gruss, T('So geht es: Öffne den Link am Handy, Tablet oder PC und tippe auf „Spiel starten“. Am Ende bekommst du einen Abschlusscode. Schick ihn mir.', 'How it works: open the link on your phone, tablet or computer and tap “Start game”. At the end you get a completion code. Send it to me.'), '', url].filter((s, i, a) => s || (i && a[i - 1])).join('\n');
  const nachricht = el('details', 'nachricht-box', el('summary', '', T('Nachricht ansehen und ändern', 'View and edit the message')), text);
  const zurNachricht = el('div', 'reihe nachricht-los', kopierKnopf(T('Fertige Nachricht kopieren', 'Copy ready-made message'), '', () => text.value, text, geteilt), teilen);
  const links = el('div', '', titel, el('p', '', T('Die ganze Quest steckt im Link. Änderst du später etwas, gib den neuen Link weiter.', 'The whole quest is inside the link. If you change something later, share the new link.')), el('div', 'link-zeile', feld, kopiere), zurNachricht,
    n > LINK_LANG ? el('p', 'warnkasten', T(`Der Link ist sehr lang (${n.toLocaleString('de-AT')} Zeichen). Manche Messenger und Mailprogramme schneiden ihn ab. Nimm besser die Datei.`, `The link is very long (${n.toLocaleString('en-GB')} characters). Some messengers and mail programs cut it off. Better use the file.`))
      : n > 2000 ? el('p', 'hinweis-klein', T(`Der Link hat ${n.toLocaleString('de-AT')} Zeichen. In Teams, Classroom oder einer Mail funktioniert er, zum Abtippen ist er nicht gedacht.`, `The link has ${n.toLocaleString('en-GB')} characters. It works in Teams, Classroom or an email, but nobody should type it.`)) : null,
    nachricht);
  const bild = n <= QR_GEHT ? qr(url) : null, rechts = el('div', 'qr-spalte');
  if (bild) {
    // Dicht gepackt ist der kleine Code auf der Seite nicht zu scannen. Dann gibt es nur den großen.
    const klein = n <= QR_GUT, c = maleQr(bild, 900); c.className = 'qr'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', T('QR-Code mit dem Link zur Quest', 'QR code with the link to the quest'));
    rechts.append(...(klein ? [c] : [el('div', 'qr-gross', symbol('foto'), el('strong', '', T('QR-Code für den Beamer', 'QR code for the projector')))]), el('div', 'reihe', knopf(T('Am Beamer zeigen', 'Show on the projector'), '', () => { geteilt(); zeigeBeamer(q, bild); }), knopf(T('Bild speichern', 'Save image'), 'klein', () => { geteilt(); maleQr(bild, 1600).toBlob((b) => { if (b) speichereDatei(dateiname(q.titel, 'png'), b); }); })),
      ...(n <= QR_GUT ? [] : [el('p', 'hinweis-klein', T('Deine Quest ist lang, der Code wird dicht. Probier ihn vorher mit einem Handy oder schick den Link.', 'Your quest is long, so the code is dense. Test it with a phone first or send the link.'))]));
  } else rechts.append(el('p', 'warnkasten', T('Für einen QR-Code ist der Link zu lang. Gib ihn über Teams oder Classroom weiter. Ein verbundenes Google Sheet hält den Link kurz.', 'The link is too long for a QR code. Share it in Teams or Classroom. A connected Google Sheet keeps the link short.')));
  box.replaceChildren(links, rechts);
  return url;
}
/** Vollbild für den Beamer: Code, Titel und was zu tun ist */
function zeigeBeamer(q: Quest, bild: NonNullable<ReturnType<typeof qr>>) {
  const w = oeffneFenster({ titel: q.titel || t().ohneTitel, klasse: 'qr-fenster' }), g = maleQr(bild, 1800); g.className = 'qr'; g.setAttribute('role', 'img'); g.setAttribute('aria-label', T('QR-Code mit dem Link zur Quest', 'QR code with the link to the quest'));
  w.inhalt.append(g, el('ol', 'beamer-schritte', ...[T('Code mit der Kamera scannen', 'Scan the code with your camera'), T('„Spiel starten“ antippen und Stationen lösen', 'Tap “Start game” and solve the stations'), T('Am Ende den Abschlusscode abgeben', 'Hand in the completion code at the end')].map((x) => el('li', '', x))));
}
