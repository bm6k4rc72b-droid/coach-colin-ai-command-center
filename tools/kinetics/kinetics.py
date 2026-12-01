#!/usr/bin/env python3
"""Speed, jump and power numbers from a Sports2D (or Pose2Sim) .trc marker file: a camera-based stand-in
for a speed sensor, jump mat or bar-velocity tracker. Estimates only: accuracy depends on camera angle,
frame rate and calibration (film side-on, whole body in frame, phone on a tripod, 60+ fps if you can).

  kinetics.py run.trc --marker Hip                       # sprint / movement speed
  kinetics.py jump.trc --marker Hip --mass 85 --jump      # vertical jump height + peak power (Sayers)
  kinetics.py lift.trc --marker RWrist --load 100 --vbt   # bar speed per rep from the wrist + mean power
"""
import argparse, json, math, sys
G = 9.81

def read_trc(path):
    lines = open(path).read().splitlines()
    rate = float(lines[2].split("\t")[0])
    names = [n for n in lines[3].split("\t")[2:] if n.strip()]
    rows = []
    for ln in lines[5:]:
        c = ln.split("\t")
        if len(c) < 2 or not c[0].strip(): continue
        try: t = float(c[1])
        except ValueError: continue
        vals = [float(x) if x.strip() not in ("", "nan") else math.nan for x in c[2:2 + 3 * len(names)]]
        vals += [math.nan] * (3 * len(names) - len(vals))
        rows.append((t, vals))
    return rate, names, rows

def series(rows, names, marker):
    if marker not in names: sys.exit(f"marker {marker!r} not in file; have: {', '.join(names)}")
    i = names.index(marker) * 3
    pts = [(t, v[i], v[i + 1]) for t, v in rows]
    # Sports2D writes 0,0 before a person is found: treat as missing.
    return [(t, x, y) for t, x, y in pts if not (math.isnan(x) or (x == 0 and y == 0))]

def smooth(a, k=5):
    if len(a) < k: return a
    h = k // 2
    return [sum(a[max(0, i - h):i + h + 1]) / len(a[max(0, i - h):i + h + 1]) for i in range(len(a))]

def velocities(p):
    t = [q[0] for q in p]; x = smooth([q[1] for q in p]); y = smooth([q[2] for q in p])
    vx, vy = [], []
    for i in range(1, len(p) - 1):
        dt = t[i + 1] - t[i - 1]
        vx.append((x[i + 1] - x[i - 1]) / dt); vy.append((y[i + 1] - y[i - 1]) / dt)
    return t[1:-1], vx, vy

def analyse(path, marker, mass=None, load=None, jump=False, vbt=False, up=1):
    rate, names, rows = read_trc(path)
    p = series(rows, names, marker)
    if len(p) < 5: sys.exit("not enough tracked frames for that marker")
    t, vx, vy = velocities(p)
    vy = [up * v for v in vy]
    speed = [math.hypot(a, b) for a, b in zip(vx, vy)]
    if "_px_" in path.replace("\\", "/").split("/")[-1]:
        return {"marker": marker, "frames": len(p), "fps": rate, "units": "pixels",
                "peak_speed_px_s": round(max(speed)), "mean_speed_px_s": round(sum(speed) / len(speed)),
                "note": "pixel file: rerun Sports2D with --to_meters true and the athlete standing in frame "
                        "(set --first_person_height in metres) to get m/s, jump height and power"}
    out = {"marker": marker, "frames": len(p), "fps": rate, "units": "m",
           "peak_speed_m_s": round(max(speed), 2), "mean_speed_m_s": round(sum(speed) / len(speed), 2),
           "peak_speed_km_h": round(max(speed) * 3.6, 1), "peak_up_velocity_m_s": round(max(vy), 2)}
    if jump:
        # Rise of the marker above its standing height (median of the first 10 tracked frames),
        # cross-checked by take-off velocity (v^2 / 2g, which smoothing tends to underestimate).
        ys = [up * q[2] for q in p]; base = sorted(ys[:10])[len(ys[:10]) // 2]
        h = max(ys) - base; v0 = max(vy)
        out["jump_height_cm"] = round(h * 100, 1)
        out["jump_height_from_takeoff_velocity_cm"] = round(v0 * v0 / (2 * G) * 100, 1)
        if mass: out["peak_power_w_sayers"] = round(60.7 * h * 100 + 45.3 * mass - 2055)
    if vbt:
        reps, cur = [], []
        for v in vy:
            if v > 0.05: cur.append(v)
            elif cur:
                if len(cur) >= 3: reps.append(cur)
                cur = []
        if len(cur) >= 3: reps.append(cur)
        out["reps"] = [{"rep": i + 1, "mean_concentric_m_s": round(sum(r) / len(r), 2), "peak_m_s": round(max(r), 2),
                        **({"mean_power_w": round(load * G * sum(r) / len(r))} if load else {})} for i, r in enumerate(reps)]
        if len(reps) > 1:
            out["velocity_loss_pct"] = round(100 * (1 - out["reps"][-1]["mean_concentric_m_s"] / out["reps"][0]["mean_concentric_m_s"]), 1)
    return out

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("trc"); ap.add_argument("--marker", default="Hip")
    ap.add_argument("--mass", type=float, help="body mass, kg (jump power)"); ap.add_argument("--load", type=float, help="bar load, kg (VBT power)")
    ap.add_argument("--jump", action="store_true"); ap.add_argument("--vbt", action="store_true")
    ap.add_argument("--y-down", action="store_true", help="if the file's Y axis points down")
    a = ap.parse_args()
    print(json.dumps(analyse(a.trc, a.marker, a.mass, a.load, a.jump, a.vbt, -1 if a.y_down else 1), indent=2))
