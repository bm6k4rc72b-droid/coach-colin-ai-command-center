"""Draw landmark overlays as local HTML without changing input images."""
import argparse
import json
import math
from pathlib import Path
from PIL import Image
from sheet import POSES, require_approval


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('job', type=Path)
    parser.add_argument('--points', type=Path)
    args = parser.parse_args()
    job = args.job
    require_approval(job)
    data = json.loads((args.points or job/'points.json').read_text(encoding='utf-8-sig'))
    panels = []
    for name in (*POSES, 'scan'):
        if name == 'scan' and 'scan' not in data:
            continue
        src = 'scan.png' if name == 'scan' else f'references/{name}.png'
        with Image.open(job/src) as im:
            w, h = im.size
        r = min(w, h)/180
        dots = []
        items = data[name]
        for key, count, color in [('eyes', 2, '#00f7de'), ('nose', 1, '#00f7de'), ('mouth', 5, '#ffeb3b'),
                                  ('chin', 1, '#00f7de'), ('gap', 2, '#ff68fc')]:
            if key == 'gap' and name != 'open':
                continue
            coords = items[key] if count != 1 else [items[key]]
            if len(coords) != count:
                raise ValueError(f'Expected {count} marks at {name}.{key}')
            for i, (x, y) in enumerate(coords):
                if not (0 <= x < w and 0 <= y < h and math.isfinite(x+y)):
                    raise ValueError(f'{name}.{key} point {i} is outside {w}×{h}')
                dots.append(f'<circle cx="{x}" cy="{y}" r="{r}" stroke="{color}"><title>{key} {i+1} ({x}, {y})</title></circle>')
        panels.append(f'<section><h2>{name} · {w} × {h}</h2><svg viewBox="0 0 {w} {h}">'
                      f'<image href="{src}" width="{w}" height="{h}"/>'
                      f'<g fill="none" stroke-width="{r/2}">{"".join(dots)}</g></svg></section>')
    dest = job/'landmarks.html'
    dest.write_text("""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Check facial landmarks</title><style>body{background:#171b20;color:#fff;font:16px system-ui;margin:3vw}
main{display:grid;gap:2vw;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr))}
svg{display:block;width:100%}svg:hover g{opacity:.3}h2{font-size:16px}</style>
<p>Cyan marks the pupils, nose tip and chin. Yellow traces the lips. Magenta marks the inner lip edges. Hover to fade the marks.</p>
<main>""" + ''.join(panels) + '</main></html>', encoding='utf-8')
    print(dest.absolute())


if __name__ == '__main__':
    main()
