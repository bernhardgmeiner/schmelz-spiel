# Liest die Ruhehaltung (T-Pose) der Universal Animation Library aus und schreibt
# die Gelenkpunkte als JSON. Aufruf: blender --background --python ual_ruhe.py -- UAL1_Standard.glb ual_ruhe.json
import bpy, sys, json
src, ziel = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
aus = {}
for b in arm.data.bones:
    h = arm.matrix_world @ b.head_local
    aus[b.name.lower()] = {'eltern': b.parent.name.lower() if b.parent else None, 'kopf': [round(x, 5) for x in h]}
json.dump(aus, open(ziel, 'w'), indent=0)
print('geschrieben', ziel, len(aus))
