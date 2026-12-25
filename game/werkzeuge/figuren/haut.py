# Gesichtshaut für bau.py: rechnet das kleine MakeHuman-Hautbild auf ein großes Gesichtsbild hoch und
# ergänzt, was darin fehlt: Poren, Flecken, Wangenröte, Lippenlinien, Schatten in Falten, Brauenhärchen, Bartschatten.
# Alles wird im Raum gerechnet (Ort jedes Bildpunkts auf dem Kopf), darum verzerrt sich nichts an den Bildnähten.

import math
import numpy as np
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

glatt = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def _wuerfel(i):
    """Streuwert 0..1 je Gitterzelle (ganze Zahlen, letzte Achse 3)"""
    i = i.astype(np.int64)
    h = (i[..., 0] * 374761393 + i[..., 1] * 668265263 + i[..., 2] * 2147483647) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 65535.0


def rauschen(p):
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); s = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                w = (f[..., 0] if x else 1 - f[..., 0]) * (f[..., 1] if y else 1 - f[..., 1]) * (f[..., 2] if z else 1 - f[..., 2])
                s = s + w * _wuerfel(i + np.array([x, y, z]))
    return s


def zellen(p):
    """Abstand zum nächsten Streupunkt und Kennzahl der Zelle (Poren, Sommersprossen)"""
    i = np.floor(p); best = np.full(p.shape[:-1], 9.0); nr = np.zeros(p.shape[:-1])
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                c = i + np.array([x, y, z]); w = _wuerfel(c)
                q = c + np.stack([w, _wuerfel(c + 17), _wuerfel(c + 41)], -1) * 0.8 + 0.1
                d = np.sqrt(((q - p) ** 2).sum(-1)); m = d < best
                best = np.where(m, d, best); nr = np.where(m, _wuerfel(c + 71), nr)
    return best, nr


def verdeckung(punkte, normalen, baum, weit, strahlen=72):
    """Wie frei jeder Punkt liegt: 0 = in einer tiefen Falte, 1 = offen"""
    gold = math.pi * (3 - math.sqrt(5)); halb = []
    for i in range(strahlen):
        r = math.sqrt((i + 0.5) / strahlen); halb.append((r * math.cos(i * gold), r * math.sin(i * gold), math.sqrt(1 - r * r)))
    aus = np.ones(len(punkte))
    for j, (p, n) in enumerate(zip(punkte, normalen)):
        n = Vector(n).normalized(); t = n.orthogonal().normalized(); b = n.cross(t); o = Vector(p) + n * weit * 0.012; zu = 0.0
        for x, y, z in halb:
            tr = baum.ray_cast(o, t * x + b * y + n * z, weit)
            if tr[0] is not None:
                zu += 1 - tr[3] / weit * 0.6
        aus[j] = 1 - zu / strahlen
    return aus


def raster(uv, werte, B, H):
    """Dreiecke ins Bild zeichnen. uv: (n, 3, 2) in Bildpunkten, werte: (n, 3, k). Ränder werden ein Stück weit fortgesetzt."""
    k = werte.shape[-1]; bild = np.zeros((H, B, k), np.float32); da = np.zeros((H, B), bool)
    for t, w in zip(uv, werte):
        x0, y0 = np.maximum(np.floor(t.min(0) - 1).astype(int), 0); x1, y1 = np.minimum(np.ceil(t.max(0) + 1).astype(int), [B - 1, H - 1])
        if x1 < x0 or y1 < y0:
            continue
        a, b, c = t; det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(det) < 1e-9:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        u = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / det; v = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / det
        e = 0.02; m = (u >= -e) & (v >= -e) & (u + v <= 1 + e)
        if not m.any():
            continue
        z = w[0] * (1 - u - v)[..., None] + w[1] * u[..., None] + w[2] * v[..., None]
        bild[y0:y1 + 1, x0:x1 + 1][m] = z[m]; da[y0:y1 + 1, x0:x1 + 1] |= m
    voll = da.copy()
    for _ in range(14):
        s = np.zeros_like(bild); n = np.zeros((H, B), np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            q = np.roll(voll, (dy, dx), (0, 1)); s += np.roll(bild, (dy, dx), (0, 1)) * q[..., None]; n += q
        neu = ~voll & (n > 0); bild[neu] = s[neu] / n[neu][:, None]; voll |= neu
    return bild, da, voll


def _probe(b, u, v):
    """Bild an den Stellen u, v (0..1) lesen, weich zwischen den Bildpunkten"""
    H, W = b.shape[:2]; x = np.clip(u * W - 0.5, 0, W - 1.001); y = np.clip(v * H - 0.5, 0, H - 1.001); i = x.astype(int); j = y.astype(int); fx = (x - i)[..., None]; fy = (y - j)[..., None]
    return (b[j, i] * (1 - fx) + b[j, i + 1] * fx) * (1 - fy) + (b[j + 1, i] * (1 - fx) + b[j + 1, i + 1] * fx) * fy


def weich(a, r):
    for achse in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == achse else (0, 0) for i in range(a.ndim)], mode='edge'); c = np.cumsum(p, axis=achse, dtype=np.float64); n = a.shape[achse]
        a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=achse) - np.take(c, range(0, n), axis=achse)) / (2 * r + 1)
    return a.astype(np.float32)


def gesicht(rgb, uvpx, o, flaechen, hindernis, augen, k, brauen=None, brauenbild=None, opt=None):
    """rgb: hochgerechnetes Hautbild (linear, Mittel = 0.6). uvpx: Lage der Schleifen im Bild (je Schleifennummer).
    Gibt (rgb, haar) zurück; haar = Anteil Haarfarbe je Bildpunkt (Brauen, Bart)."""
    opt = opt or {}; H, B = rgb.shape[:2]; me = o.data; me.calc_loop_triangles()
    drin = set(int(f) for f in flaechen); tris = [t for t in me.loop_triangles if t.polygon_index in drin]
    vs = sorted({v for t in tris for v in t.vertices}); nr = {v: i for i, v in enumerate(vs)}
    P = np.array([me.vertices[v].co[:] for v in vs]); N = np.array([me.vertices[v].normal[:] for v in vs])
    # Rand des Gesichtsausschnitts: dort läuft alles Zusätzliche aus, damit zur übrigen Haut keine Kante entsteht
    aussen = {v for p in me.polygons if p.index not in drin for v in p.vertices}; rand = np.array([P[nr[v]] for v in vs if v in aussen])
    ab = np.array([np.sqrt(((rand - p) ** 2).sum(1).min()) for p in P]) if len(rand) else np.full(len(P), 1.0)
    ein = glatt(0.001 * k, 0.017 * k, ab)
    grob = verdeckung(P, N, hindernis, 0.045 * k); fein = verdeckung(P, N, hindernis, 0.010 * k, 48)
    uv = np.array([[uvpx[l] for l in t.loops] for t in tris]); ix = np.array([[nr[v] for v in t.vertices] for t in tris])
    werte = np.concatenate([P, N, grob[:, None], fein[:, None], ein[:, None]], 1)[ix]
    b, da, voll = raster(uv, werte, B, H)
    p, n, grob, fein, ein = b[..., :3] / k, b[..., 3:6], b[..., 6], b[..., 7], b[..., 8] * voll
    am = (np.array(augen[0]) + np.array(augen[1])) / 2 / k; links = np.array(augen[0]) / k; halb = abs(links[0] - am[0])
    x, y, z = p[..., 0] - am[0], p[..., 1] - am[1], p[..., 2] - am[2]; ax = np.abs(x)
    alter = opt.get('alter', 20); mann = opt.get('art') == 'm'
    # Kanten des kleinen Quellbilds nachschärfen
    rgb = np.clip(rgb + (rgb - weich(rgb, 5)) * 0.55 * ein[..., None], 0.02, 1.6)
    hell = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    # Lippen: deutlich röter als die Haut ringsum, unter der Nase
    rot = rgb[..., 0] / np.maximum(rgb[..., 1], 1e-3)
    lippe = weich((glatt(1.10, 1.42, rot) * (ax < 0.034) * (z < -0.048) * (z > -0.092)).astype(np.float32), 3) * ein
    haut = 1 - lippe
    # große, weiche Unterschiede: Haut ist nie einfarbig
    f1 = rauschen(p * 55) - 0.5; f2 = rauschen(p * 150 + 9) - 0.5; f3 = rauschen(p * 420 + 3) - 0.5
    ton = np.stack([1 + 0.05 * f1 + 0.05 * f2 + 0.05 * f3, 1 - 0.05 * f1 + 0.055 * f2 + 0.06 * f3, 1 - 0.09 * f1 + 0.04 * f2 + 0.06 * f3], -1)
    # Durchblutung: Wangen, Nasenspitze, Kinn, Lidrand; Schläfen und Kiefer kühler
    g = lambda cx, cz, rx, rz: np.exp(-((ax - cx) / rx) ** 2 - ((z - cz) / rz) ** 2)
    r = opt.get('roete', 1.0) * (0.75 * g(halb * 1.28, -0.036, 0.022, 0.017) + 0.65 * g(0, -0.037, 0.012, 0.011) + 0.3 * g(0, -0.105, 0.016, 0.011) + 0.35 * g(halb, -0.013, 0.016, 0.005))
    r = r * (0.75 + 0.7 * (f2 + 0.5)) * haut
    ton *= 1 + r[..., None] * np.array([0.05, -0.15, -0.12])
    kuehl = g(0.055, 0.02, 0.018, 0.03) * 0.5 + (g(0, -0.085, 0.045, 0.026) * (0.8 if mann and alter > 16 else 0)) * (1 - g(0, -0.07, 0.02, 0.016))
    ton *= 1 + kuehl[..., None] * np.array([-0.055, -0.02, 0.025])
    # Poren: auf Nase und Wangen größer, bei Kindern kaum
    stark = (0.45 if alter < 13 else 0.75 if alter < 18 else 1.0) * (0.55 + 0.6 * g(0, -0.03, 0.02, 0.022) + 0.45 * g(0.03, -0.035, 0.02, 0.022))
    d1, k1 = zellen(p * 760); d2, k2 = zellen(p * 1500)
    pore = (1 - glatt(0.12, 0.42, d1)) * (0.4 + 0.6 * k1) * 0.115 + (1 - glatt(0.1, 0.45, d2)) * 0.05
    ton *= (1 - pore * stark * haut)[..., None] ** np.array([0.8, 1.0, 1.05])
    ton *= (1 + (rauschen(p * 1900) - 0.5) * 0.05)[..., None]
    # Lippen: feine senkrechte Linien, etwas mehr Farbe
    linien = rauschen(np.stack([x * 1500 + 2 * f3, y * 180, z * 240], -1)) - 0.5
    ton *= 1 + (lippe * (linien * 0.24))[..., None]
    lippenfarbe = opt.get('lippen', 0.5 if mann else 1.0)
    ton *= 1 + (lippe * lippenfarbe)[..., None] * np.array([-0.02, -0.13, -0.09])
    dl = opt.get('lippendunkel', 0.0)
    if dl:  # dunkle Haut: Die Lippen sind im Quellbild viel zu hell
        rgb = rgb * (1 - (glatt(0.0, 0.5, lippe) * dl)[..., None] * np.array([0.8, 1.0, 1.0]))
    # Sommersprossen und kleine Male
    s = opt.get('sprossen', 0.0)
    if s:
        d, q = zellen(p * 330); m = (1 - glatt(0.12, 0.34, d)) * (q > 0.45) * (0.4 + 0.6 * _wuerfel(np.floor(p * 330)))
        ton *= 1 - (m * s * (g(0.018, -0.022, 0.034, 0.022) + 0.12) * haut)[..., None] * np.array([0.20, 0.36, 0.46])
    d, q = zellen(p * 46 + opt.get('samen', 1) * 3.7); m = (1 - glatt(0.03, 0.055, d)) * (q > 0.86) * (z < 0.03)
    ton *= 1 - (m * haut * (0.8 if alter > 13 else 0.3))[..., None] * np.array([0.42, 0.55, 0.62])
    if alter > 55:  # Altersflecken
        d, q = zellen(p * 95 + 5); m = weich(((1 - glatt(0.15, 0.36, d)) * (q > 0.72)).astype(np.float32), 2)
        ton *= 1 - (m * haut * 0.55 * (g(0.05, 0.03, 0.03, 0.05) + 0.15))[..., None] * np.array([0.16, 0.24, 0.3])
    # Schatten in Falten und Höhlen: das Rot dringt weiter durch die Haut als Grün und Blau
    dunkel = np.clip(grob * 0.55 + 0.52, 0, 1) * np.clip(fein * 0.72 + 0.36, 0, 1)
    schatten = np.power(np.clip(dunkel, 0.05, 1)[..., None], np.array([0.75, 1.15, 1.25]))
    aus = rgb * (1 + (ton * schatten - 1) * ein[..., None])
    # ---- Haare in der Haut
    haar = np.zeros((H, B), np.float32)
    if brauen is not None:
        bm = bmesh.new(); bm.from_mesh(brauen.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.faces.ensure_lookup_table(); ul = bm.loops.layers.uv.active; baum = BVHTree.FromBMesh(bm)
        zv = [v.co for v in bm.verts]; lo = np.array([min(c[i] for c in zv) for i in range(3)]) / k - 0.004; hi = np.array([max(c[i] for c in zv) for i in range(3)]) / k + 0.004
        ort = np.argwhere(voll & ((p > lo) & (p < hi)).all(-1) & (n[..., 1] < 0.35)); us = np.zeros((len(ort), 2)); fern = np.full(len(ort), 9.0)
        for j, (yy, xx) in enumerate(ort):
            q, _n, fi, ds = baum.find_nearest(Vector(p[yy, xx].astype(float) * k))
            if fi is None or ds > 0.007 * k:
                continue
            f = bm.faces[fi]; a, bb, c = (l.vert.co for l in f.loops); v0, v1, v2 = bb - a, c - a, q - a
            d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1); de = d00 * d11 - d01 * d01
            if abs(de) < 1e-18:
                continue
            w1, w2 = (d11 * d20 - d01 * d21) / de, (d00 * d21 - d01 * d20) / de; ua, ub, uc = (l[ul].uv for l in f.loops)
            us[j] = ua * (1 - w1 - w2) + ub * w1 + uc * w2; fern[j] = ds
        a = _probe(brauenbild[..., 3:4], us[:, 0], us[:, 1])[:, 0] * (fern < 0.007 * k); bm.free()
        # Das Brauenbild gibt die Form. Die Härchen selbst werden gezogen: innen steiler, nach außen flach zur Schläfe
        q = p[ort[:, 0], ort[:, 1]]; qx = np.abs(q[:, 0] - am[0]); qz = q[:, 2] - am[2]; w = np.interp(qx, [0.010, 0.022, 0.045], [1.15, 0.55, -0.25])
        laengs, quer = qx * np.cos(w) + qz * np.sin(w), -qx * np.sin(w) + qz * np.cos(w)
        st = np.maximum(glatt(0.52, 0.80, rauschen(np.stack([laengs * 210, quer * 2100, q[:, 0] * 30], -1))), glatt(0.56, 0.84, rauschen(np.stack([laengs * 260 + 7, quer * 2900 + 5, q[:, 0] * 30 + 9], -1))))
        form = np.clip(a * opt.get('brauendichte', 1.25), 0, 1)
        haar[ort[:, 0], ort[:, 1]] = np.clip(form * (0.26 + 0.95 * st), 0, 0.95)
    bart = opt.get('bart', 0.0)
    if bart:
        zone = np.clip(glatt(-0.050, -0.064, z) * glatt(0.075, 0.045, ax) + glatt(0.044, 0.058, ax) * glatt(-0.012, -0.034, z), 0, 1) * (1 - glatt(0.10, 0.45, lippe)) * (1 - 0.6 * g(0.026, -0.078, 0.007, 0.012)) * (1 - glatt(0.028, 0.040, ax) * glatt(-0.062, -0.046, z) * glatt(0.056, 0.046, ax))
        st = glatt(0.55, 0.82, rauschen(np.stack([x * 2300, y * 900, z * 620], -1))) ; dichte = 0.45 + 0.55 * rauschen(p * 130 + 4)
        haar = np.maximum(haar, np.clip(zone * dichte * ein * bart * (0.30 + 0.75 * st), 0, 0.92))
    return np.clip(aus, 0.004, 1.6).astype(np.float32), np.clip(haar, 0, 1), da
