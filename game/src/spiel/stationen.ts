// Verteilt die Aufgaben eines Pakets auf Stationsplätze und zeichnet Stationen,
// Figuren, Fundstücke, Tafeln, die Zeitkapsel und die Punkte für Lift und Minispiele.

import * as THREE from 'three';
import { insLager } from '../kern/bilderlager';
import { inSprache, type Aufgabe } from '../aufgaben/daten';
import { baueFigur, bewege, FRISUREN, HAAR, HAUT, HOSE, JACKE, PERSONEN, rede, type Figur } from '../welt/figur2';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bildflaeche, SCHRIFT } from '../welt/bauer';
import { belege } from '../welt/stoffe';
import { beiSprachwechsel, fachName, l, sprache } from '../i18n';
import { stand } from '../kern/stand';
import { Kapselinhalt } from './kapsel';
import { LEXIKON } from './lexikon';
import { bereich, bereichBei, CHARAKTERE, FUNDE, PLAETZE, PUNKTE, TAFELN, type Charakter, type Fundstueck, type P3 } from './orte';
import { mundOffen, satzJetzt } from '../ui/gespraech';

export interface Station {
  aufgabe: Aufgabe;
  platz: string;
  bereich: string;
  pos: THREE.Vector3;
  gruppe: THREE.Group;
  anzeige?: THREE.Mesh;
  figur?: Figur;
  /** Beschriftet den Schirm neu, wenn die Aufgabe gewechselt hat */
  beschrifte?: () => void;
  geloest?: boolean;
}

export function verteile(aufgaben: Aufgabe[]): { zuteilung: [Aufgabe, string][]; warnungen: string[] } {
  const frei = new Set(Object.keys(PLAETZE));
  const zuteilung: [Aufgabe, string][] = [];
  const warnungen: string[] = [];
  const ohneOrt: Aufgabe[] = [];
  for (const a of aufgaben) {
    const ort = a.ort.toLowerCase();
    if (ort && frei.has(ort)) { frei.delete(ort); zuteilung.push([a, ort]); continue; }
    if (ort && !Object.hasOwn(PLAETZE, ort)) warnungen.push(`Aufgabe ${a.id}: Ort "${a.ort}" gibt es nicht, Platz wird automatisch gewählt.`);
    else if (ort) warnungen.push(`Aufgabe ${a.id}: Ort "${a.ort}" ist schon belegt, Platz wird automatisch gewählt.`);
    ohneOrt.push(a);
  }
  for (const a of ohneOrt) {
    const p = frei.values().next().value;
    if (!p) { warnungen.push(`Aufgabe ${a.id}: kein freier Stationsplatz mehr.`); continue; }
    frei.delete(p);
    zuteilung.push([a, p]);
  }
  return { zuteilung, warnungen };
}

export function etikett(text: string, farbe = '#17324a'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 112;
  const g = c.getContext('2d')!;
  let gr = 50;
  do { g.font = `700 ${gr}px ${SCHRIFT}`; gr -= 2; } while (g.measureText(text).width > 440 && gr > 20);
  const b = g.measureText(text).width + 64;
  g.fillStyle = farbe;
  g.beginPath(); g.roundRect((512 - b) / 2, 12, b, 86, 22); g.fill();
  g.fillStyle = '#fdf8ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 57);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(1.9, 0.416, 1);
  return s;
}

/** Material, das draußen Sonne und drinnen das Raumlicht bekommt */
const ding = (farbe: number, stoff: 'glatt' | 'holz' | 'metall' = 'glatt') => belege(new THREE.MeshLambertMaterial({ color: farbe }), { art: 'beide', stoff });
/** Lernterminal: Bodenplatte, Säule und schräges Tablet in einem Netz */
const saeuleGeo = (() => { const t = [new THREE.CylinderGeometry(0.23, 0.25, 0.025, 32).translate(0, 0.013, 0), new THREE.CylinderGeometry(0.032, 0.04, 0.96, 18).translate(0, 0.5, 0.05), new THREE.BoxGeometry(0.09, 0.07, 0.1).translate(0, 0.985, 0.05), new THREE.BoxGeometry(0.62, 0.42, 0.028).rotateX(0.95).translate(0, 1.04, 0.02)]; return mergeGeometries(t.map((g) => g.toNonIndexed())); })();
const schirmGeo = new THREE.PlaneGeometry(0.57, 0.37).rotateY(Math.PI).rotateX(0.95).translate(0, 1.0525, 0.0116);
/** Der Schirm nennt Fach und Aufgabe, nach dem Lösen mit Haken. */
function schirmBild(fach: string, titel: string, farbe: string, geloest: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 332; const g = c.getContext('2d')!, v = g.createLinearGradient(0, 0, 512, 332);
  v.addColorStop(0, '#1b242d'); v.addColorStop(1, '#0d1319'); g.fillStyle = v; g.fillRect(0, 0, 512, 332);
  g.fillStyle = farbe; g.fillRect(36, 34, 6, 264); g.textAlign = 'left';
  // Bereichsfarben sind teils dunkel: aufgehellt bleibt die kleine Zeile lesbar
  g.font = `700 30px ${SCHRIFT}`; g.fillText(fach, 62, 60, 410); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillText(fach, 62, 60, 410);
  let gr = 60, zeilen: string[]; const breit = 412;
  do { gr -= 2; g.font = `700 ${gr}px ${SCHRIFT}`; zeilen = ['']; for (const w of titel.split(' ')) { const z = zeilen[zeilen.length - 1], n = z ? z + ' ' + w : w; if (z && g.measureText(n).width > breit) zeilen.push(w); else zeilen[zeilen.length - 1] = n; } } while (gr > 26 && (zeilen.length > 3 || zeilen.length * gr * 1.14 > 178 || zeilen.some((z) => g.measureText(z).width > breit)));
  g.fillStyle = geloest ? '#aab4ba' : '#f4f7f8'; zeilen.slice(0, 3).forEach((z, i) => g.fillText(z, 62, 84 + gr * 0.95 + i * gr * 1.14, breit));
  g.font = `600 28px ${SCHRIFT}`; g.fillStyle = geloest ? '#8fd0a4' : '#aeb9c0';
  if (geloest) { g.strokeStyle = '#8fd0a4'; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(65, 283); g.lineTo(74, 292); g.lineTo(92, 270); g.stroke(); }
  g.fillText(geloest ? l({ de: 'Gelöst', en: 'Solved' }) : l({ de: 'Aufgabe', en: 'Task' }), geloest ? 106 : 62, 292);
  const t = insLager(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}


export function baueStationen(szene: THREE.Scene, zuteilung: [Aufgabe, string][]): Station[] {
  const stahl = ding(0x4a545c, 'metall');
  return zuteilung.map(([aufgabe, platz], nr) => {
    const pos = new THREE.Vector3(...PLAETZE[platz]);
    const ber = platz.startsWith('aula') ? 'atrium' : (bereichBei(pos.x, pos.y, pos.z)?.id ?? 'vorplatz');
    const gruppe = new THREE.Group();
    gruppe.position.copy(pos);
    const station: Station = { aufgabe, platz, bereich: ber, pos, gruppe };
    if (aufgabe.figur) {
      const h = [...aufgabe.figur].reduce((s, z) => s * 31 + z.charCodeAt(0), nr) >>> 0;
      const f = station.figur = baueFigur({ haut: HAUT[h % 6], haar: HAAR[h % 5], frisur: FRISUREN[h % 6], jacke: JACKE[(h >>> 3) % JACKE.length], hose: HOSE[(h >>> 5) % HOSE.length] }, 0.5);
      f.gruppe.rotation.y = 0;
      gruppe.add(f.gruppe);
    } else {
      const saeule = new THREE.Mesh(saeuleGeo, stahl); saeule.castShadow = true;
      const male = () => { const a = inSprache(station.aufgabe, sprache()), fach = fachName(a.fach); return schirmBild(a.titel ? fach : '', a.titel || fach || 'Station', bereich(ber).farbe, !!station.geloest); }, m = new THREE.MeshBasicMaterial({ map: male() });
      beiSprachwechsel(station.beschrifte = () => { m.map?.dispose(); m.map = male(); });
      station.anzeige = new THREE.Mesh(schirmGeo, m); gruppe.add(saeule, station.anzeige); gruppe.rotation.y = blickAuf(pos);
    }
    szene.add(gruppe);
    // Ferne Stationen sind ausgeblendet und rechnen ihren Ort erst beim ersten Zeigen. Ohne diese Zeile gilt eine Figur bis dahin
    // als am Nullpunkt stehend, und dort ist der Haupteingang: Man lief in der Türmitte gegen nichts.
    gruppe.updateMatrixWorld(true);
    return station;
  });
}

/** Andere Fassung derselben Orte (Schulstufe gewechselt). Gibt false zurück, wenn die Orte nicht zusammenpassen: Dann muss neu geladen werden. */
export function tauscheAufgaben(stationen: Station[], zuteilung: [Aufgabe, string][]): boolean {
  const neu = new Map(zuteilung.map(([a, platz]) => [platz, a]));
  if (neu.size !== stationen.length || stationen.some((s) => !neu.has(s.platz) || !!neu.get(s.platz)!.figur !== !!s.figur)) return false;
  for (const s of stationen) { const a = neu.get(s.platz)!; if (a !== s.aufgabe) { s.aufgabe = a; s.beschrifte?.(); } }
  return true;
}

/** Terminals zeigen mit dem Schirm zur Raummitte, damit man beim Näherkommen darauf schaut. */
function blickAuf(p: THREE.Vector3): number {
  const b = bereichBei(p.x, p.y, p.z), [x0, z0, x1, z1] = b?.flaeche ?? [p.x, p.z - 2, p.x, p.z - 1], dx = (x0 + x1) / 2 - p.x, dz = (z0 + z1) / 2 - p.z;
  return Math.hypot(dx, dz) < 0.5 ? 0 : Math.atan2(-dx, -dz);
}

/** Erledigte Terminals zeigen einen Haken und einen ruhigeren Schirm. */
export function setzeStatus(s: Station, geloest: boolean) {
  const m = s.anzeige?.material as THREE.MeshBasicMaterial | undefined;
  m?.color.setScalar(geloest ? 0.62 : 1);
  if (!!s.geloest !== geloest) { s.geloest = geloest; s.beschrifte?.(); }
}

export function animiere(stationen: Station[], zeit: number, pos: THREE.Vector3, zeigt: (p: THREE.Vector3) => boolean) {
  for (const s of stationen) {
    const d = s.pos.distanceTo(pos);
    s.gruppe.visible = d < 85 && zeigt(s.pos);
    if (!s.gruppe.visible) continue;
    if (s.figur) {
      s.figur.gruppe.visible = true; // raeumeSicht blendet sie danach aus, wenn sie der Kamera im Weg steht
      bewege(s.figur, 0, 0, zeit + s.pos.x);
      wendeDich(s.figur, s.pos, pos, d, zeit, false);
    }
  }
}

const wendung = new WeakMap<Figur, { heim: number; ist: number; soll: number; dreht: boolean; v: number; zeit: number }>();
/**
 * Dreht sich zur Spieler:in, aber wie ein Mensch: erst wenn sie wirklich herkommt, mit einer Bewegung statt dauernd nachgeführt,
 * und wenn sie wieder geht, zurück in die alte Richtung. Früher folgte der ganze Körper schon ab sieben Metern jedem Schritt.
 */
function wendeDich(f: Figur, von: THREE.Vector3, zu: THREE.Vector3, d: number, zeit: number, spricht: boolean) {
  const r = f.gruppe.rotation, k = wendung.get(f) ?? { heim: r.y, ist: r.y, soll: r.y, dreht: false, v: 0, zeit }; wendung.set(f, k);
  if (Math.abs(r.y - k.ist) > 1e-6) { k.heim = k.soll = r.y; k.v = 0; k.dreht = false; } // wurde umgestellt
  if (zeit - k.zeit > 1.5) { r.y = k.ist = k.soll = k.heim; k.dreht = false; k.v = 0; } // war außer Sicht: steht wieder wie zuvor da
  const dt = Math.min(0.1, Math.max(0, zeit - k.zeit)), ab = (a: number) => Math.atan2(Math.sin(a - r.y), Math.cos(a - r.y)); k.zeit = zeit;
  f.zugewandt = spricht || d < (f.zugewandt ? 3.4 : 2.7);
  const wohin = f.zugewandt ? Math.atan2(zu.x - von.x, zu.z - von.z) + Math.PI : d > 5 ? k.heim : k.soll;
  if (!k.dreht && Math.abs(ab(wohin)) > (spricht ? 0.12 : f.zugewandt ? 0.6 : 0.02)) k.dreht = true;
  if (k.dreht) k.soll = wohin;
  const rest = k.dreht ? ab(k.soll) : 0, v = THREE.MathUtils.clamp(rest * 3.4, -2.4, 2.4);
  k.v += THREE.MathUtils.clamp(v - k.v, -7 * dt, 7 * dt); r.y += Math.abs(k.v * dt) > Math.abs(rest) ? rest : k.v * dt;
  if (k.dreht && Math.abs(rest) < 0.015) { k.dreht = false; k.v = 0; } k.ist = r.y;
}

// ---------- Charaktere der Geschichte ----------
export interface Bewohner { c: Charakter; f: Figur; pos: THREE.Vector3; gruss: number; daheim: { ort: P3; blick: number } }

export function* baueCharaktere(szene: THREE.Scene): Generator<void, Bewohner[]> {
  const alle: Bewohner[] = [];
  for (const c of CHARAKTERE) {
    const f = baueFigur({ ...c.aussehen, ...PERSONEN[c.id] }, 0.75);
    const pos = new THREE.Vector3(...c.ort);
    f.gruppe.position.copy(pos); f.gruppe.rotation.y = c.blick;
    szene.add(f.gruppe);
    alle.push({ c, f, pos, gruss: 0, daheim: { ort: [...c.ort] as P3, blick: c.blick } }); yield;
  }
  return alle;
}

/** Stellt eine Figur an einen anderen Ort (ohne ort: zurück an ihren Stammplatz). */
export function stelleFigur(b: Bewohner, ort: P3 = b.daheim.ort, blick = b.daheim.blick) {
  if (b.pos.x === ort[0] && b.pos.y === ort[1] && b.pos.z === ort[2]) return;
  b.c.ort = [...ort] as P3; b.c.blick = blick;
  b.pos.set(...ort); b.f.gruppe.position.copy(b.pos); b.f.gruppe.rotation.y = blick; b.gruss = 0;
}
/** Plätze der sieben rund um die Kapsel, wenn sie gemeinsam geöffnet wird: ein weiter Bogen mit Lücke hinter der Kapsel
 *  und hinter Frau Brandl, damit vom Glasdach her niemand verdeckt ist. */
export const DACHRUNDE: [number, number][] = [[-3.3, 15.0], [-2.9, 14.0], [-2.1, 13.3], [-1.15, 13.0], [1.0, 13.0], [2.75, 13.5], [3.25, 14.8]];

export function animiereCharaktere(liste: Bewohner[], zeit: number, pos: THREE.Vector3, ruft: (id: string) => boolean, imGespraech: string | null, zeigt: (p: THREE.Vector3) => boolean) {
  liste.forEach((b, i) => {
    const d = b.pos.distanceTo(pos), sichtbar = d < 75 && (d < 6 || zeigt(b.pos));
    b.f.gruppe.visible = sichtbar;
    const r = ruft(b.c.id) && !imGespraech;
    if (!sichtbar) return;
    rede(b.f, imGespraech === b.c.id); b.f.mundZu = !mundOffen(); if (imGespraech === b.c.id) b.f.rede = satzJetzt() ?? undefined;
    bewege(b.f, 0, 0, zeit + i * 1.7);
    wendeDich(b.f, b.pos, pos, d, zeit, imGespraech === b.c.id);
    // Winkt einmal kurz, wenn man in die Nähe kommt
    if (d > 12) b.gruss = 0; else if (r && d < 8 && !b.gruss) b.gruss = zeit;
    if (r && b.gruss && zeit - b.gruss < 2.2) { b.f.arme[1].rotation.set(0.25, 0, 2.35); b.f.ellbogen[1].rotation.set(0.2, 0, 0.55 + Math.sin(zeit * 7) * 0.38); }
  });
}

// ---------- Fundstücke von 1973 ----------
/** Kleine Dinge am Boden: ein Zettel mit einem Gegenstand darauf. Sie drehen sich nicht und leuchten nicht. */
export class Funde {
  /** weg = schon gefunden */
  readonly liste: { f: Fundstueck; pos: THREE.Vector3; g: THREE.Group; weg: boolean }[];
  constructor(szene: THREE.Scene, private da: () => string[]) {
    const papier = ding(0xe9dfc6), messing = ding(0x9a7a3c, 'metall'), dunkel = ding(0x4a3f36);
    this.liste = FUNDE.map((f, i) => {
      const g = new THREE.Group(), blatt = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.008, 0.14), papier);
      const sache = i % 3 === 0 ? new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), messing) : i % 3 === 1 ? new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), dunkel) : new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.06), dunkel);
      blatt.position.y = 0.006; sache.position.set(0.02, i % 3 === 1 ? 0.036 : 0.02, -0.01);
      blatt.castShadow = true;
      g.add(blatt, sache); g.position.set(f.ort[0], f.ort[1], f.ort[2]); g.rotation.y = i * 1.7;
      szene.add(g);
      return { f, pos: new THREE.Vector3(...f.ort), g, weg: false };
    });
    this.zeige();
  }
  /** Gefundene verschwinden aus der Welt. */
  zeige() { const da = this.da(); for (const x of this.liste) { x.weg = da.includes(x.f.id); x.g.visible = !x.weg; } }
  get offen() { const da = this.da(); return this.liste.filter((x) => !da.includes(x.f.id)); }
}

// ---------- Tafeln ----------
/** Wissenstafeln: schlanke Stelen aus Stahl, auf beiden Seiten bedruckt. Von jeder Seite erkennt man Zeichen und Titel. */
export function baueTafeln(szene: THREE.Scene): { id: string; pos: THREE.Vector3; g: THREE.Group }[] {
  const stahl = ding(0x3a4148, 'metall'), B = 0.6, H = 0.86;
  const bedrucke = (id: string) => bildflaeche(B, H, (c, w, h) => {
    const titel = l(LEXIKON.find((x) => x.id === id)!.titel);
    c.fillStyle = '#17324a'; c.fillRect(0, 0, w, h); c.fillStyle = '#e6bb8c'; c.fillRect(0, h * 0.965, w, h * 0.035);
    c.beginPath(); c.arc(w * 0.21, h * 0.17, w * 0.13, 0, 7); c.fill(); c.fillStyle = '#17324a'; c.textAlign = 'center'; c.font = `800 ${w * 0.2}px ${SCHRIFT}`; c.fillText('i', w * 0.21, h * 0.17 + w * 0.072);
    c.textAlign = 'left'; c.fillStyle = '#fdf8ee'; let gr = w * 0.15, zeilen: string[] = [];
    do { c.font = `700 ${gr}px ${SCHRIFT}`; zeilen = ['']; for (const wort of titel.split(' ')) { const z = zeilen[zeilen.length - 1], n = z ? z + ' ' + wort : wort; if (z && c.measureText(n).width > w * 0.84) zeilen.push(wort); else zeilen[zeilen.length - 1] = n; } gr *= 0.95; } while (zeilen.length > 4 || zeilen.some((z) => c.measureText(z).width > w * 0.84));
    zeilen.forEach((z, i) => c.fillText(z, w * 0.08, h * 0.42 + i * gr * 1.25));
  }, 420);
  const druck: [string, THREE.Mesh][] = [];
  beiSprachwechsel(() => { for (const [id, m] of druck) { const neu = bedrucke(id), mat = m.material as THREE.MeshLambertMaterial; mat.map?.dispose(); mat.map = (neu.material as THREE.MeshLambertMaterial).map; neu.geometry.dispose(); } });
  return TAFELN.map(([id, [x, y, z], blick]) => {
    const g = new THREE.Group();
    const teile = [new THREE.BoxGeometry(0.5, 0.012, 0.3).translate(0, 0.006, 0), new THREE.BoxGeometry(B + 0.02, H + 0.02, 0.03).translate(0, 1.08, 0)];
    for (const q of [-1, 1]) teile.push(new THREE.BoxGeometry(0.03, 1.52, 0.045).translate(q * (B / 2 + 0.022), 0.76, 0));
    const korpus = new THREE.Mesh(mergeGeometries(teile), stahl); korpus.castShadow = true; g.add(korpus);
    const vorne = bedrucke(id), hinten = new THREE.Mesh(vorne.geometry, vorne.material); druck.push([id, vorne]);
    vorne.position.set(0, 1.08, -0.017); vorne.rotation.y = Math.PI; hinten.position.set(0, 1.08, 0.017); g.add(vorne, hinten);
    g.position.set(x, y, z); g.rotation.y = blick;
    szene.add(g);
    return { id, pos: new THREE.Vector3(x, y, z), g };
  });
}

// ---------- Lift, Minispiele, Kapsel ----------
export interface Punkt { id: string; pos: THREE.Vector3 }

export function bauePunkte(): Punkt[] {
  const liste: Punkt[] = PUNKTE.lift.map((p) => ({ id: 'lift', pos: new THREE.Vector3(...p) }));
  for (const id of ['klavier', 'freiwurf', 'lauf', 'takt'] as const) liste.push({ id, pos: new THREE.Vector3(...(PUNKTE[id] as P3)) });
  liste.push({ id: 'kapsel', pos: new THREE.Vector3(...PUNKTE.kapsel) });
  return liste;
}

/** Altes Kupferblech: braun angelaufen, an den Nähten und in Laufspuren grün. Farbe und Rauheit in zwei Bildern. */
function kupferblech(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const mach = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; return c.getContext('2d')!; };
  let n = 7; const r = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const g = mach(), h = mach();
  g.fillStyle = '#8a5b40'; g.fillRect(0, 0, 1024, 512); h.fillStyle = '#8c8c8c'; h.fillRect(0, 0, 1024, 512);
  const fleck = (c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, farbe: string, k: number) => {
    for (const q of [x - 1024, x, x + 1024]) { c.save(); c.translate(q, y); c.scale(rx, ry); const v = c.createRadialGradient(0, 0, 0, 0, 0, 1); v.addColorStop(0, `rgba(${farbe},${k})`); v.addColorStop(1, `rgba(${farbe},0)`); c.fillStyle = v; c.fillRect(-1, -1, 2, 2); c.restore(); }
  };
  for (let i = 0; i < 170; i++) { const x = r() * 1024, y = r() * 512, a = 20 + r() * 90, dunkel = r() < 0.6; fleck(g, x, y, a, a * (0.5 + r()), dunkel ? '52,34,27' : '150,98,68', 0.14 + r() * 0.26); fleck(h, x, y, a, a, dunkel ? '190,190,190' : '80,80,80', 0.25); }
  // Grünspan sitzt an den Kanten und rinnt von dort hinunter
  for (let i = 0; i < 150; i++) { const x = r() * 1024, oben = r() < 0.55, y = oben ? r() * 30 : 512 - r() * 40, a = 14 + r() * 46; fleck(g, x, y, a, a * 0.55, '108,140,126', 0.24 + r() * 0.36); fleck(h, x, y, a, a * 0.55, '225,225,225', 0.5); if (oben && r() < 0.5) { const l = 60 + r() * 190; fleck(g, x, y + l * 0.45, 3 + r() * 6, l, '112,142,126', 0.16 + r() * 0.16); } }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '40,24,18' : '206,156,116'},${0.1 + r() * 0.14})`; g.lineWidth = 0.7 + r(); const x = r() * 1024, y = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 60); g.stroke(); }
  const tex = (c: CanvasRenderingContext2D, farbe: boolean) => { const t = new THREE.CanvasTexture(c.canvas); if (farbe) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  return { map: tex(g, true), roughnessMap: tex(h, false) };
}
/** Messingplättchen mit eingeschlagener Schrift */
function messingschild(text: string, b: number, h: number, gr: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = b; c.height = h; const g = c.getContext('2d')!, v = g.createLinearGradient(0, 0, b, h);
  v.addColorStop(0, '#b5975a'); v.addColorStop(0.5, '#a08148'); v.addColorStop(1, '#8a6c3a'); g.fillStyle = v; g.fillRect(0, 0, b, h);
  g.strokeStyle = 'rgba(60,42,18,.55)'; g.lineWidth = h * 0.03; g.strokeRect(h * 0.07, h * 0.07, b - h * 0.14, h * 0.86);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${gr}px ${SCHRIFT}`; const o = Math.max(1.5, gr * 0.025);
  g.fillStyle = 'rgba(255,236,190,.7)'; g.fillText(text, b / 2 + o, h * 0.53 + o); g.fillStyle = '#3a2812'; g.fillText(text, b / 2, h * 0.53);
  const t = insLager(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Die Zeitkapsel: ein genieteter Behälter aus altem Kupfer mit Klappdeckel. In die sieben Fassungen im Band kommen die Siegel. */
export class Kapsel {
  readonly gruppe = new THREE.Group();
  private deckel = new THREE.Group();
  private siegelSteine = new THREE.Group();
  private schein: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Was gerade über der Öffnung gezeigt wird */
  readonly inhalt = new Kapselinhalt();
  /** 0 = zu, 1 = offen */
  offen = 0;
  ziel = 0;
  constructor(szene: THREE.Scene) {
    const kupfer = new THREE.MeshStandardMaterial({ ...kupferblech(), color: 0xb8aca2, metalness: 0.32, roughness: 0.95, side: THREE.DoubleSide });
    const messing = new THREE.MeshStandardMaterial({ color: 0x957640, metalness: 0.4, roughness: 0.5 }), dunkel = new THREE.MeshStandardMaterial({ color: 0x2e2723, metalness: 0.35, roughness: 0.62 });
    const R = 0.34, Y = 1.46, BAND = Y - 0.135;
    const profil = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 48);
    const netz = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0) => { const n = new THREE.Mesh(geo, m); n.position.y = y; n.castShadow = true; this.gruppe.add(n); return n; };
    // Rumpf mit Fußring und Flansch, auf dem der Deckel sitzt
    netz(profil([[0.001, 0.845], [0.29, 0.845], [0.315, 0.86], [0.315, 0.9], [0.3, 0.915], [R - 0.012, 0.955], [R, 1.0], [R, Y - 0.028], [R + 0.03, Y - 0.024], [R + 0.03, Y], [R - 0.03, Y], [R - 0.03, 1.12]]), kupfer);
    netz(new THREE.CylinderGeometry(R + 0.006, R + 0.006, 0.128, 48, 1, true), dunkel, BAND);
    for (const y of [-0.07, 0.07]) netz(new THREE.TorusGeometry(R + 0.005, 0.006, 6, 48).rotateX(Math.PI / 2), messing, BAND + y);
    netz(new THREE.CircleGeometry(R - 0.03, 28).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x2c211b }), 1.2);
    // Nieten: am Fuß, am Flansch und am Deckelrand
    const niete = new THREE.SphereGeometry(0.0095, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), oben = new THREE.Vector3(0, 1, 0), eins = new THREE.Vector3(1, 1, 1);
    const nieten = (n: number, r: number, y: number, aussen: boolean) => {
      const m = new THREE.InstancedMesh(niete, messing, n);
      for (let i = 0; i < n; i++) { const w = ((i + 0.5) / n) * Math.PI * 2, v = new THREE.Vector3(Math.sin(w), 0, Math.cos(w)); m.setMatrixAt(i, m4.compose(new THREE.Vector3(v.x * r, y, v.z * r), aussen ? q.setFromUnitVectors(oben, v) : q.identity(), eins)); }
      return m;
    };
    this.gruppe.add(nieten(26, R - 0.001, 1.015, true));
    // Inhalt: Papierrolle, ein Heft, ein Kuvert
    const papier = new THREE.MeshLambertMaterial({ color: 0xcfc4a6 });
    const rolle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 14), papier); rolle.position.set(-0.08, 1.21, 0.02); rolle.rotation.set(0.2, 0, 0.32);
    const heft = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.02), new THREE.MeshLambertMaterial({ color: 0x3f6286 })); heft.position.set(0.1, 1.23, -0.05); heft.rotation.set(-0.25, 0.5, -0.2);
    const kuvert = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.012), papier); kuvert.position.set(0.04, 1.32, 0.14); kuvert.rotation.set(0.5, -0.3, 0.1);
    // Ein zurückhaltender Schein aus dem Inneren, sonst kein Effekt
    this.schein = new THREE.Mesh(new THREE.CircleGeometry(R - 0.03, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false }));
    this.schein.position.y = 1.215;
    // Deckel: flache Haube mit Rand, dreht sich um ein Scharnier an der Nordseite, weg von der Kamera
    const haube = new THREE.Mesh(profil([[R + 0.03, 0.002], [R + 0.03, 0.028], [R - 0.004, 0.032], [R - 0.014, 0.075], [0.285, 0.135], [0.215, 0.18], [0.12, 0.208], [0.001, 0.216]]), kupfer);
    haube.castShadow = true; haube.position.set(0, 0, R);
    const rand = nieten(26, R + 0.013, 0.029, false); rand.position.z = R;
    const sockel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.014, 20), messing); sockel.position.set(0, 0.2235, R);
    const griff = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0095, 8, 20, Math.PI), messing); griff.position.set(0, 0.226, R); griff.castShadow = true;
    this.deckel.add(haube, rand, sockel, griff); this.deckel.position.set(0, Y, -R);
    const scharnier = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.17, 12).rotateZ(Math.PI / 2), messing); scharnier.position.set(0, Y + 0.004, -R - 0.034);
    // Schild vorne am Rumpf, so gebogen wie das Blech
    const bogen = (r: number, h: number, w: number) => new THREE.CylinderGeometry(r, r, h, 12, 1, true, -w / 2, w);
    netz(bogen(R + 0.004, 0.09, 0.62), new THREE.MeshStandardMaterial({ map: messingschild('1A · 1973', 384, 160, 74), metalness: 0.35, roughness: 0.55 }), 1.125);
    this.gruppe.add(rolle, heft, kuvert, this.schein, this.deckel, scharnier, this.inhalt.gruppe, this.siegelSteine);
    'SCHMELZ'.split('').forEach((b, i) => {
      // Stelle 1 sitzt vorn links, die Reihe läuft im Uhrzeigersinn über die Südseite
      const w = Math.PI * (-0.72 + (i / 6) * 1.44), an = (o: THREE.Object3D, r: number) => { o.position.set(Math.sin(w) * r, BAND, Math.cos(w) * r); o.rotation.set(0, w, 0); o.rotateZ(Math.PI / 4); return o; };
      this.gruppe.add(an(new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.076, 0.012), messing), R + 0.004), an(new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.062), new THREE.MeshLambertMaterial({ color: 0x0f0c0a })), R + 0.0106));
      const schrift = messingschild(b, 128, 128, 84); schrift.center.set(0.5, 0.5); schrift.rotation = -Math.PI / 4; schrift.repeat.setScalar(0.72);
      this.siegelSteine.add(an(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.016), new THREE.MeshStandardMaterial({ map: schrift, metalness: 0.35, roughness: 0.45 })), R + 0.01));
    });
    this.siegelSteine.visible = false;
    this.gruppe.position.set(...PUNKTE.kapsel); this.gruppe.name = 'kapsel';
    szene.add(this.gruppe);
  }
  /** Die Siegel sitzen erst in den Fassungen, wenn das Schloss gelöst ist: Vorher würden sie die Reihenfolge verraten. */
  siegel(da: boolean) { this.siegelSteine.visible = da; }
  setze(offen: boolean, sofort = false) { this.ziel = offen ? 1 : 0; if (sofort) { this.offen = this.ziel; this.update(0); } }
  update(dt: number) {
    this.inhalt.update(dt, stand.einst.ruhig);
    if (dt && this.offen === this.ziel) return;
    this.offen = THREE.MathUtils.clamp(this.offen + Math.sign(this.ziel - this.offen) * dt / 2.6, 0, 1);
    const k = this.offen * this.offen * (3 - 2 * this.offen);
    this.deckel.rotation.x = -k * 1.9;
    this.schein.material.opacity = k * 0.22;
  }
}
