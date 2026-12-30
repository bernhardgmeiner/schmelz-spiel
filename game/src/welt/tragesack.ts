// Der Rucksack, den die Figuren tragen: Statt der Schachtel aus der Datei ein genähter Schulrucksack mit
// Wölbung, Boden in dunklem Stoff, Vortasche, Zippverschlüssen, Netztaschen, Flasche und Griff. Die Riemen bleiben, sie sind auf die Kleidung gelegt.

import * as THREE from 'three';

type Rahmen = number[]; // Bereich im Stoffbild: links, unten, rechts, oben (von unten gezählt)
type Punkt = (u: number, v: number, o: THREE.Vector3) => void;
const S = THREE.MathUtils.smoothstep, hoch = (x: number, n: number) => Math.sign(x) * Math.abs(x) ** n;

/** netz = Rucksack aus der Datei, raum = in den Raum der Figur, namen = Gelenke; hell/dunkel = Bereiche für Hauptstoff und Besatz */
export function tragesack(netz: THREE.BufferGeometry, raum: THREE.Matrix4, namen: string[], hell: Rahmen, dunkel: Rahmen) {
  const pos = netz.getAttribute('position'), uv = netz.getAttribute('uv'), si = netz.getAttribute('skinIndex'), sw = netz.getAttribute('skinWeight'), ix = netz.index;
  const s3 = namen.indexOf('spine_03'), s2 = namen.indexOf('spine_02'); if (!ix || s3 < 0 || s2 < 0) return;
  // Alles, was fest am Rücken hängt (0,7 Brust, 0,3 Bauch), ist der Sack; der Rest sind Riemen
  const istSack = new Uint8Array(pos.count), v = new THREE.Vector3(), box = new THREE.Box3();
  for (let i = 0; i < pos.count; i++) {
    let a = 0, b = 0; for (let j = 0; j < 4; j++) { const k = si.getComponent(i, j), w = sw.getComponent(i, j); if (k === s3) a += w; else if (k === s2) b += w; }
    if (Math.abs(a - 0.7) > 0.012 || Math.abs(b - 0.3) > 0.012) continue;
    istSack[i] = 1; const x = uv.getX(i), y = 1 - uv.getY(i);
    if (x >= hell[0] && x <= hell[2] && y >= hell[1] && y <= hell[3]) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(raum));
  }
  // Riemen folgen der Schulter, nicht dem Oberarm: Mit hängenden Armen standen sie sonst als Zacken ab
  for (const s of ['_l', '_r']) { const o = namen.indexOf('upperarm' + s), c = namen.indexOf('clavicle' + s); if (o < 0 || c < 0) continue; for (let i = 0; i < pos.count; i++) for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === o && sw.getComponent(i, j) > 0) {
    const w = sw.getComponent(i, j); let z = -1; for (let m = 0; m < 4; m++) if (si.getComponent(i, m) === c && sw.getComponent(i, m) > 0) z = m; if (z < 0) for (let m = 0; m < 4; m++) if (sw.getComponent(i, m) === 0) { z = m; si.setComponent(i, m, c); break; }
    if (z >= 0) { sw.setComponent(i, j, w * 0.45); sw.setComponent(i, z, sw.getComponent(i, z) + w * 0.55); }
  } }
  if (box.isEmpty()) return;
  // Unten läuft der Riemen unter dem Arm nach hinten. In der Ruhehaltung (Arme waagrecht) ist dort Platz, bei hängenden Armen ragte er davor heraus: seitlich an den Rumpf heranholen und schräg nach unten führen
  { const w = box.max.x, h = box.max.y - box.min.y, kehrt = raum.clone().invert();
    for (let i = 0; i < pos.count; i++) if (!istSack[i]) {
      v.fromBufferAttribute(pos, i).applyMatrix4(raum); const x = Math.abs(v.x), unten = 1 - S((v.y - box.min.y) / h, 0.5, 0.68), drueber = Math.max(0, x - w * 0.86); if (!unten || !drueber) continue;
      v.x = Math.sign(v.x) * (x - drueber * 0.34 * unten); v.y -= drueber * 0.7 * unten * S(v.z, -0.03, 0.05); v.applyMatrix4(kehrt); pos.setXYZ(i, v.x, v.y, v.z);
    } }
  const mx = (box.min.x + box.max.x) / 2, B = (box.max.x - box.min.x) / 2, H = box.max.y - box.min.y, y0 = box.min.y, zr = box.max.z + 0.004, T = Math.max(0.15, (box.max.z - box.min.z) * 1.12), k = H / 0.42;

  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), innen = new THREE.Vector3();
  /** Fläche über einem Gitter; stoff wählt je Reihe den Bereich, mitte gibt an, wo innen ist (für die Richtung der Normalen) */
  const flaeche = (f: Punkt, nu: number, nv: number, stoff: (v: number) => Rahmen, mitte: (u: number, v: number, o: THREE.Vector3) => void) => {
    let vorher: Rahmen | null = null, reihe = -1;
    const zeile = (q: number, r: Rahmen) => {
      const start = P.length / 3;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, e = 0.004, um = Math.min(1 - e, Math.max(e, u)), vm = Math.min(1 - e, Math.max(e, q));
        f(u, q, a); f(um + e, vm, b); f(um - e, vm, c); b.sub(c); f(um, vm + e, c); f(um, vm - e, d); c.sub(d); b.cross(c); if (b.lengthSq() < 1e-16) b.set(0, 1, 0); b.normalize();
        mitte(u, q, innen); if (b.dot(c.copy(a).sub(innen)) < 0) b.negate();
        P.push(a.x, a.y, a.z); N.push(b.x, b.y, b.z);
        const tu = 0.08 + 0.84 * Math.abs(((((a.x - mx) * 2.2 + (a.z - zr) * 2.2 + 9) % 2) + 2) % 2 - 1), tv = 0.08 + 0.84 * Math.abs(((a.y - y0) * 2.2) % 2 - 1);
        U.push(r[0] + (r[2] - r[0]) * tu, 1 - (r[1] + (r[3] - r[1]) * tv));
      }
      return start;
    };
    for (let j = 0; j < nv; j++) {
      const r = stoff((j + 0.5) / nv); if (r !== vorher) { reihe = zeile(j / nv, r); vorher = r; }
      const oben = zeile((j + 1) / nv, r);
      for (let i = 0; i < nu; i++) {
        const q = [reihe + i, reihe + i + 1, oben + i + 1, oben + i];
        for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { // Umlauf nach der Normalen richten
          a.fromArray(P, t[0] * 3); b.fromArray(P, t[1] * 3).sub(a); c.fromArray(P, t[2] * 3).sub(a); b.cross(c); d.fromArray(N, t[0] * 3).add(c.fromArray(N, t[1] * 3)).add(c.fromArray(N, t[2] * 3));
          if (b.lengthSq() < 1e-18) continue; if (b.dot(d) >= 0) I.push(t[0], t[1], t[2]); else I.push(t[0], t[2], t[1]);
        }
      }
      reihe = oben;
    }
  };
  /** Kissen: runder Kasten um einen Punkt; bauch = Wölbung nach hinten */
  const kissen = (x: number, y: number, z: number, bx: number, by: number, bz: number, n: number, nu: number, nv: number, stoff: (v: number) => Rahmen, form?: (o: THREE.Vector3, v: number) => void) =>
    flaeche((u, w, o) => { const p = -u * Math.PI * 2, t = (w - 0.5) * Math.PI, r = Math.abs(Math.cos(t)) ** n; o.set(x + hoch(Math.cos(p), n) * r * bx, y + hoch(Math.sin(t), n) * by, z + hoch(Math.sin(p), n) * r * bz); form?.(o, w); }, nu, nv, stoff, (_u, _v, o) => o.set(x, y, z));
  /** Schnur oder Band entlang einer Kurve */
  const schnur = (kurve: (t: number, o: THREE.Vector3) => void, breit: number, dick: number, nv: number, r: Rahmen, quer: THREE.Vector3, nu = 6) => {
    const t0 = new THREE.Vector3(), t1 = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
    flaeche((u, w, o) => { kurve(w, m); kurve(Math.min(1, w + 0.01), t1); kurve(Math.max(0, w - 0.01), t0); t1.sub(t0).normalize(); s.copy(quer).addScaledVector(t1, -quer.dot(t1)).normalize(); n.crossVectors(t1, s); const p = u * Math.PI * 2; o.copy(m).addScaledVector(s, Math.cos(p) * breit).addScaledVector(n, Math.sin(p) * dick); }, nu, nv, () => r, (_u, w, o) => kurve(w, o));
  };

  // Umriss des Sacks: unten voll, oben schmaler und flacher; der Stoff beult sich und wirft an den Ecken Falten
  const breite = (h: number) => B * (1.02 - 0.2 * S(h, 0.5, 1) + 0.03 * Math.sin(Math.min(1, h * 1.6) * Math.PI)), tiefe = (h: number) => T * (0.92 - 0.42 * S(h, 0.45, 1.02) + 0.1 * Math.sin(Math.min(1, h * 1.5) * Math.PI));
  const korpus = (o: THREE.Vector3) => {
    const h = THREE.MathUtils.clamp((o.y - y0) / H, 0, 1), rx = (o.x - mx) / B, rz = (zr - o.z) / T; // rz: 0 am Rücken, 1 hinten
    o.x = mx + rx * breite(h); o.z = zr - rz * tiefe(h);
    const aussen = S(rz, 0.15, 0.6), ecke = S(Math.abs(rx), 0.35, 0.95);
    const falte = Math.sin((h * 26 + Math.abs(rx) * 5) + Math.sin(rx * 4 + h * 7) * 1.3) * ecke * (0.35 + 0.65 * (1 - S(h, 0.05, 0.4))) + 0.7 * Math.sin(rx * 6 + h * 9 + 1) * Math.sin(h * 11);
    o.z -= falte * 0.0024 * k * aussen; o.x += Math.sign(rx) * falte * 0.0018 * k * ecke; o.y -= 0.012 * k * S(rz, 0.5, 1) * S(h, 0.7, 1); // die Oberkante hängt nach hinten ab
  };
  kissen(mx, y0 + H / 2, zr - T / 2, B, H / 2, T / 2, 0.42, 36, 26, (w) => (w < 0.31 ? dunkel : hell), korpus);
  const huelle = (rx: number, h: number, rz: number, o: THREE.Vector3) => { o.set(mx + rx * B, y0 + h * H, zr - rz * T); korpus(o); };
  // Vortasche mit Klappe, darüber ein Zipp
  const vt = (h: number) => zr - tiefe(h);
  kissen(mx, y0 + H * 0.36, 0, B * 0.76, H * 0.215, 0.03 * k, 0.45, 26, 14, () => hell, (o) => { const h = (o.y - y0) / H, rx = (o.x - mx) / (B * 0.76); o.z = vt(h) + 0.006 * k + o.z * (1 + 0.25 * (1 - S(h, 0.16, 0.45))) - 0.0016 * k * Math.sin(rx * 5 + h * 30); });
  schnur((t, o) => { const x = (t * 2 - 1) * 0.68, h = 0.52 - 0.035 * x * x; o.set(mx + x * B, y0 + h * H, vt(h) - 0.0265 * k * (1 - 0.35 * x ** 4)); }, 0.0042 * k, 0.0026 * k, 14, dunkel, new THREE.Vector3(0, 1, 0));
  // Kleines Netzfach mit Zipp weiter oben und ein aufgenähtes Schild
  schnur((t, o) => { const x = (t * 2 - 1) * 0.6, h = 0.7 - 0.02 * x * x; huelle(x, h, 1.012, o); }, 0.0042 * k, 0.0028 * k, 14, dunkel, new THREE.Vector3(0, 1, 0));
  kissen(mx, y0 + H * 0.415, vt(0.415) - 0.028 * k, 0.021 * k, 0.012 * k, 0.0022 * k, 0.2, 14, 6, () => dunkel);
  // Hauptzipp: läuft an beiden Seiten hoch und über die Oberkante
  const bogen = (t: number, o: THREE.Vector3) => { const w = (t * 1.18 - 0.09) * Math.PI, x = -Math.cos(w), y = Math.sin(w); huelle(hoch(x, 0.42) * 1.004, 0.5 + hoch(y, 0.42) * (y > 0 ? 0.503 : 0.42), 0.62, o); };
  schnur(bogen, 0.0052 * k, 0.003 * k, 44, dunkel, new THREE.Vector3(0, 0, 1));
  for (const t of [0.43, 0.49]) { bogen(t, d); const x = d.x, y = d.y, z = d.z; schnur((q, o) => o.set(x + 0.004 * k * Math.sin(q * 2), y + 0.004 * k - q * 0.012 * k, z - (0.004 + 0.034 * q ** 0.7) * k), 0.0032 * k, 0.0018 * k, 5, dunkel, new THREE.Vector3(1, 0, 0), 5); }
  // Seitentaschen, rechts mit Flasche
  for (const s of [-1, 1]) kissen(0, y0 + H * 0.2, zr - T * 0.47, 0.027 * k, H * 0.17, T * 0.3, 0.5, 18, 10, () => dunkel, (o) => { const h = (o.y - y0) / H; o.x = mx + s * breite(h) + o.x * (0.75 + 0.5 * S(h, 0.05, 0.36)) * 0.8; });
  const fx = mx + (B * 1.03 + 0.008 * k), fz = zr - T * 0.47, fy = y0 + H * 0.12;
  flaeche((u, w, o) => { const p = u * Math.PI * 2, h = w * 0.225 * k, q = w < 0.68 ? 0.028 : w < 0.78 ? 0.028 - (w - 0.68) * 0.11 : w < 0.97 ? 0.0185 : 0.0185 * (1 - (w - 0.97) / 0.03); o.set(fx + Math.cos(p) * q * k, fy + h, fz + Math.sin(p) * q * k); }, 14, 20, (w) => (w > 0.79 ? dunkel : hell), (_u, w, o) => o.set(fx, fy + w * 0.2 * k, fz));
  // Tragegriff
  schnur((t, o) => { const w = t * Math.PI; o.set(mx - Math.cos(w) * 0.036 * k, y0 + H * 0.985 + Math.sin(w) ** 0.7 * 0.03 * k, zr - T * 0.2); }, 0.0085 * k, 0.003 * k, 14, dunkel, new THREE.Vector3(0, 0, 1));

  // Zusammenfügen: Riemen aus der Datei plus der neue Sack, mit denselben Zahlenarten wie im Original
  const alt = pos.count, neu = P.length / 3, zurueck = raum.clone().invert(), n3 = new THREE.Matrix3().getNormalMatrix(zurueck);
  for (const [name, attr] of Object.entries(netz.attributes) as [string, THREE.BufferAttribute][]) {
    const g = attr.itemSize, feld = new (attr.array.constructor as new (n: number) => THREE.TypedArray)((alt + neu) * g), m = new THREE.BufferAttribute(feld, g, attr.normalized);
    for (let i = 0; i < alt; i++) for (let j = 0; j < g; j++) m.setComponent(i, j, attr.getComponent(i, j));
    for (let i = 0; i < neu; i++) {
      if (name === 'position') { v.fromArray(P, i * 3).applyMatrix4(zurueck); m.setXYZ(alt + i, v.x, v.y, v.z); }
      else if (name === 'normal') { v.fromArray(N, i * 3).applyMatrix3(n3).normalize(); m.setXYZ(alt + i, v.x, v.y, v.z); }
      else if (name === 'uv') m.setXY(alt + i, U[i * 2], U[i * 2 + 1]);
      else if (name === 'skinIndex') m.setXYZW(alt + i, s3, s2, 0, 0);
      else if (name === 'skinWeight') m.setXYZW(alt + i, 0.7, 0.3, 0, 0);
    }
    netz.setAttribute(name, m);
  }
  const liste: number[] = [];
  for (let i = 0; i < ix.count; i += 3) { const x = ix.getX(i), y = ix.getX(i + 1), z = ix.getX(i + 2); if (!(istSack[x] && istSack[y] && istSack[z])) liste.push(x, y, z); }
  for (const i of I) liste.push(alt + i);
  netz.setIndex(liste);
  // Außenseite des Sacks (z) an einer Stelle des Rückens, für Haare, die darüber fallen
  return (x: number, y: number) => { const h = (y - y0) / H, rx = Math.abs(x - mx) / B; if (h < -0.3 || h > 1.25 || rx > 1.6) return null; return { z: zr - tiefe(THREE.MathUtils.clamp(h, 0, 1)) * (1 - 0.3 * S(rx, 0.75, 1.05)) - (0.026 * k) * (1 - S(h, 0.42, 0.78)) * (1 - S(rx, 0.7, 0.9)), w: (1 - S(h, 0.98, 1.18)) * (1 - S(rx, 1.1, 1.5)) }; };
}
