// Baut Katze und Nebelkrähe als ein geschlossenes Netz aus weich verschmolzenen Körpern (Abstandsfunktion, Surface Nets),
// mit Fellzeichnung als Eckfarben und Gelenkgewichten. Ausgabe: public/modelle/tiere.bin. Aufruf: node werkzeuge/tiere/bau.mjs
import { writeFileSync } from 'node:fs';
const hy = Math.hypot, kl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = kl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
/** Kegel mit runden Enden von a (Radius r) nach b (Radius s); flach = Stauchung je Achse */
const keg = (a, b, r, s) => (x, y, z) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], p = [x - a[0], y - a[1], z - a[2]], t = kl((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return hy(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - (r + (s - r) * t); };
/** Ellipsoid, um die x-Achse gekippt */
const ell = (c, r, kipp = 0) => { const C = Math.cos(kipp), S = Math.sin(kipp); return (x, y, z) => { const a = x - c[0], y0 = y - c[1], z0 = z - c[2], b = y0 * C + z0 * S, d = -y0 * S + z0 * C, k0 = hy(a / r[0], b / r[1], d / r[2]), k1 = hy(a / r[0] ** 2, b / r[1] ** 2, d / r[2] ** 2); return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; }; };
const paar = (f) => (x, y, z) => f(Math.abs(x), y, z);
const verschmelze = (teile) => (x, y, z) => { let d = teile[0][0](x, y, z); for (let i = 1; i < teile.length; i++) d = smin(d, teile[i][0](x, y, z), teile[i][1]); return d; };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const rausch = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k); let s = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) s += h3(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); return s; };

function netz(f, von, bis, zelle) {
  const n = von.map((a, i) => Math.ceil((bis[i] - a) / zelle) + 1), W = new Float32Array(n[0] * n[1] * n[2]), I = (i, j, k) => i + n[0] * (j + n[1] * k), P = [], idx = new Int32Array(W.length).fill(-1), T = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) W[I(i, j, k)] = f(von[0] + i * zelle, von[1] + j * zelle, von[2] + k * zelle);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let s = [0, 0, 0], z = 0; const e = (a, b) => { const x = W[I(i + a[0], j + a[1], k + a[2])], y = W[I(i + b[0], j + b[1], k + b[2])]; if (x < 0 === y < 0) return; const t = x / (x - y); for (let q = 0; q < 3; q++) s[q] += a[q] + (b[q] - a[q]) * t; z++; };
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { e([0, a, b], [1, a, b]); e([a, 0, b], [a, 1, b]); e([a, b, 0], [a, b, 1]); }
    if (!z) continue; idx[I(i, j, k)] = P.length; P.push([von[0] + (i + s[0] / z) * zelle, von[1] + (j + s[1] / z) * zelle, von[2] + (k + s[2] / z) * zelle]);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = W[I(i, j, k)] < 0, v = (x, y, z) => idx[I(x, y, z)], q = (p, um) => { if (um) p.reverse(); T.push(p[0], p[1], p[2], p[0], p[2], p[3]); };
    if (a !== W[I(i + 1, j, k)] < 0) q([v(i, j - 1, k - 1), v(i, j, k - 1), v(i, j, k), v(i, j - 1, k)], !a);
    if (a !== W[I(i, j + 1, k)] < 0) q([v(i - 1, j, k - 1), v(i - 1, j, k), v(i, j, k), v(i, j, k - 1)], !a);
    if (a !== W[I(i, j, k + 1)] < 0) q([v(i - 1, j - 1, k), v(i, j - 1, k), v(i, j, k), v(i - 1, j, k)], !a);
  }
  const E = 4e-4, grad = (p) => [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += E; b[q] -= E; return (f(...a) - f(...b)) / (2 * E); });
  const N = P.map((p) => { let g; for (let r = 0; r < 3; r++) { g = grad(p); const l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1, d = kl(f(...p), -zelle, zelle); for (let q = 0; q < 3; q++) p[q] -= (d * g[q]) / l; } g = grad(p); const l = hy(...g) || 1; return g.map((x) => x / l); });
  return { P, N, T };
}
/** Schlauch aus einer Punktfolge [x,y,z,r], für dünne Beine und Zehen */
function schlauch(punkte, seiten = 7) {
  const P = [], N = [], T = []; punkte.forEach((p, i) => { const a = punkte[Math.max(0, i - 1)], b = punkte[Math.min(punkte.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hy(...d), t = d.map((x) => x / l), h = Math.abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0];
    let u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]]; const m = hy(...u); u = u.map((x) => x / m); const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    for (let s = 0; s < seiten; s++) { const w = (s / seiten) * Math.PI * 2, n = u.map((x, q) => x * Math.cos(w) + v[q] * Math.sin(w)); N.push(n); P.push(n.map((x, q) => p[q] + x * p[3])); if (i) { const o = (i - 1) * seiten, c = i * seiten, s1 = (s + 1) % seiten; T.push(o + s, o + s1, c + s1, o + s, c + s1, c + s); } } });
  return { P, N, T };
}
const fuege = (...l) => { const o = { P: [], N: [], T: [], C: [], G: [] }; for (const m of l) { const b = o.P.length; o.P.push(...m.P); o.N.push(...m.N); o.C.push(...m.C); o.G.push(...m.G); for (const t of m.T) o.T.push(t + b); } return o; };
const male = (m, farbe, gewicht) => { m.C = m.P.map((p, i) => farbe(...p, m.N[i])); m.G = m.P.map((p) => gewicht(...p)); return m; };
const F = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((x) => x / 255);

// ---------------------------------------------------------------- Katze: sitzt, Blick nach -z, 44 cm hoch
const SCHWANZ = [[0, 0.055, 0.165, 0.019], [0.05, 0.034, 0.192, 0.0185], [0.1, 0.022, 0.172, 0.018], [0.128, 0.019, 0.115, 0.0175], [0.13, 0.019, 0.05, 0.017], [0.116, 0.019, -0.01, 0.016], [0.09, 0.018, -0.058, 0.014], [0.068, 0.017, -0.084, 0.0105]];
const koerper = verschmelze([
  [ell([0, 0.098, 0.085], [0.09, 0.097, 0.1]), 0], [keg([0, 0.13, 0.065], [0, 0.235, -0.028], 0.082, 0.06), 0.05], [ell([0, 0.2, -0.05], [0.05, 0.062, 0.044], 0.3), 0.04], [keg([0, 0.255, -0.042], [0, 0.318, -0.066], 0.049, 0.038), 0.04],
  [paar(keg([0.046, 0.205, -0.03], [0.037, 0.105, -0.075], 0.032, 0.0195)), 0.03], [paar(keg([0.037, 0.105, -0.075], [0.034, 0.028, -0.088], 0.0185, 0.0145)), 0.015], [paar(ell([0.034, 0.0145, -0.103], [0.0175, 0.0145, 0.026])), 0.012],
  [paar(ell([0.068, 0.078, 0.045], [0.035, 0.068, 0.082], 0.35)), 0.025], [paar(keg([0.07, 0.016, 0.03], [0.063, 0.0145, -0.048], 0.017, 0.0155)), 0.018], [paar(ell([0.0625, 0.0145, -0.056], [0.0175, 0.0145, 0.022])), 0.01],
  ...SCHWANZ.slice(1).map((p, i) => [keg(SCHWANZ[i], p, SCHWANZ[i][3], p[3]), i ? 0.006 : 0.02]),
]);
const kopf = verschmelze([
  [ell([0, 0.349, -0.083], [0.0445, 0.039, 0.0455]), 0], [paar(ell([0.0235, 0.3355, -0.1], [0.0225, 0.0215, 0.024])), 0.018], [keg([0, 0.357, -0.108], [0, 0.3425, -0.1335], 0.0165, 0.0085), 0.016], [paar(ell([0.0095, 0.3305, -0.1275], [0.0125, 0.0098, 0.0125])), 0.008], [ell([0, 0.32, -0.122], [0.011, 0.009, 0.0115]), 0.01],
]);
const ohr = paar((x, y, z) => { const q = (z + 0.078) * 1.9; const aus = keg([0.027, 0.372, 0], [0.0405, 0.4235, 0.004], 0.0205, 0.0025)(x, y, q), innen = keg([0.0265, 0.372, -0.0165], [0.0395, 0.417, -0.007], 0.0165, 0.0015)(x, y, q); return smax(aus, -innen, 0.003) * 0.62; });
const auge = paar(ell([0.0195, 0.3525, -0.1205], [0.0098, 0.0088, 0.008]));
const katzeF = (x, y, z) => { let d = koerper(x, y, z); if (y > 0.24) { d = smin(d, smin(kopf(x, y, z), ohr(x, y, z), 0.008), 0.022); d = smax(d, -auge(x, y, z), 0.004); } return smax(d, -y, 0.004); };
const ROT = F(0xa87a50), TIEF = F(0x7a4e2c), HELL = F(0xc6a27a), WEISS = F(0xe9e1d3), ROSA = F(0xb9756a);
function katzeFarbe(x, y, z, n) {
  const a = Math.abs(x), r = rausch(x * 60, y * 60, z * 60) - 0.5, r2 = rausch(x * 22 + 9, y * 22, z * 22) - 0.5; let c = mix(ROT, HELL, kl(0.35 + r * 0.5 - n[1] * 0.25)), s;
  const schwanz = a > 0.02 && y < 0.05 && (x > 0.088 || z > 0.17);
  if (schwanz) { let best = 9, bei = 0; SCHWANZ.slice(1).forEach((p, i) => { const q = SCHWANZ[i], d = p.map((v, j) => v - q[j]), t = kl(((x - q[0]) * d[0] + (y - q[1]) * d[1] + (z - q[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)), e = hy(x - q[0] - d[0] * t, y - q[1] - d[1] * t, z - q[2] - d[2] * t); if (e < best) { best = e; bei = i + t; } }); s = Math.sin(bei * 5.2 + r); c = mix(c, TIEF, ss(0.05, 0.6, s) * 0.75); return [...(bei > 6.3 ? mix(c, WEISS, 0.8) : c), 0.95]; }
  if (y > 0.3) { // Gesicht: das M auf der Stirn, Streifen an den Wangen, weiße Schnauze
    const stirn = ss(0.362, 0.376, y) * ss(-0.045, -0.075, z); c = mix(c, TIEF, stirn * ss(0.1, 0.7, Math.cos(a * 330 + 0.2)) * 0.7);
    c = mix(c, TIEF, ss(0.028, 0.036, a) * ss(0.3, 0.75, Math.sin((y + z * 0.5) * 260 + r * 2)) * 0.6 * ss(-0.115, -0.1, z)); c = mix(c, TIEF, ss(-0.05, -0.02, z) * ss(0.2, 0.7, Math.sin(a * 210 + r)) * 0.55);
    const augen = hy((a - 0.0195) * 1, (y - 0.3525) * 1.1, z + 0.122); c = mix(c, WEISS, ss(0.0165, 0.0125, augen) * 0.55); c = mix(c, F(0x2a1a12), ss(0.0112, 0.0098, augen) * 0.9);
    c = mix(c, WEISS, ss(0.345, 0.334, y + a * 0.35) * ss(-0.092, -0.108, z)); c = mix(c, ROSA, ss(0.0068, 0.0048, hy(x, (y - 0.3405) * 1.25, (z + 0.1405) * 0.8)));
    if (y > 0.385 && a > 0.02) c = n[2] < -0.35 ? mix(ROSA, HELL, 0.35 + r) : mix(c, ROT, 0.5);
    return [...c, y > 0.385 ? 0.22 : z < -0.112 ? 0.12 : 0.45];
  }
  // Rumpf: Aalstrich am Rücken, davon ziehen die Streifen schräg nach unten
  const winkel = Math.atan2(a, z + 0.25 - y * 0.55); s = Math.sin((y * 0.9 + z * 0.75) * 118 + r2 * 5 + a * 14); c = mix(c, TIEF, ss(0.15, 0.75, s) * 0.62 * ss(0.012, 0.04, a) * ss(-0.075, -0.03, z)); c = mix(c, TIEF, ss(0.02, 0.008, a + r * 0.006) * ss(0.0, 0.05, z + (y - 0.2) * 0.45) * 0.7); void winkel;
  const beinring = ss(0.35, 0.8, Math.sin(y * 230 + r * 2)) * ss(0.16, 0.12, y) * ss(-0.05, -0.07, z); c = mix(c, TIEF, beinring * 0.5);
  c = mix(c, WEISS, ss(0.052, 0.03, a + r * 0.012) * ss(-0.045, -0.075, z + r2 * 0.02) * ss(0.12, 0.17, y)); c = mix(c, WEISS, ss(0.05, 0.034, y + r * 0.012) * ss(-0.03, -0.05, z)); c = mix(c, WEISS, ss(-0.5, -0.9, n[1]) * 0.5);
  return [...c, y < 0.035 ? 0.15 : z < -0.03 && y > 0.17 ? 1 : 0.8];
}
// Gelenke: 0 Boden, 1 Brust, 2 Kopf, 3 Ohr links, 4 Ohr rechts, 5 Schwanz, 6 Schwanzspitze
const katzeGewicht = (x, y, z) => {
  if (y < 0.055 && x > 0.085) { const a = ss(0.075, 0.02, z), b = ss(0.0, -0.045, z); return [[0, 1 - a], [5, a - b], [6, b]]; }
  const k = ss(0.268, 0.325, y - (z + 0.06) * 0.35), o = y > 0.375 && Math.abs(x) > 0.012 ? ss(0.38, 0.392, y) : 0, b = ss(0.12, 0.2, y) * (1 - k);
  return o > 0 ? [[2, 1 - o], [x < 0 ? 3 : 4, o]] : [[2, k], [1, b], [0, 1 - k - b]];
};
const katzeNetz = (zelle) => male(netz(katzeF, [-0.13, -0.008, -0.16], [0.165, 0.436, 0.226], zelle), katzeFarbe, katzeGewicht);

// ---------------------------------------------------------------- Nebelkrähe: 47 cm lang, Blick nach -z, Füße auf 0
const SCHW = F(0x17181a), GLANZ = F(0x202226), GRAU = F(0x6d6d6e), GRAUD = F(0x505154), HORN = F(0x17181a);
const kraeheF = verschmelze([
  [ell([0, 0.186, 0.015], [0.056, 0.059, 0.112], 0.36), 0], [keg([0, 0.205, -0.045], [0, 0.25, -0.092], 0.05, 0.034), 0.035], [ell([0, 0.275, -0.112], [0.0285, 0.0275, 0.0365], -0.15), 0.022], [ell([0, 0.257, -0.115], [0.02, 0.019, 0.03]), 0.015],
  [(x, y, z) => keg([0, 0.273, -0.138], [0, 0.2625, -0.198], 0.0125, 0.0022)(x * 1.35, y, z) * 0.8, 0.007], [paar(keg([0.027, 0.15, 0.02], [0.0315, 0.092, 0.012], 0.027, 0.0085)), 0.02],
  [(x, y, z) => { const t = kl((z - 0.09) / 0.155); return Math.max(Math.abs(x) - (0.019 + 0.017 * t), Math.abs(y - (0.162 - t * 0.04 + Math.abs(x) * 0.12)) - 0.0055, z - 0.245 + Math.abs(x) * 0.5, 0.06 - z) * 0.8; }, 0.02],
]);
/** Ein angelegter Flügel: flacher Schild von der Schulter bis über die Schwanzwurzel */
const fluegelF = paar((x, y, z) => { const t = kl((z + 0.05) / 0.25), my = 0.212 - t * 0.062, mx = 0.053 - 0.034 * t * t + 0.004, hoch = 0.047 * Math.sin(Math.PI * (0.18 + 0.72 * Math.pow(t, 0.8))) + 0.004, d = hy((x - mx - (my - y) * 0.12) / 0.0085, (y - my) / hoch, Math.max(0, z - 0.2, -0.05 - z) / 0.012) - 1; return d * 0.0085; });
const kraeheFarbe = (x, y, z, n) => {
  const r = rausch(x * 90, y * 90, z * 45) - 0.5, r2 = rausch(x * 28, y * 28, z * 28) - 0.5; const g = mix(GRAU, GRAUD, kl(0.45 - n[1] * 0.4 + r * 0.7));
  if (z < -0.146 && y > 0.25) return [...mix(HORN, F(0x26272a), kl(n[1])), 0];
  const kopfS = Math.max(ss(0.238, 0.25, y - (z + 0.09) * 0.55 + r2 * 0.012), ss(-0.04, -0.058, z + (y - 0.2) * 0.55 + r2 * 0.016) * ss(0.045, 0.032, Math.abs(x)) * ss(0.15, 0.175, y)), schwanzS = ss(0.088, 0.1, z), bein = 0;
  let c = mix(g, mix(SCHW, GLANZ, kl(n[1] + r)), Math.max(kopfS, schwanzS, bein)); if (schwanzS > 0.5) c = mix(c, F(0x0a0b0d), ss(0.55, 0.9, Math.abs(Math.sin(Math.abs(x) * 420))) * 0.7); return [...c, 0.3];
};
const fluegelFarbe = (x, y, z, n) => { // Deckfedern vorn in Schuppen, dahinter die langen Schwungfedern
  const t = kl((z + 0.05) / 0.25), v = (y - (0.212 - t * 0.062)) / 0.05, r = rausch(x * 90, y * 160, z * 40) - 0.5; const feder = t < 0.42 ? Math.sin((z * 1.2 - Math.abs(Math.sin(v * 9)) * 0.007) * 330) : Math.sin((v * 1.1 + t * 0.7) * 24);
  return [...mix(mix(SCHW, GLANZ, kl(0.3 + n[1] * 0.6 + r)), feder > 0.55 ? F(0x07080a) : F(0x2e3137), Math.abs(feder) ** 3 * 0.55), 0.2]; };
// Gelenke: 0 Boden, 1 Rumpf, 2 Hals, 3 Kopf, 4 Schwanz, 5 angelegte Flügel, 6 Beine
const kraeheGewicht = (x, y, z) => { const v = (-z - 0.03) * 0.75 + (y - 0.2) * 0.75, h = ss(0.0, 0.055, v), k = ss(0.066, 0.094, v), s = ss(0.075, 0.11, z), b = ss(0.13, 0.1, y) * (z < 0.06 ? 1 : 0); return b > 0 ? [[6, b], [1, 1 - b]] : s > 0 ? [[4, s], [1, 1 - s]] : [[3, k], [2, h - k], [1, 1 - h]]; };
const beine = (n) => [-1, 1].flatMap((s) => { const X = s * 0.032, l = [schlauch([[X, 0.1, 0.012, 0.0062], [X, 0.082, 0.014, 0.0044], [X, 0.05, 0.016, 0.0036], [X, 0.014, 0.012, 0.0038], [X, 0.004, 0.01, 0.0034]], n)]; for (const w of [-0.42, 0, 0.42, Math.PI]) { const dx = Math.sin(w), dz = -Math.cos(w), L = w > 3 ? 0.024 : 0.036; l.push(schlauch([[X, 0.007, 0.011, 0.0036], [X + dx * L * 0.5, 0.0062, 0.011 + dz * L * 0.5, 0.0032], [X + dx * L * 0.85, 0.005, 0.011 + dz * L * 0.85, 0.0024], [X + dx * L * 1.12, 0.0018, 0.011 + dz * L * 1.12, 0.0006]], n - 1)); } return l; }).map((m) => male(m, () => [...HORN, 0], () => [[6, 1]]));
const kraeheNetz = (zelle, n) => fuege(male(netz(kraeheF, [-0.075, 0.075, -0.21], [0.075, 0.32, 0.26], zelle), kraeheFarbe, kraeheGewicht), male(netz(fluegelF, [-0.085, 0.09, -0.075], [0.085, 0.275, 0.225], zelle), fluegelFarbe, () => [[5, 1]]), ...beine(n));

// ---------------------------------------------------------------- Schreiben
const teile = [], kopfJson = {}; let ort = 0; const schreibe = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), f = (4 - (b.length % 4)) % 4, o = ort; teile.push(b, Buffer.alloc(f)); ort += b.length + f; return o; };
for (const [name, m] of Object.entries({ katze: katzeNetz(0.006), katzeFern: katzeNetz(0.0115), kraehe: kraeheNetz(0.0062, 7), kraeheFern: kraeheNetz(0.0115, 4) })) {
  const n = m.P.length, p = new Int16Array(n * 4), no = new Int8Array(n * 4), c = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); if (n > 65535) throw new Error('zu groß');
  m.P.forEach((q, i) => { for (let a = 0; a < 3; a++) { p[i * 4 + a] = Math.round(q[a] * 50000); no[i * 4 + a] = Math.round(m.N[i][a] * 127); } for (let a = 0; a < 4; a++) c[i * 4 + a] = Math.round(kl(m.C[i][a]) * 255); const g = m.G[i].filter((x) => x[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), s = g.reduce((a, b) => a + b[1], 0); let rest = 255; g.forEach(([b, w], a) => { si[i * 4 + a] = b; const v = Math.round((w / s) * 255); sw[i * 4 + a] = v; rest -= v; }); sw[i * 4] += rest; });
  kopfJson[name] = { n, t: m.T.length, p: schreibe(p), no: schreibe(no), c: schreibe(c), si: schreibe(si), sw: schreibe(sw), i: schreibe(new Uint16Array(m.T)) }; console.log(name, n, 'Punkte', m.T.length / 3, 'Dreiecke');
}
const j = Buffer.from(JSON.stringify(kopfJson).padEnd(Math.ceil(JSON.stringify(kopfJson).length / 4) * 4)), l = Buffer.alloc(4); l.writeUInt32LE(j.length);
writeFileSync(new URL('../../public/modelle/tiere.bin', import.meta.url), Buffer.concat([l, j, ...teile])); console.log(((ort + j.length) / 1024) | 0, 'KB');
