// Verteilt die Aufgaben eines Pakets auf Stationsplätze und zeichnet Stationen,
// Figuren, Kipferl, Tafeln und die Punkte für Lift und Minispiele.

import * as THREE from 'three';
import type { Aufgabe } from '../aufgaben/daten';
import { baueFigur, bewege, FRISUREN, HAAR, HAUT, HOSE, JACKE, type Figur } from '../welt/figur';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bildflaeche, SCHRIFT } from '../welt/bauer';
import { belege } from '../welt/stoffe';
import { bereich, bereichBei, CHARAKTERE, KIPFERL, PLAETZE, PUNKTE, TAFELN, type Charakter, type P3 } from './orte';

const OFFEN = 0xffa62b, GELOEST = 0x3fae72;

export interface Station {
  aufgabe: Aufgabe;
  platz: string;
  bereich: string;
  pos: THREE.Vector3;
  gruppe: THREE.Group;
  raute: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  licht: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  schild: THREE.Sprite;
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

const verlauf = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = 4; c.height = 64;
    const g = c.getContext('2d')!, v = g.createLinearGradient(0, 0, 0, 64);
    v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = v; g.fillRect(0, 0, 4, 64);
    return (t = new THREE.CanvasTexture(c));
  };
})();

/** Rautenförmiger Lichtschacht: das Bodenmuster des Atriums als Wegzeichen */
const schachtGeo = new THREE.CylinderGeometry(0.66, 0.66, 1.25, 4, 1, true).translate(0, 0.63, 0);
const rahmenGeo = new THREE.RingGeometry(0.74, 0.81, 4).rotateX(-Math.PI / 2);
const rautenGeo = new THREE.OctahedronGeometry(0.13, 0).scale(0.85, 1.35, 0.85);

/** Material, das draußen Sonne und drinnen das Raumlicht bekommt */
const ding = (farbe: number, stoff: 'glatt' | 'holz' | 'metall' = 'glatt') => belege(new THREE.MeshLambertMaterial({ color: farbe }), { art: 'beide', stoff });
/** Lernterminal: Bodenplatte, Säule und schräges Tablet in einem Netz */
const saeuleGeo = (() => { const t = [new THREE.CylinderGeometry(0.23, 0.25, 0.025, 32).translate(0, 0.013, 0), new THREE.CylinderGeometry(0.032, 0.04, 0.96, 18).translate(0, 0.5, 0.05), new THREE.BoxGeometry(0.09, 0.07, 0.1).translate(0, 0.985, 0.05), new THREE.BoxGeometry(0.62, 0.42, 0.028).rotateX(0.95).translate(0, 1.04, 0.02)]; return mergeGeometries(t.map((g) => g.toNonIndexed())); })();
const schirmGeo = new THREE.PlaneGeometry(0.57, 0.37).rotateY(Math.PI).rotateX(0.95).translate(0, 1.0525, 0.0116);
function schirm(fach: string, farbe: string): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const c = document.createElement('canvas'); c.width = 512; c.height = 332; const g = c.getContext('2d')!, v = g.createLinearGradient(0, 0, 512, 332);
  v.addColorStop(0, farbe); v.addColorStop(1, '#17324a'); g.fillStyle = v; g.fillRect(0, 0, 512, 332); g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 6; i++) { g.save(); g.translate(60 + i * 92, 60 + ((i * 97) % 200)); g.rotate(Math.PI / 4); g.fillRect(-34, -34, 68, 68); g.restore(); }
  g.save(); g.translate(256, 112); g.rotate(Math.PI / 4); g.fillStyle = '#fdf8ee'; g.fillRect(-38, -38, 76, 76); g.restore(); g.fillStyle = farbe; g.beginPath(); g.moveTo(244, 88); g.lineTo(276, 112); g.lineTo(244, 136); g.fill();
  g.fillStyle = '#fdf8ee'; g.textAlign = 'center'; let gr = 54; do { g.font = `700 ${gr}px ${SCHRIFT}`; gr -= 3; } while (g.measureText(fach).width > 450 && gr > 18); g.fillText(fach, 256, 244);
  g.fillStyle = 'rgba(253,248,238,.75)'; g.font = `400 26px ${SCHRIFT}`; g.fillText('Station', 256, 288);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(schirmGeo, new THREE.MeshBasicMaterial({ map: t }));
}

function leuchtfeld(farbe: number) {
  const mat = new THREE.MeshBasicMaterial({ color: farbe, map: verlauf(), transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const licht = new THREE.Mesh(schachtGeo, mat);
  const rahmen = new THREE.Mesh(rahmenGeo, new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  rahmen.position.y = 0.04; rahmen.name = 'rahmen';
  const raute = new THREE.Mesh(rautenGeo, new THREE.MeshBasicMaterial({ color: farbe, toneMapped: false }));
  return { licht, rahmen, raute };
}

export function baueStationen(szene: THREE.Scene, zuteilung: [Aufgabe, string][]): Station[] {
  const stahl = ding(0x4a545c, 'metall');
  return zuteilung.map(([aufgabe, platz], nr) => {
    const pos = new THREE.Vector3(...PLAETZE[platz]);
    const ber = platz.startsWith('aula') ? 'atrium' : (bereichBei(pos.x, pos.y, pos.z)?.id ?? 'vorplatz');
    const gruppe = new THREE.Group();
    gruppe.position.copy(pos);
    const { licht, rahmen, raute } = leuchtfeld(OFFEN);
    const schild = etikett(aufgabe.figur || aufgabe.fach || 'Station', bereich(ber).farbe);
    let f: Figur | undefined;
    if (aufgabe.figur) {
      const h = [...aufgabe.figur].reduce((s, z) => s * 31 + z.charCodeAt(0), nr) >>> 0;
      f = baueFigur({ haut: HAUT[h % 6], haar: HAAR[h % 5], frisur: FRISUREN[h % 6], jacke: JACKE[(h >> 3) % JACKE.length], hose: HOSE[(h >> 5) % HOSE.length] }, 0.5);
      f.gruppe.rotation.y = 0;
      gruppe.add(f.gruppe);
      raute.position.y = 2.15; schild.position.y = 2.62; licht.visible = false;
    } else {
      const saeule = new THREE.Mesh(saeuleGeo, stahl); saeule.castShadow = true;
      gruppe.add(saeule, schirm(aufgabe.fach || 'Station', bereich(ber).farbe)); gruppe.rotation.y = blickAuf(pos);
      raute.position.y = 1.55; schild.position.y = 1.98;
    }
    gruppe.add(licht, rahmen, raute, schild);
    szene.add(gruppe);
    return { aufgabe, platz, bereich: ber, pos, gruppe, raute, licht, schild, figur: f };
  });
}

/** Terminals zeigen mit dem Schirm zur Raummitte, damit man beim Näherkommen darauf schaut. */
function blickAuf(p: THREE.Vector3): number {
  const b = bereichBei(p.x, p.y, p.z), [x0, z0, x1, z1] = b?.flaeche ?? [p.x, p.z - 2, p.x, p.z - 1], dx = (x0 + x1) / 2 - p.x, dz = (z0 + z1) / 2 - p.z;
  return Math.hypot(dx, dz) < 0.5 ? 0 : Math.atan2(-dx, -dz);
}

export function setzeStatus(s: Station, geloest: boolean) {
  const c = geloest ? GELOEST : OFFEN;
  s.licht.material.color.setHex(c); s.licht.material.opacity = geloest ? 0.08 : 0.3;
  s.raute.material.color.setHex(c);
  const r = s.gruppe.getObjectByName('rahmen') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  r.material.color.setHex(c); r.material.opacity = geloest ? 0.35 : 0.9;
}

export function animiere(stationen: Station[], zeit: number, pos: THREE.Vector3, zeigt: (p: THREE.Vector3) => boolean) {
  for (const s of stationen) {
    const d = s.pos.distanceTo(pos);
    s.gruppe.visible = d < 85 && zeigt(s.pos);
    if (!s.gruppe.visible) continue;
    s.schild.visible = d < 13;
    s.raute.rotation.y = zeit * 1.3;
    s.raute.position.y = (s.figur ? 2.05 : 1.55) + Math.sin(zeit * 2.2 + s.pos.x) * 0.06;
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
export interface Bewohner { c: Charakter; f: Figur; zeichen: THREE.Mesh; schild: THREE.Sprite; pos: THREE.Vector3 }

export function baueCharaktere(szene: THREE.Scene): Bewohner[] {
  return CHARAKTERE.map((c) => {
    const f = baueFigur(c.aussehen, 0.75);
    const pos = new THREE.Vector3(...c.ort);
    f.gruppe.position.copy(pos); f.gruppe.rotation.y = c.blick;
    const zeichen = new THREE.Mesh(rautenGeo, new THREE.MeshBasicMaterial({ color: 0xe0483b, toneMapped: false }));
    const schild = etikett(c.name, bereich(c.bereich).farbe);
    schild.position.copy(pos).add(new THREE.Vector3(0, 2.18, 0));
    zeichen.position.copy(pos).add(new THREE.Vector3(0, 2.75, 0));
    szene.add(f.gruppe, zeichen, schild);
    return { c, f, zeichen, schild, pos };
  });
}

export function animiereCharaktere(liste: Bewohner[], zeit: number, pos: THREE.Vector3, ruft: (id: string) => boolean, imGespraech: string | null, zeigt: (p: THREE.Vector3) => boolean) {
  liste.forEach((b, i) => {
    const d = b.pos.distanceTo(pos), sichtbar = d < 75 && (d < 6 || zeigt(b.pos));
    b.f.gruppe.visible = sichtbar;
    b.schild.visible = sichtbar && d < 14 && !imGespraech;
    const r = ruft(b.c.id) && !imGespraech;
    b.zeichen.visible = sichtbar && r;
    if (!sichtbar) return;
    b.zeichen.rotation.y = zeit * 1.6;
    b.zeichen.position.y = b.pos.y + 2.72 + Math.abs(Math.sin(zeit * 2.4)) * 0.16;
    bewege(b.f, 0, 0, zeit + i * 1.7);
    if (d < 6) dreheZu(b.f, b.pos, pos, 0.08);
    if (r && d < 16) { b.f.arme[1].rotation.set(0.25, 0, 2.35); b.f.ellbogen[1].rotation.set(0.2, 0, 0.55 + Math.sin(zeit * 7) * 0.38); } // winkt
  });
}

// ---------- Kipferl ----------
export class Kipferl {
  private netz: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  constructor(szene: THREE.Scene, private da: () => number[]) {
    // Halbmond aus wachsenden Kugeln
    const teile: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 8; i++) {
      const w = (i / 8) * Math.PI, r = 0.045 + Math.sin(w) * 0.075;
      teile.push(new THREE.SphereGeometry(r, 9, 7).scale(1, 1, 1.05).translate(Math.cos(w) * 0.2, Math.sin(w) * 0.17 - 0.06, 0));
    }
    const pos: number[] = [], nor: number[] = [], idx: number[] = [];
    for (const g of teile) { const v = pos.length / 3; pos.push(...(g.getAttribute('position').array as Float32Array)); nor.push(...(g.getAttribute('normal').array as Float32Array)); idx.push(...Array.from(g.index!.array, (x) => x + v)); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
    this.netz = new THREE.InstancedMesh(geo, new THREE.MeshPhongMaterial({ color: 0xffb52e, emissive: 0xb86a00, emissiveIntensity: 0.55, shininess: 90, specular: 0xfff0c0 }), KIPFERL.length);
    this.netz.frustumCulled = false;
    szene.add(this.netz);
  }
  update(zeit: number) {
    const da = this.da();
    KIPFERL.forEach(([x, y, z], i) => {
      if (da.includes(i)) this.m.makeScale(0, 0, 0);
      else this.m.makeRotationY(zeit * 1.8 + i).setPosition(x, y + 0.85 + Math.sin(zeit * 2.5 + i) * 0.08, z);
      this.netz.setMatrixAt(i, this.m);
    });
    this.netz.instanceMatrix.needsUpdate = true;
  }
  finde(p: THREE.Vector3): number {
    const da = this.da();
    return KIPFERL.findIndex(([x, y, z], i) => !da.includes(i) && Math.hypot(x - p.x, z - p.z) < 0.95 && Math.abs(y - p.y) < 1.6);
  }
}

// ---------- Tafeln ----------
export function baueTafeln(szene: THREE.Scene): { id: string; pos: THREE.Vector3; marke: THREE.Mesh }[] {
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
    const marke = new THREE.Mesh(rautenGeo, new THREE.MeshBasicMaterial({ color: 0x4fa3e0, toneMapped: false }));
    marke.scale.setScalar(0.6); marke.position.y = 1.85;
    g.add(pfosten, platte, bild, marke);
    g.position.set(x, y, z); g.rotation.y = blick;
    szene.add(g);
    return { id, pos: new THREE.Vector3(x, y, z), marke };
  });
}

// ---------- Lift, Minispiele, Kapsel ----------
export interface Punkt { id: string; pos: THREE.Vector3; raute?: THREE.Mesh }

export function bauePunkte(szene: THREE.Scene, namen: Record<string, string>): Punkt[] {
  const liste: Punkt[] = PUNKTE.lift.map((p) => ({ id: 'lift', pos: new THREE.Vector3(...p) }));
  for (const id of ['quiz', 'klavier', 'freiwurf', 'lauf', 'flug'] as const) {
    const pos = new THREE.Vector3(...(PUNKTE[id] as P3));
    const { licht, rahmen, raute } = leuchtfeld(0xd94fa0);
    licht.material.opacity = 0.22;
    const g = new THREE.Group(); g.position.copy(pos);
    const schild = etikett(namen[id], '#a8327a'); schild.position.y = 2.25; raute.position.y = 1.6;
    g.add(licht, rahmen, raute, schild); szene.add(g);
    liste.push({ id, pos, raute });
  }
  // Zeitkapsel
  const k = new THREE.Group();
  const metall = new THREE.MeshPhongMaterial({ color: 0xc98a4a, shininess: 90, specular: 0xffe0b0 }), dunkel = new THREE.MeshPhongMaterial({ color: 0x17324a, shininess: 50 });
  const zyl = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.55, 8, 22), metall); zyl.position.y = 1.45; zyl.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 22), dunkel); band.position.y = 1.45;
  k.add(zyl, band);
  for (let i = 0; i < 7; i++) { const w = (i / 7) * Math.PI * 2, r = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshBasicMaterial({ color: 0x4a6076, toneMapped: false })); r.position.set(Math.sin(w) * 0.37, 1.45, Math.cos(w) * 0.37); r.name = `fassung${i}`; k.add(r); }
  k.position.set(...PUNKTE.kapsel); k.name = 'kapsel'; szene.add(k);
  liste.push({ id: 'kapsel', pos: new THREE.Vector3(...PUNKTE.kapsel) });
  return liste;
}
