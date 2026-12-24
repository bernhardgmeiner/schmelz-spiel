// Dachgarten: das begrünte Dach über dem Atrium, mitten im 2. Stock.
// Rundherum die Hofwände mit Fenstern (gleiche Lage wie die Gangseite in innen.ts).

import * as THREE from 'three';
import { Bauer, pseudoZufall, type BauOpt } from './bauer';
import { HOFFENSTER, HOFTUER } from './innen';
import { LOCH, OG2, RH } from './masse';
import type { Himmel } from './himmel';
import { jahreszeit } from '../kern/stand';

const deko: BauOpt = { kollision: false };
/** Oberlicht des Atriums von oben */
const OX = 3.75, OZ0 = 17.85, OZ1 = 31.15, OH = 1.15;

export function baueDachhof(b: Bauer, himmel: Himmel) {
  const y = OG2, winter = jahreszeit() === 'winter', { x: X, z0, z1 } = LOCH, WEISS = 0xe9e7e0, RAHMEN = 0x9aa3a6;
  b.kollision(0, y - 0.2, (z0 + z1) / 2, 2 * X, 0.4, z1 - z0);
  // Dachfläche rund um das Oberlicht (in der Mitte bleibt sie offen, sonst käme kein Licht ins Atrium)
  const flaeche = (ax: number, bx: number, az: number, bz: number) => b.box((ax + bx) / 2, y - 0.12, (az + bz) / 2, bx - ax, 0.1, bz - az, winter ? 0xe8edf0 : 0x9d978b, { ...deko, stoff: 'erde', verlauf: false });
  flaeche(-X, X, z0, OZ0); flaeche(-X, X, OZ1, z1); flaeche(-X, -OX, OZ0, OZ1); flaeche(OX, X, OZ0, OZ1);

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
      } else q(m, br + 0.4, 0.0, 0.03, 0.5, 0xa9afb2, { ...deko, stoff: 'metall' }, 0.2);
      pos = m + br / 2;
    }
    stueck(pos, e, 0, H);
    q((a + e) / 2, e - a, H, 0.06, 0.3, 0xb4babd, { ...deko, stoff: 'metall' });
    for (const p of [a + 0.35, e - 0.35]) b.stab([L ? p : fest + innen * 0.1, y, L ? fest + innen * 0.1 : p], [L ? p : fest + innen * 0.1, y + H, L ? fest + innen * 0.1 : p], 0.09, 0xa9b0b3, { ...deko, stoff: 'metall' });
  };
  for (const s of [-1, 1]) hw('z', s * (X + 0.06), -s, z0, z1, HOFFENSTER.lang, []);
  hw('x', z0 - 0.06, 1, -X, X, HOFFENSTER.quer, []); hw('x', z1 + 0.06, -1, -X, X, HOFFENSTER.quer, [-HOFTUER.x, HOFTUER.x]);
  // ---------- Oberlicht ----------
  const om = (OZ0 + OZ1) / 2, ol = OZ1 - OZ0;
  for (const s of [-1, 1]) b.box(s * OX, y, om, 0.14, OH, ol, 0xdfe2e0, { stoff: 'metall' });
  for (const z of [OZ0, OZ1]) b.box(0, y, z, 2 * OX + 0.14, OH, 0.14, 0xdfe2e0, { stoff: 'metall' });
  b.kollision(0, y + OH / 2 + 0.3, om, 2 * OX, OH + 0.6, ol);
  const scheibe = new THREE.MeshLambertMaterial({ color: winter ? 0xe4edf2 : 0x8fb4c6, emissive: 0xffe2a8, emissiveIntensity: 0 });
  himmel.leuchtend.push({ mat: scheibe, staerke: 0.75 });
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(2 * OX, ol).rotateX(-Math.PI / 2), scheibe); glas.position.set(0, y + OH + 0.01, om); glas.receiveShadow = true; glas.name = 'oberlicht'; glas.updateMatrixWorld();
  for (let i = 0; i <= 8; i++) b.box(0, y + OH, OZ0 + 0.1 + (i * (ol - 0.2)) / 8, 2 * OX + 0.2, 0.07, 0.09, 0xeef0ef, deko); for (const x of [-OX, -1.87, 0, 1.87, OX]) b.box(x, y + OH, om, 0.08, 0.06, ol + 0.1, 0xeef0ef, deko);

  // ---------- Holzdeck im Norden, Kieswege zu den Türen ----------
  b.box(0, y - 0.02, 15.05, 11.6, 0.035, 4.5, winter ? 0xc9b9a4 : 0xb58a5a, { ...deko, stoff: 'holz', verlauf: false });
  for (let z = 12.95; z < 17.3; z += 0.18) b.box(0, y + 0.012, z, 11.6, 0.005, 0.014, 0x5e452c, deko);
  for (const s of [-1, 1]) for (let z = 17.75; z < 31.3; z += 0.72) b.box(s * HOFTUER.x, y - 0.02, z, 1.5, 0.05, 0.66, 0xc9c5ba, { ...deko, stoff: 'beton', drehung: ((z * 7) % 1 - 0.5) * 0.02, rund: 0.012 });
  // Sedumbeete mit Kiesrand
  const r = pseudoZufall(21), S = [0x8a4a3a, 0xa8563c, 0x6f8a3e, 0x93a24a, 0x5f7a38, 0xb4724a, 0x7f9446];
  const beet = (ax: number, bx: number, az: number, bz: number, n: number) => {
    b.box((ax + bx) / 2, y - 0.02, (az + bz) / 2, bx - ax, 0.07, bz - az, winter ? 0xeef2f5 : 0x7f7a44, { ...deko, stoff: 'gras', verlauf: false });
    if (winter) return;
    for (let i = 0; i < n; i++) { const x = ax + 0.15 + r() * (bx - ax - 0.3), z = az + 0.15 + r() * (bz - az - 0.3), g = 0.12 + r() * 0.3; b.kugel(x, y + 0.045, z, g, S[Math.floor(r() * 7)], { ...deko, sy: 0.22 + r() * 0.12, sz: 0.7 + r() * 0.6, fein: 0, stoff: 'gras', schatten: false }); }
  };
  for (const s of [-1, 1]) { const m = (a: number, e: number, za2: number, zb: number, n: number) => beet(Math.min(s * a, s * e), Math.max(s * a, s * e), za2, zb, n); m(4.1, 5.45, 17.7, 31.1, 70); m(7.15, 8.6, 13.1, 31.1, 105); }
  // Gräserkästen mit Tonfiguren
  for (const [x, z, w, t] of [[-3.4, 17.0, 3.6, 0.7], [3.6, 17.0, 3.2, 0.7], [-7.0, 13.2, 0.0, 0]] as number[][]) {
    if (!w) continue;
    b.box(x, y, z, w, 0.42, t, 0x8a5a3c, { moebel: true, stoff: 'holz' }); b.box(x, y + 0.4, z, w - 0.1, 0.03, t - 0.1, 0x4f3a28, { ...deko, stoff: 'erde' });
    for (let i = 0; i < 90; i++) { const px = x + (r() - 0.5) * (w - 0.2), pz = z + (r() - 0.5) * (t - 0.2), h = 0.35 + r() * 0.55; b.stab([px, y + 0.42, pz], [px + (r() - 0.5) * 0.25, y + 0.42 + h, pz + (r() - 0.5) * 0.25], 0.012, winter ? 0xcbb98a : [0xc9b45a, 0xa9b050, 0xdcc88a, 0x86a04c][i % 4], { ...deko, seiten: 3, schatten: false }); }
    for (let i = 0; i < 3; i++) { const px = x - w / 3 + (i * w) / 3, c = [0xc4552f, 0x2f6fa8, 0xe0a92e][i]; b.stab([px, y + 0.4, z], [px, y + 1.4, z], 0.022, 0x6b4a30, deko); b.kugel(px, y + 1.42, z, 0.13, c, { ...deko, sy: 1.25, fein: 2 }); b.kugel(px, y + 1.64, z, 0.08, 0xd9a878, { ...deko, fein: 2 }); b.zylinder(px, y + 1.68, z, 0.012, 0.09, 0.14, c, deko); }
  }
  // Sockel der Zeitkapsel
  b.zylinder(0, y + 0.015, 14.4, 1.15, 1.2, 0.1, 0xd9d4c8, { seiten: 40, stoff: 'beton' }); b.zylinder(0, y + 0.11, 14.4, 0.42, 0.52, 0.66, 0xe6e2d8, { seiten: 32, kollision: true, moebel: false, stoff: 'beton' });
  // Bank, Liegestühle, Lichterkette
  b.box(-3.6, y + 0.4, 13.0, 2.2, 0.05, 0.42, 0xa87848, { moebel: true, stoff: 'holz', rund: 0.015 }); for (const s of [-0.9, 0.9]) b.box(-3.6 + s, y, 13.0, 0.06, 0.4, 0.38, 0x3b4147, deko);
  for (const [x, c] of [[-5.1, 0xe0633c], [-4.2, 0x2f8f9a]] as number[][]) { b.stab([x - 0.28, y, 16.2], [x - 0.28, y + 0.75, 15.2], 0.035, 0xc49a62, deko); b.stab([x + 0.28, y, 16.2], [x + 0.28, y + 0.75, 15.2], 0.035, 0xc49a62, deko); b.box(x, y + 0.36, 15.68, 0.52, 0.02, 1.15, c, { ...deko, kippX: 0.62, stoff: 'gewebe' }); b.kollision(x, y + 0.3, 15.7, 0.6, 0.6, 1, undefined, true); }
  for (const [ax, bx] of [[-5.7, 0], [0, 5.7]]) for (let i = 0; i <= 12; i++) { const t = i / 12, px = ax + (bx - ax) * t, py = y + 2.95 - Math.sin(t * Math.PI) * 0.42; b.kugel(px, py, 12.95, 0.045, [0xfff0b0, 0xffd9a0][i % 2], { ...deko, art: 'leucht' }); if (i) { const u = (i - 1) / 12; b.stab([ax + (bx - ax) * u, y + 3.0 - Math.sin(u * Math.PI) * 0.42, 12.95], [px, py + 0.05, 12.95], 0.012, 0x2a2d31, { ...deko, schatten: false }); } }
  for (const x of [-5.7, 0, 5.7]) b.stab([x, y, 12.95], [x, y + 3.05, 12.95], 0.05, 0x3b4147, deko);
  return glas;
}
