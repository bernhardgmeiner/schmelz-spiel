// Macht aus <id>.roh.glb (Blender, MakeHuman-Skelett in T-Haltung) die fertige Figur:
// gleiche Gelenkdrehungen wie die Bewegungsbibliothek, eigene Gelenkorte, Größe und Boden
// eingerechnet, verdichtet. Dazu der Atlas als WebP und ein Eintrag in figuren.json.
// Aufruf: node skelett.mjs <id> [<id> ...]
import fs from 'node:fs'; import path from 'node:path';
import { io as neuesIO, Document, ualSkelett, baueSkelett, fn, MeshoptEncoder, EXTMeshoptCompression, sharp, ZIEL, BAU, UAL1, qdreh, qinv, ausIBM } from './gemeinsam.mjs';
import { haarputz } from './haarputz.mjs';

const io = await neuesIO();
const ual = ualSkelett(await io.read(UAL1));
fs.mkdirSync(ZIEL, { recursive: true });
const verzeichnis = fs.existsSync(path.join(ZIEL, 'figuren.json')) ? JSON.parse(fs.readFileSync(path.join(ZIEL, 'figuren.json'), 'utf8')) : { koerper: {} };
const U = Object.fromEntries(ual.map((g) => [g.name.toLowerCase(), g]));
const laenge = (o, s) => ['thigh', 'calf', 'foot'].reduce((sum, n, i, a) => i ? sum + Math.hypot(...o[`${a[i - 1]}_${s}`].map((v, k) => v - o[`${n}_${s}`][k])) : 0, 0);

for (const id of process.argv.slice(2)) {
  const roh = await io.read(path.join(BAU, id + '.roh.glb')), info = JSON.parse(fs.readFileSync(path.join(BAU, id + '.json'), 'utf8'));
  const rskin = roh.getRoot().listSkins()[0], rgel = rskin.listJoints(), ribm = rskin.getInverseBindMatrices();
  // Gelenkorte der Figur; Maß und Boden aus dem Körpernetz
  let unten = 1e9, oben = -1e9;
  for (const n of roh.getRoot().listNodes()) if (n.getName() === 'koerper') for (const p of n.getMesh().listPrimitives()) { const a = p.getAttribute('POSITION'), v = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); unten = Math.min(unten, v[1]); oben = Math.max(oben, v[1]); } }
  const k = info.groesse / (oben - unten), um = (p) => [p[0] * k, (p[1] - unten) * k, p[2] * k];
  const orte = {}; rgel.forEach((g, i) => { orte[g.getName().toLowerCase()] = um(ausIBM(ribm.getElement(i, [])).p); });
  orte.root = [0, 0, 0];
  const doc = new Document(); doc.createBuffer();
  const szene = doc.createScene(id), { skin, wurzel, welt } = baueSkelett(doc, ual, orte);
  szene.addChild(wurzel);
  const nr = Object.fromEntries(ual.map((g, i) => [g.name.toLowerCase(), i])), buffer = doc.getRoot().listBuffers()[0];
  const mat = doc.createMaterial('figur');
  const zahl = {};
  for (const n of roh.getRoot().listNodes()) {
    const m = n.getMesh(); if (!m) continue;
    const nm = doc.createMesh(n.getName());
    for (const p of m.listPrimitives()) {
      const np = doc.createPrimitive().setMaterial(mat), pos = p.getAttribute('POSITION'), anz = pos.getCount();
      const P = new Float32Array(anz * 3), v = [];
      for (let i = 0; i < anz; i++) { pos.getElement(i, v); P.set(um(v), i * 3); }
      const J = new Uint8Array(anz * 4), W = new Float32Array(anz * 4), j = p.getAttribute('JOINTS_0'), w = p.getAttribute('WEIGHTS_0');
      for (let i = 0; i < anz; i++) {
        j.getElement(i, v); const g = [...v]; w.getElement(i, v); let s = 0;
        for (let q = 0; q < 4; q++) { J[i * 4 + q] = v[q] > 0 ? nr[rgel[g[q]].getName().toLowerCase()] : 0; s += v[q]; }
        for (let q = 0; q < 4; q++) W[i * 4 + q] = s > 0 ? v[q] / s : +(q === 0);
        if (s <= 0) J[i * 4] = nr.spine_03;
      }
      const A = (name, typ, feld) => doc.createAccessor(name).setType(typ).setArray(feld).setBuffer(buffer);
      np.setAttribute('POSITION', A('p', 'VEC3', P)).setAttribute('NORMAL', A('n', 'VEC3', new Float32Array(p.getAttribute('NORMAL').getArray())))
        .setAttribute('TEXCOORD_0', A('uv', 'VEC2', new Float32Array(p.getAttribute('TEXCOORD_0').getArray()))).setAttribute('JOINTS_0', A('j', 'VEC4', J)).setAttribute('WEIGHTS_0', A('w', 'VEC4', W))
        .setIndices(A('i', 'SCALAR', anz > 65535 ? new Uint32Array(p.getIndices().getArray()) : new Uint16Array(p.getIndices().getArray())));
      nm.addPrimitive(np); zahl[n.getName()] = (zahl[n.getName()] ?? 0) + p.getIndices().getCount() / 3;
    }
    szene.addChild(doc.createNode(n.getName()).setMesh(nm).setSkin(skin));
  }
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await doc.transform(fn.weld(), fn.quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8, quantizationVolume: 'scene' }), fn.reorder({ encoder: MeshoptEncoder, target: 'size' }));
  const datei = path.join(ZIEL, id + '.glb');
  await io.write(datei, doc);
  await sharp(path.join(BAU, id + '.png')).webp({ quality: 82, alphaQuality: 88, effort: 6, smartSubsample: true }).toFile(path.join(ZIEL, id + '.webp'));
  const bein = (laenge(orte, 'l') + laenge(orte, 'r')) / (laenge(Object.fromEntries(Object.entries(U).map(([n, g]) => [n, g.p])), 'l') * 2);
  verzeichnis.koerper[id] = {
    groesse: info.groesse, bein: +bein.toFixed(4), becken: qdreh(qinv(welt.root.q), orte.pelvis).map((x) => +x.toFixed(4)), kopf: +orte.head[1].toFixed(3), auge: +(info.augen ? (um(info.augen[0])[1] + um(info.augen[1])[1]) / 2 : orte.head[1] + 0.09 * k).toFixed(3), augen: (info.augen ?? []).map((a) => um(a).map((x) => +x.toFixed(4))), alter: info.alter ?? undefined, augenradius: +((info.augenradius ?? 0.011) * k).toFixed(4),
    bereiche: info.bereiche, dreiecke: zahl, art: info.art ?? null, ...(info.eigen ? { eigen: true } : {}),
  };
  console.log(id, 'Maßstab', k.toFixed(3), 'Bein', bein.toFixed(3), (fs.statSync(datei).size / 1024).toFixed(0), 'KB,', 'Atlas', (fs.statSync(path.join(ZIEL, id + '.webp')).size / 1024).toFixed(0), 'KB', JSON.stringify(zahl));
}
if (fs.existsSync(path.join(BAU, 'haare.png'))) {
  await (await haarputz(path.join(BAU, 'haare.png'))).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toFile(path.join(ZIEL, 'haare.webp'));
}
fs.writeFileSync(path.join(ZIEL, 'figuren.json'), JSON.stringify(verzeichnis));
