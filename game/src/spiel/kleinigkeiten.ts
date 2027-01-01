// Hunderte kleine Aktionen: Dinge anfassen, Leute ansprechen, Tiere, der Bus. Sie zählen nicht zur Geschichte
// und treten zurück, sobald etwas Wichtigeres in Reichweite ist. Texte und Zuordnung stehen in taten.ts.

import { schirm } from '../kern/schirm';
import { globus, wirfInTeich } from '../welt/dinge';
import * as THREE from 'three';
import { l, sprache } from '../i18n';
import { speichere, stand, jahreszeit } from '../kern/stand';
import { laut } from '../kern/ton';
import type { Spieler } from '../spieler';
import { el } from '../ui/dom';
import type { Welt } from '../welt';
import { raumBei } from '../welt';
import { augenhoehe, blickZu, dreheZu, rede, springe, winke, zeige, type Figur } from '../welt/figur2';
import { redeZu } from '../welt/lippen';
import { SCHWAERME } from '../welt/leben';
import { merke, sitzplatz, STELLEN, type Stelle } from '../welt/stellen';
import { LEUTE, ORTE, TATEN, VONSELBST, type Zeile } from './taten';

const T = (z: Zeile) => l({ de: z[0], en: z[1] });
export interface Kleines { id: string; p: THREE.Vector3; h: number; d: number; wert: number; text: string; f: () => void }
interface Kandidat { id: string; s?: Stelle; f?: Figur; halt?: (s: number) => void; p: THREE.Vector3; h: number; r: number; art: string }

// ---------- Teilchen: kleine Bildchen, je Sorte ein Netz ----------
type Sorte = 'tropfen' | 'blatt' | 'schnee' | 'kreide' | 'dampf' | 'note' | 'herz' | 'funke' | 'papier' | 'stern';
const MAX = 48;
const SORTEN: Record<Sorte, { g: number; fall: number; auf: number; weit: number; dauer: number; mal: (c: CanvasRenderingContext2D) => void }> = {
  tropfen: { g: 0.05, fall: 6, auf: 1.5, weit: 0.6, dauer: 0.8, mal: (c) => punkt(c, '#cfe9f7', 22) },
  blatt: { g: 0.13, fall: 0.5, auf: 0.1, weit: 0.5, dauer: 3.2, mal: (c) => { c.fillStyle = '#b98a3a'; c.beginPath(); c.ellipse(32, 32, 26, 12, 0.7, 0, 7); c.fill(); } },
  schnee: { g: 0.09, fall: 2.4, auf: 0.2, weit: 0.6, dauer: 1.6, mal: (c) => punkt(c, '#ffffff', 28) },
  kreide: { g: 0.05, fall: 0.7, auf: 0.1, weit: 0.25, dauer: 1.4, mal: (c) => punkt(c, '#f4f1e8', 26) },
  dampf: { g: 0.26, fall: -0.25, auf: 0.35, weit: 0.12, dauer: 1.9, mal: (c) => punkt(c, 'rgba(255,255,255,.5)', 32) },
  note: { g: 0.17, fall: -0.15, auf: 0.6, weit: 0.45, dauer: 1.8, mal: (c) => { c.fillStyle = '#17324a'; c.font = '56px serif'; c.fillText('♪', 16, 50); } },
  herz: { g: 0.14, fall: -0.1, auf: 0.5, weit: 0.25, dauer: 1.6, mal: (c) => { c.fillStyle = '#d8434e'; c.beginPath(); c.moveTo(32, 56); c.bezierCurveTo(-10, 26, 14, 2, 32, 20); c.bezierCurveTo(50, 2, 74, 26, 32, 56); c.fill(); } },
  funke: { g: 0.05, fall: 2, auf: 0.8, weit: 0.6, dauer: 0.6, mal: (c) => punkt(c, '#ffe29a', 28) },
  papier: { g: 0.12, fall: 0.8, auf: 0.6, weit: 0.6, dauer: 2, mal: (c) => { c.fillStyle = '#fbf8ef'; c.fillRect(14, 8, 36, 48); } },
  stern: { g: 0.09, fall: 1.2, auf: 1.5, weit: 0.9, dauer: 1.3, mal: (c) => { c.fillStyle = '#f5c13c'; c.translate(32, 32); c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 30, w = (i * Math.PI) / 5; c.lineTo(Math.sin(w) * r, -Math.cos(w) * r); } c.fill(); } },
};
function punkt(c: CanvasRenderingContext2D, f: string, r: number) { const g = c.createRadialGradient(32, 32, 0, 32, 32, r); g.addColorStop(0, f); g.addColorStop(0.55, f); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
function flaeche(b: number, h: number, mal: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement('canvas'); k.width = b; k.height = h; mal(k.getContext('2d')!);
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
}

class Teilchen {
  private netze = new Map<Sorte, { n: THREE.Points; v: Float32Array; rest: Float32Array; nr: number }>();
  constructor(private szene: THREE.Scene) {}
  streue(s: Sorte, o: THREE.Vector3, n: number, breit = 0.12) {
    const S = SORTEN[s]; let e = this.netze.get(s);
    if (!e) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3).fill(-999), 3));
      const m = new THREE.PointsMaterial({ map: flaeche(64, 64, S.mal), size: S.g, transparent: true, depthWrite: false, alphaTest: 0.02 });
      e = { n: new THREE.Points(g, m), v: new Float32Array(MAX * 3), rest: new Float32Array(MAX), nr: 0 }; e.n.frustumCulled = false; e.n.name = 'teilchen'; this.szene.add(e.n); this.netze.set(s, e);
    }
    const p = e.n.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const k = e.nr++ % MAX, w = Math.random() * 6.283, r = Math.random();
      p.setXYZ(k, o.x + Math.cos(w) * r * breit, o.y + (Math.random() - 0.5) * breit, o.z + Math.sin(w) * r * breit);
      e.v[k * 3] = Math.cos(w) * S.weit * r; e.v[k * 3 + 1] = S.auf * (0.5 + Math.random() * 0.7); e.v[k * 3 + 2] = Math.sin(w) * S.weit * r; e.rest[k] = S.dauer * (0.6 + Math.random() * 0.4);
    }
  }
  update(dt: number) {
    for (const [s, e] of this.netze) {
      const p = e.n.geometry.getAttribute('position') as THREE.BufferAttribute, S = SORTEN[s]; let lebt = 0;
      for (let k = 0; k < MAX; k++) {
        if (e.rest[k] <= 0) continue;
        e.rest[k] -= dt; if (e.rest[k] <= 0) { p.setY(k, -999); continue; }
        lebt++; e.v[k * 3 + 1] -= S.fall * dt; if (s === 'blatt') e.v[k * 3 + 1] = Math.max(-0.8, e.v[k * 3 + 1]);
        const taumel = s === 'blatt' || s === 'papier' ? Math.sin(e.rest[k] * 5 + k) * 0.5 : 0;
        p.setXYZ(k, p.getX(k) + (e.v[k * 3] + taumel) * dt, p.getY(k) + e.v[k * 3 + 1] * dt, p.getZ(k) + e.v[k * 3 + 2] * dt);
      }
      e.n.visible = lebt > 0; if (lebt) p.needsUpdate = true;
    }
  }
}

interface Flug { n: THREE.Object3D; v: THREE.Vector3; boden: number; rest: number; prall: number; dreh: number; ziel?: THREE.Vector3; t?: number; da?: () => void }
interface Blase { e: HTMLElement; p: () => THREE.Vector3; rest: number; f?: Figur }

export class Kleinigkeiten {
  /** Wackeln der Kamera (Meter), klingt ab */
  wackelt = 0;
  private teilchen: Teilchen;
  private fluege: Flug[] = []; private blasen: Blase[] = []; private spaeter: { t: number; f: () => void }[] = [];
  private zaehler = new Map<string, number>(); private offen = new Set<Stelle>(); private bilder = new Map<Stelle, THREE.Mesh>();
  private vorhaenge: { s: Stelle; ziel: number; ist: number }[] = [];
  private pos = new THREE.Vector3(); private sperre = 0; private ruf = 0; private kand: Kandidat[] = []; private kandZeit = 0; private personAktion = new Map<string, number>();
  private ballGeo?: THREE.SphereGeometry; private besetzt: () => THREE.Vector3[];

  constructor(private szene: THREE.Scene, private welt: Welt, private spieler: Spieler, private kamera: THREE.PerspectiveCamera, private huelle: HTMLElement, besetzt: () => THREE.Vector3[], private zaehlt: (art: string, ding: string, neueArt: boolean) => void) {
    this.teilchen = new Teilchen(szene); this.besetzt = besetzt;
    const k = welt.leben.katzeOrt; merke('katze', k.x, 0, k.z, 0.45); for (const [x, z] of SCHWAERME) merke('kraehen', x, 0, z, 0.35);
    welt.leben.verkehr.beiFall = (f, ort, d) => {
      if (d > 45 || !this.aktiv) return;
      const kopf = () => this.v1.copy(ort).setY(3.2);
      if (f === 'haelt') { if (d < 25) { laut.zisch(); this.sage(VONSELBST.haelt, f, kopf); } return; }
      if (f === 'vorbei') { this.sage(VONSELBST.vorbei, f, kopf); return; }
      if (f === 'zurueck') { for (let i = 0; i < 4; i++) this.nach(i * 0.7, () => laut.piep()); this.sage(VONSELBST.zurueck, f, kopf); return; }
      if (f === 'wartet') { laut.hupeKurz(); this.sage(VONSELBST.wartet, f, kopf); return; }
      laut.bremse(); laut.hupe(); this.wackelt = 0.05; this.nach(0.5, () => this.sage(VONSELBST[f], f, kopf));
    };
    welt.leben.beiSchwarm = (p) => { if (!this.aktiv || p.distanceTo(this.pos) > 12) return; laut.fluegel(); laut.kraechz(); const o = p.clone().setY(1); this.sage(VONSELBST.schwarm, 'schwarm', () => o); };
  }
  aktiv = false;
  private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3();
  private nach(t: number, f: () => void) { this.spaeter.push({ t, f }); }

  // ---------- Suchen ----------
  /** Leute und Dinge in der Nähe; die Liste wird fünfmal in der Sekunde erneuert */
  private sammle() {
    const p = this.pos, raum = raumBei(p.x, p.y + 0.5, p.z); this.kand.length = 0;
    const leute = this.besetzt();
    for (const s of STELLEN) {
      const dx = s.x - p.x, dz = s.z - p.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7 || Math.abs(s.y - p.y) > 1.3) continue;
      const t = TATEN[s.art]; if (!t) continue;
      const d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - 0.35) / d;
      if (raumBei(p.x + dx * k, s.y + 0.5, p.z + dz * k) !== raum) continue;
      if (/^sitz|^stufe|sessel|sofa|tribuene/.test(s.art) && leute.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 0.7 && Math.abs(q.y - s.y) < 1.5)) continue;
      this.kand.push({ id: `klein:${s.art}:${s.x.toFixed(1)}:${s.z.toFixed(1)}`, s, p: new THREE.Vector3(s.x, s.y, s.z), h: s.h, r: t.r ?? 1.3, art: s.art });
    }
    for (const q of this.welt.leben.personen) { const o = q.f.gruppe.position; if (q.f.gruppe.visible && Math.hypot(o.x - p.x, o.z - p.z) < 7 && Math.abs(o.y - p.y) < 1.4) this.kand.push({ id: `klein:${q.id}`, f: q.f, halt: q.halt, p: o, h: 1.8, r: q.eilig ? 2.1 : 1.9, art: 'person' }); }
  }
  private text(k: Kandidat) {
    if (k.f) return T(LEUTE[this.leutNr(k.id)].name);
    const t = TATEN[k.art]; return T(t.name2 && this.offen.has(k.s!) ? t.name2 : t.name);
  }
  private leutNr(id: string) { let n = this.personAktion.get(id); if (n === undefined) { n = [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % LEUTE.length; this.personAktion.set(id, n); } return n; }

  suche(vx: number, vz: number, vorher: string): Kleines | null {
    if (this.spieler.sitz) return this.spieler.sitz.seit < 0.4 ? null : { id: 'klein:auf', p: this.pos, h: 1.1, d: 0, wert: 0, text: l({ de: 'Aufstehen', en: 'Stand up' }), f: () => this.spieler.stehAuf() };
    if (this.spieler.wand) return { id: 'klein:los', p: this.pos, h: 1.1, d: 0, wert: 0, text: l({ de: 'Loslassen', en: 'Let go' }), f: () => this.spieler.beende() };
    if (this.sperre > 0) return null;
    let best: Kandidat | null = null, wert = Infinity, bd = 0;
    for (const k of this.kand) {
      const d = Math.hypot(k.p.x - this.pos.x, k.p.z - this.pos.z); if (d >= k.r) continue;
      const c = d < 0.45 ? 1 : ((k.p.x - this.pos.x) * vx + (k.p.z - this.pos.z) * vz) / d; if (c < 0.1) continue;
      const w = (d / Math.max(1, k.r * 0.6)) * (1.6 - c) * (k.id === vorher ? 0.75 : 1) * (/^sitz$/.test(k.art) ? 1.25 : 1);
      if (w < wert) { wert = w; best = k; bd = d; }
    }
    if (!best) return null;
    const k = best; return { id: k.id, p: k.p, h: k.h, d: bd, wert, text: this.text(k), f: () => this.tu(k) };
  }
  /** Genau dieses Ding benutzen, falls es in Reichweite ist (nach einem Tipp darauf) */
  tuEs(id: string): boolean { const k = this.kand.find((x) => x.id === id && Math.hypot(x.p.x - this.pos.x, x.p.z - this.pos.z) < x.r + 0.5); if (k) this.tu(k); return !!k; }
  /** Kleine Punkte in der Nähe, die nächsten zuerst */
  punkte(): Kandidat[] { return this.spieler.sitz ? [] : this.kand.filter((k) => Math.hypot(k.p.x - this.pos.x, k.p.z - this.pos.z) < k.r + 1.6).slice(0, 8); }

  // ---------- Tun ----------
  private naechste(id: string, n: number) {
    // zuerst, was man noch nicht kennt, danach der Reihe nach
    for (let i = 0; i < n; i++) if (!stand.klein.includes(`${id}.${i}`)) return i;
    const k = (this.zaehler.get(id) ?? -1) + 1; this.zaehler.set(id, k); return k % n;
  }
  private entdecke(id: string) {
    if (stand.klein.includes(id)) return;
    stand.klein.push(id); speichere();
  }
  /** Für Pausenaufträge und Raumzähler (auftraege.ts); f trägt die Entdeckung ein */
  private melde(art: string, ding: string, f: () => void) { const neu = !stand.klein.some((k) => k.startsWith(`${art}.`)); f(); this.zaehlt(art, ding, neu); }
  private sage(z: Zeile[], id: string, p: () => THREE.Vector3, f?: Figur, ersatz: Record<string, string> = {}, nr = this.naechste(id, z.length)) {
    this.entdecke(`${id}.${nr}`);
    let s = T(z[nr]); for (const [a, b] of Object.entries(ersatz)) s = s.replace(`{${a}}`, b);
    this.blase(s, p, f); return nr;
  }
  blase(text: string, p: () => THREE.Vector3, f?: Figur) {
    for (const b of this.blasen) if (f ? b.f === f : !b.f) b.rest = Math.min(b.rest, 0.01);
    while (this.blasen.length > 2) this.blasen.shift()!.e.remove();
    const e = el('div', 'blase', text); this.huelle.append(e); document.getElementById('ansage')!.textContent = text;
    this.blasen.push({ e, p, rest: 1.9 + text.length * 0.05, f }); if (f) { rede(f, true); const r = f.rede = redeZu(text); this.nach(r.dauer + 0.15, () => { if (f.rede === r) { rede(f, false); f.rede = undefined; } }); }
  }
  private kopf = (f: Figur) => () => this.v2.copy(f.gruppe.position).setY(f.gruppe.position.y + (f.sitzt ? 1.75 : augenhoehe(f) + 0.33));
  private fx(s: string | undefined, o: THREE.Vector3) {
    for (const w of (s ?? '').split(' ').filter(Boolean)) { const [n, z] = w.split(':'); if (z) this.teilchen.streue(n as Sorte, o, +z); else (laut as unknown as Record<string, () => void>)[n]?.(); }
  }
  private hin(o: THREE.Vector3) { this.spieler.drehe(Math.atan2(o.x - this.pos.x, o.z - this.pos.z) + Math.PI); }

  private tu(k: Kandidat) {
    this.sperre = 0.45; const ich = this.spieler.figur, mk = this.kopf(ich);
    if (k.f) { this.person(k); return; }
    const s = k.s!, t = TATEN[k.art], o = new THREE.Vector3(s.x, s.y + s.h, s.z), auf = this.offen.has(s);
    if (Math.hypot(s.x - this.pos.x, s.z - this.pos.z) > 0.3) this.hin(o);
    const ersatz: Record<string, string> = { zeit: new Date().toLocaleTimeString(sprache() === 'de' ? 'de-AT' : 'en-GB', { hour: '2-digit', minute: '2-digit' }), ort: T(ORTE[Math.floor(Math.random() * ORTE.length)]) };
    const nr = this.naechste(k.art, t.z.length); let warte = 0.25, fx = t.fx;
    switch (t.tu) {
      case 'sitz': this.setze(s); break;
      case 'sitzTief': this.spieler.setzeDich(s.x - Math.sin(s.n) * 0.13, s.y, s.z - Math.cos(s.n) * 0.13, s.n, 0.37, 0.37); break;
      case 'stufe': this.spieler.setzeDich(s.x, s.y, s.z, s.n, 0.71, 0.35); break;
      case 'vorhang': {
        const zu = auf; for (const q of STELLEN) if (q.art === 'vorhang' && Math.sign(q.x) === Math.sign(s.x)) { if (zu) this.offen.delete(q); else this.offen.add(q); let v = this.vorhaenge.find((a) => a.s === q); if (!v) this.vorhaenge.push(v = { s: q, ziel: 1, ist: 1 }); v.ziel = zu ? 1 : 0.2; }
        if (!zu) this.nach(1.2, () => laut.applaus()); zeige(ich); break;
      }
      case 'tafel': if (auf) { this.offen.delete(s); this.bilder.get(s)!.visible = false; fx = 'rascheln kreide:16'; } else { this.offen.add(s); this.zeichne(s); } zeige(ich); break;
      case 'buch': this.zeigeDing(new THREE.BoxGeometry(0.15, 0.22, 0.035), [0xa8443a, 0x2f6f8f, 0x4c7a4a, 0xc79a3a][nr % 4], o); break;
      case 'essen': ich.winkt = 0.9; this.teilchen.streue('kreide', mk().clone().setY(mk().y - 0.45), 6); break;
      case 'rede': case 'jubel': winke(ich, 2.4); for (const p of this.nahe(12)) winke(p, 1.6 + Math.random()); if (t.tu === 'jubel') springe(ich); break;
      case 'rufen': for (const p of this.nahe(16)) { blickZu(p, this.pos.clone().setY(this.pos.y + 1.5)); this.nach(2.5, () => blickZu(p, null)); } break;
      case 'springen': springe(ich); break;
      case 'klettern': if (!this.spieler.klettere()) springe(ich); break;
      case 'schuss': this.ball(o, 0.11, 0xf5f5f0, new THREE.Vector3(s.x + (Math.random() - 0.5) * s.g * 0.6, 0.4 + Math.random() * 1.1, s.z), 17, () => { laut.klatsch(); if (nr !== 2) { laut.applaus(); winke(ich, 1.6); } }); warte = 0.9; break;
      case 'korb': this.ball(o, 0.12, 0xc8692c, this.korbOrt(s, nr === 2), 7.4, () => { if (nr === 2) laut.metall(); else { laut.stoff(); winke(ich, 1.4); } }); warte = 1.1; break;
      case 'schneeball': this.ball(o, 0.06, 0xffffff, o, 11, (z) => { laut.schnee(); this.teilchen.streue('schnee', z, 18); }, true); warte = 0.6; break;
      case 'wurfKuebel': this.ball(o, 0.045, 0xf3efe4, new THREE.Vector3(s.x, 0.85, s.z), 3.6, () => laut.klopf(1), true); warte = 0.6; break;
      case 'wuzzler': this.nach(0.35, () => { laut.tritt(); if (nr !== 2) this.nach(0.25, () => laut.applaus()); }); break;
      case 'baum': { const w = jahreszeit() === 'winter', krone = new THREE.Vector3(s.x, 3.1, s.z); this.teilchen.streue(w ? 'schnee' : 'blatt', krone, w ? 34 : 14, 1.6); break; }
      case 'beet': if (jahreszeit() === 'winter') { this.fx('schnee schnee:12', o); this.melde(k.art, k.id, () => this.entdecke(`hochbeet.${nr}`)); this.blase(l({ de: 'Alles zugeschneit. Darunter schläft der Garten.', en: 'All snowed in. The garden is asleep underneath.' }), mk, ich); return; } break;
      case 'globus': globus.tempo = 1.1 + Math.random() * 0.5; zeige(ich); break;
      case 'teich': wirfInTeich(); break;
      case 'zeigen': case 'tuer': case 'uhr': zeige(ich); if (t.tu === 'tuer') warte = 0.8; break;
      case 'bus': winke(ich, 2.4); this.welt.leben.verkehr.winken(); break;
      case 'katze': this.welt.leben.streichle(5); if (nr % 2) this.nach(0.7, () => laut.miau()); break;
      case 'kruemel': this.welt.leben.fuettere(o); this.teilchen.streue('kreide', o, 14, 1.2); break;
      case 'rutsche': { const x = s.x + 1.6; this.spieler.rutsche([new THREE.Vector3(x + 0.6, 0.95, s.z), new THREE.Vector3(x + 3.7, -0.45, s.z), new THREE.Vector3(x + 4.5, -0.5, s.z)], 1.7); break; }
    }
    if (t.tu !== 'schuss' && t.tu !== 'korb' && !/^sitz|^stufe|^klettern/.test(t.tu ?? '') && !ich.winkt) zeige(ich);
    this.fx(fx, o);
    this.nach(warte, () => this.melde(k.art, k.id, () => this.sage(t.z, k.art, mk, ich, ersatz, nr)));
  }
  private setze(s: Stelle) { const p = sitzplatz(s); this.spieler.setzeDich(p.x, s.y, p.z, s.n, p.g); this.spieler.figur.sofa = s.art === 'sofa'; }
  private korbOrt(s: Stelle, daneben: boolean) { const d = Math.atan2(this.pos.x - s.x, this.pos.z - s.z); return new THREE.Vector3(s.x + Math.sin(d) * (daneben ? 0.2 : 0.35), 3.05, s.z + Math.cos(d) * (daneben ? 0.2 : 0.35)); }
  private nahe(r: number) { return this.welt.leben.personen.filter((q) => q.f.gruppe.visible && q.f.gruppe.position.distanceTo(this.pos) < r).map((q) => q.f); }

  private person(k: Kandidat) {
    const f = k.f!, ich = this.spieler.figur, i = this.leutNr(k.id), a = LEUTE[i], mitte = new THREE.Vector3().addVectors(this.pos, k.p).multiplyScalar(0.5); mitte.y = this.pos.y + 1.45;
    k.halt!(4); this.hin(k.p); const auge = this.kopf(ich)().clone(); blickZu(f, auge); this.nach(3.6, () => blickZu(f, null)); if (!f.sitzt) for (let n = 0; n < 12; n++) this.nach(n / 30, () => dreheZu(f, this.pos, 0.3));
    let nr = this.naechste(a.id, a.z.length), warte = 0.7;
    if (a.tu === 'winken') { winke(ich, 1.3); this.nach(0.5, () => winke(f, 1.8)); }
    else if (a.tu === 'highfive') { winke(ich, 0.9); winke(f, 0.9); this.nach(0.35, () => this.fx(a.fx, mitte)); }
    else if (a.tu === 'zeigen') { zeige(ich); this.nach(0.7, () => zeige(f)); }
    else if (a.tu === 'schnick') {
      const H = ['✊', '✌', '✋'], m = Math.floor(Math.random() * 3); // nr 0: die andere Person gewinnt, 1: gleich, 2: ich
      const x = nr === 0 ? (m + 2) % 3 : nr === 1 ? m : (m + 1) % 3; zeige(ich); zeige(f); this.blase(H[m], this.kopf(ich), ich); this.blase(H[x], this.kopf(f), f); warte = 1.5;
    } else { zeige(ich); if (a.tu === 'lachen') this.nach(0.9, () => { laut.plopp(); }); }
    if (a.fx && a.tu !== 'highfive') this.fx(a.fx, mitte);
    this.nach(warte, () => this.melde('person', k.id, () => this.sage(a.z, a.id, this.kopf(f), f, {}, nr)));
    this.personAktion.set(k.id, (i + 1) % LEUTE.length); // beim nächsten Mal etwas anderes
  }

  /** Kreidezeichnung auf der Tafel */
  private zeichne(s: Stelle) {
    let m = this.bilder.get(s); const farbe = s.art === 'tafel' ? '#f3f0e4' : '#1f4f8f', nr = Math.floor(Math.random() * 5);
    const tex = flaeche(512, 320, (c) => {
      c.strokeStyle = c.fillStyle = farbe; c.lineWidth = 7; c.lineCap = c.lineJoin = 'round'; const zug = (p: number[][]) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x + Math.random() * 5, y + Math.random() * 5) : c.moveTo(x, y))); c.stroke(); }, kreis = (x: number, y: number, r: number, a = 0, e = 6.4) => { c.beginPath(); c.arc(x, y, r, a, e); c.stroke(); };
      if (nr === 0) { kreis(256, 160, 110); kreis(216, 130, 9); kreis(296, 130, 9); kreis(256, 165, 62, 0.3, 2.85); }
      if (nr === 1) { zug([[120, 270], [120, 140], [256, 50], [392, 140], [392, 270], [120, 270]]); zug([[225, 270], [225, 195], [285, 195], [285, 270]]); kreis(440, 60, 28); for (let i = 0; i < 8; i++) zug([[440 + Math.cos(i * 0.785) * 38, 60 + Math.sin(i * 0.785) * 38], [440 + Math.cos(i * 0.785) * 54, 60 + Math.sin(i * 0.785) * 54]]); }
      if (nr === 2) { c.font = '700 78px "Atkinson Hyperlegible", sans-serif'; c.fillText(l({ de: 'Ich war', en: 'I was' }), 110, 135); c.fillText(l({ de: 'hier!', en: 'here!' }), 160, 225); zug([[110, 260], [240, 250], [400, 262]]); }
      if (nr === 3) { kreis(256, 175, 80); zug([[190, 125], [180, 55], [235, 100]]); zug([[322, 125], [332, 55], [277, 100]]); kreis(228, 160, 7); kreis(284, 160, 7); for (const q of [-1, 1]) for (const y of [185, 200]) zug([[256 + q * 30, y], [256 + q * 130, y + (y - 192) * 2]]); }
      if (nr === 4) { c.font = '64px "Atkinson Hyperlegible", sans-serif'; c.fillText('a² + b² = c²', 80, 110); zug([[150, 270], [350, 270], [350, 150], [150, 270]]); }
    });
    if (!m) { m = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.7), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); const r = s.g * 0.31; m.position.set(s.x + Math.sin(s.n) * 0.125 + Math.cos(s.n) * r, s.y + 1.42, s.z + Math.cos(s.n) * 0.125 - Math.sin(s.n) * r); // rechts auf der Tafel, links steht meistens schon etwas
      m.rotation.y = s.n; m.name = 'zeichnung'; this.szene.add(m); this.bilder.set(s, m); }
    const mat = m.material as THREE.MeshBasicMaterial; mat.map?.dispose(); mat.map = tex; mat.needsUpdate = true; m.visible = true;
  }
  private zeigeDing(g: THREE.BufferGeometry, farbe: number, von: THREE.Vector3) {
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: farbe })); this.szene.add(m); m.position.copy(von);
    const ziel = new THREE.Vector3(this.pos.x + (von.x - this.pos.x) * 0.45, this.pos.y + 1.2, this.pos.z + (von.z - this.pos.z) * 0.45);
    this.fluege.push({ n: m, v: new THREE.Vector3(), boden: -99, rest: 2.6, prall: 0, dreh: 0, ziel, t: 0 });
  }
  /** Wirft oder schießt einen Ball im Bogen zum Ziel; danach springt er noch ein wenig */
  private ball(_o: THREE.Vector3, r: number, farbe: number, ziel: THREE.Vector3, tempo: number, da: (z: THREE.Vector3) => void, zerfaellt = false) {
    this.ballGeo ??= new THREE.SphereGeometry(1, 18, 14); const m = new THREE.Mesh(this.ballGeo, new THREE.MeshLambertMaterial({ color: farbe })); m.scale.setScalar(r); m.castShadow = true; this.szene.add(m);
    const w = Math.atan2(ziel.x - this.pos.x, ziel.z - this.pos.z), hoch = r > 0.115 || r < 0.1 ? 1.5 : 0.12; m.position.set(this.pos.x + Math.sin(w) * 0.45, this.pos.y + hoch, this.pos.z + Math.cos(w) * 0.45);
    const t = Math.max(0.28, m.position.distanceTo(ziel) / tempo), v = new THREE.Vector3().subVectors(ziel, m.position).divideScalar(t); v.y += 4.9 * t;
    if (hoch > 1) winke(this.spieler.figur, 0.5); const z = ziel.clone();
    this.fluege.push({ n: m, v, boden: this.pos.y + r, rest: zerfaellt ? t : t + 2.6, prall: 0.55, dreh: 9, t: t, da: () => da(z) });
  }

  // ---------- Bild für Bild ----------
  update(dt: number, pos: THREE.Vector3, aktiv: boolean) {
    this.pos.copy(pos); this.aktiv = aktiv; this.sperre -= dt; this.ruf -= dt; this.kandZeit -= dt;
    for (const e of [...this.spaeter]) if ((e.t -= dt) <= 0) { this.spaeter.splice(this.spaeter.indexOf(e), 1); e.f(); }
    if (aktiv && this.kandZeit <= 0) { this.kandZeit = 0.2; this.sammle(); this.rempelt(); }
    this.teilchen.update(dt);
    for (const v of this.vorhaenge) {
      if (Math.abs(v.ziel - v.ist) < 0.002) continue;
      v.ist += THREE.MathUtils.clamp((v.ziel - v.ist) * 3, -0.75, 0.75) * dt; const n = v.s.netz!; n.scale.set(v.ist, 1, 1 + (1 - v.ist) * 1.1); n.updateMatrix(); n.updateMatrixWorld(true);
      n.userData.sperre.setCollisionGroups(v.ist < 0.6 ? 0 : (n.userData.gruppe ??= n.userData.sperre.collisionGroups()));
    }
    for (const f of [...this.fluege]) {
      f.rest -= dt;
      if (f.ziel) { f.t! += dt; f.n.position.lerp(f.ziel, 1 - Math.exp(-dt * 7)); f.n.rotation.y += dt * 1.6; f.n.scale.setScalar(Math.min(1, f.rest * 4)); }
      else {
        f.v.y -= 9.8 * dt; f.n.position.addScaledVector(f.v, dt); f.n.rotation.x += f.dreh * dt;
        if (f.da && (f.t! -= dt) <= 0) { f.da(); f.da = undefined; f.v.multiplyScalar(0.15); f.v.y = 0; }
        if (f.n.position.y < f.boden && f.v.y < 0) { f.n.position.y = f.boden; f.v.y *= -f.prall; f.v.x *= 0.75; f.v.z *= 0.75; f.dreh *= 0.7; }
      }
      if (f.rest <= 0) { this.szene.remove(f.n); ((f.n as THREE.Mesh).material as THREE.Material).dispose(); this.fluege.splice(this.fluege.indexOf(f), 1); }
    }
  }
  /** Wer an anderen vorbeirennt, bekommt etwas zu hören */
  private rempelt() {
    if (this.ruf > 0 || this.spieler.geschwindigkeit < 5.2) return;
    const k = this.kand.find((q) => q.f && Math.hypot(q.p.x - this.pos.x, q.p.z - this.pos.z) < 1.25); if (!k) return;
    this.ruf = 9; k.halt!(1.2); this.sage(VONSELBST.gerannt, 'gerannt', this.kopf(k.f!), k.f);
  }
  /** Nach der Kamera: Sprechblasen an ihren Platz, Wackeln */
  zeichne2d(dt: number, ruhig: boolean) {
    if (this.wackelt > 0.001 && !ruhig) { for (const a of ['x', 'y', 'z'] as const) this.kamera.position[a] += (Math.random() - 0.5) * this.wackelt; }
    this.wackelt *= Math.exp(-dt * 4);
    const kn = this.blasen.length ? document.querySelector('#aktion.an.welt')?.getBoundingClientRect() : undefined; // nicht unter dem Knopf verschwinden
    for (const b of [...this.blasen]) {
      b.rest -= dt; if (b.rest <= 0) { b.e.remove(); this.blasen.splice(this.blasen.indexOf(b), 1); continue; }
      const p = b.p(), v = this.v1.copy(p).applyMatrix4(this.kamera.matrixWorldInverse), hinten = v.z > -0.3; v.applyMatrix4(this.kamera.projectionMatrix);
      const x = THREE.MathUtils.clamp((v.x + 1) / 2, 0.14, 0.86) * schirm.b, y0 = THREE.MathUtils.clamp((1 - v.y) / 2, 0.12, 0.8) * schirm.h;
      const y = kn && Math.abs(x - kn.x - kn.width / 2) < 90 + kn.width / 2 && y0 > kn.top - 10 && y0 < kn.bottom + 62 ? kn.top - 12 : y0;
      b.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; b.e.style.opacity = hinten || !this.aktiv ? '0' : String(Math.min(1, b.rest * 4));
    }
  }
}
