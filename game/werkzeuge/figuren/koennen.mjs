// Bewegungen, die nur die Spielfigur braucht: Hocke, Rolle, Klettern, Turnen, Gesten.
// Ein Teil kommt aus der Universal Animation Library (Quaternius, CC0), der Rest ist hier als Folge
// von Haltungen beschrieben. Schreibt public/figuren/koennen.glb und koennen.json; das Spiel lädt sie erst nach dem Start.
// Aufruf: node koennen.mjs
import fs from 'node:fs'; import path from 'node:path';
import { io as neuesIO, Document, ualSkelett, baueSkelett, fn, EXTMeshoptCompression, ZIEL, UAL1, UAL2, UAL1_RM, BLATT, qmul, qinv, qdreh } from './gemeinsam.mjs';

const FINGER = /^(thumb|index|middle|ring|pinky)_/;
const io = await neuesIO(), quellen = { 1: await io.read(UAL1), 2: await io.read(UAL2) }, rm = await io.read(UAL1_RM);
const ual = ualSkelett(quellen[1]), doc = new Document(), buffer = doc.createBuffer(), { nodes, wurzel } = baueSkelett(doc, ual, {});
doc.createScene('koennen').addChild(wurzel);
const info = { clips: {} }, G = Object.fromEntries(ual.map((g) => [g.name, g]));
const spur = (anim, ziel, art, ein, aus) => {
  const s = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(doc.createAccessor().setType('SCALAR').setArray(ein).setBuffer(buffer)).setOutput(doc.createAccessor().setType(art === 'rotation' ? 'VEC4' : 'VEC3').setArray(aus).setBuffer(buffer));
  anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes[ziel]).setTargetPath(art).setSampler(s));
};
const OBEN = /^(spine_0[23]|neck|Head|clavicle|upperarm|lowerarm|hand)/;

// ---------- Aus der Bibliothek: [Datei, Name, Schleife, nur Oberkörper] ----------
const BIB = {
  hocke: [1, 'Crouch_Idle_Loop', 1], schleichen: [1, 'Crouch_Fwd_Loop', 1], rolle: [1, 'Roll', 0], rutschAn: [2, 'Slide_Start', 0], rutscht: [2, 'Slide_Loop', 1], rutschAus: [2, 'Slide_Exit', 0],
  hinauf: [2, 'ClimbUp_1m', 0], tanzen: [1, 'Dance_Loop', 1], ueberkopf: [2, 'OverhandThrow', 0, 1], liegenAuf: [2, 'LayToIdle', 0], knien: [1, 'Fixing_Kneeling', 0],
};
const tempo = (name) => {
  const a = rm.getRoot().listAnimations().find((x) => x.getName() === name), k = a?.listChannels().find((c) => c.getTargetNode().getName() === 'root' && c.getTargetPath() === 'translation'); if (!k) return 0;
  const s = k.getSampler(), ein = s.getInput(), aus = s.getOutput(), n = ein.getCount(), p = aus.getElement(0, []), q = aus.getElement(n - 1, []);
  return Math.hypot(...p.map((x, i) => q[i] - x)) / (ein.getElement(n - 1, [])[0] - ein.getElement(0, [])[0]);
};
for (const [name, [q, original, schleife, oben]] of Object.entries(BIB)) {
  const a = quellen[q].getRoot().listAnimations().find((x) => x.getName() === original); if (!a) throw new Error('fehlt: ' + original);
  const neu = doc.createAnimation(name); let dauer = 0;
  for (const k of a.listChannels()) {
    const z = k.getTargetNode().getName(), art = k.getTargetPath();
    if (BLATT.test(z) || !nodes[z] || FINGER.test(z) || z === 'root' || art === 'scale' || (art === 'translation' && z !== 'pelvis') || (oben && !OBEN.test(z))) continue;
    const ein = new Float32Array(k.getSampler().getInput().getArray()); dauer = Math.max(dauer, ein.at(-1));
    spur(neu, z, art, ein, new Float32Array(k.getSampler().getOutput().getArray()));
  }
  info.clips[name] = { dauer: +dauer.toFixed(3), schleife: !!schleife, oben: !!oben, tempo: +tempo(original).toFixed(3) };
}

// ---------- Eigene Haltungen ----------
// Alles im Raum der Figur: x = links, y = oben, z = vorn. Eine Haltung nennt nur, was von der Ruhe abweicht.
//  L  = [nicken, drehen, kippen] des ganzen Körpers am Becken (Grad; nicken + = nach vorn)
//  R  = dasselbe für den Rumpf darüber, K = für den Kopf
//  a, A = linker, rechter Arm: [Richtung Oberarm, Richtung Unterarm]; b, B = Beine: [Oberschenkel, Unterschenkel, Fuß]
//  Richtungen [außen, oben, vorn], relativ zum Rumpf (Arme) oder Becken (Beine)
//  h  = Höhe des tiefsten Punkts über dem Boden (0 = berührt ihn), x, z = Versatz des Beckens
const RUHE = { L: [0, 0, 0], R: [0, 0, 0], K: [0, 0, 0], a: [[0.2, -1, 0.02], [0.1, -1, 0.18]], b: [[0.05, -1, 0.02], [0.02, -1, -0.03], [0.12, -0.5, 1]], h: 0, x: 0, z: 0 };
const grad = Math.PI / 180, achse = (x, y, z, w) => { const s = Math.sin(w / 2); return [x * s, y * s, z * s, Math.cos(w / 2)]; };
const dreh = ([n, d, k], t = 1) => qmul(qmul(achse(0, 1, 0, d * grad * t), achse(1, 0, 0, n * grad * t)), achse(0, 0, 1, k * grad * t));
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const zwischen = (a, b) => { // kürzeste Drehung von a nach b
  a = norm(a); b = norm(b); const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (d < -0.9999) return achse(0, 0, 1, Math.PI);
  const q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + d], l = Math.hypot(...q); return q.map((x) => x / l);
};
const minus = (a, b) => a.map((x, i) => x - b[i]), plus = (a, b) => a.map((x, i) => x + b[i]);
const strecke = (von, nach) => minus(G[nach].p, G[von].p);
/** Weltdrehungen und Orte aller Gelenke zu einer Haltung; die Höhe des Beckens ergibt sich aus dem tiefsten Punkt. */
function stelle(p) {
  const W = {}, O = {}, delta = {};
  const becken = dreh(p.L); delta.root = [0, 0, 0, 1]; delta.pelvis = becken;
  let r = becken; for (const [g, t] of [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]]) { r = qmul(r, dreh(p.R, t)); delta[g] = r; }
  delta.neck_01 = qmul(r, dreh(p.K, 0.4)); delta.Head = qmul(delta.neck_01, dreh(p.K, 0.6));
  for (const [e, s, arm, bein] of [['_l', 1, p.a, p.b], ['_r', -1, p.A, p.B]]) {
    const w = (v, q) => qdreh(q, [v[0] * s, v[1], v[2]]);
    // Schulter geht mit, wenn der Arm über die Waagrechte hinauf will
    const hebt = Math.max(0, norm(arm[0])[1]) * 28; delta['clavicle' + e] = qmul(r, achse(0, 0, 1, s * hebt * grad));
    // Der Arm dreht erst in seine Richtung; der Ellbogen knickt nach vorn, also bekommt der Oberarm die Drehung mit, die den Unterarm in die Ebene bringt
    const voll = (oben, unten, q0, v1, v2) => {
      const d1 = zwischen(qdreh(q0, v1), oben), q1 = qmul(d1, q0), d2 = zwischen(qdreh(q1, v2), unten); return [q1, qmul(d2, q1)];
    };
    [delta['upperarm' + e], delta['lowerarm' + e]] = voll(w(arm[0], r), w(arm[1], r), r, strecke('upperarm' + e, 'lowerarm' + e), strecke('lowerarm' + e, 'hand' + e));
    delta['hand' + e] = arm[2] ? qmul(zwischen(qdreh(delta['lowerarm' + e], strecke('lowerarm' + e, 'hand' + e)), w(arm[2], r)), delta['lowerarm' + e]) : delta['lowerarm' + e];
    [delta['thigh' + e], delta['calf' + e]] = voll(w(bein[0], becken), w(bein[1], becken), becken, strecke('thigh' + e, 'calf' + e), strecke('calf' + e, 'foot' + e));
    const fuss = w(bein[2] ?? [0.12, -0.5, 1], becken); delta['foot' + e] = qmul(zwischen(qdreh(delta['calf' + e], strecke('foot' + e, 'ball' + e)), fuss), delta['calf' + e]); delta['ball' + e] = delta['foot' + e];
  }
  for (const g of ual) {
    if (FINGER.test(g.name)) continue;
    const d = delta[g.name] ?? delta[g.eltern] ?? [0, 0, 0, 1]; delta[g.name] = d; W[g.name] = qmul(d, g.q);
    O[g.name] = g.eltern ? plus(O[g.eltern], qdreh(delta[g.eltern], strecke(g.eltern, g.name))) : [0, 0, 0];
  }
  // Bodenkontakt: Abstand der Gelenkmitte zur Haut
  const RAD = { ball: 0.015, foot: 0.075, hand: 0.05, lowerarm: 0.045, calf: 0.06, pelvis: 0.115, spine_02: 0.12, spine_03: 0.12, Head: 0.11, upperarm: 0.06 };
  let tief = 1e9; for (const g in O) { const k = Object.keys(RAD).find((x) => g === x || g === x + '_l' || g === x + '_r'); if (k) tief = Math.min(tief, O[g][1] - RAD[k]); }
  const hub = p.h - tief; O.pelvis = [O.pelvis[0] + p.x, O.pelvis[1] + hub, O.pelvis[2] + p.z];
  return { W, becken: O.pelvis };
}
const misch = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => misch(x, b[i], t)) : a + (b - a) * t);
const voll = (p, vor) => { const q = { ...(vor ?? RUHE), ...p }; if (p.a && !p.A) q.A = p.a; if (p.b && !p.B) q.B = p.b; q.A ??= q.a; q.B ??= q.b; for (const k of ['a', 'A']) if (q[k].length < 3) q[k] = [...q[k], q[k][1]]; for (const k of ['b', 'B']) if (q[k].length < 3) q[k] = [...q[k], RUHE.b[2]]; return q; };
/** folge: [[Zeit, Haltung], ...]; schleife: die erste Haltung kommt am Ende wieder */
function eigen(name, folge, { schleife = false, oben = false, weg = 0, faust = '' } = {}) {
  const F = folge.map(([t, p]) => [t, voll(p)]), D = F.at(-1)[0], n = Math.round(D * 24) + 1, neu = doc.createAnimation(name), ein = new Float32Array(n), spuren = {}, bahn = new Float32Array(n * 3);
  const vor = {};
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * D; ein[i] = t; let j = 0; while (j < F.length - 2 && t > F[j + 1][0]) j++;
    const u = Math.min(1, Math.max(0, (t - F[j][0]) / (F[j + 1][0] - F[j][0]))), e = u * u * (3 - 2 * u), p = Object.fromEntries(Object.keys(F[j][1]).map((k) => [k, misch(F[j][1][k], F[j + 1][1][k], e)]));
    const { W, becken } = stelle(p);
    for (const g of ual) {
      if (!W[g.name] || g.name === 'root' || (oben && !OBEN.test(g.name))) continue;
      let q = qmul(qinv(W[g.eltern]), W[g.name]); const v = vor[g.name]; if (v && q[0] * v[0] + q[1] * v[1] + q[2] * v[2] + q[3] * v[3] < 0) q = q.map((x) => -x); vor[g.name] = q;
      (spuren[g.name] ??= new Float32Array(n * 4)).set(q, i * 4);
    }
    bahn.set(qdreh(qinv(G.root.q), becken), i * 3);
  }
  for (const g in spuren) spur(neu, g, 'rotation', ein, spuren[g]);
  // Faust: Fingerstellung der Bibliotheksfigur, der Daumen bleibt gestreckt
  if (faust) for (const k of quellen[1].getRoot().listAnimations().find((x) => x.getName() === 'Idle_Loop').listChannels()) { const z = k.getTargetNode().getName(); if (k.getTargetPath() === 'rotation' && /^(index|middle|ring|pinky)_0/.test(z) && z.endsWith(faust) && nodes[z]) spur(neu, z, 'rotation', new Float32Array([0]), new Float32Array(k.getSampler().getOutput().getArray().slice(0, 4))); }
  if (!oben) spur(neu, 'pelvis', 'translation', ein, bahn);
  info.clips[name] = { dauer: +D.toFixed(3), schleife, oben, tempo: weg };
}

const HOCH = [[0.12, 1, 0], [0.04, 1, 0]], SEIT = [[1, 0, 0], [1, 0, 0]], VORN = [[0.05, 0, 1], [0, 0, 1]], HUEFTE = [[0.75, -0.7, -0.15], [-0.7, -0.55, 0.35]];
const KNIEBEUGE = [[0.25, -0.15, 1], [0.05, -1, -0.45], [0.15, -0.35, 1]], STEIF = [[0.06, -1, 0.02], [0.03, -1, -0.02], [0.1, -0.5, 1]];
// Gesten (nur Oberkörper, gehen auch im Gehen)
const KL = (w) => [[0.3, -0.8, 0.5], [-0.82 + w, 0.32, 0.6], [-0.05 + w * 0.5, 0.45, 0.9]];
eigen('klatschen', [[0, { a: KL(0) }], [0.14, { a: KL(0.42) }], [0.28, { a: KL(0) }]], { schleife: true, oben: true });
eigen('daumen', [[0, { A: [[0.25, -0.75, 0.6], [0.05, 0.35, 1]] }], [0.25, { A: [[0.3, -0.45, 0.85], [0.05, 0.3, 1]], K: [6, 0, 0] }], [0.5, { A: [[0.3, -0.55, 0.8], [0.05, 0.25, 1]], K: [-3, 0, 0] }], [1.6, { A: [[0.3, -0.55, 0.8], [0.05, 0.25, 1]] }]], { oben: true, faust: '_r' });
eigen('jubeln', [[0, { a: [[0.5, 0.6, 0.2], [0.05, 0.8, 0.3]] }], [0.22, { a: HOCH, K: [-14, 0, 0], R: [-6, 0, 0] }], [0.44, { a: [[0.5, 0.6, 0.2], [0.05, 0.8, 0.3]] }]], { schleife: true, oben: true });
eigen('achsel', [[0, {}], [0.3, { a: [[0.45, -0.85, 0.15], [0.75, 0.25, 0.65]], K: [4, 0, 14] }], [1, { a: [[0.45, -0.85, 0.15], [0.8, 0.3, 0.6]], K: [4, 0, 12] }], [1.35, {}]], { oben: true });
eigen('huefte', [[0, { a: HUEFTE }], [1.5, { a: HUEFTE, R: [0, 6, 0] }], [3, { a: HUEFTE }]], { schleife: true, oben: true });
eigen('stirn', [[0, {}], [0.35, { A: [[0.35, 0.05, 0.95], [-0.62, 0.72, -0.4]], K: [18, 0, 0] }], [1.3, { A: [[0.35, 0.05, 0.95], [-0.62, 0.72, -0.4]], K: [20, 8, 0] }], [1.7, {}]], { oben: true });
eigen('denken', [[0, { a: [[0.15, -0.85, 0.4], [-0.85, 0.1, 0.5]], A: [[0.12, -0.7, 0.65], [-0.2, 0.95, 0.12]], K: [6, 10, 5] }], [1.6, { a: [[0.15, -0.85, 0.4], [-0.85, 0.1, 0.5]], A: [[0.12, -0.7, 0.65], [-0.2, 0.95, 0.1]], K: [-6, -12, -4] }], [3.2, { a: [[0.15, -0.85, 0.4], [-0.85, 0.1, 0.5]], A: [[0.12, -0.7, 0.65], [-0.2, 0.95, 0.12]], K: [6, 10, 5] }]], { schleife: true, oben: true });
eigen('rufen', [[0, {}], [0.3, { a: [[0.6, -0.2, 0.75], [-0.6, 0.62, 0.2]], R: [-6, 0, 0], K: [-8, 0, 0] }], [1.5, { a: [[0.6, -0.2, 0.75], [-0.6, 0.62, 0.2]], R: [5, 0, 0] }], [1.85, {}]], { oben: true });
eigen('ausschau', [[0, {}], [0.35, { A: [[0.75, 0.2, 0.6], [-0.72, 0.5, 0.1]], K: [0, 25, 0], R: [0, 12, 0] }], [1.3, { A: [[0.75, 0.2, 0.6], [-0.72, 0.5, 0.1]], K: [0, -25, 0], R: [0, -14, 0] }], [2.1, { A: [[0.75, 0.2, 0.6], [-0.72, 0.5, 0.1]] }], [2.5, {}]], { oben: true });
eigen('herz', [[0, {}], [0.4, { a: [[0.75, 0.62, 0.25], [-0.72, 0.62, 0.1]], K: [-4, 0, 0] }], [1.9, { a: [[0.75, 0.62, 0.25], [-0.72, 0.62, 0.1]], K: [-4, 0, 6] }], [2.3, {}]], { oben: true });
eigen('dab', [[0, {}], [0.22, { a: [[0.9, 0.35, 0.25], [0.9, 0.4, 0.2]], A: [[0.2, 0.15, 0.95], [-0.85, 0.35, 0.2]], K: [28, -22, 0], R: [8, -14, 0] }], [1.1, { a: [[0.9, 0.35, 0.25], [0.9, 0.4, 0.2]], A: [[0.2, 0.15, 0.95], [-0.85, 0.35, 0.2]], K: [28, -22, 0], R: [8, -14, 0] }], [1.45, {}]], { oben: true });
eigen('dribbeln', [[0, { A: [[0.3, -0.85, 0.35], [0.1, -0.1, 1]] }], [0.27, { A: [[0.3, -0.92, 0.25], [0.1, -0.75, 0.8]] }], [0.54, { A: [[0.3, -0.85, 0.35], [0.1, -0.1, 1]] }]], { schleife: true, oben: true });
// Ganzer Körper
eigen('verbeugen', [[0, {}], [0.6, { L: [32, 0, 0], R: [34, 0, 0], K: [12, 0, 0], a: [[0.15, -1, 0.1], [0.02, -1, 0.2]], A: [[0.2, -0.75, 0.6], [-0.85, -0.05, 0.35]], b: [[0.06, -0.85, 0.55], [0.03, -0.85, 0.53], [0.1, 0.1, 1]] }], [1.3, { L: [32, 0, 0], R: [34, 0, 0], K: [12, 0, 0], a: [[0.15, -1, 0.1], [0.02, -1, 0.2]], A: [[0.2, -0.75, 0.6], [-0.85, -0.05, 0.35]], b: [[0.06, -0.85, 0.55], [0.03, -0.85, 0.53], [0.1, 0.1, 1]] }], [1.9, {}]]);
eigen('hampelmann', [[0, { b: STEIF }], [0.16, { a: [[1, 0.1, 0.05], [1, 0.2, 0.05]], b: [[0.25, -1, 0.05], [0.2, -1, -0.05]], h: 0.12 }], [0.32, { a: HOCH, b: [[0.42, -1, 0], [0.38, -1, 0]] }], [0.48, { a: [[1, 0.1, 0.05], [1, 0.2, 0.05]], b: [[0.25, -1, 0.05], [0.2, -1, -0.05]], h: 0.12 }], [0.64, { b: STEIF }]], { schleife: true });
eigen('kniebeugen', [[0, { a: VORN }], [0.6, { a: VORN, R: [24, 0, 0], L: [8, 0, 0], b: KNIEBEUGE }], [0.75, { a: VORN, R: [24, 0, 0], L: [8, 0, 0], b: KNIEBEUGE }], [1.35, { a: VORN }]], { schleife: true });
const STUETZ = { L: [76, 0, 0], K: [-22, 0, 0], b: [[0.05, -1, 0], [0.02, -1, 0], [0.02, -0.25, 1]], a: [[0.14, -0.25, 1], [0.02, -0.25, 1], [0, 0.9, 0.45]] }, TIEF = { ...STUETZ, L: [87, 0, 0], a: [[0.85, -0.62, -0.12], [0.05, 0, 1], [0, 0.9, 0.45]] };
eigen('liegestuetz', [[0, STUETZ], [0.55, TIEF], [0.65, TIEF], [1.2, STUETZ]], { schleife: true });
const RUECK = { L: [-88, 0, 0], a: [[0.3, -0.72, 0.62], [-0.8, 0.45, 0.4]], b: [[0.1, -0.62, 0.8], [0.04, -0.72, -0.7], [0.08, -0.95, 0.35]] };
eigen('situps', [[0, RUECK], [0.7, { ...RUECK, R: [72, 0, 0], K: [12, 0, 0] }], [0.85, { ...RUECK, R: [72, 0, 0], K: [12, 0, 0] }], [1.6, RUECK]], { schleife: true });
eigen('dehnen', [[0, {}], [0.7, { a: HOCH, R: [-8, 0, 0], K: [-8, 0, 0] }], [1.5, { a: HOCH, R: [0, 0, 26], K: [0, 0, 8] }], [2.4, { a: HOCH, R: [0, 0, -26], K: [0, 0, -8] }], [3.1, { a: HOCH }], [4, { L: [58, 0, 0], R: [52, 0, 0], K: [20, 0, 0], a: [[0.1, -0.6, 0.8], [0.02, -0.6, 0.8]], b: [[0.06, -0.5, 0.86], [0.03, -0.53, 0.85], [0.1, 0.6, 0.8]] }], [5, { L: [58, 0, 0], R: [52, 0, 0], K: [20, 0, 0], a: [[0.1, -0.6, 0.8], [0.02, -0.6, 0.8]], b: [[0.06, -0.5, 0.86], [0.03, -0.53, 0.85], [0.1, 0.6, 0.8]] }], [5.9, {}]]);
const BAUM = { a: [[0.5, 0.85, 0], [-0.42, 0.9, 0.05]], b: STEIF, B: [[0.8, -0.55, 0.25], [-0.85, -0.55, -0.12], [-0.2, -1, 0.2]] };
eigen('baum', [[0, {}], [0.9, BAUM], [2.4, { ...BAUM, L: [0, 0, 2] }], [3.8, { ...BAUM, L: [0, 0, -2] }], [5.2, BAUM], [6, {}]]);
const HAND = { L: [180, 0, 0], a: [[0.1, 1, 0], [0.02, 1, 0], [0, 0.35, 1]], K: [-28, 0, 0], b: [[0.04, -1, 0], [0.02, -1, 0], [0, -1, 0.25]] };
// Auf- und Abschwingen: Hände am Boden, ein Bein steht, das andere schwingt
const AUF = { L: [112, 0, 0], R: [34, 0, 0], a: HAND.a, b: [[0.04, 0.05, 1], [0.02, 0, 1]], B: [[0.04, -1, -0.15], [0.02, -1, -0.15], [0, -1, 0.3]], K: HAND.K };
eigen('handstand', [[0, {}], [0.45, { a: HOCH, b: [[0.05, -1, 0.3], [0, -1, -0.1]], B: [[0.05, -1, -0.2], [0, -1, -0.2]] }], [0.95, AUF], [1.5, HAND], [2.2, { ...HAND, b: [[0.35, -1, 0], [0.3, -1, 0], [0, -1, 0.25]] }], [2.9, HAND], [3.5, AUF], [4.1, { a: HOCH, R: [6, 0, 0] }], [4.6, {}]]);
const SPREIZ = { a: [[0.45, 1, 0], [0.4, 1, 0], [0.2, 0.6, 0.7]], b: [[0.75, -1, 0], [0.72, -1, 0], [0.5, -1, 0.3]] };
eigen('rad', [[0, {}], [0.3, { ...SPREIZ }], [0.55, { ...SPREIZ, L: [0, 0, 80] }], [0.8, { ...SPREIZ, L: [0, 0, 180] }], [1.05, { ...SPREIZ, L: [0, 0, 280] }], [1.3, { ...SPREIZ, L: [0, 0, 360] }], [1.6, { L: [0, 0, 360] }]]);
const SCHNEIDER = { L: [-6, 0, 0], R: [10, 0, 0], a: [[0.35, -0.85, 0.35], [0.1, -0.5, 0.85]], b: [[0.8, -0.12, 0.62], [-0.92, -0.22, -0.1], [-0.3, -0.25, 0.9]] };
eigen('bodensitz', [[0, SCHNEIDER], [1.6, { ...SCHNEIDER, R: [12, 0, 0] }], [3.2, SCHNEIDER]], { schleife: true });
eigen('schlafen', [[0, { L: [-90, 0, 0], a: [[0.7, 0.55, 0.05], [-0.75, 0.55, -0.05]], b: STEIF, B: [[0.1, -0.75, 0.6], [0.04, -0.75, -0.65], [0.1, -0.9, 0.4]] }], [2, { L: [-90, 0, 0], R: [3, 0, 0], a: [[0.7, 0.55, 0.05], [-0.75, 0.55, -0.05]], b: STEIF, B: [[0.1, -0.75, 0.6], [0.04, -0.75, -0.65], [0.1, -0.9, 0.4]] }], [4, { L: [-90, 0, 0], a: [[0.7, 0.55, 0.05], [-0.75, 0.55, -0.05]], b: STEIF, B: [[0.1, -0.75, 0.6], [0.04, -0.75, -0.65], [0.1, -0.9, 0.4]] }]], { schleife: true });
const HUFT = (k) => ({ L: [4, 10 * k, 7 * k], R: [2, -14 * k, -10 * k], a: k > 0 ? [[0.7, 0.55, 0.3], [0.15, 0.95, 0.2]] : [[0.6, -0.6, 0.4], [-0.3, 0.1, 0.95]], A: k > 0 ? [[0.6, -0.6, 0.4], [-0.3, 0.1, 0.95]] : [[0.7, 0.55, 0.3], [0.15, 0.95, 0.2]], b: [[0.2, -1, k > 0 ? 0.35 : 0.1], [0.1, -1, k > 0 ? -0.45 : -0.1]], B: [[0.2, -1, k > 0 ? 0.1 : 0.35], [0.1, -1, k > 0 ? -0.1 : -0.45]] });
eigen('disco', [[0, HUFT(1)], [0.42, HUFT(-1)], [0.84, HUFT(1)]], { schleife: true });
eigen('drehsprung', [[0, {}], [0.25, { R: [16, -30, 0], b: KNIEBEUGE, a: [[0.5, -0.8, -0.4], [0.4, -0.6, 0.6]] }], [0.45, { L: [0, 90, 0], a: [[0.3, -0.5, 0.8], [-0.75, 0.2, 0.6]], b: STEIF, h: 0.32 }], [0.65, { L: [0, 270, 0], a: [[0.3, -0.5, 0.8], [-0.75, 0.2, 0.6]], b: STEIF, h: 0.32 }], [0.85, { L: [0, 360, 0], a: [[0.8, -0.4, 0.3], [0.7, 0, 0.7]], b: KNIEBEUGE, R: [18, 0, 0] }], [1.2, { L: [0, 360, 0] }]]);
eigen('strecksprung', [[0, {}], [0.28, { R: [22, 0, 0], b: KNIEBEUGE, a: [[0.3, -0.7, -0.7], [0.1, -0.8, -0.5]] }], [0.48, { a: SPREIZ.a, b: SPREIZ.b, h: 0.4 }], [0.66, { a: SEIT, b: STEIF, h: 0.22 }], [0.82, { R: [18, 0, 0], b: KNIEBEUGE, a: [[0.7, -0.6, 0.4], [0.3, -0.3, 0.9]] }], [1.15, {}]]);
const SATZ = { L: [10, 0, 0], R: [8, 8, 0], a: [[0.45, 0.25, 0.95], [0.1, 0.45, 0.95]], A: [[0.75, -0.15, -0.7], [0.5, -0.1, -0.7]], b: [[0.1, -0.95, -0.55], [0.03, -0.5, -0.95], [0.05, -1, -0.2]], B: [[0.08, -0.12, 1], [0.03, -0.6, 0.85], [0.1, 0.25, 1]], h: 0.12 };
eigen('weitLuft', [[0, SATZ], [0.45, { ...SATZ, b: [[0.1, -0.7, 0.35], [0.03, -0.9, -0.4], [0.05, -0.7, 0.6]], B: [[0.08, -0.3, 1], [0.03, -0.55, 0.85], [0.1, 0.35, 1]], a: [[0.5, -0.1, 0.9], [0.2, 0.1, 1]], A: [[0.6, -0.4, 0.5], [0.2, -0.1, 0.9]] }]]);
// Klettern an der Boulderwand: abwechselnd greifen und nachsteigen
const GREIF = (l) => (l ? [[0.4, 0.86, 0.42], [0.05, 0.9, 0.42]] : [[0.75, 0.05, 0.6], [0.05, 0.85, 0.5]]), TRITT = (l) => (l ? [[0.55, -0.15, 0.8], [0.1, -0.95, -0.12], [0.35, -0.25, 0.9]] : [[0.25, -0.95, 0.35], [0.08, -0.98, 0.12], [0.3, -0.35, 0.9]]);
const KW = (l) => ({ R: [-4, l ? 5 : -5, l ? -5 : 5], K: [-18, 0, 0], a: GREIF(l), A: GREIF(!l), b: TRITT(!l), B: TRITT(l), h: 0 });
eigen('klettern', [[0, KW(true)], [0.6, KW(false)], [1.2, KW(true)]], { schleife: true });
// Gestreckte Hände am Ball beim Bücken
eigen('buecken', [[0, {}], [0.3, { L: [38, 0, 0], R: [42, 0, 0], a: [[0.05, -0.75, 0.65], [-0.05, -0.8, 0.6]], b: [[0.18, -0.55, 0.95], [0.06, -1, 0.05], [0.12, 0.05, 1]] }], [0.62, {}]]);
eigen('schuss', [[0, {}], [0.16, { R: [4, 20, 0], a: [[0.7, -0.5, 0.4], [0.5, -0.4, 0.7]], A: [[0.5, -0.7, -0.5], [0.3, -0.7, -0.4]], b: [[0.06, -1, 0.12], [0.02, -1, -0.2]], B: [[0.1, -0.9, -0.5], [0.05, -0.45, -1], [0.05, -1, 0]] }], [0.32, { L: [-8, 0, 0], R: [14, -18, 0], a: [[0.6, -0.6, -0.4], [0.4, -0.7, -0.2]], A: [[0.5, -0.5, 0.6], [0.2, -0.3, 0.9]], b: [[0.06, -1, 0.1], [0.02, -1, -0.1]], B: [[0.05, -0.7, 0.85], [0.02, -0.72, 0.7], [0, -0.3, 1]] }], [0.6, {}]]);

doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await doc.transform(fn.resample({ tolerance: 3e-4 }));
await io.write(path.join(ZIEL, 'koennen.glb'), doc); fs.writeFileSync(path.join(ZIEL, 'koennen.json'), JSON.stringify(info));
console.log(Object.keys(info.clips).length, 'Bewegungen', (fs.statSync(path.join(ZIEL, 'koennen.glb')).size / 1024).toFixed(0), 'KB'); console.log(JSON.stringify(Object.fromEntries(Object.entries(info.clips).filter(([, c]) => c.tempo).map(([n, c]) => [n, c.tempo]))));
