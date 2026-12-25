"""Sample a .blend for motion_check.py. Reads only: nothing is rendered or saved.

blender -b scene.blend --python-exit-code 1 -P export_motion.py -- --out motion.json \
  --hero Body --item Parcel --grips Hand.L Hand.R --world Lamp Shelf \
  --journey 150 270 --carry 110 290 --result 390 479 --contacts 270

Name objects whose origin or bounds sit where the part is seen. Points are the
centres of evaluated bounds, so constraints, rigs and modifiers are included.
"""
import argparse
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--hero", required=True)
    p.add_argument("--item")
    p.add_argument("--grips", nargs="*", default=[])
    p.add_argument("--world", nargs="*", default=[])
    p.add_argument("--contacts", nargs="*", type=int, default=[])
    for name in ("journey", "carry", "result", "brand"):
        p.add_argument("--" + name, nargs=2, type=int)
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
    scene = bpy.context.scene
    r = scene.render
    missing = [n for n in [a.hero, a.item, *a.grips, *a.world] if n and n not in scene.objects]
    if missing:
        raise SystemExit(f"Not in the scene: {missing}")

    def centre(name):
        o = scene.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
        local = sum((Vector(c) for c in o.bound_box), Vector()) / 8 if o.type == "MESH" else Vector()
        return list(o.matrix_world @ local)

    def largest(name):
        o = scene.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
        return max(o.dimensions)

    cuts = sorted(m.frame for m in scene.timeline_markers
                  if m.camera and m.frame > scene.frame_start)
    frames, item_size, reach = [], 0, []
    for f in range(scene.frame_start, scene.frame_end + 1):
        scene.frame_set(f)
        cam = scene.camera.evaluated_get(bpy.context.evaluated_depsgraph_get())
        m = cam.matrix_world
        width, height = r.resolution_x * r.pixel_aspect_x, r.resolution_y * r.pixel_aspect_y
        corners = cam.data.view_frame(scene=scene)
        tall = max(c.y for c in corners) - min(c.y for c in corners)
        eye = m.translation
        ahead = -(m.to_3x3() @ Vector((0, 0, 1))).normalized()
        hero = Vector(centre(a.hero))
        row = dict(f=f, eye=list(eye), up=list(m.to_3x3() @ Vector((0, 1, 0))),
                   ahead=ahead,
                   fov=math.degrees(2 * math.atan(tall / 2 / -corners[0].z)), hero=list(hero))
        if a.item:
            row["item"] = centre(a.item)
            axes = scene.objects[a.item].evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world.to_3x3()
            row["item_axes"] = [list(axes.col[i].normalized()) for i in range(3)]
            row["grips"] = [centre(g) for g in a.grips]
            item_size = max(item_size, largest(a.item))
        reach.append(max((hero - eye).dot(ahead), .01))
        frames.append(row)
    # Aim at one fixed distance. Following the hero's depth would copy its landings into the camera.
    far = sorted(reach)[len(reach) // 2]
    for row in frames:
        row["target"] = list(Vector(row["eye"]) + row.pop("ahead") * far)
    data = dict(fps=r.fps / r.fps_base, size=[width, height], frames=frames,
                world={n: centre(n) for n in a.world}, contacts=a.contacts, cuts=cuts,
                spans={n: getattr(a, n) for n in ("journey", "carry", "result", "brand") if getattr(a, n)})
    if item_size:
        data["item_size"] = item_size
    a.out.write_text(json.dumps(data), encoding="utf-8")
    print("Wrote", a.out, len(frames), "frames")


main()
