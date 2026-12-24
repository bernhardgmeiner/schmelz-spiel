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
        z_vorn = z_unten + 0.07 * k + (z_oben - z_unten - 0.07 * k) * 0.5  # Brusthöhe: ab hier läuft der Riemen schräg nach außen
        for i in range(15):  # senkrechter Bogen: hinten oben -> Schulter -> vorn
            w = math.radians(-35 + i * (225 / 14))  # 0 = nach hinten, 90 = nach oben, 180 = nach vorn
            d = Vector((0, math.cos(w), math.sin(w)))
            p, n = treffer(mitte + d * 0.6, -d)
            if p and p.z > z_vorn - 0.03 * k:
                pfad.append((p + n * 0.006, n))
        unten = Vector((0, G['spine_02'].y, z_unten + 0.07 * k))
        # waagrechter Bogen: vorn -> Seite -> hinten, dabei gleichmäßig abwärts, damit der Riemen von vorn sichtbar unter dem Arm verschwindet
        ab_bogen = len(pfad)
        hz = lambda i: z_vorn + (unten.z - z_vorn) * i / 12
        bogen = [None] * 13
        for i in range(1, 12):
            w = math.radians(i * 180 / 12)  # 0 = vorn, 90 = Seite, 180 = hinten
            d = Vector((s * math.sin(w) * 0.9 + s * 0.25 * math.cos(w), -math.cos(w), 0)).normalized()
            mitte_b = Vector((0, unten.y, hz(i)))
            # von außen nach innen; der Arm liegt davor, also weiter bis zur Außenseite des Rumpfs (sonst endete der Riemen auf der Brust)
            von = mitte_b + d * 0.7
            for _ in range(10):
                p, n = treffer(von, -d)
                if not p or (abs(p.x) < schulter * 0.98 and n.dot(d) > 0.2):
                    break
                von = p - d * 0.002
            if p and abs(p.x) < schulter * 0.98 and n.dot(d) > 0.2:
                bogen[i] = ((p - mitte_b).length, d, mitte_b)
        gut = [i for i in range(13) if bogen[i]]
        print('[bau] Riemen', 'links' if s > 0 else 'rechts', 'Treffer', gut, [round(bogen[i][0], 3) for i in gut])
        for i in range(1, 12):  # Lücken (Arm, Ärmel) aus den Nachbarn füllen: Der Riemen darf nirgends abreißen
            w = math.radians(i * 180 / 12)
            d = Vector((s * math.sin(w) * 0.9 + s * 0.25 * math.cos(w), -math.cos(w), 0)).normalized()
            vor = max([g for g in gut if g <= i], default=gut[0]); nach = min([g for g in gut if g >= i], default=gut[-1])
            o = 0 if vor == nach else (i - vor) / (nach - vor)
            r_ = bogen[vor][0] * (1 - o) + bogen[nach][0] * o
            q = Vector((0, unten.y, hz(i))) + d * (r_ + 0.012 * k)
            if i > 6 and abs(q.x) < b * 0.46:
                break  # ab hier liegt der Sack davor
            pfad.append((q, d))
        pfad.append((Vector((s * b * 0.42, yr + 0.01, z_unten + 0.05 * k)), Vector((s * 0.5, 0.5, 0)).normalized()))
        pfad.insert(0, (Vector((s * b * 0.2, yr + 0.012, z_oben - 0.03 * k)), Vector((0, -0.3, 1)).normalized()))
        # glätten
        for _ in range(2):
            pfad = [pfad[0]] + [((a[0] + b_[0] * 2 + c[0]) / 4, (a[1] + b_[1] * 2 + c[1]).normalized()) for a, b_, c in zip(pfad, pfad[1:], pfad[2:])] + [pfad[-1]]
        # Das Glätten zieht den Weg an Wölbungen in den Stoff: jeden Punkt wieder auf die Oberfläche setzen, mit etwas Luft
        for i in range(1, len(pfad) - 1):
            q, n = pfad[i]
            p2, n2 = treffer(q + n * 0.06, -n)
            if p2 and (p2 - q).length < 0.05:
                if n2.dot(n) < 0:
                    n2 = -n2
                pfad[i] = (p2 + n2 * (0.011 if i <= ab_bogen else 0.015) * k, n2)
        _streifen(bm, pfad, 0.027 * k, 0.007 * k, 1)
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


# ---------------------------------------------------------------- Stoffteile aus Ringen: Kopftuch, Kittel
def _huelle(r, th):
    """Radien r an den Winkeln th: auf die konvexe Hülle des Rings legen (überbrückt Ohren, Beine, Falten nach innen)."""
    pts = sorted(set((round(r[i] * math.sin(th[i]), 6), round(r[i] * math.cos(th[i]), 6)) for i in range(len(r))))
    if len(pts) < 3:
        return list(r)
    kreuz = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    unten, oben = [], []
    for p in pts:
        while len(unten) >= 2 and kreuz(unten[-2], unten[-1], p) <= 0:
            unten.pop()
        unten.append(p)
    for p in reversed(pts):
        while len(oben) >= 2 and kreuz(oben[-2], oben[-1], p) <= 0:
            oben.pop()
        oben.append(p)
    h = unten[:-1] + oben[:-1]
    aus = []
    for i in range(len(r)):
        dx, dy = math.sin(th[i]), math.cos(th[i]); best = r[i]
        for a, b in zip(h, h[1:] + h[:1]):
            ex, ey = b[0] - a[0], b[1] - a[1]
            det = ex * dy - ey * dx
            if abs(det) < 1e-9:
                continue
            t = (ex * a[1] - ey * a[0]) / det      # Strahl t*(dx,dy) trifft Kante a + s*e
            s = (dx * a[1] - dy * a[0]) / det
            if t > 0 and -1e-6 <= s <= 1 + 1e-6:
                best = max(best, t)
        aus.append(best)
    return aus


def _flaechengewichte(quellen, G):
    """Liefert f(co) -> Gewichte der nächsten Stelle auf den Quellnetzen, über das Dreieck gemittelt.
    Ein Punkt mit diesen Gewichten bewegt sich genau wie die Stelle der Fläche unter ihm."""
    from mathutils.interpolate import poly_3d_calc
    netze = []
    for q in quellen:
        namen = [g.name for g in q.vertex_groups]
        gew = [{namen[g.group]: g.weight for g in v.groups if namen[g.group] in G and g.weight > 0.005} for v in q.data.vertices]
        b = bmesh.new(); b.from_mesh(q.data); bmesh.ops.triangulate(b, faces=b.faces); b.faces.ensure_lookup_table()
        netze.append((BVHTree.FromBMesh(b), b, gew))

    def f(co):
        best = None
        for baum, b, gew in netze:
            p, _n, i, d = baum.find_nearest(co)
            if p is not None and (best is None or d < best[0]):
                best = (d, p, b.faces[i], gew)
        if best is None:
            return {}
        _d, p, fl, gew = best
        anteile = poly_3d_calc([v.co for v in fl.verts], p)
        summe = {}
        for v, a in zip(fl.verts, anteile):
            for n, w in gew[v.index].items():
                summe[n] = summe.get(n, 0) + w * a
        return summe
    return f


def _gewichte(o, bm, quellen, G, fest=None, nachbarn=5, frei=None, flaeche=None):
    """Gewichte aus den nächsten Punkten der Quellnetze (gemittelt, damit nichts reißt)."""
    daten = []
    for q in quellen:
        namen = [g.name for g in q.vertex_groups]
        for v in q.data.vertices:
            gw = [(namen[g.group], g.weight) for g in v.groups if namen[g.group] in G and g.weight > 0.01]
            if gw:
                daten.append((v.co.copy(), gw))
    kd = KDTree(len(daten))
    for i, (c, _) in enumerate(daten):
        kd.insert(c, i)
    kd.balance()
    gruppen = {}
    for v in bm.verts:
        summe = {}; offen = {}
        for _c, i, d in kd.find_n(v.co, nachbarn):
            for n, w in daten[i][1]:
                offen[n] = offen.get(n, 0) + w / (d + 0.002)
                if fest and not fest(n):
                    continue
                summe[n] = summe.get(n, 0) + w / (d + 0.002)
        s = frei(v.co) if frei else 0.0  # 0 = nur die festen Knochen, 1 = wie das Netz darunter
        if s > 0 and flaeche:
            offen = flaeche(v.co) or offen
        if s > 0 and offen:
            a = sum(summe.values()) or 1.0; b = sum(offen.values())
            misch = {n: w / a * (1 - s) for n, w in summe.items()}
            for n, w in offen.items():
                misch[n] = misch.get(n, 0) + w / b * s
            summe = misch
        beste = sorted(summe.items(), key=lambda x: -x[1])[:(8 if s >= 1 else 4)] or [('spine_03', 1.0)]
        ges = sum(w for _, w in beste)
        for n, w in beste:
            gruppen.setdefault(n, []).append((v.index, w / ges))
    for n, l in gruppen.items():
        g = o.vertex_groups.new(name=n)
        for i, w in l:
            g.add([i], w, 'REPLACE')


def _fertig(bm, name, glaetten=2):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for _ in range(glaetten):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    bm.verts.ensure_lookup_table()
    return o


def kopftuch(G, basis, kleid, aug, H, mantel=None):
    """Kopftuch als eigenes Netz: liegt weich über Kopf, Ohren und Hals, fällt bis über das Schlüsselbein, Gesicht frei mit sauberer Kante."""
    haut, b1 = _baum([basis]); alles, b2 = _baum([basis] + kleid)
    k = H / 1.7; Hk = H - aug.z
    N = 42

    def radius(baum, achse, th, z, weit=0.6):
        d = Vector((math.sin(th), -math.cos(th), 0))
        p, _n, _i, _d = baum.ray_cast(Vector((achse.x, achse.y, z)) + d * weit * k, -d)
        return (p - Vector((achse.x, achse.y, z))).dot(d) if p else 0.0

    vorn = radius(haut, Vector((0, 0, 0)), 0, aug.z); hinten = radius(haut, Vector((0, 0, 0)), math.pi, aug.z)
    achse = Vector((0, (hinten - vorn) / 2, 0))
    # Kinn: dort springt das Profil nach hinten
    mund = radius(haut, achse, 0, aug.z - 0.6 * Hk); z_kinn = aug.z - 0.8 * Hk
    while z_kinn > aug.z - 1.5 * Hk and radius(haut, achse, 0, z_kinn) > 0.78 * mund:
        z_kinn -= 0.01 * Hk
    z_o, z_u = aug.z + 0.44 * Hk, z_kinn - 0.03 * Hk
    z_ende = G['neck_01'].z - 0.07 * k
    oben = H + 0.004 * k
    zs = [aug.z + (oben - aug.z) * math.cos(math.radians(w)) for w in (14, 28, 42, 56)] + [z_o]
    zs += [z_o + (z_u - z_o) * i / 9 for i in range(1, 10)]
    zs += [z_u + (z_ende - z_u) * i / 6 for i in range(1, 7)]
    zm, hh, phimax = (z_o + z_u) / 2, (z_o - z_u) / 2, math.radians(57)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    ringe = []; r_vor = None; r_kinn = None
    for j, z in enumerate(zs):
        e = max(0.0, 1 - ((z - zm) / hh) ** 2) if z_u < z < z_o else 0.0
        phi = phimax * e ** 0.42
        th = [phi + (2 * math.pi - 2 * phi) * i / N for i in range(N + 1)]
        if z >= z_u:
            r = [radius(haut, achse, t, z) + 0.012 * k + 0.005 for t in th]
            r = _huelle(r, th)
            # am Hinterkopf und über den Ohren etwas Fülle
            fuelle = min(1.0, max(0.0, (oben - z) / (0.5 * Hk)))  # am Scheitel anliegend, darunter lockerer
            r = [x + (0.004 + 0.012 * (0.5 - 0.5 * math.cos(t))) * k * fuelle for x, t in zip(r, th)]
            if z < aug.z - 0.35 * Hk and r_vor:  # seitlich und hinten fällt der Stoff von der breitesten Stelle herab, statt dem Hals zu folgen
                r = [max(x, v * 0.996) if 1.25 < t < 2 * math.pi - 1.25 else x for x, v, t in zip(r, r_vor, th)]
            if z < aug.z - 0.2 * Hk:  # um Wangen und Hals liegt der Stoff in schrägen Falten
                tief = min(1.0, (aug.z - 0.2 * Hk - z) / (0.5 * Hk))
                r = [x + k * tief * 0.009 * (1 + math.sin(t * 7 + (z - z_u) / Hk * 11)) * (0.5 - 0.5 * math.cos(t)) for x, t in zip(r, th)]
            r_kinn = r
        else:
            t_ab = (z_u - z) / (z_u - z_ende)
            grenze = max(r_kinn) + (z_u - z) * 0.95
            roh = [radius(alles, achse, t, z) for t in th]
            r = [min(x + 0.03 * k, grenze) for x in roh]
            r = [max(x, v * 0.992) for x, v in zip(r, r_vor)]  # fällt vom Kinn und Hinterkopf gerade herab
            r = _huelle(r, th)
            r = [(r[(i - 2) % N] + 2 * r[(i - 1) % N] + 3 * r[i % N] + 2 * r[(i + 1) % N] + r[(i + 2) % N]) / 9 for i in range(N + 1)]  # ruhiger Saum
            r = [max(x, min(v + 0.014 * k, grenze + 0.02 * k)) for x, v in zip(r, roh)]  # nach dem Glätten nirgends unter Schulter oder Kittel
            # weiche Falten, nach unten stärker
            r = [x + k * t_ab * (0.024 * math.sin(t * 7 + 0.6) + 0.007 * math.sin(t * 15 + 2.1) + 0.024) for x, t in zip(r, th)]
            r = [max(x, min(v + 0.013 * k, grenze + 0.02 * k)) for x, v in zip(r, roh)]  # auch im Faltental nicht in den Stoff darunter
        r_vor = r
        zz = [z + (0.006 * k * math.sin(t * 5) - 0.035 * k * (0.5 + 0.5 * math.cos(t)) if j == len(zs) - 1 else 0) for t in th]  # vorne etwas länger
        if z < z_u:  # wo die Schulter höher liegt als der Ring, ruht der Stoff auf der Schulter statt in ihr zu enden
            for i, (t, x) in enumerate(zip(th, r)):
                start = Vector((achse.x + math.sin(t) * x, achse.y - math.cos(t) * x, z_u))
                p_, _n, _i, _d = alles.ray_cast(start, Vector((0, 0, -1)), z_u - zz[i] + 0.05 * k)
                if p_ is not None and p_.z + 0.013 * k > zz[i]:
                    zz[i] = p_.z + 0.013 * k
        ring = [bm.verts.new((achse.x + math.sin(t) * x, achse.y - math.cos(t) * x, q)) for t, x, q in zip(th, r, zz)]
        if phi > 0:  # Kante: ein schmaler Umschlag nach innen zur Haut, damit der Stoff Dicke zeigt
            for s, i in ((-1, 0), (1, N)):
                t = th[i] + s * 0.05
                x = radius(haut, achse, t, z) + 0.002 * k
                ring.append(bm.verts.new((achse.x + math.sin(t) * x, achse.y - math.cos(t) * x, z)))
            ring = [ring[N + 1]] + ring[:N + 1] + [ring[N + 2]]
        else:
            ring = [ring[0]] + ring + [ring[N]]
        ringe.append((ring, [th[0]] + th + [th[N]], z))
    pol = bm.verts.new((achse.x, achse.y - 0.01 * k, oben + 0.009 * k + 0.005))
    uv = lambda t, z: (min(0.99, max(0.01, t / (2 * math.pi))), min(0.99, max(0.01, (z - z_ende) / (oben - z_ende + 0.02))))
    for i in range(1, N + 1):
        a, b = ringe[0][0][i], ringe[0][0][i + 1]
        if a is not b:
            f = bm.faces.new((pol, b, a))
            for l, (t, z) in zip(f.loops, ((0.5 * 2 * math.pi, oben), (ringe[0][1][i + 1], zs[0]), (ringe[0][1][i], zs[0]))):
                l[uvl].uv = uv(t, z)
    for (ra, ta, za), (rb, tb, zb) in zip(ringe, ringe[1:]):
        for i in range(N + 2):
            ecken = [ra[i], ra[i + 1], rb[i + 1], rb[i]]; wink = [(ta[i], za), (ta[i + 1], za), (tb[i + 1], zb), (tb[i], zb)]
            eind = []; w2 = []
            for e, w in zip(ecken, wink):
                if e not in eind:
                    eind.append(e); w2.append(w)
            if len(eind) < 3:
                continue
            try:
                f = bm.faces.new(eind)
            except ValueError:
                continue
            for l, (t, z) in zip(f.loops, w2):
                l[uvl].uv = uv(t, z)
    o = _fertig(bm, 'tuch', 1)
    # Kopf und Hals folgen dem Kopf; der Fall über die Schultern folgt dem Stoff darunter (Kittel, Hemd), damit er auch bei gehobenem Arm aufliegt
    def frei(co):
        t = min(1.0, max(0.0, (z_u - co.z) / (z_u - z_ende)))
        t = min(1.0, max(0.0, (t - 0.1) / 0.35))
        return t * t * (3 - 2 * t)
    _gewichte(o, bm, [basis] + kleid, G, fest=lambda n: n in ('head', 'neck_01', 'spine_03', 'clavicle_l', 'clavicle_r'), frei=frei, nachbarn=6,
              flaeche=_flaechengewichte([mantel] if mantel else [basis] + kleid, G))
    bm.free(); b1.free(); b2.free()
    return o


def unter_tuch(tuch, mantel, H):
    """Zieht den Kittel dort, wo das Tuch darüber fällt, knapp unter den Stoff, damit nichts Weißes durchsticht."""
    k = H / 1.7
    baum, bm = _baum([tuch])
    zs = [v.co.z for v in tuch.data.vertices]; z0, z1 = min(zs), max(zs)
    oben = [v.co for v in tuch.data.vertices if v.co.z > z1 - 0.1 * (z1 - z0)]
    ax = sum(c.x for c in oben) / len(oben); ay = sum(c.y for c in oben) / len(oben)
    n = 0
    for v in mantel.data.vertices:
        if v.co.z < z0 - 0.02 * k:
            continue
        m = Vector((ax, ay, v.co.z)); d = v.co - m; r = d.length
        if r < 1e-5:
            continue
        d /= r
        p, _n, _i, _d = baum.ray_cast(m + d * 0.6 * k, -d)
        if p is None:
            continue
        rt = (p - m).dot(d)
        if rt - 0.007 * k < r < rt + 0.022 * k:
            v.co = m + d * max(0.0, rt - 0.009 * k); n += 1
    ab = Vector((0, 0, -1))
    for v in mantel.data.vertices:  # auf der Schulter liegt der Stoff flach: dort nach unten statt nach innen
        p, _n, _i, dist = baum.ray_cast(v.co + Vector((0, 0, 0.0005)), ab, 0.035 * k)
        if p is not None:
            v.co.z = p.z - 0.008 * k; n += 1
        else:
            p, _n, _i, dist = baum.ray_cast(v.co, -ab, 0.006 * k)
            if p is not None:
                v.co.z = p.z - 0.008 * k; n += 1
    bm.free()
    return n


def ohne_verdeckt(tuch, mantel, H, rand=1):
    """Entfernt aus mantel die Flächen, die ganz unter dem Tuch liegen; 'rand' Flächenringe am Tuchsaum bleiben als Überlappung."""
    k = H / 1.7
    baum, tb = _baum([tuch])
    zs = [v.co.z for v in tuch.data.vertices]; z0, z1 = min(zs), max(zs)
    oben = [v.co for v in tuch.data.vertices if v.co.z > z1 - 0.1 * (z1 - z0)]
    ax = sum(c.x for c in oben) / len(oben); ay = sum(c.y for c in oben) / len(oben)
    bm = bmesh.new(); bm.from_mesh(mantel.data); bm.verts.ensure_lookup_table()

    def bedeckt(co):
        if co.z < z0 - 0.01 * k:
            return False
        m = Vector((ax, ay, co.z)); d = co - m; r = d.length
        if r < 1e-5:
            return True
        d /= r
        treffer = 0
        for richtung in (d, (d + Vector((0, 0, 1))).normalized(), Vector((0, 0, 1))):  # nach außen, schräg hinauf, hinauf
            p, _n, _i, _d = baum.ray_cast(co + richtung * 0.0005, richtung, 0.2 * k)
            if p is not None:
                treffer += 1
        return treffer >= 2

    zu = {v.index for v in bm.verts if bedeckt(v.co)}
    for _ in range(rand):  # Überlappung: was an Unbedecktes grenzt, bleibt
        zu -= {v.index for f in bm.faces if any(w.index not in zu for w in f.verts) for v in f.verts}
    weg = [f for f in bm.faces if all(v.index in zu for v in f.verts)]
    n = len(weg)
    bmesh.ops.delete(bm, geom=weg, context='FACES')
    bm.to_mesh(mantel.data); bm.free(); tb.free(); mantel.data.update()
    return n


def kittel(G, basis, kleid, H):
    """Laborkittel: knielang, lange Ärmel, vorne V-Ausschnitt mit Knopfleiste. Rumpf und Ärmel aus Ringen um den bekleideten Körper."""
    alles, b1 = _baum([basis] + kleid)
    k = H / 1.7; N = 36
    xs = abs(G['upperarm_l'].x)
    achse = Vector((0, G['spine_02'].y, 0))
    z_arm = G['upperarm_l'].z
    z_kragen = G['neck_01'].z + 0.012 * k
    z_saum = G['calf_l'].z + 0.07 * k
    z_taille = G['spine_01'].z

    def radius(th, z):
        d = Vector((math.sin(th), -math.cos(th), 0))
        p, _n, _i, _d = alles.ray_cast(Vector((achse.x, achse.y, z)) + d * 0.7 * k, -d)
        return (p - Vector((achse.x, achse.y, z))).dot(d) if p else 0.0

    zs = [z_kragen + (z_arm + 0.06 * k - z_kragen) * i / 2 for i in range(3)] + [z_arm, z_arm - 0.07 * k]
    zs += [z_arm - 0.07 * k + (z_saum - z_arm + 0.07 * k) * i / 13 for i in range(1, 14)]
    th = [2 * math.pi * i / N for i in range(N + 1)]
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    ringe = []; r_vor = None
    for j, z in enumerate(zs):
        r = [radius(t, z) + 0.024 * k for t in th]
        if z > z_arm - 0.11 * k:  # in Armhöhe nur bis zur Schulter
            r = [min(x, (xs * 1.03) / max(abs(math.sin(t)), 0.25)) for x, t in zip(r, th)]
        r = _huelle(r, th)
        if z < z_taille:  # fällt gerade, wird nach unten nicht enger
            t_ab = (z_taille - z) / (z_taille - z_saum)
            r = [max(x, v) + 0.0015 * k for x, v in zip(r, r_vor)]
            r = [x + 0.004 * k * t_ab * math.sin(t * 6) for x, t in zip(r, th)]
        r_vor = r
        ring = []
        for t, x in zip(th, r):
            zz = z
            if j < 4:  # V-Ausschnitt vorne: die oberen Ringe vorne nach unten zusammenschieben
                vorne = max(0.0, 1 - min(t, 2 * math.pi - t) / 0.5) ** 1.5
                zz = zs[4] + (z - zs[4]) * (1 - 0.3 * vorne)
            ring.append(bm.verts.new((achse.x + math.sin(t) * x, achse.y - math.cos(t) * x, zz)))
        ring[N] = ring[0]
        ringe.append(ring)
    hoch = zs[0] - zs[-1]
    for j, (ra, rb) in enumerate(zip(ringe, ringe[1:])):
        for i in range(N):
            f = bm.faces.new((ra[i], ra[i + 1], rb[i + 1], rb[i]))
            for l, (t, z) in zip(f.loops, ((th[i], zs[j]), (th[i + 1], zs[j]), (th[i + 1], zs[j + 1]), (th[i], zs[j + 1]))):
                l[uvl].uv = (0.02 + 0.6 * t / (2 * math.pi), 0.02 + 0.96 * (z - zs[-1]) / hoch)
    # Ärmel
    M = 12
    for s in (-1, 1):
        n = 'l' if s > 0 else 'r'
        a0, a1 = G['upperarm_' + n], G['hand_' + n]
        if (a0.x > 0) != (s > 0):
            a0, a1 = G['upperarm_' + ('r' if n == 'l' else 'l')], G['hand_' + ('r' if n == 'l' else 'l')]
        ax = (a1 - a0).normalized(); u = Vector((0, 0, 1)); u = (u - ax * u.dot(ax)).normalized(); w = ax.cross(u)
        ts = [-0.06, 0.06, 0.2, 0.36, 0.52, 0.68, 0.82, 0.93]
        vor = None
        for jt, t in enumerate(ts):
            c = a0 + (a1 - a0) * t
            ring = []
            for i in range(M + 1):
                wi = 2 * math.pi * i / M; d = u * math.cos(wi) + w * math.sin(wi)
                p, _n, _i, _d = alles.ray_cast(c + d * 0.16 * k, -d)
                x = (p - c).dot(d) if p else 0.04 * k
                x = min(max(x, 0.03 * k), 0.085 * k) + (0.017 + 0.004 * (jt == len(ts) - 1)) * k
                ring.append(bm.verts.new(c + d * x))
            ring[M] = ring[0]
            if vor:
                for i in range(M):
                    f = bm.faces.new((vor[i], vor[i + 1], ring[i + 1], ring[i]))
                    for l, (a, b) in zip(f.loops, ((i, jt - 1), (i + 1, jt - 1), (i + 1, jt), (i, jt))):
                        l[uvl].uv = (0.66 + 0.3 * a / M, 0.05 + 0.9 * b / len(ts))
            vor = ring
    # Knopfleiste: schmaler Streifen vorne, leicht erhaben
    leiste = [(Vector((0.012 * k, ringe[j][0].co.y - 0.003 * k, ringe[j][0].co.z)), Vector((0, -1, 0))) for j in range(2, len(ringe))]
    _streifen(bm, leiste, 0.03 * k, 0.003 * k, 0)
    o = _fertig(bm, 'kittel', 1)
    _gewichte(o, bm, [basis] + kleid, G, nachbarn=6)
    # Schoß: hängt am Becken und folgt den Beinen nur halb, sonst reißt er zwischen den Beinen
    z_schritt = G['thigh_l'].z - 0.04 * k
    lr = ('thigh_l', 'thigh_r') if G['thigh_l'].x > 0 else ('thigh_r', 'thigh_l')
    for g in list(o.vertex_groups):
        pass
    for v in o.data.vertices:
        if v.co.z < z_schritt:
            t = min(1.0, (z_schritt - v.co.z) / (0.06 * k))
            sl = min(1.0, max(0.0, 0.5 + v.co.x / (0.14 * k))); sl = sl * sl * (3 - 2 * sl)
            alt = [(o.vertex_groups[g.group].name, g.weight * (1 - t)) for g in v.groups]
            for g in o.vertex_groups:
                g.remove([v.index])
            for n, w in alt + [('pelvis', 0.3 * t), (lr[0], 0.7 * t * sl), (lr[1], 0.7 * t * (1 - sl))]:
                if w > 0.001:
                    (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index], w, 'ADD')
    bm.free(); b1.free()
    return o
