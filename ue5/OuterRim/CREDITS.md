# Credits

## GameDev-AI

Visual effects in this project are ports of ideas and shader math from [csdjk/gamedev-ai](https://github.com/csdjk/gamedev-ai), MIT License, Copyright (c) 2026 csdjk.

The Instagram reel that pointed at the library: [githubsignals / GameDev-AI](https://www.instagram.com/reel/Dhm9-58hgYb/).

Vendored sources and per-effect licenses live in `ThirdParty/gamedev-ai/`. The repository MIT text is `ThirdParty/gamedev-ai/LICENSE`.

| GameDev-AI effect | Outer Rim use | Files |
| --- | --- | --- |
| perfect-parry | Saber deflect flash and crescent | `M_PerfectParry`, `NS_PerfectParry` fallback burst |
| rift-strike | Force Rend rift | `M_RiftStrike` |
| ink-slash | Force Rend slash wash | `M_InkSlash` |
| prism-shockwave | Force push wave | `M_PrismShockwave` |
| fresnel-rim | Force glow on characters | `M_FresnelRim` |
| noise-dissolve | Droid and Jedi death / Force ghost | `M_NoiseDissolve` |
| color-grading-lut | Christophsis post-process look | `T_OuterRimLUT`, cool 16³ LUT |

C++ and the Python builder recreate the looks in Unreal materials and Niagara fallbacks. They are not a line-for-line Three.js runtime.

## Engine

Unreal Engine 5.8, Epic Games. Third-person mannequin content is copied from the engine's Third Person template when that template is installed.

## Star Wars

This is a personal, never-published project. Star Wars names are used privately. No film models, recorded saber fonts, or commercial audio are included.
