// Wegenetz der Schule: Punkte an Türen und Ecken, dazwischen gerade, freie Strecken.
// Der Wegweiser (main.ts) zeigt damit auf die nächste Ecke statt durch Wände. Zugleich ist das Netz die Prüfliste
// für tools/wege-test.mjs: Das Werkzeug geht jede Strecke im Spiel ab und meldet, wo man hängen bleibt.
// Wer Möbel oder Wände verschiebt, lässt danach den Test laufen und rückt hier die Punkte zurecht.

import { BODEN, DACH_Y, GALERIE, GRUBE, inMusik, OG2, stockwerk } from '../welt/masse';
import { HOEHE, RAUMPLAN } from '../welt/raumplan';
import { PUNKTE, type P3 } from './orte';

type Ort = { x: number; y: number; z: number };
const auf = (y: number, p: Record<string, [x: number, z: number]>): Record<string, P3> => Object.fromEntries(Object.entries(p).map(([k, [x, z]]) => [k, [x, y, z] as P3]));

export const NETZ: Record<string, P3> = {
  // Vor dem Haus und rundherum
  ...auf(0, {
    platz: [0, -14], platzM: [0, -9.4], platzO: [7, -10.4], platzW: [-9, -9.4], tor: [0, -4],
    nordO: [15, -18.2], nordW: [-15, -18.2], eckO: [28.5, -14], eckW: [-28, -14], tor4a: [26.1, -3.7], tor1a: [-26.1, -3.7],
    strasse: [0, -19], uniS: [21, -58], unten: [24.6, -84.5],
    ostN: [35.2, -5], ostM: [35.2, 46.5], ostS: [35.2, 85.5], garteneingang: [47, 62],
    westN: [-37.6, -5], westM: [-37.6, 44], westS: [-37.6, 85.5], hart: [-60, 44], tor2a: [-26, 48.2], tor3a: [26, 48.2],
    gartenN: [0, 86.5], gartenM: [0, 91], gartenOo: [16.5, 86.5], gartenWw: [-16.5, 86.5], gartenW: [-8.5, 89.3], gartenO: [6, 90], gartenS: [0, 98.4], gartenSW: [-3.4, 99.8], gartenSO: [3.2, 99.8],
  }),
  // Erdgeschoß
  ...auf(BODEN, {
    tuer: [0, 1.2], halle: [0, 4.6], foyer: [0, 7.4], foyerO: [9.4, 7.9], foyerWv: [-8.6, 7.5], foyerW: [-9.9, 8.2],
    verteilerO: [14.2, 6.7], saeuleO: [18, 6], buffet: [21.3, 5.6], bibTuer: [22.75, 4.85], bibIn: [23.7, 3.5], bibEng: [23.7, 2.75], bibSW: [24.9, 6.1], bibS: [31.9, 6.35], bibMitte: [27.2, 2.9], bibOst: [31.6, 2.5],
    saeuleSW: [15.6, 5.3], saeuleNW: [15.65, 1.6], saeuleNO: [20.4, 1.85], saeuleM: [20.5, 3.4], saeuleN: [18.4, 1.3], tor4: [21.3, 1.4], tor4i: [23.2, -0.5], speiseT: [16.5, -0.9], speiseM: [17, -4], speise: [16.55, -2.4], speiseN: [17, -10.4],
    verteilerW: [-12.8, 7.5], saeuleW: [-17.9, 3.4], tor1i: [-23.2, -0.6], tor1v: [-20.6, 1.7], tuer1b: [-21.2, 3.25], klasse1b: [-23.8, 3.2], tuer1a: [-17.95, 0.9], klasse1a: [-17.95, -2.4],
    betreuungN: [18, 8.1], betreuung: [17, 11.2], betreuungT: [14.9, 16],
    ringNW: [-10.8, 10.4], ringN: [0, 10.4], ringNO: [10.6, 10.4], ringO1: [10.6, 16], ringO2: [10.6, 24], ringO3: [11.6, 30.4], ringSO: [10.6, 33.2],
    ringW1: [-10.8, 16], ringW2: [-10.6, 24], ringW3: [-11.6, 30.4], ringSW: [-10.6, 33.2], treppeOu: [11.1, 30.42], treppeWu: [-11.1, 30.42], ringS: [0, 34.2], lift0: [PUNKTE.lift[0][0], PUNKTE.lift[0][2]],
    grubeRW: [-8.3, 21.3], grubeRO: [8.3, 21.3],
    klasse: [14.6, 30], klasseS: [14.7, 32.6], klasseM: [17.4, 32.6], klasseN: [17.4, 25.2],
    gangW: [-6.8, 38.5], gang: [0, 38.5], gangO: [6.8, 38.5], gangWW: [-12.6, 38.6], gangOO: [12.6, 38.6], tor2v: [-16.4, 41.7], tor3v: [16.4, 41.7], tor2i: [-22.6, 44.8], tor3i: [22.6, 44.8],
    schleuseN: [0, 42.6], schleuse: [0, 55.6], traktN: [0, 59], trakt: [0, 71.7], garderobe: [0, 75.4], traktS: [0, 81.4],
    durchW: [-6.4, 71.7], durchO: [6.4, 71.7], halleW: [-11.6, 71.7], halleO: [11.6, 71.7], halleWm: [-18.35, 74.6], halleOm: [15, 74.6], garderobeW: [-4.4, 75.4], garderobeO: [4.4, 75.4],
  }),
  // Unten in den Sitzstufen
  ...auf(GRUBE, { grubeW: [-3.6, 21.3], grubeO: [3.6, 21.3], grubeS: [0, 25] }),
  // 1. Stock. Verteiler: n = Norden, s = Süden, o = Osten, w = Westen; m = Mitte, t = Durchgang vom Rundgang
  ...auf(GALERIE, {
    lift1: [PUNKTE.lift[1][0], PUNKTE.lift[1][2]], galS: [0, 34.2], galSO: [11.4, 34], galSW: [-11.8, 34], galO2: [11.4, 24.6], galW2: [-11.8, 24.6], galO1: [11.4, 16], galW1: [-12.2, 16],
    galNO: [11, 10.9], galNW: [-11.8, 10.9], galN: [0, 11], treppeOo: [2.6, 30.42], treppeWo: [-2.6, 30.42], treppeOs: [2.6, 32.6], treppeWs: [-2.6, 32.6],
    no1t: [13.1, 9.4], no1m: [16.2, 4.8], no1n: [18.2, -1], no1o: [22.9, 3.65], nw1t: [-13.1, 9.4], nw1m: [-16.2, 4.8], nw1n: [-18.2, -1], nw1o: [-22.9, 3.65],
    so1t: [13, 35.7], so1m: [16.2, 39.1], so1n: [18.2, 44.9], so1o: [22.9, 40.25], sw1t: [-13, 35.7], sw1m: [-16.2, 39.1], sw1n: [-18.2, 44.9], sw1o: [-22.9, 40.25],
    kanzleiT: [17.15, 8.4], sekretariat: [17.15, 11], sekretariatS: [17.15, 16.6], direktion: [17.15, 19.5],
  }),
  // Doppelstiegen an den Längsseiten: f = Fuß der schmalen Läufe, b = Balkon, k = Kopf des breiten Laufs; n = Norden, s = Süden, m = Mitte (neben der Stange)
  ...Object.fromEntries([['O', 1], ['W', -1]].flatMap(([h, s]) => [BODEN, GALERIE].flatMap((y, i): [string, P3][] => {
    const x = (a: number) => a * (s as number), nr = `${h}${i}`, b = y + (4 * 11) / 23;
    return [[`fn${nr}`, [x(9.7), y, 19.82]], [`fs${nr}`, [x(9.7), y, 24.22]], [`bn${nr}`, [x(5.1), b, 19.82]], [`bs${nr}`, [x(5.1), b, 24.22]], [`bm${nr}`, [x(5.1), b, 22.7]], [`km${nr}`, [x(9.7), y + 4, 22.7]]];
  }))),
  // 2. Stock und Dachgarten
  ...auf(OG2, {
    lift2: [PUNKTE.lift[2][0], PUNKTE.lift[2][2]], og2S: [0, 32.9], og2SO: [11.4, 32.9], og2SW: [-11.8, 32.9], og2O: [11.4, 16], og2O2: [11.4, 24.6], og2NO: [11.4, 11], og2N: [0, 11], og2NW: [-11.4, 11], og2W: [-12.3, 24], og2W1: [-12.3, 30], og2T: [-11.8, 16],
    raumO: [14.6, 16], raumW: [-14.7, 30], dachtuerW: [-6.3, 32.9], dachtuerO: [6.3, 32.9],
    no2t: [13.1, 9.4], no2m: [16.2, 4.8], no2n: [18.2, -1], no2o: [22.9, 3.65], nw2t: [-13.1, 9.4], nw2m: [-16.2, 4.8], nw2n: [-18.2, -1], nw2o: [-22.9, 3.65],
    so2t: [13, 35.7], so2m: [16.2, 39.1], so2n: [18.2, 44.9], so2o: [22.9, 40.25], sw2t: [-13, 35.7], sw2m: [-16.2, 39.1], sw2n: [-18.2, 44.9], sw2o: [-22.9, 40.25],
    laborN: [-14.8, 12.3], laborNW: [-18, 12.1], musikM: inMusik(-16.85, 27.4), musikS: inMusik(-16.85, 32.3),
  }),
  ...auf(DACH_Y, { dachSW: [-6.3, 30], dachSO: [6.3, 30], dachW1: [-3.56, 27.3], dachW2: [-3.56, 17.4], dachW3: [-6.2, 17.4], dachO1: [3.56, 27.3], dachO2: [3.56, 17.4], dachO3: [6.2, 17.4], dachW: [-7, 15.2], dachO: [7, 15.2], dachN: [-1.7, 15.6], dachNO: [1.9, 15.6] }),
};

/** Räume mit Tür aus dem Raumplan: je ein Punkt vor der Tür (…V) und einer dahinter (…I) */
const TUER_AB: Record<string, [string, number, number]> = {}; // Raum → nächster Punkt am Gang, Abstand davor und dahinter
for (const [id, hub, vor, nach] of [['r8', 'tor3v', 1.2, 1.4], ['r9', 'tor3v', 1.2, 1.4], ['r12', 'tor2v', 1.2, 1.4], ['r13', 'tor2v', 1.2, 1.4], ['r10', 'gangO', 1.4, 1.2], ['r11', 'gangW', 1.4, 1.2], ['r14', 'ringW3', 1.4, 1], ['r15', 'ringW1', 1.4, 1], ['r18', 'foyerWv', 1.2, 1.2],
  ['be1', 'galNO', 1.4, 1.2], ['r32', 'galN', 1.4, 1.2], ['r35', 'galW1', 1.4, 1], ['r30', 'galSW', 1.4, 1], ['r21', 'galSO', 1.4, 1], ['chemie', 'galSO', 1.4, 1.2], ['wagen', 'galSW', 1.4, 1.2],
  ['werk', 'og2N', 1.4, 1.2], ['be2', 'og2N', 1.4, 1.2], ['labor', 'og2T', 1.4, 1], ['r46', 'og2SO', 1.4, 1], ['r50', 'og2SO', 1.4, 1.2], ['musik', 'og2S', 1.4, 1.2],
  ...RAUMPLAN.filter((r) => /^e[12]/.test(r.tuer?.flur ?? '')).map((r) => [r.id, `${r.tuer!.flur.slice(2)}${r.stock}${r.form === 'arm' ? 'n' : 'o'}`, 0, r.id === 'physik' ? 0.8 : 1.5])] as [string, string, number, number][]) TUER_AB[id] = [hub, vor, nach];
let tuerKetten = '';
for (const r of RAUMPLAN) {
  const t = r.tuer, a = TUER_AB[r.id]; if (!t || !a) continue; const [hub, vor, nach] = a, y = HOEHE[r.stock], sx = Math.sin(t.n), sz = Math.cos(t.n);
  if (vor) NETZ[`${r.id}V`] = [t.x - sx * vor, y, t.z - sz * vor]; NETZ[`${r.id}I`] = [t.x + sx * nach, y, t.z + sz * nach];
  tuerKetten += `\n${hub} ${vor ? `${r.id}V ` : ''}${r.id}I`;
}

/** Strecken als Ketten: Jeder Punkt ist mit dem nächsten verbunden. */
const KETTEN = `
platz platzM tor tuer halle foyer
platzM platzO, platzM platzW, platz strasse
strasse nordO eckO tor4a tor4i
strasse nordW eckW tor1a tor1i
eckO ostN ostM ostS gartenOo gartenO, gartenOo gartenN, ostM tor3a tor3i, ostM garteneingang
eckW westN westM westS gartenWw gartenW, gartenWw gartenN, westM tor2a tor2i, westM hart
nordO uniS unten
foyer foyerO verteilerO saeuleO buffet bibTuer bibIn bibMitte bibOst
bibIn bibSW bibS, bibIn bibEng tor4 tor4i, tor4 saeuleNO saeuleM buffet, saeuleNO saeuleN speiseT speise speiseM speiseN, saeuleN saeuleNW saeuleSW verteilerO, saeuleSW saeuleO
saeuleO betreuungN betreuung, ringO1 betreuungT
foyer foyerWv foyerW verteilerW saeuleW tuer1b klasse1b, saeuleW tor1v tor1i, saeuleW tuer1a klasse1a, tuer1a tor1i, tuer1b tor1v
foyerW ringNW ringN ringNO foyerO
ringNO ringO1 ringO2 ringO3 ringSO ringS ringSW ringW3 ringW2 ringW1 ringNW
ringS lift0, ringO3 treppeOu, ringW3 treppeWu
ringO3 klasse klasseS klasseM klasseN
ringO2 grubeRO grubeO grubeW grubeRW ringW2, ringO2 fnO0, ringO2 fsO0, ringW2 fnW0, ringW2 fsW0, grubeO grubeS grubeW
ringSW gangW gang gangO ringSO, gangW ringS gangO, ringS gang
gangW gangWW tor2v tor2i, gangO gangOO tor3v tor3i
gang schleuseN schleuse traktN trakt garderobe traktS gartenN
trakt durchW halleW halleWm, trakt durchO halleO halleOm, garderobe garderobeW, garderobe garderobeO
gartenN gartenM gartenS gartenSW gartenSO gartenS
gartenM gartenW, gartenM gartenO, gartenN gartenW, gartenN gartenO
lift1 galS galSO galO2 galO1 galNO galN galNW galW1 galW2 galSW galS
galO2 fnO1, galO2 fsO1, galO2 kmO0, galW2 fnW1, galW2 fsW1, galW2 kmW0, treppeOo treppeOs galS, treppeWo treppeWs galS
galNO no1t no1m no1n, no1m no1o, galNW nw1t nw1m nw1n, nw1m nw1o, galSO so1t so1m so1n, so1m so1o, galSW sw1t sw1m sw1n, sw1m sw1o
no1m kanzleiT sekretariat sekretariatS direktion
lift2 og2S dachtuerO og2SO og2O2 og2O og2NO og2N og2NW og2T og2W, og2S dachtuerW og2SW og2W1 og2W
og2O2 kmO1, og2W kmW1
og2NO no2t no2m no2n, no2m no2o, og2NW nw2t nw2m nw2n, nw2m nw2o, og2SO so2t so2m so2n, so2m so2o, og2SW sw2t sw2m sw2n, sw2m sw2o
og2O raumO, og2W1 raumW, laborI laborN laborNW, musikI musikM musikS
dachtuerW dachSW dachW1 dachW2 dachW3 dachW dachN dachNO dachO dachO3 dachO2 dachO1 dachSO dachtuerO
`;
/** Wege zwischen den Stockwerken: Art und Länge, wie sie der Wegweiser rechnet */
const HINAUF: [string, string, 'lift' | 'treppe', number][] = [
  ['lift0', 'lift1', 'lift', 12], ['lift1', 'lift2', 'lift', 12], ['lift0', 'lift2', 'lift', 14],
  ['treppeOu', 'treppeOo', 'treppe', 12], ['treppeWu', 'treppeWo', 'treppe', 12], ...['O0', 'O1', 'W0', 'W1'].flatMap((n): [string, string, 'treppe', number][] => [[`fn${n}`, `bn${n}`, 'treppe', 5], [`fs${n}`, `bs${n}`, 'treppe', 5], [`bn${n}`, `bm${n}`, 'treppe', 3], [`bs${n}`, `bm${n}`, 'treppe', 1.6], [`bm${n}`, `km${n}`, 'treppe', 5]]),
];
/** Podeste mitten auf der Stiege: Dorthin zeigt der Wegweiser nur, wenn man schon auf der Stiege steht */
const AUF_STIEGE = /^b[nsm][OW][01]$/;
export interface Kante { a: string; b: string; art: '' | 'lift' | 'treppe'; lang: number }
export const KANTEN: Kante[] = [];
for (const kette of (KETTEN.trim() + tuerKetten).split(/\n|,/)) {
  const p = kette.trim().split(' ');
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [NETZ[p[i - 1]], NETZ[p[i]]];
    if (!KANTEN.some((k) => (k.a === p[i - 1] && k.b === p[i]) || (k.b === p[i - 1] && k.a === p[i]))) KANTEN.push({ a: p[i - 1], b: p[i], art: '', lang: Math.hypot(a[0] - b[0], a[2] - b[2]) });
  }
}
for (const [a, b, art, lang] of HINAUF) KANTEN.push({ a, b, art, lang });

const NACHBARN = new Map<string, { zu: string; k: Kante }[]>(Object.keys(NETZ).map((n) => [n, []]));
for (const k of KANTEN) { NACHBARN.get(k.a)!.push({ zu: k.b, k }); NACHBARN.get(k.b)!.push({ zu: k.a, k }); }

/** Kommt man von a geradeaus nach b, ohne anzustoßen oder abzustürzen? */
export type Frei = (a: Ort, b: Ort, zumZiel?: boolean) => boolean;
export interface Wegstueck {
  /** Dorthin zeigt der Wegweiser: das Ziel selbst oder die nächste Ecke davor */
  ort: P3;
  amZiel: boolean;
  /** Ganzer Weg bis zum Ziel in Metern */
  lang: number;
  /** Was an diesem Punkt kommt */
  art: '' | 'lift' | 'treppe';
}

const ort = ([x, y, z]: P3): Ort => ({ x, y, z });
/** Auf einem Balkon der Doppelstiege, mitten zwischen zwei Stockwerken? Von dort führt kein gerader Weg zu einem Ziel, auch wenn man es unten in der Grube sieht. */
const zwischen = (y: number) => { const h = y - BODEN - 4 * Math.floor((y - BODEN) / 4); return y > BODEN && h > 0.9 && h < 3.3; };
const weit = (a: Ort, b: Ort) => Math.hypot(a.x - b.x, a.z - b.z);

export class Wegsuche {
  private ziel = '';
  /** Restweg von jedem Punkt bis zum Ziel, und welche Strecke als nächste kommt */
  private rest = new Map<string, { lang: number; k: Kante | null }>();
  private zuletzt: Wegstueck | null = null;
  /** Steht das Ziel so zwischen Möbeln, dass kein Punkt freie Sicht darauf hat: der Punkt davor */
  private davor: { o: Ort; lang: number } | null = null;
  constructor(private frei: Frei) {}

  /** Alle Punkte vom Ziel aus durchrechnen. Das geschieht nur, wenn sich das Ziel ändert. */
  private rechne(z: P3) {
    this.rest.clear(); this.zuletzt = null;
    const o = ort(z), nah = Object.keys(NETZ).filter((n) => !AUF_STIEGE.test(n) && stockwerk(NETZ[n][1]) === stockwerk(z[1])).map((n) => ({ n, d: weit(ort(NETZ[n]), o) })).sort((a, b) => a.d - b.d);
    let an = nah.slice(0, 12).filter(({ n, d }) => d < 16 && (d < 0.8 || this.frei(ort(NETZ[n]), o, true)));
    this.davor = null;
    if (!an.length) { an = nah.slice(0, 1); if (an[0]) this.davor = { o: ort(NETZ[an[0].n]), lang: an[0].d }; }
    const offen = new Map(an.map(({ n, d }) => [n, { lang: d, k: null as Kante | null }]));
    while (offen.size) {
      let n = '', best = Infinity;
      for (const [k, v] of offen) if (v.lang < best) { best = v.lang; n = k; }
      this.rest.set(n, offen.get(n)!); offen.delete(n);
      for (const { zu, k } of NACHBARN.get(n)!) if (!this.rest.has(zu) && best + k.lang < (offen.get(zu)?.lang ?? Infinity)) offen.set(zu, { lang: best + k.lang, k });
    }
  }

  /** Wohin als Nächstes? Unter allen Punkten, die man geradeaus erreicht, der mit dem kürzesten Gesamtweg. */
  suche(pos: Ort, z: P3): Wegstueck {
    const kenn = z.map((v) => v.toFixed(1)).join();
    if (kenn !== this.ziel) { this.ziel = kenn; this.rechne(z); }
    const stock = stockwerk(pos.y), direkt = weit(pos, ort(z));
    if (stock === stockwerk(z[1]) && !zwischen(pos.y) && (direkt < 1.5 || (direkt < 40 && this.frei(pos, ort(z), true)))) return (this.zuletzt = { ort: z, amZiel: true, lang: direkt, art: '' });
    // Am letzten Punkt vorbei: Von hier zeigt der Pfeil auf das Ziel selbst, sonst spränge er zurück zur Tür
    const v = this.davor;
    if (v && !zwischen(pos.y) && stock === stockwerk(z[1]) && v.lang < 12 && direkt < v.lang + 0.9 && weit(pos, v.o) < v.lang + 1 && (this.zuletzt?.amZiel || this.frei(pos, v.o, true))) return (this.zuletzt = { ort: z, amZiel: true, lang: direkt, art: '' });
    // Auf der Treppe: hinauf oder hinunter, je nachdem, wo der kürzere Weg weitergeht
    for (const [a, b, art] of HINAUF) {
      if (art !== 'treppe') continue;
      const u = NETZ[a], o = NETZ[b], dx = o[0] - u[0], dz = o[2] - u[2], f = ((pos.x - u[0]) * dx + (pos.z - u[2]) * dz) / (dx * dx + dz * dz);
      const an = (n: string) => (this.rest.get(n)?.lang ?? Infinity) + weit(pos, ort(NETZ[n]));
      const aufTreppe = pos.y > u[1] + 0.4 && pos.y < o[1] - 0.2;
      if (f < -0.12 || f > 1.05 || Math.abs((pos.x - u[0]) * dz - (pos.z - u[2]) * dx) > 1.1 * Math.hypot(dx, dz) || pos.y < u[1] - 0.3 || pos.y > o[1] + 0.3) continue;
      const hoch = an(b) < an(a), fuss = f < 0.4 && stock === stockwerk(u[1]) && !aufTreppe, kopf = f > 0.75 && stock === stockwerk(o[1]) && !aufTreppe;
      if (aufTreppe || (fuss && this.rest.get(a)?.k?.art === 'treppe') || (kopf && this.rest.get(b)?.k?.art === 'treppe')) {
        const w = this.rest.get(fuss ? a : b)?.k, n = aufTreppe ? (hoch ? b : a) : w ? (w.a === (fuss ? a : b) ? w.b : w.a) : fuss ? b : a; // am Podest geht es mit dem nächsten Lauf weiter
        return (this.zuletzt = { ort: NETZ[n], amZiel: false, lang: an(n), art: 'treppe' });
      }
    }
    const wahl: { n: string; d: number; w: number }[] = [];
    for (const [n, r] of this.rest) {
      if (AUF_STIEGE.test(n) || stockwerk(NETZ[n][1]) !== stock) continue;
      const d = weit(pos, ort(NETZ[n]));
      // Bei gleich langem Weg der weitere Punkt: So schaltet der Pfeil um, bevor man an der Ecke steht
      if (d < 45) wahl.push({ n, d, w: d * 0.97 + r.lang });
    }
    wahl.sort((a, b) => a.w - b.w);
    // Zwei fast gleich lange Wege: beim bisherigen bleiben, damit der Pfeil nicht hin und her springt
    const alt = this.zuletzt, bisher = alt && !alt.amZiel ? wahl.find((x) => NETZ[x.n] === alt.ort && x.d > 1.2 && x.w < wahl[0].w + 2.5) : undefined;
    if (bisher && this.frei(pos, ort(NETZ[bisher.n]))) return (this.zuletzt = { ort: NETZ[bisher.n], amZiel: false, lang: bisher.d + this.rest.get(bisher.n)!.lang, art: this.rest.get(bisher.n)!.k?.art ?? '' });
    const stueck = ({ n, d }: { n: string; d: number }): Wegstueck => ({ ort: NETZ[n], amZiel: false, lang: d + this.rest.get(n)!.lang, art: this.rest.get(n)!.k?.art ?? '' });
    const hier = wahl.find((x) => x.d < 0.7), kante = hier && this.rest.get(hier.n)!.k;
    // Am letzten Punkt des Netzes, aber das Ziel ist knapp verdeckt (Tischkante, Person): trotzdem darauf zeigen und nicht zurück
    if (hier && !kante && stock === stockwerk(z[1]) && !zwischen(pos.y)) return (this.zuletzt = { ort: z, amZiel: true, lang: direkt, art: '' });
    for (const x of wahl.slice(0, 40)) {
      const s = stueck(x);
      // An der Ecke angekommen: Der nächste Punkt gilt, außer hier geht es hinauf oder hinunter
      if (x.d < 0.7 && !s.art) continue;
      if (!this.frei(pos, ort(NETZ[x.n]))) continue;
      // Nie von einem erreichten Punkt wieder zurück: Dann führt die Strecke des Netzes weiter, auch wenn eine Möbelkante knapp im Blick steht
      if (hier && kante && !kante.art && this.rest.get(x.n)!.lang > this.rest.get(hier.n)!.lang + 0.3) { const n = kante.a === hier.n ? kante.b : kante.a; return (this.zuletzt = { ort: NETZ[n], amZiel: false, lang: weit(pos, ort(NETZ[n])) + this.rest.get(n)!.lang, art: this.rest.get(n)!.k?.art ?? '' }); }
      return (this.zuletzt = s);
    }
    // Zwischen Möbeln oder auf der Treppe: beim letzten Punkt bleiben, sonst der nächste
    if (this.zuletzt && !this.zuletzt.amZiel) return { ...this.zuletzt, lang: Math.max(direkt, this.zuletzt.lang) };
    const x = wahl.sort((a, b) => a.d - b.d)[0];
    return x ? stueck(x) : { ort: z, amZiel: true, lang: direkt, art: '' };
  }
}
