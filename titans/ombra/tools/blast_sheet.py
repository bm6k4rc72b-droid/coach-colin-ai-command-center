# 48 rendered frames -> one 8 x 6 sheet. python3 blast_sheet.py frames_dir out.webp
import sys, glob; from PIL import Image, ImageFilter; import numpy as np
F = sorted(glob.glob(sys.argv[1] + '/*.png')); S = 256; o = Image.new('RGBA', (S * 8, S * 6)); box = None
for f in F: b = Image.open(f).getchannel('A').point(lambda v: 255 if v > 14 else 0).getbbox(); box = b if box is None else b and (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3])) or box
W = Image.open(F[0]).size[0]; half = max(W / 2 - box[0], box[2] - W / 2); side = min(W, int(max(half * 2, box[3] - box[1]) + 6)); y1 = min(W, box[3] + 2); crop = (int(W / 2 - side / 2), y1 - side, int(W / 2 + side / 2), y1); print('box', box, 'crop', crop)
for i, f in enumerate(F):
    im = Image.open(f); a = np.asarray(im).astype(np.float32); al = a[..., 3:]; p = np.concatenate([a[..., :3] * al / 255, al], 2); r = 1 + i / 40; ch = [Image.fromarray(p[..., k].astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)) for k in range(4)]; p = np.stack([np.asarray(c).astype(np.float32) for c in ch], 2); q = np.concatenate([p[..., :3] / np.maximum(p[..., 3:], .5) * 255, p[..., 3:]], 2).clip(0, 255).astype(np.uint8); o.paste(Image.fromarray(q, 'RGBA').crop(crop).resize((S, S), Image.LANCZOS), (i % 8 * S, i // 8 * S))
o.save(sys.argv[2], quality=84, method=6, exact=False); bg = Image.new('RGB', o.size, (196, 164, 118)); bg.paste(o, (0, 0), o); bg.resize((1024, 768)).save(sys.argv[2] + '.prev.jpg')
