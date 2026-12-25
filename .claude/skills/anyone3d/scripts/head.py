"""Blender background entry point. Read the review before importing any asset."""
import argparse
import json
from pathlib import Path
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).absolute().parent))
import fit
import oral
import sheet
import studio
import surface


def write(path, data):
    path.write_text(json.dumps(data, indent=2, allow_nan=False)+'\n', encoding='utf-8')


def inspect(job, path, yaw, name):
    obj = studio.import_head(path, yaw, name)
    sc = studio.configure()
    studio.render(job/'scan.png')
    studio.save(job/'scan.blend')
    write(job/'scan.json', {
        'source_sha256': sheet._hash(path), 'blend_sha256': sheet._hash(job/'scan.blend'),
        'preview_sha256': sheet._hash(job/'scan.png'), 'review_sha256': sheet._hash(job/'review.json'),
        'yaw': yaw, 'active': obj.name, 'meshes': {o.name: len(o.data.polygons) for o in sc.objects if o.type == 'MESH'}
    })


def _open(path):
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    sc = bpy.context.scene
    return sc, sc.objects[sc['head_mesh']]


def trim_base(head, amount):
    """Remove scan debris below a chosen horizontal cut on the working copy."""
    import bmesh
    bm = bmesh.new()
    try:
        bm.from_mesh(head.data)
        z = min(v.co.z for v in bm.verts) + amount
        cut = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces],
                                    plane_co=(0., 0., z), plane_no=(0., 0., 1.),
                                    dist=.000001, clear_inner=True)
        boundary = [e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)
                    and e.is_valid and e.is_boundary]
        if boundary:
            caps = bmesh.ops.holes_fill(bm, edges=boundary, sides=0)['faces']
            for face in caps:
                face.smooth = False
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts)>3])
        bm.to_mesh(head.data)
        head.data.update()
    finally:
        bm.free()


def _points(key):
    p = np.empty((len(key.data), 3), 'f')
    key.data.foreach_get('co', p.ravel())
    return p


def evaluate(head):
    """Check signed triangle orientation at intermediate and mixed poses."""
    mesh = head.data
    keys = mesh.shape_keys.key_blocks
    base, smile, opened = [_points(keys[k]) for k in ('Basis', 'smile', 'jawOpen')]
    if not all(np.isfinite(v).all() for v in (base, smile, opened)):
        raise ValueError('Non-finite coordinates')
    indices = np.empty((len(mesh.polygons), 3), 'i')
    mesh.loops.foreach_get('vertex_index', indices.ravel())
    def normal(p):
        a, b, c = (p[index] for index in indices.T)
        return np.cross(b-a, c-a)
    rest = normal(base)
    valid = np.sum(rest**2, axis=1) > 1.e-22
    s, j = smile-base, opened-base
    stats = {}
    for a, b in [(1., 0.), (.5, 0.), (0., .25), (0., .5), (0., .75), (0., 1.), (.5, .5)]:
        n = normal(base+a*s+b*j)
        stats[f'{a:g}/{b:g}'] = int(np.count_nonzero(valid & (np.sum(n*rest, axis=1) <= 0)))
    if np.max(np.linalg.norm(s, axis=1)) < .0005 or np.max(np.linalg.norm(j, axis=1)) < .002:
        raise ValueError('The facial keys have insufficient travel')
    return {'vertices': len(base), 'triangles': len(indices), 'flips_smile_jaw': stats,
            'smile_travel_mm': float(np.linalg.norm(s, axis=1).max()*1000),
            'jaw_travel_mm': float(np.linalg.norm(j, axis=1).max()*1000)}


def activate(head, smile=0., jaw=0.):
    keys = head.data.shape_keys.key_blocks
    keys['smile'].value = smile
    keys['jawOpen'].value = jaw
    bpy.context.view_layer.update()


def verify(path):
    scene, head = _open(path)
    if not all(im.packed_file for im in bpy.data.images if im.source == 'FILE' and im.users):
        raise ValueError('Unpacked texture in saved file')
    report = evaluate(head)
    for key, values in [('jawOpen', (0., 1.)), ('smile', (1., 0.))]:
        activate(head, *values)
        followers = [o.data.shape_keys.key_blocks[key] for o in head.children
                     if o.type == 'MESH' and o.data.shape_keys and key in o.data.shape_keys.key_blocks]
        if not followers or any(abs(k.value-1.) > .001 for k in followers):
            raise ValueError('Inactive oral driver: '+key)
    activate(head)
    report['packed_images'] = sum(bool(im.packed_file) for im in bpy.data.images)
    report['oral_objects'] = [o.name for o in head.children]
    report['camera'] = scene.camera.data.type
    if any(report['flips_smile_jaw'].values()):
        raise ValueError('Triangle reversals detected. Reduce expression travel or refine landmarks. '+str(report))
    return report


def _cfg(data, name, default, lo, hi):
    value = float(data.get(name, default))
    if not lo <= value <= hi:
        raise ValueError(f'{name} must be in [{lo}, {hi}]')
    return value


def build(job, config, out, local, resolution, samples):
    ipd = .001*_cfg(config, 'ipd_mm', 63, 30, 100)
    if local:
        import baseline
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if ipd != .063:
            raise ValueError('Use 63 mm while building a local approximation')
        path = job/'references/closed.png'
        ref = surface._image(path)
        head = baseline.create(path, config['closed'], tuple(ref.size))
        sc = studio.configure()
        sc['head_mesh'] = head.name
    else:
        sc, head = _open(job/'scan.blend')
    images = {name: surface._image(job/'references'/(name+'.png')) for name in sheet.POSES}
    poses = {name: fit.read_pose(config[name], tuple(img.size), ipd) for name, img in images.items()}
    neutral = poses['closed']
    report = {'mode': 'approximate' if local else 'scan', 'ipd_mm': ipd*1000}
    if local:
        seam = neutral['mouth']
    else:
        scan = fit.read_pose(config['scan'], (studio.RES, studio.RES), ipd)
        for obj in sc.objects:
            if obj.type != 'MESH':
                continue
            p = fit.align(studio.coordinates(obj.data), scan, studio.SPAN)
            if obj == head:
                p, seam, report['landmark_rms'] = fit.register(
                    p, scan, neutral, _cfg(config, 'fit_strength', .93, 0, 1), config.get('pins', []))
            studio.set_coordinates(obj.data, p)
        trim = _cfg(config, 'trim_base_mm', 0., 0., 35.)
        if trim:
            trim_base(head, trim*.001)
            report['trim_base_mm'] = trim
    # Center the ortho gate on the cranium. Reserve extra space for a lowered jaw.
    p = studio.coordinates(head.data)
    z0 = (p[:, 2].min()+p[:, 2].max())/2 - .006
    span = max(np.ptp(p[:, 2])+.034, np.ptp(p[:, 0])+.02, np.ptp(p[:, 1])+.02)
    sc.camera.data.ortho_scale = float(span)
    gap = poses['open']['gap'][0, 1]-poses['open']['gap'][1, 1]
    if gap <= .003:
        raise ValueError('Measure the inner lip gap from top to bottom on the open image')
    gap *= _cfg(config, 'jaw_strength', 1., .3, 1.25)
    report['oral'] = oral.prepare(head, seam, gap)
    p = studio.coordinates(head.data)
    target = fit.smile(p, seam, neutral, poses['smile'])
    key = head.shape_key_add(name='smile', from_mix=False)
    result = p + _cfg(config, 'smile_strength', 1., .2, 1.25)*(target-p)
    key.data.foreach_set('co', np.ascontiguousarray(result, 'f').ravel())
    oral.sync_smile(head)
    if not local:
        surface.register(head, images, poses, _cfg(config, 'reference_mix', .35, 0., 1.))
    report.update(evaluate(head))
    write(out/'points.json', config)
    write(out/'metrics.json', report)
    print('FIT', json.dumps(report))
    sc['head_mesh'] = head.name
    head['Build mode'] = report['mode']
    head['Controls'] = 'Shape Keys: Basis = closed. Use smile or jawOpen from 0 to 1. Keep their sum at most 1.'
    head.active_shape_key_index = head.data.shape_keys.key_blocks.find('smile')
    bpy.ops.object.select_all(action='DESELECT')
    head.select_set(True)
    bpy.context.view_layer.objects.active = head
    for name, a, b, angle in [('closed', 0, 0, 0), ('smile', 1, 0, 0),
                              ('open', 0, 1, 0), ('turn', 0, 0, 35), ('profile', 0, 0, 90)]:
        activate(head, a, b)
        studio.camera(angle)
        sc.camera.location.z = float(z0)
        if resolution:
            studio.render(out/(name+'.png'), resolution, samples)
    activate(head)
    studio.camera(0)
    sc.camera.location.z = float(z0)
    sc.render.resolution_x = sc.render.resolution_y = max(1024, resolution)
    studio.save(out/'Head.blend')
    write(out/'reopened.json', verify(out/'Head.blend'))


def main(argv):
    cli = argparse.ArgumentParser()
    cli.add_argument('command', choices=['inspect', 'build', 'verify'])
    cli.add_argument('job', type=Path)
    cli.add_argument('--mesh', type=Path)
    cli.add_argument('--mesh-name')
    cli.add_argument('--yaw', type=float, default=0.)
    cli.add_argument('--local', action='store_true')
    cli.add_argument('--points', type=Path)
    cli.add_argument('--version', default='v01')
    cli.add_argument('--size', type=int, default=768)
    cli.add_argument('--samples', type=int, default=8)
    args = cli.parse_args(argv)
    job = args.job.absolute()
    sheet.require_approval(job)
    if not args.version.isalnum() or not 128 <= args.size <= 4096 or not 1 <= args.samples <= 4096:
        cli.error('Bad version, size or sample count')
    out = job/args.version
    if args.command == 'inspect':
        inspect(job, (args.mesh or job/'initial.glb').absolute(), args.yaw, args.mesh_name)
    elif args.command == 'build':
        if not args.local:
            info = json.loads((job/'scan.json').read_bytes())
            for name in ('blend', 'png', 'review'):
                filename = 'review.json' if name == 'review' else 'scan.'+name
                key = 'preview' if name == 'png' else name
                if sheet._hash(job/filename) != info[key+'_sha256']:
                    cli.error('Scan or review changed. Inspect again before fitting.')
        config = json.loads((args.points or job/'points.json').read_text(encoding='utf-8-sig'))
        out.mkdir(exist_ok=False)
        build(job, config, out, args.local, args.size, args.samples)
    else:
        print(json.dumps(verify(out/'Head.blend'), indent=2))


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--')+1:])
