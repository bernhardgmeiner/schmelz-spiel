// Hauptprogramm: lädt Welt und Aufgaben, verbindet Steuerung, Geschichte und Oberfläche.

import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { zeigeAufgabe } from './aufgaben/ansicht';
import { mitStand, standAus } from './aufgaben/adresse';
import { aufgabenFuerPaket, ladeAufgaben, ladeDialoge, ladeEinstellungen, ladeEntwurf, PROBE, type Aufgabe, type DialogSchritt } from './aufgaben/daten';
import { spielbar } from './aufgaben/sheet';
import { fuerStufe, hatStufen } from './aufgaben/stufe';
import { Eingabe } from './eingabe';
import { Fortschritt, type Abzeichen } from './fortschritt';
import { liesSpielCode, spielCode, uebernimmStand } from './mitnehmen';
import { beiSprachwechsel, l, setzeSprache, sprache, t } from './i18n';
import { freierOrt, imRundgang, neuesAbenteuer, rundgang, setzeSpeicherFehler, speichere, speicherGeht, stand, standFuerQuest, uebernimmTab } from './kern/stand';
import { klang, setzeInnen, setzeRaum, tonStart } from './kern/ton';
import { ABEND, GEWAEHLT } from './kern/stueck';
import { Abend, ABEND_AUFGABEN, ABEND_START } from './spiel/abend';
import { Nachlass } from './spiel/nachlass';
import { auftragHier, auftragStand, auftragTat } from './spiel/auftraege';
import { Hingehen } from './spiel/hingehen';
import { Ueberblick } from './spiel/ueberblick';
import { Eulenflug, HEIM } from './spiel/eulenflug';
import { Kamerafahrt } from './kern/fahrt';
import { Kleinigkeiten } from './spiel/kleinigkeiten';
import { Koennen } from './spiel/koennen';
import { Geschichte, SEITEN, type Kapselsicht } from './spiel/geschichte';
import type { Ding } from './spiel/kapsel';
import { NAME } from './name';
import { paketName } from './paketname';
import { questFertig, questKaputt, questStart, questLaden, type GeladeneQuest } from './spiel/quest';
import { Minispiele, SPIELNAMEN } from './spiel/minispiele';
import { BEREICHE, bereichBei, BRANDL_ORTE, istInnen, ortImLink, PUNKTE, type Charakter, type P3 } from './spiel/orte';
import { animiere, animiereCharaktere, baueCharaktere, bauePunkte, baueStationen, baueTafeln, DACHRUNDE, Funde, Kapsel, setzeStatus, stelleFigur, tauscheAufgaben, verteile, type Bewohner, type Punkt, type Station } from './spiel/stationen';
import { verteileQuest } from './spiel/verteilen';
import { Wegsuche, type Wegstueck } from './spiel/wege';
import { Spieler } from './spieler';
import { el, fensterOffen, knopf, meldung, oeffneFenster, setzeFensterWechsel, symbol } from './ui/dom';
import { Fotomodus } from './ui/foto';
import { setzeGespraechKamera } from './ui/gespraech';
import { ABENTEUER, kacheln, zeigeAuswahl, type Auswahl } from './ui/abenteuer';
import { plaudere } from './ui/rundgang';
import { buchName, figurOffen, stufeOffen, zeigeCode, zeigeEinstellungen, zeigeFigur, zeigeHilfe, zeigeJournal, zeigeKarte, zeigeMenue, zeigeMitnehmen, zeigeTafel, zeigeVorSeiten, type Spielsicht } from './ui/seiten';
import { FILTER_KAMERA } from './welt/bauer';
import { baueWelt, type Welt } from './welt';
import { DACH_Y, stockwerk } from './welt/masse';
import { bildketteMoeglich, bildtonEinrichten, Nach } from './welt/nach';
import { SICHT } from './welt/sicht';
import { aufsetzer, augenhoehe, blickZu, figurenEingesetzt, figurenVorladen, raeumeSicht, setzeAnprobe, setzeFigurenStufe, winke } from './welt/figur2';
import { kuerzeNaechste } from './welt/figur';
import { Winterspur } from './welt/winterspur';
import { aufWiese } from './welt/umgebung';
import { matrizen } from './welt/matrizen';
import { halb, klasse, schirm, stil } from './kern/schirm';
import { Automatik, Bildtakt, SPROSSEN } from './kern/bildtakt';
import { lagerGrenze, lagerStand } from './kern/bilderlager';
import { haeppchen, luft as atme } from './kern/luft';
import { Pforte } from './kern/pforte';
import { speicherAnmelden } from './kern/zweitbesuch';
import { abbruchErkennen, setzeLader } from './kern/speicher';
import { oberflaechenSchaerfe, programmeFertig, schattenFilter, verfeinereStoffe } from './welt/stoffe';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** Wo ein neues Spiel beginnt */
/** Das erste Bild: weit genug weg, dass Himmel, Bäume und die ganze Schule zu sehen sind */
const ANFANG: { ort: P3; blick: number } = ABEND ? ABEND_START : { ort: [5, 0.1, -25], blick: 2.75 };
let paket = GEWAEHLT || 'abenteuer';
/** Grundeinstellung: Der Startbildschirm lädt zum freien Herumgehen ein, die Abenteuer stehen daneben. Quests und Adressen mit ?paket= haben ihren eigenen. */
let freiStart = !GEWAEHLT, questGeprueft = false;
/** Ort aus dem Link („#ort=bibliothek“): Dort beginnt das freie Herumgehen. Läuft das Spiel schon, führt ein neuer Link gleich hin */
let linkOrt = GEWAEHLT ? null : ortImLink(location.hash);
addEventListener('hashchange', () => { const b = GEWAEHLT ? null : ortImLink(location.hash); if (!b) return; if (gestartet && imRundgang() && spielBereit() && !mini.laeuft) { reise(b.reise, b.blick); ohneOrtLink(); } else if (!gestartet) { linkOrt = b; if (spieler) baueStart(); } });
const ohneOrtLink = () => { linkOrt = null; if (ortImLink(location.hash)) history.replaceState(history.state, '', location.href.replace(/#.*$/, '')); };
const adresse = (p: string) => { const u = new URL(location.href); if (p) u.searchParams.set('paket', p); else u.searchParams.delete('paket'); return u.href; };

// ---------- Grafik ----------
const TOUCH = matchMedia('(pointer: coarse)').matches;
/** Hat das Gerät die Seite beim letzten Mal abgebrochen (zu wenig Speicher, Grafik überlastet), geht es eine Stufe niedriger weiter */
let nachAbbruch = false, stufe = 1;
/** Grafikstufe für den nächsten Start nach einem Abbruch. s: Stufe, bei der es passiert ist (0 bis 2) */
const schone = (s: number) => { stand.einst.qualitaet = s > 1 ? 'mittel' : 'niedrig'; stand.einst.bildrate = 'auto'; speichere(); };
/** Nach einem Abbruch oder auf Geräten mit sehr wenig Speicher bleiben auf „Niedrig“ alle außer der Spielfigur beim einfachen Baukasten. Gilt, bis jemand die Grafik selbst umstellt */
const SPARSAM = 'schmelz:sparsam', sparsamMerken = (an: boolean) => { try { if (an) localStorage.setItem(SPARSAM, '1'); else localStorage.removeItem(SPARSAM); } catch { /* ohne Merker */ } };
const geraetArm = () => { let m = false; try { m = localStorage.getItem(SPARSAM) === '1'; } catch { /* ohne Merker */ } return m || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2; };
const stufeJetzt = () => ({ auto: TOUCH ? 1 : 2, niedrig: 0, mittel: 1, hoch: 2 })[stand.einst.qualitaet];
{
  const { qualitaet, bildrate } = stand.einst, s = abbruchErkennen(stufeJetzt, () => { if (nachAbbruch) { nachAbbruch = false; sparsamMerken(false); Object.assign(stand.einst, { qualitaet, bildrate }); speichere(); if (welt) waehleStufe(); } });
  if (s) { nachAbbruch = true; schone(s); sparsamMerken(true); }
}
let renderer: THREE.WebGLRenderer;
try {
  // Kanten glättet die Bildkette selbst. Die eingebaute Glättung bekommt nur, wer direkt zeichnet: Start in der niedrigen Stufe oder ein Gerät ohne Gleitkomma-Bilder.
  renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('welt'), antialias: stand.einst.qualitaet === 'niedrig' || !bildketteMoeglich(), powerPreference: 'high-performance' });
} catch (e) {
  document.body.classList.add('lade-fehler'); $('start-meldung').textContent = t().fehlerGrafik;
  throw e;
}
// Der Browser kann dem Spiel die Grafik entziehen (Treiber startet neu, Tablet im Hintergrund). Danach fehlen alle beim Laden
// gerechneten Texturen und die Welt bliebe schwarz: Hinweis zeigen und an derselben Stelle neu laden.
let grafikWeg = false;
{
  const NEU = 'schmelz-grafik-neu', laden = () => { try { sessionStorage.setItem(NEU, String(Date.now())); } catch { /* ohne Merker */ } location.reload(); };
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); if (grafikWeg) return; grafikWeg = true;
    if (!document.hidden) { schone(stufeJetzt()); sparsamMerken(true); } // mit derselben Last käme derselbe Abbruch wieder
    try { if (gestartet) { const p = spieler.position, f = (x: number) => Math.round(x * 100) / 100; stand.ort = [f(p.x), f(p.y + 0.05), f(p.z), f(spieler.gierwinkel)]; speichere(); } } catch { /* Stand bleibt, wie er zuletzt gespeichert wurde */ }
    const d = document.createElement('div'), k = document.createElement('button'), p = document.createElement('p');
    d.setAttribute('role', 'alertdialog'); d.style.cssText = 'position:fixed;inset:0;z-index:999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;background:rgba(16,22,34,.92);color:#fff;font:600 18px/1.45 system-ui,sans-serif;text-align:center';
    p.textContent = t().grafikWeg; p.style.cssText = 'max-width:30em;margin:0';
    k.textContent = t().neuLaden; k.style.cssText = 'font:inherit;padding:12px 26px;border:0;border-radius:10px;background:#f2a23a;color:#1b1b1b;cursor:pointer'; k.onclick = laden;
    d.append(p, k); document.body.append(d); k.focus();
  });
  // Kommt die Grafik von selbst zurück, lädt das Spiel gleich neu; höchstens einmal je halber Minute, damit ein kaputter Treiber keine Endlosschleife auslöst
  renderer.domElement.addEventListener('webglcontextrestored', () => { let zuletzt = 0; try { zuletzt = +(sessionStorage.getItem(NEU) ?? 0); } catch { /* ohne Merker */ } if (Date.now() - zuletzt > 30000) laden(); });
}
schattenFilter();
// Die Fehlerprüfung der Grafikprogramme hält beim Laden sekundenlang auf und nützt nur beim Entwickeln
renderer.debug.checkShaderErrors = import.meta.env.DEV;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
bildtonEinrichten(renderer);
setzeLader((t) => renderer.initTexture(t));
const szene = new THREE.Scene();
const kamera = new THREE.PerspectiveCamera(56, 1, 0.1, 1000);
// Alles, was die Szene auf den Bildschirm zeichnet (auch der Fotomodus), läuft durch die Bildkette
const zeichne = renderer.render.bind(renderer);
const nach = new Nach(renderer, zeichne);
const pforte = new Pforte(renderer, szene, kamera, () => nach.szenenziel);
szene.matrixWorldAutoUpdate = false; // siehe matrizen.ts
renderer.render = (s, k) => (s === szene && matrizen(szene), s === szene && renderer.getRenderTarget() === null ? nach.render(s, k) : zeichne(s, k));

/** Die feinen Oberflächen kommen erst im Spiel, ein Bild nach dem anderen. Schwache Geräte und Datensparer bleiben bei den kleinen */
function feineStoffe() {
  if (!gestartet || stufe < 1) { setTimeout(feineStoffe, 2000); return; }
  if (geraetArm() || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  void verfeinereStoffe(async () => { do await new Promise((r) => setTimeout(r, 120)); while (document.hidden || fahrt.laeuft || stufe < 1 || pforte.offen || pforte.ausgelassen); }); // eines nach dem anderen: erst die Programme, dann die feinen Bilder
}
const STUFEN = [{ px: 0.75, schatten: 1024 }, { px: 1, schatten: 1024 }, { px: 1.6, schatten: 2048 }];
/** Anteil der Auflösung, mit dem die Bildkette die Szene rechnet (je Kante). Die zeitliche Glättung rechnet daraus über mehrere Bilder ein volles Bild hoch. */
const MASSSTAB = TOUCH ? [1, 0.75, 0.75] : [1, 0.75, 0.7], FLAECHE_MAX = [Infinity, 1.33e6, 1.7e6];
/** Handys haben kleine, sehr dichte Schirme: Dort zählt die Zahl der Bildpunkte (FLAECHE_MAX), nicht das Vielfache der Seitengröße. Sonst wird ein winziges Bild auf das Dreifache gezogen und die Kanten werden zu Treppen */
if (TOUCH) { STUFEN[0].px = 1.25; STUFEN[1].px = 2; STUFEN[2].px = 2.5; }
/** Automatik: Anteil der Auflösung, passt sich laufend der Bildrate an */
let dichte = 1;
function setzeStufe(n: number, detail: number = n) {
  stufe = n; setzeFigurenStufe(n, geraetArm()); nach.stufe = n;
  welt?.spiegelung(n > 0); welt?.detail(detail);
  welt?.himmel.schatten(STUFEN[n].schatten, n < 1);
  if (welt) oberflaechenSchaerfe(renderer, n);
}
const takt = new Bildtakt(), automatik = new Automatik(takt, ({ sprosse, dichte: d }, neu) => { if (neu) setzeStufe(SPROSSEN[sprosse].stufe, SPROSSEN[sprosse].detail); setzeDichte(d); }, () => {
  // Auch eine fest gewählte Stufe darf das Gerät nicht lahmlegen: einmal hinunter, mit Ansage
  const q = stand.einst.qualitaet; if (q === 'auto' || (q === 'niedrig' && stand.einst.bildrate !== '60')) return;
  schone(stufeJetzt()); waehleStufe();
  meldung(l({ de: 'Grafik angepasst, damit es flüssig läuft', en: 'Graphics adjusted to keep things smooth' }));
});
/** Grafik im Prozessor eingebaut (die meisten Laptops, Surface): Dort fängt die Automatik in der Mitte an und steigert sich, statt mit voller Last zu beginnen */
const EINGEBAUT = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); return /intel|adreno|qualcomm|radeon\(tm\) graphics|vega|swiftshader|basic render|llvmpipe/i.test(n) && !/\barc\b.*\b[ab]\d{3}/i.test(n); } catch { return false; } })();
const waehleStufe = () => automatik.waehle(stand.einst.qualitaet, stand.einst.bildrate, eingabe.touch ? 2 : 3, EINGEBAUT ? 1 : undefined);
/**
 * Mit zeitlicher Glättung ändert die Automatik zuerst nur, wie groß die Szene gerechnet wird: Das Bild selbst behält seine Größe,
 * den Wechsel sieht man nicht. Reicht das nicht (unter 0,8), wird auch die Zeichenfläche in groben Schritten kleiner: Auf schwachen
 * Grafikkarten kostet jeder Durchgang über das volle Bild mehrere Millisekunden, die sich nur so sparen lassen.
 */
function setzeDichte(d: number) {
  dichte = d;
  const hoch = nach.moeglich && stufe > 0, flaeche = hoch ? Math.min(1, Math.max(0.75, Math.round((d / 0.8) * 20) / 20)) : d, voll = Math.min(devicePixelRatio, STUFEN[stufe].px);
  // Auf großen Schirmen hat die Zeichenfläche höchstens so viele Bildpunkte wie in FLAECHE_MAX (Full HD: mittel Faktor 0,8, hoch 0,9), kleine bleiben scharf
  const px = voll * flaeche * (hoch ? THREE.MathUtils.clamp(Math.round(Math.sqrt(FLAECHE_MAX[stufe] / (innerWidth * innerHeight * voll * voll)) * 20) / 20, TOUCH ? 0.5 : 0.75, 1) : 1);
  nach.massstab = hoch ? MASSSTAB[stufe] * Math.max(d, 0.8) : 1; nach.schaerfe = hoch ? 0.42 + (1 - nach.massstab * (px / voll)) * 0.7 : 0.28 + (1 - d) * 0.9;
  if (Math.abs(gesetztPx - px) > 1e-3) { gesetztPx = px; renderer.setPixelRatio(px); groesse(); }
}
let gesetztPx = -1;
const grundFov = () => (kamera.aspect < 0.8 ? 72 : 56);
function groesse() {
  renderer.setSize(innerWidth, innerHeight);
  kamera.aspect = innerWidth / innerHeight;
  // Hochformat: weiter aufziehen, sonst sieht man zu wenig vom Raum
  kamera.fov = grundFov();
  if (spieler) spieler.sichtfeld = kamera.fov;
  kamera.updateProjectionMatrix();
}
addEventListener('resize', () => { setzeDichte(dichte); groesse(); });

// ---------- Zustand ----------
const eingabe = new Eingabe($('welt'));
eingabe.aktiv = false;
let welt: Welt | null = null;
let physik: RAPIER.World;
let spieler: Spieler;
let winterspur: Winterspur | undefined;
let fortschritt: Fortschritt;
let geschichte: Geschichte;
let mini: Minispiele;
let foto: Fotomodus;
let funde: Funde;
let kapsel: Kapsel;
let nachlass: Nachlass;
let stationen: Station[] = [];
let bewohner: Bewohner[] = [];
let tafeln: ReturnType<typeof baueTafeln> = [];
let punkte: Punkt[] = [];
let aufgaben: Aufgabe[] = [];
/** Alle Aufgaben des Pakets, auch die Fassungen der anderen Schulstufe */
let alleAufgaben: Aufgabe[] = [];
let pakete: string[] = [];
let dialoge = new Map<string, DialogSchritt[]>();
/** eigenes Material einer Lehrkraft, wenn die Seite damit geöffnet wurde */
let quest: GeladeneQuest | null = null;
let gestartet = false;
let warten = false; // während einer Überblendung

const spielBereit = () => gestartet && !warten && !fensterOffen() && !foto.an;
function eingabeRegeln() {
  const an = gestartet && !warten && !fensterOffen();
  if (eingabe.aktiv && !an) eingabe.loslassen();
  eingabe.aktiv = an;
  document.body.classList.toggle('fenster-offen', fensterOffen());
}
setzeFensterWechsel(eingabeRegeln);

// ---------- Laden ----------
function balken(a: number) {
  const b = $('ladebalken');
  (b.firstElementChild as HTMLElement).style.transform = `scaleX(${a})`;
  b.setAttribute('aria-valuenow', String(Math.round(a * 100))); b.lastElementChild!.textContent = `${Math.round(a * 100)} %`;
}

/** Entwurf aus der Werkstatt: Unfertige Aufgaben wären unlösbare Stationen und bleiben weg. */
function probe() {
  const zeilen = ladeEntwurf(), fertig = spielbar(zeilen.map((z) => ({ ...z, paket: PROBE }))), n = zeilen.length - fertig.length;
  return { aufgaben: fertig, warnungen: n > 0 ? [t().probeAusgelassen(n)] : [] };
}

let vorab: THREE.Group | null = null; // hält die früh angemeldeten Programme am Leben
/** Ab welcher Größe im Bild (Halbmesser durch Entfernung) ein Ding beim Start nicht fehlen darf */
const NOETIG = 0.05;
/** Meldet an, was vom Startbild aus und beim Losgehen zu sehen ist */
function startBlick() {
  const schau = (ort: THREE.Vector3, zu: THREE.Vector3) => { kamera.position.copy(ort); kamera.lookAt(zu); kamera.updateMatrixWorld(true); welt!.sichtbarkeit(ort); matrizen(szene); const z = renderer.getRenderTarget(); renderer.setRenderTarget(nach.szenenziel); const sch = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; pforte.sammle(() => zeichne(szene, kamera)); renderer.shadowMap.needsUpdate = sch; renderer.setRenderTarget(z); };
  const o = new THREE.Vector3(...ANFANG.ort), v = new THREE.Vector3(Math.sin(ANFANG.blick), 0, Math.cos(ANFANG.blick));
  const letzter = stand.ort && stand.einfuehrung ? stand.ort : null;
  if (letzter) { o.set(letzter[0], letzter[1], letzter[2]); v.set(Math.sin(letzter[3]), 0, Math.cos(letzter[3])); }
  schau(o.clone().addScaledVector(v, 3.4).setY(o.y + 2), o.clone().addScaledVector(v, -6).setY(o.y + 1.5));
  if (spieler) { ersterBlick = true; freieKamera(0, 0); schau(kamera.position.clone(), kBlick.clone()); }
}
async function laden() {
  figurenVorladen(geraetArm());
  const questDa = questLaden().then((q) => { quest = q; if (q) paket = q.paket; questGeprueft = true; freiStart &&= !q && !questKaputt(); startTexte(); });
  await Promise.all([RAPIER.init(), document.fonts.load('700 20px "Bricolage Grotesque Variable"').catch(() => {})]);
  balken(0.1);
  physik = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const [w, daten] = await Promise.all([
    baueWelt(szene, physik, renderer, (a) => balken(0.1 + a * 0.6), (himmel, gruppe) => {
      waehleStufe(); himmel.schatten(STUFEN[stufe].schatten, stufe < 1); vorab = gruppe;
      szene.add(gruppe); nach.bereite(szene, kamera); szene.remove(gruppe);
    }),
    (async () => {
      const e = await ladeEinstellungen();
      const [a, d] = await Promise.all([ABEND ? { aufgaben: ABEND_AUFGABEN, warnungen: [] } : paket === PROBE ? probe() : ladeAufgaben(e.aufgabenQuelle), ladeDialoge(e.dialogQuelle)]);
      return { ...a, dialoge: d };
    })().catch((err) => { console.error(err); return null; }),
  ]);
  await questDa;
  if (quest) standFuerQuest(quest.paket); else if (ABEND) standFuerQuest('abend');
  uebernimmTab();
  welt = w; macheEule();
  welt.pforte = pforte; waehleStufe();
  // Programme für das erste Bild schon jetzt anmelden: Die Grafikkarte übersetzt sie, während Figuren und Stationen entstehen
  startBlick(); pforte.pflege(); const pumpe = window.setInterval(() => pforte.pflege(0, NOETIG), 30);
  balken(0.8);
  let ladetext = '';
  if (quest) aufgaben = quest.aufgaben;
  else if (!daten) ladetext = t().fehlerLaden;
  else {
    daten.warnungen.forEach((x) => console.warn('[Aufgaben]', x));
    aufgaben = aufgabenFuerPaket(daten.aufgaben, paket);
    pakete = [...new Set(daten.aufgaben.flatMap((a) => a.pakete))].sort((a, b) => (a === 'abenteuer' ? -1 : b === 'abenteuer' ? 1 : a.localeCompare(b)));
    if (!pakete.includes(paket)) pakete.push(paket);
    dialoge = daten.dialoge;
    if (!aufgaben.length) ladetext = t().keineAufgaben;
  }
  if (quest && daten) pakete = [...new Set(daten.aufgaben.flatMap((a) => a.pakete))];
  const mitGeschichte = quest ? quest.quest.art === 'geschichte' : paket === 'abenteuer';
  const teileZu = (a: Aufgabe[]) => (quest && mitGeschichte ? verteileQuest(a) : verteile(a));
  alleAufgaben = aufgaben;
  if (!sicht.stufen) alleAufgaben = teileZu(aufgaben).zuteilung.map(([a]) => a);
  fortschritt = new Fortschritt(paket, alleAufgaben);
  // Ohne Speicher reist ein mitgebrachter Spielstand in der Adresse mit
  const mit = standAus(location.href);
  // Ältere Adressen tragen ihn als ?stand=: hinter das # damit, sonst geht er bei jedem Neuladen an den Server
  if (new URLSearchParams(location.search).has('stand')) history.replaceState(history.state, '', mitStand(location.href, mit ?? ''));
  if (mit && !speicherGeht()) { const m = liesSpielCode(mit, paket, alleAufgaben); if (typeof m === 'object') uebernimmStand(m, fortschritt); }
  if (sicht.stufen) aufgaben = fuerStufe(alleAufgaben, stand.stufe, fortschritt.istGeloest);
  const { zuteilung, warnungen } = teileZu(aufgaben);
  warnungen.forEach((x) => console.warn('[Stationen]', x));
  aufgaben = zuteilung.map(([a]) => a);
  fortschritt.setzeAufgaben(aufgaben);
  neueAbzeichen();
  await atme(); stationen = baueStationen(szene, zuteilung); await atme();
  stationen.forEach((s) => setzeStatus(s, fortschritt.istGeloest(s.aufgabe.id)));
  bewohner = await haeppchen(baueCharaktere(szene));
  tafeln = baueTafeln(szene);
  punkte = bauePunkte();
  funde = new Funde(szene, () => stand.fund);
  kapsel = new Kapsel(szene); nachlass = new Nachlass(szene);
  await atme(); spieler = new Spieler(szene, physik, kamera, ANFANG.ort, ANFANG.blick); await atme();
  winterspur = new Winterspur(); szene.add(winterspur.gruppe); const fussOrt = new THREE.Vector3();
  spieler.beiTritt = (u, tempo) => { if (u !== 'gras' || !winterspur!.an) return; const f = spieler.figur, a = aufsetzer(f, fussOrt); if (a && aufWiese(fussOrt.x, fussOrt.z)) winterspur!.tritt(fussOrt.x, f.gruppe.position.y, fussOrt.z, f.gruppe.rotation.y, a.links, Math.min(1, tempo / 6)); };
  spieler.sichtfeld = kamera.fov;
  geschichte = ABEND ? new Abend({ szene, stationen: () => stationen, fortschritt, bewohner, nachher: () => hud(), regie, lichtNeu: () => welt!.lichtNeu(), vonVorn: () => sicht.neustart(), umstellen: () => regie.blende(() => { buehne(); hud(); }), stelle: (o, zu, dann) => { warten = true; eingabeRegeln(); regie.blende(() => { spieler.versetze([o[0], o[1] + 0.05, o[2]], Math.atan2(zu[0] - o[0], zu[1] - o[2]) + Math.PI); warten = false; eingabeRegeln(); dann(); }); } }) : new Geschichte(mitGeschichte && stationen.length > 0, () => stationen, fortschritt.istGeloest, () => { buehne(); hud(); }, regie, quest?.quest ?? null);
  mini = new Minispiele({ szene, kamera, spieler, eingabe, gruppe: (v) => { if (welt) welt.leben.takt.vorgabe = v; }, nachher: () => { const neu = neueAbzeichen(); geschichte.pruefeSeiten(); hud(); return neu; } });
  foto = new Fotomodus(renderer, szene, kamera, spieler, eingabe, () => { document.body.classList.remove('foto-an'); eingabeRegeln(); });
  buehne(true);
  // Es läutet zur Pause und zur Stunde. Der Hinweis dazu kommt je einmal, danach reicht der Ton
  const gesagt = new Set<string>();
  welt.leben.takt.beiWechsel = (p) => { klang.laeuten(); if (!gesagt.has(p)) { gesagt.add(p); if (p === 'pause') meldung(t().pause, t().pauseUnter); else meldung(t().stunde, t().stundeUnter); } };
  waehleStufe();
  await figurenEingesetzt(6000);
  physik.step();
  // Nur was vom Startbild und vom ersten Schritt aus groß zu sehen ist, muss fertig sein. Alles andere kommt nach, während man schon spielt (kern/pforte.ts)
  startBlick(); await pforte.warte(NOETIG, (a) => balken(0.8 + a * 0.19)); await programmeFertig(renderer); clearInterval(pumpe);
  balken(1); vorab?.clear(); vorab = null;
  // Die ersten Bilder laden alles in den Grafikspeicher und dauern lange: noch hinter dem Ladebalken zeichnen, sonst steht der Startbildschirm still
  for (let i = 0; i < 2; i++) { pforte.pflege(0, NOETIG); bild(1 / 60); await grafikDa(); }
  pforte.imSpiel = true; setTimeout(() => pforte.vorrat(szene), 4000); setTimeout(speicherAnmelden, 12000); setTimeout(feineStoffe, 2500);
  startFehler = ladetext;
  document.body.classList.add('geladen');
  baueStart(true);
  baueHud();
  requestAnimationFrame(schleife);
  if (willLos && !ladetext && aufgaben.length + (freiStart ? 1 : 0)) { willLos = false; losTun(); }
}

// ---------- Startbildschirm ----------
const sicht: Spielsicht = {
  get paket() { return paket; },
  get pakete() { return pakete; }, get aufgaben() { return aufgaben; }, get fortschritt() { return fortschritt; },
  get geschichte() { return geschichte; }, get stationen() { return stationen; },
  get alleAufgaben() { return alleAufgaben; }, get stufen() { return !imRundgang() && !quest && paket === 'abenteuer' && hatStufen(alleAufgaben); },
  neueStufe: () => wechsleStufe(), zeigeWeg: () => zeigeWeg(),
  touch: () => eingabe.touch,
  ort: () => { const p = spieler.position; return { x: p.x, y: p.y, z: p.z, blick: spieler.figur.gruppe.rotation.y }; },
  reise,
  neueFigur: () => spieler.neueFigur(),
  figurLaedt: () => spieler.figurLaedt,
  figurKamera: (an, blick = 'ganz', dreh = 0) => {
    if (an !== figurAnsicht) {
      const g = spieler.figur.gruppe; setzeAnprobe(an);
      if (an) {
        // Steht die Figur vor einer Wand, dreht sie sich dorthin, wo Platz für die Kamera ist
        fUr = fVorn = g.rotation.y; const p = g.position.clone(); p.y += 1.3;
        for (const w of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) if (frei(p, p.clone().add(new THREE.Vector3(-Math.sin(fUr + w) * 2.3, 0, -Math.cos(fUr + w) * 2.3)))) { fVorn = fUr + w; break; }
        fIst = 0; spieler.drehe(fVorn);
      } else { spieler.drehe(fUr); kamera.fov = grundFov(); kamera.updateProjectionMatrix(); }
      if (gestartet) spieler.kameraFrei = an; else ersterBlick = true; // vom Startbild aus ohne Kamerafahrt durch die Figur
    }
    figurAnsicht = an; spieler.figur.freundlich = an; figurBlick = blick; fSoll = dreh; fIst -= Math.round((fIst - fSoll) / (2 * Math.PI)) * 2 * Math.PI;
  },
  figurDrehen: (um) => { fSoll += um; },
  einstellungGeaendert: (k) => {
    if (k === 'qualitaet') sparsamMerken(false); if (k === 'qualitaet' || k === 'bildrate') waehleStufe();
    if (k === 'zeit') welt!.himmel.setze();
    if (k === 'schrift' || k === 'ruhig' || k === 'kontrast' || k === 'stick') lesbarkeit();
  },
  // Die Übungspakete teilen sich den Stand mit dem Abenteuer: Dort fallen nur die Aufgaben des Pakets weg
  neustart: () => { if (quest || ABEND || paket === 'abenteuer') neuesAbenteuer(); fortschritt.zuruecksetzen(); history.replaceState(history.state, '', mitStand(location.href, '')); location.reload(); },
  uebernimm: (m) => {
    uebernimmStand(m, fortschritt); if (freiStart) history.replaceState(history.state, '', adresse('abenteuer'));
    // Hinter dem #: Dieser Teil der Adresse geht nicht an den Server
    history.replaceState(history.state, '', mitStand(location.href, speicherGeht() ? '' : spielCode(paket, alleAufgaben, fortschritt)));
    location.reload();
  },
  foto: () => starteFoto(),
  vonOben: () => { if (oben.an) return; if (flug?.an) flug.ende(); setTimeout(vonOben, 0); },
  eulenflug: () => { if (oben.an) oben.ende(); setTimeout(eulenflug, 0); },
  auswahl: () => (quest || paket !== 'abenteuer' && !ABEND ? null : auswahl),
};
/** Frei herumgehen oder ein Abenteuer: Am Startbildschirm, im Menü und bei Frau Brandl ist es dieselbe Auswahl */
const auswahl: Auswahl = {
  jetzt: () => (ABEND ? 'abend' : imRundgang() ? 'frei' : gestartet ? 'seiten' : ''),
  bereit: () => document.body.classList.contains('geladen'),
  waehle: (s) => {
    if (s === 'abend' ? ABEND : !ABEND) { if (s === 'frei') umschauen(); else if (imRundgang()) mitAufgaben(); else seitenLos(); }
    else location.href = adresse(s === 'frei' ? '' : ABENTEUER[s].paket);
  },
  laden: () => { if (!imRundgang()) zeigeMitnehmen(sicht); },
};
let figurAnsicht = false, figurBlick: 'ganz' | 'kopf' | 'oben' | 'beine' = 'ganz';
/** Figurfenster: Blickrichtung vorher, Richtung zur Kamera, gewünschte und erreichte Drehung */
let fUr = 0, fVorn = 0, fSoll = 0, fIst = 0;

/** Schulstufe gewählt oder gewechselt: Offene Stationen bekommen die passende Fassung, Gelöstes bleibt stehen. */
function wechsleStufe() {
  const { zuteilung } = verteile(fuerStufe(alleAufgaben, stand.stufe, fortschritt.istGeloest));
  if (!tauscheAufgaben(stationen, zuteilung)) { location.reload(); return; }
  aufgaben = zuteilung.map(([a]) => a);
  fortschritt.setzeAufgaben(aufgaben);
  stationen.forEach((s) => setzeStatus(s, fortschritt.istGeloest(s.aufgabe.id)));
  neueAbzeichen(); // Ein Fach kann durch den Wechsel fertig sein, das ist keine Meldung wert
  hud();
}

const abzeichenDa = new Set<string>();
/** Abzeichen, die seit dem letzten Aufruf dazugekommen sind */
function neueAbzeichen(): Abzeichen[] {
  if (imRundgang()) return [];
  const neu = fortschritt.abzeichen().filter((a) => a.da && !abzeichenDa.has(a.id));
  neu.forEach((a) => abzeichenDa.add(a.id));
  return neu;
}

function lesbarkeit() {
  document.documentElement.style.fontSize = `${stand.einst.schrift * 100}%`;
  document.body.classList.toggle('ruhig', stand.einst.ruhig);
  document.body.classList.toggle('kontrast', stand.einst.kontrast);
  document.body.classList.toggle('stick-links', stand.einst.stick === 'links'); dispatchEvent(new Event('griffe'));
  document.body.classList.toggle('grosse-schrift', stand.einst.schrift >= 1.2);
}
lesbarkeit();

// ---------- Speicher: gesperrt, voll oder von einem anderen Fenster übernommen ----------
let gewarnt = false;
function warneSpeicher() {
  if (gewarnt) return;
  gewarnt = true;
  const x = t(), w = oeffneFenster({ titel: x.speicherVoll, klasse: 'schmal' });
  w.inhalt.append(el('p', '', x.speicherVollText));
  w.fuss.append(knopf(x.mitnehmen, '', () => { w.schliessen(); zeigeMitnehmen(sicht); }, 'mitnehmen'), knopf(x.weiterOhne, 'haupt', w.schliessen));
}
setzeSpeicherFehler((art) => {
  if (art === 'voll') { if (gestartet) warneSpeicher(); return; }
  const x = t(), w = oeffneFenster({ titel: x.andererTab, klasse: 'schmal', zubar: false });
  const b = knopf(x.hierWeiter, 'haupt', () => location.reload());
  w.inhalt.append(el('p', '', x.andererTabText)); w.fuss.append(b);
  b.focus();
});

/** Ein Quest-Titel ist oft ein halber Satz: je länger, desto kleiner die Schrift */
function startTexte() {
  const abenteuer = paket === 'abenteuer', x = ABEND ? ABENTEUER.abend : ABENTEUER.seiten, eines = (ABEND || abenteuer) && !freiStart;
  document.title = eines ? `${l(x.titel)} · ${NAME}` : NAME; document.body.classList.toggle('start-frei', freiStart);
  $('sprung').setAttribute('aria-label', l({ de: 'Springen', en: 'Jump' }));
  $('welt').setAttribute('aria-label', l({ de: 'Spielwelt', en: 'Game world' }));
  document.querySelector('.start-marke')!.textContent = l({ de: '3D-Lernspiel · GRG\u00a015 Auf der Schmelz, Wien', en: '“Corridor duty” · 3D learning game · GRG\u00a015, Vienna' });
  $('start-titel').textContent = NAME; $('start-titel').style.setProperty('--wort', String(NAME.length));
  $('start-unter').textContent = freiStart ? t().untertitelOffen : t().untertitelFrei;
  $('start-vorspann').textContent = freiStart ? t().vorspannOffen : `${t().paket}: ${paketName(paket)}. ${t().vorspannFrei}`;
  $('start-quellen').querySelector('summary')!.textContent = t().startQuellen;
  $('start-quellen').querySelector('details p')!.textContent = `${t().erfunden} © OpenStreetMap, Stadt Wien, basemap.at`;
  if (eines) { document.querySelector('.start-marke')!.textContent = l({ de: `${NAME} · Abenteuer`, en: `${NAME} · Adventure` }); $('start-titel').textContent = l(x.titel); $('start-titel').style.setProperty('--wort', '7'); $('start-unter').textContent = l(x.kurz); $('start-vorspann').textContent = l(x.text); }
  const kasten = $('start-abenteuer'); kasten.hidden = !freiStart || !questGeprueft; if (!kasten.hidden) kasten.replaceChildren(el('h2', '', l({ de: 'Oder ein Abenteuer', en: 'Or an adventure' })), el('div', '', ...kacheln(auswahl)));
  $('lade-text').textContent = t().laden;
  $('start-credits').textContent = l({
    de: 'Karten: © OpenStreetMap-Mitwirkende (ODbL), Stadt Wien, data.wien.gv.at, basemap.at (CC BY 4.0). Gebäudeform nach einem Modell aus dem 3D Warehouse, Erdgeschoß vorne nach einem Grundriss von GP Architekten. Materialien: Poly Haven, ambientCG. Figuren: MakeHuman, Bewegungen: Quaternius (CC0), Bewegungsaufnahmen: 100STYLE von Ian Mason u. a. (CC BY 4.0, bearbeitet) und Carnegie Mellon University (mocap.cs.cmu.edu, gefördert von der NSF, EIA-0196217). Tonaufnahmen: freesound.org (CC0). Lage und Nummern der Räume stimmen mit dem Haus überein, die Einrichtung ist nachempfunden. Die Geschichte, die Zeitkapsel und alle Personen sind erfunden.',
    en: 'Maps: © OpenStreetMap contributors (ODbL), City of Vienna, data.wien.gv.at, basemap.at (CC BY 4.0). Building shape based on a 3D Warehouse model, front of the ground floor based on a plan by GP Architekten. Materials: Poly Haven, ambientCG. Characters: MakeHuman, animations: Quaternius (CC0), motion capture: 100STYLE by Ian Mason et al. (CC BY 4.0, adapted) and Carnegie Mellon University (mocap.cs.cmu.edu, funded by NSF EIA-0196217). Sound recordings: freesound.org (CC0). The position and numbers of the rooms match the building, the furnishing is recreated. The story, the time capsule and all characters are made up.',
  });
  $('mini-ende').textContent = t().abbrechen;
  startNeben();
  questStart.texte(quest, eines); baueVorstart();
}
/** Rechts oben: Die Sprache lässt sich schon beim Laden wechseln, der Rest braucht die fertige Welt */
function startNeben() {
  const box = $('start-neben'), vorher = [...box.children].indexOf(document.activeElement as Element), k = (name: string, sym: Parameters<typeof symbol>[0], f: () => void) => { const b = knopf(name, 'still', f, sym); b.title = name; return b; };
  box.setAttribute('aria-label', l({ de: 'Einstellungen und Hilfe', en: 'Settings and help' }));
  box.replaceChildren(k(t().sprache, 'sprache', () => setzeSprache(sprache() === 'de' ? 'en' : 'de')),
    ...(spieler ? [k(t().einstellungen, 'regler', () => zeigeEinstellungen(sicht)), k(t().hilfe, 'hilfe', () => zeigeHilfe(sicht))] : []));
  if (vorher >= 0) (box.children[vorher] as HTMLElement | undefined)?.focus({ preventScroll: true });
}
let startFehler = '';
queueMicrotask(startTexte);
setTimeout(() => { if (!document.body.classList.contains('geladen') && !startFehler) $('start-meldung').textContent = t().ladenLang; }, 8000);

/** Der große Knopf: oben, was passiert, darunter, wo es weitergeht */
function startKnopf(text: string, unter: string, sym: Parameters<typeof symbol>[0], f: () => void): HTMLButtonElement {
  const b = knopf(text, 'haupt gross', f, sym);
  if (unter) b.lastElementChild!.replaceChildren(el('strong', '', text), el('small', '', unter));
  return b;
}
/** Was der große Knopf tut, sobald alles bereit ist, und ob ihn jemand schon beim Laden gedrückt hat */
let losTun: () => void = () => {}, willLos = false;
/** Schon beim Laden steht der große Knopf da. Wer ihn drückt, kommt hinein, sobald das erste Bild steht, und muss nicht auf ihn warten */
function baueVorstart() {
  if (document.body.classList.contains('geladen') || document.body.classList.contains('lade-fehler')) return;
  const neu = freiStart ? (!linkOrt && freierOrt() ? t().weitergehen : t().losgehen) : stand.einfuehrung ? t().weiterspielen : t().start;
  const b = startKnopf(willLos ? t().gleichLos : neu, '', 'los', () => { willLos = true; tonStart(); baueVorstart(); }); b.classList.add('vorab'); b.classList.toggle('wartet', willLos); b.setAttribute('aria-describedby', 'ladebalken');
  const fokus = $('start-knoepfe').contains(document.activeElement); $('start-knoepfe').replaceChildren(b); if (fokus) b.focus({ preventScroll: true });
}
function baueStart(fokus = false) {
  startTexte();
  const schon = stand.einfuehrung;
  // Ohne Aufgaben gibt es im Abenteuer nichts zu spielen: neu laden statt starten
  const ohne = !aufgaben.length && !quest && paket === 'abenteuer';
  // Zum Wiedereinstieg: Stand und letzter Ort
  const b = stand.ort ? bereichBei(stand.ort[0], stand.ort[1], stand.ort[2]) : null;
  const wo = !schon ? '' : geschichte.aktiv ? t().zuletzt(stand.siegel.length, b ? l(b.name) : '') : fortschritt.anzahlGeloest ? t().questStand(fortschritt.anzahlGeloest, aufgaben.length) : '';
  // Vor dem ersten Start einmal nach der Figur fragen (überspringbar); danach steht sie im Menü unter „Figur“
  const los = ohne ? startKnopf(t().neuLaden, '', 'neu', () => location.reload()) : startKnopf(schon ? t().weiterspielen : t().start, wo, 'los', (losTun = seitenLos));
  const figurKnopf = (klasse = '') => knopf(t().figur, klasse, () => zeigeFigur(sicht), 'figur'), datei = () => questStart.datei((s) => { $('start-meldung').textContent = s; });
  if (freiStart && !ohne) {
    const o = linkOrt ? null : freierOrt(), b = o && bereichBei(o[0], o[1], o[2]), los = startKnopf(o ? t().weitergehen : t().losgehen, linkOrt ? `Start: ${l(linkOrt.name)}` : b ? t().zuletztIn(l(b.name)) : '', 'los', (losTun = umschauen));
    $('start-knoepfe').replaceChildren(los, el('div', 'start-dritte', figurKnopf('still'), datei())); if (fokus && !eingabe.touch) los.focus({ preventScroll: true });
  } else {
  const zweite = el('div', 'start-zweite', figurKnopf());
  const dritte = el('div', 'start-dritte', ...(quest || ABEND ? [] : [datei()]), knopf(t().mitnehmenKurz, 'still', () => zeigeMitnehmen(sicht), 'mitnehmen'));
  $('start-knoepfe').replaceChildren(los, zweite, dritte); if (fokus && !eingabe.touch) los.focus({ preventScroll: true });
  }
  const gesperrt = !speicherGeht(), warnung = $('start-warnung');
  if (warnung.hidden === gesperrt) warnung.hidden = !gesperrt;
  if (gesperrt) warnung.textContent = `${t().speicherVoll}. ${t().speicherVollText}`;
  $('start-meldung').textContent = ohne ? t().fehlerLaden : startFehler;
  questStart.knoepfe(quest, fortschritt.anzahlGeloest, sicht.neustart);
}

/** Vor dem ersten Mal: Figur, Schulstufe und Länge, was davon noch offen ist */
function seitenLos() { if (figurOffen()) zeigeFigur(sicht, starte); else if (stufeOffen(sicht)) zeigeVorSeiten(sicht, starte); else starte(); }
function starte() {
  if (gestartet) return;
  if (freiStart && !imRundgang()) history.replaceState(history.state, '', adresse('abenteuer')); // Neuladen führt wieder hierher
  tonStart();
  gestartet = true; if (nachAbbruch) { nachAbbruch = false; meldung(t().nachAbbruch, t().nachAbbruchUnter); }
  $('start').hidden = true;
  $('hud').hidden = false;
  document.body.classList.remove('im-start');
  spieler.kameraFrei = false;
  if (linkOrt && freiStart && imRundgang()) { spieler.versetze(linkOrt.reise, linkOrt.blick); ohneOrtLink(); }
  else if (stand.ort && stand.einfuehrung) {
    const wo: [number, number, number] = [stand.ort[0], stand.ort[1], stand.ort[2]], b = spieler.passt(wo) ? null : bereichBei(...wo) ?? BEREICHE[0];
    if (b) spieler.versetze(b.reise, b.blick); else spieler.versetze(wo, stand.ort[3]);
  }
  else { spieler.versetze(ANFANG.ort, ANFANG.blick); if (!ABEND) spieler.neigung = eingabe.touch && innerHeight > innerWidth ? 0.1 : 0; }
  // Vom Startbild zur Figur: nahe in einem Zug, weit weg oder im Haus mit einer kurzen Blende
  fahrt.ende(); const nah = kamera.position.distanceTo(spieler.position) < 45 && !istInnen(...spieler.position.toArray() as P3);
  if (nah && !stand.einst.ruhig) fahrt.starte(kamera, 1.6); else blendeKurz();
  eingabeRegeln();
  hud();
  if (!stand.einfuehrung) { stand.einfuehrung = true; speichere(); tippNr = 0; }
  if (!speicherGeht()) warneSpeicher();
}

// ---------- Freies Herumgehen: dieselbe Welt ohne Stationen, Ziele und Geschichte. Der Stand von „Sieben Seiten“ liegt so lange beiseite (kern/stand.ts). ----------
let beiseite: { stationen: Station[]; geschichte: Geschichte } | null = null;
function umschauen() {
  if (imRundgang()) return;
  if (gestartet) { gestartet = false; eingabeRegeln(); speichere(); }
  beiseite = { stationen, geschichte };
  const kennt = stand.einfuehrung;
  rundgang(true, BEREICHE.map((x) => x.id));
  stand.einfuehrung ||= kennt;
  stationen.forEach((s) => { s.gruppe.visible = false; }); stationen = [];
  geschichte = new Geschichte(false, () => [], () => false, () => {}, regie, null);
  geschichte.rede = (c) => plaudere(c, () => zeigeAuswahl(auswahl));
  freiStart = true; history.replaceState(history.state, '', adresse(''));
  wechsle(true);
  starte();
}
function mitAufgaben() {
  if (!beiseite) return;
  ({ stationen, geschichte } = beiseite); beiseite = null;
  rundgang(false); wechsle(false);
  tippNr = -1; gestartet = false; eingabeRegeln();
  seitenLos();
}
function wechsle(rund: boolean) {
  document.body.classList.toggle('umschauen', rund);
  $('wegweiser').classList.remove('an'); zielText = ''; ortId = ''; naheId = '';
  buehne(true); funde.zeige(); baueHud();
}

// ---------- Einführung: drei kurze Tipps ----------
let tippNr = -1, tippWeg = 0, tippBlick = 0;
const tippStart = new THREE.Vector3();
function tipps(dt: number) {
  const e = $('tipp');
  if (tippNr < 0 || !spielBereit() || mini.laeuft || inDerLuft()) { e.hidden = true; return; }
  const T = eingabe.touch
    ? [{ de: 'Tipp auf den Boden oder nimm den Joystick, um zu gehen', en: 'Tap the ground or use the joystick to walk' }, { de: 'Zieh am Bildschirm, um dich umzusehen', en: 'Drag on the screen to look around' }, { de: 'Tipp aufs Ziel links oben: Weg zeigen', en: 'Tap the goal at the top left: show the way' }]
    : [{ de: 'Klick auf den Boden oder geh mit W A S D', en: 'Click on the ground or walk with W A S D' }, { de: 'Zieh mit der Maus, um dich umzusehen', en: 'Drag the mouse to look around' }, { de: 'H zeigt dir den Weg', en: 'Press H to see the way' }];
  if (imRundgang()) T[2] = eingabe.touch ? { de: 'Die Karte rechts oben bringt dich überallhin', en: 'The map at the top right takes you anywhere' } : { de: 'M öffnet die Karte, sie bringt dich überallhin', en: 'Press M for the map, it takes you anywhere' };
  T.push(eingabe.touch ? { de: 'Zieh zwei Finger zusammen: So siehst du alles von oben', en: 'Pinch to see everything from above' } : { de: 'Zoom mit dem Mausrad weit hinaus: So siehst du alles von oben', en: 'Scroll out far to see everything from above' });
  T.push(eingabe.touch ? { de: 'Oben am Dach sitzt eine Eule. Tipp sie vom Vorplatz aus an und flieg los', en: 'There is an owl up on the roof. Tap it from the forecourt and take off' } : { de: 'Oben am Dach sitzt eine Eule. Mit der Taste U fliegst du los', en: 'There is an owl up on the roof. Press U to take off' });
  if (tippNr === 4 && tippWeg > 8) { tippNr = -1; return; }
  if (tippNr === 3 && tippWeg > 8) { tippNr++; tippWeg = 0.001; }
  if (tippNr === 2 && tippWeg > 7) { tippNr++; tippWeg = 0.001; }
  if (tippNr === 0 && tippWeg === 0) tippStart.copy(spieler.position);
  tippWeg += dt;
  const erledigt = tippNr === 0 ? spieler.position.distanceTo(tippStart) > 2 : tippNr === 1 ? tippWeg > 1.5 && Math.abs(spieler.gierwinkel - tippBlick) > 0.5 : false;
  if (erledigt || (tippNr < 2 && tippWeg > 14)) { tippNr++; tippWeg = 0.001; tippBlick = spieler.gierwinkel; return; }
  e.hidden = false;
  if (e.textContent !== l(T[tippNr])) e.textContent = l(T[tippNr]);
}

// ---------- HUD ----------
function baueHud() {
  const rund = (name: string, sym: Parameters<typeof symbol>[0], taste: string, f: () => void) => {
    const b = el('button', 'rund', symbol(sym), el('span', '', name));
    b.type = 'button'; b.title = eingabe.touch ? name : `${name} (${taste})`;
    b.onclick = () => { klang.klick(); b.blur(); f(); };
    return b;
  };
  $('hud-knoepfe').replaceChildren(...(imRundgang() ? [rund(t().karte, 'karte', 'M', () => taste('KeyM')), ...(eingabe.touch ? [rund(buchName(sicht), 'journal', 'J', () => taste('KeyJ'))] : [])] : eingabe.touch ? [rund(buchName(sicht), 'journal', 'J', () => taste('KeyJ'))] : []), ...(eingabe.touch ? [] : [rund(l({ de: 'Bewegungen', en: 'Moves' }), 'turnen', 'G', () => taste('KeyG'))]), rund(t().menue, 'menue', 'Esc', () => taste('Escape')));
  $('sprung').replaceChildren(symbol('sprung')); koennen?.beschrifte();
  const wegText = l({ de: 'Weg', en: 'Way' }); $('hud-weg').replaceChildren(...(eingabe.touch ? [symbol('karte')] : [el('kbd', '', 'H')]), el('span', '', wegText));
  $('hud-ziel').onclick = () => { if (spielBereit()) { klang.klick(); zeigeWeg(); } };
}
// Meldungen und Tipps stehen am Touchgerät immer unter dem Ziel, egal wie viele Zeilen es hat
new ResizeObserver(() => { const z = $('hud-ziel'); document.body.style.setProperty('--ziel-unten', `${z.offsetTop + z.offsetHeight}px`); }).observe($('hud-ziel'));
// Der Sprungknopf steht immer über dem Aktionsknopf, auch bei großer Schrift und zwei Zeilen
new ResizeObserver(() => document.body.style.setProperty('--aktion-hoehe', `${$('aktion').offsetHeight}px`)).observe($('aktion'));
function hud() {
  if (!gestartet) return;
  zielNeu = 0;
  for (const a of neueAbzeichen()) { klang.stufe(); meldung(t().abzeichenNeu(1), l(a.name), a.symbol); }
}

// ---------- Wegweiser: auf Wunsch (H oder Tipp aufs Ziel), von selbst erst, wenn man länger nicht weiterkommt ----------
let wegZeit = 0, ohneFortschritt = 0, wegStand = '';
function zeigeWeg() { wegZeit = 8; }
function wegAn(dt: number): boolean {
  const jetzt = `${zielText}|${fortschritt.anzahlGeloest}|${stand.gesprochen.length}`;
  if (jetzt !== wegStand) { wegStand = jetzt; ohneFortschritt = 0; $('hud-ziel').classList.remove('ruht'); ruheIn = 5; }
  ohneFortschritt += dt; wegZeit -= dt; ruheIn -= dt;
  if (ruheIn <= 0) $('hud-ziel').classList.toggle('ruht', wegZeit <= 0);
  if (ohneFortschritt > 75) { ohneFortschritt = 0; if (stand.einst.hilfe === 'bedarf') wegZeit = 8; }
  // Bis das Deckblatt beisammen ist, zeigt er den Weg von selbst
  return stand.einst.hilfe === 'immer' || (stand.einst.hilfe === 'bedarf' && (wegZeit > 0 || !fortschritt.anzahlGeloest || (geschichte.aktiv && !stand.siegel.length && !geschichte.ganz('vorplatz'))));
}
let ruheIn = 5;

// Am Touchgerät liegen unten Joystick und Knöpfe: Der Pfeil bleibt darüber, im Querformat nur an den Seiten
let griffe: { oben: number; links: number; rechts: number } | null = null;
for (const e of ['resize', 'griffe']) addEventListener(e, () => { griffe = null; });
function freiVonGriffen(px: number, py: number): number {
  if (!griffe) {
    const r = [$('stick'), $('sprung')].map((e) => e.getBoundingClientRect()).filter((x) => x.width).sort((a, b) => a.left - b.left);
    if (r.length < 2) return py;
    griffe = { oben: Math.min(r[0].top, r[1].top) - 34, links: innerWidth > innerHeight ? r[0].right + 34 : innerWidth, rechts: r[1].left - 34 };
  }
  return px < griffe.links || px > griffe.rechts ? Math.min(py, griffe.oben) : py;
}

let ziel: ReturnType<Geschichte['ziel']> | null = null, zielNeu = 0, zielText = '', zielStation: Station | null = null, stueck: Wegstueck | null = null;
/** Freie Gehstrecke: sechs Strahlen in Körperbreite, von der Bank bis zum Kopf. Vor dem Ziel selbst (Pult, Person) enden sie früher. */
const freieStrecke = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, zumZiel?: boolean) => {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) - (zumZiel ? 1 : 0);
  if (l < 0.3) return true;
  // Aus der Grube nie quer über die Sitzstufen: Von hinten sieht man das Ziel, drei Schritte weiter nicht mehr, und der Pfeil schickte einen im Kreis
  if (Math.abs(b.y - a.y) > 0.9 && l > 6) return false;
  const v = new THREE.Vector3(dx, b.y - a.y, dz).normalize(), q = 0.27 / Math.hypot(dx, dz), unten = Math.abs(b.y - a.y) < 0.25 ? 0.45 : 0.85; // in den Sitzstufen über die Kanten hinweg
  for (const s of [q, -q]) for (const h of [unten, 1.1, 1.55]) if (physik.castRay(new RAPIER.Ray({ x: a.x - dz * s, y: a.y + h, z: a.z + dx * s }, v), l, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC)) return false;
  return true;
};
const wegsuche = new Wegsuche(freieStrecke);

// ---------- Hintippen und hingehen ----------
const gehen = new Hingehen(szene, new Wegsuche(freieStrecke)), fahrt = new Kamerafahrt();
// ---------- Von oben ----------
const oben = new Ueberblick(kamera, {
  erlaubt: (b) => imRundgang() || stand.besucht.includes(b.id),
  heim: () => { spieler.kameraFrei = false; if (istInnen(...spieler.position.toArray() as P3) || stand.einst.ruhig) blendeKurz(); else fahrt.starte(kamera, 1.5); },
  lande: (o, blick, drinnen) => { const hin = () => { if (!oben.an) return; oben.aus(); spieler.versetze(o, blick); spieler.neigung = 0.26; spieler.kameraFrei = false; }; if (drinnen) { $('blende').classList.add('an'); setTimeout(() => { hin(); setTimeout(() => $('blende').classList.remove('an'), 140); }, 260); } else { hin(); if (!stand.einst.ruhig) fahrt.starte(kamera, 1.7); } },
});
oben.beiBoden = (p) => spieler.bodenBei(new THREE.Vector3(p.x, 60, p.z), new THREE.Vector3(0, -1, 0), 90);
/** Nach einem harten Schnitt kommt das Bild weich aus dem Dunkel */
function blendeKurz() { const b = $('blende'); b.style.transition = 'none'; b.classList.add('an'); setTimeout(() => { b.style.transition = ''; b.classList.remove('an'); }, 120); }
function vonOben() {
  if (!darfTippen() || oben.an) return; gehen.ab(); eingabe.lenkung = null; const p = spieler.position, drin = istInnen(p.x, p.y, p.z); spieler.abstand = 4.6; oben.starte(p, spieler.gierwinkel); spieler.kameraFrei = true;
  if (drin || stand.einst.ruhig) blendeKurz(); else fahrt.starte(kamera, 1.5); $('ansage').textContent = l({ de: 'Blick von oben. Tipp auf einen Ort, um dort zu landen. Escape führt zurück.', en: 'View from above. Choose a place to land there. Escape takes you back.' });
}
// ---------- Mit der Eule ----------
let flug: Eulenflug | null = null;
const inDerLuft = () => oben.an || !!flug?.an;
const ab = new THREE.Vector3(0, -1, 0), eulenOrt = new THREE.Vector3(HEIM.x, HEIM.y, HEIM.z);
/** Die Attrappe steht ab dem Start am Dach, das fliegende Modell entsteht erst beim ersten Flug */
function macheEule() {
  flug ??= new Eulenflug(szene, {
    heim: () => { spieler.kameraFrei = false; if (istInnen(...spieler.position.toArray() as P3) || stand.einst.ruhig) blendeKurz(); else fahrt.starte(kamera, 1.6); },
    hier: (o, blick) => { spieler.versetze(o, blick); spieler.neigung = 0.26; spieler.kameraFrei = false; if (stand.einst.ruhig) blendeKurz(); else fahrt.starte(kamera, 1.5); },
    boden: (x, y, z) => { const t = physik.castRay(new RAPIER.Ray({ x, y, z }, ab), y + 2, true, undefined, undefined, undefined, spieler.koerper); return t ? y - t.timeOfImpact : null; },
    frei: (x, z) => spieler.bodenBei(new THREE.Vector3(x, 30, z), ab, 40),
    wand: (v, h, w) => { const t = physik.castRay(new RAPIER.Ray(v, h), w, true, undefined, FILTER_KAMERA); return t ? t.timeOfImpact : null; },
    touch: () => eingabe.touch,
  });
}
function eulenflug() {
  if (!darfTippen() || inDerLuft() || !flug) return; gehen.ab(); eingabe.lenkung = null; const p = spieler.position, weit = istInnen(p.x, p.y, p.z) || p.distanceTo(eulenOrt) > 70; spieler.abstand = 4.6; flug.starte(); spieler.kameraFrei = true;
  if (weit || stand.einst.ruhig) blendeKurz(); else fahrt.starte(kamera, 1.5); $('ansage').textContent = l({ de: 'Du fliegst mit der Eule vom Dach. Escape führt zurück.', en: 'You are flying with the owl from the roof. Escape takes you back.' });
}
let hinaus = 0;
/** Ganz herausgezoomt und noch weiter: hinauf */
function pruefeHinaus(dt: number) {
  if (eingabe.zoom > 0 && darfTippen() && spieler.abstand >= (spieler.innen ? 6.2 : 9.9)) { hinaus += eingabe.zoom; if (hinaus > 1.1) { hinaus = 0; vonOben(); } } else hinaus = Math.max(0, hinaus - dt * 0.8);
}
/** Was sich antippen lässt, mit seiner Stelle am Schirm (füllt anker() in jedem Bild) */
let tippbar: { x: number; y: number; id: string; p: THREE.Vector3; d: number }[] = [];
const darfTippen = () => spielBereit() && !mini.laeuft && !spieler.kameraFrei && !kapselSicht && !gespraech;
const tippDing = (x: number, y: number, r: number) => { let b: (typeof tippbar)[number] | null = null, n = r; for (const t of tippbar) { const d = Math.hypot(t.x - x, t.y - y) / (t.d < 4 ? 1.5 : 1); if (d < n) { n = d; b = t; } } return b; };
const tippStrahl = new THREE.Raycaster();
eingabe.beiTipp = (x, y, doppelt) => {
  if (flug?.an) return;
  if (oben.an) { tippStrahl.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), kamera); oben.tipp(tippStrahl.ray, (v, h, w) => spieler.bodenBei(v, h, w)); return; }
  if (!darfTippen()) return;
  if (doppelt && gehen.ziel) { gehen.ziel.schnell = true; return; }
  const ding = tippDing(x, y, eingabe.touch ? 40 : 30);
  if (ding) { if (!tuMit(ding.id)) gehen.los({ ort: [ding.p.x, ding.p.y, ding.p.z], schnell: false, id: ding.id }); tippNr = tippNr === 0 ? 1 : tippNr; return; }
  tippStrahl.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), kamera);
  const o = spieler.bodenBei(tippStrahl.ray.origin, tippStrahl.ray.direction); if (o) gehen.los({ ort: o, schnell: false });
};
/** Ding in Reichweite gleich benutzen */
function tuMit(id: string): boolean { if (id === 'eule') { eulenflug(); return true; } const n = nahe?.id === id ? nahe : inReichweite(spieler.position, id); if (n) { n.f(); return true; } return !!klein?.tuEs(id); }
/** Vor dem Lesen der Eingabe: den Weg zum angetippten Ziel in einen Ausschlag übersetzen */
function gehWeiter(dt: number) {
  if (gehen.ziel && !darfTippen()) gehen.ab();
  const da = gehen.update(dt, spieler.position, nahe?.id ?? null, stand.einst.ruhig), g = spieler.gierwinkel, r = gehen.richtung;
  eingabe.lenkung = gehen.ziel ? { vor: (-Math.sin(g) * r.x - Math.cos(g) * r.z) * gehen.staerke, seite: (Math.cos(g) * r.x - Math.sin(g) * r.z) * gehen.staerke, laufen: gehen.ziel.schnell } : null;
  if (da) tuMit(da);
}
{ // Mit der Maus: Über allem, was sich benutzen lässt, wird der Zeiger zur Hand
  let zuletzt = 0; $('welt').addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.buttons || e.timeStamp - zuletzt < 60) return; zuletzt = e.timeStamp; klasse($('welt'), 'greifbar', darfTippen() && !!tippDing(e.clientX, e.clientY, 30)); });
}
function zielAnzeige(dt: number, pos: THREE.Vector3) {
  zielNeu -= dt;
  if (zielNeu <= 0) {
    zielNeu = 0.4;
    ziel = geschichte.ziel(pos, ortId);
    const o = ziel.ort;
    zielStation = o ? stationen.find((s) => Math.abs(s.pos.x - o[0]) + Math.abs(s.pos.z - o[2]) < 0.1 && Math.abs(s.pos.y - o[1]) < 1) ?? null : null;
    stueck = o ? wegsuche.suche(pos, o) : null;
    // Pausenauftrag nur dort nennen, wo es etwas dafür zu tun gibt, und erst, wenn man das Lösen schon kennt
    const neben = fortschritt.anzahlGeloest && !ABEND ? auftragHier(ortId) : undefined, nebenText = neben ? `${t().pausenauftrag}: ${l(neben.text)}${neben.anzahl > 1 ? ` (${auftragStand(neben)})` : ''}` : '';
    if ($('hud-neben').textContent !== nebenText) $('hud-neben').textContent = nebenText;
    const neu = JSON.stringify([ziel.text, ziel.unter]);
    if (neu !== zielText) {
      zielText = neu;
      const z = $('hud-ziel');
      z.querySelector('strong')!.textContent = ziel.text;
      z.querySelector('small')!.textContent = ziel.unter;
      $('ansage').textContent = t().neuesZiel(`${ziel.text}. ${ziel.unter}`);
    }
  }
  // Wie man den Weg bekommt, steht beim Ziel. Das bleibt stehen, damit der Kasten nicht ständig breiter und schmäler wird.
  $('hud-weg').hidden = !stueck || stand.einst.hilfe !== 'bedarf';
  const w = $('wegweiser');
  const zeigen = !!stueck && spielBereit() && wegAn(dt) && !mini.laeuft;
  klasse(w, 'an', zeigen);
  if (!zeigen) return;
  // Der Pfeil zeigt auf die nächste Ecke am Weg (spiel/wege.ts), die Zahl nennt den ganzen Weg
  const { ort: [zx, zy, zz], amZiel, art } = stueck!;
  const d = Math.hypot(zx - pos.x, zy - pos.y, zz - pos.z), weg = amZiel ? d : stueck!.lang;
  const v = new THREE.Vector3(zx, zy + (!amZiel ? 1.6 : zielStation ? (zielStation.figur ? 2 : 1.55) : 2.5), zz).applyMatrix4(kamera.matrixWorldInverse);
  const hinten = v.z > -0.1;
  v.applyMatrix4(kamera.projectionMatrix);
  let x = v.x, y = v.y;
  if (hinten) { x = -x; y = -1; }
  const rx = 0.88, ryo = 0.66, ryu = -0.58;
  const rand = hinten || Math.abs(x) > rx || y > ryo || y < ryu;
  if (rand) {
    const f = Math.max(Math.abs(x) / rx, y > 0 ? y / ryo : y / ryu, 1e-3);
    if (f > 1 || hinten) { x /= f; y /= f; }
  }
  const px = ((x + 1) / 2) * schirm.b, py0 = ((1 - y) / 2) * schirm.h, py = eingabe.touch ? freiVonGriffen(px, py0) : py0;
  stil(w, 'transform', `translate(${halb(px)}px, ${halb(py)}px)`);
  klasse(w, 'tief', py > schirm.h * 0.45);
  stil(w, '--dreh', `${rand ? Math.round((Math.atan2(x, y) * 180) / Math.PI) : 180}deg`);
  // Vor dem Lift ist „Lift · 76 m“ verwirrend: Die Zahl meint den ganzen Weg
  const stelle = art && d < 14 ? (art === 'lift' ? l({ de: 'Lift', en: 'Lift' }) : l({ de: 'Treppe', en: 'Stairs' })) : '', wegText = stelle && d < 4 ? stelle : `${stelle ? `${stelle} · ` : ''}${Math.round(weg)} m`;
  if (w.lastElementChild!.textContent !== wegText) w.lastElementChild!.textContent = wegText;
  w.classList.toggle('nah', (amZiel && d < 3) || (!!stelle && d < 4 && nahe?.id === 'lift'));
  w.classList.toggle('rand', rand);
}

let miniUhr = 0;
function minikarte(dt: number, pos: THREE.Vector3) {
  miniUhr -= dt;
  const mk = $('minikarte'); if (mk.hidden === stand.einst.minikarte) mk.hidden = !stand.einst.minikarte;
  if (miniUhr > 0 || !stand.einst.minikarte || eingabe.touch || schirm.b < 900) return;
  miniUhr = 0.07;
  const c = $<HTMLCanvasElement>('minikarte'), g = c.getContext('2d')!, m = 5.2;
  const stock = stockwerk(pos.y);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, 320, 320);
  g.save();
  g.beginPath(); g.arc(160, 160, 156, 0, 7); g.clip();
  g.fillStyle = '#e9efdc'; g.fillRect(0, 0, 320, 320);
  g.translate(160, 160); g.rotate(spieler.gierwinkel);
  // Norden oben, Osten rechts; danach dreht sich die Karte mit dem Blick
  g.scale(m, m); g.translate(-pos.x, -pos.z);
  for (const b of BEREICHE) {
    if (b.stock !== stock) continue;
    const [x0, z0, x1, z1] = b.flaeche;
    g.fillStyle = b.innen ? '#fbf3e2' : '#dfe8cc'; g.fillRect(x0, z0, x1 - x0, z1 - z0);
    g.globalAlpha = 0.28; g.fillStyle = b.farbe; g.fillRect(x0, z0, x1 - x0, z1 - z0); g.globalAlpha = 1;
    g.strokeStyle = '#17324a'; g.lineWidth = b.innen ? 0.5 : 0.2; g.strokeRect(x0, z0, x1 - x0, z1 - z0);
  }
  const raute = (x: number, z: number, r: number, f: string) => { g.fillStyle = f || 'transparent'; g.strokeStyle = '#17324a'; g.lineWidth = f ? 0.25 : 0.35; g.beginPath(); g.arc(x, z, r * 0.7, 0, 7); g.fill(); g.stroke(); };
  const gleich = (y: number) => stockwerk(y) === stock;
  for (const s of stationen) if (gleich(s.pos.y)) { const f = fortschritt.istGeloest(s.aufgabe.id); raute(s.pos.x, s.pos.z, f ? 0.8 : 1.4, f ? '' : '#fdf8ee'); };
  if (geschichte.aktiv) for (const b of bewohner) if (gleich(b.pos.y) && geschichte.ruft(b.c.id)) raute(b.pos.x, b.pos.z, 1.7, '#ffa62b');
  g.restore();
  g.save();
  g.translate(160, 160); g.rotate(spieler.gierwinkel - spieler.figur.gruppe.rotation.y);
  g.fillStyle = '#17324a'; g.strokeStyle = '#fdf8ee'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill();
  g.restore();
}

// Ort merken, damit man dort weitermacht, wo man aufgehört hat
let merkUhr = 0;
function merkeOrt(dt: number, pos: THREE.Vector3) {
  merkUhr += dt;
  if (merkUhr < 4 || spieler.geschwindigkeit > 6 || Math.abs(pos.y - boden(pos)) > 0.25) return;
  merkUhr = 0; const f = (x: number) => Math.round(x * 100) / 100;
  stand.ort = [f(pos.x), f(pos.y + 0.05), f(pos.z), f(spieler.gierwinkel)]; speichere();
}
// Wer die Seite verlässt oder gerade gereist ist, findet sich dort wieder
addEventListener('pagehide', () => { if (gestartet && spielBereit() && !mini.laeuft && !inDerLuft()) { merkUhr = 9; merkeOrt(0, spieler.position); } });
const boden = (p: THREE.Vector3) => { const h = physik.castRay(new RAPIER.Ray({ x: p.x, y: p.y + 0.3, z: p.z }, { x: 0, y: -1, z: 0 }), 2, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC); return h ? p.y + 0.3 - h.timeOfImpact : -99; };

let ortId = '', ortTimer = 0;
function ortAnzeige(pos: THREE.Vector3) {
  const b = bereichBei(pos.x, pos.y, pos.z);
  if (!b || b.id === ortId) return;
  ortId = b.id;
  const e = $('ortsname');
  e.textContent = l(b.name);
  e.classList.add('an');
  clearTimeout(ortTimer);
  ortTimer = window.setTimeout(() => e.classList.remove('an'), 2400);
  setzeRaum(b.id);
  if (!stand.besucht.includes(b.id)) { stand.besucht.push(b.id); speichere(); }
}

// ---------- Bühne der Geschichte: wer wo steht, wie die Kapsel aussieht ----------
function buehne(sofort = false) {
  const brandl = bewohner.find((x) => x.c.id === 'brandl')!, o = BRANDL_ORTE[geschichte.brandlOrt];
  stelleFigur(brandl, o.ort, o.blick); geschichte.brandlStand = geschichte.brandlOrt;
  // Wird die Kapsel mit allen geöffnet, stehen die sieben im Halbkreis dahinter
  const [kx, , kz] = PUNKTE.kapsel;
  SEITEN.forEach((a, i) => {
    const f = bewohner.find((x) => x.c.id === a.figur)!;
    if (geschichte.alleAmDach) { const [x, z] = DACHRUNDE[i]; stelleFigur(f, [x, DACH_Y, z], Math.atan2(kx - x, kz - z) + Math.PI); } else stelleFigur(f);
  });
  kapsel.siegel(stand.kapsel);
  nachlass.zeige(geschichte.fertig);
  if (sofort) kapsel.setze(stand.kapsel && !!stand.entscheidung && !geschichte.fertig, true);
}

/** Kamera an der Kapsel, siehe Kapselsicht in spiel/geschichte.ts */
let kapselSicht: Kapselsicht | null = null, kapselZeit = 0;
const regie = {
  kapselKamera: (art: Kapselsicht | null) => {
    if (art === 'rund' && (!kapselSicht || kapselSicht === 'schloss')) {
      kapselZeit = 0;
      // Die Figur steht seitlich vor der Kapsel, nie zwischen Kamera und Kapsel
      const [x, y, z] = PUNKTE.kapsel;
      spieler.versetze([x - 1.25, y + 0.05, z + 1.15], Math.atan2(-1.25, 1.15));
    }
    // Danach steht die Kamera wieder hinter der Figur und schaut zur Kapsel
    if (!art && kapselSicht && kapselSicht !== 'schloss') { const [x, y, z] = PUNKTE.kapsel; spieler.versetze([x - 1.25, y + 0.05, z + 1.15], Math.atan2(-1.25, 1.15)); }
    kapselSicht = art;
    spieler.steuerbar = !art; spieler.kameraFrei = !!art;
    document.body.classList.toggle('an-der-kapsel', !!art);
    if (!art) spieler.neigung = 0.2;
  },
  deckel: (offen: boolean) => kapsel.setze(offen),
  ding: (d: Ding | null) => kapsel.inhalt.zeige(d),
  spricht: (id: string) => { gespraech = bewohner.find((b) => b.c.id === id)?.c ?? null; },
  zuBrandl: (f: () => void) => {
    warten = true; eingabeRegeln();
    regie.blende(() => { const { ort: [x, y, z], blick } = BRANDL_ORTE[geschichte.brandlOrt]; spieler.versetze([x - Math.sin(blick) * 1.5, y + 0.05, z - Math.cos(blick) * 1.5], blick + Math.PI); warten = false; eingabeRegeln(); f(); });
  },
  stelle: () => buehne(),
  blende: (f: () => void) => {
    $('blende').classList.add('an');
    setTimeout(() => { f(); setTimeout(() => $('blende').classList.remove('an'), 160); }, 280);
  },
  abschlusscode: () => zeigeCode(sicht),
};

function hebeAuf(id: string) {
  const f = funde.liste.find((x) => x.f.id === id);
  if (!f || stand.fund.includes(id)) return;
  stand.fund.push(id); speichere();
  funde.zeige();
  klang.fund();
  meldung(`${t().fundNeu}: ${l(f.f.name)}`, l(f.f.text), 'buch');
  hud();
}

// ---------- Was ist in Reichweite? ----------
interface Nah { d: number; text: string; f: () => void; id: string; p: THREE.Vector3; h: number; wert: number }
function inReichweite(pos: THREE.Vector3, nur = ''): Nah | null {
  let best: Nah | null = null;
  const vx = -Math.sin(spieler.gierwinkel), vz = -Math.cos(spieler.gierwinkel);
  const pruefe = (p: THREE.Vector3, r: number, id: string, text: () => string, f: () => void, h = 1.2) => {
    if (Math.abs(p.y - pos.y) > 1.6 || (nur && nur !== id)) return;
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (d >= r) return;
    // Was die Kamera ansieht, gewinnt gegen das bloß Nähere
    const c = d < 0.45 ? 1 : ((p.x - pos.x) * vx + (p.z - pos.z) * vz) / d;
    const wert = d * (1.6 - c) * (nahe?.id === id ? 0.85 : 1); // wer schon im Blick ist, bleibt es
    if (!best || wert < best.wert) best = { d, id, text: text(), f, p, h, wert };
  };
  for (const s of stationen) pruefe(s.pos, 1.9, s.aufgabe.id, () => (s.figur ? t().ansprechen : t().untersuchen), () => void oeffne(s), s.figur ? 1.72 : 1.3);
  for (const f of funde.offen) pruefe(f.pos, 1.5, `fund:${f.f.id}`, () => t().aufheben, () => hebeAuf(f.f.id), 0.3);
  for (const b of bewohner) pruefe(b.pos, 2.2, b.c.id, () => t().reden(b.c.name), () => geschichte.rede(b.c), 1.85);
  for (const x of tafeln) pruefe(x.pos, 1.7, x.id, () => t().lesen, () => liesTafel(x.id));
  for (const p of punkte) {
    if (p.id === 'lift') pruefe(p.pos, 1.8, 'lift', () => t().liftNehmen, lift);
    else if (p.id === 'kapsel') pruefe(p.pos, 2.1, 'kapsel', () => t().kapsel, () => { if (geschichte.aktiv) geschichte.kapsel(); else meldung(t().kapselNurAbenteuer); });
    else pruefe(p.pos, 1.7, p.id, () => t().spielen(l(SPIELNAMEN[p.id])), () => mini.oeffne(p.id));
  }
  // Die vielen kleinen Dinge treten hinter allem zurück, was zur Geschichte oder zu Aufgaben gehört
  if (nur) return best;
  const k = best ?? klein?.suche(vx, vz, nahe?.id ?? ''); if (k) return k;
  // Am Vorplatz unter der Eule: hinaufschauen genügt
  const ex = HEIM.x - pos.x, ez = HEIM.z - pos.z, ed = Math.hypot(ex, ez); return ex < -0.5 && ed < 15 && pos.y < 1 && (ex * vx + ez * vz) / ed > 0.55 ? { d: ed, id: 'eule', text: l({ de: 'Mit der Eule fliegen', en: 'Fly with the owl' }), f: eulenflug, p: eulenOrt, h: 0.3, wert: 99 } : null;
}
/** Im Flug steht auf dem Aktionsknopf, was die Eule gerade tun kann */
function flugTat(): Nah | null { const a = flug!.aktion(); return a && { d: 0, id: a.id, text: a.text, f: () => flug!.tu(), p: flug!.pos, h: 0, wert: 0 }; }
let klein: Kleinigkeiten | null = null;
let nahe: Nah | null = null, naheId = '';
function aktionsKnopf(n: Nah | null) {
  nahe = n;
  const k = $('aktion'), id = n ? n.id + n.text : '';
  if (id === naheId) return;
  naheId = id;
  k.classList.toggle('an', !!n);
  if (n) { k.lastElementChild!.textContent = n.text; $('ansage').textContent = n.text; }
}

let inspekt: Station | null = null;
/** Kameraplatz vor einer Figur mit Aufgabe: Abstand und Drehung, einmal beim Öffnen gesucht, damit keine Wand dazwischen ist */
let iLage: [number, number] | null = null;
// Kleine Punkte an allem, was man ansprechen kann; der Aktionsknopf sitzt am Ding selbst
const punktEl: HTMLElement[] = [];
const vAnker = new THREE.Vector3(), vKopf = new THREE.Vector3();
let vorDemDing = false;
function anker(an: boolean, pos: THREE.Vector3) {
  const k = $('aktion');
  let n = 0, amDing = false; tippbar = [];
  const zeige = (p: THREE.Vector3, h: number, art: string, id: string, weit = 11) => {
    if (id !== 'eule' && Math.abs(p.y - pos.y) > 1.6) return;
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (d > weit || (d > 6 && id !== 'eule' && !welt!.zeigt(p))) return;
    vAnker.set(p.x, p.y + h, p.z).applyMatrix4(kamera.matrixWorldInverse);
    if (vAnker.z > -0.3) return;
    vAnker.applyMatrix4(kamera.projectionMatrix);
    if (Math.abs(vAnker.x) > 1 || Math.abs(vAnker.y) > 1) return;
    const x = halb(((vAnker.x + 1) / 2) * schirm.b), y = halb(((1 - vAnker.y) / 2) * schirm.h); tippbar.push({ x, y, id, p, d });
    if (nahe?.id === id && !eingabe.touch) {
      // Steht die eigene Figur davor, rückt der Knopf über ihren Kopf. Er springt nicht hin und her, weil er erst bei deutlichem Abstand wieder ans Ding geht.
      amDing = true; vKopf.set(pos.x, pos.y + 1.95, pos.z).applyMatrix4(kamera.matrixWorldInverse).applyMatrix4(kamera.projectionMatrix);
      const kx = ((vKopf.x + 1) / 2) * schirm.b, ky = ((1 - vKopf.y) / 2) * schirm.h, breit = schirm.h * 0.12 + k.offsetWidth / 2;
      vorDemDing = Math.abs(x - kx) < breit * (vorDemDing ? 1.15 : 1) && y > ky - 30;
      klasse(k, 'welt', true); stil(k, 'left', x + 'px'); stil(k, 'top', (vorDemDing ? Math.max(90, halb(ky - 34)) : y) + 'px'); return;
    }
    if (nahe?.id === id && eingabe.touch) return; // unten steht schon der große Knopf
    let e = punktEl[n];
    if (!e) { e = el('i', 'ankerpunkt'); $('hud').append(e); punktEl.push(e); }
    n++;
    const kl = 'ankerpunkt ' + art + (nahe?.id === id ? ' nah' : ''); if (e.className !== kl) e.className = kl;
    stil(e, 'transform', 'translate(' + x + 'px,' + y + 'px)');
    stil(e, 'opacity', Math.min(1, (weit - d) / (weit * 0.32)).toFixed(2));
  };
  if (an) {
    for (const s of stationen) zeige(s.pos, s.figur ? 1.72 : 1.3, fortschritt.istGeloest(s.aufgabe.id) ? 'fertig' : s === zielStation && geschichte.aktiv ? 'ruft ziel' : 'offen', s.aufgabe.id);
    for (const b of bewohner) zeige(b.pos, 1.85, geschichte.ruft(b.c.id) ? 'ruft' : 'person', b.c.id);
    for (const x of tafeln) zeige(x.pos, 1.2, stand.tafeln.includes(x.id) ? 'fertig' : 'lesen', x.id);
    for (const p of punkte) zeige(p.pos, p.id === 'kapsel' ? 1.6 : 1.2, 'spiel', p.id);
    // Fundstücke zeigen sich erst aus der Nähe
    for (const f of funde.offen) zeige(f.pos, 0.3, 'fund', `fund:${f.f.id}`, 3.6);
    if (pos.x > HEIM.x + 0.5 && pos.y < 1 && pos.z < 0 && !spieler.innen) zeige(eulenOrt, 1, 'spiel', 'eule', 42);
    for (const k of klein?.punkte() ?? []) zeige(k.p, k.h, 'klein', k.id, 5);
  }
  // Ohne Touch behält der Knopf immer sein Aussehen in der Welt, sonst blitzt beim Ausblenden die große Form auf.
  // Ist das Ding gerade nicht im Bild, steht er unten in der Mitte.
  if (eingabe.touch) { klasse(k, 'welt', false); stil(k, 'left', ''); stil(k, 'top', ''); }
  else if (nahe && an && !amDing) { klasse(k, 'welt', true); stil(k, 'left', '50%'); stil(k, 'top', '80%'); }
  for (let i = n; i < punktEl.length; i++) stil(punktEl[i], 'opacity', '0');
}

async function oeffne(s: Station) {
  const vorher = fortschritt.istGeloest(s.aufgabe.id);
  inspekt = s; iLage = null; spieler.kameraFrei = true; spieler.figur.gruppe.visible = false;
  const id = s.aufgabe.id;
  const erg = await zeigeAufgabe(s.aufgabe, dialoge, vorher, { fehler: fortschritt.fehlversuche(id), beiFehler: (n) => fortschritt.merkeFehler(id, n), beiLoesung: (n, gezeigt) => { if (!vorher) fortschritt.loese(s.aufgabe, n, gezeigt); }, loesung: vorher ? fortschritt.geloest[id] : undefined });
  inspekt = null; spieler.kameraFrei = false; spieler.figur.gruppe.visible = true;
  if (!erg.geloest || vorher) return;
  fortschritt.loese(s.aufgabe, erg.versuche, erg.gezeigt);
  setzeStatus(s, true); freutSich(s);
  geschichte.pruefeSeiten();
  if (fortschritt.anzahlGeloest === aufgaben.length && !ABEND) {
    if (quest && !geschichte.aktiv) questFertig(quest, () => zeigeCode(sicht));
    else meldung(quest && !stand.beitrag ? t().alleGeloestWeiter : t().alleGeloest, '', 'code');
  }
  hud();
}

/** Nach einer Lösung schaut die nächste Person im selben Raum kurz herüber und winkt */
function freutSich(s: Station) {
  const p = spieler.position, nah = [...welt!.leben.personen.map((x) => ({ f: x.f, halt: () => x.halt(2.6) })), ...bewohner.map((b) => ({ f: b.f, halt: () => {} })), ...stationen.filter((x) => x.figur && x !== s).map((x) => ({ f: x.figur!, halt: () => {} }))]
    .map((x) => ({ ...x, d: x.f.gruppe.position.distanceTo(p) }))
    .filter((x) => x.d < 6 && x.f.gruppe.visible && Math.abs(x.f.gruppe.position.y - p.y) < 1 && frei(new THREE.Vector3(p.x, p.y + 1.5, p.z), x.f.gruppe.position.clone().setY(p.y + 1.5))).sort((a, b) => a.d - b.d)[0];
  const f = s.figur ?? nah?.f; if (!f) return;
  if (!s.figur) nah.halt();
  blickZu(f, new THREE.Vector3(p.x, p.y + 1.5, p.z)); setTimeout(() => { winke(f, 1.6); }, 350); setTimeout(() => blickZu(f, null), 3200);
}

function liesTafel(id: string) {
  if (!stand.tafeln.includes(id)) {
    stand.tafeln.push(id); speichere();
    meldung(t().tafelFund, t().tafelFundUnter, 'buch');
    hud();
  }
  zeigeTafel(id);
}

// ---------- Reisen ----------
function reise(z: P3, blick: number) {
  if (warten) return;
  warten = true; eingabeRegeln();
  $('blende').classList.add('an');
  setTimeout(() => {
    if (oben.an) oben.aus(); if (flug?.an) { flug.aus(); spieler.kameraFrei = false; } spieler.versetze(z, blick); spieler.neigung = 0.26; merkUhr = 9;
    setTimeout(() => { $('blende').classList.remove('an'); warten = false; eingabeRegeln(); }, 140);
  }, 260);
}
function lift() {
  const w = oeffneFenster({ titel: 'Lift', klasse: 'schmal' });
  const namen = [{ de: '2. Stock: BIO-Saal, Musiksaal, Dachgarten', en: '2nd floor: biology and music rooms, roof garden' }, { de: '1. Stock: Galerie, Sekretariat, Direktion', en: '1st floor: gallery, offices' }, { de: 'Erdgeschoß: Atrium', en: 'Ground floor: atrium' }];
  const hier = stockwerk(spieler.position.y);
  // Beim Aussteigen schaut man unten nach Süden, oben den Gang entlang
  w.inhalt.append(el('div', 'menue-liste', ...namen.map((n, i) => {
    const s = 2 - i, b = knopf(l(n), 'menuepunkt', () => { w.schliessen(); klang.lift(); const [px, py, pz] = PUNKTE.lift[s]; reise([px, py, pz], s ? -Math.PI / 2 : Math.PI); }, s === 0 ? 'runter' : 'hoch');
    b.disabled = s === hier;
    return b;
  })));
}

// ---------- Tasten ----------
let koennen: Koennen | null = null;
function starteFoto() { if (!gestartet || mini.laeuft) return; if (flug?.an) { flug.aus(); spieler.kameraFrei = false; } foto.starte(); document.body.classList.add('foto-an'); }
function taste(c: string) {
  if (foto.an) { if (c === 'Escape' || c === 'KeyP') foto.ende(); else if (c === 'Space') foto.ausloesen(); return; }
  if (mini.laeuft) { if (c === 'Escape') mini.abbrechen(); return; }
  if (!spielBereit()) return;
  if (oben.an) { if (c === 'Escape' || c === 'KeyO') oben.ende(); else if (c === 'KeyM') zeigeKarte(sicht); return; }
  if (flug?.an) { if (c === 'Escape' || c === 'KeyU') flug.ende(); else if (c === 'KeyM') zeigeKarte(sicht); return; }
  if (c === 'KeyO') { vonOben(); return; }
  if (c === 'KeyU') { eulenflug(); return; }
  if (koennen?.taste(c)) return;
  if (c === 'KeyM') zeigeKarte(sicht);
  if (c === 'KeyJ') zeigeJournal(sicht);
    if (c === 'KeyH') zeigeWeg();
  if (c === 'Escape') zeigeMenue(sicht);
}
eingabe.beiTaste = taste;
eingabe.beiAktion = () => { if (flug?.an) { if (spielBereit()) flug.tu(); return; } if (!oben.an && spielBereit() && !mini.laeuft && nahe) nahe.f(); };

beiSprachwechsel(() => { startTexte(); if (!document.body.classList.contains('geladen')) return; baueStart(); baueHud(); flug?.beschrifte(); naheId = ''; zielText = ''; ortId = ''; hud(); });

// ---------- Gesprächskamera ----------
let gespraech: Charakter | null = null;
setzeGespraechKamera((c) => {
  gespraech = c; spieler.kameraFrei = !!c || !!kapselSicht; gSeite = 0; gZeit = 0;
  if (!c) spieler.figur.gruppe.visible = true;
  document.body.classList.toggle('im-gespraech', !!c);
  if (c) spieler.drehe(Math.atan2(c.ort[0] - spieler.position.x, c.ort[2] - spieler.position.z) + Math.PI);
});
let gSeite = 0, gZeit = 0, tafelBlick = false;
/** Gesprächskamera: Abstand hinter der Figur, seitlich, Höhe */
const G_QUER = [[0.6, 1.05, 1.62], [0.55, 0.7, 1.72], [0.28, 0.5, 1.88]], G_HOCH = [[1.25, 0.42, 1.72], [0.7, 0.36, 1.8], [0.3, 0.3, 1.9]];
addEventListener('resize', () => { gSeite = 0; }); // nach dem Drehen des Geräts neu einrichten
const frei = (von: THREE.Vector3, nach: THREE.Vector3) => { const r = nach.clone().sub(von), l = r.length(); return !physik.castRay(new RAPIER.Ray(von, r.normalize()), l + 0.25, true, undefined, FILTER_KAMERA); };
const kZiel = new THREE.Vector3(), kBlick = new THREE.Vector3(), kBlickAkt = new THREE.Vector3(); let ersterBlick = true;
function freieKamera(dt: number, zeit: number) {
  let schnell = 5;
  if (oben.an && !figurAnsicht) { const f = 42; if (Math.abs(kamera.fov - f) > 0.01) { kamera.fov = f; kamera.updateProjectionMatrix(); } kamera.position.copy(oben.ort); kamera.lookAt(oben.blick); kBlickAkt.copy(oben.blick); return; }
  if (flug?.an && !figurAnsicht) { const f = grundFov() + flug.fov; if (Math.abs(kamera.fov - f) > 0.01) { kamera.fov = f; kamera.updateProjectionMatrix(); } kamera.position.copy(flug.ort); kamera.lookAt(flug.blick); kamera.rotateZ(flug.neigeBild); kBlickAkt.copy(flug.blick); flug.sicht(); return; }
  if (figurAnsicht) {
    fIst += (fSoll - fIst) * Math.min(1, dt * 7); spieler.drehe(fVorn + fIst);
    const g = spieler.figur.gruppe, r = fVorn, auge = augenhoehe(spieler.figur);
    // Für Kopf, Oberkörper und Beine ein längeres Brennmaß, damit das Gesicht nicht verzerrt
    const fov = figurBlick === 'ganz' ? grundFov() : kamera.aspect < 0.8 ? 50 : 34; if (Math.abs(kamera.fov - fov) > 0.05) { kamera.fov += (fov - kamera.fov) * Math.min(1, dt * 6); kamera.updateProjectionMatrix(); }
    const vorn = new THREE.Vector3(-Math.sin(r), 0, -Math.cos(r)), quer = new THREE.Vector3(vorn.z, 0, -vorn.x);
    // Die Figur steht groß im freien Teil des Bilds: neben dem Fenster oder, am Handy hochkant, über dem Blatt
    const f = document.querySelector('.fenster')?.getBoundingClientRect(), tanH = Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2));
    if (figurBlick !== 'ganz') {
      // mitte = Höhe der Bildmitte, hoehe = wie viel zu sehen ist
      const [mitte, hoehe] = figurBlick === 'kopf' ? [auge - 0.03, 0.62] : figurBlick === 'oben' ? [auge * 0.8, 0.98] : [auge * 0.29, 1.12], tan = Math.tan(THREE.MathUtils.degToRad(fov / 2)), blatt = !!f && f.width > innerWidth * 0.8 && f.top > innerHeight * 0.15;
      const freiH = blatt ? THREE.MathUtils.clamp(f!.top / innerHeight, 0.25, 1) : 1, d = THREE.MathUtils.clamp(hoehe / (2 * tan * freiH), 0.95, 5), anteil = blatt || !f ? 0 : Math.min(0.62, f.width / innerWidth);
      kZiel.copy(g.position).addScaledVector(vorn, d).add(new THREE.Vector3(0, mitte + 0.06, 0));
      kBlick.copy(g.position).add(new THREE.Vector3(0, mitte - (0.5 - freiH / 2) * 2 * tan * d, 0)).addScaledVector(quer, d * tan * kamera.aspect * anteil);
    } else if (f && f.width > innerWidth * 0.8 && f.top > innerHeight * 0.15) {
      const freiH = THREE.MathUtils.clamp(f.top / innerHeight, 0.25, 1), d = THREE.MathUtils.clamp(2.35 / (2 * tanH * freiH), 2.2, 7);
      kZiel.copy(g.position).addScaledVector(vorn, d).add(new THREE.Vector3(0, 1.15, 0));
      kBlick.copy(g.position).add(new THREE.Vector3(0, 0.9 - (0.5 - freiH / 2) * 2 * tanH * d, 0));
    } else {
      const anteil = f ? Math.min(0.62, f.width / innerWidth) : 0.35, d = innerHeight < 480 ? 3.0 : 2.25, halb = d * tanH * kamera.aspect;
      kZiel.copy(g.position).addScaledVector(vorn, d).add(new THREE.Vector3(0, 1.3, 0));
      kBlick.copy(g.position).add(new THREE.Vector3(0, 0.95, 0)).addScaledVector(quer, halb * anteil);
    }
  } else if (inspekt) {
    // Nah an das Ding heran, das Ding steht links, die Aufgabe rechts daneben
    const s = inspekt, hoch = innerWidth < 760 && innerHeight > innerWidth, kopf = s.figur ? 1.5 : 1.08, fov = 40, tanH = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const zuMir = s.figur ? Math.atan2(spieler.position.x - s.pos.x, spieler.position.z - s.pos.z) + Math.PI : s.gruppe.rotation.y;
    if (s.figur && !iLage) {
      const auge = s.pos.clone().add(new THREE.Vector3(0, kopf, 0));
      iLage = [1.1, 0];
      suche: for (const d of [2, 1.5, 1.1]) for (const g of [0, 35, -35, 70, -70, 110, -110]) {
        const w = zuMir + THREE.MathUtils.degToRad(g), q = hoch ? 0 : d * tanH * kamera.aspect * 0.42;
        if (frei(auge, new THREE.Vector3(s.pos.x - Math.sin(w) * d - Math.cos(w) * q, s.pos.y + kopf + 0.32, s.pos.z - Math.cos(w) * d + Math.sin(w) * q))) { iLage = [d, w - zuMir]; break suche; }
      }
    }
    const d = s.figur ? iLage![0] : 1.35, dr = zuMir + (s.figur ? iLage![1] : 0);
    const vorn = new THREE.Vector3(-Math.sin(dr), 0, -Math.cos(dr)), quer = new THREE.Vector3(-vorn.z, 0, vorn.x);
    if (Math.abs(kamera.fov - fov) > 0.01) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
    const halbH = d * tanH, halbB = halbH * kamera.aspect;
    kZiel.copy(s.pos).addScaledVector(vorn, d).add(new THREE.Vector3(0, kopf + 0.32, 0));
    kBlick.copy(s.pos).add(new THREE.Vector3(0, kopf - (hoch ? halbH * (s.figur ? 0.4 : 0.55) : 0), 0)).addScaledVector(quer, hoch ? 0 : -halbB * 0.42);
    kZiel.addScaledVector(quer, hoch ? 0 : -halbB * 0.42);
    schnell = 6;
  } else if (geschichte instanceof Abend && geschichte.blick) {
    // Die Tafel, die gerade aufgeht
    const fov = innerHeight > innerWidth ? 58 : 46; if (Math.abs(kamera.fov - fov) > 0.01) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
    kZiel.copy(geschichte.blick.ort); kBlick.copy(geschichte.blick.ziel); schnell = 5; spieler.figur.gruppe.visible = false; if (!tafelBlick) { tafelBlick = true; document.body.classList.add('schaut-tafel'); }
  } else if (kapselSicht) {
    // Die Kapsel bleibt im Bild: beim Schloss links der Mitte, danach ein langsamer Halbkreis auf der Südseite
    const [x, y, z] = PUNKTE.kapsel, hoch = innerWidth < 760 && innerHeight > innerWidth;
    kapselZeit += dt;
    const fov = hoch ? 52 : 40; if (Math.abs(kamera.fov - fov) > 0.01) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
    if (kapselSicht === 'schloss') {
      const d = 1.9, halbB = d * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * kamera.aspect, seite = hoch ? 0 : halbB * 0.42;
      kZiel.set(x + seite, y + 1.75, z + d); kBlick.set(x + seite, y + (hoch ? 1.05 : 1.38), z);
    } else if (kapselSicht === 'ding') {
      kZiel.set(x + 0.1, y + 1.93, z + (hoch ? 1.5 : 1.18)); kBlick.set(x, y + (hoch ? 1.4 : 1.47), z + 0.06);
    } else if (kapselSicht === 'sprecher') {
      const f = bewohner.find((b) => b.c === gespraech) ?? bewohner.find((b) => b.c.id === 'brandl')!;
      kZiel.set(f.pos.x * 0.65, f.pos.y + 1.62, f.pos.z + (hoch ? 2.4 : 2.0)); kBlick.set(f.pos.x, f.pos.y + (hoch ? 1.15 : 1.36), f.pos.z);
    } else {
      const w = 0.85 - 1.5 * (stand.einst.ruhig ? 0.5 : Math.min(1, kapselZeit / 26)), r = hoch ? 4.2 : 3.5;
      kZiel.set(x + Math.sin(w) * r, y + 1.95, z + Math.cos(w) * r); kBlick.set(x, y + (hoch ? 1.0 : 1.3), z);
    }
    spieler.figur.gruppe.visible = kapselSicht === 'rund';
    schnell = kapselSicht === 'sprecher' ? 60 : 3; // zwischen Leuten wird geschnitten, nicht geschwenkt
  } else if (gespraech) {
    // Über die Schulter, Figur am Bildrand, das Gegenüber im rechten Drittel
    const c = new THREE.Vector3(...gespraech.ort), p = spieler.position, hin = c.clone().sub(p).setY(0).normalize(), quer = new THREE.Vector3(-hin.z, 0, hin.x);
    const kopf = p.clone().add(new THREE.Vector3(0, 1.5, 0));
    const hochkant = innerHeight > innerWidth, niedrig = innerHeight < 480;
    // Augenhöhe des Gegenübers: Die Figuren sind verschieden groß
    const gegen = bewohner.find((b) => b.c.id === gespraech!.id), augen = gegen ? augenhoehe(gegen.f) : 1.5;
    // Standorte hinter der Schulter, vom weiten zum engen; ist kein Platz (Wand im Rücken), rückt die Kamera näher und höher
    const ORTE = hochkant ? G_HOCH : G_QUER;
    const ort = (i: number, seite: number) => p.clone().addScaledVector(hin, -ORTE[i][0]).addScaledVector(quer, ORTE[i][1] * seite).add(new THREE.Vector3(0, ORTE[i][2], 0));
    if (!gSeite) { gSeite = 9; for (let i = ABEND && hochkant ? 1 : 0; i < ORTE.length && gSeite === 9; i++) for (const s of [1, -1]) if (frei(kopf, ort(i, s))) { gSeite = s * (i + 1); break; } }
    const abstand = Math.max(0.8, Math.hypot(c.x - p.x, c.z - p.z));
    let fov = 43;
    // Beim Reden rückt das Bild langsam näher ans Gesicht: halbe Bildhöhe von 50 auf 37 cm
    gZeit += dt; const naeher = stand.einst.ruhig ? 0.7 : THREE.MathUtils.smoothstep(gZeit, 0.6, 9), halb = 0.5 - 0.13 * naeher;
    if (gSeite === 9) {
      // Letzter Ausweg: aus den eigenen Augen. Das Sichtfeld richtet sich nach dem Abstand, damit Kopf und Schultern ganz im Bild sind
      kZiel.copy(kopf).addScaledVector(hin, 0.25);
      kBlick.copy(c).add(new THREE.Vector3(0, augen - 0.12, 0));
      fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan((hochkant ? 0.75 : 0.5) / Math.max(0.5, abstand - 0.25))), 36, 78);
    } else {
      kZiel.copy(ort(Math.abs(gSeite) - 1, Math.sign(gSeite)));
      kBlick.copy(c).add(new THREE.Vector3(0, augen - 0.08, 0)).addScaledVector(quer, -(hochkant ? 0.12 : 0.6 * halb) * Math.sign(gSeite));
      // Querformat: Vom Gegenüber ist immer gleich viel zu sehen (rund ein Meter Höhe), egal wie weit weg die beiden stehen. Das Gesicht liegt im oberen Drittel.
      if (!hochkant) { fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(halb / kZiel.distanceTo(kBlick))), 14, 44); if (!niedrig) kBlick.y -= 0.09; }
    }
    // Der Text liegt unten über dem Bild: das Gesicht gehört in den freien Teil darüber
    if (hochkant) kBlick.y -= 0.36 * (abstand / 1.8); else if (niedrig) kBlick.y -= gSeite === 9 ? 0.3 : 0.16;
    spieler.figur.gruppe.visible = gSeite !== 9;
    if (Math.abs(kamera.fov - fov) > 0.01) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
    schnell = 4;
  } else if (!gestartet) {
    const w = stand.einst.ruhig ? 0 : Math.sin(zeit * 0.06) * 0.35;
    // Hochformat: Eingang und Leute stehen im freien Streifen über dem Titel, die Kamera wandert dort nur wenig
    if (innerWidth < innerHeight) { kZiel.set(3.5 + Math.sin(w) * 2.5, 2.6, -22); kBlick.set(1, -9.8, 2); }
    else { kZiel.set(9 + Math.sin(w) * 5, 2 + Math.cos(w) * 0.4, -26); kBlick.set(innerWidth > 900 ? 3.5 : 1, innerWidth > 900 ? 4.2 : 2, 2); } // Eingang, Leute und Himmel rechts neben dem Titel
    schnell = 1.2;
  } else return;
  const sprung = ersterBlick || kamera.position.distanceTo(kZiel) > 30; ersterBlick = false;
  kamera.position.lerp(kZiel, sprung ? 1 : Math.min(1, dt * schnell));
  kBlickAkt.lerp(kBlick, sprung ? 1 : Math.min(1, dt * schnell * 1.4));
  kamera.lookAt(kBlickAkt);
}

// ---------- Schleife ----------
let angehalten = false, zeit = 0, bildNr = 0;
/**
 * Bremse: Der Browser nimmt Bilder schneller an, als eine schwache Grafikkarte sie zeichnet. Dann staut es sich, und nach ein paar
 * Sekunden steht das Bild für eine halbe bis mehrere Sekunden. Deshalb geht ein neues Bild erst hinaus, wenn höchstens eines noch in Arbeit ist.
 * Auf ein Bild wird bis zu 3 Sekunden gewartet. Früher waren es 100 ms: Genau die langsamsten Geräte bekamen dann trotzdem Nachschub, bis nichts mehr ging.
 */
const zaeune: { z: WebGLSync; t: number }[] = [];
/** Wartet, bis die Grafikkarte alles Bisherige gezeichnet hat */
async function grafikDa() {
  const gl = renderer.getContext() as WebGL2RenderingContext, z = renderer.capabilities.isWebGL2 ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null; if (!z) return;
  gl.flush(); const ende = performance.now() + 6000;
  do await new Promise((r) => setTimeout(r, 12)); while (!grafikWeg && gl.getSyncParameter(z, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < ende);
  gl.deleteSync(z);
}
function schleife(jetzt: number) {
  requestAnimationFrame(schleife);
  const gl = renderer.capabilities.isWebGL2 ? (renderer.getContext() as WebGL2RenderingContext) : null;
  if (gl && !grafikWeg) {
    while (zaeune.length) {
      const fertig = gl.getSyncParameter(zaeune[0].z, gl.SYNC_STATUS) === gl.SIGNALED; if (fertig) zaunMeldet = true;
      else if (performance.now() - zaeune[0].t < (zaunMeldet ? 3000 : 400)) break; // meldet ein Browser nie „fertig“, darf er nicht stehen bleiben
      gl.deleteSync(zaeune.shift()!.z);
    }
    if (!schirmbilder++) luft = !zaeune.length; // beim ersten Schirmbild danach schon fertig?
  }
  const rast = gestartet && !!spieler && !mini.laeuft && !fahrt.laeuft && performance.now() - regung > 20000; if (rast !== takt.rast) { takt.rast = rast; automatik.ruhe(600); }
  const ms = takt.faellig(jetzt); if (ms === null || zaeune.length >= 2) return;
  takt.gezeichnet(jetzt); schirmbilder = 0;
  if (angehalten || grafikWeg) return;
  if (gestartet && !document.hidden) { if (!rast || ms > 250) automatik.miss(ms, luft, rechenzeit); }
  else if (!document.hidden && document.body.classList.contains('geladen')) automatik.wache(ms);
  const start = performance.now(); pforte.pflege(ms); bild(Math.min(ms / 1000, 1 / 20)); rechenzeit = performance.now() - start;
  if (gl) { const z = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (z) { zaeune.push({ z, t: performance.now() }); gl.flush(); } }
}
let schirmbilder = 0, luft = false, rechenzeit = 0, zaunMeldet = false;
/** Wann zuletzt jemand etwas getan hat oder die Kamera sich bewegt hat (siehe Bildtakt.rast) */
let regung = performance.now();
for (const n of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove']) addEventListener(n, () => { regung = performance.now(); }, { passive: true, capture: true });

/** Wo die Kamera im letzten Bild stand */
const letzteLage = new THREE.PerspectiveCamera();
let kurzNr = 0;
function bild(dt: number) {
  zeit += dt; fahrt.vor(kamera);
  const fuehrte = spieler.kameraFrei; gehWeiter(dt); eingabe.lesen(); if (gehen.ziel && (eingabe.selbst || eingabe.springen)) { gehen.ab(); eingabe.lenkung = null; }
  if (oben.an) oben.update(dt, eingabe, spieler.position, stand.einst.ruhig); else if (flug?.an) { if (spielBereit()) flug.update(dt, eingabe, stand.einst.ruhig); } else { pruefeHinaus(dt); flug?.nachlauf(dt); } eingabe.ohneFangen = inDerLuft();
  if (tafelBlick && !(geschichte as Abend).blick) { tafelBlick = false; document.body.classList.remove('schaut-tafel'); spieler.kameraFrei = !!gespraech || !!inspekt; spieler.figur.gruppe.visible = !inspekt; }
  if (!gestartet || figurAnsicht || inDerLuft() || gespraech || inspekt || kapselSicht || (geschichte instanceof Abend && geschichte.blick)) spieler.kameraFrei = true;
  mini.update(dt, zeit);
  spieler.update(dt, eingabe, zeit);
  const pos = spieler.position;
  // Gibt ein Gespräch oder eine Aufgabe die Kamera frei, gleitet sie hinter die Figur zurück
  if (fuehrte && !spieler.kameraFrei && gestartet && !foto.an && !warten && !fahrt.laeuft && !stand.einst.ruhig && kamera.position.distanceTo(letzteLage.position) > 0.3 && kamera.position.distanceTo(letzteLage.position) < 9) fahrt.starte(letzteLage, 0.7);
  if (!foto.an) freieKamera(dt, zeit); else foto.update(dt, zeit);
  fahrt.nach(kamera, dt); if (kamera.position.distanceToSquared(letzteLage.position) > 4e-6) regung = performance.now(); letzteLage.position.copy(kamera.position); letzteLage.quaternion.copy(kamera.quaternion); letzteLage.fov = kamera.fov;
  const innen = istInnen(kamera.position.x, kamera.position.y, kamera.position.z);
  spieler.innen = istInnen(pos.x, pos.y, pos.z);
  setzeInnen(spieler.innen);
  const mitte = oben.an ? oben.mitte : flug?.an ? flug.mitte : gestartet && !mini.laeuft ? pos : kamera.position;
  welt!.himmel.vonOben(inDerLuft() ? kamera.position.y : 0, flug?.an); welt!.himmel.update(dt, zeit, mitte, innen, flug?.an ? flug.pos : undefined);
  welt!.leben.update(dt, zeit, mitte, welt!.zeigt);
  if (gestartet && ++kurzNr % 8 === 0) kuerzeNaechste();
  if (gestartet) welt!.leben.takt.update(dt, zeit, mitte, kamera, stufe, spielBereit() && !mini.laeuft && !gespraech && !kapselSicht, warten, welt!.zeigt);
  klein ??= new Kleinigkeiten(szene, welt!, spieler, kamera, $('hud'), () => [...welt!.leben.personen.map((p) => p.f.gruppe.position), ...bewohner.map((b) => b.pos)], (art, ding, neu) => { auftragTat(art, ding, ortId, neu); zielNeu = 0; hud(); });
  if (gestartet && !koennen) koennen = new Koennen(szene, physik, spieler, eingabe, welt!, (s) => klein!.blase(s, () => spieler.position.setY(spieler.position.y + 2.05), spieler.figur));
  koennen?.update(dt, gestartet && spielBereit() && !mini.laeuft && !foto.an, mini.laeuft);
  winterspur?.update(dt);
  klein.update(dt, pos, gestartet && spielBereit() && !mini.laeuft); klein.zeichne2d(dt, stand.einst.ruhig);
  welt!.sichtbarkeit(kamera.position, gestartet && !mini.laeuft && !inDerLuft() && kamera.position.y < pos.y + 8 ? pos.y : undefined);
  // Kleine Dinge, die man von hier nicht sieht oder nicht erkennt, kosten sonst je zwei bis zwanzig Zeichenaufrufe
  const nahGenug = (p: THREE.Vector3, w: number) => p.distanceToSquared(kamera.position) < w * w && welt!.offen(p);
  for (const x of tafeln) x.g.visible = nahGenug(x.pos, [32, 45, 60][stufe]);
  for (const x of funde.liste) x.g.visible = !x.weg && nahGenug(x.pos, [14, 22, 30][stufe]);
  nachlass.update(nahGenug);
  kapsel.gruppe.visible = !!kapselSicht || nahGenug(kapsel.gruppe.position, 45);
  animiere(stationen, zeit, inspekt?.figur ? kamera.position : mitte, welt!.zeigt); // wer eine Aufgabe stellt, schaut in die Kamera
  animiereCharaktere(bewohner, zeit, mitte, (id) => geschichte.ruft(id), gespraech?.id ?? null, welt!.zeigt);
  if (geschichte instanceof Abend) geschichte.update(dt, zeit, welt!.zeigt, stand.einst.ruhig);
  // Niemand steht der Kamera im Bild: wer zu nah davor oder zwischen Kamera und Aufgabe steht, wird für den Moment ausgeblendet
  raeumeSicht(kamera.position, [spieler.figur, inspekt?.figur, gespraech ? bewohner.find((b) => b.c.id === gespraech!.id)?.f : null], inspekt ? 1.5 : 1.1, inspekt?.pos);
  kapsel.update(dt);
  if (gestartet) {
    const frei = spielBereit() && !mini.laeuft && !tafelBlick && !inDerLuft(), imFlug = !!flug?.an && spielBereit();
    if (frei) { ortAnzeige(pos); merkeOrt(dt, pos); }
    aktionsKnopf(frei ? inReichweite(pos) : imFlug ? flugTat() : null);
    anker(frei, pos); if (imFlug && nahe && !eingabe.touch) { const k = $('aktion'); klasse(k, 'welt', true); stil(k, 'left', '50%'); stil(k, 'top', '84%'); }
    if (!imRundgang()) zielAnzeige(dt, pos);
    minikarte(dt, pos);
    tipps(dt); if (oben.an) { kamera.updateMatrixWorld(); oben.beschrifte(); }
  }
  // Schattenbild in jedem Bild: Das Feste liegt bereit, neu gezeichnet wird nur das Bewegliche (siehe Himmel)
  bildNr++; SICHT.uSichtPh.value = nach.moeglich && stufe > 0 ? 1 + (bildNr % 16) : 0; renderer.shadowMap.needsUpdate = welt!.schatten;
  welt!.licht();
  // Grundbelichtung: drinnen etwas offener als im Sonnenlicht, nachts weit offen. Den Rest führt die Bildkette nach.
  const bel = innen ? 1.1 + 0.5 * welt!.himmel.nacht : (stufe > 0 ? 0.8 : 1) + 0.25 * welt!.himmel.nacht; // „Niedrig“ hat keine nachgeführte Belichtung
  nach.hoechstens = innen ? 2.1 : 2.1 - 1.1 * welt!.himmel.nacht;
  nach.belichtung += (bel - nach.belichtung) * Math.min(1, dt * 2.5);
  renderer.render(szene, kamera);
}

laden().catch((e) => {
  console.error(e);
  (window as unknown as { ladeHinweis: (fehler: boolean, genau: string) => void }).ladeHinweis(true, String(e?.message ?? e).slice(0, 160)); // siehe index.html
});

// Zugriff für automatische Tests und die Fehlersuche in der Konsole
(window as unknown as { spiel: unknown }).spiel = {
  get rast() { return takt.rast; },
  get spieler() { return spieler; }, get stationen() { return stationen; }, get fortschritt() { return fortschritt; }, get geschichte() { return geschichte; },
  get mini() { return mini; }, get stufe() { return stufe; }, get nahe() { return nahe?.id ?? null; }, get physik() { return physik; }, get info() { return renderer.info.render; },
  get welt() { return welt; }, get nach() { return nach; }, renderer, szene, kamera,
  get takt() { return welt?.leben.takt; }, get klein() { return klein; }, get koennen() { return koennen; }, get kapsel() { return kapsel; }, get bewohner() { return bewohner; },
  stand, eingabe, oeffne, starte, reise,
  weg: (p: THREE.Vector3, z: P3) => wegsuche.suche(p, z),
  automatik, oben, vonOben, get flug() { return flug; }, eulenflug,
  anhalten: (a: boolean) => { angehalten = a; },
  // Prüfungen wollen das vollständige Bild, auch wenn sie dafür warten
  lager: lagerStand, lagerGrenze,
  tick: (n: number, dt = 1 / 60) => { const an = pforte.an; pforte.an = false; for (let i = 0; i < n; i++) bild(dt); pforte.an = an; },
  pforte,
};
