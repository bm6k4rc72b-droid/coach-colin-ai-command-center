"""Assemble the shot:  blender -b --factory-startup --python scene.py -- [--only a,b] [--skip a,b] --save cinematic_city.blend"""
import bpy, sys, os, time, importlib, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import core, shot
import json; MODULES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot.json')))['modules']          # listed in shot.json, built in order
FAILED = []
def build(mods=MODULES):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in mods:
        t = time.time(); n = len(bpy.data.objects); tr = _tris()
        try: importlib.import_module('assets.'+m).build()
        except Exception: print(f'!!! MODULE {m} FAILED'); traceback.print_exc(); FAILED.append(m)
        print(f'[scene] {m:12s} {time.time()-t:6.1f}s  objects +{len(bpy.data.objects)-n}  unique tris +{_tris()-tr:,}', flush=True)
    shot.setup_camera(); shot.setup_light()
    from lib.mats import base
    if hasattr(base, 'tag_panes'): base.tag_panes()
def _tris(): return sum(len(m.loops)-2*len(m.polygons) for m in bpy.data.meshes)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    g = lambda k: a[a.index('--'+k)+1] if '--'+k in a else None
    mods = [m for m in (g('only').split(',') if g('only') else MODULES) if m not in (g('skip') or '').split(',')]
    build(mods); shot.setup_render(1920, 64)
    img = sum(i.size[0]*i.size[1]*4*(4 if i.is_float else 1) for i in bpy.data.images if i.size[0]); print(f'[scene] TOTAL unique tris {_tris():,}  objects {len(bpy.data.objects)}  images {len(bpy.data.images)} = {img/1e6:.0f} MB')
    path = os.path.abspath(g('save')) if g('save') else None
    if path and FAILED: path += '.partial.blend'                     # never write a broken scene over a good one
    if path: bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=path, compress=False); print('SAVED', os.path.basename(path) if FAILED else '')
    if FAILED: print('!!! FAILED, the scene is incomplete and your old file was left alone:', *FAILED); sys.exit(4)
