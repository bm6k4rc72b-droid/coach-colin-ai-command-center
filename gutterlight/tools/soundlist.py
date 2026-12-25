# Writes assets/snd/list.json from what is in the folder: python3 soundlist.py
import json, os, subprocess
d = os.path.dirname(os.path.abspath(__file__)) + '/../'; s = d + 'assets/snd/'; L = json.load(open(d + 'src/lines.json')); dur = lambda f: round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout), 2)
G = dict(swish=.35, whoosh=.45, cloth=.35, step=.28, tick=.35, land=.5, hit=.85, heavy=1, clang=.55, parry=.8, hook=.6, strain=.35, cell=.55, arc=.7, boom=1, slam=1, bell=.6, tell=.28, charge=.35, shot=.6, spin=.4, shout=.4, fall=.5, last=1, beacon=1, thunder=.55, gate=.8, rain=1, city=1, drone=.5, draw=.45, dark=.6, glide=.55, mend=.5, snuff=.8, hurt=.8, stomp=.7)
F = sorted(f[:-4] for f in os.listdir(s) if f.endswith('.mp3')); sfx = {f: G.get(f.rstrip('0123456789'), .7) for f in F if f not in L and not f.startswith('m_')}
json.dump(dict(sfx=sfx, voice={i: dur(s + i + '.mp3') for i in L if os.path.exists(s + i + '.mp3')}, bar=128 * 60 / 112), open(s + 'list.json', 'w'), separators=(',', ':')); print(len(sfx), 'sounds', sum(os.path.getsize(s + f) for f in os.listdir(s)) // 1024, 'KB')
