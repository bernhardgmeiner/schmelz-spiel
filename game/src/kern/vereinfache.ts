// Einfachere Fassungen für die Entfernung: Auf schwachen Grafikkarten kosten die vielen Dreiecke mehr als die Bildpunkte.
import * as THREE from 'three';
import { MeshoptSimplifier as M } from 'meshoptimizer/meshopt_simplifier.module.js';

/** Vor dem ersten Aufruf abwarten */
export const vereinfacherDa: Promise<void> = M.supported ? M.ready : Promise.resolve();

/** So viele Dreiecke gehen höchstens auf einmal in den Rechner: Sein Speicher wächst mit dem größten Netz und schrumpft nie wieder */
const PORTION = 9000;
/** Dreiecksliste mit höchstens dem Anteil an Dreiecken, solange die Form um nicht mehr als fehler (Einheiten des Netzes) abweicht. null, wenn es sich nicht lohnt */
function vereinfache(g: THREE.BufferGeometry, anteil: number, fehler: number): Uint32Array | null {
  const ix = g.index, p = g.getAttribute('position'); if (!M.supported || !ix) return null;
  const portionen = Math.ceil(ix.count / 3 / PORTION), aus: Uint32Array[] = []; let menge = 0;
  for (let n = 0; n < portionen; n++) {
    const liste = ix.array.subarray(Math.floor((ix.count / 3) * (n / portionen)) * 3, Math.floor((ix.count / 3) * ((n + 1) / portionen)) * 3);
    const nr = new Int32Array(p.count).fill(-1), klein = new Uint32Array(liste.length), von: number[] = [];
    for (let i = 0; i < liste.length; i++) { let k = nr[liste[i]]; if (k < 0) { nr[liste[i]] = k = von.length; von.push(liste[i]); } klein[i] = k; }
    const orte = new Float32Array(von.length * 3); const F = p.array instanceof Float32Array && (p as THREE.BufferAttribute).isBufferAttribute && p.itemSize === 3 ? p.array : null;
    von.forEach((q, i) => { if (F) { orte[i * 3] = F[q * 3]; orte[i * 3 + 1] = F[q * 3 + 1]; orte[i * 3 + 2] = F[q * 3 + 2]; } else { orte[i * 3] = p.getX(q); orte[i * 3 + 1] = p.getY(q); orte[i * 3 + 2] = p.getZ(q); } });
    const neu = M.simplify(klein, orte, 3, Math.floor((liste.length * anteil) / 3) * 3, fehler / (M.getScale(orte, 3) || 1), portionen > 1 ? ['LockBorder'] : [])[0].map((q) => von[q]);
    aus.push(neu); menge += neu.length;
  }
  if (menge < 12 || menge >= ix.count * 0.7) return null;
  const alles = new Uint32Array(menge); let o = 0; for (const a of aus) { alles.set(a, o); o += a.length; } return alles;
}

const grobe = new WeakMap<THREE.BufferGeometry, { g: THREE.BufferGeometry; von: Uint32Array } | null>();
/** Eigenes kleines Netz für die Ferne, einmal je Netz gerechnet. von: zu welchem Eckpunkt des Vorbilds jeder Punkt gehört (für Farben und Bildlagen) */
export function grobeFassung(g: THREE.BufferGeometry, anteil: number, fehler: number) {
  let e = grobe.get(g); if (e !== undefined) return e;
  const ix = vereinfache(g, anteil, fehler); e = null;
  if (ix) {
    const nr = new Map<number, number>(), neu = ix.map((i) => { let k = nr.get(i); if (k === undefined) nr.set(i, (k = nr.size)); return k; }), von = Uint32Array.from(nr.keys()), aus = new THREE.BufferGeometry();
    for (const n of ['position', 'normal']) { const a = g.getAttribute(n), f = new Float32Array(von.length * 3); von.forEach((i, k) => { f[k * 3] = a.getX(i); f[k * 3 + 1] = a.getY(i); f[k * 3 + 2] = a.getZ(i); }); aus.setAttribute(n, new THREE.BufferAttribute(f, 3)); }
    aus.setIndex(new THREE.BufferAttribute(neu, 1)); e = { g: aus, von };
  }
  grobe.set(g, e); return e;
}
/** Werte je Eckpunkt für die grobe Fassung auswählen */
export const waehleAus = (a: ArrayLike<number>, von: Uint32Array, n: number) => { const f = new Float32Array(von.length * n); von.forEach((i, k) => { for (let c = 0; c < n; c++) f[k * n + c] = a[i * n + c]; }); return f; };

/** Mittelfassung im selben Netz: Ihre Dreiecke stehen hinter den feinen, gezeichnet wird der passende Bereich (siehe zeigeFassung) */
export interface Fassungen { fein: number; mittel: number }
// Viele Figuren haben denselben Körper in anderen Farben: gleiche Dreiecke, also auch dieselbe Liste und dieselbe Mittelfassung, auch auf der Grafikkarte
interface Liste { index: THREE.BufferAttribute; f: Fassungen | null }
const listen = new Map<number, Liste[]>();
const gleich = (a: ArrayLike<number>, b: ArrayLike<number>, n: number) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
export function mitMittelfassung(g: THREE.BufferGeometry, anteil: number, fehler: number) {
  const alt = g.index!, n = alt.count, a = alt.array; let h = n; for (let i = 0; i < n; i += 7) h = (Math.imul(h, 31) + a[i]) | 0;
  let l = listen.get(h); if (!l) listen.set(h, (l = []));
  let e = l.find((x) => (x.f?.fein ?? x.index.count) === n && gleich(x.index.array, a, n));
  if (!e) {
    const neu = vereinfache(g, anteil, fehler); e = { index: alt, f: null };
    if (neu) { const b = new (g.getAttribute('position').count > 65535 ? Uint32Array : Uint16Array)(n + neu.length); b.set(a); b.set(neu, n); e = { index: new THREE.BufferAttribute(b, 1), f: { fein: n, mittel: neu.length } }; }
    l.push(e);
  }
  g.setIndex(e.index); if (e.f) { g.userData.fassungen = e.f; g.setDrawRange(0, e.f.fein); }
}
/** Vor dem Zeichnen aufrufen. Ist nur ein Teil des Netzes zu sehen (abgelegter Rucksack), bleibt es bei der feinen Fassung */
export function zeigeFassung(g: THREE.BufferGeometry, fein: boolean) {
  const f = g.userData.fassungen as Fassungen | undefined, r = g.drawRange; if (!f || (r.count !== f.fein && r.start !== f.fein)) return;
  if (fein) g.setDrawRange(0, f.fein); else g.setDrawRange(f.fein, f.mittel);
}
