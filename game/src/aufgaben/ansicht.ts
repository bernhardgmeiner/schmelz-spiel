// Zeigt eine Aufgabe als Fenster über der Spielwelt und prüft die Antwort.
// Wird auch von der Aufgaben-Werkstatt als Vorschau benutzt.

import { fachName, t } from '../i18n';
import { klang, spieleNoten } from '../kern/ton';
import { el, oeffneFenster, symbol } from '../ui/dom';
import { gespraechAus, medienUrl, type Aufgabe, type DialogSchritt } from './daten';

export interface Ergebnis {
  geloest: boolean;
  versuche: number;
}

interface Pruefer {
  el: HTMLElement;
  pruefe: () => boolean;
  /** trägt die richtige Antwort ein (nach mehreren Fehlversuchen) */
  loese: () => void;
  /** wurde schon etwas eingegeben? */
  bereit: () => boolean;
}

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[’‘`´]/g, "'").replace(/∣/g, '|').replace(/[¼½¾⅓⅔⅛]/g, (c) => c.normalize('NFKC')).replace(/\s*[⁄/]\s*/g, '/');
}
/** „6,25“ und „6.25“ sind in einer Lücke dieselbe Zahl. */
const gleichZahl = (a: string, b: string) => { const z = (s: string) => (/^[-−]?\d+([.,]\d+)?$/.test(s) ? +s.replace('−', '-').replace(',', '.') : NaN); return z(a) === z(b); };

function mischen<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

function mischenAnders<T>(a: T[]): T[] {
  if (a.length < 2) return [...a];
  let b = mischen(a);
  for (let i = 0; i < 10 && b.every((x, k) => x === a[k]); i++) b = mischen(a);
  return b;
}

function medium(datei: string): HTMLElement | null {
  if (!datei) return null;
  if (datei.startsWith('klang:')) {
    // Töne, die das Spiel selbst erzeugt: „klang:C4,E4“ nacheinander, „klang:C4+E4+G4“ gleichzeitig
    const b = el('button', 'klang-knopf', symbol('ton'), el('span', '', t().anhoeren));
    b.type = 'button';
    b.onclick = () => spieleNoten(datei.slice(6));
    return b;
  }
  const url = medienUrl(datei);
  const endung = datei.startsWith('data:') ? '' : datei.replace(/[?#].*$/, '').split('.').pop()?.toLowerCase() ?? '';
  if (['mp3', 'ogg', 'wav', 'm4a'].includes(endung)) {
    const a = el('audio', 'medium');
    a.controls = true; a.preload = 'metadata'; a.src = url;
    return a;
  }
  if (['mp4', 'webm'].includes(endung)) {
    const v = el('video', 'medium');
    v.controls = true; v.preload = 'metadata'; v.playsInline = true; v.src = url;
    return v;
  }
  const i = el('img', 'medium');
  i.referrerPolicy = 'no-referrer'; i.alt = t().bildZurAufgabe; i.src = url;
  i.onerror = () => i.replaceWith(el('p', 'hilfe', t().bildFehlt));
  return i;
}

// ---------- einzelne Aufgabentypen ----------

function optionen(name: string, art: 'radio' | 'checkbox', werte: [string, string][], box: HTMLElement): HTMLInputElement[] {
  return werte.map(([wert, text]) => {
    const inp = el('input');
    inp.type = art; inp.name = name; inp.value = wert;
    box.append(el('label', 'option', inp, el('span', '', text)));
    return inp;
  });
}

function multipleChoice(a: Aufgabe): Pruefer {
  const mehrere = a.richtig.length > 1;
  const box = el('div', 'optionen');
  if (mehrere) box.append(el('p', 'hilfe', t().mehrere));
  const inputs = optionen(`mc-${a.id}`, mehrere ? 'checkbox' : 'radio', mischen(a.antworten).map((o) => [o, o]), box);
  // Steht die Lösung wörtlich in der Liste, zählt auch die Großschreibung („das“ und „Das“ sind dann zwei Antworten)
  const genau = a.richtig.every((r) => a.antworten.includes(r)), soll = genau ? a.richtig : a.richtig.map(norm);
  const stimmt = (v: string) => soll.includes(genau ? v : norm(v));
  return {
    el: box,
    pruefe: () => inputs.every((i) => i.checked === stimmt(i.value)),
    loese: () => inputs.forEach((i) => { i.checked = stimmt(i.value); }),
    bereit: () => inputs.some((i) => i.checked),
  };
}

function wahrFalsch(a: Aufgabe): Pruefer {
  const box = el('div', 'optionen reihe');
  const inputs = optionen(`wf-${a.id}`, 'radio', [['wahr', t().wahr], ['falsch', t().falschAntwort]], box);
  const soll = ['wahr', 'true', 'richtig', 'ja', 'yes'].includes(norm(a.richtig[0] ?? '')) ? 'wahr' : 'falsch';
  return {
    el: box,
    pruefe: () => inputs.find((i) => i.checked)?.value === soll,
    loese: () => inputs.forEach((i) => { i.checked = i.value === soll; }),
    bereit: () => inputs.some((i) => i.checked),
  };
}

function auswahl(werte: string[], name: string): HTMLSelectElement {
  const s = el('select');
  s.append(new Option(t().waehlen, ''));
  werte.forEach((w) => s.append(new Option(w, w)));
  s.setAttribute('aria-label', name);
  return s;
}

function lueckentext(a: Aufgabe): Pruefer {
  // Lücken im Fragetext: ___ (drei oder mehr Unterstriche)
  const box = el('div', 'lueckentext');
  const teile = a.frage.replace(/\n\s*\n/g, '\n').split(/_{3,}/);
  const felder: (HTMLInputElement | HTMLSelectElement)[] = [];
  teile.forEach((teil, i) => {
    box.append(document.createTextNode(teil));
    if (i === teile.length - 1) return;
    let f: HTMLInputElement | HTMLSelectElement;
    if (a.antworten.length) f = auswahl(mischen(a.antworten), String(i + 1));
    else {
      f = el('input');
      f.type = 'text'; f.autocomplete = 'off'; f.spellcheck = false;
      f.setAttribute('autocapitalize', 'off');
      f.setAttribute('aria-label', String(i + 1));
      f.size = Math.max(4, (a.richtig[i] ?? '').split('/')[0].length + 2);
    }
    f.classList.add('luecke');
    felder.push(f);
    box.append(f);
  });
  return {
    el: box,
    pruefe: () => felder.every((f, i) => [...(a.richtig[i] ?? '').split('/'), a.richtig[i] ?? ''].map(norm).some((x) => x === norm(f.value) || gleichZahl(x, norm(f.value)))),
    loese: () => felder.forEach((f, i) => { f.value = (a.richtig[i] ?? '').split('/')[0].trim(); }),
    bereit: () => felder.every((f) => f.value.trim() !== ''),
  };
}

function zuordnen(a: Aufgabe): Pruefer {
  // antworten: "Begriff = Gegenstück | …"
  const paare = a.antworten.map((p) => {
    const [links, ...r] = p.split('=');
    return [links.trim(), r.join('=').trim()] as [string, string];
  });
  const rechts = mischen([...new Set(paare.map((p) => p[1]))]);
  const box = el('div', 'zuordnen', el('p', 'hilfe', t().zuordnenHilfe));
  const selects = paare.map(([links]) => {
    const s = auswahl(rechts, links);
    box.append(el('div', 'paar', el('span', 'links', links), s));
    return s;
  });
  return {
    el: box,
    pruefe: () => selects.every((s, i) => s.value === paare[i][1]),
    loese: () => selects.forEach((s, i) => { s.value = paare[i][1]; }),
    bereit: () => selects.every((s) => s.value !== ''),
  };
}

function reihenfolge(a: Aufgabe): Pruefer {
  const box = el('div', 'reihenfolge', el('p', 'hilfe', t().reihenfolgeHilfe));
  const liste = el('ol');
  let ordnung = mischenAnders(a.antworten);
  const pfeil = (i: number, d: -1 | 1) => {
    const b = el('button', 'klein', symbol(d < 0 ? 'hoch' : 'runter'));
    b.type = 'button';
    b.disabled = i + d < 0 || i + d >= ordnung.length;
    b.setAttribute('aria-label', `${ordnung[i]}: ${d < 0 ? t().hoch : t().runter}`);
    b.onclick = () => {
      [ordnung[i], ordnung[i + d]] = [ordnung[i + d], ordnung[i]];
      klang.klick();
      zeichne();
      const kn = liste.children[i + d].querySelectorAll('button');
      (kn[d < 0 ? 0 : 1].disabled ? kn[d < 0 ? 1 : 0] : kn[d < 0 ? 0 : 1]).focus();
    };
    return b;
  };
  const zeichne = () => liste.replaceChildren(...ordnung.map((e, i) => el('li', '', el('span', 'eintrag', e), pfeil(i, -1), pfeil(i, 1))));
  zeichne();
  box.append(liste);
  return {
    el: box,
    pruefe: () => ordnung.every((x, i) => x === a.antworten[i]),
    loese: () => { ordnung = [...a.antworten]; zeichne(); },
    bereit: () => true,
  };
}

function zahl(a: Aufgabe): Pruefer {
  // richtig: "42" oder "42±2" oder "42+-2"
  const [wertS, tolS] = (a.richtig[0] ?? '0').replace('+-', '±').split('±');
  const zahlAus = (s: string) => {
    let z = s.replace(/[\s'’]/g, '');
    // 1.344 und 1.344,5 sind deutsche Schreibweise mit Tausenderpunkt
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(z)) z = z.replace(/\./g, '');
    return parseFloat(z.replace(',', '.'));
  };
  const soll = parseFloat(wertS.replace(/\s/g, '').replace(',', '.'));
  const toleranz = (tolS ? Math.abs(parseFloat(tolS.replace(',', '.'))) : 0) + 1e-9;
  const inp = el('input');
  inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off';
  inp.setAttribute('aria-label', a.frage);
  return {
    el: el('div', 'zahl', inp),
    pruefe: () => {
      // „1.344“ kann auch 1,344 heißen: beide Lesarten zählen
      const lesarten = [zahlAus(inp.value), parseFloat(inp.value.replace(/\s/g, '').replace(',', '.'))];
      return lesarten.some((v) => Number.isFinite(v) && Math.abs(v - soll) <= toleranz);
    },
    loese: () => { inp.value = wertS.trim().replace('.', ','); },
    bereit: () => inp.value.trim() !== '',
  };
}

function bildKlick(a: Aufgabe): Pruefer {
  // richtig: "x,y,r" in Prozent der Bildbreite/-höhe (r in Prozent der Breite) oder "x,y,rx,ry,winkel" für eine gedrehte Ellipse
  const [x, y, r, ry = r, winkel = 0] = (a.richtig[0] ?? '50,50,10').split(',').map((s) => parseFloat(s));
  const box = el('div', 'bildklick', el('p', 'hilfe', t().bildHilfe));
  const rahmen = el('div', 'bildrahmen');
  const img = el('img');
  img.referrerPolicy = 'no-referrer'; img.src = medienUrl(a.medien); img.alt = t().bildZurAufgabe; img.draggable = false;
  // Ohne Bild lässt sich nichts anklicken: Dann zählt die Aufgabe nicht als Hürde
  let ohneBild = false;
  img.onerror = () => { ohneBild = true; rahmen.replaceChildren(el('p', 'hilfe', `${t().bildFehlt} ${t().bildUeberspringen}`)); };
  const punkt = el('div', 'markierung');
  punkt.hidden = true;
  let wahl: [number, number] | null = null;
  let fest = false;
  const setze = (px: number, py: number) => {
    wahl = [Math.max(0, Math.min(100, px)), Math.max(0, Math.min(100, py))];
    punkt.hidden = false;
    punkt.style.left = `${wahl[0]}%`;
    punkt.style.top = `${wahl[1]}%`;
  };
  rahmen.addEventListener('click', (e) => {
    if (fest) return;
    const b = img.getBoundingClientRect();
    setze(((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 100);
  });
  // auch mit der Tastatur bedienbar: Pfeiltasten bewegen die Markierung
  rahmen.tabIndex = 0;
  rahmen.setAttribute('role', 'application');
  rahmen.setAttribute('aria-label', t().bildHilfe);
  rahmen.addEventListener('keydown', (e) => {
    const d = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] } as Record<string, number[]>)[e.key];
    if (!d || fest) return;
    e.preventDefault();
    setze((wahl?.[0] ?? 50) + d[0], (wahl?.[1] ?? 50) + d[1]);
  });
  rahmen.append(img, punkt);
  box.append(rahmen);
  return {
    el: box,
    pruefe: () => {
      if (ohneBild) return true;
      if (!wahl) return false;
      const seitenverh = img.naturalHeight / Math.max(1, img.naturalWidth);
      const dx = wahl[0] - x, dy = (wahl[1] - y) * seitenverh, w = (winkel * Math.PI) / 180;
      fest = Math.hypot((dx * Math.cos(w) + dy * Math.sin(w)) / r, (dy * Math.cos(w) - dx * Math.sin(w)) / ry) <= 1;
      return fest;
    },
    loese: () => { setze(x, y); fest = true; },
    bereit: () => wahl !== null || ohneBild,
  };
}

// ---------- Fenster ----------

const unterzeile = (a: Aufgabe) => [fachName(a.fach), a.titel ? a.figur : ''].filter(Boolean).join(' · ');

function wissenKasten(text: string): HTMLElement {
  return el('div', 'wissen', el('strong', '', t().gutZuWissen), el('p', '', text));
}

function wackle(e: HTMLElement) {
  e.classList.remove('wackeln');
  void e.offsetWidth; // Animation neu starten
  e.classList.add('wackeln');
}

export function zeigeAufgabe(a: Aufgabe, dialoge: Map<string, DialogSchritt[]>, schonGeloest: boolean): Promise<Ergebnis> {
  if (a.typ === 'dialog') return zeigeDialog(a, a.antworten.length ? gespraechAus(a) : dialoge.get(a.frage) ?? [], schonGeloest);

  return new Promise((fertig) => {
    let versuche = 0;
    let geloest = false;
    const { inhalt, fuss, schliessen } = oeffneFenster({ titel: a.titel || t().station, unter: unterzeile(a), klasse: 'akte', beiZu: () => fertig({ geloest, versuche }) });
    if (a.sprache) inhalt.lang = a.sprache;
    if (a.typ !== 'lueckentext') inhalt.append(el('p', 'frage', a.frage));
    if (a.typ !== 'bild_klick') {
      const m = medium(a.medien);
      if (m) inhalt.append(m);
    }
    const p: Pruefer = {
      multiple_choice: multipleChoice, wahr_falsch: wahrFalsch, lueckentext, zuordnen, reihenfolge, zahl, bild_klick: bildKlick,
    }[a.typ as Exclude<typeof a.typ, 'dialog'>](a);
    inhalt.append(p.el);

    const text = el('div', 'rueckmeldung', schonGeloest ? t().schonGeloest : '');
    text.setAttribute('aria-live', 'polite');
    const loesung = el('button', '', t().aufloesen);
    loesung.type = 'button'; loesung.hidden = true;
    const weiter = el('button', 'haupt', t().pruefen);
    weiter.type = 'button';
    fuss.append(text, loesung, weiter);

    const abschliessen = (nachricht: string) => {
      geloest = true;
      text.className = 'rueckmeldung gut';
      text.textContent = nachricht;
      weiter.textContent = t().weiter;
      loesung.hidden = true;
      inhalt.querySelectorAll('input, select, button:not(.klang-knopf)').forEach((x) => { (x as HTMLInputElement).disabled = true; });
      p.el.classList.add('geloest');
      if (a.wissen) inhalt.append(wissenKasten(a.wissen));
      if (a.quelle) inhalt.append(el('p', 'quelle', `${t().quelle}: ${a.quelle}`));
      inhalt.scrollTo({ top: inhalt.scrollHeight, behavior: 'smooth' });
      weiter.focus();
    };
    const pruefe = () => {
      if (geloest) { schliessen(); return; }
      if (!p.bereit()) { wackle(p.el); return; }
      versuche++;
      if (p.pruefe()) { klang.richtig(); abschliessen(t().richtig); return; }
      klang.falsch();
      wackle(p.el);
      text.className = 'rueckmeldung schlecht';
      text.textContent = `${t().falsch}${a.hinweis ? ` ${t().hinweis}: ${a.hinweis}` : ''}`;
      if (versuche >= 3) loesung.hidden = false;
    };
    weiter.onclick = pruefe;
    // Aufgelöste Aufgaben zählen wie viele Fehlversuche und geben nur ein Viertel der Punkte
    loesung.onclick = () => { versuche = Math.max(versuche, 4); p.loese(); abschliessen(t().aufgeloest); };
    inhalt.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); pruefe(); }
    });
    if (matchMedia('(pointer: fine)').matches) (inhalt.querySelector('input[type="text"]') as HTMLElement | null)?.focus();
  });
}

function zeigeDialog(a: Aufgabe, schritte: DialogSchritt[], schonGeloest: boolean): Promise<Ergebnis> {
  return new Promise((fertig) => {
    let versuche = 1;
    let geloest = false;
    const { inhalt, fuss, schliessen } = oeffneFenster({ titel: a.titel || a.figur || t().station, unter: unterzeile(a), klasse: 'akte', beiZu: () => fertig({ geloest, versuche }) });
    if (a.sprache) inhalt.lang = a.sprache;
    const text = el('div', 'rueckmeldung', schonGeloest ? t().schonGeloest : '');
    text.setAttribute('aria-live', 'polite');
    fuss.append(text);
    const verlauf = el('div', 'dialog-verlauf');
    const wahl = el('div', 'dialog-optionen');
    if (!schritte.length) verlauf.append(el('p', 'fehler', `Dialog "${a.frage}" fehlt in der Dialogtabelle.`));
    const m = medium(a.medien);
    if (m) inhalt.append(m);
    if (a.antworten.length && a.frage) inhalt.append(el('p', 'frage', a.frage));
    inhalt.append(verlauf, wahl);

    const sprechblase = (wer: string, was: string, eigen = false) => {
      verlauf.append(el('div', eigen ? 'blase eigen' : 'blase', wer ? el('div', 'sprecher', wer) : null, el('div', '', was)));
      inhalt.scrollTo({ top: inhalt.scrollHeight, behavior: 'smooth' });
    };
    const zeige = (id: string) => {
      const s = schritte.find((x) => x.schritt === id);
      wahl.replaceChildren();
      if (!s && !schritte.length) return;
      if (s) sprechblase(s.sprecher, s.text);
      if (s?.danach) { zeige(s.danach); return; }
      if (!s?.optionen.length) {
        geloest = true;
        klang.richtig();
        text.className = 'rueckmeldung gut';
        text.textContent = t().richtig;
        if (a.wissen) wahl.append(wissenKasten(a.wissen));
        const w = el('button', 'haupt', t().weiter);
        w.type = 'button'; w.onclick = schliessen;
        fuss.append(w); w.focus();
        return;
      }
      for (const o of mischen(s.optionen)) {
        const b = el('button', 'antwort', o.text);
        b.type = 'button';
        b.onclick = () => {
          if (o.richtig) {
            klang.klick();
            text.textContent = ''; text.className = 'rueckmeldung';
            sprechblase('', o.text, true);
            zeige(o.weiter);
          } else {
            versuche++;
            klang.falsch();
            b.disabled = true;
            text.className = 'rueckmeldung schlecht';
            text.textContent = `${t().falsch}${s.hinweis ? ` ${t().hinweis}: ${s.hinweis}` : ''}`;
          }
        };
        wahl.append(b);
      }
    };
    zeige(schritte[0]?.schritt ?? '');
  });
}
