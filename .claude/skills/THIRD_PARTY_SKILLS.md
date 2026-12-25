# Third-party skills

Imported by `scripts/import-marketing-skills.sh`. Each skill folder carries its pack's MIT `LICENSE.*` file.
Reviewed before import: Markdown instructions plus a few helper scripts that call only the services they name (SerpAPI, ScrapeCreators, SEC, GitHub, Wayback), and only with keys you set.

- **marketingskills**: 53 skills from <https://github.com/coreyhaines31/marketingskills> at `1f83744` (MIT)
- **gtm-engineer-skills**: 12 skills from <https://github.com/onvoyage-ai/gtm-engineer-skills> at `cfdb9ed` (MIT)
- **unity-mcp**: the `unity-mcp-orchestrator` skill from <https://github.com/CoplayDev/unity-mcp> at `19b66ec` (MIT), copied by hand with its `references/`
- **youtube-agent-skill**: 11 `yt-*` skills from <https://github.com/Jakeschincariol/youtube-agent-skill> at `a2feb21` (MIT), copied by hand. Python tools use the standard library only and make no network calls. The voice template is in `yt-script/templates/voice.md`; fill it in and save it as `~/.claude/youtube/voice.md`
- **replica-skill**: 11 `replica-*` skills from <https://github.com/Jakeschincariol/replica-skill> at `77c9436` (MIT), copied by hand. Six Python tools, standard library only, no network calls
- **cinematic-blender-shots**: from <https://github.com/Prithvi-Web/cinematic-city-blender> at `e507bb4` (MIT), copied by hand. Its Manhattan building, vehicle and crowd code is also baked into the games
- **anyone3d**: from <https://github.com/CharlieDreemur/Anyone3D> at `d018c7d` (MIT), copied by hand. Runs locally; the optional Tripo and Meshy routes need your own key and a yes each time
- **astra-animation**: from <https://github.com/systoai-design/astra-animation> at `a98742e` (MIT code), copied by hand without its film clips and lesson audio, which are not under MIT
- **odysseus**: from <https://github.com/shihaanhussain/odysseus> at `3370b3a` (MIT code, CC BY 4.0 styles), copied by hand without `vendor/` and `scripts/blender/`; run `scripts/install-odysseus-extras.sh` for those
