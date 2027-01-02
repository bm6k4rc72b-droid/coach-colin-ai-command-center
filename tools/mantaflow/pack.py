# 64 frames of each bake, laid out eight by eight and written into sheets.js: red is fire, green the light on the smoke, blue how thick it is.
#   python pack.py boomdir dustdir
import sys, glob, io, os, base64, numpy as np
from PIL import Image
out = '// Two fluid simulations solved with Mantaflow (bake.py) and packed by pack.py: red fire, green light on the smoke, blue thickness. Ours, free to use.\n'
for name, d in (('BOOM', sys.argv[1]), ('DUST', sys.argv[2])):
    S = np.zeros((1024, 1024, 3), np.float32)
    for i, f in enumerate(sorted(glob.glob(d + '/f_*.png'))[:64]):
        im = np.asarray(Image.open(f).convert('RGBA'), np.float32) / 255; a = im[..., 3:]; q = np.concatenate([im[..., :1] * a, im[..., 1:2] * a, a], 2); q = np.stack([np.asarray(Image.fromarray(q[..., c]).resize((128, 128), Image.BOX)) for c in range(3)], 2)
        if name == 'DUST': q = np.roll(q, 31, 0); q[:31] = 0   # its ground sits a quarter of the way up the picture
        y, x = divmod(i, 8); S[y * 128:y * 128 + 128, x * 128:x * 128 + 128] = q
    b = io.BytesIO(); Image.fromarray((S.clip(0, 1) * 255).astype(np.uint8)).save(b, 'WEBP', quality=82, method=6); out += f"export const {name} = 'data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}';\n"; print(name, len(b.getvalue()))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sheets.js'), 'w').write(out)
