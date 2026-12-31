# Clone Wars Squad (Unreal Engine 5.8)

Personal Star Wars Episode II Clone Wars tactical squad shooter. Jedi (or a clone) leads Rex, Cody, Echo and Fives on Geonosis. Two ways to finish: loud breach of the droid tower, or a quiet hack of the foundry console.

This folder is the native UE5 slice. A separate browser version lives under `titans/clonewars/` and is not required to run this project.

Gameplay follows Ombra Protocol: squad orders by wheel, typed text, or dictation; trust and skill that persist; hacking; adaptive droids; a gunship searchlight; destructible tower.

## Target machine

- Windows PC, Unreal Engine **5.8** at `C:\Program Files\Epic Games\UE_5.8`
- Visual Studio 2022 Community with **Game development with C++**
- 31 GB RAM, **integrated AMD Radeon** (no discrete GPU)

Defaults favour that APU: Lumen off, Nanite off, virtual shadows off, modest scalability, 60 fps cap. Press **F8** in play to toggle Lumen.

No marketplace assets. Characters, droids, the tower, the LAAT-style gunship and the desert are engine BasicShapes tinted in C++ or by the level script.

## First run

1. Install UE 5.8 and VS 2022 C++ game tools.
2. From this folder, either double-click `CloneWarsSquad.uproject` (it will compile), or run:

```powershell
powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1
```

That script:

1. Generates Visual Studio project files
2. Builds `CloneWarsSquadEditor Win64 Development`
3. Runs `Content/Python/build_level.py` through `UnrealEditor-Cmd.exe`
4. Opens the editor on `/Game/Maps/L_Geonosis`
5. Writes logs to `Saved/Logs`

Manual equivalents:

```bat
"C:\Program Files\Epic Games\UE_5.8\Engine\Build\BatchFiles\Build.bat" -projectfiles -project="C:\path\to\ue5\CloneWarsSquad\CloneWarsSquad.uproject" -game -rocket -progress

"C:\Program Files\Epic Games\UE_5.8\Engine\Build\BatchFiles\Build.bat" CloneWarsSquadEditor Win64 Development -Project="C:\path\to\ue5\CloneWarsSquad\CloneWarsSquad.uproject" -WaitMutex -FromMsBuild

"C:\Program Files\Epic Games\UE_5.8\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "C:\path\to\ue5\CloneWarsSquad\CloneWarsSquad.uproject" -run=pythonscript -script="C:\path\to\ue5\CloneWarsSquad\Content\Python\build_level.py" -unattended -nopause -nosplash -log
```

In the editor you can also use **Tools > Execute Python Script** and pick `Content/Python/build_level.py`.

If the map is missing, Play still works: `ACWMissionDirector` builds a fallback Geonosis desert in C++ (sand, mesas, cover, tower, foundry, terminal, gunship, lighting).

## Controls

| Input | Action |
|---|---|
| WASD | Move |
| Mouse | Look |
| Shift | Sprint |
| Ctrl or C | Crouch |
| Space | Jump |
| Alt | Dodge roll |
| LMB | Saber combo, or DC-15 fire in clone kit |
| RMB | Hold to deflect bolts (timing window on press) |
| Q | Force push |
| X | Swap Jedi / clone kit |
| Tab (hold) | Order wheel: Focus Fire, Suppress, Flank, Hold |
| T | Typed order box (Wispr Flow / Win+H dictation types here) |
| V | Voice stub: opens the same box and explains dictation |
| E | Slice a nearby terminal yourself |
| F8 | Toggle Lumen |

Example orders: `Rex, flank`, `Echo, hack the console`, `Fives, breach the tower`, `squad suppress`, `hold fire`, `weapons free`, `status`.

## Mission

The slice opens on a loadout card. Droids do not spawn until you pick Jedi or clone kit, so the assault does not start under fire.

- **Loud:** order Fives (or say breach / rocket / collapse) to rocket the droid tower. Scripted debris, camera shake, short slow-mo.
- **Quiet:** order Echo to hack the foundry terminal, or walk up and press E.

Gunship searchlight raises the alarm if it holds you. B1s are weak and numerous, B2s are tanks, one turret covers the tower. Droids hear noise and react to alarm.

Trust and the five skills (aim, stealth, demo, hack, nerve) save to slot `CloneWarsCampaign` when the mission ends.

## What is implemented vs stubbed

Implemented in C++:

- Third-person Jedi with Enhanced Input created at runtime (no input `.uasset` required)
- Sprint, crouch, dodge i-frames, three-hit saber, timed deflect, Force push, clone DC-15 swap
- Four clone troopers with follow / hold / cover / suppress / flank / breach / hack
- Cover sampling on the navmesh, with a direct-move fallback if the mesh is not ready
- Order parser, order wheel, text box
- Trust / skill save
- B1, B2, turret, red bolts, blue bolts, deflected bolts
- Gunship patrol and searchlight
- Tower collapse (scripted physics chunks; Geometry Collection component is present if a rest collection is assigned later)
- Runtime HUD: squad cards, compass, objective, ammo, captions, loadout
- Performance defaults for the APU

Stubbed or placeholder:

- **Windows speech recognition** is not bound to SAPI/WinRT. **V** opens the text box. Wispr Flow and Windows dictation (Win+H) work there, same pattern as Ombra.
- **Behaviour Tree / EQS assets** are not authored. Squad and droid brains are C++ AIControllers so the slice runs without `.uasset` brains.
- **Audio** uses no custom waves. Collapse uses camera shake and slow-mo. Real saber hum, blaster, droid voices, LAAT engines and Geonosis wind still need recordings or generated banks.
- **Niagara** collapse tries `/Niagara/DefaultAssets/Templates/Systems/RadialBurst` if that engine asset exists; otherwise debris and light carry the beat.
- Camera shake uses the built-in **EngineCameras** plugin (`UWaveOscillatorCameraShakePattern`).
- **Chaos fracture** is not generated by the Python script. Collapse uses simulated mesh chunks. Assign a Geometry Collection to `ACWDroidTower::Fracture` later if you fracture the tower by hand.
- Placeholder bodies are primitives, not film-accurate sculpts.

## Hand clicks in the editor

Usually none for a first PIE. If something is missing:

1. Enable **Python Editor Script Plugin** and **Editor Scripting Utilities** if the uproject prompt asks.
2. If the Python script ran before the C++ module compiled, compile, then run the script again so tower / terminal / gunship / turret spawn.
3. If AI stand still, **Build > Build Paths** once so the Recast mesh covers the desert.
4. Optional: Project Settings > Maps & Modes should already point at `CWGameMode` and `L_Geonosis`.

## Source check (no Unreal needed)

```bash
python3 Scripts/check_sources.py
```

This only checks braces, `GENERATED_BODY`, and the uproject plugins. It does not compile.

## Layout

```
CloneWarsSquad.uproject
Config/
Content/Python/build_level.py
Scripts/setup_and_build.ps1
Scripts/build_level.py
Source/CloneWarsSquad/
```
