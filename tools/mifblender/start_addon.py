# Runs inside Blender (blender --python start_addon.py): loads the MifBlender add-on from the pinned mifblender-mcp
# package in tools/mifblender/.venv and lets it start its bridge on 127.0.0.1:8792 (it writes ~/.mifbridge/blender_token).
import glob, os, sys
import addon_utils, bpy
here = os.path.dirname(os.path.abspath(__file__))
addon_root = glob.glob(os.path.join(here, '.venv', 'lib', 'python3*', 'site-packages', 'mifblender_mcp', 'blender-addon'))[0]
if addon_root not in sys.path:
    sys.path.insert(0, addon_root)
# make Blender see it as an installed add-on so its preferences exist, then enable it
mod = addon_utils.enable('MifBlender', default_set=True, persistent=True)
print('MifBlender enabled:', bool(mod))
