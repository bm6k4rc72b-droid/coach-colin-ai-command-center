# Street furniture for the city: Poly Haven models (CC0) thinned out and written as plain arrays, with their pictures as numbered layers.
#   blender -b --factory-startup --python tools/kit.py -- <folder of poly haven models> out.npz <layer folder> [part parts]
import bpy, sys, os, json, numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT, LAY = A[:3]; a, n = (int(A[3]), int(A[4])) if len(A) > 3 else (0, 1); os.makedirs(LAY, exist_ok=True); F = 'modular_factory_facade_'; U = 'modular_urban_apartments_facade_'
S = dict(  # name: file, nodes (None = all), triangles to keep, stands on the floor or hangs on a wall
    drum=('Barrel_01', None, 420, 'f'), drumb=('barrel_03', None, 420, 'f'), cart=('CoffeeCart_01', None, 2600, 'f'), wet=('WetFloorSign_01', None, 220, 'f'), carton=('cardboard_box_01', None, 260, 'f'), jersey=('concrete_road_barrier', None, 380, 'f'), jerseyb=('concrete_road_barrier_02', None, 420, 'f'),
    car=('covered_car', None, 1800, 'f'), ac=('exterior_aircon_unit', ['exterior_aircon_unit'], 460, 'w'), acr=('exterior_aircon_unit', ['exterior_aircon_unit_rusted'], 460, 'w'), hydrant=('fire_hydrant', '*_a|first', 620, 'f'), statue=('gothic_statue', None, 2600, 'f'), wlamp=('industrial_wall_lamp', None, 380, 'w'), phone=('korean_public_payphone_01', None, 1200, 'w'),
    irongate=('large_iron_gate', None, 3600, 'f'), stool=('metal_stool_01', None, 420, 'f'), can=('metal_trash_can', ['metal_trash_can', 'metal_trash_can_lid'], 520, 'f'), canr=('metal_trash_can', ['metal_trash_can_rust', 'metal_trash_can_rust_lid'], 520, 'f'), duct=('modular_airduct_rectangular_01', ['modular_airduct_rectangular_01_tripple_01'], 300, 'f'), ductb=('modular_airduct_rectangular_01', ['modular_airduct_rectangular_01_bend_02'], 420, 'f'),
    feplat=('modular_fire_escape', ['modular_fire_escape_platform_middle'], 480, 'w'), ferail=('modular_fire_escape', ['modular_fire_escape_railing_middle'], 420, 'w'), festair=('modular_fire_escape', ['modular_fire_escape_stairs'], 620, 'w'), felad=('modular_fire_escape', ['modular_fire_escape_ladder_bottom'], 260, 'w'),
    pipes=('modular_industrial_pipes_01', 'one', 300, 'w'), tyre=('old_tyre', None, 300, 'f'), crate=('plastic_crate_01', None, 420, 'f'), crateb=('plastic_crate_02', None, 420, 'f'), chair=('plastic_monobloc_chair_01', None, 520, 'f'), pbox=('power_box_01', None, 420, 'w'), gas=('propane_tank', None, 420, 'f'),
    shut=('rollershutter_door', ['rollershutter_door'], 552, 'w'), shutg=('rollershutter_door', ['rollershutter_door_graffiti'], 552, 'w'), shw=('rollershutter_window_01', ['rollershutter_window_01'], 552, 'w'), shwg=('rollershutter_window_01', ['rollershutter_window_01_graffiti'], 552, 'w'), cam=('security_camera_01', None, 420, 'w'), camb=('security_camera_02', None, 380, 'w'),
    lamp=('street_lamp_01', None, 1300, 'f'), lampw=('street_lamp_02', None, 900, 'w'), rat=('street_rat', None, 500, 'f'), bag=('trashbag', None, 260, 'f'), ubox=('utility_box_01', None, 520, 'f'), uboxg=('utility_box_02', None, 620, 'f'), manhole=('water_manhole_cover', None, 300, 'f'), chest=('wooden_crate_02', None, 420, 'f'),
    winl=(F[:-1], [F + 'window_centered_large_01'], 340, 'w'), winm=(F[:-1], [F + 'window_centered_medium_02'], 280, 'w'), wint=(F[:-1], [F + 'window_tall_large_01'], 420, 'w'), wind=(F[:-1], [F + 'window_centered_double_01'], 380, 'w'), dorr=(F[:-1], [F + 'door_recessed_small_01'], 420, 'w'), dorg=(F[:-1], [F + 'door_garage_centered_01'], 468, 'w'), dorc=(F[:-1], [F + 'door_centered_large_01'], 360, 'w'),
    uwin=(U[:-1], [U + 'window_centered_large_01'], 420, 'w'), uwins=(U[:-1], [U + 'window_centered_small_01'], 320, 'w'), udor=(U[:-1], [U + 'door_centered_large_01'], 620, 'w'))
D = {}; L = []; names = list(S)[a::n]; files = {}
for k in names: files.setdefault(S[k][0], []).append(k)
def pic(nt, socket):   # the image that feeds one socket
    todo = [l.from_node for l in nt.nodes['Principled BSDF'].inputs[socket].links] if 'Principled BSDF' in nt.nodes else []
    while todo:
        q = todo.pop(0)
        if q.type == 'TEX_IMAGE': return bpy.path.abspath(q.image.filepath) if q.image else None
        todo += [l.from_node for s in q.inputs for l in s.links]
for f, ks in files.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{f}/m.gltf'); bpy.context.view_layer.update(); O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    for k in ks:
        _, nd, tris, at = S[k]
        if nd is None: ob = list(O.values())
        elif nd == 'one': ob = [max(O.values(), key=lambda o: o.dimensions.z)]
        elif isinstance(nd, str): ob = [o for q, o in O.items() if '_rust' not in q and '_02' not in q[-4:]]; m = min(o.matrix_world.translation.x for o in ob); ob = [o for o in ob if o.matrix_world.translation.x < m + .3]
        else: ob = [O.get(q) or next(o for m, o in O.items() if m.split('.')[0].replace('modular_', '') == q.split('facade_')[-1]) for q in nd]
        full = sum(len(p.vertices) - 2 for o in ob for p in o.data.polygons); V, N, T, M, X = [], [], [], [], []; c = 0
        for o in ob:
            q = o.copy(); q.data = o.data.copy(); bpy.context.scene.collection.objects.link(q)
            if full > tris: d = q.modifiers.new('d', 'DECIMATE'); d.ratio = max(.004, tris / full); d.use_collapse_triangulate = True
            e = q.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); me.calc_normals_split(); R = np.array(o.matrix_world); uv = me.uv_layers.active.data; Rn = np.linalg.inv(R[:3, :3]).T
            for t in me.loop_triangles:
                mt = me.materials[t.material_index]; key = mt.name.split('.')[0]
                li = next((i for i, l in enumerate(L) if l['key'] == key), None)
                if li is None:
                    li = len(L); L.append(dict(key=key, d=pic(mt.node_tree, 'Base Color'), n=pic(mt.node_tree, 'Normal'), a=pic(mt.node_tree, 'Roughness'), glass='glass' in key, bulb='bulb' in key))
                for j in t.loops: p = R @ np.array([*me.vertices[me.loops[j].vertex_index].co, 1]); nn = Rn @ np.array(me.loops[j].normal); V.append((p[0], p[2], -p[1])); N.append((nn[0], nn[2], -nn[1])); X.append((uv[j].uv[0], 1 - uv[j].uv[1])); M.append(li)
            e.to_mesh_clear(); bpy.data.objects.remove(q)
        V, N, X, M = map(np.array, (V, N, X, M)); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        lo, hi = V.min(0), V.max(0); V = V - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2 if at == 'f' else lo[2]]
        Q = np.concatenate([np.round(V, 4), np.round(N, 2), np.round(X, 4), M[:, None]], 1); u, inv = np.unique(Q, axis=0, return_inverse=True)
        D[k + '/v'], D[k + '/t'] = u.astype('f4'), inv.reshape(-1, 3).astype('i4'); print('KIT', k, full, '->', len(inv) // 3, 'verts', len(u), 'size', (hi - lo).round(2), flush=True)
json.dump(L, open(f'{LAY}/l{a}.json', 'w')); np.savez_compressed(OUT, **D)
