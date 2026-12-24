// Himmel, Sonne, Wolken, Schneefall. Farben je Tageszeit, drinnen gleichmäßiges Raumlicht.

import * as THREE from 'three';
import { jahreszeit, stunde } from '../kern/stand';
import type { Bauer } from './bauer';

interface Stimmung {
  h: number; oben: number; horizont: number; sonne: number; staerke: number;
  hemiOben: number; hemiUnten: number; hemi: number; nacht: number;
}

const TABELLE: Stimmung[] = [
  { h: 0, oben: 0x0b1733, horizont: 0x2a3c66, sonne: 0x9db7ff, staerke: 0.75, hemiOben: 0x5f78b8, hemiUnten: 0x2c3450, hemi: 1.15, nacht: 1 },
  { h: 5.2, oben: 0x1a2a55, horizont: 0x6a6a92, sonne: 0xa9b8f0, staerke: 0.7, hemiOben: 0x7187c0, hemiUnten: 0x3a3f58, hemi: 1.2, nacht: 0.9 },
  { h: 7, oben: 0x5a93cf, horizont: 0xffd3a8, sonne: 0xffc98f, staerke: 2.1, hemiOben: 0xcfe0ff, hemiUnten: 0xb49a86, hemi: 1.6, nacht: 0.2 },
  { h: 9.5, oben: 0x4d97d8, horizont: 0xd6ecf5, sonne: 0xfff0d2, staerke: 2.7, hemiOben: 0xdcecff, hemiUnten: 0xb9ad92, hemi: 1.75, nacht: 0 },
  { h: 16, oben: 0x4a92d4, horizont: 0xdcebf0, sonne: 0xffedc9, staerke: 2.6, hemiOben: 0xdcecff, hemiUnten: 0xb9ad92, hemi: 1.75, nacht: 0 },
  { h: 18.8, oben: 0x4a6eb0, horizont: 0xffb277, sonne: 0xff9d5c, staerke: 2.3, hemiOben: 0xc9c8ee, hemiUnten: 0xa78276, hemi: 1.5, nacht: 0.45 },
  { h: 20.5, oben: 0x1f2f62, horizont: 0x8a6590, sonne: 0xa8a8e8, staerke: 0.8, hemiOben: 0x7a84c4, hemiUnten: 0x433e58, hemi: 1.2, nacht: 0.95 },
  { h: 24, oben: 0x0b1733, horizont: 0x2a3c66, sonne: 0x9db7ff, staerke: 0.75, hemiOben: 0x5f78b8, hemiUnten: 0x2c3450, hemi: 1.15, nacht: 1 },
];

export class Himmel {
  sonne = new THREE.DirectionalLight(0xffffff, 2);
  private hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.5);
  private kuppel: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private wolken = new THREE.Group();
  private schnee: THREE.Points | null = null;
  private richtung = new THREE.Vector3(-0.5, 0.7, -0.6);
  private innen = 0;
  private aussenWerte = { sonne: new THREE.Color(), staerke: 2, oben: new THREE.Color(), unten: new THREE.Color(), hemi: 1.5 };
  nacht = 0;
  /** Materialien, die nachts leuchten (Fenster, Laternen). */
  leuchtend: { mat: THREE.MeshLambertMaterial; staerke: number }[] = [];
  private letzteStunde = -1;

  constructor(private szene: THREE.Scene, private bauer: Bauer) {
    this.kuppel = new THREE.Mesh(
      new THREE.SphereGeometry(700, 32, 18),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
        uniforms: { oben: { value: new THREE.Color() }, horizont: { value: new THREE.Color() }, sonne: { value: new THREE.Color() }, richtung: { value: this.richtung }, nacht: { value: 0 } },
        vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec3 v; uniform vec3 oben, horizont, sonne, richtung; uniform float nacht;
          float z(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
          void main(){ vec3 d = normalize(v); float h = clamp(d.y,0.,1.);
            vec3 c = mix(horizont, oben, pow(h,.55));
            float s = max(dot(d, normalize(richtung)),0.);
            c += sonne * (pow(s,900.)*1.4 + pow(s,28.)*.16) * mix(1.,.8,nacht);
            vec3 g = floor(d*190.); float st = step(.9965, z(g)) * nacht * smoothstep(.08,.4,d.y);
            c += st * (.5+.5*z(g+1.));
            gl_FragColor = vec4(c,1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.kuppel.renderOrder = -10;
    this.kuppel.frustumCulled = false;
    szene.add(this.kuppel, this.hemi, this.sonne, this.sonne.target, this.wolken);
    szene.fog = new THREE.Fog(0xffffff, 140, 520);
    const s = this.sonne;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    Object.assign(s.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 220 });
    s.shadow.bias = -0.0005; s.shadow.normalBias = 0.04;
    this.baueWolken();
    if (jahreszeit() === 'winter') this.baueSchnee();
    this.setze();
  }

  private baueWolken() {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, emissive: 0xffffff, emissiveIntensity: 0.25 });
    this.wolkenMat = mat;
    const ballen = new THREE.InstancedMesh(geo, mat, 13 * 5);
    const m = new THREE.Matrix4();
    let n = 0;
    for (let i = 0; i < 13; i++) {
      const w = (i / 13) * Math.PI * 2 + (i % 3) * 0.3, r = 260 + ((i * 97) % 150);
      const g = 0.7 + ((i * 31) % 10) / 12;
      for (let k = 0; k < 5; k++) {
        const s = [15, 20, 24, 18, 12][k] * g;
        m.compose(new THREE.Vector3(Math.cos(w) * r + (k - 2) * 17 * g, 125 + ((i * 53) % 90) + (k % 2) * 4, Math.sin(w) * r + ((k * 7) % 5) * 3), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.62, s * 0.8));
        ballen.setMatrixAt(n++, m);
      }
    }
    ballen.frustumCulled = false;
    this.wolken.add(ballen);
  }
  private wolkenMat!: THREE.MeshLambertMaterial;

  private baueSchnee() {
    const n = 900, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 50 - 25; p[i * 3 + 1] = Math.random() * 22; p[i * 3 + 2] = Math.random() * 50 - 25; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d')!;
    const v = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.5, 'rgba(255,255,255,.8)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = v; x.fillRect(0, 0, 32, 32);
    this.schnee = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.13, transparent: true, depthWrite: false, opacity: 0.9 }));
    this.schnee.frustumCulled = false;
    this.szene.add(this.schnee);
  }

  /** Farben zur aktuellen Stunde einstellen. */
  setze() {
    const h = stunde();
    this.letzteStunde = h;
    let i = 0;
    while (i < TABELLE.length - 2 && TABELLE[i + 1].h <= h) i++;
    const a = TABELLE[i], b = TABELLE[i + 1], t = THREE.MathUtils.clamp((h - a.h) / (b.h - a.h), 0, 1);
    const mix = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), t);
    const zahl = (x: number, y: number) => x + (y - x) * t;
    const u = this.kuppel.material.uniforms;
    u.oben.value.copy(mix(a.oben, b.oben));
    const hor = mix(a.horizont, b.horizont);
    u.horizont.value.copy(hor);
    u.sonne.value.copy(mix(a.sonne, b.sonne));
    this.nacht = zahl(a.nacht, b.nacht);
    u.nacht.value = this.nacht;
    (this.szene.fog as THREE.Fog).color.copy(hor);
    // Sonnenbahn: Osten (-x) über Süden (-z) nach Westen (+x); nachts steht der Mond im Süden
    const tag = h > 6 && h < 20;
    const w = tag ? ((h - 6) / 14) * Math.PI : 1.15;
    this.richtung.set(-Math.cos(w), Math.max(0.3, Math.sin(w) * 0.95), -0.62).normalize();
    const v = this.aussenWerte;
    v.sonne.copy(u.sonne.value); v.staerke = zahl(a.staerke, b.staerke);
    v.oben.copy(mix(a.hemiOben, b.hemiOben)); v.unten.copy(mix(a.hemiUnten, b.hemiUnten)); v.hemi = zahl(a.hemi, b.hemi);
    if (jahreszeit() === 'winter') v.unten.lerp(new THREE.Color(0xdfe8f2), 0.4 * (1 - this.nacht));
    this.wolkenMat.emissive.copy(hor); this.wolkenMat.emissiveIntensity = 0.35 - this.nacht * 0.15;
    this.wolkenMat.color.setHex(0xffffff).lerp(new THREE.Color(0x56648c), this.nacht * 0.8);
    for (const l of this.leuchtend) l.mat.emissiveIntensity = l.staerke * this.nacht;
    // Tageslicht in den Fenstern der Innenräume
    this.bauer.material.fenster.color.copy(hor).lerp(new THREE.Color(0xffffff), 0.35 * (1 - this.nacht));
    this.licht();
  }

  private licht() {
    const v = this.aussenWerte, i = this.innen;
    this.sonne.color.copy(v.sonne).lerp(new THREE.Color(0xfff3df), i);
    this.sonne.intensity = v.staerke + (1.7 - v.staerke) * i;
    this.hemi.color.copy(v.oben).lerp(new THREE.Color(0xffffff), i);
    this.hemi.groundColor.copy(v.unten).lerp(new THREE.Color(0xc9b9a0), i);
    this.hemi.intensity = v.hemi + (2.1 - v.hemi) * i;
  }

  update(dt: number, zeit: number, pos: THREE.Vector3, innen: boolean) {
    const ziel = innen ? 1 : 0;
    if (Math.abs(this.innen - ziel) > 0.002) { this.innen += (ziel - this.innen) * Math.min(1, dt * 4); this.licht(); }
    if (Math.abs(stunde() - this.letzteStunde) > 0.05) this.setze();
    // Schattenkamera rastet auf ganze Meter ein, damit Kanten nicht flimmern
    const p = new THREE.Vector3(Math.round(pos.x / 2) * 2, Math.round(pos.y / 4) * 4, Math.round(pos.z / 2) * 2);
    this.sonne.target.position.copy(p);
    this.sonne.position.copy(p).addScaledVector(this.richtung, 110);
    this.kuppel.position.set(pos.x, 0, pos.z);
    this.wolken.rotation.y = zeit * 0.0022;
    if (this.schnee) {
      this.schnee.visible = !innen;
      if (!innen) {
        const a = this.schnee.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let k = 0; k < a.count; k++) {
          let y = a.getY(k) - dt * (1.1 + (k % 7) * 0.12);
          if (y < 0) y += 22;
          a.setY(k, y);
          a.setX(k, a.getX(k) + Math.sin(zeit + k) * dt * 0.25);
        }
        a.needsUpdate = true;
        this.schnee.position.set(pos.x, pos.y - 4, pos.z);
      }
    }
  }
}
