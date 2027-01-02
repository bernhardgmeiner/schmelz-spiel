// Bildkette nach dem Zeichnen der Szene: Die Welt wird mit vollem Helligkeitsumfang in ein
// Zwischenbild gezeichnet. Danach kommen Kontaktschatten (halbe Auflösung), Lichthöfe um
// Lampen und Fenster, eine sanft nachgeführte Belichtung, die Tonwertkurve, Kantenglättung
// und leichte Schärfung. Ab der mittleren Stufe glättet die Kette über die Zeit: Die Kamera
// zittert von Bild zu Bild um Bruchteile eines Bildpunkts, das letzte Ergebnis wird über die
// Tiefe an seinen neuen Platz gerückt und mit dem neuen Bild gemischt. So entsteht aus einem
// kleiner gerechneten Bild ein ruhiges in voller Auflösung. Ohne Zwischenbild (ältere Tablets und Handys, niedrige Stufe)
// zeichnet die Szene direkt auf den Bildschirm, mit derselben Tonwertkurve im Material.

import * as THREE from 'three';
import { gehende } from './sicht';
import { gemeinsam } from './stoffe';
import { KAPSEL_ZAHL, schattenkoerper } from './figur2';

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
/**
 * Die Tonwertkurve als Würfel zum Nachschlagen (32 Stufen je Farbe, Eingang gestaucht und gewurzelt für feine Stufen im Dunkeln):
 * Die Kurve selbst zu rechnen kostet auf schwachen Grafikkarten je vollem Durchgang rund zwei Millisekunden.
 */
const LUT_FS = KOPF + BILDTON + /* glsl */ `
void main(){ vec2 p=floor(gl_FragCoord.xy); vec3 k=vec3(mod(p.x,32.),p.y,floor(p.x/32.))/31.; vec3 t=min(k*k,vec3(.985)); gl_FragColor=vec4(bildtonRoh(t/(1.-t)),1.); }`;
const TON = /* glsl */ `uniform highp sampler3D tLut;
vec3 ton(vec3 c){ vec3 k=sqrt(clamp(c/(1.+c),0.,.985)); return texture(tLut,k*(31./32.)+.5/32.).rgb; }`;
/** Tiefe in Metern, halbe Auflösung: Die Kontaktschatten lesen dann aus einem kleinen Bild */
const TIEF_FS = KOPF + /* glsl */ `uniform sampler2D tTiefe; uniform float uNah, uFern;
void main(){ float d=texture2D(tTiefe,vUv).x; float z=d*2.-1.; gl_FragColor=vec4(d>=.99999?1e4:2.*uNah*uFern/(uFern+uNah-z*(uFern-uNah)),0.,0.,1.); }`;
/** Kontaktschatten: Wie viel der Halbkugel über dem Punkt ist von naher Geometrie verdeckt? Zweiter Wert: Tiefe fürs Glätten */
const AO_FS = KOPF + /* glsl */ `uniform sampler2D tZ; uniform vec2 uPx, uPr; uniform float uRadius, uPhase;
vec3 ort(vec2 uv){ float z=textureLod(tZ,uv,0.).x; return vec3((uv*2.-1.)*z/uPr,-z); }
void main(){ float z0=textureLod(tZ,vUv,0.).x; if(z0>300.){ gl_FragColor=vec4(1.,z0,0.,1.); return; }
  vec3 p=ort(vUv); vec3 px=ort(vUv+vec2(uPx.x,0.))-p, mx=p-ort(vUv-vec2(uPx.x,0.)), py=ort(vUv+vec2(0.,uPx.y))-p, my=p-ort(vUv-vec2(0.,uPx.y));
  vec3 dx=abs(px.z)<abs(mx.z)?px:mx, dy=abs(py.z)<abs(my.z)?py:my; vec3 n=normalize(cross(dx,dy));
  float w=fract(52.9829189*fract(dot(gl_FragCoord.xy+uPhase*vec2(5.588,3.167),vec2(.06711056,.00583715))))*6.2832; float rad=uRadius*min(1.,z0*.3+.2);
  vec3 t=normalize(cross(n,vec3(.31,.72,.62))); vec3 b=cross(n,t); float s=0.;
  for(int i=0;i<PROBEN;i++){ float fi=(float(i)+.5)/float(PROBEN); float a=w+fi*6.2832*2.618; float r=sqrt(fi);
    vec3 q=p+(t*cos(a)*r+b*sin(a)*r+n*(sqrt(1.-fi*.85)*(1.-r)*.9+.06))*rad; vec2 uv=(q.xy*uPr/-q.z)*.5+.5;
    float z=textureLod(tZ,uv,0.).x; float diff=-q.z-z; s+=step(.02*rad+.006,diff)*smoothstep(0.,1.,rad/(abs(z0-z)+1e-4)); }
  gl_FragColor=vec4(1.-s/float(PROBEN),z0,0.,1.); }`;
/**
 * Schatten der Figuren: Jede besteht für diesen Schritt aus Kapseln (Beine, Füße, Rumpf, Kopf, Arme). Für jeden Punkt in ihrer Nähe
 * wird ausgerechnet, wie viel vom Raumlicht ihr Körper verdeckt: rundherum und, stärker, von den Lampen oben. So stehen Leute auch im
 * Haus fest am Boden, und der Schatten folgt jedem Schritt. Gezeichnet wird nur der Ausschnitt um die Figur, malgenommen auf die Kontaktschatten.
 */
const KOERPER_FS = KOPF + /* glsl */ `uniform sampler2D tZ; uniform vec2 uPx, uPr; uniform vec3 uAuf, uMitte; uniform vec4 uA[KAPSELN], uB[KAPSELN]; uniform float uStark;
vec3 ort(vec2 uv){ float z=textureLod(tZ,uv,0.).x; return vec3((uv*2.-1.)*z/uPr,-z); }
void main(){ vec3 p=ort(vUv); vec3 zm=p-uMitte; if(dot(zm,zm)>4.) discard;
  vec3 px=ort(vUv+vec2(uPx.x,0.))-p, mx=p-ort(vUv-vec2(uPx.x,0.)), py=ort(vUv+vec2(0.,uPx.y))-p, my=p-ort(vUv-vec2(0.,uPx.y));
  vec3 n=normalize(cross(abs(px.z)<abs(mx.z)?px:mx,abs(py.z)<abs(my.z)?py:my)); float rund=1., oben=1., nu=max(dot(n,uAuf),0.);
  for(int i=0;i<KAPSELN;i++){ vec3 a=uA[i].xyz, ba=uB[i].xyz-a, w=p-a; float r=uA[i].w, c=dot(ba,ba), e=dot(ba,w);
    vec3 d=a+ba*clamp(e/c,0.,1.)-p; float l=max(dot(d,d),r*r); rund*=1.-.8*max(dot(n,d),0.)/sqrt(l)*r*r/l;
    if(i==4||i==5) rund*=1.-.62*smoothstep(r+.055,r*.8,length(d))*smoothstep(-.012,.02,dot(d,uAuf)); // Sohle: auch der untere Rand des Schuhs liegt im Dunkeln, sonst bleibt ein heller Saum
    float f=dot(uAuf,ba), g=dot(uAuf,w); vec3 q=a+ba*clamp((e-f*g)/max(c-f*f,1e-5),0.,1.)-p; float t=dot(q,uAuf);
    if(t>0.){ float k=r+t*.42+.02, ab=length(q-uAuf*t); oben*=1.-nu*min(1.,r*1.5/k)*smoothstep(k*1.15,0.,ab)*.8; } }
  gl_FragColor=vec4(mix(1.,max(rund*mix(1.,oben,.75),.16),uStark*smoothstep(4.,2.,dot(zm,zm))),1.,1.,1.); }`;
/** Glätten in einer Richtung, ohne über Kanten zu wischen (zweimal: waagrecht, senkrecht) */
const WEICH_FS = KOPF + /* glsl */ `uniform sampler2D tAo; uniform vec2 uPx;
void main(){ vec2 m=texture2D(tAo,vUv).rg; float s=0., g=0.; for(int i=-2;i<=2;i++){ vec2 a=texture2D(tAo,vUv+float(i)*uPx).rg; float w=1./(1.+abs(a.g-m.g)*40./max(m.g*.2,.2)); s+=a.r*w; g+=w; } gl_FragColor=vec4(s/g,m.g,0.,1.); }`;
/** Was heller ist als Weiß, strahlt über: Lampen, Fenster, Glanzlichter */
const HELL_FS = 'precision highp float; varying vec2 vUv; varying float vBel;\n' + /* glsl */ `uniform sampler2D tBild; uniform vec2 uPx;
void main(){ vec3 c=vec3(0.); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec3 a=min(texture2D(tBild,vUv+(vec2(x,y)-.5)*uPx*2.).rgb*vBel,vec3(12.)); float l=max(a.r,max(a.g,a.b)); c+=a*smoothstep(1.25,2.6,l); } gl_FragColor=vec4(c*.25,1.); }`;
const KLEIN_FS = KOPF + /* glsl */ `uniform sampler2D tBild; uniform vec2 uPx;
void main(){ vec3 c=texture2D(tBild,vUv).rgb*4.; c+=texture2D(tBild,vUv+uPx*vec2(-1.,-1.)).rgb+texture2D(tBild,vUv+uPx*vec2(1.,-1.)).rgb+texture2D(tBild,vUv+uPx*vec2(-1.,1.)).rgb+texture2D(tBild,vUv+uPx*vec2(1.,1.)).rgb; gl_FragColor=vec4(c/8.,1.); }`;
/** Die drei Stufen der Lichthöfe zu einem Bild gemischt */
const SUMME_FS = KOPF + /* glsl */ `uniform sampler2D tB1, tB2, tB3;
void main(){ gl_FragColor=vec4(texture2D(tB1,vUv).rgb*.45+texture2D(tB2,vUv).rgb*.33+texture2D(tB3,vUv).rgb*.22,1.); }`;
/** Belichtungsmessung: mittlere Helligkeit (logarithmisch), grob über das Bild verteilt */
const MESS_FS = KOPF + /* glsl */ `uniform sampler2D tBild; uniform vec2 uPx;
void main(){ float s=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec3 c=texture2D(tBild,vUv+(vec2(x,y)-1.5)*uPx).rgb; s+=log2(clamp(dot(c,vec3(.2126,.7152,.0722)),.004,6.)); } gl_FragColor=vec4(s/16.,0.,0.,1.); }`;
/** Belichtung wie das Auge langsam nachführen. Gleicht nur einen Teil aus: Dunkle Räume bleiben dunkler als helle. */
const BEL_FS = KOPF + /* glsl */ `uniform sampler2D tMess, tAlt; uniform float uBel, uRate, uNeu, uMax;
void main(){ float s=0., g=0.; for(int y=0;y<8;y++) for(int x=0;x<16;x++){ vec2 u=(vec2(x,y)+.5)/vec2(16.,8.); vec2 d=(u-vec2(.5,.45))*vec2(1.,.8); float w=1.-.75*smoothstep(.1,.5,length(d)); s+=texture2D(tMess,u).r*w; g+=w; }
  float mittel=exp2(s/g)*uBel; float ziel=clamp(pow(.25/max(mittel,1e-4),.62),.62,uMax); float alt=texture2D(tAlt,vec2(.5)).r;
  float r=uRate*(abs(log2(ziel/max(alt,1e-3)))>.8?4.:1.); gl_FragColor=vec4(uNeu>.5?ziel:mix(alt,ziel,clamp(r,0.,1.)),0.,0.,1.); }`;
// Bausteine für beide Fassungen der zeitlichen Glättung
const FIGUREN = 3;
const FIGUR = '\n#ifdef MIT_FIGUR\nuniform vec4 uVers, uFigO; uniform mat4 uInv;\n#endif\n';
/**
 * Gehende Figuren bewegen sich anders als die Welt hinter ihnen. Nach dem Durchgang über das ganze Bild wird deshalb für jede
 * nur ihr Ausschnitt noch einmal gerechnet (MIT_FIGUR): Punkte im Umkreis ihres Körpers holen das alte Bild mit ihrer eigenen
 * Bewegung, alle anderen bleiben, wie sie sind. So kostet es nur dort etwas, wo jemand geht.
 */
const MITLAUF = (umkreis = '') => `
  #ifdef MIT_FIGUR
  { ${umkreis} vec4 X=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 O=X.xyz/X.w-uFigO.xyz; if(dot(O.xz,O.xz)>uFigO.w||O.y<.1||O.y>2.1) discard;
    vec4 pf=p-X.w*uVers; if(pf.w<=0.) discard; v=pf.xy/pf.w*.5+.5; }
  #endif
`;
const ANTEIL = 'float weg=length((v-vUv)/uAus); float al=mix(.045,.16,nah)*(1.+min(weg*.25,1.5)); if(uNeu>.5||v.x<0.||v.y<0.||v.x>1.||v.y>1.||p.w<=0.) al=1.;';
/** An gehenden Figuren (Arme und Beine schwingen zusätzlich) wird entlang der Kante geglättet statt nur rundherum weichgezeichnet. Das neue Bild muss dort überwiegen: Das alte ist auf den Farbbereich der Nachbarn gestutzt, also hart hell oder dunkel, und machte die Treppen. */
const KANTE = `
  #ifdef MIT_FIGUR
  fremd=max(fremd,.5); { vec2 g=vec2(dot(a-b,L),dot(c-d,L)); float gl=length(g); if(gl>.03){ vec2 t=vec2(-g.y,g.x)/gl*uPx;
    vec3 e=(stauch(texture2D(tBild,u+t*.9).rgb*f)+stauch(texture2D(tBild,u-t*.9).rgb*f))*.28+(stauch(texture2D(tBild,u+t*2.3).rgb*f)+stauch(texture2D(tBild,u-t*2.3).rgb*f))*.14+m*.16; gl=smoothstep(.03,.1,gl); we=mix(we,e,gl); al=max(al,.75*fremd*gl); } }
  #elif defined(MIT_KANTE)
  // Dreht sich die Kamera oder bewegt sich eine Figur, passt das alte Bild an harten Kanten nicht genau: auch dort entlang der Kante glätten, solange sich etwas bewegt
  // Nur am Handy: Auf kleinen Grafikkarten im PC kostet das 2 bis 3 ms je Bild, und dort sind die Bildpunkte ohnehin feiner gerechnet
  { float dreht=max(smoothstep(.5,3.,weg),smoothstep(.1,.7,fremd)); if(dreht>0.){ vec2 g=vec2(dot(a-b,L),dot(c-d,L)); float gl=length(g); if(gl>.05){ vec2 t=vec2(-g.y,g.x)/gl*uPx;
    vec3 e=(stauch(textureLod(tBild,u+t*.9,0.).rgb*f)+stauch(textureLod(tBild,u-t*.9,0.).rgb*f))*.28+(stauch(textureLod(tBild,u+t*2.3,0.).rgb*f)+stauch(textureLod(tBild,u-t*2.3,0.).rgb*f))*.14+m*.16; gl=smoothstep(.05,.14,gl)*dreht; we=mix(we,e,gl); fremd=max(fremd,gl); al=max(al,.4*gl); } } }
  #endif
`;
/**
 * Zeitliche Glättung und Hochrechnung in einem Schritt, in voller Auflösung. Das neue Bild ist um uJit verschoben
 * gerechnet; das alte wird über die Tiefe (nächster Punkt der Nachbarschaft, damit Kanten mitwandern) zurückgerückt
 * und auf den Farbbereich der Nachbarn begrenzt: Was sich bewegt oder neu auftaucht, zieht keine Schlieren.
 * Gerechnet wird auf gestauchten Helligkeiten, gespeichert ohne Belichtung.
 */
const ZEIT_FS = 'precision highp float; varying vec2 vUv; varying float vBel;\n' + /* glsl */ `uniform sampler2D tBild, tTiefe, tAlt, tAo; uniform vec2 uPx, uJit, uAus; uniform mat4 uRueck; uniform float uNeu, uAo, uScharf; ${FIGUR}
const vec3 L=vec3(.2126,.7152,.0722);
vec3 stauch(vec3 c){ c*=vBel; return c/(1.+dot(c,L)); }
void main(){ vec2 u=vUv+uJit; vec3 m0=texture2D(tBild,u).rgb; vec3 f=vec3(1.);
  #ifdef MIT_AO
  { float ao=mix(1.,texture2D(tAo,u).r,uAo); ao=mix(ao,1.,smoothstep(.9,2.6,dot(m0,L)*vBel)*.7); f=ao*mix(vec3(.98,.96,.94),vec3(1.),ao); } // direkt besonnte Flächen und Lampen bleiben hell
  #endif
  vec3 m=stauch(m0*f), a=stauch(texture2D(tBild,u+vec2(uPx.x,0.)).rgb*f), b=stauch(texture2D(tBild,u-vec2(uPx.x,0.)).rgb*f), c=stauch(texture2D(tBild,u+vec2(0.,uPx.y)).rgb*f), d=stauch(texture2D(tBild,u-vec2(0.,uPx.y)).rgb*f);
  // Farbbereich der Nachbarschaft (Kreuz)
  vec3 mi=min(m,min(min(a,b),min(c,d))), ma=max(m,max(max(a,b),max(c,d)));
  float z=min(min(texture2D(tTiefe,u+uPx*.75).x,texture2D(tTiefe,u-uPx*.75).x),min(texture2D(tTiefe,u+vec2(uPx.x,-uPx.y)*.75).x,texture2D(tTiefe,u+vec2(-uPx.x,uPx.y)*.75).x));
  vec4 p=uRueck*vec4(vUv*2.-1.,z*2.-1.,1.); vec2 v=p.xy/p.w*.5+.5;
  ${MITLAUF()}
  // Wie nah liegt der nächste gerechnete Punkt an diesem Bildpunkt? Nahe zählen mehr: So wird beim Hochrechnen aus vielen versetzten Bildern ein scharfes
  vec2 q=abs(fract(u/uPx)-.5); float nah=(1.-q.x*2.)*(1.-q.y*2.);
  vec3 alt=stauch(texture2D(tAlt,v).rgb);
  vec3 mit=(mi+ma)*.5, halb=(ma-mi)*.5+.002; vec3 r=alt-mit; vec3 k=abs(r)/halb; float km=max(k.x,max(k.y,k.z));
  ${ANTEIL}
  if(km>1.){ alt=mit+r/km; al=min(1.,al*(1.+min(km-1.,2.)*.5)); }
  // Das neue Bild geht leicht geschärft ein (begrenzt auf den Bereich der Nachbarn, also ohne helle Säume): Das gleicht die Weichheit des Mischens aus.
  // Wo das alte Bild nicht passt (Bewegtes, frisch Aufgedecktes), geht es stattdessen weichgezeichnet ein: lieber kurz weich als Treppen.
  vec3 mw=(a+b+c+d)*.25; float fremd=clamp(km-1.,0.,1.);
  vec3 we=m*.6+mw*.4; ${KANTE}
  vec3 o=mix(alt,mix(clamp(m+(m-mw)*uScharf,mi,ma),we,max(fremd,uNeu)),al); o/=max(1.-dot(o,L),.02); gl_FragColor=vec4(o/vBel,1.); }`;
/**
 * Letzter Schritt, alles in einem Durchgang über das volle Bild: Kantenglättung (FXAA, gerechnet auf
 * gestauchten Helligkeiten, damit auch Kanten gegen Lampen und Himmel glatt werden), Schärfung der
 * Flächen, Kontaktschatten, Lichthöfe, Tonwert, Randabdunklung, feines Rauschen gegen Farbstufen.
 */
const ENDE_FS = 'precision highp float; varying vec2 vUv; varying float vBel;\n' + /* glsl */ `uniform sampler2D tBild, tAo, tB1, tB2, tB3; uniform vec2 uPx; uniform float uAo, uBloom, uVig, uScharf;
${TON}
const vec3 L=vec3(.2126,.7152,.0722);
vec3 lies(vec2 u){ vec3 c=texture2D(tBild,u).rgb*vBel; return c/(1.+dot(c,L)); }
float lu(vec3 c){ return sqrt(dot(c,L)); }
void main(){ vec3 m=lies(vUv); float lm=lu(m);
  #ifdef MIT_ZEIT
  // Das Bild ist schon geglättet und geschärft
  vec3 c=m; lm=0.;
  #else
  vec3 nw=lies(vUv+uPx*vec2(-1.,1.)), ne=lies(vUv+uPx*vec2(1.,1.)), sw=lies(vUv+uPx*vec2(-1.,-1.)), se=lies(vUv+uPx*vec2(1.,-1.));
  float lnw=lu(nw), lne=lu(ne), lsw=lu(sw), lse=lu(se);
  float lmin=min(lm,min(min(lnw,lne),min(lsw,lse))), lmax=max(lm,max(max(lnw,lne),max(lsw,lse))); vec3 c;
  if(lmax-lmin<max(.03,lmax*.1)){ c=max(m+(m-(nw+ne+sw+se)*.25)*uScharf,0.); }
  else { vec2 dir=vec2(-((lnw+lne)-(lsw+lse)),(lnw+lsw)-(lne+lse)); float red=max((lnw+lne+lsw+lse)*.03125,.0078125); float rc=1./(min(abs(dir.x),abs(dir.y))+red);
    dir=clamp(dir*rc,-8.,8.)*uPx; vec3 a=.5*(lies(vUv+dir*(1./3.-.5))+lies(vUv+dir*(2./3.-.5))); vec3 b2=a*.5+.25*(lies(vUv-dir*.5)+lies(vUv+dir*.5));
    float lb=lu(b2); c=(lb<lmin||lb>lmax)?a:b2; }
  #endif
  c/=max(1.-dot(c,L),.02); // Stauchung zurücknehmen
  #if defined(MIT_AO) && !defined(MIT_ZEIT)
  float ao=mix(1.,texture2D(tAo,vUv).r,uAo); ao=mix(ao,1.,smoothstep(.9,2.6,dot(c,L))*.7); // direkt besonnte Flächen und Lampen bleiben hell
  c*=ao*mix(vec3(.90,.95,1.04),vec3(1.),ao); // Schatten in den Fugen leicht kühl
  #endif
  #ifdef MIT_BLOOM
  c+=(texture2D(tB1,vUv).rgb*.45+texture2D(tB2,vUv).rgb*.33+texture2D(tB3,vUv).rgb*.22)*uBloom;
  #endif
  c=ton(c);
  vec2 v=vUv-.5; c*=1.-uVig*smoothstep(.3,1.,dot(v,v)*2.);
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(c,1.); }`;

/**
 * Glättung und letzter Schritt in einem Durchgang: Der Verlauf ist hier schon das fertige Schirmbild (nach Tonwert), es wird
 * nur noch auf die Zeichenfläche kopiert. Das spart einen vollen Durchgang über alle Bildpunkte; auf schwachen Grafikkarten
 * kostet jeder davon mehrere Millisekunden. Der Farbbereich der Nachbarn wird gestaucht bestimmt und nur an seinen Grenzen
 * in Schirmwerte übersetzt. Feines, je Bild wechselndes Rauschen gleicht die grobe Stufung des 8-Bit-Verlaufs aus.
 */
const VEREINT_FS = 'precision highp float; varying vec2 vUv; varying float vBel;\n' + /* glsl */ `uniform sampler2D tBild, tTiefe, tAlt, tAo, tB1; uniform vec2 uPx, uJit, uAus, uSchraeg; uniform mat4 uRueck; uniform float uNeu, uAo, uScharf, uBloom, uVig, uPhase; ${FIGUR}
${TON}
const vec3 L=vec3(.2126,.7152,.0722);
vec3 stauch(vec3 c){ c*=vBel; return c/(1.+dot(c,L)); }
vec3 schirm(vec3 s,vec3 hof,float vig){ s/=max(1.-dot(s,L),.02); return ton(s+hof)*vig; }
// Jeder Texturzugriff über das volle Bild kostet auf schwachen Grafikkarten spürbar Zeit: deshalb zwei statt vier Tiefenproben (die Schräge wechselt je Bild),
// die Lichthöfe vorab zu einem Bild gemischt und der Tonwert nur an den Grenzen des Farbbereichs nachgeschlagen (dazwischen gerade verbunden).
void main(){ vec2 u=vUv+uJit; vec3 m0=texture2D(tBild,u).rgb; vec3 f=vec3(1.);
  #ifdef MIT_AO
  { float ao=mix(1.,texture2D(tAo,u).r,uAo); ao=mix(ao,1.,smoothstep(.9,2.6,dot(m0,L)*vBel)*.7); f=ao*mix(vec3(.98,.96,.94),vec3(1.),ao); }
  #endif
  vec3 m=stauch(m0*f), a=stauch(texture2D(tBild,u+vec2(uPx.x,0.)).rgb*f), b=stauch(texture2D(tBild,u-vec2(uPx.x,0.)).rgb*f), c=stauch(texture2D(tBild,u+vec2(0.,uPx.y)).rgb*f), d=stauch(texture2D(tBild,u-vec2(0.,uPx.y)).rgb*f);
  vec3 mi=min(m,min(min(a,b),min(c,d))), ma=max(m,max(max(a,b),max(c,d)));
  float z=min(texture2D(tTiefe,u+uSchraeg).x,texture2D(tTiefe,u-uSchraeg).x);
  vec4 p=uRueck*vec4(vUv*2.-1.,z*2.-1.,1.); vec2 v=p.xy/p.w*.5+.5;
  ${MITLAUF('vec2 sq=uSchraeg*vec2(1.3,-1.3); z=min(z,min(texture2D(tTiefe,u+sq).x,texture2D(tTiefe,u-sq).x)); p=uRueck*vec4(vUv*2.-1.,z*2.-1.,1.); v=p.xy/p.w*.5+.5;')}
  vec2 q=abs(fract(u/uPx)-.5); float nah=(1.-q.x*2.)*(1.-q.y*2.);
  vec3 hof=texture2D(tB1,vUv).rgb*uBloom;
  vec2 vv=vUv-.5; float vig=1.-uVig*smoothstep(.3,1.,dot(vv,vv)*2.);
  vec3 g0=schirm(mi,hof,vig), g1=schirm(ma,hof,vig); vec3 lo=min(g0,g1), hi=max(g0,g1);
  vec3 alt=texture2D(tAlt,v).rgb;
  vec3 mit=(lo+hi)*.5, halb=(hi-lo)*.5+.006; vec3 r=alt-mit; vec3 k=abs(r)/halb; float km=max(k.x,max(k.y,k.z));
  ${ANTEIL}
  if(km>1.){ alt=mit+r/km; al=min(1.,al*(1.+min(km-1.,2.)*.5)); }
  vec3 mw=(a+b+c+d)*.25; float fremd=clamp(km-1.,0.,1.);
  vec3 we=m*.6+mw*.4; ${KANTE}
  vec3 ns=mix(clamp(m+(m-mw)*uScharf,mi,ma),we,max(fremd,uNeu)); vec3 neu=mix(g0,g1,clamp((ns-mi)/max(ma-mi,vec3(1e-4)),0.,1.));
  vec3 o=mix(alt,neu,al)+(fract(52.9829189*fract(dot(gl_FragCoord.xy+uPhase*vec2(5.588,3.167),vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(o,1.); }`;

/** Halton-Folge: gleichmäßig verteilte Punkte in 0..1 */
function halton(i: number, basis: number): number { let f = 1, r = 0; while (i > 0) { f /= basis; r += f * (i % basis); i = Math.floor(i / basis); } return r; }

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
  /** Zeitliche Glättung an? (aus: einfache Kantenglättung wie in der niedrigen Stufe, zum Vergleichen) */
  zeitlich = true;
  /** Echte Spiegelungen in glatten Böden (nur hohe Stufe) */
  spiegelnd = true;
  private vorDa = 0;
  private glatt: boolean;
  private ziel!: Ziel; /** das Bild davor, für die Spiegelungen im Boden */ private zielVor!: Ziel; private z!: Ziel; private ao!: Ziel; private ao2!: Ziel; private b: Ziel[] = []; private bSumme!: Ziel; private mSumme!: THREE.ShaderMaterial; private mess!: Ziel; private bel: Ziel[] = [];
  private k = new THREE.Camera(); private s = new THREE.Scene(); private netz!: THREE.Mesh;
  private mTief!: THREE.ShaderMaterial; private mAo!: THREE.ShaderMaterial; private mWeich!: THREE.ShaderMaterial; private mKoerper!: THREE.ShaderMaterial; private mHell!: THREE.ShaderMaterial; private mKlein!: THREE.ShaderMaterial; private mMess!: THREE.ShaderMaterial; private mBel!: THREE.ShaderMaterial;
  private mEnde: THREE.ShaderMaterial[] = [];
  private gr = new THREE.Vector2(); private uhr = 0; private neu = true;
  // zeitliche Glättung: zwei Bilder in voller Auflösung (altes und neues Ergebnis), Blick des letzten Bildes
  private alt: Ziel[] = []; private mZeit: THREE.ShaderMaterial[] = []; private mFigur: THREE.ShaderMaterial[] = []; private mEndeZ!: THREE.ShaderMaterial;
  private vp = new THREE.Matrix4(); private vpAlt = new THREE.Matrix4(); private ort = new THREE.Vector3(); private ortAlt = new THREE.Vector3(); private nr = 0; private frisch = true;
  private wahl: { w: number; feld: THREE.Vector4; ort: THREE.Vector4; vers: THREE.Vector4 }[] = [];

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
      this.zielVor = this.ziel.clone(); this.zielVor.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      r.setRenderTarget(this.ziel);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      r.setRenderTarget(null);
      if (!ok) { this.ziel.dispose(); return false; }
    } catch { return false; }
    const eins: THREE.RenderTargetOptions = { ...ohne, type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.z = new THREE.WebGLRenderTarget(4, 4, eins);
    const zwei: THREE.RenderTargetOptions = { ...ohne, type: THREE.HalfFloatType, format: THREE.RGFormat };
    this.ao = new THREE.WebGLRenderTarget(4, 4, zwei); this.ao2 = new THREE.WebGLRenderTarget(4, 4, zwei);
    this.b = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, { ...ohne, ...hdr })); this.bSumme = new THREE.WebGLRenderTarget(4, 4, { ...ohne, ...hdr });
    this.mSumme = m(SUMME_FS, { tB1: null, tB2: null, tB3: null });
    this.mess = new THREE.WebGLRenderTarget(16, 8, eins); this.bel = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, eins));
    this.mTief = m(TIEF_FS, { tTiefe: null, uNah: 0.1, uFern: 1000 });
    this.mAo = m(AO_FS, { tZ: null, uPx: new THREE.Vector2(), uPr: new THREE.Vector2(), uRadius: 0.5, uPhase: 0 }, { PROBEN: 6 });
    this.mKoerper = m(KOERPER_FS, { tZ: null, uPx: new THREE.Vector2(), uPr: new THREE.Vector2(), uAuf: new THREE.Vector3(), uMitte: new THREE.Vector3(), uA: Array.from({ length: KAPSEL_ZAHL }, () => new THREE.Vector4()), uB: Array.from({ length: KAPSEL_ZAHL }, () => new THREE.Vector4()), uStark: 1 }, { KAPSELN: KAPSEL_ZAHL });
    Object.assign(this.mKoerper, { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, transparent: true });
    // Ohne eingebaute Kantenglättung der Zeichenfläche lässt sich das fertige Bild hineinkopieren: Dann erledigt ein Durchgang Glättung und Schluss
    this.vereint = !this.glatt;
    this.alt = [0, 1].map(() => {
      return new THREE.WebGLRenderTarget(4, 4, this.vereint ? { ...ohne } : { ...ohne, ...hdr });
    });
    const kante: Record<string, unknown> = matchMedia('(pointer: coarse)').matches ? { MIT_KANTE: '' } : {};
    this.mZeit = [{ ...kante }, { ...kante, MIT_AO: '' }].map((d) => { const z = m(this.vereint ? VEREINT_FS : ZEIT_FS, { tBild: null, tTiefe: null, tAlt: null, tAo: null, tBel: null, tB1: null, uSchraeg: new THREE.Vector2(), uBloom: 0.16, uVig: 0.1, uPhase: 0, uBel: 1, uPx: new THREE.Vector2(), uJit: new THREE.Vector2(), uAus: new THREE.Vector2(), uRueck: new THREE.Matrix4(), uNeu: 1, uAo: 1, uScharf: 0.5, uVers: new THREE.Vector4(), uFigO: new THREE.Vector4(), uInv: new THREE.Matrix4() }, d, VS_BEL); return z; });
    this.mFigur = this.mZeit.map((z) => { const f = z.clone(); f.defines = { ...z.defines, MIT_FIGUR: '' }; f.uniforms = z.uniforms; return f; });
    this.mWeich = m(WEICH_FS, { tAo: null, uPx: new THREE.Vector2() });
    this.mHell = m(HELL_FS, { tBild: null, tBel: null, uPx: new THREE.Vector2(), uBel: 1 }, {}, VS_BEL);
    this.mKlein = m(KLEIN_FS, { tBild: null, uPx: new THREE.Vector2() });
    this.mMess = m(MESS_FS, { tBild: null, uPx: new THREE.Vector2() });
    this.mBel = m(BEL_FS, { tMess: null, tAlt: null, uBel: 1, uRate: 0, uNeu: 1, uMax: 2.1 });
    // zwei Fassungen: niedrige Stufe (nur Tonwert und einfache Kantenglättung) · zeitlich geglättet mit Lichthöfen
    const ende = (d: Record<string, unknown>) => m(ENDE_FS, { tBild: null, tAo: null, tB1: null, tB2: null, tB3: null, tBel: null, uPx: new THREE.Vector2(), uAo: 1, uBloom: 0.16, uBel: 1, uVig: 0.1, uScharf: 0.3 }, d, VS_BEL);
    this.mEnde = [ende({})]; this.mEndeZ = ende({ MIT_BLOOM: '', MIT_ZEIT: '' });
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mAo); this.netz.frustumCulled = false; this.s.add(this.netz);
    { // Tonwertwürfel einmal von der Grafikkarte rechnen lassen und als 3D-Textur ablegen
      const N = 32, z = new THREE.WebGLRenderTarget(N * N, N, { ...ohne, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), mat = m(LUT_FS, {}), px = new Uint8Array(N * N * N * 4);
      this.lauf(mat, z); r.readRenderTargetPixels(z, 0, 0, N * N, N, px); r.setRenderTarget(null); z.dispose(); mat.dispose();
      const d = new Uint8Array(px.length); for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) d.set(px.subarray((g * N * N + b * N) * 4, (g * N * N + b * N + N) * 4), (b * N * N + g * N) * 4);
      const lut = new THREE.Data3DTexture(d, N, N, N); lut.format = THREE.RGBAFormat; lut.type = THREE.UnsignedByteType; lut.minFilter = lut.magFilter = THREE.LinearFilter; lut.unpackAlignment = 1; lut.needsUpdate = true;
      for (const x of [...this.mZeit, ...this.mEnde, this.mEndeZ]) x.uniforms.tLut = { value: lut };
    }
    return true;
  }

  /** Kopiert das fertige Bild auf die Zeichenfläche */
  private zeige(z: Ziel) {
    const r = this.r, gl = r.getContext() as WebGL2RenderingContext; r.setRenderTarget(null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, (r.properties.get(z) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer); 
    gl.blitFramebuffer(0, 0, z.width, z.height, 0, 0, z.width, z.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }
  private vereint = false;
  private lauf(mat: THREE.ShaderMaterial, ziel: Ziel | null) { this.netz.material = mat; this.r.setRenderTarget(ziel); this.zeichne(this.s, this.k); }

  /** Meldet alle Programme an (Szene in der Fassung fürs Zwischenbild und die Schritte der Bildkette), damit sie beim Laden gemeinsam übersetzt werden. */
  /** Wohin die Szene gezeichnet wird. Davon hängt ab, welches Programm ein Material bekommt (Farbraum, Tonwerte) */
  get szenenziel(): THREE.WebGLRenderTarget | null { return this.an ? this.ziel : null; }
  bereite(szene: THREE.Object3D, kamera: THREE.Camera) {
    const r = this.r;
    if (!this.an) { r.compile(szene, kamera); return; }
    r.setRenderTarget(this.ziel); r.compile(szene, kamera);
    // Die Schritte genau so anmelden, wie sie laufen (in ein Zwischenbild oder auf den Schirm), sonst entstehen sie im ersten Bild noch einmal
    for (const m of [this.mTief, this.mAo, this.mWeich, this.mKoerper, this.mHell, this.mKlein, this.mMess, this.mBel, this.mSumme, ...this.mZeit, ...this.mFigur]) { this.netz.material = m; r.compile(this.s, this.k); }
    r.setRenderTarget(null);
    for (const m of this.vereint ? this.mEnde : [...this.mEnde, this.mEndeZ]) { this.netz.material = m; r.compile(this.s, this.k); }
  }

  /** Welche Figuren gehen gerade, und wie weit sind sie seit dem letzten Bild gekommen? Aufzurufen, solange vpAlt noch der alte Blick ist. */
  private figuren(u: Record<string, THREE.IUniform>, k: THREE.PerspectiveCamera, W: number, H: number) {
    const e = this.vp.elements, pe = k.projectionMatrix.elements; let n = 0; this.wahl.length = 0;
    for (const [g, a] of gehende) {
      const rad = (g.userData.umkreis as number | undefined) ?? 0.6, o = g.position, x = o.x, y = o.y + 1, z = o.z, w = e[3] * x + e[7] * y + e[11] * z + e[15], d = o.distanceToSquared(a);
      if (w > 0.8 && w < 14 && d > 1e-7 && d < 1) {
        const nah = Math.max(0.5, w - 0.4), mx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w, my = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w, bx = ((rad + 0.02) * pe[0]) / nah, by = (1.05 * pe[5]) / nah;
        const x0 = Math.max(0, Math.floor((mx - bx + 1) * 0.5 * W)), x1 = Math.min(W, Math.ceil((mx + bx + 1) * 0.5 * W)), y0 = Math.max(0, Math.floor((my - by + 1) * 0.5 * H)), y1 = Math.min(H, Math.ceil((my + by + 1) * 0.5 * H));
        if (x1 > x0 && y1 > y0) this.wahl.push({ w, feld: new THREE.Vector4(x0, y0, x1 - x0, y1 - y0), ort: new THREE.Vector4(x, o.y, z, rad * rad), vers: new THREE.Vector4(x - a.x, o.y - a.y, z - a.z, 0).applyMatrix4(this.vpAlt) });
      }
      if (g.parent) a.copy(o); else gehende.delete(g);
    }
    // die nächsten zählen; von hinten nach vorn, damit die vordere gilt
    this.wahl.sort((a, b) => a.w - b.w); n = Math.min(FIGUREN, this.wahl.length); this.wahl.length = n; this.wahl.reverse();
    if (n) u.uInv.value.copy(this.vp).invert();
  }
  /** Schatten der nächsten Figuren in das Bild der Kontaktschatten malen */
  private koerper(k: THREE.PerspectiveCamera, w: number, h: number) {
    const l = schattenkoerper(k, 9, 20); if (!l.length) return;
    const r = this.r, leeren = r.autoClear, m = this.mKoerper, u = m.uniforms, pe = k.projectionMatrix.elements, ziel = this.ao; r.autoClear = false; ziel.scissorTest = true;
    u.tZ.value = this.z.texture; u.uPr.value.set(pe[0], pe[5]); u.uPx.value.set(1 / w, 1 / h); u.uAuf.value.set(0, 1, 0).transformDirection(k.matrixWorldInverse);
    for (const s of l) {
      const nah = Math.max(0.35, s.d - 1.3), bx = 1.45 * pe[0] / nah, by = 1.5 * pe[5] / nah, t = Math.max(0.35, -s.mitte.z), mx = s.mitte.x * pe[0] / t, my = s.mitte.y * pe[5] / t;
      const x0 = Math.max(0, Math.floor((mx - bx + 1) * 0.5 * w)), x1 = Math.min(w, Math.ceil((mx + bx + 1) * 0.5 * w)), y0 = Math.max(0, Math.floor((my - by + 1) * 0.5 * h)), y1 = Math.min(h, Math.ceil((my + by + 1) * 0.5 * h));
      if (x1 <= x0 || y1 <= y0) continue;
      ziel.scissor.set(x0, y0, x1 - x0, y1 - y0); u.uMitte.value = s.mitte; u.uA.value = s.a; u.uB.value = s.b; u.uStark.value = 1 - THREE.MathUtils.smoothstep(s.d, 13, 20); m.uniformsNeedUpdate = true; this.lauf(m, ziel);
    }
    ziel.scissorTest = false; ziel.scissor.set(0, 0, ziel.width, ziel.height); r.autoClear = leeren;
  }
  private figurenLauf(m: THREE.ShaderMaterial, ziel: Ziel) {
    if (!this.wahl.length) return;
    const r = this.r, leeren = r.autoClear, u = m.uniforms; r.autoClear = false; ziel.scissorTest = true;
    for (const f of this.wahl) { ziel.scissor.copy(f.feld); u.uFigO.value.copy(f.ort); u.uVers.value.copy(f.vers); m.uniformsNeedUpdate = true; this.lauf(m, ziel); }
    ziel.scissorTest = false; ziel.scissor.set(0, 0, ziel.width, ziel.height); r.autoClear = leeren;
  }

  render(szene: THREE.Object3D, kamera: THREE.Camera) {
    const r = this.r;
    if (!this.an) { r.toneMappingExposure = this.belichtung; this.zeichne(szene, kamera); return; }
    const jetzt = performance.now(), dt = Math.min(0.1, (jetzt - this.uhr) / 1000); this.uhr = jetzt;
    const st = this.stufe, k = kamera as THREE.PerspectiveCamera, zeitlich = st > 0 && this.zeitlich && k.isPerspectiveCamera;
    r.getDrawingBufferSize(this.gr); const W = this.gr.x, H = this.gr.y, ms = zeitlich ? this.massstab : Math.max(this.massstab, 0.8);
    const w = Math.max(2, Math.round(W * ms)), h = Math.max(2, Math.round(H * ms)), w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2);
    if (this.ziel.width !== w || this.ziel.height !== h) {
      this.ziel.setSize(w, h); this.zielVor.setSize(w, h); this.vorDa = 0; this.z.setSize(w2, h2); this.ao.setSize(w2, h2); this.ao2.setSize(w2, h2);
      this.b.forEach((b, i) => b.setSize(Math.max(1, w2 >> (i + 1)), Math.max(1, h2 >> (i + 1)))); this.bSumme.setSize(this.b[0].width, this.b[0].height);
    }
    if (zeitlich && (this.alt[0].width !== W || this.alt[0].height !== H)) { this.alt.forEach((a) => a.setSize(W, H)); this.frisch = true; }
    const zaehlen = r.info.autoReset; r.info.autoReset = false; r.info.reset(); // die Zählung soll die Szene zeigen, nicht den letzten Schritt
    // Kamerazittern: 16 Lagen innerhalb eines Bildpunkts (Halton 2, 3), nur für dieses eine Bild in die Projektion eingetragen
    let jx = 0, jy = 0; const pe = k.projectionMatrix.elements, p8 = pe[8], p9 = pe[9];
    if (zeitlich) { const i = (this.nr = (this.nr + 1) % 16) + 1; jx = halton(i, 2) - 0.5; jy = halton(i, 3) - 0.5; pe[8] += (jx * 2) / w; pe[9] += (jy * 2) / h; }
    { // Das vorige Bild steht den Spiegelungen zur Verfügung, solange es zum jetzigen Blick passt
      const v = this.ziel; this.ziel = this.zielVor; this.zielVor = v; const e = k.matrixWorld.elements;
      gemeinsam.tVor.value = this.zielVor.texture; gemeinsam.tVorZ.value = this.z.texture; gemeinsam.uVorVP.value = this.vp;
      gemeinsam.uVorAn.value = this.spiegelnd && st > 1 && zeitlich && this.vorDa > 1 && Math.hypot(e[12] - this.ort.x, e[13] - this.ort.y, e[14] - this.ort.z) < 1.5 ? this.nr + 1 : 0; this.vorDa++;
    }
    r.setRenderTarget(this.ziel); this.zeichne(szene, kamera); gemeinsam.uVorAn.value = 0;
    pe[8] = p8; pe[9] = p9;
    let bild = this.ziel.texture, bw = w, bh = h;
    // Belichtung messen und nachführen
    this.mMess.uniforms.tBild.value = bild; this.mMess.uniforms.uPx.value.set(1 / 64, 1 / 32); this.lauf(this.mMess, this.mess);
    const u = this.mBel.uniforms; u.tMess.value = this.mess.texture; u.tAlt.value = this.bel[0].texture; u.uBel.value = this.belichtung; u.uMax.value = this.hoechstens; u.uRate.value = 1 - Math.exp(-dt / 0.55); u.uNeu.value = this.neu ? 1 : 0; this.neu = false;
    this.lauf(this.mBel, this.bel[1]); this.bel.reverse();
    const bel = this.bel[0].texture;
    if (st > 1 && k.isPerspectiveCamera) {
      const t = this.mTief.uniforms; t.tTiefe.value = this.ziel.depthTexture; t.uNah.value = k.near; t.uFern.value = k.far; this.lauf(this.mTief, this.z);
      const a = this.mAo.uniforms; a.tZ.value = this.z.texture; a.uPr.value.set(k.projectionMatrix.elements[0], k.projectionMatrix.elements[5]); a.uPx.value.set(1 / w2, 1 / h2); a.uPhase.value = this.nr;
      this.lauf(this.mAo, this.ao);
      const v = this.mWeich.uniforms; v.tAo.value = this.ao.texture; v.uPx.value.set(1 / w2, 0); this.lauf(this.mWeich, this.ao2);
      v.tAo.value = this.ao2.texture; v.uPx.value.set(0, 1 / h2); this.lauf(this.mWeich, this.ao);
      this.koerper(k, w2, h2);
    }
    const hof = () => {
      const hl = this.mHell.uniforms; hl.tBild.value = bild; hl.tBel.value = bel; hl.uBel.value = this.belichtung; hl.uPx.value.set(1 / bw, 1 / bh); this.lauf(this.mHell, this.b[0]);
      for (let i = 1; i < 3; i++) { this.mKlein.uniforms.tBild.value = this.b[i - 1].texture; this.mKlein.uniforms.uPx.value.set(1 / this.b[i - 1].width, 1 / this.b[i - 1].height); this.lauf(this.mKlein, this.b[i]); }
    };
    if (zeitlich && this.vereint) {
      hof(); // Lichthöfe aus dem neuen Bild, dann alles Weitere in einem Durchgang
      { const s = this.mSumme.uniforms; s.tB1.value = this.b[0].texture; s.tB2.value = this.b[1].texture; s.tB3.value = this.b[2].texture; this.lauf(this.mSumme, this.bSumme); }
      this.vp.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); this.ort.setFromMatrixPosition(k.matrixWorld);
      if (this.ort.distanceToSquared(this.ortAlt) > 9) this.frisch = true;
      const m = this.mZeit[st > 1 ? 1 : 0], u = m.uniforms;
      this.figuren(u, k, W, H);
      u.uRueck.value.copy(this.vp).invert().premultiply(this.vpAlt); this.vpAlt.copy(this.vp); this.ortAlt.copy(this.ort);
      u.tBild.value = bild; u.tTiefe.value = this.ziel.depthTexture; u.tAlt.value = this.alt[0].texture; u.tAo.value = this.ao.texture; u.tBel.value = bel; u.uBel.value = this.belichtung;
      u.tB1.value = this.bSumme.texture; u.uPhase.value = this.nr; u.uSchraeg.value.set(0.75 / w, (this.nr & 1 ? 0.75 : -0.75) / h);
      u.uPx.value.set(1 / w, 1 / h); u.uJit.value.set(-jx / w, -jy / h); u.uAus.value.set(1 / W, 1 / H); u.uNeu.value = this.frisch ? 1 : 0; u.uScharf.value = this.schaerfe; this.frisch = false;
      this.lauf(m, this.alt[1]); if (!u.uNeu.value) this.figurenLauf(this.mFigur[st > 1 ? 1 : 0], this.alt[1]); this.alt.reverse(); this.zeige(this.alt[0]);
      r.info.autoReset = zaehlen; return;
    }
    if (zeitlich) {
      // Wohin gehört jeder Punkt des alten Bildes? Aus dem Blick von eben und dem von jetzt (beide ohne Zittern)
      this.vp.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); this.ort.setFromMatrixPosition(k.matrixWorld);
      if (this.ort.distanceToSquared(this.ortAlt) > 9) this.frisch = true; // Ortswechsel: neu anfangen
      const m = this.mZeit[st > 1 ? 1 : 0], u = m.uniforms;
      this.figuren(u, k, W, H);
      u.uRueck.value.copy(this.vp).invert().premultiply(this.vpAlt); this.vpAlt.copy(this.vp); this.ortAlt.copy(this.ort);
      u.tBild.value = bild; u.tTiefe.value = this.ziel.depthTexture; u.tAlt.value = this.alt[0].texture; u.tAo.value = this.ao.texture; u.tBel.value = bel; u.uBel.value = this.belichtung;
      u.uPx.value.set(1 / w, 1 / h); u.uJit.value.set(-jx / w, -jy / h); u.uAus.value.set(1 / W, 1 / H); u.uNeu.value = this.frisch ? 1 : 0; u.uScharf.value = this.schaerfe; this.frisch = false;
      this.lauf(m, this.alt[1]); if (!u.uNeu.value) this.figurenLauf(this.mFigur[st > 1 ? 1 : 0], this.alt[1]); this.alt.reverse(); bild = this.alt[0].texture; bw = W; bh = H;
    } else this.frisch = true;
    if (st > 0) hof();
    const ende = zeitlich ? this.mEndeZ : this.mEnde[0], e = ende.uniforms;
    e.tBild.value = bild; e.tAo.value = this.ao.texture; e.tB1.value = this.b[0].texture; e.tB2.value = this.b[1].texture; e.tB3.value = this.b[2].texture; e.tBel.value = bel; e.uBel.value = this.belichtung; e.uPx.value.set(1 / bw, 1 / bh); e.uScharf.value = this.schaerfe;
    this.lauf(ende, null);
    r.info.autoReset = zaehlen;
  }
}
