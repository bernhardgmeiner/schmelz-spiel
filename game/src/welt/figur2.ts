// Figuren 3.0: Menschen aus MakeHuman-Teilen (CC0) mit Skelett und echten Bewegungen
// (Universal Animation Library, CC0). Die Dateien liegen in public/figuren und werden
// erst nach dem Start geladen; bis dahin, bei Ladefehlern und auf der niedrigen Stufe
// steht die Baukastenfigur aus figur.ts da. Schnittstelle wie figur.ts, dazu
// rede, zeige, winke, haltung, blickZu. Bau der Dateien: werkzeuge/figuren.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { deinterleaveGeometry, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as alt from './figur';
import { belege } from './stoffe';
import { stand } from '../kern/stand';

export { HAUT, HAAR, JACKE, HOSE, RUCKSACK, FRISUREN, HUETE, SITZ } from './figur';

export interface FigurOpt extends alt.FigurOpt {
  /** Grundkörper (Name der Datei in public/figuren); ohne Angabe wählt die Figur selbst */
  koerper?: string;
  /** Alter in Jahren, grob: bestimmt den Grundkörper, wenn keiner genannt ist */
  alter?: number;
  /** 'w', 'm' oder 'd' (androgyn) für die Wahl des Grundkörpers */
  art?: 'w' | 'm' | 'd';
}
export type Haltung = 'stehen' | 'arme' | 'handy' | 'lehnen';

export interface Figur extends alt.Figur {
  opt: FigurOpt;
  fein: number;
  neu?: Neu;
  /** Zustand, den beide Arten von Figur kennen */
  sitzt?: boolean; sitzhoehe?: number; redet?: boolean; winkt?: number; zeigt?: number; ruhe?: Haltung;
  blick?: THREE.Vector3 | null; spieler?: boolean; weg?: boolean;
}

interface Koerper {
  id: string; info: KoerperInfo; nah: THREE.BufferGeometry; fern: THREE.BufferGeometry; mitSack: THREE.BufferGeometry; mitSackFern: THREE.BufferGeometry;
  haare: Record<string, [THREE.BufferGeometry, THREE.BufferGeometry]>; kittel: [THREE.BufferGeometry, THREE.BufferGeometry] | null; kittelTuch: [THREE.BufferGeometry, THREE.BufferGeometry] | null; wurzel: THREE.Bone; namen: string[]; invers: THREE.Matrix4[]; bind: Record<string, THREE.Quaternion>;
  mat: THREE.Material; clips: Record<string, THREE.AnimationClip>; sitzY: number;
}
interface KoerperInfo { augen?: [number, number, number][]; augenradius?: number; groesse: number; bein: number; becken: [number, number, number]; kopf: number; auge: number; bereiche: { name: string; rahmen: [number, number, number, number] }[]; art: string | null; alter?: number }
interface Neu {
  k: Koerper; modell: THREE.Group; nah: THREE.SkinnedMesh[]; fern: THREE.SkinnedMesh[]; mixer: THREE.AnimationMixer; akt: Record<string, THREE.AnimationAction>; gew: Record<string, number>; zeiten: Record<string, number>;
  b: Record<string, THREE.Bone>; zeit: number; ort: THREE.Vector3; tempo: number; takt: number; abstand: number; gesehen: number; istFern: boolean; gier: number; nick: number; winkMass: number; bild: number;
  blinzel: number; takt0: number; lider: THREE.Mesh[]; sitzQ: Record<string, { basis: THREE.Quaternion; zuletzt: THREE.Quaternion }>;
}

const BASIS = `${import.meta.env.BASE_URL}figuren/`;
const FRISUR: Record<string, string | null> = { kurz: 'short02', locken: 'afro01', lang: 'long01', dutt: 'ponytail01', zopf: 'braid01', tuch: 'tuch', undercut: 'short04', glatze: null, bob: 'bob01', scheitel: 'short03' };
/** Anteil der mittleren Helligkeit, auf den die Texturen beim Bau gebracht wurden */
const GRUND = 0.6;
const FERN_AB = 13;

let verzeichnis: { koerper: Record<string, KoerperInfo> } | null = null;
let bewegung: { becken: [number, number, number]; clips: Record<string, { dauer: number; schleife: boolean; tempo: number }> } | null = null;
let rohClips: THREE.AnimationClip[] = [];
let haarMat: THREE.Material | null = null;
const koerper: Record<string, Koerper> = {};
const wartend = new Set<Figur>();
const alle = new Set<Figur>();
// ?figuren=alt in der Adresse lässt die Baukastenfiguren stehen (zum Vergleichen und Messen)
let geladen: Promise<void> | null = null, aus = new URLSearchParams(location.search).get('figuren') === 'alt', geplant = false;
let spielerFigur: Figur | null = null;

/** Stufe 0 = niedrig: Baukastenfiguren behalten. Darf jederzeit gerufen werden. */
export function setzeFigurenStufe(n: number) { aus = n <= 0; if (!aus && wartend.size) lade(); }
/** Dateien schon holen, während die Welt gebaut wird */
export function figurenVorladen() { if (!aus && stand.einst.qualitaet !== 'niedrig') void lade(); }
/** Wartet, bis alle Figuren eingesetzt sind, höchstens ms. So werden ihre Grafikprogramme mit den übrigen gebündelt übersetzt. */
export async function figurenEingesetzt(ms: number) {
  const ende = performance.now() + ms;
  while (!aus && wartend.size && performance.now() < ende) await new Promise((r) => setTimeout(r, 30));
}
export const figurenBereit = () => !!verzeichnis && !!bewegung;

/** Was die Spieler:in über den Körper ihrer Figur festlegt. Liegt in stand.figur, also nur im Browser; der Abschlusscode kennt es nicht. */
export type Geschlecht = 'w' | 'm' | 'd';
export type Altersstufe = 'k' | 'j';
export type Wahl = typeof stand.figur & { koerper?: string; /** Körper steht fest, aber kein Geschlecht gewählt */ ohne?: boolean; /** Die Frage vor dem ersten Start ist erledigt */ gefragt?: boolean };
export const GESCHLECHTER: [Geschlecht, { de: string; en: string }][] = [['w', { de: 'Weiblich', en: 'Female' }], ['m', { de: 'Männlich', en: 'Male' }], ['d', { de: 'Divers', en: 'Non-binary' }]];
export const ALTERSSTUFEN: [Altersstufe, { de: string; en: string }][] = [['k', { de: 'Jünger', en: 'Younger' }], ['j', { de: 'Älter', en: 'Older' }]];
const KOERPER: Record<Altersstufe, Record<Geschlecht, string>> = { k: { w: 'kw', m: 'km', d: 'kd' }, j: { w: 'ja', m: 'jm', d: 'jd' } };
/** Ohne eigene Wahl steht eine Figur da, die niemandem ein Geschlecht zuschreibt. */
const OHNE_WAHL = 'jd';
export const koerperFuer = (g: Geschlecht, a: Altersstufe) => KOERPER[a][g];
/** Geschlecht und Altersstufe eines gespeicherten Körpers; g ist null, solange nichts gewählt wurde. Alte Spielstände (ja, jm, kw, km) gelten weiter. */
export function koerperWahl(w: Wahl): { g: Geschlecht | null; a: Altersstufe } {
  for (const a of ['k', 'j'] as const) for (const g of ['w', 'm', 'd'] as const) if (KOERPER[a][g] === w.koerper) return { g: w.ohne ? null : g, a };
  return { g: null, a: 'j' };
}
/** Alter und Gestalt der benannten (erfundenen) Personen aus orte.ts */
export const PERSONEN: Record<string, Partial<FigurOpt>> = {
  brandl: { alter: 60, art: 'w' }, novak: { alter: 36, art: 'w' }, yildiz: { alter: 41, art: 'w' }, okafor: { alter: 38, art: 'w' },
  winkler: { alter: 44, art: 'm' }, sanja: { alter: 32, art: 'w' }, ferdl: { alter: 72, art: 'm' }, pokorny: { alter: 61, art: 'm' },
};
export function ausWahl(w: Parameters<typeof alt.ausWahl>[0]): FigurOpt {
  const k = (w as { koerper?: string }).koerper;
  return { ...alt.ausWahl(w), hut: 'keiner', koerper: k ?? OHNE_WAHL };
}

// ---------------------------------------------------------------- Laden
function material(karte: THREE.Texture, haar: boolean) {
  karte.colorSpace = THREE.SRGBColorSpace; karte.flipY = false; karte.anisotropy = 4;
  const m = belege(new THREE.MeshLambertMaterial({ map: karte, vertexColors: true, alphaTest: haar ? 0.08 : 0.5, alphaHash: haar, side: haar ? THREE.DoubleSide : THREE.FrontSide }), { art: 'beide', stoff: null });
  m.color.setScalar(1 / GRUND);
  return m;
}
const bild = (name: string) => new THREE.TextureLoader().loadAsync(BASIS + name);

function lade(): Promise<void> {
  if (geladen) return geladen;
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  geladen = (async () => {
    const [v, b, g, h] = await Promise.all([fetch(BASIS + 'figuren.json').then((r) => r.json()), fetch(BASIS + 'bewegung.json').then((r) => r.json()), gltf.loadAsync(BASIS + 'bewegung.glb'), bild('haare.webp')]);
    rohClips = g.animations; haarMat = material(h, true); bewegung = b; verzeichnis = v;
    // Körper nacheinander holen, damit das Spiel dazwischen flüssig bleibt
    const gebraucht = [...new Set([...wartend].map((f) => waehle(f.opt)))], rest = Object.keys(v.koerper).filter((id) => !gebraucht.includes(id));
    for (const id of [...gebraucht, ...rest]) {
      try {
        const [datei, karte] = await Promise.all([gltf.loadAsync(`${BASIS}${id}.glb`), bild(`${id}.webp`)]);
        koerper[id] = baueKoerper(id, v.koerper[id], datei.scene, karte);
      } catch (e) { console.warn('Figur', id, 'nicht geladen', e); }
      await ruesteAuf();
    }
  })().catch((e) => { console.warn('Figuren nicht geladen, Baukastenfiguren bleiben', e); aus = true; });
  return geladen;
}

function baueKoerper(id: string, info: KoerperInfo, szene: THREE.Group, karte: THREE.Texture): Koerper {
  const netze: Record<string, THREE.SkinnedMesh> = {};
  szene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) netze[o.name] = o as THREE.SkinnedMesh; });
  const k0 = netze.koerper, skelett = k0.skeleton, wurzel = skelett.bones[0];
  // Manche Netze kommen verschränkt gespeichert aus der Datei: entflechten, sonst lassen sie sich nicht zusammenfügen
  for (const m of Object.values(netze)) if (Object.values(m.geometry.attributes).some((a) => (a as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute)) deinterleaveGeometry(m.geometry);
  const G = (n: string) => netze[n].geometry, eins = (g: THREE.BufferGeometry[]) => mergeGeometries(g, false)!;
  const haare: Koerper['haare'] = {};
  for (const n of Object.keys(netze)) if (n.startsWith('haar_') && !n.endsWith('_fern')) haare[n.slice(5)] = [G(n), G(n + '_fern')];
  // Bindehaltung: Drehung jedes Gelenks im Raum der Figur
  const bind: Record<string, THREE.Quaternion> = {}, p = new THREE.Vector3(), s = new THREE.Vector3();
  skelett.bones.forEach((bn, i) => { const q = new THREE.Quaternion(); new THREE.Matrix4().copy(skelett.boneInverses[i]).invert().decompose(p, q, s); bind[bn.name] = q; });
  // Bewegungen: Weg des Beckens auf die Beinlänge dieser Figur umrechnen
  const clips: Record<string, THREE.AnimationClip> = {}, B = bewegung!.becken;
  for (const c of rohClips) {
    clips[c.name] = new THREE.AnimationClip(c.name, c.duration, c.tracks.map((t) => {
      if (t.name !== 'pelvis.position') return t;
      const w = Float32Array.from(t.values); for (let i = 0; i < w.length; i += 3) for (let a = 0; a < 3; a++) w[i + a] = info.becken[a] + (w[i + a] - B[a]) * info.bein;
      return new THREE.VectorKeyframeTrack(t.name, t.times as unknown as number[], w as unknown as number[]);
    }));
  }
  const sitz = clips.sitzen?.tracks.find((t) => t.name === 'pelvis.position');
  const sitzY = sitz ? new THREE.Vector3(sitz.values[0], sitz.values[1], sitz.values[2]).applyQuaternion(wurzel.quaternion).y : 0.5;
  return { id, info, nah: G('koerper'), fern: G('koerper_fern'), mitSack: eins([G('koerper'), G('rucksack')]), mitSackFern: eins([G('koerper_fern'), G('rucksack_fern')]), haare, kittel: netze.kittel ? [G('kittel'), G('kittel_fern')] : null, kittelTuch: netze.kittel_tuch ? [G('kittel_tuch'), G('kittel_tuch_fern')] : null, wurzel, namen: skelett.bones.map((x) => x.name), invers: skelett.boneInverses, bind, mat: material(karte, false), clips, sitzY };
}

/** Sucht den Grundkörper für eine Figur aus. */
function waehle(o: FigurOpt): string {
  const v = verzeichnis!.koerper, ids = Object.keys(v);
  if (o.koerper && v[o.koerper]) return o.koerper;
  // ohne Altersangabe: Schüler:innen, die kleineren sind Unterstufe
  const samen = (o.haar * 7 + o.jacke * 13 + o.hose * 3 + o.haut) >>> 0, alter = o.alter ?? ((o.groesse ?? 1) < 0.94 ? 11 : 15);
  const art = o.art ?? (samen % 9 === 4 ? 'd' : ['lang', 'dutt', 'zopf', 'tuch', 'bob'].includes(o.frisur) ? 'w' : ['undercut', 'glatze'].includes(o.frisur) ? 'm' : samen % 2 ? 'w' : 'm');
  const fern = (id: string) => Math.abs((v[id].alter ?? alter) - alter) + (v[id].art && v[id].art !== art ? 100 : 0);
  return ids.reduce((a, b) => (fern(b) < fern(a) ? b : a));
}

// ---------------------------------------------------------------- Aufrüsten: Baukastenfigur -> Mensch
const farbe = new THREE.Color();
function faerbe(basis: THREE.BufferGeometry, k: Koerper | null, o: FigurOpt): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), uv = basis.getAttribute('uv'), n = uv.count, c = new Uint8Array(n * 3);
  for (const name of Object.keys(basis.attributes)) g.setAttribute(name, basis.attributes[name]);
  g.setIndex(basis.index);
  const ohne = k?.kittel && o.kittel ? k.info.bereiche.filter((b) => b.name === 'jacke').map((b) => b.rahmen) : null;
  const ton = (name: string): [number, number, number] => {
    const f = name === 'haut' ? o.haut : name === 'haar' ? o.haar : name === 'jacke' ? (o.kittel && !k?.kittel ? 0xe9e7e0 : o.jacke) : name === 'hose' ? o.hose : name === 'rucksack' ? (o.rucksack ?? 0x555555) : name === 'riemen' ? -1 : name === 'auge' ? -2 : name === 'kittel' ? -3 : null;
    if (f === null) return [GRUND * 255, GRUND * 255, GRUND * 255];
    if (f === -2) return [235, 235, 235];
    if (name === 'kittel') return [238, 238, 234]; // Augen liegen im Schatten der Höhle: aufhellen
    if (name === 'haar' && k && o.frisur === 'tuch') { farbe.set(0x2a1d18); return [farbe.r * 255, farbe.g * 255, farbe.b * 255]; } // Brauen unter dem Tuch
    if (f === -1) { farbe.set(o.rucksack ?? 0x555555).multiplyScalar(0.5); } else farbe.set(f);
    // sehr satte oder helle Töne etwas zurücknehmen: Stoff ist nie reinweiß oder grell
    const hsl = { h: 0, s: 0, l: 0 }; farbe.getHSL(hsl); if (name !== 'haut') { const erw = (k?.info.alter ?? 0) > 20; farbe.setHSL(hsl.h, Math.min(hsl.s, erw ? 0.42 : 0.62), Math.min(hsl.l, erw ? 0.62 : 0.78)); }
    return [Math.min(255, farbe.r * 255), Math.min(255, farbe.g * 255), Math.min(255, farbe.b * 255)];
  };
  if (!k) {
    const t = ton('haar');
    if (o.frisur === 'tuch') { farbe.set(o.haar); const hsl = { h: 0, s: 0, l: 0 }; farbe.getHSL(hsl); farbe.setHSL(hsl.h, Math.min(hsl.s, 0.3), THREE.MathUtils.clamp(hsl.l, 0.18, 0.36)); t[0] = farbe.r * 255; t[1] = farbe.g * 255; t[2] = farbe.b * 255; } // Tuch: gedeckter Ton
    for (let i = 0; i < n; i++) c.set(t, i * 3);
  } else {
    const ber = k.info.bereiche.map((b) => ({ r: b.rahmen, t: ton(b.name) })), weiss = ton('fest');
    let zuletzt = ber[0];
    for (let i = 0; i < n; i++) {
      const u = uv.getX(i), w = 1 - uv.getY(i); // Rahmen zählen von unten, die Datei von oben
      if (!(u >= zuletzt.r[0] && u <= zuletzt.r[2] && w >= zuletzt.r[1] && w <= zuletzt.r[3])) zuletzt = ber.find((b) => u >= b.r[0] && u <= b.r[2] && w >= b.r[1] && w <= b.r[3]) ?? { r: [2, 2, 2, 2], t: weiss };
      c.set(zuletzt.t, i * 3);
    }
  }
  if (ohne?.length && basis.index) { // unter dem Kittel kein Hemd: es stäche sonst durch
    const drin = new Uint8Array(n), ix = basis.index, neu: number[] = [];
    for (let i = 0; i < n; i++) { const u = uv.getX(i), w = 1 - uv.getY(i); drin[i] = +ohne.some((r) => u >= r[0] && u <= r[2] && w >= r[1] && w <= r[3]); }
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), d = ix.getX(i + 2); if (!(drin[a] && drin[b] && drin[d])) neu.push(a, b, d); }
    g.setIndex(neu);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3, true));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.9, -0.1, -0.9), new THREE.Vector3(0.9, 2, 0.9));
  return g;
}

function mache(f: Figur, k: Koerper) {
  const o = f.opt, modell = new THREE.Group();
  const wurzel = k.wurzel.clone(true) as THREE.Bone, b: Record<string, THREE.Bone> = {};
  wurzel.traverse((x) => { if ((x as THREE.Bone).isBone) b[x.name] = x as THREE.Bone; });
  const skelett = new THREE.Skeleton(k.namen.map((n) => b[n]), k.invers);
  modell.add(wurzel); modell.rotation.y = Math.PI;
  const netz = (g: THREE.BufferGeometry, m: THREE.Material, sichtbar: boolean) => {
    const s = new THREE.SkinnedMesh(g, m); s.bind(skelett, new THREE.Matrix4()); s.castShadow = true; s.receiveShadow = false; s.visible = sichtbar; s.frustumCulled = true;
    s.boundingSphere = g.boundingSphere!.clone(); s.boundingBox = g.boundingBox!.clone();
    s.onBeforeRender = (_r, _s, kamera) => { n.gesehen = performance.now(); n.abstand = kamera.position.distanceTo(tmpW.setFromMatrixPosition(f.gruppe.matrixWorld)); };
    modell.add(s); return s;
  };
  const sack = o.rucksack !== undefined, frisur = f.opt.frisur in FRISUR ? FRISUR[f.opt.frisur] : 'short02', h = frisur ? (k.haare[frisur] ?? k.haare.short02) : null;
  const n: Neu = {
    k, modell, nah: [], fern: [], mixer: new THREE.AnimationMixer(modell), akt: {}, gew: {}, zeiten: {}, b, zeit: -1, ort: new THREE.Vector3(), tempo: 0, takt: (f.takt * 0.37) % 1, abstand: 0, gesehen: performance.now(), istFern: false, gier: 0, nick: 0, winkMass: 0, bild: 0, blinzel: -(f.takt * 1.7) % 4, takt0: f.takt % 6.28, lider: [], sitzQ: {},
  };
  const mitKittel = !!o.kittel && !!k.kittel, mantel = o.frisur === 'tuch' && k.kittelTuch ? k.kittelTuch : k.kittel; // unter dem Kopftuch die Fassung ohne verdeckte Flächen
  const dazu = (g: THREE.BufferGeometry, i: 0 | 1) => (mitKittel ? mergeGeometries([g, mantel![i]], false)! : g);
  n.nah.push(netz(faerbe(dazu(sack ? k.mitSack : k.nah, 0), k, o), k.mat, true)); n.fern.push(netz(faerbe(dazu(sack ? k.mitSackFern : k.fern, 1), k, o), k.mat, false));
  if (h) { n.nah.push(netz(faerbe(h[0], null, o), haarMat!, true)); n.fern.push(netz(faerbe(h[1], null, o), haarMat!, false)); }
  // Baukastenfigur abbauen, Gruppe und Schatten bleiben
  const leib = f.gruppe.getObjectByName('leib') as THREE.SkinnedMesh | undefined;
  if (leib) { leib.removeFromParent(); leib.geometry.dispose(); leib.skeleton.dispose(); }
  f.koerper.clear(); f.koerper.position.set(0, 0, 0); f.koerper.add(modell);
  // Größe: nur wenig strecken, damit Kinder Kinder bleiben
  const wunsch = (o.alter ?? 0) > 20 || o.koerper ? k.info.groesse * (o.groesse ?? 1) : 1.72 * (o.groesse ?? 1);
  f.gruppe.scale.setScalar(THREE.MathUtils.clamp(wunsch / k.info.groesse, 0.93, 1.07));
  if (o.brille && k.info.augen?.length === 2) modell.userData.brille = brille(k, b.Head);
  const leer = () => new THREE.Object3D();
  f.arme = [leer(), leer()]; f.ellbogen = [leer(), leer()]; f.beine = [leer(), leer()]; f.knie = [leer(), leer()]; f.fuesse = [leer(), leer()]; f.kopf = leer(); f.huefte = leer(); f.brust = leer(); f.lider = leer();
  f.neu = n;
  if (!f.weg) baueLider(f, n);
  f.gruppe.getWorldPosition(n.ort);
  schritt(f, 0, 0.0001);
}

// ---------------------------------------------------------------- Blinzeln: zwei kleine Lidflächen am Kopfknochen
const lidMat = new Map<number, THREE.Material>();
let lidGeo: THREE.BufferGeometry | null = null;
function baueLider(f: Figur, n: Neu) {
  const k = n.k; if (k.info.augen?.length !== 2 || !k.info.augenradius) return;
  lidGeo ??= new THREE.SphereGeometry(1, 8, 4, Math.PI / 2 - 0.72, 1.44, 1.02, 0.74);
  let m = lidMat.get(f.opt.haut);
  if (!m) { m = belege(new THREE.MeshLambertMaterial({ color: new THREE.Color(f.opt.haut).multiplyScalar(0.7) }), { art: 'beide', stoff: null }); lidMat.set(f.opt.haut, m); }
  k.wurzel.updateMatrixWorld(true);
  const zurueck = k.wurzel.getObjectByName('Head')!.matrixWorld.clone().invert();
  for (const a of k.info.augen) {
    const halter = new THREE.Group(); halter.position.set(a[0], a[1], a[2]); halter.applyMatrix4(zurueck);
    const lid = new THREE.Mesh(lidGeo, m); lid.scale.setScalar(k.info.augenradius * 1.04); lid.visible = false; lid.castShadow = false;
    halter.add(lid); n.b.Head.add(halter); n.lider.push(lid);
  }
}
function blinzle(f: Figur, n: Neu, dt: number, zeit: number) {
  if (!n.lider.length) return;
  n.blinzel += dt;
  const DAUER = 0.17, t = n.blinzel;
  if (t > DAUER) { n.blinzel = -(2.2 + ((Math.sin(zeit * 12.9898 + n.takt0 * 78.233) * 43758.5453) % 1 + 1) % 1 * 3.6); for (const l of n.lider) l.visible = false; return; }
  if (t < 0 || n.abstand > 9) { if (n.lider[0].visible) for (const l of n.lider) l.visible = false; return; }
  const zu = Math.sin((t / DAUER) * Math.PI); // 0 offen, 1 zu
  for (const l of n.lider) { l.visible = true; l.rotation.x = -(1 - zu) * 0.85; }
}

let brillenMat: THREE.Material | null = null;
/** Schlichte Brille am Kopfknochen (ein Netz, nur für die wenigen, die eine tragen) */
function brille(k: Koerper, kopf: THREE.Bone) {
  const [l, r] = k.info.augen!, ab = Math.abs(l[0] - r[0]), rad = ab * 0.4, teile: THREE.BufferGeometry[] = [];
  for (const a of [l, r]) teile.push(new THREE.TorusGeometry(rad, 0.0035, 5, 18).translate(a[0], a[1] - 0.002, a[2] + 0.021));
  teile.push(new THREE.BoxGeometry(ab - 2 * rad, 0.004, 0.004).translate(0, l[1] + 0.004, l[2] + 0.021));
  for (const a of [l, r]) teile.push(new THREE.BoxGeometry(0.003, 0.004, 0.085).translate(a[0] + Math.sign(a[0]) * rad, a[1] + 0.004, a[2] - 0.022));
  brillenMat ??= belege(new THREE.MeshLambertMaterial({ color: 0x23201e }), { art: 'beide', stoff: null });
  const netz = new THREE.Mesh(mergeGeometries(teile, false)!, brillenMat);
  // vom Raum der Figur in den Raum des Kopfknochens
  k.wurzel.updateMatrixWorld(true);
  netz.applyMatrix4(k.wurzel.getObjectByName('Head')!.matrixWorld.clone().invert());
  kopf.add(netz); return netz;
}

async function ruesteAuf() {
  let i = 0;
  for (const f of [...wartend]) {
    if (aus) return;
    const k = koerper[waehle(f.opt)]; if (!k) continue;
    wartend.delete(f);
    if (!f.weg) { mache(f, k); if (++i % 3 === 0) await new Promise((r) => setTimeout(r, 0)); }
  }
}

// ---------------------------------------------------------------- Schnittstelle
export function baueFigur(o: FigurOpt, fein = 1): Figur {
  const f = alt.baueFigur({ ...o, hut: o.hut && ['haube', 'kappe', 'brille'].includes(o.hut) ? o.hut : 'keiner' }, fein) as Figur;
  f.opt = { ...o }; f.fein = fein; alle.add(f);
  if (!aus && stand.einst.qualitaet !== 'niedrig') {
    wartend.add(f);
    if (verzeichnis) void ruesteAuf(); else if (!geladen && !geplant) { geplant = true; if ('requestIdleCallback' in window) requestIdleCallback(() => void lade(), { timeout: 2500 }); else setTimeout(() => void lade(), 400); }
  }
  return f;
}

export function entsorge(f: Figur) {
  f.weg = true; alle.delete(f); wartend.delete(f); if (spielerFigur === f) spielerFigur = null;
  if (!f.neu) { alt.entsorge(f); return; }
  f.gruppe.removeFromParent(); f.neu.mixer.stopAllAction();
  for (const s of [...f.neu.nah, ...f.neu.fern]) s.geometry.dispose();
  (f.neu.modell.userData.brille as THREE.Mesh | undefined)?.geometry.dispose();
  f.neu.nah[0].skeleton.dispose();
}

/** Die Spielfigur schaut Leute in der Nähe an, und sie schauen zurück. */
export function alsSpieler(f: Figur) { spielerFigur = f; f.spieler = true; }
export function rede(f: Figur, an = true) { f.redet = an; }
export function winke(f: Figur, dauer = 2.2) { f.winkt = dauer; }
export function zeige(f: Figur) { f.zeigt = 0; }
export function haltung(f: Figur, h: Haltung) { f.ruhe = h; }
/** Fester Blickpunkt (Welt) oder null für den selbstständigen Blick */
export function blickZu(f: Figur, p: THREE.Vector3 | null) { f.blick = p; }
/** Dreht die ganze Figur weich zu einem Punkt. */
export function dreheZu(f: Figur, zu: THREE.Vector3, k = 0.08) {
  const p = f.gruppe.position, d = Math.atan2(zu.x - p.x, zu.z - p.z) + Math.PI - f.gruppe.rotation.y;
  f.gruppe.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k;
}
/** Wie oft ein Fuß seit Beginn aufgesetzt hat (für Schrittgeräusche); -1 bei der Baukastenfigur */
export function schritte(f: Figur) { return f.neu ? Math.floor(f.neu.takt * 2 + 0.92) : -1; }

/** hoehe: wie hoch die Sitzfläche über dem Boden für die Füße liegt (Stufe 0,35, Bank 0,45) */
export function sitze(f: Figur, zeit = 0, hoehe = 0.45) {
  f.sitzt = true; f.sitzhoehe = hoehe;
  if (!f.neu) { alt.sitze(f, zeit); return; }
  schritt(f, zeit, 0);
}

/** Geh- und Ruhebewegung. Die neue Figur misst ihr Tempo selbst am zurückgelegten Weg; phase und staerke gelten nur für die Baukastenfigur. */
export function bewege(f: Figur, phase: number, staerke: number, zeit: number, luft = false) {
  f.sitzt = false;
  if (!f.neu) { alt.bewege(f, phase, staerke, zeit, luft); return; }
  schritt(f, zeit, luft ? 2 : 1);
}

// ---------------------------------------------------------------- Bewegung
const tmpV = new THREE.Vector3(), tmpW = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** Drehung eines Knochens im Raum des Modells (nach der Bewegung, vor dem Zeichnen) */
function imModell(bn: THREE.Object3D, modell: THREE.Object3D, ziel: THREE.Quaternion) {
  ziel.copy(bn.quaternion);
  for (let p = bn.parent; p && p !== modell; p = p.parent) ziel.premultiply(p.quaternion);
  return ziel;
}
/** Dreht den Knochen zusätzlich um d (im Raum des Modells). */
function dreheImModell(bn: THREE.Bone, modell: THREE.Object3D, d: THREE.Quaternion) {
  imModell(bn.parent!, modell, q3); if (bn.parent === modell) q3.identity();
  bn.quaternion.premultiply(q2.copy(q3).invert().multiply(d).multiply(q3));
}
/** Setzt die Drehung des Knochens im Raum des Modells. */
function setzeImModell(bn: THREE.Bone, modell: THREE.Object3D, w: THREE.Quaternion, anteil: number) {
  imModell(bn.parent!, modell, q3);
  bn.quaternion.slerp(q2.copy(q3).invert().multiply(w), anteil);
}

/** Gewichte der Laufbewegungen für ein Tempo (m/s, auf die Bibliotheksfigur bezogen); gibt die Dauer eines Doppelschritts zurück. */
function gangart(v: number, g: Record<string, number>): number {
  const c = bewegung!.clips, G = c.gehen, F = c.gehenFlott ?? c.gehen, J = c.joggen, S = c.sprinten, rMax = 1.85;
  const geh = (t: number) => {
    if (t <= G.tempo) { const a = t / G.tempo; g.gehen = a; g.stehen = 1 - a; return G.dauer; }
    // schneller: die Schritte werden länger (flotter Schritt) und etwas rascher
    const u = Math.min(1, (t - G.tempo) / Math.max(0.01, F.tempo * rMax - G.tempo)), r = 1 + (rMax - 1) * u;
    const w = F === G ? 0 : THREE.MathUtils.clamp((t / r - G.tempo) / (F.tempo - G.tempo), 0, 1);
    g.gehenFlott = w; g.gehen = 1 - w; return G.dauer / r;
  };
  const jog = (t: number) => { const r = THREE.MathUtils.clamp(t / J.tempo, 0.86, 1), a = Math.min(1, t / (J.tempo * r)); g.joggen = a; g.stehen = 1 - a; return J.dauer / r; };
  g.stehen = g.gehen = g.gehenFlott = g.joggen = g.sprinten = 0;
  const gehMax = F.tempo * rMax, jogMin = Math.max(J.tempo * 0.42, gehMax * 1.12);
  if (v < 0.04) { g.stehen = 1; return G.dauer; }
  if (v <= gehMax) return geh(v);
  if (v < jogMin) { // Übergang: beide Gangarten überblenden
    const t = (v - gehMax) / (jogMin - gehMax), d1 = geh(gehMax), g1 = g.gehen, f1 = g.gehenFlott, d2 = jog(jogMin);
    g.gehen = g1 * (1 - t); g.gehenFlott = f1 * (1 - t); g.joggen *= t; g.stehen *= t; return d1 * (1 - t) + d2 * t;
  }
  if (v <= J.tempo) return jog(v);
  if (v < S.tempo) { // Schrittlänge mischen, damit die Füße nicht rutschen
    const sj = J.tempo * J.dauer - v * J.dauer, ss = S.tempo * S.dauer - v * S.dauer, w = ss / (ss - sj);
    g.joggen = w; g.sprinten = 1 - w; return w * J.dauer + (1 - w) * S.dauer;
  }
  g.sprinten = 1; return S.dauer * S.tempo / v;
}

const ziel: Record<string, number> = {};
/** modus 0 = sitzt, 1 = steht oder geht, 2 = in der Luft */
function schritt(f: Figur, zeit: number, modus: number) {
  const n = f.neu!, k = n.k, c = bewegung!.clips;
  const dt = n.zeit < 0 ? 0.016 : THREE.MathUtils.clamp(zeit - n.zeit, 0, 0.1); n.zeit = zeit;
  const ort = f.gruppe.getWorldPosition(tmpV), mass = f.gruppe.scale.y;
  const weg = Math.hypot(ort.x - n.ort.x, ort.z - n.ort.z); n.ort.copy(ort);
  const v = dt > 1e-4 && weg < 1.5 ? weg / dt : 0;
  n.tempo += (v - n.tempo) * (1 - Math.exp(-dt * 12));
  // Ferne oder verdeckte Figuren: seltener rechnen
  const ungesehen = performance.now() - n.gesehen > 300, fern = n.abstand > FERN_AB * (f.spieler ? 3 : 1) + (n.istFern ? -1 : 1);
  if (fern !== n.istFern) { n.istFern = fern; n.nah.forEach((s) => (s.visible = !fern)); n.fern.forEach((s) => (s.visible = fern)); }
  n.bild++;
  const selten = ungesehen ? 6 : n.abstand > 30 ? 3 : n.abstand > FERN_AB ? 2 : 1;
  // Ziele der Überblendung
  for (const name in ziel) ziel[name] = 0;
  let dauer = 1;
  if (modus === 0) ziel[f.redet ? 'sitzenReden' : 'sitzen'] = 1;
  else if (modus === 2) ziel.luft = 1;
  else {
    dauer = gangart(n.tempo / (mass * k.info.bein), ziel);
    const ruhe = f.zeigt !== undefined ? 'zeigen' : f.redet ? 'reden' : f.ruhe ?? 'stehen';
    if (ruhe !== 'stehen') { ziel[ruhe] = ziel.stehen; ziel.stehen = 0; }
  }
  n.takt += dt / dauer;
  if (f.zeigt !== undefined) { f.zeigt += dt; if (f.zeigt > c.zeigen.dauer - 0.25) f.zeigt = undefined; }
  let summe = 0;
  const rate = 1 - Math.exp(-dt * (modus === 2 || ziel.luft === 0 && n.gew.luft > 0.05 ? 14 : 7.5));
  for (const name in c) {
    const z = ziel[name] ?? 0; let g = n.gew[name] ?? 0;
    if (z === 0 && g === 0) continue;
    g += (z - g) * rate; if (g < 0.004 && z === 0) g = 0;
    n.gew[name] = g; summe += g;
  }
  if (n.bild % selten !== 0) return;
  for (const name in n.gew) {
    const g = n.gew[name]; let a = n.akt[name];
    if (g === 0) { if (a?.isRunning()) a.stop(); continue; }
    if (!a) { a = n.akt[name] = n.mixer.clipAction(k.clips[name]); a.setLoop(c[name].schleife ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; }
    if (!a.isRunning()) { a.play(); n.zeiten[name] = name === 'zeigen' ? 0 : n.takt * c[name].dauer; }
    a.setEffectiveWeight(g / summe);
    const lauf = name === 'gehen' || name === 'gehenFlott' || name === 'joggen' || name === 'sprinten';
    n.zeiten[name] = lauf ? (n.takt % 1) * c[name].dauer : name === 'zeigen' ? (f.zeigt ?? c.zeigen.dauer) : (n.zeiten[name] + dt * selten) % c[name].dauer;
    a.time = Math.min(n.zeiten[name], c[name].dauer - 1e-3);
  }
  n.mixer.update(0);
  // Sitzhöhe: die Gruppe steht 0,81 m unter der Sitzfläche (wie bei der Baukastenfigur)
  n.modell.position.y += ((modus === 0 ? (alt.SITZ + 0.085) / mass - k.sitzY : 0) - n.modell.position.y) * (n.zeit < 0.05 ? 1 : Math.min(1, dt * 8 * selten));
  // sitzt an der Kante: die Plätze im Spiel liegen etwas hinter der Stufenkante
  if (n.istFern && n.abstand > 22) return;
  if (modus === 0) { // niedriger Sitz: Unterschenkel nach vorn strecken, bis die Füße auf dem Boden stehen statt darin
    const L = n.b.foot_l.position.length(), a = Math.acos(THREE.MathUtils.clamp(((f.sitzhoehe ?? 0.45) / mass - 0.035) / L, 0.3, 1));
    if (a > 0.04) for (const name of ['calf_l', 'calf_r', 'foot_l', 'foot_r']) {
      // Schreibt der Mixer den Knochen nicht neu (ruhige Spur), von der gemerkten Grundhaltung ausgehen, sonst summiert sich die Drehung
      const bn = n.b[name], m = (n.sitzQ[name] ??= { basis: new THREE.Quaternion(), zuletzt: new THREE.Quaternion(9, 9, 9, 9) });
      if (bn.quaternion.equals(m.zuletzt)) bn.quaternion.copy(m.basis); else m.basis.copy(bn.quaternion);
      dreheImModell(bn, n.modell, q1.setFromAxisAngle(X, name[0] === 'c' ? -a : a * 0.8)); m.zuletzt.copy(bn.quaternion);
    }
  }
  blinzle(f, n, dt * selten, zeit);

  // Winken: rechter Arm hoch, Unterarm pendelt. Alte Aufrufer setzen dafür den Arm der Baukastenfigur.
  if (f.arme[1].rotation.z > 1) { f.winkt = Math.max(f.winkt ?? 0, 0.12); f.arme[1].rotation.set(0, 0, 0); }
  if (f.winkt !== undefined) { f.winkt -= dt * selten; if (f.winkt <= 0) f.winkt = undefined; }
  n.winkMass += ((f.winkt !== undefined ? 1 : 0) - n.winkMass) * Math.min(1, dt * selten * 9);
  if (n.winkMass > 0.01 && modus !== 2) {
    const m = n.winkMass * n.winkMass * (3 - 2 * n.winkMass);
    q1.setFromAxisAngle(Z, -0.5).multiply(q2.setFromAxisAngle(X, -Math.PI / 2 - 0.1)); // Oberarm: heben und auswärts drehen
    const ober = q1.clone();
    setzeImModell(n.b.upperarm_r, n.modell, q1.multiply(k.bind.upperarm_r), m);
    q1.copy(ober).multiply(q2.setFromAxisAngle(Y, Math.PI / 2 - 0.42 + Math.sin(zeit * 8.5) * 0.3));
    const unter = q1.clone();
    setzeImModell(n.b.lowerarm_r, n.modell, q1.multiply(k.bind.lowerarm_r), m);
    setzeImModell(n.b.hand_r, n.modell, unter.multiply(k.bind.hand_r), m);
    for (const fi of ['index', 'middle', 'ring', 'pinky']) for (const gl of ['01', '02']) { const bn = n.b[`${fi}_${gl}_r`]; if (bn) bn.quaternion.slerp(q2.copy(k.bind[bn.name]).premultiply(q3.copy(k.bind[bn.parent!.name]).invert()), m * 0.8); }
  }

  // Blick: zum Gegenüber oder zum festen Punkt, sonst geradeaus
  let p: THREE.Vector3 | null = f.blick ?? null;
  if (!p && f.blick !== null && n.tempo < 2.2) {
    if (f.spieler) {
      if (n.bild % 12 === 0 || !naechster || naechster.weg) { let best = 3.6 * 3.6; naechster = null; for (const a of alle) { if (a === f || !a.gruppe.visible || !a.gruppe.parent) continue; const d = a.gruppe.getWorldPosition(tmpW).distanceToSquared(ort); if (d < best) { best = d; naechster = a; } } }
      if (naechster) p = naechster.gruppe.getWorldPosition(tmpW).setY(tmpW.y + (naechster.neu ? naechster.neu.k.info.auge * naechster.gruppe.scale.y - (naechster.sitzt ? 0.45 : 0) : 1.5));
    } else if (spielerFigur && spielerFigur.gruppe.visible) {
      const s = spielerFigur.gruppe.position; if ((s.x - ort.x) ** 2 + (s.z - ort.z) ** 2 < 5.5 * 5.5 && Math.abs(s.y - ort.y) < 2.5) p = tmpW.copy(s).setY(s.y + 1.5);
    }
  }
  let gier = 0, nick = 0;
  if (p) {
    const blickY = tmpE.setFromQuaternion(f.gruppe.getWorldQuaternion(q1), 'YXZ').y;
    const dx = p.x - ort.x, dz = p.z - ort.z, dy = p.y - (ort.y + (modus === 0 ? alt.SITZ + 0.62 * mass : k.info.auge * mass));
    const w = Math.atan2(dx, dz) + Math.PI - blickY - f.koerper.rotation.y, rel = Math.atan2(Math.sin(w), Math.cos(w));
    if (Math.abs(rel) < 1.75) { gier = THREE.MathUtils.clamp(rel, -1.15, 1.15); nick = THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.45, 0.4); }
  }
  gier += f.kopf.rotation.y; // alte Aufrufer drehen den Kopf direkt
  { // der Kopf steht nie ganz still; beim Reden nickt er leicht
    const s = n.takt0, ruhe = p ? 0.35 : 1;
    gier += (0.07 * Math.sin(zeit * 0.31 + s * 9) + 0.035 * Math.sin(zeit * 0.83 + s * 5)) * ruhe;
    nick += 0.025 * Math.sin(zeit * 0.47 + s * 7) * ruhe + (f.redet ? 0.045 * Math.sin(zeit * 3.3 + s) * (0.5 + 0.5 * Math.sin(zeit * 0.9 + s * 3)) : 0);
  }
  const nach = Math.min(1, dt * selten * 5); n.gier += (gier - n.gier) * nach; n.nick += (nick - n.nick) * nach;
  if (Math.abs(n.gier) > 0.004 || Math.abs(n.nick) > 0.004) {
    q1.setFromAxisAngle(Y, n.gier * 0.2).multiply(q2.setFromAxisAngle(X, -n.nick * 0.15)); dreheImModell(n.b.spine_03, n.modell, q1);
    q1.setFromAxisAngle(Y, n.gier * 0.3).multiply(q2.setFromAxisAngle(X, -n.nick * 0.35)); dreheImModell(n.b.neck_01, n.modell, q1);
    q1.setFromAxisAngle(Y, n.gier * 0.5).multiply(q2.setFromAxisAngle(X, -n.nick * 0.5)); dreheImModell(n.b.Head, n.modell, q1);
  }
}
let naechster: Figur | null = null;
