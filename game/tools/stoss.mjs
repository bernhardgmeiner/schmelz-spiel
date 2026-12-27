// Woran stößt man an dieser Stelle? node tools/stoss.mjs "x,y,z;x,y,z" (y = Bodenhöhe)
import { ladeHaus } from './haus-lade.mjs';
const { RAPIER, physik, server } = await ladeHaus(), r = (v) => +v.toFixed(2);
for (const s of process.argv[2].split(';')) { const [x, y, z] = s.split(',').map(Number); console.log(s); physik.intersectionsWithShape({ x, y: y + 1.06, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.36, 0.3), (c) => { const t = c.translation(), e = c.halfExtents?.() ?? {}, q = c.rotation(); console.log('   Mitte', r(t.x), r(t.y), r(t.z), 'Maße', r(2 * e.x), r(2 * e.y), r(2 * e.z), 'Drehung', r(2 * Math.atan2(q.y, q.w))); return true; }); }
await server.close(); process.exit(0);
