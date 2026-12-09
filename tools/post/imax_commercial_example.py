#!/usr/bin/env python3
"""Darian Mensah 2026 season: IMAX-style (1.90:1) commercial. usage: make.py outdir"""
import subprocess, sys, os
S = "/tmp/claude-0/-home-user-coach-colin-ai-command-center/20f8bd73-4d53-5766-babf-e762ec95b8ef/scratchpad"
OUT = sys.argv[1]
A = f"{S}/dm/7d57c7a5-a5b0-4a38-9993-802ae7d2a6c6.mp4"; B = f"{S}/dm/5f3ad619-ac24-4564-9f78-c371fdf87067.mp4"
LUT = f"{S}/post/luts/luts/slay-04-film.cube"
FONT = f"{S}/dm/fonts/Anton.ttf"; MONO = f"{S}/dm/fonts/mono.ttf"
SFX = f"{S}/post/atomcut-library/packs"
W, H, PH = 1920, 1080, 1010            # 1.90:1 picture inside 16:9
# start, end, src, src_t, speed, big, small
SEG = [
    (0.00, 2.21, B, 3.0, 0.8, "DARIAN MENSAH", "THE 2026 SEASON"),
    (2.21, 6.06, A, 0.0, 1.0, "NEW SCHOOL.", "SAME ARM.  ·  MIAMI"),
    (6.06, 8.64, B, 12.30, 0.24, "11–2", "9–0 IN THE ACC"),
    (8.64, 12.49, A, 2.6, 1.0, "3,970+", "PASSING YARDS"),
    (12.49, 17.00, A, 5.5, 1.0, "36 TD", "4 INTERCEPTIONS"),
    (17.00, 18.92, B, 0.0, 0.88, "382 YARDS", "VS DUKE. HIS OLD TEAM."),
    (18.92, 22.78, A, 10.6, 1.0, "ACC", "PLAYER OF THE YEAR"),
    (22.78, 28.00, A, 12.6, 0.45, "", ""),
]
TOTAL = 30.0
os.makedirs(OUT, exist_ok=True)

def sh(c): subprocess.run(c, check=True)

parts = []
for k, (t0, t1, src, st, sp, big, small) in enumerate(SEG):
    d = t1 - t0; srcd = d * sp
    vf = [f"trim=start={st}:duration={srcd + 0.05}", "setpts=PTS-STARTPTS"]
    if sp < 0.99:
        vf += [f"setpts=PTS/{sp}", "minterpolate=fps=30:mi_mode=blend"] if sp < 0.5 else [f"setpts=PTS/{sp}", "fps=30"]
    vf += ["crop=2026:1066", f"scale={W}:{PH}:flags=lanczos", "split[o][l]", f"[l]lut3d='{LUT}'[g]", "[o][g]blend=all_mode=normal:all_opacity=0.55",
           "colorbalance=rs=0.04:bs=-0.03:rh=0.03:bh=-0.04:gm=0.0",
           "eq=contrast=1.12:saturation=0.95:gamma=0.96",
           f"trim=duration={d}", "setpts=PTS-STARTPTS"]
    a = lambda x: f"if(lt(t,{x}),0,if(lt(t,{x}+0.35),(t-{x})/0.35,if(lt(t,{d}-0.25),1,max(0,({d}-t)/0.25))))"
    if big:
        vf.append(f"drawtext=fontfile='{FONT}':text='{big}':fontsize={150 if len(big) < 9 else 120}:fontcolor=white:alpha='{a(0.25)}':x=(w-tw)/2:y=h*0.36:shadowcolor=black@0.6:shadowx=0:shadowy=4")
        vf.append(f"drawtext=fontfile='{FONT}':text='{small}':fontsize=46:fontcolor=0xF47321:box=1:boxcolor=black@0.45:boxborderw=12:alpha='{a(0.55)}':x=(w-tw)/2:y=h*0.36+{170 if len(big) < 9 else 140}")
    if k == len(SEG) - 1:
        vf.append(f"fade=t=out:st={d - 1.2}:d=1.2")
    o = f"{OUT}/s{k}.mp4"
    g = ",".join(vf).replace(",split[o][l],", ",split[o][l];").replace("[g],[o][g]blend", "[g];[o][g]blend")
    sh(["ffmpeg", "-v", "error", "-y", "-i", src, "-an", "-filter_complex", "[0:v]" + g, "-r", "30", "-c:v", "libx264", "-crf", "14", "-preset", "fast", o])
    parts.append(o)

# end card 28-30
end = (f"color=black:s={W}x{PH}:d=2:r=30,"
       f"drawtext=fontfile='{FONT}':text='THE STORY ISN’T FINISHED.':fontsize=96:fontcolor=white:alpha='min(1,t/0.5)':x=(w-tw)/2:y=h*0.42,"
       f"drawtext=fontfile='{FONT}':text='DARIAN MENSAH  ·  MIAMI  ·  2026':fontsize=40:fontcolor=0xF47321:alpha='min(1,max(0,(t-0.4)/0.5))':x=(w-tw)/2:y=h*0.42+130")
sh(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", end, "-c:v", "libx264", "-crf", "14", f"{OUT}/end.mp4"]); parts.append(f"{OUT}/end.mp4")
open(f"{OUT}/list.txt", "w").write("".join(f"file '{p}'\n" for p in parts))
sh(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{OUT}/list.txt", "-c", "copy", f"{OUT}/pic.mp4"])

# sound: score + CC0 hits on cuts, whooshes before, riser into the finale
hits = [s[0] for s in SEG[1:]] + [28.0]
fx = [(f"{SFX}/impacts-risers/audio/impact-deep.wav", t, 0.55) for t in hits]
fx += [(f"{SFX}/motion-essentials/audio/whoosh-pass-fast.wav", t - 0.35, 0.35) for t in hits[:-1]]
fx += [(f"{SFX}/impacts-risers/audio/riser-long.wav", 19.5, 0.4), (f"{SFX}/impacts-risers/audio/sub-drop.wav", 22.78, 0.7)]
cmd = ["ffmpeg", "-v", "error", "-y", "-i", f"{S}/dm/score.mp3"]
for f, _, _ in fx: cmd += ["-i", f]
fl = ["[0:a]volume=0.85,afade=t=out:st=27.5:d=2.5[m]"]
for i, (_, t, g) in enumerate(fx, 1):
    fl.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={g},adelay={int(max(0,t)*1000)}|{int(max(0,t)*1000)}[f{i}]")
fl.append("[m]" + "".join(f"[f{i}]" for i in range(1, len(fx) + 1)) + f"amix=inputs={len(fx)+1}:normalize=0:duration=first,atrim=0:{TOTAL},loudnorm=I=-14:TP=-1.5[a]")
cmd += ["-filter_complex", ";".join(fl), "-map", "[a]", f"{OUT}/mix.wav"]; sh(cmd)

# finish: grain, gentle halation, letterbox to 16:9 and 4K
fin = (f"split[x][y];[y]gblur=sigma=18,curves=all='0/0 0.82/0 1/0.7'[g];[x][g]blend=all_mode=screen:all_opacity=0.12,"
       f"noise=alls=7:allf=t,vignette=PI/5,pad={W}:{H}:0:{(H-PH)//2}:black,scale=3840:2160:flags=lanczos")
sh(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/pic.mp4", "-i", f"{OUT}/mix.wav", "-filter_complex", f"[0:v]{fin}[v]",
    "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-t", str(TOTAL), f"{OUT}/mensah_2026_imax_4k.mp4"])
print("done")
