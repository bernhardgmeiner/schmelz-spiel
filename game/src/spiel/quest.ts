// Findet heraus, ob eine Quest gespielt werden soll, und lädt sie: aus dem Link (#q1-…), aus einer
// geöffneten Datei (?quest=…) oder aus der Werkstatt im selben Browser (?probe=…).

import { NAME } from '../name';
import { ohneStand } from '../aufgaben/adresse';
import type { Aufgabe } from '../aufgaben/daten';
import { entpacke, istQuestLink, leseDatei, QuestFehler, type Ladefehler } from '../aufgaben/packen';
import { fremdeServer, questPaket, type Quest } from '../aufgaben/quest';
import { ladeSheet, spielbar } from '../aufgaben/sheet';
import { hole, lege } from '../aufgaben/speicher';
import { l, t } from '../i18n';
import { el, knopf, oeffneFenster } from '../ui/dom';
import { merkeTitel } from '../paketname';

export interface GeladeneQuest { quest: Quest; paket: string; aufgaben: Aufgabe[] }

/** null: Es wurde keine Quest verlangt. Wirft QuestFehler, wenn sie sich nicht öffnen lässt. */
export async function holeQuest(): Promise<GeladeneQuest | null> {
  const p = new URLSearchParams(location.search), datei = p.get('quest'), probe = p.get('probe');
  let quest: Quest | null;
  if (istQuestLink(location.hash)) quest = await entpacke(ohneStand(location.hash));
  else if (datei || probe) {
    quest = await (datei ? hole('gespielt', datei) : hole('bibliothek', probe!)).catch(() => null);
    if (!quest) throw new QuestFehler('fehlt');
  } else return null;
  if (quest.tabelle) {
    try {
      const zeilen = await ladeSheet(quest.tabelle);
      if (!spielbar(zeilen).length) throw new QuestFehler('leer');
      quest.zeilen = zeilen;
      if (!probe) void lege('gespielt', quest).catch(() => {});
    } catch (e) {
      // Ohne Netz gilt die letzte Fassung, die dieser Browser gesehen hat
      const alt = quest.zeilen.length ? quest : await hole('gespielt', quest.id).catch(() => null);
      if (!alt?.zeilen.length) throw e;
      quest.zeilen = alt.zeilen;
    }
  }
  const aufgaben = spielbar(quest.zeilen);
  if (!aufgaben.length) throw new QuestFehler('leer');
  return { quest, paket: questPaket(quest.id), aufgaben };
}

// ---------- Startbildschirm ----------
const $ = (id: string) => document.getElementById(id)!;
/** Was beim Öffnen schiefging. Dann steht am Startbildschirm eine Erklärung statt „Los geht's“. */
let fehler: Ladefehler | null = null;
export const questKaputt = () => !!fehler;
const fehlerText = (art: Ladefehler) => t().questFehler[art];

export async function questLaden(): Promise<GeladeneQuest | null> {
  // Wer in derselben Seite einen anderen Link öffnet, bekommt die neue Quest
  addEventListener('hashchange', () => { if (istQuestLink(location.hash) || /[#&]stand=/.test(location.hash)) location.reload(); });
  try {
    const g = await holeQuest();
    if (g) merkeTitel(g.paket, g.quest.titel || t().ohneTitel);
    return g;
  } catch (e) {
    if (!(e instanceof QuestFehler)) console.error(e);
    fehler = e instanceof QuestFehler ? e.art : 'kaputt';
    return null;
  }
}

const SERVER = 5;
export const serverListe = (s: string[]) => (s.length > SERVER ? t().undWeitere(s.slice(0, SERVER).join(', '), s.length - SERVER) : s.join(', '));

export const questStart = {
  texte(g: GeladeneQuest | null, abenteuer = false) {
    const kasten = $('start-quest'), x = t(), probe = new URLSearchParams(location.search).get('probe');
    kasten.replaceChildren(); startKarte(g, probe, abenteuer);
    document.body.classList.toggle('mit-quest', !!g); document.body.classList.toggle('quest-kaputt', !!fehler);
    if (fehler) { $('start-unter').textContent = ''; $('start-vorspann').textContent = ''; kasten.append(el('p', 'quest-fehler', fehlerText(fehler))); return; }
    if (!g) return;
    const { quest: q } = g, server = fremdeServer(q.zeilen), titel = q.titel || x.ohneTitel;
    document.title = `${titel} · ${NAME}`;
    document.querySelector('.start-marke')!.textContent = l({ de: `${NAME} · Quest im Schulhaus`, en: `${NAME} · Quest at school` });
    $('start-titel').textContent = titel; $('start-titel').style.setProperty('--wort', String(Math.max(7, ...titel.split(/[\s-]+/).map((w) => w.length)))); $('start-titel').dataset.lang = titel.length > 44 ? 'sehr' : titel.length > 22 ? 'ja' : '';
    $('start-unter').textContent = x.questUmfang(g.aufgaben.length, q.art === 'geschichte');
    $('start-vorspann').textContent = q.gruss || (q.art === 'geschichte' ? x.vorspann : x.vorspannFrei);
    kasten.append(el('p', 'quest-hinweis', [x.questVon, q.tabelle && x.questSheet, server.length && x.questBilder(serverListe(server))].filter(Boolean).join(' ')));
    // Niemand soll einen Server hinter anderen verstecken können: Alle lassen sich aufklappen
    if (server.length > SERVER) kasten.append(el('details', 'quest-hinweis', el('summary', '', x.alleServer), el('p', '', server.join(', '))));
  },
  /** Gibt true zurück, wenn es nichts zu spielen gibt. */
  knoepfe(g: GeladeneQuest | null, geloest: number, vonVorn?: () => void): boolean {
    const x = t();
    if (fehler) {
      const meldet = (s: string) => { $('start-meldung').textContent = s; };
      $('start-knoepfe').replaceChildren(dateiKnopf('haupt gross', meldet), el('div', 'start-zweite', knopf(x.questVerlassen, '', () => { location.href = location.pathname; })));
      meldet(''); return true;
    }
    // Beim Testen bleibt der Stand wie bei der Klasse. Nach einer Korrektur lässt sich hier alles noch einmal lösen.
    if (g && geloest && vonVorn && new URLSearchParams(location.search).get('probe')) $('start-lehr').querySelector('.lehr-knoepfe')?.append(knopf(x.vonVorn, '', vonVorn, 'neu'));
    return false;
  },
  datei: (meldet: (s: string) => void) => dateiKnopf('still', meldet),
};

const weg = (text: string, href: string, klasse = '') => { const a = el('a', klasse, text); a.href = href; return a; };
/** Rechts unten: der Eingang für Lehrkräfte. Er besteht nur aus Links und geht deshalb schon, während die Schule noch lädt. */
function startKarte(g: GeladeneQuest | null, probe: string | null, abenteuer: boolean) {
  const x = t(), box = $('start-lehr'); box.className = '';
  if (probe && g) {
    box.className = 'probe';
    box.replaceChildren(el('h2', '', l({ de: 'Probelauf', en: 'Test run' })), el('p', '', l({ de: 'So sieht deine Klasse die Quest. Spiel sie ruhig einmal durch.', en: 'This is what your class sees. Feel free to play it through.' })),
      el('div', 'lehr-knoepfe', weg(x.zurWerkstatt, `werkstatt.html?quest=${g.quest.id}&schritt=3`, 'knopf-link')));
  } else if (g) { box.className = 'nur-links'; box.replaceChildren(weg(x.questVerlassen, location.pathname)); }
  else if (fehler) box.replaceChildren();
  else if (abenteuer) { box.className = 'nur-links'; box.replaceChildren(weg(x.zurUebersicht, location.pathname)); }
  else box.replaceChildren(el('h2', '', x.questBauen), el('p', '', l({ de: 'Aus deinem Arbeitsblatt oder deinen eigenen Fragen wird ein Spiel im Schulhaus. Andere spielen es über einen Link, ohne Konto.', en: 'Turn your worksheet or your own questions into a game at school. Others play it through a link, no account needed.' })), el('p', 'kurz', l({ de: 'Deine Fragen werden zum Spiel.', en: 'Your questions become a game.' })),
    el('div', 'lehr-knoepfe', weg(l({ de: 'Zur Werkstatt', en: 'Open the workshop' }), 'werkstatt.html', 'knopf-link'), weg(l({ de: 'Ergebnisse ansehen', en: 'View results' }), 'pruefung.html')));
}

/** „Nur Stationen“: Schlusssatz und Abschlusscode, wenn alles gelöst ist. */
export function questFertig(g: GeladeneQuest, code: () => void) {
  const x = t(), w = oeffneFenster({ titel: x.questFertig, klasse: 'schmal' });
  if (g.quest.schluss) w.inhalt.append(el('blockquote', 'lehrwort', g.quest.schluss));
  w.inhalt.append(el('p', '', x.questFertigText));
  w.fuss.append(knopf(x.endeWeiter, '', w.schliessen), knopf(x.abschluss, 'haupt', () => { w.schliessen(); code(); }, 'code'));
}

/** Datei wählen, prüfen, im Browser ablegen und spielen. meldet() bekommt den Text, wenn etwas nicht geht. */
function dateiKnopf(klasse: string, meldet: (text: string) => void): HTMLElement {
  const wahl = el('input'); wahl.type = 'file'; wahl.accept = '.json,.schmelz,application/json'; wahl.hidden = true;
  wahl.onchange = async () => {
    const f = wahl.files?.[0]; wahl.value = '';
    if (!f) return;
    try {
      const q = await leseDatei(f);
      if (!q.tabelle && !spielbar(q.zeilen).length) throw new QuestFehler('leer');
      try { await lege('gespielt', q); } catch { meldet(t().speicherZu); return; }
      location.href = `${location.pathname}?quest=${q.id}`;
    } catch (e) { meldet(fehlerText(e instanceof QuestFehler ? e.art : 'kaputt')); }
  };
  return el('span', '', wahl, knopf(t().dateiOeffnen, klasse, () => wahl.click(), 'buch'));
}
