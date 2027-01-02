# Packt die halb so großen Oberflächenbilder (public/stoffe/512) aus den großen. Aufruf in game/: python3 tools/klein512.py (braucht Pillow)
# Weiche Stoffe brauchen hohe Güte: Bei den üblichen 80 macht WebP aus Putz, Beton und Gewebe glatte Flächen, und Handys sehen dann Plastik.
from PIL import Image; import os
FARBE = dict(asphalt=70, erde=70, kies=70, rinde=70, gras=78, ziegel=78, parkett=88, holz=92, pflaster=92, beton=95, metall=95, putz=97, gewebe=99)
NEIGUNG = dict(beton=93, pflaster=93, putz=93, holz=93, metall=93, parkett=93, gewebe=95)  # die übrigen sind grobes Rauschen, Güte 80 reicht
for art, liste in (('f', FARBE), ('n', NEIGUNG)):
    for n, q in liste.items():
        b = Image.open(f'public/stoffe/{n}-{art}.webp').convert('RGB').resize((512, 512), Image.BOX)
        b.save(f'public/stoffe/512/{n}-{art}.webp', quality=q, method=6)
print(sum(os.path.getsize('public/stoffe/512/' + f) for f in os.listdir('public/stoffe/512')) // 1000, 'kB')
