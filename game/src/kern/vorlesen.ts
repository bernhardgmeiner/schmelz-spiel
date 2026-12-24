// Vorlesen mit den Stimmen des Geräts. Benutzt werden nur Stimmen, die lokal installiert sind:
// Andere schicken den Text an einen Server, das macht dieses Spiel nicht.

const da = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

function stimme(sprache: string): SpeechSynthesisVoice | null {
  if (!da) return null;
  const s = sprache.slice(0, 2).toLowerCase(), lokale = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith(s));
  return lokale.find((v) => v.default) ?? lokale.find((v) => /^(de-AT|en-GB)/i.test(v.lang)) ?? lokale[0] ?? null;
}
export const kannVorlesen = (sprache: string) => stimme(sprache) !== null;

/** Die Stimmen lädt der Browser im Hintergrund: ruft f, sobald sich die Liste ändert. Gibt das Abmelden zurück. */
export function beiStimmen(f: () => void): () => void {
  if (!da) return () => {};
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.('voiceschanged', f);
  return () => speechSynthesis.removeEventListener?.('voiceschanged', f);
}

let lauf = 0;
/** Liest Sätze nacheinander vor. fertig() kommt am Schluss, auch nach stopp(). */
export function liesVor(saetze: string[], sprache: string, fertig: () => void) {
  const v = stimme(sprache), nr = ++lauf;
  if (!v) { fertig(); return; }
  speechSynthesis.cancel();
  const liste = saetze.map((s) => s.trim()).filter(Boolean);
  let offen = true;
  const ende = () => { if (offen) { offen = false; fertig(); } };
  liste.forEach((s, i) => {
    const u = new SpeechSynthesisUtterance(s);
    u.voice = v; u.lang = v.lang; u.rate = 0.95;
    if (i === liste.length - 1) u.onend = ende;
    u.onerror = () => { if (nr === lauf) speechSynthesis.cancel(); ende(); };
    speechSynthesis.speak(u);
  });
  if (!liste.length) ende();
}
export function stopp() { lauf++; if (da) speechSynthesis.cancel(); }
