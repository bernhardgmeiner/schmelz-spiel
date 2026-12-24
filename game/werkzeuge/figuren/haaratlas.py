# Legt die Haartexturen aller Frisuren in ein gemeinsames Bild (entfärbt, mit Alpha) und
# schreibt haare.json mit den Rahmen. Aufruf: blender --background --python haaratlas.py -- <ausgabeordner>
import bpy, sys, os, json
import numpy as np
HIER = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HIER)
import teile
from teile import bild, mhmat, lin, srgb, skaliere

AUS = sys.argv[sys.argv.index('--') + 1]
QUELLEN = os.environ.get('SCHMELZ_QUELLEN', 'C:/Users/kelle/Projekte/schmelz-quellen')
MH = QUELLEN + '/makehuman/inhalt'
# Frisur im Spiel -> MakeHuman-Haar, Dreiecke nah und fern, Gewicht im Atlas
STILE = {
    'short02': dict(dreiecke=1500, fern=220, dichte=1.0), 'short04': dict(dreiecke=1700, fern=240, dichte=1.0), 'short03': dict(dreiecke=1500, fern=220, dichte=1.0),
    'afro01': dict(dreiecke=1700, fern=240, dichte=0.9), 'long01': dict(dreiecke=1700, fern=260, dichte=1.15), 'ponytail01': dict(dreiecke=2000, fern=280, dichte=1.1),
    'braid01': dict(dreiecke=1700, fern=260, dichte=0.9), 'bob01': dict(dreiecke=1700, fern=240, dichte=1.0),
}
SEITE, RAND = 1024, 4
eintr = []
for name, s in STILE.items():
    ordner = f'{MH}/hair/{name}'
    uv = np.array([[float(x) for x in z.split()[1:3]] for z in open(f'{ordner}/{name}.obj') if z.startswith('vt ')])
    u0, u1 = np.clip(uv.min(0), 0, 1), np.clip(uv.max(0), 0, 1)
    q = bild(mhmat(f'{ordner}/{name}.mhmat')['diffuseTexture'])
    eintr.append(dict(name=name, uv=[*u0, *u1], q=q, wunsch=((u1 - u0) * np.array([q.shape[1], q.shape[0]]) * s['dichte'])))
eintr.append(dict(name='tuch', uv=[0, 0, 1, 1], q=bild(QUELLEN + '/polyhaven/cotton_jersey/Diffuse.jpg'), wunsch=np.array([230., 230.])))
lage = teile.packe_best([tuple(e['wunsch']) for e in eintr], SEITE, RAND)
atlas = np.zeros((SEITE, SEITE, 4), dtype=np.float32)
aus = {'stile': {}}
for e, (x, y, w, h) in zip(eintr, lage):
    q = e['q']; H, W = q.shape[:2]; u0, v0, u1, v1 = e['uv']
    iw, ih = w - 2 * RAND, h - 2 * RAND
    rx, ry = RAND * (u1 - u0) * W / iw, RAND * (v1 - v0) * H / ih
    ix = np.clip(np.arange(int(round(u0 * W - rx)), int(round(u1 * W + rx))), 0, W - 1); iy = np.clip(np.arange(int(round(v0 * H - ry)), int(round(v1 * H + ry))), 0, H - 1)
    a = q[iy][:, ix].astype(np.float32)
    if e['name'] == 'tuch':
        a[..., 3] = 1
    # Farbe über die durchsichtigen Ränder ziehen, damit beim Verkleinern kein dunkler Saum entsteht
    rgb = lin(a[..., :3]) * a[..., 3:4]
    klein = skaliere(np.concatenate([rgb, a[..., 3:4]], -1), w, h)
    al = klein[..., 3:4]
    rgb = klein[..., :3] / np.maximum(al, 1e-3)
    hell = (rgb * np.array([0.2126, 0.7152, 0.0722])).sum(-1, keepdims=True)
    fest = al[..., 0] > 0.6
    bezug = np.percentile(hell[fest], 75) if fest.any() else 0.5
    hell = hell / max(bezug, 1e-3)
    hell = 1 + (hell - 1) * (1.5 if e['name'] == 'tuch' else 0.85)
    hell = np.where(al > 0.02, hell, 1.0)
    atlas[y:y + h, x:x + w] = np.concatenate([np.repeat(np.clip(srgb(np.clip(hell, 0.05, 1.6) * 0.6), 0, 1), 3, -1), np.clip(al * 1.25, 0, 1)], -1)
    aus['stile'][e['name']] = dict(uv=[float(v) for v in e['uv']], rahmen=[(x + RAND) / SEITE, (y + RAND) / SEITE, (x + w - RAND) / SEITE, (y + h - RAND) / SEITE], **STILE.get(e['name'], {}))
    print('[haar]', e['name'], w, h)
teile.speichere(atlas, os.path.join(AUS, 'haare.png'))
json.dump(aus, open(os.path.join(HIER, 'haare.json'), 'w'), indent=1)
