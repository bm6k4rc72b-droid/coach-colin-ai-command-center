# Clone Wars: The Outer Rim (Unreal Engine 5.8)

Personal C++ port of the browser game in `rimebrand-clonewars/`. Third-person Jedi action on Christophsis: saber combos, bolt deflection, Force powers, Force Rend, clones, droids, and the Ventress / Grievous story.

This folder is the native UE5 slice. The browser game is not required to run it.

## Target machine

- Windows PC, Unreal Engine **5.8** at `C:\Program Files\Epic Games\UE_5.8`
- Visual Studio 2022 with **Game development with C++**
- 31 GB RAM, **integrated AMD Radeon**

Defaults: medium scalability, Lumen off, Nanite off, virtual shadows off, TSR at 75% screen percentage, 60 fps cap. **F8** toggles software Lumen at low GI.

No paid marketplace assets. Until Fab and MetaHuman files arrive, characters use the UE5 Manny/Quinn mannequin if the Third Person template was copied in, otherwise procedural armor, robes, sabers and droid bodies. Locomotion and combat clips come from Mesh2Motion (MIT code, CC0 animations); see `CREDITS.md`.

## First run

```powershell
powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1
```

That script compiles `OuterRimEditor` with `-NoUba` so the build accelerator does not run the PC out of memory, builds `/Game/Maps/L_Christophsis` and six stub battle maps, runs `Scripts/import_assets.py`, and opens the hub map.

If the Python pass ran before C++ compiled, compile, then run `Content/Python/build_level.py` again.

Play still works if the map is missing: `AORWorldBuilder` builds a fallback Christophsis span in C++.

The mission opens on a loadout beat. Droids do not fire until you click or press Z to ignite.

## Controls

| Input | Action |
| --- | --- |
| WASD / mouse | Move, look |
| Shift | Sprint |
| Alt | Dodge |
| Space | Jump, again in the air for a Force jump |
| LMB tap / hold | Five-hit saber chain / heavy cut |
| RMB or C | Guard and deflect bolts. Early press is a perfect parry |
| Q | Force push |
| E | Force pull, release to throw |
| F | Force lightning |
| R | Saber throw |
| X | Force barrier |
| Y | Force Rend |
| T | Force fury |
| H | Bacta |
| Z | Ignite / retract |
| V | First / third person |
| G | Power wheel |
| Tab | Switch Anakin / Obi-Wan |
| B or middle mouse | Lock on |
| F8 | Software Lumen |
| 1-6 | After the story, travel to a stub campaign battle |

Anakin fights in Form V Djem So (harder hits, shorter parry window). Obi-Wan fights in Form III Soresu (wider parry, cheaper guard).

## Story

Christophsis: ignite, break the crystal tunnel, cross the span, Ventress, Force-jump the gap, Grievous with four arms. After that the hub opens Geonosis, Felucia, Kamino, Ringo Vinda (Dooku), the sky dock, and Cato Neimoidia as stub maps.

## Assets

See `ASSETS.md`. After downloading free Fab / MetaHuman content, run `Scripts/import_assets.py`.

## Source check (no Unreal needed)

```bash
python3 Scripts/check_sources.py
```
