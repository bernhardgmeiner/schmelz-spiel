// Vorberechnetes Raumlicht laden und je nach Tageszeit mischen.
// Die Datei entsteht mit "npm run licht" (tools/licht.mjs) und muss nach
// Umbauten an den Innenräumen neu gerechnet werden.

import * as THREE from 'three';
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { KARTE } from './masse';
import { gemeinsam, GITTER } from './stoffe';

const N = GITTER.nx * GITTER.ny * GITTER.nz;
export const BODENKARTE = [KARTE.b, KARTE.t] as const;

/** Größe der Datei, falls der Server sie nicht nennt */
const GROESSE = 2_537_586;
async function liesMit(a: Response, melde: (a: number) => void): Promise<Uint8Array> {
  if (!a.body) return new Uint8Array(await a.arrayBuffer());
  // Gepackt übertragen nennt der Server die gepackte Größe, gelesen wird die entpackte
  const ganz = (!a.headers.get('content-encoding') && Number(a.headers.get('content-length'))) || GROESSE, stuecke: Uint8Array[] = [], l = a.body.getReader();
  let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; stuecke.push(value); n += value.length; melde(Math.min(1, n / ganz)); }
  const roh = new Uint8Array(n); let i = 0;
  for (const s of stuecke) { roh.set(s, i); i += s.length; }
  return roh;
}

/** Auspacken neben der Seite her, wo der Browser das kann */
async function entpacke(d: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') return gunzipSync(d);
  try { return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); } catch { return gunzipSync(d); }
}
export class Raumlicht {
  private d: Uint8Array | null = null;
  private t0 = this.textur();
  private t1 = this.textur();
  private stand = -1;

  private textur() {
    const t = new THREE.Data3DTexture(null, GITTER.nx, GITTER.ny, GITTER.nz);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1;
    t.onUpdate = () => { t.image.data = null as unknown as Uint8Array; }; // liegt auf der Grafikkarte, hier wären es 11 MB doppelt
    return t;
  }

  /** melde: geladener Anteil von 0 bis 1 */
  async lade(melde: (a: number) => void = () => {}) {
    try {
      const a = await fetch(new URL('licht/raum2.bin', document.baseURI).href);
      if (!a.ok) throw new Error(String(a.status));
      const roh = await entpacke(await liesMit(a, melde));
      // Abgelegt ist der Unterschied zur Schicht davor, bei Grün und Blau zusätzlich zum Farbkanal davor
      const S = GITTER.nx * GITTER.ny;
      for (let e = 0; e < 12; e++) {
        const a = e * N, z = a + N, f = e < 6 && e % 3 > 0;
        if (f) for (let i = a; i < a + S; i++) roh[i] += roh[i - N];
        if (f) for (let i = a + S; i < z; i++) roh[i] += roh[i - S] + roh[i - N] - roh[i - N - S];
        else for (let i = a + S; i < z; i++) roh[i] += roh[i - S];
      }
      this.d = roh;
      const [b, h] = BODENKARTE, bk = new Uint8Array(b * h * 4);
      for (let i = 0; i < b * h; i++) { bk[i * 4] = bk[i * 4 + 1] = bk[i * 4 + 2] = roh[12 * N + i]; bk[i * 4 + 3] = 255; }
      const t = new THREE.DataTexture(bk, b, h);
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
      gemeinsam.uBoden.value = t;
    } catch (e) { console.warn('[Licht] Raumlicht fehlt:', e); }
  }

  /** tag: 0 = Nacht, 1 = heller Tag. Gibt zurück, ob sich etwas geändert hat. */
  setze(tag: number, farbe: THREE.Color): boolean {
    if (!this.d || Math.abs(tag - this.stand) < 0.03) return false;
    this.stand = tag;
    const d = this.d, l0 = new Uint8Array(N * 4), l1 = new Uint8Array(N * 4);
    // abends sind die Lampen etwas kräftiger, weil sie allein leuchten
    const la = 1.7 + 0.5 * (1 - tag), tg = [tag * farbe.r, tag * farbe.g, tag * farbe.b];
    for (let i = 0; i < N; i++) {
      let hd = 0, hl = 0;
      for (let k = 0; k < 3; k++) {
        const a = d[k * N + i] / 255, b = d[(3 + k) * N + i] / 255, x = a * a * tg[k], y = b * b * la;
        hd += x; hl += y;
        l0[i * 4 + k] = Math.min(255, Math.sqrt(x + y) * 255);
      }
      const s = hd + hl || 1;
      for (let k = 0; k < 3; k++) l1[i * 4 + k] = (d[(6 + k) * N + i] * hd + d[(9 + k) * N + i] * hl) / s;
    }
    this.t0.image.data = l0; this.t1.image.data = l1; this.t0.needsUpdate = this.t1.needsUpdate = true;
    gemeinsam.uL0.value = this.t0; gemeinsam.uL1.value = this.t1;
    return true;
  }
}
