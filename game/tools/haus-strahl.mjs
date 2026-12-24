// Strahlen gegen die sichtbaren Vorderseiten des Hauses. Kleiner Baum über alle Dreiecke.
/** teile: [{ p: Float32Array mit 9 Zahlen je Dreieck }] */
export function baum(teile) {
  let n = 0; for (const t of teile) n += t.p.length / 9;
  const P = new Float32Array(n * 9), T = new Int32Array(n), R = new Uint32Array(n), M = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3);
  let i = 0; teile.forEach((t, nr) => { P.set(t.p, i * 9); for (let k = 0; k < t.p.length / 9; k++) T[i++] = nr; });
  for (let k = 0; k < n; k++) { R[k] = k; for (let a = 0; a < 3; a++) { const x = P[k * 9 + a], y = P[k * 9 + 3 + a], z = P[k * 9 + 6 + a]; lo[k * 3 + a] = Math.min(x, y, z); hi[k * 3 + a] = Math.max(x, y, z); M[k * 3 + a] = (lo[k * 3 + a] + hi[k * 3 + a]) / 2; } }
  const K = new Float32Array(n * 2 * 6 + 12), kind = new Int32Array(n * 2 + 2), zahl = new Int32Array(n * 2 + 2); let frei = 1;
  const stapel = [[0, 0, n]];
  while (stapel.length) {
    const [k, von, anz] = stapel.pop(), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9], d = [-1e9, -1e9, -1e9];
    for (let q = von; q < von + anz; q++) for (let j = 0; j < 3; j++) { const t = R[q] * 3 + j; if (lo[t] < a[j]) a[j] = lo[t]; if (hi[t] > b[j]) b[j] = hi[t]; if (M[t] < c[j]) c[j] = M[t]; if (M[t] > d[j]) d[j] = M[t]; }
    for (let j = 0; j < 3; j++) { K[k * 6 + j] = a[j] - 1e-4; K[k * 6 + 3 + j] = b[j] + 1e-4; }
    const s = [0, 1, 2].map((j) => d[j] - c[j]), ax = s.indexOf(Math.max(...s));
    if (anz <= 6 || s[ax] < 1e-6) { kind[k] = von; zahl[k] = anz; continue; }
    const mitte = (c[ax] + d[ax]) / 2; let l = von, r = von + anz - 1;
    while (l <= r) { if (M[R[l] * 3 + ax] < mitte) l++; else { const t = R[l]; R[l] = R[r]; R[r--] = t; } }
    let m = l - von; if (!m || m === anz) m = anz >> 1;
    kind[k] = frei; zahl[k] = 0; stapel.push([frei, von, m], [frei + 1, von + m, anz - m]); frei += 2;
  }
  const S = new Int32Array(256);
  /** Erster Treffer: { t, teil, hinten } oder null. Ohne beide zählen nur Vorderseiten, so wie beim Zeichnen. Trifft man zuerst eine Rückseite, liegt der Anfang in einem Körper. */
  return (ox, oy, oz, dx, dy, dz, max = 300, beide = false) => {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let best = max, teil = -1, hinten = false, sp = 0; S[sp++] = 0;
    while (sp) {
      const k = S[--sp], o = k * 6;
      let a = (K[o] - ox) * ix, b = (K[o + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b);
      a = (K[o + 1] - oy) * iy; b = (K[o + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      a = (K[o + 2] - oz) * iz; b = (K[o + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      if (t1 < Math.max(t0, 0) || t0 > best) continue;
      if (!zahl[k]) { S[sp++] = kind[k]; S[sp++] = kind[k] + 1; continue; }
      for (let q = kind[k]; q < kind[k] + zahl[k]; q++) {
        const i = R[q] * 9, ax = P[i], ay = P[i + 1], az = P[i + 2], ex = P[i + 3] - ax, ey = P[i + 4] - ay, ez = P[i + 5] - az, fx = P[i + 6] - ax, fy = P[i + 7] - ay, fz = P[i + 8] - az;
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det < 1e-12 && (!beide || det > -1e-12)) continue;
        const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
        const t = (fx * qx + fy * qy + fz * qz) / det; if (t > 1e-5 && (t < best - 2e-5 || (t < best + 2e-5 && !hinten))) { // stoßen zwei Körper aneinander, zählt die Rückseite des vorderen
          best = t; teil = T[R[q]]; hinten = det < 0; }
      }
    }
    return teil < 0 ? null : { t: best, teil, hinten };
  };
}
