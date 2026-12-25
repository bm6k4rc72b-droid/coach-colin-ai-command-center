"""Measure the camera, the grip and the journey of a shot before rendering it.

Reads sampled positions as JSON, from any engine. Standard library only.
export_motion.py writes the JSON from a .blend. In Three.js, collect it from
the same function that poses the frame.

{
  "fps": 60, "size": [1920, 1080],
  "frames": [{"f": 0, "eye": [x,y,z], "target": [x,y,z], "up": [0,1,0], "fov": 33.8,
              "hero": [x,y,z], "item": [x,y,z], "grips": [[x,y,z], [x,y,z]],
              "item_axes": [[1,0,0], [0,1,0], [0,0,1]]}, ...],
  "world": {"mug": [x,y,z], "far wall": [x,y,z]},
  "item_size": 0.6,
  "cuts": [], "contacts": [150],
  "spans": {"carry": [90, 150], "journey": [90, 150], "result": [185, 239], "brand": [200, 239]}
}

fov is the vertical angle in degrees. "up" defaults to +Y. Frames are consecutive.
item_axes are the item's unit axes in world space. Without them a grip is measured by
distance alone, which misses a sideways slide. "contacts" lists every launch, catch and landing: the hero may change speed there.
item, grips, world, cuts, contacts and every span are optional: a check without
its data is listed under "not_checked", never counted as passed.
Exit 0 is clean, 1 is bad input, 2 means at least one flag to look at.
"""
import argparse
import json
import math
from pathlib import Path
import statistics as st
import sys

sub = lambda a, b: [x - y for x, y in zip(a, b)]
dot = lambda a, b: sum(x * y for x, y in zip(a, b))
size = lambda a: math.sqrt(dot(a, a))
cross = lambda a, b: [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]


def unit(a):
    n = size(a)
    if n < 1e-12:
        raise ValueError("The camera sits on its target, or looks along its up axis")
    return [x / n for x in a]


def basis(s):
    ahead = unit(sub(s["target"], s["eye"]))
    right = unit(cross(ahead, s.get("up", [0, 1, 0])))
    return ahead, right, cross(right, ahead)


def project(s, p, aspect):
    """Screen position in frame widths from the centre, or None behind the lens."""
    ahead, right, up = basis(s)
    d = sub(p, s["eye"])
    z = dot(d, ahead)
    if z <= 1e-6:
        return None
    k = 1 / (2 * z * math.tan(math.radians(s["fov"]) / 2) * aspect)
    return [dot(d, right) * k, dot(d, up) * k]


def kinks(points, first, breaks, floor):
    """Frames where velocity jumps in one step. Smooth easing changes it gradually."""
    v = [None if a is None or b is None else sub(b, a) for a, b in zip(points, points[1:])]
    found = []
    for i in range(1, len(v)):
        f = first + i
        if v[i] is None or v[i-1] is None or any(abs(f - b) <= 1 for b in breaks):
            continue
        near = [size(x) for x in v[max(0, i-12):i+12] if x is not None]
        jump = size(sub(v[i], v[i-1]))
        if jump > floor and jump > .3 * max(near):
            if not found or f - found[-1] > 2:
                found.append(f)
    return found


def grammar(frames, fps, cuts):
    """Dominant camera move in each half second."""
    step = max(2, round(fps / 2))
    moves = []
    for i in range(0, len(frames) - step + 1, step):
        a, b = frames[i], frames[min(i + step, len(frames) - 1)]
        if any(a["f"] < c <= b["f"] for c in cuts):
            continue
        ahead, right, up = basis(a)
        d = sub(b["eye"], a["eye"])
        reach = max(size(sub(a["target"], a["eye"])), 1e-9)
        turn = math.degrees(math.acos(max(-1, min(1, dot(ahead, basis(b)[0])))))
        if size(d) / reach < .01:
            moves.append("pan" if turn > 1.5 else "hold")
            continue
        parts = {"push" if dot(d, ahead) > 0 else "pull": abs(dot(d, ahead)),
                 "track": abs(dot(d, right)), "crane": abs(dot(d, up))}
        moves.append(max(parts, key=parts.get))
    return moves


def check(data, shot=False, world_min=.35, grip_max=.05):
    fps, (w, h) = data["fps"], data["size"]
    frames = data["frames"]
    if len(frames) < 3 or fps <= 0:
        raise ValueError("Supply a positive fps and at least three frames")
    first = frames[0]["f"]
    if any(s["f"] != first + i for i, s in enumerate(frames)):
        raise ValueError("Sample every frame in order, with no gaps")
    aspect, cuts = w / h, data.get("cuts", [])
    spans, flags, skipped, out = data.get("spans", {}), [], [], {}

    def part(name):
        a, b = spans[name]
        if not first <= a < b <= frames[-1]["f"]:
            raise ValueError(f"Span {name} is outside the sampled frames")
        return frames[a - first:b - first + 1]

    hero = [project(s, s["hero"], aspect) for s in frames]
    reach = st.median(size(sub(s["target"], s["eye"])) for s in frames)
    out["camera_kinks"] = kinks([s["eye"] for s in frames], first, cuts, reach * .0008)
    out["aim_kinks"] = kinks([s["target"] for s in frames], first, cuts, reach * .0008)
    out["hero_kinks"] = kinks(hero, first, [*cuts, *data.get("contacts", [])], .0012)
    for key, what in (("camera_kinks", "camera path"), ("aim_kinks", "look target"),
                      ("hero_kinks", "hero on screen")):
        if out[key]:
            flags.append(f"Velocity of the {what} jumps at {out[key][:8]}: match the tangents "
                         "there, or list the frame under cuts or contacts if it is meant")

    lost = [s["f"] for s, p in zip(frames, hero)
            if p is None or abs(p[0]) > .5 or abs(p[1]) > .5 / aspect]
    out["hero_out_of_frame"] = [min(lost), max(lost), len(lost)] if lost else []
    if lost:
        moving = [f for f in lost for n in ("journey", "carry") if n in spans and spans[n][0] <= f <= spans[n][1]]
        if moving:
            flags.append(f"Hero centre leaves the picture mid-action, frames {min(moving)} to {max(moving)}")

    moves = grammar(frames, fps, cuts)
    out["camera_moves"] = moves
    kinds = {m for m in moves if m != "hold"}
    if not shot and len(kinds) < 2:
        flags.append(f"One camera grammar only ({', '.join(kinds) or 'none'})")
    run = longest = 0
    for m in moves:
        run = run + 1 if m == "hold" else 0
        longest = max(longest, run)
    if longest * .5 >= 3:
        flags.append(f"Camera is still for about {longest * .5:.1f} s")

    if "carry" in spans and all(s.get("item") and s.get("grips") for s in part("carry")):
        if not data.get("item_size", 0) > 0:
            raise ValueError("A carry needs item_size, the item's largest dimension")
        if not all(s.get("item_axes") for s in part("carry")):
            skipped.append("sideways grip slides (needs item_axes)")
        slips = []
        for g in range(len(part("carry")[0]["grips"])):
            holds = []
            for s in part("carry"):
                d = sub(s["grips"][g], s["item"])
                axes = s.get("item_axes")
                holds.append([dot(d, unit(a)) for a in axes] if axes else [size(d)])
            rest = [st.median(c) for c in zip(*holds)]
            slide = [size(sub(p, rest)) for p in holds]
            worst = max(range(len(slide)), key=slide.__getitem__)
            slips.append((slide[worst] / data["item_size"], spans["carry"][0] + worst))
        out["grip_slip"] = [dict(of_item=round(a, 3), frame=f) for a, f in slips]
        for i, (a, f) in enumerate(slips):
            if a > grip_max:
                flags.append(f"Grip {i} slides {a:.0%} of the item's size by frame {f}: "
                             "parent the item to the hand for the whole carry")
    else:
        skipped.append("grip (needs a carry span, item and grips)")

    if "journey" in spans and data.get("world"):
        slides = {}
        for name, p in data["world"].items():
            path, last, seen = 0, None, False
            for s in part("journey"):
                a, b = project(s, p, aspect), project(s, s["hero"], aspect)
                inside = a and b and abs(a[0]) < .6 and abs(a[1]) < .6 / aspect
                now = sub(a, b) if inside else None
                if now and last:
                    path += size(sub(now, last))
                last, seen = now, seen or bool(inside)
            if seen:
                slides[name] = round(path * fps / (len(part("journey")) - 1), 3)
        if slides:
            out["world_widths_per_second"] = slides
            if max(slides.values()) < world_min:
                flags.append(f"The world passes the hero at only {max(slides.values()):.2f} frame widths "
                             "a second during the journey: it will read as hovering")
        else:
            flags.append("No world anchor is in the picture during the journey")
    else:
        skipped.append("world under the journey (needs a journey span and world anchors)")

    for name, least in (("result", .6), ("brand", 1.0)):
        if name in spans:
            seconds = len(part(name)) / fps
            out[name + "_seconds"] = round(seconds, 2)
            if seconds < least:
                flags.append(f"The {name} is up for {seconds:.2f} s, under {least} s")
        elif not shot:
            flags.append(f"No {name} span: the film never " +
                         ("shows the outcome" if name == "result" else "lands on the brand"))
    if shot:
        skipped.append("film-level rules: two grammars, a result and a brand hold (--shot)")
    return dict(flags=flags, not_checked=skipped, **out)


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("samples", type=Path)
    parser.add_argument("--shot", action="store_true",
                        help="One shot of a longer film: skip the film-level rules")
    parser.add_argument("--world-min", type=float, default=.35,
                        help="Frame widths a second the nearest world must pass (default %(default)s)")
    parser.add_argument("--grip-max", type=float, default=.05,
                        help="Largest slide of a grip as a share of the item (default %(default)s)")
    args = parser.parse_args()
    result = check(json.loads(args.samples.read_text(encoding="utf-8")), args.shot,
                   args.world_min, args.grip_max)
    print(json.dumps(result, indent=2))
    return 2 if result["flags"] else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, TypeError, IndexError) as exc:
        print(f"Motion check failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(1)
