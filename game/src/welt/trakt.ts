// Turnsaaltrakt nach der Blaupause: in der Mitte ein Gang mit Garderoben, Duschen, Schulärztin und Lager,
// links der 1., rechts der 2. Turnsaal, je ein Durchgang dorthin. Hinten geht es in den Schulgarten.

import { pseudoZufall, schild, type Bauer } from './bauer';
import { TASCHEN, loescher } from './bewohnt';
import { BODEN } from './masse';
import { bank, deko, F, nummernschild, rasterleuchte, rucksack, tuerZu, uhr, wand, type Haenge, type Oeffnung } from './moebel';
import { plakat } from './plakate';

const Y = BODEN, H = 3.4, Q = Math.PI / 2, S = Math.PI;
/** Durchgang vom Gang zum Turnsaal (z), Tür der Garderobe */
export const DURCH = { z: 71.7, br: 2 }, GARD_Z = 75.4;

export function trakt(b: Bauer, haenge: Haenge) {
  const X = 2.7, z0 = 57, z1 = 82.8, a = DURCH.z - 1.1, e = DURCH.z + 1.1, W = 10.05;
  b.box(0, 0, (z0 + z1) / 2, 2 * X + 0.2, Y, z1 - z0, F.OCKER, { stoff: 'lino' }); b.box(0, Y + H, (z0 + z1) / 2, 2 * X + 0.2, 0.12, z1 - z0, F.DECKE, { stoff: 'raster' });
  wand(b, 'x', z0 - 0.1, -X - 0.1, X + 0.1, Y, H, 0.2, F.WEISS, [[0, 2.7, 2.7]], F.SOCKEL);
  for (let z = 59; z < z1; z += 3.4) rasterleuchte(b, 0, Y + H, z, 2.4, 'z');
  for (const s of [-1, 1] as const) {
    const m = (p: number, q: number) => (s * (p + q)) / 2, wx = s * (X + 0.1), l: Oeffnung[] = [[DURCH.z, DURCH.br, 2.5], [GARD_Z, 1.2, 2.3]];
    wand(b, 'z', wx, z0, z1, Y, H, 0.2, F.WEISS, l, F.SOCKEL);
    // Durchgang zum Turnsaal
    b.box(m(X + 0.1, W), 0, DURCH.z, W - X - 0.1, Y, e - a, F.OCKER, { stoff: 'lino' }); b.box(m(X + 0.1, W), Y + H, DURCH.z, W - X - 0.1, 0.12, e - a, F.DECKE, { stoff: 'raster' });
    for (const z of [a - 0.1, e + 0.1]) wand(b, 'x', z, Math.min(s * (X + 0.2), s * W), Math.max(s * (X + 0.2), s * W), Y, H, 0.2, F.WEISS, [], F.SOCKEL);
    rasterleuchte(b, s * 6.3, Y + H, DURCH.z, 2.4, 'x');
    // Garderobe: Bänke mit Haken darüber
    const g0 = e + 0.2, gm = (g0 + z1) / 2, FA = s > 0 ? 0xb9cfc9 : 0xede3bd;
    b.box(m(X + 0.1, W), 0, gm, W - X - 0.1, Y, z1 - g0, 0x8d9499, { stoff: 'lino' }); b.box(m(X + 0.1, W), Y + H, gm, W - X - 0.1, 0.12, z1 - g0, F.DECKE, { stoff: 'raster' });
    wand(b, 'z', s * W + s * 0.03, g0, z1, Y, H, 0.1, FA); wand(b, 'x', z1 + 0.05, Math.min(s * (X + 0.2), s * W), Math.max(s * (X + 0.2), s * W), Y, H, 0.1, FA);
    for (const [x, z, d] of [[s * (W - 0.03), 75.4, -s * Q], [s * (W - 0.03), 78.0, -s * Q], [s * (W - 0.03), 80.7, -s * Q], [s * 7.6, z1, S], [s * 5.0, z1, S], [s * (X + 0.21), 78.6, s * Q], [s * (X + 0.21), 81.2, s * Q]]) b.satz('garderobe', x, Y, z, d, () => umkleide(b));
    for (const z of [74.4, 76.8, 79.2, 81.6]) for (const x of [4.6, 8.2]) rasterleuchte(b, s * x, Y + H, z, 1.8, 'x');
    const nr = s > 0 ? '2' : '1', aus = -s * Q, x = s * (X - 0.012);
    haenge(schild([`${nr}. Turnsaal`], 1.7, 0.36, '#c98a10'), x, Y + 2.85, DURCH.z, aus); haenge(nummernschild(`GARDEROBE|TURNSAAL ${nr}`), x, Y + 1.62, GARD_Z - 0.95, aus);
    tuerZu(b, haenge, s * X, Y, 66.5, aus, 0x9da2a5, 'DUSCHE'); tuerZu(b, haenge, s * X, Y, 59.6, aus, s > 0 ? F.GELB : 0x9da2a5, s > 0 ? 'SCHUL-|ÄRZTIN' : 'LAGER');
    haenge(plakat(s > 0 ? 'puls' : 'korb'), x, Y + 1.85, 63, aus); bank(b, s * (X - 0.3), Y, 62.9, 0.4, 1.9);
  }
  for (const s of [-1, 1]) b.box(s * 10.2, 0, DURCH.z, 0.42, BODEN - 0.004, DURCH.br, 0x6d7277, { stoff: 'metall' }); // Schwelle zum Turnsaal
  for (const s of [-1, 1]) loescher(b, haenge, s * X, Y, 69.2, -s * Q); uhr(b, 0, Y + 3.05, z0 + 0.05, 0, 0.2);
  // Glaswand mit offener Tür in den Schulgarten
  for (const s of [-1, 1]) { b.box(s * 1.86, Y, z1 + 0.05, 1.72, H, 0.05, 0xcfe8ee, { art: 'glas' }); for (const x of [1.0, 2.7]) b.box(s * x, Y, z1 + 0.05, 0.12, H, 0.16, 0xdfe4e5, deko); b.box(s * 1.86, Y + 1.1, z1 + 0.05, 1.7, 0.07, 0.14, 0xdfe4e5, deko); }
  b.box(0, Y + 2.7, z1 + 0.05, 1.9, H - 2.7, 0.05, 0xcfe8ee, { art: 'glas' }); b.box(0, Y + 2.62, z1 + 0.05, 2, 0.1, 0.16, 0xdfe4e5, deko);
  haenge(schild(['Schulgarten ↑', 'Exit'], 1.3, 0.5, '#3f8f6a'), 0, Y + 3.05, z1 - 0.02, S);
  b.in('aussen', 'matt', () => { b.box(0, 0, 83.6, 4, BODEN, 1.2, 0xc9c3b8); b.box(0, 0, 84.4, 4, BODEN / 2, 0.5, 0xc9c3b8); });
}

/** 2,4 m Bank mit Hakenleiste, Schuhrost und ein paar liegengebliebenen Sachen */
function umkleide(b: Bauer) {
  const r = pseudoZufall(4); b.box(0, 0.42, 0.24, 2.4, 0.045, 0.36, F.ERLE, { ...deko, stoff: 'holz', rund: 0.01 }); b.kollision(0, 0.24, 0.24, 2.4, 0.48, 0.36, undefined, true);
  for (const x of [-1, 0, 1]) { b.box(x, 0, 0.24, 0.05, 0.42, 0.3, F.STAHL, deko); } b.box(0, 0.16, 0.24, 2.3, 0.02, 0.28, 0x9aa1a5, { ...deko, stoff: 'metall' });
  b.box(0, 1.62, 0.03, 2.4, 0.12, 0.03, F.ERLE, { ...deko, stoff: 'holz' });
  for (let i = 0; i < 10; i++) { const x = -1.1 + i * 0.245; b.stab([x, 1.67, 0.04], [x, 1.66, 0.12], 0.014, F.ALU, deko); if (r() < 0.45) { b.box(x, 1.12, 0.11, 0.24, 0.55, 0.09, [0x2f5f96, 0xa8372f, 0x3d4247, 0x4a7a58, 0xd9a432][Math.floor(r() * 5)], { ...deko, stoff: 'gewebe', rund: 0.035 }); } if (r() < 0.3) for (const k of [-0.055, 0.055]) b.box(x + k, 0.18, 0.24, 0.085, 0.08, 0.25, [0xf1efe8, 0x2a2d31][Math.floor(r() * 2)], { ...deko, rund: 0.03 }); }
  rucksack(b, 0.75, 0.465, 0.2, 0.2, TASCHEN[2]);
}
