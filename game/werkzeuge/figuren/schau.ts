// Nur für die Entwicklung: Figuren einzeln ansehen (http://localhost:5195/werkzeuge/figuren/schau.html).
// Im Fenster: schau.neu({...}), schau.lauf(i, tempo, sekunden, 'geh'|'sitz'|'luft'), schau.bild(i, 'vorne'|'seite'|'hinten'|'gesicht'|'schraeg')
import * as THREE from 'three';
import * as F from '../../src/welt/figur2';
import { gemeinsam, STOFFE } from '../../src/welt/stoffe';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping;
document.body.append(r.domElement);
const n = Object.keys(STOFFE).length, stapel = new THREE.DataArrayTexture(new Uint8Array(n * 4).fill(128), 1, 1, n); stapel.needsUpdate = true; gemeinsam.uStapel.value = stapel;
const s = new THREE.Scene(); s.background = new THREE.Color(0xaeb6bd);
const k = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 200);
s.add(new THREE.HemisphereLight(0xdfe9f2, 0x77705f, 1.5));
const sonne = new THREE.DirectionalLight(0xfff1dc, 2.4); sonne.position.set(3, 6, -4); sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048);
Object.assign(sonne.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 }); sonne.shadow.bias = -0.0004; s.add(sonne, sonne.target);
const boden = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8d949a })); boden.receiveShadow = true; s.add(boden);
const raster = new THREE.GridHelper(400, 400, 0x6b7379, 0x7d858b); raster.position.y = 0.002; s.add(raster);
const fig: F.Figur[] = []; let zeit = 0;
const schau = {
  F, THREE, szene: s, kamera: k, fig,
  bereit: () => F.figurenBereit() && fig.every((f) => f.neu),
  neu(o: Partial<F.FigurOpt> = {}, x = 0, z = 0, dreh = 0) {
    const f = F.baueFigur({ haut: 0xdba27c, haar: 0x46291a, frisur: 'dutt', jacke: 0x34659c, hose: 0x28324a, rucksack: 0xd07428, ...o }, 1);
    f.gruppe.position.set(x, 0, z); f.gruppe.rotation.y = dreh; s.add(f.gruppe); fig.push(f); return fig.length - 1;
  },
  weg() { for (const f of fig) F.entsorge(f); fig.length = 0; },
  /** bewegt Figur i für einige Sekunden vorwärts */
  lauf(i: number, tempo: number, sek: number, art = 'geh') {
    const f = fig[i], dt = 1 / 60;
    for (let t = 0; t < sek; t += dt) {
      zeit += dt; const w = f.gruppe.rotation.y; f.gruppe.position.x -= Math.sin(w) * tempo * dt; f.gruppe.position.z -= Math.cos(w) * tempo * dt; f.gruppe.updateMatrixWorld(true);
      for (const g of fig) { if (g === f) { if (art === 'sitz') F.sitze(g, zeit); else F.bewege(g, 0, 0, zeit, art === 'luft'); } else if (g.sitzt) F.sitze(g, zeit); else F.bewege(g, 0, 0, zeit); }
      r.render(s, k);
    }
    return f.neu ? { tempo: f.neu.tempo, gew: Object.fromEntries(Object.entries(f.neu.gew).filter(([, g]) => g > 0.01).map(([a, g]) => [a, +g.toFixed(2)])), takt: f.neu.takt } : null;
  },
  rendern: () => r.render(s, k),
  bild(i: number, art = 'vorne', ab = 3.4, hoch = 0) {
    const f = fig[i], p = f.gruppe.position, w = f.gruppe.rotation.y, vor = new THREE.Vector3(-Math.sin(w), 0, -Math.cos(w)), re = new THREE.Vector3(Math.cos(w), 0, -Math.sin(w));
    const h = (f.neu?.k.info.groesse ?? 1.7) * f.gruppe.scale.y, ziel = new THREE.Vector3(p.x, p.y + h * 0.52 + hoch, p.z);
    if (art === 'gesicht') { ziel.y = p.y + h * 0.925 + hoch; k.position.copy(ziel).addScaledVector(vor, ab * 0.24).addScaledVector(re, ab * 0.06); }
    else if (art === 'seite') k.position.copy(ziel).addScaledVector(re, ab);
    else if (art === 'hinten') k.position.copy(ziel).addScaledVector(vor, -ab);
    else if (art === 'schraeg') k.position.copy(ziel).addScaledVector(vor, ab * 0.8).addScaledVector(re, ab * 0.6);
    else k.position.copy(ziel).addScaledVector(vor, ab);
    k.position.y += art === 'gesicht' ? 0 : 0.25; k.lookAt(ziel); sonne.target.position.copy(p); sonne.position.copy(p).add(new THREE.Vector3(3, 6, 0).addScaledVector(vor, 4)); s.updateMatrixWorld(true);
    r.render(s, k);
  },
};
Object.assign(window, { schau });
addEventListener('resize', () => { r.setSize(innerWidth, innerHeight); k.aspect = innerWidth / innerHeight; k.updateProjectionMatrix(); });
if (new URLSearchParams(location.search).has('live')) { schau.neu(); const lauf = () => { requestAnimationFrame(lauf); schau.lauf(0, 0, 1 / 60); schau.bild(0, 'schraeg'); }; lauf(); }

// Vergleich: die Puppe der Bewegungsbibliothek mit derselben Bewegung daneben stellen
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
let puppe: { g: THREE.Group; mixer: THREE.AnimationMixer; clips: THREE.AnimationClip[] } | null = null;
Object.assign(schau, {
  async puppe(datei: string, clip: string, t: number, x = 1.2, z = 0) {
    if (!puppe) { const d = await new GLTFLoader().loadAsync(datei); const g = new THREE.Group(); g.add(d.scene); d.scene.rotation.y = Math.PI; d.scene.traverse((o) => { o.frustumCulled = false; if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; }); s.add(g); puppe = { g, mixer: new THREE.AnimationMixer(d.scene), clips: d.animations }; }
    puppe.g.position.set(x, 0, z); puppe.mixer.stopAllAction(); const a = puppe.mixer.clipAction(puppe.clips.find((c) => c.name === clip)!); a.play(); a.time = t; puppe.mixer.update(0);
  },
  /** stellt Figur i genau auf Zeit t einer Bewegung (ohne Überblendung) */
  pose(i: number, clip: string, t: number) {
    const n = fig[i].neu!; n.mixer.stopAllAction(); const a = n.mixer.clipAction(n.k.clips[clip]); a.play(); a.setEffectiveWeight(1); a.time = t; n.mixer.update(0); n.modell.position.y = 0; r.render(s, k);
  },
});
