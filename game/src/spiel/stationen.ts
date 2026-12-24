// Verteilt die Aufgaben eines Pakets auf Stationsplätze und zeichnet Stationen,
// Figuren, Fundstücke, Tafeln, die Zeitkapsel und die Punkte für Lift und Minispiele.

import * as THREE from 'three';
import type { Aufgabe } from '../aufgaben/daten';
import { baueFigur, bewege, FRISUREN, HAAR, HAUT, HOSE, JACKE, PERSONEN, rede, type Figur } from '../welt/figur2';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bildflaeche, SCHRIFT } from '../welt/bauer';
import { belege } from '../welt/stoffe';
import { bereich, bereichBei, CHARAKTERE, FUNDE, PLAETZE, PUNKTE, TAFELN, type Charakter, type Fundstueck, type P3 } from './orte';

export interface Station {
  aufgabe: Aufgabe;
  platz: string;
  bereich: string;
  pos: THREE.Vector3;
  gruppe: THREE.Group;
  anzeige?: THREE.Mesh;
  figur?: Figur;
}

export function verteile(aufgaben: Aufgabe[]): { zuteilung: [Aufgabe, string][]; warnungen: string[] } {
  const frei = new Set(Object.keys(PLAETZE));
  const zuteilung: [Aufgabe, string][] = [];
  const warnungen: string[] = [];
  const ohneOrt: Aufgabe[] = [];
  for (const a of aufgaben) {
    const ort = a.ort.toLowerCase();
    if (ort && frei.has(ort)) { frei.delete(ort); zuteilung.push([a, ort]); continue; }
    if (ort && !(ort in PLAETZE)) warnungen.push(`Aufgabe ${a.id}: Ort "${a.ort}" gibt es nicht, Platz wird automatisch gewählt.`);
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

/** Reihenfolge der Bereiche für eigenes Material: Beim Deckblatt am Vorplatz beginnt die Geschichte, dann kommen die sieben Räume, dann das Atrium. */
const QUEST_BEREICHE: [string, string][] = [['vorplatz', 'vorplatz'], ['bibliothek', 'bibliothek'], ['klasse', 'klasse'], ['labor', 'labor'], ['musik', 'musik'], ['galerie', 'galerie'], ['turnsaal', 'turnsaal'], ['garten', 'garten'], ['atrium', 'aula']];

/** Verteilt eigenes Material gleichmäßig auf die Bereiche der Geschichte. Aufgaben, die aufeinander folgen, landen im selben Raum.
 *  Plätze, die die Lehrperson selbst gewählt hat, bleiben. */
export function verteileQuest(aufgaben: Aufgabe[]): { zuteilung: [Aufgabe, string][]; warnungen: string[] } {
  const frei = new Set(Object.keys(PLAETZE)), fest = new Map<Aufgabe, string>();
  for (const a of aufgaben) { const ort = a.ort.toLowerCase(); if (frei.delete(ort)) fest.set(a, ort); }
  const rest = aufgaben.filter((a) => !fest.has(a));
  const plaetze = QUEST_BEREICHE.map(([, p]) => Object.keys(PLAETZE).filter((x) => x.startsWith(`${p}-`)));
  const belegt = plaetze.map((p) => p.filter((x) => !frei.has(x)).length), dazu = plaetze.map(() => 0);
  // Reihum immer dorthin, wo am wenigsten steht
  for (let n = rest.length; n > 0; n--) {
    const offen = plaetze.map((p, i) => ({ i, n: belegt[i] + dazu[i], voll: belegt[i] + dazu[i] >= p.length })).filter((x) => !x.voll);
    if (!offen.length) break;
    dazu[offen.reduce((a, b) => (b.n < a.n ? b : a)).i]++;
  }
  const ziele = [...plaetze.flatMap((p, i) => p.filter((x) => frei.has(x)).slice(0, dazu[i])), ...[...frei].filter((x) => !plaetze.some((p) => p.includes(x)))];
  rest.forEach((a, i) => { if (ziele[i]) fest.set(a, ziele[i]); });
  return { zuteilung: aufgaben.flatMap((a) => (fest.has(a) ? [[a, fest.get(a)!] as [Aufgabe, string]] : [])), warnungen: aufgaben.length > fest.size ? ['Mehr Aufgaben als Stationsplätze'] : [] };
}
/** Wie viele Aufgaben in welchem Bereich stehen (für die Übersicht in der Werkstatt). */
export const bereichDesPlatzes = (platz: string) => (platz.startsWith('aula') ? 'atrium' : platz.split('-')[0]);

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
function schirm(fach: string, farbe: string): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const c = document.createElement('canvas'); c.width = 512; c.height = 332; const g = c.getContext('2d')!, v = g.createLinearGradient(0, 0, 512, 332);
  v.addColorStop(0, '#1b242d'); v.addColorStop(1, '#0d1319'); g.fillStyle = v; g.fillRect(0, 0, 512, 332);
  g.fillStyle = farbe; g.fillRect(44, 60, 6, 212); g.fillStyle = '#eef2f4'; g.textAlign = 'left'; let gr = 58; do { g.font = `600 ${gr}px ${SCHRIFT}`; gr -= 3; } while (g.measureText(fach).width > 390 && gr > 18); g.fillText(fach, 76, 104);
  g.fillStyle = 'rgba(238,242,244,.22)'; for (let i = 0; i < 4; i++) g.fillRect(76, 146 + i * 34, [350, 310, 372, 190][i], 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(schirmGeo, new THREE.MeshBasicMaterial({ map: t }));
}


export function baueStationen(szene: THREE.Scene, zuteilung: [Aufgabe, string][]): Station[] {
  const stahl = ding(0x4a545c, 'metall');
  return zuteilung.map(([aufgabe, platz], nr) => {
    const pos = new THREE.Vector3(...PLAETZE[platz]);
    const ber = platz.startsWith('aula') ? 'atrium' : (bereichBei(pos.x, pos.y, pos.z)?.id ?? 'vorplatz');
    const gruppe = new THREE.Group();
    gruppe.position.copy(pos);
    let f: Figur | undefined, anzeige: THREE.Mesh | undefined;
    if (aufgabe.figur) {
      const h = [...aufgabe.figur].reduce((s, z) => s * 31 + z.charCodeAt(0), nr) >>> 0;
      f = baueFigur({ haut: HAUT[h % 6], haar: HAAR[h % 5], frisur: FRISUREN[h % 6], jacke: JACKE[(h >> 3) % JACKE.length], hose: HOSE[(h >> 5) % HOSE.length] }, 0.5);
      f.gruppe.rotation.y = 0;
      gruppe.add(f.gruppe);
    } else {
      const saeule = new THREE.Mesh(saeuleGeo, stahl); saeule.castShadow = true;
      anzeige = schirm(aufgabe.fach || aufgabe.titel || 'Station', bereich(ber).farbe) as THREE.Mesh; gruppe.add(saeule, anzeige); gruppe.rotation.y = blickAuf(pos);
    }
    szene.add(gruppe);
    return { aufgabe, platz, bereich: ber, pos, gruppe, anzeige, figur: f };
  });
}

/** Terminals zeigen mit dem Schirm zur Raummitte, damit man beim Näherkommen darauf schaut. */
function blickAuf(p: THREE.Vector3): number {
  const b = bereichBei(p.x, p.y, p.z), [x0, z0, x1, z1] = b?.flaeche ?? [p.x, p.z - 2, p.x, p.z - 1], dx = (x0 + x1) / 2 - p.x, dz = (z0 + z1) / 2 - p.z;
  return Math.hypot(dx, dz) < 0.5 ? 0 : Math.atan2(-dx, -dz);
}

/** Erledigte Terminals dimmen ihren Schirm. */
export function setzeStatus(s: Station, geloest: boolean) {
  const m = s.anzeige?.material as THREE.MeshBasicMaterial | undefined;
  m?.color.setScalar(geloest ? 0.32 : 1);
}

export function animiere(stationen: Station[], zeit: number, pos: THREE.Vector3, zeigt: (p: THREE.Vector3) => boolean) {
  for (const s of stationen) {
    const d = s.pos.distanceTo(pos);
    s.gruppe.visible = d < 85 && zeigt(s.pos);
    if (!s.gruppe.visible) continue;
    if (s.figur) {
      bewege(s.figur, 0, 0, zeit + s.pos.x);
      if (d < 7) dreheZu(s.figur, s.pos, pos, 0.06);
    }
  }
}

function dreheZu(f: Figur, von: THREE.Vector3, zu: THREE.Vector3, k: number) {
  const d = Math.atan2(zu.x - von.x, zu.z - von.z) + Math.PI - f.gruppe.rotation.y;
  f.gruppe.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k;
}

// ---------- Charaktere der Geschichte ----------
export interface Bewohner { c: Charakter; f: Figur; pos: THREE.Vector3; gruss: number; daheim: { ort: P3; blick: number } }

export function baueCharaktere(szene: THREE.Scene): Bewohner[] {
  return CHARAKTERE.map((c) => {
    const f = baueFigur({ ...c.aussehen, ...PERSONEN[c.id] }, 0.75);
    const pos = new THREE.Vector3(...c.ort);
    f.gruppe.position.copy(pos); f.gruppe.rotation.y = c.blick;
    szene.add(f.gruppe);
    return { c, f, pos, gruss: 0, daheim: { ort: [...c.ort] as P3, blick: c.blick } };
  });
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
    rede(b.f, imGespraech === b.c.id);
    bewege(b.f, 0, 0, zeit + i * 1.7);
    if (d < 6) dreheZu(b.f, b.pos, pos, 0.08);
    // Winkt einmal kurz, wenn man in die Nähe kommt
    if (d > 12) b.gruss = 0; else if (r && d < 8 && !b.gruss) b.gruss = zeit;
    if (r && b.gruss && zeit - b.gruss < 2.2) { b.f.arme[1].rotation.set(0.25, 0, 2.35); b.f.ellbogen[1].rotation.set(0.2, 0, 0.55 + Math.sin(zeit * 7) * 0.38); }
  });
}

// ---------- Fundstücke von 1973 ----------
/** Kleine Dinge am Boden: ein Zettel mit einem Gegenstand darauf. Sie drehen sich nicht und leuchten nicht. */
export class Funde {
  readonly liste: { f: Fundstueck; pos: THREE.Vector3; g: THREE.Group }[];
  constructor(szene: THREE.Scene, private da: () => string[]) {
    const papier = ding(0xe9dfc6), messing = ding(0x9a7a3c, 'metall'), dunkel = ding(0x4a3f36);
    this.liste = FUNDE.map((f, i) => {
      const g = new THREE.Group(), blatt = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.008, 0.14), papier);
      const sache = i % 3 === 0 ? new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), messing) : i % 3 === 1 ? new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), dunkel) : new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.06), dunkel);
      blatt.position.y = 0.006; sache.position.set(0.02, i % 3 === 1 ? 0.036 : 0.02, -0.01);
      blatt.castShadow = true;
      g.add(blatt, sache); g.position.set(f.ort[0], f.ort[1], f.ort[2]); g.rotation.y = i * 1.7;
      szene.add(g);
      return { f, pos: new THREE.Vector3(...f.ort), g };
    });
    this.zeige();
  }
  /** Gefundene verschwinden aus der Welt. */
  zeige() { const da = this.da(); for (const x of this.liste) x.g.visible = !da.includes(x.f.id); }
  get offen() { const da = this.da(); return this.liste.filter((x) => !da.includes(x.f.id)); }
}

// ---------- Tafeln ----------
export function baueTafeln(szene: THREE.Scene): { id: string; pos: THREE.Vector3 }[] {
  const holz = ding(0x8f6842, 'holz');
  return TAFELN.map(([id, [x, y, z], blick]) => {
    const g = new THREE.Group();
    const pfosten = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.09).translate(0, 0.5, 0.05), holz);
    const platte = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.05), holz);
    const bild = bildflaeche(0.84, 0.54, (c, w, h) => {
      c.fillStyle = '#17324a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e6bb8c'; c.translate(w / 2, h * 0.36); c.rotate(Math.PI / 4); c.fillRect(-26, -26, 52, 52); c.rotate(-Math.PI / 4);
      c.fillStyle = '#17324a'; c.textAlign = 'center'; c.font = `800 46px ${SCHRIFT}`; c.fillText('i', 0, 16);
      c.fillStyle = 'rgba(253,248,238,.85)'; for (let i = 0; i < 3; i++) c.fillRect(-w * 0.32, h * 0.28 + i * 15, w * (0.64 - (i === 2 ? 0.25 : 0)), 6);
    });
    platte.position.set(0, 1.16, 0); platte.rotation.x = 0.35; bild.position.set(0, 1.172, -0.034); bild.rotation.set(-0.35, Math.PI, 0);
    pfosten.castShadow = platte.castShadow = true;
    g.add(pfosten, platte, bild);
    g.position.set(x, y, z); g.rotation.y = blick;
    szene.add(g);
    return { id, pos: new THREE.Vector3(x, y, z) };
  });
}

// ---------- Lift, Minispiele, Kapsel ----------
export interface Punkt { id: string; pos: THREE.Vector3 }

export function bauePunkte(): Punkt[] {
  const liste: Punkt[] = PUNKTE.lift.map((p) => ({ id: 'lift', pos: new THREE.Vector3(...p) }));
  for (const id of ['klavier', 'freiwurf', 'lauf'] as const) liste.push({ id, pos: new THREE.Vector3(...(PUNKTE[id] as P3)) });
  liste.push({ id: 'kapsel', pos: new THREE.Vector3(...PUNKTE.kapsel) });
  return liste;
}

/** Die Zeitkapsel: ein Behälter aus Kupfer mit Klappdeckel und sieben Fassungen. Sie öffnet sich als Gegenstand. */
export class Kapsel {
  readonly gruppe = new THREE.Group();
  private deckel = new THREE.Group();
  private fassungen: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private schein: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private hof: THREE.Sprite;
  /** 0 = zu, 1 = offen */
  offen = 0;
  ziel = 0;
  constructor(szene: THREE.Scene) {
    const kupfer = new THREE.MeshPhongMaterial({ color: 0xb9794a, shininess: 70, specular: 0xffd9b0, side: THREE.DoubleSide });
    const dunkel = new THREE.MeshPhongMaterial({ color: 0x1f3346, shininess: 40 });
    const R = 0.34, Y = 1.46;
    const profil = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 36);
    const rumpf = new THREE.Mesh(profil([[0.001, 0.84], [0.16, 0.855], [0.27, 0.91], [0.325, 1.0], [R, 1.1], [R, Y], [R - 0.022, Y], [R - 0.022, 1.12]]), kupfer);
    rumpf.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.13, 36, 1, true), dunkel); band.position.y = Y - 0.115;
    const boden = new THREE.Mesh(new THREE.CircleGeometry(R - 0.03, 28).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x3a2a20 })); boden.position.y = 1.2;
    // Inhalt: Papierrolle, ein Heft, ein Kuvert
    const papier = new THREE.MeshPhongMaterial({ color: 0xe9dfc6, shininess: 4 });
    const rolle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 14), papier); rolle.position.set(-0.08, 1.38, 0.02); rolle.rotation.set(0.2, 0, 0.32);
    const heft = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.02), new THREE.MeshPhongMaterial({ color: 0x4f7cab, shininess: 6 })); heft.position.set(0.1, 1.34, -0.05); heft.rotation.set(-0.25, 0.5, -0.2);
    const kuvert = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.012), papier); kuvert.position.set(0.04, 1.36, 0.14); kuvert.rotation.set(0.5, -0.3, 0.1);
    // Ein zurückhaltender Schein aus dem Inneren, sonst kein Effekt
    this.schein = new THREE.Mesh(new THREE.CircleGeometry(R - 0.03, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
    this.schein.position.y = 1.215;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d')!, v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    v.addColorStop(0, 'rgba(255,226,170,.9)'); v.addColorStop(0.4, 'rgba(255,214,150,.28)'); v.addColorStop(1, 'rgba(255,214,150,0)');
    g.fillStyle = v; g.fillRect(0, 0, 128, 128);
    this.hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    this.hof.scale.set(1.5, 1.5, 1); this.hof.position.y = 1.55;
    // Deckel: dreht sich um ein Scharnier an der Nordseite, weg von der Kamera
    const haube = new THREE.Mesh(profil([[R + 0.004, 0], [R + 0.004, 0.1], [0.315, 0.2], [0.24, 0.3], [0.12, 0.365], [0.001, 0.385]]), kupfer);
    haube.castShadow = true; haube.position.set(0, 0, R);
    const knauf = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), dunkel); knauf.position.set(0, 0.4, R);
    this.deckel.add(haube, knauf); this.deckel.position.set(0, Y, -R);
    const scharnier = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10).rotateZ(Math.PI / 2), dunkel); scharnier.position.set(0, Y, -R - 0.012);
    this.gruppe.add(rumpf, band, boden, rolle, heft, kuvert, this.schein, this.hof, this.deckel, scharnier);
    for (let i = 0; i < 7; i++) {
      // Stelle 1 steht vorn links, die Reihe läuft im Uhrzeigersinn über die Südseite
      const w = Math.PI * (0.72 - (i / 6) * 1.44), f = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), new THREE.MeshBasicMaterial({ color: 0x33475a, toneMapped: false }));
      f.position.set(Math.sin(w) * (R + 0.02), Y - 0.115, Math.cos(w) * (R + 0.02)); f.scale.set(1, 1, 0.5); f.rotation.y = w;
      this.fassungen.push(f); this.gruppe.add(f);
    }
    this.gruppe.position.set(...PUNKTE.kapsel); this.gruppe.name = 'kapsel';
    szene.add(this.gruppe);
  }
  /** Welche Stellen (0 bis 6) ein Siegel tragen. */
  siegel(besetzt: boolean[]) { this.fassungen.forEach((f, i) => f.material.color.setHex(besetzt[i] ? 0xffa62b : 0x33475a)); }
  setze(offen: boolean, sofort = false) { this.ziel = offen ? 1 : 0; if (sofort) { this.offen = this.ziel; this.update(0); } }
  update(dt: number) {
    if (dt && this.offen === this.ziel) return;
    this.offen = THREE.MathUtils.clamp(this.offen + Math.sign(this.ziel - this.offen) * dt / 2.6, 0, 1);
    const k = this.offen * this.offen * (3 - 2 * this.offen);
    this.deckel.rotation.x = -k * 1.9;
    this.schein.material.opacity = k * 0.55;
    this.hof.material.opacity = k * 0.3;
  }
}
