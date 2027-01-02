// Schritte, Ball, Krähen und Stimmengewirr sind echte Aufnahmen (CC0, Quellen in public/ton/QUELLEN.md) und laden erst nach dem Start.
// Töne der Oberfläche, Musik und die übrigen kleinen Geräusche entstehen im Browser (Web Audio).

import { jahreszeit, stand } from './stand';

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
  for (const n of ['lino', 'parkett', 'stein', 'schnee', 'ball']) void probe(n);
  void baueStimmen(); mischeBetten();
}

export function lautstaerke() {
  if (!ctx) return;
  effekte.gain.setTargetAtTime(stand.einst.effekte, ctx.currentTime, 0.05);
  musik.gain.setTargetAtTime(stand.einst.musik * 0.6, ctx.currentTime, 0.2);
}

// ---------- Aufnahmen ----------
const PROBEN = new Map<string, Promise<AudioBuffer | null>>(), FERTIG = new Map<string, AudioBuffer>();
/** Lädt eine Aufnahme einmal. null, wenn sie nicht ankommt: Dann bleibt es beim erzeugten Klang oder still. */
function probe(n: string): Promise<AudioBuffer | null> {
  let p = PROBEN.get(n);
  if (!p) { p = fetch(`${import.meta.env.BASE_URL}ton/${n}.mp3`).then((a) => { if (!a.ok) throw new Error(n); return a.arrayBuffer(); }).then((d) => ctx!.decodeAudioData(d)).then((b) => { FERTIG.set(n, b); return b; }).catch(() => null); PROBEN.set(n, p); }
  return p;
}
/** Die Schleifen haben am Ende ihre erste halbe Sekunde noch einmal: So bleibt die Naht auch bei verschobenem Dateianfang unhörbar */
function schleife(c: AudioContext, b: AudioBuffer) { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.2; s.loopEnd = 0.2 + Math.floor(b.duration - 0.45); return s; }
const zuletzt = new Map<string, number>();
/** Spielt eine von mehreren kurzen Aufnahmen (Plätze zu 0,5 s), nie zweimal dieselbe hintereinander */
function einzeln(n: string, laut: number, ziel: AudioNode = effekte, tempo = 0.97 + Math.random() * 0.06): boolean {
  const b = FERTIG.get(n); if (!ctx || !b) return false;
  const m = Math.floor(b.duration / 0.5), alt = zuletzt.get(n) ?? -1; let k = Math.floor(Math.random() * m); if (k === alt) k = (k + 1) % m; zuletzt.set(n, k);
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = tempo; g.gain.value = laut * (0.88 + Math.random() * 0.24); s.connect(g); g.connect(ziel); s.start(0, k * 0.5, 0.49); return true;
}
/** Klangbetten: ferne Stimmen im Haus, Schulhof in der Pause, Krähen über dem Park. Jedes lädt erst, wenn man es braucht. */
const BETTEN = new Map<string, GainNode | null>();
let betrieb: 'stunde' | 'pause' | 'aus' = 'aus', bettLaut = 1;
function mischeBetten() {
  if (!ctx) return;
  const kalt = jahreszeit() === 'winter' || jahreszeit() === 'herbst', soll: Record<string, number> = {
    fern: innen && betrieb === 'stunde' ? 0.16 * bettLaut : 0, hof: !innen && betrieb === 'pause' ? 0.14 * bettLaut : 0, kraehen: !innen && kalt && stand.einst.zeit !== 'nacht' ? 0.22 * bettLaut : 0,
  };
  for (const [n, v] of Object.entries(soll)) {
    const g = BETTEN.get(n); if (g) { g.gain.setTargetAtTime(v, ctx.currentTime, 0.8); continue; }
    if (g === null || !v) continue; BETTEN.set(n, null);
    void probe(n).then((b) => { if (!b || !ctx) return; const s = schleife(ctx, b), z = ctx.createGain(); z.gain.value = 0; s.connect(z); z.connect(umgebung); s.start(0, Math.random() * (b.duration - 1)); BETTEN.set(n, z); mischeBetten(); });
  }
}
/** Was in der Schule gerade los ist; alles = leiser bei offenen Fenstern */
export function setzeBetrieb(p: 'stunde' | 'pause' | 'aus', alles: number) { if (p !== betrieb || alles !== bettLaut) { betrieb = p; bettLaut = alles; mischeBetten(); } }

/** Fahrtwind im Eulenflug: 0 = aus, 1 = Sturzflug */
let fahrtwind = 0;
export function flugwind(k: number) { if (Math.abs(k - fahrtwind) < (k ? 0.03 : 0.001)) return; fahrtwind = k; if (ctx) luftDraussen.gain.setTargetAtTime((innen ? 0.006 : 0.09) + k * k * 0.3, ctx.currentTime, 0.3); }
export function setzeInnen(i: boolean) { if (i !== innen) { innen = i; mischeRaum(); mischeBetten(); } }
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
  musik: [300, 1, 0.004, 100, 0], turnsaal: [240, 0.5, 0.04, 100, 0.004], turnsaal2: [240, 0.5, 0.04, 100, 0.004], trakt: [380, 0.6, 0.02, 100, 0], chemie: [2400, 2.5, 0.006, 100, 0.012], physik: [2400, 2.5, 0.006, 100, 0.012], garten: [3400, 1.2, 0.012, 196, 0.0035], dach: [1800, 0.6, 0.02, 100, 0],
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
    const datei = { lino: 'lino', holz: 'parkett', stein: 'stein', gras: jahreszeit() === 'winter' ? 'schnee' : '' }[auf]; if (datei && einzeln(datei, 0.42 * staerke)) return;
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
  /** Läuten zur Stunde und zur Pause: zwei leise Töne. Die Schulglocke der Geschichte (gong) bleibt etwas Eigenes. */
  laeuten: () => { glocke('E5', 0, 0.05, 1.5); glocke('C5', 0.62, 0.05, 2); },
  /** Ein paar ruhige Akkorde nach einem Siegel, sonst spielt keine Musik. */
  nachklang: () => {
    if (!ctx || stand.einst.musik <= 0) return;
    [['D3', 'A3', 'F#4'], ['G2', 'D3', 'B3'], ['D3', 'A3', 'E4']].forEach((akk, i) => akk.forEach((n) => ton(frequenz(n), 7, { typ: 'sine', laut: 0.045, ziel: musik, an: 2, ab: 1.2 + i * 5.2 })));
  },
};

/** Eine Aufnahme von vorne bis hinten */
function einzelnGanz(n: string, laut: number) { const b = FERTIG.get(n); if (!ctx || !b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = laut; s.connect(g); g.connect(effekte); s.start(); }
const nachher = (ms: number, f: () => void) => { setTimeout(f, ms); };
/** Geräusche für Bus, Tiere und die vielen kleinen Aktionen in der Welt */
export const laut = {
  hupe: () => { for (const f of [311, 392]) ton(f, 0.55, { typ: 'sawtooth', laut: 0.055, an: 0.02 }); },
  hupeKurz: () => { for (const f of [311, 392]) ton(f, 0.16, { typ: 'sawtooth', laut: 0.045, an: 0.015 }); },
  bremse: () => { ton(1900, 0.7, { typ: 'sawtooth', laut: 0.022, ende: 1300, an: 0.03 }); rauschen(0.8, 0.12, 2400, 2.5); nachher(700, () => rauschen(0.5, 0.09, 3800, 0.6)); },
  zisch: () => rauschen(0.55, 0.09, 4200, 0.5),
  miau: () => { ton(620, 0.16, { typ: 'triangle', laut: 0.07, ende: 940, an: 0.03 }); ton(940, 0.34, { typ: 'triangle', laut: 0.06, ab: 0.15, ende: 480, an: 0.02 }); },
  schnurr: () => { for (let i = 0; i < 16; i++) ton(i % 8 < 4 ? 58 : 50, 0.07, { typ: 'sawtooth', laut: 0.035, ab: i * 0.085, an: 0.02 }); },
  wuff: () => { for (const ab of [0, 0.28]) ton(280, 0.13, { typ: 'sawtooth', laut: 0.07, ab, ende: 130, an: 0.01 }); },
  klopf: (n = 3) => { for (let i = 0; i < n; i++) nachher(i * 170, () => { ton(150, 0.07, { typ: 'sine', laut: 0.17, ende: 95, an: 0.003 }); rauschen(0.04, 0.09, 700, 1); }); },
  wasser: () => { rauschen(1.5, 0.12, 2600, 0.5); rauschen(1.2, 0.07, 900, 0.8); },
  tropf: () => { for (let i = 0; i < 3; i++) ton(900 + i * 220, 0.09, { typ: 'sine', laut: 0.06, ab: i * 0.24, ende: 1700 }); },
  rascheln: () => { rauschen(0.28, 0.07, 3600, 0.5); nachher(170, () => rauschen(0.22, 0.05, 2700, 0.5)); },
  stoff: () => { for (let i = 0; i < 7; i++) nachher(i * 130, () => { rauschen(0.16, 0.05, 1200 + i * 120, 0.6); ton(2100 + (i % 3) * 240, 0.03, { typ: 'triangle', laut: 0.012 }); }); },
  quietsch: () => { ton(2300, 0.4, { typ: 'sawtooth', laut: 0.025, ende: 3300, an: 0.05 }); ton(2600, 0.25, { typ: 'sawtooth', laut: 0.02, ab: 0.4, ende: 1900 }); },
  kreide: () => { for (let i = 0; i < 6; i++) nachher(i * 150, () => rauschen(0.09, 0.09, 3100, 1.6)); },
  fahrradglocke: () => { for (const ab of [0, 0.13, 0.26, 0.55, 0.68]) { ton(2637, 0.3, { typ: 'sine', laut: 0.05, ab }); ton(3951, 0.2, { typ: 'sine', laut: 0.02, ab }); } },
  tischglocke: () => { ton(2093, 1.3, { typ: 'sine', laut: 0.09 }); ton(4186, 0.6, { typ: 'sine', laut: 0.025 }); },
  trommel: () => { const b = (ab: number) => ton(130, 0.18, { typ: 'sine', laut: 0.28, ab, ende: 48, an: 0.004 }); b(0); b(0.5); b(0.68); for (const ms of [250, 750]) nachher(ms, () => rauschen(0.14, 0.16, 1900, 0.5)); for (let i = 0; i < 8; i++) nachher(i * 125, () => rauschen(0.04, 0.035, 8000, 1)); nachher(1000, () => rauschen(1.1, 0.13, 6200, 0.4)); },
  bongo: () => [220, 220, 165, 260, 165].forEach((f, i) => ton(f, 0.16, { typ: 'sine', laut: 0.2, ab: [0, 0.16, 0.32, 0.56, 0.72][i], ende: f * 0.7, an: 0.004 })),
  gitarre: (akkord = ['E3', 'H3', 'E4', 'G#4', 'H4', 'E5']) => akkord.forEach((n, i) => { ton(frequenz(n), 1.5, { typ: 'triangle', laut: 0.09, ab: i * 0.035, an: 0.004 }); ton(frequenz(n) * 2, 0.6, { typ: 'sine', laut: 0.025, ab: i * 0.035 }); }),
  egitarre: () => ['E3', 'E3', 'G3', 'A3', 'E3', 'E3', 'B3', 'A3'].forEach((n, i) => { for (const k of [1, 1.498]) ton(frequenz(n) * k, 0.24, { typ: 'sawtooth', laut: 0.038, ab: i * 0.2, an: 0.004 }); }),
  piep: () => { ton(988, 0.09, { typ: 'square', laut: 0.025 }); ton(1319, 0.14, { typ: 'square', laut: 0.025, ab: 0.1 }); },
  fehlerton: () => { ton(220, 0.18, { typ: 'square', laut: 0.03 }); ton(165, 0.3, { typ: 'square', laut: 0.03, ab: 0.18 }); },
  plopp: () => ton(320, 0.12, { typ: 'sine', laut: 0.15, ende: 900, an: 0.004 }),
  pups: () => { for (let i = 0; i < 9; i++) ton(92 - i * 3, 0.06, { typ: 'sawtooth', laut: 0.07, ab: i * 0.045 }); },
  klirr: () => [2900, 3700, 4400, 3300].forEach((f, i) => ton(f, 0.35, { typ: 'sine', laut: 0.035, ab: i * 0.05 })),
  muehle: () => { for (let i = 0; i < 12; i++) nachher(i * 70, () => rauschen(0.08, 0.1, 500 + (i % 3) * 90, 1.4)); nachher(950, () => rauschen(1.2, 0.07, 3500, 0.6)); },
  drucker: () => { for (let i = 0; i < 5; i++) { nachher(i * 260, () => rauschen(0.2, 0.08, 1500, 1.2)); ton(180 + (i % 2) * 40, 0.2, { typ: 'sawtooth', laut: 0.02, ab: i * 0.26 }); } },
  tritt: () => { ton(170, 0.12, { typ: 'sine', laut: 0.24, ende: 70, an: 0.003 }); rauschen(0.05, 0.08, 1000, 0.8); },
  klatsch: () => rauschen(0.09, 0.22, 1700, 0.7),
  applaus: () => { for (let i = 0; i < 34; i++) nachher(Math.random() * 1500, () => rauschen(0.05, 0.05, 1200 + Math.random() * 1500, 0.8)); },
  summen: () => { for (let i = 0; i < 5; i++) ton(205 + (i % 2) * 22, 0.32, { typ: 'sawtooth', laut: 0.02, ab: i * 0.24, an: 0.08, ende: 190 + (i % 3) * 24 }); },
  kraechz: () => { if (FERTIG.has('kraehe')) { einzelnGanz('kraehe', 0.35); return; } void probe('kraehe'); for (const ab of [0, 0.36]) { ton(640, 0.24, { typ: 'sawtooth', laut: 0.045, ab, ende: 420, an: 0.02 }); nachher(ab * 1000, () => rauschen(0.22, 0.05, 1500, 1.2)); } },
  zwitscher: () => { for (let i = 0; i < 9; i++) ton(3000 + Math.random() * 1500, 0.06, { typ: 'sine', laut: 0.03, ab: i * 0.05, ende: 2600 }); },
  fluegel: () => { for (let i = 0; i < 8; i++) nachher(i * 55, () => rauschen(0.05, 0.07, 900, 0.8)); },
  /** Ein einzelner Schlag der Eulenschwingen: Uhus fliegen fast lautlos, man hört nur die Luft */
  schwinge: (k = 1) => rauschen(0.17, 0.035 * k, 330, 0.7),
  /** „U-hu“: zwei tiefe, weiche Töne */
  uhu: () => { ton(330, 0.42, { typ: 'sine', laut: 0.085, ende: 300, an: 0.07 }); ton(262, 0.62, { typ: 'sine', laut: 0.055, ab: 0.44, ende: 236, an: 0.09 }); },
  metall: () => { ton(523, 0.7, { typ: 'triangle', laut: 0.07 }); ton(1410, 0.4, { typ: 'sine', laut: 0.04 }); },
  tuer: () => { rauschen(0.08, 0.12, 500, 1); ton(95, 0.12, { typ: 'sine', laut: 0.16, ende: 60, an: 0.004 }); },
  schnee: () => rauschen(0.2, 0.12, 2000, 0.4),
  fanfare: () => ['G4', 'C5', 'E5', 'G5'].forEach((n, i) => ton(frequenz(n), i === 3 ? 0.6 : 0.16, { typ: 'square', laut: 0.03, ab: i * 0.14 })),
  schwung: () => rauschen(0.35, 0.09, 700, 0.6),
  /** Ball springt auf: dumpfer Schlag mit kurzem Nachklang aus der Richtung pan (-1 links bis 1 rechts) */
  prall: (staerke = 1, pan = 0) => { const z = seite(pan); if (z && !einzeln('ball', 0.9 * staerke, z)) { ton(138, 0.13, { typ: 'sine', laut: 0.2 * staerke, ende: 74, an: 0.003, ziel: z }); ton(415, 0.05, { typ: 'triangle', laut: 0.03 * staerke, ende: 300, an: 0.002, ziel: z }); } },
};

// ---------- Menschen: Stimmengewirr und fremde Schritte ----------
/** Eine Stimme aus einer Richtung: id = wer oder welche Gruppe, dumpf = hinter Wand oder Tür, tief = Erwachsene:r */
export interface Stimme { id: number; pan: number; laut: number; dumpf: boolean; tief: boolean }
interface Sprecher { id: number; tief: boolean; g: GainNode; f: BiquadFilterNode; p: StereoPannerNode; stillSeit: number }
const sprecher: Sprecher[] = [];
let gemurmel: { g: GainNode; p: StereoPannerNode } | null = null;
function seite(pan: number): AudioNode | null { if (!ctx) return null; const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(effekte); return p; }

/** Echte Stimmen aus Schulgang und Speisesaal (CC0), gefiltert: Man hört, dass geredet wird, aber nicht was. Alles beginnt stumm. */
async function baueStimmen() {
  const c = ctx!, [nah, weit] = await Promise.all([probe('speise'), probe('gang')]); if (!nah || !weit) return;
  const quelle = (b: AudioBuffer, ziel: AudioNode) => { const s = schleife(c, b); s.connect(ziel); s.start(0, Math.random() * (b.duration - 1)); };
  for (let i = 0; i < 4; i++) {
    const g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 1700; f.Q.value = 0.4;
    f.connect(g); g.connect(p); p.connect(umgebung); quelle(nah, f); sprecher.push({ id: -1, tief: false, g, f, p, stillSeit: -9 });
  }
  const g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 2400; f.Q.value = 0.3; f.connect(g); g.connect(p); p.connect(umgebung);
  quelle(weit, f); gemurmel = { g, p };
}
/** Wer gerade wo spricht; viele = 0 bis 1, wie voll es rundherum ist; alles = Gesamtregler (leiser bei offenen Fenstern). Etwa fünfmal in der Sekunde rufen. */
export function setzeStimmen(liste: Stimme[], viele: number, panViele: number, alles = 1) {
  if (!ctx || !gemurmel) return;
  const t0 = ctx.currentTime;
  for (const s of sprecher) { const l = liste.find((x) => x.id === s.id && x.id !== -1 && x.tief === s.tief); if (l) continue; if (s.id !== -1) { s.id = -1; s.stillSeit = t0; } s.g.gain.setTargetAtTime(0, t0, 0.25); }
  for (const l of liste) {
    if (l.id === -1) continue;
    const s = sprecher.find((x) => x.id === l.id && x.tief === l.tief) ?? sprecher.find((x) => x.id === -1 && x.tief === l.tief && t0 - x.stillSeit > 0.8); if (!s) continue;
    const neu = s.id !== l.id; s.id = l.id; if (neu) { s.p.pan.setValueAtTime(l.pan, t0); s.f.frequency.setValueAtTime(l.dumpf ? 520 : 1700, t0); }
    s.p.pan.setTargetAtTime(l.pan, t0, 0.12); s.f.frequency.setTargetAtTime(l.dumpf ? 520 : 1700, t0, 0.3); s.g.gain.setTargetAtTime(l.laut * alles * STIMME, t0, 0.3);
  }
  gemurmel.g.gain.setTargetAtTime(viele * alles * GEMURMEL, t0, 0.6); gemurmel.p.pan.setTargetAtTime(panViele, t0, 0.4);
}
const STIMME = 0.42, GEMURMEL = 0.4;
let trittPuffer: AudioBuffer | null = null;
/** Schritt einer anderen Person */
export function fremderSchritt(imHaus: boolean, staerke: number, pan: number) {
  if (!ctx || staerke < 0.03) return;
  if (FERTIG.has(imHaus ? 'lino' : 'stein')) { einzeln(imHaus ? 'lino' : 'stein', 0.4 * staerke, seite(pan)!); return; }
  if (!trittPuffer) { const n = Math.floor(ctx.sampleRate * 0.07); trittPuffer = ctx.createBuffer(1, n, ctx.sampleRate); const d = trittPuffer.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), z = seite(pan)!; s.buffer = trittPuffer; s.playbackRate.value = 0.85 + Math.random() * 0.3; f.type = 'bandpass'; f.frequency.value = imHaus ? 980 : 1700; f.Q.value = 0.8; g.gain.value = 0.075 * staerke; s.connect(f); f.connect(g); g.connect(z); s.start();
}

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
