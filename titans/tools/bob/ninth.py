# Turns a kit.py pack into the file Ninth & Nowhere reads: same layout, gzipped, with that game's own paint flags (0 plain, 9 lit at night).  python ninth.py in.bin out.bin
import sys, json, gzip, struct
b = bytearray(gzip.decompress(open(sys.argv[1], 'rb').read())); h = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + h]); al = lambda n: n + (-n & 3)
for e in H.values():
    n = e['n']; o = 4 + h + e['o'] + al(n * 6) + al(n * 3) * 2
    for i in range(n): b[o + i * 4 + 3] = 72 if b[o + i * 4 + 2] > 10 else 0
open(sys.argv[2], 'wb').write(gzip.compress(bytes(b), 9)); print(len(H), 'models')
