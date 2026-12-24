// Der Teil der Adresse hinter dem # geht nie an einen Server. Dort steht die Quest (#q1-…) und, wenn der Browser nichts
// speichert, der Code des Spielstands: „#stand=CODE“ oder „#q1-…&stand=CODE“.

const STAND = /[#&]stand=([^&]*)/;
/** Der Teil hinter dem #, ohne Spielstand: So kennt ihn entpacke(). */
export const ohneStand = (hash: string) => { const h = hash.replace(STAND, ''); return h && h[0] !== '#' ? `#${h.replace(/^&/, '')}` : h; };
/** Spielstand aus der Adresse, auch aus älteren Adressen mit ?stand= */
export function standAus(adresse: string): string | null {
  const u = new URL(adresse), m = STAND.exec(u.hash);
  try { return m ? decodeURIComponent(m[1]) : u.searchParams.get('stand'); } catch { return null; }
}
/** Dieselbe Adresse mit diesem Spielstand hinter dem #. Leer: ohne Spielstand. Ein altes ?stand= fällt immer weg. */
export function mitStand(adresse: string, code: string): string {
  const u = new URL(adresse), h = ohneStand(u.hash);
  if (u.searchParams.has('stand')) u.searchParams.delete('stand');
  u.hash = code ? `${h || '#'}${h ? '&' : ''}stand=${encodeURIComponent(code)}` : h;
  return u.href;
}
