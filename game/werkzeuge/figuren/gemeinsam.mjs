// Gemeinsames für skelett.mjs und bewegung.mjs: Werkzeuge laden, Ruhehaltung der
// Bewegungsbibliothek lesen, Skelett in ein Dokument schreiben.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const QUELLEN = process.env.SCHMELZ_QUELLEN ?? 'C:/Users/kelle/Projekte/schmelz-quellen';
const req = createRequire(path.join(QUELLEN, 'werkzeug/gltf/x.js'));
export const { NodeIO, Document } = req('@gltf-transform/core');
export const { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } = req('@gltf-transform/extensions');
export const fn = req('@gltf-transform/functions');
export const { MeshoptEncoder, MeshoptDecoder } = req('meshoptimizer');
export const sharp = req('sharp');
export const HIER = path.dirname(fileURLToPath(import.meta.url));
export const ZIEL = path.resolve(HIER, '../../public/figuren');
export const BAU = process.env.SCHMELZ_BAU ?? path.join(QUELLEN, 'figuren/bau');
export const UAL1 = path.join(QUELLEN, 'animation/universal-animation-library/inhalt/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb');
export const UAL2 = path.join(QUELLEN, 'animation/universal-animation-library-2/inhalt/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb');
export const UAL1_RM = UAL1.replace('Standard.glb', 'Standard_RM.glb');

export async function io() {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
}

// ---- Quaternionen [x, y, z, w]
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const qdreh = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
/** Drehung und Ort eines Gelenks in der Bindehaltung aus seiner inversen Bindematrix (spaltenweise, starr) */
export function ausIBM(m) {
  // Weltdrehung = Transponierte des 3x3-Teils; Spalten von R sind die Zeilen der IBM
  const r = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]; // spaltenweise R
  const [m00, m10, m20, m01, m11, m21, m02, m12, m22] = r, sp = m00 + m11 + m22; let q;
  if (sp > 0) { const s = Math.sqrt(sp + 1) * 2; q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]; }
  const n = Math.hypot(...q); q = q.map((x) => x / n);
  const t = [m[12], m[13], m[14]], p = qdreh(q, t).map((x) => -x);
  return { q, p };
}

export const BLATT = /_leaf_/;
/** Ruhehaltung der Bibliothek: je Gelenk Eltern, Weltdrehung, Ort, eigene Drehung */
export function ualSkelett(doc) {
  const skin = doc.getRoot().listSkins()[0], gel = skin.listJoints(), ibm = skin.getInverseBindMatrices(), aus = [];
  gel.forEach((g, i) => {
    if (BLATT.test(g.getName())) return;
    const e = g.getParentNode(), { q, p } = ausIBM(ibm.getElement(i, []));
    aus.push({ name: g.getName(), eltern: e && gel.includes(e) ? e.getName() : null, q, p, node: g });
  });
  return aus;
}

/** Schreibt das gemeinsame Skelett mit eigenen Gelenkorten. orte: Name (klein) -> [x, y, z]. Gibt { skin, nodes, wurzel } zurück. */
export function baueSkelett(doc, ual, orte) {
  const nodes = {}, welt = {}, ibm = [];
  for (const g of ual) {
    const p = orte[g.name.toLowerCase()] ?? g.p, e = g.eltern ? welt[g.eltern] : { q: [0, 0, 0, 1], p: [0, 0, 0] };
    welt[g.name] = { q: g.q, p };
    const n = doc.createNode(g.name).setRotation(qmul(qinv(e.q), g.q)).setTranslation(qdreh(qinv(e.q), [p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]]));
    nodes[g.name] = n; if (g.eltern) nodes[g.eltern].addChild(n);
    // inverse Bindematrix: R^T und -R^T p
    const [x, y, z, w] = qinv(g.q), t = qdreh(qinv(g.q), p).map((v) => -v);
    ibm.push(1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, t[0], t[1], t[2], 1);
  }
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const skin = doc.createSkin('skelett').setInverseBindMatrices(doc.createAccessor('ibm').setType('MAT4').setArray(new Float32Array(ibm)).setBuffer(buffer));
  for (const g of ual) skin.addJoint(nodes[g.name]);
  skin.setSkeleton(nodes[ual[0].name]);
  return { skin, nodes, wurzel: nodes[ual[0].name], welt };
}
