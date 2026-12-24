// Alle Klänge entstehen live im Browser (Web Audio), es werden keine Dateien geladen.

import { stand } from './stand';

let ctx: AudioContext | null = null;
let effekte: GainNode;
let musik: GainNode;
let hall: ConvolverNode;
let innen = false;
let raumhall: GainNode;
let luftDraussen: GainNode, luftDrinnen: GainNode;
export type Untergrund = 'lino' | 'holz' | 'stein' | 'gras';

/** Muss einmal nach einer Benutzeraktion aufgerufen werden. */
export function tonStart() {
  if (ctx) { void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  const aus = ctx.createDynamicsCompressor();
  aus.connect(ctx.destination);
  effekte = ctx.createGain(); effekte.connect(aus);
  musik = ctx.createGain(); musik.connect(aus);
  hall = ctx.createConvolver();
  const n = ctx.sampleRate * 1.8;
  const puffer = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = puffer.getChannelData(k);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  }
  hall.buffer = puffer;
  const hg = ctx.createGain(); hg.gain.value = 0.35;
  hall.connect(hg); hg.connect(musik);
  // Im Haus hallen auch Schritte und Geräusche nach
  raumhall = ctx.createGain(); raumhall.gain.value = 0;
  const h2 = ctx.createConvolver(); h2.buffer = puffer;
  effekte.connect(raumhall); raumhall.connect(h2); h2.connect(aus);
  // Leises Grundrauschen: draußen Wind und ferne Stadt, drinnen Lüftung
  const rb = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), rd = rb.getChannelData(0);
  let w = 0;
  for (let i = 0; i < rd.length; i++) { w = (w + 0.02 * (Math.random() * 2 - 1)) / 1.02; rd[i] = w * 3.2 * Math.min(1, i / 4000, (rd.length - i) / 4000); }
  const rs = ctx.createBufferSource(); rs.buffer = rb; rs.loop = true;
  const band = (f: number) => { const fil = ctx!.createBiquadFilter(), g = ctx!.createGain(); fil.type = 'lowpass'; fil.frequency.value = f; g.gain.value = 0; rs.connect(fil); fil.connect(g); g.connect(effekte); return g; };
  luftDraussen = band(900); luftDrinnen = band(190);
  rs.start();
  mischeRaum();
  lautstaerke();
  musikSchleife();
  vogelSchleife();
}

export function lautstaerke() {
  if (!ctx) return;
  effekte.gain.setTargetAtTime(stand.einst.effekte, ctx.currentTime, 0.05);
  musik.gain.setTargetAtTime(stand.einst.musik * 0.6, ctx.currentTime, 0.2);
}

export function setzeInnen(i: boolean) { if (i !== innen) { innen = i; mischeRaum(); } }
function mischeRaum() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  raumhall.gain.setTargetAtTime(innen ? 0.16 : 0, t0, 0.25);
  luftDraussen.gain.setTargetAtTime(innen ? 0.006 : 0.09, t0, 0.5);
  luftDrinnen.gain.setTargetAtTime(innen ? 0.05 : 0, t0, 0.5);
}

export function frequenz(note: string): number {
  // "C4", "F#4", "Bb3"
  const m = /^([A-Ha-h])([#b]?)(\d)$/.exec(note.trim());
  if (!m) return 440;
  const h: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
  const n = h[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
  return 440 * 2 ** ((n - 69) / 12);
}

function ton(f: number, dauer: number, opt: { typ?: OscillatorType; laut?: number; ab?: number; ziel?: AudioNode; ende?: number; an?: number } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (opt.ab ?? 0);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = opt.typ ?? 'triangle';
  o.frequency.setValueAtTime(f, t0);
  if (opt.ende) o.frequency.exponentialRampToValueAtTime(opt.ende, t0 + dauer);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opt.laut ?? 0.2, t0 + (opt.an ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dauer);
  o.connect(g); g.connect(opt.ziel ?? effekte);
  o.start(t0); o.stop(t0 + dauer + 0.05);
}

function rauschen(dauer: number, laut: number, f: number, q = 1) {
  if (!ctx) return;
  const n = Math.floor(ctx.sampleRate * dauer);
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(); s.buffer = b;
  const fil = ctx.createBiquadFilter(); fil.type = 'bandpass'; fil.frequency.value = f; fil.Q.value = q;
  const g = ctx.createGain(); g.gain.value = laut;
  s.connect(fil); fil.connect(g); g.connect(effekte);
  s.start();
}

/** Klavierähnlicher Ton (für Musikaufgaben und das Klavier-Echo). */
export function klavier(note: string, ab = 0, dauer = 1.1) {
  const f = frequenz(note);
  ton(f, dauer, { typ: 'triangle', laut: 0.32, ab });
  ton(f * 2, dauer * 0.6, { typ: 'sine', laut: 0.09, ab });
  ton(f * 3, dauer * 0.35, { typ: 'sine', laut: 0.04, ab });
}

/** "C4,E4,G4" nacheinander, "C4+E4+G4" gleichzeitig. */
export function spieleNoten(folge: string) {
  tonStart();
  folge.split(',').forEach((schlag, i) => schlag.split('+').forEach((n) => klavier(n, i * 0.55, folge.includes(',') ? 1 : 2)));
}

export const klang = {
  klick: () => ton(520, 0.06, { typ: 'sine', laut: 0.08 }),
  oeffnen: () => { ton(392, 0.12, { laut: 0.1 }); ton(587, 0.18, { laut: 0.1, ab: 0.06 }); },
  richtig: () => ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => ton(frequenz(n), 0.35, { laut: 0.16, ab: i * 0.07 })),
  falsch: () => { ton(220, 0.22, { typ: 'sawtooth', laut: 0.06, ende: 165 }); },
  kipferl: () => { ton(988, 0.09, { typ: 'square', laut: 0.05 }); ton(1319, 0.3, { typ: 'square', laut: 0.05, ab: 0.08 }); },
  siegel: () => ['G4', 'C5', 'E5', 'G5', 'E5', 'G5', 'C6'].forEach((n, i) => ton(frequenz(n), 0.5, { laut: 0.17, ab: i * 0.11 })),
  stufe: () => ['C5', 'G5', 'E5', 'C6'].forEach((n, i) => ton(frequenz(n), 0.4, { laut: 0.14, ab: i * 0.1 })),
  schritt: (auf: Untergrund = 'lino', staerke = 1) => {
    const [f, q, laut, dauer, tief] = ({ lino: [1150, 0.9, 0.07, 0.06, 105], holz: [620, 1.4, 0.11, 0.08, 82], stein: [1900, 0.6, 0.05, 0.06, 90], gras: [3200, 0.4, 0.035, 0.12, 0] } as const)[auf];
    const v = 0.88 + Math.random() * 0.24;
    rauschen(dauer, laut * staerke, f * v, q);
    if (tief) ton(tief * v, 0.07, { typ: 'sine', laut: 0.05 * staerke, ende: tief * 0.6, an: 0.004 });
  },
  sprung: () => ton(260, 0.16, { typ: 'sine', laut: 0.12, ende: 460 }),
  wurf: () => rauschen(0.22, 0.12, 700, 0.6),
  korb: () => { rauschen(0.3, 0.25, 2600, 0.7); ton(784, 0.3, { laut: 0.12, ab: 0.1 }); },
  ring: () => ton(330, 0.35, { typ: 'square', laut: 0.05, ende: 300 }),
  tor: () => { ton(660, 0.14, { laut: 0.13 }); ton(880, 0.24, { laut: 0.13, ab: 0.05 }); },
  tick: () => ton(880, 0.07, { typ: 'square', laut: 0.05 }),
  start: () => ton(1175, 0.5, { typ: 'square', laut: 0.07 }),
  kraehe: () => { ton(620, 0.2, { typ: 'sawtooth', laut: 0.06, ende: 420 }); ton(600, 0.24, { typ: 'sawtooth', laut: 0.06, ende: 400, ab: 0.26 }); },
  lift: () => { ton(659, 0.4, { typ: 'sine', laut: 0.14 }); ton(523, 0.6, { typ: 'sine', laut: 0.14, ab: 0.22 }); },
  foto: () => { rauschen(0.05, 0.3, 3000); setTimeout(() => rauschen(0.08, 0.2, 1800), 70); },
  gong: () => ['E5', 'C5', 'D5', 'G4'].forEach((n, i) => { ton(frequenz(n), 1.6, { typ: 'sine', laut: 0.22, ab: i * 0.5 }); ton(frequenz(n) * 2.01, 1, { typ: 'sine', laut: 0.05, ab: i * 0.5 }); }),
};

// ---------- Hintergrundmusik: ruhige Akkorde, dazu gezupfte Töne ----------
const AKKORDE = [['C3', 'G3', 'E4', 'B4'], ['A2', 'E3', 'C4', 'G4'], ['F2', 'C3', 'A3', 'E4'], ['G2', 'D3', 'B3', 'E4'], ['E2', 'B2', 'G3', 'D4'], ['F2', 'C3', 'A3', 'G4']];
const ZUPF = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'];

function musikSchleife() {
  let i = 0;
  const takt = () => {
    if (ctx && ctx.state === 'running' && !document.hidden && stand.einst.musik > 0) {
      for (const n of AKKORDE[i % AKKORDE.length]) {
        ton(frequenz(n), 6.5, { typ: 'sine', laut: 0.05, ziel: musik, an: 1.6 });
        ton(frequenz(n) * 1.003, 6.5, { typ: 'triangle', laut: 0.018, ziel: hall, an: 2 });
      }
      for (let k = 0; k < 8; k++) {
        if (Math.random() < 0.45) ton(frequenz(ZUPF[Math.floor(Math.random() * ZUPF.length)]), 1.4, { typ: 'triangle', laut: 0.035, ab: k * 0.68, ziel: hall });
      }
      i++;
    }
    setTimeout(takt, 5500);
  };
  takt();
}

function vogelSchleife() {
  const ruf = () => {
    if (ctx && ctx.state === 'running' && !innen && !document.hidden && stand.einst.zeit !== 'nacht') {
      const f = 2300 + Math.random() * 1400;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) ton(f + Math.random() * 300, 0.09, { typ: 'sine', laut: 0.012, ab: k * 0.13, ende: f * (0.8 + Math.random() * 0.4) });
    }
    setTimeout(ruf, 3500 + Math.random() * 7000);
  };
  ruf();
}
