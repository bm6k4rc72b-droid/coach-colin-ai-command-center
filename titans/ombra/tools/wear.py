# Four real surfaces for clothes and guns, packed as light, slope x, slope y: python -I wear.py <folder of Poly Haven jpgs> out.webp   (polyhaven.com, CC0)
import sys, os, numpy as np; from PIL import Image
D, OUT = sys.argv[1:3]; S = 512; rows = []
for n in ('rough_linen', 'poly_wool_herringbone', 'brown_leather', 'green_metal_rust'):
    d = np.asarray(Image.open(os.path.join(D, n + '_d.jpg')).convert('L').resize((S, S), Image.LANCZOS), float); m = np.asarray(Image.open(os.path.join(D, n + '_n.jpg')).convert('RGB').resize((S, S), Image.LANCZOS), float)[..., :2]
    d = (d - d.mean()) / max(d.std(), 1) * 30 + 128; m = (m - 128) * min(2.2, 26 / max(1, m.std())) + 128; rows.append(np.dstack([d, m])); print(n, 'slope', m.std().round(1))
Image.fromarray(np.clip(np.concatenate(rows), 0, 255).astype('uint8')).save(OUT, quality=90, method=6); print(os.path.getsize(OUT))
