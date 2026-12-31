# Gridiron '90 (Unreal Engine 5.8)

Personal 1990 NFL exhibition: the **San Francisco 49ers** (14-2, George Seifert) and the **Denver Broncos** (5-11, Dan Reeves). Madden-style 11-on-11, with NFL Blitz-sized hits: Chaos ragdoll, a physical-animation blend, slow-motion, and camera shake.

This folder is the native UE5 slice. The browser version lives under `titans/gridiron90/` and is not required to run this project. Rosters, play calls, controls, 5:00 quarters, and the down-and-distance rules are taken from that web game.

This is a personal, unpublished project, so the 1990 club names, coaches, stadiums, and player names are used on purpose.

## Target machine

- Windows PC, Unreal Engine **5.8** at `C:\Program Files\Epic Games\UE_5.8`
- Visual Studio 2022 Community with **Game development with C++**
- 31 GB RAM, **integrated AMD Radeon** (no discrete GPU)

Defaults favour that APU: Lumen off, Nanite off, virtual shadows off, modest scalability, 60 fps cap. Press **F8** in play to raise scalability (optional high settings, including Lumen).

No marketplace assets. Players, the ball, the field, the stands, and the crowd start as engine BasicShapes tinted in C++ or by the level script.

## First run

1. Install UE 5.8 and VS 2022 C++ game tools.
2. From this folder, either double-click `Gridiron90.uproject` (it will compile), or run:

```powershell
powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1
```

That script:

1. Finds UE 5.8 at `C:\Program Files\Epic Games\UE_5.8`
2. Generates Visual Studio project files
3. Builds `Gridiron90Editor Win64 Development`
4. Runs `Content/Python/build_stadium.py` through `UnrealEditor-Cmd.exe`
5. Opens the editor on `/Game/Maps/L_Gridiron90`
6. Writes logs to `Saved/Logs`

Manual equivalents:

```bat
"C:\Program Files\Epic Games\UE_5.8\Engine\Build\BatchFiles\Build.bat" -projectfiles -project="C:\path\to\ue5\Gridiron90\Gridiron90.uproject" -game -rocket -progress

"C:\Program Files\Epic Games\UE_5.8\Engine\Build\BatchFiles\Build.bat" Gridiron90Editor Win64 Development -Project="C:\path\to\ue5\Gridiron90\Gridiron90.uproject" -WaitMutex -FromMsBuild

"C:\Program Files\Epic Games\UE_5.8\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "C:\path\to\ue5\Gridiron90\Gridiron90.uproject" -run=pythonscript -script="C:\path\to\ue5\Gridiron90\Content\Python\build_stadium.py" -unattended -nopause -nosplash -log
```

In the editor you can also use **Tools > Execute Python Script** and pick `Content/Python/build_stadium.py`.

If the map is missing, Play still works: `AG90StadiumBuilder` builds a fallback Candlestick or Mile High bowl in C++ (field, yard lines, end zones, stands, lights, animated crowd).

## Controls

| Input | Action |
|---|---|
| WASD / left stick | Move the controlled player |
| Shift / RB | Sprint |
| 1 | Pass to WR1 (Jerry Rice / Mark Jackson). On the call sheet, pick play 1 |
| 2 | Pass to WR2 |
| 3 | Pass to TE |
| 4 | Pass to RB |
| 5 | Pass to FB |
| 6-8 | Extra play-call keys for the last three offensive plays |
| Tab / B | Switch defender |
| Q / X | Juke |
| E / Y | Dive |
| Space / A | Snap, or kick off |
| F8 | Toggle high settings |
| Mouse | Click the play-call sheet, team select, and Play |

Gamepad face buttons follow a standard pad. Receiver keys stay 1-5, matching the web game.

## Match

Pick San Francisco or Denver. You receive the opening kickoff. Home stadium follows your club: Candlestick Park or Mile High Stadium. Quarters are **5:00**. The clock runs while the ball is live.

You call the offense when you have the ball, and the defense when you do not. CPU picks the other side. After the snap, AI runs routes, blocks, rushes, fills, and covers. A tackle ends the play. Big hits ragdoll the carrier.

Offense sheet: HB Dive, Toss Sweep, FB Counter, Quick Slants, Four Verticals, Curl Flat, Post Corner, Play Action Boot.

Defense sheet: Cover 3, Cover 2, Nickel Zone, Zone Blitz, Man Press, Goal Line.

## What is real vs stubbed

**Real for this slice**

- 1990 regular-season names, numbers, and positions from the web roster (`titans/gridiron90/src/00-data.js`), including Joe Montana, Jerry Rice, Ronnie Lott, John Elway, Steve Atwater, and Shannon Sharpe in 81
- Depth chart and the roster notes from the web README (Harris Barton at RG, Charles Haley on the edge, Pierce Holt at end)
- Team colours for 1990 home and road kits
- Play list, 1-5 receiver keys, Tab defender switch, gamepad, 5:00 quarters
- Position AI: QB drop, RB hole, WR/TE routes, OL block, DL rush, LB pursuit, CB/S man or zone
- Snap-to-whistle loop, downs, first downs, turnover on downs, touchdowns, safeties, automatic PAT, kickoff
- Chaos ragdoll on a big hit, physical-animation blend (skeletal path if a mesh is assigned; otherwise constrained body parts with damping that eases into full physics), slow-mo, camera shake, crowd hype
- Procedural stadiums for Candlestick Park and Mile High Stadium

**Stubbed or placeholder**

- **Player models** are primitive bodies with team colours and a floating jersey number. They are not licensed-quality sculpts or scans.
- **Logos** are colour marks (scarlet/gold, orange/navy), not official logo textures.
- **Jersey art** is a tinted chest mesh. Period striping is approximate.
- **Punts, field goals, and penalties** stay off the live loop, same as the web slice. Extra point is automatic.
- **Kickoff** is a simplified flight and return.
- **Audio** has no recorded crowd, whistle, or pad banks. Hits still drive shake, slow-mo, and crowd motion.
- **Motion** is a procedural stride, not football mocap.
- Ratings are game attributes from the 1990 role, not official ratings.

## Drop in logos and generated art later

1. Put images in `Content/Art/` using the names in `Content/Art/README.md` (`SF_Logo.png`, `DEN_Logo.png`, jersey sheets, optional field paint).
2. Import them in the editor as textures. Create material instances from `/Engine/BasicShapes/BasicShapeMaterial` or a simple unlit/default lit material, and assign the textures.
3. For a player body, import a skeletal mesh to `/Game/Art/Players/SF_16` (team prefix plus number). `AG90FootballPlayer::TryAssignImportedArt` hides the primitive body when that asset exists and drives `UPhysicalAnimationComponent` on the skeletal mesh.
4. Re-run `Content/Python/build_stadium.py` if you replace field paint on the map meshes.

Keep this unpublished. Do not ship official marks.

## Hand clicks in the editor

Usually none for a first PIE. If something is missing:

1. Enable **Python Editor Script Plugin** and **Editor Scripting Utilities** if the uproject prompt asks.
2. If the Python script ran before the C++ module compiled, compile, then run the script again so crowd / stadium builder spawn.
3. Optional: Project Settings > Maps & Modes should already point at `G90GameMode` and `L_Gridiron90`.

## Source check (no Unreal needed)

```bash
python3 Scripts/check_sources.py
```

This only checks braces, `GENERATED_BODY`, the uproject plugins, and that the 1990 names are in the roster source. It does not compile.

## Layout

```
Gridiron90.uproject
Config/
Content/Python/build_stadium.py
Content/Art/
Scripts/setup_and_build.ps1
Scripts/build_level.py
Scripts/check_sources.py
Source/Gridiron90/
```
