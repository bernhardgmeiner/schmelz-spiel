// Katze und Nebelkrähen: Netze mit Gelenken aus werkzeuge/tiere/bau.mjs. Die Datei kommt nach, bis dahin sind die Tiere unsichtbar.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Teil = { n: number; t: number; p: number; no: number; c: number; si: number; sw: number; i: number };
let laden: Promise<Record<string, THREE.BufferGeometry> | null> | null = null;
function hole() {
  return (laden ??= (async () => {
    try {
      const a = await fetch(`${import.meta.env.BASE_URL}modelle/tiere.bin`); if (!a.ok) return null;
      const b = await a.arrayBuffer(), l = new DataView(b).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))) as Record<string, Teil>, o = 4 + l, aus: Record<string, THREE.BufferGeometry> = {};
      for (const [name, m] of Object.entries(kopf)) {
        const g = new THREE.BufferGeometry(), roh = new Int16Array(b, o + m.p, m.n * 4), p = new Float32Array(m.n * 3), c = new Uint8Array(b, o + m.c, m.n * 4), f = new Float32Array(m.n * 4);
        for (let i = 0; i < m.n; i++) { for (let q = 0; q < 3; q++) { p[i * 3 + q] = roh[i * 4 + q] / 50000; f[i * 4 + q] = Math.pow(c[i * 4 + q] / 255, 2.2); } f[i * 4 + 3] = c[i * 4 + 3] / 255; }
        g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o + m.no, m.n * 4), 4, true)); g.setAttribute('fell', new THREE.BufferAttribute(f, 4));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, o + m.si, m.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, o + m.sw, m.n * 4), 4, true));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + m.i, m.t), 1)); g.computeBoundingSphere(); g.boundingSphere!.radius *= 1.5; aus[name] = g;
      }
      return aus;
    } catch { return null; }
  })());
}

/** Fell und Gefieder: Farbe aus den Eckpunkten, dazu feine Haare entlang des Strichs. schicht > 0 = eine der Hüllen, aus denen die Haarspitzen stehen. */
function stoff(schicht: number, art: 'fell' | 'feder'): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    s.uniforms.uS = { value: schicht };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fell; varying vec4 vFell; varying vec3 vRoh; uniform float uS;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vFell=fell; vRoh=position; if(uS>0.){ vec3 strich=vec3(0.,-1.,.35); strich-=normal*dot(strich,normal); transformed+=(normal*uS+strich*uS*uS*.55)*fell.a*.0115; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec4 vFell; varying vec3 vRoh; uniform float uS;
      float tz(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }`)
      .replace('#include <color_fragment>', art === 'fell' ? /* glsl */ `#include <color_fragment>
        { vec3 q=vRoh*vec3(1050.,300.,820.); q.x+=vRoh.y*170.; vec3 z=floor(q); float h=tz(z), fein=1.-smoothstep(.35,1.1,max(length(fwidth(q.xz)),0.)*.5);
          if(uS>0.){ if(vFell.a<.1||h<.12+uS*.86) discard; diffuseColor.rgb=vFell.rgb*(.74+.5*uS)*(.82+.36*tz(z+7.)); }
          else diffuseColor.rgb=vFell.rgb*mix(.92,.70+.5*h,fein*step(.1,vFell.a)); }` : /* glsl */ `#include <color_fragment>
        { vec3 q=vRoh*vec3(500.,420.,95.); float fein=1.-smoothstep(.35,1.1,length(fwidth(q))*.5); diffuseColor.rgb=vFell.rgb*mix(1.,.72+.56*tz(floor(q)),fein*step(.05,vFell.a)); }`)
      .replace('#include <opaque_fragment>', art === 'feder' ? /* glsl */ `{ vec3 V=normalize(vViewPosition); float f=pow(1.-abs(dot(V,normalize(vNormal))),3.); outgoingLight+=vec3(.035,.042,.055)*f*(.3+reflectedLight.indirectDiffuse); } // schwarzes Gefieder schimmert bläulich
        #include <opaque_fragment>` : '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `tier-${art}`;
  return m;
}
const federStoff = stoff(0, 'feder'), nass = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 140, specular: 0x999999 });

let fleck: THREE.MeshBasicMaterial | null = null;
/** Weicher Schatten dort, wo das Tier den Boden berührt */
function bodenschatten(b: number, l: number, z: number): THREE.Mesh {
  if (!fleck) {
    const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot(((i % n) + 0.5) / n - 0.5, (Math.floor(i / n) + 0.5) / n - 0.5) * 2; d[i * 4 + 3] = 215 * Math.pow(Math.max(0, 1 - r), 1.25); }
    const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    fleck = new THREE.MeshBasicMaterial({ map: t, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -120 });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b, l).rotateX(-Math.PI / 2), fleck); m.position.set(0, 0.009, z); m.renderOrder = 2; return m;
}
interface Gelenk { n: string; ort: [number, number, number]; an?: number }
function skelett(liste: Gelenk[]): { b: Record<string, THREE.Bone>; alle: THREE.Bone[] } {
  const b: Record<string, THREE.Bone> = {}, alle = liste.map((g) => { const k = new THREE.Bone(); b[g.n] = k; return k; });
  liste.forEach((g, i) => { const v = g.an === undefined ? [0, 0, 0] : liste[g.an].ort; alle[i].position.set(g.ort[0] - v[0], g.ort[1] - v[1], g.ort[2] - v[2]); if (g.an !== undefined) alle[g.an].add(alle[i]); });
  return { b, alle };
}
/** Auge als Kugel: farbe(Winkel zur Sehachse waagrecht, senkrecht) */
function augapfel(r: number, farbe: (a: number, h: number) => number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, 26, 20), p = g.getAttribute('position'), c = new THREE.Color(), f: number[] = [];
  for (let i = 0; i < p.count; i++) { c.set(p.getZ(i) > 0 ? 0x101010 : farbe(p.getX(i) / r, p.getY(i) / r)); f.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(f, 3)); return g;
}

// ---------------------------------------------------------------- Katze
const KATZE: Gelenk[] = [{ n: 'boden', ort: [0, 0, 0] }, { n: 'brust', ort: [0, 0.16, 0.01], an: 0 }, { n: 'kopf', ort: [0, 0.3, -0.055], an: 1 }, { n: 'ohrL', ort: [-0.029, 0.38, -0.078], an: 2 }, { n: 'ohrR', ort: [0.029, 0.38, -0.078], an: 2 }, { n: 'schwanz', ort: [0.129, 0.019, 0.055], an: 0 }, { n: 'spitze', ort: [0.108, 0.019, -0.03], an: 5 }];
const SCHICHTEN = 9;
export class Katze {
  readonly gruppe = new THREE.Group();
  /** So lange wird sie noch gestreichelt (Sekunden) */
  gestreichelt = 0;
  private b: Record<string, THREE.Bone> | null = null; private netze: THREE.SkinnedMesh[] = []; private lider: THREE.Object3D[] = []; private nah?: THREE.BufferGeometry; private fern?: THREE.BufferGeometry;
  private gier = 0; private nick = 0; private zielG = 0.3; private zielN = 0; private uhr = 0; private wohl = 0; private zuck = [0, 0]; private flick = 0; private staerke = 0.5; private zu = 0; private blinzel = 3;
  constructor() {
    void hole().then((g) => {
      if (!g) return; const { b, alle } = skelett(KATZE), s = new THREE.Skeleton(alle); this.b = b; this.gruppe.add(alle[0]); this.gruppe.updateMatrixWorld(true); this.nah = g.katze; this.fern = g.katzeFern;
      alle[0].updateMatrixWorld(true); const um = this.gruppe.matrixWorld.clone().invert(); s.boneInverses = alle.map((x) => new THREE.Matrix4().multiplyMatrices(um, x.matrixWorld).invert());
      for (let i = 0; i <= SCHICHTEN; i++) { const m = new THREE.SkinnedMesh(g.katze, stoff(i / SCHICHTEN, 'fell')); m.bind(s, new THREE.Matrix4()); m.castShadow = !i; m.receiveShadow = true; m.frustumCulled = false; this.netze.push(m); this.gruppe.add(m); }
      // Augen: Bernstein mit senkrechter Pupille, dazu Lider zum Blinzeln
      const augGeo = augapfel(0.0088, (a, h) => { const d = Math.hypot(a, h); return d > 0.86 ? 0x1c120a : Math.hypot(a / 0.3, h / 0.78) < 1 ? 0x050505 : d > 0.74 ? 0x5d4a14 : d > 0.45 ? 0xb99a2c : 0xa7a53c; });
      const lidGeo = new THREE.SphereGeometry(0.0095, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), fell = new THREE.MeshLambertMaterial({ color: 0xa88460 });
      for (const q of [-1, 1]) {
        const a = new THREE.Group(); a.position.set(q * 0.0192, 0.3525 - 0.3, -0.1195 + 0.055); a.rotation.y = -q * 0.3; const lid = new THREE.Mesh(lidGeo, fell); this.lider.push(lid); a.add(new THREE.Mesh(augGeo, nass), lid); b.kopf.add(a);
      }
      this.gruppe.add(bodenschatten(0.56, 0.74, 0.03)); const linien: number[] = []; for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const h = 0.331 + (i % 3) * 0.0028, w = 0.2 + i * 0.13, x0 = q * 0.0165, z0 = -0.133 + (i % 2) * 0.004, L = 0.05 + (i % 3) * 0.008; let v = [x0, h - 0.3, z0 + 0.055]; for (let k = 1; k <= 4; k++) { const t = k / 4, n = [x0 + q * Math.cos(w) * L * t, h - 0.3 + ((i % 3) - 1) * 0.012 * t - 0.012 * t * t, z0 + 0.055 + Math.sin(w) * L * t * 0.6]; linien.push(...v, ...n); v = n; } }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(linien, 3)); b.kopf.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xf4efe4, transparent: true, opacity: 0.55 })));
    });
  }
  update(dt: number, zeit: number, spieler: THREE.Vector3, kamera?: THREE.Vector3) {
    const b = this.b; if (!b || !this.gruppe.visible) return;
    const o = this.gruppe.position, dx = spieler.x - o.x, dz = spieler.z - o.z, d = Math.hypot(dx, dz), sicht = kamera ? kamera.distanceTo(o) : d;
    const nah = sicht < 5.5; this.netze.forEach((n, i) => { n.geometry = sicht < 9 ? this.nah! : this.fern!; if (i) n.visible = nah; });
    this.gestreichelt = Math.max(0, this.gestreichelt - dt); const an = this.gestreichelt > 0 ? 1 : 0; this.wohl += (an - this.wohl) * Math.min(1, dt * 2.2);
    // Blick: wer nahe ist, wird angeschaut, sonst wandert er in Sprüngen über den Hof
    if ((this.uhr -= dt) < 0) { this.uhr = 1.4 + Math.random() * 4.5; this.zielG = (Math.random() - 0.5) * 2; this.zielN = -0.05 - Math.random() * 0.2; if (Math.random() < 0.5) this.zuck[Math.random() < 0.5 ? 0 : 1] = 1; if (Math.random() < 0.6) { this.flick = 1; this.staerke = 0.35 + Math.random() * 0.65; } }
    let g = this.zielG, n = this.zielN;
    if (d < 6) { const w = Math.atan2(-dx, -dz) - this.gruppe.rotation.y; g = THREE.MathUtils.clamp(Math.atan2(Math.sin(w), Math.cos(w)), -1.25, 1.25); n = THREE.MathUtils.clamp(Math.atan2(1.5 - 0.33, d), 0, 0.62); }
    g += Math.sin(zeit * 1.7) * 0.28 * this.wohl; const nach = Math.min(1, dt * 4.5); this.gier += (g - this.gier) * nach; this.nick += (n + this.wohl * 0.16 - this.nick) * nach;
    b.kopf.rotation.set(this.nick, this.gier, Math.sin(zeit * 1.7 + 0.6) * 0.24 * this.wohl, 'YXZ');
    const atem = Math.sin(zeit * (2.1 + this.wohl)) * 0.011, schnurr = this.wohl * Math.sin(zeit * 150) * 0.0009; b.brust.scale.set(1 + atem, 1, 1 + atem * 0.8); b.brust.position.y = 0.16 + schnurr; b.brust.rotation.y = this.gier * 0.13; b.kopf.scale.set(1 / (1 + atem), 1, 1 / (1 + atem * 0.8));
    // Ohren zucken einzeln, beim Streicheln legen sie sich etwas an
    for (const i of [0, 1]) { this.zuck[i] = Math.max(0, this.zuck[i] - dt * 3.2); const z = Math.sin(this.zuck[i] * Math.PI * 3) * this.zuck[i], q = i ? 1 : -1; b[i ? 'ohrR' : 'ohrL'].rotation.set(-0.12 * this.wohl, -q * (z * 0.5 + this.wohl * 0.25), -q * (0.1 * this.wohl + z * 0.12)); }
    // Der Schwanz liegt um die Pfoten, die Spitze hebt sich und klopft
    this.flick = Math.max(0, this.flick - dt * 0.55); const f = Math.sin(this.flick * Math.PI), s = Math.sin(this.flick * 13) * f * this.staerke; b.schwanz.rotation.set(f * 0.07, s * 0.16, 0); b.spitze.rotation.set(f * 0.3 * this.staerke, s * 0.62 + Math.sin(zeit * 0.9) * 0.05, 0);
    // Lider: ab und zu ein Blinzeln, beim Streicheln fast zu
    if ((this.blinzel -= dt) < -0.22) this.blinzel = 2.5 + Math.random() * 5; const bl = this.blinzel < 0 ? Math.sin((-this.blinzel / 0.22) * Math.PI) : 0; this.zu += (Math.max(bl, this.wohl * 0.86) - this.zu) * Math.min(1, dt * 26); for (const l of this.lider) l.rotation.x = THREE.MathUtils.lerp(0.75, -0.95, this.zu);
  }
}

// ---------------------------------------------------------------- Nebelkrähe
const KRAEHE: Gelenk[] = [{ n: 'boden', ort: [0, 0, 0] }, { n: 'rumpf', ort: [0, 0.135, 0.02], an: 0 }, { n: 'hals', ort: [0, 0.225, -0.065], an: 1 }, { n: 'kopf', ort: [0, 0.262, -0.1], an: 2 }, { n: 'schwanz', ort: [0, 0.165, 0.09], an: 1 }, { n: 'falt', ort: [0, 0.2, 0], an: 1 }, { n: 'beine', ort: [0, 0.12, 0.012], an: 0 }];
export interface Kraehe { g: THREE.Group; fl: THREE.Mesh[]; hand: THREE.Mesh[]; schatten: THREE.Mesh; b?: Record<string, THREE.Bone>; stelle: (abstand: number) => void }
let schwinge: { arm: THREE.BufferGeometry; hand: THREE.BufferGeometry; m: THREE.Material }[] | null = null;
/** Ausgebreiteter Flügel: Armteil mit Deckfedern und Armschwingen, Handteil mit gefingerten Handschwingen */
function schwingen() {
  if (schwinge) return schwinge; const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const blatt = (pts: [number, number][], y: number, hell: number, s: number) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x * s, -z))), 5).rotateX(-Math.PI / 2).translate(0, y, 0), n = g.getAttribute('position').count, c = new THREE.Color(0x181b21).multiplyScalar(hell); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); g.deleteAttribute('uv'); return g; };
  schwinge = [-1, 1].map((s) => {
    const arm = [blatt([[0, -0.055], [0.05, -0.078], [0.12, -0.088], [0.175, -0.082], [0.18, 0.0], [0, 0.02]], 0.004, 1.35, s)], hand = [blatt([[-0.005, -0.082], [0.05, -0.078], [0.1, -0.058], [0.085, -0.02], [-0.005, 0.01]], 0.004, 1.3, s)];
    for (let i = 0; i < 8; i++) { const x = i * 0.0235, L = 0.108 + Math.sin(i * 0.5) * 0.008; arm.push(blatt([[x - 0.004, -0.05], [x + 0.022, -0.05], [x + 0.026, L - 0.02], [x + 0.016, L], [x + 0.002, L - 0.012]], -0.0012 * (i % 2), 0.85 + (i % 2) * 0.3, s)); }
    for (let i = 0; i < 9; i++) { const w = 1.42 - i * 0.165, L = [0.13, 0.15, 0.175, 0.2, 0.225, 0.24, 0.245, 0.235, 0.2][i], ox = 0.004 + i * 0.0055, oz = -0.04 - i * 0.0035, cx = Math.cos(w), cz = Math.sin(w), p = (l: number, q: number): [number, number] => [ox + cx * l - cz * q, oz + cz * l + cx * q]; hand.push(blatt([p(0, -0.008), p(L * 0.6, -0.0135), p(L * 0.93, -0.008), p(L, 0), p(L * 0.92, 0.0075), p(L * 0.58, 0.0125), p(0, 0.008)], -0.001 * i, 0.8 + (i % 2) * 0.35, s)); }
    const eins = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => g.toNonIndexed()))!; return { arm: eins(arm), hand: eins(hand), m };
  });
  return schwinge;
}
let kraehenAuge: THREE.BufferGeometry | null = null;
export function kraehe(): Kraehe {
  const g = new THREE.Group(), w = schwingen(), hand: THREE.Mesh[] = [], fl = w.map((q, i) => { const a = new THREE.Mesh(q.arm, q.m), h = new THREE.Mesh(q.hand, q.m); h.position.x = (i ? 1 : -1) * 0.176; a.add(h); hand.push(h); a.visible = false; g.add(a); return a; });
  const schatten = bodenschatten(0.36, 0.5, 0.02), k: Kraehe = { g, fl, hand, schatten, stelle: () => {} };
  schatten.visible = false; g.add(schatten);
  void hole().then((geo) => {
    if (!geo) return; const { b, alle } = skelett(KRAEHE), s = new THREE.Skeleton(alle), alt = [g.position.clone(), g.quaternion.clone()] as const; g.position.set(0, 0, 0); g.quaternion.identity(); g.add(alle[0]); g.updateMatrixWorld(true); s.boneInverses = alle.map((x) => x.matrixWorld.clone().invert());
    if (g.parent) { const e = g.parent.matrixWorld; s.boneInverses.forEach((x) => x.multiply(e)); }
    g.position.copy(alt[0]); g.quaternion.copy(alt[1]);
    const m = new THREE.SkinnedMesh(geo.kraeheFern, federStoff); m.bind(s, new THREE.Matrix4()); m.castShadow = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.18, 0), 0.6); g.add(m); k.b = b; k.stelle = (d) => { m.geometry = d < 7 ? geo.kraehe : geo.kraeheFern; m.castShadow = d < 22; };
    kraehenAuge ??= mergeGeometries([-1, 1].map((q) => augapfel(0.0052, () => 0x0c0a09).translate(q * 0.0245, 0.2815 - 0.262, -0.1245 + 0.1)))!; b.kopf.add(new THREE.Mesh(kraehenAuge, nass));
  });
  return k;
}
/** Im Flug: Schwingen offen, Beine angezogen. schlag = Winkel am Rumpf, nach = Winkel der Hand, sie läuft dem Arm nach */
export function fliege(k: Kraehe, schlag: number, nach: number) {
  for (const i of [0, 1]) { const f = k.fl[i], q = i ? 1 : -1; f.visible = !!k.b; f.position.set(q * 0.04, 0.215, -0.01); f.rotation.set(0, 0, q * -schlag); k.hand[i].rotation.set(0, q * Math.max(0, -nach) * 0.35, q * -nach); }
  const b = k.b; k.schatten.visible = false; if (!b) return; b.falt.scale.setScalar(0.001); b.beine.rotation.x = -1.35; b.beine.scale.y = 0.6; b.rumpf.rotation.x = 0; b.hals.rotation.set(0.35, 0, 0); b.kopf.rotation.set(-0.3, 0, 0); b.schwanz.scale.x = 1.7; b.rumpf.position.y = 0.135;
}
/** Am Boden: pick 0 bis 1 senkt den Rumpf und den Schnabel, blick dreht den Kopf */
export function stehe(k: Kraehe, pick: number, blick: number, wippt = 0) {
  k.fl[0].visible = k.fl[1].visible = false; const b = k.b; if (!b) return;
  k.schatten.visible = true; b.falt.scale.setScalar(1); b.beine.rotation.x = 0; b.beine.scale.y = 1; b.schwanz.scale.x = 1; b.schwanz.rotation.x = -pick * 0.15;
  b.rumpf.position.y = 0.135 + wippt; b.rumpf.rotation.x = -pick * 0.72; b.hals.rotation.set(-pick * 0.62, blick * 0.35 * (1 - pick), 0); b.kopf.rotation.set(-pick * 0.35, blick * (1 - pick), blick * 0.12);
}
