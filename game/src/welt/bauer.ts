// Baukasten für die Spielwelt. Alle festen Teile werden gesammelt und am Ende
// pro Zone zu wenigen großen Netzen verschmolzen: Farben liegen in den
// Eckpunkten, dadurch braucht die ganze Schule nur ein paar Dutzend Zeichenaufrufe.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { insLager } from '../kern/bilderlager';
import { gibFrei, sofort } from '../kern/speicher';
import { grobeFassung, waehleAus } from '../kern/vereinfache';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { durchsichtig } from './sicht';
import { belege, fensterMaterial, scheibenMaterial, glasMaterial, stoffNr, type Spiegel, type Stoff, lampenMaterial } from './stoffe';
import { kontaktSchatten } from './kontakt';
import { planRaeume } from './raumplan';
import { machVersatz, setzeStumm, setzeVersatz, versatzJetzt } from './stellen';

/** matt = Außenlicht · mast = ebenso, wird aber durchsichtig, wenn es der Kamera im Weg steht · innen = vorberechnetes Raumlicht · leucht = Lampen · glas · fenster = Tageslicht durchs Fenster */
export type Art = 'matt' | 'mast' | 'innen' | 'leucht' | 'glas' | 'fenster' | 'scheibe';

export interface BauOpt {
  kollision?: boolean;
  /** Möbel bremsen die Figur, aber nicht die Kamera. */
  moebel?: boolean;
  schatten?: boolean;
  art?: Art;
  stoff?: Stoff;
  drehung?: number;
  kippX?: number;
  kippZ?: number;
  /** Kantenradius in Metern: weiche Kanten statt scharfer Klötze */
  rund?: number;
  /** Farbe je Eckpunkt (linear, drei Werte), statt der einen Farbe */
  farben?: Float32Array;
  /** unten etwas dunkler (nur draußen) */
  verlauf?: boolean;
  /** Tropfkante für Regenläufer (nur draußen): Höhe der Kante und Breite des Teils im Verhältnis zum Fensterblech darüber (0 = überall) */
  traufe?: [number, number];
  /** eigene Bildkoordinaten in Metern, statt des Weltrasters */
  uv?: number[];
  /** gehört nur zur nahen Fassung der Kachel (Kleinteile im Freien) */
  nah?: boolean;
}

// Kollisionsgruppen: 1 = Wände/Boden, 2 = Möbel
export const GRUPPE_WAND = (0x0001 << 16) | 0xffff;
export const GRUPPE_MOEBEL = (0x0002 << 16) | 0xffff;
/** Filter für die Kamera: nur Wände */
export const FILTER_KAMERA = (0xffff << 16) | 0x0001;

/** Was im Freien schmaler ist (halbe Breite in Metern), hält die Kamera nicht auf */
export const SCHMAL = 0.5;

/** Höhe der unsichtbaren Sperre über jeder Absturzkante: Sprung (0,7 m) plus Hochsteigen (0,4 m) plus reichlich Luft */
export const ABSTURZ = 2.6;
/** Möbel an Wänden, auf denen niemand stehen soll (Bänke): Auch im Sprung kommt man nicht hinauf */
export const NICHT_DRAUF = 1.4;

export const ZELLE = 24;
/** Eine Kachel in einem Fernnetz: Ecke und ihr Stück der Dreiecksliste */
export interface Bereich { x: number; z: number; start: number; zahl: number }
/** Ab dieser Entfernung (Kamera zum Rand der Kachel, in Metern) zeigt eine Kachel im Freien ihre einfache Fassung */
export const FERN = 48;
/** Größenklassen kleiner Dinge in den Räumen (größte Kante in m) und Seitenlänge der Felder, in denen sie zusammengefasst sind */
export const KLEIN = [0.12, 0.4, 1.6], FELD = 9;
/** Ab so vielen Dreiecken bekommt ein Teil eine einfache Fassung für die Entfernung */
const SCHWER = 240;

/**
 * Verschweißt gleiche Ecken (Ort und Richtung). Gerundete Kästen und Kugeln kommen ohne gemeinsame Ecken aus three:
 * 324 statt höchstens 96 je Kasten. Bei tausenden Hecken- und Möbelteilen war das der größte Posten der Grafikkarte im Freien.
 */
function schweisse(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), von = g.index, anz = von ? von.count : p.count;
  const nr = new Map<string, number>(), ix: number[] = [], pos: number[] = [], nor: number[] = [], k = (v: number) => Math.round(v * 2e4), P = p.array, N = n.array, fertig = new Int32Array(p.count).fill(-1), schnell = p.itemSize === 3 && n.itemSize === 3 && P instanceof Float32Array && N instanceof Float32Array;
  for (let i = 0; i < anz; i++) {
    const j = von ? von.getX(i) : i; if (fertig[j] >= 0) { ix.push(fertig[j]); continue; }
    if (schnell) {
      const o = j * 3, key = k(P[o]) + ',' + k(P[o + 1]) + ',' + k(P[o + 2]) + ',' + Math.round(N[o] * 500) + ',' + Math.round(N[o + 1] * 500) + ',' + Math.round(N[o + 2] * 500);
      let e = nr.get(key); if (e === undefined) { nr.set(key, (e = pos.length / 3)); pos.push(P[o], P[o + 1], P[o + 2]); nor.push(N[o], N[o + 1], N[o + 2]); }
      ix.push((fertig[j] = e)); continue;
    }
    const key = `${k(p.getX(j))},${k(p.getY(j))},${k(p.getZ(j))},${Math.round(n.getX(j) * 500)},${Math.round(n.getY(j) * 500)},${Math.round(n.getZ(j) * 500)}`;
    let e = nr.get(key);
    if (e === undefined) { nr.set(key, (e = pos.length / 3)); pos.push(p.getX(j), p.getY(j), p.getZ(j)); nor.push(n.getX(j), n.getY(j), n.getZ(j)); }
    ix.push(e);
  }
  const aus: number[] = []; // entartete Dreiecke weglassen
  for (let i = 0; i < ix.length; i += 3) if (ix[i] !== ix[i + 1] && ix[i + 1] !== ix[i + 2] && ix[i] !== ix[i + 2]) aus.push(ix[i], ix[i + 1], ix[i + 2]);
  const z = new THREE.BufferGeometry(); z.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); z.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); z.setIndex(aus); return z;
}

/** Räume mit eigener Spiegelung: Zone → Quader (min, max) und Aufnahmepunkt */
export const RAEUME: Record<string, [number[], number[], number[]]> = {
  'innen-halle': [[-13.8, 0.3, 2], [13.8, 3.9, 9], [4, 1.8, 7.7]],
  'innen-verteiler': [[14, 0.3, -1], [22.5, 3.9, 8], [18.1, 2.1, 1.2]],
  'innen-speise': [[15, 0.3, -11.8], [21.4, 3.9, -2], [18, 2, -6]],
  'innen-mehrzweck': [[14, 0.3, 10], [21.1, 3.9, 19.4], [17.5, 1.9, 14]],
  'innen-verteilerw': [[-22.5, 0.3, -1], [-14, 3.9, 8], [-18.1, 1.9, 3.2]],
  'innen-klassew': [[-33.6, 0.3, 0.4], [-22, 3.9, 6.9], [-28, 1.9, 3.6]],
  'innen-klassen': [[-21.4, 0.3, -11.8], [-15, 3.9, -2], [-18.2, 1.9, -6]],
  'innen-atrium': [[-13.7, 0.3, 9], [13.7, 7.9, 37], [0, 2.4, 21]],
  'innen-galerie': [[-13.7, 4.3, 9], [13.7, 7.9, 37], [0, 6.2, 21]],
  'innen-stock2': [[-13.7, 8.3, 9], [13.7, 11.9, 37], [11.3, 10, 22]],
  'innen-bibliothek': [[23, 0.3, 0.4], [33.6, 3.9, 6.9], [28, 2.1, 2.8]],
  'innen-klasse': [[14, 0.3, 24], [21.1, 3.9, 36.5], [17.5, 1.9, 30]],
  'innen-stiege': [[-8.9, 4.3, 18.6], [8.9, 11.9, 25.5], [7, 9.6, 22]],
  'innen-trakt': [[-10, 0.3, 57], [10, 3.7, 82.8], [0, 1.9, 70]],
  'innen-turnsaal': [[-26.3, 0.3, 57], [-10.4, 8.3, 82.8], [-18.35, 2.6, 70]],
  'innen-turnsaal2': [[10.4, 0.3, 57], [26.3, 8.3, 82.8], [18.35, 2.6, 70]],
  ...Object.fromEntries(planRaeume()),
  'innen-gang': [[-22, 0.3, 37.3], [22, 3.9, 43.7], [0, 1.9, 40.5]],
};

/** Helle Tagesräume mit hellen Wänden: etwas mehr Unterschied zwischen Licht und Schatten */
const KONTRAST: Record<string, number> = { 'innen-klasse2': 0.4, 'innen-klasse3': 0.4, 'innen-labor': 0.4 };

const v3 = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);

/** Hält Anstriche und Beläge im Bereich echter Oberflächen: kein reines Weiß, keine Leuchtfarben. */
const hsl = { h: 0, s: 0, l: 0 };
export function zaehme(c: THREE.Color): THREE.Color {
  c.getHSL(hsl, THREE.SRGBColorSpace);
  return c.setHSL(hsl.h, Math.min(hsl.s * 0.8, 0.5), Math.min(hsl.l, 0.87), THREE.SRGBColorSpace);
}

export class Bauer {
  gruppe = new THREE.Group();
  zone = 'aussen';
  standard: Art = 'matt';
  /** Oberfläche, wenn keine angegeben ist */
  stoff: Stoff = 'glatt';
  /** Der Versatz ist in m schon eingerechnet (form ruft sich für die grobe Fassung selbst auf) */
  private imForm = false;
  /** Beim Möbelsatz: erst nur die Form (Vorlage), dann je Platz nur das Feste */
  private nur: '' | 'form' | 'fest' = '';
  private saetze = new Map<string, { zone: string; m: THREE.Matrix4; merk?: string }[]>();
  private stapel = new Map<string, THREE.BufferGeometry[]>();
  private wuerfel = new THREE.BoxGeometry(1, 1, 1);
  private runde = new Map<string, THREE.BufferGeometry>();
  readonly spiegel = new Map<string, Spiegel>();
  readonly material = {
    matt: belege(new THREE.MeshLambertMaterial({ vertexColors: true }), { art: 'aussen', spuren: true, traufe: true }),
    mast: durchsichtig(belege(new THREE.MeshLambertMaterial({ vertexColors: true }), { art: 'aussen' })),
    leucht: lampenMaterial(),
    glas: glasMaterial(),
    fenster: fensterMaterial(),
    scheibe: scheibenMaterial(),
  };
  private innenMat = new Map<string, THREE.MeshBasicMaterial>();

  constructor(public szene: THREE.Scene, public physik: RAPIER.World) {
    szene.add(this.gruppe);
  }

  /** Alle Materialien des Baukastens, damit ihre Programme früh übersetzt werden (siehe vorab.ts) */
  vorab(): THREE.Material[] { return [...Object.values(this.material), this.innenMaterial('innen-atrium')]; }
  private innenMaterial(zone: string) {
    let m = this.innenMat.get(zone);
    if (!m) {
      const r = RAEUME[zone] ?? RAEUME['innen-atrium'];
      const sp: Spiegel = { uKontrast: { value: KONTRAST[zone] ?? 0 }, uWuerfel: { value: null }, uKMin: { value: v3(r[0]) }, uKMax: { value: v3(r[1]) }, uKPos: { value: v3(r[2]) } };
      this.spiegel.set(zone, sp);
      m = belege(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), { art: 'innen', spiegel: sp, spuren: true });
      this.innenMat.set(zone, m);
    }
    return m;
  }

  /** Alles innerhalb von f gehört zu dieser Zone und nutzt diese Standardart. */
  in(zone: string, art: Art, f: () => void) {
    const [z, a] = [this.zone, this.standard];
    this.zone = zone; this.standard = art;
    f();
    this.zone = z; this.standard = a;
  }
  /** Alles innerhalb von f steht um (x, y, z) verschoben und um d gedreht (Bogenmaß um die Hochachse, gegen den Uhrzeigersinn von oben). Darf geschachtelt sein. */
  versetzt(x: number, y: number, z: number, d: number, f: () => void) { const vor = versatzJetzt(); setzeVersatz(machVersatz(x, y, z, d)); f(); setzeVersatz(vor); }
  /**
   * Möbelsatz, der öfter vorkommt: f baut um den Ursprung (y = 0 ist der Boden). Die Netze entstehen nur einmal und stehen dann in jedem Raum,
   * das spart Ladezeit und Speicher. Sperren und Stellen bekommt jeder Platz eigene. Schilder und Uhren gehören nicht hinein.
   */
  satz(name: string, x: number, y: number, z: number, d: number, f: () => void, merk?: string) {
    let l = this.saetze.get(name); const vor = versatzJetzt(), zone = this.zone;
    if (!l) { this.saetze.set(name, (l = [])); this.zone = `satz-${name}`; this.nur = 'form'; setzeStumm(true); setzeVersatz(null); f(); setzeVersatz(vor); setzeStumm(false); this.nur = ''; this.zone = zone; }
    this.nur = 'fest'; this.versetzt(x, y, z, d, () => { l!.push({ zone, m: versatzJetzt()!.m, merk }); f(); }); this.nur = '';
  }
  /** Alles innerhalb von f hat diese Oberfläche. */
  mit(stoff: Stoff, f: () => void) { const s = this.stoff; this.stoff = stoff; f(); this.stoff = s; }

  /** Quader, Bezugspunkt unten in der Mitte. */
  box(x: number, y: number, z: number, b: number, h: number, t: number, farbe: number, opt: BauOpt = {}) {
    if (this.istMast(y, h, Math.max(b, t) / 2, opt.kollision ?? true, opt)) opt = { ...opt, art: 'mast' };
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(opt.kippX ?? 0, opt.drehung ?? 0, opt.kippZ ?? 0, 'YXZ'));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), q, new THREE.Vector3(b, h, t));
    if (opt.rund) {
      // Gleiche Möbelteile kommen hundertfach vor: die teure Rundung nur einmal je Maß rechnen
      const r = Math.min(opt.rund, b / 2.02, h / 2.02, t / 2.02), key = `${b.toFixed(4)}|${h.toFixed(4)}|${t.toFixed(4)}|${r.toFixed(4)}`;
      let g = this.runde.get(key);
      if (!g) this.runde.set(key, (g = schweisse(new RoundedBoxGeometry(b, h, t, 1, r))));
      this.form(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), q, new THREE.Vector3(1, 1, 1)), farbe, opt, 'nah');
      if (this.zone === 'aussen') this.form(this.wuerfel, m, farbe, opt, 'fern');
    } else this.form(this.wuerfel, m, farbe, opt);
    if (opt.kollision ?? true) this.kollision(x, y + h / 2, z, b, h, t, q, opt.moebel);
  }

  /** Stab zwischen zwei Punkten (rund oder eckig). */
  stab(a: number[], e: number[], dicke: number, farbe: number, opt: BauOpt & { seiten?: number; breite?: number } = {}) {
    const A = v3(a), E = v3(e), d = E.clone().sub(A), l = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const g = opt.breite ? new THREE.BoxGeometry(opt.breite, l, dicke) : new THREE.CylinderGeometry(dicke / 2, dicke / 2, l, opt.seiten ?? 7);
    this.form(g, new THREE.Matrix4().compose(A.add(E).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), farbe, opt);
  }

  kollision(x: number, y: number, z: number, b: number, h: number, t: number, q?: THREE.Quaternion, moebel = false) {
    const v = versatzJetzt(); if (v) { const p = v3([x, y, z]).applyMatrix4(v.m); [x, y, z] = [p.x, p.y, p.z]; q = q ? v.q.clone().multiply(q) : v.q; }
    const d = RAPIER.ColliderDesc.cuboid(b / 2, h / 2, t / 2).setTranslation(x, y, z)
      .setCollisionGroups(moebel ? GRUPPE_MOEBEL : GRUPPE_WAND);
    if (q) d.setRotation(q);
    return this.nur === 'form' ? null : this.physik.createCollider(d);
  }

  /** Unsichtbarer Zylinder um Pflanzen und Bäume, Bezugspunkt unten. Bremst die Figur, nicht die Kamera. */
  kollisionRund(x: number, y: number, z: number, r: number, h: number) {
    const v = versatzJetzt(); if (v) { const p = v3([x, y, z]).applyMatrix4(v.m); [x, y, z] = [p.x, p.y, p.z]; }
    if (this.nur !== 'form') this.physik.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y + h / 2, z).setCollisionGroups(GRUPPE_MOEBEL));
  }

  /** Sperre über einer Absturzkante von a nach e, waagrecht oder schräg. Bremst die Figur, nicht die Kamera. */
  absturz(a: number[], e: number[], unten = -0.03, oben = ABSTURZ, dicke = 0.2) {
    const v = versatzJetzt(); if (v) { a = v3(a).applyMatrix4(v.m).toArray(); e = v3(e).applyMatrix4(v.m).toArray(); }
    const l = Math.hypot(e[0] - a[0], e[2] - a[2]), nx = ((e[2] - a[2]) / l) * dicke / 2, nz = (-(e[0] - a[0]) / l) * dicke / 2, p: number[] = [];
    for (const q of [a, e]) for (const s of [-1, 1]) for (const h of [unten, oben]) p.push(q[0] + s * nx, q[1] + h, q[2] + s * nz);
    if (this.nur !== 'form') this.physik.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(p))!.setCollisionGroups(GRUPPE_MOEBEL));
  }

  /** Schmale hohe Dinge im Freien, die bis zur Kamera reichen: Laternen, Pfosten, Torstangen */
  private istMast(y: number, h: number, r: number, fest: boolean, opt: BauOpt) { return fest && this.zone === 'aussen' && (opt.art ?? this.standard) === 'matt' && r < SCHMAL && y < 0.6 && h > 1.4; }

  zylinder(x: number, y: number, z: number, ro: number, ru: number, h: number, farbe: number, opt: BauOpt & { seiten?: number } = {}) {
    if (this.istMast(y, h, Math.max(ro, ru), !!opt.kollision, opt)) opt = { ...opt, art: 'mast' };
    const g = new THREE.CylinderGeometry(ro, ru, h, opt.seiten ?? 14);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(opt.kippX ?? 0, opt.drehung ?? 0, opt.kippZ ?? 0, 'YXZ'));
    this.form(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), q, new THREE.Vector3(1, 1, 1)), farbe, opt);
    if (opt.kollision && this.nur !== 'form') {
      const v = versatzJetzt(), o = v3([x, y, z]); if (v) o.applyMatrix4(v.m);
      this.physik.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, Math.max(ro, ru)).setTranslation(o.x, o.y + h / 2, o.z)
        .setCollisionGroups(opt.moebel === false ? GRUPPE_WAND : GRUPPE_MOEBEL));
    }
  }

  kugel(x: number, y: number, z: number, r: number, farbe: number, opt: BauOpt & { sx?: number; sy?: number; sz?: number; fein?: number } = {}) {
    const f = opt.fein ?? 1, key = `k${r.toFixed(4)}|${f}`; let g = this.runde.get(key);
    if (!g) this.runde.set(key, (g = f === 0 ? schweisse(new THREE.IcosahedronGeometry(r, 1)) : new THREE.SphereGeometry(r, 8 + f * 4, 6 + f * 3)));
    this.form(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(opt.sx ?? 1, opt.sy ?? 1, opt.sz ?? 1)), farbe, opt);
  }

  /** Beliebige Geometrie einfärben und einreihen. weite: gehört nur zur nahen oder nur zur fernen Fassung der Kachel (nur im Freien) */
  form(geo: THREE.BufferGeometry, m: THREE.Matrix4, farbe: number, opt: BauOpt = {}, weite: '' | 'nah' | 'fern' = '', fassung: '' | 'nah' | 'fern' = '') {
    if (this.nur === 'fest') return;
    if (!geo.index) geo = schweisse(geo);
    if (opt.nah && this.zone === 'aussen') { if (weite === 'fern') return; weite = 'nah'; }
    const v = versatzJetzt(); if (v && !this.imForm) m = v.m.clone().multiply(m);
    // Schwere Teile (Kränze, Laternen, Instrumente) bekommen eine einfache Fassung für die Entfernung
    let schwer: '' | 'nah' | 'fern' = fassung;
    if (!weite && !fassung && (opt.art ?? this.standard) !== 'glas' && (this.zone === 'aussen' ? !['scheibe', 'mast'].includes(opt.art ?? this.standard) : RAEUME[this.zone] || this.nur) && geo.index!.count >= (this.zone === 'aussen' ? SCHWER / 4 : SCHWER) * 3) {
      const aussen = this.zone === 'aussen', f = grobeFassung(geo, 0.15, (aussen ? 0.03 : 0.012) / m.getMaxScaleOnAxis());
      if (f) {
        const o = { ...opt, farben: opt.farben && waehleAus(opt.farben, f.von, 3), uv: opt.uv && Array.from(waehleAus(opt.uv, f.von, 2)) };
        this.imForm = true; if (aussen) { this.form(f.g, m, farbe, o, 'fern'); weite = 'nah'; } else { this.form(f.g, m, farbe, o, '', 'fern'); schwer = 'nah'; } this.imForm = false;
      }
    }
    const art = opt.art ?? this.standard, stoff = opt.stoff ?? this.stoff, matt = art === 'matt' || art === 'mast';
    // Nur Ort, Richtung und Reihenfolge übernehmen (ein ganzes clone() kopiert alles doppelt)
    const zahlen = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
      const q = a.array; if (q instanceof Float32Array && !a.normalized && (a as THREE.BufferAttribute).isBufferAttribute) return q.slice(0, a.count * 3);
      const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } return f;
    };
    // P und N sind dieselben Felder wie in pos und nor: Der direkte Zugriff ist um ein Vielfaches schneller als getX, und hier läuft jedes Teil der Welt durch
    const roh = new THREE.BufferGeometry(), P = zahlen(geo.getAttribute('position')), N = zahlen(geo.getAttribute('normal')), pos = new THREE.BufferAttribute(P, 3), nor = new THREE.BufferAttribute(N, 3), ixAlt = geo.index!;
    roh.setAttribute('position', pos); roh.setAttribute('normal', nor); roh.setIndex(new THREE.BufferAttribute((ixAlt.array as Uint16Array).slice(0, ixAlt.count), 1));
    const n = pos.count, uv = new Float32Array(n * 2);
    // Holz läuft entlang der längsten Seite, alles andere liegt im Weltraster (Fugen gehen durch)
    const lokal = stoff === 'holz' || stoff === 'rinde' || stoff === 'gewebe';
    if (lokal) {
      const s = new THREE.Vector3().setFromMatrixScale(m), t = new THREE.Vector3().setFromMatrixPosition(m);
      roh.computeBoundingBox();
      const g = roh.boundingBox!.getSize(new THREE.Vector3()).multiply(s), dim = [g.x, g.y, g.z], masse = [s.x, s.y, s.z];
      const ox = (t.x * 3.7 + t.z * 1.9) % 5, oy = (t.y * 2.3 + t.z * 5.1) % 5;
      for (let i = 0; i < n; i++) {
        const o = i * 3, a = Math.abs(N[o]), h = Math.abs(N[o + 1]), c = Math.abs(N[o + 2]), k = a > h && a > c ? 0 : h > c ? 1 : 2;
        let e = k === 0 ? 1 : 0, f = k === 2 ? 1 : 2; if (dim[f] > dim[e]) { const w = e; e = f; f = w; } // längere Seite zuerst
        uv[i * 2] = P[o + e] * masse[e] + ox; uv[i * 2 + 1] = P[o + f] * masse[f] + oy;
      }
    }
    const quer = opt.traufe ? Float32Array.from({ length: n }, (_, i) => P[i * 3]) : []; // Lage quer im Einheitswürfel, vor dem Einbau
    const g = roh.applyMatrix4(m);
    if (!lokal) for (let i = 0; i < n; i++) {
      const o = i * 3, a = Math.abs(N[o]), h = Math.abs(N[o + 1]), c = Math.abs(N[o + 2]);
      if (h >= a && h >= c) { uv[i * 2] = P[o]; uv[i * 2 + 1] = P[o + 2]; }
      else if (a > c) { uv[i * 2] = P[o + 2]; uv[i * 2 + 1] = P[o + 1]; }
      else { uv[i * 2] = P[o]; uv[i * 2 + 1] = P[o + 1]; }
    }
    if (opt.uv) uv.set(opt.uv);
    g.computeBoundingBox();
    const bb = g.boundingBox!, hoehe = bb.max.y - bb.min.y;
    const verlauf = matt && (opt.verlauf ?? hoehe > 0.4);
    // Farbe und Material zusammen in 8 Byte je Punkt, Richtung ebenso (statt 16 und 12): Auf Handys zählt jedes Megabyte, zu sehen ist der Unterschied nicht
    const c = new THREE.Color(farbe), farbStoff = new Uint16Array(n * 4), mitStoff = matt || art === 'innen', nummer = mitStoff ? stoffNr(stoff) : 0, u16 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 65535);
    if (matt || art === 'innen') zaehme(c);
    for (let i = 0; i < n; i++) {
      const f = verlauf ? 0.8 + 0.2 * Math.min(1, (P[i * 3 + 1] - bb.min.y) / Math.min(hoehe, 1.6)) : 1;
      const e = opt.farben, z = i * 4; farbStoff[z + 3] = nummer;
      if (e) { farbStoff[z] = u16(e[i * 3] * f); farbStoff[z + 1] = u16(e[i * 3 + 1] * f); farbStoff[z + 2] = u16(e[i * 3 + 2] * f); }
      else { farbStoff[z] = u16(c.r * f); farbStoff[z + 1] = u16(c.g * f); farbStoff[z + 2] = u16(c.b * f); }
    }
    g.setAttribute('farbStoff', new THREE.BufferAttribute(farbStoff, 4));
    const richtung = new Int16Array(n * 4); for (let i = 0; i < n; i++) { richtung[i * 4] = Math.round(N[i * 3] * 32767); richtung[i * 4 + 1] = Math.round(N[i * 3 + 1] * 32767); richtung[i * 4 + 2] = Math.round(N[i * 3 + 2] * 32767); }
    g.setAttribute('normal', new THREE.BufferAttribute(richtung, 4, true));
    if (mitStoff) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (art === 'matt') {
      const k = new Int16Array(n * 2), [hoch, br] = opt.traufe ?? [0, 0]; // Zentimeter unter der Kante, Tausendstel quer dazu
      for (let i = 0; i < n; i++) { k[i * 2] = opt.traufe ? Math.round((hoch - P[i * 3 + 1]) * 100) : 30000; k[i * 2 + 1] = br ? Math.round(quer[i] * br * 2000) : 0; }
      g.setAttribute('kante', new THREE.BufferAttribute(k, 2));
    }
    // Fassadenfenster werfen auch Schatten: Von außen sind die Räume ausgeblendet, sonst scheint die Sonne durchs ganze Haus und malt Fenster auf den Schnee
    const schatten = (opt.schatten ?? true) && (matt || (art === 'scheibe' && this.zone === 'aussen'));
    let zone = this.zone;
    if (art === 'mast') weite = ''; // wenige Dreiecke: ein einziges Netz für alle Masten
    else if (zone === 'aussen') {
      const zelle = weite ? ZELLE : ZELLE * 3;
      zone += `:${Math.floor((bb.min.x + bb.max.x) / 2 / zelle)}:${Math.floor((bb.min.z + bb.max.z) / 2 / zelle)}`;
      // Was dünner als 14 cm ist (Pfosten, Latten, Fensterrahmen) oder kleiner als 40 cm, ist aus der Ferne kaum größer als ein Bildpunkt
      const [, d1, d2] = [bb.max.x - bb.min.x, hoehe, bb.max.z - bb.min.z].sort((a, b) => a - b); if (!weite && art === 'matt' && (d1 < 0.14 || d2 < 0.4)) weite = 'nah';
    } else {
      weite = '';
      // Kleine Dinge in den Räumen kommen feldweise in eigene Netze: Gezeichnet wird nur, was im Blickfeld liegt und groß genug zu sehen ist (siehe index.ts)
      const r = art === 'innen' || art === 'leucht' ? RAEUME[zone] : undefined, gross = Math.max(bb.max.x - bb.min.x, hoehe, bb.max.z - bb.min.z);
      if (this.nur) { if (schwer || gross < KLEIN[KLEIN.length - 1]) zone += `:0:0:${KLEIN.findIndex((g) => gross < g)}:${schwer}`; }
      else if (r && (schwer || gross < KLEIN[KLEIN.length - 1])) {
        const feld = (m: number, a: number, e: number) => { const z = Math.max(1, Math.round((e - a) / FELD)); return Math.min(z - 1, Math.max(0, Math.floor((m - a) / (e - a) * z))); };
        zone += `:${feld((bb.min.x + bb.max.x) / 2, r[0][0], r[1][0])}:${feld((bb.min.z + bb.max.z) / 2, r[0][2], r[1][2])}:${KLEIN.findIndex((g) => gross < g)}:${schwer}`;
      }
    }
    const k = `${zone}|${art}|${schatten ? 1 : 0}|${weite}`;
    let l = this.stapel.get(k);
    if (!l) this.stapel.set(k, (l = []));
    l.push(g);
  }

  /** Verschmilzt alles; danach sind die Netze in Gruppen je Zone abgelegt. Macht kurze Pausen, damit der Browser die Einzelteile dazwischen wegräumen kann. */
  async fertig(): Promise<Map<string, THREE.Group>> {
    const zonen = new Map<string, THREE.Group>();
    kontaktSchatten(this.stapel, this.saetze);
    let menge = 0;
    // Fernfassungen: je 4 x 4 Kacheln ein Netz, sonst kostet jede Kachel einen eigenen Zeichenaufruf. Die einzelnen Kacheln bleiben als Bereiche darin schaltbar (stelle in index.ts)
    const teile = new Map<string, Bereich[]>();
    for (const [k, geos] of [...this.stapel]) {
      const [zone, art, s, weite] = k.split('|'); if (weite !== 'fern') continue;
      const [name, x, z] = zone.split(':'), gross = `${name}:${Math.floor(+x / 4)}:${Math.floor(+z / 4)}|${art}|${s}|fern+`;
      let l = this.stapel.get(gross), b = teile.get(gross); if (!l || !b) { this.stapel.set(gross, (l = [])); teile.set(gross, (b = [])); }
      const vor = b[b.length - 1]; b.push({ x: +x * ZELLE, z: +z * ZELLE, start: vor ? vor.start + vor.zahl : 0, zahl: geos.reduce((n, g) => n + g.index!.count, 0) });
      for (const g of geos) l.push(g); this.stapel.delete(k);
    }
    for (const [k, geos] of this.stapel) {
      const [zone, art, s, weite] = k.split('|');
      const name = zone.split(':')[0], gruppe = (n: string) => { let g = zonen.get(n); if (!g) { g = new THREE.Group(); g.name = n; zonen.set(n, g); this.gruppe.add(g); } return g; };
      const netz = new THREE.Mesh(verschmelze(geos), art === 'innen' ? this.innenMaterial(name) : this.material[art as Exclude<Art, 'innen'>]);
      geos.forEach((x) => x.dispose()); geos.length = 0; gibFrei(netz.geometry); // die Einzelteile gleich vergessen, sonst liegt am Ende alles doppelt im Speicher
      this.stapel.delete(k); menge += netz.geometry.getAttribute('position').count; if (menge > 150000) { menge = 0; await new Promise((r) => setTimeout(r, 0)); }
      netz.name = art; if (/^(innen|satz)-/.test(zone) && zone.includes(':')) { const q = zone.split(':'); netz.userData.klein = +q[3] < 0 ? KLEIN.length : +q[3]; netz.userData.fassung = q[4]; }
      if (teile.has(k)) { netz.userData.weite = 'fern'; netz.userData.bereiche = teile.get(k); (netz as THREE.Mesh).material = [netz.material as THREE.Material]; netz.geometry.addGroup(0, Infinity, 0); }
      else if (weite) { netz.userData.weite = weite; netz.userData.kachel = zone.split(':').slice(1).map((x) => +x * ZELLE); }
      netz.castShadow = s === '1';
      netz.receiveShadow = art === 'matt' || art === 'mast';
      if (art === 'glas') netz.renderOrder = 2;
      netz.matrixAutoUpdate = false;
      // Möbelsatz: ein Netz je Platz, alle mit derselben Geometrie
      if (name.startsWith('satz-')) for (const { zone: wo, m, merk } of this.saetze.get(name.slice(5))!) { const k = new THREE.Mesh(netz.geometry, art === 'innen' ? this.innenMaterial(wo) : netz.material); k.name = art; Object.assign(k.userData, netz.userData, { merk }); k.renderOrder = netz.renderOrder; m.decompose(k.position, k.quaternion, k.scale); gruppe(wo).add(k); }
      else gruppe(name).add(netz);
    }
    this.stapel.clear();
    return zonen;
  }
}

/** Wie mergeGeometries, aber ohne Zwischenlisten: jedes Feld wird einmal in der richtigen Größe angelegt */
function verschmelze(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = geos.reduce((s, x) => s + x.getAttribute('position').count, 0), m = geos.reduce((s, x) => s + x.index!.count, 0);
  for (const [name, a] of Object.entries(geos[0].attributes) as [string, THREE.BufferAttribute][]) {
    const feld = new (a.array.constructor as new (n: number) => THREE.TypedArray)(n * a.itemSize); let o = 0;
    for (const x of geos) { const b = x.getAttribute(name) as THREE.BufferAttribute; feld.set(b.array.length === b.count * b.itemSize ? b.array : b.array.subarray(0, b.count * b.itemSize), o); o += b.count * b.itemSize; }
    if (name !== 'farbStoff') { g.setAttribute(name, new THREE.BufferAttribute(feld, a.itemSize, a.normalized)); continue; }
    const paar = new THREE.InterleavedBuffer(feld, 4);
    g.setAttribute('color', new THREE.InterleavedBufferAttribute(paar, 3, 0, true)); g.setAttribute('stoff', new THREE.InterleavedBufferAttribute(paar, 1, 3));
  }
  const ix = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let o = 0, v = 0;
  for (const x of geos) { const q = x.index!.array, z = x.index!.count; for (let i = 0; i < z; i++) ix[o++] = q[i] + v; v += x.getAttribute('position').count; }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}

/** Reproduzierbarer Zufall, damit die Welt bei jedem Laden gleich aussieht. */
export function pseudoZufall(saat: number): () => number {
  let s = saat >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Fläche mit gezeichnetem Inhalt (Schilder, Plakate, Tafeln). */
export function bildflaeche(b: number, h: number, zeichne: (g: CanvasRenderingContext2D, w: number, h: number) => void, px = 256): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(b * px); c.height = Math.round(h * px);
  const max = 1024 / Math.max(c.width, c.height);
  if (max < 1) { c.width = Math.round(c.width * max); c.height = Math.round(c.height * max); }
  zeichne(c.getContext('2d')!, c.width, c.height);
  const tex = insLager(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(b, h), belege(new THREE.MeshLambertMaterial({ map: tex }), { art: 'beide', stoff: null, welt: true }));
}

const blaetter = new Map<number, THREE.DataTexture>(), wartend: (() => void)[] = [];
let malt = false;
const maleNaechstes = () => { const f = wartend.shift(); if (!f) { malt = false; return; } malt = true; f(); setTimeout(maleNaechstes, 24); };
/**
 * Wie bildflaeche, aber gezeichnet wird erst, wenn das Bild zum ersten Mal in Sicht kommt, und nur eines auf einmal.
 * Bis dahin zeigt die Fläche die Papierfarbe. Spart Ladezeit und Speicher für Räume, die niemand besucht.
 */
export function bildSpaeter(b: number, h: number, zeichne: (g: CanvasRenderingContext2D, w: number, h: number) => void, px = 256, papier = 0xf3eee2, geo?: THREE.BufferGeometry, vorher?: () => Promise<void>): THREE.Mesh {
  let leer = blaetter.get(papier);
  if (!leer) { leer = new THREE.DataTexture(new Uint8Array([papier >> 16, (papier >> 8) & 255, papier & 255, 255]), 1, 1); leer.colorSpace = THREE.SRGBColorSpace; leer.needsUpdate = true; blaetter.set(papier, leer); }
  const m = new THREE.MeshLambertMaterial({ map: leer }), n = new THREE.Mesh(geo ?? new THREE.PlaneGeometry(b, h), belege(m, { art: 'beide', stoff: null, welt: true })), nichts = n.onBeforeRender;
  n.onBeforeRender = () => {
    n.onBeforeRender = nichts;
    const los = () => { wartend.push(() => {
      const c = document.createElement('canvas'), k = Math.min(1, 1024 / (Math.max(b, h) * px));
      c.width = Math.round(b * px * k); c.height = Math.round(h * px * k); zeichne(c.getContext('2d')!, c.width, c.height);
      const t = insLager(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = t; sofort(t);
    });
    if (!malt) { malt = true; setTimeout(maleNaechstes, 0); } };
    if (vorher) void vorher().then(los); else los();
  };
  return n;
}

export const SCHRIFT = '"Bricolage Grotesque Variable", system-ui, sans-serif';

/** Beschriftetes Schild. Erste Zeile groß, weitere kleiner. */
export function schild(zeilen: string[], b: number, h: number, hinter = '#17324a', vorne = '#fdf8ee'): THREE.Mesh {
  return bildflaeche(b, h, (g, w, hh) => {
    g.fillStyle = hinter; g.fillRect(0, 0, w, hh);
    g.fillStyle = vorne; g.textAlign = 'center'; g.textBaseline = 'middle';
    const zh = hh / (zeilen.length + 0.5);
    zeilen.forEach((z, i) => {
      let gr = Math.round(zh * (i === 0 ? 0.72 : 0.5));
      const f = () => { g.font = `${i === 0 ? 700 : 500} ${gr}px ${SCHRIFT}`; };
      f();
      while (g.measureText(z).width > w * 0.9 && gr > 8) { gr -= 2; f(); }
      g.fillText(z, w / 2, zh * (i + 0.76));
    });
  });
}
