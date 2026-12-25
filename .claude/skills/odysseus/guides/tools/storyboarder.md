# Storyboarder: boards with no AI image tool

**Optional stand-in.** The usual board pictures come from the image makers in chat apps (ChatGPT, Grok) or a paid image tool (`guides/storyboard.md`). When the maker has none of those, boards still get made: Storyboarder, Krita, Blender's Grease Pencil, or free local image models.

**Use it for** quick drawn boards with shot timing, dialogue and action notes, and posing simple 3D people and props in its Shot Generator when the maker can't draw. **Not for** finished frames.

**Licence and install.** Open source (MIT), by Wonder Unit: https://wonderunit.com/storyboarder. Development has been quiet for years; the last release still works on Windows and Mac.

**How Claude drives it.** By hand. Claude writes the shot list (size, angle, who, action, line, length) from the board script; the maker draws or poses each board. It exports PNG frames, a PDF, an animated GIF and an edit list for an editor.

## Method

1. Claude writes one board per shot from `board.mjs`'s `shots.md`: the shot size and angle, who is where, the action and the line.
2. The maker makes each board: stick figures are fine, or pose 3D figures and a camera in Shot Generator.
3. Set each board's length from the pins, so the animatic plays at the film's real pace.
4. Export the boards as PNGs named `shot01.png`, `shot02.png` into the project's pictures folder and run `board.mjs` again.

## Other free ways to get board pictures

- **Krita** (`guides/tools/krita.md`): draw or paint each board.
- **Blender Grease Pencil** (`guides/tools/grease-pencil.md`): draw boards in 3D space with a real camera.
- **Local AI** (`guides/local-ai.md`): open image models in ComfyUI on the maker's own graphics card, with no account or credits.
- **Code**: Claude draws simple boards in a page (shapes for people and props, the camera framing) and renders them, when nothing else is there.

## Pitfalls

Boards with no lengths (the animatic lies about pace); a look that changes from board to board; spending hours polishing boards that only need to show the shot.
