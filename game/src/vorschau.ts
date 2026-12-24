// Nur für die Entwicklung: Welt ohne Spiel, Kamera frei setzbar.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import '@fontsource-variable/bricolage-grotesque/index.css';
import { baueWelt } from './welt';
import { istInnen } from './spiel/orte';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
document.body.append(r.domElement);
const s = new THREE.Scene(), k = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
(async () => {
  await RAPIER.init(); await document.fonts.load('700 20px "Bricolage Grotesque Variable"');
  const p = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const w = await baueWelt(s, p, () => {});
  p.step();
  Object.assign(window, { bild: (x: number, y: number, z: number, a: number, b: number, c: number, zeit = 3) => {
    k.position.set(x, y, z); k.up.set(0, 1, 0); if (Math.abs(x - a) + Math.abs(z - c) < 0.01) k.up.set(0, 0, 1); k.lookAt(a, b, c);
    const i = istInnen(x, y, z); for (let n = 0; n < 30; n++) w.himmel.update(0.05, zeit, k.position, i);
    w.leben.update(0.016, zeit, k.position); w.sichtbarkeit(k.position); r.info.reset(); r.render(s, k); return r.info.render;
  }, strahl: (x: number, y: number, z: number, dx: number, dy: number, dz: number) => { const h = p.castRay(new RAPIER.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), 300, true); return h ? h.timeOfImpact : null; } });
  document.title = 'bereit';
})();
