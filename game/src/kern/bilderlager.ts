// Das Lager für Plakate, Schilder und Tafeln. Im Haus hängen über 400 gezeichnete Bilder, zusammen mehr als 300 MB. Früher lagen alle im Speicher:
// zuerst als Zeichenfläche, nach dem ersten Hinsehen für immer auf der Grafikkarte. Nach einem Rundgang war das ein Gigabyte, zu viel für ein Handy
// oder ein Surface. Jetzt wird jedes Bild nebenher in einem eigenen Arbeiter verlustfrei gepackt (ein paar Kilobyte). Auf der Grafikkarte bleibt, was
// zuletzt zu sehen war. Was länger niemand angeschaut hat, fliegt hinaus und wird ausgepackt, wenn es wieder ins Bild kommt (siehe pforte.ts).
import * as THREE from 'three';

type Mat = THREE.Material & { __gesehen?: number };
/** leinwand: gezeichnet, noch nicht oben. oben: auf der Grafikkarte. weg: nur gepackt. kommt: wird ausgepackt. da: ausgepackt, noch nicht oben */
interface Bild { t: THREE.Texture; c: HTMLCanvasElement | null; gepackt: Blob | null; bytes: number; lage: 'leinwand' | 'oben' | 'weg' | 'kommt' | 'da'; unterwegs: boolean; raeumt: boolean; seit: number; mats: Set<Mat>; flip: boolean }

/** So viel darf auf der Grafikkarte liegen, bevor das am längsten Ungesehene geht */
let HOECHSTENS = (matchMedia('(pointer: coarse)').matches ? 64 : 110) * 1048576;
const lager = new Map<THREE.Texture, Bild>();
let oben = 0; // Bytes auf der Grafikkarte

const ARBEIT = `onmessage=async(e)=>{const{nr,b}=e.data;try{const c=new OffscreenCanvas(b.width,b.height);c.getContext('2d').drawImage(b,0,0);b.close();postMessage({nr,d:await c.convertToBlob({type:'image/webp',quality:1})})}catch(f){postMessage({nr,d:null})}}`;
let arbeiter: Worker | null | undefined; const offen = new Map<number, (d: Blob | null) => void>(); let nummer = 0;
function packer(): Worker | null {
  if (arbeiter !== undefined) return arbeiter;
  try {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') throw 0;
    const u = URL.createObjectURL(new Blob([ARBEIT], { type: 'text/javascript' })); arbeiter = new Worker(u);
    arbeiter.onmessage = (e: MessageEvent<{ nr: number; d: Blob | null }>) => { offen.get(e.data.nr)?.(e.data.d); offen.delete(e.data.nr); };
    arbeiter.onerror = () => { arbeiter = null; for (const f of offen.values()) f(null); offen.clear(); }; // dann bleibt eben alles oben, wie früher
  } catch { arbeiter = null; }
  return arbeiter;
}

/** Ein gezeichnetes Bild ins Lager geben. Nur für Bilder, die danach nicht mehr geändert werden */
export function insLager(t: THREE.CanvasTexture): THREE.CanvasTexture {
  const c = t.image as HTMLCanvasElement, e: Bild = { t, c, gepackt: null, bytes: c.width * c.height * 4 * (4 / 3), lage: 'leinwand', unterwegs: false, raeumt: false, seit: 0, mats: new Set(), flip: t.flipY };
  lager.set(t, e);
  t.onUpdate = () => {
    if (e.lage !== 'oben') oben += e.bytes;
    if (e.lage === 'da') (t.image as ImageBitmap).close(); else if (e.c && !e.unterwegs) { if (e.gepackt || !packer()) leere(e); else packe(e); }
    e.lage = 'oben';
  };
  // Hinausgeräumt oder wirklich abgelöst (neue Sprache, neues Schild)?
  t.addEventListener('dispose', () => { if (e.lage === 'oben') oben -= e.bytes; if (e.raeumt) e.lage = 'weg'; else { lager.delete(t); leere(e); } e.raeumt = false; });
  return t;
}
const leere = (e: Bild) => { if (e.c) e.c.width = e.c.height = 0; e.c = null; };
function packe(e: Bild) {
  const w = packer(); if (!w || !e.c?.width) return;
  e.unterwegs = true;
  createImageBitmap(e.c).then((b) => { const nr = nummer++; offen.set(nr, (d) => {
    e.unterwegs = false; if (!lager.has(e.t)) return; if (!d) { if (e.lage === 'oben') leere(e); return; } // nicht gepackt: Bild bleibt für immer oben
    e.gepackt = d; leere(e); if (e.lage === 'leinwand') e.lage = 'weg';
  }); w.postMessage({ nr, b }, [b]); }, () => { e.unterwegs = false; });
}

/** Darf das Bild jetzt auf die Grafikkarte? Liegt es nur gepackt da, beginnt das Auspacken */
export function auspacken(t: THREE.Texture): boolean {
  const e = lager.get(t); if (e) e.seit = performance.now(); if (!e || e.lage === 'leinwand' || e.lage === 'da' || e.lage === 'oben') return true;
  if (e.lage === 'weg') {
    e.lage = 'kommt';
    // Fertige Bilder dreht WebGL nicht mehr selbst um, das muss beim Auspacken geschehen
    createImageBitmap(e.gepackt!, { imageOrientation: e.flip ? 'flipY' : 'none', premultiplyAlpha: 'none' }).then((b) => { t.flipY = false; t.image = b; t.needsUpdate = true; e.lage = 'da'; e.seit = performance.now(); }, () => { e.lage = 'weg'; });
  }
  return false;
}
/** Dieses Material zeigt das Bild: Sein letzter Auftritt zählt als letzter Blick darauf */
export function zeigtBild(t: THREE.Texture, m: THREE.Material) { lager.get(t)?.mats.add(m as Mat); }
/** Ist noch Platz, um Bilder auf Vorrat hochzuladen? */
export const platz = () => oben < HOECHSTENS * 0.75;

let naechstes: Iterator<Bild> | null = null, packAb = 0, raeumAb = 0;
/** In ruhigen Bildern aufrufen: packt eine wartende Zeichenfläche und räumt auf, wenn zu viel oben liegt. Liefert true, wenn etwas hinausflog */
export function pflegeLager(): boolean {
  const jetzt = performance.now();
  if (jetzt > packAb && offen.size < 2 && packer()) {
    packAb = jetzt + 60; naechstes ??= lager.values();
    for (;;) { const n = naechstes.next(); if (n.done) { naechstes = null; packAb = jetzt + 4000; break; } if (n.value.c && !n.value.unterwegs && !n.value.gepackt) { packe(n.value); break; } }
  }
  if (jetzt < raeumAb) return false;
  raeumAb = jetzt + 1000;
  // Ausgepackt, aber inzwischen ist man woanders: wieder zumachen
  for (const e of lager.values()) if (e.lage === 'da' && jetzt - e.seit > 6000) { (e.t.image as ImageBitmap).close(); e.lage = 'weg'; }
  if (oben <= HOECHSTENS) return false;
  const alt: [number, Bild][] = []; let unbekannt = false;
  for (const e of lager.values()) if (e.lage === 'oben' && e.gepackt) { if (!e.mats.size) { unbekannt = true; continue; } let g = 0; for (const m of e.mats) g = Math.max(g, m.__gesehen ?? 0); if (jetzt - g > 12000) alt.push([g, e]); }
  alt.sort((a, b) => a[0] - b[0]); let weg = 0;
  for (const [, e] of alt) { if (oben <= HOECHSTENS * 0.8 || weg >= 24) break; e.raeumt = true; e.t.dispose(); weg++; }
  return weg > 0 || unbekannt; // von wem ein Bild gezeigt wird, erfährt das Lager bei der neuen Prüfung
}
/** Für Prüfungen */
export const lagerStand = () => { const z: Record<string, number> = {}; let p = 0; for (const e of lager.values()) { z[e.lage] = (z[e.lage] ?? 0) + 1; p += e.gepackt?.size ?? 0; } return { ...z, obenMB: Math.round(oben / 1048576), gepacktMB: +(p / 1048576).toFixed(1) }; };
export const lagerGrenze = (mb: number) => { HOECHSTENS = mb * 1048576; };
