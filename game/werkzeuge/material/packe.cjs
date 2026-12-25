// Macht aus Fotomaterialien (Poly Haven, ambientCG, CC0) die Bilder in public/stoffe.
// Aufruf: node packe.cjs <Quellordner>, danach node klein.cjs für die Bilder in 512 px. Quellen und Lizenzen: siehe README.
// Bild 1 (…-f): Farbe im Verhältnis zum Mittelwert, v = sqrt(Verhältnis / 4), 0,5 = neutral. So färbt weiter die Scheitelfarbe.
// Bild 2 (…-n): Neigung x, Neigung y, Glanz. Beide stehen kopf, damit Zeile 0 bei v = 0 liegt.
const path = require('path'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const Q = path.resolve(process.argv[2]), Z = path.join(__dirname, '../../public/stoffe'), PX = 1024;
const ph = (n) => ({ f: `polyhaven/${n}/Diffuse.jpg`, n: `polyhaven/${n}/nor_gl.jpg`, r: `polyhaven/${n}/arm.jpg`, k: 1 });
const ac = (n) => ({ f: `ambientcg/${n}/inhalt/${n}_1K-JPG_Color.jpg`, n: `ambientcg/${n}/inhalt/${n}_1K-JPG_NormalGL.jpg`, r: `ambientcg/${n}/inhalt/${n}_1K-JPG_Roughness.jpg`, k: 0 });
// eben: große Flecken herausrechnen (gegen sichtbare Wiederholung), bunt: Anteil der Farbunterschiede, tiefe: Kontrast, glanz: Mittelwert, spiel: Schwankung, guete: WebP-Güte (raue Außenstoffe vertragen weniger)
const LISTE = {
  beton: { ...ac('Concrete034'), eben: .5, bunt: .4, tiefe: 1.2, glanz: .14, spiel: .5 },
  holz: { ...ph('oak_veneer_01'), dreh: 1, eben: .5, bunt: .6, tiefe: .9, glanz: .36, spiel: .5 },
  putz: { ...ph('white_stucco'), eben: .6, bunt: .3, tiefe: 1, glanz: .04, spiel: .1 },
  gewebe: { ...ph('cotton_jersey'), eben: .8, bunt: .3, tiefe: 1, glanz: 0, spiel: 0 },
  gras: { ...ac('Grass005'), eben: .7, bunt: .8, tiefe: 1, glanz: 0, spiel: 0, guete: .65 },
  pflaster: { ...ac('Concrete034'), eben: .8, bunt: .4, tiefe: 1.6, glanz: .06, spiel: .3 }, // Fugen kommen vom Grundmuster
  metall: { ...ac('Metal009'), eben: .8, bunt: .2, tiefe: 1, glanz: .6, spiel: .6 },
  rinde: { ...ph('bark_brown_02'), eben: .5, bunt: .45, tiefe: 1, glanz: 0, spiel: 0, guete: .65 },
  erde: { ...ph('brown_mud_dry'), eben: .6, bunt: .7, tiefe: 1, glanz: 0, spiel: 0, guete: .65 },
  parkett: { ...ac('WoodFloor051'), eben: .4, bunt: .8, tiefe: 1, glanz: .5, spiel: .6 },
  asphalt: { ...ph('asphalt_02'), eben: .8, bunt: .3, tiefe: .9, glanz: .05, spiel: .2, guete: .65 },
  kies: { ...ac('Gravel043'), eben: .6, bunt: .7, tiefe: 1, glanz: 0, spiel: 0, guete: .65 },
  ziegel: { ...ph('clay_roof_tiles_02'), eben: .4, bunt: .8, tiefe: 1, glanz: .04, spiel: .2, guete: .65 },
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); let summe = 0;
  for (const [name, o] of Object.entries(LISTE)) {
    const url = (f) => `data:image/jpeg;base64,${fs.readFileSync(path.join(Q, f)).toString('base64')}`;
    const [f, n] = await p.evaluate(async ({ o, PX, U }) => {
      const lies = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = new OffscreenCanvas(PX, PX), g = c.getContext('2d'); g.translate(0, PX); g.scale(1, -1); if (o.dreh) { g.translate(PX, 0); g.rotate(Math.PI / 2); } g.drawImage(i, 0, 0, PX, PX); return g.getImageData(0, 0, PX, PX).data; };
      const [F, N, R] = await Promise.all(U.map(lies)), n = PX * PX, lin = new Float32Array(n * 3), m = [0, 0, 0];
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = F[i * 4 + k] / 255; m[k] += lin[i * 3 + k] = v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }
      m.forEach((x, k) => { m[k] = x / n; });
      // grobes, kachelbar geglättetes Helligkeitsbild (32 x 32)
      const G = 32, s = PX / G, grob = new Float32Array(G * G);
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) { const i = (y * PX + x) * 3; grob[((y / s) | 0) * G + ((x / s) | 0)] += (lin[i] / m[0] + lin[i + 1] / m[1] + lin[i + 2] / m[2]) / 3 / (s * s); }
      const w = (v) => ((v % G) + G) % G, glatt = grob.map((_, i) => { let a = 0; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) a += grob[w((i / G | 0) + y) * G + w(i % G + x)]; return a / 25; });
      const hol = (x, y) => { x = x / s - .5; y = y / s - .5; const X = Math.floor(x), Y = Math.floor(y), a = x - X, c = y - Y; return (glatt[w(Y) * G + w(X)] * (1 - a) + glatt[w(Y) * G + w(X + 1)] * a) * (1 - c) + (glatt[w(Y + 1) * G + w(X)] * (1 - a) + glatt[w(Y + 1) * G + w(X + 1)] * a) * c; };
      let rm = 0; for (let i = 0; i < n; i++) rm += R[i * 4 + o.k] / 255 / n;
      const A = new ImageData(PX, PX), B = new ImageData(PX, PX);
      for (let i = 0; i < n; i++) {
        const v = [0, 1, 2].map((k) => lin[i * 3 + k] / m[k]), h = (v[0] + v[1] + v[2]) / 3, e = 1 / (1 + (hol(i % PX, i / PX | 0) - 1) * o.eben);
        for (let k = 0; k < 3; k++) A.data[i * 4 + k] = 255 * Math.min(1, Math.sqrt(Math.max(0, 1 + ((h + (v[k] - h) * o.bunt) * e - 1) * o.tiefe) / 4));
        let nx = N[i * 4], ny = N[i * 4 + 1]; if (o.dreh) [nx, ny] = [255 - ny, nx];
        B.data[i * 4] = nx; B.data[i * 4 + 1] = ny; B.data[i * 4 + 2] = 255 * Math.max(0, Math.min(1, o.glanz + (rm - R[i * 4 + o.k] / 255) * o.spiel)); A.data[i * 4 + 3] = B.data[i * 4 + 3] = 255;
      }
      const raus = async (d, q) => { const c = new OffscreenCanvas(PX, PX); c.getContext('2d').putImageData(d, 0, 0); const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: q })).arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); };
      return [await raus(A, o.guete ?? .8), await raus(B, o.guete ?? .82)];
    }, { o, PX, U: [url(o.f), url(o.n), url(o.r)] });
    for (const [t, d] of [['f', f], ['n', n]]) { const x = Buffer.from(d, 'base64'); summe += x.length; fs.writeFileSync(path.join(Z, `${name}-${t}.webp`), x); console.log(name, t, (x.length / 1024) | 0, 'KB'); }
  }
  console.log('gesamt', (summe / 1048576).toFixed(1), 'MB'); await b.close();
})();
