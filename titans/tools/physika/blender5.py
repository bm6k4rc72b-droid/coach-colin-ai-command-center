"""Answers to Blender's command line, for a machine that has Blender only as the Python module `bpy`.
Knows what `physika` asks for: --version, --command extension install-file, -b [file.blend] --python FILE / --python-expr CODE -- args."""
import os, runpy, sys, traceback
import bpy

ADDON = "bl_ext.user_default.physika"
a = sys.argv[1:]
if "--version" in a:
    print("Blender", bpy.app.version_string)
    sys.exit()
bpy.app.binary_path = os.environ.get("BLENDER5", os.path.abspath(sys.argv[0]))
prefs = bpy.context.preferences
if a[:3] == ["--command", "extension", "install-file"]:
    print(bpy.ops.extensions.package_install_files(filepath=os.path.abspath(a[-1]), repo="user_default", enable_on_install=True, overwrite=True))
    bpy.ops.wm.save_userpref()
    sys.exit(0 if ADDON in prefs.addons else 1)
if ADDON not in prefs.addons:
    try:
        bpy.ops.preferences.addon_enable(module=ADDON)
    except Exception as e:
        print("Physika is not enabled:", e)
rest = a.index("--") if "--" in a else len(a)
code, i, status = 0, 0, 0
while i < rest:
    k = a[i]; i += 1
    try:
        if k in ("-P", "--python"):
            f = os.path.abspath(a[i]); i += 1
            sys.argv = a if a and a[0] == bpy.app.binary_path else [bpy.app.binary_path, *a]
            runpy.run_path(f, run_name="__main__")
        elif k == "--python-expr":
            i += 1; exec(a[i - 1], {"__name__": "__main__"})
        elif k == "--python-exit-code":
            code = int(a[i]); i += 1
        elif k.endswith(".blend"):
            bpy.ops.wm.open_mainfile(filepath=os.path.abspath(k), use_scripts="--disable-autoexec" not in a)
    except SystemExit as e:
        status = e.code if isinstance(e.code, int) else int(bool(e.code)); break
    except Exception:
        traceback.print_exc(); status = code; break
sys.stdout.flush(); sys.stderr.flush(); os._exit(status)
