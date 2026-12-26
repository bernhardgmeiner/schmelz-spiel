// Echte Umgebung der Schule aus offenen Daten: Häuser, Wege, Plätze, Kleingärten, Bäume.
// Quelle und Umrechnung: tools/karte.mjs. © OpenStreetMap-Mitwirkende (ODbL),
// Datenquelle Baumkataster: Stadt Wien – data.wien.gv.at, Luftbild: basemap.at (CC BY 4.0).

import * as THREE from 'three';
import { gibBildFrei } from '../kern/speicher';

export type P2 = [number, number];
export interface Karte {
  haeuser: { g: P2[]; l: P2[][]; st: number; art: 'wohn' | 'zweck'; id: number; n?: string }[];
  /** Mitte x, z, Breite, Tiefe, Winkel */
  huetten: [number, number, number, number, number][];
  /** k: 1 Straße, 0 Weg */
  wege: { g: P2[]; b: number; k: number; n?: string }[];
  plaetze: { g: P2[]; art: string; belag: string; n?: string }[];
  /** k: 0 Hecke, 1 Zaun, 2 Mauer */
  zaeune: { g: P2[]; k: number }[];
  /** x, z, Höhe, Art (0 Laub, 1 Nadel, 2 Birke) */
  baeume: [number, number, number, number][];
}

export async function ladeKarte(): Promise<Karte> {
  const a = await fetch(new URL('daten/umgebung.json', document.baseURI).href);
  if (!a.ok) throw new Error(`umgebung.json: ${a.status}`);
  return a.json();
}
export async function ladeBild(pfad: string): Promise<HTMLImageElement> {
  const b = new Image(); b.src = new URL(pfad, document.baseURI).href; await b.decode(); return b;
}

/** Halbe Seitenlänge des Luftbilds in Metern */
export const LUFT = 330;
const MPX = 2; // Bildpunkte je Meter in der Maske

/** Wo wächst Gras? Aus Luftbild, Wegen, Plätzen und Häusern gemalt. */
export class Maske {
  private c = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private d: Uint8ClampedArray | null = null;
  readonly px = LUFT * 2 * MPX;
  constructor() { this.c.width = this.c.height = this.px; this.g = this.c.getContext('2d', { willReadFrequently: true })!; this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, this.px, this.px); this.g.setTransform(MPX, 0, 0, MPX, LUFT * MPX, LUFT * MPX); this.g.fillStyle = this.g.strokeStyle = '#000'; this.g.lineJoin = 'round'; }
  flaeche(g: P2[]) { this.g.beginPath(); g.forEach(([x, z], i) => (i ? this.g.lineTo(x, z) : this.g.moveTo(x, z))); this.g.closePath(); this.g.fill(); }
  band(g: P2[], b: number) { this.g.lineWidth = b; this.g.beginPath(); g.forEach(([x, z], i) => (i ? this.g.lineTo(x, z) : this.g.moveTo(x, z))); this.g.stroke(); }
  rechteck(x0: number, z0: number, x1: number, z1: number) { this.g.fillRect(x0, z0, x1 - x0, z1 - z0); }
  /** Wieder Wiese, wo vorher ein Weg lag */
  wiese(x0: number, z0: number, x1: number, z1: number) { const f = this.g.fillStyle; this.g.fillStyle = '#fff'; this.g.fillRect(x0, z0, x1 - x0, z1 - z0); this.g.fillStyle = f; }
  /** Die Maske als Bild für die Grafikkarte: Wege fransen damit zum Rasen hin aus, der Rasen ist am Wegrand abgetreten */
  textur(): THREE.CanvasTexture {
    // weichgezeichnet (rund 1,5 m), damit es einen Übergang gibt; ohne Canvas-Filter, den nicht jeder Browser kann
    const k = document.createElement('canvas'), n = this.px / 2; k.width = k.height = n; const g = k.getContext('2d')!; let i = 0;
    for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { g.globalAlpha = 1 / ++i; g.drawImage(this.c, x, y, n, n); }
    this.frei(0, 0); this.c.width = this.c.height = 0; // ab hier wird nur noch gelesen
    const t = gibBildFrei(new THREE.CanvasTexture(k)); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t; }
  frei(x: number, z: number): boolean {
    this.d ??= this.g.getImageData(0, 0, this.px, this.px).data;
    const i = Math.floor((x + LUFT) * MPX), k = Math.floor((z + LUFT) * MPX);
    return i >= 0 && k >= 0 && i < this.px && k < this.px && this.d[(k * this.px + i) * 4] > 128;
  }
}
