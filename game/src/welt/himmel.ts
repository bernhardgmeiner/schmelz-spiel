// Himmel, Sonne, ziehende Wolken, Schneefall. Farben je Tageszeit.

import * as THREE from 'three';
import { jahreszeit, stunde } from '../kern/stand';
import type { Bauer } from './bauer';
import { gemeinsam, naechsteLampen } from './stoffe';

interface Stimmung {
  h: number; oben: number; horizont: number; sonne: number; staerke: number;
  hemiOben: number; hemiUnten: number; hemi: number; nacht: number;
}

// Sonne zu Himmel am Tag etwa 4 : 1 auf besonnten Flächen: klare Schatten, die kühl bleiben, aber durchzeichnet sind
const TABELLE: Stimmung[] = [
  { h: 0, oben: 0x050b20, horizont: 0x141f3e, sonne: 0x9db7ff, staerke: 0.34, hemiOben: 0x55689c, hemiUnten: 0x23283c, hemi: 0.5, nacht: 1 },
  { h: 5.2, oben: 0x101d42, horizont: 0x4c527c, sonne: 0xa9b8f0, staerke: 0.34, hemiOben: 0x6176b2, hemiUnten: 0x2c3149, hemi: 0.55, nacht: 0.9 },
  { h: 7, oben: 0x3b76ba, horizont: 0xf6cfa6, sonne: 0xffbd7c, staerke: 4.0, hemiOben: 0xb4cdf6, hemiUnten: 0x8f7a68, hemi: 1.25, nacht: 0.15 },
  { h: 9.5, oben: 0x2c70be, horizont: 0xc3dcec, sonne: 0xfff1da, staerke: 5.6, hemiOben: 0xc9dcfa, hemiUnten: 0x9a9384, hemi: 1.55, nacht: 0 },
  { h: 16, oben: 0x2b6cba, horizont: 0xc8deea, sonne: 0xffedcf, staerke: 5.5, hemiOben: 0xc9dcfa, hemiUnten: 0x9a9384, hemi: 1.55, nacht: 0 },
  { h: 18.8, oben: 0x315292, horizont: 0xf7a56a, sonne: 0xff8a45, staerke: 3.6, hemiOben: 0xa3a8dc, hemiUnten: 0x7c6258, hemi: 1.0, nacht: 0.45 },
  { h: 20.5, oben: 0x121e44, horizont: 0x5f4a72, sonne: 0xa8a8e8, staerke: 0.4, hemiOben: 0x5f6cae, hemiUnten: 0x2c2a40, hemi: 0.52, nacht: 0.95 },
  { h: 24, oben: 0x050b20, horizont: 0x141f3e, sonne: 0x9db7ff, staerke: 0.34, hemiOben: 0x55689c, hemiUnten: 0x23283c, hemi: 0.5, nacht: 1 },
];

/** Wolkendecke als kachelbares Bild: einmal beim Laden berechnet */
function wolkenbild(renderer: THREE.WebGLRenderer): THREE.Texture {
  const ziel = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const m = new THREE.ShaderMaterial({ depthTest: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: /* glsl */ `varying vec2 u;
    float z(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*97.31); }
    float r(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(z(a),z(vec2(b.x,a.y)),f.x),mix(z(vec2(a.x,b.y)),z(b),f.x),f.y); }
    float f(vec2 p,float P){ float s=0.,a=.5; for(int i=0;i<7;i++){ s+=a*r(p*P+float(i)*13.,P); P*=2.; a*=.52; } return s; }
    void main(){ vec2 w=vec2(f(u+.13,4.),f(u+.57,4.)); float gross=f(u+w*.12,3.); float d=f(u+(w-.5)*.10,6.); gl_FragColor=vec4(d*.62+gross*.42, f(u*2.+w*.2,8.), 0., 1.); }` });
  const n = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); n.frustumCulled = false; s.add(n); const alt = renderer.getRenderTarget(); renderer.setRenderTarget(ziel); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(alt); m.dispose(); n.geometry.dispose();
  ziel.texture.anisotropy = 4; return ziel.texture;
}

export class Himmel {
  sonne = new THREE.DirectionalLight(0xffffff, 2);
  private hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.5);
  private kuppel: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private schnee: THREE.Points | null = null;
  private richtung = new THREE.Vector3(0.5, 0.7, 0.6);
  nacht = 0;
  private lampenUhr = 10;
  /** Tageslicht im Haus: 0 = Nacht, 1 = voller Tag */
  tag = 1;
  tagFarbe = new THREE.Color(1, 1, 1);
  /** Materialien, die nachts leuchten (Fenster, Laternen). */
  leuchtend: { mat: THREE.MeshLambertMaterial; staerke: number }[] = [];
  private letzteStunde = -1;

  constructor(private szene: THREE.Scene, private bauer: Bauer, renderer: THREE.WebGLRenderer) {
    this.kuppel = new THREE.Mesh(
      new THREE.SphereGeometry(900, 40, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { oben: { value: new THREE.Color() }, horizont: { value: new THREE.Color() }, sonne: { value: new THREE.Color() }, richtung: { value: this.richtung }, nacht: { value: 0 }, zeit: { value: 0 }, wo: { value: wolkenbild(renderer) }, menge: { value: jahreszeit() === 'winter' ? 0.6 : jahreszeit() === 'herbst' ? 0.5 : 0.42 } },
        vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: /* glsl */ `varying vec3 v; uniform vec3 oben, horizont, sonne, richtung; uniform float nacht, zeit, menge; uniform sampler2D wo;
          float z(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
          float dichte(vec2 p){ return texture2D(wo,p+vec2(zeit*.00045,zeit*.0002)).r*.78+texture2D(wo,p*3.1-vec2(zeit*.0007,0.)).g*.22; }
          void main(){ vec3 d = normalize(v); float h = clamp(d.y,0.,1.); vec3 S=normalize(richtung);
            // Verlauf: am Horizont heller Dunst, nach oben rasch tiefer; um die Sonne ein weiter, heller Hof
            vec3 c = mix(horizont, oben, 1.-pow(1.-h,3.4)); float s = max(dot(d,S),0.); float dunst=pow(1.-h,9.);
            c = mix(c, horizont*1.12+vec3(.03), dunst*.65*(1.-nacht));
            c += sonne*(pow(s,5.)*.16+pow(s,40.)*.3+pow(s,400.)*.8)*mix(1.,.3,nacht)*(1.-h*.4);
            vec3 schein=sonne*smoothstep(.99955,.99975,s)*mix(30.,2.4,nacht);
            if(d.y>.012){ // Haufenwolken: klare Ränder, helle Sonnenseite, graublaue Unterseite, zum Horizont hin im Dunst
              vec2 p=d.xz/(d.y+.16)*.2; float n=dichte(p), g=.83-menge*.62; float w=smoothstep(g-.035,g+.085,n)*smoothstep(.012,.10,d.y);
              float n2=dichte(p+S.xz*.02); float hell=clamp(.50+(n-n2)*7.,0.,1.); float dick=smoothstep(g,g+.26,n);
              vec3 schatten=mix(horizont,oben,.42)*mix(.80,.55,dick), licht=mix(vec3(1.),sonne,.45)*mix(1.38,.14,nacht);
              vec3 wf=mix(schatten,licht,hell*(1.-dick*.35)); wf+=sonne*pow(s,10.)*.5*(1.-dick)*(1.-nacht*.8);
              wf=mix(wf,horizont*1.1,pow(1.-h,6.)*.8); c=mix(c,wf,w*.96); schein*=1.-w; }
            c+=schein; vec3 q = floor(d*210.); float st = step(.9972, z(q)) * nacht * smoothstep(.08,.4,d.y); c += st*(.35+.65*z(q+1.))*.8;
            gl_FragColor = vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.kuppel.renderOrder = 0.9; this.kuppel.frustumCulled = false; this.kuppel.name = 'himmel';
    szene.add(this.kuppel, this.hemi, this.sonne, this.sonne.target);
    szene.fog = new THREE.Fog(0xffffff, 24, 640); // Dunst beginnt schon nah: Die Ferne wird heller und blauer
    const s = this.sonne;
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
    Object.assign(s.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 240 });
    s.shadow.bias = -0.0004; s.shadow.normalBias = 0.045; s.shadow.radius = 2.4;
    if (jahreszeit() === 'winter') this.baueSchnee();
    this.setze();
  }

  private baueSchnee() {
    const n = 1400, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 50 - 25; p[i * 3 + 1] = Math.random() * 22; p[i * 3 + 2] = Math.random() * 50 - 25; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!, v = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.4, 'rgba(255,255,255,.7)'); v.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = v; x.fillRect(0, 0, 32, 32);
    const m = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.09, transparent: true, depthWrite: false, opacity: 0.85 });
    // Flocken fallen im Shader, damit die CPU nichts zu tun hat
    m.onBeforeCompile = (s) => { s.uniforms.uZeit = gemeinsam.uZeit; s.vertexShader = 'uniform float uZeit;\n' + s.vertexShader.replace('#include <begin_vertex>', 'float k=fract(position.x*7.31+position.z*3.17); vec3 transformed=position; vec3 mw=modelMatrix[3].xyz; transformed.y=mod(position.y-uZeit*(.9+k*.7)-mw.y,22.); transformed.x=mod(position.x+sin(uZeit*(.5+k)+k*40.)*.7-mw.x,50.)-25.; transformed.z=mod(position.z+cos(uZeit*(.4+k)+k*30.)*.5-mw.z,50.)-25.;'); };
    this.schnee = new THREE.Points(g, m); this.schnee.frustumCulled = false; this.szene.add(this.schnee);
  }

  /** Farben zur aktuellen Stunde einstellen. */
  setze() {
    const h = stunde();
    this.letzteStunde = h;
    let i = 0;
    while (i < TABELLE.length - 2 && TABELLE[i + 1].h <= h) i++;
    const a = TABELLE[i], b = TABELLE[i + 1], t = THREE.MathUtils.clamp((h - a.h) / (b.h - a.h), 0, 1);
    const mix = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), t), zahl = (x: number, y: number) => x + (y - x) * t;
    const u = this.kuppel.material.uniforms, hor = mix(a.horizont, b.horizont), oben = mix(a.oben, b.oben), sf = mix(a.sonne, b.sonne);
    u.oben.value.copy(oben); u.horizont.value.copy(hor); u.sonne.value.copy(sf);
    this.nacht = zahl(a.nacht, b.nacht); u.nacht.value = this.nacht;
    (this.szene.fog as THREE.Fog).color.copy(hor).lerp(oben, 0.2);
    // Sonnenbahn: Osten (+x) über Süden (+z) nach Westen (-x); nachts steht der Mond im Süden
    const tag = h > 6 && h < 20, w = tag ? ((h - 6) / 14) * Math.PI : 1.15;
    this.richtung.set(Math.cos(w), Math.max(0.26, Math.sin(w) * 0.95), 0.62 * Math.sin(w) - 0.12).normalize();
    this.sonne.color.copy(sf); this.sonne.intensity = zahl(a.staerke, b.staerke); this.sonne.shadow.intensity = 1 - 0.45 * this.nacht;
    this.hemi.color.copy(mix(a.hemiOben, b.hemiOben)); this.hemi.groundColor.copy(mix(a.hemiUnten, b.hemiUnten)); this.hemi.intensity = zahl(a.hemi, b.hemi);
    if (jahreszeit() === 'winter') this.hemi.groundColor.lerp(new THREE.Color(0xdfe8f2), 0.45 * (1 - this.nacht));
    for (const l of this.leuchtend) l.mat.emissiveIntensity = l.staerke * this.nacht;
    // Lampen sind heller als Weiß (die Bildkette lässt sie überstrahlen), abends deutlich
    this.bauer.material.leucht.color.setScalar(2.6 + 4.4 * this.nacht);
    // Werte für die Innenräume, Fenster und fernen Bäume
    this.tag = 1 - this.nacht * 0.96; this.tagFarbe.setRGB(1, 1, 1).lerp(hor, 0.35).multiplyScalar(1.05);
    gemeinsam.uHimmelF.value.copy(hor).lerp(oben, 0.25).multiplyScalar(1.02); gemeinsam.uNacht.value = this.nacht;
    gemeinsam.uSonneR.value.copy(this.richtung); gemeinsam.uSonneF.value.copy(sf).multiplyScalar(1.35 * Math.max(0, 1 - this.nacht * 1.6));
    gemeinsam.uBaumL.value.copy(sf).multiplyScalar(this.sonne.intensity * 0.12).add(this.hemi.color.clone().lerp(this.hemi.groundColor, 0.3).multiplyScalar(this.hemi.intensity * 0.3));
  }

  update(_dt: number, zeit: number, pos: THREE.Vector3, innen: boolean) {
    if (Math.abs(stunde() - this.letzteStunde) > 0.05) this.setze();
    if (this.nacht > 0.05 && ++this.lampenUhr % 12 === 0) naechsteLampen(pos);
    // Schattenkamera rastet im Texelraster ein, damit Kanten nicht flimmern
    const r = this.richtung, q = new THREE.Vector3(0, 1, 0).cross(r).normalize(), o = r.clone().cross(q), T = 88 / this.sonne.shadow.mapSize.x * 8;
    const a = Math.round(pos.dot(q) / T) * T, b = Math.round(pos.dot(o) / T) * T, c = Math.round(pos.dot(r) / 4) * 4;
    const p = q.multiplyScalar(a).addScaledVector(o, b).addScaledVector(r, c);
    this.sonne.target.position.copy(p); this.sonne.position.copy(p).addScaledVector(r, 120);
    this.kuppel.position.set(pos.x, 0, pos.z); this.kuppel.material.uniforms.zeit.value = zeit; gemeinsam.uZeit.value = zeit;
    if (this.schnee) { this.schnee.visible = !innen; this.schnee.position.set(pos.x, Math.max(0, pos.y - 4), pos.z); }
  }
}
