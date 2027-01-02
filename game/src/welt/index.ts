// Setzt die Spielwelt zusammen und zeigt immer nur, was man von hier aus sehen kann.

import * as THREE from 'three';
import type { Pforte } from '../kern/pforte';
import { ladeScans } from './scans';
import type RAPIER from '@dimforge/rapier3d-compat';
import { vereinfacherDa } from '../kern/vereinfache';
import { Bauer, FERN, RAEUME, ZELLE, type Bereich } from './bauer';

/** Je Grafikstufe (niedrig, mittel, hoch): bis zu welcher Entfernung draußen alle Einzelheiten zu sehen sind, und Faktor für KLEIN_WEITE */
const WEITE_NAH = [5, 12, FERN], KLEIN_MASS = [0.7, 1, 1.4];
/** Bis zu welcher Entfernung (m) kleine Dinge der Größenklassen aus KLEIN gezeichnet werden: darunter sind sie nur mehr ein paar Bildpunkte groß */
const KLEIN_WEITE = [9, 20, 45, Infinity], FEIN_WEITE = 7;
import { baueDachhof } from './dachhof';
import { Himmel } from './himmel';
import { baueGebaeude } from './gebaeude';
import { haeppchen, luft } from '../kern/luft';
import { baueInnen } from './innen';
import { baueUmgebung, ladeDraussen } from './umgebung';
import { vorabGruppe } from './vorab';
import { Leben } from './leben';
import { Raumlicht } from './licht';
import { uhrZeiger } from './moebel';
import { uhrzeit } from '../kern/stand';
import { raumImErdgeschoss } from './erdgeschoss';
import { HAUS_O, imDachhof, imHaus, OG2, stockwerk } from './masse';
import { ECKEN, ECKRAUM, HOEHE, imVieleck, RAUM, raumImPlan, RAUMPLAN, TUER_NAH, TUER_WEIT } from './raumplan';
import { festsetzen } from './matrizen';
import { gemeinsam, ladeStoffe, spurenAn } from './stoffe';

export interface Welt {
  himmel: Himmel;
  leben: Leben;
  zonen: Map<string, THREE.Group>;
  /** Blendet aus, was von der Kamera aus nicht zu sehen ist. figurY: Boden der Figur, der die Kamera folgt; sie bleibt damit im selben Stockwerk, auch wenn die Kamera hoch steht. */
  sichtbarkeit: (kamera: THREE.Vector3, figurY?: number) => void;
  /** Raumlicht und Spiegelungen nachführen (einmal pro Bild, vor dem Zeichnen). */
  licht: (sofort?: boolean) => void;
  /** Gibt Auskunft, ob noch Grafikprogramme fehlen: Ein Spiegelbild mit Lücken wird wiederholt */
  pforte?: Pforte;
  /** Im Raum hat sich das Licht geändert: Spiegelbilder neu aufnehmen */
  lichtNeu: () => void;
  spiegelung: (an: boolean) => void;
  /** Wie weit kleine Dinge zu sehen sind: 0 niedrig, 1 mittel, 2 hoch */
  detail: (stufe: number) => void;
  /** Könnte man etwas an dieser Stelle gerade sehen? (für Figuren und Stationen) */
  zeigt: (p: THREE.Vector3) => boolean;
  /** Gehört diese Stelle zu einem Raum, der gerade gezeichnet wird? (für Tafeln und andere feste Dinge) */
  offen: (p: THREE.Vector3) => boolean;
  /** Ist Sonnenlicht im Bild, braucht es also eine Schattenkarte? */
  readonly schatten: boolean;
}

const OSTEN = ['verteiler', 'speise', 'bibliothek'], WESTEN = ['verteilerw', 'klassew', 'klassen'];
const UNTEN = ['mehrzweck', 'klasse'], ECK1 = ECKEN.filter((e) => e.stock === 1).map((e) => e.id), ECK2 = ECKEN.filter((e) => e.stock === 2).map((e) => e.id);

/** In welchem Raum steht die Kamera? */
export function raumBei(x: number, y: number, z: number): string {
  if (imDachhof(x, y, z)) return 'dachhof';
  if (!imHaus(x, y, z)) return 'aussen';
  const s = stockwerk(y), a = Math.abs(x);
  if (z > 57) return a < 10.25 ? 'trakt' : x < 0 ? 'turnsaal' : 'turnsaal2';
  if (y > OG2 - 0.5 && a > HAUS_O.x0 - 0.1 && a < 8.95 && z > HAUS_O.z0 && z < HAUS_O.z1) return 'stiege';
  if (s === 0) {
    for (const e of ECKRAUM) if (e.s * x > 0 && imVieleck(x, z, e.p)) return e.id;
    const n = (z < 10 && raumImErdgeschoss(x, z)) || raumImPlan(0, x, z); if (n && !ECKRAUM.some((e) => e.id === n)) return n;
    if (z > 37.2) return 'gang';
  } else { const n = raumImPlan(s, x, z); if (n) return n; return s === 1 ? 'galerie' : 'stock2'; }
  if (z < 9) return 'halle';
  if (a > 13.95) for (const [n, [mi, ma]] of Object.entries(RAEUME)) if (x > mi[0] - 0.2 && x < ma[0] + 0.2 && z > mi[2] - 0.8 && z < ma[2] + 0.8 && y > mi[1] - 0.6 && y < ma[1] + 0.4 && UNTEN.includes(n.slice(6))) return n.slice(6);
  return 'atrium';
}

/** Was man von hier aus sehen kann. Räume mit Flügeltür kommen dazu, solange ihre Tür offen steht (baueWelt). */
export function sichtVon(raum: string, k: THREE.Vector3): string[] {
  const HAUS = ['halle', 'atrium', 'galerie', 'stiege', 'gang'], amLoch = Math.abs(k.x) > 7 && k.z > 15 && k.z < 28.5;
  switch (raum) {
    case 'aussen': {
      const d = Math.hypot(Math.max(0, Math.abs(k.x) - 24), Math.max(0, -k.z, k.z - 84));
      if (k.y > 30) return ['aussen', 'dachhof']; // der Blick von oben (spiel/ueberblick.ts)
      if (d > 60) return ['aussen'];
      return ['aussen', ...(k.z < 1 ? ['halle', 'atrium', 'galerie'] : []), ...(k.z < 12 && k.x > 9 ? OSTEN : []), ...(k.z < 12 && k.x < -9 ? WESTEN : []), ...(k.z > 34 && k.z < 60 && Math.abs(k.x) > 13 ? ['gang'] : []), ...(k.z > 82 ? ['trakt'] : []), ...(k.y > 9 ? ['dachhof'] : [])];
    }
    case 'dachhof': return ['dachhof', 'stock2', 'e2no', 'e2nw', 'e2so', 'e2sw', ...(Math.abs(k.z - 16) < 3.5 ? ['klasse2'] : []), ...(Math.abs(k.z - 28.5) < 5.5 ? ['klasse3'] : []), ...(k.y > 11 ? ['aussen'] : [])];
    case 'halle': return ['aussen', ...HAUS, ...(Math.abs(k.x) < 3 ? ['trakt'] : []), ...(k.z > 5 ? UNTEN : []), ...(k.z > 5.5 && k.x > -7 ? OSTEN : []), ...(k.z > 5.5 && k.x < 7 ? WESTEN : [])];
    case 'verteiler': return [...OSTEN, 'mehrzweck', 'halle', 'atrium', 'galerie', 'stiege', 'aussen'];
    case 'verteilerw': return [...WESTEN, 'halle', 'atrium', 'galerie', 'stiege', 'aussen'];
    case 'speise': case 'bibliothek': return [...OSTEN, 'halle', 'mehrzweck', 'aussen'];
    case 'klassew': case 'klassen': return [...WESTEN, 'halle', 'aussen'];
    case 'mehrzweck': return ['mehrzweck', 'atrium', 'galerie', 'stiege', ...(k.z < 14 ? [...OSTEN, 'halle'] : [])];
    case 'atrium': return [...HAUS, ...ECK1, ...UNTEN, ...(Math.abs(k.x) < 8 && k.z > 12 ? ['trakt'] : []), ...(k.z < 26 || k.x < 4 ? OSTEN.slice(0, k.z < 15 ? 3 : 1) : []), ...(k.z < 26 || k.x > -4 ? WESTEN.slice(0, k.z < 15 ? 3 : 1) : []), ...(Math.abs(k.x) < 7.2 ? ['aussen'] : [])];
    case 'gang': return [...HAUS, 'e1no', 'e1nw', 'klasse', 'trakt', 'aussen'];
    case 'trakt': return ['trakt', 'gang', 'aussen', 'atrium', 'galerie', ...(Math.abs(k.z - 71.7) < 9 ? ['turnsaal', 'turnsaal2'] : [])];
    case 'turnsaal': case 'turnsaal2': return ['trakt', ...(Math.abs(k.z - 71.7) < 3.5 ? ['turnsaal', 'turnsaal2'] : [raum])];
    case 'galerie': return [...HAUS, 'verteiler', 'verteilerw', ...UNTEN, ...ECK1, ...(amLoch ? ['stock2'] : [])];
    case 'stiege': return ['stiege', 'stock2', 'galerie', 'atrium', 'dachhof'];
    case 'stock2': return ['stock2', 'dachhof', 'stiege', 'klasse2', 'klasse3', ...ECK2, ...(amLoch ? ['galerie', 'atrium'] : [])];
  }
  if (raum.startsWith('e1')) return [...ECK1, 'galerie', 'atrium', 'stiege', ...(raum === 'e1no' ? ['sekretariat'] : [])];
  if (raum.startsWith('e2')) return [...ECK2, 'stock2', 'dachhof', 'stiege'];
  if (raum === 'sekretariat') return [raum, 'e1no', 'galerie'];
  const flur = RAUM.get(raum)?.tuer?.flur;
  if (!flur || flur === 'atrium') return [raum, 'atrium', 'galerie', 'stiege', 'halle', ...(k.z > 22 ? ['gang'] : [])]; // durch die offene Klassentür sieht man bis in den Südgang, sonst stand dort Himmel
  if (flur === 'galerie') return [raum, 'galerie', 'atrium', 'stiege'];
  if (flur === 'stock2') return [raum, 'stock2', 'dachhof', 'stiege'];
  if (flur === 'gang') return [raum, 'gang', 'atrium', 'galerie', 'aussen'];
  if (flur === 'halle') return [raum, 'halle', 'atrium', 'galerie'];
  return [raum, flur, flur.startsWith('e2') ? 'stock2' : 'galerie'];
}

/** So viele Rundumbilder bleiben gleichzeitig im Speicher, die ältesten fallen heraus */
const BILDER_MAX = matchMedia('(pointer: coarse)').matches ? 14 : 26;

export async function baueWelt(szene: THREE.Scene, physik: RAPIER.World, renderer: THREE.WebGLRenderer, melde: (a: number) => void, vorab?: (himmel: Himmel, gruppe: THREE.Group) => void): Promise<Welt> {
  // Der Balken zeigt Aufbau und Geladenes zusammen: Sonst steht er bei langsamem Netz, bis das Raumlicht da ist
  let gebaut = 0, licht = 0, texturen = 0;
  const zeigeStand = () => melde(gebaut * 0.45 + licht * 0.3 + texturen * 0.25), laden = (a: number) => { gebaut = a; zeigeStand(); };
  const stoffe = ladeStoffe(renderer, (a) => { texturen = a; zeigeStand(); }); // läuft nebenher
  const raumlicht = new Raumlicht();
  const bauer = new Bauer(szene, physik);
  const himmel = new Himmel(szene, bauer, renderer);
  vorab?.(himmel, vorabGruppe(bauer));
  // Raumlicht, Karte und Luftbild laden nebenher, gebaut wird sofort
  const lichtDa = raumlicht.lade((a) => { licht = a; zeigeStand(); }), draussenDa = ladeDraussen(), scansDa = ladeScans();
  const pause = () => new Promise((r) => setTimeout(r, 0)); // der Ladebalken soll sich bewegen
  laden(0.1); await vereinfacherDa; await pause();
  baueGebaeude(bauer);
  laden(0.25); await scansDa; await pause();
  const schilder = await haeppchen(baueInnen(bauer, szene));
  let oberlicht!: THREE.Mesh;
  bauer.in('dachhof', 'matt', () => { oberlicht = baueDachhof(bauer, himmel); });
  laden(0.55); await pause();
  const draussen = await baueUmgebung(bauer, physik, himmel, renderer, draussenDa);
  himmel.beiWeite = draussen.schattenWeit;
  await lichtDa;
  laden(0.85);
  const zonen = await bauer.fertig(); await luft();
  zonen.get('dachhof')!.add(oberlicht);
  zonen.get('aussen')!.add(draussen.gruppe);
  const leben = new Leben(szene); await haeppchen(leben.baue()); const zeiger = uhrZeiger(); let zeigerUhr = 0; szene.add(zeiger.netz);
  himmel.setze();

  // Undurchsichtiges im Haus zuerst nur in die Tiefe zeichnen: Verdecktes kostet dann nichts mehr. Nur auf PC-Grafikkarten: Handys, Tablets und
  // Apple-Rechner zeichnen in Kacheln und sortieren Verdecktes selbst aus. Am iPhone rundete der zweite Durchgang die Tiefe zudem anders als der
  // erste, Boden und Decke fielen in Kacheln durch den eigenen Tiefentest und blieben schwarz.
  const kachelweise = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 || /^Apple/.test(navigator.vendor) || /Mac|iP(hone|ad|od)|Android/.test(navigator.userAgent);
  const tiefe = new THREE.MeshBasicMaterial({ colorWrite: false });
  tiefe.onBeforeCompile = (s) => { s.vertexShader = 'invariant gl_Position;\n' + s.vertexShader; }; // beide Durchgänge müssen auf das letzte Bit gleich rechnen (siehe KOPF_V in stoffe.ts)
  if (!kachelweise) for (const [n, g] of zonen) if (n.startsWith('innen-')) for (const m of [...g.children] as THREE.Mesh[]) if (m.name === 'innen' && m.userData.klein === undefined && !m.userData.merk) { const t = new THREE.Mesh(m.geometry, tiefe); t.position.copy(m.position); t.quaternion.copy(m.quaternion); t.name = 'tiefe'; t.renderOrder = -10; t.matrixAutoUpdate = false; g.add(t); }
  const kacheln: [THREE.Mesh, THREE.Box3][] = [];
  for (const m of zonen.get('aussen')!.children as THREE.Mesh[]) if (m.isMesh && m.geometry) { m.geometry.computeBoundingBox(); kacheln.push([m, m.geometry.boundingBox!]); }
  festsetzen(bauer.gruppe); for (const g of schilder.values()) festsetzen(g); // hier bewegt sich nichts mehr
  // ---------- Flügeltüren: gehen auf, wenn jemand davor steht, und fallen wieder zu ----------
  const blaetter = RAUMPLAN.filter((r) => r.tuer && !r.offen).map((r) => ({ id: r.id, t: r.tuer!, y: HOEHE[r.stock], stock: r.stock, soll: false, auf: 0, netze: (zonen.get(`innen-${r.tuer!.flur}`)?.children ?? []).filter((m) => m.userData.merk === r.id) as THREE.Mesh[] }));
  const HOCH = new THREE.Vector3(0, 1, 0); let tuerZeit = 0;
  const tueren = (k: THREE.Vector3, stock: number, drin: string, sofort: boolean) => {
    const jetzt = performance.now(), dt = sofort ? 9 : Math.min(0.1, (jetzt - tuerZeit) / 1000); tuerZeit = jetzt;
    for (const d of blaetter) {
      d.soll = d.stock === stock && (d.id === drin || Math.hypot(k.x - d.t.x, k.z - d.t.z) < (d.soll ? TUER_WEIT : TUER_NAH));
      const auf = d.soll ? Math.min(1, d.auf + dt * 2.6) : Math.max(0, d.auf - dt * 1.4); if (auf === d.auf) continue; d.auf = auf;
      const w = d.t.n - 1.62 * auf * auf * (3 - 2 * auf); for (const m of d.netze) { m.quaternion.setFromAxisAngle(HOCH, w); m.updateMatrix(); m.matrixWorld.copy(m.matrix); }
    }
  };
  let letzter = 0, schatten = true, drinnen = false, feinheit = 1;
  /**
   * Vom Vorplatz aus verdeckt das Haus den Garten, den Teich und die halbe Umgebung dahinter. Weg bleibt, was ganz im Sichtschatten der
   * Vorderseite liegt und niedriger ist als das Dach. 4,8 m Spielraum an den Ecken, weil nur alle 4 m neu gerechnet wird. Über die Ebenen (layers),
   * damit sich das nicht mit den anderen Schaltern für visible in die Quere kommt.
   */
  const verdeckbar: [THREE.Object3D, THREE.Box3][] = [], ECKE = new THREE.Vector2(29, 6);
  zonen.get('aussen')!.updateMatrixWorld(true);
  zonen.get('aussen')!.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
    if (bb.min.z > 12 && bb.max.y < 12 && Number.isFinite(bb.min.x + bb.max.z)) verdeckbar.push([m, bb]);
  });
  const verdecke = (k: THREE.Vector3 | null) => {
    for (const [m, bb] of verdeckbar) {
      let weg = !!k; if (k) for (const x of [bb.min.x, bb.max.x]) for (const z of [bb.min.z, bb.max.z]) { const t = (z - k.z) / (ECKE.y - k.z); if (x < k.x + (-ECKE.x - k.x) * t || x > k.x + (ECKE.x - k.x) * t) weg = false; }
      if (weg) m.layers.disable(0); else m.layers.enable(0);
    }
  };
  const weiteOrt = new THREE.Vector3(1e6, 0, 0), nahDran = new Map<number, boolean>();
  /** Welche Kacheln im Freien sind sichtbar, und in welcher Fassung (nah mit allen Einzelheiten, fern einfach)? */
  const stelle = () => {
    let anders = false; const FERN = drinnen ? 12 : WEITE_NAH[feinheit], fertig = new Set<number>();
    // Raster statt Umriss, damit beide Fassungen einer Kachel am selben Ort umschalten; 6 m Spielraum gegen Hin und Her
    const istNah = (x: number, z: number) => {
      const k = x * 10007 + z; if (fertig.has(k)) return nahDran.get(k)!; fertig.add(k);
      const nah = Math.hypot(Math.max(0, x - weiteOrt.x, weiteOrt.x - x - ZELLE), Math.max(0, z - weiteOrt.z, weiteOrt.z - z - ZELLE)) < (nahDran.get(k) ? FERN + 6 : FERN); nahDran.set(k, nah); return nah;
    };
    for (const [m, bb] of kacheln) {
      let an = letzter === 0 || (letzter === 1 ? bb.min.z < 3 : letzter === 2 ? bb.max.z > 82 : bb.min.z < 84 || bb.min.x < -30 || bb.max.x > 30);
      const w = m.userData.weite as string | undefined;
      if (w === 'nah') { const [x, z] = m.userData.kachel as [number, number]; an = an && istNah(x, z); }
      else if (w && an) { // Nur die Bereiche zeichnen, die gerade nicht in der nahen Fassung stehen; was zusammenhängt, in einem Zug
        const gr: { start: number; count: number; materialIndex: number }[] = []; let ende = -1;
        for (const b of m.userData.bereiche as Bereich[]) if (!istNah(b.x, b.z)) { if (b.start === ende) gr[gr.length - 1].count += b.zahl; else gr.push({ start: b.start, count: b.zahl, materialIndex: 0 }); ende = b.start + b.zahl; }
        const alt = m.geometry.groups; if (alt.length !== gr.length || gr.some((q, n) => q.start !== alt[n].start || q.count !== alt[n].count)) { m.geometry.groups = gr; anders = true; }
        an = gr.length > 0;
      }
      if (m.visible !== an) { m.visible = an; anders = true; }
    }
    verdecke(letzter === 3 ? weiteOrt : null);
    if (anders) himmel.schattenNeu = true;
  };

  // Kleine Dinge in den Räumen: ab welcher Entfernung zum Feld sie wegbleiben, je Größenklasse (KLEIN). In der hohen Stufe weiter weg
  const kleine: { m: THREE.Mesh; bb: THREE.Box3; g: number; f: string }[] = [], kleinOrt = new THREE.Vector3(1e6, 0, 0);
  for (const g of zonen.values()) for (const m of g.children as THREE.Mesh[]) if (m.userData.klein !== undefined) { m.geometry.computeBoundingBox(); kleine.push({ m, bb: m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld), g: m.userData.klein, f: m.userData.fassung }); }
  const stelleKleine = () => { for (const { m, bb, g, f } of kleine) { const d = bb.distanceToPoint(kleinOrt), w = KLEIN_WEITE[g] * KLEIN_MASS[feinheit]; m.visible = d < (m.visible ? w + 1.5 : w) && (!f || (f === 'nah') === d < FEIN_WEITE * KLEIN_MASS[feinheit]); } };

  // ---------- Sichtbarkeit ----------
  const letzteKamera = new THREE.Vector3(), tuerOrt = new THREE.Vector3(1e6, 0, 0);
  let raum = '', sichtbar = new Set<string>();
  const zeige = (an: Set<string>) => {
    // Der Treppenkopf vertritt den 2. Stock, wenn man nur durch die Öffnung hinaufschaut
    for (const [n, g] of zonen) g.visible = n === 'innen-kopf' ? an.has('galerie') && !an.has('stock2') : an.has(n === 'aussen' || n === 'dachhof' ? n : n.slice(6));
    for (const [n, g] of schilder) g.visible = an.has(n === 'aussen' ? n : n.slice(6));
  };

  // ---------- Spiegelungen ----------
  // Jeder Raum bekommt ein Rundumbild von sich selbst, aufgenommen beim ersten Betreten.
  const bilder = new Map<string, { ziel: THREE.WebGLCubeRenderTarget; stand: number; /** aus der Ferne aufgenommen, Plakate fehlen darauf */ ohne?: boolean }>(); // die Reihenfolge ist zugleich das Alter
  let lichtStand = 1, spiegelAn = true, spiegelTakt = 0;
  /** Laufende Aufnahme: je Bild eine der sechs Seiten, alle zusammen in einem Bild würden sichtbar stocken */
  let aufnahme: { n: string; ziel: THREE.WebGLCubeRenderTarget; kam: THREE.CubeCamera; seite: number; luecken: number } | null = null;
  const nimmAuf = (n: string) => {
    const zone = `innen-${n}`, sp = bauer.spiegel.get(zone);
    if (!sp || !spiegelAn) return false;
    let e = bilder.get(n);
    if (e && ((e.stand === lichtStand && !(e.ohne && n === raum)) || (e.stand < 0 && welt.pforte?.offen))) return false;
    if (!e && bilder.size >= BILDER_MAX) for (const [alt, q] of bilder) if (!sichtbar.has(alt) && alt !== raum) { bauer.spiegel.get(`innen-${alt}`)!.uWuerfel.value = null; q.ziel.dispose(); bilder.delete(alt); break; }
    const neu = !e;
    if (!e) { e = { ziel: new THREE.WebGLCubeRenderTarget(matchMedia('(pointer: coarse)').matches ? 128 : 192, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), stand: 0 }; bilder.set(n, e); }
    e.stand = lichtStand; e.ohne = false;
    // Beim Lichtwechsel entsteht das neue Bild neben dem alten, das bis zuletzt zu sehen bleibt
    const ziel = neu ? e.ziel : e.ziel.clone(), kam = new THREE.CubeCamera(0.1, 400, ziel); kam.position.copy(sp.uKPos.value);
    kam.coordinateSystem = renderer.coordinateSystem; kam.updateCoordinateSystem(); kam.updateMatrixWorld(true);
    aufnahme = { n, ziel, kam, seite: 0, luecken: welt.pforte?.luecken ?? 0 }; naechsteSeite();
    return true;
  };
  const naechsteSeite = () => {
    const a = aufnahme!, sp = bauer.spiegel.get(`innen-${a.n}`)!, an = new Set(sichtVon(a.n, sp.uKPos.value)), alt = gemeinsam.uSpiegelAn.value, sch = renderer.shadowMap.needsUpdate, rt = renderer.getRenderTarget(), wuerfel = sp.uWuerfel.value;
    zeige(an); leben.gruppe.visible = false; for (const q of kleine) q.m.visible = q.f !== 'nah'; gemeinsam.uSpiegelAn.value = 0; renderer.shadowMap.needsUpdate = false; sp.uWuerfel.value = null; // sonst läse der Raum aus dem Bild, in das er gerade gezeichnet wird
    a.ziel.texture.generateMipmaps = a.seite === 5; // die kleineren Stufen erst, wenn alle Seiten da sind
    // Spiegelungen fremder Räume kommen ohne Plakate aus, die gerade nicht oben sind. Sonst holt jede Aufnahme Dutzende Bilder, das Lager räumt sie wieder aus, und es beginnt von vorn
    if (welt.pforte) { welt.pforte.genuegsam = a.n !== raum; welt.pforte.ohneBild = false; }
    renderer.setRenderTarget(a.ziel, a.seite); renderer.render(szene, a.kam.children[a.seite] as THREE.PerspectiveCamera); renderer.setRenderTarget(rt);
    if (welt.pforte) { if (welt.pforte.ohneBild) bilder.get(a.n)!.ohne = true; welt.pforte.genuegsam = false; }
    gemeinsam.uSpiegelAn.value = alt; renderer.shadowMap.needsUpdate = sch; leben.gruppe.visible = true; zeige(sichtbar); stelleKleine(); sp.uWuerfel.value = wuerfel;
    if (++a.seite < 6) return;
    a.ziel.texture.needsPMREMUpdate = true; sp.uWuerfel.value = a.ziel.texture; const e = bilder.get(a.n)!; if (e.ziel !== a.ziel) { e.ziel.dispose(); e.ziel = a.ziel; } if (welt.pforte && welt.pforte.luecken !== a.luecken) e.stand = -1; /* etwas fehlte noch: später noch einmal */ aufnahme = null;
  };

  const tagFarbe = new THREE.Color(), schildWeite = new WeakMap<THREE.Object3D, number>();
  await stoffe;
  let vorrat = ['atrium', 'galerie', 'halle', 'verteiler']; // dorthin gehen alle zuerst: Spiegelbilder schon aufnehmen, solange der Startbildschirm steht
  const welt: Welt = {
    himmel, leben, zonen,
    get schatten() { return schatten; },
    offen: (p) => { const n = raumBei(p.x, p.y + 0.6, p.z); return n === raum || sichtbar.has(n); },
    zeigt: (p) => {
      const n = raumBei(p.x, p.y + 0.6, p.z);
      if (n === raum) return true;
      if (!sichtbar.has(n)) return false;
      return n === 'aussen' ? Math.hypot(p.x - letzteKamera.x, p.z - letzteKamera.z) < 26 && p.z < 1 || raum === 'aussen' : raum === 'aussen' ? p.distanceToSquared(letzteKamera) < 24 * 24 : ['atrium', 'galerie', 'halle', 'verteiler', 'verteilerw', 'gang', 'stock2', 'stiege', 'dachhof', 'trakt', 'turnsaal', 'turnsaal2', ...ECK1, ...ECK2].includes(n) || p.distanceToSquared(letzteKamera) < 14 * 14;
    },
    sichtbarkeit: (k, figurY = Infinity) => {
      draussen.update(k); letzteKamera.copy(k);
      // Schilder und Plakate sind einzelne kleine Netze: Aus der Ferne erkennt man sie nicht, jedes kostet aber einen Zeichenaufruf
      for (const g of schilder.values()) if (g.visible) for (const s of g.children) {
        let w = schildWeite.get(s);
        if (w === undefined) { const geo = (s as THREE.Mesh).geometry; if (geo && !geo.boundingSphere) geo.computeBoundingSphere(); w = (16 + 11 * (geo?.boundingSphere?.radius ?? 3)) ** 2; schildWeite.set(s, w); }
        const e = s.matrixWorld.elements, dx = e[12] - k.x, dy = e[13] - k.y, dz = e[14] - k.z; s.visible = dx * dx + dy * dy + dz * dz < w;
      }
      raum = raumBei(k.x, Math.min(k.y, figurY + 2.2), k.z);
      zeiger.netz.visible = raum !== 'aussen' || (k.z > -30 && k.z < 1 && Math.abs(k.x) < 6); if (zeigerUhr++ % 30 === 0) zeiger.stelle(uhrzeit()); // die große Uhr sieht man auch vom Eingang aus
      const neu = new Set(sichtVon(raum, k)); tueren(k, stockwerk(Math.min(k.y, figurY + 1)), raum, !sichtbar.size || k.distanceToSquared(tuerOrt) > 25); tuerOrt.copy(k);
      for (const d of blaetter) if (d.auf > 0 && neu.has(d.t.flur)) neu.add(d.id);
      if (neu.size !== sichtbar.size || [...neu].some((n) => !sichtbar.has(n))) { sichtbar = neu; zeige(neu); himmel.schattenNeu = true; }
      schatten = neu.has('aussen') || neu.has('dachhof');
      // Von drinnen sieht man durch die Türen nur einen Streifen, vom Vorplatz aus nichts hinter dem Haus
      const drin = raum !== 'aussen' && raum !== 'dachhof', vorne = !drin && k.z < 1 && Math.abs(k.x) < 26 && k.y < 11, streifen = raum === 'gang' ? 0 : drin ? (raum === 'trakt' || raum.startsWith('turnsaal') ? 2 : 1) : vorne ? 3 : 0;
      if (k.distanceToSquared(kleinOrt) > 0.5) { kleinOrt.copy(k); stelleKleine(); }
      if (streifen !== letzter || drin !== drinnen) {
        letzter = streifen; drinnen = drin; himmel.schattenNeu = true; weiteOrt.copy(k); stelle();
      } else if (Math.hypot(k.x - weiteOrt.x, k.z - weiteOrt.z) > 4) { weiteOrt.copy(k); stelle(); }
    },
    lichtNeu: () => { lichtStand++; },
    licht: (sofort) => {
      tagFarbe.copy(himmel.tagFarbe);
      if (raumlicht.setze(himmel.tag, tagFarbe)) lichtStand++;
      const p = welt.pforte; if (!sofort && p?.ausgelassen) return; // erst das Bild selbst, dann seine Spiegelungen
      if (!sofort && p?.langsam && ++spiegelTakt % 3) return; // wo jedes Bild ohnehin lang dauert, nur in jedem dritten eine Seite
      if (aufnahme) { naechsteSeite(); if (!sofort) return; }
      if (sofort) while (aufnahme) naechsteSeite();
      if (nimmAuf(raum) && !sofort) return;
      if (sofort) while (aufnahme) naechsteSeite();
      for (const n of sichtbar) if (n !== 'aussen' && n !== 'dachhof' && nimmAuf(n)) { if (!sofort) return; while (aufnahme) naechsteSeite(); }
      if (!sofort && !p?.offen) while (vorrat.length) if (nimmAuf(vorrat.shift()!)) return;
    },
    detail: (n) => { if (n === feinheit) return; feinheit = n; stelleKleine(); stelle(); },
    spiegelung: (an) => { spiegelAn = an; spurenAn(an); gemeinsam.uSpiegelAn.value = an ? 1 : 0; },
  };
  return welt;
}
