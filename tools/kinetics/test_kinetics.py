# Synthetic checks: a hip that rises like a 40 cm jump, and a wrist doing 3 reps that slow down.
import math, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kinetics import analyse

def write(path, ys, marker, fps=120):
    with open(path, "w") as f:
        f.write("PathFileType\t4\t(X/Y/Z)\tx\nDataRate\tCameraRate\tNumFrames\tNumMarkers\tUnits\n")
        f.write(f"{fps}\t{fps}\t{len(ys)}\t1\tm\nFrame#\tTime\t{marker}\t\t\n\t\tX1\tY1\tZ1\n")
        for i, y in enumerate(ys): f.write(f"{i}\t{i / fps}\t0.5\t{y}\t0\n")

d = tempfile.mkdtemp(); fps = 120; g = 9.81; v0 = math.sqrt(2 * g * 0.40)
ys = [1.0] * 20 + [1.0 + v0 * (k / fps) - 0.5 * g * (k / fps) ** 2 for k in range(int(2 * v0 / g * fps))] + [1.0] * 20
write(f"{d}/j.trc", ys, "Hip")
r = analyse(f"{d}/j.trc", "Hip", mass=85, jump=True)
assert 38 <= r["jump_height_cm"] <= 42, r
assert r["peak_power_w_sayers"] > 3500, r

ys, y = [], 0.5
for speed in (0.8, 0.65, 0.5):
    for _ in range(int(0.5 / speed * fps)): y += speed / fps; ys.append(y)
    for _ in range(40): y -= 0.5 / 40; ys.append(y)
write(f"{d}/v.trc", ys, "RWrist")
r = analyse(f"{d}/v.trc", "RWrist", load=100, vbt=True)
assert len(r["reps"]) == 3, r
assert r["reps"][0]["mean_concentric_m_s"] > r["reps"][-1]["mean_concentric_m_s"], r
assert 30 <= r["velocity_loss_pct"] <= 45, r
print("kinetics tests passed:", r["reps"], r["velocity_loss_pct"])
