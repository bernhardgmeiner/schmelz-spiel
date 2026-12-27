// Holt die gebrauchten Bewegungen aus der Universal Animation Library (Quaternius, CC0)
// und schreibt sie als eine kleine Datei für alle Figuren: nur Drehungen je Gelenk und der
// Weg des Beckens. Aufruf: node bewegung.mjs
import fs from 'node:fs'; import path from 'node:path';
import { io as neuesIO, Document, ualSkelett, baueSkelett, fn, EXTMeshoptCompression, ZIEL, UAL1, UAL2, UAL1_RM, BLATT, qmul, qdreh } from './gemeinsam.mjs';

const qmisch = (a, b, t) => { // kürzester Weg von a nach b
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const v = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d));
  const w = Math.acos(d), sw = Math.sin(w), fa = sw < 1e-5 ? 1 - t : Math.sin((1 - t) * w) / sw, fb = (sw < 1e-5 ? t : Math.sin(t * w) / sw) * v;
  return [0, 1, 2, 3].map((i) => a[i] * fa + b[i] * fb);
};
// Die Bibliothek steht breitbeinig mit Fäusten da (Actionfigur). Für die Schule: aufrechter und Hände locker.
const messung = {};
const VERSTAERKT = { gehen: {}, gehenFlott: { '^thigh': 1.22, '^calf': 1.04, '^upperarm': 1.3, '^lowerarm': 1.15, '^spine': 1.1, '^clavicle': 1.1 } }; // zügiges Gehen: Schritt nur etwa ein Fünftel länger
const AUFRECHT = { stehen: 0.7, reden: 0.7, arme: 0.6, handy: 0.6, zeigen: 0.55, nehmen: 0.3, ja: 0.7, nein: 0.7 }, LOCKER = 0.62, FAUST_BLEIBT = ['handy'];

// Name im Spiel: [Datei, Name in der Bibliothek, Schleife]
const CLIPS = {
  stehen: [1, 'Idle_Loop', 1], gehen: [1, 'Walk_Loop', 1], gehenFlott: [1, 'Walk_Loop', 1], joggen: [1, 'Jog_Fwd_Loop', 1], sprinten: [1, 'Sprint_Loop', 1], reden: [1, 'Idle_Talking_Loop', 1],
  sitzen: [1, 'Sitting_Idle_Loop', 1], sitzenReden: [1, 'Sitting_Talking_Loop', 1], zeigen: [1, 'Interact', 0], nehmen: [1, 'PickUp_Table', 0],
  absprung: [1, 'Jump_Start', 0], luft: [1, 'Jump_Loop', 1], landen: [1, 'Jump_Land', 0],
  arme: [2, 'Idle_FoldArms_Loop', 1], handy: [2, 'Idle_TalkingPhone_Loop', 1], lehnen: [2, 'Idle_Rail_Loop', 1], ja: [2, 'Yes', 0], nein: [2, 'Idle_No_Loop', 1],
};
const FINGER = /^(thumb|index|middle|ring|pinky)_/;
const io = await neuesIO();
const quellen = { 1: await io.read(UAL1), 2: await io.read(UAL2) }, rm = await io.read(UAL1_RM);
const ual = ualSkelett(quellen[1]);
const doc = new Document(), buffer = doc.createBuffer();
const { nodes, wurzel } = baueSkelett(doc, ual, {});
doc.createScene('bewegung').addChild(wurzel);
const info = { becken: ual.find((g) => g.name === 'pelvis').node.getTranslation().map((x) => +x.toFixed(5)), clips: {} };
// Tempo der Laufbewegungen aus der Fassung mit Wurzelbewegung
const tempo = (name) => {
  const a = rm.getRoot().listAnimations().find((x) => x.getName() === name), k = a?.listChannels().find((c) => c.getTargetNode().getName() === 'root' && c.getTargetPath() === 'translation'); if (!k) return 0;
  const s = k.getSampler(), ein = s.getInput(), aus = s.getOutput(), n = ein.getCount(), p0 = aus.getElement(0, []), p1 = aus.getElement(n - 1, []);
  return Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) / (ein.getElement(n - 1, [])[0] - ein.getElement(0, [])[0]);
};
for (const [name, [q, original, schleife]] of Object.entries(CLIPS)) {
  const a = quellen[q].getRoot().listAnimations().find((x) => x.getName() === original); if (!a) throw new Error('fehlt: ' + original);
  const neu = doc.createAnimation(name); let dauer = 0, spuren = 0;
  // Drehspuren und Beckenweg: für die aufrechte Haltung umgerechnet
  const dreh = {}; let weg = null;
  for (const k of a.listChannels()) { const z = k.getTargetNode().getName(), f = new Float32Array(k.getSampler().getOutput().getArray()); if (k.getTargetPath() === 'rotation') dreh[z] = f; else if (k.getTargetPath() === 'translation' && z === 'pelvis') weg = f; }
  const auf = AUFRECHT[name] ?? 0, wRoot = nodes.root.getRotation(), ruheWeg = nodes.pelvis.getTranslation();
  if (auf) {
    const n = dreh.pelvis.length / 4, T = (g) => nodes[g].getTranslation(), q = (g, i) => [...dreh[g].subarray(i * 4, i * 4 + 4)];
    const fussY = (i, s, P) => { // Höhe des Knöchels über dem Boden
      const wP = qmul(wRoot, q('pelvis', i)), wT = qmul(wP, q('thigh_' + s, i)), wC = qmul(wT, q('calf_' + s, i));
      return qdreh(wRoot, P)[1] + qdreh(wP, T('thigh_' + s))[1] + qdreh(wT, T('calf_' + s))[1] + qdreh(wC, T('foot_' + s))[1];
    };
    const ruheY = qdreh(wRoot, ruheWeg)[1] + ['thigh_l', 'calf_l', 'foot_l'].reduce((y, g, j, l) => y + qdreh(l.slice(0, j).reduce((w, h) => qmul(w, nodes[h].getRotation()), qmul(wRoot, nodes.pelvis.getRotation())), T(g))[1], 0);
    for (const [g, f] of Object.entries(dreh)) {
      const anteil = /^(pelvis|thigh|calf|foot|ball)/.test(g) ? auf : /^spine/.test(g) ? auf * 0.6 : /^(neck|head)/i.test(g) ? auf * 0.4 : 0; if (!anteil || !nodes[g]) continue;
      if (f.length !== n * 4) throw new Error('ungleiche Spuren in ' + name);
      for (let i = 0; i < n; i++) f.set(qmisch(q(g, i), nodes[g].getRotation(), anteil), i * 4);
    }
    for (let i = 0; i < n; i++) {
      const P = [0, 1, 2].map((k) => weg[i * 3 + k] + (ruheWeg[k] - weg[i * 3 + k]) * auf);
      P[2] += ruheY - Math.min(fussY(i, 'l', P), fussY(i, 'r', P)); // Welt-Y ist hier die dritte Achse der Wurzel
      weg.set(P, i * 3);
    }
  }
  // Flotter Schritt: dieselbe Gehbewegung mit größerem Ausschlag (längere Schritte, mehr Armschwung)
  const mehr = VERSTAERKT[name]; let gemessen = 0;
  if (mehr) {
    const n = dreh.pelvis.length / 4, T = (g) => nodes[g].getTranslation(), q = (g, i) => [...dreh[g].subarray(i * 4, i * 4 + 4)];
    for (const [g, f] of Object.entries(dreh)) {
      const fak = Object.entries(mehr).find(([muster]) => new RegExp(muster, 'i').test(g))?.[1]; if (!fak || !nodes[g] || f.length !== n * 4) continue;
      const m = [0, 0, 0, 0], q0 = q(g, 0);
      for (let i = 0; i < n; i++) { const x = q(g, i), v = x[0] * q0[0] + x[1] * q0[1] + x[2] * q0[2] + x[3] * q0[3] < 0 ? -1 : 1; for (let k = 0; k < 4; k++) m[k] += x[k] * v; }
      const l = Math.hypot(...m), mittel = m.map((x) => x / l), inv = [-mittel[0], -mittel[1], -mittel[2], mittel[3]];
      for (let i = 0; i < n; i++) {
        let d = qmul(q(g, i), inv); if (d[3] < 0) d = d.map((x) => -x);
        const w = 2 * Math.acos(Math.min(1, d[3])), sn = Math.sin(w / 2), w2 = w * fak;
        const d2 = sn < 1e-6 ? [0, 0, 0, 1] : [d[0] / sn * Math.sin(w2 / 2), d[1] / sn * Math.sin(w2 / 2), d[2] / sn * Math.sin(w2 / 2), Math.cos(w2 / 2)];
        f.set(qmul(d2, mittel), i * 4);
      }
    }
    // Becken so hoch, dass der tiefere Fuß am Boden bleibt; Tempo aus dem Weg des Standfußes
    const fuss = (i, s, P) => { const wP = qmul(wRoot, q('pelvis', i)), wT = qmul(wP, q('thigh_' + s, i)), wC = qmul(wT, q('calf_' + s, i)); const a = qdreh(wRoot, P), b = qdreh(wP, T('thigh_' + s)), c = qdreh(wT, T('calf_' + s)), d = qdreh(wC, T('foot_' + s)); return [0, 1, 2].map((k) => a[k] + b[k] + c[k] + d[k]); };
    const zeiten = a.listChannels().find((k) => k.getTargetNode().getName() === 'pelvis' && k.getTargetPath() === 'rotation').getSampler().getInput().getArray();
    const roh = []; for (let i = 0; i < n; i++) { const P = [...weg.subarray(i * 3, i * 3 + 3)]; roh.push(Math.min(fuss(i, 'l', P)[1], fuss(i, 'r', P)[1])); }
    const boden = Math.min(...roh.slice().sort((x, y) => x - y).slice(0, Math.ceil(n / 4))) ; let strecke = 0, vor = null;
    for (let i = 0; i < n; i++) {
      const P = [...weg.subarray(i * 3, i * 3 + 3)];
      // geglättet anheben: Mittel der Nachbarbilder, sonst ruckt das Becken
      const hub = [-2, -1, 0, 1, 2].reduce((s, o) => s + (roh[(i + o + n - 1) % (n - 1)] - boden), 0) / 5;
      P[2] -= hub; weg.set(P, i * 3);
      const l = fuss(i, 'l', P), r = fuss(i, 'r', P), steht = l[1] < r[1] ? ['l', l] : ['r', r];
      if (vor && vor[0] === steht[0]) strecke += Math.max(0, vor[1][2] - steht[1][2]);
      vor = steht;
    }
    gemessen = strecke / (zeiten[n - 1] - zeiten[0]);
  }
  for (const k of a.listChannels()) {
    const ziel = k.getTargetNode().getName(), art = k.getTargetPath();
    if (BLATT.test(ziel) || !nodes[ziel] || art === 'scale' || (art === 'translation' && ziel !== 'pelvis') || ziel === 'root') continue;
    const s = k.getSampler(), ein = new Float32Array(s.getInput().getArray()), aus = art === 'rotation' ? dreh[ziel] : weg;
    if (FINGER.test(ziel) && !FAUST_BLEIBT.includes(name)) aus.set(qmisch([...aus.subarray(0, 4)], nodes[ziel].getRotation(), ziel.startsWith('thumb') ? LOCKER * 0.6 : LOCKER), 0);
    // Finger bewegen sich kaum: eine Stellung je Bewegung reicht (spart die Hälfte der Spuren)
    const fest = FINGER.test(ziel), n = fest ? 1 : ein.length;
    dauer = Math.max(dauer, ein[ein.length - 1]);
    const sam = doc.createAnimationSampler().setInterpolation('LINEAR')
      .setInput(doc.createAccessor().setType('SCALAR').setArray(fest ? new Float32Array([0]) : ein).setBuffer(buffer))
      .setOutput(doc.createAccessor().setType(art === 'rotation' ? 'VEC4' : 'VEC3').setArray(fest ? aus.slice(0, 4) : aus).setBuffer(buffer));
    neu.addSampler(sam).addChannel(doc.createAnimationChannel().setTargetNode(nodes[ziel]).setTargetPath(art).setSampler(sam)); spuren++;
  }
  info.clips[name] = { dauer: +dauer.toFixed(4), schleife: !!schleife, tempo: +tempo(original).toFixed(3) };
  if (gemessen) messung[name] = gemessen;
  console.log(name, original, dauer.toFixed(2), 's', spuren, 'Spuren', 'Tempo', info.clips[name].tempo);
}
// ---- Echte Aufnahmen: Gangarten, Ruhehaltungen und Gespräch (siehe aufnahmen.mjs)
import { liesBVH, uebertraeger, sucheSchritt, sucheRuhe, schneide } from './aufnahmen.mjs';
/** Lage im Schritt, in der der linke Fuß am rechten vorbeizieht (alle Gangarten laufen im gleichen Takt) */
const vorbei = (name) => {
  const a = quellen[1].getRoot().listAnimations().find((x) => x.getName() === name), D = {}; for (const k of a.listChannels()) if (k.getTargetPath() === 'rotation') D[k.getTargetNode().getName()] = k.getSampler().getOutput().getArray();
  const n = D.thigh_l.length / 4, T = (g) => nodes[g].getTranslation(), q = (g, i) => [...D[g].subarray(i * 4, i * 4 + 4)], z = (i, s) => { const wP = qmul(nodes.root.getRotation(), q('pelvis', i)), wT = qmul(wP, q('thigh_' + s, i)), wC = qmul(wT, q('calf_' + s, i)); return qdreh(wP, T('thigh_' + s))[2] + qdreh(wT, T('calf_' + s))[2] + qdreh(wC, T('foot_' + s))[2]; };
  for (let i = 1; i < n; i++) if (z(i - 1, 'l') < z(i - 1, 'r') && z(i, 'l') >= z(i, 'r')) return i / (n - 1); return 0;
};
const phase = vorbei('Walk_Loop'); console.log('Schrittlage', phase.toFixed(3), 'Lauf', vorbei('Sprint_Loop').toFixed(3));
const U = uebertraeger(ual), loecker = quellen[1].getRoot().listAnimations().find((x) => x.getName() === 'Walk_Loop').listChannels().filter((k) => FINGER.test(k.getTargetNode().getName()) && k.getTargetPath() === 'rotation' && nodes[k.getTargetNode().getName()]);
function schreibe(name, s, schleife = true) {
  for (const x of doc.getRoot().listAnimations()) if (x.getName() === name) x.dispose(); // ersetzt die Bewegung der Bibliothek
  const neu = doc.createAnimation(name), ein = doc.createAccessor().setType('SCALAR').setArray(s.zeiten).setBuffer(buffer), null0 = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0])).setBuffer(buffer);
  const spur = (g, art, aus, e = ein) => { const sam = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(e).setOutput(doc.createAccessor().setType(art === 'rotation' ? 'VEC4' : 'VEC3').setArray(aus).setBuffer(buffer)); neu.addSampler(sam).addChannel(doc.createAnimationChannel().setTargetNode(nodes[g]).setTargetPath(art).setSampler(sam)); };
  for (const g in s.aus) spur(g, 'rotation', s.aus[g]); spur('pelvis', 'translation', s.bahn);
  // Finger: leicht gekrümmt wie bei einer hängenden Hand
  for (const k of loecker) { const z = k.getTargetNode().getName(), q = [...k.getSampler().getOutput().getArray().slice(0, 4)]; spur(z, 'rotation', new Float32Array(qmisch(q, nodes[z].getRotation(), z.startsWith('thumb') ? 0.4 : 0.42)), null0); }
  info.clips[name] = { dauer: +s.dauer.toFixed(4), schleife, tempo: +s.tempo.toFixed(3) };
}
const SCHRITTE = { gehen: '16_15', gehenFlott: '39_04', joggen: '16_36', rennen: '09_01', g_mann: '07_02', g_frau: '35_02', g_ruhig: '12_03', g_locker: '49_01', g_munter: '43_01', g_flink: '38_02', g_schlendern: '16_16',
  g_muede: 'Depressed_FW', g_stolz: 'Proud_FW', g_schwer: 'Heavyset_FW', g_handy: 'OnPhoneRight_FW', g_ruecken: 'ArmsBehindBack_FW', g_weit: '08_01', g_kind: '69_01', g_leicht: '55_04' };
for (const [name, datei] of Object.entries(SCHRITTE)) {
  const b = liesBVH(datei), r = sucheSchritt(b, 30, 100), s = r.beste; if (!s) throw new Error('kein Schritt in ' + datei);
  schreibe(name, schneide(U, ual, b, s, { geht: true, phase, knie: /^(joggen|rennen)$/.test(name) ? 1 : 0.45 })); console.log(name, datei, s.v.toFixed(2), 'm/s', (s.T / 60).toFixed(2), 's Fehler', s.e.toFixed(3));
}
const RUHE = { stehen: ['Neutral_ID', 7], s_froh: ['Elated_ID', 6], s_eilig: ['Rushed_ID', 6], s_halt: ['StartStop_ID', 7], arme: ['ArmsFolded_ID', 7], s_ruecken: ['ArmsBehindBack_ID', 7], s_stolz: ['Proud_ID', 6], handy: ['OnPhoneRight_ID', 8], reden: ['18_08', 9], reden2: ['18_08', 6, 7], trinken: ['14_37', 5] };
for (const [name, [datei, sek, ab = 0]] of Object.entries(RUHE)) { const b = liesBVH(datei), s = sucheRuhe(b, sek, ab); schreibe(name, schneide(U, ual, b, s, { fps: name.startsWith('reden') ? 20 : 10 })); console.log(name, datei, (s.T / 60).toFixed(1), 's Fehler', s.e.toFixed(3)); }
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await doc.transform(fn.resample({ tolerance: 2e-4 }));
fs.mkdirSync(ZIEL, { recursive: true });
await io.write(path.join(ZIEL, 'bewegung.glb'), doc);
fs.writeFileSync(path.join(ZIEL, 'bewegung.json'), JSON.stringify(info));
console.log((fs.statSync(path.join(ZIEL, 'bewegung.glb')).size / 1024).toFixed(0), 'KB');
