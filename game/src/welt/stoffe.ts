// Oberflächen: Beton, Linoleum, Holz, Akustikdecke, Rasen ... Grundmuster rechnet
// die Grafikkarte beim Laden selbst aus, Fotomaterialien aus public/stoffe ersetzen sie. Dazu kommt das
// vorberechnete Raumlicht (siehe licht.ts) und die Spiegelung in glatten Böden.

import { ABEND } from '../kern/stueck';
import * as THREE from 'three';
import { jahreszeit, stand } from '../kern/stand';
import { KARTE } from './masse';

/** Nummer = Ebene im Texturstapel. Zweiter Wert: Kachelgröße in Metern. */
export const STOFFE = {
  glatt: [0, 1.5], beton: [1, 2.4], lino: [2, 3], holz: [3, 1.2], akustik: [4, 1.6], raster: [5, 1.24], putz: [6, 2],
  gewebe: [7, 0.5], gras: [8, 3], tartan: [9, 1.6], pflaster: [10, 2], metall: [11, 0.8], rinde: [12, 1], erde: [13, 2], parkett: [14, 2], fliesen: [15, 1.2],
  asphalt: [16, 3], kies: [17, 1.5], ziegel: [18, 3], /** dichtes Heckenlaub: Blätter in vier Schichten übereinander */ laub: [19, 0.72],
  /** Schnee hat keine eigene Ebene: Er liest das Korn vom Putz, Wellen und Mulden kommen aus dem Bild der Gebrauchsspuren */ schnee: [20, 2],
  /** Bücher haben auch keine Ebene: buchLesen druckt Titel, Zierlinien und Signaturschild auf den Rücken. uv = (Nummer + Lage quer, Höhe in Metern), Höhe -1 = unbedruckt */ buch: [21, 1],
} as const;
export type Stoff = keyof typeof STOFFE;
export const stoffNr = (s: Stoff) => STOFFE[s][0];
const KACHEL = Object.values(STOFFE).map((s) => s[1]);
const EBENEN = KACHEL.length - 2; // ohne Schnee und Bücher
/** Für diese Stoffe gibt es Fotos (gebaut mit werkzeuge/material/packe.cjs). */
const FOTOS: Stoff[] = ['beton', 'holz', 'putz', 'gewebe', 'gras', 'pflaster', 'metall', 'rinde', 'erde', 'parkett', 'asphalt', 'kies', 'ziegel'];

const MUSTER = /* glsl */ `
precision highp float; precision highp int;
uniform int art; uniform float px; varying vec2 vUv;
float z(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*97.31); }
// kachelbares Rauschen: P = Wiederholung
float r(vec2 p, float P){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,P), b=mod(i+1.,P);
  return mix(mix(z(a),z(vec2(b.x,a.y)),f.x), mix(z(vec2(a.x,b.y)),z(b),f.x), f.y); }
float fbm(vec2 u, float P){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*r(u*P+float(i)*17., P); P*=2.; a*=.5; } return s; }
float fleck(vec2 u, float P, float gr, float menge){ vec2 g=u*P, i=floor(g), f=fract(g); float m=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), q=mod(i+o,P); float a=z(q+3.1); if(a>menge) continue; vec2 c=o+.2+.6*vec2(z(q),z(q+7.7)); float rad=gr*(.4+.6*z(q+1.3)); m=max(m, 1.-smoothstep(rad*.7,rad,length(f-c))); } return m; }
float fuge(float x, float n, float b){ float f=abs(fract(x*n+.5)-.5)/n; return 1.-smoothstep(b*.5,b,f); }
// Höhe, Helligkeit (0.5 = neutral), Glanz
vec3 m(vec2 u){
  float n=fbm(u,4.), f=r(u*128.,128.), h=.5, c=.5, g=0.;
  if(art==0){ h=.5+.05*fbm(u,24.); c=.47+.06*n; g=.28; }
  else if(art==1){ float wol=fbm(u,3.); float por=fleck(u,34.,.2,.28); float anker=0.; vec2 q=abs(fract(u*2.)-.5); anker=1.-smoothstep(.016,.021,length(q-vec2(.25,.0)));
    float brett=fuge(u.y,2.,.0022)+.6*fuge(u.x,1.,.0022); h=.5+.12*fbm(u,12.)-.25*por-.7*anker-.3*brett; c=.42+.16*wol-.07*por-.24*anker-.09*brett; g=.1; }
  else if(art==2){ float kr=smoothstep(.72,.78,r(vec2(u.x*6.+n*2.,u.y*90.),90.))*smoothstep(.55,.75,r(u*5.+9.,5.)); h=.5+.02*f+.06*fbm(u,7.); c=.455+.06*n+.03*f-.02*kr; g=.62+.25*fbm(u+.3,5.)-.25*kr; }
  else if(art==3){ float w=fbm(vec2(u.x*.5,u.y),4.); float ma=r(vec2(u.x*3.+w*2.,u.y*46.+w*9.),256.); float fein=r(vec2(u.x*10.,u.y*190.),256.); h=.5+.12*ma+.1*fein; c=.36+.18*ma+.1*fein; g=.34; }
  else if(art==4){ float l=max(fleck(u,64.,.26,.6),fleck(u+.37,96.,.22,.5)); h=.6-.35*l+.04*f; c=.51-.15*l+.02*n; g=0.; }
  else if(art==5){ float ra=max(fuge(u.x,2.,.012),fuge(u.y,2.,.012)); float l=fleck(u,72.,.24,.45); h=.5-.25*l+.5*ra; c=.5-.13*l+.03*n; c=mix(c,.53,ra); vec2 k=abs(fract(u*2.)-.5); c-=.1*smoothstep(.455,.475,max(k.x,k.y))*(1.-ra); g=.05; }
  else if(art==6){ h=.5+.4*fbm(u,30.); c=.455+.07*n+.04*fbm(u,40.); g=.02; }
  else if(art==7){ float w=sin(u.x*6.2832*60.)*sin(u.y*6.2832*60.); h=.5+.25*w+.1*f; c=.44+.05*w+.09*n; g=0.; }
  else if(art==8){ float ha=r(vec2(u.x*150.,u.y*46.),256.)*.6+r(vec2(u.x*70.+n*6.,u.y*150.),256.)*.4; h=.3+.6*ha; c=.24+.38*ha+.16*(fbm(u,5.)-.5); g=0.; }
  else if(art==9){ float k=r(u*180.,180.)*.5+r(u*90.,90.)*.5; h=.5+.5*k; c=.36+.2*k+.1*(n-.5); c+=.1*fleck(u,110.,.3,.1); g=0.; }
  else if(art==10){ vec2 q=u*vec2(5.,10.); q.x+=.5*mod(floor(q.y),2.); vec2 i=mod(floor(q),vec2(5.,10.)), e=abs(fract(q)-.5); float fu=max(smoothstep(.468,.49,e.x),smoothstep(.44,.475,e.y)); h=.6+.12*fbm(u,30.)-.5*fu; c=.41+.12*z(i+2.)+.08*f+.05*(n-.5)-.2*fu; g=.03; }
  else if(art==11){ float s=r(vec2(u.x*3.,u.y*220.),256.); h=.5+.06*s; c=.46+.06*s; g=.6; }
  else if(art==12){ float s=r(vec2(u.x*18.+n*5.,u.y*4.),64.); h=s; c=.22+.42*s; g=0.; }
  else if(art==13){ float k=fbm(u,24.); h=k; c=.3+.34*k+.12*fleck(u,40.,.35,.3); g=0.; }
  else if(art==14){ float y=u.y*16., i=floor(y); float xo=u.x*2.+z(vec2(i,4.)); float br=z(vec2(mod(floor(xo),2.),i)); float ma=r(vec2(u.x*5.+br*30.,u.y*120.),256.); float fu=max(smoothstep(.47,.5,abs(fract(y)-.5)),smoothstep(.494,.5,abs(fract(xo)-.5))); h=.5+.08*ma-.25*fu; c=.38+.13*br+.1*ma-.16*fu; g=.5; }
  else if(art==19){ // Blätter: je Schicht ein versetztes Gitter, das oberste Blatt gewinnt
    h=.04; c=.10; for(int s=0;s<4;s++){ float P=s==0?17.:s==1?19.:s==2?20.:18.; vec2 q=u*P+float(s)*vec2(3.37,7.13), i=floor(q), f=fract(q); float unten=float(s)*.2;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), k=mod(i+o,P)+float(s)*31.; vec2 d=f-o-.5-.55*(vec2(z(k),z(k+5.3))-.5); float w=6.2832*z(k+9.1), gr=.5+.28*z(k+2.7); d=vec2(d.x*cos(w)+d.y*sin(w),d.y*cos(w)-d.x*sin(w))/gr;
        float br=.5*(1.-d.x*d.x)*(1.-.25*d.x), a=abs(d.y); if(abs(d.x)<1.&&a<br){ float ho=unten+.13*z(k+4.4)+.10*(1.-a/br)+.05*d.x; if(ho>h){ h=ho; float rippe=1.-smoothstep(.015,.05,a), seite=smoothstep(.75,.95,abs(sin((d.x+a*.8)*15.)))*.5;
          c=(.17+.13*float(s))*(.78+.5*z(k+6.6))*(.86+.22*step(0.,d.y))*(.8+.2*smoothstep(0.,.25,1.-a/br))+.05*rippe+.018*seite; g=.16+.1*z(k+1.9); } } } }
    h=clamp(h,0.,1.); }
  else if(art>15){ float k=r(u*180.,180.); h=k; c=.4+.18*k+.06*(n-.5); }
  else { vec2 q=u*8.; float fu=max(smoothstep(.47,.49,abs(fract(q.x)-.5)),smoothstep(.47,.49,abs(fract(q.y)-.5))); h=.6-.4*fu; c=.49+.03*z(mod(floor(q),8.))-.12*fu; g=.7*(1.-fu); }
  return vec3(h,c,g);
}
void main(){ gl_FragColor=vec4(m(vUv),1.); }`;
/**
 * Gebrauchsspuren: zwei kachelbare Bilder (512 px), die die Grafikkarte einmal beim Laden rechnet.
 * art 0: weiche Wolken · Regenläufer (senkrecht) · Scheuerstreifen (waagrecht) · Flecken. art 1, Schnee: Neigung x, Neigung z, Höhe, Körnung.
 */
const SPUREN_PX = 512;
const SPUREN = /* glsl */ `precision highp float; precision highp int; uniform int art; varying vec2 vUv;
float z(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*97.31); }
float r(vec2 p, vec2 P){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,P), b=mod(i+1.,P); return mix(mix(z(a),z(vec2(b.x,a.y)),f.x),mix(z(vec2(a.x,b.y)),z(b),f.x),f.y); }
float fbm(vec2 u, float P, float o){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*r(u*P+o+float(i)*17., vec2(P)); P*=2.; a*=.5; } return s; }
float hoehe(vec2 u){ float w=fbm(u,4.,3.); return .62*w+.26*fbm(u+vec2(w*.12,0.),9.,31.)+.12*fbm(u,26.,7.); }
void main(){ vec2 u=vUv;
  if(art==0){
    float wolke=(fbm(u,3.,0.)-.485)*1.7+.5;
    float lauf=r(vec2(u.x*47.,u.y*3.),vec2(47.,3.))*.5+r(vec2(u.x*21.+5.,u.y*2.),vec2(21.,2.))*.35+r(vec2(u.x*120.,u.y*5.),vec2(120.,5.))*.15;
    float strich=smoothstep(.70,.86,r(vec2(u.x*7.,u.y*96.),vec2(7.,96.)))*smoothstep(.45,.7,r(u*vec2(5.,11.)+9.,vec2(5.,11.)))+.6*smoothstep(.76,.9,r(vec2(u.x*17.+3.,u.y*170.),vec2(17.,170.)))*smoothstep(.5,.7,r(u*9.+2.,vec2(9.)));
    float fleck=smoothstep(.56,.74,fbm(u,11.,5.))*smoothstep(.42,.6,fbm(u,4.,40.));
    gl_FragColor=clamp(vec4(wolke,lauf,strich,fleck),0.,1.);
  } else { float e=1./512., h=hoehe(u); vec2 d=vec2(hoehe(u+vec2(e,0.))-h,hoehe(u+vec2(0.,e))-h)/e;
    gl_FragColor=clamp(vec4(.5+d*.12,(h-.485)*1.7+.5,r(u*256.,vec2(256.))),0.,1.); }
}`;
/** Gebrauchsspuren mit der Adresse …?ohnespuren abschaltbar, zum Vergleichen */
const OHNE_SPUREN = new URLSearchParams(location.search).has('ohnespuren');
/** Spuren und Schneerelief kosten zwei Texturzugriffe je Bildpunkt; in der niedrigen Stufe aus. */
export const spurenAn = (an: boolean) => { gemeinsam.uSpuren.value.set(an && !OHNE_SPUREN ? 1 : 0, an ? 1 : 0); };

/** Zweiter Schritt: aus Höhen werden Neigungen. Rechnet das Muster nicht dreimal und übersetzt sich darum viel schneller. */
const NEIGUNG = /* glsl */ `varying vec2 vUv; uniform float px; uniform int art; uniform sampler2D roh;
void main(){ vec3 a=texture2D(roh,vUv).xyz; float e=1./px; float s=art==8||art==12?1.6:1.; vec2 d=vec2(texture2D(roh,vUv+vec2(e,0.)).x-a.x, texture2D(roh,vUv+vec2(0.,e)).x-a.x)*3.2*s;
  gl_FragColor=vec4(clamp(a.y,0.,1.), .5-clamp(d.x,-.5,.5), .5-clamp(d.y,-.5,.5), clamp(a.z,0.,1.)); }`;

/** Wartet, bis die Grafikkarte alle angemeldeten Programme übersetzt hat (sie macht das gleichzeitig). */
export async function programmeFertig(renderer: THREE.WebGLRenderer, melde?: (anteil: number) => void) {
  const liste = () => (renderer.info.programs ?? []) as unknown as { isReady?: () => boolean }[], ende = performance.now() + 40000;
  for (;;) {
    const l = liste(), fertig = l.filter((p) => !p.isReady || p.isReady()).length; melde?.(fertig / Math.max(1, l.length));
    if (fertig === l.length || performance.now() > ende) return;
    await new Promise((r) => setTimeout(r, 25));
  }
}

/** Legt ein Bild in den Stapel. teil 0 = Farbe, 1 = Neigung und Glanz. Bei Beton und Pflaster bleiben Ankerlöcher und Fugen des Grundmusters sichtbar. */
const LEGEN = /* glsl */ `varying vec2 vUv; uniform int teil; uniform float foto, misch; uniform sampler2D muster, bild;
void main(){ vec4 a=texture2D(muster,vUv);
  if(teil==0){ vec3 g=sqrt(vec3(a.r*.5)); if(foto>.5){ vec3 f=texture2D(bild,vUv).rgb; g=f*mix(1.,sqrt(a.r/.47),misch); } gl_FragColor=vec4(g,1.); }
  else { vec4 g=a; if(foto>.5){ vec3 f=texture2D(bild,vUv).rgb; g=vec4(0.,f.rg+(a.gb-.5)*misch,f.b); } gl_FragColor=g; } }`;

/** Reihenfolge beim Nachladen: zuerst, was man am Start vor Augen hat */
const FEIN_ZUERST: Stoff[] = ['pflaster', 'gras', 'asphalt', 'rinde', 'putz', 'beton', 'parkett', 'holz', 'kies', 'erde', 'ziegel', 'gewebe', 'metall'];
let feiner: ((weiter: () => Promise<void>) => Promise<void>) | null = null;
/** Holt die feinen Oberflächen nach. weiter wartet vor jedem Bild auf einen ruhigen Moment */
export async function verfeinereStoffe(weiter: () => Promise<void>) { const f = feiner; feiner = null; await f?.(weiter); }

/** Zwei Bildstapel im Grafikspeicher: Farbe (Verhältnis zum Mittel, v = sqrt(x / 4)) und Neigung mit Glanz. */
async function baueStapel(renderer: THREE.WebGLRenderer, melde: (a: number) => void): Promise<[THREE.Texture, THREE.Texture]> {
  // Handys, Tablets, Rechner mit höchstens 4 GB und die niedrige Stufe bekommen die halbe Kantenlänge und laden dafür eigene, kleinere Bilder (werkzeuge/material/klein.cjs). Der Stapel in voller Größe belegt 213 MB, der halbe 53
  const klein = matchMedia('(pointer: coarse)').matches || stand.einst.qualitaet === 'niedrig' || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4, px = klein ? 512 : 1024;
  // Bilder abseits des Hauptfadens auspacken (createImageBitmap), sonst hält jedes den Aufbau beim Hochladen auf
  const lader = new THREE.TextureLoader(), wickle = (t: THREE.Texture) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 1; t.needsUpdate = true; return t; };
  let da = 0;
  // Alle fangen mit den kleinen Bildern an (1,2 statt 4,9 MB). Wo der Stapel größer ist, kommen die feinen nach, während man schon geht
  const hol = (n: string) => holBild(n, '512/').finally(() => melde(++da / (FOTOS.length * 2)));
  const holBild = async (n: string, ordner: string): Promise<THREE.Texture> => {
    const adr = `${import.meta.env.BASE_URL}stoffe/${ordner}${n}.webp`;
    try {
      const a = await fetch(adr); if (!a.ok) throw new Error(String(a.status));
      return wickle(new THREE.Texture(await createImageBitmap(await a.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) as unknown as HTMLImageElement));
    } catch { return wickle(await lader.loadAsync(adr)); }
  };
  const fotos = new Map<number, Promise<[THREE.Texture, THREE.Texture] | null>>(FOTOS.map((s) => [stoffNr(s), Promise.all([hol(`${s}-f`), hol(`${s}-n`)]).catch(() => null)]));
  const flach = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const;
  const rohZiel = new THREE.WebGLRenderTarget(px, px, { ...flach, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), ziel = new THREE.WebGLRenderTarget(px, px, flach);
  const stapel = [0, 1].map(() => {
    const s = new THREE.WebGLArrayRenderTarget(px, px, EBENEN, { depthBuffer: false }), t = s.texture;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.generateMipmaps = false;
    return s;
  });
  const uniforms = { art: { value: 0 }, px: { value: px }, roh: { value: rohZiel.texture }, muster: { value: ziel.texture }, bild: { value: null as THREE.Texture | null }, teil: { value: 0 }, foto: { value: 0 }, misch: { value: 0 } };
  const fest = { uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false };
  const flaeche = new THREE.PlaneGeometry(2, 2), k = new THREE.Camera();
  const szeneMit = (fragmentShader: string) => { const n = new THREE.Mesh(flaeche, new THREE.ShaderMaterial({ ...fest, fragmentShader })), s = new THREE.Scene(); n.frustumCulled = false; s.add(n); return { s, mat: n.material }; };
  const eins = szeneMit(MUSTER), zwei = szeneMit(NEIGUNG), drei = szeneMit(LEGEN), vier = szeneMit(SPUREN), vorher = renderer.getRenderTarget();
  renderer.setRenderTarget(rohZiel); renderer.compile(eins.s, k); renderer.setRenderTarget(ziel); renderer.compile(zwei.s, k); renderer.compile(drei.s, k); renderer.compile(vier.s, k); renderer.setRenderTarget(vorher);
  await programmeFertig(renderer);
  const spuren = new THREE.WebGLArrayRenderTarget(SPUREN_PX, SPUREN_PX, 2, { depthBuffer: false });
  { const t = spuren.texture, davor = renderer.getRenderTarget(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    for (let i = 0; i < 2; i++) { uniforms.art.value = i; if (i) t.generateMipmaps = true; renderer.setRenderTarget(spuren, i); renderer.render(vier.s, k); }
    renderer.setRenderTarget(davor); gemeinsam.uSpur.value = t; }
  const lege = (i: number, f: (THREE.Texture | null)[] | null | undefined) => {
    uniforms.art.value = i; uniforms.foto.value = f ? 1 : 0; uniforms.misch.value = i === stoffNr('beton') ? 0.8 : i === stoffNr('pflaster') ? 1 : 0;
    const davor = renderer.getRenderTarget();
    renderer.setRenderTarget(rohZiel); renderer.render(eins.s, k);
    renderer.setRenderTarget(ziel); renderer.render(zwei.s, k);
    stapel.forEach((s, teil) => {
      if (f && !f[teil]) return;
      uniforms.teil.value = teil; uniforms.bild.value = f ? f[teil] : null;
      renderer.setRenderTarget(s, i); renderer.render(drei.s, k);
    });
    renderer.setRenderTarget(davor);
    f?.forEach((t) => t?.dispose());
  };
  for (let i = 0; i < EBENEN; i++) { const f = await fotos.get(i); if (i === EBENEN - 1) stapel.forEach((s) => { s.texture.generateMipmaps = true; }); /* erst wenn alle Ebenen liegen */ lege(i, f); }
  vier.mat.dispose();
  const weg = () => { ziel.dispose(); rohZiel.dispose(); [eins, zwei, drei].forEach((x) => x.mat.dispose()); flaeche.dispose(); };
  if (klein) weg(); else {
    // Nur die feinste Ebene wird getauscht, die gröberen stimmen schon. Je Schritt ein Bild, damit kein Ruck entsteht
    stapel.forEach((s) => { s.texture.generateMipmaps = false; });
    feiner = async (weiter) => {
      for (const s of FEIN_ZUERST) for (const teil of [0, 1]) {
        try { const t = await holBild(`${s}-${teil ? 'n' : 'f'}`, ''); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; await weiter(); lege(stoffNr(s), teil ? [null, t] : [t, null]); } catch { /* dann bleibt das grobe Bild */ }
      }
      weg();
    };
  }
  return [stapel[0].texture, stapel[1].texture];
}

// ---------- Gemeinsame Werte für alle Materialien ----------
/** Bereich des Raumlicht-Gitters in Metern */
export const GITTER = { min: new THREE.Vector3(-34.4, -1.6, -12.8), zelle: 0.4, nx: 172, ny: 34, nz: 242 };
const leer3d = () => { const t = new THREE.Data3DTexture(new Uint8Array([150, 150, 150, 255]), 1, 1, 1); t.needsUpdate = true; return t; };
const leer2d = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
export const gemeinsam = {
  uFarbe: { value: null as THREE.Texture | null },
  uStapel: { value: null as THREE.Texture | null },
  uL0: { value: leer3d() as THREE.Data3DTexture },
  uL1: { value: leer3d() as THREE.Data3DTexture },
  uBoden: { value: leer2d() as THREE.Texture },
  /** Gebrauchsspuren und Schneerelief (siehe SPUREN) */
  uSpur: { value: null as THREE.Texture | null },
  /** x: Gebrauchsspuren an, y: Schneerelief an */
  uSpuren: { value: new THREE.Vector2(+!OHNE_SPUREN, 1) },
  /** Wo wächst Gras? (weiß = Rasen, schwarz = Weg, Platz, Haus; siehe Maske in karte.ts) */
  uMaske: { value: leer2d() as THREE.Texture },
  uGMin: { value: GITTER.min },
  uGGr: { value: new THREE.Vector3(GITTER.nx, GITTER.ny, GITTER.nz).multiplyScalar(GITTER.zelle) },
  uSpiegelAn: { value: 1 },
  /** Das vorige Bild samt Tiefe und Blick: Glatte Böden suchen darin, was sich in ihnen spiegelt (siehe spiegelBild). uVorAn = Bildnummer, 0 = aus */
  tVor: { value: null as THREE.Texture | null },
  tVorZ: { value: null as THREE.Texture | null },
  uVorVP: { value: new THREE.Matrix4() },
  uVorAn: { value: 0 },
  uHimmelF: { value: new THREE.Color(0xbfd8ea) },
  uZeit: { value: 0 },
  /** 0 = Tag, 1 = Nacht */
  uNacht: { value: 0 },
  /** Mittleres Licht auf Baumkronen (für die fernen Bäume) */
  uBaumL: { value: new THREE.Color(1, 1, 1) },
  /** Richtung zur Sonne und ihre Farbe (schwarz = keine Sonnenflecken) */
  uSonneR: { value: new THREE.Vector3(0.4, 0.7, 0.5) },
  uSonneF: { value: new THREE.Color(0, 0, 0) },
  /** Die nächsten Laternen: Ort und Stärke */
  uLampen: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 0)) },
  /** Der offene Abend: wie hell die drei Teile jedes Raums sind, in der Reihenfolge von RAEUME (spiel/abendstoff.ts) */
  uAbend: { value: Array.from({ length: 4 }, () => new THREE.Vector3(1, 1, 1)) },
};

/** Alle Lampen im Freien (Ort, Stärke). Der Himmel sucht laufend die acht nächsten aus. */
export const LAMPEN: THREE.Vector4[] = [];
export function naechsteLampen(p: THREE.Vector3) {
  const ab = (l: THREE.Vector4) => Math.hypot(l.x - p.x, l.z - p.z) - (l.w > 1.5 ? 25 : l.w > 1.2 ? 12 : 0), l = [...LAMPEN].sort((a, b) => ab(a) - ab(b)), ziel = gemeinsam.uLampen.value;
  const grenze = l.length > ziel.length ? ab(l[ziel.length]) : 1e9; // die fernste blendet weich aus
  ziel.forEach((z, i) => { if (l[i]) z.copy(l[i]).setW(l[i].w * THREE.MathUtils.clamp((grenze - ab(l[i])) / 9, 0, 1)); else z.set(0, -99, 0, 0); });
}
/**
 * Schräge Flächen (Boden, Gang) lesen die Oberflächen mehrfach, damit sie nicht verschwimmen. Auf schwachen Grafikkarten kostet das
 * ein Sechstel der Bildzeit: niedrige Stufe einfach, mittlere doppelt, hohe vierfach. Ohne neue Programme und ohne neues Hochladen umstellbar.
 */
export function oberflaechenSchaerfe(renderer: THREE.WebGLRenderer, stufe: number) {
  const gl = renderer.getContext() as WebGL2RenderingContext, ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (!ext) return;
  for (const t of [gemeinsam.uFarbe.value, gemeinsam.uStapel.value]) {
    const roh = t && (renderer.properties.get(t) as { __webglTexture?: WebGLTexture }).__webglTexture; if (!roh) continue;
    renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, roh); gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min([1, 2, 4][stufe] ?? 4, renderer.capabilities.getMaxAnisotropy()));
  }
  renderer.state.unbindTexture();
}
/** melde: geladener Anteil von 0 bis 1 */
export async function ladeStoffe(renderer: THREE.WebGLRenderer, melde: (a: number) => void = () => {}) { [gemeinsam.uFarbe.value, gemeinsam.uStapel.value] = await baueStapel(renderer, melde); }

/**
 * Weicher Schatten: Proben auf einer Scheibe, die sich je Bildpunkt und je Bild anders dreht. Die zeitliche Glättung
 * macht daraus einen gleichmäßigen Halbschatten ohne Treppen. Nur an Schattenkanten wird voll gefiltert, abgewandte
 * Flächen gar nicht. Der Himmel gibt die Bildnummer in den Nachkommastellen von shadow.radius mit (ganzer Teil = Radius in Texeln).
 */
export function schattenFilter() {
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  // Schilder, Plakate, Gesichter: Die Szene wird kleiner gerechnet als gezeigt, die Bilder wählen ihre Verkleinerung aber nach der kleinen Größe. Etwas schärfer lesen gleicht das aus.
  C.map_fragment = C.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, - 0.7 )');
  const neu = /* glsl */ `
			if ( shadowRadius < 1.0 ) { // niedrige Stufe: vier Proben, dazwischen gemischt. Ohne zeitliche Glättung gäbe die gedrehte Scheibe nur Körner
				vec2 t = vec2( 1.0 ) / shadowMapSize, q = shadowCoord.xy * shadowMapSize - 0.5, f = smoothstep( 0.0, 1.0, fract( q ) ), g = ( floor( q ) + 0.5 ) * t;
				shadow = mix( mix( texture2DCompare( shadowMap, g, shadowCoord.z ), texture2DCompare( shadowMap, g + vec2( t.x, 0.0 ), shadowCoord.z ), f.x ), mix( texture2DCompare( shadowMap, g + vec2( 0.0, t.y ), shadowCoord.z ), texture2DCompare( shadowMap, g + t, shadowCoord.z ), f.x ), f.y );
			} else {
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize; vec2 uv = shadowCoord.xy; vec2 e = texelSize * floor( shadowRadius );
			float w = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + fract( shadowRadius ) * 16.0 * vec2( 5.588, 3.167 ), vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832;
			vec2 e1 = vec2( cos( w ), sin( w ) ) * e * 1.2, e2 = vec2( -e1.y, e1.x ); // auch die Vorprobe dreht sich mit, sonst entstehen Klötzchen im Raster des Schattenbilds
			float ecken = texture2DCompare( shadowMap, uv - e1, shadowCoord.z ) + texture2DCompare( shadowMap, uv + e1, shadowCoord.z ) + texture2DCompare( shadowMap, uv - e2, shadowCoord.z ) + texture2DCompare( shadowMap, uv + e2, shadowCoord.z ) + texture2DCompare( shadowMap, uv, shadowCoord.z );
			if ( ecken < 0.01 || ecken > 4.99 ) shadow = ecken * 0.2; else {
				shadow = 0.0; w += 0.6;
				for ( int i = 0; i < 6; i ++ ) { float a = w + float( i ) * 2.39996; shadow += texture2DCompare( shadowMap, uv + vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + 0.5 ) / 6.0 ) * e * 1.25, shadowCoord.z ); }
				shadow = ( shadow + ecken * 0.4 ) / 8.0; }
			}
			vec2 zumRand = abs( shadowCoord.xy - 0.5 ) * 2.0; shadow = mix( shadow, 1.0, smoothstep( 0.9, 1.0, max( zumRand.x, zumRand.y ) ) );
`;
  // Ohne Ableitungen lesen (das Schattenbild hat keine Verkleinerungen): Mit texture2D darf Direct3D die Verzweigungen nicht überspringen
  // und liest für jeden Bildpunkt immer alle 22 Proben. Das war fast die halbe Zeit der Szene.
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )');
  const a = C.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = C.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
  if (a > 0 && b > a) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a) + '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\n' + neu + '\n\t\t' + C.shadowmap_pars_fragment.slice(b);
  // Zwei Schattenbilder für die Sonne (Festes und Bewegliches, siehe Himmel): Das erste Licht nimmt den dunkleren Wert aus beiden, das zweite hat keine Helligkeit
  const alt = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
  if (alt.test(C.lights_fragment_begin)) C.lights_fragment_begin = C.lights_fragment_begin.replace(alt, /* glsl */ `
		#if UNROLLED_LOOP_INDEX == 0
		// Schatten haben eine Sichtweite um die Kamera und blenden davor weich aus. Sonst steht der Rand des Schattenbilds als scharfe Kante auf Häusern und
		// wandert beim Gehen mit. Gemessen quer zur Sonne (so weit reicht das Bild, siehe WEITE in himmel.ts) und in gerader Linie
		vec3 schQuer = geometryPosition - directLight.direction * dot( geometryPosition, directLight.direction );
		// Beim Blick von oben (erkennbar am größeren shadowBias, siehe Himmel.vonOben) deckt das Schattenbild den ganzen Ausschnitt ab
		float schFern = directionalLightShadow.shadowBias < - 0.0006 ? 0.0 : max( smoothstep( 30.0, 41.0, length( schQuer ) ), smoothstep( 48.0, 66.0, length( geometryPosition ) ) );
		if ( directLight.visible && receiveShadow && directionalLightShadow.shadowIntensity > 0.0 && schFern < 1.0 && dot( geometryNormal, directLight.direction ) > 0.0 ) {
			float sch = getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
			#if NUM_DIR_LIGHT_SHADOWS > 1
			if ( directionalLightShadows[ 1 ].shadowIntensity > 0.0 ) sch = min( sch, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 1 ] ) );
			#endif
			directLight.color *= mix( sch, 1.0, schFern );
		}
		#endif`);
}

export interface Spiegel { /** 0 = wie berechnet, darüber mehr Unterschied zwischen hellen und dunklen Stellen */ uKontrast: { value: number }; uWuerfel: { value: THREE.Texture | null }; uKMin: { value: THREE.Vector3 }; uKMax: { value: THREE.Vector3 }; uKPos: { value: THREE.Vector3 } }

export const LATERNEN_GLSL = /* glsl */ `
uniform vec4 uLampen[8];
// Warmes Licht der Laternen
vec3 laternen(vec3 p, vec3 n){ float s=0.; for(int i=0;i<8;i++){ vec4 l=uLampen[i]; if(l.w<.01) continue; vec3 d=l.xyz-p; float q=dot(d,d), r=l.w>1.5?9000.:l.w>1.2?1700.:260.; if(q>r) continue; float f=1.-q/r; s+=l.w*max(dot(n,d)/sqrt(q)*.8+.2,0.)*f*f/(1.+q*(l.w>1.5?.0006:l.w>1.2?.008:.05)); } return vec3(1.,.70,.40)*s; }
`;
/**
 * Der offene Abend (kern/stueck.ts): Vier Räume beginnen finster, jede gelöste Aufgabe macht ein Drittel davon hell. Die Reihenfolge ist die von
 * RAEUME in spiel/abendstoff.ts. Im Finstern bleiben ein Rest vom Gang bei der Tür, Nachtblau von den Fenstern und ein kleines Licht:
 * die Leselampe in der Bibliothek, der Bildschirm am Pult im Klassenzimmer, in den Sälen oben das grüne Notlicht über der Tür.
 * abendRaum gibt die Nummer des Raums oder -1, abendTuer den Abstand zur Tür (in der Bibliothek zur schrägen Türseite).
 */
const ABEND_GLSL = /* glsl */ `
uniform vec3 uAbend[4];
const vec3 aVon[4]=vec3[4](vec3(21.73,.1,-.1),vec3(13.94,.1,23.9),vec3(-21.3,8.1,9.92),vec3(-12.2,8.1,37.22)), aBis[4]=vec3[4](vec3(34.2,4.3,7.4),vec3(21.3,4.3,36.6),vec3(-13.94,12.1,19.88),vec3(6.5,12.1,43.8));
const vec3 aTuer[4]=vec3[4](vec3(21.73,1.3,3.4),vec3(13.94,1.3,30.),vec3(-13.94,9.3,18.2),vec3(-3.3,9.3,37.22)), aLicht[4]=vec3[4](vec3(24.15,1.62,1.5),vec3(19.9,1.3,35.2),vec3(-14.35,10.75,18.2),vec3(-3.3,10.75,37.65)), aTon[4]=vec3[4](vec3(.62,.36,.14),vec3(.16,.24,.36),vec3(.04,.34,.16),vec3(.04,.34,.16));
const vec2 aLampe[12]=vec2[12](vec2(25.2,3.4),vec2(28.5,3.4),vec2(31.8,3.4), vec2(17.,25.9),vec2(17.,30.3),vec2(17.,34.6), vec2(-19.6,12.4),vec2(-17.5,18.2),vec2(-15.2,12.4), vec2(-10.6,40.),vec2(-6.6,40.),vec2(.6,40.));
int abendRaum(vec3 p){ for(int i=0;i<4;i++) if(all(greaterThan(p,aVon[i]))&&all(lessThan(p,aBis[i]))) return i; return -1; }
float abendTuer(int r,vec3 p){ return r==0?p.x-21.73-max(0.,abs(p.z-3.4)-.9):max(0.,distance(p,aTuer[r])-.55); }
vec3 abendTeile(int r,vec3 p){ vec3 q; for(int k=0;k<3;k++){ vec2 e=p.xz-aLampe[r*3+k]; if(r==0) e.y=0.; q[k]=dot(e,e); } return q; }
float abendHell(int r,vec3 p){ vec3 u=uAbend[r], q=abendTeile(r,p), w=exp(-(q-min(q.x,min(q.y,q.z)))/4.); return min(1.,dot(w,u)/dot(w,vec3(1.))+.05*dot(u,vec3(1.))); }
vec3 abendLicht(vec3 p, vec3 n, vec3 l){
  int r=abendRaum(p); if(r<0) return l; float d=abendTuer(r,p); if(d<0.) return l;
  float h=abendHell(r,p), rest=1.-h; if(rest<.001) return l; vec3 a=aLicht[r]-p; float q=dot(a,a);
  return l*h+rest*(l*(.008+.5*exp(-d*1.1))*vec3(1.,.93,.82)+vec3(.006,.0098,.019)*(1.+.7*n.y)+aTon[r]*(max(dot(n,a)/sqrt(q),0.)+.12)/(1.+q*2.6)*exp(-q*.12));
}
`;
const KOPF_F = /* glsl */ `
precision highp sampler3D; precision highp sampler2DArray;
uniform sampler2DArray uFarbe, uStapel, uSpur; uniform vec2 uSpuren; const float uKachel[${EBENEN}]=float[](${KACHEL.slice(0, EBENEN).map((k) => k.toFixed(3)).join(',')}); uniform sampler3D uL0, uL1; uniform sampler2D uBoden, uMaske; uniform vec3 uGMin, uGGr, uHimmelF, uSonneR, uSonneF; uniform float uSpiegelAn, uNacht;
${LATERNEN_GLSL}#ifdef SPIEGEL
uniform samplerCube uWuerfel; uniform vec3 uKMin, uKMax, uKPos; uniform float uKontrast; uniform sampler2D tVor, tVorZ; uniform mat4 uVorVP; uniform float uVorAn;
// Spiegelung im Boden aus dem vorigen Bild: Der Strahl geht in wachsenden Schritten vom Boden weg, bis er hinter etwas Sichtbarem verschwindet.
// Gibt Farbe und Deckung zurück; wo nichts gefunden wird (außerhalb des Bildes, verdeckt), bleibt das vorberechnete Raumbild.
vec4 spiegelBild(vec3 p, vec3 R){
  float w=fract(52.9829189*fract(dot(gl_FragCoord.xy+uVorAn*vec2(5.588,3.167),vec2(.06711056,.00583715)))), t=.05, vor=0.; vec2 uv; bool da=false;
  vec4 A=uVorVP*vec4(p,1.), B=uVorVP*vec4(R,0.);
  for(int i=0;i<13;i++){ float s=.07+t*.36; vor=t; t+=s*(i==0?w+.15:1.); vec4 c=A+B*t; if(c.w<.1) break; uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break;
    float d=c.w-textureLod(tVorZ,uv,0.).x; if(d>.012*c.w){ if(d<s*1.1+.22) da=true; else continue; break; } }
  if(!da) return vec4(0.);
  for(int i=0;i<4;i++){ float m=(vor+t)*.5; vec4 c=A+B*m; vec2 q=c.xy/c.w*.5+.5; if(c.w>textureLod(tVorZ,q,0.).x){ t=m; uv=q; } else vor=m; }
  vec2 e=min(uv,1.-uv); return vec4(min(textureLod(tVor,uv,0.).rgb,vec3(6.)),smoothstep(0.,.07,min(e.x,e.y))*smoothstep(9.,5.,t)); }
#endif
varying vec3 vWP; varying vec3 vWN; varying vec2 vS; flat varying float vStoff; varying float vDrin;
#ifdef TRAUFE
varying vec2 vKante;
#endif
vec4 gTex, gDruck=vec4(0.); vec3 gN, gFarbe; float gSchnee=0.;
${ABEND ? ABEND_GLSL : ''}vec3 raumlicht(vec3 p, vec3 n){ vec3 q=(p+n*.24-uGMin)/uGGr; vec3 a=texture(uL0,q).rgb; a*=a*3.; vec3 d=texture(uL1,q).rgb*2.-1.; a*=max(.12,1.+1.7*dot(d,n)); vec3 li=pow(a+.003,vec3(.84))*1.08; return ${ABEND ? 'abendLicht(p,n,li)' : 'li'}; } // leichte Kurve: Ecken unter den Galerien bleiben lesbar, das Licht behält sein Gefälle
// Lesen ohne Ableitungen, wo eine Verzweigung davorsteht: Sonst liest Direct3D auch dann, wenn der Zweig gar nicht gilt. gStufe = Meter je Bildpunkt, logarithmisch.
float gStufe;
vec3 fern3(vec2 u,float ebene,float mass,float plus){ return textureLod(uFarbe,vec3(u,ebene),max(0.,gStufe+log2(float(textureSize(uFarbe,0).x)*mass)+plus)).rgb; }
vec4 spur(vec2 p,float ebene,float meter){ return textureLod(uSpur,vec3(p/meter,ebene),max(0.,gStufe+log2(${SPUREN_PX.toFixed(1)}/meter))); }
#ifdef SPUREN
// Eine gepflegte Schule, aber keine sterile: Wolken im Putz, Regenläufer unter Fensterbänken, ein dunklerer Fuß, ungleiche Platten. Man soll es spüren, nicht als Schmutz sehen.
void gebrauch(int i){
  bool matt=i==0||i==1||i==6; vec4 a=spur(vS+vec2(0.,vWP.x*.13+vWP.z*.09),0.,8.7); float f=1.;
  #ifdef SPIEGEL
  if(abs(vWN.y)<.5){ float h=mod(vWP.y-.3,4.); f+=(a.r-.5)*(matt?.10:.05); if(matt&&h<.75){ float s=spur(vS,0.,1.9).b; f*=1.-.20*s*smoothstep(.09,.13,h)*smoothstep(.75,.2,h)-.06*smoothstep(.4,.08,h)*a.r; } }
  else if(vWN.y>.5){
    if(i==2){ // Linoleum: gegossene Schlieren und Körner, verschweißte Bahnen von zwei Metern, schwarze Absatzstriche
      float n1=smoothstep(-5.2,-8.,gStufe), korn=texture(uSpur,vec3(vS/.37,0.)).r-.5, zug=texture(uSpur,vec3(vS.x/.55,vS.y/2.3,0.)).r-.5; f+=(korn*.16+zug*.13)*mix(.25,1.,n1);
      float bahn=vS.x/2., q=abs(fract(bahn)-.5)*2., br=exp2(gStufe); f+=(fract(sin(floor(bahn+.5)*78.23)*437.5)-.5)*.045; float naht=1.-smoothstep(.0018,.0018+br*1.5,abs(q-0.)); f-=naht*.20*min(1.,.0036/max(br,.0036)*1.2); gTex.a*=1.-.5*naht;
      vec4 ab=texture(uSpur,vec3(vS.yx/1.27+.37,0.)); f-=.30*smoothstep(.60,.80,ab.b)*n1*step(.52,a.r+.1*korn); }
    vec4 b=spur(vS.yx,0.,3.3); f+=(a.r-.5)*.09-.05*b.a; gTex.a*=clamp(1.08+(a.r-.5)*1.3-.35*b.b-.25*b.a,.5,1.4); }
  #else
  if(abs(vWN.y)<.5){
    f+=(a.r-.5)*(matt?.23:.08);
    if(matt){ float nass=smoothstep(1.25,-.1,vWP.y+(a.r-.5)*1.3); f*=1.-.27*nass*nass;
      #ifdef TRAUFE
      if(vKante.x<4.&&vKante.x>-.02){ float l=spur(vec2(vS.x,vS.y*.4),0.,3.1).g, m=smoothstep(1.12,.92,abs(vKante.y)); f*=1.-(.24*smoothstep(0.,.34,l-.40-vKante.x*mix(.30,.12,a.r))*smoothstep(3.2,.2,vKante.x)*(.35+a.r)+.05*exp(-vKante.x*5.))*m; }
      #endif
    }
  } else if(vWN.y>.5){
    vec4 b=spur(vS.yx,0.,3.7); f+=(a.r-.5)*.20-.13*b.a;
    if(i==10){ vec2 q=vS*vec2(2.5,5.); q.x+=.5*mod(floor(q.y),2.); q=mod(floor(q),97.); float t=fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); f*=1.+(t-.5)*.15*smoothstep(-3.2,-4.6,gStufe); gFarbe*=mix(vec3(1.),gFarbe,.2+.4*a.r); }
  }
  #endif
  gFarbe*=f; gFarbe*=mix(vec3(1.),vec3(1.02,1.,.95),clamp((1.-f)*4.,0.,1.));
}
#endif
#ifdef WINTER
void schneeLesen(){
  vec4 g=spur(vWP.xz,1.,9.3), k=spur(vWP.zx,1.,1.7); float h=g.b*.62+k.b*.38;
  gFarbe*=mix(vec3(.84,.89,.97),vec3(1.05,1.045,1.03),smoothstep(.22,.72,h)); gFarbe*=.96+.08*k.a;
  if(vWN.y>.7) gN=normalize(gN-vec3((g.r-.5)*.55+(k.g-.5)*.42,0.,(g.g-.5)*.55+(k.r-.5)*.42));
  #ifdef TRAMPEL
  float gm=textureLod(uMaske,(vWP.xz+330.)/660.,0.).r; if(gm<.97){ float e=smoothstep(.80,.30,gm+(h-.5)*.8); gFarbe=mix(gFarbe,vec3(.60,.565,.51)*(.72+.5*k.b),e*.62); } // zertretener, grauer Schnee am Wegrand
  #endif
}
#endif
float rk(float v,float a,float b,float w){ return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v)); }
// Trifft die Sonne diesen Punkt durch ein Fenster? (Fensterlagen wie in innen.ts und moebel.ts)
float sonnenfleck(vec3 p, vec3 n){
  float nl=dot(n,uSonneR); if(nl<.02||uSonneF.r+uSonneF.g<.01) return 0.;
  vec3 d=uSonneR; float a=abs(p.x), s=0.;
  if(a<13.7&&p.z>9.&&p.z<37.&&p.y<7.95){ // Oberlicht über dem Atrium
    float w=.03+.018*(9.4-p.y); vec3 h=p+d*((9.4-p.y)/d.y), u=p+d*((7.9-p.y)/d.y);
    s=rk(h.x,-3.6,3.6,w)*rk(h.z,18.,31.,w)*rk(u.x,-3.7,3.7,w)*rk(u.z,17.9,31.1,w);
    float m=abs(fract((h.z-18.)/1.625+.5)-.5)*1.625; s*=smoothstep(.03,.06+w,m)*smoothstep(.03,.06+w,abs(h.x));
    if(p.y<3.95){ vec3 g=p+d*((4.1-p.y)/d.y); s*=rk(g.x,-8.9,8.9,w)*rk(g.z,12.6,31.4,w); }
  } else if(a>14.&&a<21.15&&p.z>9.9&&p.z<36.6&&p.y<11.9){ // Fensterband der Räume
    float sx=sign(p.x); if(d.x*sx>.05){ float t=(21.2-a)/abs(d.x), w=.025+.02*t; vec3 h=p+d*t; float y0=p.y<4.1?.3:p.y<8.1?4.3:8.3; float z0=10., z1=22.5, n0=4.;
      if(p.z>23.2){ z0=24.; z1=36.5; if(p.x>0.&&p.y>4.1&&p.y<8.1){ if(p.z<29.8){ z1=29.6; n0=2.; } else { z0=30.; n0=2.; } } }
      float f=(z1-z0)/n0, q=fract((h.z-z0)/f)*f; s=rk(h.y-y0,.99,2.91,w)*rk(h.z,z0,z1,w)*rk(q,.33,f*.5-.05,w)+rk(h.y-y0,.99,2.91,w)*rk(h.z,z0,z1,w)*rk(q,f*.5+.05,f-.33,w); s*=1.-.9*rk(h.y-y0,2.36,2.42,w); } }
  else if(p.z>57.&&p.z<82.8&&a<9.8&&d.z>.05){ // Glaswand des Turnsaals im Süden
    float t=(82.85-p.z)/d.z, w=.02+.012*t; vec3 h=p+d*t; float q=abs(fract(h.x*.5)-.5)*2.; s=rk(h.y,.3,3.9,w)*rk(h.x,-9.8,9.8,w)*smoothstep(.06,.1+w,1.-q)*(1.-.8*rk(h.y,1.38,1.46,w)); }
  return s*nl; }
#ifdef SPIEGEL
float bz(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*97.31); }
void buchLesen(){
  gTex=vec4(.5,.5,.5,.22); gFarbe=vec3(1.); gStufe=0.; float v=vS.y; if(v<-.5) return;
  float id=floor(vS.x), u=fract(vS.x), pix=max(fwidth(v),1e-5); float a=bz(vec2(id,1.)), b=bz(vec2(id,2.)), c=bz(vec2(id,3.)), d=bz(vec2(id,4.));
  vec3 tinte=a<.45?vec3(.80,.76,.66):a<.7?vec3(.62,.46,.18):a<.85?vec3(.05,.05,.06):vec3(.75,.75,.73); float m=0., scharf=1.-smoothstep(.0008,.0022,pix);
  // Titel läuft den Rücken hinauf: Zellen mit zufälligen Strichen, dazwischen Wortlücken
  float g=.0036+.0022*b, v0=.068, t=(v-v0)/g, n=10.+floor(c*13.), z=floor(t), quer=(u-.5)/(.20+.12*d)*.5+.5;
  if(t>0.&&t<n&&quer>0.&&quer<1.){ float wort=step(.17,bz(vec2(id*3.+7.,z))); vec2 s=vec2(floor(fract(t)*4.),floor(quer*5.)); float strich=s.x>2.5?0.:step(.42,bz(vec2(id+z*17.,s.x+s.y*5.))); m=wort*mix(.42,strich,scharf); }
  // Zierlinien oder ein Farbfeld
  float linie=1.-smoothstep(.0007,.0007+pix,min(abs(v-.061),abs(v-v0-n*g-.006))); if(b>.45) m=max(m,linie);
  if(d>.78&&v>v0+n*g+.010&&v<v0+n*g+.026) m=1.;
  gDruck=vec4(tinte,m*.9);
  // Signaturschild der Bibliothek
  if(c<.8){ float s=step(.016,v)*step(v,.048)*step(.07,u)*step(u,.93); if(s>.5){ float r=floor((v-.016)/.0055), q=fract((v-.016)/.0055); float schrift=step(.5,r)*step(r,4.5)*step(.3,q)*step(q,.8)*step(.18,u)*step(u,.45+.35*bz(vec2(id,r)))*mix(.5,step(.4,bz(vec2(floor(u*14.),id+r))),scharf); gDruck=vec4(mix(vec3(.78,.76,.70),vec3(.10),schrift*.8),.96); } }
}
#endif
void stoffLesen(){
  gN=normalize(vWN);
  if(vStoff<-.5){ gTex=vec4(.5,.5,.5,0.); gFarbe=vec3(1.); return; }
  int i=int(vStoff+.5); 
  #ifdef SPIEGEL
  if(i==21){ buchLesen(); return; } // Bücher stehen nur drinnen: Alle anderen Programme bleiben schlank
  #endif
  bool schnee=i==20; if(schnee) i=6; vec2 u=vS/uKachel[i];
  gTex=texture(uStapel,vec3(u,float(i)));
  gFarbe=texture(uFarbe,vec3(u,float(i))).rgb; gFarbe*=gFarbe*4.;
  float gross=texture(uFarbe,vec3(u*.137+.31,float(i)),3.).g; gFarbe*=mix(1.,gross*gross*4.,.5); // große, weiche Flecken gegen sichtbare Wiederholung
  vec3 dx=dFdx(vWP), dy=dFdy(vWP); gStufe=.5*log2(max(max(dot(dx.xz,dx.xz),dot(dy.xz,dy.xz)),1e-10));
  if(i==14&&vWP.z>57.) gTex.a=min(1.,gTex.a*1.9); // der Hallenboden ist versiegelt
  if(i==2){ float f=fern3(vWP.xz*.035,1.,.035,2.).g, f2=fern3(vWP.xz*.011+.4,1.,.011,1.).g; gFarbe*=.72+f*.36+f2*.2; } // Linoleum: große, weiche Helligkeitsunterschiede wie bei begangenem Boden
  #ifdef RAND
  { // Wege aus Kies und Erde fransen zum Rasen hin aus, Asphalt nur leicht: keine messerscharfen Kanten
    float st=i==17||i==13?1.:i==16?.4:0.;
    #ifdef WINTER
    if(i==16&&!schnee) st=.8; // geräumter Asphalt: Der Schnee liegt unregelmäßig herein
    #endif
    if(st>0.){ float gm=textureLod(uMaske,(vWP.xz+330.)/660.,0.).r; if(gm>.01){ float n=fern3(vWP.xz*.21,8.,.21,0.).g*.65+fern3(vWP.xz*.047,8.,.047,1.).g*.7; if(gm>mix(.34,.10,st)+(n-.5)*mix(.25,.5,st)) discard; } } }
  #endif
  #if defined(TRAMPEL) && !defined(WINTER)
  { // am Wegrand und an Hauswänden ist der Rasen abgetreten und erdig
    float gm=textureLod(uMaske,(vWP.xz+330.)/660.,0.).r; if(gm<.97){ float n=fern3(vWP.xz*.21,8.,.21,0.).g; float e=smoothstep(.72,.25,gm+(n-.5)*.5); vec3 erde=fern3(vWP.xz*.5,13.,.5,0.); erde*=erde*4.; gFarbe=mix(gFarbe,erde*vec3(.50,.44,.30),e*.5); } }
  #endif
  vec2 ux=dFdx(vS), uy=dFdy(vS);
  float det=ux.x*uy.y-ux.y*uy.x;
  if(abs(det)>1e-12){ vec3 T=normalize((dx*uy.y-dy*ux.y)*sign(det)), B=normalize((dy*ux.x-dx*uy.x)*sign(det)); vec2 nn=(gTex.gb-.5)*1.5; gN=normalize(gN+T*nn.x+B*nn.y); }
  #ifdef WINTER
  if(i==12&&abs(vWN.y)<.75){ // Rinde: angewehter Schnee am Stammfuß und ein Streifen auf der Wetterseite
    vec4 g=texture(uStapel,vec3(vec2(vWP.x+vWP.z,vWP.y)*.9,6.)); float n=gFarbe.g*.35+g.r*.8, wetter=dot(normalize(vWN.xz),vec2(-.8,-.6));
    gSchnee=max(smoothstep(.30,.10,vWP.y+(n-.5)*.24-wetter*.07), smoothstep(.55,.98,wetter+(n-.6)*.9)*smoothstep(7.,1.5,vWP.y)*.75); }
  if(schnee&&uSpuren.y>.5) schneeLesen(); else if(schnee){ // einfache Stufe: nur die großen Wehen, ein Zugriff statt vier
    vec4 g=spur(vWP.xz,1.,9.3); gFarbe*=mix(vec3(.86,.905,.97),vec3(1.04,1.035,1.02),smoothstep(.22,.72,g.b)); if(vWN.y>.7) gN=normalize(gN-vec3((g.r-.5)*.8,0.,(g.g-.5)*.8)); } else
  #endif
  {
  #ifdef SPUREN
  if(uSpuren.x>.5&&!schnee) gebrauch(i);
  #endif
  }
}`;

/** Liegt der Punkt im Haus? Gleiche Regel wie imHaus in masse.ts */
const DRIN = /* glsl */ `
float drin(vec3 p){ float a=abs(p.x), r=0.; bool f=false;
  if(p.y<12.1&&a>11.85){ float z=p.z>21.95?43.9-p.z:p.z; if(z<9.8) f=z<-2.72?z>-12.&&a>14.8&&a<21.6:z<0.?a+z>12.15&&a-z<24.25:z<7.1?a<33.8&&(a-z<24.25||z>.2):a+z<31.5; }
  if(f) r=1.;
  else if(p.y>12.1||p.z<.2||p.z>82.9||(p.y>7.8&&a<8.8&&p.z>12.7&&p.z<31.3&&!(a>5.8&&p.z>18.5&&p.z<25.54)&&!(a<1.35&&p.z>28.7))) r=0.;
  else if(p.z<9.) r=a<14.4?1.:0.;
  else if(p.z<44.) r=a<21.2?1.:0.;
  else if(p.z<57.) r=a<1.6&&p.y<4.?1.:0.;
  else r=(a<10.?p.y<6.6:a<26.4&&p.y<8.4)?1.:0.;
  return r; }`;

const KOPF_V = DRIN + /* glsl */ `
#ifdef SPIEGEL
invariant gl_Position; // gleiche Tiefe wie im Vordurchgang (index.ts)
#endif
attribute float stoff; varying vec3 vWP; varying vec3 vWN; varying vec2 vS; flat varying float vStoff; varying float vDrin; uniform vec3 uGMin, uGGr;
#ifdef TRAUFE
attribute vec2 kante; varying vec2 vKante;
#endif`;

export interface StoffOpt { art: 'innen' | 'aussen' | 'beide'; stoff?: Stoff | null; spiegel?: Spiegel; welt?: boolean; /** Bodenlage: franst zum Rasen hin aus */ rand?: boolean; /** Rasen: am Wegrand abgetreten */ trampel?: boolean; /** Gebrauchsspuren zeigen (nur für Festes: Sie hängen am Ort in der Welt) */ spuren?: boolean; /** Netz führt mit, wie weit eine Tropfkante darüber liegt (nur Bauer) */ traufe?: boolean; /** Stämme: Stoff läuft nach den eigenen Koordinaten rundherum */ rund?: boolean }

/** Erweitert ein Basic- (innen) oder Lambert-Material (aussen, beide) um Oberflächen und Raumlicht. */
export function belege<T extends THREE.MeshBasicMaterial | THREE.MeshLambertMaterial>(m: T, o: StoffOpt): T {
  const fest = o.stoff === undefined ? null : o.stoff === null ? -1 : stoffNr(o.stoff);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, gemeinsam, o.spiegel ?? {});
    const lambert = (m as THREE.MeshLambertMaterial).isMeshLambertMaterial;
    const nrm = lambert ? 'objectNormal' : 'normal';
    s.vertexShader = KOPF_V + '\n' + s.vertexShader.replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
      #ifdef TRAUFE
        vKante=kante*vec2(.01,.001);
      #endif
      { mat4 mm=modelMatrix;
      #ifdef USE_INSTANCING
        mm=modelMatrix*instanceMatrix;
      #endif
      vWP=(mm*vec4(transformed,1.)).xyz; vWN=normalize(mat3(mm)*${nrm});
      ${fest === null ? 'vStoff=stoff; vS=uv;' : o.rund ? `vStoff=float(${fest}); vS=uv;` : `vStoff=float(${fest}); { vec3 a=abs(vWN); vS=a.y>a.x&&a.y>a.z?vWP.xz:a.x>a.z?vWP.zy:vWP.xy; }`}
      vec3 mi=mm[3].xyz; ${o.welt ? 'mi=vWP;' : ''} vDrin=drin(mi); }`);
    s.fragmentShader = KOPF_F + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n stoffLesen(); diffuseColor.rgb*=gFarbe; diffuseColor.rgb=mix(diffuseColor.rgb,gDruck.rgb,gDruck.a); diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.86); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.78,.88),gSchnee);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize((viewMatrix*vec4(gN,0.)).xyz)*(gl_FrontFacing?1.:-1.);')
      .replace(/vec3 outgoingLight = [^;]+;/, (alt) => /* glsl */ `${lambert ? alt : 'vec3 outgoingLight = vec3(0.);'}
        ${o.art === 'innen' ? '' : 'if(uNacht>.05) outgoingLight+=diffuseColor.rgb*laternen(vWP,gl_FrontFacing?gN:-gN)*uNacht*1.25;'}
        ${o.art === 'aussen' ? '' : `${o.art === 'beide' ? 'if(vDrin>.5)' : ''} {
          vec3 nr=gl_FrontFacing?gN:-gN; vec3 li=raumlicht(vWP,nr);
          float ao=1.;
          ${o.art === 'innen' ? 'if(vWN.y>.9&&vWP.y>-1.3){ vec3 bk=texture(uBoden,(vWP.xz-vec2(' + KARTE.x0.toFixed(1) + ',' + KARTE.z0.toFixed(1) + '))/vec2(' + (KARTE.b * KARTE.zelle).toFixed(1) + ',' + (KARTE.t * KARTE.zelle).toFixed(1) + ')).rgb; ao=vWP.y<.45?bk.r:abs(vWP.y-4.3)<.06?bk.g:abs(vWP.y-8.3)<.06?bk.b:1.; }' : ''}
          #ifdef SPIEGEL
          if(uKontrast>0.) li=pow(li/.95,vec3(1.+uKontrast))*.95;
          #endif
          li+=uSonneF*sonnenfleck(vWP,nr);
          outgoingLight=diffuseColor.rgb*li*mix(1.,ao,.92) ${lambert ? '+totalEmissiveRadiance' : ''};
          #ifdef SPIEGEL
          { vec3 V=normalize(vWP-cameraPosition); vec3 nn=normalize(mix(normalize(vWN),nr,vWN.y>.9?.1:.35)); /* Lack füllt die Fugen: Am Boden folgt das Spiegelbild der Maserung kaum, sonst franst es aus */ float nv=clamp(-dot(V,nn),0.,1.);
            float gl=gTex.a;
            #ifdef SPUREN
            if(vWN.y>.9) gl*=mix(1.,mix(1.12,.96,smoothstep(.62,.92,ao)),uSpuren.x); // wo man geht, ist der Boden matter als am Rand
            #endif
            float F=(.035+.62*pow(1.-nv,4.))*gl;
            if(F*uSpiegelAn>.004){ vec3 R=reflect(V,nn); vec3 a=(uKMax-vWP)/R, b=(uKMin-vWP)/R, f=max(a,b); float d=min(min(f.x,f.y),f.z); vec3 h=vWP+R*max(d,0.)-uKPos; vec2 kr=min(vWP.xz-uKMin.xz,uKMax.xz-vWP.xz); float kn=vWN.y>.9?1.-smoothstep(.1,1.8,min(kr.x,kr.y)):0.; // am Rand des Würfelbilds ausblenden: Dort schließt das nächste an, sonst sieht man die Naht
              vec3 e=textureLod(uWuerfel,h,(1.-gl)*5.+1.).rgb*(1.-kn);
              if(uVorAn>.5&&vWN.y>.9&&F>.018&&gStufe<-3.6&&(abs(mod(vWP.y+1.7,4.)-2.)<.04||vWP.y<-.9)){ /* nur ganze Böden, keine Stufen */ vec4 sb=spiegelBild(vWP,R); e=mix(e,sb.rgb,sb.a); } outgoingLight+=min(e,vec3(6.))*F*uSpiegelAn*mix(.5,1.,ao); } }
          #endif
        }`}`);
  };
  if (o.spiegel) m.defines = { ...(m.defines ?? {}), SPIEGEL: '' };
  if (o.rand) m.defines = { ...(m.defines ?? {}), RAND: '' };
  const winter = jahreszeit() === 'winter' && o.art === 'aussen';
  if (winter) m.defines = { ...(m.defines ?? {}), WINTER: '' };
  if (o.spuren) m.defines = { ...(m.defines ?? {}), SPUREN: '' };
  if (o.traufe) m.defines = { ...(m.defines ?? {}), TRAUFE: '' };
  if (o.trampel) m.defines = { ...(m.defines ?? {}), TRAMPEL: '' };
  m.customProgramCacheKey = () => `st-${o.art}-${fest}-${o.spiegel ? 1 : 0}-${o.welt ? 1 : 0}-${o.rand ? 1 : 0}${o.trampel ? 1 : 0}${o.rund ? 1 : 0}${winter ? 1 : 0}${o.spuren ? 1 : 0}${o.traufe ? 1 : 0}`;
  return m;
}

/** Durchscheinende Flächen im Freien mit eigener Textur (Linien, Restschnee, Netze) bekommen dasselbe Laternenlicht wie der Belag darunter. */
/** Lampenkörper. Am offenen Abend sind sie in den vier Räumen dunkel, solange dort nichts gelöst ist. */
export function lampenMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (ABEND) m.onBeforeCompile = (s) => {
    s.uniforms.uAbend = gemeinsam.uAbend;
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vWP;\n' + ABEND_GLSL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n int aR=abendRaum(vWP); if(aR>=0&&vWP.y>aVon[aR].y+2.4&&abendTuer(aR,vWP)>0.){ vec3 aQ=abendTeile(aR,vWP); diffuseColor.rgb*=.0015+(aQ.x<aQ.y&&aQ.x<aQ.z?uAbend[aR].x:aQ.y<aQ.z?uAbend[aR].y:uAbend[aR].z); }');
  };
  return m;
}
export function beleuchte<T extends THREE.MeshLambertMaterial>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uLampen = gemeinsam.uLampen; s.uniforms.uNacht = gemeinsam.uNacht;
    s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=mat3(modelMatrix)*objectNormal;');
    s.fragmentShader = `uniform float uNacht; varying vec3 vWP; varying vec3 vWN;${LATERNEN_GLSL}` + s.fragmentShader
      .replace(/vec3 outgoingLight = [^;]+;/, (alt) => `${alt} if(uNacht>.05) outgoingLight+=diffuseColor.rgb*laternen(vWP,normalize(vWN)*(gl_FrontFacing?1.:-1.))*uNacht*1.25;`);
  };
  m.customProgramCacheKey = () => 'st-beleuchtet';
  return m;
}

/** Glas: durchsichtig, spiegelt am Rand den Himmel. Dunkle Eckfarben (Vitrine im Haus) spiegeln schwächer. */
export function glasMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uHimmelF = gemeinsam.uHimmelF;
    s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normal;');
    s.fragmentShader = 'uniform vec3 uHimmelF; varying vec3 vWP; varying vec3 vWN;\n' + s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      { vec3 V=normalize(vWP-cameraPosition); float nv=abs(dot(V,normalize(vWN))); float F=.05+.8*pow(1.-nv,4.); vec3 R=reflect(V,normalize(vWN)); float st=smoothstep(.0,.03,sin(vWP.x*.7+vWP.y*1.1+vWP.z*.7+R.y*2.)-.86)*.05;
        outgoingLight=mix(diffuseColor.rgb*uHimmelF*.7,uHimmelF*(.55+.6*max(R.y,0.))*min(1.,diffuseColor.g*1.5),clamp(F*2.,0.,1.)); diffuseColor.a=clamp(.1+F+st,0.,.8); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'st-glas';
  return m;
}

/** Kahler Baum vor dem Fenster: Der Stamm wird nach oben schmäler und teilt sich in Äste, darum ein Geflecht aus feinen Zweigen, das nach außen dünner wird */
const KAHL = /* glsl */ `vec3 holz=vec3(.085,.068,.055)*licht*1.6; float w=max(t*.0015,.01), sx=x+.10*sin(Y*.9+k), hoch=clamp(Y/(h+1.6),0.,1.), m=0.;
          m=smoothstep(w,-w,abs(sx)-mix(.17,.03,hoch))*step(0.,Y)*step(Y,h+1.5);
          for(int i=0;i<6;i++){ float s=mod(float(i),2.)*2.-1., y0=h*(.42+.10*float(i))+.3*hz(vec2(k,float(i))), l=(Y-y0)*(1.15-.12*float(i)); float a=clamp(l/2.6,0.,1.); m=max(m,smoothstep(w,-w,abs(sx-s*(l*.75+.12*sin(l*2.6+k)))-mix(.055,.008,a))*step(0.,l)*step(l,2.6)); }
          vec2 q=vec2(x/2.6,(Y-h-.2)/2.5); float r=length(q), g1=abs(rz(vec2(U*2.6+Y*1.1,Y*1.7-U*.7))-.5), g2=abs(rz(vec2(U*5.5-Y*2.,Y*4.+U*1.4))-.5); float zweig=max(smoothstep(.055,.02,g1),smoothstep(.09,.03,g2)*.8);
          c=mix(c,holz,max(m,max(zweig,.30)*smoothstep(1.05,.6,r+(rz(vec2(U,Y)*1.4)-.5)*.5)*.85)*da);`;

/**
 * Fenster der Innenräume: Draußen stehen nahe Bäume, eine Baumreihe und eine Häuserzeile, jede in ihrer wirklichen Entfernung.
 * Beim Gehen verschieben sie sich verschieden schnell, und jedes Zimmer hat einen anderen Ausblick.
 */
export function fensterMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }), jz = jahreszeit();
  const [dunkel, hell, boden] = { sommer: ['.05,.10,.035', '.28,.38,.12', '.20,.28,.10'], fruehling: ['.08,.14,.04', '.36,.46,.16', '.22,.32,.11'], herbst: ['.16,.08,.03', '.55,.32,.08', '.26,.26,.10'], winter: ['.13,.11,.10', '.34,.31,.29', '.42,.45,.49'] }[jz];
  m.onBeforeCompile = (s) => {
    s.uniforms.uHimmelF = gemeinsam.uHimmelF; s.uniforms.uNacht = gemeinsam.uNacht;
    s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normal;');
    s.fragmentShader = `uniform vec3 uHimmelF; uniform float uNacht; varying vec3 vWP; varying vec3 vWN;
      float hz(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
      float rz(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+1.),f.x),f.y); }
      vec3 laubF(vec2 q){ return mix(vec3(${dunkel}),vec3(${hell}),rz(q*.9)*.55+rz(q*2.7)*.45); }
      ` + s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      { vec3 d=normalize(vWP-cameraPosition), N=-normalize(vWN), T=normalize(vec3(-N.z,0.,N.x)+vec3(1e-5,0.,0.)); float vn=max(dot(d,N),.04), u0=dot(vWP,T), vt=dot(d,T), sa=dot(N.xz,vec2(37.,91.));
        vec3 him=uHimmelF*mix(${jz === 'winter' ? '.95,.8' : '1.45,1.1'},clamp(d.y*2.,0.,1.)), c=him; float licht=dot(uHimmelF,vec3(.36));
        // Häuserzeile, 75 m
        { float t=75./vn, U=u0+vt*t+sa, Y=vWP.y+d.y*t, k=floor(U/19.), g=hz(vec2(k,3.)), H=12.+floor(g*3.)*3.3, w=max(t*.004,.04);
          vec3 f=mix(vec3(.62,.56,.44),vec3(.60,.60,.58),hz(vec2(k,7.))); f=mix(f,vec3(.62,.46,.36),step(.72,hz(vec2(k,11.))));
          vec2 z=vec2(U/2.9,Y/3.3), q=abs(fract(z)-.5); float fe=smoothstep(.24+w*.3,.24-w*.3,q.x)*smoothstep(.29+w*.3,.29-w*.3,q.y)*step(.6,Y)*step(Y,H-.4), an=step(.62,hz(floor(z)+sa))*uNacht;
          float rahmen=smoothstep(.31+w*.3,.31-w*.3,q.x)*smoothstep(.36+w*.3,.36-w*.3,q.y)*step(.6,Y)*step(Y,H-.4)-fe, nah=smoothstep(.45,.15,w), sims=smoothstep(.10+w,.10-w,abs(fract(Y/3.3+.02)-.02)*3.3)*.10;
          f*=(.92+.16*rz(vec2(U*.4,Y*.5)))*(1.+sims+rahmen*.16)*mix(1.,.80,step(Y,3.3))*(1.-.18*smoothstep(H-1.,H,Y)); float kreuz=max(smoothstep(.022+w*.2,.0,q.x),smoothstep(.02+w*.2,.0,abs(q.y-.12)))*nah;
          vec3 h=mix(f*licht*1.12,mix(vec3(.10,.125,.155)*licht*(.7+.9*hz(floor(z)+3.)),f*licht*1.1,kreuz*.8),fe*.92)+fe*an*vec3(.75,.52,.26);
          float dach=smoothstep(H-w,H+w,Y); h=mix(h,${jz === 'winter' ? 'mix(vec3(.17,.165,.18),vec3(.62,.66,.72),smoothstep(.38,.62,rz(vec2(U*.35,Y*1.6))+.12*(Y-H)))' : 'vec3(.27,.15,.115)*(.85+.3*rz(vec2(U*3.,Y*5.)))'}*licht*1.3,dach); h=mix(h,him,${jz === 'winter' ? '.14' : '.22'});
          float kamin=step(abs(fract(U/6.3+hz(vec2(k,2.)))-.5),.055)*step(Y,H+3.9); c=mix(c,vec3(.30,.20,.17)*licht*1.2,kamin*step(H,Y)); c=mix(c,h,smoothstep(H+2.8+w,H+2.8-w,Y)); }
        // Boden bis zu den Häusern
        if(d.y<0.){ float t=-vWP.y/d.y; vec2 p=(vWP+d*t).xz; if(t*vn<75.){ vec3 b=vec3(${boden})*(.75+.5*rz(p*.35))*licht*mix(2.,.8,uNacht); c=mix(b,him,clamp(t*.004,0.,${jz === 'winter' ? '.15' : '.3'})); } }
        // Baumreihe, 38 m
        { float t=38./vn, U=u0+vt*t+sa*3., Y=vWP.y+d.y*t, kr=3.5+7.*rz(vec2(U*.13,1.))+2.2*rz(vec2(U*.55,4.))+.9*rz(vec2(U*1.9,7.)); float rand=smoothstep(kr+.5,kr-.5,Y+(rz(vec2(U,Y)*1.6)-.5)*1.6)*step(0.,Y);
          c=mix(c,mix(laubF(vec2(U,Y))*licht*2.*(.65+.35*clamp(Y/kr,0.,1.)),him,.16),rand*${jz === 'winter' ? '(.40+.34*rz(vec2(U*2.1,Y*1.1)))*mix(1.,.55,smoothstep(.55,1.,Y/kr))' : '1.'}); }
        // einzelne Bäume, 13 m
        { float t=13./vn, U=u0+vt*t+sa*5., Y=vWP.y+d.y*t, k=floor(U/8.5), da=step(.45,hz(vec2(k,17.))), x=(fract(U/8.5)-.5)*8.5-(hz(vec2(k,5.))-.5)*2.5, h=5.6+2.4*hz(vec2(k,9.));
          ${jz === 'winter' ? KAHL : `float st=smoothstep(.20,.15,abs(x+.12*sin(Y*.9+k)))*step(0.,Y)*step(Y,h); c=mix(c,vec3(.20,.16,.12)*licht*1.6,st*da);
          vec2 q=vec2(x/2.7,(Y-h)/2.3); float r=length(q)+(rz(vec2(U,Y)*1.5)-.5)*.65+(rz(vec2(U,Y)*4.5)-.5)*.35; float blatt=smoothstep(1.,.86,r)*smoothstep(.16,.30,rz(vec2(U,Y)*3.1+k));
          c=mix(c,laubF(vec2(U,Y)*1.7)*licht*2.1*(.7+.45*clamp(q.y+.5,0.,1.)),blatt*da);`} }
        if(vWN.y<-.5) c=uHimmelF*1.9; outgoingLight=c*1.8; } // der Himmel im Fenster bleibt das Hellste im Raum, aber Häuser und Bäume behalten Zeichnung
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'st-fenster' + jz;
  return m;
}

/** Fensterscheiben von außen: Einblick ins Zimmer mit Tiefe, Spiegelung von Himmel und Bäumen, nachts Licht. */
export function scheibenMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }), jz = jahreszeit(), laub = { sommer: '.20,.25,.13', fruehling: '.25,.30,.16', herbst: '.34,.25,.13', winter: '.33,.32,.33' }[jz];
  m.onBeforeCompile = (s) => {
    for (const k of ['uHimmelF', 'uNacht', 'uSonneR', 'uSonneF'] as const) s.uniforms[k] = gemeinsam[k];
    s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normal;');
    s.fragmentShader = `uniform vec3 uHimmelF, uSonneR, uSonneF; uniform float uNacht; varying vec3 vWP; varying vec3 vWN;
      float hz(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
      float rz(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+1.),f.x),f.y); }
      ` + s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      { vec3 N=normalize(vWN), V=normalize(vWP-cameraPosition), T=normalize(vec3(-N.z,0.,N.x)); float u=dot(vWP,T), st=floor((vWP.y+.2)/4.), y=vWP.y-(st*4.+.3); vec2 z=vec2(floor(u/6.2+dot(N.xz,vec2(3.1,5.7))),st); float h=hz(z), h2=hz(z+7.3);
        float vn=max(-dot(V,N),.02), vt=dot(V,T); float d=6./vn, dk=V.y>.001?(3.5-y)/V.y:V.y<-.001?-y/V.y:99.; bool ruck=d<dk; float w=min(d,dk); float U=u+vt*w, Y=y+V.y*w, tief=vn*w;
        vec3 wandf=mix(vec3(.62,.60,.55),mix(vec3(.55,.62,.42),vec3(.60,.42,.26),step(.6,h2)),step(.45,h2)*.7); float hell=.30*exp(-tief*.25)+.05; vec3 c=wandf*hell;
        if(!ruck&&V.y>0.){ c=vec3(.7)*(hell+.04); float la=smoothstep(.16,.13,abs(fract(U/2.6)-.5)*2.6-.02)*smoothstep(.75,.7,abs(fract(tief/2.6)-.5)*2.); float an=step(.35,h); c+=la*vec3(1.,.95,.85)*mix(.35,1.6,uNacht)*an; }
        else if(!ruck) c=vec3(.20,.22,.24)*hell; else { float bk=floor(U/1.05), bh=hz(vec2(bk,z.x+3.)), bm=abs(fract(U/1.05)-.5)*1.05, bw=.18+.2*bh, bo=.24+.16*hz(vec2(bk,9.)), weich=.012+tief*.004; float bild=step(.34,bh)*smoothstep(bw+weich,bw-weich,bm)*smoothstep(bo+weich,bo-weich,abs(Y-1.65-.15*bh));
          vec3 bf=mix(vec3(.66,.63,.56),mix(vec3(.42,.30,.22),vec3(.28,.38,.42),step(.5,hz(vec2(bk,5.)))),step(.55,hz(vec2(bk,2.)))*.75); bf*=.8+.3*rz(vec2(U*9.,Y*11.)); c=mix(c,bf*hell*1.15,bild);
          float moebel=smoothstep(.02,-.02,Y-(.72+.38*step(.6,hz(vec2(floor(U/1.7),z.x))))); c=mix(c,vec3(.34,.27,.20)*hell*(.7+.5*hz(vec2(floor(U/1.7),2.))),moebel*.85); }
        c*=mix(uHimmelF,vec3(1.04,1.,.92)*dot(uHimmelF,vec3(.333)),.72)*1.6*(1.-uNacht); float an=step(hz(z+3.1),.4)*uNacht; c+=an*wandf*vec3(1.,.78,.48)*(1.25-tief*.1)*(ruck?1.:V.y>0.?1.4:.6);
        float r0=1.3+1.6*hz(z+1.7); float roll=step(.62,hz(z+vec2(floor(u/1.45),4.)))*smoothstep(-.01,.01,y-r0); c=mix(c,vec3(.80,.78,.72)*(uHimmelF*.62*(1.-uNacht)+an*vec3(.75,.6,.4)+.015),roll*.92);
        vec3 R=reflect(V,N); float az=atan(R.x,R.z)*9., ho=R.y*9.+.1+vWP.y*.06; float kr=.5+1.1*rz(vec2(az*.8,1.))+.5*rz(vec2(az*2.6,4.))+.2*rz(vec2(az*9.,7.)); vec3 sp=uHimmelF*mix(vec3(1.05),mix(vec3(.50,.70,.98),vec3(.62),uNacht),clamp(R.y*1.8,0.,1.)); sp+=vec3(.22)*smoothstep(.45,.75,rz(R.xz/(R.y+.25)*2.))*(1.-uNacht);
        
        { float hk=floor(az*.42), hh=.42+.5*hz(vec2(hk,6.)), wf=smoothstep(.30,.24,abs(fract(az*3.2)-.5))*smoothstep(.33,.27,abs(fract(ho*5.)-.5)); vec3 hf=mix(vec3(.60,.54,.44),vec3(.55,.56,.55),hz(vec2(hk,8.)))*(1.-.42*wf); sp=mix(sp,uHimmelF*hf*.85,smoothstep(hh+.02,hh-.02,ho)*.9); }
        float kk=${jz === 'winter' ? 'smoothstep(kr*1.05,kr*.35,ho+(rz(vec2(az*16.,ho*9.))-.5)*.5)*(.30+.38*smoothstep(.62,.38,abs(rz(vec2(az*21.+ho*3.,ho*6.))-.5)*2.))' : 'smoothstep(kr+.05,kr-.10,ho+(rz(vec2(az*9.,ho*9.))-.5)*.35)'}; sp=mix(sp,uHimmelF*vec3(${laub})*(.7+.6*rz(vec2(az*7.,ho*7.))),kk); float F=mix(.30,.14,uNacht); F+=(1.-F)*pow(1.-vn,4.); sp+=uSonneF*pow(max(dot(R,uSonneR),0.),900.)*9.;
        outgoingLight=mix(c,sp,clamp(F,0.,1.)); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'st-scheibe' + jz;
  return m;
}
