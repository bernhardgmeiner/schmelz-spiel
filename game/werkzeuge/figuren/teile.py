# Gemeinsame Hilfen für bau.py und haaratlas.py: Bildrechnen, Kleidertabelle, Rucksack, Kopftuch.

import bpy, bmesh, os, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

MPFB_ZIELE = os.path.join(os.path.dirname(bpy.app.binary_path), 'portable', 'extensions', 'user_default', 'mpfb', 'data', 'targets')


def ziel_datei(name):
    """'head/head-oval' -> Pfad der Formdatei von MPFB"""
    return os.path.join(MPFB_ZIELE, name + '.target.gz')


# Hautflächen, die immer unter Kleidung liegen (Knochen ohne _l/_r). Zusätzlich zu den Löschgruppen der Kleider.
VERDECKT_IMMER = ['pelvis', 'spine_01', 'spine_02', 'foot', 'ball']
LANG = ['thigh', 'calf']

# bund: Höhe der Grenze Oberteil/Hose über dem Beckengelenk (Anteil der Körpergröße)
# flecken: Aufdrucke im Quellbild, die übermalt werden (x0, y0, x1, y1 von links oben, Anteil)
KLEID = {
    'female_casualsuit02': dict(verdeckt=LANG),
    'female_casualsuit01': dict(verdeckt=LANG, flecken=[(0.70, 0.13, 0.89, 0.34), (0.86, 0.90, 1.0, 1.0)]),
    'male_casualsuit01': dict(verdeckt=LANG),
    'male_casualsuit02': dict(verdeckt=LANG, flecken=[(0.49, 0.07, 0.65, 0.25), (0.8, 0.93, 1.0, 1.0)]),
    'male_casualsuit03': dict(verdeckt=LANG),
    'male_casualsuit04': dict(verdeckt=LANG, flecken=[(0.49, 0.07, 0.65, 0.25), (0.8, 0.93, 1.0, 1.0)]),
    'male_casualsuit05': dict(verdeckt=LANG),
    'male_casualsuit06': dict(verdeckt=LANG, flecken=[(0.15, 0.08, 0.33, 0.18), (0.40, 0.10, 0.66, 0.21), (0.70, 0.12, 0.78, 0.2), (0.8, 0.93, 1.0, 1.0)]),
    'male_elegantsuit01': dict(verdeckt=LANG),
    'male_worksuit01': dict(verdeckt=LANG),
    'female_elegantsuit01': dict(verdeckt=[]),
    'female_sportsuit01': dict(verdeckt=LANG),
}
# Schuhe behalten ihre Farben
SCHUHE = {'shoes01': 'farbe', 'shoes02': 'farbe', 'shoes03': 'farbe', 'shoes04': 'farbe', 'shoes05': 'farbe'}

lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)

_bilder = {}


def bild(pfad, flecken=None):
    """Bild als Feld [Zeile von unten, Spalte, RGBA], Werte wie in der Datei (sRGB)."""
    if pfad not in _bilder:
        im = bpy.data.images.load(pfad)
        a = np.empty(im.size[0] * im.size[1] * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(im.size[1], im.size[0], 4)
        bpy.data.images.remove(im)
        for x0, y0, x1, y1 in flecken or []:
            H, W = a.shape[:2]
            xa, xb, ya, yb = int(x0 * W), int(x1 * W), int((1 - y1) * H), int((1 - y0) * H)
            rand = np.concatenate([a[ya, xa:xb], a[yb - 1, xa:xb], a[ya:yb, xa], a[ya:yb, xb - 1]])
            # weicher Verlauf zwischen den vier Rändern statt einer Farbe: Falten laufen ungefähr weiter
            ty = np.linspace(0, 1, yb - ya)[:, None, None]; tx = np.linspace(0, 1, xb - xa)[None, :, None]
            senk = a[ya, xa:xb][None] * (1 - ty) + a[yb - 1, xa:xb][None] * ty
            waag = a[ya:yb, xa][:, None] * (1 - tx) + a[ya:yb, xb - 1][:, None] * tx
            mitte = np.median(rand, 0)
            g = np.minimum(np.minimum(tx, 1 - tx), np.minimum(ty, 1 - ty)) * 2  # 0 am Rand, 1 in der Mitte
            a[ya:yb, xa:xb] = ((senk + waag) / 2) * (1 - g * 0.6) + mitte * g * 0.6
        _bilder[pfad] = a
    return _bilder[pfad]


def skaliere(a, tw, th):
    h, w = a.shape[:2]
    fy, fx = max(1, h // th), max(1, w // tw)
    if fy > 1 or fx > 1:
        a = a[:h - h % fy, :w - w % fx].reshape(h // fy, fy, w // fx, fx, -1).mean((1, 3))
        h, w = a.shape[:2]
    ys = (np.arange(th) + .5) * h / th - .5; xs = (np.arange(tw) + .5) * w / tw - .5
    y0 = np.clip(np.floor(ys).astype(int), 0, h - 1); y1 = np.clip(y0 + 1, 0, h - 1); wy = np.clip(ys - y0, 0, 1)[:, None, None]
    x0 = np.clip(np.floor(xs).astype(int), 0, w - 1); x1 = np.clip(x0 + 1, 0, w - 1); wx = np.clip(xs - x0, 0, 1)[None, :, None]
    return (a[y0][:, x0] * (1 - wx) + a[y0][:, x1] * wx) * (1 - wy) + (a[y1][:, x0] * (1 - wx) + a[y1][:, x1] * wx) * wy


def mhmat(pfad):
    d = {}
    for z in open(pfad, encoding='utf-8', errors='ignore'):
        t = z.split()
        if len(t) == 2 and t[0].endswith('Texture'):
            d[t[0]] = os.path.join(os.path.dirname(pfad), t[1])
    return d


_haut = {}


def hautmittel(pfad):
    """Mittlere Hautfarbe (linear) eines Hautbildes: Median über die Bildmitte, wo sicher Haut ist."""
    if pfad not in _haut:
        a = bild(pfad); H, W = a.shape[:2]
        _haut[pfad] = np.median(lin(a[int(H * .55):int(H * .9):4, int(W * .15):int(W * .5):4, :3]).reshape(-1, 3), 0)
    return _haut[pfad]


def packe(groessen, seite, rand, k):
    """Regale füllen. groessen: Liste (w, h) als Wunsch; gibt Liste (x, y, w, h) in gleicher Reihenfolge oder None."""
    x = y = zeile = 0
    lage = [None] * len(groessen)
    for i in sorted(range(len(groessen)), key=lambda i: -groessen[i][1]):
        w, h = int(groessen[i][0] * k) + 2 * rand, int(groessen[i][1] * k) + 2 * rand
        if w > seite:
            return None
        if x + w > seite:
            x, y, zeile = 0, y + zeile, 0
        if y + h > seite:
            return None
        lage[i] = (x, y, w, h); x += w; zeile = max(zeile, h)
    return lage


def packe_best(groessen, seite, rand):
    lo, hi = 1e-3, 1e5
    for _ in range(60):
        mid = math.sqrt(lo * hi)
        if packe(groessen, seite, rand, mid):
            lo = mid
        else:
            hi = mid
    return packe(groessen, seite, rand, lo)


def speichere(feld, pfad):
    h, w = feld.shape[:2]
    im = bpy.data.images.new('aus', w, h, alpha=True)
    im.pixels.foreach_set(np.ascontiguousarray(feld, dtype=np.float32).ravel())
    im.filepath_raw = pfad; im.file_format = 'PNG'; im.save()
    bpy.data.images.remove(im)


# ---------------------------------------------------------------- Rucksack
def _baum(objekte):
    bm = bmesh.new()
    for o in objekte:
        bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return BVHTree.FromBMesh(bm), bm


def _streifen(bm, pfad, breite, dicke, mat):
    """Flaches Band entlang pfad = [(Punkt, Normale)]."""
    ringe = []
    n = len(pfad)
    for i, (p, nor) in enumerate(pfad):
        t = (pfad[min(i + 1, n - 1)][0] - pfad[max(i - 1, 0)][0]).normalized()
        s = t.cross(nor).normalized() * breite / 2
        nor = s.cross(t).normalized()
        ringe.append([bm.verts.new(p - s), bm.verts.new(p + s), bm.verts.new(p + s + nor * dicke), bm.verts.new(p - s + nor * dicke)])
    for a, b in zip(ringe, ringe[1:]):
        for k in range(4):
            try:
                f = bm.faces.new([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]]); f.material_index = mat
            except ValueError:
                pass


def rucksack(G, koerper, H):
    """Schulrucksack auf dem Rücken, Riemen folgen der Kleidung. G: Gelenkpunkte, koerper: Netze zum Anlegen, H: Körperhöhe."""
    baum, bmk = _baum(koerper)
    k = H / 1.7
    schulter = abs(G['upperarm_l'].x)
    z_oben = G['neck_01'].z - 0.045 * k
    z_unten = G['spine_01'].z + 0.02 * k
    zm = (z_oben + z_unten) / 2

    def treffer(von, richtung):
        p, n, _i, _d = baum.ray_cast(von, richtung)
        return (p, n) if p else (None, None)

    # Rückenfläche: am weitesten hinten liegender Treffer in Taschenhöhe
    yr = max((treffer(Vector((x, 1.0, z)), Vector((0, -1, 0)))[0] or Vector((0, 0, 0))).y for x in (-0.06 * k, 0, 0.06 * k) for z in (z_unten + 0.05 * k, zm, z_oben - 0.03 * k))
    b, t, h = 0.27 * k, 0.125 * k, z_oben - z_unten
    bm = bmesh.new()
    # Sack: Quader mit runden Kanten, oben schmaler
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']:
        v.co = Vector((v.co.x * b, v.co.y * t + yr + t / 2 + 0.004, v.co.z * h + zm))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.035 * k, segments=3, profile=0.6, affect='EDGES')
    for v in bm.verts:
        o = (v.co.z - z_unten) / h
        v.co.x *= 1 - 0.16 * max(0, o - 0.45) / 0.55
        v.co.y -= 0.02 * k * max(0, o - 0.6) / 0.4 * (1 if v.co.y > yr + t / 2 else 0)
    for f in bm.faces:
        f.material_index = 0
    # Vortasche
    vor = set(bm.verts)
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']:
        v.co = Vector((v.co.x * b * 0.72, v.co.y * 0.04 * k + yr + t + 0.012 * k, v.co.z * h * 0.42 + z_unten + h * 0.30))
    neu = [e for e in bm.edges if all(v not in vor for v in e.verts)]
    bmesh.ops.bevel(bm, geom=neu, offset=0.016 * k, segments=2, profile=0.6, affect='EDGES')
    for f in bm.faces:
        if all(v not in vor for v in f.verts):
            f.material_index = 1
    sack = set(bm.verts)
    # Riemen: über die Schulter nach vorn, dann unter dem Arm zurück
    for s in (-1, 1):
        xs = s * schulter * 0.62
        mitte = Vector((xs, (G['spine_03'].y + G['neck_01'].y) / 2, G['spine_03'].z + 0.06 * k))
        pfad = []
        z_vorn = G['spine_03'].z - 0.02 * k
        for i in range(15):  # senkrechter Bogen: hinten oben -> Schulter -> vorn
            w = math.radians(-35 + i * (225 / 14))  # 0 = nach hinten, 90 = nach oben, 180 = nach vorn
            d = Vector((0, math.cos(w), math.sin(w)))
            p, n = treffer(mitte + d * 0.6, -d)
            if p and p.z > z_vorn - 0.03 * k:
                pfad.append((p + n * 0.004, n))
        unten = Vector((0, G['spine_02'].y, z_unten + 0.07 * k))
        for i in range(1, 9):  # waagrechter Bogen: vorn -> Seite -> hinten
            w = math.radians(i * 180 / 9)  # 0 = vorn, 90 = Seite, 180 = hinten
            d = Vector((s * math.sin(w) * 0.9 + s * 0.25 * math.cos(w), -math.cos(w), 0)).normalized()
            hz = z_vorn + (unten.z - z_vorn) * min(1, i / 5)
            p, n = treffer(Vector((0, unten.y, hz)) + d * 0.7, -d)
            if p and abs(p.x) < schulter * 1.02:
                pfad.append((p + n * 0.004, n))
        pfad.append((Vector((s * b * 0.42, yr + 0.01, z_unten + 0.05 * k)), Vector((s * 0.5, 0.5, 0)).normalized()))
        pfad.insert(0, (Vector((s * b * 0.2, yr + 0.012, z_oben - 0.03 * k)), Vector((0, -0.3, 1)).normalized()))
        # glätten
        for _ in range(2):
            pfad = [pfad[0]] + [((a[0] + b_[0] * 2 + c[0]) / 4, (a[1] + b_[1] * 2 + c[1]).normalized()) for a, b_, c in zip(pfad, pfad[1:], pfad[2:])] + [pfad[-1]]
        _streifen(bm, pfad, 0.042 * k, 0.009 * k, 1)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('rucksack')
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        n = f.normal
        for l in f.loops:
            c = l.vert.co
            u = (c.x / b + 0.5) if abs(n.x) < 0.7 else ((c.y - yr) / (t * 2.2))
            v = (c.z - z_unten) / h if abs(n.z) < 0.7 else ((c.y - yr) / (t * 2.2))
            l[uv].uv = (min(0.98, max(0.02, u * 0.9 + 0.05)), min(0.98, max(0.02, v * 0.6 + 0.2)))
    bm.to_mesh(me)
    o = bpy.data.objects.new('rucksack', me)
    bpy.context.scene.collection.objects.link(o)
    # Gewichte: Sack hängt an der Brust, Riemen übernehmen die Gewichte der Kleidung darunter
    kd_quelle = []
    for q in koerper:
        namen = [g.name for g in q.vertex_groups]
        for v in q.data.vertices:
            kd_quelle.append((v.co.copy(), [(namen[g.group], g.weight) for g in v.groups if namen[g.group] in G]))
    kd = KDTree(len(kd_quelle))
    for i, (c, _) in enumerate(kd_quelle):
        kd.insert(c, i)
    kd.balance()
    gruppen = {}
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        if v in sack:
            gew = [('spine_03', 0.7), ('spine_02', 0.3)]
        else:
            gew = kd_quelle[kd.find(v.co)[1]][1]
            gew = gew or [('spine_03', 1.0)]
        for n, w in gew:
            gruppen.setdefault(n, []).append((v.index, w))
    for n, l in gruppen.items():
        g = o.vertex_groups.new(name=n)
        for i, w in l:
            g.add([i], w, 'REPLACE')
    bm.free(); bmk.free()
    return o
