# Written descriptions to body movement: python3 make.py <kimodo folder> moves.txt 1,2,3
# moves.txt has one move a line: name|frames (30 a second)|what the person does. Every number after it is one more take of each move, kept in <kimodo folder>/takes/<name>-<take>.
import os, subprocess, sys, time
D, LIST, TAKES = os.path.abspath(sys.argv[1]), sys.argv[2], sys.argv[3].split(','); L = [l.rstrip('\n').split('|') for l in open(LIST) if '|' in l]; os.makedirs(D + '/text', exist_ok=True)
p = subprocess.Popen([D + '/kimodo.cpp/build/release/kmd-generate', '--server', D + '/dl/kimodo-soma-rp-v1.1-f32.gguf', D + '/dl/Llama-3-Kimodo-Q4_K_M.gguf'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
for take in TAKES:
    for name, frames, words in L:
        out = f'{D}/takes/{name}-{take}'; t = time.time()
        if os.path.exists(out + '/root_positions.f32'): continue
        open(f'{D}/text/{name}.txt', 'w').write(words); p.stdin.write('\t'.join(['5', '24', take, out, frames, f'{D}/text/{name}.txt']) + '\n'); p.stdin.flush(); print(name, take, p.stdout.readline().strip(), '%.0f s' % (time.time() - t), flush=True)
