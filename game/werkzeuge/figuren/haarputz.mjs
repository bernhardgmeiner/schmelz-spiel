// Bereitet das gemeinsame Haarbild auf: eingebackene helle und dunkle Flecken ausgleichen (das Licht macht das Spiel),
// ausgebrannte Kacheln bekommen neue Strähnen entlang der vorhandenen Haarrichtung.
import { sharp } from './gemeinsam.mjs';
import fs from 'node:fs';

/** rest = Anteil der groben Helligkeit, der bleibt; straehnen = Stärke der neu gerechneten Strähnen */
const EIGEN = { braid01: { rest: 0.16, fein: 0.5, straehnen: 0.3 } }, SONST = { rest: 0.55, fein: 1, straehnen: 0 };

export async function haarputz(png, stile = JSON.parse(fs.readFileSync(new URL('./haare.json', import.meta.url), 'utf8')).stile) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height;
  for (const [name, s] of Object.entries(stile)) {
    const o = EIGEN[name] ?? SONST, [u0, v0, u1, v1] = s.rahmen, x0 = Math.floor(u0 * W), x1 = Math.ceil(u1 * W), y0 = Math.floor((1 - v1) * H), y1 = Math.ceil((1 - v0) * H), w = x1 - x0, h = y1 - y0, n = w * h;
    const L = new Float32Array(n), A = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y + y0) * W + x + x0) * 4; L[y * w + x] = (data[i] + data[i + 1] + data[i + 2]) / 765; A[y * w + x] = data[i + 3] / 255; }
    const weich = (q, r) => { let a = q; for (let k = 0; k < 3; k++) for (const quer of [1, 0]) { const z = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0, m = 0; for (let d = -r; d <= r; d++) { const X = quer ? x + d : x, Y = quer ? y : y + d; if (X >= 0 && Y >= 0 && X < w && Y < h) { t += a[Y * w + X]; m++; } } z[y * w + x] = t / m; } a = z; } return a; };
    const g = weich(A, 7), low = weich(L.map((l, i) => l * A[i]), 7).map((l, i) => l / Math.max(g[i], 1e-3));
    let mittel = 0, m = 0; for (let i = 0; i < n; i++) if (A[i] > 0.5) { mittel += L[i]; m++; } mittel /= m || 1;
    let neu = L.map((l, i) => mittel + (low[i] - mittel) * o.rest + (l - low[i]) * o.fein);
    if (o.straehnen) {
      // Haarrichtung aus dem Strukturtensor, dann Rauschen entlang dieser Richtung verwischen
      const xx = new Float32Array(n), xy = new Float32Array(n), yy = new Float32Array(n);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = L[i + 1] - L[i - 1], b = L[i + w] - L[i - w]; xx[i] = a * a; xy[i] = a * b; yy[i] = b * b; }
      const X = weich(xx, 11), Y = weich(yy, 11), Z = weich(xy, 11), R = new Float32Array(n), T = new Float32Array(n);
      for (let i = 0; i < n; i++) { T[i] = 0.5 * Math.atan2(2 * Z[i], X[i] - Y[i]) + Math.PI / 2; const q = Math.sin(i * 12.9898) * 43758.5453; R[i] = q - Math.floor(q); }
      const spur = new Float32Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let t = 0, z = 0; for (const vz of [1, -1]) { let a = x, b = y, vx = 0, vy = 0; for (let k = 0; k < 16; k++) { const i = Math.round(b) * w + Math.round(a), c = Math.cos(T[i]), e = Math.sin(T[i]), f = k ? Math.sign(c * vx + e * vy) || 1 : vz; vx = c * f; vy = e * f; t += R[i]; z++; a += vx; b += vy; if (a < 0 || b < 0 || a > w - 1 || b > h - 1) break; } }
        spur[y * w + x] = t / z - 0.5;
      }
      let q = 0; for (const v of spur) q += v * v; q = Math.sqrt(q / n) || 1; neu = neu.map((l, i) => l + (spur[i] / q) * 0.38 * o.straehnen);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y + y0) * W + x + x0) * 4, l = Math.max(0.12, Math.min(1, neu[y * w + x])) * 255; data[i] = data[i + 1] = data[i + 2] = l; }
  }
  return sharp(data, { raw: { width: W, height: H, channels: 4 } });
}
// Allein aufrufbar: node haarputz.mjs <haare.png> <ziel.webp>
if (process.argv[1]?.endsWith('haarputz.mjs')) await (await haarputz(process.argv[2])).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toFile(process.argv[3]);
