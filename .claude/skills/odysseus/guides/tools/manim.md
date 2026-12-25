# Manim: maths and science that draws and transforms

**Use it for** equations that rewrite themselves, graphs that plot, geometry that moves, vectors, number lines and proofs: the look made famous by maths channels. **Not for** characters, painted looks or 3D sets.

**Licence and install.** Manim Community is free and open source (MIT). Python: `pip install manim` (or `uv tool install manim`). Equations need a LaTeX install (MiKTeX on Windows, MacTeX on a Mac, TeX Live on Linux); without one, use `Text` instead of `MathTex`.

**How Claude drives it.** Scenes are Python classes; `manim -qh scene.py ShotName` renders one at high quality (`-qk` for 4K, `-ql` for a quick test). Settings for a vertical video: `--resolution 1080,1920`.

## Method

1. **Script and voice first**, with word times.
2. **One Scene class per beat.** `self.play(Write(eq))`, `self.play(TransformMatchingTex(eq1, eq2))`, `self.wait(t)` timed to the words.
3. **Colour:** a dark ground, white text, one accent for the term being explained; the same colour for the same quantity everywhere.
4. **Check maths**: every equation is right, simplified the way the script says it.
5. **Render** each scene at `-qh` (1080p60) or `-qk`; the files land in `media/videos/`. Join with ffmpeg.
6. **Finish:** `finish.mjs`, `qc.mjs`, the mix.

## Pitfalls

LaTeX missing (falls over on `MathTex`); a whole equation redrawn instead of transformed (use `TransformMatchingTex`); default 60 fps mixed with a 30 fps edit (choose one).

## Styles it makes best

`3blue1brown`, `numberphile`, `stand-up-maths`, `pbs-space-time`, `wikipedia-diagram`.
