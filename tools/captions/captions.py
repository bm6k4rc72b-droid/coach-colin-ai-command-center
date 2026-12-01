#!/usr/bin/env python3
"""Viral word-by-word captions: transcribe a video (faster-whisper, word timestamps), then burn
animated captions with ffmpeg + libass. Styles: pop (one word at a time, big, pop-in),
highlight (3-5 word phrase, active word coloured), karaoke (line fills as spoken).

  captions.py in.mp4 out.mp4 [--style pop|highlight|karaoke] [--model small.en] [--color "#FF2D55"]
                             [--font "Anton"] [--size 0.075] [--y 0.72] [--upper] [--words words.json]
  captions.py in.mp4 --words-only words.json      # just transcribe, write word timings
Emphasis: words in --emphasis "nothing,free" are drawn in the accent colour and slightly bigger.
"""
import argparse, json, os, re, subprocess, sys, tempfile

def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                          "-of", "json", path], capture_output=True, text=True, check=True).stdout
    s = json.loads(out)["streams"][0]; return s["width"], s["height"]

def transcribe(path, model):
    from faster_whisper import WhisperModel
    m = WhisperModel(model, device="auto", compute_type="auto")
    segs, _ = m.transcribe(path, word_timestamps=True, vad_filter=True)
    return [{"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segs for w in s.words if w.word.strip()]

def ts(t):
    t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"

def ass_color(hexcol, alpha=0):
    h = hexcol.lstrip("#"); r, g, b = h[0:2], h[2:4], h[4:6]
    return f"&H{alpha:02X}{b}{g}{r}".upper()

def chunks(words, max_words=4, max_gap=0.6, max_chars=22):
    out, cur = [], []
    for w in words:
        if cur and (len(cur) >= max_words or w["start"] - cur[-1]["end"] > max_gap or
                    sum(len(x["word"]) + 1 for x in cur) + len(w["word"]) > max_chars or re.search(r"[.!?]$", cur[-1]["word"])):
            out.append(cur); cur = []
        cur.append(w)
    if cur: out.append(cur)
    return out

def build_ass(words, W, H, a):
    size = int(H * a.size if H > W else W * a.size * 0.8)
    y = int(H * a.y); x = W // 2
    white, accent = ass_color("#FFFFFF"), ass_color(a.color)
    emph = {e.strip().lower() for e in (a.emphasis or "").split(",") if e.strip()}
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{a.font},{size},{white},{accent},&H00000000,&H96000000,-1,0,0,0,100,100,1,0,1,{max(3, size // 12)},{max(1, size // 30)},5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    word = lambda w: (w["word"].upper() if a.upper else w["word"])
    is_emph = lambda w: re.sub(r"\W", "", w["word"].lower()) in emph
    pos = f"\\an5\\pos({x},{y})"
    if a.style == "pop":
        for i, w in enumerate(words):
            end = max(w["end"], min(w["start"] + 0.35, words[i + 1]["start"] if i + 1 < len(words) else w["end"] + 0.4))
            col = f"\\c{accent}" if is_emph(w) else ""
            big = 118 if is_emph(w) else 100
            ev.append(f"Dialogue: 0,{ts(w['start'])},{ts(end)},Cap,,0,0,0,,{{{pos}{col}\\fscx70\\fscy70\\t(0,90,\\fscx{big+12}\\fscy{big+12})\\t(90,160,\\fscx{big}\\fscy{big})}}{word(w)}")
    else:
        for c in chunks(words):
            s, e = c[0]["start"], c[-1]["end"] + 0.15
            if a.style == "karaoke":
                txt = "".join(f"{{\\k{int((w['end'] - w['start']) * 100)}}}{word(w)} " for w in c).strip()
                ev.append(f"Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{{{pos}\\fad(80,60)}}{txt}")
            else:
                for j, w in enumerate(c):
                    we = c[j + 1]["start"] if j + 1 < len(c) else e
                    parts = []
                    for k, o in enumerate(c):
                        if k == j: parts.append(f"{{\\c{accent}\\fscx112\\fscy112}}{word(o)}{{\\c{white}\\fscx100\\fscy100}}")
                        elif is_emph(o): parts.append(f"{{\\c{accent}}}{word(o)}{{\\c{white}}}")
                        else: parts.append(word(o))
                    ev.append(f"Dialogue: 0,{ts(w['start'])},{ts(we)},Cap,,0,0,0,,{{{pos}}}" + " ".join(parts))
    return head + "\n".join(ev) + "\n"

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("input"); p.add_argument("output", nargs="?")
    p.add_argument("--style", default="pop", choices=["pop", "highlight", "karaoke"])
    p.add_argument("--model", default="small.en"); p.add_argument("--words"); p.add_argument("--words-only")
    p.add_argument("--color", default="#FF2D55"); p.add_argument("--font", default="Anton")
    p.add_argument("--fontsdir", default=os.environ.get("CAPTION_FONTS", ""))
    p.add_argument("--size", type=float, default=0.075); p.add_argument("--y", type=float, default=0.72)
    p.add_argument("--upper", action="store_true"); p.add_argument("--emphasis", default="")
    a = p.parse_args()
    words = json.load(open(a.words)) if a.words else transcribe(a.input, a.model)
    if a.words_only:
        json.dump(words, open(a.words_only, "w"), indent=1); print(f"{len(words)} words -> {a.words_only}"); return
    if not a.output: sys.exit("output path required")
    W, H = probe(a.input)
    with tempfile.TemporaryDirectory() as d:
        ass = os.path.join(d, "caps.ass"); open(ass, "w").write(build_ass(words, W, H, a))
        vf = f"ass={ass}" + (f":fontsdir={a.fontsdir}" if a.fontsdir else "")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.input, "-vf", vf, "-c:v", "libx264", "-crf", "19", "-preset", "medium",
                        "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", a.output], check=True)
    print("wrote", a.output)

if __name__ == "__main__":
    main()
