// Spuren des Winters: Fußabdrücke im Schnee und der Atem, der in der Kälte sichtbar wird.
import * as THREE from 'three';
import { atmende, type Figur } from './figur2';
import { jahreszeit } from '../kern/stand';

const N = 220, W = 64;
function sohle(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!;
  const form = (d: number) => { g.beginPath(); g.ellipse(33, 40, 17 + d, 32 + d, 0.06, 0, 7); g.fill(); g.beginPath(); g.ellipse(30, 98, 13 + d, 19 + d, 0, 0, 7); g.fill(); g.fillRect(20 - d, 60, 21 + d * 2, 28); };
  g.filter = 'none'; for (let i = 6; i >= 0; i--) { g.fillStyle = `rgba(255,255,255,${0.1 + (6 - i) * 0.016})`; form(i * 0.9 - 1); } // weicher Rand, nach innen tiefer
  g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3.4; for (let y = 14; y < 118; y += 8.5) { g.beginPath(); g.moveTo(12, y); g.lineTo(32, y + 4); g.lineTo(54, y); g.stroke(); } // Profil
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
export class Winterspur {
  readonly gruppe = new THREE.Group();
  private tritte: THREE.InstancedMesh; private nr = 0;
  private wolken: THREE.Points; private ort = new Float32Array(W * 3).fill(-999); private art = new Float32Array(W * 2); private v: THREE.Vector3[] = []; private alter = new Float32Array(W).fill(9); private wn = 0;
  private uhr = new WeakMap<Figur, number>();
  readonly an = jahreszeit() === 'winter';
  constructor() {
    const g = new THREE.PlaneGeometry(0.125, 0.3).rotateX(-Math.PI / 2);
    this.tritte = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: sohle(), color: new THREE.Color(0.14, 0.2, 0.33), transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -100 }), N);
    this.tritte.count = 0; this.tritte.frustumCulled = false; this.tritte.renderOrder = 1.2;
    const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.BufferAttribute(this.ort, 3).setUsage(THREE.DynamicDrawUsage)); p.setAttribute('art', new THREE.BufferAttribute(this.art, 2).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uH: { value: 900 } },
      vertexShader: 'attribute vec2 art; uniform float uH; varying float vA; varying vec2 vR; void main(){ vR=vec2(float(gl_VertexID)*7.31,art.x); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; vA=art.y*smoothstep(.35,.9,-p.z); gl_PointSize=min(art.x*uH*projectionMatrix[1][1]*.5/max(-p.z,.1),420.); }',
      fragmentShader: `varying float vA; varying vec2 vR;
        float z(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float w(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(z(i),z(i+vec2(1,0)),f.x),mix(z(i+vec2(0,1)),z(i+1.),f.x),f.y); }
        void main(){ // Schwaden statt Kugeln: Der Rand zerfranst, innen reißt der Hauch auf
          vec2 p=gl_PointCoord-.5; float c=cos(vR.x),s=sin(vR.x); vec2 q=mat2(c,s,-s,c)*p*3.4+vR.x+vR.y*2.2; float n=w(q)*.6+w(q*2.3+3.)*.4;
          float r=length(p)*2.+(n-.5)*.75; float a=vA*.42*pow(max(0.,1.-r*r),1.3)*smoothstep(.22,.72,n)*smoothstep(1.,.8,length(p)*2.); if(a<.003) discard; gl_FragColor=vec4(.86,.89,.93,a); }`,
    });
    this.wolken = new THREE.Points(p, m); this.wolken.frustumCulled = false; this.wolken.renderOrder = 5;
    const groesse = new THREE.Vector4(); this.wolken.onBeforeRender = (r) => { r.getCurrentViewport(groesse); m.uniforms.uH.value = groesse.w; };
    for (let i = 0; i < W; i++) this.v.push(new THREE.Vector3());
    this.gruppe.add(this.tritte, this.wolken); this.gruppe.visible = this.an;
  }
  private static M = new THREE.Matrix4(); private static Q = new THREE.Quaternion(); private static S = new THREE.Vector3(); private static P = new THREE.Vector3(); private static Y = new THREE.Vector3(0, 1, 0);
  /** Ein Abdruck. links spiegelt die Sohle, weit = wie sehr er beim Laufen verwischt */
  tritt(x: number, y: number, z: number, gier: number, links: boolean, weit = 0) {
    if (!this.an) return; const c = Winterspur;
    c.M.compose(c.P.set(x, y + 0.012, z), c.Q.setFromAxisAngle(c.Y, gier + (links ? 0.1 : -0.1)), c.S.set(links ? -1 : 1, 1, 1 + weit * 0.25));
    // gespiegelte Fläche: Umlaufsinn dreht sich, darum beidseitig
    (this.tritte.material as THREE.Material).side = THREE.DoubleSide;
    this.tritte.setMatrixAt(this.nr++ % N, c.M); this.tritte.count = Math.min(N, this.nr); this.tritte.instanceMatrix.needsUpdate = true;
  }
  /** Atem aller Figuren, die im Freien nahe sind: ausatmen alle paar Sekunden, beim Laufen öfter, beim Reden stoßweise */
  update(dt: number) {
    if (!this.an) return; let lebt = false;
    atmende(9, (f, mund, vor, tempo) => {
      let u = this.uhr.get(f); if (u === undefined) u = Math.random() * 3; u -= dt * (tempo > 2.5 ? 2.6 : f.redet || f.lacht !== undefined ? 1.8 : 1);
      if (u < 0.75 && Math.random() < dt * 18) this.hauch(mund, vor, tempo); if (u <= 0) u = 3 + Math.random() * 0.9; this.uhr.set(f, u);
    });
    for (let i = 0; i < W; i++) {
      if (this.alter[i] > 1.7) { if (this.art[i * 2 + 1]) { this.art[i * 2 + 1] = 0; lebt = true; } continue; } lebt = true;
      const a = Math.min(1.7, (this.alter[i] += dt)), v = this.v[i], b = Math.exp(-dt * 2.6); v.x *= b; v.z *= b; v.y += (0.09 - v.y) * (1 - b);
      this.ort[i * 3] += v.x * dt; this.ort[i * 3 + 1] += v.y * dt; this.ort[i * 3 + 2] += v.z * dt;
      this.art[i * 2] = 0.06 + 0.26 * Math.sqrt(a / 1.7); this.art[i * 2 + 1] = 0.095 * Math.min(1, a / 0.12) * (1 - a / 1.7) ** 1.5;
    }
    this.wolken.visible = lebt; if (lebt) { this.wolken.geometry.attributes.position.needsUpdate = true; this.wolken.geometry.attributes.art.needsUpdate = true; }
  }
  private hauch(m: THREE.Vector3, vor: THREE.Vector3, tempo: number) {
    const i = this.wn++ % W, z = () => (Math.random() - 0.5) * 0.14; this.ort[i * 3] = m.x + vor.x * 0.03; this.ort[i * 3 + 1] = m.y; this.ort[i * 3 + 2] = m.z + vor.z * 0.03;
    this.v[i].copy(vor).multiplyScalar(0.55 + tempo * 0.75).add(Winterspur.P.set(z(), z() - 0.04, z())); this.alter[i] = 0;
  }
}
