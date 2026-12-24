// QR-Codes nach ISO/IEC 18004, nur Byte-Modus. Liefert die Felder als Matrix (true = dunkel).

// Fehlerkorrektur je Version 1 bis 40: Prüfbytes je Block, Zahl der Blöcke
const L_EC = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
const L_BL = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
const M_EC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
const M_BL = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];

/** Zahl der Datenbits samt Fehlerkorrektur */
function rohBits(v: number): number {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
  return n;
}
const datenBytes = (v: number, m: boolean) => Math.floor(rohBits(v) / 8) - (m ? M_EC[v - 1] * M_BL[v - 1] : L_EC[v - 1] * L_BL[v - 1]);

function mal(a: number, b: number): number { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((b >>> i) & 1) * a; } return z; }
function pruefbytes(daten: number[], grad: number): number[] {
  const g = new Array(grad).fill(0); g[grad - 1] = 1;
  for (let i = 0, w = 1; i < grad; i++, w = mal(w, 2)) for (let j = 0; j < grad; j++) { g[j] = mal(g[j], w); if (j + 1 < grad) g[j] ^= g[j + 1]; }
  const r = new Array(grad).fill(0);
  for (const b of daten) { const f = b ^ (r.shift() as number); r.push(0); for (let i = 0; i < grad; i++) r[i] ^= mal(g[i], f); }
  return r;
}

const MASKEN: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Erzeugt den Code oder null, wenn der Text nicht hineinpasst. maxVersion begrenzt die Feinheit. */
export function qr(text: string, maxVersion = 40): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 0, m = false;
  const passt = (ver: number, mittel: boolean) => 4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= datenBytes(ver, mittel) * 8;
  for (let i = 1; i <= maxVersion; i++) if (passt(i, false)) { v = i; break; }
  if (!v) return null;
  // Kostet mehr Fehlerkorrektur nur wenig Feinheit, bekommt der Code sie
  for (let i = v; i <= Math.min(maxVersion, Math.max(v, 10)); i++) if (passt(i, true)) { v = i; m = true; break; }
  const n = v * 4 + 17, kap = datenBytes(v, m) * 8, bits: number[] = [];
  const schreib = (w: number, l: number) => { for (let i = l - 1; i >= 0; i--) bits.push((w >>> i) & 1); };
  schreib(4, 4); schreib(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => schreib(b, 8));
  schreib(0, Math.min(4, kap - bits.length)); schreib(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < kap; p ^= 0xec ^ 0x11) schreib(p, 8);
  const daten: number[] = [];
  for (let i = 0; i < bits.length; i += 8) daten.push(bits.slice(i, i + 8).reduce((s, b) => (s << 1) | b, 0));

  // In Blöcke teilen, Prüfbytes dazu, verschränken
  const nb = (m ? M_BL : L_BL)[v - 1], ec = (m ? M_EC : L_EC)[v - 1], roh = Math.floor(rohBits(v) / 8), kurze = nb - (roh % nb), kurz = Math.floor(roh / nb);
  const bl: { d: number[]; e: number[] }[] = [];
  for (let i = 0, k = 0; i < nb; i++) { const l = kurz - ec + (i < kurze ? 0 : 1), d = daten.slice(k, k + l); k += l; bl.push({ d, e: pruefbytes(d, ec) }); }
  const strom: number[] = [];
  for (let i = 0; i <= kurz - ec; i++) for (const b of bl) if (i < b.d.length) strom.push(b.d[i]);
  for (let i = 0; i < ec; i++) for (const b of bl) strom.push(b.e[i]);

  const f: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false)), fest: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const setze = (x: number, y: number, d: boolean) => { f[y][x] = d; fest[y][x] = true; };
  for (let i = 0; i < n; i++) { setze(6, i, i % 2 === 0); setze(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const a = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
    if (x >= 0 && x < n && y >= 0 && y < n) setze(x, y, a !== 2 && a !== 4);
  }
  if (v > 1) {
    const anz = Math.floor(v / 7) + 2, schritt = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (anz * 2 - 2)) * 2, lage = [6];
    for (let p = n - 7; lage.length < anz; p -= schritt) lage.splice(1, 0, p);
    lage.forEach((x, i) => lage.forEach((y, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === anz - 1) || (i === anz - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setze(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }
  const format = (maske: number) => {
    const d = ((m ? 0 : 1) << 3) | maske; let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = (i: number) => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) setze(8, i, bit(i));
    setze(8, 7, bit(6)); setze(8, 8, bit(7)); setze(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setze(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setze(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setze(8, n - 15 + i, bit(i));
    setze(8, n - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), c = Math.floor(i / 3), d = ((b >>> i) & 1) !== 0; setze(a, c, d); setze(c, a, d); }
  }
  let i = 0;
  for (let rechts = n - 1; rechts >= 1; rechts -= 2) {
    if (rechts === 6) rechts = 5;
    for (let s = 0; s < n; s++) for (let j = 0; j < 2; j++) {
      const x = rechts - j, y = ((rechts + 1) & 2) === 0 ? n - 1 - s : s;
      if (!fest[y][x] && i < strom.length * 8) { f[y][x] = ((strom[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
    }
  }
  const wende = (k: number) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fest[y][x] && MASKEN[k](x, y)) f[y][x] = !f[y][x]; };
  let beste = 0, wenig = Infinity;
  for (let k = 0; k < 8; k++) { wende(k); format(k); const s = strafe(f); if (s < wenig) { wenig = s; beste = k; } wende(k); }
  wende(beste); format(beste);
  return f;
}

function strafe(f: boolean[][]): number {
  const n = f.length; let s = 0, dunkel = 0;
  const lauf = (z: (i: number) => boolean) => {
    let l = 1;
    for (let i = 1; i <= n; i++) { if (i < n && z(i) === z(i - 1)) l++; else { if (l >= 5) s += l - 2; l = 1; } }
    for (let i = 0; i + 10 < n; i++) {
      const p = (o: number) => z(i + o);
      if (p(4) && !p(5) && p(6)) {
        if (p(0) && !p(1) && p(2) && p(3) && !p(7) && !p(8) && !p(9) && !p(10)) s += 40;
        if (!p(0) && !p(1) && !p(2) && !p(3) && p(7) && p(8) && !p(9) && p(10)) s += 40;
      }
    }
  };
  for (let k = 0; k < n; k++) { lauf((i) => f[k][i]); lauf((i) => f[i][k]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (f[y][x]) dunkel++;
    if (x + 1 < n && y + 1 < n && f[y][x] === f[y][x + 1] && f[y][x] === f[y + 1][x] && f[y][x] === f[y + 1][x + 1]) s += 3;
  }
  return s + Math.floor(Math.abs(dunkel * 20 - n * n * 10) / (n * n)) * 10;
}

/** Zeichnet den Code scharf auf eine Leinwand, mit dem vorgeschriebenen weißen Rand. */
export function maleQr(f: boolean[][], breite = 1200): HTMLCanvasElement {
  const n = f.length + 8, k = Math.max(2, Math.floor(breite / n)), c = document.createElement('canvas');
  c.width = c.height = n * k;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  f.forEach((r, y) => r.forEach((d, x) => { if (d) g.fillRect((x + 4) * k, (y + 4) * k, k, k); }));
  return c;
}
