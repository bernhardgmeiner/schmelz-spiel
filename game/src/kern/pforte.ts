// Die Pforte vor der Grafikkarte. Ein Grafikprogramm zu übersetzen dauert je nach Gerät Hundertstel bis ganze Sekunden. Zeichnet man etwas,
// dessen Programm noch nicht fertig ist, steht die ganze Seite so lange still. Darum gilt hier: Was noch kein fertiges Programm hat, fehlt für
// einen Moment im Bild. Es kommt auf eine Wunschliste, wird nebenher in kleinen Losen übersetzt und erscheint, sobald es so weit ist.
import * as THREE from 'three';
import { auspacken, pflegeLager, platz, zeigtBild } from './bilderlager';

interface Programm { program: WebGLProgram; isReady?: () => boolean }
interface Wunsch { m: THREE.Material; o: THREE.Object3D; flaeche: number; nr: number }
type Gemerkt = THREE.Material & { __pforte?: number; __bilder?: number; __gesehen?: number };

/** Welche Fassung eines Materials braucht dieses Ding? Je Fassung ein Bit: Instanzen, eigene Farben je Instanz, Gelenke */
const fassung = (o: THREE.Object3D) => 1 << (((o as THREE.InstancedMesh).isInstancedMesh ? 1 : 0) | ((o as THREE.InstancedMesh).instanceColor ? 2 : 0) | ((o as THREE.SkinnedMesh).isSkinnedMesh ? 4 : 0));

const BILDER = ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'aoMap', 'alphaMap'];
export class Pforte {
  /** Strenge: 'zu' lässt nur Fertiges durch, 'offen' zeichnet alles sofort (für Prüfungen und feste Aufnahmen) */
  an = true;
  /** Hinter dem Ladebild darf jedes Bild beliebig viele neue Programme zum ersten Mal benutzen, im Spiel nur eines */
  imSpiel = false;
  /** So viele Dinge fehlten im letzten Bild, weil ihr Programm noch nicht fertig war */
  ausgelassen = 0;
  /** Läuft gerade eine Aufnahme (Spiegelbild eines Raums)? Dann zählt sie mit, damit ein lückenhaftes Bild wiederholt wird */
  luecken = 0;
  /** Für Nebenaufnahmen: Was sein Bild nicht oben hat, fehlt einfach, ohne es anzufordern oder mitzuzählen. ohneBild sagt, ob das vorkam */
  genuegsam = false; ohneBild = false;
  /** Gleitendes Mittel der Bildzeit über 24 ms */
  get langsam() { return this.mittel > 24; }
  private mittel = 16;
  private wuensche = new Map<THREE.Material, Map<number, Wunsch>>();
  private bekannt = new WeakSet<Programm>();
  private los: { p: Programm; zaun: WebGLSync | null; seit: number }[] = [];
  private fertig = new WeakSet<Programm>();
  private neuImBild = 0; private zuletztNeu = 0; private ruhig = 0; private nr = 0; private sammeln = false;
  private readonly parallel: boolean; private readonly gl: WebGL2RenderingContext;
  /** So viele Übersetzungen gleichzeitig: höchstens die halben Rechenkerne, sonst kommt die Seite selbst nicht mehr dran */
  private readonly gleichzeitig = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) >> 1));
  private readonly v = new THREE.Vector3();

  constructor(private r: THREE.WebGLRenderer, private szene: THREE.Scene, private kamera: THREE.PerspectiveCamera, private ziel: () => THREE.WebGLRenderTarget | null) {
    this.gl = r.getContext() as WebGL2RenderingContext; this.parallel = !!this.gl.getExtension('KHR_parallel_shader_compile');
    const roh = r.renderBufferDirect.bind(r);
    r.renderBufferDirect = (k, s, g, m, o, gr) => { if ((s as unknown) !== this.szene || (this.genuegsam || ((m as Gemerkt).__gesehen = this.zeit), this.an ? this.darf(m, o) : this.bilderDa(m, o))) roh(k, s, g, m, o, gr); };
  }

  /** Alles zu einem Material neu prüfen, etwa wenn sich sein Programm geändert hat */
  private darf(m: Gemerkt, o: THREE.Object3D): boolean {
    if (m.__bilder !== this.runde && !this.sammeln && !this.bilderDa(m, o)) { if (this.genuegsam) { this.ohneBild = true; return false; } this.ausgelassen++; this.luecken++; return false; }
    const f = fassung(o); if (((m.__pforte ?? 0) & f) && !this.sammeln) return true;
    const e = this.r.properties.get(m) as { currentProgram?: Programm; __gemeldet?: number }, p = e.currentProgram;
    if (p && ((e.__gemeldet ?? 0) & f) && this.istFertig(p)) {
      if (this.sammeln) return false;
      if (this.bekannt.has(p)) { m.__pforte = (m.__pforte ?? 0) | f; return true; }
      // Das erste Zeichnen mit einem Programm kostet selbst noch Zeit: im Spiel eines je Bild, und nur nach ein paar ruhigen Bildern
      if (!this.imSpiel || (!this.neuImBild && (this.ruhig >= 3 || performance.now() - this.zuletztNeu > 350))) { this.neuImBild++; this.zuletztNeu = performance.now(); this.bekannt.add(p); m.__pforte = (m.__pforte ?? 0) | f; return true; }
    } else if (!((e.__gemeldet ?? 0) & f)) this.wuensche_(m, o, f);
    this.ausgelassen++; this.luecken++; return false;
  }
  private wuensche_(m: THREE.Material, o: THREE.Object3D, f: number) {
    let l = this.wuensche.get(m); if (!l) this.wuensche.set(m, (l = new Map()));
    const w = l.get(f), a = this.groesse(o); if (!w) l.set(f, { m, o, flaeche: a, nr: this.nr++ }); else if (a > w.flaeche) { w.flaeche = a; w.o = o; }
  }
  /** Wie groß steht das Ding im Bild? Ungefährer Anteil an der Bildhöhe, damit Großes zuerst drankommt */
  private groesse(o: THREE.Object3D): number {
    const g = (o as THREE.Mesh).geometry; if (!g) return 0; if (!g.boundingSphere) g.computeBoundingSphere();
    const b = g.boundingSphere!; if (!(b.radius > 0)) return 0; if ((o as THREE.InstancedMesh).isInstancedMesh) return 1;
    const s = o.matrixWorld.getMaxScaleOnAxis(), d = this.v.copy(b.center).applyMatrix4(o.matrixWorld).distanceTo(this.kamera.position);
    return Math.min(4, (b.radius * s) / Math.max(0.5, d - b.radius * s * 0.5));
  }
  private istFertig(p: Programm): boolean {
    if (this.fertig.has(p)) return true;
    const l = this.los.find((x) => x.p === p); if (!l) { if (this.parallel && p.isReady && !p.isReady()) return false; this.fertig.add(p); return true; }
    return false;
  }
  /** Läuft noch etwas? */
  get offen() { return this.wuensche.size + this.los.length; }
  get wartend() { return this.wuensche.size; }

  /** Einmal je Bild, außerhalb des Zeichnens: nachsehen, was fertig ist, und das Nächste in Auftrag geben. ms: Abstand zum letzten Bild */
  pflege(ms = 0, mindest = 0): void {
    if (ms > 0 && ms < 1000) this.mittel += (ms - this.mittel) * 0.08;
    this.ausgelassen = 0; if (this.neuImBild || ms > 40) this.ruhig = 0; else this.ruhig++; this.neuImBild = 0;
    const gl = this.gl, jetzt = performance.now(); this.zeit = jetzt; if (!this.los.length && pflegeLager()) this.runde++;
    // Ohne die Meldung „fertig übersetzt“ hilft ein Zaun: Ist die Grafikkarte daran vorbei, hat sie auch das Übersetzen hinter sich
    this.los = this.los.filter((x) => { const da = jetzt - x.seit > 20000 || (this.parallel ? !x.p.isReady || x.p.isReady() : !x.zaun || gl.getSyncParameter(x.zaun, gl.SYNC_STATUS) === gl.SIGNALED); if (da) { if (x.zaun) gl.deleteSync(x.zaun); this.fertig.add(x.p); } return !da; });
    if (this.holen.size) {
      const t0 = performance.now(); let n = 0; for (const [t] of [...this.holen].sort((a, b) => b[1] - a[1])) { this.r.initTexture(t); if (++n >= 2 || performance.now() - t0 > 3) break; }
      this.holen.clear(); // was noch fehlt und zu sehen ist, meldet sich beim nächsten Zeichnen wieder. Sonst kämen zuerst die Bilder vom vorigen Ort
    }
    else if (this.imSpiel && this.ruhig > 4 && !this.los.length) this.textur();
    if (!this.wuensche.size || this.los.length >= this.gleichzeitig) return;
    const l: Wunsch[] = []; for (const x of this.wuensche.values()) for (const w of x.values()) if (w.flaeche >= mindest) l.push(w);
    // Vorrat für später hat Zeit: eines nach dem anderen, und nur wenn es gerade ruhig läuft
    if (this.imSpiel && l.length && !l.some((w) => w.flaeche > 0)) { if (this.ruhig < 12 || this.los.length) return; l.length = 1; }
    if (l.length) this.melde(l.sort((a, b) => b.flaeche - a.flaeche || a.nr - b.nr));
  }
  /** Gibt die Programme der Reihe nach in Auftrag, bis genug gleichzeitig laufen oder das Anmelden selbst zu lange dauert */
  private melde(l: Wunsch[]) {
    const r = this.r, liste = r.info.programs as unknown as Programm[], schon = new Set(liste), t = performance.now(), frei = this.gleichzeitig - this.los.length, davor = r.getRenderTarget();
    const gruppe = new THREE.Object3D();
    gruppe.traverse = (f) => {
      for (const w of l) {
        if (liste.length - schon.size >= frei || performance.now() - t > (this.imSpiel ? 5 : 30)) break;
        const o = w.o as THREE.Mesh, alt = o.material; f2(o, w.m, f, alt); const e = r.properties.get(w.m) as { __gemeldet?: number }, b = fassung(w.o); e.__gemeldet = (e.__gemeldet ?? 0) | b;
        const q = this.wuensche.get(w.m)!; q.delete(b); if (!q.size) this.wuensche.delete(w.m);
      }
    };
    r.setRenderTarget(this.ziel()); r.compile(gruppe, this.kamera, this.szene); r.setRenderTarget(davor);
    const neu = liste.filter((p) => !schon.has(p)); if (!neu.length) return;
    const zaun = () => (this.parallel ? null : this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); for (const p of neu) this.los.push({ p, zaun: zaun(), seit: performance.now() }); this.gl.flush();
  }

  /** Fehlende Bilder auf dem, was gerade gezeichnet wird, mit ihrer Größe am Schirm */
  private holen = new Map<THREE.Texture, number>();
  /** Steigt, sobald Bilder aus dem Speicher geflogen sind: Dann prüft jedes Material neu, ob seine noch da sind */
  private runde = 1; private zeit = 0;
  /** Betritt man einen Raum voller Plakate, wären bis zu 26 Bilder auf einmal hochzuladen, ein halber Atemzug Stillstand. Darum fehlt ein Plakat, bis sein Bild oben ist, und je Bild kommen höchstens zwei dran */
  private bilderDa(m: Gemerkt, o: THREE.Object3D): boolean {
    if (m.__bilder === this.runde) return true;
    if (this.genuegsam) return BILDER.every((n) => { const t = (m as unknown as Record<string, THREE.Texture | null | undefined>)[n]; return !t?.isTexture || (t as THREE.DataArrayTexture).isDataArrayTexture || t.isRenderTargetTexture || !t.version || !!(this.r.properties.get(t) as { __webglTexture?: unknown }).__webglTexture; });
    let da = true, alle = true; for (const n of BILDER) { const t = (m as unknown as Record<string, THREE.Texture | null | undefined>)[n]; if (!t?.isTexture || (t as THREE.DataArrayTexture).isDataArrayTexture || t.isRenderTargetTexture || !t.version) continue; zeigtBild(t, m); if ((this.r.properties.get(t) as { __webglTexture?: unknown }).__webglTexture) continue; if (!auspacken(t)) da = false; else if (this.an && this.imSpiel) { this.holen.set(t, Math.max(this.holen.get(t) ?? 0, this.groesse(o))); da = false; } else alle = false; }
    if (da && alle) m.__bilder = this.runde; return da;
  }
  private texte: THREE.Texture[] = []; private texteAb = 0;
  /** Bilder auf Wänden, Tafeln und Böden in der Umgebung schon hochladen, bevor man davorsteht. Eines je ruhigem Bild */
  private textur() {
    const jetzt = performance.now(), oben = (t: THREE.Texture) => !!(this.r.properties.get(t) as { __webglTexture?: unknown }).__webglTexture;
    if (!this.texte.length) {
      if (jetzt < this.texteAb) return; this.texteAb = jetzt + 3000; const k = this.kamera.position, S = new Map<THREE.Texture, number>();
      this.szene.traverse((o) => { const x = (o as THREE.Mesh).material, g = (o as THREE.Mesh).geometry; if (!x || !g?.boundingSphere) return; const d = this.v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).distanceTo(k) - g.boundingSphere.radius; if (!(d < 26)) return; for (const m of Array.isArray(x) ? x : [x]) for (const n of BILDER) { const t = (m as unknown as Record<string, THREE.Texture | null>)[n]; if (t?.isTexture && t.version > 0 && !(t as { isRenderTargetTexture?: boolean }).isRenderTargetTexture && t.image && !oben(t)) { zeigtBild(t, m); S.set(t, Math.min(d, S.get(t) ?? 99)); } } });
      this.texte = [...S].sort((a, b) => b[1] - a[1]).map(([t]) => t); return; // das Nächste zuletzt, denn abgeholt wird von hinten
    }
    if (!platz()) { this.texte.length = 0; return; }
    const t = this.texte.pop()!; if (!oben(t) && auspacken(t)) this.r.initTexture(t);
  }

  /** Alles Sichtbare anmelden, ohne es zu zeichnen. ab: nur was mindestens so groß im Bild steht, gilt als nötig */
  sammle(zeichne: () => void) { this.sammeln = true; try { zeichne(); } finally { this.sammeln = false; this.ausgelassen = 0; } }
  /** Wartet, bis alles Nötige übersetzt ist. ab: kleinere Dinge dürfen später kommen */
  async warte(ab: number, melde?: (anteil: number) => void) {
    const noetig = () => { let n = 0; for (const x of this.wuensche.values()) for (const w of x.values()) if (w.flaeche >= ab) n++; return n; }, ende = performance.now() + 40000; let meist = 1;
    for (;;) {
      this.pflege(0, ab); const n = noetig() + this.los.length; meist = Math.max(meist, n); melde?.(1 - n / meist);
      if (!n || performance.now() > ende) return;
      await new Promise((f) => setTimeout(f, 12));
    }
  }
  /** Meldet an, was irgendwo in der Welt noch kommen kann, auch wenn es gerade nicht zu sehen ist. Läuft in ruhigen Momenten ab */
  vorrat(wurzel: THREE.Object3D) {
    wurzel.traverse((o) => { const x = (o as THREE.Mesh).material; if (!x) return; for (const m of Array.isArray(x) ? x : [x]) { const e = this.r.properties.get(m) as { __gemeldet?: number }, f = fassung(o); if (!((e.__gemeldet ?? 0) & f) && !this.wuensche.get(m)?.has(f)) { let l = this.wuensche.get(m); if (!l) this.wuensche.set(m, (l = new Map())); l.set(f, { m, o, flaeche: 0, nr: this.nr++ }); } } });
  }
}
/** Ein Ding kann mehrere Materialien tragen: für das Anmelden nur das gewünschte zeigen */
function f2(o: THREE.Mesh, m: THREE.Material, f: (o: THREE.Object3D) => void, alt: THREE.Material | THREE.Material[]) {
  if (!Array.isArray(alt)) { f(o); return; }
  o.material = m; f(o); o.material = alt;
}
