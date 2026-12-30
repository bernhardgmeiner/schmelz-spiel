// Abschlusscode: kompakt, kopierbar, mit Prüfsumme gegen Tippfehler und
// einfaches Herumbasteln. Kein echter Fälschungsschutz (der Schlüssel liegt
// im Browser), für eine Übung reicht das.

import { leseStufe, type Stufe } from './aufgaben/stufe';

const SALZ = 'grg15-schmelz';

export interface CodeInhalt {
  paket: string;
  kuerzel: string;
  datum: string; // JJJJ-MM-TT
  /** [aufgaben-id, punkte, versuche]; versuche 0 = Lösung angesehen, negativ = so viele Versuche oder angesehen (Stände von früher) */
  loesungen: [string, number, number][];
  /** Schulstufe im Abenteuer. Codes von früher haben keine. */
  stufe: Stufe;
  /** Noch nicht gelöst, aber schon versucht: [aufgaben-id, fehlversuche] */
  offen: [string, number][];
}

function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).toUpperCase().padStart(7, '0').slice(-6);
}

function zuBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function vonBase64Url(s: string): string {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function erzeugeCode(i: CodeInhalt): string {
  const roh = JSON.stringify([1, i.paket, i.kuerzel, i.datum, i.loesungen, i.stufe, i.offen]);
  const daten = zuBase64Url(roh);
  return `SCHMELZ-${fnv(SALZ + daten)}-${daten}`;
}

/** Findet alle Codes in einem eingefügten Text. Mails und Chats brechen lange Codes um, setzen „> “ davor oder
 *  streuen unsichtbare Zeichen ein: Ab jedem Anfang wird so lange angehängt, bis die Prüfsumme stimmt. */
export function findeCodes(roh: string, oft = new Map<string, number>()): string[] {
  const text = roh.replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/g, '').replace(/^[ \t]*(?:>[ \t]*)+/gm, '');
  const anfang = new RegExp(`${[...'SCHMELZ'].join('\\s*')}\\s*-\\s*((?:[0-9A-Z]\\s*){6})-`, 'g');
  const treffer = [...text.matchAll(anfang)], codes: string[] = [];
  treffer.forEach((m, i) => {
    const kopf = m[0].replace(/\s+/g, ''), stuecke = text.slice(m.index! + m[0].length, treffer[i + 1]?.index).trim().split(/\s+/).slice(0, 2000);
    let code = kopf, bester = '';
    for (const s of stuecke) {
      const teil = /^[A-Za-z0-9_-]*/.exec(s)![0];
      code += teil;
      const r = teil ? leseCode(code) : null;
      if (r) bester = code;
      if (r?.echt || teil !== s) break;
    }
    // Nichts Lesbares: Das erste Stück genügt, um den Code in der Tabelle wiederzuerkennen
    codes.push(bester || kopf + (/^[A-Za-z0-9_-]*/.exec(stuecke[0] ?? '')![0]));
  });
  codes.forEach((c) => oft.set(c, (oft.get(c) ?? 0) + 1));
  return [...new Set(codes)];
}

export function leseCode(code: string): { inhalt: CodeInhalt; echt: boolean } | null {
  const sauber = code.replace(/\s+/g, '');
  const m = /^SCHMELZ-([0-9A-Z]{6})-([A-Za-z0-9_-]+)$/.exec(sauber);
  if (!m) return null;
  try {
    const arr = JSON.parse(vonBase64Url(m[2]));
    if (!Array.isArray(arr) || arr[0] !== 1) return null;
    // Gebastelte Codes mit falschem Aufbau sind nicht lesbar, sie halten die Auswertung der Klasse nicht auf
    if (![arr[1], arr[2], arr[3]].every((x) => typeof x === 'string') || !Array.isArray(arr[4])
      || !arr[4].every((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1]) && Number.isFinite(x[2]))) return null;
    // Codes von früher enden nach den Lösungen. Dort steht „4. Versuch“ auch für eine angesehene Lösung.
    const alt = arr.length < 6, offen = Array.isArray(arr[6]) ? arr[6].filter((x: unknown) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1])) : [];
    return {
      inhalt: { paket: arr[1], kuerzel: arr[2], datum: arr[3], loesungen: alt ? arr[4].map(([id, p, v]: [string, number, number]) => [id, p, v >= 4 ? -v : v]) : arr[4], stufe: leseStufe(arr[5]), offen },
      echt: fnv(SALZ + m[2]) === m[1],
    };
  } catch {
    return null;
  }
}
