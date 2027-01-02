// Schultakt: Unterricht und Pause wechseln einander ab. Eine kleine Gruppe von Statist:innen sitzt in der Stunde in den Klassen
// und ist in der Pause im Atrium, beim Buffet, im Speisesaal und auf dem Hartplatz. Es sind immer dieselben Figuren: Sie wechseln
// den Platz nur, wenn gerade niemand hinschaut, oder gehen sichtbar aus der Klassentür. Dazu sagt der Takt dem Ton, wo gesprochen wird.

import * as THREE from 'three';
import { raumBei } from '.';
import { stunde, jahreszeit } from '../kern/stand';
import { laut, setzeBetrieb, setzeStimmen, fremderSchritt, type Stimme } from '../kern/ton';
import { baueStoffBall } from '../spiel/ballhaut';
import { CHARAKTERE, FUNDE, PLAETZE, PUNKTE } from '../spiel/orte';
import { pseudoZufall } from './bauer';
import { baueFigur, bewege, FRISUREN, HAAR, HAUT, haltung, HOSE, JACKE, lache, nicke, rede, schritte, SITZ, sitze, winke, zeige, type Figur, type Wurf, spiele } from './figur2';
import { BODEN, GALERIE, GRUBE, HARTPLATZ, imHaus, MATTEN, OG2, TURN_X } from './masse';
import { HOEHE, RAUMPLAN } from './raumplan';
import { SITZ_VOR, sitzplatz, STELLEN } from './stellen';

export type Phase = 'stunde' | 'pause' | 'aus';
/** Dauer in Sekunden. Die erste Stunde ist kürzer, damit man die Pause bald erlebt. */
const DAUER = { stunde: 240, pause: 90, ersteStunde: 140 };
/** So viele Figuren sind je Grafikstufe unterwegs: Schüler:innen, Lehrkräfte */
const MENGE: [number, number][] = [[6, 1], [11, 2], [13, 2]];

type Tun = 'lernt' | 'lehrt' | 'plaudert' | 'steht' | 'ball' | 'laeuft' | 'uebt';
interface Gruppe { plaetze: Platz[]; redner: number; uhr: number; x: number; y: number; z: number; /** wie laut hier geredet wird */ laut: number }
export interface Platz {
  szene: string; wann: 'stunde' | 'pause' | 'immer'; tun: Tun;
  /** y = Boden, n = Blickrichtung, sitz = Höhe der Sitzfläche über y (0 = steht), beine = Höhe der Sitzfläche über dem Boden für die Füße */
  x: number; y: number; z: number; n: number; sitz: number; beine: number;
  erw: boolean; rang: number; gruppe: Gruppe; vorne: THREE.Vector3 | null;
  /** Weg aus der Klassentür hierher: der erste Punkt liegt im Raum dahinter */
  weg: [number, number][] | null;
  /** Laufrunde: Rechteck mit runden Ecken [x0, z0, x1, z1, Radius] und Startpunkt als Anteil der Runde */
  runde?: [number, number, number, number, number]; ab?: number;
  wer: Statist | null; wert: number;
}
interface Statist { f: Figur; erw: boolean; nr: number; platz: Platz | null; blick: THREE.Vector3; uhr: number; frisch: number; gang: { i: number; heim: boolean } | null; phase: number; v?: number; /** Laufrunde: Weg in Metern, Abstand zur Spur nach innen, Zeit seit dem Start; beim Üben die Zeit im Programm */ lauf: number; seit: number; dauer: number }
interface Stand { vor: number; seit: number; vv: number; vs: number }
interface Ballspiel {
  a: Platz; b: Platz; netz: THREE.Mesh; wurf: [Wurf, Wurf]; stand: [Stand, Stand]; t: number; hat: 0 | 1; geprallt: boolean; ort: THREE.Vector3; start: THREE.Vector3; fang: THREE.Vector3; schlag: number;
  /** Was mit dem Ball geschieht, bis er wieder weg ist: wie oft geprellt, wie lange gehalten, über den Boden oder direkt, wohin der andere muss */
  plan: { prell: number; warten: number; boden: boolean; seit: number; gang: number };
}

const S = Math.PI, W = S / 2, O = -S / 2, KOPF = 1.45, PRELL = 0.6;
/** Wen man nicht anspricht: Unterricht und Sport */
const STILL = new Set<Tun>(['lernt', 'ball', 'laeuft', 'uebt']);
/** Was die Übenden der Reihe nach machen, mit Sekunden; dazwischen stehen sie und verschnaufen */
const PROGRAMM: [string, number][] = [['hampelmann', 9], ['', 3.4], ['kniebeugen', 9.4], ['', 4], ['liegestuetz', 8.4], ['', 4.5], ['situps', 9.6], ['', 4], ['dehnen', 5.7], ['', 2.5]], PROGRAMMZEIT = PROGRAMM.reduce((a, p) => a + p[1], 0);
/** Punkt und Richtung auf einer Runde (Rechteck mit runden Ecken) nach m Metern */
function rundenPunkt([x0, z0, x1, z1, r]: [number, number, number, number, number], m: number): [number, number, number, number] {
  const a = x1 - x0 - 2 * r, b = z1 - z0 - 2 * r, q = (Math.PI / 2) * r, L = 2 * (a + b) + 4 * q; let t = ((m % L) + L) % L;
  for (const [lang, x, z, ux, uz] of [[a, x0 + r, z0, 1, 0], [b, x1, z0 + r, 0, 1], [a, x1 - r, z1, -1, 0], [b, x0, z1 - r, 0, -1]] as number[][]) {
    if (t < lang) return [x + ux * t, z + uz * t, ux, uz]; t -= lang;
    if (t < q) { const w = t / r, c = Math.cos(w), s = Math.sin(w), nx = -uz, nz = ux; return [x + ux * lang + ux * s * r + nx * (1 - c) * r, z + uz * lang + uz * s * r + nz * (1 - c) * r, ux * c + nx * s, uz * c + nz * s]; } t -= q;
  }
  return [x0 + r, z0, 1, 0];
}
const rundenlaenge = ([x0, z0, x1, z1, r]: [number, number, number, number, number]) => 2 * (x1 - x0 + z1 - z0 - 4 * r) + 2 * Math.PI * r;
const OFFEN = new Set(['atrium', 'halle', 'galerie', 'gang', 'stock2', 'verteiler', 'verteilerw', 'speise', 'dachhof']);

export class Takt {
  phase: Phase = 'stunde';
  /** Alle Plätze, auch für die Prüfung der Sesselhöhen (tools/sitz-pruefung.cjs) */
  readonly plaetze: Platz[] = [];
  readonly statisten: Statist[] = [];
  /** Es läutet: Hier hängen Gong und Hinweis */
  beiWechsel: (p: Phase) => void = () => {};
  private fest = false; private rest = DAUER.ersteStunde; private ruhig = 0; private zaehl = 0; private bild = 0; private tonUhr = 0; private wegUhr = 0;
  private baelle: Ballspiel[] = []; private gruppen: Gruppe[] = [];
  private letzter = new THREE.Vector3(1e6, 0, 0); private kegel = new THREE.Frustum(); private pm = new THREE.Matrix4(); private kugel = new THREE.Sphere(new THREE.Vector3(), 1.6);
  private v = new THREE.Vector3(); private gewollt: Platz[] = []; private kamera!: THREE.Camera; private zeigt!: (p: THREE.Vector3) => boolean; private blind = true;
  private stimmen: Stimme[] = Array.from({ length: 5 }, () => ({ id: -1, pan: 0, laut: 0, dumpf: false, tief: false })); private tritte = new Map<Figur, number>();
  private gemurmelPan = 0;

  constructor(private eltern: THREE.Group, private andere: { id: string; f: Figur; eilig: boolean }[]) { this.richteEin(); }
  *baue(): Generator<void, void> {
    const r = pseudoZufall(417), wahl = <T>(a: T[]) => a[Math.floor(r() * a.length)], winter = jahreszeit() === 'winter', [kinder, erwachsene] = MENGE[MENGE.length - 1];
    for (let i = 0; i < kinder + erwachsene; i++) {
      const erw = i >= kinder, k = i - kinder;
      const f = erw ? baueFigur({ haut: HAUT[k], haar: [0x46291a, 0x85898f][k], frisur: ['bob', 'kurz'][k], jacke: [0x5f6f63, 0x4f5f78][k], hose: HOSE[k * 3], alter: [38, 50][k], groesse: 1 }, 0.36)
        : baueFigur({ haut: wahl(HAUT), haar: wahl(HAAR.slice(0, 5)), frisur: FRISUREN[i % 7], jacke: JACKE[i % JACKE.length], hose: wahl(HOSE), groesse: 0.88 + r() * 0.12, hut: winter && r() < 0.6 ? 'haube' : 'keiner' }, 0.36);
      f.gruppe.visible = false; f.gruppe.position.y = -50; this.eltern.add(f.gruppe);
      this.statisten.push({ f, erw, nr: i, platz: null, blick: new THREE.Vector3(), uhr: r() * 4, frisch: 0, gang: null, phase: r() * 6, lauf: 0, seit: 0, dauer: 0 }); yield;
    }
  }

  /**
   * Eintrag für die Liste der Ansprechbaren in leben.ts. Im Unterricht stört man niemanden: Dann steht dort ein stummer Platzhalter
   * am selben Ort, der Sessel gilt also weiter als besetzt, aber es gibt nichts zum Ansprechen.
   */
  ansprechbar(s: Statist): { id: string; f: Figur; halt: () => void; eilig: boolean } {
    const stumm = { gruppe: { position: s.f.gruppe.position, visible: false } } as unknown as Figur;
    return { id: `statist${s.nr}`, get f() { return s.erw || s.gang || (s.platz && STILL.has(s.platz.tun)) ? stumm : s.f; }, halt: () => {}, eilig: false };
  }

  // ---------- Plätze ----------
  private gruppe(p: Partial<Platz>[], gemeinsam: Partial<Platz>, lautstaerke = 1): Gruppe {
    const g: Gruppe = { plaetze: [], redner: 0, uhr: 0, x: 0, y: 0, z: 0, laut: lautstaerke };
    for (const q of p) {
      const o: Platz = { szene: '', wann: 'pause', tun: 'plaudert', x: 0, y: BODEN, z: 0, n: 0, sitz: 0, beine: 0.47, erw: false, rang: this.zaehl++, vorne: null, weg: null, wer: null, wert: 0, ...gemeinsam, ...q, gruppe: g };
      g.plaetze.push(o); this.plaetze.push(o); g.x += o.x / p.length; g.z += o.z / p.length; g.y = o.y;
    }
    if (p.length) this.gruppen.push(g); return g;
  }
  /** Stehen im Kreis und schauen zur Mitte */
  private kreis(x: number, z: number, n: number, gemeinsam: Partial<Platz>, r = 0.58, dreh = 0.4) {
    this.gruppe(Array.from({ length: n }, (_, i) => { const w = dreh + (i / n) * 2 * S; return { x: x + Math.sin(w) * r, z: z + Math.cos(w) * r, n: w }; }), gemeinsam);
  }
  /** Freie Sessel in einem Rechteck, gemischt, mit Abstand zu Stationen, Fundstücken und Personen */
  private sessel(x0: number, x1: number, y: number, z0: number, z1: number, n: number, saat: number): Partial<Platz>[] {
    const fest = [...Object.values(PLAETZE), ...CHARAKTERE.map((c) => c.ort), ...FUNDE.map((f) => f.ort), PUNKTE.klavier], r = pseudoZufall(saat);
    return STELLEN.filter((s) => s.art === 'sitz' && s.x > x0 && s.x < x1 && s.z > z0 && s.z < z1 && Math.abs(s.y - y) < 0.3 && !fest.some((p) => Math.abs(p[1] - y) < 1 && Math.hypot(p[0] - s.x, p[2] - s.z) < 0.95)
      && !this.andere.some((q) => { const o = q.f.gruppe.position; return Math.abs(o.y - y) < 1 && Math.hypot(o.x - s.x, o.z - s.z) < 0.5; })) // dort sitzt schon jemand
      .map((s) => ({ s, r: r() })).sort((a, b) => a.r - b.r).slice(0, n).map(({ s }) => { const p = sitzplatz(s); return { x: p.x, y: s.y, z: p.z, n: s.n, sitz: p.g, beine: p.g }; });
  }
  private klasse(szene: string, flaeche: [number, number, number, number, number], n: number, vorne: [number, number], saat: number, lehrkraft?: [number, number, number]) {
    const v = new THREE.Vector3(vorne[0], flaeche[2] + 1.5, vorne[1]);
    this.zaehl = 0; this.gruppe(this.sessel(...flaeche, n, saat), { szene, wann: 'stunde', tun: 'lernt', vorne: v }, lehrkraft ? 0 : 0.3);
    if (lehrkraft) { this.zaehl = 0; this.gruppe([{ x: lehrkraft[0], z: lehrkraft[1], n: lehrkraft[2] }], { szene, y: flaeche[2], wann: 'stunde', tun: 'lehrt', erw: true }); }
  }
  /** Sessel, die an einem Tisch stehen, plaudern miteinander */
  private tische(szene: string, wann: 'stunde' | 'pause', p: Partial<Platz>[], lautstaerke = 1) {
    const rest = [...p]; this.zaehl = 0;
    while (rest.length) { const a = rest.shift()!, dabei = [a]; for (let i = rest.length - 1; i >= 0; i--) if (Math.hypot(rest[i].x! - a.x!, rest[i].z! - a.z!) < 1.75) dabei.push(...rest.splice(i, 1)); this.gruppe(dabei, { szene, wann }, lautstaerke); }
  }
  private richteEin() {
    // Unterricht
    this.klasse('1a', [-21.8, -14.6, BODEN, -10, -2.7], 10, [-18.2, -11.6], 5, [-17.7, -10.8, S]);
    this.klasse('1b', [-31, -24, BODEN, 0.4, 7], 10, [-33.4, 3.65], 8, [-32.2, 4.5, O]);
    this.klasse('2b', [14, 21, OG2, 10.5, 19.6], 10, [17.7, 22.3], 3, [16.8, 20.8, 0]);
    this.klasse('6a', [-21, -14, OG2, 24.5, 33.6], 10, [-17.6, 36.3], 6, [-16.9, 34.5, 0]);
    // Räume aus dem Raumplan: in den gewöhnlichen Klassen sitzen in der Stunde einige, wer lehrt, steht neben der Tafel
    RAUMPLAN.forEach((r, i) => {
      if (r.art !== 'klasse' || i % 3 === 1) return; const [x0, z0, x1, z1] = r.box, mx = (x0 + x1) / 2, sued = (z0 + z1) / 2 > 22, y = HOEHE[r.stock], s = Math.sign(mx);
      const [vx, vz] = r.form === 'arm' ? [s * 18.2, sued ? 56.3 : -11.7] : r.form === 'quer' ? [s * 33.5, sued ? 40.25 : 3.65] : [s * 17.5, r.tuer!.z - z0 < 4.4 ? z1 : z0], zx = Math.sign(mx - vx), zz = Math.sign((z0 + z1) / 2 - vz), q = r.form === 'quer';
      this.klasse(r.id, [x0, x1, y, z0, z1], 8, [vx, vz], i + 20, [vx + (q ? zx * 0.9 : 0.9), vz + (q ? 0.9 : zz * 0.9), q ? Math.atan2(-zx, 0) : Math.atan2(0, -zz)]);
    });
    this.klasse('klasse', [14, 21, BODEN, 24.5, 32.6], 8, [17.16, 34.6], 4);
    this.tische('musik', 'stunde', this.sessel(-2.4, 1.4, OG2, 40.5, 43, 6, 2), 0.4);
    const hocker = (x: number, z: number): Partial<Platz> => ({ x, y: OG2, z: z - SITZ_VOR, n: 0, sitz: 0.6, beine: 0.6 });
    this.tische('labor', 'stunde', [hocker(-18.85, 13.82), hocker(-17.9, 13.82), hocker(-16.95, 15.67), hocker(-16, 15.67), hocker(-19.8, 17.52)], 0.45);
    this.tische('atrium', 'stunde', this.sessel(11, 13.2, BODEN, 19, 20.2, 2, 9), 0.6);
    // Pause: aus den Türen ins Atrium
    const tuer = (x: number, z: number, ...w: [number, number][]) => { const s = Math.sign(x); return [[s * 14.95, z - 1.6], [s * 14.75, z], [s * 13.2, z], ...w] as [number, number][]; }; // beginnt neben der Tür
    this.zaehl = 0;
    this.kreis(12.5, 33.2, 3, { szene: 'atrium', weg: tuer(14, 30, [12.7, 31.7]) }); this.kreis(-12.9, 33, 3, { szene: 'atrium' }); this.kreis(-12.95, 13.2, 2, { szene: 'atrium' }, 0.45);
    const stufe = (x: number, z: number, n: number): Partial<Platz> => ({ x, z, n, y: GRUBE, sitz: 0.71, beine: 0.35 });
    this.zaehl = 1; this.gruppe([stufe(2.3, 13.08, Math.PI), stufe(3.02, 13.07, Math.PI - 0.25)], { szene: 'atrium' }); this.gruppe([stufe(0.1, 13.08, Math.PI), stufe(0.84, 13.08, Math.PI - 0.2)], { szene: 'atrium' });
    this.zaehl = 2; this.tische('atrium', 'pause', this.sessel(11, 13.4, BODEN, 12, 27.6, 6, 12));
    this.zaehl = 0; this.gruppe([{ x: 10.35, z: 17.9, n: W }], { szene: 'atrium', tun: 'steht', erw: true });
    this.zaehl = 0; this.gruppe([{ x: 9.55, z: 7.2, n: 0 }, { x: 8.75, z: 7.22, n: O + 0.2 }, { x: 7.95, z: 7.18, n: O }], { szene: 'buffet' });
    this.tische('speise', 'pause', this.sessel(15.5, 21.5, BODEN, -11, -2.8, 9, 21));
    this.tische('verteiler', 'pause', this.sessel(16.5, 19.7, BODEN, 1.9, 5.1, 2, 4));
    this.kreis(-16.2, 6.4, 2, { szene: 'verteilerw' }, 0.42);
    this.kreis(12.2, 41.4, 2, { szene: 'gang' }, 0.42, W); this.kreis(-12.8, 41.6, 2, { szene: 'gang' }, 0.42, W);
    this.kreis(17.2, 5.2, 3, { szene: 'galerie', y: GALERIE }, 0.5); this.kreis(-17.4, 39, 2, { szene: 'galerie', y: GALERIE }, 0.42); this.kreis(-17.2, 4.9, 3, { szene: 'stock2', y: OG2 }, 0.5); this.kreis(17.4, 39, 2, { szene: 'stock2', y: OG2 }, 0.42);
    this.kreis(9.75, 21.6, 2, { szene: 'galerie', y: GALERIE }, 0.42, 0.2); this.kreis(-9.75, 29, 2, { szene: 'stock2', y: OG2 }, 0.42, 0.2);
    for (const [s, f, saat] of [['1a', [-21.8, -14.6, BODEN, -10, -2.7], 5], ['1b', [-31, -24, BODEN, 0.4, 7], 8], ['2b', [14, 21, OG2, 10.5, 19.6], 3], ['6a', [-21, -14, OG2, 24.5, 33.6], 6]] as [string, [number, number, number, number, number], number][]) { this.zaehl = 0; this.gruppe(this.sessel(...f, 2, saat), { szene: s }); }
    // Ballspiele: im Turnsaal immer, auf dem Hartplatz in der Pause
    this.ballpaar({ szene: 'turnsaal', wann: 'immer', y: BODEN }, [-TURN_X + 2.6, 63.2], [-TURN_X + 5.6, 65.2]);
    this.zaehl = 2; this.gruppe([{ ...this.sessel(-26, -25, BODEN, 66, 70, 1, 1)[0] }], { szene: 'turnsaal', wann: 'immer', tun: 'steht' }, 0);
    // Drei turnen auf den Matten, zwei laufen Runden
    this.zaehl = 0; this.gruppe(MATTEN.map(([x, z, n]) => ({ x, z, n })), { szene: 'turnsaal', wann: 'immer', tun: 'uebt', y: BODEN + 0.03 }, 0);
    this.zaehl = 0; this.runde([-TURN_X - 6.4, 60.4, -TURN_X + 6.6, 81.8, 2.2], 2, { szene: 'turnsaal', wann: 'immer', y: BODEN });
    this.runde([HARTPLATZ.x - HARTPLATZ.b / 2 + 1.6, HARTPLATZ.z - HARTPLATZ.l / 2 + 1.6, HARTPLATZ.x + HARTPLATZ.b / 2 - 1.6, HARTPLATZ.z + HARTPLATZ.l / 2 - 1.6, 5], 2, { szene: 'hartplatz', wann: 'pause', y: 0 });
    this.ballpaar({ szene: 'hartplatz', wann: 'pause', y: 0 }, [-72, 35.4], [-75.6, 37]);
    this.zaehl = 1; this.kreis(-70.4, 42.6, 3, { szene: 'hartplatz', y: 0 });
  }
  private runde(runde: [number, number, number, number, number], n: number, gemeinsam: Partial<Platz>) {
    this.gruppe(Array.from({ length: n }, (_, i) => { const ab = 0.62 + i * 0.43, [x, z, ux, uz] = rundenPunkt(runde, ab * rundenlaenge(runde)); return { x, z, n: Math.atan2(-ux, -uz), runde, ab }; }), { ...gemeinsam, tun: 'laeuft' }, 0);
  }
  private ballpaar(gemeinsam: Partial<Platz>, a: [number, number], b: [number, number]) {
    const n = Math.atan2(b[0] - a[0], b[1] - a[1]); this.zaehl = 0;
    const g = this.gruppe([{ x: a[0], z: a[1], n: n + S }, { x: b[0], z: b[1], n }], { ...gemeinsam, tun: 'ball' }, 0.35);
    const netz = baueStoffBall(0.12); netz.name = 'passball'; netz.visible = false; this.eltern.add(netz);
    const w = (): Wurf => ({ ball: new THREE.Vector3(), hoch: 0, frei: 0, knie: 0 }), k = (): Stand => ({ vor: 0, seit: 0, vv: 0, vs: 0 }), v = () => new THREE.Vector3(a[0], gemeinsam.y! + 1.1, a[1]);
    this.baelle.push({ a: g.plaetze[0], b: g.plaetze[1], netz, wurf: [w(), w()], stand: [k(), k()], t: 0, hat: 0, geprallt: false, ort: netz.position, start: v(), fang: v(), schlag: 0, plan: { prell: 2, warten: 0.4, boden: true, seit: 0, gang: 0 } });
  }

  // ---------- Takt ----------
  /** Für Tests und die Fehlersuche: sofort in diese Phase, sie bleibt dann stehen */
  stelle(p: Phase) { this.wechsle(p, false); this.fest = true; this.letzter.set(1e6, 0, 0); }
  private wechsle(p: Phase, laeuten = true) { this.phase = p; this.rest = p === 'pause' ? DAUER.pause : DAUER.stunde; if (laeuten) this.beiWechsel(p); }

  /**
   * frei = die Spieler:in geht gerade frei herum: Nur dann läutet es, eine Aufgabe oder ein Gespräch wird nie unterbrochen.
   * verdeckt = Überblendung: Niemand sieht, wer jetzt den Platz wechselt.
   */
  update(dt: number, zeit: number, pos: THREE.Vector3, kamera: THREE.Camera, stufe: number, frei: boolean, verdeckt: boolean, zeigt: (p: THREE.Vector3) => boolean) {
    this.kamera = kamera; this.zeigt = zeigt; this.bild++;
    const h = stunde(), schule = h >= 7 && h < 17.5;
    if (this.fest) { /* bleibt */ } else if (!schule) { if (this.phase !== 'aus') this.wechsle('aus', false); }
    else if (this.phase === 'aus') this.wechsle('stunde', false);
    this.wegUhr -= dt; this.ruhig = frei ? this.ruhig + dt : 0;
    if (!this.fest && this.phase !== 'aus' && (this.rest -= dt) <= 0 && this.ruhig > 2.5) this.wechsle(this.phase === 'stunde' ? 'pause' : 'stunde');
    const sprung = pos.distanceToSquared(this.letzter) > 16; this.letzter.copy(pos); this.blind = verdeckt || sprung;
    if (sprung || this.bild % 16 === 0) { this.pm.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse); this.kegel.setFromProjectionMatrix(this.pm); this.verteile(pos, stufe); }
    for (const g of this.gruppen) this.redenLassen(g, dt);
    for (const b of this.baelle) this.spieleBall(b, dt, pos); // zuerst der Ball, dann greifen die Hände danach
    for (const s of this.statisten) this.bewege(s, dt, zeit, pos);
    if ((this.tonUhr -= dt) <= 0) { this.tonUhr = 0.2; this.hoere(pos, frei); }
    this.tritt(pos);
  }
  /** Schaut die Kamera gerade hierher? Im Zweifel ja. */
  sieht(x: number, y: number, z: number) {
    if (this.blind || !this.kamera) return false;
    this.v.set(x, y + 0.1, z); if (!this.zeigt(this.v) || this.v.distanceToSquared(this.kamera.position) > 48 * 48) return false;
    this.kugel.center.set(x, y + 0.9, z); if (!this.kegel.intersectsSphere(this.kugel)) return false;
    // Zwischen Atrium und Klassen (Wände bei x = ±14) sieht man nur durch die Türen bei z = 16 und z = 30
    const k = this.kamera.position, s = Math.sign(x); if (Math.abs(k.y - y - 1.6) > 1.6 || z < 10 || z > 37 || k.z < 10 || k.z > 37 || (Math.abs(x) > 14) === (k.x * s > 14)) return true;
    const q = k.z + ((z - k.z) * (s * 14 - k.x)) / (x - k.x); return Math.abs(q - 16) < 1.25 || Math.abs(q - 30) < 1.25;
  }

  /** Verteilt die Figuren auf die Plätze rund um die Spieler:in. Wer im Bild ist, bleibt, wo er ist. */
  private verteile(pos: THREE.Vector3, stufe: number) {
    const L = this.gewollt, [kinder, erw] = MENGE[stufe] ?? MENGE[1]; L.length = 0;
    if (this.phase !== 'aus') for (const p of this.plaetze) {
      if (p.wann !== 'immer' && p.wann !== this.phase) continue;
      const d = Math.hypot(p.x - pos.x, p.z - pos.z), dy = Math.abs(p.y - pos.y), weit = p.szene === 'hartplatz' ? 65 : 34;
      if (d > weit || dy > 5.5) continue;
      p.wert = d + (dy > 2.2 ? 10 : 0) + p.rang * 1.3 - (p.wer ? 5 : 0); L.push(p);
    }
    L.sort((a, b) => a.wert - b.wert);
    let k = 0, e = 0; for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.erw ? e < erw : k < kinder) { if (p.erw) e++; else k++; } else p.wert = -1; }
    for (const s of this.statisten) {
      const p = s.platz; if (!p) continue;
      if (L.includes(p) && p.wert !== -1 && !s.gang?.heim) continue;
      const o = s.f.gruppe.position; if (!this.sieht(o.x, p.y, o.z)) { this.raeume(s); continue; }
      if (p.weg && !s.gang && p.wann !== this.phase) { s.gang = { i: p.weg.length - 1, heim: true }; s.f.tat = undefined; }
    }
    for (const p of L) {
      if (p.wer || p.wert === -1) continue;
      if (Math.hypot(p.x - pos.x, p.z - pos.z) < 1.4 && Math.abs(p.y - pos.y) < 2) continue; // da steht oder sitzt schon die Spieler:in
      let s: Statist | null = null, best = 99; const n = this.statisten.length, heim = Math.floor(Math.abs(p.x * 3 + p.z * 5));
      for (const q of this.statisten) if (!q.platz && q.erw === p.erw) { const a = (q.nr + heim) % n; if (a < best) { best = a; s = q; } }
      if (!s) continue;
      if (!this.sieht(p.x, p.y, p.z)) this.setze(s, p);
      else if (p.weg && this.wegUhr <= 0 && this.verdeckterStart(p)) { this.wegUhr = 1.5; this.setze(s, p); s.gang = { i: 1, heim: false }; s.f.gruppe.position.set(p.weg[0][0], p.y, p.weg[0][1]); } // einzeln, nicht im Pulk
    }
  }
  /** Neben der Tür, links oder rechts, je nachdem, was man von draußen nicht sieht */
  private verdeckterStart(p: Platz) {
    const w = p.weg!, z = w[1][1], o = this.letzter; if (Math.hypot(w[1][0] - o.x, z - o.z) < 4.5) return false; // steht die Spieler:in in der Tür, kommt niemand heraus
    for (const d of [-1.45, 1.45]) if (!this.sieht(w[0][0], p.y, z + d)) { w[0][1] = z + d; return true; }
    return false;
  }
  private setze(s: Statist, p: Platz) {
    s.platz = p; p.wer = s; s.gang = null; s.v = 0; s.frisch = 45; s.f.blick = undefined; rede(s.f, false); if (p.tun === 'lehrt') p.gruppe.uhr = 0.6;
    s.f.gruppe.position.set(p.x, p.sitz ? p.y + p.sitz - SITZ : p.y, p.z); s.f.gruppe.rotation.y = p.n;
    s.lauf = p.runde ? p.ab! * rundenlaenge(p.runde) : 0; s.seit = 0; s.dauer = p.tun === 'uebt' ? p.gruppe.plaetze.indexOf(p) * 0.4 : s.nr * 7; s.f.tat = undefined; s.f.lernt = false;
    haltung(s.f, p.sitz || STILL.has(p.tun) || p.tun === 'lehrt' ? 'stehen' : (['arme', 'stehen', 'handy', 'flasche', 'stehen'] as const)[(p.rang * 2 + s.nr) % 5]);
  }
  private raeume(s: Statist) {
    if (s.platz) s.platz.wer = null; s.platz = null; s.gang = null; s.f.wurf = undefined; s.f.tat = undefined; rede(s.f, false);
    s.f.gruppe.visible = false; s.f.gruppe.position.y = -50; // weit weg, damit der Sessel wieder frei ist
  }

  // ---------- Was sie tun ----------
  private da(p: Platz) { return !!p.wer && !p.wer.gang; }
  private redenLassen(g: Gruppe, dt: number) {
    const erste = g.plaetze[0]; if ((erste.tun !== 'plaudert' && erste.tun !== 'lehrt') || (g.uhr -= dt) > 0) return;
    if (erste.tun === 'lehrt') { // erklärt ein paar Sätze lang, dann kurz Stille. Läuft auch, wenn man es nur durch die Wand hört
      const f = erste.wer?.f; if (!f) return; rede(f, !f.redet); g.uhr = f.redet ? 5 + Math.random() * 6 : 1.5 + Math.random() * 3; if (f.redet && Math.random() < 0.5) zeige(f); return;
    }
    g.uhr = 1.8 + Math.random() * 3; let n = 0; for (const p of g.plaetze) if (this.da(p)) n++;
    if (g.plaetze[g.redner]?.wer) rede(g.plaetze[g.redner].wer!.f, false);
    if (n < 2) { g.redner = -1; return; }
    do g.redner = (g.redner + 1 + Math.floor(Math.random() * g.plaetze.length)) % g.plaetze.length; while (!this.da(g.plaetze[g.redner]));
    const s = g.plaetze[g.redner].wer!;
    if (Math.random() < 0.24) { g.uhr = 2.2 + Math.random(); for (const p of g.plaetze) if (this.da(p) && Math.random() < 0.85) lache(p.wer!.f, 1.2 + Math.random() * 1.3); return; } // ein Witz: Die Runde lacht
    if (s.f.blick !== null) rede(s.f, true);
    this.hoerenZu(g, s);
  }
  /** Wer zuhört, nickt ab und zu, zuckt mit den Schultern oder überlegt; wer gerade noch überlegt hat, lässt die Hand wieder sinken */
  private hoerenZu(g: Gruppe, wer: Statist) {
    for (const p of g.plaetze) {
      if (!this.da(p)) continue; const f = p.wer!.f, z = Math.random(); if (f.tat && (f.tat.name === 'denken' || f.tat.name === 'huefte')) f.tat = undefined;
      if (p.wer === wer) { if (!p.sitz && z < 0.12 && !f.tat && f.ruhe !== 'flasche' && f.ruhe !== 'handy') spiele(f, 'achsel', { rasch: 6 }); continue; }
      if (z < 0.5) nicke(f, 0.5 + Math.random() * 1.6); else if (!p.sitz && !f.tat && f.gruppe.visible && f.ruhe !== 'lehnen' && f.ruhe !== 'flasche' && f.ruhe !== 'handy') { if (z < 0.57) spiele(f, 'denken', { rasch: 5 }); else if (z < 0.64) spiele(f, 'huefte', { rasch: 5 }); else if (z < 0.68) spiele(f, 'achsel', { rasch: 6 }); }
    }
  }
  private kopf(p: Platz, aus: THREE.Vector3) { return aus.set(p.x, p.y + (p.sitz ? p.sitz + 0.72 : KOPF), p.z); }
  /** Wohin geschaut wird. Spricht die Spieler:in jemanden an, setzt Kleinigkeiten den Blick; das bleibt dann so lange stehen. */
  private schaue(s: Statist, p: Platz, dt: number, nah: boolean) {
    const f = s.f; if (f.blick && f.blick !== s.blick) return;
    if (p.tun === 'ball') { const b = this.baelle.find((q) => q.a === p || q.b === p)!; f.blick = s.blick; s.blick.copy(b.ort); return; }
    if ((s.uhr -= dt) > 0) return;
    s.uhr = 1.6 + Math.random() * 3.6; const z = Math.random();
    if (nah && z < 0.15) { f.blick = undefined; return; } // kurz zur Spieler:in
    f.blick = s.blick;
    if (p.tun === 'lernt') {
      if (z < 0.55) s.blick.copy(p.vorne!); // nach vorn
      else s.blick.set(p.x - Math.sin(p.n) * 0.55, p.y + 0.75, p.z - Math.cos(p.n) * 0.55); // ins Heft
      if (z > 0.985) winke(f, 1.3);
    } else if (p.tun === 'lehrt') {
      const w = p.n + (Math.random() - 0.5) * 1.5; s.blick.set(p.x - Math.sin(w) * 4, p.y + 1.15, p.z - Math.cos(w) * 4);
    } else {
      const g = p.gruppe, r = g.plaetze[g.redner];
      if (r && r !== p && r.wer) this.kopf(r, s.blick); else { const q = g.plaetze[(g.plaetze.indexOf(p) + 1) % g.plaetze.length]; if (q !== p && q.wer) this.kopf(q, s.blick); else s.blick.set(p.x - Math.sin(p.n + (z - 0.5)) * 4, p.y + (p.sitz ? 1 : 1.3), p.z - Math.cos(p.n + (z - 0.5)) * 4); }
    }
  }
  private bewege(s: Statist, dt: number, zeit: number, pos: THREE.Vector3) {
    const p = s.platz, f = s.f; if (!p) return;
    const o = f.gruppe.position; this.v.set(o.x, p.y + 0.1, o.z);
    const d2 = this.v.distanceToSquared(this.kamera.position), nah = d2 < 5 * 5;
    f.gruppe.visible = d2 < (p.szene === 'hartplatz' ? 70 * 70 : 42 * 42) && this.zeigt(this.v);
    if (s.gang) { this.gehe(s, p, s.gang, dt, zeit, pos); return; }
    if (p.tun === 'laeuft') { this.laufe(s, p, dt, zeit, pos); return; }
    if (s.frisch > 0) s.frisch--; else if (!f.gruppe.visible) return;
    // Wer sitzt oder steht, braucht aus der Ferne nicht jedes Bild eine neue Haltung
    else if ((this.bild + s.nr) % (d2 > 9 * 9 ? 3 : 2) && p.tun !== 'ball' && p.tun !== 'uebt') return;
    if (p.tun === 'uebt') { this.uebe(s, p, dt, zeit); return; }
    this.schaue(s, p, dt * (p.tun === 'ball' ? 1 : 2), nah);
    if (!p.sitz && p.tun !== 'ball') { const w = Math.atan2(Math.sin(p.n - f.gruppe.rotation.y), Math.cos(p.n - f.gruppe.rotation.y)); if (f.blick === s.blick || f.blick === undefined) f.gruppe.rotation.y += w * 0.06; }
    f.lernt = p.tun === 'lernt';
    if (p.sitz) sitze(f, zeit, p.beine); else bewege(f, 0, 0, zeit);
  }
  /** Runden laufen: meist im Trab, dazwischen ein Stück gehen. Steht jemand in der Spur, geht es innen vorbei, zur Not bleibt man stehen. */
  private laufe(s: Statist, p: Platz, dt: number, zeit: number, pos: THREE.Vector3) {
    const o = s.f.gruppe.position, [, , ux, uz] = rundenPunkt(p.runde!, s.lauf + 0.7), ix = -uz, iz = ux; let aus = 0, brems = 1; s.dauer += dt;
    const vor = (x: number, z: number, y: number, eigen: number) => { // Hindernis: wie weit vorn, wie weit neben der Spur
      if (Math.abs(y - p.y) > 1.5) return; const dx = x - o.x, dz = z - o.z, l = dx * ux + dz * uz, q = dx * ix + dz * iz; if (l < -0.3 || l > 3.4 || q + s.seit < -1 - eigen || q + s.seit > 0.6) return;
      aus = Math.max(aus, 1.05 + Math.min(0.5, q + s.seit)); if (Math.abs(q) < 0.5) brems = Math.min(brems, THREE.MathUtils.smoothstep(l, 0.55, 1.7));
    };
    vor(pos.x, pos.z, pos.y, 0); for (const q of this.statisten) if (q !== s && q.platz?.gruppe === p.gruppe) { const w = q.f.gruppe.position; vor(w.x, w.z, w.y, -0.5); }
    const takt = (s.dauer + s.nr * 11) % 52, wunsch = (takt < 43 ? 2.75 + (s.nr % 5) * 0.12 : 1.35) * brems;
    s.v = (s.v ?? 0) + THREE.MathUtils.clamp(wunsch - (s.v ?? 0), -4 * dt, 1.8 * dt); s.seit += THREE.MathUtils.clamp(aus - s.seit, -0.7 * dt, 1.4 * dt) * Math.min(1, s.v); s.lauf += s.v * dt;
    const [x, z, tx, tz] = rundenPunkt(p.runde!, s.lauf); const nx = x - tz * s.seit, nz = z + tx * s.seit;
    const w0 = Math.atan2(-tx, -tz) - s.f.gruppe.rotation.y; s.f.gruppe.rotation.y += Math.atan2(Math.sin(w0), Math.cos(w0)) * Math.min(1, dt * 7); o.set(nx, p.y, nz);
    s.f.blick = null; s.f.ruhe = 'stehen'; if (s.f.gruppe.visible) bewege(s.f, 0, 0.8, zeit);
  }
  /** Das Übungsprogramm: Wer dran ist, macht die Übung in eigenem Tempo, dazwischen verschnaufen */
  /** Turnt die Spieler:in mit, geben Name und Zeit der Übung den Takt für alle vor. Ohne Namen wird verschnauft. */
  vorgabe: { name: string; t: number } | null = null;
  private uebe(s: Statist, p: Platz, dt: number, zeit: number) {
    const V = this.vorgabe;
    if (V) { const f = s.f; if (V.name) { if (f.tat?.name !== V.name) spiele(f, V.name, { rate: 0, rasch: 7 }); f.tat!.t = Math.max(0, V.t - 0.02 - (s.nr % 3) * 0.022); f.blick = null; } else { f.tat = undefined; this.schaue(s, p, dt, true); } bewege(f, 0, 0, zeit); s.dauer = PROGRAMMZEIT - 2; return; }
    s.dauer += dt; let t = s.dauer % PROGRAMMZEIT, i = 0; while (t > PROGRAMM[i][1]) t -= PROGRAMM[i++][1];
    const f = s.f, name = PROGRAMM[i][0], eigen = 0.93 + (s.nr % 5) * 0.035;
    if (name) { if (f.tat?.name !== name && !(t > 1 && name === 'dehnen')) spiele(f, name, { rate: eigen, rasch: 7, t: (s.nr % 3) * 0.05 }); f.blick = null; }
    else { if (t > 0.9 && t < 1.2 && PROGRAMM[i][1] > 3 && !f.tat) spiele(f, s.nr % 2 ? 'huefte' : 'stirn', { rasch: 6 }); else if (f.tat && (t < 0.5 || t > PROGRAMM[i][1] - 0.8)) f.tat = undefined; this.schaue(s, p, dt, false); }
    bewege(f, 0, 0, zeit);
  }
  /** Aus der Klasse hinaus zum Platz oder am Ende der Pause wieder zurück */
  private gehe(s: Statist, p: Platz, g: { i: number; heim: boolean }, dt: number, zeit: number, pos: THREE.Vector3) {
    const o = s.f.gruppe.position, w = p.weg!, ziel = g.i >= w.length ? null : w[g.i], versatz = ((s.nr % 3) - 1) * 0.18, zx = ziel ? ziel[0] : p.x, zz = ziel ? ziel[1] + (g.i > 0 && g.i < 3 ? versatz : 0) : p.z;
    const dx = zx - o.x, dz = zz - o.z, d = Math.hypot(dx, dz) || 1e-6, sx = pos.x - o.x, sz = pos.z - o.z;
    const imWeg = Math.hypot(sx, sz) < 1.1 && sx * dx + sz * dz > 0 && Math.abs(pos.y - p.y) < 1.5; // die Spieler:in steht davor: warten
    const w0 = Math.atan2(dx, dz) + S - s.f.gruppe.rotation.y, dreh = Math.atan2(Math.sin(w0), Math.cos(w0));
    // antreten, in Kurven langsamer, vor dem Platz ausrollen
    const flott = (1.15 + (s.nr % 4) * 0.06) * THREE.MathUtils.clamp(1.2 - Math.abs(dreh) * 0.6, 0.15, 1), wunsch = imWeg ? 0 : ziel ? flott : Math.min(flott, Math.sqrt(2 * 0.9 * d) + 0.08);
    s.v = (s.v ?? 0) + THREE.MathUtils.clamp(wunsch - (s.v ?? 0), -3 * dt, 1.6 * dt);
    const schritt = Math.min(d, s.v * dt); o.x += (dx / d) * schritt; o.z += (dz / d) * schritt; s.phase += schritt * 4.4;
    if (!imWeg) s.f.gruppe.rotation.y += Math.sign(dreh) * Math.min(Math.abs(dreh), 3.2 * dt, Math.abs(dreh) * 6 * dt + 0.15 * dt);
    s.f.blick = null; bewege(s.f, s.phase, schritt > 0 ? 0.8 : 0, zeit);
    if (d < (ziel ? 0.12 : 0.02)) {
      if (g.heim) { if (g.i > 0) g.i--; } // drinnen angekommen: verteile() holt sie weg, sobald niemand hinschaut
      else if (++g.i > w.length) { s.gang = null; s.v = 0; s.f.blick = undefined; }
    }
  }

  /** Zwei spielen einander den Ball mit einem Aufsetzer zu. */
  private spieleBall(b: Ballspiel, dt: number, pos: THREE.Vector3) {
    const A = b.a.wer, B = b.b.wer, an = this.da(b.a) && this.da(b.b) && (A!.f.gruppe.visible || B!.f.gruppe.visible); b.netz.visible = an;
    if (!an) { b.t = 0; for (const s of [A, B]) if (s?.f.wurf) s.f.wurf = undefined; for (const k of b.stand) k.vor = k.seit = k.vv = k.vs = 0; return; }
    const paar = [b.a, b.b], h = b.hat, von = paar[h], zu = paar[1 - h], fv = von.wer!.f, fz = zu.wer!.f, wv = b.wurf[h], wz = b.wurf[1 - h], sz = b.stand[1 - h], P = b.plan, r = 0.12;
    const l = Math.hypot(zu.x - von.x, zu.z - von.z), ux = (zu.x - von.x) / l, uz = (zu.z - von.z) / l, kv = fv.gruppe.scale.y, kz = fz.gruppe.scale.y, glatt = THREE.MathUtils.smoothstep;
    b.t += dt;
    // Zeitplan: annehmen, prellen, sammeln, ausholen, abspielen, Flug
    const tPrell = 0.38, tHalt = tPrell + P.prell * PRELL, tAus = tHalt + P.warten, tDruck = tAus + 0.3, tLos = tDruck + 0.13, t = b.t, flug = P.boden ? 0.64 : 0.5;
    // Beinarbeit: Schritt in den Pass und wieder zurück, die Füße setzen dazu selbst um (fuesse in figur2.ts). Beim Annehmen geht es dem Ball entgegen.
    const holt = glatt(t, tAus - 0.12, tDruck + 0.05), weg = glatt(t, tLos - 0.35, tLos + flug * 0.7), prellt = t > tPrell && t < tHalt ? 1 : 0;
    this.stelleHin(paar, b.stand, h, holt * 0.3 - prellt * 0.08, P.gang * glatt(t, tPrell, tHalt), dt);
    this.stelleHin(paar, b.stand, 1 - h, sz.vor > 0.02 && weg === 0 ? 0 : weg * 0.12, P.seit * weg, dt);
    const gv = fv.gruppe.position, gz = fz.gruppe.position, rx = -uz, rz = ux; // rechts von dem, der den Ball hat
    fv.wurf = wv; wv.aus = false; wv.lehne = holt * 0.2 + prellt * 0.16; wv.knie = 0.035 + holt * 0.07 + prellt * 0.06;
    // bereit: Hände vor der Brust, sobald der andere ausholt
    if (t > tAus) { fz.wurf = wz; wz.aus = false; wz.frei = 0; wz.prell = 0; wz.knie = 0.035 + weg * 0.05; wz.lehne = weg * 0.1; this.v.set(gz.x - ux * 0.4, zu.y + 1.14 * kz, gz.z - uz * 0.4); if (t < tLos) { if ((wz.masse ?? 0) < 0.05) wz.ball.copy(this.v); else wz.ball.lerp(this.v, Math.min(1, dt * 8)); } }
    if (t < tLos) {
      wv.frei = 0; b.geprallt = false;
      const zurueck = glatt(t, 0, tPrell * 0.8), brust = 1.1 * kv, zieh = glatt(t, tAus, tDruck), druck = Math.pow(THREE.MathUtils.clamp((t - tDruck) / (tLos - tDruck), 0, 1), 1.4);
      let v = 0.52 - 0.18 * zurueck - 0.05 * zieh + 0.27 * druck, y = brust + (P.boden ? -0.1 * druck : 0.12 * druck) + zieh * 0.04, q = 0;
      this.ball.set(gv.x + ux * v, von.y + y, gv.z + uz * v);
      const p = (t - tPrell) / PRELL; wv.prell = 0;
      if (p > 0 && p < P.prell) { // einhändig prellen: Der Ball fällt schneller, als die Hand folgt, und kommt ihr wieder entgegen
        q = glatt(p, 0, 0.22) * (1 - glatt(p, P.prell - 0.2, P.prell)); const k = p % 1, w = Math.abs(1 - 2 * k), hoehe = 1 - (1 - w) ** 2, oben = 0.86 * kv;
        this.v.set(gv.x + ux * 0.36 + rx * 0.27, von.y + r + (oben - r) * hoehe, gv.z + uz * 0.36 + rz * 0.27); this.ball.lerp(this.v, q);
        const schlag = Math.floor(p + 0.5); if (schlag !== b.schlag) { b.schlag = schlag; this.prall(b, pos, 0.55); }
        wv.prell = q; wv.ball.copy(this.ball); wv.ball.y = Math.max(this.ball.y, von.y + oben - 0.24 * kv * q); // die Hand geht nur ein Stück mit hinunter
      } else { b.schlag = 0; wv.ball.copy(this.ball); }
      // Der gefangene Ball geht ohne Sprung in die Hände über
      b.ort.lerpVectors(b.fang, this.ball, glatt(t, 0, 0.14)); if (t < 0.14) wv.ball.copy(b.ort); if (q > 0.5) b.netz.rotateOnWorldAxis(this.achse.set(uz, 0, -ux), dt * 4);
      b.start.copy(b.ort); return;
    }
    const u = Math.min(1, (t - tLos) / flug), y1 = zu.y + 1.14 * kz, ex = gz.x - ux * 0.52, ez = gz.z - uz * 0.52, s = b.start; // Ziel: vor die Brust des anderen, auch wenn der noch einen Schritt macht
    let y: number; const T = 0.58;
    if (P.boden) { const q = u < T ? u / T : (u - T) / (1 - T); y = u < T ? s.y - (s.y - zu.y - r) * (0.62 * q + 0.38 * q * q) : zu.y + r + (y1 - zu.y - r) * (1 - (1 - q) * (1 - q)); if (u >= T && !b.geprallt) { b.geprallt = true; this.prall(b, pos, 1); } }
    else y = s.y + (y1 - s.y) * u + 4 * 0.3 * u * (1 - u);
    b.ort.set(s.x + (ex - s.x) * u, y, s.z + (ez - s.z) * u); b.netz.rotateOnWorldAxis(this.achse.set(uz, 0, -ux), -dt * 9);
    wv.prell = 0; wv.frei = Math.min(1, wv.frei + dt * 10); if (t > tLos + 0.3) wv.aus = true;
    // Die Hände gehen dem Ball erst entgegen, wenn er in Reichweite kommt
    wz.ball.lerp(b.ort, glatt(u, 0.55, 0.96));
    if (u >= 1) {
      b.hat = h ? 0 : 1; b.t = 0; b.fang.copy(b.ort); b.schlag = 0; const z = Math.random();
      P.prell = z < 0.4 ? 0 : z < 0.7 ? 2 : 3; P.warten = 0.25 + Math.random() * 0.8; P.boden = Math.random() < 0.5; P.seit = (Math.random() - 0.5) * 0.6; P.gang = P.prell ? (Math.random() - 0.5) * 0.5 : 0;
    }
  }
  /** Federt den Stand zum Ziel: vor = zum anderen hin, seit = nach rechts (beides ab dem Platz), und hält das Gegenüber im Blick */
  private stelleHin(paar: Platz[], stand: Stand[], i: number, vor: number, seit: number, dt: number) {
    const p = paar[i], o = paar[1 - i], g = p.wer!.f.gruppe, k = stand[i], l = Math.hypot(o.x - p.x, o.z - p.z), ux = (o.x - p.x) / l, uz = (o.z - p.z) / l, F = 7.5, d = Math.min(dt, 0.04);
    k.vv += ((vor - k.vor) * F * F - 2 * F * k.vv) * d; k.vor += k.vv * d; k.vs += ((seit - k.seit) * F * F - 2 * F * k.vs) * d; k.seit += k.vs * d;
    g.position.x = p.x + ux * k.vor - uz * k.seit; g.position.z = p.z + uz * k.vor + ux * k.seit;
    const q = o.wer!.f.gruppe.position, w = Math.atan2(q.x - g.position.x, q.z - g.position.z) + S - g.rotation.y; g.rotation.y += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 6);
  }
  private prall(b: Ballspiel, pos: THREE.Vector3, staerke: number) {
    const d = b.ort.distanceTo(pos), raum = b.a.szene === 'turnsaal' ? pos.z > 56 && pos.x < -10 : true; if (d < 26) laut.prall(staerke * (raum ? 1 : 0.35) * Math.min(1, 4 / Math.max(1, d)), this.richtung(b.ort.x, b.ort.z));
  }
  private ball = new THREE.Vector3(); private achse = new THREE.Vector3();

  // ---------- Was man davon hört ----------
  /** -1 links bis 1 rechts, von der Kamera aus */
  private richtung(x: number, z: number) {
    const e = this.kamera.matrixWorld.elements, dx = x - e[12], dz = z - e[14], d = Math.hypot(dx, dz) || 1;
    return THREE.MathUtils.clamp(((dx * e[0] + dz * e[2]) / d) * 0.8, -0.8, 0.8);
  }
  private hoere(pos: THREE.Vector3, frei: boolean) {
    const L = this.stimmen, raum = raumBei(pos.x, pos.y + 0.6, pos.z); let n = 0, leute = 0, pan = 0;
    for (const s of L) { s.id = -1; s.laut = 0; }
    this.gruppen.forEach((g, i) => {
      if (!g.laut) return;
      const p0 = g.plaetze[0]; let da = 0; for (const p of g.plaetze) if (this.da(p)) da++;
      if (!da) return;
      const lehrt = p0.tun === 'lehrt'; if (da < 2 && !lehrt) return;
      const d = Math.hypot(g.x - pos.x, g.z - pos.z, (g.y - pos.y) * 1.5); if (d > 24) return;
      const r = raumBei(g.x, g.y + 0.6, g.z), dumpf = r !== raum && !(OFFEN.has(r) && OFFEN.has(raum)), naehe = Math.min(1, 2.4 / Math.max(1, d)) * (1 - d / 24);
      const st = (lehrt ? (p0.wer!.f.redet ? 1 : 0) : g.laut * (0.7 + da * 0.12)) * naehe * (dumpf ? 0.55 : 1); if (!lehrt && !dumpf) { leute += da * (1 - d / 24); pan += this.richtung(g.x, g.z) * da * (1 - d / 24); }
      // Die lautesten fünf bekommen eine eigene Stimme
      let k = n < L.length ? n++ : 0; if (n === L.length && L[k].id !== -1) for (let j = 0; j < L.length; j++) if (L[j].laut < L[k].laut) k = j;
      if (L[k].id !== -1 && L[k].laut >= st) return;
      const o = L[k]; o.id = i; o.laut = st; o.pan = this.richtung(g.x, g.z); o.dumpf = dumpf; o.tief = lehrt;
    });
    this.gemurmelPan += ((leute ? pan / leute : 0) - this.gemurmelPan) * 0.3;
    // Bei offenem Fenster (Aufgabe, Gespräch) wird es im Hintergrund deutlich leiser
    setzeStimmen(L, Math.min(1, leute / 14) * (this.phase === 'pause' ? 1 : 0.45), this.gemurmelPan * 0.5, frei ? 1 : 0.35); setzeBetrieb(this.phase, frei ? 1 : 0.35);
  }
  /** Schritte der zwei nächsten Gehenden */
  private tritt(pos: THREE.Vector3) {
    let a: Figur | null = null, b: Figur | null = null, da = 9, db = 9;
    const pruefe = (f: Figur) => { if (!f.gruppe.visible) return; const d = f.gruppe.position.distanceTo(pos); if (d < da) { b = a; db = da; a = f; da = d; } else if (d < db) { b = f; db = d; } };
    for (const q of this.andere) if (q.eilig) pruefe(q.f);
    for (const s of this.statisten) if (s.gang || s.platz?.tun === 'laeuft') pruefe(s.f);
    for (const [f, d] of [[a, da], [b, db]] as [Figur | null, number][]) {
      if (!f) continue; const n = schritte(f), alt = this.tritte.get(f); this.tritte.set(f, n);
      if (n < 0 || alt === undefined || n !== alt + 1) continue;
      const o = f.gruppe.position; fremderSchritt(imHaus(o.x, o.y + 0.5, o.z), 0.55 * Math.min(1, 1.8 / Math.max(0.8, d)) * (1 - d / 9.5), this.richtung(o.x, o.z));
    }
  }
}
