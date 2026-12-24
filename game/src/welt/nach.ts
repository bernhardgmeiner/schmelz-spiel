// Bildkette nach dem Zeichnen der Szene: Die Welt wird mit vollem Helligkeitsumfang in ein
// Zwischenbild gezeichnet. Danach kommen Kontaktschatten (halbe Auflösung), Lichthöfe um
// Lampen und Fenster, eine sanft nachgeführte Belichtung, die Tonwertkurve, Kantenglättung
// und leichte Schärfung. Ohne Zwischenbild (ältere Tablets und Handys, niedrige Stufe)
// zeichnet die Szene direkt auf den Bildschirm, mit derselben Tonwertkurve im Material.

import * as THREE from 'three';

/**
 * Tonwertkurve wie bei einer Kamera: AgX (Troy Sobotka, Näherung nach Benjamin Wrensch) mit
 * etwas mehr Kontrast, danach Weißpunkt anheben (weiße Wände bleiben weiß), Lichter eine Spur
 * warm, Schatten kühl. Eingang: lineares Licht, Ausgang: lineare Bildschirmfarbe.
 */
export const BILDTON = /* glsl */ `
vec3 bildtonRoh(vec3 c){
  const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 MI=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c=M*(c*2.); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
  vec3 x2=c*c, x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  c=pow(max(c,0.),vec3(1.22)); c=MI*c;
  float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12);
  c=(c-.012)/.905; c=mix(c,.9+.1*(1.-2./(exp((c-.9)*20.)+1.)),step(.9,c)); // Weißpunkt, oben weich auslaufend
  c*=mix(vec3(.97,1.,1.045),vec3(1.012,1.,.975),smoothstep(.12,.7,l));
  return clamp(c,0.,1.);
}
vec3 bildton(vec3 c){ return pow(bildtonRoh(c),vec3(2.2)); }`;

/** Trägt die Tonwertkurve in die Materialien ein (für das direkte Zeichnen). Vor dem ersten Bild aufrufen. */
export function bildtonEinrichten(renderer: THREE.WebGLRenderer) {
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, BILDTON + '\nvec3 CustomToneMapping( vec3 color ) { return bildton( color * toneMappingExposure ); }');
  renderer.toneMapping = THREE.CustomToneMapping;
}

/** Vorab-Probe auf einer Wegwerf-Zeichenfläche: Kann dieses Gerät in Gleitkomma-Bilder zeichnen? Danach richtet sich, ob die Zeichenfläche ihre eigene Kantenglättung braucht. */
export function bildketteMoeglich(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch { return false; }
}

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
/** Liest die nachgeführte Belichtung einmal je Ecke statt für jeden Bildpunkt */
const VS_BEL = 'varying vec2 vUv; varying float vBel; uniform sampler2D tBel; uniform float uBel; void main(){ vUv=uv; vBel=uBel*texture2D(tBel,vec2(.5)).r; gl_Position=vec4(position.xy,0.,1.); }';
const KOPF = 'precision highp float; varying vec2 vUv;\n';
/** Tiefe in Metern, halbe Auflösung: Die Kontaktschatten lesen dann aus einem kleinen Bild */
const TIEF_FS = KOPF + /* glsl */ `uniform sampler2D tTiefe; uniform float uNah, uFern;
void main(){ float d=texture2D(tTiefe,vUv).x; float z=d*2.-1.; gl_FragColor=vec4(d>=.99999?1e4:2.*uNah*uFern/(uFern+uNah-z*(uFern-uNah)),0.,0.,1.); }`;
/** Kontaktschatten: Wie viel der Halbkugel über dem Punkt ist von naher Geometrie verdeckt? Zweiter Wert: Tiefe fürs Glätten */
const AO_FS = KOPF + /* glsl */ `uniform sampler2D tZ; uniform vec2 uPx, uPr; uniform float uRadius;
vec3 ort(vec2 uv){ float z=textureLod(tZ,uv,0.).x; return vec3((uv*2.-1.)*z/uPr,-z); }
void main(){ float z0=textureLod(tZ,vUv,0.).x; if(z0>300.){ gl_FragColor=vec4(1.,z0,0.,1.); return; }
  vec3 p=ort(vUv); vec3 px=ort(vUv+vec2(uPx.x,0.))-p, mx=p-ort(vUv-vec2(uPx.x,0.)), py=ort(vUv+vec2(0.,uPx.y))-p, my=p-ort(vUv-vec2(0.,uPx.y));
  vec3 dx=abs(px.z)<abs(mx.z)?px:mx, dy=abs(py.z)<abs(my.z)?py:my; vec3 n=normalize(cross(dx,dy));
  float w=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; float rad=uRadius*min(1.,z0*.3+.2);
  vec3 t=normalize(cross(n,vec3(.31,.72,.62))); vec3 b=cross(n,t); float s=0.;
  for(int i=0;i<PROBEN;i++){ float fi=(float(i)+.5)/float(PROBEN); float a=w+fi*6.2832*2.618; float r=sqrt(fi);
    vec3 q=p+(t*cos(a)*r+b*sin(a)*r+n*(sqrt(1.-fi*.85)*(1.-r)*.9+.06))*rad; vec2 uv=(q.xy*uPr/-q.z)*.5+.5;
    float z=textureLod(tZ,uv,0.).x; float diff=-q.z-z; s+=step(.02*rad+.006,diff)*smoothstep(0.,1.,rad/(abs(z0-z)+1e-4)); }
  gl_FragColor=vec4(1.-s/float(PROBEN),z0,0.,1.); }`;
/** Glätten in einer Richtung, ohne über Kanten zu wischen (zweimal: waagrecht, senkrecht) */
const WEICH_FS = KOPF + /* glsl */ `uniform sampler2D tAo; uniform vec2 uPx;
void main(){ vec2 m=texture2D(tAo,vUv).rg; float s=0., g=0.; for(int i=-2;i<=2;i++){ vec2 a=texture2D(tAo,vUv+float(i)*uPx).rg; float w=1./(1.+abs(a.g-m.g)*40./max(m.g*.2,.2)); s+=a.r*w; g+=w; } gl_FragColor=vec4(s/g,m.g,0.,1.); }`;
/** Was heller ist als Weiß, strahlt über: Lampen, Fenster, Glanzlichter */
const HELL_FS = 'precision highp float; varying vec2 vUv; varying float vBel;\n' + /* glsl */ `uniform sampler2D tBild; uniform vec2 uPx;
void main(){ vec3 c=vec3(0.); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec3 a=min(texture2D(tBild,vUv+(vec2(x,y)-.5)*uPx*2.).rgb*vBel,vec3(12.)); float l=max(a.r,max(a.g,a.b)); c+=a*smoothstep(1.25,2.6,l); } gl_FragColor=vec4(c*.25,1.); }`;
const KLEIN_FS = KOPF + /* glsl */ `uniform sampler2D tBild; uniform vec2 uPx;
void main(){ vec3 c=texture2D(tBild,vUv).rgb*4.; c+=texture2D(tBild,vUv+uPx*vec2(-1.,-1.)).rgb+texture2D(tBild,vUv+uPx*vec2(1.,-1.)).rgb+texture2D(tBild,vUv+uPx*vec2(-1.,1.)).rgb+texture2D(tBild,vUv+uPx*vec2(1.,1.)).rgb; gl_FragColor=vec4(c/8.,1.); }`;
/** Belichtungsmessung: mittlere Helligkeit (logarithmisch), grob über das Bild verteilt */
const MESS_FS = KOPF + /* glsl */ `uniform sampler2D tBild; uniform vec2 uPx;
void main(){ float s=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec3 c=texture2D(tBild,vUv+(vec2(x,y)-1.5)*uPx).rgb; s+=log2(clamp(dot(c,vec3(.2126,.7152,.0722)),.004,6.)); } gl_FragColor=vec4(s/16.,0.,0.,1.); }`;
/** Belichtung wie das Auge langsam nachführen. Gleicht nur einen Teil aus: Dunkle Räume bleiben dunkler als helle. */
const BEL_FS = KOPF + /* glsl */ `uniform sampler2D tMess, tAlt; uniform float uBel, uRate, uNeu, uMax;
void main(){ float s=0., g=0.; for(int y=0;y<8;y++) for(int x=0;x<16;x++){ vec2 u=(vec2(x,y)+.5)/vec2(16.,8.); vec2 d=(u-vec2(.5,.45))*vec2(1.,.8); float w=1.-.75*smoothstep(.1,.5,length(d)); s+=texture2D(tMess,u).r*w; g+=w; }
  float mittel=exp2(s/g)*uBel; float ziel=clamp(pow(.25/max(mittel,1e-4),.62),.62,uMax); float alt=texture2D(tAlt,vec2(.5)).r;
  float r=uRate*(abs(log2(ziel/max(alt,1e-3)))>.8?4.:1.); gl_FragColor=vec4(uNeu>.5?ziel:mix(alt,ziel,clamp(r,0.,1.)),0.,0.,1.); }`;
/**
 * Letzter Schritt, alles in einem Durchgang über das volle Bild: Kantenglättung (FXAA, gerechnet auf
 * gestauchten Helligkeiten, damit auch Kanten gegen Lampen und Himmel glatt werden), Schärfung der
 * Flächen, Kontaktschatten, Lichthöfe, Tonwert, Randabdunklung, feines Rauschen gegen Farbstufen.
 */
const ENDE_FS = 'precision highp float; varying vec2 vUv; varying float vBel;\n' + /* glsl */ `uniform sampler2D tBild, tAo, tB1, tB2, tB3; uniform vec2 uPx; uniform float uAo, uBloom, uVig, uScharf;
${BILDTON}
const vec3 L=vec3(.2126,.7152,.0722);
vec3 lies(vec2 u){ vec3 c=texture2D(tBild,u).rgb*vBel; return c/(1.+dot(c,L)); }
float lu(vec3 c){ return sqrt(dot(c,L)); }
void main(){ vec3 m=lies(vUv); float lm=lu(m);
  vec3 nw=lies(vUv+uPx*vec2(-1.,1.)), ne=lies(vUv+uPx*vec2(1.,1.)), sw=lies(vUv+uPx*vec2(-1.,-1.)), se=lies(vUv+uPx*vec2(1.,-1.));
  float lnw=lu(nw), lne=lu(ne), lsw=lu(sw), lse=lu(se);
  float lmin=min(lm,min(min(lnw,lne),min(lsw,lse))), lmax=max(lm,max(max(lnw,lne),max(lsw,lse))); vec3 c;
  if(lmax-lmin<max(.03,lmax*.1)){ c=max(m+(m-(nw+ne+sw+se)*.25)*uScharf,0.); }
  else { vec2 dir=vec2(-((lnw+lne)-(lsw+lse)),(lnw+lsw)-(lne+lse)); float red=max((lnw+lne+lsw+lse)*.03125,.0078125); float rc=1./(min(abs(dir.x),abs(dir.y))+red);
    dir=clamp(dir*rc,-8.,8.)*uPx; vec3 a=.5*(lies(vUv+dir*(1./3.-.5))+lies(vUv+dir*(2./3.-.5))); vec3 b2=a*.5+.25*(lies(vUv-dir*.5)+lies(vUv+dir*.5));
    float lb=lu(b2); c=(lb<lmin||lb>lmax)?a:b2; }
  c/=max(1.-dot(c,L),.02); // Stauchung zurücknehmen
  #ifdef MIT_AO
  float ao=mix(1.,texture2D(tAo,vUv).r,uAo); ao=mix(ao,1.,smoothstep(.9,2.6,dot(c,L))*.7); // direkt besonnte Flächen und Lampen bleiben hell
  c*=ao*mix(vec3(.90,.95,1.04),vec3(1.),ao); // Schatten in den Fugen leicht kühl
  #endif
  #ifdef MIT_BLOOM
  c+=(texture2D(tB1,vUv).rgb*.45+texture2D(tB2,vUv).rgb*.33+texture2D(tB3,vUv).rgb*.22)*uBloom;
  #endif
  c=bildtonRoh(c);
  vec2 v=vUv-.5; c*=1.-uVig*smoothstep(.3,1.,dot(v,v)*2.);
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(c,1.); }`;

type Ziel = THREE.WebGLRenderTarget;
type Zeichne = (szene: THREE.Object3D, kamera: THREE.Camera) => void;

export class Nach {
  /** Kann die Grafikkarte in ein Bild mit vollem Helligkeitsumfang zeichnen? */
  readonly moeglich: boolean;
  /** 0 = direkt zeichnen (wie ohne Bildkette), 1 = ohne Kontaktschatten, 2 = alles */
  stufe = 2;
  /** Grundbelichtung: stellt das Spiel je nach Ort und Tageszeit ein */
  belichtung = 1;
  /** Wie weit die Automatik ein dunkles Bild höchstens aufhellt (nachts im Freien wenig, sonst wird die Nacht zum Tag) */
  hoechstens = 2.1;
  /** Schärfung: mehr, wenn das Bild kleiner gerechnet und dann vergrößert wird */
  schaerfe = 0.3;
  /** Die Szene wird um diesen Faktor kleiner gerechnet und im letzten Schritt auf volle Größe gebracht: Das bezahlt die Kette. */
  massstab = 1;
  private glatt: boolean;
  private ziel!: Ziel; private z!: Ziel; private ao!: Ziel; private ao2!: Ziel; private b: Ziel[] = []; private mess!: Ziel; private bel: Ziel[] = [];
  private k = new THREE.Camera(); private s = new THREE.Scene(); private netz!: THREE.Mesh;
  private mTief!: THREE.ShaderMaterial; private mAo!: THREE.ShaderMaterial; private mWeich!: THREE.ShaderMaterial; private mHell!: THREE.ShaderMaterial; private mKlein!: THREE.ShaderMaterial; private mMess!: THREE.ShaderMaterial; private mBel!: THREE.ShaderMaterial;
  private mEnde: THREE.ShaderMaterial[] = [];
  private gr = new THREE.Vector2(); private uhr = 0; private neu = true;

  /** zeichne = das ursprüngliche renderer.render */
  constructor(private r: THREE.WebGLRenderer, private zeichne: Zeichne) {
    this.glatt = !!r.getContext().getContextAttributes()?.antialias;
    this.moeglich = this.baue();
  }

  /** Läuft die Bildkette? Ohne eingebaute Kantenglättung der Zeichenfläche auch in der niedrigen Stufe (ohne Schatten und Lichthöfe). */
  get an() { return this.moeglich && (this.stufe > 0 || !this.glatt); }

  private baue(): boolean {
    const r = this.r, gl = r.getContext();
    if (!r.capabilities.isWebGL2) return false;
    // R11F_G11F_B10F ist halb so groß wie RGBA16F, braucht aber die Erweiterung für Gleitkomma-Ziele
    const voll = r.extensions.has('EXT_color_buffer_float'), halb = voll || r.extensions.has('EXT_color_buffer_half_float');
    if (!halb) return false;
    const m = (f: string, u: Record<string, unknown>, defines: Record<string, unknown> = {}, vs = VS) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: f, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) });
    const hdr: THREE.RenderTargetOptions = voll ? { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : { type: THREE.HalfFloatType };
    const ohne = { depthBuffer: false, generateMipmaps: false };
    try {
      this.ziel = new THREE.WebGLRenderTarget(4, 4, { ...hdr, generateMipmaps: false, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
      r.setRenderTarget(this.ziel);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      r.setRenderTarget(null);
      if (!ok) { this.ziel.dispose(); return false; }
    } catch { return false; }
    const eins: THREE.RenderTargetOptions = { ...ohne, type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.z = new THREE.WebGLRenderTarget(4, 4, eins);
    const zwei: THREE.RenderTargetOptions = { ...ohne, type: THREE.HalfFloatType, format: THREE.RGFormat };
    this.ao = new THREE.WebGLRenderTarget(4, 4, zwei); this.ao2 = new THREE.WebGLRenderTarget(4, 4, zwei);
    this.b = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, { ...ohne, ...hdr }));
    this.mess = new THREE.WebGLRenderTarget(16, 8, eins); this.bel = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, eins));
    this.mTief = m(TIEF_FS, { tTiefe: null, uNah: 0.1, uFern: 1000 });
    this.mAo = m(AO_FS, { tZ: null, uPx: new THREE.Vector2(), uPr: new THREE.Vector2(), uRadius: 0.5 }, { PROBEN: 8 });
    this.mWeich = m(WEICH_FS, { tAo: null, uPx: new THREE.Vector2() });
    this.mHell = m(HELL_FS, { tBild: null, tBel: null, uPx: new THREE.Vector2(), uBel: 1 }, {}, VS_BEL);
    this.mKlein = m(KLEIN_FS, { tBild: null, uPx: new THREE.Vector2() });
    this.mMess = m(MESS_FS, { tBild: null, uPx: new THREE.Vector2() });
    this.mBel = m(BEL_FS, { tMess: null, tAlt: null, uBel: 1, uRate: 0, uNeu: 1, uMax: 2.1 });
    // drei Fassungen: nur Tonwert · mit Lichthöfen · mit Lichthöfen und Kontaktschatten
    this.mEnde = [{}, { MIT_BLOOM: '' }, { MIT_BLOOM: '', MIT_AO: '' }].map((d) => m(ENDE_FS, { tBild: null, tAo: null, tB1: null, tB2: null, tB3: null, tBel: null, uPx: new THREE.Vector2(), uAo: 1, uBloom: 0.16, uBel: 1, uVig: 0.1, uScharf: 0.3 }, d, VS_BEL));
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mAo); this.netz.frustumCulled = false; this.s.add(this.netz);
    return true;
  }

  private lauf(mat: THREE.ShaderMaterial, ziel: Ziel | null) { this.netz.material = mat; this.r.setRenderTarget(ziel); this.zeichne(this.s, this.k); }

  /** Meldet alle Programme an (Szene in der Fassung fürs Zwischenbild und die Schritte der Bildkette), damit sie beim Laden gemeinsam übersetzt werden. */
  bereite(szene: THREE.Object3D, kamera: THREE.Camera) {
    const r = this.r;
    if (!this.an) { r.compile(szene, kamera); return; }
    r.setRenderTarget(this.ziel); r.compile(szene, kamera); r.setRenderTarget(null);
    for (const m of [this.mTief, this.mAo, this.mWeich, this.mHell, this.mKlein, this.mMess, this.mBel, ...this.mEnde]) { this.netz.material = m; r.compile(this.s, this.k); }
  }

  render(szene: THREE.Object3D, kamera: THREE.Camera) {
    const r = this.r;
    if (!this.an) { r.toneMappingExposure = this.belichtung; this.zeichne(szene, kamera); return; }
    const jetzt = performance.now(), dt = Math.min(0.1, (jetzt - this.uhr) / 1000); this.uhr = jetzt;
    const st = this.stufe, k = kamera as THREE.PerspectiveCamera;
    r.getDrawingBufferSize(this.gr); const w = Math.max(2, Math.round(this.gr.x * this.massstab)), h = Math.max(2, Math.round(this.gr.y * this.massstab)), w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2);
    if (this.ziel.width !== w || this.ziel.height !== h) {
      this.ziel.setSize(w, h); this.z.setSize(w2, h2); this.ao.setSize(w2, h2); this.ao2.setSize(w2, h2);
      this.b.forEach((b, i) => b.setSize(Math.max(1, w2 >> (i + 1)), Math.max(1, h2 >> (i + 1))));
    }
    const zaehlen = r.info.autoReset; r.info.autoReset = false; r.info.reset(); // die Zählung soll die Szene zeigen, nicht den letzten Schritt
    r.setRenderTarget(this.ziel); this.zeichne(szene, kamera);
    const bild = this.ziel.texture;
    // Belichtung messen und nachführen
    this.mMess.uniforms.tBild.value = bild; this.mMess.uniforms.uPx.value.set(1 / 64, 1 / 32); this.lauf(this.mMess, this.mess);
    const u = this.mBel.uniforms; u.tMess.value = this.mess.texture; u.tAlt.value = this.bel[0].texture; u.uBel.value = this.belichtung; u.uMax.value = this.hoechstens; u.uRate.value = 1 - Math.exp(-dt / 0.55); u.uNeu.value = this.neu ? 1 : 0; this.neu = false;
    this.lauf(this.mBel, this.bel[1]); this.bel.reverse();
    const bel = this.bel[0].texture;
    if (st > 1 && k.isPerspectiveCamera) {
      const t = this.mTief.uniforms; t.tTiefe.value = this.ziel.depthTexture; t.uNah.value = k.near; t.uFern.value = k.far; this.lauf(this.mTief, this.z);
      const a = this.mAo.uniforms; a.tZ.value = this.z.texture; a.uPr.value.set(k.projectionMatrix.elements[0], k.projectionMatrix.elements[5]); a.uPx.value.set(1 / w2, 1 / h2);
      this.lauf(this.mAo, this.ao);
      const v = this.mWeich.uniforms; v.tAo.value = this.ao.texture; v.uPx.value.set(1 / w2, 0); this.lauf(this.mWeich, this.ao2);
      v.tAo.value = this.ao2.texture; v.uPx.value.set(0, 1 / h2); this.lauf(this.mWeich, this.ao);
    }
    if (st > 0) {
      const hl = this.mHell.uniforms; hl.tBild.value = bild; hl.tBel.value = bel; hl.uBel.value = this.belichtung; hl.uPx.value.set(1 / w, 1 / h); this.lauf(this.mHell, this.b[0]);
      for (let i = 1; i < 3; i++) { this.mKlein.uniforms.tBild.value = this.b[i - 1].texture; this.mKlein.uniforms.uPx.value.set(1 / this.b[i - 1].width, 1 / this.b[i - 1].height); this.lauf(this.mKlein, this.b[i]); }
    }
    const ende = this.mEnde[st > 1 && k.isPerspectiveCamera ? 2 : st > 0 ? 1 : 0], e = ende.uniforms;
    e.tBild.value = bild; e.tAo.value = this.ao.texture; e.tB1.value = this.b[0].texture; e.tB2.value = this.b[1].texture; e.tB3.value = this.b[2].texture; e.tBel.value = bel; e.uBel.value = this.belichtung; e.uPx.value.set(1 / w, 1 / h); e.uScharf.value = this.schaerfe;
    this.lauf(ende, null);
    r.info.autoReset = zaehlen;
  }
}
