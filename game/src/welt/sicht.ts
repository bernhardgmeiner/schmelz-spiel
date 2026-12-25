// Freie Sicht auf die Figur: Stämme, Laub und Masten, die der Kamera im Freien zu nahe kommen oder zwischen
// ihr und der Figur stehen, werden gerastert ausgeblendet. So muss die Kamera wegen dünner Dinge nie ausweichen.

import * as THREE from 'three';

export const SICHT = {
  /** Kopf der Figur, w = 1, solange die Kamera ihr folgt */
  uSicht: { value: new THREE.Vector4(0, -99, 0, 0) },
  /** Versatz des Rasters je Bild; 0, wenn das Bild nicht über die Zeit geglättet wird */
  uSichtPh: { value: 0 },
};

/** Figuren, die sich bewegen, mit ihrem Ort im letzten Bild: für die zeitliche Glättung */
export const gehende = new Map<THREE.Object3D, THREE.Vector3>();

/** saeule: Stämme und Masten verschwinden in ganzer Höhe, sonst hinge das obere Stück in der Luft. Bei ihnen ist der Übergang schmal: Ein halb gerasterter Mast über die ganze Bildhöhe sieht wie ein Grafikfehler aus */
const glsl = (saeule: boolean) => /* glsl */ `{ vec3 sz=vWP-cameraPosition; ${saeule ? 'sz.y=0.;' : ''} float sd=length(sz), sw=1.-smoothstep(.8,1.7,sd);
  if(uSicht.w>0.&&sd<12.){ vec3 sf=uSicht.xyz-cameraPosition; ${saeule ? 'sf.y=0.;' : ''} float sl=max(length(sf),.01), st=dot(sz,sf)/sl; vec3 sq=sz-sf*(st/sl); if(sq.y<0.) sq.y=min(sq.y+1.2*st/sl,0.); sw=max(sw,(1.-smoothstep(${saeule ? '.6,1.' : '.4,.85'},length(sq)))*(1.-smoothstep(sl-.8,sl-.35,st))); }${saeule ? '\n  sw=smoothstep(.22,.42,sw);' : ''}
  if(sw>.002&&sw>fract(52.9829189*fract(dot(gl_FragCoord.xy+uSichtPh*vec2(5.588,3.167),vec2(.06711056,.00583715))))) discard; }
`;

/** Ergänzt ein Material, das den Ort in der Welt schon als vWP führt. Nach belege() oder wind() aufrufen. */
export function durchsichtig<T extends THREE.Material>(m: T, saeule = true): T {
  const vorher = m.onBeforeCompile, name = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    vorher.call(m, s, r); Object.assign(s.uniforms, SICHT);
    s.fragmentShader = 'uniform vec4 uSicht; uniform float uSichtPh;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + glsl(saeule));
  };
  m.customProgramCacheKey = () => `sicht${+saeule}-${name}`;
  return m;
}
