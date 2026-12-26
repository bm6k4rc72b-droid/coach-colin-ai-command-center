# python3 tools/scatter_pack.py <folder with the three .npy> : joins the tiles and shades the hollows between things
import sys, os, numpy as np; from PIL import Image
D = sys.argv[1]; A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); CO, NO = [], []
for n in ('gravel', 'leaves', 'shells'):
    O = np.load(f'{D}/{n}.npy'); h = O[..., 6]; b = np.zeros_like(h); k = 0
    for r in (3, 6, 12, 22):
        for a in range(8): dx, dy = int(round(r * np.cos(a * np.pi / 4))), int(round(r * np.sin(a * np.pi / 4))); b += np.clip((np.roll(h, (dy, dx), (0, 1)) - h) / (r * 1.6 / 512) * .5, 0, 1); k += 1
    ao = np.clip(1 - b / k * 1.5, .18, 1)[..., None]; c = np.clip(O[..., :3] * ao, 0, 1); CO.append(np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)); NO.append(np.dstack([O[..., 3] * .5 + .5, O[..., 4] * .5 + .5, np.clip(h / h.max(), 0, 1)]))
for f, L, q in (('ground_c', CO, 82), ('ground_n', NO, 88)): Image.fromarray((np.hstack([l[::-1] for l in L]) * 255).round().astype(np.uint8)).save(f'{A}/{f}.webp', quality=q); print(f, os.path.getsize(f'{A}/{f}.webp'))
