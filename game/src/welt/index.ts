// Setzt die Spielwelt zusammen und zeigt immer nur, was man von hier aus sehen kann.

import * as THREE from 'three';
import { ladeScans } from './scans';
import type RAPIER from '@dimforge/rapier3d-compat';
import { Bauer, FERN, RAEUME, ZELLE } from './bauer';
import { baueDachhof } from './dachhof';
import { Himmel } from './himmel';
import { baueGebaeude } from './gebaeude';
import { baueInnen } from './innen';
import { baueUmgebung, ladeDraussen } from './umgebung';
import { vorabGruppe } from './vorab';
import { Leben } from './leben';
import { Raumlicht } from './licht';
import { uhrZeiger } from './moebel';
import { stunde } from '../kern/stand';
import { raumImErdgeschoss } from './erdgeschoss';
import { imDachhof, imHaus, stockwerk } from './masse';
import { festsetzen } from './matrizen';
import { gemeinsam, ladeStoffe, programmeFertig, spurenAn } from './stoffe';

export interface Welt {
  himmel: Himmel;
  leben: Leben;
  zonen: Map<string, THREE.Group>;
  /** Blendet aus, was von der Kamera aus nicht zu sehen ist. figurY: Boden der Figur, der die Kamera folgt; sie bleibt damit im selben Stockwerk, auch wenn die Kamera hoch steht. */
  sichtbarkeit: (kamera: THREE.Vector3, figurY?: number) => void;
  /** Raumlicht und Spiegelungen nachführen (einmal pro Bild, vor dem Zeichnen). */
  licht: (sofort?: boolean) => void;
  spiegelung: (an: boolean) => void;
  /** Übersetzt die Programme für die Spiegelbilder im Hintergrund. */
  bereiteSpiegel: (k: THREE.Camera) => Promise<void>;
  /** Könnte man etwas an dieser Stelle gerade sehen? (für Figuren und Stationen) */
  zeigt: (p: THREE.Vector3) => boolean;
  /** Gehört diese Stelle zu einem Raum, der gerade gezeichnet wird? (für Tafeln und andere feste Dinge) */
  offen: (p: THREE.Vector3) => boolean;
  /** Ist Sonnenlicht im Bild, braucht es also eine Schattenkarte? */
  readonly schatten: boolean;
}

const OSTEN = ['verteiler', 'speise', 'bibliothek'], WESTEN = ['verteilerw', 'klassew', 'klassen'];
const UNTEN = ['mehrzweck', 'klasse', 'labor', 'musik'], OBEN = ['lehrer', 'direktion', 'sekretariat'];

/** In welchem Raum steht die Kamera? */
export function raumBei(x: number, y: number, z: number): string {
  if (imDachhof(x, y, z)) return 'dachhof';
  if (!imHaus(x, y, z)) return 'aussen';
  const s = stockwerk(y), a = Math.abs(x);
  if (z > 57) return 'turnsaal';
  if (z > 37.2 && s === 0) return 'gang';
  if (s === 0 && z < 10) { const n = raumImErdgeschoss(x, z); if (n) return n; }
  if (z < 9) return 'halle';
  if (a > 13.95) for (const [n, [mi, ma]] of Object.entries(RAEUME)) if (x > mi[0] - 0.2 && x < ma[0] + 0.2 && z > mi[2] - 0.8 && z < ma[2] + 0.8 && y > mi[1] - 0.6 && y < ma[1] + 0.4 && !/atrium|galerie|stock2|halle|gang|verteiler/.test(n)) return n.slice(6);
  return s === 0 ? 'atrium' : s === 1 ? 'galerie' : 'stock2';
}

export function sichtVon(raum: string, k: THREE.Vector3): string[] {
  switch (raum) {
    case 'aussen': {
      const d = Math.hypot(Math.max(0, Math.abs(k.x) - 24), Math.max(0, -k.z, k.z - 84));
      if (d > 60) return ['aussen'];
      return ['aussen', ...(k.z < 1 ? ['halle', 'atrium', 'galerie'] : []), ...(k.z < 12 && k.x > 9 ? OSTEN : []), ...(k.z < 12 && k.x < -9 ? WESTEN : []), ...(k.z > 34 && k.z < 60 && Math.abs(k.x) > 13 ? ['gang'] : []), ...(k.z > 82 ? ['turnsaal'] : []), ...(k.y > 9 ? ['dachhof'] : [])];
    }
    case 'dachhof': return ['dachhof', 'stock2', ...(Math.abs(k.z - 16) < 3.5 ? ['klasse2'] : []), ...(Math.abs(k.z - 28.5) < 5.5 ? ['klasse3'] : []), ...(k.x < -4 ? ['galerie'] : []), ...(k.y > 11 ? ['aussen'] : [])];
    case 'halle': return ['aussen', 'halle', 'atrium', 'galerie', 'gang', ...(k.z > 5 ? UNTEN : []), ...(k.z > 5.5 && k.x > -7 ? OSTEN : []), ...(k.z > 5.5 && k.x < 7 ? WESTEN : [])];
    case 'verteiler': return [...OSTEN, 'mehrzweck', 'halle', 'atrium', 'galerie', 'aussen'];
    case 'verteilerw': return [...WESTEN, 'halle', 'atrium', 'galerie', 'aussen'];
    case 'speise': case 'bibliothek': return [...OSTEN, 'halle', 'mehrzweck', 'aussen'];
    case 'klassew': case 'klassen': return [...WESTEN, 'halle', 'aussen'];
    case 'mehrzweck': return ['mehrzweck', 'atrium', 'galerie', ...(k.z < 14 ? [...OSTEN, 'halle'] : [])];
    case 'atrium': return ['halle', 'atrium', 'galerie', 'gang', ...UNTEN, ...(k.z < 26 || k.x < 4 ? OSTEN.slice(0, k.z < 15 ? 3 : 1) : []), ...(k.z < 26 || k.x > -4 ? WESTEN.slice(0, k.z < 15 ? 3 : 1) : []), ...(Math.abs(k.x) < 7.2 ? ['aussen'] : [])];
    case 'gang': return ['gang', 'atrium', 'galerie', 'klasse', 'musik', ...(Math.abs(k.x) < 9 ? ['turnsaal', 'halle'] : []), 'aussen'];
    case 'turnsaal': return ['turnsaal', 'gang', 'aussen', 'atrium', 'galerie'];
    case 'galerie': return ['galerie', 'atrium', 'halle', 'gang', 'verteiler', 'verteilerw', ...UNTEN, ...OBEN, ...(k.x < -8 ? ['stock2'] : [])];
    case 'stock2': return ['stock2', 'dachhof', 'klasse2', 'klasse3', ...(k.x < -7.4 ? ['galerie'] : []), ...(k.x < -8.5 && k.z > 11 && k.z < 27 ? ['atrium'] : [])];
    case 'klasse2': case 'klasse3': return [raum, 'stock2', 'dachhof'];
    default: return OBEN.includes(raum) ? [raum, 'galerie', 'atrium'] : [raum, 'atrium', 'galerie'];
  }
}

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
  laden(0.1); await pause();
  baueGebaeude(bauer);
  laden(0.25); await scansDa; await pause();
  const schilder = baueInnen(bauer, szene);
  let oberlicht!: THREE.Mesh;
  bauer.in('dachhof', 'matt', () => { oberlicht = baueDachhof(bauer, himmel); });
  laden(0.55); await pause();
  const draussen = await baueUmgebung(bauer, physik, himmel, renderer, draussenDa);
  await lichtDa;
  laden(0.85);
  const zonen = bauer.fertig();
  zonen.get('dachhof')!.add(oberlicht);
  zonen.get('aussen')!.add(draussen.gruppe);
  const leben = new Leben(szene), zeiger = uhrZeiger(); let zeigerUhr = 0; szene.add(zeiger.netz);
  himmel.setze();

  // Undurchsichtiges im Haus zuerst nur in die Tiefe zeichnen: Verdecktes kostet dann nichts mehr
  const tiefe = new THREE.MeshBasicMaterial({ colorWrite: false });
  for (const [n, g] of zonen) if (n.startsWith('innen-')) for (const m of [...g.children] as THREE.Mesh[]) if (m.name === 'innen') { const t = new THREE.Mesh(m.geometry, tiefe); t.name = 'tiefe'; t.renderOrder = -10; t.matrixAutoUpdate = false; g.add(t); }
  const kacheln: [THREE.Mesh, THREE.Box3][] = [];
  for (const m of zonen.get('aussen')!.children as THREE.Mesh[]) if (m.isMesh && m.geometry) { m.geometry.computeBoundingBox(); kacheln.push([m, m.geometry.boundingBox!]); }
  festsetzen(bauer.gruppe); for (const g of schilder.values()) festsetzen(g); // hier bewegt sich nichts mehr
  let letzter = 0, schatten = true;
  const weiteOrt = new THREE.Vector3(1e6, 0, 0), nahDran = new Map<THREE.Mesh, boolean>();
  /** Welche Kacheln im Freien sind sichtbar, und in welcher Fassung (nah mit allen Einzelheiten, fern einfach)? */
  const stelle = () => {
    let anders = false;
    for (const [m, bb] of kacheln) {
      let an = letzter === 0 || (letzter === 1 ? bb.min.z < 3 : letzter === 2 ? bb.max.z > 82 : bb.min.z < 84 || bb.min.x < -30 || bb.max.x > 30);
      const w = m.userData.weite as string | undefined;
      if (w) { // Raster statt Umriss, damit beide Fassungen einer Kachel am selben Ort umschalten; 6 m Spielraum gegen Hin und Her
        const [zx, zz] = m.userData.kachel as [number, number], d = Math.hypot(Math.max(0, zx - weiteOrt.x, weiteOrt.x - zx - ZELLE), Math.max(0, zz - weiteOrt.z, weiteOrt.z - zz - ZELLE));
        const nah = d < (nahDran.get(m) ? FERN + 6 : FERN); nahDran.set(m, nah); an = an && nah === (w === 'nah');
      }
      if (m.visible !== an) { m.visible = an; anders = true; }
    }
    if (anders) himmel.schattenNeu = true;
  };

  // ---------- Sichtbarkeit ----------
  const letzteKamera = new THREE.Vector3();
  let raum = '', sichtbar = new Set<string>();
  const zeige = (an: Set<string>) => {
    // Der Treppenkopf vertritt den 2. Stock, wenn man nur durch die Öffnung hinaufschaut
    for (const [n, g] of zonen) g.visible = n === 'innen-kopf' ? an.has('galerie') && !an.has('stock2') : an.has(n === 'aussen' || n === 'dachhof' ? n : n.slice(6));
    for (const [n, g] of schilder) g.visible = an.has(n === 'aussen' ? n : n.slice(6));
  };

  // ---------- Spiegelungen ----------
  // Jeder Raum bekommt ein Rundumbild von sich selbst, aufgenommen beim ersten Betreten.
  const bilder = new Map<string, { ziel: THREE.WebGLCubeRenderTarget; stand: number }>();
  let lichtStand = 1, spiegelAn = true, spiegelBereit = false;
  /** Laufende Aufnahme: je Bild eine der sechs Seiten, alle zusammen in einem Bild würden sichtbar stocken */
  let aufnahme: { n: string; ziel: THREE.WebGLCubeRenderTarget; kam: THREE.CubeCamera; seite: number } | null = null;
  const nimmAuf = (n: string) => {
    const zone = `innen-${n}`, sp = bauer.spiegel.get(zone);
    if (!sp || !spiegelAn || !spiegelBereit) return false;
    let e = bilder.get(n);
    if (e && e.stand === lichtStand) return false;
    const neu = !e;
    if (!e) { e = { ziel: new THREE.WebGLCubeRenderTarget(192, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), stand: 0 }; bilder.set(n, e); }
    e.stand = lichtStand;
    // Beim Lichtwechsel entsteht das neue Bild neben dem alten, das bis zuletzt zu sehen bleibt
    const ziel = neu ? e.ziel : e.ziel.clone(), kam = new THREE.CubeCamera(0.1, 400, ziel); kam.position.copy(sp.uKPos.value);
    kam.coordinateSystem = renderer.coordinateSystem; kam.updateCoordinateSystem(); kam.updateMatrixWorld(true);
    aufnahme = { n, ziel, kam, seite: 0 }; naechsteSeite();
    return true;
  };
  const naechsteSeite = () => {
    const a = aufnahme!, sp = bauer.spiegel.get(`innen-${a.n}`)!, an = new Set(sichtVon(a.n, sp.uKPos.value)), alt = gemeinsam.uSpiegelAn.value, sch = renderer.shadowMap.needsUpdate, rt = renderer.getRenderTarget(), wuerfel = sp.uWuerfel.value;
    zeige(an); leben.gruppe.visible = false; gemeinsam.uSpiegelAn.value = 0; renderer.shadowMap.needsUpdate = false; sp.uWuerfel.value = null; // sonst läse der Raum aus dem Bild, in das er gerade gezeichnet wird
    a.ziel.texture.generateMipmaps = a.seite === 5; // die kleineren Stufen erst, wenn alle Seiten da sind
    renderer.setRenderTarget(a.ziel, a.seite); renderer.render(szene, a.kam.children[a.seite] as THREE.PerspectiveCamera); renderer.setRenderTarget(rt);
    gemeinsam.uSpiegelAn.value = alt; renderer.shadowMap.needsUpdate = sch; leben.gruppe.visible = true; zeige(sichtbar); sp.uWuerfel.value = wuerfel;
    if (++a.seite < 6) return;
    a.ziel.texture.needsPMREMUpdate = true; sp.uWuerfel.value = a.ziel.texture; const e = bilder.get(a.n)!; if (e.ziel !== a.ziel) { e.ziel.dispose(); e.ziel = a.ziel; } aufnahme = null;
  };

  const tagFarbe = new THREE.Color(), schildWeite = new WeakMap<THREE.Object3D, number>();
  await stoffe;
  return {
    himmel, leben, zonen,
    get schatten() { return schatten; },
    offen: (p) => { const n = raumBei(p.x, p.y + 0.6, p.z); return n === raum || sichtbar.has(n); },
    zeigt: (p) => {
      const n = raumBei(p.x, p.y + 0.6, p.z);
      if (n === raum) return true;
      if (!sichtbar.has(n)) return false;
      return n === 'aussen' ? Math.hypot(p.x - letzteKamera.x, p.z - letzteKamera.z) < 26 && p.z < 1 || raum === 'aussen' : raum === 'aussen' ? p.distanceToSquared(letzteKamera) < 24 * 24 : ['atrium', 'galerie', 'halle', 'verteiler', 'verteilerw', 'gang', 'stock2', 'dachhof', 'turnsaal'].includes(n) || p.distanceToSquared(letzteKamera) < 14 * 14;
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
      zeiger.netz.visible = raum !== 'aussen' || (k.z > -30 && k.z < 1 && Math.abs(k.x) < 6); if (zeigerUhr++ % 30 === 0) zeiger.stelle(stunde()); // die große Uhr sieht man auch vom Eingang aus
      const neu = new Set(sichtVon(raum, k));
      if (neu.size !== sichtbar.size || [...neu].some((n) => !sichtbar.has(n))) { sichtbar = neu; zeige(neu); himmel.schattenNeu = true; }
      schatten = neu.has('aussen') || neu.has('dachhof');
      // Von drinnen sieht man durch die Türen nur einen Streifen, vom Vorplatz aus nichts hinter dem Haus
      const drin = raum !== 'aussen' && raum !== 'dachhof', vorne = !drin && k.z < 1 && Math.abs(k.x) < 26 && k.y < 11, streifen = raum === 'gang' ? 0 : drin ? (raum === 'turnsaal' ? 2 : 1) : vorne ? 3 : 0;
      if (streifen !== letzter) {
        letzter = streifen; himmel.schattenNeu = true; weiteOrt.copy(k); stelle();
      } else if (Math.hypot(k.x - weiteOrt.x, k.z - weiteOrt.z) > 4) { weiteOrt.copy(k); stelle(); }
    },
    licht: (sofort) => {
      tagFarbe.copy(himmel.tagFarbe);
      if (raumlicht.setze(himmel.tag, tagFarbe)) lichtStand++;
      if (aufnahme) { naechsteSeite(); if (!sofort) return; }
      if (sofort) while (aufnahme) naechsteSeite();
      if (nimmAuf(raum) && !sofort) return;
      if (sofort) while (aufnahme) naechsteSeite();
      for (const n of sichtbar) if (n !== 'aussen' && n !== 'dachhof' && nimmAuf(n)) { if (!sofort) return; while (aufnahme) naechsteSeite(); }
    },
    bereiteSpiegel: async (k) => {
      // Rundumbilder brauchen eigene Fassungen der Grafikprogramme. Die entstehen nebenher, während man schon spielt.
      const probe = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), alt = renderer.getRenderTarget();
      renderer.setRenderTarget(probe); renderer.compile(szene, k); renderer.setRenderTarget(alt); probe.dispose();
      await programmeFertig(renderer); spiegelBereit = true;
    },
    spiegelung: (an) => { spiegelAn = an; spurenAn(an); gemeinsam.uSpiegelAn.value = an ? 1 : 0; },
  };
}
