// Alle Klänge entstehen live im Browser (Web Audio), es werden keine Dateien geladen.

import { stand } from './stand';

let ctx: AudioContext | null = null;
let effekte: GainNode;
let musik: GainNode;
let hall: ConvolverNode;
let innen = false;
let raumhall: GainNode;
let luftDraussen: GainNode, luftDrinnen: GainNode;
let umgebung: GainNode, raumFilter: BiquadFilterNode, raumTon: GainNode, brumm: OscillatorNode, brummTon: GainNode;
let raum = '', spricht = false;
export type Untergrund = 'lino' | 'holz' | 'stein' | 'gras';

/** Muss einmal nach einer Benutzeraktion aufgerufen werden. */
export function tonStart() {
  if (ctx) { void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  // Im versteckten Tab ist Ruhe: 25 Geräte im Klassenzimmer rauschen sonst weiter
  document.addEventListener('visibilitychange', () => { void (document.hidden ? ctx?.suspend() : ctx?.resume()); });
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
  // Alles, was nur Hintergrund ist, hängt an einem eigenen Regler: Bei Gesprächen wird er leiser
  umgebung = ctx.createGain(); umgebung.connect(effekte);
  const band = (f: number) => { const fil = ctx!.createBiquadFilter(), g = ctx!.createGain(); fil.type = 'lowpass'; fil.frequency.value = f; g.gain.value = 0; rs.connect(fil); fil.connect(g); g.connect(umgebung); return g; };
  luftDraussen = band(900); luftDrinnen = band(190);
  // Raumton: ein gefiltertes Rauschen und ein leises Brummen, je Raum anders gemischt
  raumFilter = ctx.createBiquadFilter(); raumFilter.type = 'bandpass'; raumTon = ctx.createGain(); raumTon.gain.value = 0;
  rs.connect(raumFilter); raumFilter.connect(raumTon); raumTon.connect(umgebung);
  brumm = ctx.createOscillator(); brumm.type = 'sine'; brummTon = ctx.createGain(); brummTon.gain.value = 0;
  brumm.connect(brummTon); brummTon.connect(umgebung); brumm.start();
  rs.start();
  mischeRaum();
  lautstaerke();
  raumSchleife();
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
  // Rauschen: Mittenfrequenz, Güte, Pegel; Brummen: Frequenz, Pegel
  const [f, q, g, bf, bg] = RAEUME[raum] ?? [400, 1, 0, 100, 0];
  raumFilter.frequency.setTargetAtTime(f, t0, 0.4); raumFilter.Q.setTargetAtTime(q, t0, 0.4); raumTon.gain.setTargetAtTime(g, t0, 0.8);
  brumm.frequency.setTargetAtTime(bf, t0, 0.2); brummTon.gain.setTargetAtTime(bg, t0, 0.8);
  umgebung.gain.setTargetAtTime(spricht ? 0.5 : 1, t0, 0.25);
}
const RAEUME: Record<string, [number, number, number, number, number]> = {
  atrium: [520, 0.5, 0.05, 100, 0], gang: [380, 0.6, 0.025, 100, 0], galerie: [520, 0.5, 0.035, 100, 0], stock2: [380, 0.6, 0.02, 100, 0],
  bibliothek: [300, 1, 0.006, 100, 0], klasse: [300, 0.8, 0.012, 100, 0.002], labor: [2400, 2.5, 0.006, 100, 0.012],
  musik: [300, 1, 0.004, 100, 0], turnsaal: [240, 0.5, 0.04, 100, 0.004], garten: [3400, 1.2, 0.012, 196, 0.0035], dach: [1800, 0.6, 0.02, 100, 0],
};
/** Bereich, in dem die Spielfigur steht: bestimmt den Raumton. */
export function setzeRaum(id: string) { if (id !== raum) { raum = id; mischeRaum(); } }
/** Im Gespräch tritt der Hintergrund um etwa 6 dB zurück. */
export function setzeSprechen(an: boolean) { if (an !== spricht) { spricht = an; mischeRaum(); } }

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

/** Glockenton: Grundton mit leicht verstimmtem Oberton, klingt lange aus. */
function glocke(note: string, ab = 0, laut = 0.1, dauer = 1.8) {
  const f = frequenz(note);
  ton(f, dauer, { typ: 'sine', laut, ab, an: 0.006 });
  ton(f * 2.01, dauer * 0.55, { typ: 'sine', laut: laut * 0.22, ab, an: 0.006 });
  if (ctx) ton(f, dauer * 1.4, { typ: 'sine', laut: laut * 0.5, ab, ziel: hall, an: 0.02 });
}

/** Das Kapselthema: sieben Töne, mit jedem Siegel kommt einer dazu. */
const THEMA = ['D4', 'A4', 'F#4', 'G4', 'E4', 'A4', 'D5'];

export const klang = {
  klick: () => ton(330, 0.05, { typ: 'sine', laut: 0.035 }),
  oeffnen: () => rauschen(0.1, 0.035, 1700, 0.5),
  /** Richtige Antwort: zwei leise Töne */
  richtig: () => { ton(392, 0.3, { typ: 'sine', laut: 0.08, an: 0.012 }); ton(587.3, 0.55, { typ: 'sine', laut: 0.07, ab: 0.13, an: 0.012 }); },
  /** Falsche Antwort: ein dumpfes Klopfen */
  falsch: () => { ton(118, 0.13, { typ: 'sine', laut: 0.13, ende: 82, an: 0.004 }); rauschen(0.05, 0.04, 320, 0.8); },
  /** Fundstück aufgehoben */
  fund: () => { rauschen(0.14, 0.05, 2300, 0.6); ton(659.3, 0.4, { typ: 'sine', laut: 0.045, ab: 0.06, an: 0.012 }); },
  /** Ein Stück Papier kommt ins Kapselbuch */
  spur: () => { rauschen(0.2, 0.06, 1500, 0.5); setTimeout(() => rauschen(0.12, 0.04, 2600, 0.6), 130); },
  /** Siegelstempel: tief, kurz, danach Papier */
  siegel: () => { ton(92, 0.28, { typ: 'sine', laut: 0.24, ende: 52, an: 0.004 }); rauschen(0.07, 0.1, 420, 0.7); setTimeout(() => rauschen(0.2, 0.04, 1900, 0.5), 260); },
  /** Die ersten n Töne des Kapselthemas. */
  thema: (n: number, ab = 0) => THEMA.slice(0, n).forEach((note, i) => glocke(note, ab + i * 0.46, 0.085, i === n - 1 ? 2.6 : 1.5)),
  stufe: () => { ton(440, 0.3, { typ: 'sine', laut: 0.07, an: 0.012 }); ton(554.4, 0.5, { typ: 'sine', laut: 0.06, ab: 0.14, an: 0.012 }); },
  /** Tippgeräusch für Untertitel, Tonhöhe je Person */
  wort: (hoehe = 1) => ton(210 * hoehe, 0.035, { typ: 'sine', laut: 0.02, an: 0.004 }),
  schritt: (auf: Untergrund = 'lino', staerke = 1) => {
    const [f, q, laut, dauer, tief] = ({ lino: [1150, 0.9, 0.07, 0.06, 105], holz: [620, 1.4, 0.11, 0.08, 82], stein: [1900, 0.6, 0.05, 0.06, 90], gras: [3200, 0.4, 0.035, 0.12, 0] } as const)[auf];
    const v = 0.88 + Math.random() * 0.24;
    rauschen(dauer, laut * staerke, f * v, q);
    if (tief) ton(tief * v, 0.07, { typ: 'sine', laut: 0.05 * staerke, ende: tief * 0.6, an: 0.004 });
  },
  sprung: () => rauschen(0.09, 0.05, 520, 0.7),
  wurf: () => rauschen(0.22, 0.1, 700, 0.6),
  korb: () => { rauschen(0.3, 0.2, 2600, 0.7); ton(587.3, 0.3, { typ: 'sine', laut: 0.07, ab: 0.1 }); },
  ring: () => { ton(310, 0.3, { typ: 'triangle', laut: 0.06, ende: 290 }); rauschen(0.04, 0.06, 900, 1); },
  tor: () => { ton(523.3, 0.16, { typ: 'sine', laut: 0.07 }); ton(659.3, 0.26, { typ: 'sine', laut: 0.06, ab: 0.06 }); },
  tick: () => ton(660, 0.07, { typ: 'sine', laut: 0.05 }),
  start: () => ton(880, 0.45, { typ: 'sine', laut: 0.07 }),
  lift: () => { ton(659, 0.4, { typ: 'sine', laut: 0.08 }); ton(523, 0.6, { typ: 'sine', laut: 0.08, ab: 0.22 }); },
  foto: () => { rauschen(0.05, 0.2, 3000); setTimeout(() => rauschen(0.08, 0.14, 1800), 70); },
  /** Schulglocke */
  gong: () => ['E5', 'C5', 'D5', 'G4'].forEach((n, i) => glocke(n, i * 0.55, 0.11, 1.7)),
  /** Ein paar ruhige Akkorde nach einem Siegel, sonst spielt keine Musik. */
  nachklang: () => {
    if (!ctx || stand.einst.musik <= 0) return;
    [['D3', 'A3', 'F#4'], ['G2', 'D3', 'B3'], ['D3', 'A3', 'E4']].forEach((akk, i) => akk.forEach((n) => ton(frequenz(n), 7, { typ: 'sine', laut: 0.045, ziel: musik, an: 2, ab: 1.2 + i * 5.2 })));
  },
};

// ---------- Kleine Geräusche im Raum: die Uhr in der Bibliothek ----------
function raumSchleife() {
  let k = 0;
  setInterval(() => {
    if (!ctx || ctx.state !== 'running' || document.hidden || spricht) return;
    if (raum === 'bibliothek') ton(k++ % 2 ? 1500 : 1750, 0.02, { typ: 'sine', laut: 0.012, ziel: umgebung, an: 0.002 });
  }, 1000);
}

function vogelSchleife() {
  const ruf = () => {
    if (ctx && ctx.state === 'running' && !innen && !document.hidden && stand.einst.zeit !== 'nacht') {
      const f = 2300 + Math.random() * 1400;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) ton(f + Math.random() * 300, 0.09, { typ: 'sine', laut: 0.012, ziel: umgebung, ab: k * 0.13, ende: f * (0.8 + Math.random() * 0.4) });
    }
    setTimeout(ruf, 3500 + Math.random() * 7000);
  };
  ruf();
}
