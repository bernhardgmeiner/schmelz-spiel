// Druckt, wo die Figur stehen kann: node tools/grundriss.mjs x0 z0 x1 z1 y [Raster]. # besetzt, . frei, leer = kein Boden
import { ladeHaus } from './haus-lade.mjs';
const { RAPIER, physik, server } = await ladeHaus(), [x0, z0, x1, z1, y, q = 0.25] = process.argv.slice(2).map(Number);
for (let z = z0; z <= z1; z += q) { let s = ''; for (let x = x0; x <= x1; x += q) { const h = physik.castRay(new RAPIER.Ray({ x, y: y + 1, z }, { x: 0, y: -1, z: 0 }), 1.4, true); let v = !!physik.intersectionWithShape({ x, y: y + 1.06, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.36, 0.3)); s += v ? '#' : h && Math.abs(h.timeOfImpact - 1) < 0.1 ? '.' : ' '; } console.log(z.toFixed(2).padStart(6), s); }
await server.close(); process.exit(0);
