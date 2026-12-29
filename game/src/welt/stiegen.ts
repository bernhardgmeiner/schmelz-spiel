// Stiegen und Lift nach Bernhards Blaupause und Fotos: unten je eine gerade Stiege mit Absatz links und rechts vom Lift,
// an jeder Längsseite eine Doppelstiege mit Balkon über der Grube, vom Erdgeschoß bis in den 2. Stock.
// Alles aus weiß gestrichenem Sichtbeton mit feinen Fugen, darauf ein breiter brauner Handlauf auf kurzen schwarzen Stützen.

import * as THREE from 'three';
import { ABSTURZ, type Bauer, type BauOpt } from './bauer';
import { BODEN, GALERIE, GRUBE, HAUS_O, LIFT, LOCH, OG2, RH, STIEGE_O as O, STIEGE_U as U, STUFE, STUFEN, STUFEN_A } from './masse';
import { deko, F, licht, rasterleuchte } from './moebel';

const STEIG = (GALERIE - BODEN) / STUFEN, NB = STUFEN - STUFEN_A, H1 = STUFEN_A * STEIG;
/** Farben nach den Fotos: weißer Anstrich, dunkler Handlauf, blaues Linoleum mit gelber Kante */
export const WEISSBETON = 0xf1eee7, HANDLAUF = 0x5a3022, FUGE = 0xa9a59b, LINO = 0x5f82b4, KANTE = 0xe2c14a;
export const weiss: BauOpt = { stoff: 'putz' };
const OBEN = 0.82, UNTEN = 0.42;
type P = [t: number, y: number];

/** Umriss in Laufrichtung (t nach +z, y nach oben), dick quer dazu, Mitte bei px */
function profil(b: Bauer, px: number, dick: number, p: P[], farbe: number, o: BauOpt = weiss) {
  const s = new THREE.Shape(); p.forEach(([t, y], i) => (i ? s.lineTo(t, y) : s.moveTo(t, y)));
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)).setPosition(px + dick / 2, 0, 0);
  b.form(new THREE.ExtrudeGeometry(s, { depth: dick, bevelEnabled: false }), m, farbe, { ...deko, ...o });
}
/** Band entlang einer geknickten Linie: von y + u bis y + o */
const band = (l: P[], u: number, o: number): P[] => [...l.map(([t, y]): P => [t, y + o]), ...[...l].reverse().map(([t, y]): P => [t, y + u])];
/** Wie band, unten am Boden (y = 0) abgeschnitten: nur für Linien, die bei t = 0 am Boden beginnen */
const wangenform = (l: P[]): P[] => { const [t1, y1] = l[1]; return [...l.map(([t, y]): P => [t, y + OBEN]), ...[...l].slice(1).reverse().map(([t, y]): P => [t, y - UNTEN]), [(UNTEN * t1) / y1, 0], [0, 0]]; };
const auf = (l: P[], t: number) => { for (let i = 1; i < l.length; i++) if (t <= l[i][0]) { const [a, e] = [l[i - 1], l[i]]; return a[1] + ((e[1] - a[1]) * (t - a[0])) / (e[0] - a[0]); } return l[l.length - 1][1]; };

/** Brauner Handlauf mit kurzen Stützen, dazu die Sperre gegen das Abstürzen. steher = ab welcher Höhe über der Stufe die Stützen beginnen */
function handlauf(b: Bauer, px: number, l: P[], steher: number) {
  profil(b, px, 0.17, band(l, 0.93, 1.06), HANDLAUF, { stoff: 'holz' });
  const L = l[l.length - 1][0], n = Math.max(2, Math.round(L / 1.15));
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) * L) / n; b.box(px, auf(l, t) + steher, t, 0.035, 0.96 - steher, 0.05, F.SCHWARZ, deko); }
  for (let i = 1; i < l.length; i++) b.absturz([px, l[i - 1][1], l[i - 1][0]], [px, l[i][1], l[i][0]], -0.3, ABSTURZ, 0.14);
}
/** Weiße Wange mit Fugen und Handlauf */
function wange(b: Bauer, px: number, l: P[]) {
  profil(b, px, 0.16, wangenform(l), WEISSBETON);
  const t0 = l[1][1] ? ((0.2 * l[1][0]) / l[1][1]) : 0, fuge: P[] = [[t0, 0], ...l.slice(1).map(([t, y], i, a): P => [i === a.length - 1 ? t - 0.004 : t, y - 0.2])];
  profil(b, px, 0.166, band(fuge, -0.005, 0.005), FUGE);
  for (const [t, y] of l.slice(1, -1)) profil(b, px, 0.166, [[t - 0.004, y - UNTEN + 0.006], [t + 0.004, y - UNTEN + 0.006], [t + 0.004, y + OBEN - 0.002], [t - 0.004, y + OBEN - 0.002]], FUGE);
  const L = l[l.length - 1][0]; for (let t = 0.7; t < L - 0.2; t += 1.35) for (const h of [0.62, 0.02]) b.box(px, auf(l, t) + h, t, 0.168, 0.018, 0.018, 0x8d8a82, deko);
  handlauf(b, px, l, OBEN - 0.03);
}

/**
 * Lauf mit n blauen Stufen: beginnt bei t auf Höhe y (im Koordinatensystem von versetzt) und steigt nach +t.
 * Gelb sind die erste und die letzte Kante. Die Unterseite ist glatt und weiß.
 */
function stufen(b: Bauer, t0: number, y0: number, n: number, tritt: number, br: number) {
  const h = n * STEIG, L = n * tritt, l = Math.hypot(h, L), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan2(h, L)), m = STEIG / tritt;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * STEIG, t = t0 + i * tritt, rand = i === 0 || i === n - 1;
    b.box(0, y - 0.05, t + tritt / 2 - 0.015, br, STEIG + 0.05, tritt + 0.03, LINO, { ...deko, stoff: 'lino' });
    b.box(0, y + STEIG - 0.018, t - 0.008, br - 0.006, 0.023, 0.05, rand ? KANTE : 0x466794, deko);
  }
  // Weißer Rand auf beiden Seiten: verdeckt die Zacken der Stufen
  for (const s of [-1, 1]) profil(b, s * (br / 2 + 0.018), 0.045, [[t0 - 0.02, y0], [t0 - 0.02, y0 + STEIG + 0.03], [t0 + L, y0 + h + STEIG * 0.2], [t0 + L, y0 + h - 0.37], [t0 + 0.37 / m, y0]], WEISSBETON);
  profil(b, 0, br - 0.012, [[t0 + (0.36 - 0.02) / m, y0 - 0.02], [t0 + L, y0 + h - 0.36], [t0 + L, y0 + h - 0.05], [t0, y0 - 0.02]], WEISSBETON);
  b.kollision(0, y0 + h / 2 - 0.1 * (l / L) + 0.05, t0 + L / 2, br, 0.2, l, q, false);
}

/** Podest: weiße Platte mit Linoleum, y = Oberkante */
function podest(b: Bauer, ax: number, bx: number, az: number, bz: number, y: number, farbe = 0xd0a873) {
  const x = (ax + bx) / 2, z = (az + bz) / 2, w = Math.abs(bx - ax), t = Math.abs(bz - az);
  b.box(x, y - 0.42, z, w, 0.4, t, WEISSBETON, { ...deko, ...weiss }); b.box(x, y - 0.02, z, w, 0.02, t, farbe, { ...deko, stoff: 'lino' }); b.kollision(x, y - 0.21, z, w, 0.42, t);
}

/** Brüstung aus weißem Sichtbeton mit braunem Handlauf auf kurzen schwarzen Stützen */
export function bruestung(b: Bauer, laengs: 'x' | 'z', fest: number, a: number, e: number, y: number, unter = UNTEN) {
  if (a > e) [a, e] = [e, a];
  const X = laengs === 'x', m = (a + e) / 2, l = e - a, q = (p: number, yy: number, lx: number, h: number, t: number, f: number, o: BauOpt) => b.box(X ? p : fest, yy, X ? fest : p, X ? lx : t, h, X ? t : lx, f, o);
  q(m, y - unter, l, unter + OBEN, 0.18, WEISSBETON, { ...deko, ...weiss });
  if (unter > 0.1) q(m, y - 0.12, l - 0.004, 0.009, 0.186, FUGE, deko);
  const n = Math.max(1, Math.round(l / 2.3)); for (let i = 1; i < n; i++) q(a + (i * l) / n, y - unter + 0.002, 0.008, unter + OBEN - 0.004, 0.186, FUGE, deko);
  for (let i = 0; i < n; i++) for (const k of [0.25, 0.75]) for (const h of [0.55, 0.02]) q(a + ((i + k) * l) / n, y + h, 0.018, 0.018, 0.188, 0x8d8a82, deko);
  const st = Math.max(2, Math.round(l / 1.3)); for (let i = 0; i < st; i++) q(a + ((i + 0.5) * l) / st, y + OBEN, 0.05, 0.13, 0.035, F.SCHWARZ, deko);
  q(m, y + 0.93, l + 0.02, 0.13, 0.17, HANDLAUF, { ...deko, stoff: 'holz', rund: 0.015 });
  b.absturz(X ? [a, y, fest] : [fest, y, a], X ? [e, y, fest] : [fest, y, e]);
}

/** Erdgeschoß in den 1. Stock: beiderseits des Lifts zur Mitte hin, mit einem flachen Absatz auf halber Höhe */
function geradeStiegen(b: Bauer) {
  const tr = (U.xu - U.xa) / STUFEN_A, t1 = U.xu - U.xa, t2 = U.xu - U.xb, t3 = U.xu - U.xo, H = GALERIE - BODEN, px = U.br / 2 + 0.08;
  for (const s of [-1, 1]) {
    podest(b, s * 1.3, s * U.xo, U.z - U.br / 2 - 0.01, 31.4, GALERIE, F.OCKER);
    b.versetzt(s * U.xu, BODEN, U.z, -s * Math.PI / 2, () => {
      stufen(b, 0, 0, STUFEN_A, tr, U.br); stufen(b, t2, H1, NB, (t3 - t2) / NB, U.br);
      b.box(0, H1 - 0.36, (t1 + t2) / 2, U.br, 0.34, t2 - t1, WEISSBETON, { ...deko, ...weiss }); b.box(0, H1 - 0.02, (t1 + t2) / 2, U.br, 0.02, t2 - t1, LINO, { ...deko, stoff: 'lino' }); b.kollision(0, H1 - 0.15, (t1 + t2) / 2, U.br, 0.3, t2 - t1);
      const l: P[] = [[0, 0], [t1, H1], [t2, H1], [t3, H]];
      wange(b, -s * px, [...l, [U.xu - 1.3, H]]); wange(b, s * px, l);
      // Geschlossener weißer Block unter dem unteren Lauf und dem Absatz
      const m = H1 / t1; profil(b, 0, U.br + 0.1, [[0.4 / m, 0], [t2 - 0.02, 0], [t2 - 0.02, H1 - 0.38], [t1, H1 - 0.38]], WEISSBETON);
      b.kollision(0, 0.35, (1.75 + t1) / 2, U.br + 0.1, 0.7, t1 - 1.75); b.kollision(0, (H1 - 0.38) / 2, (t1 + t2) / 2, U.br + 0.1, H1 - 0.38, t2 - t1 - 0.04);
    });
  }
}

/** Doppelstiege eines Geschoßes, y = Boden unten: zwei schmale Läufe hinaus auf den Balkon, ein breiter Lauf zurück und hinauf */
function doppelstiege(b: Bauer, s: number, y: number) {
  const L = O.xg - O.xi, y1 = y + H1;
  for (const k of [-1, 1]) b.versetzt(s * O.xg, y, O.zm + k * O.zs, -s * Math.PI / 2, () => {
    stufen(b, 0, 0, STUFEN_A, L / STUFEN_A, O.bs);
    const l: P[] = [[0, 0], [L, H1]], aussen = k * s; wange(b, aussen * (O.bs / 2 + 0.08), l); handlauf(b, -aussen * (O.bs / 2 + 0.03), l, -0.12);
  });
  b.versetzt(s * O.xi, y1, O.zm, s * Math.PI / 2, () => {
    stufen(b, 0, 0, NB, L / NB, O.bm);
    const h = NB * STEIG, l: P[] = [[0, 0], [L, h]]; for (const k of [-1, 1]) handlauf(b, k * (O.bm / 2 + 0.03), l, -0.12);
    mittelstange(b, l);
  });
  podest(b, s * O.xp, s * O.xi, O.z0, O.z1, y1, LINO);
  bruestung(b, 'z', s * (O.xp - 0.09), O.z0 - 0.18, O.z1 + 0.18, y1);
  for (const [z, k] of [[O.z0, -1], [O.z1, 1]]) bruestung(b, 'x', z + k * 0.09, s * O.xp, s * O.xi, y1);
}
/** Stange aus dunklem Stahl in der Mitte des breiten Laufs */
function mittelstange(b: Bauer, l: P[]) {
  const [[t0, y0], [t1, y1]] = l, a = t0 + 0.12, e = t1 - 0.1, S: BauOpt & { seiten: number } = { ...deko, seiten: 8 }, h = (t: number) => y0 + ((y1 - y0) * (t - t0)) / (t1 - t0) + 0.95;
  b.stab([0, h(a), a], [0, h(e), e], 0.045, 0x2c2a2a, S);
  for (const t of [a, (a + e) / 2, e]) b.stab([0, h(t) - 1.05, t], [0, h(t), t], 0.04, 0x2c2a2a, S);
  b.absturz([0, h(a) - 0.95, a], [0, h(e) - 0.95, e], -0.3, ABSTURZ, 0.06);
}

export function stiegenUnten(b: Bauer) {
  geradeStiegen(b);
  const L = O.xg - O.xi, m = H1 / L, zb = O.bs + 0.26;
  for (const s of [-1, 1]) {
    doppelstiege(b, s, BODEN);
    for (const k of [-1, 1]) {
      // Weißer Block unter den schmalen Läufen, er steht auf den Sitzstufen
      b.versetzt(s * O.xg, BODEN, O.zm + k * O.zs, -s * Math.PI / 2, () => {
        profil(b, 0, zb, [[0.36 / m, -0.02], [0.36 / m, -0.74], [2.48, -0.74], [2.48, 2.48 * m - 0.37]], WEISSBETON);
        b.kollision(0, 0.05, (1.45 + 2.48) / 2, zb, 1.5, 2.48 - 1.45); b.kollision(0, 0.5, 2.26, zb, 1.2, 0.44);
      });
      // Säulen am Balkon, von der Grube bis unter den oberen Balkon
      const z = O.zm + k * 3.28; b.box(s * 5.8, GRUBE, z, 0.36, GALERIE + H1 - 0.42 - GRUBE, 0.36, WEISSBETON, { ...weiss, rund: 0.012 });
    }
    // Blaue Stufen mit gelber Kante: von der untersten Sitzstufe hinauf zum Rundgang
    const y0 = GRUBE + STUFE, T = 0.3, br = 2 * (O.zs - zb / 2) - 0.004;
    for (let i = 0; i < 6; i++) {
      const x = s * (6.1 + (i + 0.5) * T), y = y0 + (i + 1) * (STUFE / 2);
      b.box(x, y0 - 0.02, O.zm, T + 0.002, y - y0 + 0.02 + (i === 5 ? 0.004 : 0.002), br, LINO, { stoff: 'lino' });
      b.box(x - s * (T / 2 - 0.02), y - 0.016, O.zm, 0.05, 0.024, br - 0.006, i === 0 || i === 5 ? KANTE : 0x466794, deko);
    }
    b.versetzt(s * 6.1, y0, O.zm, s * Math.PI / 2, () => mittelstange(b, [[0, 0], [6 * T, 3 * STUFE]]));
  }
}

/** 1. in den 2. Stock: dieselbe Doppelstiege. Oben steht im Dachgarten ein Stiegenhaus darüber. */
export function stiegenOben(b: Bauer) {
  const H = OG2 + RH, y2 = GALERIE + H1;
  for (const s of [-1, 1]) {
    doppelstiege(b, s, GALERIE);
    for (const [a, e] of [[O.z0 - 0.1, O.zm - O.zs - O.bs / 2 - 0.02], [O.zm + O.zs + O.bs / 2 + 0.02, O.z1 + 0.1]]) bruestung(b, 'z', s * (O.xi + 0.09), a, e, y2);
    // Stiegenhaus von innen
    const mx = (HAUS_O.x0 + LOCH.x) / 2, bx = LOCH.x - HAUS_O.x0, mz = (HAUS_O.z0 + HAUS_O.z1) / 2, tz = HAUS_O.z1 - HAUS_O.z0, o: BauOpt = { ...deko, stoff: 'putz' };
    b.box(s * (HAUS_O.x0 + 0.005), OG2 - 0.406, mz, 0.05, RH + 0.406, tz, F.WEISS, o);
    for (const z of [HAUS_O.z0 + 0.015, HAUS_O.z1 - 0.005]) b.box(s * (mx + 0.05), OG2 - 0.406, z, bx + 0.1, RH + 0.406, 0.05, F.WEISS, o);
    b.box(s * (mx + 0.05), H, mz, bx + 0.1, 0.1, tz, F.DECKE, { ...deko, stoff: 'raster' });
    // Oberlicht über dem breiten Lauf
    const ox = 6.6, bl = (x: number, z: number, w: number, t: number, y = H - 0.05) => b.box(s * x, y, z, w, 0.06, t, 0xdfe4e5, deko);
    b.box(s * ox, H - 0.012, mz, 1.6, 0.03, 3.4, 0xffffff, { ...deko, art: 'fenster' }); for (const k of [-1, 1]) { bl(ox + k * 0.82, mz, 0.06, 3.5); bl(ox, mz + k * 1.72, 1.64, 0.06); } bl(ox, mz, 1.6, 0.05, H - 0.045); bl(ox, mz, 0.05, 3.4, H - 0.044);
    for (const k of [-1, 1]) rasterleuchte(b, s * 6.8, H, mz + k * 2.7, 1.5, 'x');
    // Nase der Decke des 2. Stocks über den schmalen Läufen
    for (const [a, e] of [[HAUS_O.z0, O.zm - O.bm / 2], [O.zm + O.bm / 2, HAUS_O.z1]]) b.box(s * 8.924, OG2 - 0.406, (a + e) / 2, 0.06, 0.396, e - a, F.WEISS, o);
  }
}

/**
 * Freistehender Glasschacht auf weißem Sockel. Jedes Geschoß zeichnet sein Stück in der eigenen Zone, damit der Lift auch im 2. Stock dasteht.
 * Die Tür schaut nach Süden, zur Grube hin sieht man durchs Glas auf Schienen, Seile und Kabine.
 */
export function lift(b: Bauer) {
  const lz = LIFT.z, H = OG2 + RH, v = lz + 1.21, vorn = lz - 1.18, M: BauOpt = { ...deko, stoff: 'metall' }, HELL = 0xc9d2d2;
  b.kollision(0, (H + GRUBE) / 2, lz, 2.4, H - GRUBE, 2.5);
  b.in('innen-atrium', 'innen', () => b.box(0, GRUBE, lz, 2.62, BODEN - GRUBE + 0.02, 2.6, WEISSBETON, { ...deko, ...weiss }));
  ([['atrium', BODEN + 0.02, GALERIE - 0.02], ['galerie', GALERIE - 0.02, OG2 - 0.4], ['stock2', OG2, H]] as [string, number, number][]).forEach(([zone, y, o]) => b.in(`innen-${zone}`, 'innen', () => {
    const h = o - y, oben = zone === 'stock2';
    if (!oben) {
      const GL: BauOpt = { ...deko, art: 'glas' }, G = 0xb4dcd6;
      for (const s of [-1, 1]) b.box(s * 1.18, y, lz, 0.03, h, 2.3, G, GL); b.box(0, y, vorn, 2.3, h, 0.03, G, GL);
      // Glasstöße: schmale Kanten statt dicker Pfosten, dafür Rohre mit quadratischen Klemmen
      for (const x of [-1.19, 0, 1.19]) b.box(x, y, vorn - 0.004, x ? 0.022 : 0.012, h, 0.022, 0x7fa39e, deko); for (const s of [-1, 1]) b.box(s * 1.184, y, lz, 0.022, h, 0.012, 0x7fa39e, deko);
      for (let q = BODEN + 1.3; q < o - 0.05; q += 1.45) if (q > y) {
        b.stab([-1.3, q, vorn - 0.09], [1.3, q, vorn - 0.09], 0.045, 0xb9c0c2, { ...M, seiten: 10 }); for (const s of [-1, 1]) b.stab([s * 1.29, q, vorn - 0.12], [s * 1.29, q, lz + 1.15], 0.045, 0xb9c0c2, { ...M, seiten: 10 });
        for (const x of [-1.02, 0, 1.02]) b.box(x, q - 0.06, vorn - 0.05, 0.12, 0.12, 0.1, 0xe4e8e8, { ...M, rund: 0.01 }); for (const s of [-1, 1]) for (const z of [-0.95, 0.75]) b.box(s * 1.235, q - 0.06, lz + z, 0.1, 0.12, 0.12, 0xe4e8e8, { ...M, rund: 0.01 });
      }
      // Rückwand, Schienen, Seile
      b.box(0, y, lz + 1.1, 2.2, h, 0.06, 0xdfe6e4, deko); for (const s of [-1, 1]) { b.box(s * 0.98, y, lz + 0.45, 0.07, h, 0.12, 0x6d777b, M); b.box(s * 0.86, y, lz - 0.2, 0.05, h, 0.09, 0x59636a, M); b.box(s * 0.72, y, lz + 1.05, 0.06, h, 0.05, 0x8b979a, M); }
      for (const x of [-0.16, -0.05, 0.05, 0.16]) b.stab([x, Math.max(y, BODEN + 3.1), lz + 0.1], [x, o, lz + 0.1], 0.014, 0x2b2f33, { ...deko, seiten: 5 });
      for (let q = Math.ceil((y - BODEN) / 1.3) * 1.3 + BODEN; q < o; q += 1.3) b.box(0, q, lz + 1.05, 2.1, 0.06, 0.05, 0x9aa5a8, M);
    }
    if (zone === 'atrium') {
      // Kabine: hellgraue Rückseite mit Fenster, darüber der Rahmen mit Schaltkasten
      b.box(0, y + 0.03, lz - 0.05, 1.5, 2.25, 1.5, HELL, M); b.box(0, y + 0.03, lz - 0.83, 1.3, 2.2, 0.05, 0xd8dfde, M);
      for (const x of [-0.32, 0, 0.32]) b.box(x, y + 0.08, lz - 0.86, 0.29, 0.72, 0.015, 0xe3e8e7, { ...M, rund: 0.008 });
      b.box(0, y + 0.9, lz - 0.862, 0.92, 1.12, 0.02, 0x8f9a9c, M); b.box(0, y + 0.95, lz - 0.876, 0.82, 1.02, 0.012, 0x4b4a30, { ...deko, stoff: 'glatt' }); for (const x of [-0.2, 0.05, 0.3]) b.box(x, y + 1.72, lz - 0.884, 0.13, 0.05, 0.004, 0xffe6a0, licht);
      b.box(0, y + 2.3, lz - 0.05, 1.62, 0.1, 1.3, 0xa7b2b4, M); for (const s of [-1, 1]) { b.box(s * 0.8, y + 0.02, lz - 0.6, 0.07, 3.0, 0.09, 0xaab5b7, M); b.box(s * 0.9, y + 2.35, lz - 0.6, 0.16, 0.08, 0.14, 0xd8c23e, deko); b.box(s * 0.9, y + 0.06, lz - 0.6, 0.16, 0.08, 0.14, 0xd8c23e, deko); }
      b.box(0, y + 2.96, lz - 0.6, 1.67, 0.09, 0.12, 0xaab5b7, M); b.box(0.1, y + 2.4, lz - 0.45, 0.7, 0.22, 0.4, 0xdfe5e4, { ...M, rund: 0.01 }); for (const q of [2.62, 2.8]) b.stab([-0.78, y + q, lz - 0.62], [0.78, y + q, lz - 0.62], 0.028, 0x9fc9b4, { ...M, seiten: 8 });
    }
    b.box(0, y + 2.25, v, 2.5, h - 2.25, 0.1, WEISSBETON, { ...deko, ...weiss });
    for (const s of [-1, 1]) { b.box(s * 0.925, y, v, 0.65, 2.25, 0.1, WEISSBETON, { ...deko, ...weiss }); b.box(s * 0.3, y + 0.02, v + 0.01, 0.59, 2.16, 0.05, 0xb3babe, M); b.box(s * 0.62, y, v + 0.04, 0.05, 2.25, 0.07, 0x555c62, deko); }
    b.box(-0.86, y + 1.0, v + 0.06, 0.09, 0.2, 0.02, 0x2a2d31, deko); b.zylinder(-0.86, y + 1.12, v + 0.075, 0.022, 0.022, 0.012, 0xffb347, { ...licht, kippX: Math.PI / 2 });
    if (y > 1) b.box(0, y - 0.012, v + 0.06, 1.3, 0.02, 0.16, 0x6d7277, { ...deko, stoff: 'metall' });
  }));
}
