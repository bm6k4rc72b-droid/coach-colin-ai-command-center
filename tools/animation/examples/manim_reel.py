"""Manim example: a vertical (9:16) explainer beat for a reel (illustrative numbers; swap in real data). No LaTeX needed.
Render: tools/animation/.venv/bin/manim -qm -r 1080,1920 examples/manim_reel.py SpeedCurve
"""
from manim import *

config.frame_width = 9
config.frame_height = 16
config.background_color = "#0f1115"


class SpeedCurve(Scene):
    def construct(self):
        title = Text("Why sprint training works", font_size=38, weight=BOLD).to_edge(UP, buff=1.2)
        self.play(Write(title), run_time=1.2)
        ax = Axes(x_range=[0, 6, 1], y_range=[0, 12, 3], x_length=7, y_length=6,
                  axis_config={"color": GREY_B, "include_tip": False}).shift(DOWN * 0.5)
        labels = VGroup(Text("seconds", font_size=24).next_to(ax.x_axis, DOWN),
                        Text("m/s", font_size=24).next_to(ax.y_axis, UP))
        self.play(Create(ax), FadeIn(labels))
        before = ax.plot(lambda t: 9.0 * (1 - np.exp(-t / 1.3)), x_range=[0, 6], color=GREY_A)
        after = ax.plot(lambda t: 10.4 * (1 - np.exp(-t / 1.05)), x_range=[0, 6], color="#ffb347")
        self.play(Create(before), run_time=1.5)
        tag1 = Text("before: 9.0 m/s", font_size=26, color=GREY_A).next_to(ax.c2p(6, 9), DOWN + LEFT, buff=0.45)
        self.play(FadeIn(tag1))
        self.play(TransformFromCopy(before, after), run_time=1.5)
        tag2 = Text("after 8 weeks: 10.4 m/s", font_size=26, color="#ffb347").next_to(ax.c2p(6, 10.4), UP + LEFT, buff=0.2)
        self.play(FadeIn(tag2, shift=UP * 0.2))
        dot = Dot(color="#ffb347").move_to(ax.c2p(0, 0))
        self.play(MoveAlongPath(dot, after), run_time=2, rate_func=smooth)
        punch = Text("Faster top speed. Faster sooner.", font_size=34).to_edge(DOWN, buff=1.4)
        self.play(Write(punch))
        self.wait(1)
