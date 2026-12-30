// Eine einzelne Aufgabe im Fenster bearbeiten. Gearbeitet wird auf einer Kopie, erst „Übernehmen“ ändert die Quest.

import { zeigeAufgabe } from '../aufgaben/ansicht';
import { verkleinere } from '../aufgaben/bild';
import { leseAufgaben, medienUrl, SPALTEN, type AufgabenTyp, type Zeile } from '../aufgaben/daten';
import { maengel, teile, luecken, TYPNAMEN } from '../aufgaben/pruefen';
import { mitBruch, ohneStrich } from '../aufgaben/lesen';
import { leseLoesung, zeigeZahl } from '../aufgaben/zahl';
import { erlaubtesMedium, GRENZEN, neueKennung } from '../aufgaben/quest';
import { l } from '../i18n';
import { BEREICHE, PLAETZE } from '../spiel/orte';
import { el, frage, knopf, oeffneFenster } from '../ui/dom';
import { deuteZahl, lesartZeile, zahlSprache } from './zahlfeld';

const T = (de: string, en: string) => l({ de, en });
const HILFE = (): Record<AufgabenTyp, string> => ({
  multiple_choice: T('Hak alle richtigen Antworten an. Das Spiel mischt die Reihenfolge.', 'Tick every correct answer. The game shuffles the order.'),
  wahr_falsch: T('Schreib oben eine Aussage und leg fest, ob sie stimmt.', 'Write a statement above and say whether it is true.'),
  lueckentext: T('Setz im Text drei Unterstriche ___ für jede Lücke. Mehrere gültige Lösungen trennst du mit einem Schrägstrich: colour/color', 'Put three underscores ___ in the text for each gap. Separate several valid solutions with a slash: colour/color'),
  zuordnen: T('Links der Begriff, rechts das Gegenstück. Das Spiel mischt die rechte Seite.', 'The term on the left, its counterpart on the right. The game shuffles the right side.'),
  reihenfolge: T('Schreib die Einträge in der richtigen Reihenfolge auf. Das Spiel mischt sie.', 'Write the items in the correct order. The game shuffles them.'),
  zahl: T('Darunter siehst du, wie das Spiel große Zahlen wie 1.500 liest. Beim Spielen gelten Komma und Punkt.', 'Below you see how the game reads large numbers such as 1,500. In the game, both comma and point work.'),
  bild_klick: T('Wähl ein Bild und klick dann auf die richtige Stelle.', 'Choose a picture, then click the right spot.'),
  dialog: T('Eine Zeile pro Satz: „Name: Satz“. Darunter die richtige Antwort mit * und falsche mit - am Anfang.', 'One line per sentence: “Name: sentence”. Below it, the correct answer starting with * and wrong ones with -.'),
});
export const SPRACHEN = (): [string, string][] => [['', T('keine Angabe', 'not set')], ['de', T('Deutsch', 'German')], ['en', T('Englisch', 'English')], ['fr', T('Französisch', 'French')], ['es', T('Spanisch', 'Spanish')], ['it', T('Italienisch', 'Italian')], ['la', T('Latein', 'Latin')]];

export const leereZeile = (typ: AufgabenTyp): Zeile => ({ ...Object.fromEntries(SPALTEN.map((s) => [s, ''])), id: neueKennung(), typ, punkte: '10' });
export function vorschau(z: Zeile) {
  const a = leseAufgaben([{ ...z, id: z.id || 'vorschau' }]).aufgaben[0];
  if (a) void zeigeAufgabe(a, new Map(), false);
}

export function auswahl(name: string, wert: string, werte: [string, string][], f: (v: string) => void, klasse = '') {
  const s = el('select');
  s.append(...werte.map(([v, n]) => new Option(n, v)));
  s.value = wert; s.onchange = () => f(s.value);
  return el('label', klasse, el('span', '', name), s);
}
export function textfeld(name: string, wert: string, f: (v: string) => void, o: { lang?: number; max?: number; hilfe?: string; platzhalter?: string; klasse?: string } = {}) {
  const i = o.lang ? el('textarea') : el('input');
  i.value = wert; i.maxLength = o.max ?? GRENZEN.kurz;
  if (o.lang) (i as HTMLTextAreaElement).rows = o.lang; else (i as HTMLInputElement).type = 'text';
  if (o.platzhalter) i.placeholder = o.platzhalter;
  i.oninput = () => f(i.value);
  return el('label', o.klasse ?? '', el('span', '', name), i, o.hilfe ? el('small', 'hinweis-klein', o.hilfe) : null);
}

let offenesFormular: (() => boolean) | null = null;
/** Steht in einem offenen Formular etwas, das noch nicht in der Liste ist? */
export const formularGeaendert = () => !!offenesFormular?.();

/** bilderFrei: Zeichen, die für Bilder dieser Quest noch übrig sind */
export function bearbeite(alt: Zeile, neu: boolean, bilderFrei: number, fertig: (z: Zeile) => void) {
  const z = { ...alt }, typen = TYPNAMEN();
  let anfang = JSON.stringify(z), gespeichert = false;
  const merk = new Map<string, [string, string]>(), offen = () => !gespeichert && JSON.stringify(z) !== anfang;
  offenesFormular = offen;
  const w = oeffneFenster({ titel: neu ? T('Neue Aufgabe', 'New task') : T('Aufgabe bearbeiten', 'Edit task'), klasse: 'weit formular-fenster', beiZu: () => { if (offenesFormular === offen) offenesFormular = null; }, vorZu: () => {
    if (!offen()) return true;
    frage(T('Änderungen verwerfen?', 'Discard changes?'), T('Was du hier geschrieben hast, ist noch nicht in der Liste.', 'What you have written here is not in the list yet.'), T('Verwerfen', 'Discard'), () => { gespeichert = true; w.schliessen(); });
    return false;
  } });
  const antworten = el('div', 'breit'), bildBox = el('div', 'breit'), pruef = el('div', 'pruef'), form = el('div', 'formular');
  const zeigen = knopf(T('Vorschau', 'Preview'), '', () => vorschau(z));
  const geaendert = () => {
    const m = maengel(z);
    zeigen.disabled = m.length > 0;
    pruef.replaceChildren(...(m.length ? m.map((x) => el('p', 'offen', x)) : [el('p', 'passt', T('Die Aufgabe ist vollständig.', 'The task is complete.'))]));
  };
  const setze = (a: string, r: string) => { z.antworten = a; z.richtig = r; geaendert(); };
  const feld = (wert: string, name: string, f: (v: string) => void) => { const i = el('input'); i.type = 'text'; i.value = wert; i.maxLength = GRENZEN.kurz; i.setAttribute('aria-label', name); i.oninput = () => f(ohneStrich(i.value)); return i; };

  /** Einträge untereinander, mit „Dazu“ und „Weg“ */
  function reihen<E>(werte: E[], leer: E, klasse: string, bau: (e: E, nr: number) => HTMLElement[], sichern: () => void, dazu: string) {
    const box = el('div', 'eintraege');
    const male = (fokus = -1) => {
      box.replaceChildren(...werte.map((e, i) => {
        const weg = knopf('', 'klein nur-symbol', () => { werte.splice(i, 1); sichern(); male(Math.max(0, i - 1)); }, 'zu');
        weg.setAttribute('aria-label', T(`Eintrag ${i + 1} entfernen`, `Remove item ${i + 1}`));
        return el('div', `eintrag-zeile ${klasse}`, ...bau(e, i), weg);
      }));
      if (fokus >= 0) box.children[fokus]?.querySelector<HTMLElement>('input[type="text"]')?.focus();
    };
    male();
    const mehr = knopf(dazu, 'klein', () => { werte.push(structuredClone(leer)); male(werte.length - 1); mehr.disabled = werte.length >= GRENZEN.eintraege; });
    mehr.disabled = werte.length >= GRENZEN.eintraege; box.addEventListener('click', () => { mehr.disabled = werte.length >= GRENZEN.eintraege; });
    return el('div', '', box, mehr);
  }

  function maleAntworten() {
    const a = teile(z.antworten), r = teile(z.richtig), inhalt: HTMLElement[] = [];
    switch (z.typ as AufgabenTyp) {
      case 'multiple_choice': {
        const e = (a.length ? a : ['', '', '']).map((text) => ({ text, ok: !!text && r.includes(text) }));
        const s = () => { const v = e.filter((x) => x.text.trim()); setze(v.map((x) => x.text.trim()).join('|'), v.filter((x) => x.ok).map((x) => x.text.trim()).join('|')); };
        inhalt.push(reihen(e, { text: '', ok: false }, 'haken', (x, i) => {
          const h = el('input'); h.type = 'checkbox'; h.checked = x.ok; h.setAttribute('aria-label', T(`Antwort ${i + 1} ist richtig`, `Answer ${i + 1} is correct`));
          h.onchange = () => { x.ok = h.checked; s(); };
          return [el('label', 'haken-feld', h), feld(x.text, T(`Antwort ${i + 1}`, `Answer ${i + 1}`), (v) => { x.text = v; s(); })];
        }, s, T('Antwort dazu', 'Add answer')));
        break;
      }
      case 'wahr_falsch': inhalt.push(auswahl(T('Die Aussage', 'The statement'), r[0]?.toLowerCase() ?? '', [['', T('bitte wählen', 'please choose')], ['wahr', T('stimmt', 'is true')], ['falsch', T('stimmt nicht', 'is false')]], (v) => setze('', v))); break;
      case 'lueckentext': {
        const e = Array.from({ length: luecken(z.frage) }, (_, i) => r[i] ?? '');
        let liste = a.join('; ');
        const s = () => setze(liste.split(';').map((x) => mitBruch(x.trim())).filter(Boolean).join('|'), e.map((x) => x.trim()).join('|'));
        inhalt.push(...e.map((x, i) => textfeld(T(`Lücke ${i + 1}`, `Gap ${i + 1}`), x, (v) => { e[i] = mitBruch(ohneStrich(v)); s(); })),
          textfeld(T('Auswahlliste (freiwillig)', 'Word list (optional)'), liste, (v) => { liste = ohneStrich(v); s(); }, { platzhalter: 'goes; go; going', hilfe: T('Mit Liste wählt man aus, ohne Liste tippt man. Trenn die Wörter mit Strichpunkt, die Lösungen gehören dazu.', 'With a list you choose, without a list you type. Separate the words with semicolons and include the solutions.') }));
        break;
      }
      case 'zuordnen': {
        const e = (a.length ? a : ['', '', '']).map((x) => { const i = x.indexOf('='); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });
        const s = () => setze(e.filter((x) => x[0].trim() || x[1].trim()).map((x) => `${x[0]} = ${x[1]}`).join('|'), '');
        inhalt.push(reihen(e, ['', ''], 'paarung', (x, i) => [feld(x[0], T(`Begriff ${i + 1}`, `Term ${i + 1}`), (v) => { x[0] = v.replace(/=/g, ':'); s(); }), feld(x[1], T(`Gegenstück ${i + 1}`, `Counterpart ${i + 1}`), (v) => { x[1] = v; s(); })], s, T('Paar dazu', 'Add pair')));
        break;
      }
      case 'reihenfolge': {
        const e = (a.length ? a : ['', '', '']).map((text) => ({ text })), s = () => setze(e.map((x) => x.text.trim()).filter(Boolean).join('|'), '');
        inhalt.push(reihen(e, { text: '' }, 'nummer', (x, i) => [el('b', '', String(i + 1)), feld(x.text, T(`Eintrag ${i + 1}`, `Item ${i + 1}`), (v) => { x.text = v; s(); })], s, T('Eintrag dazu', 'Add item')));
        break;
      }
      case 'zahl': {
        const sp = zahlSprache(z), n = leseLoesung(r[0] ?? '', sp), roh = (r[0] ?? '').replace('+-', '±').split('±').map((x) => x.trim()), lesart = el('div', 'lesart');
        // Mehrdeutiges aus älteren Quests bleibt so stehen, wie es getippt wurde, bis sich jemand entscheidet
        const v = [n && n.werte.length < 2 ? zeigeZahl(n.werte[0], sp) : roh[0] ?? '', n?.ab ? zeigeZahl(n.ab, sp) : roh[1] ?? ''];
        const s = () => { const ganz = v[0].trim() + (v[1].trim() ? `±${v[1].trim()}` : ''), d = deuteZahl(ganz, sp); setze('', d.richtig); lesart.replaceChildren(...lesartZeile(d, ganz, sp, (x) => setze('', x))); };
        if (n && n.werte.length > 1) { const d = deuteZahl(r[0], sp); lesart.replaceChildren(...lesartZeile(d, r[0], sp, (x) => setze('', x))); }
        inhalt.push(el('div', 'zwei', textfeld(T('Richtige Zahl', 'Correct number'), v[0], (x) => { v[0] = x; s(); }, { max: 20 }), textfeld(T('Erlaubte Abweichung (freiwillig)', 'Allowed difference (optional)'), v[1], (x) => { v[1] = x; s(); }, { max: 20, platzhalter: sp.startsWith('en') ? '0.5' : '0,5' })), lesart);
        break;
      }
      case 'dialog': {
        const text = a.map((x) => x.replace(/^([*-])\s*/, '$1 ')).join('\n');
        inhalt.push(textfeld(T('Gespräch', 'Conversation'), text, (v) => setze(v.split('\n').map((x) => ohneStrich(x.trim()).replace(/^([*-])\s*/, '$1')).filter(Boolean).join('|'), ''), { lang: 8, max: GRENZEN.text, platzhalter: T('Kellnerin: Was darf es sein?\n* Einen Tee, bitte.\n- Gib Tee.', 'Waiter: What would you like?\n* A cup of tea, please.\n- Give me tea.') }));
        break;
      }
      case 'bild_klick': {
        if (!z.medien) break;
        const p = (r[0] ?? '').split(',').map(Number), k = p.length === 3 && p.every(Number.isFinite) ? p : [NaN, NaN, 8];
        const bild = el('img'), punkt = el('i'), rahmen = el('div', 'klickbild', bild, punkt);
        bild.referrerPolicy = 'no-referrer'; bild.src = medienUrl(z.medien); bild.alt = T('Bild der Aufgabe', 'Picture for the task');
        bild.onerror = () => rahmen.replaceChildren(el('p', 'hinweis-klein', T('Dieses Bild lässt sich nicht laden.', 'This picture cannot be loaded.')));
        const male = () => { punkt.hidden = Number.isNaN(k[0]); Object.assign(punkt.style, { left: `${k[0]}%`, top: `${k[1]}%`, width: `${k[2] * 2}%`, aspectRatio: '1' }); };
        const s = () => { male(); if (!Number.isNaN(k[0])) setze('', k.map((x) => +x.toFixed(1)).join(',')); };
        rahmen.onclick = (e) => { const b = bild.getBoundingClientRect(); if (!b.width) return; k[0] = ((e.clientX - b.left) / b.width) * 100; k[1] = ((e.clientY - b.top) / b.height) * 100; s(); };
        // Auch ohne Maus: Pfeiltasten verschieben die Stelle
        rahmen.tabIndex = 0; rahmen.setAttribute('role', 'application'); rahmen.setAttribute('aria-label', T('Richtige Stelle, mit den Pfeiltasten verschiebbar', 'Right spot, move it with the arrow keys'));
        rahmen.onkeydown = (e) => {
          const d = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] } as Record<string, number[]>)[e.key];
          if (!d) return;
          e.preventDefault();
          k[0] = Math.min(100, Math.max(0, (Number.isNaN(k[0]) ? 50 : k[0]) + d[0])); k[1] = Math.min(100, Math.max(0, (Number.isNaN(k[1]) ? 50 : k[1]) + d[1])); s();
        };
        const g = el('input'); g.type = 'range'; g.min = '2'; g.max = '25'; g.value = String(k[2]); g.oninput = () => { k[2] = +g.value; s(); };
        male();
        inhalt.push(rahmen, el('label', '', el('span', '', T('Größe des Zielbereichs', 'Size of the target area')), g));
        break;
      }
    }
    antworten.replaceChildren(el('div', 'name', z.typ === 'wahr_falsch' ? T('Lösung', 'Solution') : T('Antworten', 'Answers')), el('p', 'hinweis-klein', HILFE()[z.typ as AufgabenTyp]), ...inhalt);
  }

  function maleBild(meldung = '') {
    const wahl = el('input'); wahl.type = 'file'; wahl.accept = 'image/*'; wahl.hidden = true;
    wahl.onchange = async () => {
      const f = wahl.files?.[0]; if (!f) return;
      maleBild(T('Das Bild wird verkleinert …', 'Making the picture smaller …'));
      try {
        const d = await verkleinere(f);
        if (d.length > bilderFrei) { maleBild(T('In dieser Quest ist kein Platz mehr für Bilder. Entfern ein anderes Bild oder mach eine zweite Quest.', 'There is no more room for pictures in this quest. Remove another picture or make a second quest.')); return; }
        z.medien = d; if (z.typ === 'bild_klick') z.richtig = '';
        maleBild(); maleAntworten(); geaendert();
      } catch { maleBild(T('Dieses Bild lässt sich nicht lesen. Nimm ein JPG oder PNG.', 'This picture cannot be read. Use a JPG or PNG.')); }
    };
    const setzeMedium = (m: string) => { z.medien = m; if (z.typ === 'bild_klick') z.richtig = ''; maleBild(); maleAntworten(); geaendert(); };
    const eingebettet = z.medien.startsWith('data:');
    let klein: HTMLElement | null = null;
    if (z.medien && !z.medien.startsWith('klang:') && !/\.(mp3|ogg|wav|m4a|mp4|webm)$/i.test(z.medien)) { const b = el('img', 'bild-klein'); b.referrerPolicy = 'no-referrer'; b.src = medienUrl(z.medien); b.alt = T('Gewähltes Bild', 'Chosen picture'); klein = b; }
    const adresse = el('input'); adresse.type = 'text'; adresse.value = eingebettet ? '' : z.medien; adresse.placeholder = 'https://…';
    const nimm = knopf(T('Verwenden', 'Use'), 'klein', () => {
      const m = erlaubtesMedium(adresse.value);
      if (adresse.value.trim() && !m) { maleBild(T('Diese Adresse geht nicht. Sie muss mit https:// beginnen.', 'This address does not work. It has to start with https://.')); return; }
      setzeMedium(m);
    });
    bildBox.replaceChildren(el('div', 'name', z.typ === 'bild_klick' ? T('Bild', 'Picture') : T('Bild (freiwillig)', 'Picture (optional)')), wahl,
      el('div', 'reihe', klein, knopf(z.medien ? T('Anderes Bild', 'Other picture') : T('Bild wählen', 'Choose picture'), 'klein', () => wahl.click(), 'foto'), z.medien ? knopf(T('Bild entfernen', 'Remove picture'), 'klein', () => setzeMedium('')) : null),
      el('p', 'hinweis-klein', meldung || T('Eigene Bilder gibst du mit der Datei weiter. In einen Link passen sie nicht.', 'You share your own pictures with the file. They do not fit into a link.')),
      el('details', '', el('summary', '', T('Bild oder Ton von einer Internetadresse', 'Picture or sound from a web address')), el('div', 'reihe adresse', adresse, nimm),
        el('p', 'hinweis-klein', T('Beim Spielen wird die Datei von diesem Server geladen. Töne gehen auch so: klang:C4,E4,G4', 'The file is loaded from that server during the game. Notes also work: klang:C4,E4,G4'))));
    if (meldung) bildBox.querySelector('.hinweis-klein')!.setAttribute('role', 'status');
  }

  const platz = Object.keys(PLAETZE).map((p): [string, string] => { const [b, nr] = p.split('-'); return [p, `${b === 'aula' ? 'Atrium' : l(BEREICHE.find((x) => x.id === b)?.name ?? { de: b, en: b })} ${nr}`]; });
  function male() {
    form.replaceChildren(
      auswahl(T('Aufgabenart', 'Task type'), z.typ, Object.entries(typen), (v) => {
        // Zurückgewechselt sind die Antworten wieder da. Zwischen Auswahl und Reihenfolge kommen die Einträge mit.
        merk.set(z.typ, [z.antworten, z.richtig]);
        const da = merk.get(v), liste = ['multiple_choice', 'reihenfolge'], mit = liste.includes(v) && liste.includes(z.typ) ? z.antworten : '';
        z.typ = v; [z.antworten, z.richtig] = da ?? [mit, '']; male(); geaendert(); form.querySelector('select')?.focus();
      }, 'halb'),
      textfeld(T('Titel (freiwillig)', 'Title (optional)'), z.titel, (v) => { z.titel = v; }, { klasse: 'halb', platzhalter: T('Steht über der Aufgabe', 'Shown above the task') }),
      textfeld(z.typ === 'dialog' ? T('Einleitung (freiwillig)', 'Introduction (optional)') : z.typ === 'wahr_falsch' ? T('Aussage', 'Statement') : T('Aufgabentext', 'Task text'), z.frage,
        (v) => { const vorher = luecken(z.frage); z.frage = v; if (z.typ === 'lueckentext' && luecken(v) !== vorher) maleAntworten(); geaendert(); }, { lang: 3, max: GRENZEN.text, klasse: 'breit' }),
      ...(z.typ === 'bild_klick' ? [bildBox, antworten] : [antworten, bildBox]),
      textfeld(T('Tipp nach einem Fehler', 'Hint after a mistake'), z.hinweis, (v) => { z.hinweis = v; }, { lang: 2, klasse: 'halb' }),
      textfeld(T('Gut zu wissen, nach dem Lösen', 'Good to know, after solving'), z.wissen, (v) => { z.wissen = v; }, { lang: 2, klasse: 'halb', max: GRENZEN.text }),
      el('details', 'breit mehr', el('summary', '', T('Mehr Angaben', 'More options')), el('div', 'formular',
        textfeld(T('Fach', 'Subject'), z.fach, (v) => { z.fach = v; }, { max: 40 }),
        auswahl(T('Sprache der Aufgabe', 'Language of the task'), z.sprache, SPRACHEN(), (v) => { z.sprache = v; if (z.typ === 'zahl') maleAntworten(); }),
        textfeld(T('Punkte', 'Points'), z.punkte, (v) => { z.punkte = v.replace(/\D/g, ''); }, { max: 3 }),
        auswahl(T('Platz im Schulhaus', 'Place in the school'), z.ort.toLowerCase(), [['', T('automatisch', 'automatic')], ...platz], (v) => { z.ort = v; geaendert(); }),
        textfeld(T('Person statt Pult (erfunden)', 'Person instead of a desk (invented)'), z.figur, (v) => { z.figur = v; }, { max: 40 }),
        textfeld(T('Quelle und Lizenz', 'Source and licence'), z.quelle, (v) => { z.quelle = v; }))));
    maleBild(); maleAntworten();
  }
  male(); geaendert(); anfang = JSON.stringify(z);
  w.inhalt.append(form, pruef);
  const nehmen = () => { if (z.typ === 'reihenfolge') z.richtig = ''; z.punkte = String(Math.min(100, Math.max(1, +z.punkte || 10))); gespeichert = true; w.schliessen(); fertig(z); };
  w.fuss.append(zeigen, knopf(T('Abbrechen', 'Cancel'), '', w.schliessen), knopf(T('Übernehmen', 'Save task'), 'haupt', nehmen));
}
