// Häuser rund um die Schmelz: echte Grundrisse, Fassaden rechnet der Shader.

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GRUPPE_WAND, pseudoZufall } from './bauer';
import { RAND } from './boden';
import { LUFT, type Karte, type P2 } from './karte';
import { gemeinsam } from './stoffe';

const flaeche = (g: P2[]) => { let s = 0; for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const GESCHOSS = 3.3;

/** Umriss um d nach innen versetzen; null, wenn er sich dabei überschlägt */
function einruecken(g: P2[], d: number): P2[] | null {
  const n = g.length, aus: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = g[(i + n - 1) % n], m = g[i], e = g[(i + 1) % n], u = (p: P2, q: P2) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
    const d0 = u(a, m), d1 = u(m, e), nx = -(d0[1] + d1[1]), nz = d0[0] + d1[0], l = Math.hypot(nx, nz) || 1, k = 1 / Math.max(0.45, (nx / l) * -d0[1] + (nz / l) * d0[0]);
    aus.push([m[0] + (nx / l) * k * d, m[1] + (nz / l) * k * d]);
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((g[j][0] - g[i][0]) * (aus[j][0] - aus[i][0]) + (g[j][1] - g[i][1]) * (aus[j][1] - aus[i][1]) < 0) return null; }
  return aus;
}

class Netz {
  pos: number[] = []; nor: number[] = []; farbe: number[] = []; fas: number[] = []; art: number[] = [];
  viereck(a: number[], b: number[], c: number[], d: number[], n: number[], f: THREE.Color, fa: number[][], art: number) {
    for (const [p, q] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]] as [number[], number][]) { this.pos.push(...p); this.nor.push(...n); this.farbe.push(f.r, f.g, f.b); this.fas.push(...fa[q]); this.art.push(art); }
  }
  dreieck(p: number[][], n: number[], f: THREE.Color) { for (const q of p) { this.pos.push(...q); this.nor.push(...n); this.farbe.push(f.r, f.g, f.b); this.fas.push(0, 0, 0, 0); this.art.push(-1); } }
}
const N0 = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];

function material(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uHimmelF = gemeinsam.uHimmelF; s.uniforms.uNacht = gemeinsam.uNacht; s.uniforms.uSpur = gemeinsam.uSpur; s.uniforms.uSpuren = gemeinsam.uSpuren;
    s.vertexShader = 'attribute vec4 fas; attribute float hart; varying vec4 vF; varying float vA; varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vF=fas; vA=hart; vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = /* glsl */ `precision highp sampler2DArray; uniform sampler2DArray uSpur; uniform vec2 uSpuren; varying vec4 vF; varying float vA; varying vec3 vWP; uniform vec3 uHimmelF; uniform float uNacht; float gluehen=0.;
      float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float in1(float x,float a,float w){ return smoothstep(a+w,a-w,abs(x)); }
      ` + s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      if(vA>-.5){ // Fassade: x in Fensterachsen, y in Metern
        float ax=vF.x, y=vF.y, H=vF.z, br=vF.w; float wx=fwidth(ax)*br*.7+.005, wy=fwidth(y)*.7+.005;
        float eg=vA<.5?4.1:3.6, st=y<eg?0.:1.+floor((y-eg)/${GESCHOSS.toFixed(1)}); float yy=y<eg?y:mod(y-eg,${GESCHOSS.toFixed(1)});
        vec2 z=vec2(floor(ax),st); float h=hs(z+floor(vF.z*7.)); float x=(fract(ax)-.5)*br;
        vec3 wandf=diffuseColor.rgb; float klein=1.-smoothstep(.35,1.2,max(wx,wy));
        if(vA<.5){ // Wohnhaus der Gründerzeit
          float laden=1.-step(.5,st);
          float hb=mix(.56,.95,laden), u0=mix(.85,.35,laden), u1=mix(2.75,3.1,laden), my=(u0+u1)*.5, hy=(u1-u0)*.5; bool oben=y>H-.9;
          if(st<.5) wandf*=.82*(1.-.16*in1(mod(y,.5)-.25,.02,wy)*klein);
          if(!oben){
            float um=in1(x,hb+.17,wx)*in1(yy-my,hy+.17,wy); wandf=mix(wandf,min(wandf*1.22+.04,vec3(.93)),um);
            float dach=in1(x,hb+.3,wx)*in1(yy-u1-.33,.09,wy)*(1.-laden); wandf=mix(wandf,wandf*1.18,dach);
            float f=in1(x,hb,wx)*in1(yy-my,hy,wy);
            float gl=f*(1.-in1(x,.035,wx))*(1.-in1(yy-u0-1.32,.035,wy))*in1(x,hb-.07,wx)*in1(yy-my,hy-.07,wy);
            float vor=step(.55,h)*smoothstep(.25,.3,abs(x)); vec3 innen=mix(vec3(.035,.045,.055),vec3(.42,.40,.36),vor*.8);
            vec3 g=mix(innen,uHimmelF*(.45+.35*hs(z*3.1)),.42+.2*smoothstep(-1.,1.,x+yy-1.8));
            if(laden>.5&&h<.35) g=mix(g,vec3(.10,.16,.14),.6);
            wandf=mix(wandf,vec3(.86,.85,.80),f); wandf=mix(wandf,g,gl); gluehen=gl*step(hs(z+9.7),.42);
          }
          wandf*=1.-.22*in1(yy-${(GESCHOSS - 0.02).toFixed(2)},.05,wy)*step(.5,st)*klein; if(y>H-.55) wandf*=1.12-.25*in1(y-H+.5,.05,wy);
        } else { // Zweckbau: Fensterbänder und Platten
          float f=in1(yy-1.95,.78,wy)*step(y,H-.7); float gl=f*(1.-in1(abs(x)-br*.5,.04,wx))*(1.-in1(yy-2.2,.03,wy));
          wandf*=1.-.12*in1(abs(x)-br*.5,.015,wx)*klein; wandf=mix(wandf,vec3(.55,.57,.58),f);
          vec3 g=mix(vec3(.04,.06,.075),uHimmelF*(.5+.25*hs(z)),.5+.2*smoothstep(-1.,1.,x)); wandf=mix(wandf,g,gl); gluehen=gl*step(h,.3);
          if(y<.5) wandf*=.75;
        }
        // Verwitterung: unten und unter der Traufe dunkler, große unregelmäßige Flecken
        float fl=.5;
        if(uSpuren.x>.5){ vec2 wo=vec2(ax*br+vF.z*37.,y); float mp=log2(max(wx,wy)*1.43); vec4 wa=textureLod(uSpur,vec3(wo/13.,0.),max(0.,mp+5.3)), wb=textureLod(uSpur,vec3(wo.x/3.4,y/9.,0.),max(0.,mp+7.2)); fl=wa.r;
          float ab=vA<.5?(y>H-3.?H-.9-y:st>.5?.85-yy:9.):H-.7-y, br2=vA<.5&&y<H-3.?in1(x,.62,.1):1.; // Regenläufer unter Fensterbänken und Traufe
          if(ab>0.&&ab<3.) wandf*=1.-.20*smoothstep(0.,.3,wb.g-.36-ab*.14)*smoothstep(2.6,.2,ab)*br2; }
        wandf*=(.88+.12*smoothstep(0.,2.5,y))*(1.-.10*smoothstep(H-2.2,H,y))*(.89+.20*fl);
        diffuseColor.rgb=wandf;
      } else diffuseColor.rgb*=.9+.2*step(.5,fract(vWP.y*3.))*(1.-smoothstep(.1,.4,fwidth(vWP.y*3.)));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.72,.38)*gluehen*uNacht*.85;');
  };
  m.customProgramCacheKey = () => 'haus';
  return m;
}

export function baueHaeuser(karte: Karte, physik: RAPIER.World, winter: boolean): THREE.Group {
  const r = pseudoZufall(41), gruppe = new THREE.Group(), PUTZ = [0xd9cdb0, 0xcdb9a2, 0xc9cbbf, 0xd3c2b4, 0xd0c8b8, 0xb9c2c3, 0xdad4c4, 0xcbbd9a, 0xc0b0a4, 0xdfd8ca]; // gedeckte Wiener Putztöne
  const zellen = new Map<string, Netz>();
  const koll: number[] = [];
  const baue = (g0: P2[], loecher: P2[][], st: number, wohn: boolean, schmal = false) => {
    const mx = g0.reduce((a, p) => a + p[0], 0) / g0.length, mz = g0.reduce((a, p) => a + p[1], 0) / g0.length, k = `${Math.floor(mx / 170)}:${Math.floor(mz / 170)}`;
    let n = zellen.get(k); if (!n) zellen.set(k, (n = new Netz()));
    const H = wohn ? 4.1 + (st - 1) * GESCHOSS + 0.9 : 3.6 + (st - 1) * GESCHOSS + 0.7;
    const rund = (g: P2[]) => (flaeche(g) < 0 ? [...g].reverse() : g), aussen = rund(g0), innen = loecher.map((l) => [...rund(l)].reverse());
    const farbe = new THREE.Color(wohn ? PUTZ[Math.floor(r() * PUTZ.length)] : [0xe3e1da, 0xd8dcdc, 0xe9e4d6][Math.floor(r() * 3)]);
    const nah = mx > RAND.x0 - 60 && mx < RAND.x1 + 60 && mz > RAND.z0 - 60 && mz < RAND.z1 + 40;
    const ziegel = new THREE.Color(winter ? 0xeaf0f4 : wohn ? [0x9a5138, 0xa65c42, 0x8a4a36, 0x7a6a64][Math.floor(r() * 4)] : 0x9b9a94);
    let d = 0; const ein: P2[][] = [];
    if (wohn && !schmal) for (const v of [4.6, 3.2, 2]) { const e = [aussen, ...innen].map((g) => einruecken(g, v)); if (e.every(Boolean)) { d = v; ein.push(...(e as P2[][])); break; } }
    const DH = d * 0.85;
    [aussen, ...innen].forEach((g, ri) => g.forEach((a, i) => {
      const e = g[(i + 1) % g.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]); if (l < 0.05) return;
      const nx = (e[1] - a[1]) / l, nz = -(e[0] - a[0]) / l, z = Math.max(1, Math.round(l / (wohn ? 2.75 : 3))), br = l / z, o = l < 1.6 ? -1 : wohn ? 0 : 1;
      n!.viereck([a[0], -0.1, a[1]], [e[0], -0.1, e[1]], [e[0], H, e[1]], [a[0], H, a[1]], [nx, 0, nz], farbe, [[0, 0, H, br], [z, 0, H, br], [z, H, H, br], [0, H, H, br]], o);
      if (nah) koll.push(a[0], 0, a[1], e[0], 0, e[1], e[0], 9, e[1], a[0], 0, a[1], e[0], 9, e[1], a[0], 9, a[1]);
      if (d) { const p = ein[ri][i], q = ein[ri][(i + 1) % g.length], ny = 0.76, h = 0.65; // Dachschräge mit kleinem Überstand
        const ue = 0.35; n!.viereck([a[0] + nx * ue, H - 0.15, a[1] + nz * ue], [e[0] + nx * ue, H - 0.15, e[1] + nz * ue], [q[0], H + DH, q[1]], [p[0], H + DH, p[1]], [nx * h, ny, nz * h], ziegel, N0, -1);
        if (l > 9) for (let t = 4; t < l - 3; t += 5.5 + r() * 5) if (r() < 0.45) { const cx = a[0] + ((e[0] - a[0]) * t) / l - nx * (d + 0.6), cz = a[1] + ((e[1] - a[1]) * t) / l - nz * (d + 0.6); kiste(n!, cx, H + DH - 0.6, cz, 0.9, 1.9, 0.6, new THREE.Color(0xb98a72)); } }
    }));
    const deckel = d ? ein : [aussen, ...innen], v = deckel[0].map(([x, z]) => new THREE.Vector2(x, z)), lo = deckel.slice(1).map((l) => l.map(([x, z]) => new THREE.Vector2(x, z))), alle = [...v, ...lo.flat()];
    const oben = d ? ziegel.clone().multiplyScalar(0.8) : ziegel;
    for (const t of THREE.ShapeUtils.triangulateShape(v, lo)) n.dreieck(t.map((i) => [alle[i].x, H + DH, alle[i].y]), [0, 1, 0], oben);
    if (!wohn && Math.abs(flaeche(aussen)) > 500) for (let i = 0; i < 6; i++) { const p = aussen[Math.floor(r() * aussen.length)], q = 0.25 + r() * 0.5; kiste(n, p[0] + (mx - p[0]) * q, H, p[1] + (mz - p[1]) * q, 3 + r() * 5, 1.4, 2 + r() * 3, new THREE.Color(0xc2c6c6)); }
  };
  for (const h of karte.haeuser) baue(h.g, h.l.filter((l) => l.length > 2), h.st, h.art === 'wohn');
  // Weiter weg: erfundene Blocks, damit die Stadt nicht abreißt
  for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) {
    const x = i * 92 + (r() - 0.5) * 8, z = k * 84 + (r() - 0.5) * 8, m = Math.max(Math.abs(x), Math.abs(z)); if (m < LUFT + 34 || Math.hypot(x, z) > 520) continue; if (x > 200 && z < 160 && r() < 0.8) continue;
    const b = 33 + r() * 6, t = 28 + r() * 6; baue([[x - b, z - t], [x + b, z - t], [x + b, z + t], [x - b, z + t]], [[[x - b + 13, z - t + 13], [x + b - 13, z - t + 13], [x + b - 13, z + t - 13], [x - b + 13, z + t - 13]]], 4 + Math.floor(r() * 3), true);
  }
  const mat = material();
  for (const n of zellen.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(n.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(n.farbe, 3)); g.setAttribute('fas', new THREE.Float32BufferAttribute(n.fas, 4)); g.setAttribute('hart', new THREE.Float32BufferAttribute(n.art, 1));
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; gruppe.add(m);
  }
  const ix = new Uint32Array(koll.length / 3); for (let i = 0; i < ix.length; i++) ix[i] = i;
  physik.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(koll), ix).setCollisionGroups(GRUPPE_WAND));
  return gruppe;
}

function kiste(n: Netz, x: number, y: number, z: number, b: number, h: number, t: number, f: THREE.Color) {
  const g: P2[] = [[x - b / 2, z - t / 2], [x + b / 2, z - t / 2], [x + b / 2, z + t / 2], [x - b / 2, z + t / 2]];
  g.forEach((a, i) => { const e = g[(i + 1) % 4], l = Math.hypot(e[0] - a[0], e[1] - a[1]); n.viereck([a[0], y, a[1]], [e[0], y, e[1]], [e[0], y + h, e[1]], [a[0], y + h, a[1]], [(e[1] - a[1]) / l, 0, -(e[0] - a[0]) / l], f, N0, -1); });
  n.dreieck([[g[0][0], y + h, g[0][1]], [g[2][0], y + h, g[2][1]], [g[1][0], y + h, g[1][1]]], [0, 1, 0], f); n.dreieck([[g[0][0], y + h, g[0][1]], [g[3][0], y + h, g[3][1]], [g[2][0], y + h, g[2][1]]], [0, 1, 0], f);
}
