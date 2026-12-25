// Strahlenverfolgung für das Raumlicht (läuft in mehreren Threads, siehe licht.mjs)
import { parentPort, workerData } from 'node:worker_threads';
const { pos, farbe, art, knoten, reihe, gitter: G, gueltig, bodenH, karte: B0 } = workerData; // SharedArrayBuffer-Sichten
const P = new Float32Array(pos), C = new Float32Array(farbe), A = new Uint8Array(art), K = new Float32Array(knoten), R = new Uint32Array(reihe), V = new Uint8Array(gueltig), H = new Float32Array(bodenH);
const stapel = new Int32Array(128);
let hitT = 0, hitI = -1, hitRueck = false;
function strahl(ox, oy, oz, dx, dy, dz, max) {
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0; stapel[sp++] = 0; hitT = max; hitI = -1;
  while (sp) {
    const n = stapel[--sp] * 8;
    let a = (K[n] - ox) * ix, b = (K[n + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b);
    a = (K[n + 1] - oy) * iy; b = (K[n + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    a = (K[n + 2] - oz) * iz; b = (K[n + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    if (t1 < Math.max(t0, 0) || t0 > hitT) continue;
    const anz = K[n + 7], li = K[n + 6];
    if (!anz) { stapel[sp++] = li; stapel[sp++] = li + 1; continue; }
    for (let q = li; q < li + anz; q++) {
      const i = R[q] * 9, ax = P[i], ay = P[i + 1], az = P[i + 2], e1x = P[i + 3] - ax, e1y = P[i + 4] - ay, e1z = P[i + 5] - az, e2x = P[i + 6] - ax, e2y = P[i + 7] - ay, e2z = P[i + 8] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-10 && det < 1e-10) continue;
      const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > 1e-4 && t < hitT) { hitT = t; hitI = R[q]; hitRueck = det < 0; }
    }
  }
}
const lese = (F, x, y, z, nx, ny, nz, aus) => { // F: 12 Werte je Zelle (Tag rgb, Lampe rgb, Tag xyz, Lampe xyz)
  const gx = (x + nx * 0.24 - G.min[0]) / G.zelle - 0.5, gy = (y + ny * 0.24 - G.min[1]) / G.zelle - 0.5, gz = (z + nz * 0.24 - G.min[2]) / G.zelle - 0.5;
  const x0 = Math.floor(gx), y0 = Math.floor(gy), z0 = Math.floor(gz); aus.fill(0); let w = 0;
  for (let k = 0; k < 8; k++) { const cx = x0 + (k & 1), cy = y0 + ((k >> 1) & 1), cz = z0 + (k >> 2); if (cx < 0 || cy < 0 || cz < 0 || cx >= G.nx || cy >= G.ny || cz >= G.nz) continue; const c = cx + G.nx * (cy + G.ny * cz); if (V[c] !== 1) continue;
    const f = (1 - Math.abs(gx - cx)) * (1 - Math.abs(gy - cy)) * (1 - Math.abs(gz - cz)); w += f; const o = c * 12; for (let j = 0; j < 12; j++) aus[j] += F[o + j] * f; }
  if (w > 1e-4) for (let j = 0; j < 12; j++) aus[j] /= w;
  const d = Math.max(0.12, 1 + 1.7 * (aus[6] * nx + aus[7] * ny + aus[8] * nz)), l = Math.max(0.12, 1 + 1.7 * (aus[9] * nx + aus[10] * ny + aus[11] * nz));
  for (let j = 0; j < 3; j++) { aus[j] *= d; aus[j + 3] *= l; }
};
const LAMPE = [11, 9.3, 7.2], TAG = [2.7, 2.95, 3.15], tmp = new Float32Array(12);
parentPort.on('message', ({ von, schritt, strahlen, alt, neu, runde, boden }) => {
  if (boden) { // kurze Verdeckung am Boden: weiche Schatten unter Möbeln und an Wänden
    const B = new Uint8Array(boden), [b, h] = [B0.b, B0.t];
    for (let i = von; i < b * h; i += schritt) {
      const x = B0.x0 + ((i % b) + 0.5) * B0.zelle, z = B0.z0 + (Math.floor(i / b) + 0.5) * B0.zelle, y = H[i] + 0.012; let s = 0; const n = 72;
      for (let k = 0; k < n; k++) { const u = (k + Math.random()) / n, p = Math.random() * 6.2832, r = Math.sqrt(u); strahl(x, y, z, r * Math.cos(p) + 1e-7, Math.sqrt(1 - u) + 1e-7, r * Math.sin(p) + 1e-7, 1.5); if (hitI >= 0 && A[hitI] === 0) s += 1 - (hitT / 1.5) ** 1.5; }
      B[i] = 255 * Math.max(0.12, 1 - 0.95 * s / n);
    }
    parentPort.postMessage(0); return;
  }
  const F = new Float32Array(alt), N = new Float32Array(neu), a = new Float64Array(12);
  for (let c = von; c < G.nx * G.ny * G.nz; c += schritt) {
    if (V[c] !== 1) continue;
    const cx = c % G.nx, cy = Math.floor(c / G.nx) % G.ny, cz = Math.floor(c / (G.nx * G.ny));
    const x = G.min[0] + (cx + 0.5) * G.zelle, y = G.min[1] + (cy + 0.5) * G.zelle, z = G.min[2] + (cz + 0.5) * G.zelle;
    a.fill(0); let rueck = 0; const dreh = Math.random();
    for (let k = 0; k < strahlen; k++) {
      const dy = 1 - (2 * (k + Math.random())) / strahlen, r = Math.sqrt(Math.max(0, 1 - dy * dy)), p = 6.28318 * ((k * 0.618034 + dreh) % 1), dx = r * Math.cos(p) + 1e-9, dz = r * Math.sin(p) + 1e-9;
      strahl(x, y, z, dx, dy + 1e-9, dz, 200);
      let t0 = 0, t1 = 0, t2 = 0, l0 = 0, l1 = 0, l2 = 0;
      if (hitI < 0) { const s = dy > 0 ? 1 : 0.35; t0 = TAG[0] * s; t1 = TAG[1] * s; t2 = TAG[2] * s; }
      else if (A[hitI] === 1) { if (!hitRueck) { l0 = LAMPE[0]; l1 = LAMPE[1]; l2 = LAMPE[2]; } }
      else if (A[hitI] === 2) { t0 = TAG[0]; t1 = TAG[1]; t2 = TAG[2]; }
      else if (hitRueck) rueck++;
      else if (runde > 0) {
        const i = hitI * 9; let nx = (P[i + 4] - P[i + 1]) * (P[i + 8] - P[i + 2]) - (P[i + 5] - P[i + 2]) * (P[i + 7] - P[i + 1]), ny = (P[i + 5] - P[i + 2]) * (P[i + 6] - P[i]) - (P[i + 3] - P[i]) * (P[i + 8] - P[i + 2]), nz = (P[i + 3] - P[i]) * (P[i + 7] - P[i + 1]) - (P[i + 4] - P[i + 1]) * (P[i + 6] - P[i]);
        const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l;
        lese(F, x + dx * hitT, y + dy * hitT, z + dz * hitT, nx, ny, nz, tmp); const f = hitI * 3;
        t0 = tmp[0] * C[f]; t1 = tmp[1] * C[f + 1]; t2 = tmp[2] * C[f + 2]; l0 = tmp[3] * C[f]; l1 = tmp[4] * C[f + 1]; l2 = tmp[5] * C[f + 2];
      }
      a[0] += t0; a[1] += t1; a[2] += t2; a[3] += l0; a[4] += l1; a[5] += l2;
      const ht = t0 + t1 + t2, hl = l0 + l1 + l2; a[6] += ht * dx; a[7] += ht * dy; a[8] += ht * dz; a[9] += hl * dx; a[10] += hl * dy; a[11] += hl * dz;
    }
    if (runde === 0 && rueck > strahlen * 0.3) { V[c] = 2; continue; }
    const ht = a[0] + a[1] + a[2] || 1, hl = a[3] + a[4] + a[5] || 1, o = c * 12;
    for (let j = 0; j < 6; j++) N[o + j] = a[j] / strahlen;
    for (let j = 0; j < 3; j++) { N[o + 6 + j] = a[6 + j] / ht; N[o + 9 + j] = a[9 + j] / hl; }
  }
  parentPort.postMessage(0);
});
