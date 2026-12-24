// Bilder werden im Browser verkleinert und eingebettet, sie verlassen das Gerät nur mit der Quest selbst.
// Das Neuzeichnen entfernt auch Ortsangaben und andere Zusatzdaten aus Handyfotos.

import { GRENZEN } from './quest';

const alsText = (b: Blob) => new Promise<string>((ja, nein) => { const l = new FileReader(); l.onload = () => ja(String(l.result)); l.onerror = () => nein(l.error); l.readAsDataURL(b); });
const alsBlob = (c: HTMLCanvasElement, typ: string, q: number) => new Promise<Blob | null>((ja) => c.toBlob(ja, typ, q));

export async function verkleinere(datei: Blob): Promise<string> {
  if (datei.size > 40_000_000) throw new Error('gross');
  const url = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = url;
    await bild.decode();
    const w = bild.naturalWidth || 1000, h = bild.naturalHeight || 700;
    for (const [kante, guete] of [[1100, 0.8], [1000, 0.7], [800, 0.65], [640, 0.55], [480, 0.5]]) {
      const k = Math.min(1, kante / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(bild, 0, 0, c.width, c.height);
      let b = await alsBlob(c, 'image/webp', guete);
      if (b?.type !== 'image/webp') b = await alsBlob(c, 'image/jpeg', guete); // Safari schreibt kein WebP
      if (!b) continue;
      const t = await alsText(b);
      if (t.length < Math.min(GRENZEN.bild, 260_000)) return t;
    }
    throw new Error('gross');
  } finally { URL.revokeObjectURL(url); }
}
