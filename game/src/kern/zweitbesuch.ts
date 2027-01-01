// Meldet den Zwischenspeicher an (tools/sw-vorlage.js). Erst wenn die Seite fertig geladen ist, damit er dem Start nichts wegnimmt.
/** Was diese Seite geladen hat, samt ihr selbst: Beim ersten Besuch lief der Speicher noch nicht mit */
const geladen = () => [location.href.split(/[?#]/)[0], ...performance.getEntriesByType('resource').map((e) => e.name.split(/[?#]/)[0])].filter((u) => u.startsWith(location.origin));
export function speicherAnmelden() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !isSecureContext) return;
  navigator.serviceWorker.register('./sw.js').then((r) => { void r.update().catch(() => {}); /* von selbst fragt der Browser oft lange nicht nach einer neuen Fassung */ return navigator.serviceWorker.ready; }).then((r) => { const nenne = () => r.active?.postMessage({ ablegen: [...new Set(geladen())] }); nenne(); setTimeout(nenne, 30000); }).catch(() => { /* ohne Speicher geht es auch */ });
}
