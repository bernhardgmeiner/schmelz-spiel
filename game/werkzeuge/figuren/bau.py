# Baut eine Figur aus MakeHuman-Teilen (MPFB 2, alles CC0) und schreibt
#   <aus>/<id>.roh.glb   Netze mit MakeHuman-Skelett in der T-Haltung der Bewegungsbibliothek
#   <aus>/<id>.png       Texturatlas (Haut, Kleidung, Schuhe, Augen ...), für Farbmasken entfärbt
#   <aus>/<id>.json      Bereiche im Atlas, Maße
# Aufruf: blender --background --python bau.py -- <figur.json> <ausgabeordner>
# Danach macht skelett.mjs daraus die fertige Datei mit dem gemeinsamen Skelett.

import bpy, bmesh, sys, os, json, math, time
import numpy as np
from mathutils import Vector, Matrix

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
import teile, haut  # noqa: E402

from bl_ext.user_default.mpfb.services.humanservice import HumanService  # noqa: E402
from bl_ext.user_default.mpfb.services.targetservice import TargetService  # noqa: E402

arg = sys.argv[sys.argv.index('--') + 1:]
SPEC = json.load(open(arg[0], encoding='utf-8'))
AUS = arg[1]
QUELLEN = os.environ.get('SCHMELZ_QUELLEN', 'C:/Users/kelle/Projekte/schmelz-quellen')
MH = QUELLEN + '/makehuman/inhalt'
UAL = json.load(open(os.path.join(HIER, 'ual_ruhe.json')))
HAARE = json.load(open(os.path.join(HIER, 'haare.json'), encoding='utf-8'))
ATLAS = 1024  # links: Kleidung, Hände, Hinterkopf; rechts daneben noch einmal so groß: Gesicht und Augen
BREIT = 2 * ATLAS
os.makedirs(AUS, exist_ok=True)
t0 = time.time()
log = lambda *a: print('[bau]', *a, flush=True)


# ---------------------------------------------------------------- Mensch
bpy.ops.wm.read_factory_settings(use_empty=True)
makro = TargetService.get_default_macro_info_dict()
for k, v in SPEC['makro'].items():
    makro[k] = v
basis = HumanService.create_human(scale=0.1, macro_detail_dict=makro)
for name, wert in SPEC.get('ziele', {}).items():
    TargetService.load_target(basis, teile.ziel_datei(name), weight=wert, name=name.split('/')[-1])
rig = HumanService.add_builtin_rig(basis, 'game_engine', import_weights=True)


def dazu(pfad, art):
    o = HumanService.add_mhclo_asset(MH + '/' + pfad, basis, asset_type=art, subdiv_levels=0, material_type='NONE')
    o['quelle'] = pfad
    return o


kleid = [dazu(f'clothes/{k}/{k}.mhclo', 'Clothes') for k in SPEC['kleid']]
schuhe = dazu(f"clothes/{SPEC['schuhe']}/{SPEC['schuhe']}.mhclo", 'Clothes')
augen = dazu('eyes/low-poly/low-poly.mhclo', 'Eyes')
brauen = dazu(f"eyebrows/{SPEC['brauen']}/{SPEC['brauen']}.mhclo", 'Eyebrows')
wimpern = dazu(f"eyelashes/{SPEC['wimpern']}/{SPEC['wimpern']}.mhclo", 'Eyelashes')
# Eigene Köpfe (benannte Personen) brauchen nur ihre eine Frisur
STILE = SPEC.get('frisuren', list(HAARE['stile']))
haare = {h: dazu(f'hair/{h}/{h}.mhclo', 'Hair') for h in STILE if h != 'tuch'}
log('Teile geladen', round(time.time() - t0, 1))

# ---------------------------------------------------------------- T-Haltung der Bewegungsbibliothek
bpy.context.view_layer.update()
U = lambda n: Vector(UAL[n]['kopf'])
P = rig.pose.bones


def kopf(n):
    return rig.matrix_world @ P[n].head


def drehe(n, q):
    """Dreht den Knochen n in der Welt um sein Gelenk."""
    pb = P[n]
    h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()


def richte(n, kind_mh, ziel):
    """Knochen n zeigt danach in Richtung ziel (Welt). kind_mh: Name des Kindgelenks oder None = Knochenende."""
    ist = ((kopf(kind_mh) if kind_mh else rig.matrix_world @ P[n].tail) - kopf(n)).normalized()
    drehe(n, ist.rotation_difference(ziel.normalized()))


for s in ('l', 'r'):
    richte(f'upperarm_{s}', f'lowerarm_{s}', U(f'lowerarm_{s}') - U(f'upperarm_{s}'))
    richte(f'lowerarm_{s}', f'hand_{s}', U(f'hand_{s}') - U(f'lowerarm_{s}'))
    richte(f'hand_{s}', f'middle_01_{s}', U(f'middle_01_{s}') - U(f'hand_{s}'))
    # Handfläche: Linie Zeigefinger-kleiner Finger wie in der Bibliothek
    achse = (kopf(f'middle_01_{s}') - kopf(f'hand_{s}')).normalized()
    quer = lambda v: (v - achse * v.dot(achse)).normalized()
    a, b = quer(kopf(f'pinky_01_{s}') - kopf(f'index_01_{s}')), quer(U(f'pinky_01_{s}') - U(f'index_01_{s}'))
    w = math.atan2(a.cross(b).dot(achse), a.dot(b))
    log('Handdrehung', s, round(math.degrees(w), 1))
    drehe(f'hand_{s}', Matrix.Rotation(w, 4, achse).to_quaternion())
    for f in ('thumb', 'index', 'middle', 'ring', 'pinky'):
        richte(f'{f}_01_{s}', f'{f}_02_{s}', U(f'{f}_02_{s}') - U(f'{f}_01_{s}'))
        richte(f'{f}_02_{s}', f'{f}_03_{s}', U(f'{f}_03_{s}') - U(f'{f}_02_{s}'))
        richte(f'{f}_03_{s}', None, U(f'{f}_04_leaf_{s}') - U(f'{f}_03_{s}'))
    richte(f'thigh_{s}', f'calf_{s}', U(f'calf_{s}') - U(f'thigh_{s}'))
    richte(f'calf_{s}', f'foot_{s}', U(f'foot_{s}') - U(f'calf_{s}'))
    richte(f'foot_{s}', f'ball_{s}', U(f'ball_{s}') - U(f'foot_{s}'))
    richte(f'ball_{s}', None, U(f'ball_leaf_{s}') - U(f'ball_{s}'))

# Netze in dieser Haltung einfrieren (Armature und Masken anwenden), dann Haltung = Ruhe
netze = [o for o in bpy.data.objects if o.type == 'MESH']
dg = bpy.context.evaluated_depsgraph_get()
for o in netze:
    neu = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear()
    if o.data.shape_keys:
        o.shape_key_clear()
    o.data = neu
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')
for o in netze:
    o.parent = rig
    o.matrix_parent_inverse = Matrix()
    m = o.modifiers.new('Armature', 'ARMATURE')
    m.object = rig
    if o.data.uv_layers:
        o.data.uv_layers[0].name = 'UVMap'
bpy.context.view_layer.update()
G = {b.name: (rig.matrix_world @ b.head_local).copy() for b in rig.data.bones}
log('T-Haltung fertig', round(time.time() - t0, 1), 'Huefte', round(G['thigh_l'].z, 3), 'Kopfgelenk', round(G['head'].z, 3))


# ---------------------------------------------------------------- Hilfen für Netze
def aktiv(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def dreiecke(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def gewicht_knochen(o):
    """Je Punkt der Name des Knochens mit dem größten Gewicht."""
    namen = [g.name for g in o.vertex_groups]
    aus = []
    for v in o.data.vertices:
        b, w = None, 0
        for g in v.groups:
            if g.weight > w and namen[g.group] in G:
                b, w = namen[g.group], g.weight
        aus.append(b)
    return aus


def loesche_flaechen(o, test):
    bm = bmesh.new(); bm.from_mesh(o.data)
    weg = [f for f in bm.faces if test(f)]
    bmesh.ops.delete(bm, geom=weg, context='FACES')
    bm.to_mesh(o.data); bm.free(); o.data.update()


def duenner(o, ziel, gruppe=None):
    n = dreiecke(o)
    if n <= ziel:
        return
    m = o.modifiers.new('duenn', 'DECIMATE')
    m.ratio = ziel / n
    m.use_collapse_triangulate = True
    if gruppe:
        m.vertex_group = gruppe
    aktiv(o)
    bpy.ops.object.modifier_move_to_index(modifier='duenn', index=0)
    bpy.ops.object.modifier_apply(modifier='duenn')


# ---------------------------------------------------------------- Haut: nur was man sieht
hoehe_roh = max(v.co.z for v in basis.data.vertices)
kn = gewicht_knochen(basis)
verdeckt = set(teile.VERDECKT_IMMER)
for k in SPEC['kleid']:
    verdeckt |= set(teile.KLEID[k].get('verdeckt', []))
mats = [s.material.name.split('.')[-1] if s.material else '' for s in basis.material_slots]


def stamm(n):
    return n[:-2] if n and n.endswith(('_l', '_r')) else (n or '')


def haut_weg(f):
    if mats and mats[f.material_index] in ('genitals', 'nipple', 'toenails'):
        return True
    return all(stamm(kn[v.index]) in verdeckt for v in f.verts)


loesche_flaechen(basis, haut_weg)
# Mundhöhle (rote Inseln im Hautbild): der Mund bleibt zu
bm = bmesh.new(); bm.from_mesh(basis.data); uvl = bm.loops.layers.uv.active


def im_mund(f):
    u = sum(l[uvl].uv.x for l in f.loops) / len(f.loops); v = sum(l[uvl].uv.y for l in f.loops) / len(f.loops)
    return (u < 0.19 and 0.50 < v < 0.66) or (u > 0.76 and v < 0.15)


bmesh.ops.delete(bm, geom=[f for f in bm.faces if im_mund(f)], context='FACES')
bm.to_mesh(basis.data); bm.free()
if any('calf' in teile.KLEID[k].get('verdeckt', []) for k in SPEC['kleid']):
    # Sockenschaft unter langen Hosen weglassen, er sticht sonst durch
    grenze_s = G['foot_l'].z + 0.03 * hoehe_roh
    loesche_flaechen(schuhe, lambda f: f.calc_center_median().z > grenze_s)
# Hornhaut (durchsichtige Schale vor der Iris) weglassen: den Glanz rechnet das Spiel
bm = bmesh.new(); bm.from_mesh(augen.data); uvl = bm.loops.layers.uv.active; vor_ = len(bm.faces)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if sum(l[uvl].uv.x for l in f.loops) / len(f.loops) > 0.86 and sum(l[uvl].uv.y for l in f.loops) / len(f.loops) < 0.14], context='FACES')
log('Hornhaut', vor_ - len(bm.faces), 'von', vor_, 'Flächen'); bm.to_mesh(augen.data); bm.free()
kn = gewicht_knochen(basis)
# Mundhöhle, Zähne und Augenhöhlen innen sind nicht dabei (Hilfsnetze sind schon maskiert)
log('Haut', dreiecke(basis), 'Dreiecke nach dem Abdecken')

# ---------------------------------------------------------------- Bereiche und Atlas
from teile import bild, mhmat, lin, srgb, skaliere  # noqa: E402


# Ein Bereich: Name (bestimmt die Farbmaske), Objekt, Flächen, Quellbild, Art der Aufbereitung, Wunschgröße
bereiche = []


def uv_inseln(o, flaechen):
    """Teilt Flächen in Stücke, die im UV-Bild zusammenhängen."""
    me = o.data; uvd = me.uv_layers['UVMap'].data
    eltern = {int(f): int(f) for f in flaechen}

    def finde(i):
        while eltern[i] != i:
            eltern[i] = eltern[eltern[i]]; i = eltern[i]
        return i
    erste = {}
    for f in eltern:
        for li in me.polygons[f].loop_indices:
            u = uvd[li].uv; k = (me.loops[li].vertex_index, round(u[0], 4), round(u[1], 4))
            if k in erste:
                a, b = finde(f), finde(erste[k])
                if a != b:
                    eltern[a] = b
            else:
                erste[k] = f
    gr = {}
    for f in eltern:
        gr.setdefault(finde(f), []).append(f)
    return list(gr.values())


def bereich(name, o, flaechen, quelle, art, dichte, ao=None, alpha=False, teilen=True, glatt=0):
    """dichte: Zahl oder Funktion(Flächenliste) -> Zahl"""
    if not len(flaechen):
        return
    for f in (uv_inseln(o, flaechen) if teilen else [list(flaechen)]):
        d = dichte(f) if callable(dichte) else dichte
        bereiche.append(dict(name=name, o=o, f=np.array(sorted(f)), quelle=quelle, art=art, dichte=d, ao=ao, alpha=alpha, gruppe=(o.name, name), glatt=glatt))


def mitten(o):
    return np.array([p.center for p in o.data.polygons]) if len(o.data.polygons) else np.zeros((0, 3))


# Haut: Gesicht groß, Arme und Hände kleiner
hautbild = mhmat(MH + '/skins/' + SPEC['haut'])['diffuseTexture']
kn_f = [[kn[v] for v in p.vertices] for p in basis.data.polygons]


def hautdichte(f):
    am_kopf = sum(1 for i in f for k in kn_f[i] if k == 'head') / max(1, sum(len(kn_f[i]) for i in f))
    return 5.0 if am_kopf > 0.5 and len(f) > 400 else 1.6 if am_kopf > 0.5 else 1.0


# Das Gesicht (vorderer Kopf ohne Ohren, Stirn bis unters Kinn) bekommt ein eigenes großes Bild
K = hoehe_roh / 1.7
KOPFMASS = K * SPEC.get('kopfmass', 1.0)
augen_xyz = [sum((v.co for v in augen.data.vertices if (v.co.x > 0) == li), Vector()) / max(1, sum(1 for v in augen.data.vertices if (v.co.x > 0) == li)) for li in (True, False)]
AUGE = (augen_xyz[0] + augen_xyz[1]) / 2


def ist_gesicht(p):
    c = p.center - AUGE
    return all(k == 'head' for k in kn_f[p.index]) and c.y < 0.058 * K and abs(c.x) < 0.068 * K and -0.135 * K < c.z < 0.078 * K


gesicht_f = [p.index for p in basis.data.polygons if ist_gesicht(p)]
groesste = max(uv_inseln(basis, gesicht_f), key=len)  # nur das zusammenhängende Stück
gesicht_f = sorted(groesste); gset = set(gesicht_f)
log('Gesicht', len(gesicht_f), 'Flächen')
bereich('haut', basis, gesicht_f, hautbild, 'gesicht', 1.0, teilen=False)
bereiche[-1]['seite'] = 1
bereich('haut', basis, [p.index for p in basis.data.polygons if p.index not in gset], hautbild, 'haut', hautdichte)


def inseln(o):
    """Zusammenhängende Stücke: je Fläche die Nummer ihrer Insel."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    nr = [-1] * len(bm.faces); n = 0
    for f in bm.faces:
        if nr[f.index] >= 0:
            continue
        stapel = [f]; nr[f.index] = n
        while stapel:
            g = stapel.pop()
            for e in g.edges:
                for h in e.link_faces:
                    if nr[h.index] < 0:
                        nr[h.index] = n; stapel.append(h)
        n += 1
    bm.free()
    return np.array(nr), n


for o, k in zip(kleid, SPEC['kleid']):
    info = teile.KLEID[k]
    m = mhmat(os.path.join(MH, 'clothes', k, k + '.mhmat'))
    bild(m['diffuseTexture'], info.get('flecken'))
    c = mitten(o); nr, n = inseln(o)
    grenze = G['pelvis'].z + info.get('bund', 0.03) * hoehe_roh
    stuecke = []
    for i in range(n):
        f = np.where(nr == i)[0]
        if c[f, 2].min() < grenze - 0.12 * hoehe_roh and c[f, 2].max() > grenze + 0.12 * hoehe_roh:
            stuecke += uv_inseln(o, f)  # Hemd und Hose hängen zusammen: nach Schnittteilen trennen
        else:
            stuecke.append(f)
    grenze = G['pelvis'].z + info.get('bund', 0.03) * hoehe_roh
    gruppen = {}
    for i, f in enumerate(stuecke):
        f = np.array(sorted(f))
        z = np.average(c[f, 2], weights=[o.data.polygons[j].area for j in f])
        name = info.get('alles') or ('jacke' if z > grenze else 'hose')
        gruppen.setdefault(name, []).extend(f)
        log('  Insel', k, i, len(f), 'Flächen, Höhe', round(z, 2), '->', name)
    for name, f in gruppen.items():
        bereich(name, o, f, m['diffuseTexture'], info.get('art', 'grau'), 1.55 if name == 'jacke' else 1.3, m.get('aomapTexture'), glatt=SPEC.get('glatt', 0) if name == 'jacke' else 0)

m = mhmat(os.path.join(MH, 'clothes', SPEC['schuhe'], SPEC['schuhe'] + '.mhmat'))
bereich('schuhe', schuhe, range(len(schuhe.data.polygons)), m['diffuseTexture'], teile.SCHUHE.get(SPEC['schuhe'], 'grau'), 0.8)
bereich('auge', augen, range(len(augen.data.polygons)), f"{MH}/eyes/materials/{SPEC['augen']}_eye.png", 'fest', 1.0, alpha=True, teilen=False)
bereiche[-1]['seite'] = 1
bereich('fest', wimpern, range(len(wimpern.data.polygons)), mhmat(f"{MH}/eyelashes/{SPEC['wimpern']}/{SPEC['wimpern']}.mhmat")['diffuseTexture'], 'wimper', 1.0, alpha=True, teilen=False)
bereiche[-1]['seite'] = 1

# Rucksack: eigenes Netz, liegt im selben Atlas
augmitte = sum((v.co for v in augen.data.vertices), Vector()) / len(augen.data.vertices)
augen_radius = max(v.co.z for v in augen.data.vertices) - min(v.co.z for v in augen.data.vertices)
augen_orte = [list(sum((v.co for v in augen.data.vertices if (v.co.x > 0) == li), Vector()) / max(1, sum(1 for v in augen.data.vertices if (v.co.x > 0) == li))) for li in (True, False)]
kittel = None
if SPEC.get('kittel'):
    kittel = teile.kittel(G, basis, kleid, hoehe_roh)
    kittel.parent = rig; kittel.modifiers.new('Armature', 'ARMATURE').object = rig
    bereich('kittel', kittel, range(len(kittel.data.polygons)), QUELLEN + '/polyhaven/cotton_jersey/Diffuse.jpg', 'stoff', 0.55, teilen=False)
if 'tuch' in STILE:
    haare['tuch'] = teile.kopftuch(G, basis, kleid + ([kittel] if kittel else []), augmitte, hoehe_roh, mantel=kittel)  # das Tuch liegt über dem Kittel
if kittel and 'tuch' in STILE:
    print('Kittel unter dem Tuch angepasst:', teile.unter_tuch(haare['tuch'], kittel, hoehe_roh), 'Punkte')
if 'tuch' in STILE:
    haare['tuch'].parent = rig; haare['tuch'].modifiers.new('Armature', 'ARMATURE').object = rig
rucksack = teile.rucksack(G, kleid + [basis], hoehe_roh)
rucksack.parent = rig
rucksack.modifiers.new('Armature', 'ARMATURE').object = rig
bereich('rucksack', rucksack, [p.index for p in rucksack.data.polygons if p.material_index == 0], QUELLEN + '/polyhaven/cotton_jersey/Diffuse.jpg', 'stoff', 0.75, teilen=False)
bereich('riemen', rucksack, [p.index for p in rucksack.data.polygons if p.material_index == 1], QUELLEN + '/polyhaven/cotton_jersey/Diffuse.jpg', 'stoff', 0.3, teilen=False)

# UV-Rahmen je Bereich
RAND = 6  # Bildpunkte Rand im Atlas
for b in bereiche:
    me = b['o'].data
    uv = np.empty(len(me.loops) * 2, dtype=np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    li = np.concatenate([np.array(me.polygons[int(i)].loop_indices) for i in b['f']])
    b['li'] = li
    b['uv0'], b['uv1'] = np.clip(uv[li].min(0), 0, 1), np.clip(uv[li].max(0), 0, 1)
    gr = np.maximum(b['uv1'] - b['uv0'], 1e-4)
    q = bild(b['quelle'])
    flaeche = sum(me.polygons[int(i)].area for i in b['f'])
    # Zielgröße: Seitenverhältnis wie im Quellbild, Fläche nach Oberfläche mal Dichte
    seite = gr * np.array([q.shape[1], q.shape[0]], dtype=float)
    b['wunsch'] = np.maximum(seite / math.sqrt(seite[0] * seite[1]) * math.sqrt(flaeche) * b['dichte'], 0.004)

links_, rechts_ = [b for b in bereiche if not b.get('seite')], [b for b in bereiche if b.get('seite')]
lage = [(b,) + l for b, l in zip(links_, teile.packe_best([tuple(b['wunsch']) for b in links_], ATLAS, RAND))]
# rechts: oben die Augen, der ganze Rest gehört dem Gesicht
gb, ab_ = [b for b in rechts_ if b['art'] == 'gesicht'][0], [b for b in rechts_ if b['name'] == 'auge'][0]
AUGE_PX = 232
gh = ATLAS - AUGE_PX; v_ = gb['wunsch'][0] / gb['wunsch'][1]; log('Gesicht Seitenverhältnis', round(v_, 2))
lage += [(gb, ATLAS, 0, min(ATLAS, ATLAS), gh), (ab_, ATLAS, gh, AUGE_PX, AUGE_PX)]
wb = [b for b in rechts_ if b['art'] == 'wimper'][0]; v_ = wb['wunsch'][0] / wb['wunsch'][1]
lage += [(wb, ATLAS + AUGE_PX, gh, min(ATLAS - AUGE_PX, int(AUGE_PX * v_)), AUGE_PX)]
atlas = np.zeros((ATLAS, BREIT, 4), dtype=np.float32)
atlas[..., :3] = 0.5
tafel = []
HELL = np.array([0.2126, 0.7152, 0.0722])
for b, x, y, w, h in lage:  # Ausschnitte holen
    q = bild(b['quelle']); H, W = q.shape[:2]
    gr = np.maximum(b['uv1'] - b['uv0'], 1e-4)
    iw, ih = w - 2 * RAND, h - 2 * RAND
    rx, ry = RAND * gr[0] * W / iw, RAND * gr[1] * H / ih
    xa, xb = int(round(b['uv0'][0] * W - rx)), int(round(b['uv1'][0] * W + rx))
    ya, yb = int(round(b['uv0'][1] * H - ry)), int(round(b['uv1'][1] * H + ry))
    ix = np.clip(np.arange(xa, max(xb, xa + 1)), 0, W - 1); iy = np.clip(np.arange(ya, max(yb, ya + 1)), 0, H - 1)
    aus = q[iy][:, ix].astype(np.float32)
    if b['ao']:
        ao = bild(b['ao'])
        ao = ao[np.clip(iy * ao.shape[0] // H, 0, ao.shape[0] - 1)][:, np.clip(ix * ao.shape[1] // W, 0, ao.shape[1] - 1)]
        aus[..., :3] *= 0.5 + 0.5 * ao[..., :1]
    aus = skaliere(aus, w, h)
    if b.get('glatt'):  # Muster (Streifen) herausmitteln: sie verzerren sich auf dem bewegten Körper
        rr = int(b['glatt'])
        for _ in range(3):
            for achse in (0, 1):
                p = np.pad(aus[..., :3], [(rr, rr) if a == achse else (0, 0) for a in range(3)], mode='edge')
                c = np.cumsum(p, axis=achse)
                c = np.concatenate([np.zeros_like(np.take(c, [0], axis=achse)), c], axis=achse)
                n = aus.shape[achse]
                aus[..., :3] = (np.take(c, range(2 * rr + 1, 2 * rr + 1 + n), axis=achse) - np.take(c, range(0, n), axis=achse)) / (2 * rr + 1)
    b['rgb'], b['a'] = lin(aus[..., :3]), aus[..., 3:4]
bezug = {}
for b in bereiche:  # eine Bezugshelligkeit je Kleidungsstück, nicht je Insel
    if b['art'] in ('grau', 'stoff', 'braue'):
        hell = (b['rgb'] * HELL).sum(-1)
        bezug.setdefault(b['gruppe'], []).append(hell[b['a'][..., 0] > 0.5] if b['alpha'] else hell.ravel())
bezug = {k: max(np.percentile(np.concatenate(v), 70), 1e-3) if sum(len(q) for q in v) else 0.5 for k, v in bezug.items()}
for b, x, y, w, h in lage:
    rgb, a, art = b['rgb'], b['a'], b['art']
    gr = np.maximum(b['uv1'] - b['uv0'], 1e-4)
    iw, ih = w - 2 * RAND, h - 2 * RAND
    if art in ('haut', 'gesicht'):
        # durch die mittlere Hautfarbe teilen: übrig bleiben Schattierung, Lippen, Brauenansatz
        rgb = rgb / teile.hautmittel(b['quelle']) * 0.6
    elif art in ('grau', 'stoff', 'braue'):
        hell = (rgb * HELL).sum(-1, keepdims=True) / bezug[b['gruppe']]
        if art == 'stoff':
            hell = 1 + (hell - 1) * 1.6
        rgb = np.repeat(np.clip(hell, 0, 1.6) * 0.6, 3, -1)
    if b['name'] == 'auge':  # Iris ruhiger: weniger Sättigung, etwas dunkler
        grau = (rgb * HELL).sum(-1, keepdims=True)
        rgb = grau + (rgb - grau) * 0.45
    if art == 'gesicht':
        me = b['o'].data
        uvq = np.empty(len(me.loops) * 2, dtype=np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uvq); uvq = uvq.reshape(-1, 2)
        px = np.array([RAND, RAND]) + (np.clip(uvq, 0, 1) - b['uv0']) / gr * np.array([iw, ih])
        hinder, hbm = teile._baum([basis, augen])
        bbild = bild(mhmat(f"{MH}/eyebrows/{SPEC['brauen']}/{SPEC['brauen']}.mhmat")['diffuseTexture'])
        rgb, hmaske, _ = haut.gesicht(rgb.astype(np.float32), px, basis, b['f'], hinder, augen_xyz, KOPFMASS, brauen, bbild, dict(alter=SPEC.get('alter', 20), art=SPEC.get('art'), **SPEC.get('gesicht', {})))
        hbm.free()
        a = 1 - 0.45 * hmaske[..., None]  # Deckung über 0,55: das Spiel liest daraus, wie viel Haarfarbe der Punkt bekommt
        log('Gesichtshaut gerechnet', round(time.time() - t0, 1))
    if art in ('braue', 'wimper'):
        a = np.clip(a * (2.4 if art == 'braue' else 1.25), 0, 1)  # feine Härchen sonst unter der Alphaschwelle
    aus = np.concatenate([np.clip(srgb(np.clip(rgb, 0, 1)), 0, 1), a if b['alpha'] or art == 'gesicht' else np.ones_like(a)], -1)
    atlas[y:y + h, x:x + w] = aus
    me = b['o'].data
    uv = np.empty(len(me.loops) * 2, dtype=np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    uv[b['li']] = (np.array([x + RAND, y + RAND]) + (np.clip(uv[b['li']], 0, 1) - b['uv0']) / gr * np.array([iw, ih])) / np.array([BREIT, ATLAS])
    me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel())
    tafel.append(dict(name=b['name'], rahmen=[round(x / BREIT, 5), round(y / ATLAS, 5), round((x + w) / BREIT, 5), round((y + h) / ATLAS, 5)]))
log('Atlas:', len(lage), 'Stücke')
teile.speichere(atlas, os.path.join(AUS, SPEC['id'] + '.png'))
log('Atlas geschrieben', round(time.time() - t0, 1))

# ---------------------------------------------------------------- Ausdünnen, Zusammenfügen
ZIEL = SPEC.get('dreiecke', {})
# Hände sind sehr fein: nur dort ausdünnen
vg = basis.vertex_groups.new(name='duenn_hand')
vg.add([v.index for v in basis.data.vertices if abs(v.co.x) > abs(G['hand_l'].x) - 0.02], 1.0, 'REPLACE')
vor = dreiecke(basis)
hand = sum(len(p.vertices) - 2 for p in basis.data.polygons if abs(p.center.x) > abs(G['hand_l'].x) - 0.02)
m = basis.modifiers.new('duenn', 'DECIMATE'); m.ratio = min(1, (vor - hand + ZIEL.get('haende', 1500)) / vor); m.vertex_group = 'duenn_hand'; m.use_collapse_triangulate = True
aktiv(basis); bpy.ops.object.modifier_move_to_index(modifier='duenn', index=0); bpy.ops.object.modifier_apply(modifier='duenn')
log('Hände', hand, '->', hand - (vor - dreiecke(basis)), 'Haut gesamt', dreiecke(basis))
# Das Gesicht bleibt, wie es ist: ausgedünnt wird nur der Rest
duenner(basis, ZIEL.get('haut', 9500))
for o in kleid:
    duenner(o, ZIEL.get('kleid', 3800) // len(kleid))
duenner(schuhe, ZIEL.get('schuhe', 1100))
for h, o in haare.items():
    duenner(o, HAARE['stile'][h].get('dreiecke', 1800))


def fuege(liste, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in liste:
        o.select_set(True)
        for g in [g for g in o.vertex_groups if g.name not in G]:
            o.vertex_groups.remove(g)
        o.data.materials.clear()
        for a in [a for a in o.data.color_attributes]:
            o.data.color_attributes.remove(a)
    bpy.context.view_layer.objects.active = liste[0]
    if len(liste) > 1:
        bpy.ops.object.join()
    o = liste[0]; o.name = name; o.data.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    return o


koerper = fuege([basis] + kleid + [schuhe, augen, wimpern], 'koerper')
bpy.data.objects.remove(brauen)  # die Brauen stecken jetzt im Hautbild
rucksack = fuege([rucksack], 'rucksack')
kittel_tuch = None
if kittel:
    kittel = fuege([kittel], 'kittel')
if kittel and 'tuch' in STILE:
    # Fassung für das Kopftuch: was ganz unter dem Tuch liegt, fehlt, damit bei keiner Bewegung Weiß durchsticht
    bpy.ops.object.select_all(action='DESELECT'); kittel.select_set(True); bpy.context.view_layer.objects.active = kittel
    bpy.ops.object.duplicate(); kittel_tuch = bpy.context.view_layer.objects.active
    kittel_tuch.name = 'kittel_tuch'; kittel_tuch.data.name = 'kittel_tuch'
    print('Kittel unter dem Tuch entfernt:', teile.ohne_verdeckt(haare['tuch'], kittel_tuch, hoehe_roh), 'Flächen')
for h, o in haare.items():
    fuege([o], 'haar_' + h)
    # Haar-UV in den gemeinsamen Haaratlas legen
    r = HAARE['stile'][h]['rahmen']; q = HAARE['stile'][h]['uv']
    uv = np.empty(len(o.data.loops) * 2, dtype=np.float32); o.data.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    uv = np.array(r[:2]) + (uv - np.array(q[:2])) / (np.array(q[2:]) - np.array(q[:2])) * (np.array(r[2:]) - np.array(r[:2]))
    o.data.uv_layers['UVMap'].data.foreach_set('uv', uv.astype(np.float32).ravel())


def fern(o, ziel, ohne_alpha=False):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.duplicate()
    k = bpy.context.view_layer.objects.active
    k.name = o.name + '_fern'; k.data.name = k.name
    duenner(k, ziel)
    return k


fern(koerper, ZIEL.get('fern', 2300))
fern(rucksack, 160)
if kittel:
    fern(kittel, 420)
if kittel_tuch:
    fern(kittel_tuch, 400)
for h in haare:
    fern(bpy.data.objects['haar_' + h], HAARE['stile'][h].get('fern', 260))

mat = bpy.data.materials.new('figur')
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.data.materials.append(mat)
        log('Netz', o.name, dreiecke(o), 'Dreiecke')

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(AUS, SPEC['id'] + '.roh.glb'), export_format='GLB', export_animations=False, export_skins=True, export_yup=True,
                          export_apply=False, export_all_influences=False, export_morph=False, export_materials='PLACEHOLDER', export_texcoords=True, export_normals=True)
json.dump(dict(id=SPEC['id'], bereiche=tafel, hoehe_roh=hoehe_roh, groesse=SPEC.get('groesse', 1.7), art=SPEC.get('art'), eigen=bool(SPEC.get('eigen')), alter=SPEC.get('alter'), augen=[[a[0], a[2], -a[1]] for a in augen_orte], augenradius=augen_radius / 2), open(os.path.join(AUS, SPEC['id'] + '.json'), 'w'), indent=1)
if os.environ.get('BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AUS, SPEC['id'] + '.blend'))
log('fertig', round(time.time() - t0, 1), 's')
