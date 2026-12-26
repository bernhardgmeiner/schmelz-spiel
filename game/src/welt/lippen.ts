// Lippenbewegung zum Text: Aus einem Satz wird eine Folge von Mundformen mit Zeiten.
// Lippenlaute (m, b, p) schließen den Mund, a öffnet ihn, i und e ziehen ihn breit, o, u, ü und sch machen ihn rund.
// Betonte Wörter geben dazu einen Akzent für Brauen und Kopf, Fragen heben die Brauen am Schluss.

export interface Rede { /** performance.now() beim ersten Laut */ start: number; /** Sekunden */ dauer: number; t: number[]; auf: number[]; breit: number[]; akzent: number[]; frage: number }
/** Mund gerade jetzt: auf 0 bis 1 (unter 0: Lippen gepresst), breit -1 rund bis 1 breit, akzent 0 bis 1, frage 0 bis 1 */
export interface Laut { auf: number; breit: number; akzent: number; frage: number }

const L: Record<string, [auf: number, breit: number, dauer: number]> = {
  a: [1, 0, 0.1], ä: [0.78, 0.35, 0.1], e: [0.48, 0.5, 0.075], i: [0.3, 0.85, 0.08], y: [0.28, -0.6, 0.08], o: [0.62, -0.75, 0.1], ö: [0.5, -0.8, 0.1], u: [0.32, -1, 0.09], ü: [0.26, -1, 0.09],
  ei: [0.85, 0.45, 0.15], ai: [0.85, 0.45, 0.15], au: [0.9, -0.5, 0.15], eu: [0.6, -0.6, 0.15], äu: [0.6, -0.6, 0.15], ie: [0.3, 0.9, 0.12], ee: [0.45, 0.6, 0.12], oo: [0.35, -0.9, 0.12], ou: [0.55, -0.8, 0.13], ea: [0.35, 0.8, 0.12],
  m: [-1, 0, 0.075], b: [-1, 0, 0.06], p: [-1, 0, 0.065], pf: [-0.6, 0.1, 0.08], f: [0.06, 0.15, 0.07], v: [0.06, 0.15, 0.06], w: [0.08, 0, 0.06], ph: [0.06, 0.15, 0.07],
  sch: [0.2, -0.7, 0.1], sh: [0.2, -0.7, 0.09], ch: [0.25, 0.25, 0.07], th: [0.22, 0.1, 0.07], s: [0.14, 0.45, 0.07], ß: [0.14, 0.45, 0.08], z: [0.14, 0.45, 0.08], x: [0.2, 0.3, 0.09], q: [0.2, -0.6, 0.07],
  l: [0.32, 0.1, 0.06], n: [0.2, 0.15, 0.055], d: [0.2, 0.15, 0.05], t: [0.16, 0.2, 0.05], r: [0.34, 0, 0.05], k: [0.3, 0.1, 0.055], c: [0.25, 0.1, 0.055], g: [0.3, 0.05, 0.055], j: [0.25, 0.5, 0.055], h: [0.4, 0, 0.045],
};
const VOKAL = /[aeiouäöüy]/;

export function redeZu(text: string, start = performance.now() + 120): Rede {
  const r: Rede = { start, dauer: 0, t: [0], auf: [0], breit: [0], akzent: [], frage: -1 }; let t = 0.05;
  const setz = (dt: number, auf: number, breit: number) => { r.t.push(t + dt / 2); r.auf.push(auf); r.breit.push(breit); t += dt; };
  // Zahlen und Zeichen bekommen ungefähr so viele Silben, wie man dafür spricht
  for (const wort of text.replace(/\d/g, 'eina ').match(/[\p{L}]+|[.,;:!?…–]/gu) ?? []) {
    if (!/\p{L}/u.test(wort)) { const lang = /[.!?…]/.test(wort) ? 0.36 : 0.2; if (wort === '?') r.frage = t; setz(0.08, 0.05, 0.05); t += lang - 0.08; setz(0.02, 0, 0); continue; }
    const w = wort.toLowerCase(), haupt = w.length > 6 || (wort !== w && w.length > 3 && r.t.length > 2); let i = 0, erster = true;
    if (haupt && t - (r.akzent[r.akzent.length - 1] ?? -9) > 0.9) r.akzent.push(t + 0.05);
    while (i < w.length) {
      let n = 3; while (n > 1 && !L[w.slice(i, i + n)]) n--;
      const s = w.slice(i, i + n), x = L[s]; i += n; if (!x) continue;
      if (n === 1 && s === w[i] && !VOKAL.test(s)) continue; // Doppelkonsonant
      const vokal = VOKAL.test(s), kraft = vokal ? (erster ? (haupt ? 1.05 : 0.86) : 0.62) : 1; // unbetonte Silben bleiben klein
      setz(x[2] * (vokal && erster && haupt ? 1.25 : 1), x[0] * kraft, x[1]); if (vokal) erster = false;
    }
    t += 0.025;
  }
  setz(0.12, 0, 0); r.dauer = t; return r;
}

const AUS: Laut = { auf: 0, breit: 0, akzent: 0, frage: 0 };
export function lautJetzt(r: Rede, aus: Laut = { ...AUS }): Laut {
  const z = (performance.now() - r.start) / 1000; if (z <= 0 || z >= r.dauer) return Object.assign(aus, AUS);
  let a = 0, b = r.t.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (r.t[m] <= z) a = m; else b = m - 1; }
  const e = Math.min(a + 1, r.t.length - 1), d = r.t[e] - r.t[a]; let f = d > 0 ? (z - r.t[a]) / d : 0;
  if (d > 0.18) f = f < 0.5 ? Math.min(1, (z - r.t[a]) / 0.1) : f; // vor einer Pause schließt der Mund rasch
  f = f * f * (3 - 2 * f); aus.auf = r.auf[a] + (r.auf[e] - r.auf[a]) * f; aus.breit = r.breit[a] + (r.breit[e] - r.breit[a]) * f;
  aus.akzent = 0; for (const k of r.akzent) { const q = (z - k + 0.12) / 0.5; if (q > 0 && q < 1) aus.akzent = Math.max(aus.akzent, Math.sin(Math.PI * q ** 0.7)); }
  const q = r.frage < 0 ? 0 : (z - r.frage + 0.7) / 1.1; aus.frage = q > 0 && q < 1 ? Math.sin(Math.PI * q) : 0; return aus;
}
export const redetNoch = (r: Rede | null | undefined) => !!r && performance.now() < r.start + r.dauer * 1000;
