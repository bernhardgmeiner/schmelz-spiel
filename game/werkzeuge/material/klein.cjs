// Macht aus public/stoffe/*.webp (1024 px) die halb so großen Bilder in public/stoffe/512 für Handys, Tablets und die niedrige Stufe.
// Aufruf nach packe.cjs: node klein.cjs (PLAYWRIGHT = Pfad zu playwright, falls nicht installiert)
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const Q = path.join(__dirname, '../../public/stoffe'), Z = path.join(Q, '512'), PX = 512;
(async () => {
  fs.mkdirSync(Z, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage(); let summe = 0;
  for (const n of fs.readdirSync(Q).filter((f) => f.endsWith('.webp'))) {
    const d = await p.evaluate(async ({ u, PX }) => {
      const i = await createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), G = i.width, k = G / PX;
      const c = new OffscreenCanvas(G, G), g = c.getContext('2d'); g.drawImage(i, 0, 0); const q = g.getImageData(0, 0, G, G).data, a = new ImageData(PX, PX);
      // Mittel je Feld selbst gerechnet: überall gleich, ohne Nachschärfen und ohne Naht am Kachelrand
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) for (let f = 0; f < 4; f++) { let s = 0; for (let v = 0; v < k; v++) for (let w = 0; w < k; w++) s += q[((y * k + v) * G + x * k + w) * 4 + f]; a.data[(y * PX + x) * 4 + f] = Math.round(s / (k * k)); }
      const z = new OffscreenCanvas(PX, PX); z.getContext('2d').putImageData(a, 0, 0);
      const r = new Uint8Array(await (await z.convertToBlob({ type: 'image/webp', quality: 0.82 })).arrayBuffer()); let t = ''; for (let j = 0; j < r.length; j += 8192) t += String.fromCharCode(...r.subarray(j, j + 8192)); return btoa(t);
    }, { u: `data:image/webp;base64,${fs.readFileSync(path.join(Q, n)).toString('base64')}`, PX });
    const x = Buffer.from(d, 'base64'); summe += x.length; fs.writeFileSync(path.join(Z, n), x);
  }
  console.log('gesamt', (summe / 1048576).toFixed(2), 'MB'); await b.close();
})();
