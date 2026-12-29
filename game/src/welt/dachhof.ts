// Dachgarten: das begrünte Dach über dem Atrium, mitten im 2. Stock.
// Rundherum die Hofwände mit Fenstern (gleiche Lage wie die Gangseite in innen.ts).

import * as THREE from 'three';
import { ABSTURZ, Bauer, NICHT_DRAUF, pseudoZufall, type BauOpt } from './bauer';
import { HOFFENSTER, HOFTUER } from './innen';
import { HAUS_O, LIFT, LOCH, OG2, RH } from './masse';
import { bank } from './moebel';
import { merke } from './stellen';
import type { Himmel } from './himmel';
import { jahreszeit } from '../kern/stand';

const deko: BauOpt = { kollision: false };
/** Oberlicht des Atriums von oben */
const OX = 2.8, OZ0 = 17.85, OZ1 = 28.4, OH = 1.15;

export function baueDachhof(b: Bauer, himmel: Himmel) {
  const y = OG2, winter = jahreszeit() === 'winter', { x: X, z0, z1 } = LOCH, WEISS = 0xe9e7e0, RAHMEN = 0x9aa3a6;
  // Teile rund um die beiden Stiegenhäuser und den Lift
  const teile: [number, number, number, number][] = [[-X, X, z0, OZ0], [-LIFT.b, LIFT.b, OZ1, LIFT.z0]];
  for (const s of [-1, 1]) for (const [a, e, c, d] of [[OX, HAUS_O.x0, OZ0, OZ1], [HAUS_O.x0, X, OZ0, HAUS_O.z0], [HAUS_O.x0, X, HAUS_O.z1, OZ1], [LIFT.b, X, OZ1, z1]]) teile.push([Math.min(s * a, s * e), Math.max(s * a, s * e), c, d]);
  for (const [a, e, c, d] of teile) b.kollision((a + e) / 2, y - 0.2, (c + d) / 2, e - a, 0.4, d - c);
  // Dachfläche rund um das Oberlicht (in der Mitte bleibt sie offen, sonst käme kein Licht ins Atrium)
  const flaeche = (ax: number, bx: number, az: number, bz: number) => b.box((ax + bx) / 2, y - 0.12, (az + bz) / 2, bx - ax, 0.1, bz - az, winter ? 0xe8edf0 : 0x9d978b, { ...deko, stoff: 'erde', verlauf: false });
  for (const t of teile) flaeche(...t);
  stiegenhaeuser(b);

  // ---------- Hofwände ----------
  const hw = (laengs: 'x' | 'z', fest: number, innen: number, a: number, e: number, mitten: number[], tueren: number[]) => {
    const L = laengs === 'x', H = RH + 0.62;
    const q = (p: number, l: number, yy: number, h: number, t: number, f: number, o: BauOpt = {}, tief = 0) => b.box(L ? p : fest + innen * tief, y + yy, L ? fest + innen * tief : p, L ? l : t, h, L ? t : l, f, o);
    const HF = HOFFENSTER; let pos = a;
    const stueck = (von: number, bis: number, yy: number, h: number, koll = true) => { if (bis - von > 0.01) q((von + bis) / 2, bis - von, yy, h, 0.12, WEISS, { stoff: 'beton', kollision: koll }); };
    for (const m of mitten) {
      const t = tueren.includes(m), br = t ? HOFTUER.br : HF.br, un = t ? 0 : HF.unten, h = HF.oben - un;
      stueck(pos, m - br / 2, 0, H); if (un) stueck(m - br / 2, m + br / 2, 0, un); stueck(m - br / 2, m + br / 2, HF.oben, H - HF.oben);
      for (const s of [-1, 1]) q(m + s * (br / 2 - 0.03), 0.07, un, h, 0.16, RAHMEN, deko);
      q(m, br, un, 0.07, 0.16, RAHMEN, deko); q(m, br, HF.oben - 0.07, 0.07, 0.16, RAHMEN, deko);
      if (!t) {
        q(m, 0.07, un, h, 0.12, RAHMEN, deko); q(m, br - 0.1, un + h * 0.72, 0.06, 0.1, RAHMEN, deko); q(m, br + 0.1, un - 0.05, 0.05, 0.26, 0xc4cacc, { ...deko, stoff: 'metall' }, 0.05);
        q(m, br - 0.1, un + 0.05, h - 0.1, 0.02, 0xcfe4ea, { art: 'glas' });
      } else q(m, br + 0.4, 0.0, 0.036, 0.5, 0xa9afb2, { ...deko, stoff: 'metall' }, 0.2);
      pos = m + br / 2;
    }
    stueck(pos, e, 0, H);
    q((a + e) / 2, e - a, H, 0.06, 0.3, 0xb4babd, { ...deko, stoff: 'metall' });
    for (const p of [a + 0.35, e - 0.35]) b.stab([L ? p : fest + innen * 0.1, y, L ? fest + innen * 0.1 : p], [L ? p : fest + innen * 0.1, y + H, L ? fest + innen * 0.1 : p], 0.09, 0xa9b0b3, { ...deko, stoff: 'metall' });
  };
  for (const s of [-1, 1]) { hw('z', s * (X + 0.06), -s, z0, HAUS_O.z0, HOFFENSTER.lang.filter((z) => z < 20), []); hw('z', s * (X + 0.06), -s, HAUS_O.z1, z1, HOFFENSTER.lang.filter((z) => z > 20), []); }
  hw('x', z0 - 0.06, 1, -X, X, HOFFENSTER.quer, []); for (const s of [-1, 1]) hw('x', z1 + 0.06, -1, s > 0 ? LIFT.b : -X, s > 0 ? X : -LIFT.b, HOFFENSTER.quer.filter((x) => x * s > 0), [-HOFTUER.x, HOFTUER.x]);
  // ---------- Oberlicht ----------
  const om = (OZ0 + OZ1) / 2, ol = OZ1 - OZ0;
  for (const s of [-1, 1]) b.box(s * (OX + 0.03), y, om, 0.14, OH, ol + 0.18, 0xdfe2e0, { stoff: 'metall' });
  for (const z of [OZ0 - 0.03, OZ1 + 0.03]) b.box(0, y, z, 2 * OX - 0.08, OH, 0.14, 0xdfe2e0, { stoff: 'metall' });
  // Bis zum Glas fest, darüber eine Sperre für die Figur: Aufs Oberlicht kommt niemand, die Kamera bleibt frei
  b.kollision(0, y + OH / 2, om, 2 * OX, OH, ol); b.kollision(0, y + (OH + ABSTURZ) / 2, om, 2 * OX + 0.14, ABSTURZ + OH, ol + 0.14, undefined, true);
  const scheibe = new THREE.MeshLambertMaterial({ color: winter ? 0xe4edf2 : 0x8fb4c6, emissive: 0xffe2a8, emissiveIntensity: 0 });
  himmel.leuchtend.push({ mat: scheibe, staerke: 0.75 });
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(2 * OX, ol).rotateX(-Math.PI / 2), scheibe); glas.position.set(0, y + OH + 0.01, om); glas.receiveShadow = true; glas.name = 'oberlicht'; glas.updateMatrixWorld();
  for (let i = 0; i <= 6; i++) b.box(0, y + OH, OZ0 + 0.1 + (i * (ol - 0.2)) / 6, 2 * OX + 0.2, 0.07, 0.09, 0xeef0ef, deko); for (const x of [-OX, -OX / 2, 0, OX / 2, OX]) b.box(x, y + OH, om, 0.08, 0.06, ol + 0.1, 0xeef0ef, deko);

  // ---------- Holzdeck im Norden, Kieswege zu den Türen ----------
  b.box(0, y - 0.02, 15.05, 11.6, 0.035, 4.5, winter ? 0xc9b9a4 : 0xb58a5a, { ...deko, stoff: 'holz', verlauf: false });
  for (let z = 12.95; z < 17.3; z += 0.18) b.box(0, y + 0.012, z, 11.6, 0.005, 0.014, 0x5e452c, deko);
  // Der Weg führt von der Tür hinter dem Stiegenhaus zur Mitte und daneben zum Deck
  const stein = (x: number, z: number) => b.box(x, y - 0.02, z, 1.5, 0.05, 0.66, 0xc9c5ba, { ...deko, stoff: 'beton', drehung: ((z * 7) % 1 - 0.5) * 0.02, rund: 0.012 });
  for (const s of [-1, 1]) { for (let z = 17.75; z < 27.9; z += 0.72) stein(s * 3.56, z); for (let z = 26.4; z < 31.3; z += 0.72) stein(s * 6.42, z); }
  // Sedumbeete mit Kiesrand
  const r = pseudoZufall(21), S = [0x8a4a3a, 0xa8563c, 0x6f8a3e, 0x93a24a, 0x5f7a38, 0xb4724a, 0x7f9446];
  const beet = (ax: number, bx: number, az: number, bz: number, n: number) => {
    b.box((ax + bx) / 2, y - 0.02, (az + bz) / 2, bx - ax, 0.07, bz - az, winter ? 0xeef2f5 : 0x7f7a44, { ...deko, stoff: 'gras', verlauf: false });
    if (winter) return;
    for (let i = 0; i < n; i++) { const x = ax + 0.15 + r() * (bx - ax - 0.3), z = az + 0.15 + r() * (bz - az - 0.3), g = 0.12 + r() * 0.3; b.kugel(x, y + 0.045, z, g, S[Math.floor(r() * 7)], { ...deko, sy: 0.22 + r() * 0.12, sz: 0.7 + r() * 0.6, fein: 0, stoff: 'gras', schatten: false }); }
  };
  for (const s of [-1, 1]) { const m = (a: number, e: number, za2: number, zb: number, n: number) => beet(Math.min(s * a, s * e), Math.max(s * a, s * e), za2, zb, n); m(1.6, 5.45, 28.9, 31.1, 60); m(7.25, 8.6, 13.1, 18.3, 34); m(7.3, 8.6, 25.8, 31.1, 34); }
  // Gräserkästen
  for (const [x, z, w, t] of [[-1.4, 17.0, 2.2, 0.7], [1.4, 17.0, 2.2, 0.7], [-7.0, 13.2, 0.0, 0]] as number[][]) {
    if (!w) continue;
    b.box(x, y, z, w, 0.42, t, 0x8a5a3c, { ...deko, stoff: 'holz' }); b.kollision(x, y + NICHT_DRAUF / 2, z, w, NICHT_DRAUF, t, undefined, true); b.box(x, y + 0.4, z, w - 0.1, 0.03, t - 0.1, 0x4f3a28, { ...deko, stoff: 'erde' });
    for (let i = 0; i < 90; i++) { const px = x + (r() - 0.5) * (w - 0.2), pz = z + (r() - 0.5) * (t - 0.2), h = 0.35 + r() * 0.55; b.stab([px, y + 0.42, pz], [px + (r() - 0.5) * 0.25, y + 0.42 + h, pz + (r() - 0.5) * 0.25], 0.012, winter ? 0xcbb98a : [0xc9b45a, 0xa9b050, 0xdcc88a, 0x86a04c][i % 4], { ...deko, seiten: 3, schatten: false }); }
  }
  // Sockel der Zeitkapsel
  b.zylinder(0, y + 0.015, 14.4, 1.15, 1.2, 0.1, 0xd9d4c8, { seiten: 40, stoff: 'beton' }); b.zylinder(0, y + 0.11, 14.4, 0.42, 0.52, 0.66, 0xe6e2d8, { seiten: 32, kollision: true, moebel: false, stoff: 'beton' });
  // Bank, Liegestühle, Lichterkette
  merke('lichterkette', 5.4, y, 13.1, 1.8); merke('graeser', -2.2, y, 17, 0.8); merke('graeser', 2.2, y, 17, 0.8); merke('oberlicht', -OX, y, 24, 1.1); merke('oberlicht', OX, y, 21, 1.1);
  bank(b, -3.6, y, 13.0, 2.2, 0.42, 0xa87848); for (const s of [-0.9, 0.9]) b.box(-3.6 + s, y, 13.0, 0.06, 0.42, 0.38, 0x3b4147, deko);
  if (!winter) for (const [x, c] of [[-5.1, 0xe0633c], [-4.2, 0x2f8f9a]] as number[][]) liegestuhl(b, x, y, 15.7, c);
  for (const [ax, bx] of [[-5.7, 5.7]]) for (let i = 0; i <= 24; i++) { const t = i / 24, px = ax + (bx - ax) * t, py = y + 2.95 - Math.sin(t * Math.PI) * 0.42; b.kugel(px, py, 12.95, 0.045, [0xfff0b0, 0xffd9a0][i % 2], { ...deko, art: 'leucht' }); if (i) { const u = (i - 1) / 24; b.stab([ax + (bx - ax) * u, y + 3.0 - Math.sin(u * Math.PI) * 0.42, 12.95], [px, py + 0.05, 12.95], 0.012, 0x2a2d31, { ...deko, schatten: false }); } }
  for (const x of [-5.7, 5.7]) b.stab([x, y, 12.95], [x, y + 3.05, 12.95], 0.05, 0x3b4147, deko);
  return glas;
}

/** Holzverkleidete Aufbauten über den beiden Stiegen und dem Lift */
function stiegenhaeuser(b: Bauer) {
  const HOLZ = 0x9a7450, h = 3.95, y = OG2 - 0.1, kasten = (ax: number, bx: number, az: number, bz: number, offen: 'x' | 'z') => {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, w = bx - ax, t = bz - az, waende: [number, number, number, number, 'x' | 'z'][] = offen === 'x' ? [[mx, az, w, 0.08, 'x'], [mx, bz, w, 0.08, 'x'], [mx > 0 ? ax : bx, mz, 0.08, t + 0.08, 'z']] : [[ax, mz, 0.08, t, 'z'], [bx, mz, 0.08, t, 'z'], [mx, az, w + 0.08, 0.08, 'x']];
    for (const [x, z, bw, bt, l] of waende) {
      b.box(x, y, z, bw, h, bt, HOLZ, { stoff: 'holz', verlauf: false });
      const lang = l === 'x' ? bw : bt, aus = l === 'x' ? Math.sign(z - mz) : Math.sign(x - mx); // Deckleisten, damit die Schalung als Bretter lesbar ist
      for (let p = -lang / 2 + 0.1; p < lang / 2; p += 0.24) b.box(l === 'x' ? x + p : x + aus * 0.05, y, l === 'x' ? z + aus * 0.05 : z + p, l === 'x' ? 0.05 : 0.022, h, l === 'x' ? 0.022 : 0.05, 0x7d5c3d, { ...deko, stoff: 'holz', verlauf: false });
    }
    b.box(mx, y + h, mz, w + 0.3, 0.1, t + 0.3, 0x6f777b, { stoff: 'metall' });
  };
  for (const s of [-1, 1]) kasten(...(s > 0 ? [HAUS_O.x0 - 0.06, LOCH.x + 0.02] : [-LOCH.x - 0.02, -HAUS_O.x0 + 0.06]) as [number, number], HAUS_O.z0 - 0.05, HAUS_O.z1 + 0.06, 'x');
  kasten(-LIFT.b - 0.06, LIFT.b + 0.06, LIFT.z0 - 0.02, LIFT.z1, 'z');
}

/** Klappbarer Liegestuhl aus Holz: zwei gekreuzte Rahmen, dazwischen hängt die Stoffbahn durch. Der Kopf liegt im Norden (−z). */
function liegestuhl(b: Bauer, x: number, y: number, z: number, stoff: number) {
  const H = 0xc49a62, o: BauOpt = { ...deko, stoff: 'holz' };
  // Langer Rahmen: vorne am Boden, hinten oben. Kurzer Rahmen: hinten am Boden, vorne unter der Sitzkante
  const kopf = [0.93, -0.52], fuss = [0.03, 0.42], sitz = [0.4, 0.5], stuetze = [0.03, -0.44];
  for (const s of [-1, 1]) {
    b.stab([x + s * 0.3, y + fuss[0], z + fuss[1]], [x + s * 0.3, y + kopf[0], z + kopf[1]], 0.034, H, { ...o, breite: 0.045 });
    b.stab([x + s * 0.262, y + stuetze[0], z + stuetze[1]], [x + s * 0.262, y + sitz[0], z + sitz[1]], 0.034, H, { ...o, breite: 0.04 });
    b.kugel(x + s * 0.325, y + 0.237, z + 0.203, 0.018, 0x8a9297, { ...deko, fein: 0 }); // Drehpunkt
  }
  for (const [h, t, br] of [[fuss[0], fuss[1], 0.6], [stuetze[0], stuetze[1], 0.52], [kopf[0], kopf[1], 0.64], [sitz[0], sitz[1], 0.56]]) b.stab([x - br / 2, y + h, z + t], [x + br / 2, y + h, z + t], 0.034, H, o);
  // Stoffbahn von der Kopfstange zur Sitzkante, mit Durchhang
  const n = 12, p = (i: number): [number, number] => { const t = i / n, d = 0.27 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.35)), 1.1); return [y + kopf[0] + (sitz[0] - kopf[0]) * t - d + 0.018, z + kopf[1] + (sitz[1] - kopf[1]) * t - d * 0.12]; };
  for (let i = 0; i < n; i++) for (const [q, w, f] of [[-0.17, 0.16, stoff], [0, 0.18, 0xe9e2d2], [0.17, 0.16, stoff]]) { const [ya, za] = p(i), [yb, zb] = p(i + 1), a = 0.004 * Math.sign(zb - za); b.stab([x + q, ya, za - a], [x + q, yb, zb + a], 0.008, f, { ...deko, stoff: 'gewebe', breite: w, verlauf: false }); }
  b.kollision(x, y + NICHT_DRAUF / 2, z, 0.66, NICHT_DRAUF, 1.05, undefined, true);
}
