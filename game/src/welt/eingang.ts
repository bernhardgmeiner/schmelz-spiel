// Haupteingang: Portal, Vordach, Hecken und Pflanztröge.

import { Bauer, schild, type BauOpt } from './bauer';
import { blumen, hecke } from './schmuck';
import { TUER_BREITE, TUER_HOEHE } from './gebaeude';
import { BODEN } from './masse';
import { jahreszeit } from '../kern/stand';
import type { Haenge } from './moebel';

const deko: BauOpt = { kollision: false };
const moebel: BauOpt = { moebel: true };

export function baueEingang(b: Bauer, haenge: Haenge) {
  const ALU = 0xd3d8da, STAHL = 0x5d6b75, STEIN = 0xc9c3b8;
  // Fassadenteile im Außenlicht
  b.box(0, 0, -1.3, 7.2, BODEN, 2.6, STEIN);
  for (let k = 0; k < 2; k++) {
    const z = -2.6 - 0.35 * (k + 1) + 0.175, h = BODEN - 0.1 * (k + 1);
    b.box(0, 0, z, 7.2, h, 0.35, STEIN);
    b.box(0, h - 0.004, z - 0.136, 7.17, 0.012, 0.07, 0xf2cc34, deko);
  }
  b.box(0, BODEN - 0.004, -2.56, 7.17, 0.012, 0.07, 0xf2cc34, deko);
  for (const s of [-1, 1]) {
    for (const z of [-3.3, -1.85, -0.4]) b.zylinder(s * 3.7, 0, z, 0.03, 0.03, 1 + BODEN, ALU, { seiten: 6 });
    b.box(s * 3.7, 1 + BODEN, -1.85, 0.07, 0.05, 3, ALU, deko);
    b.kollision(s * 3.7, 0.65, -1.85, 0.08, 1.3, 3, undefined, true);
  }
  const B = TUER_BREITE, H = 2.75, OBER = 3.35, feld = B / 3;
  for (let i = 0; i < 3; i++) {
    const xm = -B / 2 + feld * (i + 0.5);
    b.box(xm - feld / 2 + 0.04, BODEN, 0.1, 0.09, OBER - BODEN, 0.13, ALU, deko);
    if (i !== 1) {
      b.box(xm, BODEN, 0.1, feld - 0.1, H - BODEN, 0.05, 0xcfe8ee, { art: 'glas' });
      b.box(xm, BODEN, 0.1, 0.06, H - BODEN, 0.09, ALU, deko);
      b.box(xm, BODEN + 0.95, 0.1, feld - 0.1, 0.07, 0.08, ALU, deko);
      for (const s of [-1, 1]) b.box(xm + s * 0.12, BODEN + 0.95, 0.02, 0.035, 0.45, 0.05, 0x3f77b5, deko);
    } else {
      for (const s of [-1, 1]) {
        b.box(xm + s * (feld / 2 - 0.05), BODEN, 0.55, 0.05, H - BODEN, 0.8, 0xcfe8ee, { kollision: false, art: 'glas' });
        b.box(xm + s * (feld / 2 - 0.05), BODEN, 0.95, 0.06, H - BODEN, 0.06, ALU, deko);
      }
    }
  }
  b.box(B / 2 - 0.04, BODEN, 0.1, 0.09, OBER - BODEN, 0.13, ALU, deko);
  b.box(0, H, 0.1, B, 0.1, 0.13, ALU, deko);
  b.box(0, H + 0.1, 0.1, B, OBER - H - 0.15, 0.04, 0xcfe8ee, { kollision: false, art: 'glas' });
  b.box(0, OBER - 0.05, 0.1, B, 0.1, 0.13, ALU, deko);
  b.box(0, OBER + 0.05, 0.12, B, TUER_HOEHE - OBER, 0.12, 0xf0eadc, { stoff: 'putz' });
  // Vordach: türkises Glas auf dunklen Trägern, nach vorne ansteigend (wie auf dem Foto)
  b.box(0, 4.55, -2.3, 10.4, 0.05, 4.9, 0x7fd6cf, { kollision: false, art: 'glas', kippX: 0.27 });
  for (const x of [-4.4, -1.5, 1.5, 4.4]) b.box(x, 4.33, -2.3, 0.14, 0.2, 4.9, STAHL, { kollision: false, kippX: 0.27 });
  for (const z of [-1, -3.4]) b.box(0, 4.42 - (z + 2.3) * 0.277, z, 9.4, 0.12, 0.12, STAHL, deko);
  // Hecken und Pflanztröge
  const winter = jahreszeit() === 'winter';
  for (const s of [-1, 1]) hecke(b, s * 7.1, -1.05, 4.8, 1.05, 1.1, s + 2, winter);
  for (const x of [-9.5, -7.6, 7.6, 9.5]) {
    b.box(x, 0, -7.4, 1.6, 0.55, 0.75, 0xb9b4a9, { ...moebel, stoff: 'beton', rund: 0.03 }); b.box(x, 0.54, -7.4, 1.44, 0.02, 0.6, 0x4a3626, { ...deko, stoff: 'erde' });
    blumen(b, x, 0.55, -7.4, 1.4, 0.55, 26, winter, Math.round(x * 3) + 40);
  }
  // Leitlinie
  for (let z = -21; z < -3.4; z += 0.3) b.box(-4.6, 0.055, z, 0.4, 0.012, 0.13, 0xf0e8cd, { ...deko, schatten: false });
  haenge(schild(['GRG 15', 'Auf der Schmelz'], 1.7, 0.8, '#fdf8ee', '#17324a'), 3.6, 2.35, -0.07, Math.PI);
}

