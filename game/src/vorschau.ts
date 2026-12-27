// Nur für die Entwicklung: Welt ohne Spiel, Kamera frei setzbar.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import '@fontsource-variable/bricolage-grotesque/index.css';
import { baueWelt } from './welt';
import { LICHTRAUM } from './welt/erdgeschoss';
import { BODEN, KARTE } from './welt/masse';
import { ECKEN, ECKRAUM, ECKUMRISS, HOEHE, RAUMPLAN } from './welt/raumplan';
import { GITTER, schattenFilter } from './welt/stoffe';
import { istInnen } from './spiel/orte';
import { stand } from './kern/stand';

const q = new URLSearchParams(location.search);
if (q.get('jahr')) stand.einst.jahreszeit = q.get('jahr') as never;
if (q.get('zeit')) stand.einst.zeit = q.get('zeit') as never;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; schattenFilter(); r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
document.body.append(r.domElement);
const s = new THREE.Scene(), k = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1000);
const base64 = (a: ArrayBufferView) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); };
(async () => {
  await RAPIER.init(); await document.fonts.load('700 20px "Bricolage Grotesque Variable"');
  const p = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const w = await baueWelt(s, p, r, () => {});
  p.step();
  Object.assign(window, {
    THREE, szene: s, welt: w, renderer: r, stand,
    bild: (x: number, y: number, z: number, a: number, b: number, c: number, zeit = 3) => {
      k.position.set(x, y, z); k.up.set(0, 1, 0); if (Math.abs(x - a) + Math.abs(z - c) < 0.01) k.up.set(0, 0, -1); k.lookAt(a, b, c); k.updateMatrixWorld();
      const i = istInnen(x, y, z); for (let n = 0; n < 30; n++) w.himmel.update(0.05, zeit, k.position, i);
      w.leben.update(0.016, zeit, k.position); w.sichtbarkeit(k.position); w.licht(true); r.info.reset(); r.render(s, k); return { ...r.info.render };
    },
    strahl: (x: number, y: number, z: number, dx: number, dy: number, dz: number) => { const h = p.castRay(new RAPIER.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), 300, true); return h ? h.timeOfImpact : null; },
    /** Alle Dreiecke im Haus für die Lichtberechnung (tools/licht.mjs) */
    dreiecke: () => {
      const pos: number[] = [], farbe: number[] = [], art: number[] = [], v = new THREE.Vector3();
      const nr: Record<string, number> = { innen: 0, matt: 0, leucht: 1, fenster: 2 };
      for (const [zone, g] of w.zonen) {
        if (zone === 'aussen') continue;
        for (const n of g.children as THREE.Mesh[]) {
          if (!(n.name in nr) || n.userData.fassung === 'fern' || n.userData.merk) continue; // die grobe Zweitfassung nicht doppelt, Türen gehen auf und zu
          const q = n.geometry, P = q.getAttribute('position'), C = q.getAttribute('color'), I = q.index, m = I ? I.count : P.count;
          for (let i = 0; i < m; i += 3) {
            let r0 = 0, g0 = 0, b0 = 0;
            for (let e = 0; e < 3; e++) { const j = I ? I.getX(i + e) : i + e; v.fromBufferAttribute(P, j).applyMatrix4(n.matrixWorld); pos.push(v.x, v.y, v.z); r0 += C.getX(j) / 3; g0 += C.getY(j) / 3; b0 += C.getZ(j) / 3; }
            farbe.push(r0 * 0.92, g0 * 0.92, b0 * 0.92); art.push(nr[n.name]);
          }
        }
      }
      // Bodenhöhe im Erdgeschoß, 10-cm-Raster
      const bodenH = new Array<number>(KARTE.b * KARTE.t);
      for (let i = 0; i < bodenH.length; i++) { const x = KARTE.x0 + ((i % KARTE.b) + 0.5) * KARTE.zelle, z = KARTE.z0 + (Math.floor(i / KARTE.b) + 0.5) * KARTE.zelle; const grube = Math.abs(x) < 8 && z > 14 && z < 32; let y = BODEN; if (grube) { const h = p.castRay(new RAPIER.Ray({ x, y: BODEN + 0.05, z }, { x: 0, y: -1, z: 0 }), 3, true, undefined, (0xffff << 16) | 1); if (h) y = BODEN + 0.05 - h.timeOfImpact; } bodenH[i] = y; }
      return { pos: base64(new Float32Array(pos)), farbe: base64(new Float32Array(farbe)), art: base64(new Uint8Array(art)), gitter: { min: GITTER.min.toArray(), zelle: GITTER.zelle, nx: GITTER.nx, ny: GITTER.ny, nz: GITTER.nz }, bodenH, karte: KARTE, raeume: LICHTRAUM, boxen: RAUMPLAN.map((r) => [r.box[0], r.box[1], r.box[2], r.box[3], HOEHE[r.stock], r.id]), ecken: [...ECKEN.map((e) => [ECKUMRISS.get(e.id), HOEHE[e.stock], e.id]), ...ECKRAUM.map((e) => [e.p.map(([x, z]) => [e.s * x, 43.9 - z]), BODEN, e.id])] };
    },
  });
  document.title = 'bereit';
})();
