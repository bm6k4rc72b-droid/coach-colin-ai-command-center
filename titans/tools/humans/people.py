# Stage one: MPFB2 (github.com/makehumancommunity/mpfb2, what it makes is CC0) shapes each person in cast.py.   python people.py OUT.npz
import sys, os, bpy, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from cast import CAST
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService as H
from bl_ext.user_default.mpfb.services.targetservice import TargetService as T
out = {}
for n, c in CAST.items():
    d = T.get_default_macro_info_dict(); a, b, w = c['race']; s = a + b + w; d.update(gender=float(c['sex']), age=c['age'], muscle=c['mu'], weight=c['wt'], height=c['ht'], proportions=c['pr'], race=dict(african=a / s, asian=b / s, caucasian=w / s)); o = H.create_human(macro_detail_dict=d, mask_helpers=False)
    for f in c['face'].split(','):
        t, k = f.split(':')
        if float(k) == 0: continue
        for q in ([t] if T.target_full_path(t) else ['l-' + t, 'r-' + t]):
            p = T.target_full_path(q)
            if p: T.load_target(o, p, weight=float(k))
            else: print('no target', q)
    o.modifiers.clear(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', v); v = v.reshape(-1, 3); out['p_' + n] = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); print(n, 'tall %.2f' % np.ptp(v[:13380, 2]))
    if 'faces' not in out:
        F = np.full((len(o.data.polygons), 4), -1, np.int32); U = np.zeros((len(o.data.polygons), 4, 2), np.float32); uv = o.data.uv_layers[0].data
        for i, f in enumerate(o.data.polygons):
            for j, l in enumerate(f.loop_indices): F[i, j] = o.data.loops[l].vertex_index; U[i, j] = uv[l].uv
        out.update(faces=F, uvs=U)
        for g in ('lips', 'ears', 'scalp', 'fingernails', 'helper-l-eye', 'helper-r-eye', 'helper-l-eyelashes-1', 'helper-l-eyelashes-2', 'helper-r-eyelashes-1', 'helper-r-eyelashes-2'):
            i = o.vertex_groups[g].index; out['g_' + g] = np.array([v.index for v in o.data.vertices if any(q.group == i for q in v.groups)], np.int32)
    bpy.data.objects.remove(o)
np.savez_compressed(sys.argv[-1], **out)
