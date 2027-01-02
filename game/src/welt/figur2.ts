// Figuren 3.0: Menschen aus MakeHuman-Teilen (CC0) mit Skelett und echten Bewegungen
// (Universal Animation Library, CC0). Die Dateien liegen in public/figuren und werden
// erst nach dem Start geladen; bis dahin, bei Ladefehlern und auf der niedrigen Stufe
// steht die Baukastenfigur aus figur.ts da. Schnittstelle wie figur.ts, dazu
// rede, zeige, winke, haltung, blickZu. Bau der Dateien: werkzeuge/figuren.

import * as THREE from 'three';
import { gibBildFrei, sofort } from '../kern/speicher';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { deinterleaveGeometry, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as alt from './figur';
import { tragesack } from './tragesack';
import { belege } from './stoffe';
import { haut } from './haut';
import { lautJetzt, redetNoch, redeZu, type Laut, type Rede } from './lippen';
import { gehende } from './sicht';
import { mitMittelfassung, zeigeFassung, type Fassungen } from '../kern/vereinfache';
import { imHaus } from './masse';
import { tischVor } from './stellen';
import { alsTon, haareUnterHaube, haube, gedaempft, haubenfarbe, leib, schal, dazu as anfuegen, winterjacke, type Leib } from './winterkleid';
import { jahreszeit, stand } from '../kern/stand';
import { eigenerSchnitt, FARBEN, MOTIVE, MOTIVPUNKTE, type Aufmachung } from './ausstattung';
import { frisiere, VORLAGE } from './frisuren';
import { hutkante, ueberKapuze, unterDenHut, messe, schneide, teile as zubehoer, trenne, type Farben, type Mass, type Schnittlinie } from './schneiderei';

export { HAUT, HAAR, JACKE, HOSE, RUCKSACK, FRISUREN, HUETE, SITZ } from './figur';

export interface FigurOpt extends alt.FigurOpt {
  /** Grundkörper (Name der Datei in public/figuren); ohne Angabe wählt die Figur selbst */
  koerper?: string;
  /** Alter in Jahren, grob: bestimmt den Grundkörper, wenn keiner genannt ist */
  alter?: number;
  /** 'w', 'm' oder 'd' (androgyn) für die Wahl des Grundkörpers */
  art?: 'w' | 'm' | 'd';
  /** Selbst gewählte Kleidung und Accessoires (nur die Spielfigur, siehe ausstattung.ts) */
  eigen?: Aufmachung;
}
export type Haltung = 'stehen' | 'arme' | 'handy' | 'lehnen' | 'flasche';

export interface Figur extends alt.Figur {
  opt: FigurOpt;
  fein: number;
  neu?: Neu;
  /** Wird einmal gerufen, wenn der neue Körper steht */
  beiFertig?: () => void;
  /** Zustand, den beide Arten von Figur kennen */
  /** freundliche Miene, zum Beispiel vor dem Spiegel im Figureneditor */ freundlich?: boolean;
  sitzt?: boolean; sitzhoehe?: number; /** auf dem Sofa: angelehnt */ sofa?: boolean; /** sitzt im Unterricht */ lernt?: boolean; redet?: boolean; /** der Satz dazu, für die Lippen (lippen.ts) */ rede?: Rede; mundZu?: boolean; /** nickt beim Zuhören: Sekunden seit Beginn (negativ = wartet noch) */ nickt?: number; winkt?: number; zeigt?: number; ruhe?: Haltung; /** Sekunden, die noch gelacht wird */ lacht?: number;
  /** steht der Spieler:in gegenüber und wartet, dass sie etwas sagt */
  zugewandt?: boolean;
  blick?: THREE.Vector3 | null; spieler?: boolean; weg?: boolean;
  /** Sekunden seit dem Absprung, solange die Figur springt */
  sprung?: number;
  /** Landung: t läuft seit dem Aufsetzen, w = Wucht 0 bis 1 */
  landung?: { t: number; w: number };
  /** Wurf mit beiden Händen am Ball (Freiwürfe) */
  wurf?: Wurf;
  /** Eigene Bewegung über der Gangart: Turnen, Klettern, Gesten (nur die Spielfigur, siehe koennen.glb) */
  tat?: Tat;
  /** Bodenhöhe und Bodenneigung unter einem Punkt (nur die Spielfigur): damit stehen die Füße auf Stufen und Schrägen */
  boden?: Bodenfrage;
}
/** ball = Ballmitte in der Welt, hoch = 0 vor der Brust bis 1 über der Stirn, frei = 0 Ball in den Händen bis 1 losgelassen, knie = wie tief sie einsinkt (m).
 *  masse führt die Figur selbst: so weich kommen die Arme in die Haltung und mit aus wieder heraus. */
export interface Wurf { ball: THREE.Vector3; hoch: number; frei: number; knie: number; aus?: boolean; masse?: number; /** 0 bis 1: rechts einhändig prellen, der linke Arm ist frei */ prell?: number; /** Oberkörper nach vorn (rad) */ lehne?: number; lehnt?: number }
/** name = Bewegung aus koennen.glb oder bewegung.glb, t = Zeit darin, rate = Tempo (0 = der Aufrufer führt t selbst), haelt = bleibt am Ende stehen statt auszublenden, rasch = Geschwindigkeit des Überblendens (1/s) */
export interface Tat { name: string; t: number; rate: number; haelt?: boolean; rasch?: number }
export interface Bodentreffer { y: number; nx: number; ny: number; nz: number }
export type Bodenfrage = (x: number, y: number, z: number, aus: Bodentreffer) => boolean;
interface Fuss { /** Ballen im vorigen Bild und sein Tempo in der Bewegung (m/s) */ bx?: number; bz?: number; vb?: number; fest: boolean; w: number; hebt: number; ort: THREE.Vector3; gier: number; tritt: number; von: THREE.Vector3; hoch: number; kipp: THREE.Quaternion; neu: boolean }

interface Koerper { sackAussen?: (x: number, y: number) => { z: number; w: number } | null;
  id: string; info: KoerperInfo; nah: THREE.BufferGeometry; fern: THREE.BufferGeometry; mitSack: THREE.BufferGeometry; mitSackFern: THREE.BufferGeometry;
  haare: Record<string, [THREE.BufferGeometry, THREE.BufferGeometry]>; kittel: [THREE.BufferGeometry, THREE.BufferGeometry] | null; kittelTuch: [THREE.BufferGeometry, THREE.BufferGeometry] | null; wurzel: THREE.Bone; namen: string[]; invers: THREE.Matrix4[]; bind: Record<string, THREE.Quaternion>;
  mat: THREE.Material; clips: Record<string, THREE.AnimationClip>; sitzY: number;
  /** Höhe des Knöchels über dem Boden im Stand */
  leib: Leib; /** je Frisur: wie stark die Kopfhaut unter den Haaren deren Farbe annimmt */ schopf: Map<string, Float32Array>;
  knoechel: number; mund: [number, number] | null; kieferAb: THREE.Vector3 | null; /** Drehung aus dem Raum der Figur in den des Kopfgelenks, dazu dessen Maßstab */ kopfRein: THREE.Quaternion; kopfMass: number;
}
interface KoerperInfo { /** Kopf einer benannten Person: nicht für andere */ eigen?: boolean; augen?: [number, number, number][]; augenradius?: number; groesse: number; bein: number; becken: [number, number, number]; kopf: number; auge: number; bereiche: { name: string; rahmen: [number, number, number, number] }[]; art: string | null; alter?: number }
interface Neu {
  /** Mimik: Lächeln und Brauen (0 bis 1), dazu die Flasche in der Hand */
  mimik?: { lach: number; braue: number; ruhe: Record<string, THREE.Vector3> }; flasche?: { netz: THREE.Mesh; durst: number; zug: number };
  k: Koerper; stil?: Stil; pendel?: Pendel[]; sitzend?: Sitzend; modell: THREE.Group; nah: THREE.SkinnedMesh[]; fern: THREE.SkinnedMesh[]; mixer: THREE.AnimationMixer; akt: Record<string, THREE.AnimationAction>; gew: Record<string, number>; zeiten: Record<string, number>;
  b: Record<string, THREE.Bone>; zeit: number; ort: THREE.Vector3; tempo: number; takt: number; abstand: number; gesehen: number; istFern: boolean; gier: number; nick: number; dreh?: number; drehAlt?: number; winkMass: number; bild: number;
  laut?: Laut; stand?: { seite: number; rest: number; w: number; m: number; nr: number }; haltung?: { bis: number; name: string; nr: number }; standQ: Record<string, { basis: THREE.Quaternion; zuletzt: THREE.Quaternion }>; /** Geplauder ohne Untertitel */ eigen?: Rede; blinzel: number; /** Blickrichtung der Augen gegenüber dem Kopf */ augeG: number; augeN: number; takt0: number; lid?: THREE.Quaternion; mund: THREE.Mesh | null; sitzQ: Record<string, { basis: THREE.Quaternion; zuletzt: THREE.Quaternion }>;
  /** Sitzhöhe des Modells (weich nachgeführt) und Absenkung des Beckens durch die Fußstellung */
  /** Blickkontakt mit der Spieler:in: Rest des laufenden Blicks, Pause bis zum nächsten, wohin der Kopf dazwischen geht */
  kontakt?: { t: number; ruhe: number; nr: number; weg: number };
  sitzAkt: number; ikY: number; wechsel: number; fuss: [Fuss, Fuss] | null;
  /** Tempo, zu dem die gerade gemischte Bewegung passt: läuft der Mischung nach, nicht dem Körper */
  gangV: number;
  /** Bewegungen über der Gangart: wie stark jede gerade zu sehen ist */
  ueber: Record<string, number>;
  /** Kleidung: [Körper nah, Körper fern, Haare nah, Haare fern] für drinnen und für den Winter draußen */
  kleid: (THREE.BufferGeometry | null)[]; warmesKleid: (THREE.BufferGeometry | null)[] | null; warm: boolean;
}

const BASIS = `${import.meta.env.BASE_URL}figuren/`;
const FRISUR: Record<string, string | null> = { kurz: 'short02', locken: 'afro01', lang: 'long01', dutt: 'ponytail01', zopf: 'braid01', tuch: 'tuch', undercut: 'short04', glatze: null, bob: 'bob01', scheitel: 'short03', stoppeln: null, halblang: 'halblang', afro: 'afro', knoten: 'knoten', doppel: 'doppel' };
/** Anteil der mittleren Helligkeit, auf den die Texturen beim Bau gebracht wurden */
const GRUND = 0.6;
/** Ab welcher Entfernung (m) die Mittelfassung genügt, je Grafikstufe. Die Form weicht höchstens 4 mm ab */
const MITTEL_AB = [2, 2.6, 4.5];
let figurenStufe = 2;
const massstabVon = (k: Koerper) => k.leib.raum.getMaxScaleOnAxis() || 1;
const FERN_AB = 13;
/** Je Grafikstufe: ab hier die Fernfassung, und ab hier auch von ihr nur mehr die Mittelfassung. Zwölf Leute im Atrium kosteten sonst mehr Dreiecke als das Atrium */
const FERN_JE = [4.5, FERN_AB, FERN_AB], GANZ_FERN = [11, 17, 22];

let verzeichnis: { koerper: Record<string, KoerperInfo> } | null = null;
let bewegung: { becken: [number, number, number]; clips: Record<string, { dauer: number; schleife: boolean; tempo: number }> } | null = null;
let rohClips: THREE.AnimationClip[] = [];
let haarMat: THREE.Material | null = null, haarInnen: THREE.Material | null = null, haarAussen: THREE.Material | null = null;
const koerper: Record<string, Koerper> = {};
const wartend = new Set<Figur>();
const alle = new Set<Figur>();
// ?figuren=alt in der Adresse lässt die Baukastenfiguren stehen (zum Vergleichen und Messen)
let geladen: Promise<void> | null = null, aus = new URLSearchParams(location.search).get('figuren') === 'alt', geplant = false;
let spielerFigur: Figur | null = null;
/** Niedrige Stufe auf einem Gerät mit wenig Speicher: Nur die Spielfigur bekommt den neuen Körper, denn ohne ihn gäbe es die meisten Bewegungen nicht.
 *  Sonst bekommen ihn auch dort alle: Seine Fernfassung hat 2.400 Dreiecke, die Baukastenfigur 12.000, und das Rechnen kostet nur eine halbe Millisekunde mehr. */
let sparsam = false;
const dran = (f: Figur) => !sparsam || f === spielerFigur;

/** Stufe 0 = niedrig; arm: dann Baukastenfiguren behalten, außer der Spielfigur. Darf jederzeit gerufen werden. */
export function setzeFigurenStufe(n: number, arm = false) {
  sparsam = n <= 0 && arm; figurenStufe = n; if (aus || sparsam || !wartend.size) return;
  void lade().then(async () => { for (const id of new Set([...wartend].map((f) => waehle(f.opt)))) { if (sparsam) return; await holeKoerper(id); await ruesteAuf(); } });
}
/** Dateien schon holen, während die Welt gebaut wird */
export function figurenVorladen(arm = false) { sparsam = arm && stand.einst.qualitaet === 'niedrig'; if (!aus && !sparsam) { mitStart = true; void lade(); } }
/** Beim Start: Vor dem ersten Bild kommen nur die Körper, die man dort sieht. Alle anderen folgen, wenn das Spiel läuft, die nächsten zuerst. */
let mitStart = false, weltSteht = () => {};
const weltDa = new Promise<void>((r) => { weltSteht = r; });
const ortA = new THREE.Vector3(), ortB = new THREE.Vector3();
const abstandZu = (f: Figur) => (!spielerFigur || f === spielerFigur ? 0 : f.gruppe.getWorldPosition(ortA).distanceTo(spielerFigur.gruppe.getWorldPosition(ortB)));
const zumStart = (f: Figur) => { const id = waehle(f.opt); return f === spielerFigur || (figurenStufe > 0 && (id === 'brandl' || (!spaeter(id) && abstandZu(f) <= 11))); };
/** Die eigenen Köpfe der Lehrkräfte sind im Haus und kommen erst nach dem Start; nur Frau Brandl steht gleich da */
const spaeter = (id: string) => id !== 'brandl' && !!verzeichnis?.koerper[id]?.eigen;
/** Wartet, bis alle Figuren vom Anfang eingesetzt sind, höchstens ms. So werden ihre Grafikprogramme mit den übrigen gebündelt übersetzt. */
export async function figurenEingesetzt(ms: number) {
  const ende = performance.now() + ms; weltSteht();
  while (!aus && (!verzeichnis || [...wartend].some((f) => dran(f) && zumStart(f))) && wartend.size && performance.now() < ende) await new Promise((r) => setTimeout(r, 30));
}
export const figurenBereit = () => !!verzeichnis && !!bewegung;

/** Was die Spieler:in über den Körper ihrer Figur festlegt. Liegt in stand.figur, also nur im Browser; der Abschlusscode kennt es nicht. */
export type Geschlecht = 'w' | 'm' | 'd';
export type Altersstufe = 'k' | 'j';
export type Wahl = typeof stand.figur & Aufmachung & { koerper?: string; /** Körper steht fest, aber kein Geschlecht gewählt */ ohne?: boolean; /** Die Frage vor dem ersten Start ist erledigt */ gefragt?: boolean; /** Frisur selbst gewählt */ selbst?: boolean };
/** Frisur, mit der eine Figur beginnt, solange noch keine selbst gewählt wurde. Alle Frisuren bleiben für alle wählbar. */
export const STARTFRISUR: Record<Geschlecht, Record<Altersstufe, string>> = { w: { k: 'zopf', j: 'lang' }, m: { k: 'kurz', j: 'kurz' }, d: { k: 'locken', j: 'undercut' } };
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
  brandl: { koerper: 'brandl', alter: 60, art: 'w' }, novak: { koerper: 'novak', alter: 36, art: 'w' }, yildiz: { koerper: 'yildiz', alter: 41, art: 'w' }, okafor: { koerper: 'okafor', alter: 38, art: 'w' },
  winkler: { koerper: 'winkler', alter: 44, art: 'm' }, sanja: { koerper: 'sanja', alter: 32, art: 'w' }, ferdl: { koerper: 'ferdl', alter: 72, art: 'm' }, pokorny: { koerper: 'pokorny', alter: 61, art: 'm' },
};
export function ausWahl(w: Parameters<typeof alt.ausWahl>[0]): FigurOpt {
  const e = { ...w } as unknown as Aufmachung, koerper = (w as { koerper?: string }).koerper ?? OHNE_WAHL, F = <K extends keyof typeof FARBEN>(k: K) => FARBEN[k][e[k] ?? 0] ?? FARBEN[k][0];
  e.schnitt ??= eigenerSchnitt(koerper);
  return { haut: F('haut'), haar: F('haar'), jacke: F('jacke'), hose: F('hose'), rucksack: e.sack === 'nein' ? undefined : F('rucksack'), frisur: w.frisur, hut: 'keiner', koerper, groesse: e.groesse === 'klein' ? 0.95 : e.groesse === 'gross' ? 1.05 : 1, eigen: e };
}

// ---------------------------------------------------------------- Laden
function material(karte: THREE.Texture, haar: boolean, seite: THREE.Side = haar ? THREE.DoubleSide : THREE.FrontSide) {
  karte.colorSpace = THREE.SRGBColorSpace; karte.flipY = false; karte.anisotropy = 4;
  const m = belege(new THREE.MeshLambertMaterial({ map: karte, vertexColors: true, alphaTest: haar ? 0.06 : 0.5, transparent: haar, side: seite }), { art: 'beide', stoff: null });
  m.color.setScalar(1 / GRUND);
  if (haar) { // Langes Haar liegt auf dem Rücken auf: Beim Bewegen drückt sonst der Stoff durch. Dort zählt es in der Tiefe drei Zentimeter näher
    const vor = m.onBeforeCompile, schluessel = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => { vor.call(m, s, r); s.vertexShader = 'attribute float vorn;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n if(vorn>0.){ vec4 nq=projectionMatrix*vec4(mvPosition.xyz*(1.-.032*vorn/max(.3,length(mvPosition.xyz))),1.); gl_Position.z=nq.z/nq.w*gl_Position.w; }'); };
    m.customProgramCacheKey = () => schluessel() + 'vorn';
  }
  return haar ? m : haut(m);
}
/** Das Kopftuch trägt denselben Stoff wie die Kleidung, einmal je Körper */
const tuecher = new Map<Koerper, THREE.Material>();
function tuchStoff(k: Koerper) {
  let m = tuecher.get(k); if (m) return m;
  m = material((haarAussen as THREE.MeshLambertMaterial).map!, false); m.userData.raum = k.leib.raum; m.userData.hoch = k.info.groesse / 1.75; m.userData.oben = 3; tuecher.set(k, m); return m;
}
/** Materialien wie bei den fertigen Figuren, mit leerer Karte (siehe vorab.ts) */
export const figurVorab = (leer: THREE.Texture) => (aus ? [] : [material(leer.clone(), false), material(leer.clone(), true, THREE.BackSide), material(leer.clone(), true, THREE.FrontSide), material(leer.clone(), true)]);
const HANDY = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** Gesichter und Kleidung liegen halb so groß bereit (werkzeuge/figuren/klein.cjs): 18 Köpfe brauchten sonst rund 200 MB Grafikspeicher. Die großen bekommt am Rechner nur, wer nahe steht (siehe schaerfe) */
/** Auspacken abseits des Hauptfadens: Sonst tut es der Browser beim ersten Zeichnen, und das Spiel steht so lange (40 ms am PC, am Handy ein Vielfaches) */
async function bild(name: string, fein = false): Promise<THREE.Texture> {
  for (const adr of !fein && name !== 'haare.webp' ? [`${BASIS}klein/${name}`, BASIS + name] : [BASIS + name]) try {
    const a = await fetch(adr); if (!a.ok) continue;
    const t = new THREE.Texture(await createImageBitmap(await a.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) as unknown as HTMLImageElement); t.flipY = false; t.needsUpdate = true; return t;
  } catch { /* älterer Browser: unten der gewöhnliche Weg */ }
  return new THREE.TextureLoader().loadAsync(BASIS + name);
}

/** Das scharfe Gesicht nur für die Nächsten: Wer weiter als fünf Meter weg steht, füllt auch das kleine Bild nicht aus. So liegen höchstens vier große (je 11 MB) auf der Grafikkarte statt achtzehn. */
const karten = new Map<string, THREE.Texture>(), scharf = new Set<string>();
let schaerfeUhr = 0, tauscht = false;
function planeSchaerfe() { if (!schaerfeUhr && !HANDY) schaerfeUhr = window.setInterval(() => void schaerfe(), 700); }
async function schaerfe() {
  if (tauscht || document.hidden || !imSpiel()) return;
  const nah = new Map<string, number>();
  if (figurenStufe > 0) for (const f of alle) { if (!f.neu || f.weg || !f.gruppe.parent) continue; const d = abstandZu(f), id = f.neu.k.id; if (d < 9) nah.set(id, Math.min(nah.get(id) ?? 99, d)); }
  const reihe = [...nah].sort((a, b) => a[1] - b[1]).slice(0, 4).map(([id]) => id);
  // Zuerst Platz machen, dann holen. Zwischen fünf und neun Metern bleibt alles, wie es ist, sonst ginge es an der Grenze hin und her
  const zurueck = [...scharf].find((id) => !reihe.includes(id)), vor = reihe.find((id) => !scharf.has(id) && nah.get(id)! < 5), id = scharf.size >= 4 || !vor ? zurueck ?? (scharf.size >= 4 ? undefined : vor) : vor;
  if (!id) return;
  tauscht = true;
  try {
    const t = karten.get(id)!, neu = await bild(`${id}.webp`, !scharf.has(id));
    // Dieselbe Textur bekommt ein neues Bild, so folgen ihr alle Materialien
    t.dispose(); t.image = neu.image; gibBildFrei(t); t.needsUpdate = true; sofort(t);
    if (!scharf.delete(id)) scharf.add(id);
  } catch { /* dann bleibt es beim alten Bild */ }
  tauscht = false;
}

/** Die Reihe beim Laden ist durch. Nach dem Start in „Niedrig“ fehlen Körper: Wer später einen braucht, holt ihn selbst. Vorher nicht, sonst lädt der Start alles auf einmal. */
let fertig = false;
const geholt = new Map<string, Promise<void>>();
const imSpiel = () => document.body.classList.contains('geladen');
/** Lange Rechnungen in Stücken: Vor dem Startbild am Stück, im laufenden Spiel höchstens ein paar Millisekunden je Bild. Jedes yield ist eine mögliche Pause. */
async function inScheiben<T>(g: Generator<void, T>): Promise<T> {
  for (let t = performance.now(); ;) {
    const r = g.next(); if (r.done) return r.value;
    if (imSpiel() && performance.now() - t > 5) { await new Promise((w) => setTimeout(w, 14)); t = performance.now(); }
  }
}
function holeKoerper(id: string) { let p = geholt.get(id); if (!p) geholt.set(id, p = holeJetzt(id)); return p; }
async function holeJetzt(id: string) {
  try {
    const [datei, karte] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASIS}${id}.glb`), bild(`${id}.webp`)]);
    const fertigGebaut = await inScheiben(baueKoerper(id, verzeichnis!.koerper[id], datei.scene, karte)); koerper[id] ??= fertigGebaut; sofort(gibBildFrei(karte)); karten.set(id, karte); planeSchaerfe();
  } catch (e) { console.warn('Figur', id, 'nicht geladen', e); }
}
function lade(): Promise<void> {
  if (geladen) return geladen;
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  geladen = (async () => {
    const [v, b, g, h] = await Promise.all([fetch(BASIS + 'figuren.json').then((r) => r.json()), fetch(BASIS + 'bewegung.json').then((r) => r.json()), gltf.loadAsync(BASIS + 'bewegung.glb'), bild('haare.webp')]);
    rohClips = g.animations; haarMat = material(h, true); haarInnen = material(h, true, THREE.BackSide); haarAussen = material(h, true, THREE.FrontSide); haarMat.forceSinglePass = true; bewegung = b; verzeichnis = v;
    // Körper nacheinander holen, damit das Spiel dazwischen flüssig bleibt. Erst die Welt, dann wer vor einem steht, dann der Rest nach Entfernung.
    if (mitStart) await weltDa;
    const offen = new Set(sparsam ? [...wartend].filter(dran).map((f) => waehle(f.opt)) : Object.keys(v.koerper));
    const alleKoerper = !sparsam;
    while (offen.size && !aus) {
      if (sparsam && alleKoerper) for (const id of offen) if (![...wartend].some((f) => f === spielerFigur && waehle(f.opt) === id)) offen.delete(id);
      if (!offen.size) break;
      const weit = new Map<string, number>(); let start = false;
      for (const f of wartend) { const w = waehle(f.opt), z = zumStart(f), d = abstandZu(f) - (z ? 1e4 : 0); if (!offen.has(w)) continue; start ||= z; weit.set(w, Math.min(weit.get(w) ?? 1e9, d)); }
      if (mitStart && !start && !document.body.classList.contains('geladen')) { await new Promise((r) => setTimeout(r, 250)); continue; }
      const id = [...offen].reduce((a, b) => ((weit.get(b) ?? 1e9) < (weit.get(a) ?? 1e9) ? b : a)); offen.delete(id);
      await holeKoerper(id);
      await ruesteAuf();
    }
    while (mitStart && !document.body.classList.contains('geladen')) await new Promise((r) => setTimeout(r, 100));
    await ruesteAuf(); // wer beim Start zurückgestellt wurde
    fertig = true;
  })().catch((e) => { console.warn('Figuren nicht geladen, Baukastenfiguren bleiben', e); aus = true; });
  return geladen;
}

function* baueKoerper(id: string, info: KoerperInfo, szene: THREE.Group, karte: THREE.Texture): Generator<void, Koerper> {
  const netze: Record<string, THREE.SkinnedMesh> = {};
  szene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) netze[o.name] = o as THREE.SkinnedMesh; });
  const k0 = netze.koerper, skelett = k0.skeleton, wurzel = skelett.bones[0];
  // Manche Netze kommen verschränkt gespeichert aus der Datei: entflechten, sonst lassen sie sich nicht zusammenfügen
  for (const m of Object.values(netze)) if (Object.values(m.geometry.attributes).some((a) => (a as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute)) { deinterleaveGeometry(m.geometry); yield; }
  const G = (n: string) => netze[n].geometry, eins = (g: THREE.BufferGeometry[]) => mergeGeometries(g, false)!;
  // Mund: vor allem anderen, weil das Skelett ein Gelenk dazubekommt
  const mund = findeMund(G('koerper'), info, wurzel, skelett), kieferAb = mund ? baueKiefer(G('koerper'), mund, wurzel, skelett) : null; yield;
  baueLider(G('koerper'), info, wurzel, skelett); yield; baueAugen(G('koerper'), info, wurzel, skelett); yield; if (mund) baueMimik(G('koerper'), mund, info, wurzel, skelett); yield;
  const kopfRein = new THREE.Quaternion(), kopfS = new THREE.Vector3(); wurzel.getObjectByName('Head')!.matrixWorld.decompose(new THREE.Vector3(), kopfRein, kopfS); kopfRein.invert();
  const haare: Koerper['haare'] = {};
  for (const n of Object.keys(netze)) if (n.startsWith('haar_') && !n.endsWith('_fern')) haare[n.slice(5)] = [G(n), G(n + '_fern')];
  let sackAussen: Koerper['sackAussen'];
  { // Haar unterhalb des Hinterkopfs und der Rucksack schwingen nach
    const stufe = THREE.MathUtils.smoothstep, hy = info.auge - 0.035;
    wurzel.updateMatrixWorld(true);
    baueSchwung('Zopf', 'Head', new THREE.Vector3(0, hy, -0.08), Object.entries(haare).filter(([n]) => n !== 'tuch').map(([, h]) => h[0]), (v) => stufe(hy - v.y, 0.03, 0.24) * (1 - 0.75 * stufe(v.z, -0.02, 0.07)), skelett); yield;
    const ks = skelett.bones.findIndex((x) => x.name === 'Head'), rm = new THREE.Matrix4().multiplyMatrices(skelett.bones[ks].matrixWorld, skelett.boneInverses[ks]);
    // Der Rucksack stand hinten ab: an den Rücken schieben. Die Riemen vorn bleiben, dazwischen geht es fließend über.
    const heran = new THREE.Vector3(), zurueck = rm.clone().invert();
    for (const n of ['rucksack', 'rucksack_fern']) { const a = G(n).getAttribute('position'); for (let i = 0; i < a.count; i++) { heran.fromBufferAttribute(a, i).applyMatrix4(rm); heran.z += 0.026 * THREE.MathUtils.smoothstep(-heran.z, 0.03, 0.13); heran.applyMatrix4(zurueck); a.setXYZ(i, heran.x, heran.y, heran.z); } } yield;
    const rahmen = (n: string) => info.bereiche.find((x) => x.name === n)?.rahmen, hell = rahmen('rucksack'), dunkel = rahmen('riemen');
    if (hell && dunkel) sackAussen = tragesack(G('rucksack'), rm, skelett.bones.map((x) => x.name), hell, dunkel); yield;
    if (netze.rucksack) { const a = new THREE.Vector3(0, info.auge * 0.86, -0.12); baueSchwung('Sack', 'spine_03', a, [G('rucksack')], (v) => stufe(-v.z, 0.11, 0.17), skelett); }
  }
  for (const m of Object.values(netze)) { ganzeSumme(m.geometry); yield; }
  // Bindehaltung: Drehung jedes Gelenks im Raum der Figur
  const bind: Record<string, THREE.Quaternion> = {}, p = new THREE.Vector3(), s = new THREE.Vector3();
  skelett.bones.forEach((bn, i) => { const q = new THREE.Quaternion(); new THREE.Matrix4().copy(skelett.boneInverses[i]).invert().decompose(p, q, s); bind[bn.name] = q; });
  // Bewegungen: Weg des Beckens auf die Beinlänge dieser Figur umrechnen
  const clips: Record<string, THREE.AnimationClip> = {};
  for (const c of rohClips) { clips[c.name] = passeAn(c, info); yield; }
  const sitz = clips.sitzen?.tracks.find((t) => t.name === 'pelvis.position');
  const sitzY = sitz ? new THREE.Vector3(sitz.values[0], sitz.values[1], sitz.values[2]).applyQuaternion(wurzel.quaternion).y : 0.5;
  wurzel.updateMatrixWorld(true);
  const knoechel = wurzel.getObjectByName('foot_l')?.matrixWorld.elements[13] ?? 0.08;
  const ki = skelett.bones.findIndex((x) => x.name === 'Head'), raum = new THREE.Matrix4().multiplyMatrices(skelett.bones[ki].matrixWorld, skelett.boneInverses[ki]);
  return { id, info, sackAussen, kopfRein, kopfMass: kopfS.x || 1, leib: leib(G('koerper'), raum, skelett.bones.map((x) => x.name), info.auge), schopf: new Map(), nah: G('koerper'), fern: G('koerper_fern'), mitSack: eins([G('koerper'), G('rucksack')]), mitSackFern: eins([G('koerper_fern'), G('rucksack_fern')]), haare, kittel: netze.kittel ? [G('kittel'), G('kittel_fern')] : null, kittelTuch: netze.kittel_tuch ? [G('kittel_tuch'), G('kittel_tuch_fern')] : null, wurzel, namen: skelett.bones.map((x) => x.name), invers: skelett.boneInverses, bind, mat: ((x) => { x.userData.raum = raum; x.userData.hoch = info.groesse / 1.75; x.userData.oben = ['am', 'winkler', 'pokorny', 'ferdl'].includes(id) ? 1 : ['aw', 'brandl'].includes(id) ? 2 : 0; return x; })(material(karte, false)), clips, sitzY, knoechel, mund, kieferAb };
}

// ---------------------------------------------------------------- Können: Bewegungen nur für die Spielfigur, geladen nach dem Start
interface TatInfo { dauer: number; schleife: boolean; oben: boolean; tempo: number }
let koennenInfo: Record<string, TatInfo> | null = null, koennenRoh: THREE.AnimationClip[] = [], koennenLaedt = false;
export async function ladeKoennen() {
  if (koennenLaedt) return; koennenLaedt = true;
  try {
    const [i, g] = await Promise.all([fetch(BASIS + 'koennen.json').then((r) => r.json()), new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BASIS + 'koennen.glb')]);
    koennenRoh = g.animations; koennenInfo = i.clips;
  } catch (e) { console.warn('Bewegungen nicht geladen', e); koennenLaedt = false; }
}
/** Dauer und Tempo einer Bewegung; null, solange sie (oder die neue Figur) noch nicht da ist */
export function tatInfo(f: Figur, name: string): TatInfo | null { if (!f.neu) return null; const b = bewegung?.clips[name]; return koennenInfo?.[name] ?? (b ? { ...b, oben: false } : null); }
export function spiele(f: Figur, name: string, o: Partial<Tat> = {}): boolean { if (!tatInfo(f, name)) return false; f.tat = { name, t: 0, rate: 1, ...o }; return true; }
/** Weg des Beckens auf die Beinlänge dieser Figur umrechnen */
function passeAn(c: THREE.AnimationClip, info: KoerperInfo): THREE.AnimationClip {
  const B = bewegung!.becken;
  return new THREE.AnimationClip(c.name, c.duration, c.tracks.map((t) => {
    if (t.name !== 'pelvis.position') return t;
    const w = Float32Array.from(t.values); for (let i = 0; i < w.length; i += 3) for (let a = 0; a < 3; a++) w[i + a] = info.becken[a] + (w[i + a] - B[a]) * info.bein;
    return new THREE.VectorKeyframeTrack(t.name, t.times as unknown as number[], w as unknown as number[]);
  }));
}
/** Legt die eigene Bewegung über die Gangart. Der Mischer teilt die Gewichte je Gelenk: Eine Geste nur für den Oberkörper lässt die Beine weitergehen.
 *  Gibt zurück, wie stark der ganze Körper gerade der eigenen Bewegung folgt (0 bis 1). */
function ueberlagere(f: Figur, n: Neu, dt: number): number {
  const T = f.tat; let ganz = 0, alles = 0; const da: [THREE.AnimationAction, number][] = [];
  if (T) {
    const c = tatInfo(f, T.name);
    if (!c) f.tat = undefined;
    else { n.ueber[T.name] ??= 0; T.t += dt * T.rate; if (c.schleife) T.t = ((T.t % c.dauer) + c.dauer) % c.dauer; else if (!T.haelt && T.t > c.dauer - 0.14) f.tat = undefined; }
  }
  for (const name in n.ueber) {
    const c = tatInfo(f, name)!, an = f.tat?.name === name, m = n.ueber[name] + ((an ? 1 : 0) - n.ueber[name]) * (1 - Math.exp(-dt * (an ? f.tat!.rasch ?? 12 : T && f.tat ? T.rasch ?? 12 : 10)));
    const id = 'tat:' + name; let a = n.akt[id];
    if (!an && m < 0.01) { a?.stop(); delete n.ueber[name]; continue; }
    if (!a) { const roh = koennenRoh.find((x) => x.name === name); const clip = roh ? passeAn(roh, n.k.info) : n.k.clips[name].clone(); clip.name = id; a = n.akt[id] = n.mixer.clipAction(clip); a.setLoop(THREE.LoopRepeat, Infinity); }
    if (!a.isRunning()) a.play();
    n.ueber[name] = m; if (an) n.zeiten[id] = T!.t; a.time = THREE.MathUtils.clamp(n.zeiten[id] ?? 0, 0, c.dauer - 1e-3);
    da.push([a, m]); alles += m; if (!c.oben) ganz += m;
  }
  // Gemeinsam gewichtet: Geht eine eigene Bewegung in die nächste über, scheint die Gangart darunter nicht durch
  for (const [a, m] of da) a.setEffectiveWeight(m / Math.max(0.002, 1 - alles));
  return Math.min(1, ganz);
}

/** Klingt noch eine eigene Bewegung aus? */
const nochDa = (o: Record<string, number>) => { for (const _ in o) return true; return false; };

/** Sucht den Grundkörper für eine Figur aus. */
function waehle(o: FigurOpt): string {
  const v = verzeichnis!.koerper, ids = Object.keys(v).filter((id) => !v[id].eigen);
  if (o.koerper && v[o.koerper]) return o.koerper;
  // ohne Altersangabe: Schüler:innen, die kleineren sind Unterstufe
  const samen = (o.haar * 7 + o.jacke * 13 + o.hose * 3 + o.haut) >>> 0, alter = o.alter ?? ((o.groesse ?? 1) < 0.94 ? 11 : 15);
  const art = o.art ?? (samen % 9 === 4 ? 'd' : ['lang', 'dutt', 'zopf', 'tuch', 'bob'].includes(o.frisur) ? 'w' : ['undercut', 'glatze'].includes(o.frisur) ? 'm' : samen % 2 ? 'w' : 'm');
  const fern = (id: string) => Math.abs((v[id].alter ?? alter) - alter) + (v[id].art && v[id].art !== art ? 100 : 0);
  return ids.reduce((a, b) => (fern(b) < fern(a) ? b : a));
}

// ---------------------------------------------------------------- Aufrüsten: Baukastenfigur -> Mensch
const farbe = new THREE.Color();
/** Deckung des Haarbilds an einer Stelle: Die Haarnetze reichen weiter in die Stirn, als man Haare sieht */
let deckung: Uint8ClampedArray | null = null;
function haarDeckt(u: number, w: number): boolean {
  if (!deckung) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage((haarMat as THREE.MeshLambertMaterial).map!.image as CanvasImageSource, 0, 0, 256, 256); deckung = g.getImageData(0, 0, 256, 256).data; }
  const x = Math.min(255, Math.max(0, Math.floor(u * 256))), y = Math.min(255, Math.max(0, Math.floor(w * 256))); return deckung[(y * 256 + x) * 4 + 3] > 110;
}
/** Kopfhaut unter dem Haar: Zwischen den Haarflächen schaut der Schädel durch. Wo Haare knapp darüber liegen, bekommt er ihre Farbe. */
function schopf(k: Koerper, basis: THREE.BufferGeometry, haar: THREE.BufferGeometry, name: string): Float32Array {
  let w = k.schopf.get(name); if (w) return w;
  const p = basis.getAttribute('position'), h = haar.getAttribute('position'), si = basis.getAttribute('skinIndex'), sw = basis.getAttribute('skinWeight'), kopf = k.namen.indexOf('Head'), v = new THREE.Vector3(), H: number[] = [];
  w = new Float32Array(p.count); k.schopf.set(name, w); const hu = haar.getAttribute('uv');
  for (let i = 0; i < h.count; i++) { if (!haarDeckt(hu.getX(i), hu.getY(i))) continue; v.fromBufferAttribute(h, i).applyMatrix4(k.leib.raum); if (v.y > k.info.auge - 0.02) H.push(v.x, v.y, v.z); }
  const s = k.leib.schaedel, mz = (s.vorn + s.hinten) / 2;
  for (let i = 0; i < p.count; i++) {
    if (si.getX(i) !== kopf || sw.getX(i) < 0.6) continue;
    v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum);
    const vorn = THREE.MathUtils.smoothstep(v.z, mz, s.vorn), tief = k.info.auge + THREE.MathUtils.lerp(-0.03, 0.05, vorn); // Gesicht und Schläfen bleiben Haut
    if (/(knoten|doppel|afro)[nf]$/.test(name)) { const h = THREE.MathUtils.smoothstep(mz + 0.015 - v.z, 0, 0.03) * THREE.MathUtils.smoothstep(v.y, k.info.auge - 0.06, k.info.auge - 0.03); if (h > 0) { w[i] = h; if (h > 0.98 || v.y < tief) continue; } } // am Hinterkopf dicht, dort klafft das Haarnetz
    if (v.y < tief) continue;
    let d = 1; for (let j = 0; j < H.length; j += 3) { const x = H[j] - v.x, y = H[j + 1] - v.y, z = H[j + 2] - v.z, q = x * x + y * y + z * z; if (q < d) d = q; }
    w[i] = Math.max(w[i], (1 - THREE.MathUtils.smoothstep(Math.sqrt(d), name.startsWith('afro') ? 0.014 : 0.014 - 0.011 * vorn, name.startsWith('afro') ? 0.03 : 0.03 - 0.011 * vorn)) * THREE.MathUtils.smoothstep(v.y, tief, tief + 0.02));
  }
  return w;
}
/** Die Köpfe kommen mit weit offenen Augen. Das obere Lid sinkt um einen Winkel um den Augapfel und deckt den Rand der Iris, samt Wimpern:
 *  So schaut jemand ruhig, nicht erschrocken. Einmal je Körper. */
const LID = 0.2, gesenkt = new WeakSet<THREE.BufferGeometry>();
function senkeLider(basis: THREE.BufferGeometry, k: Koerper) {
  const augen = k.info.augen, ra = k.info.augenradius, uv = basis.getAttribute('uv'); if (gesenkt.has(basis) || augen?.length !== 2 || !ra || uv.count < 4000) return; gesenkt.add(basis);
  const p = basis.getAttribute('position').clone(), v = new THREE.Vector3(), zu = k.leib.raum.clone().invert(), rahmen = k.info.bereiche.filter((b) => b.name === 'auge').map((b) => b.rahmen), S = THREE.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum);
    for (const [ax, ay, az] of augen) {
      const x = v.x - ax, y = v.y - ay, z = v.z - az, r = Math.hypot(x, y, z); if (r > ra * 2 || z < 0 || y < -ra * 0.1) continue;
      const u = uv.getX(i), w = 1 - uv.getY(i); if (rahmen.some((q) => u >= q[0] && u <= q[2] && w >= q[1] && w <= q[3])) break;
      const hoch = Math.atan2(y, z), a = LID * S(hoch, -0.05, 0.16) * (1 - S(hoch, 0.72, 1.3)) * Math.max(0, 1 - (x / (ra * 1.2)) ** 2) * (1 - S(r, ra * 1.4, ra * 2)), c = Math.cos(a), s = Math.sin(a);
      v.set(v.x, ay + y * c - z * s, az + z * c + y * s).applyMatrix4(zu); p.setXYZ(i, v.x, v.y, v.z); break;
    }
  }
  basis.setAttribute('position', p);
}
/** haar = Haarnetz über diesem Körper (färbt die Kopfhaut), warm = Winterkleidung */
/** Gebräunte Haut ist nie orange: Sättigung zurücknehmen, je weiter Rot und Blau auseinanderliegen */
function natuerlich(c: THREE.Color) {
  const l = 0.21 * c.r + 0.72 * c.g + 0.07 * c.b, z = THREE.MathUtils.clamp((c.r / Math.max(c.b, 0.01) - 2) * 0.13, 0, 0.38);
  c.r += (l - c.r) * z; c.g += (l - c.g) * z; c.b += (l - c.b) * z; return c;
}
/** Welcher Eckpunkt zu welchem Bereich gehört: hängt nur vom Körper ab, darum einmal je Netz. 255 = keiner */
const zonen = new WeakMap<object, { folge: Uint8Array; erste: Uint8Array; haut: Uint8Array }>();
function zonenVon(uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: Koerper) {
  let z = zonen.get(uv); if (z) return z;
  const n = uv.count, B = k.info.bereiche; z = { folge: new Uint8Array(n), erste: new Uint8Array(n), haut: new Uint8Array(n) }; let zuletzt = 0;
  for (let i = 0; i < n; i++) {
    const u = uv.getX(i), w = 1 - uv.getY(i), in_ = (j: number) => { const r = B[j].rahmen; return u >= r[0] && u <= r[2] && w >= r[1] && w <= r[3]; }; let a = 255, h = 255; // Rahmen zählen von unten, die Datei von oben
    for (let j = 0; j < B.length; j++) if (in_(j)) { if (a === 255) a = j; if (h === 255 && (B[j].name === 'haut' || B[j].name === 'auge')) h = j; }
    if (zuletzt === 255 || !in_(zuletzt)) zuletzt = a; z.folge[i] = zuletzt; z.erste[i] = a; z.haut[i] = h;
  }
  zonen.set(uv, z); return z;
}
/** Farbe eines Stoffs für die Eckpunkte: nie grell, nie reinweiß, Schwarz mit etwas Licht */
function stoffton(hex: number): [number, number, number] {
  const c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); c.setHSL(h.h, Math.min(h.s, 0.62), Math.min(h.l, 0.78));
  const l = 0.21 * c.r + 0.72 * c.g + 0.07 * c.b; if (l < 0.085) c.multiplyScalar(Math.min(4, (0.085 * Math.sqrt((l + 0.004) / 0.085)) / (l + 0.004))); return [Math.min(255, c.r * 255), Math.min(255, c.g * 255), Math.min(255, c.b * 255)];
}
/** Gefärbte Spitzen, Strähnen oder zwei Hälften: mischt die zweite Farbe je Eckpunkt ein */
function straehnen(g: THREE.BufferGeometry, k: Koerper, art: string, t: [number, number, number], c: Uint8Array) {
  const p = g.getAttribute('position'), v = new THREE.Vector3(), Y = new Float32Array(p.count), X = new Float32Array(p.count), Z = new Float32Array(p.count); let oben = -9, unten = 9;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); X[i] = v.x; Y[i] = v.y; Z[i] = v.z; oben = Math.max(oben, v.y); unten = Math.min(unten, v.y); }
  for (let i = 0; i < p.count; i++) {
    const w = art === 'spitzen' ? THREE.MathUtils.smoothstep((oben - Y[i]) / (oben - unten), 0.42, 0.85) : art === 'halb' ? THREE.MathUtils.smoothstep(X[i], -0.006, 0.006) : 0.85 * THREE.MathUtils.smoothstep(Math.sin(Math.atan2(X[i], Z[i]) * 13 + 0.6) + 0.35 * Math.sin(X[i] * 210), 0.45, 0.95);
    for (let a = 0; a < 3; a++) c[i * 3 + a] = c[i * 3 + a] * (1 - w) + t[a] * w;
  }
}
const HAPPEN = 2500; // so viele Eckpunkte am Stück, danach darf ein Bild dazwischen
function* faerbe(basis: THREE.BufferGeometry, k: Koerper | null, o: FigurOpt, haar?: [THREE.BufferGeometry, string], warm = false, tuch?: Koerper, mass?: { m?: Mass; haar: number[] }): Generator<void, THREE.BufferGeometry> {
  if (k) senkeLider(basis, k);
  let g = new THREE.BufferGeometry(); const uv = basis.getAttribute('uv'), n = uv.count, c = new Uint8Array(n * 3);
  for (const name of Object.keys(basis.attributes)) g.setAttribute(name, basis.attributes[name]);
  g.setIndex(basis.index); let ansatz: Float32Array | null = null; // wie weit der Haaransatz über einen Eckpunkt reicht
  const ohne = k?.kittel && o.kittel ? k.info.bereiche.filter((b) => b.name === 'jacke').map((b) => b.rahmen) : null;
  const ton = (name: string): [number, number, number] => {
    const f = name === 'haut' ? o.haut : name === 'haar' ? o.haar : name === 'jacke' ? (o.kittel && !k?.kittel ? 0xe9e7e0 : o.jacke) : name === 'hose' ? o.hose : name === 'rucksack' ? (o.rucksack ?? 0x555555) : name === 'riemen' ? -1 : name === 'auge' ? -2 : name === 'kittel' ? -3 : null;
    if (f === null) return [GRUND * 255, GRUND * 255, GRUND * 255];
    if (f === -2) return [196, 193, 190]; // Augenweiß: nie heller als das Gesicht rundherum
    if (name === 'kittel') return [238, 238, 234]; // Augen liegen im Schatten der Höhle: aufhellen
    if (name === 'haar' && k && o.frisur === 'tuch') { farbe.set(0x2a1d18); return [farbe.r * 255, farbe.g * 255, farbe.b * 255]; } // Brauen unter dem Tuch
    if (f === -1) { farbe.set(o.rucksack ?? 0x555555).multiplyScalar(0.5); } else farbe.set(f);
    return gemischt(name);
  };
  const gemischt = (name: string): [number, number, number] => {
    // sehr satte oder helle Töne etwas zurücknehmen: Stoff ist nie reinweiß oder grell
    const hsl = { h: 0, s: 0, l: 0 }; farbe.getHSL(hsl); if (name !== 'haut') { const erw = (k?.info.alter ?? 0) > 20; farbe.setHSL(hsl.h, Math.min(hsl.s, name === 'haar' ? 0.72 : erw ? 0.42 : 0.62), Math.min(hsl.l, erw ? 0.62 : 0.78)); if (name === 'haar' && hsl.h < 0.07 && hsl.s > 0.6) farbe.setHSL(Math.max(hsl.h, 0.05), 0.75, hsl.l * 0.62); } // rotes Haar: ins Kupfer und dunkler, sonst bleicht das Licht es rosa aus
    // Auch schwarzer Stoff wirft Licht zurück: sehr dunkle Kleidung etwas heben, sonst verschwinden Falten und Nähte
    if (name !== 'haut' && name !== 'haar') { const l = 0.21 * farbe.r + 0.72 * farbe.g + 0.07 * farbe.b, soll = name === 'riemen' ? 0.05 : 0.085; if (l < soll) { const q = (soll * Math.sqrt((l + 0.004) / soll)) / (l + 0.004); farbe.multiplyScalar(Math.min(4, q)); } }
    if (name === 'haut') natuerlich(farbe);
    return [Math.min(255, farbe.r * 255), Math.min(255, farbe.g * 255), Math.min(255, farbe.b * 255)];
  };
  if (!k) {
    const t = ton('haar'), tf = o.eigen?.deckelfarbe;
    if (o.frisur === 'tuch' && tf !== undefined) t.splice(0, 3, ...stoffton(FARBEN.deckelfarbe[tf]));
    else if (o.frisur === 'tuch') { farbe.set(o.haar); const hsl = { h: 0, s: 0, l: 0 }; farbe.getHSL(hsl); const hautnah = hsl.h < 0.13 || hsl.h > 0.94; farbe.setHSL(hautnah ? [0.6, 0.47, 0.72, 0.36][o.haar % 4] : hsl.h, hautnah ? 0.24 : Math.min(hsl.s, 0.3), THREE.MathUtils.clamp(hsl.l, 0.18, 0.36)); t[0] = farbe.r * 255; t[1] = farbe.g * 255; t[2] = farbe.b * 255; } // Tuch: gedeckter Ton, nie nahe an der Haut (sah aus wie nackte Schultern). Ton
    for (let i = 0, j = 0; i < n; i++) { c[j++] = t[0]; c[j++] = t[1]; c[j++] = t[2]; }
    if (tuch && o.eigen?.straehne && o.eigen.straehne !== 'keine' && o.frisur !== 'tuch') straehnen(basis, tuch, o.eigen.straehne, stoffton(FARBEN.strfarbe[o.eigen.strfarbe ?? 0]), c);
    if (tuch && o.frisur === 'tuch') { falten(basis, tuch, c); g.setAttribute('ton', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); }
  } else {
    const ber = k.info.bereiche.map((b) => ton(b.name)), weiss = ton('fest'), zone = zonenVon(uv, k).folge; yield;
    for (let i = 0, j = 0; i < n; i++) { const f = zone[i] === 255 ? weiss : ber[zone[i]]; c[j++] = f[0]; c[j++] = f[1]; c[j++] = f[2]; }
    const p = basis.getAttribute('position'), v = new THREE.Vector3(), augen = k.info.augen, ra = k.info.augenradius;
    if (haar) { yield; ansatz = schopf(k, basis, haar[0], haar[1]); yield; }
    const hautZone = zonenVon(uv, k).haut, istAuge = k.info.bereiche.map((b) => b.name === 'auge');
    if (augen?.length === 2 && ra) for (let i = 0; i < n; i++) { // das obere Lid wirft Schatten auf den Augapfel
      if (!istAuge[hautZone[i]]) continue;
      v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); const f = 1 - 0.4 * THREE.MathUtils.smoothstep(v.y - augen[0][1], 0, ra * 0.55); for (let a = 0; a < 3; a++) c[i * 3 + a] *= f;
    }
  }
  if (ohne?.length && basis.index) { // unter dem Kittel kein Hemd: es stäche sonst durch
    const drin = new Uint8Array(n), ix = basis.index, neu: number[] = [];
    for (let i = 0; i < n; i++) { const u = uv.getX(i), w = 1 - uv.getY(i); drin[i] = +ohne.some((r) => u >= r[0] && u <= r[2] && w >= r[1] && w <= r[3]); }
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), d = ix.getX(i + 2); if (!(drin[a] && drin[b] && drin[d])) neu.push(a, b, d); }
    g.setIndex(neu);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3, true));
  yield; if (k && o.eigen) { const nr = 'abcdef'.indexOf(o.eigen.gesicht ?? 'a'); if (nr > 0) gesichtsform(g, k, nr * 977 + 31); } if (k && !o.alter && !o.koerper) gesichtsform(g, k, o.haut * 3 + o.jacke * 5 + o.haar * 7 + o.hose);
  yield; let schnitte: Schnittlinie[] = [], zwang: Uint8Array | null = null, aermel: Uint8Array | null = null; const extra: number[] = [];
  const wo0 = k?.info.bereiche ?? [], woIst = (i: number) => { const u = uv.getX(i), w = 1 - uv.getY(i); return wo0.find((b) => u >= b.rahmen[0] && u <= b.rahmen[2] && w >= b.rahmen[1] && w <= b.rahmen[3])?.name ?? ''; };
  const nameVon = new Array<string>(k && (o.eigen || warm) ? n : 0); for (let i = 0; i < nameVon.length; i++) nameVon[i] = woIst(i);
  if (o.eigen && k) {
    const e = o.eigen, hoch = k.info.groesse / 1.75, zahl = (x: number[], i: number | undefined) => stoffton(x[i ?? 0] ?? x[0]);
    const F: Farben = { jacke: ton('jacke'), hose: ton('hose'), haut: ton('haut'), zweit: zahl(FARBEN.zweit, e.zweit), deckel: zahl(FARBEN.deckelfarbe, e.deckelfarbe), hals: zahl(FARBEN.halsfarbe, e.halsfarbe) }, wo = (i: number) => nameVon[i];
    if (warm) winterjacke(g, k.leib, wo, ton('jacke')); yield;
    ({ zwang, aermel, schnitte } = schneide(g, k.leib, k.invers, hoch, wo, e, F, warm)); yield;
    if (mass && !mass.m) mass.m = messe(g, k.leib, k.invers, wo, k.info.augen ?? [], mass.haar, hoch); yield;
    const r = (wo0.find((b) => b.name === 'riemen') ?? wo0[0]).rahmen, T = zubehoer(mass!.m!, warm && !['schal', 'halstuch', 'kopfhoerer'].includes(e.hals ?? '') ? { ...e, hals: 'schal', halsfarbe: e.halsfarbe } : e, F, [(r[0] + r[2]) / 2, 1 - (r[1] + r[3]) / 2], n < 4000, warm, o.frisur === 'lang', o.frisur === 'tuch'); yield;
    for (const x of T) for (let i = x.g.getAttribute('position').count; i > 0; i--) extra.push(x.stoff);
    if (T.length) { const roh = g; g = anfuegen(g, T.map((x) => x.g)); if (g === roh) { extra.length = 0; console.warn('Kleidung passt nicht ans Netz'); } else for (const x of [roh, ...T.map((q) => q.g)]) x.dispose(); }
  } else if (warm && k) {
    const ber = k.info.bereiche, wo = (i: number) => { const u = uv.getX(i), w = 1 - uv.getY(i); return ber.find((b) => u >= b.rahmen[0] && u <= b.rahmen[2] && w >= b.rahmen[1] && w <= b.rahmen[3])?.name ?? ''; };
    const samen = o.haut + o.jacke * 3 + o.haar * 7 + o.hose, r = (ber.find((b) => b.name === 'riemen') ?? ber.find((b) => b.name === 'rucksack') ?? ber[0]).rahmen;
    const fleck: [number, number] = [(r[0] + r[2]) / 2, 1 - (r[1] + r[3]) / 2], teile: THREE.BufferGeometry[] = [];
    winterjacke(g, k.leib, wo, ton('jacke')); yield;
    if (o.frisur !== 'tuch') { teile.push(schal(k.leib, alsTon(o.schal === undefined ? haubenfarbe(samen + 3) : gedaempft(o.schal)), fleck, n < 4000, o.frisur === 'lang')); if (o.hut === 'haube') teile.push(haube(k.leib, alsTon(haubenfarbe(samen)), fleck, n < 4000)); }
    if (teile.length) { for (const x of teile) for (let i = x.getAttribute('position').count; i > 0; i--) extra.push(204); const roh = g; g = anfuegen(g, teile); for (const x of [roh, ...teile]) if (x !== g) x.dispose(); }
  }
  yield;
  if (k) { // Haarfarbe für Brauen und Bart, dazu die Art der Oberfläche (siehe haut.ts)
    const u = g.getAttribute('uv'), f = g.getAttribute('color'), m = u.count, t = new Uint8Array(m * 4), h = ton('haar'), hautton = ton('haut'), ber = k.info.bereiche.filter((b) => b.name === 'haut' || b.name === 'auge');
    const augen = k.info.augen?.length === 2 && k.info.augenradius ? k.info.augen : null, ra = k.info.augenradius ?? 0, lage = g.getAttribute('position'), w3 = new THREE.Vector3();
    const silber = Math.max(...h) > 45 && Math.max(...h) - Math.min(...h) < 0.3 * Math.max(...h), grau = silber ? 0.64 : (h[0] + h[1] + h[2]) / 3 > 90 ? 0.6 : 0.95;
    // Brauen sind matter und wärmer als das Kopfhaar, sonst wirkt Grau auf der Haut blau
    const mitte = (h[0] + h[1] + h[2]) / 3, br = h.map((x, j) => (x * 0.45 + mitte * 0.55 * (silber ? [1.22, 0.97, 0.76] : [1.06, 0.98, 0.9])[j]) * grau);
    const zone = zonenVon(uv, k), alleB = k.info.bereiche, e = k.leib.raum.elements; const wurzel = h.map((x) => (x * 0.75 + mitte * 0.25) * (silber ? 0.8 : 0.68));
    const fa = f.array as Uint8Array, setze = (i: number, r: number, gr: number, bl: number, w: number) => { const j = i * 4; t[j] = r; t[j + 1] = gr; t[j + 2] = bl; t[j + 3] = w; };
    const stoffe = [...alleB.map((b) => (b.name === 'hose' ? 51 : b.name === 'rucksack' || b.name === 'riemen' ? 102 : b.name === 'schuhe' ? 153 : warm || (o.eigen && ['jacke', 'college'].includes(o.eigen.schnitt ?? '')) ? 26 : 0))];
    for (let i = 0; i < m; i++) {
      if (i % HAPPEN === HAPPEN - 1) yield;
      if (zwang && i < n && zwang[i]) { if (zwang[i] === 1) setze(i, br[0], br[1], br[2], 255); else t[i * 4] = zwang[i] === 2 ? 204 : 51; continue; }
      let b: { name: string } | undefined; if (i < n) b = alleB[zone.haut[i]]; else { const x = u.getX(i), y = 1 - u.getY(i); b = ber.find(({ rahmen: r }) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]); }
      const nah = !!b && Math.abs(fa[i * 3] - hautton[0]) < 2.5 && Math.abs(fa[i * 3 + 1] - hautton[1]) < 2.5;
      const art = i >= n ? 0 : !b ? 0 : b.name === 'auge' ? 128 : nah ? 255 : u.getX(i) > 0.5 ? 204 : 0;
      if (!art) {
        if (i < n && augen && Math.abs(e[1] * lage.getX(i) + e[5] * lage.getY(i) + e[9] * lage.getZ(i) + e[13] - augen[0][1]) < 0.06) { w3.fromBufferAttribute(lage, i).applyMatrix4(k.leib.raum); if (augen.some(([ax, ay, az]) => w3.z > az && w3.y < ay - ra * 0.12 && w3.y > ay - ra * 1.6 && Math.abs(w3.x - ax) < ra * 1.6)) { setze(i, br[0], br[1], br[2], 48); continue; } } // untere Wimpern
        t[i * 4] = i >= n ? extra[i - n] ?? 204 : stoffe[zone.erste[i]] ?? (warm ? 26 : 0); if (i < n && aermel) { t[i * 4 + 1] = aermel[i * 2]; t[i * 4 + 2] = aermel[i * 2 + 1]; } continue; // Kleidung: welcher Stoff (siehe haut.ts)
      }
      const an = art === 255 && ansatz && i < n ? ansatz[i] : 0; if (an > 0) { setze(i, wurzel[0], wurzel[1], wurzel[2], 255 - 51 * an); continue; }
      setze(i, br[0], br[1], br[2], art);
    }
    g.setAttribute('ton', new THREE.BufferAttribute(t, 4, true));
  }
  for (const s of schnitte) { yield; g = trenne(g, s); }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.9, -0.1, -0.9), new THREE.Vector3(0.9, 2, 0.9));
  return g;
}

/** Wo das Haar auf Rücken und Schultern aufliegt (siehe material). Einmal je Körper. */
function liegtAuf(h: THREE.BufferGeometry[], k: Koerper) {
  const v = new THREE.Vector3(), S = THREE.MathUtils.smoothstep;
  for (const g of h) {
    if (g.getAttribute('vorn')) continue; const p = g.getAttribute('position'), w = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); w[i] = 255 * S(k.info.auge - v.y, 0.12, 0.19) * (1 - S(v.z, 0.0, 0.05)); }
    g.setAttribute('vorn', new THREE.BufferAttribute(w, 1, true));
  }
}
/** Der geflochtene Zopf steckte unten im Hemd: Er rückt Höhe für Höhe als Ganzes nach hinten, bis er auf dem Rücken liegt */
function zopfAuflegen(h: THREE.BufferGeometry[], k: Koerper) {
  const v = new THREE.Vector3(), zu = k.leib.raum.clone().invert(), A = k.info.auge, q = k.nah.getAttribute('position'), RUECKEN: [number, number, number][] = [];
  for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(k.leib.raum); if (v.z < 0 && v.y < A - 0.08 && v.y > A - 0.6 && Math.abs(v.x) < 0.12) RUECKEN.push([v.x, v.y, v.z]); }
  for (const g of h) {
    if (g.userData.aufgelegt) continue; g.userData.aufgelegt = true; const p = g.getAttribute('position').clone(), F = 0.02, bin = new Map<number, { x: number; n: number; vorn: number }>(), L: [number, number, number][] = [];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); L.push([v.x, v.y, v.z]); if (v.z > -0.02 || v.y > A - 0.13) continue; const b = Math.floor(v.y / F), e = bin.get(b); if (e) { e.x += v.x; e.n++; e.vorn = Math.max(e.vorn, v.z); } else bin.set(b, { x: v.x, n: 1, vorn: v.z }); }
    const weg = new Map<number, number>(); for (const [b, e] of bin) { const y = (b + 0.5) * F, x = e.x / e.n; let z = 0; for (const o of RUECKEN) if (Math.abs(o[1] - y) < 0.025 && Math.abs(o[0] - x) < 0.035) z = Math.min(z, o[2]); weg.set(b, z < 0 ? Math.max(0, e.vorn - z - 0.006) : 0); }
    const S = (b: number) => { let s = 0, w = 0; for (let j = -2; j <= 2; j++) { const x = weg.get(b + j); if (x !== undefined) { s += x * (3 - Math.abs(j)); w += 3 - Math.abs(j); } } return w ? Math.max(s / w, weg.get(b) ?? 0) : 0; };
    for (let i = 0; i < p.count; i++) { const [x, y, z] = L[i]; if (z > -0.02 || y > A - 0.13) continue; const c = y / F - 0.5, b = Math.floor(c), d = THREE.MathUtils.lerp(S(b), S(b + 1), c - b); if (d < 0.0005) continue; v.set(x, y, z - d).applyMatrix4(zu); p.setXYZ(i, v.x, v.y, v.z); }
    g.setAttribute('position', p);
  }
}
/** Der Pferdeschwanz besteht aus flachen Strähnen, dazwischen sah man hindurch. Ein Kern in der Mitte füllt ihn. */
function zopfKern(g: THREE.BufferGeometry, k: Koerper): THREE.BufferGeometry {
  if (g.userData.kern) return g; const p = g.getAttribute('position'), v = new THREE.Vector3(), hinten = k.leib.schaedel.hinten - 0.006, L: [number, number, number, number][] = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); if (v.z < hinten) L.push([v.x, v.y, v.z, i]); }
  if (L.length < 20) return g; L.sort((a, b) => b[1] - a[1]); const yo = L[0][1], yu = L[L.length - 1][1], R = 9, N = 8, neu: { p: [number, number, number]; n: [number, number, number]; u: [number, number]; q: number }[] = [], ix: number[] = [];
  let zuletzt = [0, 0, 0.004, 0.004];
  for (let r = 0; r <= R; r++) {
    const y = yo - 0.006 + (yu + 0.03 - yo) * (r / R), nah = L.filter((q) => Math.abs(q[1] - y) < 0.016); let cx = zuletzt[0], cz = zuletzt[1], rx = zuletzt[2], rz = zuletzt[3];
    if (nah.length > 3) { cx = nah.reduce((s, q) => s + q[0], 0) / nah.length; cz = nah.reduce((s, q) => s + q[2], 0) / nah.length; rx = Math.sqrt(nah.reduce((s, q) => s + (q[0] - cx) ** 2, 0) / nah.length) * 0.95; rz = Math.sqrt(nah.reduce((s, q) => s + (q[2] - cz) ** 2, 0) / nah.length) * 0.95; zuletzt = [cx, cz, rx, rz]; }
    const spitz = r === 0 ? 0.5 : 1 - 0.75 * THREE.MathUtils.smoothstep(r / R, 0.72, 1);
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, x = cx + Math.sin(a) * rx * spitz, z = cz + Math.cos(a) * rz * spitz; let q = L[0][3], d = 9; for (const o of L) { const e = (o[0] - x) ** 2 + (o[1] - y) ** 2 + (o[2] - z) ** 2; if (e < d) { d = e; q = o[3]; } }
      neu.push({ p: [x, y, z], n: [Math.sin(a), 0, Math.cos(a)], u: [0.541 + 0.015 * Math.abs((i / N) * 2 - 1), 0.846 + 0.1 * (r / R)], q });
      if (r && i) { const b = p.count + r * (N + 1) + i, c = b - N - 1; ix.push(c - 1, b, c, c - 1, b - 1, b); }
    }
  }
  const aus = new THREE.BufferGeometry(), zu = k.leib.raum.clone().invert(), dreh = new THREE.Matrix3().getNormalMatrix(zu), n0 = p.count;
  for (const [name, a] of Object.entries(g.attributes)) {
    const s = a.itemSize, alt = a.array as Uint8Array, F = alt.constructor as new (n: number) => Uint8Array, b = new THREE.BufferAttribute(new F((n0 + neu.length) * s), s, a.normalized), hol = (i: number, c: number) => a.getComponent(i, c);
    for (let i = 0; i < n0; i++) for (let c = 0; c < s; c++) b.setComponent(i, c, hol(i, c));
    neu.forEach((m, j) => { if (name === 'position') { v.set(...m.p).applyMatrix4(zu); b.setXYZ(n0 + j, v.x, v.y, v.z); } else if (name === 'normal') { v.set(...m.n).applyMatrix3(dreh).normalize(); b.setXYZ(n0 + j, v.x, v.y, v.z); } else if (name === 'uv') b.setXY(n0 + j, m.u[0], m.u[1]); else for (let c = 0; c < s; c++) b.setComponent(n0 + j, c, hol(m.q, c)); });
    aus.setAttribute(name, b);
  }
  aus.setIndex([...ix, ...Array.from(g.index!.array).map((x) => x)].map((x) => x)); aus.userData = { ...g.userData, kern: true }; return aus;
}
/** Kopftuch: Jedes Dreieck wird geviertelt und das Netz geglättet, damit der Rand ums Gesicht rund läuft und oben keine Spitze steht. Einmal je Körper. */
function verfeinere(g: THREE.BufferGeometry, k: Koerper): THREE.BufferGeometry {
  const n = g.getAttribute('position').count, ix = g.index!, mitte = new Map<number, number>(), paare: [number, number][] = [], neu: number[] = [];
  const m = (a: number, b: number) => { const s = Math.min(a, b) * n + Math.max(a, b); let i = mitte.get(s); if (i === undefined) { i = n + paare.length; paare.push([a, b]); mitte.set(s, i); } return i; };
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2), ab = m(a, b), bc = m(b, c), ca = m(c, a); neu.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  const N = n + paare.length, aus = new THREE.BufferGeometry(); aus.setIndex(neu); aus.userData = { ...g.userData, fein: true };
  for (const [name, a] of Object.entries(g.attributes)) {
    if (name === 'skinIndex' || name === 'skinWeight') continue; const s = a.itemSize, w = new Float32Array(N * s);
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) w[i * s + c] = a.getComponent(i, c);
    paare.forEach(([p, q], j) => { for (let c = 0; c < s; c++) w[(n + j) * s + c] = (a.getComponent(p, c) + a.getComponent(q, c)) / 2; });
    aus.setAttribute(name, new THREE.BufferAttribute(w, s));
  }
  const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), I = new Uint8Array(N * 4), W = new Float32Array(N * 4);
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { I[i * 4 + c] = si.getComponent(i, c); W[i * 4 + c] = sw.getComponent(i, c); }
  paare.forEach(([p, q], j) => {
    const s = new Map<number, number>(); for (const i of [p, q]) for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > 0) s.set(si.getComponent(i, c), (s.get(si.getComponent(i, c)) ?? 0) + w); }
    const l = [...s].sort((a, b) => b[1] - a[1]).slice(0, 4), z = l.reduce((a, b) => a + b[1], 0) || 1; l.forEach(([b, w], c) => { I[(n + j) * 4 + c] = b; W[(n + j) * 4 + c] = w / z; });
  });
  aus.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); aus.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  // Glätten über Bildnähte hinweg; der Rand richtet sich nur nach dem Rand
  const p = aus.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(), zu = k.leib.raum.clone().invert(), key = new Map<string, number>(), id = new Int32Array(N), P: number[][] = [], kanten = new Map<number, number>();
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); const s = `${Math.round(v.x * 4000)},${Math.round(v.y * 4000)},${Math.round(v.z * 4000)}`; let j = key.get(s); if (j === undefined) { j = P.length; key.set(s, j); P.push([v.x, v.y, v.z]); } id[i] = j; }
  const M = P.length; for (let i = 0; i < neu.length; i += 3) for (let c = 0; c < 3; c++) { const a = id[neu[i + c]], b = id[neu[i + (c + 1) % 3]]; if (a !== b) { const s = Math.min(a, b) * M + Math.max(a, b); kanten.set(s, (kanten.get(s) ?? 0) + 1); } }
  const nb: number[][] = P.map(() => []), rand: number[][] = P.map(() => []); for (const [s, z] of kanten) { const a = Math.floor(s / M), b = s % M; nb[a].push(b); nb[b].push(a); if (z === 1) { rand[a].push(b); rand[b].push(a); } }
  const oben = k.leib.schaedel.oben;
  for (let r = 0; r < 14; r++) { const q = P.map((o, i) => { const l = rand[i].length ? rand[i] : nb[i]; if (!l.length || (rand[i].length && rand[i].length !== 2)) return o; const f = (r % 2 ? -0.53 : 0.5); return o.map((x, c) => x + (l.reduce((s, j) => s + P[j][c], 0) / l.length - x) * f); }); q.forEach((o, i) => { P[i] = o; }); }
  for (const o of P) { const h = o[1] - (oben + 0.014); if (h > 0) o[1] -= h * 0.8; }
  for (let i = 0; i < N; i++) { const o = P[id[i]]; v.set(o[0], o[1], o[2]).applyMatrix4(zu); p.setXYZ(i, v.x, v.y, v.z); }
  glatteNormalen(aus); return aus;
}
/** Das Tuch stand hinten als Spitze vom Rücken ab: dort weich anlegen. Einmal je Körper. */
function legeAn(h: THREE.BufferGeometry[], k: Koerper) {
  const v = new THREE.Vector3(), zu = k.leib.raum.clone().invert();
  for (const g of h) {
    if (g.userData.liegtAn) continue; g.userData.liegtAn = true; const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); const tief = k.info.auge - 0.17 - v.y, aus = -0.125 - v.z; if (tief < 0 || aus < 0) continue; const f = Math.min(1, tief / 0.04); v.z += aus * 0.72 * f; v.y -= aus * 0.45 * f; v.applyMatrix4(zu); p.setXYZ(i, v.x, v.y, v.z); }
    schmiege(g, k, zu); p.needsUpdate = true; glatteNormalen(g);
  }
}
/** Neue Normalen in Fließkomma (die gelieferten sind auf acht Bit gerundet), über Bildnähte hinweg gemittelt */
function glatteNormalen(g: THREE.BufferGeometry) {
  g.deleteAttribute('normal'); g.computeVertexNormals(); const p = g.getAttribute('position'), n = g.getAttribute('normal'), m = new Map<string, number[]>();
  const key = (i: number) => `${Math.round(p.getX(i) * 5000)},${Math.round(p.getY(i) * 5000)},${Math.round(p.getZ(i) * 5000)}`;
  for (let i = 0; i < p.count; i++) { const s = m.get(key(i)); if (s) { s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); } else m.set(key(i), [n.getX(i), n.getY(i), n.getZ(i)]); }
  for (let i = 0; i < p.count; i++) { const [x, y, z] = m.get(key(i))!, l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
}
/** Unter dem Kinn fällt das Tuch weich auf Schultern und Brust, statt als steifer Kragen abzustehen: Jeder Punkt rückt an den Stoff darunter heran, ein Rest der Falten bleibt. */
function schmiege(tuch: THREE.BufferGeometry, k: Koerper, zu: THREE.Matrix4) {
  /* Unter dem Tuch liegt der Kittel, wenn es einen gibt, sonst das Shirt */ const unter = k.kittel ? k.kittel[0] : k.nah, p = tuch.getAttribute('position'), si = tuch.getAttribute('skinIndex'), sw = tuch.getAttribute('skinWeight'), qi = unter.getAttribute('skinIndex'), qw = unter.getAttribute('skinWeight'), I: number[] = [], q = unter.getAttribute('position'), nq = unter.getAttribute('normal'), v = new THREE.Vector3(), w = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(k.leib.raum), P: number[] = [], A = k.info.auge, ss = THREE.MathUtils.smoothstep;
  for (let i = 0; i < q.count; i += 1) { v.fromBufferAttribute(q, i).applyMatrix4(k.leib.raum); if (v.y > A - 0.12 || v.y < A - 0.62 || Math.abs(v.x) > 0.32) continue; w.fromBufferAttribute(nq, i).applyMatrix3(nm).normalize(); P.push(v.x, v.y, v.z, w.x, w.y, w.z); I.push(i); }
  const G = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number, c: number) => (c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : c === 2 ? a.getZ(i) : a.getW(i));
  for (let i = 0; i < p.count; i++) for (let runde = 0; runde < 3; runde++) {
    v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); const f = ss(A - v.y, 0.15, 0.215); if (f <= 0) break;
    let best = 9; for (let j = 0; j < P.length; j += 6) { const d = (P[j] - v.x) ** 2 + (P[j + 1] - v.y) ** 2 + (P[j + 2] - v.z) ** 2; if (d < best) best = d; }
    if (best > 0.02) break; const weit = (Math.sqrt(best) + 0.025) ** 2; let g = 0, abstand = 0; w.set(0, 0, 0); // gemittelt über die Nachbarn, damit der Saum ruhig bleibt
    for (let j = 0; j < P.length; j += 6) { const dx = v.x - P[j], dy = v.y - P[j + 1], dz = v.z - P[j + 2], d = dx * dx + dy * dy + dz * dz; if (d > weit) continue; const m = 1 - d / weit + 0.02; g += m; abstand += (dx * P[j + 3] + dy * P[j + 4] + dz * P[j + 5]) * m; w.x += P[j + 3] * m; w.y += P[j + 4] * m; w.z += P[j + 5] * m; }
    abstand /= g; const soll = 0.017 + Math.max(0, abstand - 0.013) * 0.35; if (abstand <= soll + 0.001 && abstand > 0.012) break; // zu nah: hinaus, damit nichts durchsticht

    v.addScaledVector(w.normalize(), (soll - abstand) * f); v.applyMatrix4(zu); p.setXYZ(i, v.x, v.y, v.z);
  }
  // Der Saum folgt denselben Gelenken wie der Stoff, auf dem er liegt: Sonst drückt ihn der gesenkte Arm nach vorn weg
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); const f = ss(A - v.y, 0.17, 0.215); if (f <= 0) continue; const m = new Map<number, number>(); let g = 0;
    for (let j = 0; j < I.length; j++) { const d = (P[j * 6] - v.x) ** 2 + (P[j * 6 + 1] - v.y) ** 2 + (P[j * 6 + 2] - v.z) ** 2; if (d > 0.0025) continue; const u = (1 - d / 0.0025) ** 2; for (let c = 0; c < 4; c++) { const x = G(qw, I[j], c) * u; if (x > 0) { m.set(G(qi, I[j], c), (m.get(G(qi, I[j], c)) ?? 0) + x); g += x; } } }
    if (g <= 0) continue; for (const [b, x] of m) m.set(b, (x / g) * f); for (let c = 0; c < 4; c++) m.set(G(si, i, c), (m.get(G(si, i, c)) ?? 0) + G(sw, i, c) * (1 - f));
    const L = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, b) => a + b[1], 0); while (L.length < 4) L.push([0, 0]); const w4 = L.map((x) => Math.round((x[1] / s) * 255)); w4[0] += 255 - w4[0] - w4[1] - w4[2] - w4[3];
    si.setXYZW(i, L[0][0], L[1][0], L[2][0], L[3][0]); sw.setXYZW(i, w4[0] / 255, w4[1] / 255, w4[2] / 255, w4[3] / 255);
  }
  si.needsUpdate = sw.needsUpdate = true;
}
/** Langes Haar fällt über den Rucksack statt durch ihn hindurch. */
function ueberSack(g: THREE.BufferGeometry, k: Koerper): THREE.BufferGeometry {
  if (!k.sackAussen) return g;
  const p = g.getAttribute('position').clone(), v = new THREE.Vector3(), zu = k.leib.raum.clone().invert();
  // mittlere Tiefe je Höhe: Der Strang wird als Ganzes verschoben, damit ein Zopf rund bleibt
  const bin = new Map<number, [number, number]>(), fach = (y: number) => Math.round(y * 40);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); if (v.z > 0) continue; const b = bin.get(fach(v.y)); if (b) { b[0] += v.z; b[1]++; } else bin.set(fach(v.y), [v.z, 1]); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); if (v.z > 0 || v.y > k.info.auge - 0.1) continue;
    const a = k.sackAussen(v.x, v.y); if (!a || a.w <= 0) continue;
    const b = bin.get(fach(v.y))!, soll = a.z - 0.03 + THREE.MathUtils.clamp(v.z - b[0] / b[1], -0.024, 0.024); if (v.z <= soll) continue;
    const dz = (soll - v.z) * a.w; v.z += dz; v.y -= dz * 0.45; v.applyMatrix4(zu); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute('position', p); return g;
}
/** Kopftuch: weiche Faltenzüge vom Kinn zu den Schultern, dunkler unter dem Kinn, ein schmaler Schattenrand rund ums Gesicht */
const faltenwurf = new WeakMap<THREE.BufferGeometry, Float32Array>();
function falten(g: THREE.BufferGeometry, k: Koerper, c: Uint8Array) {
  let F = faltenwurf.get(g); if (!F) faltenwurf.set(g, (F = rechneFalten(g, k)));
  for (let i = 0; i < c.length; i++) c[i] = Math.min(255, c[i] * F[(i / 3) | 0]);
}
function rechneFalten(g: THREE.BufferGeometry, k: Koerper) {
  const p = g.getAttribute('position'), v = new THREE.Vector3(), n = p.count, ix = g.index, P: number[] = [], ss = THREE.MathUtils.smoothstep, auge = k.info.auge, F = new Float32Array(n);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); P.push(v.x, v.y, v.z); }
  // Offene Kanten gehören nur zu einem Dreieck; die am Gesicht bilden den Rand
  const nr = (i: number) => `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`, kanten = new Map<string, number[]>(), rand: number[] = [];
  if (ix) for (let i = 0; i < ix.count; i += 3) for (let e = 0; e < 3; e++) { const a = ix.getX(i + e), b = ix.getX(i + ((e + 1) % 3)), s = [nr(a), nr(b)].sort().join('|'); if (kanten.has(s)) kanten.set(s, []); else kanten.set(s, [a, b]); }
  for (const w of kanten.values()) for (const i of w) if (P[i * 3 + 1] > auge - 0.16 && P[i * 3 + 2] > 0) rand.push(i);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1] - auge, z = P[i * 3 + 2], w = Math.atan2(x, z), tief = ss(-y, 0.05, 0.2);
    let f = 0.86 + 0.17 * Math.sin(Math.abs(w) * 7 + y * 34) * (0.4 + 0.6 * tief) + 0.07 * Math.sin(w * 11 - y * 21);
    f *= 1 - 0.28 * Math.exp(-(((y + 0.15) / 0.035) ** 2)) * ss(z, 0, 0.08); // unter dem Kinn
    let d = 1; for (const r of rand) d = Math.min(d, Math.hypot(x - P[r * 3], P[i * 3 + 1] - P[r * 3 + 1], z - P[r * 3 + 2]));
    f *= 1 - 0.36 * (1 - ss(d, 0.004, 0.024)); F[i] = f;
  }
  return F;
}
/** Wer im Haus unterwegs ist, teilt sich wenige Grundkörper. Kiefer, Nase, Wangen, Kinn und Stirn fallen darum bei allen etwas anders aus.
 *  Rund um die Augen bleibt alles, wie es ist: dort sitzen Lider und Brille. */
function gesichtsform(g: THREE.BufferGeometry, k: Koerper, samen: number) {
  const a = k.info.augen; if (a?.length !== 2) return;
  const z = (n: number) => { const s = Math.sin((samen % 99991) * 0.137 + n * 12.9898) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const [kiefer, nase, nasenlang, wange, kinn, stirn, mundbreit, schief] = [z(1), z(2), z(3), z(4), z(5), z(6), z(7), z(8)];
  const p = g.getAttribute('position').clone(), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), kopf = k.namen.indexOf('Head'), kief = k.namen.indexOf('Kiefer'), mimik = [...MIMIK, 'Lid'].map((x) => k.namen.indexOf(x)), zurueck = k.leib.raum.clone().invert(), v = new THREE.Vector3(), ss = THREE.MathUtils.smoothstep;
  const ey = a[0][1], ez = a[0][2], hut = (x: number, y: number, rx: number, ry: number, mx: number, my: number) => Math.exp(-(((x - mx) / rx) ** 2) - ((y - my) / ry) ** 2);
  for (let i = 0; i < p.count; i++) {
    let w = 0; for (let j = 0; j < 4; j++) { const q = si.getComponent(i, j); if (q === kopf || q === kief || mimik.includes(q)) w += sw.getComponent(i, j); }
    if (w < 0.5) continue;
    v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum);
    const y = v.y - ey, vor = ss(v.z, ez - 0.075, ez - 0.02), ax = Math.abs(v.x); if (y < -0.16 || y > 0.13) continue;
    const unten = ss(-y, 0.035, 0.085) * ss(y, -0.155, -0.12);
    let sx = 1 + unten * kiefer * 0.075 + hut(ax, y, 0.02, 0.018, 0, -0.036) * nase * 0.17 * vor + hut(ax, y, 0.03, 0.012, 0.012, -0.068) * mundbreit * 0.07 * vor + ss(y, 0.03, 0.08) * stirn * 0.025;
    sx += hut(ax, y, 0.028, 0.024, 0.045, -0.04) * wange * 0.05;
    v.x = v.x * sx + unten * schief * 0.0016;
    v.z += vor * (hut(ax, y, 0.013, 0.013, 0, -0.034) * nasenlang * 0.0045 + hut(ax, y, 0.02, 0.016, 0, -0.105) * kinn * 0.0045 + hut(ax, y, 0.03, 0.02, 0.035, -0.042) * wange * 0.0025);
    v.y += vor * (hut(ax, y, 0.03, 0.02, 0, -0.11) * -kinn * 0.0035);
    v.applyMatrix4(zurueck); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute('position', p);
}

/** Eigener Stoff der Spielfigur: dieselbe Karte und dasselbe Grafikprogramm, aber eigene Werte für Muster, Motiv, Augen und Schuhe */
const armrichtung = (k: Koerper) => { const o = (n: string) => new THREE.Vector3().setFromMatrixPosition(k.invers[k.leib.namen.indexOf(n)].clone().invert()).applyMatrix4(k.leib.raum), d = o('lowerarm_l').sub(o('upperarm_l')), l = Math.hypot(d.x, d.y) || 1; return new THREE.Vector2(-d.y / l, Math.abs(d.x) / l); };
function eigenerStoff(k: Koerper, e: Aufmachung): THREE.Material {
  const m = material((k.mat as THREE.MeshLambertMaterial).map!, false), f = (t: [number, number, number]) => new THREE.Vector3(t[0], t[1], t[2]).divideScalar(255), a = k.info.augen ?? [], w = (x: string[], y: string | undefined) => Math.max(0, x.indexOf(y ?? ''));
  const punkte = MOTIVE[e.motiv ?? ''] ?? [], P = Array.from({ length: MOTIVPUNKTE }, (_, i) => new THREE.Vector2(...(punkte[i] ?? [0, 0]))), hell = new THREE.Vector3(1, 1, 1), hoch = k.info.groesse / 1.75, klein = e.schnitt === 'jacke' || e.schnitt === 'college' || e.schnitt === 'hemd';
  Object.assign(m.userData, k.mat.userData, { oben: ({ hemd: 1, strick: 2 } as Record<string, number>)[e.schnitt ?? ''] ?? 0, eigen: {
    uEigen: 1, uZweit: f(stoffton(FARBEN.zweit[e.zweit ?? 0])), uMuster: w(['uni', 'ringel', 'block', 'band', 'karo', 'punkte', 'aermel', 'verlauf'], e.muster), uSpr: e.sprossen === 'viele' ? 1 : e.sprossen === 'zart' ? 0.5 : 0,
    uIris: e.auge === undefined ? new THREE.Vector4() : new THREE.Vector4(...new THREE.Color(FARBEN.auge[e.auge]).toArray(), 1), uAugen: a.length === 2 ? new THREE.Vector3(Math.abs(a[0][0]), a[0][1], k.info.augenradius ?? 0.0154) : hell,
    uMotiv: P, uMotivN: punkte.length, uMotivOrt: klein ? new THREE.Vector4(0.072 * hoch, 1.30 * hoch, 0.026, 0) : new THREE.Vector4(0, 1.245 * hoch, (e.schnitt === 'hoodie' ? 0.05 : 0.062) * hoch, 0), uBeinArt: e.hosenart === 'jogger' ? 1 : e.hosenart === 'shorts' ? 3 : e.hosenart && e.hosenart !== 'jeans' ? 2 : 0,
    uSchuh: e.schuhe === undefined ? new THREE.Vector4() : new THREE.Vector4(...f(stoffton(FARBEN.schuhe[e.schuhe])).toArray(), 1), uBund: e.schnitt === 'college' ? 1 : 0, uArm: armrichtung(k), uGlatt: (e.schnitt ?? 'shirt') === 'shirt' ? 0 : e.schnitt !== 'hemd' ? 0.97 : k.id === 'kd' ? 0 : 0.92,
  } });
  return m;
}

function* mache(f: Figur, k: Koerper): Generator<void, void> {
  const o = f.opt, modell = new THREE.Group();
  const wurzel = k.wurzel.clone(true) as THREE.Bone, b: Record<string, THREE.Bone> = {};
  wurzel.traverse((x) => { if ((x as THREE.Bone).isBone) b[x.name] = x as THREE.Bone; });
  const skelett = new THREE.Skeleton(k.namen.map((n) => b[n]), k.invers);
  modell.add(wurzel); modell.rotation.y = Math.PI;
  const netz = (g: THREE.BufferGeometry, m: THREE.Material, sichtbar: boolean) => {
    const s = new THREE.SkinnedMesh(g, m); s.bind(skelett, new THREE.Matrix4()); s.castShadow = true; s.receiveShadow = false; s.visible = sichtbar; s.frustumCulled = true;
    s.boundingSphere = g.boundingSphere!.clone(); s.boundingBox = g.boundingBox!.clone();
    s.onBeforeShadow = () => zeigeFassung(s.geometry, false); // im Schatten sieht man keine Einzelheiten
    s.onBeforeRender = (_r, _s, kamera) => { n.gesehen = performance.now(); n.abstand = kamera.position.distanceTo(tmpW.setFromMatrixPosition(f.gruppe.matrixWorld)); zeigeFassung(s.geometry, n.abstand < (sichtbar ? MITTEL_AB : GANZ_FERN)[figurenStufe]); };
    modell.add(s); return s;
  };
  const sack = o.rucksack !== undefined, vorlage = VORLAGE[f.opt.frisur], frisur = f.opt.frisur in FRISUR ? (vorlage && f.opt.eigen ? f.opt.frisur : FRISUR[f.opt.frisur]) : 'short02';
  if (vorlage && f.opt.eigen && !k.haare[f.opt.frisur] && k.haare[vorlage]) k.haare[f.opt.frisur] = frisiere(f.opt.frisur, k.haare[vorlage], k.leib);
  let h = frisur ? (k.haare[frisur] ?? k.haare.short02 ?? Object.values(k.haare)[0] ?? null) : null;
  const n: Neu = {
    standQ: {}, k, modell, nah: [], fern: [], mixer: new THREE.AnimationMixer(modell), akt: {}, gew: {}, zeiten: {}, b, zeit: -1, ort: new THREE.Vector3(), tempo: 0, gangV: 0, takt: (f.takt * 0.37) % 1, abstand: 0, gesehen: performance.now(), istFern: false, gier: 0, nick: 0, winkMass: 0, bild: 0, blinzel: -(f.takt * 1.7) % 4, takt0: f.takt % 6.28, augeG: 0, augeN: 0, mund: null, sitzQ: {}, ueber: {}, sitzAkt: 0, ikY: 0, wechsel: 0, fuss: null, kleid: [], warmesKleid: null, warm: false,
  };
  if (frisur && h && o.frisur === 'tuch') { if (k.haare[frisur] === h && !h[0].userData.fein) h = k.haare[frisur] = [verfeinere(h[0], k), h[1]]; legeAn(h, k); } else if (h) { if (frisur === 'ponytail01' && k.haare[frisur]) h = k.haare[frisur] = [zopfKern(h[0], k), zopfKern(h[1], k)]; if (frisur === 'braid01') zopfAuflegen(h, k); liegtAuf(h, k); }
  const mitKittel = !!o.kittel && !!k.kittel, mantel = o.frisur === 'tuch' && k.kittelTuch ? k.kittelTuch : k.kittel; // unter dem Kopftuch die Fassung ohne verdeckte Flächen
  const dazu = (g: THREE.BufferGeometry, i: 0 | 1) => (mitKittel ? mergeGeometries([g, mantel![i]], false)! : g);
  const nahG = dazu(sack ? k.mitSack : k.nah, 0), fernG = dazu(sack ? k.mitSackFern : k.fern, 1), art = `${frisur}${sack}${mitKittel}`;
  yield;
  const stoppel = o.frisur === 'stoppeln' ? k.haare.short04 : null, kopfhaar = stoppel ?? (vorlage && o.eigen && ['afro', 'knoten', 'doppel'].includes(o.frisur) ? k.haare[vorlage] : null) ?? (o.frisur !== 'tuch' ? h : null), haarP: number[] = [], stoff = o.eigen ? eigenerStoff(k, o.eigen) : k.mat, kante = o.eigen && o.frisur !== 'tuch' ? hutkante(k.leib, o.eigen.deckel) : null;
  if (o.eigen && h && o.frisur !== 'tuch') { const p = h[0].getAttribute('position'), hu = h[0].getAttribute('uv'), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) if (haarDeckt(hu.getX(i), hu.getY(i))) { v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); haarP.push(v.x, v.y, v.z); } }
  if (o.eigen) modell.userData.stoff = stoff;
  const naehe = function* (warm: boolean): Generator<void, (THREE.BufferGeometry | null)[]> {
    const mass = { haar: haarP } as { m?: Mass; haar: number[] };
    const g: (THREE.BufferGeometry | null)[] = [(yield* faerbe(nahG, k, o, kopfhaar ? [kopfhaar[0], art + o.frisur + 'n'] : undefined, warm, undefined, mass))]; yield; g.push((yield* faerbe(fernG, k, o, kopfhaar ? [kopfhaar[1], art + o.frisur + 'f'] : undefined, warm, undefined, mass))); yield;
    if (sack) { sackNachHinten(g[0]!, k.nah.index!.count, nahG.index!.count); sackNachHinten(g[1]!, k.fern.index!.count, fernG.index!.count); } g.push(h && (yield* faerbe(h[0], null, o, undefined, false, k))); yield; g.push(h && (yield* faerbe(h[1], null, o, undefined, false, k))); yield;
    if (sack && o.frisur !== 'tuch' && o.frisur !== 'halblang') for (const x of g.slice(2)) if (x) ueberSack(x, k);
    yield;
    if (!warm && o.eigen?.schnitt === 'hoodie' && mass.m && o.frisur !== 'tuch') for (const x of g.slice(2)) if (x) ueberKapuze(x, mass.m);
    if (kante) for (const x of g.slice(2)) if (x) unterDenHut(x, k.leib, kante);
    if (warm && o.hut === 'haube' && o.frisur !== 'tuch') for (const x of g.slice(2)) if (x) haareUnterHaube(x, k.leib);
    return g;
  };
  n.kleid = yield* naehe(false); yield; if (WINTER && !mitKittel) n.warmesKleid = yield* naehe(true); yield;
  for (const g of [n.kleid[0], n.warmesKleid?.[0]]) if (g) { mitMittelfassung(g, 0.3, 0.004 / massstabVon(k)); yield; }
  for (const g of [n.kleid[1], n.warmesKleid?.[1]]) if (g) { mitMittelfassung(g, 0.28, 0.012 / massstabVon(k)); yield; }
  if (f.weg) { for (const g of [...n.kleid, ...(n.warmesKleid ?? [])]) g?.dispose(); return; } // inzwischen weggeräumt
  n.nah.push(netz(n.kleid[0]!, stoff, true)); n.fern.push(netz(n.kleid[1]!, stoff, false));
  if (h) { // aus der Nähe erst die Innenseite der Haare, dann die Außenseite; in der Ferne genügt ein Durchgang
    const g = n.kleid[2]!, innen = netz(g, haarInnen!, true), aussen = netz(g, o.frisur === 'tuch' ? tuchStoff(k) : haarAussen!, true); innen.castShadow = false;
    n.nah.push(innen, aussen); n.fern.push(netz(n.kleid[3]!, haarMat!, false));
  }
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
  if (!f.weg) baueMund(n);
  f.gruppe.getWorldPosition(n.ort);
  schritt(f, 0, 0.0001);
  f.beiFertig?.(); f.beiFertig = undefined;
}
/** Schal, Haube, Kapuze stehen im Netz hinter dem Rucksack. Er rückt ans Ende, damit er sich abnehmen lässt (legeSackAb) */
function sackNachHinten(g: THREE.BufferGeometry, koerper: number, mitSack: number) {
  const ix = g.index!; koerper += (g.userData.mehr as number | undefined) ?? 0; mitSack += (g.userData.mehr as number | undefined) ?? 0; g.userData.ohneSack = koerper + ix.count - mitSack; if (ix.count <= mitSack) return;
  const a = ix.array, b = a.slice(); b.set(a.subarray(mitSack), koerper); b.set(a.subarray(koerper, mitSack), koerper + ix.count - mitSack); g.setIndex(new THREE.BufferAttribute(b, 1));
}

/** Rucksack abnehmen: Im Netz der Figur stehen seine Flächen hinter denen des Körpers, dort endet dann das Zeichnen.
 *  Gibt ihn als eigenes Netz zurück, das aufrecht auf seinem Boden steht. Mit an = true kommt er wieder auf den Rücken. */
export function legeSackAb(f: Figur, an = false): THREE.Mesh | null {
  const n = f.neu; if (!n || f.opt.rucksack === undefined) return null;
  const bis = (g: THREE.BufferGeometry, sonst: number) => (g.userData.ohneSack as number | undefined) ?? sonst, nah = bis(n.kleid[0]!, n.k.nah.index!.count);
  for (const k of [n.kleid, n.warmesKleid]) if (k) { k[0]!.setDrawRange(0, an ? (k[0]!.userData.fassungen as Fassungen | undefined)?.fein ?? Infinity : bis(k[0]!, n.k.nah.index!.count)); k[1]!.setDrawRange(0, an ? (k[1]!.userData.fassungen as Fassungen | undefined)?.fein ?? Infinity : bis(k[1]!, n.k.fern.index!.count)); }
  if (an) return null;
  const g = n.kleid[0]!, i = g.index!, ende = (g.userData.fassungen as Fassungen | undefined)?.fein ?? i.count, eigen = new THREE.BufferGeometry(), kiste = new THREE.Box3(), v = new THREE.Vector3(), p = g.getAttribute('position');
  for (const name of Object.keys(g.attributes)) if (!name.startsWith('skin')) eigen.setAttribute(name, g.attributes[name]);
  eigen.setIndex(Array.from(i.array.slice(nah, ende))); for (let j = nah; j < ende; j++) kiste.expandByPoint(v.fromBufferAttribute(p, i.getX(j)).applyMatrix4(n.k.leib.raum));
  if (kiste.isEmpty()) return null;
  eigen.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const netz = new THREE.Mesh(eigen, n.nah[0].material), halt = new THREE.Mesh(); netz.castShadow = true; netz.matrixAutoUpdate = false;
  netz.matrix.makeTranslation(-(kiste.min.x + kiste.max.x) / 2, -kiste.min.y, -(kiste.min.z + kiste.max.z) / 2).multiply(n.k.leib.raum); halt.add(netz); return halt;
}

const WINTER = jahreszeit() === 'winter';
/** Im Fenster „Deine Figur“ sieht man die gewählte Kleidung auch im Winter draußen ohne Winterjacke */
let anprobe = false;
export function setzeAnprobe(an: boolean) { anprobe = an; if (spielerFigur?.neu) spielerFigur.neu.bild = 0; }
/** Im Winter tragen draußen alle Jacke, Schal und manche eine Haube; an der Haustür kommt das weg. */
function kleide(n: Neu, warm: boolean) {
  if (anprobe) warm = false;
  if (!n.warmesKleid || n.warm === warm) return;
  n.warm = warm; const k = warm ? n.warmesKleid : n.kleid;
  n.nah[0].geometry = k[0]!; n.fern[0].geometry = k[1]!; if (k[2]) { n.nah[1].geometry = n.nah[2].geometry = k[2]; n.fern[1].geometry = k[3]!; }
}

// ---------------------------------------------------------------- Mund: beim Reden öffnet sich ein kleiner dunkler Spalt
/** Sucht die Lippenspalte auf der Mittellinie des Gesichts: die erste Kerbe unter der Nase. Gibt Höhe und Tiefe im Raum der Figur. */
function findeMund(g: THREE.BufferGeometry, info: KoerperInfo, wurzel: THREE.Object3D, skelett: THREE.Skeleton): [number, number] | null {
  const i = skelett.bones.findIndex((x) => x.name === 'Head'), a = info.augen;
  if (i < 0 || a?.length !== 2) return null;
  wurzel.updateMatrixWorld(true);
  const M = new THREE.Matrix4().multiplyMatrices(skelett.bones[i].matrixWorld, skelett.boneInverses[i]), pos = g.getAttribute('position'), v = new THREE.Vector3();
  const ey = a[0][1], ez = a[0][2], P: [number, number][] = [];
  for (let j = 0; j < pos.count; j++) {
    v.fromBufferAttribute(pos, j).applyMatrix4(M);
    if (Math.abs(v.x) < 0.003 && v.y < ey - 0.055 && v.y > ey - 0.082 && v.z > ez - 0.02) P.push([v.y, v.z]);
  }
  P.sort((p, q) => q[0] - p[0]);
  let vorn = -1;
  for (const p of P) { if (p[1] <= vorn - 0.004) return [p[0], p[1]]; vorn = Math.max(vorn, p[1]); }
  return null;
}
/** Unterlippe und Kinn hängen an einem eigenen Gelenk „Kiefer“ am Kopf: so kann jede Figur für sich den Mund bewegen.
 *  Gibt die Richtung „nach unten“ im Raum des Kopfgelenks zurück (Länge = 1 Meter). */
function baueKiefer(g: THREE.BufferGeometry, mund: [number, number], wurzel: THREE.Object3D, skelett: THREE.Skeleton): THREE.Vector3 | null {
  const hi = skelett.bones.findIndex((x) => x.name === 'Head'), pos = g.getAttribute('position'), nor = g.getAttribute('normal'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
  if (hi < 0 || !nor || !si || !sw || skelett.bones.length > 250) return null;
  wurzel.updateMatrixWorld(true);
  const kopf = skelett.bones[hi], M = new THREE.Matrix4().multiplyMatrices(kopf.matrixWorld, skelett.boneInverses[hi]), v = new THREE.Vector3();
  const kiefer = new THREE.Bone(); kiefer.name = 'Kiefer'; kopf.add(kiefer);
  const ki = skelett.bones.length; skelett.bones.push(kiefer); skelett.boneInverses.push(skelett.boneInverses[hi].clone());
  let my = mund[0]; const mz = mund[1], stufe = THREE.MathUtils.smoothstep;
  // Die Lippenlinie fällt in der Mitte zur Spitze der Oberlippe ab: offen hing sie als Zacken in den Mund. Die Mitte auf die Höhe daneben heben.
  let rand = Infinity;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(M);
    const ax = Math.abs(v.x);
    if (ax > 0.009 && ax < 0.0135 && v.z > mz - 0.014 && Math.abs(v.y - my) < 0.006 && nor.getY(i) < -0.25) rand = Math.min(rand, v.y);
  }
  const heben = THREE.MathUtils.clamp(rand - my, 0, 0.004);
  if (heben > 0.0002) {
    const Mi = M.clone().invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(M);
      const ax = Math.abs(v.x), dy = Math.abs(v.y - my);
      if (ax >= 0.011 || dy >= 0.0045 || v.z < mz - 0.016) continue;
      v.y += heben * (1 - (ax / 0.011) ** 2) * (1 - dy / 0.0045); v.applyMatrix4(Mi); pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true; my += heben; mund[0] = my;
  }
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(M);
    const ax = Math.abs(v.x);
    if (ax > 0.028 || v.y > my + 0.0015 || v.y < my - 0.05 || v.z < mz - 0.04) continue;
    if (v.y > my - 0.0012 && nor.getY(i) <= 0.05) continue; // an der Spalte: nur die Oberseite der Unterlippe
    if (v.y > my - 0.003 && nor.getY(i) < -0.5) continue; // Unterseite der Oberlippe: hing sie am Kiefer, zog sie einen Zacken in den offenen Mund
    const w = (1 - stufe(ax, 0.011, 0.027)) * stufe(v.y, my - 0.05, my - 0.018);
    if (w < 0.01) continue;
    const idx = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], gew = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)];
    const h = idx.findIndex((x, j) => x === hi && gew[j] > 0); if (h < 0) continue;
    let frei = gew.findIndex((x, j) => j !== h && x <= 0);
    if (frei < 0) { frei = gew.reduce((m, x, j) => (j !== h && (m < 0 || x < gew[m]) ? j : m), -1); gew[h] += gew[frei]; }
    const teil = gew[h] * w; gew[h] -= teil; gew[frei] = teil; idx[frei] = ki;
    si.setXYZW(i, idx[0], idx[1], idx[2], idx[3]); sw.setXYZW(i, gew[0], gew[1], gew[2], gew[3]);
  }
  si.needsUpdate = true; sw.needsUpdate = true;
  const q = new THREE.Quaternion(), s = new THREE.Vector3(); kopf.matrixWorld.decompose(v, q, s);
  return new THREE.Vector3(0, -1, -0.25).applyQuaternion(q.invert()).divideScalar(s.x || 1);
}
/** Gewichte liegen als ganze Zahlen im Speicher. Fehlt nach dem Umverteilen ein Zweihundertfünfundfünfzigstel, rutscht der Punkt um 6 mm zum Ursprung: Das stärkste Gewicht gleicht aus. */
function ganzeSumme(g: THREE.BufferGeometry) {
  const sw = g.getAttribute('skinWeight') as THREE.BufferAttribute | undefined; if (!sw) return;
  const a = sw.array, voll = !sw.normalized ? 1 : a instanceof Uint8Array ? 255 : a instanceof Uint16Array ? 65535 : 1;
  for (let i = 0; i < a.length; i += 4) {
    let s = 0, k = i; for (let j = i; j < i + 4; j++) { s += a[j]; if (a[j] > a[k]) k = j; }
    if (s !== voll && s > 0) a[k] += voll - s;
  }
  sw.needsUpdate = true;
}
/** Zopf, langes Haar und Rucksack hängen an eigenen Gelenken und schwingen nach (siehe schwinge). wert = wie stark ein Punkt mitgeht (0 bis 1). */
function baueSchwung(name: string, an: string, ort: THREE.Vector3, netze: THREE.BufferGeometry[], wert: (v: THREE.Vector3) => number, skelett: THREE.Skeleton) {
  const hi = skelett.bones.findIndex((x) => x.name === an); if (hi < 0 || skelett.bones.length > 250) return;
  const eltern = skelett.bones[hi], M = new THREE.Matrix4().multiplyMatrices(eltern.matrixWorld, skelett.boneInverses[hi]), T = new THREE.Matrix4().setPosition(ort), v = new THREE.Vector3();
  const bn = new THREE.Bone(); bn.name = name; new THREE.Matrix4().copy(eltern.matrixWorld).invert().multiply(T).decompose(bn.position, bn.quaternion, bn.scale);
  let da = false; const ni = skelett.bones.length;
  for (const g of netze) {
    const pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    for (let i = 0; i < pos.count; i++) {
      const w = wert(v.fromBufferAttribute(pos, i).applyMatrix4(M)); if (w < 0.01) continue; da = true;
      const idx = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], gew = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)];
      let k = 0; for (let j = 1; j < 4; j++) if (gew[j] < gew[k]) k = j; // der schwächste Platz wird frei
      const rest = 1 - gew[k]; for (let j = 0; j < 4; j++) gew[j] = j === k ? w : (gew[j] / (rest || 1)) * (1 - w); idx[k] = ni;
      si.setXYZW(i, idx[0], idx[1], idx[2], idx[3]); sw.setXYZW(i, gew[0], gew[1], gew[2], gew[3]);
    }
    si.needsUpdate = true; sw.needsUpdate = true;
  }
  if (!da) return;
  eltern.add(bn); bn.updateMatrixWorld(true); skelett.bones.push(bn); skelett.boneInverses.push(new THREE.Matrix4().copy(T).invert().multiply(M));
}
/** Federpendel in der Welt: Die Spitze folgt der Ruhelage mit Trägheit. fallen = wie sehr sie senkrecht hängt statt starr mitzugehen */
interface Pendel { bn: THREE.Bone; ruhe: THREE.Quaternion; spitze: THREE.Vector3; v: THREE.Vector3; ziel: THREE.Vector3; lang: number; takt: number; daempfung: number; fallen: number; grenze: number; neu: boolean }
const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3(), pD = new THREE.Vector3(), pE = new THREE.Vector3(), pQ = new THREE.Quaternion(), pR = new THREE.Quaternion();
function schwinge(f: Figur, n: Neu, dt: number) {
  if (!n.pendel) {
    n.pendel = []; const neu = (name: string, lang: number, takt: number, daempfung: number, fallen: number, grenze: number) => { const bn = n.b[name]; if (bn) n.pendel!.push({ bn, ruhe: bn.quaternion.clone(), spitze: new THREE.Vector3(), v: new THREE.Vector3(), ziel: new THREE.Vector3(), lang, takt, daempfung, fallen, grenze, neu: true }); };
    neu('Zopf', 0.22, 1.9, 0.22, 0.75, 0.6); neu('Sack', 0.35, 3.4, 0.3, 0, 0.1);
  }
  if (!n.pendel.length) return;
  const w = f.gruppe.rotation.y; pD.set(-Math.sin(w), 0, -Math.cos(w)); // Blickrichtung
  for (const p of n.pendel) {
    const e = p.bn.parent!; e.updateWorldMatrix(true, false); pA.copy(p.bn.position).applyMatrix4(e.matrixWorld); // Aufhängung
    e.matrixWorld.decompose(pB, pQ, pC); pR.copy(pQ).multiply(p.ruhe); pB.set(0, -1, 0).applyQuaternion(pR); // Ruhelage: nach unten, mit dem Gelenk gedreht
    pC.copy(pB); if (p.fallen) { pC.lerp(tmpV.set(0, -1, 0), p.fallen); if (n.b.Sack && f.opt.rucksack !== undefined) { const h = n.b.neck_01.matrixWorld.elements, u = n.b.pelvis.matrixWorld.elements; pC.addScaledVector(pD, -0.1 - 1.35 * Math.max(0, ((h[12] - u[12]) * pD.x + (h[14] - u[14]) * pD.z) / Math.max(0.2, h[13] - u[13]))); } pC.normalize(); } // vorgebeugt steigt der Rucksack mit // langes Haar liegt über dem Rucksack (ueberSack)
    tmpW.copy(pA).addScaledVector(pC, p.lang);
    if (p.neu || p.spitze.distanceToSquared(tmpW) > 0.5) { p.spitze.copy(tmpW); p.v.set(0, 0, 0); p.ziel.copy(tmpW); p.neu = false; }
    pE.copy(tmpW).sub(p.ziel).multiplyScalar(0.72 / Math.max(dt, 1e-3)); p.ziel.copy(tmpW); // Luft bremst nur einen Teil: Bei gleichmäßigem Gehen fällt das Haar fast gerade
    const om = p.takt * 6.283, teile = Math.min(6, Math.ceil(dt / 0.012)), h = dt / teile;
    for (let i = 0; i < teile; i++) { p.v.addScaledVector(tmpV.copy(tmpW).sub(p.spitze), om * om * h).sub(pE).multiplyScalar(Math.exp(-2 * p.daempfung * om * h)).add(pE); p.spitze.addScaledVector(p.v, h); }
    tmpV.copy(p.spitze).sub(pA).normalize();
    const vorn = tmpV.dot(pD) - pC.dot(pD); if (vorn > 0.02) { tmpV.addScaledVector(pD, 0.02 - vorn).normalize(); } // nicht durch den Rücken
    const winkel = Math.acos(THREE.MathUtils.clamp(tmpV.dot(pC), -1, 1)); if (winkel > p.grenze) tmpV.lerp(pC, 1 - p.grenze / winkel).normalize();
    q1.setFromUnitVectors(pB, tmpV); p.bn.quaternion.copy(pQ).invert().multiply(q1).multiply(pR);
  }
}
/** Jeder Augapfel hängt an einem eigenen Gelenk in seiner Mitte: So wandert der Blick, bevor sich der Kopf dreht. */
function baueAugen(g: THREE.BufferGeometry, info: KoerperInfo, wurzel: THREE.Object3D, skelett: THREE.Skeleton) {
  const a = info.augen, r = info.augenradius, hi = skelett.bones.findIndex((x) => x.name === 'Head'); if (a?.length !== 2 || !r || hi < 0) return;
  wurzel.updateMatrixWorld(true);
  const kopf = skelett.bones[hi], inv = skelett.boneInverses[hi], M = new THREE.Matrix4().multiplyMatrices(kopf.matrixWorld, inv), rein = kopf.matrixWorld.clone().invert(), v = new THREE.Vector3();
  const uv = g.getAttribute('uv'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), pos = g.getAttribute('position'), ber = info.bereiche.filter((b) => b.name === 'auge').map((b) => b.rahmen);
  a.forEach((o, s) => {
    const b = new THREE.Bone(); b.name = s ? 'AugeR' : 'AugeL'; b.position.set(o[0], o[1], o[2]).applyMatrix4(rein); kopf.add(b);
    const nr = skelett.bones.length; skelett.bones.push(b); skelett.boneInverses.push(new THREE.Matrix4().makeTranslation(-b.position.x, -b.position.y, -b.position.z).multiply(inv));
    for (let i = 0; i < pos.count; i++) {
      const x = uv.getX(i), y = 1 - uv.getY(i); if (!ber.some((q) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3])) continue;
      v.fromBufferAttribute(pos, i).applyMatrix4(M); if (v.x > 0 !== o[0] > 0) continue;
      si.setXYZW(i, nr, 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0);
    }
  });
  si.needsUpdate = sw.needsUpdate = true;
}
/** Mundwinkel (mit einem Stück Wange) und Brauen hängen an eigenen Gelenken. */
const MIMIK = ['WinkelL', 'WinkelR', 'BraueL', 'BraueR'];
function baueMimik(g: THREE.BufferGeometry, mund: [number, number], info: KoerperInfo, wurzel: THREE.Object3D, skelett: THREE.Skeleton) {
  const a = info.augen; if (a?.length !== 2) return;
  const st = THREE.MathUtils.smoothstep, [my, mz] = mund, ey = a[0][1], ez = a[0][2]; wurzel.updateMatrixWorld(true);
  for (const s of [1, -1]) {
    const e = s > 0 ? 'L' : 'R';
    baueSchwung('Winkel' + e, 'Head', new THREE.Vector3(s * 0.025, my, mz - 0.012), [g], (v) => { const x = v.x * s; return x < 0.004 || v.z < mz - 0.06 ? 0 : (1 - st(Math.hypot(x - 0.026, (v.y - my) * (v.y > my ? 0.8 : 1.25)), 0.003, 0.028)) * st(x, 0.004, 0.018); }, skelett);
    baueSchwung('Braue' + e, 'Head', new THREE.Vector3(s * 0.032, ey + 0.02, ez), [g], (v) => { const x = v.x * s; return x < 0 || v.z < ez - 0.045 ? 0 : (1 - st(Math.abs(v.y - ey - 0.024), 0.006, 0.026)) * st(v.y - ey, 0.009, 0.018) * (1 - st(x, 0.045, 0.065)) * st(x, 0, 0.012); }, skelett);
  }
}
const mV = new THREE.Vector3();
/** Lächeln, Lachen und Brauen. Wer angeschaut wird, lächelt eher; jede Person hat ihr eigenes Maß. */
function mimik(f: Figur, n: Neu, dt: number, zeit: number, angeschaut: boolean) {
  if (!n.b.WinkelL) return;
  const m = (n.mimik ??= { lach: 0, braue: 0, ruhe: Object.fromEntries(MIMIK.filter((x) => n.b[x]).map((x) => [x, n.b[x].position.clone()])) });
  const saat = wuerfel(n.takt0, 9.1), lacht = f.lacht !== undefined, w = Math.sin(zeit * 0.23 + n.takt0 * 5);
  const soll = lacht ? 1 : f.freundlich ? 0.72 : Math.max(0, 0.08 + saat * 0.22 + w * 0.1 + (angeschaut ? 0.3 + saat * 0.25 : 0)) * (f.redet ? 0.6 : 1);
  m.lach += (soll - m.lach) * (1 - Math.exp(-dt * (lacht ? 7 : 2.2)));
  const la = f.redet && !f.mundZu ? n.laut : undefined;
  const hebt = lacht ? 0.35 : la ? Math.min(1, la.akzent * 0.75 + la.frage) : f.redet ? Math.max(0, Math.sin(zeit * 1.9 + n.takt0 * 3)) ** 3 * 0.9 : f.freundlich ? 0.34 : Math.max(0, Math.sin(zeit * 0.41 + n.takt0 * 7)) ** 14 * 0.8 + (angeschaut ? 0.12 : 0);
  m.braue += (hebt - m.braue) * (1 - Math.exp(-dt * 9));
  const zieht = la ? la.breit * (0.35 + 0.65 * Math.min(1, Math.max(0, la.auf) * 2)) : 0, spricht = la ? Math.max(0, -zieht) * 1.35 : f.redet && !f.mundZu ? 0.5 + 0.5 * Math.sin(zeit * 9.7 + n.takt0) * Math.sin(zeit * 4.3) : 0; // Laute: Mundwinkel wandern zwischen breit und rund
  const setz = (name: string, x: number, y: number, z: number) => { const b = n.b[name]; if (b) b.position.copy(m.ruhe[name]).add(mV.set(x, y, z).applyQuaternion(n.k.kopfRein).divideScalar(n.k.kopfMass)); };
  for (const s of [1, -1]) {
    const e = s > 0 ? 'L' : 'R', schief = 1 + s * (saat - 0.5) * 0.3, l = m.lach * schief;
    setz('Winkel' + e, s * (l * 0.0052 - spricht * 0.0045 + Math.max(0, zieht) * 0.0026), l * 0.0062 + Math.max(0, zieht) * 0.0006, -l * 0.0035 + spricht * 0.002);
    setz('Braue' + e, 0, m.braue * 0.0042 * (1 + s * (saat - 0.5) * 0.5), 0);
  }
}
/** Blick der Augen: Sie eilen dem Kopf voraus, bleiben kurz stehen und springen dann weiter, wie bei lebenden Menschen. */
function schaue(n: Neu, gier: number, nick: number, zeit: number, nah: boolean) {
  const l = n.b.AugeL, r = n.b.AugeR, B = n.k.bind.Head; if (!l || !r || !B) return;
  const takt = zeit * (nah ? 1.3 : 0.55) + n.takt0 * 3, i = Math.floor(takt), s = (q: number) => { const h = Math.sin((i + q) * 127.1 + n.takt0 * 311.7) * 43758.5453; return (h - Math.floor(h)) * 2 - 1; };
  const sprung = nah ? 0.035 : 0.17, gx = THREE.MathUtils.clamp(gier + s(0) * sprung, -0.42, 0.42), gy = THREE.MathUtils.clamp(nick + s(5) * sprung * 0.45, -0.24, 0.2);
  n.augeG += (gx - n.augeG) * 0.45; n.augeN += (gy - n.augeN) * 0.45;
  q1.copy(B).invert().multiply(q2.setFromEuler(tmpE.set(-n.augeN, n.augeG, 0, 'YXZ'))).multiply(B); l.quaternion.copy(q1); r.quaternion.copy(q1);
}
let mundGeo: THREE.BufferGeometry | null = null, mundMat: THREE.Material | null = null, zahnGeo: THREE.BufferGeometry | null = null, zahnMat: THREE.Material | null = null;
function baueMund(n: Neu) {
  const k = n.k; if (!k.mund || !k.kieferAb || !n.b.Kiefer) return;
  // gewölbte Fläche wie die Lippen: in der Mitte vorn, zu den Mundwinkeln hin zurück
  mundGeo ??= new THREE.SphereGeometry(1, 10, 3, Math.PI / 2 - 0.76, 1.52, Math.PI / 2 - 0.24, 0.5);
  mundMat ??= new THREE.MeshBasicMaterial({ color: 0x1c0b0c });
  k.wurzel.updateMatrixWorld(true);
  const kopf = k.wurzel.getObjectByName('Head')!, halter = new THREE.Group(), s = new THREE.Vector3().setFromMatrixScale(kopf.matrixWorld).x || 1;
  // dunkle Mundhöhle knapp hinter den Lippen: sie wird sichtbar, sobald die Unterlippe sinkt
  const R = 0.036;
  halter.position.set(0, k.mund[0] - 0.002, k.mund[1] - 0.0035 - R); halter.applyMatrix4(kopf.matrixWorld.clone().invert());
  const m = new THREE.Mesh(mundGeo, mundMat); m.visible = false; m.castShadow = false; m.scale.setScalar(R / s);
  // obere Zahnreihe als heller Streifen: Die Unterkante der Oberlippe steht dann vor den Zähnen und nicht als Zacken vor dem Dunkel
  if (!zahnGeo) { // zu den Mundwinkeln hin verschwindet die Zahnreihe im Dunkel, statt mit einer Kante zu enden
    zahnGeo = new THREE.SphereGeometry(1.012, 14, 1, Math.PI / 2 - 0.56, 1.12, Math.PI / 2 - 0.17, 0.2);
    const p = zahnGeo.getAttribute('position'), c = new Float32Array(p.count * 3), hell = new THREE.Color(0x4a433d), dunkel = new THREE.Color(0x1c0b0c), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) t.copy(hell).lerp(dunkel, THREE.MathUtils.smoothstep(Math.abs(p.getX(i)), 0.12, 0.46)).toArray(c, i * 3);
    zahnGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  zahnMat ??= new THREE.MeshBasicMaterial({ vertexColors: true });
  const zahn = new THREE.Mesh(zahnGeo, zahnMat); zahn.castShadow = false; m.add(zahn);
  halter.add(m); n.b.Head.add(halter); n.mund = m;
}
/** Was jemand sagt, wenn man es nur sieht und nicht liest */
const PLAUDEREI = ['Und dann hat sie gesagt, das geht heute nicht mehr.', 'Weißt du, wann wir morgen anfangen?', 'Ich hab das Buch schon wieder zu Hause vergessen.', 'Echt? Das glaub ich dir nicht!', 'Mama kommt um vier, bis dahin muss ich fertig sein.', 'Am Wochenende fahren wir zu meiner Oma.', 'Warum müssen wir das überhaupt lernen?', 'Nein, warte, ich zeig es dir gleich.'];
/** Die Lippen folgen dem Satz (lippen.ts), beim Lachen zittert der Kiefer. */
function sprich(f: Figur, n: Neu, zeit: number) {
  const m = n.mund; if (!m) return;
  const kiefer = n.b.Kiefer;
  const lacht = f.lacht !== undefined;
  if ((!f.redet && !lacht) || f.mundZu || n.abstand > 7 || n.istFern) { if (m.visible) { m.visible = false; kiefer.position.set(0, 0, 0); } n.laut = undefined; return; }
  const s = n.takt0;
  if (!f.rede && !redetNoch(n.eigen)) n.eigen = redeZu(PLAUDEREI[Math.floor(wuerfel(s, zeit) * PLAUDEREI.length)], performance.now() + 250 + wuerfel(s, zeit + 1) * 700);
  const la = lacht ? null : (n.laut = lautJetzt(f.rede ?? n.eigen!, n.laut));
  const auf = la ? (la.auf < 0 ? la.auf * 0.14 : la.auf * 1.05) : Math.min(1, f.lacht! * 2.5) * (0.72 + 0.2 * Math.sin(zeit * 27 + s));
  m.visible = auf > 0.03; kiefer.position.copy(n.k.kieferAb!).multiplyScalar(0.0058 * auf);
  if (m.children[0]) m.children[0].visible = auf > 0.45; // Zähne erst, wenn der Mund wirklich offen ist: im Spalt der geschlossenen Lippen bleibt es dunkel
}

// ---------------------------------------------------------------- Blinzeln: Die Haut des Oberlids hängt samt Wimpern an einem eigenen Gelenk zwischen den Augen
/** Vor baueAugen aufrufen: Die Augäpfel nimmt es sich danach zurück. */
function baueLider(g: THREE.BufferGeometry, info: KoerperInfo, wurzel: THREE.Object3D, skelett: THREE.Skeleton) {
  const a = info.augen, r = info.augenradius, S = THREE.MathUtils.smoothstep; if (a?.length !== 2 || !r) return; wurzel.updateMatrixWorld(true);
  baueSchwung('Lid', 'Head', new THREE.Vector3(0, a[0][1], a[0][2]), [g], (v) => {
    let w = 0; for (const [ax, ay, az] of a) { const x = Math.abs(v.x - ax) / (r * 1.25), y = v.y - ay, z = v.z - az, d = Math.hypot(v.x - ax, y, z); if (x >= 1 || z < 0 || d > r * 2) continue; const hoch = Math.atan2(y, z); w = Math.max(w, S(hoch, -0.02, 0.2) * (1 - S(hoch, 0.5, 1.02)) * (1 - x ** 2.4) * (1 - S(d, r * 1.45, r * 2))); }
    return w;
  }, skelett);
}
const LX = new THREE.Vector3(1, 0, 0), lQ = new THREE.Quaternion();
function blinzle(n: Neu, dt: number, zeit: number) {
  const b = n.b.Lid; if (!b) return; n.lid ??= b.quaternion.clone();
  n.blinzel += dt; const t = n.blinzel, ZU = 0.075, AUF = 0.17;
  if (t > ZU + AUF) n.blinzel = wuerfel(n.takt0, zeit) < 0.14 ? -0.12 : -(2.2 + wuerfel(n.takt0, zeit + 3.1) * 3.6); // manchmal gleich zweimal
  if (n.abstand > 9 || n.istFern) return;
  const s = THREE.MathUtils.smoothstep, zu = t < 0 ? 0 : t < ZU ? s(t, 0, ZU) : 1 - s(t, ZU, ZU + AUF); // schnell zu, langsamer auf
  const folgt = THREE.MathUtils.clamp(-n.augeN * 0.5, -0.12, 0.3); // das Lid geht mit dem Blick mit
  b.quaternion.copy(n.lid).multiply(lQ.setFromAxisAngle(LX, THREE.MathUtils.lerp(folgt, LIDWEG, zu))); const d = 1 + 0.05 * zu; b.scale.set(1, d, d).multiplyScalar(1 / n.k.kopfMass);
}
const LIDWEG = 0.76;

let brillenMat: THREE.Material | null = null;
/** Schlichte Brille am Kopfknochen (ein Netz, nur für die wenigen, die eine tragen) */
function brille(k: Koerper, kopf: THREE.Bone) {
  const [l, r] = k.info.augen!, ab = Math.abs(l[0] - r[0]), rad = ab * 0.4, teile: THREE.BufferGeometry[] = [];
  for (const a of [l, r]) teile.push(new THREE.TorusGeometry(rad, 0.00125, 6, 40).scale(1.06, 0.92, 1).translate(a[0], a[1] - 0.003, a[2] + 0.025));
  teile.push(new THREE.CylinderGeometry(0.0011, 0.0011, ab - 2.1 * rad, 6).rotateZ(Math.PI / 2).translate(0, l[1] + 0.005, l[2] + 0.0255));
  for (const a of [l, r]) teile.push(new THREE.BoxGeometry(0.0014, 0.0024, 0.092).translate(a[0] + Math.sign(a[0]) * rad * 1.07, a[1] + 0.004, a[2] - 0.021));
  brillenMat ??= belege(new THREE.MeshLambertMaterial({ color: 0x23201e }), { art: 'beide', stoff: null });
  const netz = new THREE.Mesh(mergeGeometries(teile, false)!, brillenMat);
  // vom Raum der Figur in den Raum des Kopfknochens
  k.wurzel.updateMatrixWorld(true);
  netz.applyMatrix4(k.wurzel.getObjectByName('Head')!.matrixWorld.clone().invert());
  kopf.add(netz); return netz;
}

async function ruesteAuf() {
  let i = 0;
  for (const f of [...wartend].sort((a, b) => abstandZu(a) - abstandZu(b))) {
    if (aus) return;
    if (!dran(f)) continue;
    const k = koerper[waehle(f.opt)]; if (!k) continue;
    if (mitStart && !document.body.classList.contains('geladen') && !zumStart(f)) continue; // die Fernen kommen hinter dem Startbild dran
    wartend.delete(f);
    if (!f.weg) { await inScheiben(mache(f, k)); i++; if (imSpiel()) await new Promise((r) => setTimeout(r, 34)); else if (i % 3 === 0) await new Promise((r) => setTimeout(r, 0)); } // im laufenden Spiel nie zwei Figuren in einem Bild
  }
}

// ---------------------------------------------------------------- Schnittstelle
// Die Wollhaube trägt im Winter der fertige Körper, und nur im Freien. Die Ersatzfigur der ersten Sekunden stünde auch im Gang damit da
export function baueFigur(o: FigurOpt, fein = 1): Figur {
  const f = alt.baueFigur({ ...o, hut: o.hut && ['haube', 'kappe', 'brille'].includes(o.hut) && (o.hut !== 'haube' || sparsam) ? o.hut : 'keiner' }, fein) as Figur;
  f.opt = { ...o }; f.fein = fein; alle.add(f);
  if (!aus && !sparsam) {
    wartend.add(f);
    if (verzeichnis) { if (!fertig) void ruesteAuf(); else void holeKoerper(waehle(f.opt)).then(ruesteAuf); } else if (!geladen && !geplant) { geplant = true; if ('requestIdleCallback' in window) requestIdleCallback(() => void lade(), { timeout: 2500 }); else setTimeout(() => void lade(), 400); }
  }
  return f;
}

/** Diese Figur wird gerade ausgesucht: Ihr Körper kommt vor allen anderen. Lässt er sich nicht laden, bleibt es bei der Baukastenfigur. */
export async function eiltMit(f: Figur) {
  if (aus) { f.beiFertig?.(); return; }
  await lade0(); if (f.weg || f.neu) return;
  const id = waehle(f.opt); await holeKoerper(id); wartend.add(f); await ruesteAuf(); if (!koerper[id]) f.beiFertig?.();
}
/** Das Verzeichnis der Körper, ohne auf alle Körper zu warten */
async function lade0() { void lade(); while (!verzeichnis) await new Promise((r) => setTimeout(r, 60)); }
/** Im Figureneditor: die Körper zur Auswahl der Reihe nach holen, damit ein Wechsel nicht wartet */
export async function holeAuswahl() { if (aus || sparsam) return; await lade0(); for (const x of Object.values(KOERPER)) for (const id of Object.values(x)) await holeKoerper(id); }

export function entsorge(f: Figur) {
  f.weg = true; alle.delete(f); wartend.delete(f); if (spielerFigur === f) spielerFigur = null;
  if (!f.neu) { alt.entsorge(f); return; }
  f.gruppe.removeFromParent(); f.neu.mixer.stopAllAction();
  for (const g of [...f.neu.kleid, ...(f.neu.warmesKleid ?? [])]) g?.dispose();
  (f.neu.modell.userData.brille as THREE.Mesh | undefined)?.geometry.dispose(); (f.neu.modell.userData.stoff as THREE.Material | undefined)?.dispose();
  f.neu.nah[0].skeleton.dispose();
}

/** Die Spielfigur schaut Leute in der Nähe an, und sie schauen zurück. */
export function alsSpieler(f: Figur) {
  spielerFigur = f; f.spieler = true;
  if (aus || f.neu || stand.einst.qualitaet !== 'niedrig') return;
  wartend.add(f); const id = () => waehle(f.opt);
  void lade().then(() => holeKoerper(id())).then(ruesteAuf);
}
export function rede(f: Figur, an = true) { f.redet = an; }
export function winke(f: Figur, dauer = 2.2) { f.winkt = dauer; }
export function zeige(f: Figur) { f.zeigt = 0; }
export function haltung(f: Figur, h: Haltung) { f.ruhe = h; }
export function lache(f: Figur, dauer = 1.8) { f.lacht = dauer; }
/** Zustimmend nicken, nach einer kurzen Pause */
export function nicke(f: Figur, warte = 0) { f.nickt = -warte; }
/** Fester Blickpunkt (Welt) oder null für den selbstständigen Blick */
export function blickZu(f: Figur, p: THREE.Vector3 | null) { f.blick = p ?? undefined; }
/** Dreht die ganze Figur weich zu einem Punkt. */
export function dreheZu(f: Figur, zu: THREE.Vector3, k = 0.08) {
  const p = f.gruppe.position, d = Math.atan2(zu.x - p.x, zu.z - p.z) + Math.PI - f.gruppe.rotation.y;
  f.gruppe.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k;
}
/** Absprung: die Figur stößt sich ab und zieht die Beine an. */
export function springe(f: Figur) { f.sprung = 0; f.landung = undefined; }
/** Landung mit Wucht 0 (sanft) bis 1 (tiefer Fall): die Knie federn nach. */
export function lande(f: Figur, wucht: number) { f.sprung = undefined; f.landung = { t: 0, w: THREE.MathUtils.clamp(wucht, 0, 1) }; }
/** Andere sichtbare Figuren im Umkreis r um p: ruft f(dx, dz, abstand) je Figur (dx, dz zeigen von ihr weg). */
export function figurenNahe(p: THREE.Vector3, r: number, selbst: Figur, f: (dx: number, dz: number, d: number) => void) {
  for (const a of alle) {
    if (a === selbst || a.weg || !a.gruppe.visible || !a.gruppe.parent) continue;
    const e = a.gruppe.matrixWorld.elements, dx = p.x - e[12], dz = p.z - e[14];
    if (Math.abs(dx) > r || Math.abs(dz) > r || Math.abs(p.y - e[13] - (a.sitzt ? alt.SITZ : 0)) > 1.3) continue;
    const d = Math.hypot(dx, dz); if (d < r) f(dx, dz, d);
  }
}
/** Augenhöhe über dem Standpunkt der Figur */
export function augenhoehe(f: Figur) { return f.neu ? f.neu.k.info.auge * f.gruppe.scale.y : 1.5 * f.gruppe.scale.y; }
/** Figuren ausblenden, die der Kamera im Weg stehen: näher als nah an der Kamera oder, mit Ziel, dicht an der Sichtlinie dorthin.
 *  Nach den Updates der Figuren aufrufen; die setzen die Sichtbarkeit in jedem Bild neu. */
export function raeumeSicht(kamera: THREE.Vector3, bleibt: (Figur | null | undefined)[], nah: number, ziel?: THREE.Vector3) {
  const zx = ziel ? ziel.x - kamera.x : 0, zz = ziel ? ziel.z - kamera.z : 0, zl = zx * zx + zz * zz;
  for (const a of alle) {
    if (!a.gruppe.visible || bleibt.includes(a)) continue;
    const e = a.gruppe.matrixWorld.elements, dx = e[12] - kamera.x, dz = e[14] - kamera.z;
    if (ziel && Math.hypot(e[12] - ziel.x, e[14] - ziel.z) < 0.8) continue; // die Figur, um die es geht
    if (Math.abs(dx) > 8 || Math.abs(dz) > 8 || kamera.y < e[13] - 0.5 || kamera.y > e[13] + 2.6) continue;
    let weg = dx * dx + dz * dz < nah * nah;
    if (!weg && zl > 0.01) { const t = THREE.MathUtils.clamp((dx * zx + dz * zz) / zl, 0, 0.92); weg = Math.hypot(dx - zx * t, dz - zz * t) < 0.55; }
    if (weg) a.gruppe.visible = false;
  }
}
/**
 * Fürs Schattenbild genügt die einfache Fassung der Figur (rund ein Sechstel der Dreiecke): Der Schatten ist ohnehin weich.
 * Der Himmel schaltet sie nur um, während er das Schattenbild zeichnet, und danach zurück.
 */
export function schattenFassung(an: boolean) {
  for (const a of alle) { const n = a.neu; if (!n || n.istFern || !a.gruppe.visible) continue; for (const s of n.nah) s.visible = !an; for (const s of n.fern) s.visible = an; }
}
/** Glieder einer Figur als Kapseln (von Gelenk, bis Gelenk, Halbmesser in m, Verlängerung über das Ende hinaus) */
const KAPSELN: [string, string, number, number][] = [['calf_l', 'foot_l', 0.052, 0], ['calf_r', 'foot_r', 0.052, 0], ['thigh_l', 'calf_l', 0.075, 0], ['thigh_r', 'calf_r', 0.075, 0], ['foot_l', 'ball_l', 0.045, 0.35], ['foot_r', 'ball_r', 0.045, 0.35],
  ['pelvis', 'spine_03', 0.14, 0.3], ['neck_01', 'Head', 0.09, 0.9], ['upperarm_l', 'lowerarm_l', 0.048, 0], ['upperarm_r', 'lowerarm_r', 0.048, 0], ['lowerarm_l', 'hand_l', 0.038, 0.35], ['lowerarm_r', 'hand_r', 0.038, 0.35]];
export const KAPSEL_ZAHL = KAPSELN.length;
export interface Schattenkoerper { d: number; mitte: THREE.Vector3; a: THREE.Vector4[]; b: THREE.Vector4[] }
const korbS: Schattenkoerper[] = [];
/** Körper der nächsten sichtbaren Figuren im Raum der Kamera, für die weichen Schatten unter und neben ihnen (siehe KOERPER_FS in nach.ts) */
export function schattenkoerper(kamera: THREE.Camera, max: number, weit: number): Schattenkoerper[] {
  const V = kamera.matrixWorldInverse, nahe: { f: Figur; d: number }[] = [];
  for (const f of alle) {
    if (!f.neu || !f.gruppe.visible || !f.gruppe.parent) continue;
    tmpW.setFromMatrixPosition(f.gruppe.matrixWorld); tmpW.y += 0.9; tmpW.applyMatrix4(V);
    const d = -tmpW.z; if (d < -0.8 || d > weit || Math.abs(tmpW.x) > d * 1.6 + 2) continue; nahe.push({ f, d });
  }
  nahe.sort((x, y) => x.d - y.d); nahe.length = Math.min(nahe.length, max);
  return nahe.map(({ f, d }, i) => {
    const s = (korbS[i] ??= { d: 0, mitte: new THREE.Vector3(), a: KAPSELN.map(() => new THREE.Vector4()), b: KAPSELN.map(() => new THREE.Vector4()) }), b = f.neu!.b, m = f.gruppe.scale.y; s.d = d;
    KAPSELN.forEach(([von, bis, r, mehr], j) => {
      tmpV.setFromMatrixPosition(b[von].matrixWorld).applyMatrix4(V); tmpW.setFromMatrixPosition(b[bis].matrixWorld).applyMatrix4(V); if (mehr) tmpW.lerpVectors(tmpV, tmpW, 1 + mehr);
      s.a[j].set(tmpV.x, tmpV.y, tmpV.z, r * m); s.b[j].set(tmpW.x, tmpW.y, tmpW.z, r * m); if (von === 'pelvis') s.mitte.copy(tmpV);
    });
    return s;
  });
}
/** Wie oft ein Fuß seit Beginn aufgesetzt hat (für Schrittgeräusche); -1 bei der Baukastenfigur */
const aM = new THREE.Vector3(), aV = new THREE.Vector3();
/** Ruft cb für jede Figur auf, die im Freien steht und näher als weit an der Kamera ist: Mund in der Welt, Blickrichtung des Kopfs, Tempo */
export function atmende(weit: number, cb: (f: Figur, mund: THREE.Vector3, vor: THREE.Vector3, tempo: number) => void) {
  for (const f of alle) {
    const n = f.neu; if (!n || !n.warm || !n.mund || n.abstand > weit || !f.gruppe.visible || !f.gruppe.parent || performance.now() - n.gesehen > 400) continue;
    const h = n.mund.parent!; h.updateWorldMatrix(true, false); aV.setFromMatrixColumn(h.matrixWorld, 2).normalize(); aM.setFromMatrixPosition(h.matrixWorld).addScaledVector(aV, 0.045); cb(f, aM, aV, n.tempo);
  }
}
/** Der Fuß, der gerade aufsetzt: Ort und Richtung der Sohle */
export function aufsetzer(f: Figur, aus: THREE.Vector3): { links: boolean } | null {
  const b = f.neu?.b; if (!b?.ball_l || !b.ball_r || !b.foot_l || !b.foot_r) return null;
  const w = f.gruppe.rotation.y, vorn = (x: THREE.Bone) => { const e = x.matrixWorld.elements; return -Math.sin(w) * e[12] - Math.cos(w) * e[14]; }, links = vorn(b.foot_l) > vorn(b.foot_r);
  const e = (links ? b.foot_l : b.foot_r).matrixWorld.elements, g = (links ? b.ball_l : b.ball_r).matrixWorld.elements; aus.set((e[12] + g[12]) / 2, 0, (e[14] + g[14]) / 2); return { links };
}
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

/**
 * Jeder Mensch geht anders: eigener Gang und eigene Art zu stehen, aus Aufnahmen verschiedener Personen (werkzeuge/figuren/aufnahmen.mjs).
 * Benannte Personen haben ihren festen Stil, alle anderen bekommen einen nach ihrem Aussehen.
 */
interface Stil { gang: string; ruhe: string; rede: string; tafel?: Float32Array }
const stil = (gang: string, ruhe = 'stehen', rede = 'reden'): Stil => ({ gang, ruhe, rede });
const STILE: Record<string, Stil> = {
  eigen: stil('gehen'), mann: stil('g_mann', 's_halt'), frau: stil('g_frau', 'stehen', 'reden2'), ruhig: stil('g_ruhig', 's_stolz'), locker: stil('g_locker', 's_halt'), munter: stil('g_munter', 's_froh', 'reden2'), flink: stil('g_flink', 's_eilig'),
  schlendern: stil('g_schlendern', 'stehen', 'reden2'), muede: stil('g_muede', 's_halt'), stolz: stil('g_stolz', 's_stolz'), schwer: stil('g_schwer', 'arme'), ruecken: stil('g_ruecken', 's_ruecken'),
  weit: stil('g_weit', 's_stolz'), kind: stil('g_kind', 'stehen', 'reden2'), leicht: stil('g_leicht', 's_eilig', 'reden2'), telefon: stil('g_handy', 'handy'),
};
const PERSON: Record<string, string> = { ferdl: 'ruecken', pokorny: 'schwer', winkler: 'mann', brandl: 'ruhig', novak: 'flink', yildiz: 'frau', okafor: 'stolz', sanja: 'munter' };
const JUNG = ['munter', 'schlendern', 'leicht', 'frau', 'locker', 'flink', 'kind', 'mann', 'weit', 'muede', 'ruhig'];
/** Stil von Hand setzen (Figurenprüfung) */
export function setzeStil(f: Figur, name: string) { if (f.neu) f.neu.stil = STILE[name]; }
export const STILNAMEN = Object.keys(STILE);
function stilVon(f: Figur, k: Koerper): Stil {
  if (f.spieler) return STILE[f.opt.eigen?.gang ?? 'eigen'] ?? STILE.eigen;
  const o = f.opt; return STILE[PERSON[k.id] ?? JUNG[((o.haar * 3 + o.jacke * 11 + o.hose * 5 + o.haut * 7) >>> 3) % JUNG.length]];
}
const LAUFEND = (name: string) => name === 'gehen' || name === 'gehenFlott' || name === 'joggen' || name === 'rennen' || name === 'sprinten' || name.startsWith('g_');

/** Gewichte der Laufbewegungen für ein Tempo (m/s, auf die Bibliotheksfigur bezogen); gibt die Dauer eines Doppelschritts zurück. */
function gangart(v: number, g: Record<string, number>, art = 'gehen'): number {
  // Das Tempo richtet sich nach den Aufnahmen: Gehen bis etwa 1,7 m/s (höchstens ein Fünftel rascher abgespielt), dann Trab, Lauf und Sprint.
  const c = bewegung!.clips, G = c[art], schnell = G.tempo > 1.3 ? art : 'gehenFlott', F = c[schnell], J = c.joggen, L = c.rennen, S = c.sprinten, rGeh = 1.2, trabMin = J.tempo * 0.86, gehMax = F.tempo * rGeh;
  const geh = (t: number) => {
    if (t <= G.tempo) { const a = Math.pow(t / G.tempo, 0.7); g[art] = a; g.stehen = 1 - a; return G.dauer; }
    const u = Math.min(1, (t - G.tempo) / Math.max(0.01, F.tempo * rGeh - G.tempo)), r = 1 + (rGeh - 1) * u;
    const w = F === G ? 0 : THREE.MathUtils.clamp((t / r - G.tempo) / (F.tempo - G.tempo), 0, 1);
    if (w > 0) g[schnell] = w; g[art] = 1 - w; return (G.dauer * (1 - w) + F.dauer * w) / r;
  };
  const trab = (t: number) => { const a = THREE.MathUtils.clamp(t / J.tempo, 0, 1); g.joggen = a; g.stehen = 1 - a; return J.dauer; };
  // zwischen zwei Läufen: Schrittlänge mischen, damit die Füße nicht rutschen
  const zwischen = (x: string, y: string) => { const A = c[x], B = c[y], sa = A.tempo * A.dauer - v * A.dauer, sb = B.tempo * B.dauer - v * B.dauer, w = sb / (sb - sa); g[x] = w; g[y] = 1 - w; return w * A.dauer + (1 - w) * B.dauer; };
  g.stehen = g.gehenFlott = g.joggen = g.rennen = g.sprinten = 0; g[art] = 0;
  if (v < 0.04) { g.stehen = 1; return G.dauer; }
  if (v <= gehMax) return geh(v);
  if (v < trabMin) { // Übergang in gleicher Schrittphase
    const x = (v - gehMax) / (trabMin - gehMax), t = x * x * (3 - 2 * x), d1 = geh(gehMax), g1 = g[art], f1 = g[schnell], d2 = trab(trabMin);
    g[art] = g1 * (1 - t); g[schnell] = f1 * (1 - t); g.joggen *= t; g.stehen *= t; return d1 * (1 - t) + d2 * t;
  }
  if (v <= J.tempo) return trab(v);
  if (v < L.tempo) return zwischen('joggen', 'rennen');
  if (v < S.tempo) return zwischen('rennen', 'sprinten');
  g.sprinten = 1; return S.dauer * S.tempo / v;
}

/** Weg je Doppelschritt (in Metern der Bibliotheksfigur) für jedes Tempo, gemessen am Standfuß der gemischten Bewegung.
 *  Damit läuft der Schritt genau so schnell ab, wie der Boden unter dem Fuß vorbeizieht: Die Füße rutschen nicht. */
const GANG_DV = 0.2, GANG_N = 48;
function eicheGang(k: Koerper, st: Stil) {
  const grund = st === STILE.eigen ? null : STILE.eigen.tafel ?? (eicheGang(k, STILE.eigen), STILE.eigen.tafel!), bis = grund ? 12 : GANG_N; // ab dem Trab laufen alle gleich
  const wurzel = k.wurzel.clone(true) as THREE.Bone, halter = new THREE.Group(); halter.add(wurzel);
  const mixer = new THREE.AnimationMixer(halter), c = bewegung!.clips, namen = ['stehen', 'gehenFlott', 'joggen', ...(grund ? [] : ['rennen', 'sprinten']), st.gang].filter((n) => k.clips[n]);
  const akt = namen.map((n) => { const a = mixer.clipAction(k.clips[n]); a.play(); return a; });
  const fl = wurzel.getObjectByName('ball_l')!, fr = wurzel.getObjectByName('ball_r')!, g: Record<string, number> = {}, tafel = grund ? grund.slice() : new Float32Array(GANG_N), P = 40;
  const l = new Float32Array((P + 1) * 3), r = new Float32Array((P + 1) * 3);
  for (let i = 1; i < bis; i++) {
    const v = i * GANG_DV, dauer = gangart(v, g, st.gang);
    namen.forEach((n, j) => akt[j].setEffectiveWeight(g[n] ?? 0));
    let tief = 1e9;
    for (let j = 0; j <= P; j++) {
      namen.forEach((n, m) => { akt[m].time = n === 'stehen' ? 0 : Math.min((j / P) * c[n].dauer, c[n].dauer - 1e-3); });
      mixer.update(0); halter.updateMatrixWorld(true);
      l.set(fl.matrixWorld.elements.slice(12, 15), j * 3); r.set(fr.matrixWorld.elements.slice(12, 15), j * 3);
      tief = Math.min(tief, l[j * 3 + 1], r[j * 3 + 1]);
    }
    let weg = 0, anteil = 0;
    for (let j = 0; j < P; j++) {
      const a = j * 3, b = a + 3, f = l[a + 1] <= r[a + 1] ? l : r;
      if ((l[b + 1] <= r[b + 1] ? l : r) !== f || f[a + 1] > tief + 0.035 || f[b + 1] > tief + 0.035) continue;
      weg += Math.hypot(f[b] - f[a], f[b + 2] - f[a + 2]); anteil += 1 / P;
    }
    tafel[i] = anteil > 0.08 ? weg / anteil / k.info.bein : v * dauer;
  }
  tafel[0] = tafel[1]; mixer.stopAllAction(); mixer.uncacheRoot(halter);
  st.tafel = tafel;
}
function gangweite(v: number, t: Float32Array): number {
  const x = Math.min(GANG_N - 1.001, v / GANG_DV), i = Math.floor(x);
  return Math.max(0.12, t[i] + (t[i + 1] - t[i]) * (x - i));
}

/** Niemand steht minutenlang gleich da: Alle 9 bis 26 Sekunden kann die Haltung wechseln, meist zurück zur eigenen. */
function wechselndeRuhe(n: Neu, st: Stil, zeit: number): string {
  const h = (n.haltung ??= { bis: zeit + 4 + wuerfel(n.takt0, 5.9) * 14, name: st.ruhe, nr: 0 });
  if (zeit > h.bis) { h.nr++; const z = wuerfel(n.takt0 + h.nr * 0.53, 1.7), alle4 = ['arme', 's_halt', 's_stolz', 'arme', 's_ruecken', 'stehen'].filter((x) => x !== h.name); h.name = h.name === st.ruhe || z > 0.6 ? alle4[Math.floor(z * 97) % alle4.length] : st.ruhe; h.bis = zeit + 9 + wuerfel(n.takt0 + h.nr, 7.3) * 17; }
  return h.name;
}
const ziel: Record<string, number> = {};
const FUSS_AB = 11, EBEN: Bodenfrage = () => false;
/**
 * Schaut diese Person gerade zur Spieler:in? Wie unter Fremden üblich: ein kurzer Blick, wenn jemand von vorn kommt, dann wieder weg.
 * Von der Seite oder von hinten schaut niemand, und im Vorbeigehen folgt kein Kopf. Wer spricht oder grüßt, hält den Blick.
 */
function blickkontakt(f: Figur, n: Neu, dx: number, dy: number, dz: number, dt: number): boolean {
  const d = Math.hypot(dx, dz), w = Math.atan2(dx, dz) + Math.PI - f.gruppe.rotation.y, seit = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))), geht = n.tempo > 0.3;
  if (Math.abs(dy) > 2.5) return false;
  if (f.redet || f.winkt !== undefined || f.zeigt !== undefined) return d < 8 && seit < 1.75;
  const k = (n.kontakt ??= { t: 0, ruhe: wuerfel(n.takt0, 6.3) * 2, nr: 0, weg: 0.3 }), da = geht ? d < 6.5 && d > 1.3 && seit < 0.6 : d < (f.zugewandt ? 3.5 : 4.5) && seit < 1;
  if (k.t > 0) { k.t = da ? k.t - dt : 0; return k.t > 0; }
  k.ruhe -= dt; if (!da || k.ruhe > 0) return false;
  const a = wuerfel(n.takt0 + ++k.nr * 0.37, 3.1), b = wuerfel(n.takt0 + k.nr * 0.61, 8.7); k.weg = (a > 0.5 ? 1 : -1) * (0.22 + b * 0.25);
  if (f.zugewandt) { k.t = 2.2 + b * 2.6; k.ruhe = 0.9 + a * 1.4; }
  else if (geht) { k.ruhe = 7 + a * 9; if (b < 0.6) k.t = 0.6 + a * 0.6; if (b < 0.16) nicke(f, 0.15); } // manche nicken zum Gruß
  else { k.ruhe = 5 + a * 9; if (b < 0.7) k.t = 0.8 + a * 1.1; }
  return k.t > 0;
}
/** modus 0 = sitzt, 1 = steht oder geht, 2 = in der Luft */
function schritt(f: Figur, zeit: number, modus: number) {
  const n = f.neu!, k = n.k, c = bewegung!.clips, st = (n.stil ??= stilVon(f, k));
  const dt = n.zeit < 0 ? 0.016 : THREE.MathUtils.clamp(zeit - n.zeit, 0, 0.1); n.zeit = zeit;
  const ort = f.gruppe.getWorldPosition(tmpV), mass = f.gruppe.scale.y;
  const weg = Math.hypot(ort.x - n.ort.x, ort.z - n.ort.z); n.ort.copy(ort);
  const v = dt > 1e-4 && weg < 1.5 ? weg / dt : 0;
  const tempoVor = n.tempo;
  n.tempo += (v - n.tempo) * (1 - Math.exp(-dt * (v > n.tempo ? 16 : 10)));
  // Gangwechsel (Antritt, Bremsen): die Mischung der Bewegungen verschiebt die Füße, der Stand darf dann weiter halten
  if (dt > 0) n.wechsel += (Math.min(1, Math.abs(n.tempo - tempoVor) / dt / 5) - n.wechsel) * Math.min(1, dt * 8);
  // Ferne oder verdeckte Figuren: seltener rechnen
  const ungesehen = performance.now() - n.gesehen > 300, fern = n.abstand > (f.spieler ? FERN_AB * 3 : FERN_JE[figurenStufe]) + (n.istFern ? -1 : 1);
  if (fern !== n.istFern) { n.istFern = fern; n.nah.forEach((s) => (s.visible = !fern)); n.fern.forEach((s) => (s.visible = fern)); }
  if (!gehende.has(f.gruppe)) gehende.set(f.gruppe, f.gruppe.position.clone());
  if (n.bild++ % 10 === 0) kleide(n, !imHaus(ort.x, ort.y + 0.5, ort.z));
  // Wer geht, braucht mindestens 25 Haltungen je Sekunde, sonst gleitet der Körper und die Beine rucken nach
  const selten = ungesehen ? 6 : n.tempo > 0.2 ? (n.abstand > FERN_AB && dt < 0.02 ? 2 : n.abstand > 38 ? 2 : 1) : n.abstand > 30 ? 3 : n.abstand > FERN_AB ? 2 : 1;
  // Ziele der Überblendung
  for (const name in ziel) ziel[name] = 0;
  let dauer = 1;
  let jeTakt = 0;
  if (modus === 0) ziel[f.redet ? 'sitzenReden' : 'sitzen'] = 1;
  else if (modus === 2) {
    // Absprung: abstoßen und Beine anziehen, danach die Flughaltung
    if (f.sprung !== undefined) { f.sprung += dt; if (f.sprung < 0.42 && c.absprung) ziel.absprung = 1; else ziel.luft = 1; } else ziel.luft = 1;
  } else {
    const vB = n.tempo / (mass * k.info.bein);
    dauer = gangart(vB, ziel, st.gang);
    if (!st.tafel) eicheGang(k, st);
    const ruhe = f.zeigt !== undefined ? 'zeigen' : f.redet ? st.rede : f.ruhe === 'flasche' ? (n.flasche && n.flasche.zug >= 0 ? 'trinken' : st.ruhe) : f.ruhe && f.ruhe !== 'stehen' ? f.ruhe : f.spieler || n.tempo > 0.1 ? st.ruhe : wechselndeRuhe(n, st, zeit);
    if (f.redet && ruhe === st.rede && ruhe !== 'stehen') { // große Gesten nur ab und zu, sonst klein und nah am Körper; jede Person spricht anders lebhaft
      const lebhaft = 0.36 + 0.24 * wuerfel(n.takt0, 4.7) + 0.24 * THREE.MathUtils.smoothstep(Math.sin(zeit * 0.7 + n.takt0 * 9), 0.55, 0.95);
      const gibt = lebhaft * (f.mundZu ? 0.25 : 1); ziel[ruhe] = ziel.stehen * gibt; ziel.stehen *= 1 - gibt; // nach dem Satz kommen die Hände zur Ruhe
    } else if (ruhe !== 'stehen') { ziel[ruhe] = ziel.stehen; ziel.stehen = 0; }
    if (f.ruhe === 'flasche' && c.trinken) { // hält die Flasche vor dem Bauch, trinkt ab und zu
      const fl = (n.flasche ??= { netz: baueFlasche(n), durst: 3 + wuerfel(n.takt0, 2.2) * 14, zug: -1 });
      if (fl.zug >= 0) { fl.zug += dt; if (fl.zug > c.trinken.dauer - 0.15 || f.redet || f.lacht !== undefined && fl.zug < 0.7) { fl.zug = -1; fl.durst = 10 + wuerfel(n.takt0, zeit) * 22; } }
      else if (!f.redet && n.tempo < 0.1 && f.lacht === undefined && (fl.durst -= dt) < 0) fl.zug = 0;
    }
    if (f.landung && c.landen) { // Knie federn nach, je nach Wucht; im Lauf kürzer
      const l = f.landung, T = n.tempo > 1 ? 0.3 : 0.5; l.t += dt;
      const h = l.w * (1 - THREE.MathUtils.smoothstep(l.t, T * 0.3, T));
      if (l.t >= T) f.landung = undefined; else { for (const name in ziel) ziel[name] *= 1 - h; ziel.landen = h; }
    }
  }
  if (f.zeigt !== undefined) { f.zeigt += dt; if (f.zeigt > c.zeigen.dauer - 0.25) f.zeigt = undefined; }
  let summe = 0;
  const ausLuft = modus !== 2 && ((n.gew.luft ?? 0) > 0.05 || (n.gew.absprung ?? 0) > 0.05);
  const rate = 1 - Math.exp(-dt * (modus === 2 ? (f.sprung !== undefined && f.sprung < 0.2 ? 30 : 14) : ausLuft || f.landung ? 18 : modus === 1 && n.tempo > 0.5 ? (Math.abs(n.tempo - n.gangV) > 1 ? 15 : 11) : modus === 1 && n.tempo < 0.06 && !f.spieler && !f.redet && f.zeigt === undefined ? 3 : 7.5)); // im Stand gehen die Arme gemächlich in die neue Haltung
  // Der Schritt folgt dem zurückgelegten Weg, nicht der Uhr. Die Schrittlänge gehört zur Mischung, die gerade zu sehen ist:
  // Sie läuft dem Tempo nach, also beginnt der Antritt mit kurzen Schritten und die Füße bleiben am Boden stehen.
  if (modus === 1) { n.gangV += (n.tempo - n.gangV) * rate; jeTakt = gangweite(n.gangV / (mass * k.info.bein), st.tafel!) * mass * k.info.bein; } else n.gangV = n.tempo;
  n.takt += modus === 1 && n.tempo > 0.04 && weg < 1.5 ? weg / jeTakt : dt / dauer;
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
    const lauf = LAUFEND(name);
    n.zeiten[name] = lauf ? (n.takt % 1) * c[name].dauer : name === 'zeigen' ? (f.zeigt ?? c.zeigen.dauer) : name === 'absprung' ? 0.08 + (f.sprung ?? 1) : name === 'landen' ? 0.02 + (f.landung?.t ?? 1) * 1.5 : (n.zeiten[name] + dt * selten) % c[name].dauer;
    a.time = Math.min(n.zeiten[name], c[name].dauer - 1e-3);
  }
  const ganz = f.tat || f.spieler || nochDa(n.ueber) ? ueberlagere(f, n, dt * selten) : 0;
  n.mixer.update(0);
  // Sitzhöhe: die Gruppe steht 0,81 m unter der Sitzfläche (wie bei der Baukastenfigur)
  n.sitzAkt += ((modus === 0 ? (alt.SITZ + 0.085) / mass - k.sitzY : 0) - n.sitzAkt) * (n.zeit < 0.05 ? 1 : Math.min(1, dt * 8 * selten));
  n.modell.position.y = n.sitzAkt + n.ikY / mass;
  // sitzt an der Kante: die Plätze im Spiel liegen etwas hinter der Stufenkante
  if (n.istFern && n.abstand > 22) return;
  if (modus === 0) { // niedriger Sitz: Unterschenkel nach vorn strecken, bis die Füße auf dem Boden stehen statt darin
    // Aus der wirklichen Kniehöhe rechnen. Wer mag, zieht einen Fuß unter den Sessel oder streckt ein Bein weiter aus.
    const boden = f.gruppe.position.y + alt.SITZ - (f.sitzhoehe ?? 0.45), L = n.b.foot_l.position.length() * k.wurzel.scale.x * mass, eigen = f.spieler ? 1 : wuerfel(n.takt0, 3.7);
    for (const s of ['l', 'r'] as const) {
      const schenkel = n.b['thigh_' + s], wade = n.b['calf_' + s], fuss = n.b['foot_' + s]; if (!schenkel || !wade || !fuss) continue;
      const zurueck = eigen < 0.22 ? s === 'l' : eigen < 0.4 ? s === 'r' : false, hebt = zurueck ? 0.05 : 0;
      for (const bn of [schenkel, wade, fuss]) { // Schreibt der Mixer den Knochen nicht neu (ruhige Spur), von der gemerkten Grundhaltung ausgehen, sonst summiert sich die Drehung
        const m = (n.sitzQ[bn.name] ??= { basis: new THREE.Quaternion(), zuletzt: new THREE.Quaternion(9, 9, 9, 9) }); if (bn.quaternion.equals(m.zuletzt)) bn.quaternion.copy(m.basis); else m.basis.copy(bn.quaternion);
      }
      fuss.updateWorldMatrix(true, false);
      { // kurze Beine: Die Oberschenkel fallen nach vorn ab, bis die Füße den Boden erreichen
        const h = schenkel.matrixWorld.elements, g = wade.matrixWorld.elements, x = fuss.matrixWorld.elements, frei = g[13] - boden - (k.knoechel + hebt) * mass - Math.hypot(x[12] - g[12], x[13] - g[13], x[14] - g[14]) * 0.995;
        if (frei > 0) { const lang = Math.hypot(g[12] - h[12], g[13] - h[13], g[14] - h[14]) || 0.4, da = Math.asin(THREE.MathUtils.clamp((h[13] - g[13]) / lang, -1, 1)), w0 = Math.min(0.24, Math.asin(THREE.MathUtils.clamp((h[13] - g[13] + frei) / lang, -1, 1)) - da); dreheImModell(schenkel, n.modell, q1.setFromAxisAngle(X, w0)); fuss.updateWorldMatrix(true, false); }
      }
      const knie = wade.matrixWorld.elements, fu = fuss.matrixWorld.elements, w = f.gruppe.rotation.y;
      const l = Math.hypot(fu[12] - knie[12], fu[13] - knie[13], fu[14] - knie[14]) || L, vor = -(fu[12] - knie[12]) * Math.sin(w) - (fu[14] - knie[14]) * Math.cos(w), ist = Math.atan2(vor, knie[13] - fu[13]);
      const soll = Math.acos(THREE.MathUtils.clamp((knie[13] - boden - (k.knoechel + hebt) * mass) / l, 0.3, 1)) * (zurueck ? -1 : 1), a = soll - ist;
      dreheImModell(wade, n.modell, q1.setFromAxisAngle(X, -a)); dreheImModell(fuss, n.modell, q1.setFromAxisAngle(X, a + ist + (zurueck ? 0.42 : 0)));
      for (const bn of [schenkel, wade, fuss]) n.sitzQ[bn.name].zuletzt.copy(bn.quaternion);
    }
  }
  standbein(f, n, dt * selten, zeit, modus === 1 && n.tempo < 0.06 && ganz < 0.02 && !f.wurf && !f.landung && f.ruhe !== 'lehnen');
  if (modus === 1 && n.tempo < 0.6 && ganz < 0.02 && !f.wurf) haendeWeg(n);
  if (f.lacht !== undefined && (f.lacht -= dt * selten) <= 0) f.lacht = undefined;
  blinzle(n, dt * selten, zeit); sprich(f, n, zeit);
  if (n.flasche) { const da = f.ruhe === 'flasche' && !n.istFern && modus === 1; n.flasche.netz.visible = da; if (da) halteFlasche(f, n); }

  // Winken: rechter Arm hoch, Unterarm pendelt. Alte Aufrufer setzen dafür den Arm der Baukastenfigur.
  if (f.arme[1].rotation.z > 1) { f.winkt = Math.max(f.winkt ?? 0, 0.12); f.arme[1].rotation.set(0, 0, 0); }
  if (f.winkt !== undefined) { f.winkt -= dt * selten; if (f.winkt <= 0) f.winkt = undefined; }
  n.winkMass += ((f.winkt !== undefined ? 1 : 0) - n.winkMass) * Math.min(1, dt * selten * 9);
  if (n.winkMass > 0.01 && modus !== 2 && ganz < 0.4) {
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

  const insHeft = modus === 0 && n.modell.parent ? sitzRumpf(f, n, dt * selten, zeit) : null;
  if (modus !== 0 && n.sitzend) { if (n.sitzend.stift) n.sitzend.stift.visible = false; n.sitzend.platz = ''; }
  // Blick: zum Gegenüber oder zum festen Punkt, sonst geradeaus
  let p: THREE.Vector3 | null = f.blick ?? null;
  if (!p && f.blick !== null && n.tempo < 2.2) {
    if (f.spieler) {
      if (n.bild % 12 === 0 || !naechster || naechster.weg) { let best = 3.6 * 3.6; naechster = null; for (const a of alle) { if (a === f || !a.gruppe.visible || !a.gruppe.parent) continue; const d = a.gruppe.getWorldPosition(tmpW).distanceToSquared(ort); if (d < best) { best = d; naechster = a; } } }
      if (naechster) p = naechster.gruppe.getWorldPosition(tmpW).setY(tmpW.y + (naechster.neu ? naechster.neu.k.info.auge * naechster.gruppe.scale.y - (naechster.sitzt ? 0.45 : 0) : 1.5));
    } else if (spielerFigur && spielerFigur.gruppe.visible) {
      const s = spielerFigur.gruppe.position; if (blickkontakt(f, n, s.x - ort.x, s.y - ort.y, s.z - ort.z, dt * selten)) p = tmpW.copy(s).setY(s.y + 1.5);
    }
  }
  if (insHeft) p = insHeft;
  let gier = 0, nick = 0; const geht = modus === 1 ? THREE.MathUtils.smoothstep(n.tempo, 0.3, 0.8) : 0;
  if (ganz > 0.3) p = null; // im Handstand schaut man niemanden an
  if (p) {
    const blickY = tmpE.setFromQuaternion(f.gruppe.getWorldQuaternion(q1), 'YXZ').y;
    const dx = p.x - ort.x, dz = p.z - ort.z, dy = p.y - (ort.y + (modus === 0 ? alt.SITZ + 0.62 * mass : k.info.auge * mass));
    const w = Math.atan2(dx, dz) + Math.PI - blickY - f.koerper.rotation.y, rel = Math.atan2(Math.sin(w), Math.cos(w));
    if (Math.abs(rel) < 1.75) { gier = THREE.MathUtils.clamp(rel, -1.15, 1.15); nick = THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.45, 0.4); }
  }
  { // beim Abbiegen und Umdrehen gehen Augen und Kopf dem Körper voraus
    const jetzt = f.gruppe.rotation.y, w = jetzt - (n.drehAlt ?? jetzt), d = Math.atan2(Math.sin(w), Math.cos(w)), zeitschritt = Math.max(dt * selten, 0.004); n.drehAlt = jetzt;
    const rate = Math.abs(d) > 0.8 || modus !== 1 ? 0 : THREE.MathUtils.clamp(d / zeitschritt, -4, 4); n.dreh = (n.dreh ?? 0) + (rate - (n.dreh ?? 0)) * Math.min(1, dt * selten * 7);
    if (!p) gier += THREE.MathUtils.clamp(n.dreh * 0.3, -0.6, 0.6);
  }
  gier += f.kopf.rotation.y; // alte Aufrufer drehen den Kopf direkt
  { // der Kopf steht nie ganz still; beim Reden nickt er leicht
    const s = n.takt0, ruhe = p ? 0.35 : 1;
    gier += (0.07 * Math.sin(zeit * 0.31 + s * 9) + 0.035 * Math.sin(zeit * 0.83 + s * 5)) * ruhe;
    nick += 0.025 * Math.sin(zeit * 0.47 + s * 7) * ruhe + (f.redet && !f.mundZu && n.laut ? 0.075 * n.laut.akzent - 0.05 * n.laut.frage : f.redet ? 0.045 * Math.sin(zeit * 3.3 + s) * (0.5 + 0.5 * Math.sin(zeit * 0.9 + s * 3)) : 0);
  }
  if (f.nickt !== undefined) { // zwei bis vier kleine Nicker, der erste am tiefsten
    f.nickt += dt * selten; const D = 0.75 + wuerfel(n.takt0, 2.6) * 0.8; if (f.nickt > D) f.nickt = undefined; else if (f.nickt > 0) nick -= 0.34 * (1 - f.nickt / D) * Math.max(0, Math.sin(f.nickt * (10 + wuerfel(n.takt0, 9.1) * 3)));
  }
  if (f.lacht !== undefined) { const h = Math.min(1, f.lacht * 2) * (0.6 + wuerfel(n.takt0, 1.3) * 0.6); nick += h * 0.2; tmpE.set(h * (0.05 + 0.028 * Math.sin(zeit * 27 + n.takt0)), 0, 0); dreheImModell(n.b.spine_02, n.modell, q1.setFromEuler(tmpE)); }
  const augen = gier; // Im Gehen schaut man mit den Augen zur Seite, der Kopf geht nur halb mit und bleibt beim Weg
  if (geht > 0 && p && !f.blick) gier = THREE.MathUtils.clamp(gier * (1 - 0.5 * geht), -1.15 + 0.7 * geht, 1.15 - 0.7 * geht);
  if (!f.spieler && !p) { nick -= 0.07 * geht; if (f.zugewandt && n.kontakt) { gier += n.kontakt.weg; nick -= 0.1; } }
  if (n.abstand < 9 && !n.istFern) { schaue(n, (p ? augen : gier) - n.gier, nick - n.nick, zeit, !!p); mimik(f, n, dt * selten, zeit, !!p && !insHeft); }
  const nach = Math.min(1, dt * selten * 5); n.gier += (gier - n.gier) * nach; n.nick += (nick - n.nick) * nach;
  if (Math.abs(n.gier) > 0.004 || Math.abs(n.nick) > 0.004) {
    // Schaut jemand weiter zur Seite, dreht der ganze Oberkörper mit, nicht nur der Hals
    const weit = modus === 1 && n.tempo < 0.3 && ganz < 0.05 ? THREE.MathUtils.smoothstep(Math.abs(n.gier), 0.25, 0.9) : 0; if (weit > 0.01) dreheImModell(n.b.spine_02, n.modell, q1.setFromAxisAngle(Y, n.gier * 0.16 * weit));
    const hals = 0.2 * geht; // im Gehen dreht der Brustkorb nicht mit, er gehört zum Schritt
    q1.setFromAxisAngle(Y, n.gier * (0.2 + 0.04 * weit - hals)).multiply(q2.setFromAxisAngle(X, -n.nick * 0.15)); dreheImModell(n.b.spine_03, n.modell, q1);
    q1.setFromAxisAngle(Y, n.gier * (0.3 - 0.06 * weit + hals * 0.4)).multiply(q2.setFromAxisAngle(X, -n.nick * 0.35)); dreheImModell(n.b.neck_01, n.modell, q1);
    q1.setFromAxisAngle(Y, n.gier * (0.5 - 0.14 * weit + hals * 0.6)).multiply(q2.setFromAxisAngle(X, -n.nick * 0.5)); dreheImModell(n.b.Head, n.modell, q1);
  }
  if (!n.istFern && n.abstand < 12) schwinge(f, n, dt * selten);
  // Auch die anderen setzen ihre Füße fest auf, solange man es sehen kann: im Gehen rutscht nichts, beim Umdrehen wird nachgetreten
  if (f.spieler ? f.boden : n.fuss || n.abstand < FUSS_AB) { f.boden ??= EBEN; fuesse(f, n, dt * selten, ganz > 0.25 ? 3 : !f.spieler && n.abstand > FUSS_AB + 1 ? 2 : modus); }
  if (modus === 0 && n.sitzend) { if (ganz < 0.3) sitzHaende(f, n, dt * selten, zeit); for (const [bn, m] of n.sitzend.grund) m.zuletzt.copy(bn.quaternion); }
  if (f.wurf) wurfArme(f, n, f.wurf, dt * selten);
}

// ---------------------------------------------------------------- Wurf: beide Hände am Ball, beim Loslassen gestreckt
/** Setzt Ober- und Unterarm so, dass die Hände am Ball liegen (Zwei-Gelenk-Lösung wie bei den Beinen), und dreht die Handflächen dorthin. */
function wurfArme(f: Figur, n: Neu, w: Wurf, dt: number) {
  w.masse = (w.masse ?? 0) + ((w.aus ? 0 : 1) - (w.masse ?? 0)) * Math.min(1, dt * 9);
  if (w.aus && w.masse < 0.01) { f.wurf = undefined; return; }
  const r = f.gruppe.rotation.y, F = new THREE.Vector3(-Math.sin(r), 0, -Math.cos(r)), R = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r));
  const lehnt = (w.lehnt = (w.lehnt ?? 0) + ((w.aus ? 0 : w.lehne ?? 0) - (w.lehnt ?? 0)) * Math.min(1, dt * 9)), prell = w.prell ?? 0;
  if (lehnt > 0.002) { tmpE.set(-lehnt * 0.5, 0, 0); q1.setFromEuler(tmpE); dreheImModell(n.b.spine_01, n.modell, q1); q1.setFromEuler(tmpE); dreheImModell(n.b.spine_02, n.modell, q1); }
  const lage = (a: number, b: number, c: number) => new THREE.Vector3().addScaledVector(R, a).addScaledVector(Y, b).addScaledVector(F, c).normalize();
  f.gruppe.updateMatrixWorld(true);
  const m = w.masse * w.masse * (3 - 2 * w.masse), RAD = 0.12 + 0.015;
  for (let s = 0; s < 2; s++) {
    const e = s ? '_r' : '_l', re = s ? 1 : -1, ha = n.b['hand' + e], mi = n.b['middle_01' + e]; if (!ha || !mi) return;
    // p = wohin die Handfläche schaut, d = Richtung der Finger. Brust: Hände seitlich am Ball. Oben: rechte Hand dahinter und darunter, die linke stützt. Losgelassen: Handgelenk klappt nach.
    const p = lage(-re, 0, 0.15).lerp(s ? lage(-0.1, 0.62, 0.78) : lage(1, 0.1, 0.1), w.hoch), d = lage(0, 0.45, 0.9).lerp(s ? lage(0, 0.78, -0.62) : lage(-0.1, 1, 0.1), w.hoch);
    if (w.frei > 0) { p.lerp(s ? lage(0, -0.75, 0.66) : lage(1, -0.1, 0.3), w.frei); d.lerp(s ? lage(0, 0.45, 0.9) : lage(-0.2, 1, 0.3), w.frei); }
    if (s && prell > 0) { p.lerp(lage(0, -1, 0.12), prell); d.lerp(lage(-0.1, 0.05, 1), prell); }
    p.normalize(); d.addScaledVector(p, -d.dot(p)).normalize();
    A.setFromMatrixPosition(ha.matrixWorld); B.setFromMatrixPosition(mi.matrixWorld);
    T.copy(w.ball).addScaledVector(p, -RAD * (1 - w.frei * 0.7)).addScaledVector(d, -A.distanceTo(B) * 0.95);
    if (!s && w.frei > 0) T.addScaledVector(R, -0.09 * w.frei).addScaledVector(Y, -0.07 * w.frei);
    armZu(n, e, p, d, T, lage(re * 0.45, -1, 0.35 - prell), s ? m : m * (1 - prell)); // Ellbogen: nach unten und etwas nach vorn und außen
  }
}
/** Führt ein Handgelenk an den Punkt ziel (Welt): p = Richtung der Handfläche, d = Richtung der Finger, pol = wohin der Ellbogen zeigt, m = Anteil. */
function armZu(n: Neu, e: '_l' | '_r', p: THREE.Vector3, d: THREE.Vector3, ziel: THREE.Vector3, pol: THREE.Vector3, m: number) {
  const re = e === '_r' ? 1 : -1, ob = n.b['upperarm' + e], un = n.b['lowerarm' + e], ha = n.b['hand' + e], mi = n.b['middle_01' + e], ze = n.b['index_01' + e], kl = n.b['pinky_01' + e];
  if (!ob || !un || !ha || !mi || !ze || !kl) return;
  p.normalize(); d.addScaledVector(p, -d.dot(p)).normalize();
  H.setFromMatrixPosition(ob.matrixWorld); K.setFromMatrixPosition(un.matrixWorld); A.setFromMatrixPosition(ha.matrixWorld); B.setFromMatrixPosition(mi.matrixWorld);
  const a = H.distanceTo(K), b = K.distanceTo(A), c = THREE.MathUtils.clamp(H.distanceTo(ziel), Math.abs(a - b) + 0.02, (a + b) * 0.995), zu = ziel.clone().sub(H).normalize();
  pol.addScaledVector(zu, -pol.dot(zu)).normalize();
  const x = (a * a + c * c - b * b) / (2 * c), h = Math.sqrt(Math.max(0, a * a - x * x)), ell = H.clone().addScaledVector(zu, x).addScaledVector(pol, h), hand = H.clone().addScaledVector(zu, c);
  ob.parent!.matrixWorld.decompose(V, QP, U); ob.matrixWorld.decompose(V, QT, U); un.matrixWorld.decompose(V, QC, U); ha.matrixWorld.decompose(V, QF, U);
  const alt3 = [ob, un, ha].map((bn) => bn.quaternion.clone());
  R1.setFromUnitVectors(U.subVectors(K, H).normalize(), V.subVectors(ell, H).normalize()); dreheWelt(ob, QP, R1);
  QT.premultiply(R1); QC.premultiply(R1); QF.premultiply(R1);
  R2.setFromUnitVectors(U.subVectors(A, K).applyQuaternion(R1).normalize(), V.subVectors(hand, ell).normalize()); dreheWelt(un, QT, R2);
  QC.premultiply(R2); QF.premultiply(R2);
  // Hand: Fingerrichtung und Handfläche aus den Knöcheln
  const R12 = R2.clone().multiply(R1), dA = B.sub(A).applyQuaternion(R12).normalize(), z1 = new THREE.Vector3().setFromMatrixPosition(ze.matrixWorld).sub(A).applyQuaternion(R12), k1 = new THREE.Vector3().setFromMatrixPosition(kl.matrixWorld).sub(A).applyQuaternion(R12);
  const pA = z1.cross(k1).multiplyScalar(re); pA.addScaledVector(dA, -pA.dot(dA)).normalize();
  const von = new THREE.Matrix4().makeBasis(dA, pA, new THREE.Vector3().crossVectors(dA, pA)), nach = new THREE.Matrix4().makeBasis(d, p, new THREE.Vector3().crossVectors(d, p));
  dreheWelt(ha, QC, q1.setFromRotationMatrix(nach.multiply(von.transpose())));
  [ob, un, ha].forEach((bn, i) => { const zq = bn.quaternion.clone(); bn.quaternion.copy(alt3[i]).slerp(zq, m); });
}

// ---------------------------------------------------------------- Trinkflasche in der linken Hand
let flaschenForm: THREE.BufferGeometry | null = null; const flaschenFarbe: THREE.Material[] = [];
function baueFlasche(n: Neu): THREE.Mesh {
  flaschenForm ??= new THREE.LatheGeometry([[0, -0.095], [0.029, -0.095], [0.032, -0.09], [0.032, 0.045], [0.029, 0.06], [0.017, 0.078], [0.015, 0.082], [0.015, 0.098], [0.0165, 0.099], [0.0165, 0.108], [0, 0.108]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  if (!flaschenFarbe.length) for (const c of [0x2f6f8f, 0x9a3b32, 0x4d7a4a, 0x8d9396, 0x2b2f36]) flaschenFarbe.push(belege(new THREE.MeshLambertMaterial({ color: c }), { art: 'beide', stoff: null }));
  const netz = new THREE.Mesh(flaschenForm, flaschenFarbe[Math.floor(wuerfel(n.takt0, 4.4) * flaschenFarbe.length)]); netz.castShadow = true; netz.matrixAutoUpdate = false; netz.scale.setScalar(1); return netz;
}
const FL = new THREE.Vector3(), FD = new THREE.Vector3(), FP = new THREE.Vector3(), FA = new THREE.Vector3();
function halteFlasche(f: Figur, n: Neu) {
  const s = n.flasche!, ha = n.b.hand_l, mi = n.b.middle_01_l, ze = n.b.index_01_l, kl = n.b.pinky_01_l; if (!ha || !mi || !ze || !kl) return;
  if (!s.netz.parent) f.gruppe.add(s.netz);
  f.gruppe.updateMatrixWorld(true);
  const r = f.gruppe.rotation.y, F = new THREE.Vector3(-Math.sin(r), 0, -Math.cos(r)), R = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r)), g = f.gruppe.scale.y;
  const zug = s.zug < 0 ? 0 : THREE.MathUtils.smoothstep(s.zug, 0.25, 1.15) * (1 - THREE.MathUtils.smoothstep(s.zug, 3.05, 3.9)); // 0 vor dem Bauch, 1 am Mund
  const m = f.redet ? 0.75 : 1, hals = FA.copy(Y).addScaledVector(F, 0.12 - zug * 1.05).addScaledVector(Y, zug * -0.75).normalize(); // Richtung zum Flaschenhals
  const kopf = n.b.Head, mund = new THREE.Vector3(0, 0, 0); if (n.mund) n.mund.parent!.getWorldPosition(mund); else kopf.getWorldPosition(mund).addScaledVector(Y, 0.05); mund.addScaledVector(F, 0.036 * g + 0.004);
  const mitte = new THREE.Vector3().copy(f.gruppe.position).addScaledVector(R, -0.13).addScaledVector(F, 0.27); mitte.y = f.gruppe.position.y + n.k.info.auge * g * 0.655;
  const amMund = mund.clone().addScaledVector(hals, -0.108);
  mitte.lerp(amMund, zug); if (zug > 0 && zug < 1) mitte.addScaledVector(F, 0.07 * Math.sin(zug * Math.PI));
  const flaeche = FP.copy(R).addScaledVector(F, -0.25), finger = FD.copy(F).addScaledVector(R, 0.35); // Handfläche nach innen, Finger nach vorn um die Flasche
  flaeche.addScaledVector(hals, -flaeche.dot(hals)).normalize(); finger.addScaledVector(hals, -finger.dot(hals)).addScaledVector(flaeche, -finger.dot(flaeche)).normalize();
  A.setFromMatrixPosition(ha.matrixWorld); B.setFromMatrixPosition(mi.matrixWorld); const lang = A.distanceTo(B);
  FL.copy(mitte).addScaledVector(hals, -0.015).addScaledVector(flaeche, -0.047).addScaledVector(finger, -lang * 0.85);
  armZu(n, '_l', flaeche.clone(), finger.clone(), FL, new THREE.Vector3().copy(R).multiplyScalar(-0.55).addScaledVector(Y, -1).addScaledVector(F, -0.1), m);
  greife(n, '_l', m);
  // Die Flasche sitzt in der Hand, wo diese wirklich ist
  ha.updateWorldMatrix(true, true); A.setFromMatrixPosition(ha.matrixWorld); B.setFromMatrixPosition(mi.matrixWorld); const d = B.clone().sub(A).normalize(), z1 = new THREE.Vector3().setFromMatrixPosition(ze.matrixWorld), k1 = new THREE.Vector3().setFromMatrixPosition(kl.matrixWorld);
  const quer = z1.clone().sub(k1); quer.addScaledVector(d, -quer.dot(d)).normalize(); const p = new THREE.Vector3().crossVectors(d, quer); if (p.dot(flaeche) < 0) p.negate();
  const ort = A.clone().addScaledVector(d, lang * 0.85).addScaledVector(p, 0.047).addScaledVector(quer, 0.015);
  s.netz.matrix.copy(f.gruppe.matrixWorld).invert().multiply(new THREE.Matrix4().compose(ort, q1.setFromUnitVectors(Y, quer), tmpV.set(1, 1, 1))); s.netz.matrixWorldNeedsUpdate = true;
}
/** Schließt die Finger um etwas Rundes: jedes Glied um die Querachse der Hand, von der Bindehaltung aus, damit sich nichts summiert. */
function greife(n: Neu, e: '_l' | '_r', m: number) {
  const ha = n.b['hand' + e], ze = n.b['index_01' + e], kl = n.b['pinky_01' + e], mi = n.b['middle_01' + e]; if (!ha || !ze || !kl || !mi) return;
  const B0 = n.k.bind, hq = new THREE.Quaternion();
  for (const fi of ['index', 'middle', 'ring', 'pinky']) for (const [gl, w] of [['01', 0.75], ['02', 0.95], ['03', 0.6]] as const) {
    const bn = n.b[`${fi}_${gl}${e}`]; if (!bn) continue;
    // In der Bindehaltung zeigt die Handfläche nach unten: Querachse = Blickrichtung der Figur
    hq.setFromAxisAngle(Z, e === '_l' ? -w : w); q2.copy(B0[bn.parent!.name]).invert().multiply(hq).multiply(B0[bn.name]); bn.quaternion.slerp(q2, m);
  }
}

// ---------------------------------------------------------------- Sitzen: jede Person anders, alle paar Sekunden etwas Neues
/** Hand: [rechts, hoch, vorn] vom Sitzplatz (hoch ab Tischplatte oder Sitzfläche), dann Handfläche, Finger und Ellbogen als Richtungen */
type HandLage = [ort: number[], flaeche: number[], finger: number[], ellbogen: number[]];
interface SitzArt { neig: number; gier: number; roll: number; blick?: [number, number]; l?: HandLage; r?: HandLage; wange?: boolean; schreibt?: boolean }
const UNTEN = [0, -1, 0.05], SITZARTEN: Record<string, SitzArt> = {
  ruhig: { neig: 0.02, gier: 0, roll: 0 },
  zurueck: { neig: -0.13, gier: 0.05, roll: 0.02 },
  // am Tisch; vorn zählt ab der Tischkante
  schreiben: { neig: 0.3, gier: -0.07, roll: -0.02, blick: [0.08, 0.2], schreibt: true, r: [[0.1, 0.035, 0.1], [-0.55, -0.8, 0], [-0.35, -0.25, 0.9], [0.8, -0.7, -0.2]], l: [[-0.06, 0.03, 0.11], UNTEN, [0.85, 0, 0.5], [-0.8, -0.7, -0.1]] },
  verschraenkt: { neig: 0.3, gier: 0.03, roll: 0, l: [[-0.02, 0.035, 0.08], UNTEN, [0.97, 0, 0.2], [-0.8, -0.7, 0]], r: [[0.03, 0.055, 0.12], UNTEN, [-0.97, 0, 0.15], [0.8, -0.7, 0]] },
  wange: { neig: 0.24, gier: 0.08, roll: 0.1, wange: true, r: [[0, 0, 0], [-0.8, 0.45, 0], [-0.1, 0.95, -0.25], [0.35, -1, 0.35]], l: [[-0.05, 0.03, 0.1], UNTEN, [0.9, 0, 0.4], [-0.8, -0.7, 0]] },
  auflegen: { neig: 0.2, gier: -0.05, roll: 0.02, l: [[-0.09, 0.03, 0.14], UNTEN, [0.6, 0, 0.8], [-0.75, -0.8, 0]], r: [[0.12, 0.03, 0.12], UNTEN, [-0.55, 0, 0.85], [0.75, -0.8, 0]] },
  zeigtAuf: { neig: -0.02, gier: -0.05, roll: -0.05, r: [[0.27, 0.86, 0.02], [0, 0.05, 1], [0, 1, 0.05], [1, 0.1, 0.2]], l: [[-0.05, 0.03, 0.09], UNTEN, [0.8, 0, 0.5], [-0.8, -0.7, 0]] },
  // ohne Tisch; vorn zählt ab der Körpermitte
  knie: { neig: 0.42, gier: 0.04, roll: 0, l: [[-0.03, 0.17, 0.4], [0.9, -0.1, -0.3], [0.45, -0.45, 0.8], [-0.75, -0.6, 0.1]], r: [[0.05, 0.19, 0.38], [-0.9, -0.1, -0.3], [-0.45, -0.45, 0.8], [0.75, -0.6, 0.1]] },
  // Hände locker auf den Oberschenkeln, auf dem Sofa angelehnt
  sofa: { neig: -0.2, gier: 0.04, roll: 0.02, l: [[-0.13, 0.175, 0], [0.12, -1, -0.12], [0.3, -0.12, 1], [-0.85, -0.45, -0.4]], r: [[0.13, 0.175, -0.02], [-0.12, -1, -0.12], [-0.3, -0.12, 1], [0.85, -0.45, -0.4]] },
  schenkel: { neig: 0.04, gier: 0, roll: 0, l: [[-0.12, 0.175, 0.05], [0.12, -1, -0.12], [0.3, -0.12, 1], [-0.85, -0.45, -0.4]], r: [[0.12, 0.175, 0.03], [-0.12, -1, -0.12], [-0.3, -0.12, 1], [0.85, -0.45, -0.4]] },
  schoss: { neig: 0.05, gier: -0.05, roll: 0.01, l: [[-0.03, 0.14, 0.06], [0.3, -1, 0], [0.8, -0.15, 0.6], [-0.9, -0.5, -0.3]], r: [[0.05, 0.165, 0.07], [-0.3, -1, 0], [-0.8, -0.15, 0.6], [0.9, -0.5, -0.3]] },
};
interface Sitzend { art: string; bis: number; platz: string; mass: number[]; tisch: { ab: number; y: number } | null; neig: number; gier: number; roll: number; m: [number, number]; hand: [number[], number[]]; grund: Map<THREE.Bone, { basis: THREE.Quaternion; zuletzt: THREE.Quaternion }>; stift: THREE.Mesh | null; nr: number }
const wuerfel = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
/** Schreibt der Mixer einen Knochen nicht neu (ruhige Spur), von der gemerkten Grundhaltung ausgehen, sonst summieren sich die Drehungen */
const vonGrund = (s: Sitzend, bn: THREE.Bone) => { let m = s.grund.get(bn); if (!m) s.grund.set(bn, (m = { basis: new THREE.Quaternion(), zuletzt: new THREE.Quaternion(9, 9, 9, 9) })); if (bn.quaternion.equals(m.zuletzt)) bn.quaternion.copy(m.basis); else m.basis.copy(bn.quaternion); };
const SITZKNOCHEN = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r'];
let stiftForm: THREE.BufferGeometry | null = null, stiftFarbe: THREE.Material | null = null;
/** Haltung im Sitzen, erster Teil: Rumpf. Vor der Blickführung. Gibt die Lage zurück, auf die beim Schreiben geschaut wird. */
function sitzRumpf(f: Figur, n: Neu, dt: number, zeit: number): THREE.Vector3 | null {
  const o = f.gruppe.position, saat = n.takt0, platz = `${o.x.toFixed(1)},${o.z.toFixed(1)}`;
  const s = (n.sitzend ??= { art: 'ruhig', bis: -1, platz: '', mass: [], tisch: null, neig: 0, gier: 0, roll: 0, m: [0, 0], hand: [[0, 0, 0], [0, 0, 0]], grund: new Map(), stift: null, nr: Math.floor(saat * 100) });
  const neu = s.platz !== platz; if (neu) { s.platz = platz; s.bis = -1; }
  // Beim Hinsetzen gleitet und dreht sich die Figur noch: den Tisch so lange neu messen, sonst greifen die Hände an die Stelle, wo er unterwegs lag
  const jetzt = [o.x, o.y, o.z, f.gruppe.rotation.y]; if (neu || jetzt.some((v, i) => Math.abs(v - s.mass[i]) > 0.004)) {
    s.mass = jetzt; const t = tischVor(o.x, o.y + alt.SITZ, o.z, f.gruppe.rotation.y), da = t && t.ab <= 0.2 ? t : null; // Sessel weit weg vom Tisch: zurückgelehnt, die Hände im Schoß
    if (!da !== !s.tisch) s.bis = -1; s.tisch = da;
  }
  if (zeit > s.bis || s.bis - zeit > 60) {
    const w = wuerfel(saat, ++s.nr), lernt = !!f.lernt; let art = 'ruhig';
    if (f.spieler) art = s.tisch ? (s.nr % 3 === 2 ? 'verschraenkt' : 'auflegen') : f.sofa ? 'sofa' : s.nr % 3 === 2 ? 'schoss' : 'schenkel';
    else if (s.tisch) art = lernt ? (w < 0.4 ? 'schreiben' : w < 0.56 ? 'wange' : w < 0.72 ? 'verschraenkt' : w < 0.86 ? 'auflegen' : w < 0.91 ? 'zeigtAuf' : 'zurueck') : w < 0.24 ? 'wange' : w < 0.5 ? 'verschraenkt' : w < 0.82 ? 'auflegen' : 'zurueck';
    else art = w < 0.3 ? (lernt ? 'zurueck' : 'knie') : w < 0.68 ? 'schoss' : w < 0.85 ? 'ruhig' : 'zurueck';
    s.art = art; s.bis = zeit + (art === 'zeigtAuf' ? 4.5 : 9 + wuerfel(s.nr, saat) * 15);
  }
  const a = SITZARTEN[s.art], g = neu || n.bild < 3 ? 1 : 1 - Math.exp(-dt * 2.6), eng = s.tisch ? THREE.MathUtils.clamp((s.tisch.ab + 0.07) / 0.2, 0.3, 1.35) : 1; // weit weg vom Tisch: weiter vorbeugen
  const redend = f.redet && !a.wange ? 0.5 : 1;
  s.neig += (a.neig * (a.neig > 0 ? eng : 1) * redend - s.neig) * g; s.gier += (a.gier * (saat > 3.14 ? 1 : -1) - s.gier) * g; s.roll += (a.roll - s.roll) * g;
  for (const name of SITZKNOCHEN) { const bn = n.b[name]; if (bn) vonGrund(s, bn); }
  const atem = 0.008 * Math.sin(zeit * 1.5 + saat * 4);
  for (const [name, t] of [['spine_01', 0.4], ['spine_02', 0.35], ['spine_03', 0.25]] as const) dreheImModell(n.b[name], n.modell, q1.setFromEuler(tmpE.set((s.neig + atem) * t, s.gier * t, s.roll * t, 'YXZ')));
  if (!a.blick || !s.tisch || f.redet) return null;
  const w = f.gruppe.rotation.y, v = s.tisch.ab + a.blick[1]; return tmpW.set(o.x - Math.sin(w) * v + Math.cos(w) * a.blick[0], s.tisch.y, o.z - Math.cos(w) * v - Math.sin(w) * a.blick[0]);
}
/** Zweiter Teil: Hände. Nach der Blickführung, damit die Hand an der Wange bleibt. */
function sitzHaende(f: Figur, n: Neu, dt: number, zeit: number) {
  const s = n.sitzend; if (!s) return;
  const a = SITZARTEN[s.art], o = f.gruppe.position, r = f.gruppe.rotation.y, F = new THREE.Vector3(-Math.sin(r), 0, -Math.cos(r)), R = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r));
  const ri = (v: number[]) => new THREE.Vector3().addScaledVector(R, v[0]).addScaledVector(Y, v[1]).addScaledVector(F, v[2]);
  const weit = s.tisch ? Math.max(s.tisch.ab, 0.05) : 0, unten = s.tisch ? s.tisch.y : o.y + alt.SITZ; let bereit = false;
  const seiten = ['_l', '_r'] as const;
  for (let i = 0; i < 2; i++) {
    const L = i ? a.r : a.l, soll = L && !(f.redet && i && !a.wange) && f.winkt === undefined ? 1 : 0, war = s.m[i];
    s.m[i] += (soll - war) * (n.bild < 3 ? 1 : 1 - Math.exp(-dt * 3.4)); if (L) for (let j = 0; j < 3; j++) s.hand[i][j] += (L[0][j] - s.hand[i][j]) * (war < 0.05 ? 1 : 1 - Math.exp(-dt * 4)); // die Hand wandert, statt zu springen
    if (s.m[i] < 0.01) continue; if (!bereit) { f.gruppe.updateMatrixWorld(true); bereit = true; }
    const lage = L ?? (i ? SITZARTEN[s.tisch ? 'auflegen' : 'schoss'].r! : SITZARTEN[s.tisch ? 'auflegen' : 'schoss'].l!), h = s.hand[i], m = s.m[i] * s.m[i] * (3 - 2 * s.m[i]);
    const ziel = new THREE.Vector3(o.x, unten, o.z).add(ri([h[0], h[1] + 0.09 * Math.sin(Math.PI * m), h[2] + weit]));
    if (a.wange && i) { const kopf = n.b.Head; ziel.setFromMatrixPosition(kopf.matrixWorld).addScaledVector(R, 0.075).addScaledVector(F, 0.07).addScaledVector(Y, -0.055); }
    if (a.schreibt && i) { // Zeile für Zeile: kleine Bögen nach rechts, dann zurück
      const t = zeit * 0.24 + n.takt0, zeile = t % 1, halt = Math.sin(t * 2.1) > 0.75; ziel.addScaledVector(R, (Math.min(zeile / 0.88, (1 - zeile) / 0.12) - 0.5) * 0.09).addScaledVector(F, -0.012 * (Math.floor(t) % 4));
      if (!halt) ziel.addScaledVector(F, 0.005 * Math.sin(zeit * 17 + n.takt0)).addScaledVector(Y, 0.003 * Math.sin(zeit * 11));
    }
    armZu(n, seiten[i], ri(lage[1]), ri(lage[2]), ziel, ri(lage[3]), m);
  }
  // Stift in der Schreibhand
  const zeigt = !!a.schreibt && s.m[1] > 0.6 && n.abstand < 12;
  if (zeigt && !s.stift) {
    stiftForm ??= new THREE.CylinderGeometry(0.0038, 0.0016, 0.145, 7); stiftFarbe ??= belege(new THREE.MeshLambertMaterial({ color: 0x24418f }), { art: 'beide', stoff: null });
    s.stift = new THREE.Mesh(stiftForm, stiftFarbe); s.stift.matrixAutoUpdate = false; f.gruppe.add(s.stift);
  }
  if (s.stift) {
    s.stift.visible = zeigt;
    if (zeigt) { const ha = n.b.hand_r; ha.updateWorldMatrix(false, true); A.setFromMatrixPosition(n.b.index_01_r.matrixWorld); B.setFromMatrixPosition(ha.matrixWorld);
      const vorn = ri([-0.4, 0, 0.9]).normalize(), spitze = A.clone().addScaledVector(vorn, 0.055); spitze.y = unten + 0.002; const oben = ri([0.42, 0.8, -0.42]).normalize();
      s.stift.matrix.copy(f.gruppe.matrixWorld).invert().multiply(new THREE.Matrix4().compose(spitze.addScaledVector(oben, 0.0725), q1.setFromUnitVectors(Y, oben), tmpV.set(1, 1, 1))); s.stift.matrixWorldNeedsUpdate = true; }
  }
}

// ---------------------------------------------------------------- Füße: Stand auf dem Boden, kein Rutschen
// Nur für die Spielfigur. Jeder Fuß, der in der Bewegung aufsetzt, wird an seinem Ort in der Welt festgehalten,
// bis er wieder abhebt; das Bein stellt sich danach ein (Zwei-Gelenk-Lösung für Hüfte und Knie). Die Höhe kommt
// vom Boden unter dem Fuß, also stehen die Füße auf Stufen und Schrägen. Weicht der feste Ort im Stand zu weit
// von der Bewegung ab (Drehen am Platz, Anhalten mitten im Schritt), setzt der Fuß mit einem kleinen Schritt nach.
const H = new THREE.Vector3(), K = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), A1 = new THREE.Vector3();
const QP = new THREE.Quaternion(), QT = new THREE.Quaternion(), QC = new THREE.Quaternion(), QF = new THREE.Quaternion(), R1 = new THREE.Quaternion(), R2 = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const treffer: Bodentreffer = { y: 0, nx: 0, ny: 1, nz: 0 }, ab2 = [0, 0, 0, 0];
const wickel = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const neuerFuss = (): Fuss => ({ fest: false, w: 0, hebt: 0, ort: new THREE.Vector3(), gier: 0, tritt: -1, von: new THREE.Vector3(), hoch: 0, kipp: new THREE.Quaternion(), neu: true });
/** Dreht den Knochen um d im Raum der Welt; elternQ ist die Weltdrehung seines Elternknochens. */
function dreheWelt(bn: THREE.Object3D, elternQ: THREE.Quaternion, d: THREE.Quaternion) { bn.quaternion.premultiply(qa.copy(elternQ).invert().multiply(d).multiply(elternQ)); }

// ---------------------------------------------------------------- Stand- und Spielbein
/** Wer steht, verlagert das Gewicht auf ein Bein: Hüfte darüber, Becken kippt, das freie Knie beugt sich, die Schultern halten dagegen. Alle paar Sekunden wechselt die Seite. */
const STAND_ZIEL = [new THREE.Vector3(), new THREE.Vector3()], STAND_Q = [new THREE.Quaternion(), new THREE.Quaternion()], qS = new THREE.Quaternion();
function standbein(f: Figur, n: Neu, dt: number, zeit: number, steht: boolean) {
  const g = f.gruppe, mass = g.scale.y, eigen = wuerfel(n.takt0, 6.3), st = (n.stand ??= { seite: eigen > 0.5 ? 1 : -1, rest: 3 + eigen * 6, w: 0, m: 0, nr: 0 });
  st.m += ((steht ? 1 : 0) - st.m) * (1 - Math.exp(-dt * (steht ? 2.4 : 11)));
  if ((st.rest -= dt) < 0) { st.nr++; const z = wuerfel(n.takt0 + st.nr * 0.37, 2.9); st.seite = z < 0.12 ? 0 : st.seite > 0 ? -1 : st.seite < 0 ? 1 : z > 0.5 ? 1 : -1; st.rest = st.seite ? 5 + z * 11 : 1.5; } // manchmal kurz auf beiden
  st.w += THREE.MathUtils.clamp((st.seite - st.w) * dt * 3.2, -dt * 1.5, dt * 1.5);
  if (st.m < 0.01) { if (n.modell.position.x) n.modell.position.x = 0; return; }
  const maß = st.m * (0.75 + eigen * 0.45), w = st.w * maß, becken = n.b.pelvis, rumpf = n.b.spine_01, beine = [n.b.thigh_l, n.b.calf_l, n.b.foot_l, n.b.thigh_r, n.b.calf_r, n.b.foot_r]; if (!becken || !rumpf || beine.some((x) => !x)) return;
  for (const bn of [becken, rumpf, ...beine]) { const m = (n.standQ[bn.name] ??= { basis: new THREE.Quaternion(), zuletzt: new THREE.Quaternion(9, 9, 9, 9) }); if (bn.quaternion.equals(m.zuletzt)) bn.quaternion.copy(m.basis); else m.basis.copy(bn.quaternion); }
  n.modell.position.x = 0; g.updateMatrixWorld(true);
  // Links liegt im Raum der Figur bei welchem Vorzeichen? Aus den Knöcheln lesen statt annehmen.
  const gier = g.rotation.y, rx = Math.cos(gier), rz = -Math.sin(gier), vx = -Math.sin(gier), vz = -Math.cos(gier);
  A.setFromMatrixPosition(n.b.foot_l.matrixWorld); B.setFromMatrixPosition(n.b.foot_r.matrixWorld); const breit = (A.x - B.x) * rx + (A.z - B.z) * rz, links = Math.sign(breit) || 1;
  for (let s = 0; s < 2; s++) { // Füße: das Standbein bleibt, das freie steht etwas weiter außen und vorn, die Spitze nach außen
    const fb = n.b[s ? 'foot_r' : 'foot_l'], frei = Math.max(0, s ? w : -w), aus = (s ? -1 : 1) * links, eng = Math.max(0, Math.abs(breit) / mass - 0.2) * 0.35 * maß;
    STAND_ZIEL[s].setFromMatrixPosition(fb.matrixWorld); fb.matrixWorld.decompose(V, STAND_Q[s], U);
    const a = (frei * (0.015 + eigen * 0.035) - eng) * mass * aus, v = frei * (0.045 + wuerfel(n.takt0, 8.8) * 0.06) * mass; STAND_ZIEL[s].x += rx * a + vx * v; STAND_ZIEL[s].z += rz * a + vz * v;
    STAND_ZIEL[s].y += 0.09 * mass * frei * Math.max(0, 1 - frei / maß) * (Math.abs(st.seite - st.w) > 0.02 ? 1 : 0); // beim Umsetzen kurz angehoben
    STAND_Q[s].premultiply(qS.setFromAxisAngle(Y, (0.05 + 0.24 * frei) * maß * aus));
  }
  // w > 0: Gewicht links
  const s = w * links, atmet = 0.004 * Math.sin(zeit * 0.9 + n.takt0 * 9) * maß;
  n.modell.position.x = s * 0.042 + atmet; n.modell.position.y -= Math.abs(w) * 0.009;
  tmpE.set(0, -s * 0.07, -s * 0.072); dreheImModell(becken, n.modell, q1.setFromEuler(tmpE));
  tmpE.set(0, s * 0.05, s * 0.115); dreheImModell(rumpf, n.modell, q1.setFromEuler(tmpE));
  g.updateMatrixWorld(true);
  for (let i = 0; i < 2; i++) beinZu(n, i, STAND_ZIEL[i], STAND_Q[i], gier);
  for (const bn of [becken, rumpf, ...beine]) n.standQ[bn.name].zuletzt.copy(bn.quaternion);
}
/** Umfang von Gesäß und Oberschenkeln je Höhe über dem Becken (Stufen von 3 cm): [halbe Breite, hinten, vorn], einmal je Körper aus dem Netz gelesen */
const umfaenge = new WeakMap<Koerper, Float32Array>(), UMFANG_AB = -0.36, UMFANG_N = 22;
function umfang(k: Koerper): Float32Array {
  let u = umfaenge.get(k); if (u) return u; u = new Float32Array(UMFANG_N * 3); umfaenge.set(k, u);
  const p = k.nah.getAttribute('position'), si = k.nah.getAttribute('skinIndex'), sw = k.nah.getAttribute('skinWeight'), v = new THREE.Vector3(), zaehlt = k.namen.map((n) => n === 'pelvis' || n === 'spine_01' || n.startsWith('thigh_')), by = k.info.becken[2];
  for (let i = 0; i < p.count; i++) {
    if (!zaehlt[si.getX(i)] || sw.getX(i) < 0.5) continue; v.fromBufferAttribute(p, i).applyMatrix4(k.leib.raum); const j = Math.floor((v.y - by - UMFANG_AB) / 0.03); if (j < 0 || j >= UMFANG_N) continue;
    u[j * 3] = Math.max(u[j * 3], Math.abs(v.x)); u[j * 3 + 1] = Math.max(u[j * 3 + 1], -v.z); u[j * 3 + 2] = Math.max(u[j * 3 + 2], v.z);
  }
  return u;
}
/** Beim Wechsel der Haltung führt der gerade Weg der Hände durch die Hüfte. Hier gleiten sie außen herum: Der Arm dreht in der Schulter, bis Handballen und Finger frei sind. */
function haendeWeg(n: Neu) {
  const u = umfang(n.k), b = n.b.pelvis; n.modell.updateMatrixWorld(true); const M = R4.copy(n.modell.matrixWorld).invert(); H.setFromMatrixPosition(b.matrixWorld).applyMatrix4(M);
  for (const s of ['l', 'r']) {
    const arm = n.b['upperarm_' + s], hand = n.b['hand_' + s], finger = n.b['middle_02_' + s] ?? n.b['middle_01_' + s]; if (!arm || !hand || !finger) continue;
    { const m = (n.standQ[arm.name] ??= { basis: new THREE.Quaternion(), zuletzt: new THREE.Quaternion(9, 9, 9, 9) }); if (arm.quaternion.equals(m.zuletzt)) { arm.quaternion.copy(m.basis); arm.updateMatrixWorld(true); } else m.basis.copy(arm.quaternion); }
    let tief = 0;
    for (const bn of [finger, hand]) {
      A.setFromMatrixPosition(bn.matrixWorld).applyMatrix4(M); const j = Math.round((A.y - H.y - UMFANG_AB) / 0.03 - 0.5); if (j < 0 || j >= UMFANG_N || !u[j * 3]) continue;
      const x = A.x - H.x, z = A.z, rx = u[j * 3] + 0.028, rz = (z < 0 ? u[j * 3 + 1] : u[j * 3 + 2]) + 0.024, d = Math.hypot(x / rx, z / rz); if (d >= 1 || d < 0.05) continue;
      const w = 1 / d; if ((w - 1) * Math.hypot(x, z) > tief) { tief = (w - 1) * Math.hypot(x, z); B.copy(A); T.set(H.x + x * w, A.y, z * w); }
    }
    if (tief > 0.001) { K.setFromMatrixPosition(arm.matrixWorld).applyMatrix4(M); dreheImModell(arm, n.modell, R1.setFromUnitVectors(U.subVectors(B, K).normalize(), V.subVectors(T, K).normalize())); }
    n.standQ[arm.name].zuletzt.copy(arm.quaternion);
  }
}
const R4 = new THREE.Matrix4();
/** Stellt ein Bein so ein, dass der Knöchel am Ziel steht und der Fuß die Weltdrehung q hat (Zwei-Gelenk-Lösung). */
function beinZu(n: Neu, s: number, ziel: THREE.Vector3, q: THREE.Quaternion, gier: number) {
  const th = n.b[s ? 'thigh_r' : 'thigh_l'], ca = n.b[s ? 'calf_r' : 'calf_l'], fb = n.b[s ? 'foot_r' : 'foot_l'];
  H.setFromMatrixPosition(th.matrixWorld); K.setFromMatrixPosition(ca.matrixWorld); A.setFromMatrixPosition(fb.matrixWorld);
  th.parent!.matrixWorld.decompose(V, QP, U); th.matrixWorld.decompose(V, QT, U); ca.matrixWorld.decompose(V, QC, U);
  U.subVectors(H, K); V.subVectors(A, K);
  const a = U.length(), b = V.length(), c0 = H.distanceTo(A), c = THREE.MathUtils.clamp(H.distanceTo(ziel), Math.abs(a - b) + 0.01, (a + b) * 0.9985);
  const w0 = Math.acos(THREE.MathUtils.clamp((a * a + b * b - c0 * c0) / (2 * a * b), -1, 1)), w1 = Math.acos(THREE.MathUtils.clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
  N.crossVectors(V, U); if (N.lengthSq() < 1e-6) N.set(-Math.cos(gier), 0, Math.sin(gier)); // gestrecktes Bein: Knie nach vorn
  R1.setFromAxisAngle(N.normalize(), w0 - w1); dreheWelt(ca, QT, R1);
  A1.copy(V).applyQuaternion(R1).add(K).sub(H).normalize(); R2.setFromUnitVectors(A1, V.subVectors(ziel, H).normalize()); dreheWelt(th, QP, R2);
  fb.quaternion.copy(QC.premultiply(R1).premultiply(R2).invert().multiply(q));
}

function fuesse(f: Figur, n: Neu, dt: number, modus: number) {
  const g = f.gruppe, mass = g.scale.y, fuss = (n.fuss ??= [neuerFuss(), neuerFuss()]);
  if (modus !== 1) { // in der Luft und im Sitzen gilt die Bewegung allein
    for (const u of fuss) { u.fest = false; u.w = 0; u.tritt = -1; u.neu = true; }
    n.ikY += (0 - n.ikY) * Math.min(1, dt * 14); n.modell.position.y = n.sitzAkt + n.ikY / mass;
    return;
  }
  g.updateMatrixWorld(true);
  const y0 = g.matrixWorld.elements[13], gier = g.rotation.y, kn = n.k.knoechel * mass, langsam = n.tempo < 0.6;
  const auf = kn + 0.022 * mass, ab = kn + 0.05 * mass;
  let tiefer = 0, hoeher = 1;
  // 1. Durchgang: Boden unter jedem Fuß, Aufsetzen und Abheben
  for (let s = 0; s < 2; s++) {
    const u = fuss[s], fb = n.b[s ? 'foot_r' : 'foot_l'], bb = n.b[s ? 'ball_r' : 'ball_l'];
    A.setFromMatrixPosition(fb.matrixWorld); B.setFromMatrixPosition(bb.matrixWorld);
    const hA = A.y - (y0 + n.ikY), hB = B.y - (y0 + n.ikY);
    u.hebt = Math.max(0, 0.012 * mass - hB); // die Bewegung drückt den Ballen manchmal unter den Boden
    // Boden: unter der Fußmitte; auf steilen Schrägen (Treppen sind als Rampe gebaut) etwas talwärts, dort liegt die Trittfläche
    let hoch = 0, steil = false; treffer.ny = 1; treffer.nx = treffer.nz = 0;
    const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
    if (f.boden!(mx, y0, mz, treffer)) {
      steil = treffer.ny < 0.9;
      if (steil) { const h = Math.hypot(treffer.nx, treffer.nz) || 1, nx = treffer.nx / h, nz = treffer.nz / h; if (!f.boden!(mx + nx * 0.12, y0, mz + nz * 0.12, treffer)) f.boden!(mx, y0, mz, treffer); }
      hoch = THREE.MathUtils.clamp(treffer.y - y0, -0.45, 0.38);
    }
    u.hoch = u.neu ? hoch : u.hoch + (hoch - u.hoch) * Math.min(1, dt * 16);
    // Neigung des Fußes: sanfte Schrägen mitnehmen, auf Treppen flach bleiben
    qa.identity(); if (!steil && treffer.ny < 0.9995) qa.setFromUnitVectors(Y, N.set(treffer.nx, treffer.ny, treffer.nz).normalize());
    if (u.neu) u.kipp.copy(qa); else u.kipp.slerp(qa, Math.min(1, dt * 10));
    const tragend = 1 - THREE.MathUtils.smoothstep(hA, kn + 0.03 * mass, kn + 0.14 * mass);
    tiefer = Math.min(tiefer, u.hoch * tragend); hoeher = Math.min(hoeher, u.hoch);
    // Aufsetzen und Abheben nach der Höhe des Knöchels in der Bewegung. Im Gehen zählt auch das Tempo: Manche Gangart hebt die Zehen kaum,
    // und ein flach nach vorn schwingender Fuß darf nicht kleben bleiben (sonst hinkt die Figur und schleift den Fuß nach)
    if (dt > 1e-4) { const w = u.bx === undefined || u.neu ? 0 : Math.hypot(B.x - u.bx, B.z - u.bz!) / dt; u.vb = u.vb === undefined || u.neu ? w : u.vb + (w - u.vb) * Math.min(1, dt * 40); u.bx = B.x; u.bz = B.z; }
    const schwingt = !langsam && (u.vb ?? 0) > n.tempo * (u.fest ? 0.6 : 0.45);
    if (!u.fest && !schwingt && (hA < auf || hB < 0.02 * mass)) { u.fest = true; if (u.w < 0.02) u.ort.set(B.x, 0, B.z); else u.ort.set(B.x + (u.ort.x - B.x) * u.w, 0, B.z + (u.ort.z - B.z) * u.w); u.gier = gier; u.tritt = -1; }
    else if (u.fest && (schwingt || (hA > ab && hB > 0.04 * mass))) { u.fest = false; u.tritt = -1; }
    u.w += ((u.fest ? 1 : 0) - u.w) * Math.min(1, dt * (u.fest ? 30 : 14));
    if (u.fest) {
      const d = Math.hypot(u.ort.x - B.x, u.ort.z - B.z), dg = Math.abs(wickel(u.gier - gier));
      if (u.tritt >= 0) { // Nachsetzschritt läuft
        u.tritt += dt / 0.2; const t = Math.min(1, u.tritt), e = t * t * (3 - 2 * t);
        u.ort.set(u.von.x + (B.x - u.von.x) * e, 0, u.von.z + (B.z - u.von.z) * e); u.gier = gier + wickel(u.gier - gier) * (1 - e);
        if (t >= 1) { u.tritt = -1; u.gier = gier; }
      } else if (d > 0.4 * mass) { u.ort.set(B.x, 0, B.z); u.gier = gier; } // versetzt
      else if (!langsam) { // im Gehen: höchstens ein kleines Stück neben der Bewegung
        const grenze = (0.11 + 0.2 * n.wechsel) * mass; if (d > grenze) { u.ort.x = B.x + (u.ort.x - B.x) * (grenze / d); u.ort.z = B.z + (u.ort.z - B.z) * (grenze / d); }
        if (dg > 0.5) u.gier = gier + Math.sign(wickel(u.gier - gier)) * 0.5;
      } else if ((d > 0.085 * mass || dg > 0.42) && fuss[1 - s].tritt < 0 && fuss[1 - s].fest) { u.tritt = 0; u.von.copy(u.ort); }
    }
    u.von.y = 0; u.ort.y = 0; ab2[s * 2] = (u.ort.x - B.x) * u.w; ab2[s * 2 + 1] = (u.ort.z - B.z) * u.w; // Versatz des Ballens gegenüber der Bewegung
    u.neu = false;
  }
  if (f.wurf) tiefer = Math.min(tiefer, -f.wurf.knie * mass * (f.wurf.masse ?? 0)); // in die Knie vor dem Wurf
  // Becken so weit senken, dass der tiefere tragende Fuß den Boden erreicht
  // liegen beide Tritte höher als der Körper steht (Stufen über der Rampe), kommt er ein Stück mit hinauf
  n.ikY += ((tiefer < -0.001 ? Math.max(tiefer, -0.4) : THREE.MathUtils.clamp(hoeher, 0, 0.1)) - n.ikY) * Math.min(1, dt * 9);
  const neuY = n.sitzAkt + n.ikY / mass, dy = (neuY - n.modell.position.y) * mass; n.modell.position.y = neuY;
  // 2. Durchgang: Beine einstellen
  for (let s = 0; s < 2; s++) {
    const u = fuss[s], th = n.b[s ? 'thigh_r' : 'thigh_l'], ca = n.b[s ? 'calf_r' : 'calf_l'], fb = n.b[s ? 'foot_r' : 'foot_l'];
    H.setFromMatrixPosition(th.matrixWorld); K.setFromMatrixPosition(ca.matrixWorld); A.setFromMatrixPosition(fb.matrixWorld);
    H.y += dy; K.y += dy; A.y += dy; // das Becken ist seit der Matrix um dy gewandert
    const hA = A.y - (y0 + n.ikY), tritt = u.tritt >= 0 ? Math.sin(Math.min(1, u.tritt) * Math.PI) * 0.05 * mass : 0;
    T.set(A.x + ab2[s * 2], y0 + u.hoch + hA + u.hebt + tritt, A.z + ab2[s * 2 + 1]);
    const dreh = u.w * THREE.MathUtils.clamp(wickel(u.gier - gier), -0.7, 0.7);
    if (T.distanceToSquared(A) < 1e-8 && Math.abs(dreh) < 1e-4 && u.kipp.w > 0.99999) continue;
    th.parent!.matrixWorld.decompose(V, QP, U); th.matrixWorld.decompose(V, QT, U); ca.matrixWorld.decompose(V, QC, U); fb.matrixWorld.decompose(V, QF, U);
    U.subVectors(H, K); V.subVectors(A, K);
    const a = U.length(), b = V.length(), c0 = H.distanceTo(A), c = THREE.MathUtils.clamp(H.distanceTo(T), Math.abs(a - b) + 0.01, (a + b) * 0.999);
    const w0 = Math.acos(THREE.MathUtils.clamp((a * a + b * b - c0 * c0) / (2 * a * b), -1, 1)), w1 = Math.acos(THREE.MathUtils.clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
    N.crossVectors(V, U);
    if (N.lengthSq() < 1e-8) N.set(Math.cos(gier), 0, -Math.sin(gier)).multiplyScalar(-1); // gestrecktes Bein: Knie nach vorn
    R1.setFromAxisAngle(N.normalize(), w0 - w1);
    dreheWelt(ca, QT, R1);
    A1.copy(V).applyQuaternion(R1).add(K).sub(H).normalize();
    R2.setFromUnitVectors(A1, V.subVectors(T, H).normalize());
    dreheWelt(th, QP, R2);
    // Fuß: Lage aus der Bewegung behalten, dazu Bodenneigung und die festgehaltene Richtung
    qb.copy(u.kipp).multiply(qa.setFromAxisAngle(Y, dreh)).multiply(QF);
    fb.quaternion.copy(qa.copy(R2).multiply(R1).multiply(QC).invert().multiply(qb));
  }
}
let naechster: Figur | null = null;
