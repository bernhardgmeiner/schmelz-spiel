// Landesgrenzen für Globus und Weltkarte. Quelle: Natural Earth 1:110 Mio. (gemeinfrei), verpackt von world-atlas.
// Aufruf: node werkzeuge/karte/welt.mjs <countries-110m.json>  schreibt public/modelle/welt.json: [Farbe 0 bis 5, Ringe in Zehntelgrad]
import { readFileSync, writeFileSync } from 'node:fs';
const t = JSON.parse(readFileSync(process.argv[2], 'utf8')), { scale: [sx, sy], translate: [tx, ty] } = t.transform;
const bogen = t.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [Math.round((x * sx + tx) * 10), Math.round((y * sy + ty) * 10)]; }); });
const laender = t.objects.countries.geometries.map((g) => ({ id: g.id, v: g.type === 'Polygon' ? [g.arcs] : g.arcs })), wer = new Map();
laender.forEach((l, i) => l.v.flat(2).forEach((a) => { const k = a < 0 ? ~a : a; if (!wer.has(k)) wer.set(k, new Set()); wer.get(k).add(i); }));
const nachbar = laender.map(() => new Set()); for (const s of wer.values()) for (const a of s) for (const b of s) if (a !== b) nachbar[a].add(b);
const farbe = []; laender.map((_, i) => i).sort((a, b) => nachbar[b].size - nachbar[a].size).forEach((i) => { const zahl = [0, 0, 0, 0, 0]; farbe.forEach((f) => zahl[f]++); const frei = [0, 1, 2, 3, 4].filter((f) => ![...nachbar[i]].some((n) => farbe[n] === f)); farbe[i] = frei.sort((a, b) => zahl[a] - zahl[b])[0] ?? 0; });
const aus = laender.map((l, i) => [l.id === '010' ? 5 : farbe[i], l.v.map((poly) => poly[0].flatMap((a, k) => { const p = a < 0 ? [...bogen[~a]].reverse() : bogen[a]; return (k ? p.slice(1) : p).flat(); }))]);
writeFileSync(new URL('../../public/modelle/welt.json', import.meta.url), JSON.stringify(aus)); console.log(laender.length, 'Länder', Math.round(JSON.stringify(aus).length / 1024), 'KB');
