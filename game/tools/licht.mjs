// Rechnet das Raumlicht neu: npm run licht
// Zum Ausprobieren beim Umbauen: node tools/licht.mjs <Adresse> schnell (rauer, aber in einem Sechstel der Zeit)
// Braucht einen laufenden Entwicklungsserver (npm run dev) und Playwright.
import { Worker } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
const url = process.argv[2] ?? 'http://localhost:5199/vorschau.html';
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? (process.platform === 'win32' ? 'C:/Users/kelle/.remake/node_modules/x.js' : import.meta.url))('playwright');
const b = await chromium.launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const s = await b.newPage(); s.on('pageerror', (e) => console.log('Seite:', e.message));
await s.goto(url + '?sommer'); await s.waitForFunction(() => document.title === 'bereit', null, { timeout: 90000 });
const t = await s.evaluate(() => window.dreiecke()); await b.close();
const teile = [Buffer.from(t.pos, 'base64'), Buffer.from(t.farbe, 'base64'), Buffer.from(t.art, 'base64')];
const teile2 = (buf) => { const g = new SharedArrayBuffer(buf.length); new Uint8Array(g).set(buf); return g; };
const pos = teile2(teile[0]), farbe = teile2(teile[1]), art = teile2(teile[2]), n = teile[2].length, P = new Float32Array(pos), G = t.gitter, Z = G.nx * G.ny * G.nz;
console.log(n, 'Dreiecke');
// ---------- Baum ----------
const reihe = new SharedArrayBuffer(n * 4), R = new Uint32Array(reihe), M = new Float32Array(n * 3), mi = new Float32Array(n * 3), ma = new Float32Array(n * 3);
for (let i = 0; i < n; i++) { R[i] = i; for (let k = 0; k < 3; k++) { const a = P[i * 9 + k], c = P[i * 9 + 3 + k], d = P[i * 9 + 6 + k]; mi[i * 3 + k] = Math.min(a, c, d); ma[i * 3 + k] = Math.max(a, c, d); M[i * 3 + k] = (mi[i * 3 + k] + ma[i * 3 + k]) / 2; } }
const knoten = new SharedArrayBuffer(n * 2 * 32), K = new Float32Array(knoten); let frei = 1;
const kasten = (k, von, anz) => { const o = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let q = von; q < von + anz; q++) for (let j = 0; j < 3; j++) { o[j] = Math.min(o[j], mi[R[q] * 3 + j]); o[3 + j] = Math.max(o[3 + j], ma[R[q] * 3 + j]); } for (let j = 0; j < 6; j++) K[k * 8 + j] = o[j] + (j < 3 ? -1e-4 : 1e-4); return o; };
const liste = [[0, 0, n]];
while (liste.length) {
  const [k, von, anz] = liste.pop(); const o = kasten(k, von, anz);
  if (anz <= 4) { K[k * 8 + 6] = von; K[k * 8 + 7] = anz; continue; }
  let best = [1e30, 0, 0];
  for (let ax = 0; ax < 3; ax++) { // Aufteilung nach Oberfläche, 12 Fächer
    let a0 = 1e9, a1 = -1e9; for (let q = von; q < von + anz; q++) { const m = M[R[q] * 3 + ax]; a0 = Math.min(a0, m); a1 = Math.max(a1, m); } if (a1 - a0 < 1e-5) continue;
    const F = Array.from({ length: 12 }, () => [0, 1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    for (let q = von; q < von + anz; q++) { const i = R[q], f = F[Math.min(11, Math.floor((M[i * 3 + ax] - a0) / (a1 - a0) * 12))]; f[0]++; for (let j = 0; j < 3; j++) { f[1 + j] = Math.min(f[1 + j], mi[i * 3 + j]); f[4 + j] = Math.max(f[4 + j], ma[i * 3 + j]); } }
    const fl = (von2, bis) => { let c = 0; const e = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let q = von2; q < bis; q++) { c += F[q][0]; for (let j = 0; j < 3; j++) { e[j] = Math.min(e[j], F[q][1 + j]); e[3 + j] = Math.max(e[3 + j], F[q][4 + j]); } } if (!c) return 0; const [x, y, z] = [e[3] - e[0], e[4] - e[1], e[5] - e[2]]; return c * (x * y + y * z + z * x); };
    for (let q = 1; q < 12; q++) { const w = fl(0, q) + fl(q, 12); if (w < best[0]) best = [w, ax, a0 + (a1 - a0) * q / 12]; }
  }
  let m = von;
  if (best[0] < 1e30) for (let q = von; q < von + anz; q++) if (M[R[q] * 3 + best[1]] < best[2]) { const x = R[q]; R[q] = R[m]; R[m++] = x; }
  if (m === von || m === von + anz) m = von + (anz >> 1);
  const li = frei; frei += 2; K[k * 8 + 6] = li; K[k * 8 + 7] = 0; void o;
  liste.push([li, von, m - von], [li + 1, m, von + anz - m]);
}
// ---------- Rechnen ----------
/** Räume im Erdgeschoß mit schrägen Wänden: Umrisse aus erdgeschoss.ts */
const umriss = (x, z) => t.raeume.some(([s, p]) => { const a = s ? x * s : Math.abs(x); let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && a < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; });
/** Räume und Verteiler aus raumplan.ts */
const imEck = (x, z, p) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
const imPlan = (x, y, z) => t.boxen.find(([a, c, d, e, b]) => y > b - 0.1 && y < b + 3.68 && x > a - 0.15 && x < d + 0.15 && z > c - 0.15 && z < e + 0.15)?.[5] ?? t.ecken.find(([p, b]) => y > b - 0.1 && y < b + 3.68 && imEck(x, z, p))?.[2] ?? null;
const gueltig = new SharedArrayBuffer(Z), V = new Uint8Array(gueltig);
for (let c = 0; c < Z; c++) { const x = G.min[0] + (c % G.nx + 0.5) * G.zelle, y = G.min[1] + (Math.floor(c / G.nx) % G.ny + 0.5) * G.zelle, z = G.min[2] + (Math.floor(c / G.nx / G.ny) + 0.5) * G.zelle, X = Math.abs(x);
  if ((y > 0.2 && y < 4 && umriss(x, z)) || (X < 14 && z > 9 && z < 37.2 && y > -1.3 && y < 11.95) || imPlan(x, y, z) || (X > 13.95 && X < 21.3 && x > 0 && z > 23.9 && z < 36.6 && y > 0.2 && y < 3.95) || (X < 13.95 && z > 37.2 && z < 43.8 && y > 0.2 && y < 4) || (X < 1.6 && z > 43 && z < 57.2 && y > 0.2 && y < 3.8) || (z > 56.9 && z < 83 && y > 0.2 && (X < 10.15 ? y < 3.95 : X < 26.5 && y < 8.4))) V[c] = 1; }
const karte = t.karte, bodenH = new SharedArrayBuffer(karte.b * karte.t * 4); new Float32Array(bodenH).set(t.bodenH);
let alt = new SharedArrayBuffer(Z * 48), neu = new SharedArrayBuffer(Z * 48); const summe = new Float32Array(Z * 12);
const w = cpus().length, W = Array.from({ length: w }, () => new Worker(new URL('./licht-kern.mjs', import.meta.url), { workerData: { pos, farbe, art, knoten, reihe, gitter: G, gueltig, bodenH, karte } }));
const los = (m) => Promise.all(W.map((x, i) => new Promise((ok, f) => { x.once('message', ok); x.once('error', f); x.postMessage({ ...m, von: i, schritt: w }); })));
const RUNDEN = 7, ab = 4;
for (let r = 0; r < RUNDEN; r++) { const z = Date.now(); await los({ strahlen: (r >= ab ? 420 : 64) / (process.argv[3] === 'schnell' ? 6 : 1), alt, neu, runde: r }); [alt, neu] = [neu, alt]; if (r >= ab) { const a = new Float32Array(alt); for (let i = 0; i < summe.length; i++) summe[i] += a[i] / (RUNDEN - ab); } console.log('Runde', r + 1, ((Date.now() - z) / 1000).toFixed(0) + ' s'); }
const boden = new SharedArrayBuffer(karte.b * karte.t); await los({ boden }); W.forEach((x) => x.terminate());
// ---------- Glätten und Lücken (in Wänden) füllen ----------
let F = summe;
const nachbarn = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
for (let glatt = 0; glatt < 2; glatt++) { const g = new Float32Array(F); for (let c = 0; c < Z; c++) if (V[c] === 1) { const x = c % G.nx, y = Math.floor(c / G.nx) % G.ny, z = Math.floor(c / G.nx / G.ny); let s = 3; for (let j = 0; j < 12; j++) g[c * 12 + j] = F[c * 12 + j] * 3; for (const [a, b2, d] of nachbarn) { const X = x + a, Y = y + b2, q = z + d; if (X < 0 || Y < 0 || q < 0 || X >= G.nx || Y >= G.ny || q >= G.nz) continue; const e = X + G.nx * (Y + G.ny * q); if (V[e] !== 1) continue; s++; for (let j = 0; j < 12; j++) g[c * 12 + j] += F[e * 12 + j]; } for (let j = 0; j < 12; j++) g[c * 12 + j] /= s; } F = g; }
const voll = Uint8Array.from(V, (v) => (v === 1 ? 1 : 0));
for (let r = 0; r < 3; r++) { const v2 = voll.slice(); for (let c = 0; c < Z; c++) if (!voll[c]) { const x = c % G.nx, y = Math.floor(c / G.nx) % G.ny, z = Math.floor(c / G.nx / G.ny); let s = 0; const a = new Float32Array(12); for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, q = z + dz; if (X < 0 || Y < 0 || q < 0 || X >= G.nx || Y >= G.ny || q >= G.nz) continue; const e = X + G.nx * (Y + G.ny * q); if (!voll[e]) continue; s++; for (let j = 0; j < 12; j++) a[j] += F[e * 12 + j]; } if (s) { for (let j = 0; j < 12; j++) F[c * 12 + j] = a[j] / s; v2[c] = 1; } } voll.set(v2); }
const aus = new Uint8Array(12 * Z + karte.b * karte.t);
const mittel = {}; for (let c = 0; c < Z; c++) if (V[c] === 1) { const z = G.min[2] + (Math.floor(c / G.nx / G.ny) + 0.5) * G.zelle, x = G.min[0] + (c % G.nx + 0.5) * G.zelle, y = G.min[1] + (Math.floor(c / G.nx) % G.ny + 0.5) * G.zelle, st = y > 7.9 ? 2 : y > 4 ? 1 : 0, k = imPlan(x, y, z) ?? (z < 9 ? 'halle' : z > 57 ? (Math.abs(x) < 10.2 ? 'trakt' : x < 0 ? 'turnsaal' : 'turnsaal2') : z > 37.2 ? 'gang' : Math.abs(x) < 14 ? (st < 2 ? 'atrium' : Math.abs(x) < 8.9 && z > 12.6 && z < 31.4 ? 'hof' : 'stock2') : 'klasse'); const m = (mittel[k] ??= [0, 0, 0]); m[0]++; m[1] += F[c * 12 + 1]; m[2] += F[c * 12 + 4]; }
for (const k in mittel) console.log(k, 'Tag', (mittel[k][1] / mittel[k][0]).toFixed(2), 'Lampen', (mittel[k][2] / mittel[k][0]).toFixed(2));
for (let e = 0; e < 12; e++) { for (let c = 0; c < Z; c++) { let v = e < 6 ? 0 : 128; if (voll[c]) { const f = F[c * 12 + e]; v = e < 6 ? Math.round(Math.sqrt(Math.min(3, Math.max(0, f)) / 3) * 127.5) * 2 : Math.round(((Math.max(-1, Math.min(1, f)) * 0.5 + 0.5) * 255) / 8) * 8; } v = Math.min(255, v); aus[e * Z + c] = v; } }
// Abgelegt wird nur der Unterschied zur Schicht davor, bei Grün und Blau zusätzlich zum Farbkanal davor. Das packt am besten; welt/licht.ts rechnet zurück.
const S = G.nx * G.ny; for (let e = 11; e >= 0; e--) for (let c = Z - 1; c >= 0; c--) { const i = e * Z + c, f = e < 6 && e % 3 > 0; aus[i] = (aus[i] - (c < S ? 0 : aus[i - S]) - (f ? aus[i - Z] - (c < S ? 0 : aus[i - Z - S]) : 0)) & 255; }
aus.set(new Uint8Array(boden), 12 * Z);
const z = gzipSync(aus, { level: 9 }); mkdirSync('public/licht', { recursive: true }); writeFileSync('public/licht/raum2.bin', z); console.log((z.length / 1e6).toFixed(2), 'MB');
