# A picture of every model in a kit side by side, drawn by Bob: python3 sheet.py kit.pipe out.png [columns] [gap] [only,these]
import sys, re, subprocess, tempfile, os
P, O = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 6; S = float(sys.argv[4]) if len(sys.argv) > 4 else 3.2; T = open(P).read(); K = list(dict.fromkeys(re.findall(r'^(\w+?)__\w+ *=', T, re.M))); only = sys.argv[5].split(',') if len(sys.argv) > 5 else K; H = -(-len(only) // W); L = [T, 'ground(color=(.32,.33,.35))']
for a, k in re.findall(r'^((\w+?)__\w+) *=', T, re.M):
    if k in only: i = only.index(k); L.append(f'{a} = {a} | move({(i % W - (W - 1) / 2) * S}, {(i // W - (H - 1) / 2) * -S}, 0)')
    else: L.append(f'del("{a}")')
L.append(f'light("area", at=(-{W * S * .5},-{H * S},{S * 3}), look=(0,0,0), power={90 * W * H * S / 3 * S / 3}, size={S * 1.5})\nworld(top=(.5,.55,.62), horizon=(.6,.6,.6), bottom=(.3,.3,.3), strength=.6)\ncamera((0,-{max(H * S * 1.9, W * S * .8)},{max(H * S * 1.5, W * S * .55)}), (0,0,{S * .15}), fov=34)\nrender(size=(1600,{1000 if H > 2 else 700}), spp=24)')
f = tempfile.mktemp('.pipe'); open(f, 'w').write('\n'.join(L)); r = subprocess.run([os.path.expanduser('~/.local/bin/bob'), 'eval', '-q', '--render', O, f], capture_output=True, text=True); print((r.stdout + r.stderr)[-600:])
