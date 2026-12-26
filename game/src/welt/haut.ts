// Haut und Augen der Figuren im Bild. Die rechte Hälfte des Figurenbilds gehört dem Gesicht (siehe werkzeuge/figuren/haut.py):
// Seine Deckung sagt, wie viel Haarfarbe ein Punkt bekommt (Brauen, Bartschatten). Aus den Helligkeiten entstehen feine Vertiefungen,
// dazu kommen Hautglanz, der rötliche Lichtsaum am Schattenrand und der Lichtpunkt im Auge.
// Merkmal „ton“ je Eckpunkt: rgb = Haarfarbe, a = 1 Haut, 0,5 Auge, 0 alles andere. Bei a = 0 sagt r, was es ist:
// 0 Oberteil (uOben: 0 Jersey, 1 Hemd mit Knöpfen, 2 Feinstrick, 3 Kopftuch), 0,1 Winterjacke mit Zipp, 0,2 Hose (Köper), 0,4 Rucksack und Riemen (Nylon), 0,6 Schuhe, 0,8 Schal und Haube (Strick).
// Bei Haut heißt a = 1 bis 0,8: so viel Haaransatz liegt darüber (rgb ist dann die Farbe der Haarwurzeln).
// Das Gewebe liegt in Metern auf der Ruhehaltung (uRaum), nicht im Figurenbild: Dort hat ein Bildpunkt 2 bis 3 mm, das ist gröber als jeder Faden.

import * as THREE from 'three';
import { SICHT } from './sicht';

const KOPF = /* glsl */ `varying vec4 vTon; flat varying float vArt; float gHaar; uniform float uWimper; varying vec3 vRuh, vRuhN; uniform float uOben, uHoch;
float hz(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float weich(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hz(i),hz(i+vec3(1,0,0)),f.x),mix(hz(i+vec3(0,1,0)),hz(i+vec3(1,1,0)),f.x),f.y),mix(mix(hz(i+vec3(0,0,1)),hz(i+vec3(1,0,1)),f.x),mix(hz(i+vec3(0,1,1)),hz(i+1.),f.x),f.y),f.z); }
/* Falten: schräge, langgezogene Rücken, zur Taille hin dichter */
float falte(vec3 p){ p.x=abs(p.x)+.3; vec3 q=vec3(p.x*7.+p.y*3.,p.y*15.-p.x*8.,p.z*7.); q+=.8*weich(p*9.); return smoothstep(.28,.80,weich(q*.8))*.72+smoothstep(.25,.8,weich(q*1.7+7.))*.28; }
`;

export function haut<T extends THREE.MeshLambertMaterial>(m: T): T {
  const davor = m.onBeforeCompile.bind(m), name = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    davor(s, r); s.uniforms.uWimper = SICHT.uSichtPh; s.uniforms.uRaum = { value: m.userData.raum ?? new THREE.Matrix4() }; s.uniforms.uHoch = { value: m.userData.hoch ?? 1 }; s.uniforms.uOben = { value: m.userData.oben ?? 0 };
    s.vertexShader = 'attribute vec4 ton; varying vec4 vTon; flat varying float vArt; varying vec3 vRuh, vRuhN; uniform mat4 uRaum;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vTon=ton; vArt=ton.a; vRuh=(uRaum*vec4(position,1.)).xyz; vRuhN=mat3(uRaum)*normal;');
    s.fragmentShader = KOPF + s.fragmentShader
      .replace('#include <alphatest_fragment>', /* glsl */ `
      gHaar=0.;
      if(vArt>.1&&vArt<.3) diffuseColor.a*=.34; // untere Wimpern sind feiner
      if(vArt<.3&&diffuseColor.a<.98&&uWimper>0.){ // Wimpern: Härchen für Härchen gestreut, die zeitliche Glättung macht sie weich
        float st=fract(52.9829189*fract(dot(gl_FragCoord.xy+uWimper*vec2(5.588,3.167),vec2(.06711056,.00583715)))); diffuseColor.a=diffuseColor.a>.2+.75*st?1.:0.; }
      if(vArt>.75){
        vec2 fu=fwidth(vMapUv)*vec2(textureSize(map,0)); float fein=1.-smoothstep(.9,3.2,max(fu.x,fu.y));
        if(vMapUv.x>.5){ gHaar=clamp((1.-diffuseColor.a)/.45,0.,1.); diffuseColor.a=1.; diffuseColor.rgb=mix(diffuseColor.rgb,vTon.rgb,gHaar); }
        if(vMapUv.x>.5){ float tl=dot(texture2D(map,vMapUv).rgb,vec3(.3,.6,.1))/.6; diffuseColor.rgb*=mix(clamp(pow(max(tl,.02),.45),.55,1.08),1.,gHaar); } // Falten, Augenhöhlen und Nasenflügel kräftiger
        float an=clamp((1.-vTon.a)*5.,0.,1.);
        if(an>.004){ // Haaransatz: einzelne Wurzeln laufen in die Stirn aus, statt einer geraden Kante
          vec3 pw=fwidth(vRuh); float weit=smoothstep(.0008,.0024,max(pw.x,max(pw.y,pw.z))), quer=smoothstep(.45,.75,abs(normalize(vRuhN).x));
          float s=mix(weich(vec3(vRuh.x*1100.+vRuh.y*120.,vRuh.y*75.,3.)),weich(vec3(vRuh.y*1100.+vRuh.z*160.,vRuh.z*75.,9.)),quer); s=mix(smoothstep(.15,.85,s),.5,weit);
          float g=.75*weich(vec3(vRuh.xy*90.,vRuh.z*90.)); float m=smoothstep(s*.62+g*.3,s*.62+g*.3+.22+.3*weit,an); diffuseColor.rgb=mix(diffuseColor.rgb,vTon.rgb*(.8+.4*s),m); gHaar=max(gHaar,m); }
        if(fein>.01){ // Poren und Fältchen: dunkle Stellen liegen tiefer
          vec2 e=1.25/vec2(textureSize(map,0)); const vec3 L=vec3(.3,.6,.1);
          float h=dot(texture2D(map,vMapUv).rgb,L), hx=dot(texture2D(map,vMapUv+vec2(e.x,0.)).rgb,L)-h; float hy=dot(texture2D(map,vMapUv+vec2(0.,e.y)).rgb,L)-h; hx=clamp(hx,-.09,.09); hy=clamp(hy,-.09,.09);
          vec3 px=dFdx(vWP), py=dFdy(vWP); vec2 ux=dFdx(vMapUv), uy=dFdy(vMapUv); float det=ux.x*uy.y-ux.y*uy.x;
          if(abs(det)>1e-14){ vec3 T=normalize((px*uy.y-py*ux.y)*sign(det)), B=normalize((py*ux.x-px*uy.x)*sign(det)); gN=normalize(gN-(T*hx+B*hy)*2.3*fein*(1.-.6*gHaar)); }
        }
      }
      if(vArt<.1&&diffuseColor.a>.5){ // Kleidung: Falten und Nähte aus dem Stoffbild als Relief, aus der Nähe dazu das Gewebe
        vec2 gr=vec2(textureSize(map,0)), fu=fwidth(vMapUv)*gr; float nah=1.-smoothstep(1.2,5.,max(fu.x,fu.y)); const vec3 L=vec3(.3,.6,.1);
        if(nah>.01&&uOben<2.5){ vec2 e=2.2/gr; float h=dot(texture2D(map,vMapUv,1.).rgb,L), hx=clamp(dot(texture2D(map,vMapUv+vec2(e.x,0.),1.).rgb,L)-h,-.12,.12), hy=clamp(dot(texture2D(map,vMapUv+vec2(0.,e.y),1.).rgb,L)-h,-.12,.12);
          vec3 px=dFdx(vWP), py=dFdy(vWP); vec2 ux=dFdx(vMapUv), uy=dFdy(vMapUv); float det=ux.x*uy.y-ux.y*uy.x;
          if(abs(det)>1e-14){ vec3 T=normalize((px*uy.y-py*ux.y)*sign(det)), B=normalize((py*ux.x-px*uy.x)*sign(det)); gN=normalize(gN-(T*hx+B*hy)*3.4*nah); } }
        { float was=vTon.r; vec3 a=abs(vRuhN); vec2 q=a.y>a.x&&a.y>a.z?vRuh.xz:a.x>a.z?vRuh.zy:vRuh.xy; vec2 fq=fwidth(q); float pix=max(fq.x,fq.y);
          if(pix<.012){ float gross=was>.7?.55:was>.5?.9:was>.3?.22:was>.1?.30:.42; vec2 w=q/gross; vec3 fa=texture(uFarbe,vec3(w,7.)).rgb; fa*=fa*4.; vec2 nn=(texture(uStapel,vec3(w,7.)).gb-.5); float hell=fa.g, st=1.;
            if(was>.7){ // Strick: Rippen mit schrägen Maschen
              float s=q.x/.011, r=abs(fract(s)-.5)*2., m=sin((q.y/.007+abs(fract(s)-.5)*1.6)*6.2832), f=1.-smoothstep(.0022,.0055,pix); hell=mix(1.,.62+.42*(1.-r*r)+.12*m,f); nn=vec2((fract(s)-.5)*1.5,m*.25)*f; st=1.1; }
            else if(was>.5) { hell=mix(1.,hell,.5); st=.5; }
            else if(was>.3){ vec2 k=sin(q/.0032*3.1416); float f=1.-smoothstep(.0007,.0018,pix); hell=mix(1.,hell,.5)*(1.+.14*k.x*k.y*f); st=.6; }
            else if(was>.15){ float d=sin((q.x+q.y*.6)/.0030*6.2832), f=1.-smoothstep(.0006,.0016,pix); hell=mix(1.,hell,1.25)*(1.+.13*d*f); st=.9; }
            else if(was<.05&&uOben>1.5&&uOben<2.5){ // Feinstrick
              float s=q.x/.0052, r=abs(fract(s)-.5)*2., m=sin((q.y/.0044+abs(fract(s)-.5)*1.4)*6.2832), f=1.-smoothstep(.0010,.0030,pix); hell=mix(1.,.76+.30*(1.-r*r)+.10*m,f)*mix(1.,fa.g,.8); nn=nn*.6+vec2((fract(s)-.5)*.8,m*.15)*f; st=1.; }
            else if(was<.05&&uOben>2.5){ // Kopftuch: feiner Webstoff in weichen Faltenzügen vom Gesicht zu den Schultern
              float w=atan(vRuh.x,vRuh.z), y=vRuh.y; vec3 f=vec3(abs(w)*3.4+y*13.,y*5.-abs(w)*1.5,sign(w)*4.); float a1=smoothstep(.22,.78,weich(f)), a2=smoothstep(.2,.8,weich(f*2.3+5.)), unten=smoothstep(1.62*uHoch,1.36*uHoch,y); float h=(a1*.026+a2*.007)*(.45+.55*unten);
              vec3 px=dFdx(vWP), py=dFdy(vWP), r1=cross(py,gN), r2=cross(gN,px); float dt=dot(px,r1); gN=normalize(abs(dt)*gN-sign(dt)*(clamp(dFdx(h),-.004,.004)*r1+clamp(dFdy(h),-.004,.004)*r2));
              hell=mix(1.,hell,.5)*(.74+.34*a1)*(.94+.1*a2); st=.5; }
            else { hell=mix(1.,hell,1.5); st=1.6; }
            float zier=was<.15&&(was>.05||(uOben>.5&&uOben<1.5))?1.:0.; // Jacke oder Hemd
            if(zier>.5){ float fl=falte(vRuh), h=fl*(was>.05?.0060:.0085); vec3 px=dFdx(vWP), py=dFdy(vWP), r1=cross(py,gN), r2=cross(gN,px); float dt=dot(px,r1); // Relief aus der Höhe
              float hx=dFdx(h), hy=dFdy(h); gN=normalize(abs(dt)*gN-sign(dt)*(clamp(hx,-.003,.003)*r1+clamp(hy,-.003,.003)*r2)); hell*=.95+.08*fl;
              if(vRuhN.z>.2&&vRuh.z>0.){ float x=vRuh.x, y=vRuh.y, w=pix*.8;
                if(was>.05){ float z=1.-smoothstep(.0045,.0045+w,abs(x)), t=step(.5,fract(y/.0044)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30+.25*t)*(1.-.5*smoothstep(.002,.0045,abs(x))),z); hell*=1.-.35*(1.-smoothstep(.0,.004,abs(abs(x)-.009))); }
                else if(y<1.36*uHoch+.02){ float naht=1.-smoothstep(.0007,.0007+w,abs(abs(x)-.0155)); hell*=1.-.30*naht*(.5+.5*step(.35,fract(y/.0042)));
                  float ky=(fract(y/.085)-.5)*.085, k=length(vec2(x,ky))+step(1.35*uHoch,y-ky); float kn=1.-smoothstep(.0056,.0056+w,k); hell*=1.-.35*(1.-smoothstep(.0056,.0092,k))*(1.-kn);
                  float loch=1.-smoothstep(.0008,.0008+w,length(vec2(abs(x),abs(ky))-.0014)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.62,.60,.56),diffuseColor.rgb,.25)*(1.-.7*loch)*(.82+.3*smoothstep(.0056,.0040,k)),kn); if(kn>.5) hell=1.; } } }
            diffuseColor.rgb*=clamp(hell,.55,1.4);
            vec3 px=dFdx(vWP), py=dFdy(vWP); vec2 ux=dFdx(q), uy=dFdy(q); float det=ux.x*uy.y-ux.y*uy.x;
            if(abs(det)>1e-14){ vec3 T=normalize((px*uy.y-py*ux.y)*sign(det)), B=normalize((py*ux.x-px*uy.x)*sign(det)); gN=normalize(gN+(T*nn.x+B*nn.y)*st*(1.-smoothstep(.003,.012,pix))); } } }
      }
      #include <alphatest_fragment>`)
      .replace('#include <opaque_fragment>', /* glsl */ `
      if(vDrin<.5){ // Der Himmel ist auf der Sonnenseite heller als gegenüber und unten dunkler: Auch im Schatten bekommt das Gesicht Form
        float form=.56+.62*pow(.5+.5*dot(gN,normalize(uSonneR*vec3(1.,.5,1.)+vec3(0.,.55,0.))),1.4); outgoingLight+=reflectedLight.indirectDiffuse*(min(form,1.1)-1.); }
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
