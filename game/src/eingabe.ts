// Tastatur, Maus, Touch und Gamepad. Liefert pro Bild Bewegung und Blickänderung.

import { stand } from './kern/stand';

export class Eingabe {
  vor = 0;
  seite = 0;
  laufen = false;
  /** langsames Gehen (Taste C) */
  langsam = false;
  springen = false;
  /** Sprungtaste wird gehalten: der Sprung geht auf volle Höhe */
  sprungHalten = false;
  /** gedrückte Aktion (für Minispiele): wahr, solange gehalten */
  halten = false;
  /** wie halten, aber ohne Maustaste: Die dreht in der Uni-Runde den Blick */
  haltenOhneMaus = false;
  /** Balltaste (F, Ballknopf, linker Abzug) */
  ballHalten = false;
  blickX = 0;
  blickY = 0;
  zoom = 0;
  /** So viel dreht ein Bildpunkt: Wer blickX dadurch teilt, hat wieder Bildpunkte */
  proPunkt = 0.005;
  /** Gezogen wird mit der rechten Maustaste */
  rechts = false;
  /** Zwei Finger drehen sich umeinander (Winkel in diesem Bild) */
  drehung = 0;
  /** Die Maus nicht einfangen, auch wenn es eingestellt ist (Blick von oben, Eulenflug) */
  ohneFangen = false;
  aktiv = true; // false, solange ein Fenster offen ist
  touch = false;
  beiAktion: () => void = () => {};
  beiTaste: (code: string) => void = () => {};
  /** Kurzer Tipp oder Klick auf die Welt, ohne zu ziehen. doppelt: der zweite kurz darauf an derselben Stelle */
  beiTipp: (x: number, y: number, doppelt: boolean) => void = () => {};
  /** Von außen gelenkt (Hingehen nach einem Tipp): Ausschlag nach vorn und zur Seite, aus Sicht der Kamera */
  lenkung: { vor: number; seite: number; laufen: boolean } | null = null;
  /** Bewegt sich gerade jemand selbst: Tasten, Joystick oder Gamepad? */
  selbst = false;

  private tasten = new Set<string>();
  /** x0, y0, seit: wo und wann der Finger aufkam. zieht: Er ist weit genug gewandert, um den Blick zu drehen */
  private ziehen: { id: number; x: number; y: number; x0?: number; y0?: number; seit?: number; zieht?: boolean } | null = null;
  /** Wo der Zeiger zuletzt war, für das Tempo beim Loslassen */
  private spur: { t: number; x: number; y: number }[] = [];
  /** Nachgleiten nach dem Loslassen: Winkel je Sekunde */
  private schwungX = 0; private schwungY = 0; private schwungAb = 0;
  private zoomRest = 0; private letzterTipp = { t: 0, x: 0, y: 0 };
  /** Zweiter Finger neben dem Joystick: zusammen mit ziehen ändert er den Abstand der Kamera */
  private zweiter: { id: number; x: number; y: number } | null = null;
  private stick: { id: number; x: number; y: number; dx: number; dy: number; weit: boolean } | null = null;
  private sX = 0;
  private blickZeit = 0;
  private sY = 0;
  private sZoom = 0;
  private sDreh = 0;
  private sprungWunsch = false;
  private knopfHalten = false;
  private sprungKnopf = false;
  private ballKnopf = false;
  /** Balltaste seit dem letzten Bild gedrückt: auch ein ganz kurzer Tipp zählt */
  private ballWunsch = false;
  private padLaufFest = false;
  private padZeit = 0;
  private zeiger = false;
  private pad: boolean[] = [];
  private stickEl = document.getElementById('stick')!;

  constructor(private flaeche: HTMLElement) {
    this.touch = matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('touch', this.touch);

    addEventListener('keydown', (e) => {
      if (!this.aktiv || (e.target instanceof Element && e.target.closest('input, select, textarea'))) return;
      const aufKnopf = e.target instanceof HTMLButtonElement;
      if (aufKnopf && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Tab')) return;
      if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // preventDefault: Sonst landet das „e“ im ersten Feld der Aufgabe, die gerade aufgeht
        if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); this.beiAktion(); }
        else this.beiTaste(e.code);
        if (e.code === 'Space') this.sprungWunsch = true;
        if (e.code === 'KeyF') this.ballWunsch = true;
      }
      this.tasten.add(e.code);
      if (e.code.startsWith('Arrow') || e.code.startsWith('Page') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.tasten.delete(e.code));
    addEventListener('blur', () => this.loslassen());
    flaeche.addEventListener('pointerdown', (e) => this.runter(e));
    addEventListener('pointermove', (e) => this.bewegt(e));
    addEventListener('pointerup', (e) => this.hoch(e));
    addEventListener('pointercancel', (e) => this.hoch(e));
    // Mausrad und Trackpad: nach der Menge, nicht nach der Zahl der Ereignisse. Ein Rasterschritt am Rad sind rund 100, ein Trackpad schickt viele kleine Werte
    flaeche.addEventListener('wheel', (e) => { const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1); this.zoomRest = Math.max(-3, Math.min(3, this.zoomRest + Math.max(-160, Math.min(160, d)) * (e.ctrlKey ? 0.022 : 0.0058))); e.preventDefault(); }, { passive: false });
    flaeche.addEventListener('contextmenu', (e) => e.preventDefault());
    const knopf = (id: string, f: (an: boolean) => void) => {
      const k = document.getElementById(id)!;
      k.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.aktiv) f(true); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) k.addEventListener(n, () => f(false));
    };
    knopf('aktion', (an) => { this.knopfHalten = an; if (an) this.beiAktion(); });
    // Die Aufgabe geht schon beim Berühren auf. Ohne das hier träfe der nachgereichte Klick den Knopf, der dann unter dem Finger liegt („Prüfen“).
    for (const id of ['aktion', 'sprung', 'hocke', 'ballknopf']) document.getElementById(id)!.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); });
    // mit der Tastatur ausgelöst (Enter oder Leertaste auf dem Knopf)
    document.getElementById('aktion')!.addEventListener('click', (e) => { if (e.detail === 0 && this.aktiv) this.beiAktion(); });
    knopf('ballknopf', (an) => { this.ballKnopf = an; if (an) this.ballWunsch = true; });
    knopf('sprung', (an) => { this.sprungKnopf = an; if (an) this.sprungWunsch = true; });
  }

  private runter(e: PointerEvent) {
    if (!this.aktiv) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (e.pointerType !== 'mouse' && !this.touch) { this.touch = true; document.body.classList.add('touch'); }
    if (e.pointerType === 'mouse' && e.button === 0) this.zeiger = true;
    if (e.pointerType === 'mouse' && stand.einst.mausFangen && !this.ohneFangen && !document.pointerLockElement) { this.flaeche.requestPointerLock?.(); return; }
    const mitte = e.pointerType !== 'mouse' && !this.stick ? this.stickMitte(e) : null;
    if (mitte) {
      this.stick = { id: e.pointerId, x: mitte.x, y: mitte.y, dx: 0, dy: 0, weit: false };
      this.stickEl.classList.add('an');
      this.lenke(e);
    } else if (!this.ziehen) { this.ziehen = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, seit: e.timeStamp }; this.rechts = e.pointerType === 'mouse' && e.button === 2; this.proPunkt = e.pointerType === 'mouse' ? 0.005 : 0.0065; this.schwungX = this.schwungY = 0; this.spur = []; }
    else if (!this.zweiter && e.pointerType !== 'mouse') this.zweiter = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { this.flaeche.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
  }

  /** Der Joystick steht fest in der Ecke. Greifen kann man ihn auch knapp daneben, überall sonst dreht der Finger den Blick. */
  private stickMitte(e: PointerEvent): { x: number; y: number } | null {
    const r = this.stickEl.getBoundingClientRect();
    if (!r.width || document.body.classList.contains('von-oben')) return null; // ausgeblendet; beim Blick von oben gehört der ganze Schirm der Karte
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    return Math.hypot(e.clientX - x, e.clientY - y) < r.width / 2 + 30 ? { x, y } : null;
  }

  private lenke(e: PointerEvent) {
    const s = this.stick!, max = 50;
    let dx = e.clientX - s.x, dy = e.clientY - s.y;
    const l = Math.hypot(dx, dy);
    if (l > max) { dx *= max / l; dy *= max / l; }
    (this.stickEl.firstElementChild as HTMLElement).style.transform = `translate(${dx}px, ${dy}px)`;
    s.weit = l > (s.weit ? 62 : 70); // über den Rand hinausgezogen: laufen
    const ruhe = l < 7; // genau in der Mitte bleibt die Figur stehen
    s.dx = ruhe ? 0 : dx / max; s.dy = ruhe ? 0 : dy / max;
  }

  private bewegt(e: PointerEvent) {
    if (document.pointerLockElement && this.aktiv) { this.sX += e.movementX * 0.0025; this.sY += e.movementY * 0.0025; return; }
    if (this.stick && e.pointerId === this.stick.id) this.lenke(e);
    else if (this.ziehen && this.zweiter && (e.pointerId === this.ziehen.id || e.pointerId === this.zweiter.id)) {
      // Zwei Finger: Abstand der Kamera
      const p = e.pointerId === this.ziehen.id ? this.ziehen : this.zweiter, q = p === this.ziehen ? this.zweiter : this.ziehen;
      const vorher = Math.hypot(p.x - q.x, p.y - q.y), w = Math.atan2(p.y - q.y, p.x - q.x);
      p.x = e.clientX; p.y = e.clientY; const w2 = Math.atan2(p.y - q.y, p.x - q.x); if (vorher > 30) this.sDreh += Math.atan2(Math.sin(w2 - w), Math.cos(w2 - w));
      this.sZoom += (vorher - Math.hypot(p.x - q.x, p.y - q.y)) * 0.016;
    } else if (this.ziehen && e.pointerId === this.ziehen.id) {
      const z = this.ziehen, maus = e.pointerType === 'mouse', f = maus ? 0.005 : 0.0065;
      // Ein Tipp wackelt immer ein wenig: Erst ab ein paar Punkten dreht sich der Blick, dann aber ohne Ruck
      if (!z.zieht) { if (Math.hypot(e.clientX - (z.x0 ?? z.x), e.clientY - (z.y0 ?? z.y)) < (maus ? 4 : 8)) return; z.zieht = true; z.x = e.clientX; z.y = e.clientY; this.flaeche.classList.add('zieht'); }
      this.sX += (e.clientX - z.x) * f; this.sY += (e.clientY - z.y) * f; z.x = e.clientX; z.y = e.clientY;
      this.spur.push({ t: e.timeStamp, x: e.clientX * f, y: e.clientY * f }); if (this.spur.length > 12) this.spur.shift();
    }
  }

  private hoch(e: PointerEvent) {
    if (e.pointerType === 'mouse') this.zeiger = false;
    if (this.stick && e.pointerId === this.stick.id) this.stickWeg();
    if (this.zweiter && e.pointerId === this.zweiter.id) this.zweiter = null;
    else if (this.ziehen && e.pointerId === this.ziehen.id) {
      // Gezählt wird, wann der Finger wirklich aufkam, nicht wann ein langsames Gerät dazu kommt, es zu melden
      const z = this.ziehen, jetzt = e.timeStamp, maus = e.pointerType === 'mouse'; this.ziehen = this.zweiter && { ...this.zweiter, zieht: true }; const allein = !this.zweiter; this.zweiter = null; this.flaeche.classList.remove('zieht');
      if (!allein || e.type !== 'pointerup' || !this.aktiv) return;
      if (z.zieht) { // Schwung aus den letzten 90 ms; wer vor dem Loslassen stillhält, will genau dort bleiben
        const s = this.spur.filter((p) => jetzt - p.t < 90), a = s[0], b = s[s.length - 1];
        if (a && b && b.t - a.t > 12 && jetzt - b.t < 50 && !stand.einst.ruhig) { const g = 1000 / (b.t - a.t), m = (v: number, h: number) => Math.max(-h, Math.min(h, v)); this.schwungX = m((b.x - a.x) * g, 7); this.schwungY = m((b.y - a.y) * g, 3) * 0.6; this.schwungAb = maus ? 9 : 5.5; }
      } else if (z.seit && jetzt - z.seit < 350 && (e.button === 0 || !maus)) {
        const l = this.letzterTipp, doppelt = jetzt - l.t < 380 && Math.hypot(l.x - e.clientX, l.y - e.clientY) < 40; this.letzterTipp = { t: doppelt ? 0 : jetzt, x: e.clientX, y: e.clientY }; this.beiTipp(e.clientX, e.clientY, doppelt);
      }
    }
  }

  private stickWeg() {
    this.stick = null;
    this.stickEl.classList.remove('an');
    (this.stickEl.firstElementChild as HTMLElement).style.transform = '';
  }

  loslassen() {
    this.tasten.clear();
    this.stickWeg();
    this.ziehen = this.zweiter = null; this.schwungX = this.schwungY = this.zoomRest = 0; this.lenkung = null; this.flaeche.classList.remove('zieht'); this.zeiger = this.knopfHalten = this.sprungWunsch = this.sprungKnopf = this.ballKnopf = this.padLaufFest = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Gamepad: linker Stick geht (halber Ausschlag = langsam), rechter schaut, A springt, X handelt, B oder RT läuft,
   *  Druck auf den linken Stick läuft bis zum Loslassen, LB duckt, RB rollt, LT ist die Balltaste, das Steuerkreuz winkt, tanzt, jubelt und holt den Ball, Y öffnet das Kapselbuch, Start das Menü, Back die Karte. */
  private gamepad(): { x: number; y: number; lauf: boolean; hold: boolean; sprung: boolean; ball?: boolean } {
    const jetzt = performance.now(), dt = Math.min(0.1, (jetzt - (this.padZeit || jetzt)) / 1000); this.padZeit = jetzt;
    const alle = navigator.getGamepads?.() ?? [], g = alle.find((p) => p && p.connected && p.mapping === 'standard') ?? alle.find((p) => p && p.connected && p.axes.length >= 4 && p.buttons.length >= 10);
    if (!g) { this.padLaufFest = false; return { x: 0, y: 0, lauf: false, hold: false, sprung: false }; }
    // runde Totzone: schräge Richtungen bleiben gleich schnell, kleine Ausschläge sind fein dosierbar
    const stick = (x: number, y: number, tot: number): [number, number] => { const l = Math.hypot(x, y); if (l < tot) return [0, 0]; const m = Math.min(1, (l - tot) / (0.96 - tot)) / l; return [x * m, y * m]; };
    const knopf = (i: number) => g.buttons[i]?.pressed ?? false;
    const neu = (i: number) => knopf(i) && !this.pad[i];
    const [x, y] = stick(g.axes[0] ?? 0, g.axes[1] ?? 0, 0.16), [bx, by] = stick(g.axes[2] ?? 0, g.axes[3] ?? 0, 0.14);
    if (this.aktiv) {
      // Blick: je Sekunde, nicht je Bild; kleine Ausschläge langsam, volle schnell
      const kurve = (v: number) => v * (0.35 + 0.65 * Math.abs(v));
      this.sX += kurve(bx) * 2.9 * dt; this.sY += kurve(by) * 1.9 * dt;
      if (neu(0)) this.sprungWunsch = true;
      if (neu(2)) this.beiAktion();
      if (neu(3)) this.beiTaste('KeyJ');
      if (neu(4)) this.beiTaste('KeyX');
      if (neu(5)) this.beiTaste('KeyV');
      [12, 13, 14, 15].forEach((k, i) => { if (neu(k)) this.beiTaste(['Digit1', 'Digit6', 'Digit4', 'KeyB'][i]); });
      if (neu(8)) this.beiTaste('KeyM');
      if (neu(9)) this.beiTaste('Escape');
      if (neu(10)) this.padLaufFest = !this.padLaufFest;
    }
    if (!x && !y) this.padLaufFest = false;
    this.pad = g.buttons.map((b) => b.pressed);
    return { x, y, lauf: knopf(1) || (g.buttons[7]?.value ?? 0) > 0.35 || this.padLaufFest, hold: knopf(2), sprung: knopf(0), ball: (g.buttons[6]?.value ?? 0) > 0.35 };
  }

  /** Einmal pro Bild aufrufen. */
  lesen() {
    const k = (...c: string[]) => c.some((x) => this.tasten.has(x));
    const pad = this.gamepad();
    let vor = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0) - pad.y;
    let seite = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0) + pad.x;
    let laufen = k('ShiftLeft', 'ShiftRight') || pad.lauf;
    if (this.stick) { vor = -this.stick.dy; seite = this.stick.dx; laufen = this.stick.weit; }
    const an = this.aktiv; this.selbst = Math.abs(vor) + Math.abs(seite) > 0.05;
    if (!this.selbst && this.lenkung) { vor = this.lenkung.vor; seite = this.lenkung.seite; laufen = this.lenkung.laufen; }
    this.vor = an ? begrenzt(vor) : 0;
    this.seite = an ? begrenzt(seite) : 0;
    this.laufen = laufen;
    this.langsam = k('KeyC');
    this.springen = an && this.sprungWunsch;
    this.haltenOhneMaus = an && (k('KeyE', 'Space', 'Enter') || this.knopfHalten || pad.hold);
    this.sprungHalten = an && (k('Space') || this.sprungKnopf || pad.sprung);
    this.ballHalten = an && (k('KeyF') || this.ballKnopf || this.ballWunsch || !!pad.ball);
    this.halten = an && (k('KeyE', 'Space', 'Enter') || this.knopfHalten || pad.hold || this.zeiger);
    // Umsehen nur mit Tastatur: Q und R drehen, Bild auf und Bild ab neigen
    const jetzt = performance.now(), dt = Math.min(0.05, (jetzt - (this.blickZeit || jetzt)) / 1000); this.blickZeit = jetzt;
    this.sX += ((k('KeyR') ? 1 : 0) - (k('KeyQ') ? 1 : 0)) * 2.2 * dt; this.sY += ((k('PageDown') ? 1 : 0) - (k('PageUp') ? 1 : 0)) * 1.3 * dt;
    if (this.schwungX || this.schwungY) { const k = Math.exp(-dt * this.schwungAb); this.sX += this.schwungX * dt; this.sY += this.schwungY * dt; this.schwungX *= k; this.schwungY *= k; if (Math.abs(this.schwungX) + Math.abs(this.schwungY) < 0.03) this.schwungX = this.schwungY = 0; }
    if (this.zoomRest) { const z = this.zoomRest * (1 - Math.exp(-dt * 13)); this.zoomRest -= z; this.sZoom += z; if (Math.abs(this.zoomRest) < 0.004) this.zoomRest = 0; }
    this.drehung = an ? this.sDreh : 0; this.sDreh = 0;
    this.blickX = an ? this.sX : 0; this.blickY = an ? this.sY : 0; this.zoom = an ? this.sZoom : 0;
    this.sX = this.sY = this.sZoom = 0;
    this.sprungWunsch = this.ballWunsch = false;
  }
}

const begrenzt = (v: number) => Math.max(-1, Math.min(1, v));
