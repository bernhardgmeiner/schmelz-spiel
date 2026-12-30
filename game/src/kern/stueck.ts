/** Was gespielt wird, steht in der Adresse: ohne Angabe geht man frei durch die Schule, `?paket=abenteuer` öffnet „Sieben Seiten“, `?paket=abend` „Der offene Abend“, alles andere ein Aufgabenpaket aus der Tabelle. `VITE_PAKET=abend` beim Bauen setzt die Vorgabe (für eine Fassung zum Herzeigen, deren Adresse keine Angaben durchlässt). */
export const GEWAEHLT = (new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('paket') ?? import.meta.env?.VITE_PAKET ?? '').trim().toLowerCase().replace(/^frei$/, '');
/** „Der offene Abend“: vier finstere Räume. Alles Dunkle hängt an diesem Schalter; ohne ihn bleiben Licht und Shader, wie sie sind. */
export const ABEND = GEWAEHLT === 'abend';
