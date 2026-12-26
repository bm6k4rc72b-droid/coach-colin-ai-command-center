# Sounds of House Edge, the casino: money in the air, a vault that opens, and a floor of machines talking to themselves.
#   python3 -I casino.py <folder of recordings> <outdir> [names]
# All of it is made here from rung metal, rung glass and noise.
import os
_me = __file__; __file__ = os.path.join(os.path.dirname(os.path.abspath(_me)), 'chase.py'); _s = open(__file__).read(); exec(compile(_s[:_s.index("\ndef J(n):")], 'chase', 'exec')); __file__ = _me
def coin(r, f, d=.3):   # a small disc rings on modes that are not harmonics of each other
    t = T(d); return sum(np.sin(2 * pi_ * f * m * t + r.uniform(0, 6)) * a * np.exp(-t * k) for m, a, k in ((1, 1, 13), (1.59, .7, 18), (2.41, .5, 26), (3.33, .3, 38))) + .5 * r.normal(size=len(t)) * np.exp(-t * 900)
def J(n):
    k = n.rstrip('0123456789'); s = 900 + sum(map(ord, n)); r = R(s)
    if k == 'coins':
        d = 2.2; x = np.zeros((2, int(d * SR)))
        for _ in range(150): a = r.gamma(2.2, .19); q = coin(r, r.uniform(2600, 6800)) * r.uniform(.1, 1) * np.exp(-a * .9); p = r.uniform(.1, .9); [put(x[c], q, min(a, 1.85), g) for c, g in ((0, 1 - p), (1, p))]
        for c in (0, 1): put(x[c], glasses(R(s + c), 1.2, 34), .02, .5); put(x[c], noise(R(s + 5 + c), .5, 900, 6000) * np.exp(-T(.5) * 9), 0, .16)
        return save(n, np.tanh(np.stack([nm(x[0]), nm(x[1])]) * 1.7), 128)
    if n == 'vaultO':   # sixteen bolts, a wheel, and twenty tonnes that would rather not
        d = 6.6; b = np.zeros(int(d * SR))
        for i in range(9): put(b, thump(150 - i * 4, 44, .5, 9), .15 + i * .24, .9); put(b, sum(np.sin(2 * pi_ * f * T(.5)) * np.exp(-T(.5) * 15) for f in (410 + i * 9, 690, 1130)) * .22, .15 + i * .24, 1)
        t = T(3.8); g = nm(np.sin(2 * pi_ * np.cumsum(46 + 9 * np.sin(t * 2.1) + 5 * np.sin(t * 7)) / SR) + .6 * np.sin(2 * pi_ * np.cumsum(121 + 14 * np.sin(t * 1.7)) / SR)); put(b, np.tanh(g * 2.4) * np.sin(pi_ * np.minimum(1, t / 3.8)) ** .6, 2.5, .55); put(b, noise(r, 1.3, 500, 7000) * np.exp(-T(1.3) * 2.6), 2.4, .5); put(b, thump(80, 24, 1.1, 3.4), 2.4, 1.3); put(b, thump(110, 30, .9, 5), 5.6, 1.2)
        return save(n, np.tanh(room(b, r, .3, 2.6) * 1.5), 128)
    if n == 'cfloor':   # ninety machines, nobody playing: soft bells in one key, each on its own clock
        d = 12.; x = np.stack([.22 * noise(R(s + c), d, 60, 420)[:int(d * SR)] for c in (0, 1)]); S = [74, 77, 79, 81, 84, 86, 89, 91]
        for _ in range(95):
            a = r.uniform(0, d - 1.2); p = r.uniform(.1, .9); far = r.uniform(.05, .34); i0 = r.integers(0, 5)
            for j in range(r.integers(1, 5)): f = 440 * 2 ** ((S[i0 + j % 4] - 69) / 12); t = T(.5); q = (np.sin(2 * pi_ * f * t) + .3 * np.sin(2 * pi_ * f * 2.76 * t) * np.exp(-t * 14)) * np.exp(-t * 9) * np.minimum(1, t * 300) * far; [put(x[c], q, a + j * .13, g) for c, g in ((0, 1 - p), (1, p))]
        return save(n, loop(x, .6), loop=True, pk=.7)
ALL = 'coins1 coins2 coins3 vaultO cfloor'.split()
if __name__ == '__main__':
    os.makedirs(OUT_, exist_ok=True)
    for q in map(J, ONLY or ALL): print(q)
