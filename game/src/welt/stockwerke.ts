// Räume und Verteiler nach dem Raumplan (raumplan.ts): Hülle, Türen und Schilder. Die Möbel stehen in einrichtung.ts.

import * as THREE from 'three';
import type { Bauer } from './bauer';
import { pseudoZufall, schild } from './bauer';
import { boden, decke, fensterwand, Flucht, mauer, quadrat, type Loch } from './flucht';
import { BODEN, OG2, RH, type P2 } from './masse';
import { bank, deko, F, nummernschild, pflanze, rasterleuchte, raum, sofa, tisch, stuhl, tuerblatt, tuerZu, type Haenge, type Oeffnung } from './moebel';
import { anEcke, ECKEN, ECKUMRISS, HOEHE, RAUMPLAN, type Ecke, type Raum, type Tuer } from './raumplan';
import { richteEin } from './einrichtung';
import { kopierer } from './geraete';
import { plakat, type Plakat } from './plakate';
import { merke } from './stellen';
import { loescher, papierkorb } from './bewohnt';

const Q = Math.PI / 2, S = Math.PI, WAND = 0xeceae4;
/** Lichte Tür: Öffnung in der Mauer */
const TB = 1.3, TH = 2.3;

/** Türöffnungen dieser Zone in einer Wand mit fester Koordinate, für wand() */
export function tuerLoecher(flur: string, laengs: 'x' | 'z', fest: number): Oeffnung[] {
  return RAUMPLAN.flatMap((r): Oeffnung[] => { const t = r.tuer; if (!t || t.flur !== flur || t.duenn || r.offen) return []; const [p, f] = laengs === 'x' ? [t.x, t.z] : [t.z, t.x]; return Math.abs(f - fest) < 0.2 ? [[p, TB, TH]] : []; });
}

export function* baueStockwerke(b: Bauer, haenge: Haenge): Generator<void> {
  const in_ = (n: string, f: () => void) => b.in(`innen-${n}`, 'innen', f);
  for (const e of ECKEN) in_(e.id, () => verteiler(b, haenge, e)); yield;
  for (const r of RAUMPLAN) {
    yield; const eck = !r.stock && (r.form === 'arm' || r.form === 'quer'); // die baut erdgeschoss.ts
    if (!eck && (r.art !== 'eigen' || r.form === 'streifen')) in_(r.id, () => huelle(b, r));
    if (r.art !== 'eigen' && !eck) in_(r.id, () => richteEin(b, haenge, r));
    if (r.tuer && !r.offen) in_(r.tuer.flur, () => tuer(b, haenge, r, r.tuer!));
  }
}

/** Flügeltür samt Rahmen und Schild. Das Blatt ist ein eigenes Netz, index.ts dreht es auf. */
function tuer(b: Bauer, haenge: Haenge, r: Raum, t: Tuer) {
  const y = HOEHE[r.stock], c = Math.cos(t.n), s = Math.sin(t.n), p = (dx: number, dz: number): P2 => [t.x + dx * c + dz * s, t.z - dx * s + dz * c], d = t.duenn ? 0.16 : 0.3;
  if (t.duenn) { // Rahmen wie in wand()
    for (const [dx, br, dy, h] of [[-TB / 2 + 0.03, 0.06, 0, TH], [TB / 2 - 0.03, 0.06, 0, TH], [0, TB, TH - 0.06, 0.06]]) { const [x, z] = p(dx, 0); b.box(x, y + dy, z, br, h, d + 0.12, 0x565c61, { ...deko, drehung: t.n, stoff: 'glatt' }); }
    for (const [dx, br, dy, h] of [[-TB / 2 - 0.015, 0.11, 0, TH + 0.055], [TB / 2 + 0.015, 0.11, 0, TH + 0.055], [0, TB + 0.14, TH - 0.055, 0.11]]) { const [x, z] = p(dx, 0); b.box(x, y + dy, z, br, h, d + 0.16, 0x565c61, { ...deko, drehung: t.n, stoff: 'glatt', rund: 0.006 }); }
  }
  const [hx, hz] = p(-TB / 2 + 0.07, 0.05); b.satz('blatt', hx, y, hz, t.n, () => tuerblatt(b, 0, 0.005, 0, 0, TB - 0.14, F.GELB, TH - 0.08), r.id);
  b.box(...((q: P2): [number, number, number] => [q[0], y - 0.012, q[1]])(p(0, 0)), TB - 0.12, 0.018, d + 0.1, 0x6d7277, { ...deko, drehung: t.n, stoff: 'metall' });
  // Boden in der Laibung, damit zwischen Gang und Raum keine Fuge bleibt
  { const [x, z] = p(0, 0); b.box(x, y - 0.3, z, TB + 0.1, 0.285, d + 0.14, 0x6d7277, { drehung: t.n, stoff: 'metall' }); }
  if (r.schild) { const [x, z] = p(-1.0, -d / 2 - 0.02 - (t.duenn ? 0.045 : 0)); haenge(nummernschild(r.schild), x, y + 1.62, z, t.n + S); }
}

/** Fensterfelder der langen Fassaden, wie in gebaeude.ts */
const FELDER_N = [-11.85, -8.9, -5.95, -3, 0, 3, 5.95, 8.9, 11.85], FELDER_S = [-11.85, -8.417, -4.983, -1.55, 0, 1.55, 4.983, 8.417, 11.85];

function huelle(b: Bauer, r: Raum) {
  const y = HOEHE[r.stock], [x0, z0, x1, z1] = r.box, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, m: P2 = [mx, mz], s = Math.sign(mx), saal = r.id === 'musik', fa = saal ? 0xf1efe7 : FARBEN[pseudoZufall(r.id.length * 97 + r.id.charCodeAt(r.id.length - 1) * 31 + r.stock * 7)() * FARBEN.length | 0], sued = mz > 22;
  if (r.form === 'seite') { raum(b, x0, x1, z0, z1, { boden: r.stock === 1 ? 0x9a948a : 0x8d9499, farben: [0xf4f2ea, fa, fa, 0xf4f2ea], seite: s > 0 ? 1 : -1, y, tueren: r.tuer ? [r.tuer.z] : [], tuerBr: TB, vorhang: r.stock ? undefined : 0x5f7f68, h: r.stock === 2 ? 3.5 : RH }); return; }
  b.box(mx, y - (y > 1 ? 0.27 : 0.3), mz, x1 - x0, y > 1 ? 0.27 : 0.3, z1 - z0, saal ? 0xaeb0a0 : r.stock === 1 ? 0x9a948a : 0x8d9499, { stoff: 'lino' });
  b.box(mx, y + RH, mz, x1 - x0, 0.12, z1 - z0, F.DECKE, { stoff: 'raster' });
  const w = (a: P2, e: P2, n: number, o: { u?: number; heiz?: boolean; farbe?: number } = {}) => fensterwand(b, a, e, m, n, { farbe: 0xf1efe7, y, ...o });
  if (r.form === 'arm') {
    const [a, e] = sued ? [46.6, 56.8] : [-2.72, -12.2];
    w([s * 14.6, a], [s * 14.6, e], sued ? 5 : 4, { u: 1.85, farbe: fa }); w([s * 14.6, e], [s * 21.8, e], 0); w([s * 21.8, e], [s * 21.8, a], 3, { heiz: true });
    for (const z of [-0.25, 0.25]) for (const x of [-1.6, 1.6]) rasterleuchte(b, mx + x, y + RH, mz + z * (z1 - z0), 2.4, 'z');
  } else if (r.form === 'quer') {
    const [a, e] = sued ? [36.6, 43.9] : [0, 7.3];
    w([s * 24.5, a], [s * 34, a], 3, { heiz: !sued }); w([s * 34, e], [s * 24.5, e], 3, { heiz: sued }); w([s * 34, a], [s * 34, e], 0, { farbe: fa });
    for (const x of [-0.25, 0.25]) for (const z of [-1.6, 1.6]) rasterleuchte(b, mx + x * (x1 - x0), y + RH, mz + z, 2.4, 'x');
  } else {
    const F0 = r.stock ? sued ? FELDER_S : FELDER_N : sued ? FELDER_S.filter((x) => x) : FELDER_N, zf = sued ? 43.9 : 0; let pos = x0;
    for (let i = 0; i + 1 < F0.length; i++) {
      const [a, e] = [F0[i], F0[i + 1]]; if (a < x0 - 0.25 || e > x1 + 0.25 || (!r.stock && sued && a < 0 && e > 0)) continue;
      if (a > pos + 0.02) w([pos, zf], [a, zf], 0); w([Math.max(a, x0 - 0.06), zf], [Math.min(e, x1 + 0.06), zf], 1, { heiz: true }); pos = e;
    }
    if (x1 > pos + 0.02) w([pos, zf], [x1, zf], 0);
    const l = (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 3.4)); if (!saal) for (let x = x0 + l / 2; x < x1; x += l) for (const z of z1 - z0 > 5 ? [-1.7, 1.7] : [0]) rasterleuchte(b, x, y + RH, mz + z, 2.4, 'x');
    // Farbschicht an den Enden: Die Wand selbst gehört dem Verteiler, und der ist von hier aus nicht sichtbar
    if (r.stock) for (const x of [x0 - 0.018, x1 + 0.018]) b.box(x, y, mz, 0.03, RH, z1 - z0 + 0.1, fa, { ...deko, stoff: 'putz' });
    // Gegen den Verteiler steht dessen Wand.
    // Trennwand zweier Räume: in der Zone des Gangs, damit sie von beiden Seiten dasteht
    const tw = { be1: 3, chemie: -2.3, werk: 0, r50: 6.3 }[r.id]; if (tw !== undefined) b.in(`innen-${r.tuer!.flur}`, 'innen', () => trenn(b, tw, y, r.id === 'chemie' || r.id === 'r50'));
    if (!r.stock && sued) vorne(b, r);
    if (r.id === 'r18') { b.box(x0 - 0.05, y, 3.2, 0.12, RH, 6.4, fa, { stoff: 'putz' }); b.box(x1 + 0.01, y, 3.3, 0.03, RH, 6.1, fa, { ...deko, stoff: 'putz' }); }
  }
}
const FARBEN = [0xcbdccb, 0xede3bd, 0xb9cfc9, 0xdcc3a4, 0xc3cfdc, 0xe3cdb8, 0xd6d9c0];
function trenn(b: Bauer, x: number, y: number, sued: boolean) { const [a, e] = sued ? [37.32, 43.86] : [0.06, 8.68]; b.box(x, y, (a + e) / 2, 0.16, RH, e - a, 0xf1efe7, { stoff: 'putz' }); b.box(x, y, (a + e) / 2, 0.19, 0.105, e - a, 0x6a6f73, deko); }
/** R 10 und R 11: zwei Räume, die in den Südgang hineingebaut sind */
function vorne(b: Bauer, r: Raum) {
  const [x0, z0, x1, z1] = r.box, m: P2 = [(x0 + x1) / 2, 38], o = { dicke: 0.14, farbe: F.WEISS, sockel: F.SOCKEL };
  b.in('innen-gang', 'innen', () => {
    const v = new Flucht(b, [x0 - 0.07, z0 - 0.14], [x1 + 0.07, z0 - 0.14], m); mauer(v, { ...o, loecher: [[r.tuer!.x - x0 + 0.07, TB, TH]] });
    mauer(new Flucht(b, [x0 - 0.07, z0], [x0 - 0.07, z1], [x0 - 3, 42]), { ...o, dicke: 0.13 }); mauer(new Flucht(b, [x1 + 0.07, z0], [x1 + 0.07, z1], [x1 + 3, 42]), { ...o, dicke: 0.13 });
  });
}

// ---------- Verteiler im 1. und 2. Stock ----------
function verteiler(b: Bauer, haenge: Haenge, e: Ecke) {
  const y = HOEHE[e.stock], q = (x: number, z: number): P2 => anEcke(e, x, z), mitte = q(18.1, 3.4), p = ECKUMRISS.get(e.id)!, g = e.sued ? 43.9 - e.grenze : e.grenze, wd = e.sued ? 6.6 : 8.7;
  boden(b, p, F.OCKER, 'lino', y); decke(b, p, F.DECKE, y + RH, 'raster');
  const w = (a: P2, c: P2, o: { loecher?: Loch[]; dicke?: number; t?: number } = {}) => { const f = new Flucht(b, q(...a), q(...c), mitte); mauer(f, { farbe: F.WEISS, sockel: F.SOCKEL, y, ...o }); return f; };
  const loch = (raumId: (r: Raum) => boolean, von: P2, laengsX: boolean): Loch[] => RAUMPLAN.filter((r) => r.tuer?.flur === e.id && raumId(r)).map((r): Loch => { const [ax, az] = q(...von); return [Math.abs(laengsX ? r.tuer!.x - ax : r.tuer!.z - az), r.offen ? 1.9 : TB, r.offen ? 2.5 : TH]; });
  w([14.6, -2.64], [21.8, -2.64], { dicke: 0.16, loecher: loch((r) => r.form === 'arm', [14.6, -2.64], true) });
  w([24.34, -0.05], [24.34, 7.25], { dicke: 0.16, loecher: loch((r) => r.form === 'quer', [24.34, -0.05], false) });
  w([e.kante + 0.04, 0.05], [e.kante + 0.04, wd], { dicke: 0.16 });
  const xe = g > 7.25 ? 31.75 - g : 24.4, sek = e.id === 'e1no'; w([13.985, g - 0.02], [xe, g - 0.02], { dicke: 0.06, loecher: sek ? [[3.165, 1.9, 2.5]] : [] });
  if (sek) b.box(17.15, y - 0.3, 9.88, 1.9, 0.294, 0.34, F.OCKER, { stoff: 'lino' });
  if (sek) for (const x of [16.2, 18.1]) b.box(x, y, 9.86, 0.06, 2.5, 0.34, 0x565c61, { ...deko, stoff: 'glatt' });
  // Fenster in den Schrägen, dahinter dieselben wie außen
  const f = (a: P2, c: P2, n: number, u?: number) => fensterwand(b, q(...a), q(...c), mitte, n, { y, u, farbe: F.WEISS, sockel: u ? F.SOCKEL : undefined });
  f([11.85, 0], [14.6, -2.72], 1); if (sek) f([21.8, -2.72], [24.5, 0], 0); else f([21.8, -2.72], [24.5, 0], 1); if (g > 9) f([24.5, 7.3], [21.8, 10], 2, 1.85); else if (g > 7.25) f([24.5, 7.3], [xe + 0.45, g + 0.45], 0);
  for (const [x, z] of [[14.2, 1], [14.2, 5], [18.1, -0.6], [18.1, 3.2], [18.1, 6.4], [22, 1], [22, 5]]) { const [a, c] = q(x, z); quadrat(b, a, c, 0, y + RH); }
  if (e.kante < 12) { const [a, c] = q((e.kante + 12) / 2, 4.4); quadrat(b, a, c, 0, y + RH); }
  // Sitzgruppen und Bilder an der Wand zu den Seitenräumen
  const zw = g - 0.05, d = e.sued ? 0 : S, bild = (n: Plakat, x: number) => { const [a, c] = q(x, zw - 0.0); haenge(plakat(n), a, y + 1.85, c, d); }, nr = ECKEN.indexOf(e);
  const PL: Plakat[] = ['wasser', 'herz', 'planeten', 'wurf', 'magnet', 'jahresringe', 'licht', 'spiegel', 'wien', 'gruss', 'puls', 'buch', 'quelle', 'argument', 'debate', 'haiku'];
  if (!sek) { bild(PL[nr * 2], 15.2); bild(PL[nr * 2 + 1], 16.4); }
  { const [a, c] = q(19.4, zw - 0.52); sofa(b, a, y, c, e.sued ? S : 0, 2, [0x3b6f9f, 0x7d858c, 0x7a8f5a, 0x8a4a3a][nr % 4]); }
  const tz = nr % 2 ? 1.2 : 5; for (const x of [21.4]) { const [a, c] = q(x, tz); tisch(b, a, y, c, 0.8, 0.8, 0xf3efe4, F.STAHL); for (const k of [-1, 1]) stuhl(b, a + k * 0.62, y, c, k * Q, F.ERLE, F.ALU); }
  if (!sek) { const [a, c] = q(13.6, 0.9); pflanze(b, a, y, c, 1.2); }
  { const [a, c] = q(24.3, 0.9); loescher(b, haenge, a, y, c, -e.s * Q); const [h, i] = q(24.1, 6.6); papierkorb(b, h, y, i, 0x4a5158, nr + 20); }
  if (sek) lehrerzone(b, haenge, y); else { const [a, c] = q(18.2 - 2.4, -2.36); bank(b, a, y, c, 1.8, 0.42); for (const k of [-0.7, 0.7]) b.box(a + k, y, c, 0.05, 0.42, 0.36, F.STAHL, deko); }
}

/** 1. Stock Nordosten: Arbeitszimmer in der Schräge, zwei Kopierer vor dem Sekretariat, Tür zur Außenstiege */
function lehrerzone(b: Bauer, haenge: Haenge, y: number) {
  const A: P2 = [14.55, -2.6], B: P2 = [16.6, 1.9], C: P2 = [12.9, 5.4], D: P2 = [12.12, 5.4], hin: P2 = [13.6, 1.6], o = { y, dicke: 0.14, farbe: WAND, t: 0 };
  // Die Wände schauen in das Zimmer; die Tür sitzt in der Schräge gegenüber dem Fenster
  const l = Math.hypot(B[0] - C[0], B[1] - C[1]);
  mauer(new Flucht(b, A, B, hin), o); mauer(new Flucht(b, B, C, hin), { ...o, loecher: [[l / 2, 1.1, 2.25]] }); mauer(new Flucht(b, C, D, hin), o);
  const f = new Flucht(b, B, C, hin), [tx, tz] = f.p(l / 2 - 0.5, 0.02); tuerblatt(b, tx, y, tz, f.dreh + (f.nz > 0 ? -1.9 : 1.9), 1.0, 0x9da2a5);
  { const [x, z] = f.p(l / 2 + 0.95, -0.16); haenge(nummernschild('ARBEITS-|ZIMMER'), x, y + 1.62, z, f.blick + S); }
  tisch(b, 13.0, y, 2.9, 0.75, 2.2, F.BUCHE, F.STAHL); for (const k of [-0.55, 0.55]) stuhl(b, 13.62, y, 2.9 + k, Q, F.SCHWARZ, F.ALU);
  const g = new Flucht(b, A, B, hin); { const [x, z] = g.p(2.6, 0.45); b.box(x, y + 0.72, z, 2.2, 0.03, 0.7, F.BUCHE, { ...deko, stoff: 'holz', drehung: g.dreh }); b.kollision(x, y + 0.37, z, 2.2, 0.74, 0.7, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), g.dreh), true); for (const k of [-1, 1]) { const [a, c] = g.p(2.6 + k, 0.45); b.box(a, y, c, 0.05, 0.72, 0.6, F.STAHL, { ...deko, drehung: g.dreh }); } const [a, c] = g.p(2.6, 1.15); stuhl(b, a, y, c, g.blick, F.SCHWARZ, F.ALU); }
  quadrat(b, 13.6, 2.4, 0, y + RH);
  // Kopierer an der Wand zum Sekretariat
  for (const x of [19.3 + 2.0, 19.3 + 0.9 + 2.0]) void x;
  for (const x of [14.6, 15.5]) { kopierer(b, x, y, 9.36, S); b.kollision(x, y + 0.55, 9.36, 0.75, 1.1, 0.7, undefined, true); merke('kopierer', x, y, 9.3, 1.1); }
  haenge(schild(['Sekretariat · Direktion'], 1.9, 0.32, '#e0633c'), 17.15, y + 2.8, 9.7, S);
  // Notausgang zur Außenstiege
  const n = new Flucht(b, [21.8, -2.72], [24.5, 0], [18.1, 3.4]), [x, z] = n.p(n.l / 2, 0.42); tuerZu(b, haenge, x, y, z, n.blick, 0x9da2a5, 'AUSSEN-|STIEGE');
  const [sx, sz] = n.p(n.l / 2, 0.47); haenge(schild(['Notausgang'], 1.1, 0.26, '#12924f'), sx, y + 2.55, sz, n.blick);
}
void OG2; void BODEN;
