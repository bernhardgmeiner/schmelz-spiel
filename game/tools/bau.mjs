// Zwei Helfer für den Bau: die Physik als echte Wasm-Datei und der Zwischenspeicher für den zweiten Besuch.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Rapier steckt als Text mitten im Programm: 2 MB, die jeder Browser erst lesen, dann umrechnen und dann erst übersetzen muss. Als eigene Datei übersetzt er sie schon beim Laden */
export function physikDatei() {
  let bau = false;
  return {
    name: 'physik-datei', enforce: 'pre',
    configResolved(c) { bau = c.command === 'build'; },
    transform(code, id) {
      if (!bau || !/rapier3d-compat\/rapier\.es\.js/.test(id)) return null;
      const t = /(\w+)\.toByteArray\("(AGFzb[^"]+)"\)\.buffer/.exec(code); if (!t) throw new Error('Rapier sieht anders aus als erwartet: tools/bau.mjs anpassen');
      const ref = this.emitFile({ type: 'asset', name: 'physik.wasm', source: Buffer.from(t[2], 'base64') });
      return { code: code.replace(t[0], `new URL(import.meta.ROLLUP_FILE_URL_${ref})`).replace('"<deleted>"', 'import.meta.url'), map: null };
    },
  };
}

/** Schreibt dist/sw.js: die Vorlage samt Liste aller Dateien mit ihrem Fingerabdruck */
export function zwischenspeicher() {
  let ziel = 'dist';
  return {
    name: 'zwischenspeicher', apply: 'build',
    configResolved(c) { ziel = c.build.outDir; },
    closeBundle() {
      const liste = {}, geh = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { if (e.name !== '.git') geh(p); } else if (!/^(sw\.js|\.nojekyll)$/.test(e.name)) liste[relative(ziel, p).replace(/\\/g, '/')] = createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 20); } };
      geh(ziel); const vorlage = readFileSync(new URL('./sw-vorlage.js', import.meta.url), 'utf8');
      writeFileSync(join(ziel, 'sw.js'), vorlage.replace('/*LISTE*/{}', JSON.stringify(liste)));
    },
  };
}
