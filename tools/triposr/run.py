# TripoSR on an ordinary processor: a picture in, a coloured mesh out. python3 run.py <TripoSR checkout> <weights folder> picture.png out-prefix [threads]
# Two of its parts want a graphics card or heavy extras; both are swapped here: marching cubes comes from scikit-image and the background is cut away with OpenCV's GrabCut.
import sys, types, numpy as np, torch, time
sys.path.insert(0, sys.argv.pop(1)); WEIGHTS = sys.argv.pop(1)
from skimage import measure
def mc(vol, iso):
    v, f, *_ = measure.marching_cubes(vol.detach().cpu().numpy(), iso); return torch.from_numpy(v[:, ::-1].copy()).float(), torch.from_numpy(f.copy().astype(np.int64))
sys.modules['torchmcubes'] = types.SimpleNamespace(marching_cubes=mc)
from PIL import Image; from tsr.system import TSR; torch.set_num_threads(int(sys.argv[3]) if len(sys.argv) > 3 else 3)
m = TSR.from_pretrained(WEIGHTS, config_name='config.yaml', weight_name='model.ckpt'); m.renderer.set_chunk_size(16384)
im = Image.open(sys.argv[1]); own = np.asarray(im)[:, :, 3] / 255. if im.mode == 'RGBA' else None; im = im.convert('RGB');   # a picture with its own cut-out keeps it
a = np.asarray(im).astype(float); bg = np.median(np.concatenate([a[:8].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)]), 0)
import cv2; msk = np.full(a.shape[:2], cv2.GC_PR_FGD, np.uint8); d = np.abs(a - bg).sum(2); msk[d < 26] = cv2.GC_PR_BGD; msk[d < 9] = cv2.GC_BGD; sm = cv2.GaussianBlur(np.asarray(im), (0, 0), 1.6); fl = np.zeros((a.shape[0] + 2, a.shape[1] + 2), np.uint8)   # the backdrop shades off slowly: let it grow in from the edges
for q in range(8, a.shape[0] - 8, 24):
    for xy in ((3, q), (a.shape[1] - 4, q), (q * a.shape[1] // a.shape[0], 3)): cv2.floodFill(sm, fl, xy, 0, (2,) * 3, (2,) * 3, 4 | cv2.FLOODFILL_MASK_ONLY | (1 << 8))
msk[fl[1:-1, 1:-1] > 0] = cv2.GC_BGD; msk[:6] = msk[:, :6] = msk[:, -6:] = cv2.GC_BGD; cv2.grabCut(np.asarray(im)[:, :, ::-1].copy(), msk, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); al = np.isin(msk, (1, 3)).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(al); al = (lb == 1 + st[1:, 4].argmax()).astype(float); al = cv2.GaussianBlur(al, (0, 0), .8)
if own is not None: al = own
y, x = np.where(al > .5); x0, x1, y0, y1 = x.min(), x.max(), y.min(), y.max(); c = ((x0 + x1) / 2, (y0 + y1) / 2); s = max(x1 - x0, y1 - y0) / .85; o = np.full((512, 512, 3), 127.5); M = np.float32([[512 / s, 0, 256 - c[0] * 512 / s], [0, 512 / s, 256 - c[1] * 512 / s]]); A2 = cv2.warpAffine(al, M, (512, 512))[..., None]; I2 = cv2.warpAffine(a, M, (512, 512)); o = I2 * A2 + 127.5 * (1 - A2); pic = Image.fromarray(o.clip(0, 255).astype(np.uint8)); pic.save(sys.argv[2] + '.cut.png')
t = time.time()
with torch.no_grad(): sc = m([pic], device='cpu'); print('seen', time.time() - t, flush=True); me = m.extract_mesh(sc, True, resolution=256)[0]
print('mesh', len(me.vertices), len(me.faces), time.time() - t); np.savez_compressed(sys.argv[2] + '.npz', v=me.vertices.astype('f4'), f=me.faces.astype('i4'), c=np.asarray(me.visual.vertex_colors)[:, :3])
