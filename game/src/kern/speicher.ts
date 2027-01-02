// Arbeitsspeicher sparen: Handys (vor allem iPhones) schließen eine Seite, die zu viel davon belegt.
// Was auf der Grafikkarte liegt, braucht im Arbeitsspeicher keine zweite Kopie. Geht die Grafik verloren, lädt das Spiel ohnehin neu.
import type * as THREE from 'three';

/** Für onUpload: Das Feld liegt jetzt auf der Grafikkarte, im Arbeitsspeicher wird es leer */
export function leere(this: THREE.BufferAttribute) { this.array = new (this.array.constructor as new (n: number) => THREE.TypedArray)(0); }
/** Eckpunkte nach dem Hochladen vergessen. Nur für Netze, deren Daten danach niemand mehr liest oder ändert */
export function gibFrei(g: THREE.BufferGeometry) {
  if (new URLSearchParams(location.search).has('behalten')) return; // für Prüfungen, die Flächen nachmessen
  if (!g.boundingSphere) g.computeBoundingSphere();
  for (const a of [...Object.values(g.attributes), g.index]) if (a) ('data' in a ? (a as THREE.InterleavedBufferAttribute).data as unknown as THREE.BufferAttribute : a as THREE.BufferAttribute).onUpload(leere);
}
/** Gezeichnetes Bild nach dem Hochladen vergessen. Nur für Bilder, die danach nicht mehr geändert werden */
export function gibBildFrei<T extends THREE.Texture>(t: T): T {
  t.onUpdate = () => { const c = t.image as HTMLCanvasElement | ImageBitmap; if ('close' in c) c.close(); else if (c instanceof HTMLCanvasElement) c.width = c.height = 0; t.onUpdate = null as unknown as () => void; };
  return t;
}

let lader: ((t: THREE.Texture) => void) | null = null;
export function setzeLader(f: (t: THREE.Texture) => void) { lader = f; }
/** Schickt das Bild gleich zur Grafikkarte, statt zu warten, bis es zu sehen ist: Bis dahin läge es im Arbeitsspeicher */
export function sofort(t: THREE.Texture) { lader?.(t); }

const LAEUFT = 'schmelz-laeuft';
/** Merkt sich, dass gespielt wird. Bleibt die Marke stehen, hat das Gerät die Seite beim letzten Mal abgebrochen. Liefert dann die Stufe von damals, sonst null */
export function abbruchErkennen(stufe: () => number, dochNicht: () => void): number | null {
  try {
    const roh = localStorage.getItem(LAEUFT), a = roh ? JSON.parse(roh) as { s: number; t: number; id?: string } : null, id = Math.random().toString(36).slice(2);
    const setze = () => { try { localStorage.setItem(LAEUFT, JSON.stringify({ s: stufe(), t: Date.now(), id })); } catch { /* ohne Merker */ } }, weg = () => { try { localStorage.removeItem(LAEUFT); } catch { /* ohne Merker */ } };
    addEventListener('pagehide', weg); addEventListener('pageshow', setze);
    document.addEventListener('visibilitychange', () => (document.hidden ? weg() : setze()));
    setInterval(() => { if (!document.hidden) setze(); }, 20000); setze();
    // Läuft das Spiel in einem zweiten Fenster weiter, gehört die Marke dorthin und es war kein Abbruch. Ein abgestürztes Fenster hält seine Sperre nicht mehr
    const sperre = (x: string) => `${LAEUFT}-${x}`; void navigator.locks?.request(sperre(id), () => new Promise(() => {})).catch(() => {});
    if (!a || Date.now() - a.t > 1800000) return null; // hängt das ganze Gerät, vergehen bis zum nächsten Start ein paar Minuten
    if (a.id) void navigator.locks?.query().then((q) => { if (q.held?.some((x) => x.name === sperre(a.id!))) dochNicht(); }).catch(() => {});
    return a.s;
  } catch { return null; }
}
