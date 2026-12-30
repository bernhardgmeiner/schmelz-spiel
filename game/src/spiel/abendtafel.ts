// Die Tafeln am offenen Abend: Aus einer gelösten Aufgabe wird ein Blatt, das von der Decke hängt. Gezeichnet wird nur, was in jeder
// Aufgabe steht; mit Material von Lehrkräften ginge das genauso.

import * as THREE from 'three';
import type { Aufgabe } from '../aufgaben/daten';
import { inSprache } from '../aufgaben/daten';
import { beiSprachwechsel, fachName, l, sprache } from '../i18n';
import { bildflaeche, SCHRIFT } from '../welt/bauer';

// ---------------------------------------------------------------- Tafeln
export const BREIT = 1.1, HOCH = 1.56;
function maleTafel(a0: Aufgabe, g: CanvasRenderingContext2D, w: number, h: number) {
  const a = inSprache(a0, sprache()), r = w * 0.085, b = w - 2 * r, TINTE = '#05101a', AKZENT = '#a5320f', LEISE = '#1f2b35';
  const schreibe = (text: string, x: number, y: number, breit: number, gr: number, o: { dick?: number; farbe?: string; mal?: number; malen?: boolean } = {}) => {
    g.font = `${o.dick ?? 500} ${gr}px ${SCHRIFT}`; g.fillStyle = o.farbe ?? TINTE; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    // Zahlen wie 25 000 und 1 : 25 000 bleiben beisammen
    const zeilen = ['']; for (const wort of text.replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0').replace(/(\d) : (?=\d)/g, '$1\u00a0:\u00a0').split(' ')) { const n = zeilen[zeilen.length - 1]; if (n && g.measureText(`${n} ${wort}`).width > breit) zeilen.push(wort); else zeilen[zeilen.length - 1] = n ? `${n} ${wort}` : wort; }
    if (o.malen !== false) zeilen.forEach((s, i) => g.fillText(s, x, y + i * gr * (o.mal ?? 1.28)));
    return zeilen.length * gr * (o.mal ?? 1.28);
  };
  g.fillStyle = '#d6cfc0'; g.fillRect(0, 0, w, h); g.fillStyle = TINTE; g.fillRect(0, 0, w, h * 0.022);
  let y = h * 0.085; schreibe(fachName(a.fach), r, y, b, w * 0.046, { dick: 750, farbe: AKZENT });
  y += w * 0.1; y += schreibe(a.titel, r, y, b, w * 0.09, { dick: 750, mal: 1.1 });
  const satz = a.typ === 'multiple_choice' && a.frage.includes('___'); // Der Satz mit der Lücke steht weiter unten groß da, die Frage wäre doppelt
  y += w * 0.005; if (!satz) y += schreibe(a.frage, r, y, b, w * 0.05, { dick: 550, farbe: LEISE }) + w * 0.02; else y += w * 0.04;
  // Das Wissen steht unten, dazwischen gehört der Platz der Lösung
  const wGr = w * 0.05, wH = schreibe(a.wissen, r, 0, b, wGr, { dick: 550, malen: false }), unten = h - h * 0.05 - wH; g.fillStyle = '#9d9583'; g.fillRect(r, unten - wGr * 1.5, b, 2);
  schreibe(a.wissen, r, unten + wGr * 0.2, b, wGr, { dick: 550 });
  const oben = y, platz = unten - wGr * 2 - oben;
  if (a.typ === 'reihenfolge') {
    const n = a.antworten.length, s = platz / n, x = r + w * 0.045; g.strokeStyle = AKZENT; g.lineWidth = w * 0.008; g.beginPath(); g.moveTo(x, oben + s * 0.5); g.lineTo(x, oben + s * (n - 0.5)); g.stroke();
    a.antworten.forEach((t, i) => {
      const m = oben + s * (i + 0.5), k = Math.min(w * 0.042, s * 0.4); g.fillStyle = AKZENT; g.beginPath(); g.arc(x, m, k, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = `700 ${k * 1.15}px ${SCHRIFT}`; g.textAlign = 'center'; g.fillText(String(i + 1), x, m + k * 0.4); schreibe(t, x + w * 0.085, m + w * 0.022, b - w * 0.12, w * 0.062, { dick: 650 });
    });
  } else if (satz) {
    const [vor, nach] = a.frage.split('___'), gr = w * 0.092, wort = a.richtig[0]; let x = r, zy = oben + gr * 1.5;
    for (const [t, neu] of [...vor.trim().split(' ').map((s) => [s, false] as const), [wort, true] as const, ...nach.trim().split(' ').map((s) => [s, false] as const)]) {
      g.font = `${neu ? 750 : 550} ${gr}px ${SCHRIFT}`; g.textAlign = 'left'; const br = g.measureText(t).width; if (x + br > r + b) { x = r; zy += gr * 1.42; }
      if (neu) { g.fillStyle = '#ffd98a'; g.beginPath(); g.roundRect(x - gr * 0.12, zy - gr * 0.92, br + gr * 0.24, gr * 1.24, gr * 0.14); g.fill(); }
      g.fillStyle = neu ? '#8f3214' : TINTE; g.fillText(t, x, zy); x += br + gr * 0.3;
    }
  } else if (a.typ === 'zuordnen') {
    // Zwei Spalten, dazwischen ein Strich
    const n = a.antworten.length, s = Math.min(platz / n, w * 0.17), ab = oben + (platz - s * n) / 2, mitte = r + b * 0.47;
    a.antworten.forEach((t, i) => {
      const [links, rechts] = t.split('=').map((x) => x.trim()), m = ab + s * (i + 0.5); if (i) { g.fillStyle = '#b9b09c'; g.fillRect(r, m - s / 2, b, 2); }
      schreibe(links, r, m + w * 0.022, mitte - r - w * 0.03, w * 0.06, { dick: 550 }); g.fillStyle = AKZENT; g.fillRect(mitte - w * 0.01, m - w * 0.004, w * 0.05, w * 0.008); schreibe(rechts, mitte + w * 0.065, m + w * 0.022, r + b - mitte - w * 0.065, w * 0.06, { dick: 750, farbe: AKZENT });
    });
  } else if (a.typ === 'multiple_choice') {
    // Nur das Richtige, groß. Lange Ketten mit Bindestrichen brechen dort um, aber ohne Leerzeichen: Bei einem Passwort zählt jedes Zeichen
    const kette = (x: string) => (x.match(/[^-]*-|[^-]+$/g) ?? [x]).reduce<string[]>((zl, teil) => { const n = zl.length - 1; if (n >= 0 && (zl[n] + teil).length <= 15) zl[n] += teil; else zl.push(teil); return zl; }, []);
    const worte = a.richtig.flatMap((x) => (x.includes('-') && x.length > 14 ? kette(x) : [x])), einzeln = a.richtig.length > 1, gr = w * (a.richtig.join('').length > 14 ? 0.1 : 0.15); let hoehe = 0;
    const zeile = (t: string, y0: number, malen: boolean) => schreibe(t, r, y0, b, gr, { dick: 750, farbe: AKZENT, mal: 1.2, malen });
    for (const t of worte) hoehe += zeile(t, 0, false); let zy = oben + (platz - hoehe) / 2 + gr;
    worte.forEach((t, i) => { zy += zeile(i && einzeln ? `+ ${t}` : t, zy, true); });
  } else {
    const wert = a.typ === 'wahr_falsch' ? l(a.richtig[0] === 'wahr' ? { de: 'Stimmt', en: 'True' } : { de: 'Stimmt nicht', en: 'False' }) : a.richtig.join(', ').replace(/±.*/, ''); g.font = `650 ${w * 0.075}px ${SCHRIFT}`; const eh = a.einheit ? g.measureText(a.einheit).width + w * 0.03 : 0;
    let gr = w * 0.42; do { g.font = `750 ${gr}px ${SCHRIFT}`; gr *= 0.94; } while (g.measureText(wert).width > b - eh || gr > platz * 0.95);
    g.fillStyle = AKZENT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(wert, r - gr * 0.03, oben + platz / 2 + gr * 0.05); const br = g.measureText(wert).width;
    if (a.einheit) schreibe(a.einheit, r + br + w * 0.03, oben + platz / 2 + gr * 0.36, b, w * 0.075, { dick: 650 });
  }
}

/** Das Blatt an zwei Schnüren. blatt rollt sich auf (Ablauf in abend.ts), Leiste und Schnüre hängen schon vorher da. */
export function baueTafel(a: Aufgabe): { gruppe: THREE.Group; blatt: THREE.Mesh } {
  const gruppe = new THREE.Group(), male = () => bildflaeche(BREIT, HOCH, (g, w, h) => maleTafel(a, g, w, h), 640), blatt = male();
  const leiste = bildflaeche(BREIT + 0.06, 0.045, (g, w, h) => { g.fillStyle = '#7d5f40'; g.fillRect(0, 0, w, h); }), schnur = (x: number) => { const m = bildflaeche(0.008, 1.2, (g, w, h) => { g.fillStyle = '#3a3a38'; g.fillRect(0, 0, w, h); }); m.position.set(x, HOCH / 2 + 0.61, 0.004); return m; };
  leiste.position.set(0, HOCH / 2 + 0.01, 0.012); blatt.position.z = 0.006;
  gruppe.add(blatt, leiste, schnur(-BREIT * 0.4), schnur(BREIT * 0.4));
  beiSprachwechsel(() => { const neu = male(), m = blatt.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.map = (neu.material as THREE.MeshLambertMaterial).map; neu.geometry.dispose(); });
  return { gruppe, blatt };
}
