// Augenbrauen neu zeichnen: Die gerechneten Brauen (haut.py) waren zerkratzt und an einer geraden Kante abgeschnitten.
// Alle Köpfe teilen dieselbe Abwicklung, deshalb reicht eine Lage für alle. Gezeichnet wird nur die Deckung (1 = Haut, 0,55 = volle Haarfarbe),
// die Farbe kommt im Spiel dazu (haut.ts). Härchen für Härchen: innen steil nach oben, in der Mitte schräg, außen flach zur Schläfe.
// Aufruf: node brauen.mjs <ordner mit den fertigen .webp> <zielordner> [id ...]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const sharp = createRequire(process.env.GLTF ?? 'C:/Users/kelle/Projekte/schmelz-quellen/werkzeug/gltf/')('sharp');
// dick: Höhe innen in Bildpunkten, bogen: wie hoch die Mitte steigt, dicht: Zahl der Härchen, lang: Länge der Braue
const ART = { w: { dick: 21, bogen: 17, dicht: 250, lang: 172 }, m: { dick: 29, bogen: 10, dicht: 340, lang: 180 } };
const WER = { ja: 'w', kw: 'w', km: 'm', jm: 'm', ew: 'w', em: 'm', aw: 'w', am: 'm', jd: 'm', kd: 'w', okafor: 'w', winkler: 'm', novak: 'w', brandl: 'w', pokorny: 'm', yildiz: 'w', sanja: 'w', ferdl: 'm' };
const ALT = { aw: 0.7, am: 0.8, brandl: 0.62, pokorny: 0.9, ferdl: 0.75 }, KIND = { kw: 0.72, km: 0.72, kd: 0.8 };
function zufall(s) { let a = 0; for (const c of s) a = (a * 31 + c.charCodeAt(0)) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const [von, nach, ...nur] = process.argv.slice(2);
for (const id of nur.length ? nur : Object.keys(WER)) {
  const roh = sharp(path.join(von, id + '.webp')), { width: W, height: H } = await roh.metadata(), { data } = await roh.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (W !== 2048 || H !== 1024) { console.log(id, 'andere Größe', W, H); continue; }
  const r = zufall(id), a = ART[WER[id]], voll = (ALT[id] ?? KIND[id] ?? 1), X0 = 1024, Y0 = H - 788, mitte = Y0 + 228 * 1.713; let s = '';
  const dick = a.dick * (0.88 + 0.24 * r()) * (KIND[id] ? 0.8 : 1), bogen = a.bogen * (0.75 + 0.5 * r()), lang = a.lang * (0.96 + 0.08 * r());
  for (const seite of [-1, 1]) {
    // Längsachse: t = 0 an der Nasenwurzel, 1 an der Schläfe. x kleiner heißt höher auf der Stirn
    const achse = (t) => { const b = t < 0.62 ? Math.sin((t / 0.62) * Math.PI / 2) : 1 - 1.55 * ((t - 0.62) / 0.38) ** 1.6; return [X0 + 319 - bogen * b - 15 * (1 - t) ** 1.5, mitte + seite * (32 + lang * t)]; };
    const hoehe = (t) => dick * (t < 0.12 ? 0.72 + 0.28 * (t / 0.12) : t < 0.55 ? 1 : 1 - 0.84 * ((t - 0.55) / 0.45) ** 1.1);
    const n = Math.round(a.dicht * voll);
    for (let i = 0; i < n; i++) {
      const t = Math.min(0.985, Math.max(0, r() * 1.02 - 0.01)), q = (r() + r()) / 2 - 0.5 + (r() - 0.5) * 0.35, [ax, ay] = achse(t), h = hoehe(t);
      if (t < 0.1 && r() > 0.35 + 6 * t) continue; // innen beginnt sie locker
      // Richtung: innen nach oben, nach außen flacher; obere Härchen neigen sich hinunter, untere hinauf, so entsteht der Grat
      const w = (t < 0.18 ? 1.25 - 2.6 * t : 0.78 - 0.62 * t) - (q < 0 ? 0.55 : 0) * Math.min(1, t * 3) + (r() - 0.5) * 0.3;
      const l = (15 + 9 * r()) * (1 - 0.32 * t) * (0.7 + 0.3 * voll), x = ax + q * h, y = ay, dx = -Math.sin(w) * l, dy = seite * Math.cos(w) * l, k = (r() - 0.5) * 3 + 1.6;
      const mx = x + dx * 0.5 - k * 0.5, my = y + dy * 0.5 + seite * k, b = 0.85 + 0.55 * r(), o = (0.42 + 0.45 * r()) * (1 - 0.35 * Math.abs(q) * 2 * 0.6);
      s += `<path d="M${(x - b / 2).toFixed(1)} ${y.toFixed(1)}Q${(mx - b / 2).toFixed(1)} ${my.toFixed(1)} ${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}Q${(mx + b / 2).toFixed(1)} ${my.toFixed(1)} ${(x + b / 2).toFixed(1)} ${y.toFixed(1)}Z" fill="#fff" fill-opacity="${o.toFixed(2)}" stroke="#fff" stroke-opacity="${(o * 0.5).toFixed(2)}" stroke-width=".5"/>`;
    }
  }
  const bild = (x) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/>${x}</svg>`)).greyscale();
  const haar = await bild(s).raw().toBuffer(), grund = await sharp(await bild(s).png().toBuffer()).blur(4.5).greyscale().raw().toBuffer(), kh = haar.length / (W * H), kg = grund.length / (W * H);
  for (let y = Y0; y < H; y++) for (let x = X0 + 250; x < X0 + 400; x++) {
    const i = y * W + x; // die alten Brauen weg, die neuen dazu, darunter ein Hauch Schatten
    const d = Math.min(1, (haar[i * kh] / 255) * 0.92 + (grund[i * kg] / 255) * 0.5); data[i * 4 + 3] = Math.round(255 * (1 - 0.45 * d));
  }
  await sharp(data, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 90, alphaQuality: 92, effort: 6, smartSubsample: true }).toFile(path.join(nach, id + '.webp'));
  console.log(id, (fs.statSync(path.join(nach, id + '.webp')).size / 1024).toFixed(0), 'KB');
}
