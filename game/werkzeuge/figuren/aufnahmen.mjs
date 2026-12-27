// Echte Bewegungsaufnahmen (100STYLE, Ian Mason u. a. 2022, CC BY 4.0, doi.org/10.5281/zenodo.8127870)
// und der Carnegie Mellon University (mocap.cs.cmu.edu, frei nutzbar; erstellt mit Mitteln der NSF, EIA-0196217)
// auf das Skelett der Spielfiguren übertragen und saubere Schleifen herausschneiden. Benutzt von bewegung.mjs.
import fs from 'node:fs'; import path from 'node:path';
import { QUELLEN, qmul, qinv, qdreh } from './gemeinsam.mjs';
export const ORT_CMU = path.join(QUELLEN, 'animation/cmu/inhalt');
export const ORT = path.join(QUELLEN, 'animation/100style/inhalt');
const grad = Math.PI / 180, DT = 1 / 60;
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, minus = (a, b) => a.map((x, i) => x - b[i]), plus = (a, b) => a.map((x, i) => x + b[i]), mal = (a, s) => a.map((x) => x * s);
const achse = (i, w) => { const q = [0, 0, 0, Math.cos(w / 2)]; q[i] = Math.sin(w / 2); return q; };
const zwischen = (a, b) => { a = norm(a); b = norm(b); const q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]]; const l = Math.hypot(...q); return q.map((x) => x / l); };
const qdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const qnlerp = (a, b, t) => { const s = qdot(a, b) < 0 ? -1 : 1, q = a.map((x, i) => x * (1 - t) + b[i] * s * t), l = Math.hypot(...q); return q.map((x) => x / l); };

/**
 * Liest eine BVH-Datei. 100STYLE heißt Stil_Art (Ruhehaltung = T-Haltung ohne Drehung), CMU heißt 07_01 (T-Haltung = erstes Bild).
 * Ergebnis immer 60 Bilder je Sekunde, Längen in Metern; von/bis = nutzbare Bilder.
 */
export function liesBVH(name) {
  const cmu = /^\d/.test(name), text = fs.readFileSync(path.join(cmu ? ORT_CMU : ORT, name + '.bvh'), 'latin1'), i = text.indexOf('MOTION'), gel = [], stapel = [], m = cmu ? 0.0254 / 0.45 : 0.01;
  for (const z of text.slice(0, i).split(/\r?\n/)) {
    const w = z.trim().split(/\s+/);
    if (w[0] === 'ROOT' || w[0] === 'JOINT') gel.push({ n: w[1], e: stapel.at(-1) ?? null });
    else if (w[0] === 'End') stapel.push(null); else if (w[0] === '}') stapel.pop();
    else if (w[0] === 'OFFSET' && !gel.at(-1).off) gel.at(-1).off = w.slice(1).map((x) => +x * m);
    else if (w[0] === 'CHANNELS') { stapel.push(gel.at(-1).n); gel.at(-1).folge = w.slice(-3).map((x) => 'XYZ'.indexOf(x[0])); }
  }
  const zeilen = text.slice(i).split(/\r?\n/), n = +zeilen[1].match(/\d+/)[0], fps = Math.round(1 / +zeilen[2].match(/[\d.]+/)[0]), schritt = Math.max(1, Math.round(fps / 60)), bilder = [];
  for (let f = cmu ? 1 : 0; f < n; f += schritt) bilder.push(Float64Array.from(zeilen[3 + f].trim().split(/\s+/), Number));
  const b = { name, cmu, gel, bilder, m, von: 0, bis: bilder.length - 1 };
  if (cmu) b.ruhe = bild(b, Float64Array.from(zeilen[3].trim().split(/\s+/), Number));
  else {
    b.ruhe = bild(b, new Float64Array(3 + gel.length * 3)); const [stil, art] = name.split('_'), csv = fs.readFileSync(path.join(ORT, 'Frame_Cuts.csv'), 'latin1').split(/\r?\n/).map((z) => z.split(',')), k = csv[0], zeile = csv.find((z) => z[0] === stil);
    b.von = +zeile[k.indexOf(art + '_START')]; b.bis = Math.min(b.bis, +zeile[k.indexOf(art + '_STOP')]);
  }
  return b;
}
/** Weltdrehungen und Orte aller Gelenke in einem Bild (Meter) */
function bild(b, f) {
  const d = typeof f === 'number' ? b.bilder[f] : f, Q = {}, O = {}; let j = 3;
  for (const g of b.gel) {
    let q = [0, 0, 0, 1]; for (const x of g.folge) q = qmul(q, achse(x, d[j++] * grad));
    if (!g.e) { Q[g.n] = q; O[g.n] = [d[0] * b.m, d[1] * b.m, d[2] * b.m]; } else { Q[g.n] = qmul(Q[g.e], q); O[g.n] = plus(O[g.e], qdreh(Q[g.e], g.off)); }
  }
  return { Q, O };
}
const ZU = { pelvis: 'Hips', spine_01: 'Chest2', spine_02: 'Chest3', spine_03: 'Chest4', neck_01: 'Neck', Head: 'Head' }, ZU_CMU = { pelvis: 'Hips', spine_01: 'LowerBack', spine_02: 'Spine', spine_03: 'Spine1', neck_01: 'Neck1', Head: 'Head' };
for (const [s, S] of [['_l', 'Left'], ['_r', 'Right']]) {
  Object.assign(ZU, { ['clavicle' + s]: S + 'Collar', ['upperarm' + s]: S + 'Shoulder', ['lowerarm' + s]: S + 'Elbow', ['hand' + s]: S + 'Wrist', ['thigh' + s]: S + 'Hip', ['calf' + s]: S + 'Knee', ['foot' + s]: S + 'Ankle', ['ball' + s]: S + 'Toe' });
  Object.assign(ZU_CMU, { ['clavicle' + s]: S + 'Shoulder', ['upperarm' + s]: S + 'Arm', ['lowerarm' + s]: S + 'ForeArm', ['hand' + s]: S + 'Hand', ['thigh' + s]: S + 'UpLeg', ['calf' + s]: S + 'Leg', ['foot' + s]: S + 'Foot', ['ball' + s]: S + 'ToeBase' });
}
export const GELENKE = Object.keys(ZU);

export function uebertraeger(ual) {
  const G = Object.fromEntries(ual.map((g) => [g.name, g])), bein = G.pelvis.p[1];
  const fuss = (W, P, s, bis = 'ball') => { let o = P; for (const [a, b] of [['pelvis', 'thigh' + s], ['thigh' + s, 'calf' + s], ['calf' + s, 'foot' + s], ['foot' + s, 'ball' + s]]) { o = plus(o, qdreh(qmul(W[a], qinv(G[a].q)), minus(G[b].p, G[a].p))); if (b.startsWith(bis)) break; } return o; };
  /** Bereitet eine Aufnahme vor: Knochenrichtungen unserer Bindehaltung auf die T-Haltung der Person legen */
  const richte = (b) => {
    const Z = b.cmu ? ZU_CMU : ZU, R = b.ruhe, A = {}, inv = {};
    for (const n of GELENKE) inv[n] = qinv(R.Q[Z[n]]);
    for (const s of ['_l', '_r']) {
      const auf = (a, b) => zwischen(minus(G[b + s].p, G[a + s].p), minus(R.O[Z[b + s]], R.O[Z[a + s]]));
      A['upperarm' + s] = auf('upperarm', 'lowerarm'); A['lowerarm' + s] = auf('lowerarm', 'hand'); A['hand' + s] = A['lowerarm' + s]; A['thigh' + s] = auf('thigh', 'calf'); A['calf' + s] = auf('calf', 'foot');
      const f = minus(G['ball' + s].p, G['foot' + s].p), r = minus(R.O[Z['ball' + s]], R.O[Z['foot' + s]]); A['foot' + s] = zwischen([f[0], 0, f[2]], [r[0], 0, r[2]]); A['ball' + s] = A['foot' + s];
    }
    const tief = Math.min(R.O[Z.ball_l][1], R.O[Z.ball_r][1], R.O[Z.foot_l][1] - 0.075), beinB = R.O.Hips[1] - tief, mass = bein / beinB;
    /** Weltdrehungen unseres Skeletts und Beckenort in Bild f, um dreh (Winkel) um die Hochachse gedreht */
    return { mass, stelle(f, dreh = 0) {
      const { Q, O } = bild(b, f), D = achse(1, dreh), W = {};
      for (const n of GELENKE) { let q = qmul(D, qmul(Q[Z[n]], inv[n])); if (A[n]) q = qmul(q, A[n]); W[n] = qmul(q, G[n].q); }
      return { W, P: mal(qdreh(D, O.Hips), mass) };
    } };
  };
  return { G, fuss, richte };
}
/** Merkmale eines Bildes für den Vergleich: Gelenkorte relativ zum Becken in Laufrichtung */
function merkmale(b, von, bis) {
  const Z = b.cmu ? ZU_CMU : ZU, M = [], namen = ['hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r', 'Head', 'spine_03'].map((n) => Z[n]);
  for (let f = von; f <= bis; f++) {
    const { Q, O } = bild(b, f), v = qdreh(Q.Hips, [0, 0, 1]), w = Math.atan2(v[0], v[2]), D = achse(1, -w);
    M.push({ f, w, h: O.Hips, m: namen.flatMap((n) => qdreh(D, minus(O[n], O.Hips))) });
  }
  return M;
}
const wd = (a, b) => { const d = a - b; return Math.atan2(Math.sin(d), Math.cos(d)); };
/** Sucht den schönsten Doppelschritt: geradeaus, gleichmäßig, Anfang und Ende gleich */
export function sucheSchritt(b, kurz = 36, lang = 100) {
  lang = Math.min(lang, Math.floor((b.bis - b.von) * 0.8));
  const M = merkmale(b, b.von, b.bis), n = M.length, l = (i) => M[i].m[20] , r = (i) => M[i].m[23]; // Knöchel links und rechts, vorwärts
  const ab = (i, j) => { let s = 0; const a = M[i].m, c = M[j].m; for (let k = 0; k < a.length; k++) s += (a[k] - c[k]) ** 2; return s; };
  const kand = [];
  const quert = (i) => { const a = l(i - 1) - r(i - 1), c = l(i) - r(i); return a < 0 && c >= 0 ? 1 : a >= 0 && c < 0 ? -1 : 0; }; // 1: linker Fuß zieht am rechten vorbei, -1: umgekehrt
  for (let i = 5; i < n - kurz - 5; i++) {
    const fuss = quert(i); if (!fuss) continue;
    for (let T = kurz; T <= lang && i + T < n - 5; T++) {
      const j = i + T; if (quert(j) !== fuss) continue;
      const e = Math.sqrt((ab(i, j) + ab(i - 4, j - 4) + ab(i + 4, j + 4)) / 3), dx = M[j].h[0] - M[i].h[0], dz = M[j].h[2] - M[i].h[2], v = Math.hypot(dx, dz) / (T * DT), kurs = Math.atan2(dx, dz);
      let krumm = 0; for (let k = i; k <= j; k += 4) krumm = Math.max(krumm, Math.abs(wd(M[k].w, M[i].w))); krumm = Math.abs(wd(M[i].w, M[j].w)) * 2 + krumm * 0.3; const schraeg = Math.abs(wd(kurs, (M[i].w)));
      kand.push({ von: M[i].f, T, v, kurs, halb: fuss < 0 ? 0.5 : 0, guete: e + krumm * 0.6 + Math.max(0, schraeg - 0.12) * 0.8, e }); break;
    }
  }
  const vs = kand.map((k) => k.v).sort((a, c) => a - c), vm = vs[vs.length >> 1];
  for (const k of kand) k.guete += Math.abs(k.v - vm) * 0.25;
  kand.sort((a, c) => a.guete - c.guete); return { beste: kand[0], n: kand.length, vm };
}
const glatt = (reihe, weit) => { // Drehungen über einige Bilder mitteln (Hände und Zehen zittern in den Aufnahmen)
  const n = reihe.length; return reihe.map((_, i) => { let s = [0, 0, 0, 0]; for (let o = -weit; o <= weit; o++) { const j = Math.min(n - 1, Math.max(0, i + o)), g = Math.exp(-2 * (o / (weit + 0.01)) ** 2), q = reihe[j], v = qdot(q, reihe[i]) < 0 ? -g : g; s = s.map((x, k) => x + q[k] * v); } const l = Math.hypot(...s); return s.map((x) => x / l); });
};
/** Welche Bilder einer ruhigen Aufnahme passen am besten als Schleife von etwa sek Sekunden zusammen? */
export function sucheRuhe(b, sek, ab = 0) {
  const M = merkmale(b, b.von + Math.round(ab * 60), b.bis), n = M.length, T0 = Math.min(Math.round(sek * 60), n - 20); let best = null;
  const ab2 = (i, j) => { let s = 0; for (let k = 0; k < M[i].m.length; k++) s += (M[i].m[k] - M[j].m[k]) ** 2; return s + (M[i].h[0] - M[j].h[0]) ** 2 + (M[i].h[2] - M[j].h[2]) ** 2 + wd(M[i].w, M[j].w) ** 2 * 0.2; };
  for (let i = 4; i < n - 8; i += 3) for (let j = i + Math.round(T0 * 0.75); j < Math.min(n - 4, i + Math.round(T0 * 1.25)); j += 3) { const e = ab2(i, j) + ab2(i - 4, j - 4) + ab2(i + 4, j + 4); if (!best || e < best.e) best = { von: M[i].f, T: j - i, e, w: M[i].w }; }
  best.e = Math.sqrt(best.e / 3); return best;
}
/**
 * Streckt das Standbein. Die Kniemitte der Aufnahmen liegt anders als bei unserem Skelett: Übertragen blieb das tragende Knie
 * 26 bis 37 Grad gebeugt (Menschen: 5 bis 18), alle gingen wie in der Hocke. Das Becken kommt so weit hinauf, bis die Beugung über 8 Grad
 * nur noch den Anteil `knie` hat. Die Füße bleiben, wo sie sind, also ändern sich weder Schrittlänge noch Tempo.
 */
function strecke(U, welt, knie) {
  const G = U.G, n = welt.length - 1, len = (v) => Math.hypot(...v), glied = (W, a, b) => qdreh(qmul(W[a], qinv(G[a].q)), minus(G[b].p, G[a].p));
  const bein = (x, s) => { const H = plus(x.P, glied(x.W, 'pelvis', 'thigh' + s)), K = plus(H, glied(x.W, 'thigh' + s, 'calf' + s)); return { H, K, A: plus(K, glied(x.W, 'calf' + s, 'foot' + s)) }; };
  const roh = welt.map((x) => {
    let d = 0.035;
    for (const s of ['_l', '_r']) {
      if (U.fuss(x.W, x.P, s)[1] - G['ball' + s].p[1] > 0.03) continue; // schwingt gerade
      const { H, K, A } = bein(x, s), a = len(minus(K, H)), b = len(minus(A, K)), c = len(minus(A, H)), k0 = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b)))), k1 = Math.min(k0, 8 * grad + Math.max(0, k0 - 8 * grad) * knie);
      d = Math.min(d, Math.sqrt(Math.max(0, a * a + b * b + 2 * a * b * Math.cos(k1) - (A[0] - H[0]) ** 2 - (A[2] - H[2]) ** 2)) - (H[1] - A[1]));
    }
    return Math.max(0, d);
  });
  const breit = n * 0.045, d = roh.map((_, i) => { let s = 0, g = 0; for (let o = -Math.ceil(breit * 2.5); o <= breit * 2.5; o++) { const w = Math.exp(-0.5 * (o / breit) ** 2); s += roh[(((i + o) % n) + n) % n] * w; g += w; } return s / g; });
  welt.forEach((x, i) => {
    const alt = ['_l', '_r'].map((s) => bein(x, s)); x.P = [x.P[0], x.P[1] + d[i], x.P[2]];
    ['_l', '_r'].forEach((s, j) => {
      const { H, K, A } = alt[j], h = [H[0], H[1] + d[i], H[2]], a = len(minus(K, H)), b = len(minus(A, K)), zu = norm(minus(A, h)), c = Math.min(len(minus(A, h)), (a + b) * 0.9985), vor = plus(minus(K, H), [0, 0, 0.02]), q = vor.reduce((y, v, k) => y + v * zu[k], 0), pol = norm(minus(vor, mal(zu, q)));
      const l = (a * a + c * c - b * b) / (2 * c), k = plus(h, plus(mal(zu, l), mal(pol, Math.sqrt(Math.max(0, a * a - l * l))))), z = plus(h, mal(zu, c));
      x.W['thigh' + s] = qmul(zwischen(minus(K, H), minus(k, h)), x.W['thigh' + s]); x.W['calf' + s] = qmul(zwischen(minus(A, K), minus(z, k)), x.W['calf' + s]);
    });
  });
}
/**
 * Schneidet eine Schleife (rund) oder ein Stück heraus. Ergebnis: Drehung jedes Gelenks gegen sein Elterngelenk und Beckenweg.
 * geht: Vorwärtsweg wird herausgerechnet (das Spiel bewegt die Figur), Blick = Laufrichtung. phase: Lage des Schleifenanfangs im Schritt.
 */
export function schneide(U, ual, b, s, { geht = false, phase = 0, rund = true, fps = 30, hoch = 0, kopf = 0.75, knie = 1 } = {}) {
  if (geht) phase += s.halb;
  const R = U.richte(b), T = s.T, N = Math.round((T / 60) * fps), G = U.G, bilder = [];
  let w0 = geht ? -s.kurs : 0;
  if (!geht) { let x = 0, z = 0; for (let f = 0; f <= T; f += 5) { const d = qdreh(bild(b, s.von + f).Q.Hips, [0, 0, 1]), l = Math.hypot(d[0], d[2]); x += d[0] / l; z += d[2] / l; } w0 = -Math.atan2(x, z); }
  for (let f = 0; f <= T; f++) bilder.push(R.stelle(s.von + f, w0));
  const spuren = {}; for (const n of GELENKE) spuren[n] = glatt(bilder.map((x) => x.W[n]), /^(hand|ball)/.test(n) ? 4 : /^(foot|clavicle|neck|Head)/.test(n) ? 2 : 1);
  // Kopf: die mittlere Neigung zum guten Teil herausnehmen (den Blick führt im Spiel die Figur selbst), das Wiegen bleibt
  for (const [n, t] of [['neck_01', kopf * 0.5], ['Head', kopf]]) {
    const inv = qinv(G[n].q), D = spuren[n].map((q) => qmul(q, inv)); let m = [0, 0, 0, 0]; for (const d of D) { const v = qdot(d, D[0]) < 0 ? -1 : 1; m = m.map((x, k) => x + d[k] * v); } const l = Math.hypot(...m); m = m.map((x) => x / l);
    const k = qnlerp([0, 0, 0, 1], qinv(m), t); spuren[n] = spuren[n].map((q) => qmul(k, q));
  }
  // Wer steht, steht im Lot: mittlere Neigung vom Knöchel zum Brustkorb herausnehmen (Füße bleiben flach)
  if (!geht) {
    let x = 0, y = 0, z = 0; for (const { W, P } of bilder) {
      const l = U.fuss(W, P, '_l', 'foot'), r = U.fuss(W, P, '_r', 'foot'); let o = P; for (const [a, c] of [['pelvis', 'spine_01'], ['spine_01', 'spine_02'], ['spine_02', 'spine_03'], ['spine_03', 'neck_01']]) o = plus(o, qdreh(qmul(W[a], qinv(G[a].q)), minus(G[c].p, G[a].p)));
      x += o[0] - (l[0] + r[0]) / 2; y += o[1] - (l[1] + r[1]) / 2; z += o[2] - (l[2] + r[2]) / 2;
    }
    const lot = qnlerp([0, 0, 0, 1], zwischen([x, y, z], [0, 1, 0.03]), 0.85);
    for (const n of GELENKE) if (!/^(foot|ball)/.test(n)) spuren[n] = spuren[n].map((q) => qmul(lot, q));
    for (const x of bilder) x.P = qdreh(lot, x.P);
  }
  const weg = bilder.map((x) => x.P), P0 = weg[0], PT = weg[T];
  if (geht) for (let f = 0; f <= T; f++) weg[f] = minus(weg[f], mal(minus(PT, P0), f / T));
  // Rest zwischen Ende und Anfang verteilen: beim Gehen über den ganzen Schritt, in Ruhe über die letzten 0,8 s
  const anteil = (f) => { if (geht) return f / T; const t = Math.max(0, (f - T + 48) / 48); return t * t * (3 - 2 * t); };
  if (rund) {
    for (const n of GELENKE) { const r = spuren[n], d = qmul(qinv(r[T]), r[0]), e = d[3] < 0 ? d.map((x) => -x) : d; for (let f = 0; f <= T; f++) r[f] = qmul(r[f], qnlerp([0, 0, 0, 1], e, anteil(f))); }
    if (!geht) for (let f = 0; f <= T; f++) weg[f] = plus(weg[f], mal(minus(P0, PT), anteil(f)));
  }
  const m = [0, 1, 2].map((k) => weg.reduce((x, p) => x + p[k], 0) / weg.length);
  const welt = weg.map((p, f) => ({ W: Object.fromEntries(GELENKE.map((n) => [n, spuren[n][f]])), P: [p[0] - m[0], p[1], p[2] - m[2] + G.pelvis.p[2]] }));
  // Boden: Ballen und Knöchel so hoch wie in der Bindehaltung, wenn der Fuß steht
  const sort = welt.map((x) => Math.min(...['_l', '_r'].flatMap((q) => [U.fuss(x.W, x.P, q)[1] - G['ball' + q].p[1], U.fuss(x.W, x.P, q, 'foot')[1] - G['foot' + q].p[1]]))).sort((x, y) => x - y);
  const tief = sort[Math.floor(sort.length * (geht ? 0.12 : 0.3))]; for (const x of welt) x.P[1] += hoch - tief;
  if (geht && knie < 1) strecke(U, welt, knie);
  const zeiten = new Float32Array(N + 1), aus = {}, bahn = new Float32Array((N + 1) * 3), eltern = Object.fromEntries(ual.map((g) => [g.name, g.eltern])), vor = {};
  for (let i = 0; i <= N; i++) {
    const x = geht ? ((((i / N - phase) % 1) + 1) % 1) * T : (i / N) * T, a = Math.min(T, Math.floor(x)), c = Math.min(T, a + 1), t = x - a, W = { root: G.root.q };
    zeiten[i] = (i / N) * (T / 60);
    for (const n of GELENKE) W[n] = qnlerp(welt[a].W[n], welt[c].W[n], t);
    for (const n of GELENKE) { let q = qmul(qinv(W[eltern[n]]), W[n]); if (vor[n] && qdot(vor[n], q) < 0) q = q.map((y) => -y); vor[n] = q; (aus[n] ??= new Float32Array((N + 1) * 4)).set(q, i * 4); }
    bahn.set(qdreh(qinv(G.root.q), plus(mal(welt[a].P, 1 - t), mal(welt[c].P, t))), i * 3);
  }
  return { zeiten, aus, bahn, dauer: T / 60, tempo: geht ? s.v * R.mass : 0, mass: R.mass };
}
if (process.argv[1]?.endsWith('aufnahmen.mjs')) for (const d of [...fs.readdirSync(ORT).filter((x) => /_(FW|FR)\.bvh/.test(x)), ...fs.readdirSync(ORT_CMU).filter((x) => /\.bvh$/.test(x))]) {
  const b = liesBVH(d.slice(0, -4)), s = b.bis - b.von > 120 ? sucheSchritt(b) : { n: 0 }; if (!s.beste || s.beste.e > 0.35) continue; const k = s.beste, höhe = b.ruhe.O[b.gel[0].n][1];
  console.log(d.padEnd(24), s.n, 'Schritte, Mittel', s.vm.toFixed(2), 'gewählt', [k.v.toFixed(2) + ' m/s', (k.T / 60).toFixed(2) + ' s', 'Fehler ' + k.e.toFixed(3), k.guete.toFixed(3)].join(', '));
}
