// Sportplatz im Westen der Schule, vermessen nach Bernhards Video (Oktober) und den offenen
// Kartendaten: roter Tartan, drei Kleinfelder quer, zwei Basketballfelder quer, ein großes Feld
// längs, hohe Ballfangzäune nur an den Schmalseiten, dahinter Bäume, Sträucher und Wiese.

import * as THREE from 'three';
import type { Baum } from './baeume';
import { pseudoZufall, type Bauer, type BauOpt } from './bauer';
import type { Lagen } from './boden';
import { HARTPLATZ } from './masse';
import type { Jahreszeit } from './jahr';

const deko: BauOpt = { kollision: false }, rohr = { ...deko, stoff: 'metall' as const };
const ZINK = 0xa3a9a9, { x: HX, z: HZ, b: HB, l: HL } = HARTPLATZ;
const W0 = HX - HB / 2, O0 = HX + HB / 2, N0 = HZ - HL / 2, S0 = HZ + HL / 2;
/** Mitten der drei Kleinfelder und der zwei Basketballfelder */
const FELDER = [HZ - HL / 3, HZ, HZ + HL / 3], KOERBE = [HZ - 5.5, HZ + 5.5];

/** Flächen mit durchscheinendem Netz: eine Textur statt tausender Stäbe, in der Ferne nur ein Schleier */
class Netze {
  private pos: number[] = []; private uv: number[] = [];
  constructor(private masche: number, private farbe: number, private draht: number) {}
  viereck(a: number[], b: number[], c: number[], d: number[]) {
    const l = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2])), h = Math.max(Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]));
    const [u, v] = [Math.round(l / this.masche) / 8, Math.round(h / this.masche) / 8];
    this.pos.push(...a, ...b, ...c, ...a, ...c, ...d); this.uv.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v);
  }
  fertig(): THREE.Mesh {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, m = S / 8;
    g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.fillRect(i * m, 0, this.draht, S); g.fillRect(0, i * m, S, this.draht); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); geo.computeVertexNormals();
    const netz = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: this.farbe, alphaMap: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); netz.matrixAutoUpdate = false; netz.renderOrder = 3; return netz;
  }
}

export function sportplatz(b: Bauer, l: Lagen, gruppe: THREE.Group, zeit: Jahreszeit) {
  boden(l, zeit);
  const weiss = new Netze(0.1, 0xdfe2de, 1.8), gruen = new Netze(0.1, 0x226547, 3), ballfang = new Netze(0.12, 0x969e9f, 1), matte = new Netze(0.1, 0x454f4b, 3.2);
  FELDER.forEach((z, i) => { tor(b, O0 - 0.35, z, 1, i === 2 ? weiss : gruen); tor(b, W0 + 0.35, z, -1, weiss); });
  for (const z of KOERBE) { korb(b, O0 + 0.25, z, -1); korb(b, W0 - 0.25, z, 1); }
  // Zwei große Alu-Tore ohne Netz vor den Zäunen
  for (const s of [-1, 1]) {
    const z = HZ + s * (HL / 2 - 0.9), A = 0xb4b9b8;
    for (const e of [-3, 3]) { b.stab([HX + e, 0, z], [HX + e, 2.2, z], 0.11, A, { ...rohr, seiten: 10 }); b.kollision(HX + e, 1.1, z, 0.14, 2.2, 0.14, undefined, true); b.stab([HX + e, 2.15, z], [HX + e, 0.04, z + s * 0.75], 0.05, A, rohr); b.stab([HX + e, 0.04, z], [HX + e, 0.04, z + s * 0.75], 0.05, A, rohr); }
    b.stab([HX - 3, 2.2, z], [HX + 3, 2.2, z], 0.11, A, { ...rohr, seiten: 10 }); b.stab([HX - 3, 0.04, z + s * 0.75], [HX + 3, 0.04, z + s * 0.75], 0.05, A, rohr);
    zaun(b, HZ + s * (HL / 2 + 0.25), ballfang, matte);
  }
  gruppe.add(linien(), weiss.fertig(), gruen.fertig(), ballfang.fertig(), matte.fertig());
  moebel(b);
}

// ---------- Belag und Linien ----------
function boden(l: Lagen, zeit: Jahreszeit) {
  const winter = zeit === 'winter';
  l.rechteck(HX, HZ, HB, HL, winter ? 0x9f807a : 0x6d3223, 'tartan', 8);
  if (winter) { // geräumt, aber mit Restschnee: dichter an den Rändern
    const z = pseudoZufall(63);
    for (let i = 0; i < 420; i++) { const x = (z() - 0.5) * HB, y = (z() - 0.5) * HL, rand = Math.min(HB / 2 - Math.abs(x), HL / 2 - Math.abs(y)); if (rand > 4 && z() > 0.3) continue; l.schnee(HX + x, HZ + y, Math.min(rand + 0.15, 0.2 + z() * z() * 0.95), z); }
  }
  const r = pseudoZufall(41), FUGE = 0x4c2219;
  // Nähte der Bahnen, dunkler nachgeklebt
  for (const x of [-11.7, 0.6, 11.9]) l.rechteck(HX + x, HZ, 0.05, HL, FUGE, 'tartan', 9);
  for (const z of [-19, 8.5]) l.rechteck(HX, HZ + z, HB, 0.04, FUGE, 'tartan', 9);
  // Heller Schotterrand zur Wiese, im Herbst Laub, das vor allem unter den Bäumen im Osten liegt
  if (zeit !== 'winter') l.rechteck(O0 + 0.45, HZ + 12, 0.9, 9, 0xb7ab98, 'kies', 7);
  if (zeit === 'herbst') for (let i = 0; i < 520; i++) {
    const rand = r() * r() * r(), x = r() < 0.75 ? O0 - rand * HB * 0.8 : W0 + rand * HB * 0.6, z = N0 + r() * HL;
    const w = r() * 6.28, g = 0.028 + r() * 0.03, P = (u: number, v: number): [number, number] => [x + (Math.cos(w) * u - Math.sin(w) * v) * g, z + (Math.sin(w) * u + Math.cos(w) * v) * g];
    l.flaeche([P(-1.7, 0), P(-0.7, 0.8), P(0.5, 0.7), P(1.5, 0.1), P(0.4, -0.8), P(-0.8, -0.6)], [0xc99a3a, 0xb9772c, 0xd6b45a, 0x8a5a30][Math.floor(r() * 4)], 'putz', 13);
  }
}

/** Alle Linien als Textur, damit sie in der Ferne ruhig bleiben. Der Platz ist in beide Richtungen
 *  spiegelgleich, gezeichnet wird daher nur das Viertel im Südosten (0,0 = Platzmitte). */
function linien(): THREE.Mesh {
  const B = 1024, H = 2048, c = document.createElement('canvas'); c.width = B; c.height = H; const g = c.getContext('2d')!, r = pseudoZufall(77);
  g.scale(B / (HB / 2), H / (HL / 2)); g.lineCap = 'butt';
  const stil = (hell: number, d = 0.055, strich: number[] = []) => { g.strokeStyle = `rgba(233,212,200,${hell})`; g.lineWidth = d; g.setLineDash(strich); };
  const li = (x0: number, z0: number, x1: number, z1: number) => { g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); };
  const bogen = (x: number, z: number, rad: number, w0 = 0, w1 = Math.PI * 2) => { g.beginPath(); g.arc(x, z, rad, w0, w1); g.stroke(); };
  const P = Math.PI, gx = HB / 2 - 0.8, gz = HL / 2 - 1.1, kx = HB / 2 - 1.1;
  // Großfeld längs
  stil(0.6); li(gx, 0, gx, gz); li(0, gz, gx, gz); stil(0.42); li(0, 0, gx, 0); bogen(0, 0, 4); bogen(0, gz, 9, P, P * 2);
  // Kleinfelder quer: das mittlere zur Hälfte, das südliche ganz; Torraum und gestrichelte Neunmeterlinie
  for (const z of [0, HL / 3]) {
    stil(0.72); for (const s of [-1, 1]) li(0, z + s * 9.6, kx, z + s * 9.6); li(kx, z - 9.6, kx, z + 9.6); li(0, z - 9.6, 0, z + 9.6);
    bogen(kx, z - 1.5, 5, P, P * 1.5); bogen(kx, z + 1.5, 5, P / 2, P); li(kx - 5, z - 1.5, kx - 5, z + 1.5); stil(0.62, 0.055, [0.8, 0.6]); bogen(kx, z, 9, P * 0.56, P * 1.44); g.setLineDash([]);
  }
  // Basketballfelder quer mit der alten Trapezzone
  const z = 5.5, i = kx - 5.8; stil(0.8); for (const e of [-1, 1]) li(kx, z + e * 3, i, z + e * 1.8); li(i, z - 1.8, i, z + 1.8); bogen(i, z, 1.8, P / 2, P * 1.5); stil(0.4); li(0, z + 5.2, kx, z + 5.2);
  // Abrieb: viele kleine Lücken und einige große, fast blanke Stellen
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.5})`; g.beginPath(); g.arc(r() * HB / 2, r() * HL / 2, 0.015 + r() * 0.045, 0, 7); g.fill(); }
  for (let k = 0; k < 60; k++) { const x = r() * HB / 2, y = r() * HL / 2, q = 0.8 + r() * 2.4, v = g.createRadialGradient(x, y, 0, x, y, q); v.addColorStop(0, `rgba(0,0,0,${0.25 + r() * 0.4})`); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(x - q, y - q, q * 2, q * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.flipY = false; t.premultiplyAlpha = true;
  const geo = new THREE.PlaneGeometry(HB, HL).rotateX(-P / 2).translate(HX, 0.052, HZ), uv = geo.getAttribute('uv') as THREE.BufferAttribute, p = geo.getAttribute('position');
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.getX(k) - HX) / (HB / 2), (p.getZ(k) - HZ) / (HL / 2));
  const m = new THREE.MeshLambertMaterial({ map: t, transparent: true, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -80 }), netz = new THREE.Mesh(geo, m);
  netz.receiveShadow = true; netz.renderOrder = 1; netz.matrixAutoUpdate = false; return netz;
}

// ---------- Tore, Körbe, Zäune ----------
/** Kleinfeldtor 3 x 2 m, rot-weiß; s = Richtung nach außen (x) */
function tor(b: Bauer, x: number, z: number, s: number, netz: Netze) {
  const R = 0xc8323a, H = 0xeceae4, B = 3, h = 2, o = 0.75, u = 1, O: BauOpt = { ...deko, rund: 0.012, verlauf: false };
  for (const e of [-1, 1]) {
    const q = z + (e * (B + 0.08)) / 2;
    for (let i = 0; i < 10; i++) b.box(x, i * 0.2, q, 0.08, 0.2, 0.08, i % 2 ? R : H, O);
    b.box(x, 0, q, 0.12, 0.12, 0.12, 0x8b9190, rohr); b.kollision(x + s * 0.4, h / 2, q, 0.9, h, 0.12, undefined, true);
    b.stab([x, h + 0.02, q], [x + s * o, h - 0.02, q], 0.035, ZINK, rohr); b.stab([x + s * o, h - 0.02, q], [x + s * u, 0.05, q], 0.035, ZINK, rohr); b.stab([x, 0.05, q], [x + s * u, 0.05, q], 0.05, ZINK, rohr); b.stab([x + s * u * 0.72, 0.05, q], [x + s * (u - 0.06), 0.45, q], 0.03, ZINK, rohr);
    netz.viereck([x, 0.05, q], [x + s * u, 0.05, q], [x + s * o, h, q], [x, h, q]);
  }
  for (let i = 0; i < 15; i++) b.box(x, h, z - B / 2 + 0.1 + i * 0.2, 0.08, 0.08, 0.2, i % 2 ? H : R, O);
  b.box(x, h, z - B / 2 - 0.04, 0.08, 0.08, 0.08, R, O); b.box(x, h, z + B / 2 + 0.04, 0.08, 0.08, 0.08, R, O);
  b.stab([x + s * u, 0.05, z - B / 2], [x + s * u, 0.05, z + B / 2], 0.05, ZINK, rohr);
  const a = z - B / 2, e = z + B / 2;
  netz.viereck([x + s * u, 0.05, a], [x + s * u, 0.05, e], [x + s * o, h, e], [x + s * o, h, a]); netz.viereck([x, h + 0.03, a], [x, h + 0.03, e], [x + s * o, h, e], [x + s * o, h, a]);
}

/** Basketballkorb: verzinkter Mast am Rand, weißes Brett mit schwarzem Rahmen; s = Richtung ins Feld (x) */
export function korb(b: Bauer, x: number, z: number, s: number) {
  const br = x + s * 0.95, K = 0x23262a, R = 0xc9382f;
  b.stab([x, 0, z], [x, 3.55, z], 0.13, ZINK, { ...rohr, seiten: 12 }); b.kollision(x, 1.8, z, 0.2, 3.6, 0.2, undefined, true);
  b.stab([x, 3.5, z], [br, 3.5, z], 0.08, ZINK, rohr); b.stab([x, 2.75, z], [br, 3.15, z], 0.05, ZINK, rohr);
  b.box(br, 2.9, z, 0.03, 1.05, 1.8, 0xeeeeec, { ...deko, rund: 0.008 });
  const v = br + s * 0.018, L = { ...deko, schatten: false };
  for (const y of [2.9, 3.9]) b.box(v, y, z, 0.008, 0.05, 1.8, K, L); for (const e of [-0.875, 0.875]) b.box(v, 2.9, z + e, 0.008, 1.05, 0.05, K, L);
  for (const y of [3.05, 3.46]) b.box(v, y, z, 0.008, 0.045, 0.59, K, L); for (const e of [-0.272, 0.272]) b.box(v, 3.05, z + e, 0.008, 0.45, 0.045, K, L);
  b.box(br + s * 0.09, 2.98, z, 0.16, 0.08, 0.22, R, deko);
  b.form(new THREE.TorusGeometry(0.23, 0.014, 8, 24).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(br + s * 0.4, 3.05, z), R, deko);
  for (let i = 0; i < 12; i++) for (const d of [-1, 1]) { const w = i * 0.5236, P = (t: number, q: number) => [br + s * 0.4 + Math.cos(w + d * t) * q, 3.05 - t * 0.75, z + Math.sin(w + d * t) * q]; b.stab(P(0, 0.225), P(0.28, 0.165), 0.008, 0xe6e4dc, { ...L, seiten: 3 }); b.stab(P(0.28, 0.165), P(0.56, 0.13), 0.008, 0xe6e4dc, { ...L, seiten: 3 }); }
}

/** Ballfangzaun an einer Schmalseite: unten Gittermatte, darüber feines Netz, Böcke an den Enden */
function zaun(b: Bauer, z: number, netz: Netze, matte: Netze) {
  const h = 6, n = 15, a = W0 - 0.2, e = O0 + 0.2, st = (e - a) / n, unten = 2;
  for (let i = 0; i <= n; i++) b.stab([a + i * st, 0, z], [a + i * st, h, z], 0.07, ZINK, { ...rohr, seiten: 8 });
  for (const y of [0.08, unten]) b.stab([a, y, z], [e, y, z], 0.035, 0x6d7774, rohr); b.stab([a, h - 0.03, z], [e, h - 0.03, z], 0.025, ZINK, rohr);
  for (const s of [-1, 1]) {
    const x = s < 0 ? a : e, f = x - s * 1.75; b.stab([x, h, z], [f, 0, z], 0.07, ZINK, { ...rohr, seiten: 8 });
    for (const y of [0.9, 1.9, 3, 4.1]) b.stab([x, y, z], [f + s * 1.75 * (y / h), y, z], 0.05, ZINK, rohr);
    const m = x - s * st * 3; b.stab([m, h * 0.72, z], [m - s * 1.7, 0, z], 0.06, ZINK, rohr);
  }
  matte.viereck([a, 0.08, z], [e, 0.08, z], [e, unten, z], [a, unten, z]); netz.viereck([a, unten, z], [e, unten, z], [e, h, z], [a, h, z]);
  b.kollision((a + e) / 2, h / 2, z, e - a, h, 0.12, undefined, true);
}

// ---------- Rundherum ----------
function moebel(b: Bauer) {
  const M: BauOpt = { moebel: true }, H = { ...deko, stoff: 'holz' as const, rund: 0.012 };
  const bank = (x: number, z: number, s: number, f: number) => {
    for (const e of [-0.75, 0.75]) { b.box(x, 0, z + e, 0.42, 0.42, 0.06, 0x3c4144, deko); b.stab([x + s * 0.2, 0.42, z + e], [x + s * 0.3, 0.86, z + e], 0.05, 0x3c4144, rohr); }
    for (const q of [-0.15, 0, 0.15]) b.box(x + q, 0.42, z, 0.12, 0.04, 1.9, f, H); for (const y of [0.56, 0.72]) b.box(x + s * (0.2 + (y - 0.42) * 0.22), y, z, 0.035, 0.11, 1.9, f, H);
    b.kollision(x, 0.4, z, 0.55, 0.8, 1.9, undefined, true);
  };
  bank(O0 + 1.7, 46.6, 1, 0xa4553c); bank(W0 - 2.6, 41.5, -1, 0x4a4038);
  for (const [x, z] of [[-55.6, 55.6], [-52.6, 58.4]]) { // Jausentische auf der Wiese
    b.box(x, 0.72, z, 0.8, 0.05, 1.9, 0x7a5a40, { ...M, stoff: 'holz' }); for (const s of [-0.7, 0.7]) { b.box(x + s, 0.42, z, 0.28, 0.05, 1.9, 0x7a5a40, H); for (const e of [-0.6, 0.6]) b.stab([x + s, 0.05, z + e], [x - s * 0.35, 0.72, z + e], 0.07, 0x5b4432, H); }
  }
  const kuebel = (x: number, z: number, f: number, g = 1) => { b.box(x, 0.06, z, 0.5 * g, 0.86 * g, 0.55 * g, f, { ...M, rund: 0.05 }); b.box(x, 0.06 + 0.86 * g, z, 0.56 * g, 0.08, 0.62 * g, f, { ...deko, rund: 0.03 }); };
  kuebel(O0 + 4.4, 30.6, 0xd9c21e); kuebel(O0 + 1.2, S0 - 1.2, 0xd9c21e); kuebel(W0 - 1.8, 22.6, 0xd9c21e); kuebel(W0 - 1.6, 58.6, 0x2f5a46, 1.3); kuebel(O0 + 2.6, S0 - 4.4, 0x35514a, 1.3);
  for (const [x, z] of [[W0 + 0.5, 59.2], [W0 + 0.9, 60.4]]) { b.zylinder(x, 0.02, z, 0.02, 0.14, 0.36, 0xd23c2c, deko); b.box(x, 0, z, 0.34, 0.025, 0.34, 0xd23c2c, deko); }
  // Türkis gestrichene Wand hinter den Sträuchern
  b.box(-55, 0, 40.4, 2.6, 2.5, 4.6, 0x3f9fae, { stoff: 'putz' }); b.box(-55, 2.5, 40.4, 2.9, 0.1, 4.9, 0x8f9493, deko);
  // Oranges Klettergerüst jenseits des Wegs
  const kx = -133, kz = 8, OR = 0xd9822b;
  for (let i = 0; i <= 4; i++) for (const k of [0, 1.8]) { const h = i % 2 ? 2.5 : 3; b.stab([kx, 0, kz + i * 1.7].map((v, j) => v + (j ? 0 : k)), [kx + k, h, kz + i * 1.7], 0.08, OR, deko); b.kollision(kx + k, h / 2, kz + i * 1.7, 0.1, h, 0.1, undefined, true); }
  for (const y of [1.2, 2.3]) for (const k of [0, 1.8]) b.stab([kx + k, y, kz], [kx + k, y, kz + 6.8], 0.06, OR, deko);
  for (let i = 0; i < 18; i++) b.stab([kx, 2.3, kz + i * 0.4], [kx + 1.8, 2.3, kz + i * 0.4], 0.04, 0x8d9598, rohr);
}

// ---------- Bäume und Sträucher aus dem Video ----------
const SORTEN: [number, number, number, number, number?][] = [ // x, z, Art, Herbstfarbe, Höhe
  [-62.9, 18.7, 0, 0xc9a02c, 20], [-61.6, 27.7, 0, 0xc8982c, 18], [-62.7, 33.4, 0, 0xa3a03c, 15], [-62.5, 42.8, 0, 0xb08f36, 13],
  [-78.8, 68.7, 3, 0], [-71.9, 69.5, 3, 0], [-66.1, 73.5, 3, 0], [-74.7, 76.2, 3, 0], [-65.1, 78.7, 3, 0],
  [-115.1, 28.5, 3, 0], [-119.3, 32.2, 3, 0], [-114.8, 38.2, 3, 0], [-107.6, 28.5, 0, 0xd0a030, 15], [-103, 41.8, 0, 0x8f8f34], [-106.1, 51.8, 0, 0x8d8a36],
  [-106.1, 10, 0, 0x6e2f28], [-105.8, 20.2, 0, 0xc79a34], [-97.8, -2.5, 0, 0xcf8f2c],
];
/** Im Video ist das Laub überwiegend gelbgrün bis ocker, kaum rot */
const GELB = [0xa89a3a, 0x8c9440, 0xc29c34, 0x9a8a38, 0xb88a34, 0x7f8c3e, 0xb0733a];
/** Gibt den Bäumen rund um den Platz Art, Größe und Herbstfarbe aus dem Video und setzt die Sträucher */
export function sportplatzBaeume(liste: Baum[], zeit: Jahreszeit): Baum[] {
  const herbst = zeit === 'herbst';
  const aus = liste.map((b): Baum => { const s = SORTEN.find(([x, z]) => Math.abs(x - b[0]) < 0.3 && Math.abs(z - b[1]) < 0.3); if (!s && herbst && b[3] === 0 && b[0] < -38 && b[0] > -135 && b[1] > -20 && b[1] < 100) return [b[0], b[1], b[2], 0, GELB[Math.abs(Math.round(b[0] * 7 + b[1] * 3)) % GELB.length]]; return s ? [b[0] === -62.7 ? -61.3 : b[0], b[1], s[4] ?? b[2], s[2], herbst && s[3] ? s[3] : undefined] : b; });
  // Dichter Kiefernbestand im Westen, der im Kataster fehlt
  for (const [x, z, h] of [[-104.6, 32.6, 14], [-110.8, 33.6, 16], [-108.6, 42.6, 15], [-112.6, 24.4, 14], [-104.8, 47.4, 13], [-113.4, 50.6, 16], [-107.2, 57, 14], [-118.6, 41.2, 15]]) aus.push([x, z, h, 3]);
  // Sträucher sind tief gesetzte kleine Kronen: x, z, Höhe, Herbstfarbe
  for (const [x, z, h, f] of [[-60.9, 20.6, 3, 0x5f7a32], [-61, 23, 2.7, 0x66803a], [-60.6, 25.3, 2.6, 0x7f8236], [-61.2, 26.9, 2.3, 0xb5642e], [-60.8, 31.6, 2.8, 0x5f7c36], [-61, 35.2, 2.4, 0xa89a3a], [-60.8, 37.2, 2.3, 0x9a8f3a], [-61.3, 40.8, 2.7, 0xd0a026], [-61, 43.6, 1.7, 0x7a8a3c], [-101.6, 43.6, 2, 0x7d8638], [-99.6, 68.4, 2.6, 0x8a9a3e], [-94, 69.2, 2.4, 0xa8923a], [-86, 69.6, 2.6, 0x657a36], [-69.5, 68.3, 2.2, 0x94983c]])
    aus.push([x, z, h * 1.5, 0, herbst ? f : undefined, h * 0.42]);
  return aus;
}
