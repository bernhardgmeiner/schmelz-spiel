// Räumt ein eingefügtes Arbeitsblatt auf, bevor lesen.ts die Aufgaben sucht: Kopfzeilen und Seitenzahlen weg,
// umgebrochene Zeilen zusammen, Lösungsschlüssel und Wortkästen erkannt, Teilaufgaben a) b) c) einzeln.
// Jedes Stück behält die Zeilennummer aus dem Original, damit die Hinweise stimmen.

export interface Stueck {
  s: string; nr: number;
  /** Hier beginnt sicher eine Aufgabe: Nummer für den Lösungsschlüssel („2“, „2a“) und Anweisung darüber */
  frisch?: { marke: string; anweisung: string; wf: boolean; /** Zeile, in der die Anweisung dazu beginnt */ ab?: number };
  /** Tabelle mitten im Text, Zellen mit Tabulator */
  tabelle?: string;
  /** leere Schreibzeilen unter einer Frage */
  schreib?: number;
}
export interface Blatt { stuecke: Stueck[]; schluessel: Map<string, string>; /** Zeilen, die nicht zum Material gehören */ weg: number[]; /** erste Zeile des Lösungsschlüssels */ schluesselAb: number; /** Zeilen, die zu lang zum Lesen sind */ lang: number[] }

const ZEILE = 5000;

export const LUECKE_STELLE = /_{3,}|(?:_ ){2,}_|\.{5,}|…{2,}/;
const KASTEN = '[☐☑☒□■❑✓✔✗✘○◯⬜]|\\[\\s?[xX]?\\s?\\]';
const NUMMER = /^\(?(\d{1,2})\s?[.)]\s+(\S.*)$/, BUCHSTABE = /^\(?([a-h])\s?[.)]\s+(\S.*)$/i;
const FELD = /^(?:tipp?|hinweis|hint|wissen|info|fach|subject|titel|title|quelle|source|bild|l(?:ö|oe)sung(?:en)?|(?:richtige )?antwort(?:en)?|answers?|(?:correct )?(?:solutions?|answers?)|w(?:ö|oe)rter|words|pr(?:ü|ue)fen|check|punkte|sprache)\s*:/i;
const SCHLUESSEL = /^(?:#{1,6}\s*)?(?:l(?:ö|oe)sung(?:en|sschl(?:ü|ue)ssel|sblatt|steil)?|answer key|answers|solutions?|key)\s*(?::|$)\s*(.*)$/i;
const WR = '(?:wahr|richtig|stimmt|true|right|r|w|t)', FA = '(?:falsch|stimmt nicht|false|wrong|f)';
const WF_KOPF = new RegExp(`^(?:(?:aussage|statement|behauptung)\\s*)?(${WR}|${FA})\\s*[\\s/|]\\s*(${WR}|${FA})$`, 'i');
/** Anweisungen, unter denen a) b) c) eigene Aufgaben sind und keine Antworten zur Auswahl */
const ANWEISUNG = /(?:^|[.:]\s*)(?:berechne|rechne|wandle|k(?:ü|ue)rze|erweitere|runde|l(?:ö|oe)se|(?:ü|ue)bersetze|bilde|setze?|erg(?:ä|ae)nze|f(?:ü|ue)lle?|vervollst|schreib|beantworte|calculate|solve|convert|translate|put|fill|complete|write|answer|use)\b/i;
export const WF_FRAGE = /^(?:(?:wahr|richtig|stimmt(?: es)?)\s*(?:oder|\/)\s*(?:falsch|nicht)|(?:true|right)\s*(?:or|\/)\s*(?:false|wrong))\s*(?:\(\s*[rwtf]\s*\/\s*[rwtf]\s*\)\s*)?[?.!:]?\s*(.*)$/i;

const struktur = (s: string) => /^(?:[-–•*·▪◦‣●+☐☑☒□]|\(?\d{1,3}\s?[.)]|\(?[a-h]\s?[).]\s|\[|#|`|\|)/i.test(s) || /^[^:]{1,24}:(?:\s|$)/.test(s) || FELD.test(s) || /\S\s*(?:=|→|->)\s*\S/.test(s) || s.includes('\t');

/** Kopfzeilen, Seitenzahlen, Namensfelder: gehören zu keinem Arbeitsauftrag. */
function istBeiwerk(s: string): boolean {
  return /^(?:[-–]\s*)?(?:seite|page)\s*\d+(?:\s*(?:von|of|\/)\s*\d+)?(?:\s*[-–])?$/i.test(s) || /^[-–]\s*\d{1,3}\s*[-–]$/.test(s) || /^\d{1,3}$/.test(s)
    || /(?:\s{2,}|\t)(?:seite|page)\s*\d+(?:\s*(?:von|of|\/)\s*\d+)?$/i.test(s) || /^(?:©|\(c\)\s)/i.test(s)
    || (/^(?:vor|nach|full )?(?:name|klasse|class|datum|date)\b/i.test(s) && !s.replace(/(?:(?:vor|nach|full )?name|klasse|class|datum|date|nr|gruppe|group|punkte|points|note|grade)\b|[_.…:\s/]/gi, ''));
}
/** Was KI-Werkzeuge vor und nach den Aufgaben schreiben. */
const PLAUDER_VOR = /^(?:gerne?|nat(?:ü|ue)rlich|klar|selbstverst|sure|certainly|of course|absolutely|great|hier (?:sind|ist|kommen|findest)|here(?:’|')?s?\b)/i;
const PLAUDER_NACH = /^(?:m(?:ö|oe)chtest du|soll ich|wenn du (?:willst|m(?:ö|oe)chtest)|sag (?:mir )?|gib (?:mir )?bescheid|viel (?:erfolg|spa(?:ß|ss))|ich hoffe|let me know|would you like|if you(?:’|')?d like|i hope|do you want|feel free|good luck)/i;

/** Sucht 1, 2, 3 … (oder a, b, c …) der Reihe nach. So wird „0,75“ nie für eine Nummer gehalten. */
function zerlege(text: string, zahl: boolean): [string, string][] {
  const aus: [string, string][] = [], name = (n: number) => (zahl ? String(n) : 'abcdefgh'[n - 1]);
  const suche = (n: number, ab: number) => {
    const t = text.slice(ab), r = zahl
      ? new RegExp(`(?:^|[\\s,;|])\\(?${n}\\s?(?:[.](?!\\d)|[):=–-]|(?=[a-hrtw](?:$|[\\s,;+&/]))|(?=\\s+\\S))\\s*`, 'i')
      : new RegExp(`(?:^|[\\s,;|])\\(?${name(n)}\\s?[.):=]\\s*`, 'i');
    const m = r.exec(t); return m ? { von: ab + m.index, bis: ab + m.index + m[0].length } : null;
  };
  let n = zahl ? +(/^\(?(\d{1,2})/.exec(text)?.[1] ?? 0) : 1, hier = n ? suche(n, 0) : null;
  if (!hier || hier.von > 0) return [];
  while (hier && n < (zahl ? 60 : 9)) {
    const weiter: { von: number; bis: number } | null = n + 1 <= (zahl ? 60 : 8) ? suche(n + 1, hier.bis) : null;
    aus.push([name(n), text.slice(hier.bis, weiter?.von).replace(/[\s,;|]+$/, '').trim()]);
    hier = weiter; n++;
  }
  return aus;
}
function liesSchluessel(roh: string[]): Map<string, string> {
  const m = new Map<string, string>(), zeilen = roh.map((z) => z.replace(/(^|\s)(?:aufgabe|frage|(?:ü|ue)bung|nr\.?|task|question|exercise|ex\.?)\s*(?=\d)/gi, '$1'));
  // Jede Zeile kann mit ihrer Nummer beginnen, oder alles steht in einer Zeile
  const eintraege = zeilen.length > 1 && zeilen.every((z) => /^\(?(?:\d{1,2}|[a-h][.)])/i.test(z))
    ? zeilen.reduce<string[]>((a, z) => { if (/^\(?\d/.test(z)) a.push(z); else if (a.length) a[a.length - 1] += ` ${z}`; return a; }, []) : [zeilen.join(' ')];
  for (const [nr, wert] of eintraege.flatMap((e) => zerlege(e, true))) {
    const teile = zerlege(wert, false);
    if (/^[a-h](?:\s*(?:[,;+&/]|und|and)?\s*[a-h])*$/i.test(wert)) m.set(nr, wert.match(/\b[a-h]\b|[a-h]/gi)!.join(', '));
    else if (teile.length > 1) for (const [b, w] of teile) m.set(nr + b, w);
    else if (wert) m.set(nr, wert);
  }
  return m;
}

export function vorbereite(roh: string, putze: (s: string) => string): Blatt {
  let z: { s: string; nr: number }[] = roh.replace(/\r\n?/g, '\n').split('\n')    // Überlange Zeilen und Leerraum begrenzen, sonst rechnen die Suchmuster ewig
    .map((s, i) => ({ s: putze(s.slice(0, ZEILE)).replace(/ {9,}/g, '        ').replace(/\t{30,}/g, '\t').trim(), nr: i + 1 }));
  const lang = roh.length > ZEILE ? roh.split(/\r\n?|\n/).flatMap((s, i) => (s.length > ZEILE ? [i + 1] : [])) : [];
  const weg: number[] = [], wirf = (x: { s: string; nr: number }) => { weg.push(x.nr); x.s = ''; };
  const naechste = (i: number, d = 1) => { let j = i + d; while (z[j] && !z[j].s) j += d; return z[j]; };

  // Steht die KI-Antwort in einem Codeblock, zählt nur, was darin steht
  const zaun = z.flatMap((x, i) => (/^```/.test(x.s) ? [i] : []));
  if (zaun.length > 1) z.forEach((x, i) => { const vor = zaun.filter((j) => j < i).length; if (x.s && !zaun.includes(i) && vor % 2 === 0) wirf(x); });
  for (const i of zaun) z[i].s = '';
  const voll = z.filter((x) => x.s), erste = voll[0], letzte = voll[voll.length - 1];
  if (erste && PLAUDER_VOR.test(erste.s) && /[:!.]$/.test(erste.s)) wirf(erste);
  if (letzte && letzte !== erste && PLAUDER_NACH.test(letzte.s)) wirf(letzte);

  z.forEach((x, i) => {
    if (!x.s) return;
    if (istBeiwerk(x.s) && !(/^\d+$/.test(x.s) && /:$/.test(z[i - 1]?.s ?? ''))) { wirf(x); return; }
    x.s = x.s.replace(/^\*(?![*\s])([^*]{2,24}:)\*/, '$1').replace(/^_([^_]{2,24}:)_/, '$1') // *Lösung:* kursiv
      .replace(/✅|✔\ufe0f/g, '✔').replace(/❌/g, '✗').replace(/^(?:\p{Emoji_Presentation}|\ufe0f)+\s*/u, '')
      .replace(/^✔\s*(?=(?:\*\*)?[^:]{3,24}:)/, '')
      // „___/5 P.“ und „(3 Punkte)“ am Zeilenende
      .replace(/\s*(?:\(\s*_*\s*\/?\s*\d+\s*(?:P\.?|Pkt\.?|Punkte?|points?|pts?\.?)\s*\)|_+\s*\/\s*_*\d+\s*(?:P\.?|Pkt\.?|Punkte?|points?|pts?\.?)?)\s*$/i, '');
    if (/^\|.*\|$/.test(x.s)) x.s = /^[|\s:-]+$/.test(x.s) ? '' : x.s.slice(1, -1).split('|').map((c) => c.trim()).join('\t');
  });

  // Umgebrochene Zeilen aus einem PDF: Trennstrich weg, Satz wieder ganz
  for (let i = 0; i < z.length - 1; i++) {
    for (let j = i + 1; z[i].s.length >= 30 && z[j]?.s; ) {
      const a = z[i].s, b = z[j].s, klein = /^[a-zäöüß,;]/.test(b);
      if (struktur(b) || a.includes('\t') || /^#/.test(a) || LUECKE_STELLE.test(b.slice(0, 5)) || !(klein || (a.length >= 45 && !/[.!?:;)*}_\]]$/.test(a) && !/\s{3,}/.test(a + b)))) break;
      z[i].s = klein && /[a-zäöüß]-$/.test(a) && !/^(?:und|oder|bzw)\b/.test(b) ? a.slice(0, -1) + b : `${a} ${b}`;
      z.splice(j, 1);
    }
  }

  // Lösungsschlüssel am Schluss. „Lösung: b“ direkt unter einer Aufgabe ist keiner.
  let schluessel = new Map<string, string>(), schluesselAb = Infinity;
  for (let i = z.length - 1; i >= 0; i--) {
    const m = SCHLUESSEL.exec(z[i].s.replace(/\*\*/g, ''));
    if (!m || (i > 0 && z[i - 1].s && !/^(?:[-_*=]\s*){3,}$/.test(z[i - 1].s) && z[i - 1].s.length)) continue;
    const rest = [m[1], ...z.slice(i + 1).map((x) => x.s)].filter(Boolean), gelesen = liesSchluessel(rest);
    if (gelesen.size >= 2 && !rest.some((r) => /\?$/.test(r))) { schluessel = gelesen; schluesselAb = z[i].nr; z = z.slice(0, i); }
    break;
  }

  // Titel: erste Zeile, wenn sie keine Aufgabe ist
  const k = z.findIndex((x) => x.s), kopf = z[k], danach = kopf && naechste(k);
  if (kopf && danach && kopf.s.length <= 90 && !ANWEISUNG.test(kopf.s) && !WF_FRAGE.test(kopf.s) && !/^(?:ordne|verbinde|match|connect|finde|find)\b/i.test(kopf.s) && !struktur(kopf.s.replace(/^(?:arbeitsblatt|(?:ü|ue)bungsblatt|worksheet|test|thema|topic|[^:]{0,14}-?test)\s*:\s*/i, '')) && !/[?.!:…]$|_{3,}|[{}]|\([^)]*\)$|\*$/.test(kopf.s)
    && (!z[k + 1].s || NUMMER.test(z[k + 1].s) || /^(?:aufgabe|task|exercise)\s*\d/i.test(z[k + 1].s)) && !(z[k + 1].s === '' && (BUCHSTABE.test(danach.s) || /^[-•*[☐]/.test(danach.s) || FELD.test(danach.s)))) {
    kopf.s = `# ${kopf.s.replace(/^(?:arbeitsblatt|(?:ü|ue)bungsblatt|worksheet)\s*:\s*/i, '').replace(/\s{2,}|\t/g, ', ')}`;
  }

  // Zwei Rechnungen nebeneinander: „a) 2 + 3 = ___    b) 4 + 5 = ___“
  z = z.flatMap((x) => {
    const t = x.s.split(/(?:\s{2,}|\t+)(?=\(?[a-h][.)]\s)/i);
    return t.length > 1 && t.slice(1).every((s) => BUCHSTABE.test(s)) && t.some((s) => LUECKE_STELLE.test(s) || /=\s*$/.test(s)) ? t.map((s) => ({ s, nr: x.nr })) : [x];
  });

  const aus: Stueck[] = [];
  const vorher = () => { for (let i = aus.length - 1; i >= 0; i--) if (aus[i].s) return aus[i]; }, nimmVorher = () => { while (aus.length && !aus[aus.length - 1].s) aus.pop(); return aus.pop(); };
  let falschZuerst = false;
  for (let i = 0; i < z.length; i++) {
    const { s, nr } = z[i];
    // Schreibzeilen
    if (/^[_\s]{8,}$|^[.…\s]{8,}$/.test(s)) {
      let n = 1; while (/^[_\s]{8,}$|^[.…\s]{8,}$/.test(z[i + 1]?.s ?? '')) { n++; i++; }
      aus.push({ s: '', nr, schreib: n }); continue;
    }
    // Kopf „richtig   falsch“ über Kästchen
    const kopfWf = WF_KOPF.exec(s.replace(/\t+/g, '  ').trim());
    if (kopfWf && kopfWf[1].toLowerCase() !== kopfWf[2].toLowerCase()) { falschZuerst = new RegExp(`^${FA}$`, 'i').test(kopfWf[1]); continue; }
    // Aussage mit zwei Kästchen dahinter
    const wf = new RegExp(`^(.*\\S)\\s*(${KASTEN})\\s*(?:${WR}\\b)?\\s*(${KASTEN})\\s*(?:${FA}\\b)?$`, 'i').exec(s) ?? /^(.*\S)\s+\(?(?:[RW]\s*\/\s*F|T\s*\/\s*F|(?:richtig|wahr|true)\s*\/\s*(?:falsch|false))\)?$/.exec(s);
    if (wf && wf[1].length > 8) {
      const an = (x = '') => /[☑☒✓✔■xX]/.test(x), lage = an(wf[2]) === an(wf[3]) ? '' : an(wf[2]) !== falschZuerst ? ' (wahr)' : ' (falsch)';
      const u = BUCHSTABE.exec(wf[1]) ?? NUMMER.exec(wf[1]);
      // „3. Richtig oder falsch?“ steht direkt darüber oder über der vorigen Aussage
      const vor = vorher(), oben = u && /[a-h]/i.test(u[1]) ? /^\(?(\d+)/.exec(vor?.frisch?.marke ?? vor?.s ?? '')?.[1] ?? '' : '';
      aus.push({ s: (u?.[2] ?? wf[1]).trim() + lage, nr, frisch: { marke: u ? oben + u[1].toLowerCase() : '', anweisung: '', wf: true } });
      continue;
    }
    // 1 umbrella      a) Regenschirm
    const lies = (x?: { s: string }) => /^\(?(\d{1,2})[.)]?\s+(\S.*?)(?:\t+|\s{3,})\(?([a-h])[.)]\s*(\S.*)$/i.exec(x?.s ?? '');
    if (lies(z[i]) && lies(z[i + 1])) {
      const lauf: RegExpExecArray[] = []; while (lies(z[i])) lauf.push(lies(z[i++])!);
      i--;
      const zu = lauf.map((m) => lauf.find((x) => x[3].toLowerCase() === schluessel.get(m[1])?.toLowerCase())), alles = zu.every(Boolean);
      if (alles) for (const m of lauf) schluessel.delete(m[1]);
      lauf.forEach((m, j) => aus.push({ s: `${m[2]}${alles ? ' = ' : '\t'}${(alles ? zu[j]! : m)[4]}`, nr: nr + j }));
      continue;
    }
    // Vokabeln und Jahreszahlen: „house – Haus“, „1492: Kolumbus“, in Gruppen zu höchstens sechs
    const paar = (x?: { s: string }) => (x && !/[?*{}]|_{2,}|\((?:richtig|wahr|falsch|true|false)\)|\s(?:richtig|wahr|falsch|true|false)\.?$/i.test(x.s) ? /^(?:\(?\d{1,2}\s?[.)]\s+)?([^\s\-–•*(\[#][^:]{0,40}?)\s+[–—-]\s+(\S.{0,70})$/.exec(x.s) ?? /^(\d{3,4}):\s+(\S.{0,90})$/.exec(x.s) : null);
    if (paar(z[i]) && paar(z[i + 1])) {
      const lauf: { m: RegExpExecArray; nr: number }[] = []; while (paar(z[i])) { lauf.push({ m: paar(z[i])!, nr: z[i].nr }); i++; }
      i--;
      const g = Math.ceil(lauf.length / 6);
      lauf.forEach(({ m, nr: n }, j) => { if (j && Math.floor((j * g) / lauf.length) !== Math.floor(((j - 1) * g) / lauf.length)) aus.push({ s: '', nr: n }); aus.push({ s: `${m[1].replace(/=/g, ':')} = ${m[2]}`, nr: n }); });
      continue;
    }
    // Wortkasten zwischen Anweisung und Lückentext
    const vor = vorher(), hinten = /^\(([^()]+)\)$/.exec(s)?.[1].split(/\s*[,;/–]\s*/) ?? [];
    if (vor && hinten.length > 1 && LUECKE_STELLE.test(vor.s)) { aus.push({ s: `Wörter: ${hinten.join('; ')}`, nr }); continue; } // (Magen, Darm) unter dem Text
    if (vor && !vor.tabelle && !LUECKE_STELLE.test(s) && !NUMMER.test(s) && !BUCHSTABE.test(s) && !FELD.test(s) && /w(?:ö|oe)rt|word|box|kasten|k(?:ä|ae)stchen|begriff|verb|setze|erg(?:ä|ae)nz|fill|complete/i.test(vor.s) && !LUECKE_STELLE.test(vor.s)) {
      const w = s.replace(/^[([]|[)\]]$/g, '').split(/\s{2,}|\t+|\s+[–•·|/-]\s+|\s*[,;]\s*/).filter(Boolean);
      if (w.length > 2 && w.every((x) => x.length <= 25 && !/[.?!:]/.test(x) && x.split(' ').length < 4) && z.slice(i + 1, i + 8).some((x) => LUECKE_STELLE.test(x.s))) { aus.push({ s: `Wörter: ${w.join('; ')}`, nr }); continue; }
    }
    // Teilaufgaben unter einer Anweisung
    const art = BUCHSTABE.test(s) && /^\(?a/i.test(s) ? BUCHSTABE : NUMMER.test(s) && /^\(?1\b/.test(s) ? NUMMER : null;
    if (art) {
      const lauf: { t: string; e: string; nr: number }[] = [];
      let j = i;
      for (; j < z.length; j++) {
        if (!z[j].s) { if (art.test(naechste(j)?.s ?? '')) continue; break; }
        const m = art.exec(z[j].s);
        if (m && m[1].toLowerCase() === (art === NUMMER ? String(lauf.length + 1) : 'abcdefgh'[lauf.length])) lauf.push({ e: m[1].toLowerCase(), t: m[2], nr: z[j].nr }); else break;
      }
      const luecken = lauf.filter((x) => LUECKE_STELLE.test(x.t) || /=\s*$/.test(x.t)).length, markiert = lauf.some((x) => /\*|\((?:richtig|correct|wahr|falsch|true|false)\)|[{}✓✔]/i.test(x.t));
      const box = vor && /^Wörter: /.test(vor.s) ? vor : null, oben = box ? aus.filter((x) => x.s).at(-2) : vor;
      const text = oben ? oben.s.replace(NUMMER, '$2').replace(/^(?:aufgabe|task|exercise|nr\.?)\s*\d+\s*[.:)]?\s*/i, '').replace(/\*\*/g, '').trim() : '', anweisung = ANWEISUNG.test(text) && !/\?$/.test(text);
      if (lauf.length > 1 && !markiert && !FELD.test(z[j]?.s ?? '') && (luecken * 2 >= lauf.length || (art === BUCHSTABE && anweisung)) && (art === BUCHSTABE || anweisung)) {
        // „2. Berechne:“ oder „Aufgabe 2“ in der Zeile darüber
        const davor = aus.filter((x) => x.s).at(box ? -3 : -2), allein = /^(?:aufgabe|(?:ü|ue)bung|task|exercise|nr\.?)\s*(\d{1,2})\s*[.:)]?$/i.exec(davor?.s ?? '');
        const nummer = art === NUMMER ? '' : /^(?:\(?|(?:aufgabe|(?:ü|ue)bung|task|exercise|nr\.?)\s*)(\d{1,2})/i.exec(oben?.s ?? '')?.[1] ?? allein?.[1] ?? '';
        const dazu = oben && !oben.tabelle && !oben.frisch && !/^# /.test(oben.s) && !/[?]$|^Wörter: /.test(text) && text.length < 200;
        const ab = dazu ? Math.min(...[nimmVorher(), box && nimmVorher(), allein && nimmVorher()].flatMap((x) => (x ? [x.nr] : []))) : undefined;
        for (const x of lauf) {
          aus.push({ s: LUECKE_STELLE.test(x.t) ? x.t : `${x.t} ___`, nr: x.nr, frisch: { marke: nummer + x.e, anweisung: dazu ? text : '', wf: false, ab } });
          if (box) aus.push({ s: box.s, nr: box.nr });
        }
        i = j - 1; aus.push({ s: '', nr: z[i].nr }); continue;
      }
    }
    // Tabelle mitten im Text
    const zellen = (x = '') => x.includes('\t') && !/^(?:[-•·▪◦‣●○o]|\(?[a-zA-Z0-9]{1,3}[.)])\t/.test(x);
    if (zellen(s) && zellen(z[i + 1]?.s)) {
      const von = i; while (zellen(z[i + 1]?.s)) i++;
      aus.push({ s: z.slice(von, i + 1).map((x) => x.s).join('\n'), nr, tabelle: z.slice(von, i + 1).map((x) => x.s).join('\n') });
      continue;
    }
    aus.push({ s, nr });
  }
  return { stuecke: aus, schluessel, weg, schluesselAb, lang };
}
