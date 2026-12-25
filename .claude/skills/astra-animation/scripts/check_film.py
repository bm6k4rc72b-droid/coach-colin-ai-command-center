"""Read-only checks for a constant-frame-rate product film. Requires ffmpeg and ffprobe."""
import argparse
import hashlib
import json
import os
from fractions import Fraction
from pathlib import Path
import subprocess as sp
import sys

ff = os.getenv("FFMPEG", "ffmpeg")
adjacent = Path(ff).with_name("ffprobe.exe" if os.name == "nt" else "ffprobe")
probe = os.getenv("FFPROBE", str(adjacent) if adjacent.is_file() else "ffprobe")

def run(tool, *args):
    return sp.check_output([tool, "-v", "error", *args])

def require(ok, message):
    if not ok:
        raise ValueError(message)

def inspect(file, args):
    streams = json.loads(run(probe, "-show_streams", "-of", "json", file))["streams"]
    video = next((s for s in streams if s["codec_type"] == "video"), None)
    require(video, f"No video in {file}")
    rate = args.fps or Fraction(video["avg_frame_rate"])
    require(rate > 0, "Supply a positive constant frame rate")
    tick = Fraction(video["time_base"])
    size = f'{video["width"]}x{video["height"]}'
    if args.size:
        require(size == args.size, f"Expected {args.size}, got {size}")
    pts = sorted(int(p.split(b",")[0]) for p in run(
        probe, "-select_streams", "v:0", "-show_entries", "packet=pts",
        "-of", "csv=p=0", file).splitlines() if p.strip())
    require(pts, f"No timed frames in {file}")
    if args.frames is not None:
        require(len(pts) == args.frames, f"Expected {args.frames} frames, got {len(pts)}")
    for i, p in enumerate(pts):
        if i:
            require(p > pts[i-1], f"Duplicate timestamp at frame {i}")
        # Coarse container time bases may round individual timestamps.
        require(abs((p - pts[0]) * tick - i / rate) < min(tick, 1/(2*rate)),
                f"Frame {i} is off the {rate} fps grid")
    counts = {kind:sum(s["codec_type"] == kind for s in streams)
              for kind in ("audio", "subtitle")}
    if args.require_audio:
        require(counts["audio"], "Missing audio")
    if args.require_captions:
        require(counts["subtitle"], "Missing embedded captions")
    duration = len(pts) / rate
    info = dict(size=size, fps=str(rate), frames=len(pts), seconds=float(duration),
                first_pts_seconds=float(pts[0]*tick), **counts)
    for s in streams:
        if s["codec_type"] in ("video","audio") and "duration" in s:
            require(abs(float(s["duration"]) - float(duration)) <= max(.0011, float(1/rate)),
                    f'Stream {s["index"]} duration differs by over one frame')
    return info

def picture(file):
    return run(ff, "-i", file, "-map", "0:v:0", "-c", "copy",
               "-f", "hash", "-hash", "sha256", "-").decode().strip()

def packets(file, stream):
    data = run(probe, "-select_streams", stream, "-show_entries",
               "packet=pts_time,duration_time,data_hash", "-show_data_hash",
               "SHA256", "-of", "compact", file)
    return hashlib.sha256(data).hexdigest() if b"SHA256:" in data else None

def motion(file, ref, frames):
    """Compare luma thumbnails of a locked edit. Drift flags need visual review."""
    import numpy as np
    def decode(f):
        return sp.Popen([ff, "-v", "error", "-xerror", "-threads", "5",
                         "-i", f, "-map", "0:v:0", "-vf",
                         "scale=192:108:flags=area,format=gray", "-fps_mode",
                         "passthrough", "-f", "rawvideo", "-"], stdout=sp.PIPE)
    def read(proc):
        data = proc.stdout.read(192*108)
        if not data:
            return None
        require(len(data)==192*108, "Short decoded frame")
        return np.frombuffer(data, np.uint8).astype(np.int16)
    def delta(a, b):
        return float(np.abs(a-b).mean())
    holds, slips, errors = [], [], []
    with decode(file) as new, decode(ref) as old:
        try:
            previous = prev_ref = None
            current = read(old)
            for i in range(frames):
                frame, following = read(new), read(old)
                require(frame is not None and current is not None, f"Early EOF at {i}")
                error = delta(frame, current)
                errors.append(error)
                if i and delta(frame,previous) < .01 and delta(current,prev_ref) > .5:
                    holds.append(i)
                if i and following is not None and error > .75:
                    if min(delta(frame, prev_ref), delta(frame, following)) < .7*error:
                        slips.append(i)
                previous, prev_ref, current = frame, current, following
            require(current is None and read(new) is None, "Extra decoded frames")
            require(new.wait()==0 and old.wait()==0, "Decode failed")
        finally:
            for process in (new, old):
                if process.poll() is None:
                    process.terminate()
    return dict(mean_abs_luma=round(float(np.mean(errors)),3),
                peak_abs_luma=round(max(errors),3), worst_frame=errors.index(max(errors)),
                possible_holds=holds, possible_shifts=slips)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("film",type=Path)
    parser.add_argument("--fps",type=Fraction,help="Expected fps, e.g. 60 or 30000/1001")
    parser.add_argument("--frames",type=int)
    parser.add_argument("--size",help="Expected dimensions, e.g. 3840x2160")
    parser.add_argument("--require-audio",action="store_true")
    parser.add_argument("--require-captions",action="store_true")
    parser.add_argument("--same-picture-as",type=Path,help="Alternate mix with the identical encoded video")
    parser.add_argument("--preserve-sound-from",type=Path,help="Compare copied audio and caption packets and timing")
    parser.add_argument("--motion-reference",type=Path,help="Same timeline, possibly another size. Requires numpy.")
    args = parser.parse_args()
    result = inspect(args.film, args)
    if args.same_picture_as:
        other = inspect(args.same_picture_as, args)
        for k in ("size","fps","frames","first_pts_seconds"):
            require(result[k] == other[k], f"Different {k} in alternate")
        result["video_hash"] = picture(args.film)
        require(result["video_hash"] == picture(args.same_picture_as), "Video bitstreams differ")
    if args.preserve_sound_from:
        require(result["audio"], "No audio to compare")
        for tag,kind in (("a","audio"),("s","caption")):
            source = packets(args.preserve_sound_from, tag)
            require((source or tag=="s") and source==packets(args.film,tag),
                    f"Changed {kind} packets or timing")
        result["sound_and_caption_copy"] = True
    if args.motion_reference:
        result["motion"] = motion(args.film,args.motion_reference,result["frames"])
    print(json.dumps(result,indent=2))
    m = result.get("motion",{})
    if m.get("possible_holds") or m.get("possible_shifts"):
        return 2
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, ZeroDivisionError, ImportError, sp.CalledProcessError) as exc:
        sys.exit(f"Film check failed: {exc}")
