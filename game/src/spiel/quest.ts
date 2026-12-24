// Findet heraus, ob eine Quest gespielt werden soll, und lädt sie: aus dem Link (#q1-…), aus einer
// geöffneten Datei (?quest=…) oder aus der Werkstatt im selben Browser (?probe=…).

import { leseAufgaben, type Aufgabe, type Zeile } from '../aufgaben/daten';
import { liesTabelle } from '../aufgaben/lesen';
import { entpacke, istQuestLink, leseBegrenzt, leseDatei, QuestFehler, type Ladefehler } from '../aufgaben/packen';
import { maengel } from '../aufgaben/pruefen';
import { bereinigeZeilen, fremdeServer, googleAdresse, GRENZEN, questPaket, type Quest } from '../aufgaben/quest';
import { hole, lege } from '../aufgaben/speicher';
import { t } from '../i18n';
import { el, knopf, oeffneFenster } from '../ui/dom';
import { merkeTitel } from '../ui/seiten';

export interface GeladeneQuest { quest: Quest; paket: string; aufgaben: Aufgabe[] }

/** Aufgaben, die im Spiel funktionieren. Unvollständige fallen weg, damit niemand an ihnen hängen bleibt. */
export const spielbar = (zeilen: Zeile[]): Aufgabe[] => leseAufgaben(zeilen.filter((z) => !maengel(z, { has: () => false }).length)).aufgaben;

/** Lädt ein veröffentlichtes Google Sheet. Die Adresse wird hier noch einmal geprüft. */
export async function ladeSheet(adresse: string): Promise<Zeile[]> {
  const url = googleAdresse(adresse);
  if (!url) throw new QuestFehler('tabelle');
  try {
    const r = await fetch(url, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(15000) });
    if (!r.ok || !r.body) throw new QuestFehler('tabelle');
    return bereinigeZeilen(liesTabelle(await leseBegrenzt(r.body, GRENZEN.tabelle)).zeilen);
  } catch (e) { throw e instanceof QuestFehler ? e : new QuestFehler('tabelle'); }
}

/** null: Es wurde keine Quest verlangt. Wirft QuestFehler, wenn sie sich nicht öffnen lässt. */
export async function holeQuest(): Promise<GeladeneQuest | null> {
  const p = new URLSearchParams(location.search), datei = p.get('quest'), probe = p.get('probe');
  let quest: Quest | null;
  if (istQuestLink(location.hash)) quest = await entpacke(location.hash);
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
const fehlerText = (art: Ladefehler) => t().questFehler[art];

export async function questLaden(): Promise<GeladeneQuest | null> {
  // Wer in derselben Seite einen anderen Link öffnet, bekommt die neue Quest
  addEventListener('hashchange', () => { if (istQuestLink(location.hash)) location.reload(); });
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

export const questStart = {
  texte(g: GeladeneQuest | null) {
    const kasten = $('start-quest'), x = t();
    kasten.replaceChildren();
    document.body.classList.toggle('mit-quest', !!g || !!fehler);
    if (fehler) { $('start-vorspann').textContent = ''; kasten.append(el('p', 'quest-fehler', fehlerText(fehler))); return; }
    if (!g) return;
    const { quest: q } = g, server = fremdeServer(q.zeilen);
    document.title = `${q.titel || x.ohneTitel} · Schmelz`;
    $('start-unter').textContent = q.titel || x.ohneTitel;
    $('start-vorspann').textContent = q.gruss || (q.art === 'geschichte' ? x.vorspann : x.vorspannFrei);
    kasten.append(el('p', 'quest-umfang', x.questUmfang(g.aufgaben.length, q.art === 'geschichte')),
      el('p', 'quest-hinweis', [x.questVon, q.tabelle && x.questSheet, server.length && x.questBilder(server.slice(0, 3).join(', '))].filter(Boolean).join(' ')));
  },
  /** Gibt true zurück, wenn es nichts zu spielen gibt. */
  knoepfe(g: GeladeneQuest | null, lehrkraefte: () => void, geloest: number, anzahl: number): boolean {
    const x = t(), box = $('start-lehr'), meldet = (s: string) => { $('start-meldung').textContent = s; };
    const weg = (text: string, href: string) => { const a = el('a', '', text); a.href = href; return a; };
    if (fehler) {
      $('start-knoepfe').replaceChildren(dateiKnopf('haupt', meldet), knopf(x.questVerlassen, '', () => { location.href = location.pathname; }));
      box.replaceChildren(); meldet('');
      return true;
    }
    const probe = new URLSearchParams(location.search).get('probe');
    if (g) {
      if (geloest) meldet(x.questStand(geloest, anzahl));
      box.className = 'nur-links';
      box.replaceChildren(probe ? weg(x.zurWerkstatt, `werkstatt.html?quest=${g.quest.id}&schritt=3`) : weg(x.questVerlassen, location.pathname));
    } else {
      box.className = '';
      box.replaceChildren(el('strong', '', x.lehrkraefte), knopf(x.lehrMaterial, '', lehrkraefte, 'lehr'), dateiKnopf('still', meldet));
    }
    return false;
  },
};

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
