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
import { el, knopf, oeffneFenster } from '../ui/dom';
import { alteFassung, alteFassungHinweis, istDurchgesehen, merkeGeteilt, sieheDurch, zweifelhafte } from './durchsicht';
import { textfeld } from './formular';
import { aufgabenZahl, gemerkterText, type Umgebung } from './material';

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
    const r = el('input'); r.type = 'radio'; r.name = 'art'; r.checked = q.art === art; r.onchange = () => { q.art = art; u.merke(); male(); };
    return el('label', 'art-karte', r, el('span', '', el('strong', '', titel), el('small', '', text)));
  };
  male();
  const wahl = el('fieldset', 'arten', el('legend', '', T('Wie soll deine Klasse spielen?', 'How should your class play?')),
    karte('geschichte', T('Mit Geschichte', 'With the story'), T('„Sieben Seiten“: Eine Zeitkapsel, sieben Personen, sieben Siegel. Deine Aufgaben bringen die Seiten zurück. Braucht mehr Zeit als die Stationen allein.', '“Seven pages”: a time capsule, seven people, seven seals. Your tasks bring back the pages. Takes longer than the stations alone.')),
    karte('stationen', T('Nur Stationen', 'Stations only'), T('Deine Aufgaben stehen im Schulhaus, ohne Handlung. Gut für kurze Übungen.', 'Your tasks stand in the school, without a plot. Good for short practice.')));
  return el('div', 'schritt', el('section', 'kasten quest-felder',
    textfeld(T('Titel', 'Title'), q.titel, (v) => { q.titel = v.trim(); u.titel(); u.merke(); }, { max: GRENZEN.titel, platzhalter: T('zum Beispiel: Wetter und Klima, 2B', 'for example: Weather and climate, 2B') }),
    textfeld(T('Begrüßung am Startbildschirm (freiwillig)', 'Greeting on the start screen (optional)'), q.gruss, (v) => { q.gruss = v.trim(); u.merke(); }, { max: GRENZEN.satz, lang: 3, platzhalter: T('Worum geht es? Was sollen alle bis wann machen?', 'What is it about? What should everyone do, and by when?') }),
    textfeld(T('Schlusssatz (freiwillig)', 'Closing words (optional)'), q.schluss, (v) => { q.schluss = v.trim(); u.merke(); }, { max: GRENZEN.satz, lang: 2, platzhalter: T('zum Beispiel: Gut gemacht. Gib den Abschlusscode in Teams ab.', 'for example: Well done. Hand in your completion code in Teams.') }),
    el('p', 'hinweis-klein', T('Diese Texte stehen im Link. Schreib keine Namen von Schüler:innen hinein.', 'These texts are part of the link. Do not include names of students.'))),
  wahl, el('section', '', el('h2', '', T('Wo die Aufgaben stehen', 'Where the tasks stand')), raeume));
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
  const spielen = el('a', 'knopf-link', T('Im Spiel ausprobieren', 'Try it in the game')); spielen.href = `./index.html?probe=${q.id}`; spielen.target = '_blank';
  const fertig = istDurchgesehen(q), k = zweifelhafte(q).length;
  const durch = knopf(fertig ? T('Noch einmal durchsehen', 'Review again') : T('Alle Aufgaben durchsehen', 'Review all tasks'), fertig ? '' : 'haupt gross', () => sieheDurch(q, u.merke, () => { u.neuZeichnen(); document.querySelector<HTMLElement>('.probe button')?.focus({ preventScroll: true }); }, k && !fertig ? Math.max(0, q.zeilen.indexOf(zweifelhafte(q)[0])) : 0));
  if (alteFassung(q)) box.append(el('p', 'warnkasten alt', `${alteFassungHinweis()} ${T('Gib den Link oder die Datei von hier neu weiter.', 'Share the link or file from here again.')}`));
  box.append(el('section', 'kasten probe', el('div', '', el('h2', '', T('Vor dem Weitergeben', 'Before you share')), el('p', fertig ? 'passt' : '', fertig ? T(`${aufgabenZahl(q.zeilen.length)} durchgesehen.`, `${aufgabenZahl(q.zeilen.length)} reviewed.`)
    : q.durchgesehen ? T('Seit dem letzten Durchsehen hat sich etwas geändert. Schau die Aufgaben noch einmal durch.', 'Something has changed since your last review. Go through the tasks again.')
      : T(`${aufgabenZahl(da.length)} ${da.length === 1 ? 'steht' : 'stehen'} bereit. Sieh sie durch, wie deine Klasse sie sieht, mit eingetragener Lösung.`, `${aufgabenZahl(da.length)} ready. Go through them the way your class sees them, with the solution filled in.`)),
    k ? el('p', 'offen', k === 1 ? T('Eine Aufgabe wurde vielleicht falsch gelesen.', 'One task may have been read incorrectly.') : T(`${k} Aufgaben wurden vielleicht falsch gelesen.`, `${k} tasks may have been read incorrectly.`)) : null,
    offen ? el('p', 'offen', offen === 1 ? T('Eine Aufgabe ist unvollständig und fehlt im Spiel. Schau in Schritt 1 nach.', 'One task is incomplete and missing in the game. See step 1.') : T(`${offen} Aufgaben sind unvollständig und fehlen im Spiel. Schau in Schritt 1 nach.`, `${offen} tasks are incomplete and missing in the game. See step 1.`)) : null), el('div', 'reihe', durch, spielen)));
  const link = el('section', 'kasten');
  const datei = el('section', 'kasten', el('h2', '', T('Datei', 'File')),
    el('p', '', T('Deine Klasse öffnet das Spiel und wählt am Startbildschirm „Quest-Datei öffnen“. Bilder sind dabei. Heb die Datei auch als Sicherung auf.', 'Your class opens the game and chooses “Open quest file” on the start screen. Pictures are included. Keep the file as a backup, too.')),
    el('div', 'reihe', knopf(T('Datei herunterladen', 'Download file'), !q.tabelle && da.some((z) => z.medien.startsWith('data:')) ? 'haupt' : '', () => ladeHerunter(q, geteilt))),
    offen ? el('p', 'hinweis-klein', T('Unfertige Aufgaben sind in der Datei auch dabei, damit nichts verloren geht. Das Spiel lässt sie weg.', 'Unfinished tasks are in the file too, so nothing gets lost. The game leaves them out.')) : null, textDa,
    el('p', 'adresse-zeile', T('Adresse des Spiels: ', 'Address of the game: ') + spielAdresse()));
  const danach = el('section', 'kasten', el('h2', '', T('Nach dem Spielen', 'After the game')),
    el('p', '', T('Am Ende bekommt jede Person einen Abschlusscode. Lass dir die Codes schicken und füg alle auf einmal in die Prüfseite ein.', 'At the end everyone gets a completion code. Collect the codes and paste them all at once on the check page.')),
    (() => { const a = el('a', '', t().pruefseite); a.href = './pruefung.html'; return a; })(),
    el('details', '', el('summary', '', T('Für Fortgeschrittene', 'Advanced')), el('p', 'hinweis-klein', T('Die Aufgaben als Tabelle (CSV), zum Beispiel für ein Google Sheet. Eingebettete Bilder sind nicht dabei.', 'The tasks as a table (CSV), for example for a Google Sheet. Embedded pictures are not included.')),
      knopf(T('Tabelle herunterladen', 'Download table'), 'klein', () => speichereDatei(dateiname(q.titel, 'csv'), '\ufeff' + Papa.unparse(mitPaket(q.zeilen, dateiname(q.titel, '').replace(/\.$/, '')).map((z) => ({ ...z, medien: z.medien.startsWith('data:') ? '' : z.medien })), { columns: SPALTEN, escapeFormulae: true }), 'text/csv'))));
  box.append(el('div', 'zweispaltig gleich', link, el('div', 'stapel', datei, danach)));
  // Ohne Speicher findet das Spiel die Quest nicht. Dann nimmt auch die Probe den Link.
  void maleLink(link, { ...q, zeilen: da }, geteilt).then((url) => { if (!gespeichert) { if (url) spielen.href = url; else spielen.hidden = true; } });
  return box;
}

async function maleLink(box: HTMLElement, q: Quest, geteilt: () => void): Promise<string> {
  const titel = el('h2', '', T('Link und QR-Code', 'Link and QR code'));
  if (!q.tabelle && q.zeilen.some((z) => z.medien.startsWith('data:'))) {
    box.replaceChildren(titel, el('p', 'warnkasten', T('Deine Quest enthält eigene Bilder. Die sind für einen Link zu groß. Gib die Datei weiter.', 'Your quest contains your own pictures. They are too large for a link. Share the file instead.')));
    return '';
  }
  const url = spielAdresse() + (await packe(q)), n = url.length;
  const feld = el('input'); feld.type = 'text'; feld.readOnly = true; feld.value = url; feld.setAttribute('aria-label', T('Link zur Quest', 'Link to the quest')); feld.onfocus = () => feld.select(); feld.oncopy = geteilt;
  const kopiere = knopf(T('Link kopieren', 'Copy link'), 'haupt', async () => {
    try { await navigator.clipboard.writeText(url); } catch { feld.focus(); feld.select(); document.execCommand('copy'); }
    geteilt(); kopiere.lastElementChild!.textContent = t().kopiert; setTimeout(() => { kopiere.lastElementChild!.textContent = T('Link kopieren', 'Copy link'); }, 2500);
  });
  const teilen = typeof navigator.share === 'function' ? knopf(T('Teilen', 'Share'), '', () => { geteilt(); void navigator.share({ title: q.titel || t().ohneTitel, url }).catch(() => {}); }) : null;
  const kinder: (HTMLElement | null)[] = [titel, el('p', '', T('Die ganze Quest steckt im Link. Es gibt keinen Server, der sie speichert. Änderst du später etwas, gib den neuen Link weiter.', 'The whole quest is inside the link. There is no server that stores it. If you change something later, share the new link.')), feld, el('div', 'reihe', kopiere, teilen)];
  if (n > LINK_LANG) kinder.push(el('p', 'warnkasten', T(`Der Link ist sehr lang (${n.toLocaleString('de-AT')} Zeichen). Manche Messenger und Mailprogramme schneiden ihn ab. Nimm besser die Datei.`, `The link is very long (${n.toLocaleString('en-GB')} characters). Some messengers and mail programs cut it off. Better use the file.`)));
  else if (n > 2000) kinder.push(el('p', 'hinweis-klein', T(`Der Link hat ${n.toLocaleString('de-AT')} Zeichen. In Teams, Classroom oder einer Mail als Link einfügen, nicht abtippen lassen. Probier ihn einmal selbst aus.`, `The link has ${n.toLocaleString('en-GB')} characters. Insert it as a link in Teams, Classroom or an email. Test it once yourself.`)));
  const bild = n <= QR_GEHT ? qr(url) : null;
  if (bild) {
    const c = maleQr(bild, 900); c.className = 'qr'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', T('QR-Code mit dem Link zur Quest', 'QR code with the link to the quest'));
    kinder.push(c, el('p', 'hinweis-klein', n <= QR_GUT ? T('Der QR-Code passt auf ein Arbeitsblatt oder an den Beamer.', 'The QR code works on a worksheet or a projector.') : T('Dieser QR-Code ist sehr dicht. Zeig ihn groß am Beamer und probier ihn vorher mit einem Handy. Klein gedruckt lässt er sich kaum scannen.', 'This QR code is very dense. Show it large on a projector and test it with a phone first. It is hard to scan when printed small.')),
      el('div', 'reihe', knopf(T('Groß zeigen', 'Show large'), '', () => {
        geteilt();
        const w = oeffneFenster({ titel: q.titel || t().ohneTitel, klasse: 'weit qr-fenster' }), g = maleQr(bild, 1800); g.className = 'qr'; w.inhalt.append(g);
      }), knopf(T('QR-Code speichern', 'Save QR code'), '', () => { geteilt(); maleQr(bild, 1600).toBlob((b) => { if (b) speichereDatei(dateiname(q.titel, 'png'), b); }); })));
  } else kinder.push(el('p', 'warnkasten', T('Für einen QR-Code ist der Link zu lang. Gib den Link oder die Datei weiter, zum Beispiel über Teams oder Classroom. Ein verbundenes Google Sheet hält den Link kurz.', 'The link is too long for a QR code. Share the link or the file, for example in Teams or Classroom. A connected Google Sheet keeps the link short.')));
  box.replaceChildren(...kinder.filter((k): k is HTMLElement => !!k));
  return url;
}
