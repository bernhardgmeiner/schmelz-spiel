// Haut und Augen der Figuren im Bild. Die rechte Hälfte des Figurenbilds gehört dem Gesicht (siehe werkzeuge/figuren/haut.py):
// Seine Deckung sagt, wie viel Haarfarbe ein Punkt bekommt (Brauen, Bartschatten). Aus den Helligkeiten entstehen feine Vertiefungen,
// dazu kommen Hautglanz, der rötliche Lichtsaum am Schattenrand und der Lichtpunkt im Auge.
// Merkmal „ton“ je Eckpunkt: rgb = Haarfarbe, a = 1 Haut, 0,5 Auge, 0 alles andere.

import * as THREE from 'three';
import { SICHT } from './sicht';

const KOPF = /* glsl */ `varying vec4 vTon; flat varying float vArt; float gHaar; uniform float uWimper;\n`;

export function haut<T extends THREE.MeshLambertMaterial>(m: T): T {
  const davor = m.onBeforeCompile.bind(m), name = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    davor(s, r); s.uniforms.uWimper = SICHT.uSichtPh;
    s.vertexShader = 'attribute vec4 ton; varying vec4 vTon; flat varying float vArt;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vTon=ton; vArt=ton.a;');
    s.fragmentShader = KOPF + s.fragmentShader
      .replace('#include <alphatest_fragment>', /* glsl */ `
      gHaar=0.;
      if(vArt>.1&&vArt<.3) diffuseColor.a*=.34; // untere Wimpern sind feiner
      if(vArt<.3&&diffuseColor.a<.98&&uWimper>0.){ // Wimpern: Härchen für Härchen gestreut, die zeitliche Glättung macht sie weich
        float st=fract(52.9829189*fract(dot(gl_FragCoord.xy+uWimper*vec2(5.588,3.167),vec2(.06711056,.00583715)))); diffuseColor.a=diffuseColor.a>.2+.75*st?1.:0.; }
      if(vArt>.75){
        vec2 fu=fwidth(vMapUv)*vec2(textureSize(map,0)); float fein=1.-smoothstep(.9,3.2,max(fu.x,fu.y));
        if(vMapUv.x>.5){ gHaar=clamp((1.-diffuseColor.a)/.45,0.,1.); diffuseColor.a=1.; diffuseColor.rgb=mix(diffuseColor.rgb,vTon.rgb,gHaar); }
        if(fein>.01){ // Poren und Fältchen: dunkle Stellen liegen tiefer
          vec2 e=1.25/vec2(textureSize(map,0)); const vec3 L=vec3(.3,.6,.1);
          float h=dot(texture2D(map,vMapUv).rgb,L), hx=dot(texture2D(map,vMapUv+vec2(e.x,0.)).rgb,L)-h; float hy=dot(texture2D(map,vMapUv+vec2(0.,e.y)).rgb,L)-h; hx=clamp(hx,-.09,.09); hy=clamp(hy,-.09,.09);
          vec3 px=dFdx(vWP), py=dFdy(vWP); vec2 ux=dFdx(vMapUv), uy=dFdy(vMapUv); float det=ux.x*uy.y-ux.y*uy.x;
          if(abs(det)>1e-14){ vec3 T=normalize((px*uy.y-py*ux.y)*sign(det)), B=normalize((py*ux.x-px*uy.x)*sign(det)); gN=normalize(gN-(T*hx+B*hy)*2.3*fein*(1.-.6*gHaar)); }
        }
      }
      if(vArt<.1&&diffuseColor.a>.98){ // Kleidung: Falten und Nähte aus dem Stoffbild als Relief, aus der Nähe dazu das Gewebe
        vec2 gr=vec2(textureSize(map,0)), fu=fwidth(vMapUv)*gr; float nah=1.-smoothstep(1.2,5.,max(fu.x,fu.y)); const vec3 L=vec3(.3,.6,.1);
        if(nah>.01){ vec2 e=2.2/gr; float h=dot(texture2D(map,vMapUv,1.).rgb,L), hx=clamp(dot(texture2D(map,vMapUv+vec2(e.x,0.),1.).rgb,L)-h,-.12,.12), hy=clamp(dot(texture2D(map,vMapUv+vec2(0.,e.y),1.).rgb,L)-h,-.12,.12);
          vec2 g=vMapUv*gr*2.6; float web=sin(g.x*3.1416)*sin(g.y*3.1416), wn=(1.-smoothstep(.12,.42,max(fu.x,fu.y))); diffuseColor.rgb*=1.+.07*web*wn;
          vec3 px=dFdx(vWP), py=dFdy(vWP); vec2 ux=dFdx(vMapUv), uy=dFdy(vMapUv); float det=ux.x*uy.y-ux.y*uy.x;
          if(abs(det)>1e-14){ vec3 T=normalize((px*uy.y-py*ux.y)*sign(det)), B=normalize((py*ux.x-px*uy.x)*sign(det)); gN=normalize(gN-(T*hx+B*hy)*3.4*nah); } }
      }
      #include <alphatest_fragment>`)
      .replace('#include <opaque_fragment>', /* glsl */ `
      if(vArt<.1){ // Stoff: feine Fasern fangen am Rand Licht, matt und in der eigenen Farbe; Leder und dunkler Stoff glänzen ganz leicht
        vec3 V=normalize(cameraPosition-vWP); float nv=clamp(dot(gN,V),0.,1.), d=pow(1.-nv,3.); vec3 E=outgoingLight/max(diffuseColor.rgb,vec3(.02));
        outgoingLight+=E*(sqrt(max(diffuseColor.rgb,vec3(0.)))*.10+.012)*d; }
      if(vArt>.3){
        vec3 V=normalize(cameraPosition-vWP), n=gN; float nv=clamp(dot(n,V),0.,1.); vec3 L=uSonneR, E;
        if(vDrin>.5){ vec3 q=(vWP+n*.24-uGMin)/uGGr; vec3 d=texture(uL1,q).rgb*2.-1.; L=normalize(d+vec3(0.,.35,0.)+V*.12); E=raumlicht(vWP,L); }
        else E=reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(.03))*1.1+reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.03))*.35;
        vec3 H=normalize(L+V); float nl=dot(n,L), nh=max(dot(n,H),0.), F=.028+.22*pow(1.-nv,5.)*smoothstep(.02,.35,nv);
        if(vArt>.75){
          // zwei Glanzkeulen: breite von der Haut, enge vom Fett auf Nase und Stirn
          float gl=(.62*pow(nh,14.)*2.2+.38*pow(nh,46.)*6.)*smoothstep(-.1,.35,nl);
          outgoingLight+=min(E*F*gl*1.25,vec3(.05)+.55*outgoingLight)*(1.-gHaar)*smoothstep(.82,.99,vTon.a); // nie heller als die Haut selbst trägt, nichts auf der Kopfhaut unter dem Haar
          float saum=clamp((nl+.38)/1.38,0.,1.)-clamp(nl,0.,1.); outgoingLight+=diffuseColor.rgb*vec3(1.,.30,.16)*E*saum*.30;
          outgoingLight+=diffuseColor.rgb*E*pow(1.-nv,4.)*.10; // feiner Flaum am Rand
        } else {
          if(diffuseColor.r>diffuseColor.g*1.3&&diffuseColor.r<.45) outgoingLight*=vec3(.92,clamp(diffuseColor.r*.6/max(diffuseColor.g,.01),1.,1.8),clamp(diffuseColor.r*.33/max(diffuseColor.b,.01),.3,1.)); // braune Iris: Braun, nicht Rot
          vec3 N=normalize(vWN); vec3 R=reflect(-V,N); vec3 seit=normalize(cross(vec3(0.,1.,0.),V)); vec3 K=normalize(V+vec3(0.,.34,0.)+seit*(dot(seit,L)>0.?.30:-.30)); // Fenster oder Himmel spiegeln sich schräg über der Iris
          // Augenweiß ist nie weiß: Lid und Wimpern werfen Schatten, in den Winkeln wird es rötlich und dunkel
          float weiss=smoothstep(.0,.25,dot(diffuseColor.rgb,vec3(.33))-.22), rand=1.-clamp(dot(N,V),0.,1.);
          outgoingLight*=mix(vec3(1.),vec3(.80,.74,.71),weiss)*(1.-.55*smoothstep(-.05,.42,N.y))*mix(vec3(1.),vec3(.62,.44,.40),smoothstep(.10,.55,rand));
          float licht=clamp(dot(E,vec3(.33)),.18,.75);
          outgoingLight+=licht*(.95*smoothstep(.989,.996,dot(R,K))+.10*smoothstep(.93,.985,dot(R,K)));
        }
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => name + '-haut';
  return m;
}
