# Bevy (Rust): 3D written entirely in code

**Use it for** procedural, generative or data-driven 3D where every frame comes from code and numbers: particle fields, growing structures, simulations, data sculptures, and a maker who writes Rust. **Not for** hand-made sets or characters (Blender), quick jobs (it compiles slowly the first time), or anyone who does not want to keep up with changes: Bevy is young and every release (0.20 in October 2026) changes its code.

**Licence and install.** Free and open source (MIT or Apache 2.0). Needs the Rust toolchain from https://rustup.rs, then `cargo new film && cargo add bevy`. The first build takes minutes and a few GB.

**How Claude drives it.** Claude writes the Rust; `cargo run --release` runs it. Pin the Bevy version in `Cargo.toml` and read that version's examples before writing code from memory, since the API moves. To let Claude inspect and drive the running program: [dark-incorporated/bevy_fairy](https://github.com/dark-incorporated/bevy_fairy) (Apache-2.0; licence read 2026-12-21, not run here).

## Method

1. **Key still** and the numbers that drive the shot (the data file, the rule that grows the shape).
2. **Time from the frame, never the clock.** Advance a fixed step per frame (`Time<Fixed>` or your own frame counter), so a render is the same every run and at any speed.
3. **Scene:** a Camera3d with tonemapping and bloom, one DirectionalLight with shadows, fog for depth; meshes generated in code, instanced when there are many.
4. **Frames to disk:** take a screenshot each frame to `frames/frame_####.png` (Bevy's screenshot API), stepping one frame at a time, then quit. Run under `node scripts/watch.mjs`.
5. **Finish:** ffmpeg, `finish.mjs`, the mix.

## Pitfalls

Real-time timing leaking into the render (frames skipped or doubled); code copied from an older Bevy version (check the version first); random numbers without a fixed seed; many separate entities where instancing would do.

## Styles it makes best

`generative-art`, `metaballs`, `3d-map`, `abstract-looping-3d`, `neural-network-glow`.
