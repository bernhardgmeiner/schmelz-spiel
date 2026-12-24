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
const AUFRECHT = { stehen: 0.7, reden: 0.7, arme: 0.6, handy: 0.6, zeigen: 0.55, nehmen: 0.3, ja: 0.7, nein: 0.7 }, LOCKER = 0.62, FAUST_BLEIBT = ['handy'];

// Name im Spiel: [Datei, Name in der Bibliothek, Schleife]
const CLIPS = {
  stehen: [1, 'Idle_Loop', 1], gehen: [1, 'Walk_Loop', 1], joggen: [1, 'Jog_Fwd_Loop', 1], sprinten: [1, 'Sprint_Loop', 1], reden: [1, 'Idle_Talking_Loop', 1],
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
  console.log(name, original, dauer.toFixed(2), 's', spuren, 'Spuren', 'Tempo', info.clips[name].tempo);
}
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await doc.transform(fn.resample({ tolerance: 2e-4 }));
fs.mkdirSync(ZIEL, { recursive: true });
await io.write(path.join(ZIEL, 'bewegung.glb'), doc);
fs.writeFileSync(path.join(ZIEL, 'bewegung.json'), JSON.stringify(info));
console.log((fs.statSync(path.join(ZIEL, 'bewegung.glb')).size / 1024).toFixed(0), 'KB');
