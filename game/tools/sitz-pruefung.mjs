// Prüft im Browser, ob alle Sitzenden wirklich auf ihrem Sessel sitzen (Strahl von oben auf die Sitzfläche) und ob niemand im Weg steht:
// Abstand zu Stationen, Fundstücken, Tafeln, Personen, Türen und zueinander.
// Start im Ordner game bei laufendem Entwicklungsserver: URL=http://localhost:5190/ PLAYWRIGHT=<Pfad zu playwright> node tools/sitz-pruefung.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const URL = process.env.URL ?? 'http://localhost:5190/';
const br = await chromium.launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
setTimeout(() => { console.log('Zeitgrenze'); process.exit(3); }, 110_000).unref();
let schlecht = 1;
try {
  const p = await (await br.newContext({ viewport: { width: 480, height: 300 }, locale: 'de-AT' })).newPage();
  await p.addInitScript(() => { localStorage['schmelz:v2:spiel'] = JSON.stringify({ v: 3, einfuehrung: true, einst: { qualitaet: 'niedrig' } }); });
  await p.goto(URL + '?behalten'); /* sonst vergisst das Spiel die Flächen nach dem Hochladen */ await p.waitForSelector('body.geladen', { timeout: 60_000 });
  const r = await p.evaluate(async () => {
    const orte = await import('/src/spiel/orte.ts'), leben = await import('/src/welt/leben.ts'), masse = await import('/src/welt/masse.ts');
    spiel.anhalten(true);
    const takt = spiel.takt, V = spiel.kamera.position.constructor, aus = [], punkte = [];
    // Alle Netze außer den Figuren selbst; Dreiecke direkt schneiden, damit keine zweite Fassung von three nötig ist
    const netze = []; spiel.szene.updateMatrixWorld(true);
    const geh = (o) => { if (o === spiel.welt.leben.gruppe || o.isSkinnedMesh) return; if (o.isMesh && o.geometry?.attributes?.position && !o.material?.transparent) netze.push(o); o.children.forEach(geh); }; geh(spiel.szene);
    const a = new V(), b = new V(), c = new V();
    const sitze = [
      ...leben.RUHEND.filter((q) => q[4]).map(([x, y, z]) => ({ name: 'ruhend', x, y, z })),
      // Das Becken liegt hinter dem Ort der Figur (SITZ_VOR in stellen.ts); auf den Stufen im Atrium zählt der Ort selbst
      ...takt.plaetze.filter((q) => q.sitz).map((q) => { const h = q.sitz === 0.71 ? 0 : 0.2; return { name: q.szene + ' ' + q.wann, x: q.x + Math.sin(q.n) * h, y: q.y + q.sitz, z: q.z + Math.cos(q.n) * h }; }),
    ].map((s) => ({ ...s, treffer: [] }));
    const pruefe = (x1, y1, z1, x2, y2, z2, x3, y3, z3) => {
      const x0 = Math.min(x1, x2, x3), x9 = Math.max(x1, x2, x3), z0 = Math.min(z1, z2, z3), z9 = Math.max(z1, z2, z3);
      for (const s of sitze) {
        if (s.x < x0 || s.x > x9 || s.z < z0 || s.z > z9) continue;
        const d = (z2 - z3) * (x1 - x3) + (x3 - x2) * (z1 - z3); if (Math.abs(d) < 1e-9) continue;
        const u = ((z2 - z3) * (s.x - x3) + (x3 - x2) * (s.z - z3)) / d, v = ((z3 - z1) * (s.x - x3) + (x1 - x3) * (s.z - z3)) / d;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const y = u * y1 + v * y2 + (1 - u - v) * y3; if (Math.abs(y - s.y) < 0.6) s.treffer.push(y);
      }
    };
    for (const n of netze) {
      const g = n.geometry, P = g.attributes.position, I = g.index, zahl = I ? I.count : P.count, viele = n.isInstancedMesh ? n.count : 1;
      for (let k = 0; k < viele; k++) {
        const m = n.matrixWorld.clone(); if (n.isInstancedMesh) { const h = m.clone(); n.getMatrixAt(k, h); m.multiply(h); }
        g.computeBoundingSphere(); const mitte = g.boundingSphere.center.clone().applyMatrix4(m), rad = g.boundingSphere.radius * m.getMaxScaleOnAxis();
        if (!sitze.some((s) => Math.hypot(s.x - mitte.x, s.z - mitte.z) < rad + 0.1 && Math.abs(s.y - mitte.y) < rad + 0.6)) continue;
        for (let i = 0; i < zahl; i += 3) { a.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(m); b.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).applyMatrix4(m); c.fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2).applyMatrix4(m); pruefe(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
      }
    }
    let groesste = 0;
    for (const s of sitze) { // die Sitzfläche ist die Fläche, die der angenommenen Höhe am nächsten liegt; darüber darf bis Kniehöhe nichts sein
      const ab = s.treffer.length ? Math.min(...s.treffer.map((y) => Math.abs(y - s.y))) : 9, oben = s.treffer.filter((y) => y > s.y + 0.06);
      if (ab < 9) groesste = Math.max(groesste, ab);
      if (ab > 0.05 || oben.length) aus.push(`SITZ ${s.name} (${s.x.toFixed(2)}, ${s.z.toFixed(2)}): ${ab === 9 ? 'keine Fläche' : (ab * 100).toFixed(1) + ' cm daneben'}${oben.length ? ', darüber liegt etwas' : ''}`);
    }
    const nah = (p, q, r) => Math.abs(p.y - q[1]) < 1.5 && Math.hypot(p.x - q[0], p.z - q[2]) < r;
    const fest = [...Object.entries(orte.PLAETZE), ...orte.CHARAKTERE.map((q) => [q.id, q.ort]), ...Object.entries(orte.BRANDL_ORTE).map(([k, q]) => ['brandl ' + k, q.ort]), ...orte.FUNDE.map((q) => [q.id, q.ort]), ...orte.TAFELN.map((q) => ['Tafel ' + q[0], q[1]]), ['klavier', orte.PUNKTE.klavier], ['freiwurf', orte.PUNKTE.freiwurf], ...orte.PUNKTE.lift.map((q) => ['lift', q])];
    const tueren = [[14, 16], [-14, 16], [14, 30], [-14, 30], [6.2, 37], [-6.2, 37]].map(([x, z]) => [x, masse.BODEN, z]);
    for (const q of takt.plaetze) {
      const wo = `${q.szene} ${q.wann} (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`;
      for (const [n, o] of fest) if (nah(q, o, 0.9)) aus.push(`WEG ${wo} zu nah an ${n}`);
      for (const o of tueren) if (nah(q, o, 1.2)) aus.push(`TÜR ${wo}`);
      for (const o of leben.RUHEND) if (nah(q, [o[0], q.y, o[2]], 0.55) && Math.abs(o[1] - q.y) < 1.5) aus.push(`DOPPELT ${wo} mit Ruhender`);
      for (const o of takt.plaetze) if (o !== q && (o.wann === q.wann || o.wann === 'immer') && Math.abs(o.y - q.y) < 1 && Math.hypot(o.x - q.x, o.z - q.z) < 0.5) punkte.push(wo);
    }
    if (punkte.length) aus.push('ENG ' + punkte.join('; '));
    return { sitze: sitze.length, plaetze: takt.plaetze.length, groessteAbweichungCm: +(groesste * 100).toFixed(1), aus, szenen: takt.plaetze.reduce((o, q) => ((o[q.szene + ' ' + q.wann] = (o[q.szene + ' ' + q.wann] ?? 0) + 1), o), {}) };
  });
  console.log(JSON.stringify(r.szenen)); r.aus.forEach((z) => console.log(z));
  console.log(`${r.sitze} Sitzplätze, ${r.plaetze} Plätze des Schultakts, größte Abweichung ${r.groessteAbweichungCm} cm, ${r.aus.length} Beanstandungen`); schlecht = r.aus.length ? 1 : 0;
} finally { await br.close(); }
process.exit(schlecht);
