// Flüssig auf jedem Gerät. Zwei Dinge gehören dazu:
// 1. Gleichmäßiger Takt: Bilder im Wechsel nach 17 und 33 ms wirken unruhiger als ruhige 30 je Sekunde. Darum gibt es nur 60 oder 30, nie ein Gemisch.
// 2. Automatik: findet die schönste Einstellung, die diesen Takt hält, und merkt sie sich für den nächsten Start.

export type Bildrate = 'auto' | '60' | '30';
/** Sprossen der Automatik von sparsam bis schön: Grafikstufe und Reichweite der Einzelheiten */
export const SPROSSEN = [{ stufe: 0, detail: 0 }, { stufe: 1, detail: 0 }, { stufe: 1, detail: 1 }, { stufe: 2, detail: 2 }] as const;

export class Bildtakt {
  /** Abstand zweier Bilder des Schirms in ms (60 Hz: 16,7) */
  schirm = 1000 / 60;
  ziel: 60 | 30 = 60;
  /** Seit einer Weile rührt sich nichts: halb so viele Bilder, das schont Akku und Lüfter. Die nächste Berührung stellt sofort zurück */
  rast = false;
  private letzter = 0; private bild = 0; private proben: number[] = []; private gemessen = false;
  /** So viele Schirmbilder kommt ein Spielbild zu stehen */
  get je() { return Math.max(1, Math.round(1000 / (this.rast ? 30 : this.ziel) / this.schirm)); }
  get soll() { return this.je * this.schirm; }
  /** Bei jedem Schirmbild aufrufen. Liefert die Zeit seit dem letzten Spielbild in ms, oder null, wenn noch keines fällig ist */
  faellig(jetzt: number): number | null {
    const d = jetzt - this.letzter; this.letzter = jetzt;
    if (d > 3 && d < 50) { this.proben.push(d); if (this.proben.length >= 90) { this.proben.sort((a, b) => a - b); const s = Math.min(34, Math.max(5, this.proben[18])); this.schirm = this.gemessen ? Math.min(this.schirm, s) : s; this.gemessen = true; this.proben = []; /* Unter Last ruft der Browser seltener auf: Der schnellste Takt zählt */ } }
    const seit = jetzt - this.bild; return seit < (this.je - 0.5) * this.schirm ? null : seit;
  }
  /** Das Spielbild wird jetzt gezeichnet */
  gezeichnet(jetzt: number) { this.bild = jetzt; }
}

interface Lage { sprosse: number; dichte: number }
const MERKER = 'schmelz-takt', KLEINSTE = 0.7;
export class Automatik {
  /** aus: für Prüfungen, die immer gleich zeichnen sollen */
  an = true;
  sprosse = 2; dichte = 1;
  private unten = 0; private oben = 3; private rate: Bildrate = 'auto'; private auto = true;
  private zahl = 0; private summe = 0; private rechnen = 0; private luftig = 0; private schonBis = 0;
  private schlecht = 0; private ruhig = 0; private dichteMax = 1; private nutzlos = false; private probe: { v: number; d: number } | null = null;
  private lang: boolean[] = []; private warmBis = 0;
  private gescheitert = [0, 0, 0, 0]; private versuche = 0;

  /** setze: Einstellung anwenden. neu = die Sprosse hat gewechselt, sonst nur die Auflösung */
  constructor(private takt: Bildtakt, private setze: (l: Lage, neu: boolean) => void, private ueberlastet: () => void = () => {}) {}

  /** Grenzen aus den Einstellungen. höchste: schönste Sprosse, die die Automatik auf diesem Gerät versucht, beginn: mit welcher sie anfängt */
  waehle(qualitaet: 'auto' | 'niedrig' | 'mittel' | 'hoch', rate: Bildrate, hoechste: number, beginn = hoechste) {
    this.auto = qualitaet === 'auto'; this.rate = rate; this.gescheitert.fill(0); this.versuche = 0;
    [this.unten, this.oben] = { auto: [0, hoechste], niedrig: [0, 0], mittel: [1, 2], hoch: [3, 3] }[qualitaet];
    const m = this.auto ? this.gemerkt() : null;
    this.takt.ziel = rate === '30' || (rate === 'auto' && m?.z === 30) ? 30 : 60;
    this.lang = []; this.wechsle(Math.min(this.oben, m?.s ?? (this.auto ? beginn : this.oben)));
  }
  private gemerkt(): { s: number; z: number } | null { try { const m = JSON.parse(localStorage.getItem(MERKER) ?? 'null'); return m && m.r === this.rate && m.s >= 0 && m.s <= 3 ? m : null; } catch { return null; } }
  private merke() { if (this.auto) try { localStorage.setItem(MERKER, JSON.stringify({ s: this.sprosse, z: this.takt.ziel, r: this.rate })); } catch { /* ohne Merker */ } }
  private wechsle(s: number) { this.sprosse = s; this.dichte = this.dichteMax = 1; this.nutzlos = false; this.probe = null; this.ruhe(2500); this.setze(this, true); }
  private aufloesung(d: number) { this.dichte = d; this.ruhe(700); this.setze(this, false); }
  /** Eine Weile nicht messen (Laden, Ortswechsel, neue Einstellung) */
  ruhe(ms: number) { this.schonBis = Math.max(this.schonBis, performance.now() + ms); this.zahl = this.summe = this.rechnen = this.luftig = this.schlecht = this.ruhig = 0; }

  /** Nach jedem Spielbild: ms seit dem letzten, und ob die Grafikkarte schon beim nächsten Schirmbild fertig war */
  miss(ms: number, luft: boolean, rechenzeit: number) {
    if (!this.an) return;
    // Ein einzelnes langes Bild ist eine Ladepause. Fast nur noch lange Bilder heißt: Das Gerät kommt nicht mehr nach, und das duldet keinen Aufschub
    if (this.wache(ms)) return;
    if (ms > 250) { this.ruhe(2500); return; }
    if (performance.now() < this.schonBis) return;
    this.zahl++; this.summe += ms; this.rechnen += rechenzeit; if (luft) this.luftig++;
    if (this.summe < 800) return;
    const v = this.takt.soll / (this.summe / this.zahl), luftig = this.luftig / this.zahl, dauer = this.summe / 1000, last = this.rechnen / this.zahl / this.takt.soll; this.zahl = this.summe = this.rechnen = this.luftig = 0;
    if (v < 0.93) { this.ruhig = 0; if (++this.schlecht >= 2) { this.schlecht = 0; this.spare(v, last > 0.72); } return; }
    this.schlecht = 0; this.probe = null; if (v > 0.97) this.ruhig += dauer; else return;
    this.verschoenere(luftig);
  }
  /** Nur der Notfall, ohne Feinabstimmung: gilt auch am Startbildschirm */
  wache(ms: number): boolean {
    if (!this.an) return false;
    // Die ersten Bilder nach dem Laden wärmen die Grafikkarte auf und sagen nichts über das Gerät; das allererste zählt sogar die Ladezeit mit
    if (!this.warmBis) { this.warmBis = performance.now() + 1800; return false; }
    this.lang.push(ms > (performance.now() < this.warmBis ? 700 : 250)); if (this.lang.length > 6) this.lang.shift();
    if (this.lang.filter(Boolean).length < 5) return false;
    this.notfall(); return true;
  }
  /** Unter etwa 4 Bildern je Sekunde nicht in kleinen Schritten sparen. Ist die Stufe fest gewählt und es geht nicht tiefer, entscheidet das Spiel (ueberlastet) */
  private notfall() {
    this.lang = []; if (this.rate !== '60') this.takt.ziel = 30;
    if (this.sprosse > this.unten) { for (let i = Math.max(1, this.sprosse); i < 4; i++) this.gescheitert[i]++; this.wechsle(this.sprosse > 1 ? Math.max(1, this.unten) : this.unten); this.merke(); return; }
    if (this.dichte > KLEINSTE + 0.01) this.aufloesung(this.dichteMax = KLEINSTE);
    this.ueberlastet();
  }
  /** prozessor: Es bremst das Rechnen, nicht die Grafikkarte. Eine kleinere Auflösung hilft dann nicht */
  private spare(v: number, prozessor: boolean) {
    if (prozessor) this.nutzlos = true;
    // 60 gibt es von selbst nur mit ordentlichem Bild. Sonst lieber ruhige 30, dafür schöner
    const zu30 = this.takt.ziel === 60 && this.rate === 'auto' && (this.sprosse <= Math.max(1, this.unten) || v < 0.62);
    const p = this.probe; this.probe = null;
    const ausweg = zu30 || this.sprosse > this.unten;
    // Kleiner rechnen hilft hier nicht: Es liegt an den Einzelheiten. Gibt es keine einfachere Stufe mehr, geht es trotzdem weiter hinunter, denn der Vergleich trügt, wenn man inzwischen woanders steht
    if (p && v < p.v * 1.03 && ausweg) { this.nutzlos = true; this.dichteMax = 1; }
    if ((!this.nutzlos || (!ausweg && !prozessor)) && this.dichte > KLEINSTE + 0.01) { this.probe = { v, d: this.dichte }; const d = Math.max(KLEINSTE, this.dichte * Math.min(0.9, Math.max(0.8, Math.sqrt(v)))); this.dichteMax = Math.max(KLEINSTE, this.dichte - 0.04); this.aufloesung(d); return; }
    if (zu30) { this.takt.ziel = 30; this.gescheitert.fill(0); this.wechsle(Math.min(this.oben, Math.max(this.unten, 2))); this.merke(); return; }
    if (this.sprosse > this.unten) { this.gescheitert[this.sprosse]++; this.wechsle(this.sprosse - 1); this.merke(); return; }
    if (v * this.takt.ziel < 18) this.ueberlastet(); // fest gewählte Stufe, alles versucht und trotzdem kaum spielbar
  }
  private verschoenere(luftig: number) {
    if (this.dichte < this.dichteMax - 0.01) { if (this.ruhig > 5) this.aufloesung(Math.min(this.dichteMax, this.dichte + 0.08)); return; }
    if (this.dichteMax < 1) { if (this.ruhig > 40) { this.ruhig = 0; this.dichteMax = Math.min(1, this.dichteMax + 0.1); } return; } // vielleicht war es nur fremde Last
    if (this.takt.ziel === 30 && this.rate === 'auto' && this.versuche < 1 && this.ruhig > 40 && luftig > 0.95) { this.versuche++; this.takt.ziel = 60; this.ruhe(1500); return; }
    if (this.ruhig > 45 && this.sprosse < this.oben && !this.gescheitert[this.sprosse + 1]) { this.wechsle(this.sprosse + 1); this.merke(); }
  }
}
