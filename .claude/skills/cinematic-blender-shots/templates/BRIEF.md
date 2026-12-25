# <SHOT NAME>: production brief (read fully before writing code)
<One sentence: what the shot is, length, fps, camera move, output size. Quote the client's own words about quality.>

## Look at the references FIRST
<List every image with one line on what to take from it. Say which single image is authoritative for placement.>

## World: 1 unit = 1 metre, +Y away from camera, +X right, +Z up, ground z = 0
Camera travels <from> to <to>, <lens> mm. Sun elevation <n> deg, shadows fall toward <x, y>. So faces toward <..> are sunlit and faces toward <..> are in shade.
Pixel size in the final: <metres per pixel at 100 m> = distance / (lens/36 * output width). Model real geometry down to about 2 pixels.
| id | what | x | y | z top | measured or assumed | module that builds it |
|---|---|---|---|---|---|---|
<One row per building or zone, measured with pick.py. A height is "measured" only if pick.py triangulated it from two moments.>

## Who builds what, and who waits
One owner per file. Nobody edits core.py, base.py, shot.py or another artist's file.
| module | owns | needs first | reference crop |
|---|---|---|---|
| <lookdev> | lib/mats/<shot>.py | nothing | <surfaces> |
| <biggest structure> | assets/<name>.py, lib/mats/<name>.py | nothing | <crop> |
| <roofs, dressing, plants, life> | assets/<name>.py | <the module it stands on> | <crop> |

## Shared code
Read lib/core.py (short). Every module is assets/<name>.py with build(), everything in collection('<name>'), deterministic via rng(seed): never global random, never the time of day.
Animation: <fps> fps, frames 1 to <N>, keys from frame 0 to <N+1> because motion blur looks past both ends.

## Material names (agreed now; an unknown name gives a grey stub, never a crash)
In lib/mats/base.py already:
brick_tan brick_brown brick_red brick_grey limestone terracotta concrete_clean concrete_dirty concrete_fin stucco_white_dirty stucco_grey stucco_cream roof_silver roof_tar roof_gravel roof_membrane_grey
metal_galv metal_galv_dirty metal_white metal_grey metal_dark metal_black metal_rust metal_rust_dark metal_alu metal_louvre_dark metal_green paint_yellow paint_red paint_blue
wood_tank wood_tank_roof wood_plank rubber_black plastic_white glass_window glass_curtain glass_tower glass_skylight interior_dark
asphalt asphalt_patch concrete_sidewalk pavers_brick paint_white_worn paint_yellow_worn curb_stone manhole soil
New for this shot, written by lookdev: <name: one line on how it looks. One line each.>
Use a new name in your code from minute one. It is grey until lookdev is done, then it turns real without an edit.

## Props
`from assets import kit_roof as K; K.put(kind, coll, matrix, seed=0, **params)`. Base centre at the origin, z up, fans already spinning. The kinds and sizes are in the header of assets/kit_roof.py. Reuse 2 to 4 seeds per kind.

## Preview
./preview.sh <module> out/x.png --shot T | --crop x,y,w,h | --look ex,ey,ez,tx,ty,tz [--clay]   One Blender at a time, the lock queues you. Never launch Blender any other way, never kill a process you did not start.
A preview passed only if it exited 0 and the picture is newer than your last edit.

## Budget
<= 2 M unique triangles per module. Anything repeated is instanced. build() under 40 s.

## Quality bar
Real construction logic: thickness, supports, fixings, drains, wear. Nothing floats, nothing interpenetrates, no z-fighting (decals >= 5 mm). No bare boxes: break every large surface. Bevel edges that catch light. Invented names on signs, no real brands. Match the reference within 0.5 m, then go beyond it in fine detail.
Render, READ the picture, compare with the reference crop, improve. Expect 4 to 8 rounds. Report known defects honestly.

## Corrections (add at the bottom, newest last. They OVERRIDE everything above, and your task prompt)
<time: what was wrong, what is true now, and which file holds the number>
