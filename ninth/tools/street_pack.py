# Packs twelve Poly Haven scans (CC0) into two sheets of 4 x 3. Colour is stored as "how much lighter or darker than average", so the game can paint a wall any colour and keep the brick's own life; the normal sheet keeps roughness in blue.
#   python street_pack.py scans/ assets/
import sys, numpy as np; from PIL import Image
S = 'brick_wall_006 brick_wall_10 brick_wall_11 brick_wall_13 sandstone_blocks_08 granite_tile clean_asphalt tarred_gravel asphalt_04 asphalt_06 cobblestone_05 bitumen'.split(); D, O = sys.argv[1:3]
c, n = np.zeros((3072, 4096, 3), np.uint8), np.zeros((3072, 4096, 3), np.uint8)
for i, k in enumerate(S):
    g = lambda s: np.asarray(Image.open(f'{D}/{k}_{s}.jpg').convert('RGB').resize((1024, 1024), 3), np.float32) / 255
    a = g('d') ** 2.2; m = a.mean((0, 1)); l = a.mean(2, keepdims=True); r = .55 * a / m + .45 * l / l.mean(); r = np.clip(r * .25, 0, 1) ** (1 / 2.2); y, x = i // 4 * 1024, i % 4 * 1024; c[y:y + 1024, x:x + 1024] = np.round(r * 255)
    q = g('n'); q[..., 2] = g('r')[..., 0]; n[y:y + 1024, x:x + 1024] = np.round(q * 255); print(i, k, 'mean', m.round(3), 'rough', q[..., 2].mean().round(2))
Image.fromarray(c).save(O + '/street_c.webp', quality=80, method=6); Image.fromarray(n).save(O + '/street_n.webp', quality=78, method=6)
