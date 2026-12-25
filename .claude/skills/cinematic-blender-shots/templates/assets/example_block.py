"""Starter asset: a small street corner that shows every habit the real modules use. Replace it, but copy its habits:
real sizes in metres, separate parts (each gets its own 'rnd' so materials vary), bevels that catch light, instanced repeats, kit props on roofs."""
from lib.core import *
from assets import kit_roof as K
def window(seed):
    b = MB(('win', seed)); b.box((-.7, -.12, 0), (.7, .02, 1.9), 'metal_dark'); b.quad((-.6, -.13, .1), (.6, -.13, .1), (.6, -.13, 1.8), (-.6, -.13, 1.8), 'glass_window'); b.box((-.62, -.16, .92), (.62, -.12, .98), 'metal_dark'); b.box((-.85, -.26, -.14), (.85, .02, 0), 'limestone', .02); b.box((-.82, -.16, 1.9), (.82, .02, 2.15), 'limestone', .02)
    if seed % 5 == 0: b.box((-.35, -.5, .1), (.35, -.12, .55), 'metal_white', .02)
    return b.mesh(f'win{seed}')
def block(c, x0, y0, x1, y1, z, brick, seed):
    r = rng(seed); b = MB(('blk', seed)); b.box((x0, y0, 0), (x1, y1, z), brick); W = [window(i) for i in range(6)]
    for k in range(int((z-5)/3.6)+1): b.box((x0-.12, y0-.12, 4+k*3.6), (x1+.12, y1+.12, 4.22+k*3.6), 'limestone', .02) if k % 3 == 0 else None
    for a, p, q, rot in ((x1-x0, (x0, y0), (1, 0), 0), (y1-y0, (x0, y1), (0, -1), 270), (y1-y0, (x1, y0), (0, 1), 90)):
        n = int(a/3.1); M = [T(p[0]+q[0]*(i+.5)*a/n, p[1]+q[1]*(i+.5)*a/n, 5+k*3.6) @ R(rot) for i in range(n) for k in range(int((z-6)/3.6))]; instances(f'w{seed}_{rot}', W, M, c)
    for lo, hi in (((x0-.2, y0-.2), (x1+.2, y0+.25)), ((x0-.2, y1-.25), (x1+.2, y1+.2)), ((x0-.2, y0), (x0+.25, y1)), ((x1-.25, y0), (x1+.2, y1))): b.box((*lo, z), (*hi, z+1.1), brick); b.box((lo[0]-.06, lo[1]-.06, z+1.1), (hi[0]+.06, hi[1]+.06, z+1.22), 'limestone', .02)
    b.quad((x0, y0, z+.02), (x1, y0, z+.02), (x1, y1, z+.02), (x0, y1, z+.02), 'roof_silver'); b.obj(f'block{seed}', c); cx, cy = (x0+x1)/2, (y0+y1)/2; w, d = x1-x0, y1-y0
    K.put('tank_wood' if seed % 2 else 'tank_steel', c, T(x0+w*.28, y0+d*.65, z), seed); K.put('cooling_tower', c, T(x0+w*.7, y0+d*.35, z) @ R(90*(seed % 2)), seed); K.put('rtu', c, T(cx, y0+d*.82, z), seed); K.put('vent_mushroom', c, T(x0+w*.5, y0+d*.2, z), seed); K.put('skylight_pyramid', c, T(x0+w*.82, y0+d*.75, z), seed)
    K.debris(c, [(x0+1, y0+1), (x1-1, y0+1), (x1-1, y1-1), (x0+1, y1-1)], z+.03, .10, seed)
def build():
    c = collection('example_block'); b = MB('ground'); b.box((-120, 60, -.4), (120, 420, 0), 'asphalt')
    for x0, x1 in ((-48, -11), (11, 80)): b.box((x0, 60, 0), (x1, 420, .15), 'concrete_sidewalk')
    for y in np.arange(64, 418, 6.): b.box((-.07, y, .005), (.07, y+3, .012), 'paint_white_worn')
    for x in np.arange(-9, 9.1, 1.2): b.box((x-.3, 178, .005), (x+.3, 182, .012), 'paint_white_worn')
    b.obj('ground', c)
    block(c, 20, 70, 46, 98, 95, 'brick_tan', 1); block(c, 18, 112, 52, 150, 70, 'brick_brown', 2); block(c, -80, 70, -46, 170, 112, 'concrete_clean', 3); block(c, -50, 196, -16, 250, 22, 'brick_red', 4); block(c, 15, 196, 46, 232, 52, 'brick_tan', 5); block(c, -60, 268, -14, 330, 38, 'brick_grey', 6); block(c, 15, 246, 60, 330, 60, 'brick_brown', 7)
