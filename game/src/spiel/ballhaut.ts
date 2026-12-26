// Basketball aus Code: genarbtes Orange mit den schwarzen Nähten.
import * as THREE from 'three';
import { beleuchte } from '../welt/stoffe';

export function baueStoffBall(r: number): THREE.Mesh {
  const B = 512, H = 256, c = document.createElement('canvas'); c.width = B; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#b8602c'; g.fillRect(0, 0, B, H);
  for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(60,25,8,.16)' : 'rgba(255,190,130,.12)'; g.fillRect(Math.random() * B, Math.random() * H, 2, 2); }
  g.strokeStyle = '#1d1613'; g.lineWidth = 5; const linie = (f: (u: number) => [number, number]) => { g.beginPath(); for (let i = 0; i <= 80; i++) { const [x, y] = f(i / 80); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); };
  linie((u) => [u * B, H / 2]); for (const x of [0, B / 2, B]) linie((u) => [x, u * H]);
  for (const s of [-1, 1]) linie((u) => [u * B, H / 2 + s * Math.cos(u * Math.PI * 4) * H * 0.2 + s * H * 0.06]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), beleuchte(new THREE.MeshLambertMaterial({ map: t }))); m.castShadow = true; m.name = 'freiball'; return m;
}
