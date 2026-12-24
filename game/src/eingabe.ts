// Tastatur, Maus, Touch und Gamepad. Liefert pro Bild Bewegung und Blickänderung.

import { stand } from './kern/stand';

export class Eingabe {
  vor = 0;
  seite = 0;
  laufen = false;
  springen = false;
  /** gedrückte Aktion (für Minispiele): wahr, solange gehalten */
  halten = false;
  /** wie halten, aber ohne Maustaste: Die dreht in der Uni-Runde den Blick */
  haltenOhneMaus = false;
  blickX = 0;
  blickY = 0;
  zoom = 0;
  aktiv = true; // false, solange ein Fenster offen ist
  touch = false;
  beiAktion: () => void = () => {};
  beiTaste: (code: string) => void = () => {};

  private tasten = new Set<string>();
  private ziehen: { id: number; x: number; y: number } | null = null;
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private sX = 0;
  private sY = 0;
  private sZoom = 0;
  private sprungWunsch = false;
  private knopfHalten = false;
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
      }
      this.tasten.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.tasten.delete(e.code));
    addEventListener('blur', () => this.loslassen());
    flaeche.addEventListener('pointerdown', (e) => this.runter(e));
    addEventListener('pointermove', (e) => this.bewegt(e));
    addEventListener('pointerup', (e) => this.hoch(e));
    addEventListener('pointercancel', (e) => this.hoch(e));
    flaeche.addEventListener('wheel', (e) => { this.sZoom += Math.sign(e.deltaY) * 0.5; e.preventDefault(); }, { passive: false });
    flaeche.addEventListener('contextmenu', (e) => e.preventDefault());
    const knopf = (id: string, f: (an: boolean) => void) => {
      const k = document.getElementById(id)!;
      k.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.aktiv) f(true); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) k.addEventListener(n, () => f(false));
    };
    knopf('aktion', (an) => { this.knopfHalten = an; if (an) this.beiAktion(); });
    // mit der Tastatur ausgelöst (Enter oder Leertaste auf dem Knopf)
    document.getElementById('aktion')!.addEventListener('click', (e) => { if (e.detail === 0 && this.aktiv) this.beiAktion(); });
    knopf('sprung', (an) => { if (an) this.sprungWunsch = true; });
  }

  private runter(e: PointerEvent) {
    if (!this.aktiv) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (e.pointerType !== 'mouse' && !this.touch) { this.touch = true; document.body.classList.add('touch'); }
    if (e.pointerType === 'mouse' && e.button === 0) this.zeiger = true;
    if (e.pointerType === 'mouse' && stand.einst.mausFangen && !document.pointerLockElement) { this.flaeche.requestPointerLock?.(); return; }
    const mitte = e.pointerType !== 'mouse' && !this.stick ? this.stickMitte(e) : null;
    if (mitte) {
      this.stick = { id: e.pointerId, x: mitte.x, y: mitte.y, dx: 0, dy: 0 };
      this.stickEl.classList.add('an');
      this.lenke(e);
    } else if (!this.ziehen) this.ziehen = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { this.flaeche.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
  }

  /** Der Joystick steht fest in der Ecke. Greifen kann man ihn auch knapp daneben, überall sonst dreht der Finger den Blick. */
  private stickMitte(e: PointerEvent): { x: number; y: number } | null {
    const r = this.stickEl.getBoundingClientRect();
    if (!r.width) return null; // ausgeblendet
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    return Math.hypot(e.clientX - x, e.clientY - y) < r.width / 2 + 30 ? { x, y } : null;
  }

  private lenke(e: PointerEvent) {
    const s = this.stick!, max = 50;
    let dx = e.clientX - s.x, dy = e.clientY - s.y;
    const l = Math.hypot(dx, dy);
    if (l > max) { dx *= max / l; dy *= max / l; }
    (this.stickEl.firstElementChild as HTMLElement).style.transform = `translate(${dx}px, ${dy}px)`;
    const ruhe = l < 7; // genau in der Mitte bleibt die Figur stehen
    s.dx = ruhe ? 0 : dx / max; s.dy = ruhe ? 0 : dy / max;
  }

  private bewegt(e: PointerEvent) {
    if (document.pointerLockElement && this.aktiv) { this.sX += e.movementX * 0.0025; this.sY += e.movementY * 0.0025; return; }
    if (this.stick && e.pointerId === this.stick.id) this.lenke(e);
    else if (this.ziehen && e.pointerId === this.ziehen.id) {
      const f = e.pointerType === 'mouse' ? 0.005 : 0.0065;
      this.sX += (e.clientX - this.ziehen.x) * f; this.sY += (e.clientY - this.ziehen.y) * f;
      this.ziehen.x = e.clientX; this.ziehen.y = e.clientY;
    }
  }

  private hoch(e: PointerEvent) {
    if (e.pointerType === 'mouse') this.zeiger = false;
    if (this.stick && e.pointerId === this.stick.id) this.stickWeg();
    if (this.ziehen && e.pointerId === this.ziehen.id) this.ziehen = null;
  }

  private stickWeg() {
    this.stick = null;
    this.stickEl.classList.remove('an');
    (this.stickEl.firstElementChild as HTMLElement).style.transform = '';
  }

  loslassen() {
    this.tasten.clear();
    this.stickWeg();
    this.ziehen = null; this.zeiger = this.knopfHalten = this.sprungWunsch = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private gamepad(): { x: number; y: number; lauf: boolean; hold: boolean } {
    const g = navigator.getGamepads?.().find((p) => p && p.connected && p.mapping === 'standard');
    if (!g) return { x: 0, y: 0, lauf: false, hold: false };
    const tot = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
    const knopf = (i: number) => g.buttons[i]?.pressed ?? false;
    const neu = (i: number) => knopf(i) && !this.pad[i];
    if (this.aktiv) {
      this.sX += tot(g.axes[2]) * 0.045; this.sY += tot(g.axes[3]) * 0.03;
      if (neu(0)) this.sprungWunsch = true;
      if (neu(2)) this.beiAktion();
      if (neu(8)) this.beiTaste('KeyM');
      if (neu(9)) this.beiTaste('Escape');
    }
    this.pad = g.buttons.map((b) => b.pressed);
    return { x: tot(g.axes[0]), y: tot(g.axes[1]), lauf: knopf(7) || knopf(10), hold: knopf(2) };
  }

  /** Einmal pro Bild aufrufen. */
  lesen() {
    const k = (...c: string[]) => c.some((x) => this.tasten.has(x));
    const pad = this.gamepad();
    let vor = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0) - pad.y;
    let seite = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0) + pad.x;
    let laufen = k('ShiftLeft', 'ShiftRight') || pad.lauf;
    if (this.stick) { vor = -this.stick.dy; seite = this.stick.dx; laufen = Math.hypot(vor, seite) > 0.92; }
    const an = this.aktiv;
    this.vor = an ? begrenzt(vor) : 0;
    this.seite = an ? begrenzt(seite) : 0;
    this.laufen = laufen;
    this.springen = an && this.sprungWunsch;
    this.haltenOhneMaus = an && (k('KeyE', 'Space', 'Enter') || this.knopfHalten || pad.hold);
    this.halten = this.haltenOhneMaus || (an && this.zeiger);
    this.blickX = an ? this.sX : 0; this.blickY = an ? this.sY : 0; this.zoom = an ? this.sZoom : 0;
    this.sX = this.sY = this.sZoom = 0;
    this.sprungWunsch = false;
  }
}

const begrenzt = (v: number) => Math.max(-1, Math.min(1, v));
