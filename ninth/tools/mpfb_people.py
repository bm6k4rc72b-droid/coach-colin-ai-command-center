# Sixteen grown-ups for the streets, each one made by MPFB2 (github.com/makehumancommunity/mpfb2; what it makes is CC0). Saves where every point of the body is.
#   pip install bpy; put MPFB2's src/mpfb in Blender's extensions folder as "mpfb"; python tools/mpfb_people.py people.npz
import sys, bpy, numpy as np
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService as H
from bl_ext.user_default.mpfb.services.targetservice import TargetService as T
#        man  age  muscle weight height proportions  african asian caucasian   face
WHO = [(1, .50, .55, .45, .55, .6, 0, 0, 1, 'head/head-oval:.5'), (1, .55, .65, .55, .62, .6, 1, 0, 0, 'head/head-square:.4'), (1, .58, .45, .40, .48, .6, 0, 1, 0, 'head/head-rectangular:.4'), (1, .80, .40, .60, .52, .5, 0, 0, 1, 'head/head-square:.5'),
       (1, .60, .45, .85, .45, .4, .3, .2, .5, 'head/head-round:.6'), (1, .52, .50, .35, .75, .7, .5, 0, .5, 'head/head-oval:.4'), (1, .64, .75, .62, .55, .5, .1, .2, .7, 'head/head-square:.6'), (1, .92, .30, .45, .42, .5, .8, 0, .2, 'head/head-oval:.3'),
       (0, .52, .45, .42, .52, .7, 0, 0, 1, 'head/head-oval:.5'), (0, .54, .65, .42, .55, .7, 1, 0, 0, 'head/head-oval:.4'), (0, .50, .40, .35, .42, .6, 0, 1, 0, 'head/head-triangular:.4'), (0, .84, .35, .55, .45, .5, 0, .1, .9, 'head/head-oval:.4'),
       (0, .56, .45, .48, .58, .7, .4, .1, .5, 'head/head-diamond:.4'), (0, .66, .40, .82, .42, .4, .6, 0, .4, 'head/head-round:.6'), (0, .62, .45, .45, .56, .6, 0, .8, .2, 'head/head-rectangular:.3'), (0, .58, .40, .50, .46, .6, .2, .3, .5, 'head/head-oval:.4')]
out = {}
for i, (g, age, mu, wt, ht, pr, af, asi, ca, face) in enumerate(WHO):
    s = af + asi + ca; d = T.get_default_macro_info_dict(); d.update(gender=float(g), age=age, muscle=mu, weight=wt, height=ht, proportions=pr, race=dict(african=af / s, asian=asi / s, caucasian=ca / s)); o = H.create_human(macro_detail_dict=d, mask_helpers=False)
    for f in face.split(','):
        n, k = f.split(':'); p = T.target_full_path(n.split('/')[-1]); p and T.load_target(o, p, weight=float(k))
    o.modifiers.clear(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', v); v = v.reshape(-1, 3); v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); out['p%d' % i] = v; body = v[:13380]; print(i, len(v), 'tall %.2f m' % np.ptp(body[:, 1])); bpy.data.objects.remove(o)
np.savez_compressed(sys.argv[-1], **out)
