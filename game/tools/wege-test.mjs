// Geht das Wegenetz (src/spiel/wege.ts) im echten Spiel ab und meldet, wo die Figur hängen bleibt.
// Vorher im Ordner game: npx vite --port 5244 --strictPort
//   node tools/wege-test.mjs <Teil>         Strecken, Teil 1 bis 4: jede hin und zurück, in der Mitte und je 0,3 m daneben
//   node tools/wege-test.mjs ziele <Teil>   folgt dem Wegweiser zu allen Stationen und Personen, Teil 1 bis 4
//   node tools/wege-test.mjs weg x y z x y z   ein einzelner Weg mit allen Zwischenpunkten
// Ein Teil dauert rund eine halbe Minute. URL und Ort von Playwright lassen sich über die Umgebung setzen: URL, PLAYWRIGHT.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const url = process.env.URL || 'http://localhost:5244/', wort = process.argv.slice(2), TEILE = 4;
const br = await chromium.launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const uhr = setTimeout(async () => { console.log('ZEITGRENZE'); await br.close(); process.exit(3); }, +(process.env.GRENZE || 100) * 1000);
try {
  const p = await (await br.newContext({ viewport: { width: 480, height: 320 }, locale: 'de-AT' })).newPage();
  p.on('pageerror', (e) => console.log('FEHLER', e.message));
  await p.addInitScript(() => { localStorage.setItem('schmelz:v2:spiel', JSON.stringify({ v: 3, einfuehrung: true, einst: { qualitaet: 'niedrig' } })); });
  await p.goto(url); await p.waitForSelector('body.geladen', { timeout: 60000 });
  await p.evaluate(() => spiel.starte()); await p.waitForTimeout(1500); await p.evaluate(() => spiel.anhalten(true));
  const erg = await p.evaluate(async ({ wort, TEILE }) => {
    const { NETZ, KANTEN } = await import('/src/spiel/wege.ts'), s = spiel.spieler, aus = [], r = (v) => +v.toFixed(1);
    const E = { vor: 1, seite: 0, laufen: true, langsam: false, springen: false, sprungHalten: false, blickX: 0, blickY: 0, zoom: 0, touch: false };
    // Wer im Spiel umhergeht, steht hier still und würde Türen versperren
    for (const x of spiel.welt.leben.personen) x.f.gruppe.visible = false;
    let zeit = 100; const schritt = () => { zeit += 1 / 60; s.steuerbar = true; s.kameraFrei = true; s.update(1 / 60, E, zeit); };
    const richte = (z) => { const q = s.position; s.gierwinkel = Math.atan2(q.x - z[0], q.z - z[2]); return Math.hypot(q.x - z[0], q.z - z[2]); };
    /** null: angekommen, sonst der Ort, an dem es nicht weitergeht */
    const gehe = (z, nah = 0.4) => {
      let alt = s.position, still = 0;
      for (let i = 0; i < 60 * 90; i++) {
        if (richte(z) < nah) return Math.abs(s.position.y - z[1]) < 0.9 ? null : s.position;
        schritt();
        if (i % 30 === 29) { const q = s.position; still = Math.hypot(q.x - alt.x, q.z - alt.z) < 0.25 ? still + 1 : 0; alt = q; if (still > 1) return q; }
      }
      return s.position;
    };
    if (wort[0] === 'ziele' || wort[0] === 'weg') {
      const zahl = wort.slice(1).map(Number), liste = [];
      if (wort[0] === 'weg') liste.push(['Weg', zahl.slice(0, 3), zahl.slice(3)]);
      else {
        const start = [[0, 0.05, -10], [0, 0.35, 7.6], [27, 0.35, 2.9], [0, 0.35, 70], [-12, 4.35, 24], [11.4, 8.35, 20]];
        const ziele = [...spiel.stationen.map((x) => [x.platz, x.pos.toArray()]), ...spiel.bewohner.map((b) => [b.c.id, b.pos.toArray()]), ['kapsel', [0, 8.3, 14.4]], ['brandl am Dach', [1.55, 8.3, 14.1]], ['klavier', [1.4, 8.3, 40]], ['turnsaal 2', [18.35, 0.3, 73]], ['direktion', [17.15, 4.3, 19.4]], ['r49', [18.2, 8.3, 48.2]], ['chemie', [8.5, 4.3, 38.4]], ['lauf', [24.6, 0, -84.5]], ['hartplatz', [-64.4, 0, 44]], ['kindergarten', [49.6, 0, 62]]];
        for (const [i, a] of start.entries()) for (const [n, z] of ziele) liste.push([`${i + 1} -> ${n}`, a, z]);
      }
      const t = wort[0] === 'weg' ? 0 : (zahl[0] || 1) - 1; let gut = 0;
      for (const [name, a, z] of liste.filter((_, i) => wort[0] === 'weg' || i % TEILE === t)) {
        s.versetze(a, 0); for (let i = 0; i < 5; i++) { E.vor = 0; schritt(); } E.vor = 1;
        let alt = s.position, still = 0, ok = false, letzter = '', spur = [], w = null, strecke = 0;
        for (let i = 0; i < 60 * 240; i++) {
          const q = s.position;
          if (Math.hypot(q.x - z[0], q.z - z[2]) < 1.7 && Math.abs(q.y - z[1]) < 1) { ok = true; break; }
          if (i % 24 === 0) w = spiel.weg(q, z);
          const k = `${wort[0] === "weg" ? `[${q.toArray ? q.toArray().map(r) : [q.x, q.y, q.z].map(r)}] ` : ""}${w.ort.map(r)} ${w.art} ${Math.round(w.lang)} m`; if (w.ort.map(r).join() !== letzter) { spur.push(k); letzter = w.ort.map(r).join(); }
          const d = Math.hypot(q.x - w.ort[0], q.z - w.ort[2]);
          if (w.art === 'lift' && d < 1.2) { const y = z[1] > 7 ? 8.3 : z[1] > 3.7 ? 4.3 : 0.3; if (Math.abs(y - q.y) > 1) { s.versetze([w.ort[0], y + 0.05, w.ort[2]], 0); w = null; i = i - (i % 24) + 23; w = spiel.weg(s.position, z); continue; } }
          richte(w.ort); schritt();
          if (i % 45 === 44) { const n = s.position, m = Math.hypot(n.x - alt.x, n.z - alt.z); strecke += m; still = m < 0.35 ? still + 1 : 0; alt = n; if (still > 1) break; }
          if (i % 1200 === 0) await new Promise((f) => setTimeout(f));
        }
        if (ok) gut++; if (!ok || wort[0] === 'weg') aus.push(`${ok ? 'OK    ' : 'HÄNGT '} ${name}  bei ${s.position.toArray().map(r)}  ${ok && wort[0] !== 'weg' ? '' : spur.slice(-24).join(' | ')}`);
      }
      aus.push(`${gut} Wege angekommen`);
      return aus;
    }
    const teil = (+wort[0] || 1) - 1, meine = KANTEN.filter((k) => k.art !== 'lift').filter((_, i) => i % TEILE === teil); let gut = 0;
    for (const k of meine) {
      for (const [a, b] of [[k.a, k.b], [k.b, k.a]]) for (const neben of [0, 0.3, -0.3]) {
        const A = NETZ[a], B = NETZ[b], l = Math.hypot(B[0] - A[0], B[2] - A[2]), dx = -(B[2] - A[2]) / l * neben, dz = (B[0] - A[0]) / l * neben;
        s.versetze([A[0], A[1] + 0.05, A[2]], 0); E.vor = 0; schritt(); schritt(); E.vor = 1;
        // Daneben: erst zur Seite, dann gerade; an der Tür darf die Figur entlanggleiten
        const h = gehe([B[0] + dx, B[1], B[2] + dz], neben ? 0.75 : 0.4);
        if (h) aus.push(`HÄNGT  ${a} -> ${b}  ${neben ? `${neben} m daneben` : 'Mitte'}  bei ${h.toArray().map(r)}`); else gut++;
      }
      await new Promise((f) => setTimeout(f));
    }
    aus.push(`${gut} Gänge frei (${meine.length} Strecken)`);
    return aus;
  }, { wort, TEILE });
  console.log(erg.join('\n'));
} finally { clearTimeout(uhr); await br.close(); }
