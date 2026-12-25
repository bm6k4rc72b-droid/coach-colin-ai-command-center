# Packs the photographs: python -I pictures.py <textures> <bake out folder> <detail textures folder> assets       (all photographs: polyhaven.com, CC0)
# *_c.webp: colour. *_n.webp: slope x, slope y, roughness. A square per layer, in rows 4096 wide.
import sys, json, numpy as np
from PIL import Image
TEX, OUT, DET, A = sys.argv[1:5]; C = json.load(open(OUT + '/city.json')); KD = C['kd']
def im(f, s, mode='RGB'): return Image.open(f).convert(mode).resize((s, s), Image.LANCZOS)
def strip(L, s, name, qc, qn):   # laid out 4096 wide
    N = 4096 // s; R = -(-len(L) // N); c = Image.new('RGB', (s * N, s * R)); n = Image.new('RGB', c.size)
    for i, (d, nn, r, met) in enumerate(L):
        o = (i % N * s, i // N * s); c.paste(im(d, s) if d else Image.new('RGB', (s, s), (120, 120, 120)), o); x = np.array(im(nn, s) if nn else Image.new('RGB', (s, s), (128, 128, 255))); q = np.array(im(r, s)) if r else np.full((s, s, 3), 150, 'u1'); x[..., 2] = q[..., 1] if met else q[..., 0]; n.paste(Image.fromarray(x), o)
    c.save(f'{A}/{name}_c.webp', quality=qc, method=4); n.save(f'{A}/{name}_n.webp', quality=qn, method=4); import os; print(name, len(L), c.size, os.path.getsize(f'{A}/{name}_c.webp') >> 10, os.path.getsize(f'{A}/{name}_n.webp') >> 10, 'KB')
w = sys.argv[5] if len(sys.argv) > 5 else 'abc'
if 'a' in w: strip([(f'{TEX}/{l}/d.jpg', f'{TEX}/{l}/n.jpg', f'{TEX}/{l}/r.jpg', 0) for l in C['layers']], 1024, 'wall', 62, 60)
if 'b' in w: strip([(k['d'], k['n'], k['a'], 1) for k in KD], 512, 'kit', 70, 66)
if 'c' in w: strip([(f'{TEX}/{l}/d.jpg', f'{TEX}/{l}/n.jpg', f'{TEX}/{l}/r.jpg', 0) for l in ('brown_leather', 'fabric_leather_01', 'denim_fabric_03', 'metal_plate', 'rust_coarse_01')], 512, 'cloth', 70, 72)
m = [float(np.array(im(k['a'], 64))[..., 2].mean() / 255) if k['a'] else 0 for k in KD]; json.dump([round(q, 2) for q in m], open(OUT + '/metal.json', 'w'))
