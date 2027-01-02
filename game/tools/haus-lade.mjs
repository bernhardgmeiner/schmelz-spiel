// Baut das Schulhaus ohne Browser auf (nur Geometrie und Physik), damit es sich schnell prüfen lässt.
// Benutzt von haus-kanten.mjs und haus-flaechen.mjs.
import { createServer } from 'vite';

const leer = new Proxy(function () {}, { get: (_, k) => (k === 'width' ? 10 : k === Symbol.toPrimitive ? () => 0 : leer), apply: () => leer, set: () => true });
const leinwand = () => ({ width: 1, height: 1, style: {}, getContext: () => leer });
Object.assign(globalThis, {
  document: { createElement: leinwand, createElementNS: leinwand, documentElement: {}, addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: '', href: 'http://localhost/' },
  matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {},
});
globalThis.window ??= globalThis;

/** Figur und Ton braucht es für die Bewegung nicht. */
const attrappen = {
  name: 'attrappen', enforce: 'pre',
  load(id) {
    if (/welt\/figur2\.ts$/.test(id)) return `import * as THREE from 'three'; export const baueFigur = () => ({ gruppe: new THREE.Group(), koerper: new THREE.Group() }); export const figurenNahe = () => {}, lande = () => {}, spiele = () => {}, springe = () => {}, tatInfo = () => null, sitze = () => {}, SITZ = {}, alsSpieler = () => {}, ausWahl = () => ({}), bewege = () => {}, entsorge = () => {}, schritte = () => -1;`;
    if (/kern\/ton\.ts$/.test(id)) return 'export const klang = new Proxy({}, { get: () => () => {} });';
  },
};

export async function ladeHaus({ jahreszeit = 'winter', beiForm, vorher } = {}) {
  const wurzel = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1');
  const server = await createServer({ root: wurzel, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true }, plugins: [attrappen] });
  const hol = (p) => server.ssrLoadModule(p);
  const RAPIER = (await import('@dimforge/rapier3d-compat')).default, THREE = await import('three');
  await RAPIER.init(); await vorher?.(hol);
  (await hol('/src/kern/stand.ts')).stand.einst.jahreszeit = jahreszeit;
  const { Bauer } = await hol('/src/welt/bauer.ts');
  const physik = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), szene = new THREE.Scene(), b = new Bauer(szene, physik);
  if (beiForm) { const alt = b.form; b.form = function (geo, m, farbe, opt = {}) { beiForm(b, geo, m, farbe, opt, () => { const e = new Error(); server.ssrFixStacktrace(e); return e.stack; }); alt.call(b, geo, m, farbe, opt); }; }
  (await hol('/src/welt/gebaeude.ts')).baueGebaeude(b);
  for (const _ of (await hol('/src/welt/innen.ts')).baueInnen(b, szene)); // baut in Häppchen, hier ohne Pausen
  const { baueDachhof } = await hol('/src/welt/dachhof.ts');
  b.in('dachhof', 'matt', () => baueDachhof(b, { leuchtend: [] }));
  physik.step();
  return { server, hol, RAPIER, THREE, b, physik, szene };
}
