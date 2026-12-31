# Ninth & Nowhere (Unreal Engine 5.8)

Original open-city slice. Nell Abara runs Abara Towing with Auntie Bea. Tino is a bike courier. Corbin Vale put a glass tower on their corner. Eight jobs, an island street grid, traffic, crowds, and a five-lamp wanted chase.

This folder is the native UE5 slice. The browser version lives under `ninth/` and is published at `/ninth/`. Story, names, shops, radio stations and the city plan are taken from that web game. The audit of the browser build is `AUDIT.md`.

## Target machine

- Windows PC, Unreal Engine **5.8** at `C:\Program Files\Epic Games\UE_5.8`
- Visual Studio 2022 Community with **Game development with C++**
- 31 GB RAM, **integrated AMD Radeon** (no discrete GPU)

Defaults favour that APU: TSR, Lumen off, Nanite off, virtual shadows off, modest draw distance, 60 fps cap. Press **F8** in play to raise scalability (optional high settings, including Lumen).

No marketplace assets. People, cars, buildings and props start as engine BasicShapes tinted in C++ or by the level script. Names are the invented ones from the web game.

## First run

1. Install UE 5.8 and VS 2022 C++ game tools.
2. From this folder, either double-click `Ninth.uproject` (it will compile), or run:

```powershell
powershell -ExecutionPolicy Bypass -File Scripts\setup_and_build.ps1
```

That script:

1. Finds UE 5.8 at `C:\Program Files\Epic Games\UE_5.8`
2. Generates Visual Studio project files
3. Builds `NinthEditor Win64 Development`
4. Runs `Content/Python/build_city.py` through `UnrealEditor-Cmd.exe`
5. Opens the editor on `/Game/Maps/L_Ninth`
6. Writes logs to `Saved/Logs`

The Python builder reads `Content/Data/city_layout.json`, exported from `ninth/src/map.js` and `ninth/src/real.js` by `Scripts/export_layout.mjs`.

If the map is missing, Play still works: `AN9CityBuilder` builds a fallback island in C++ from the same JSON (roads, blocks, 873 building boxes, Vale Tower, park, shops, lamps).

## Controls

| Input | Action |
|---|---|
| WASD | Move, or throttle / steer in a car |
| Mouse | Look |
| Shift | Sprint, or hold in a car for a stronger throttle |
| C | Crouch |
| Space | Jump, or handbrake in a car |
| F or E | Enter / leave a car. E also starts a job when you stand on its marker |
| LMB | Punch, swing, or fire |
| RMB | Aim |
| R | Reload |
| Q | Cycle weapon |
| X | Swap Nell / Tino after Night Shift |
| N | Next radio station |
| H | Horn |
| F8 | Toggle high settings |

## What is real vs stubbed

**Real for this slice**

- Island plan from the web game: seven avenues, twelve streets, The Meadow, piers, Vale Tower, Abara yard, Crossing Square, shop doors
- 873 building footprints exported from `real.js` (Overture / OSM derived boxes, same ODbL credit as the web game)
- Nell and Tino, the eight jobs in order, pay, and the story beats those jobs wait on
- Third-person CharacterMovement locomotion: walk, sprint, crouch, jump
- Enterable cars. Chaos Vehicles plugin is on. `AN9Vehicle` is a `AWheeledVehiclePawn` with front/rear Chaos wheels. Until a skeletal vehicle mesh is assigned, a Chaos rigid-body fallback drives the same pawn (throttle, steer, brake, handbrake, impact damage)
- Traffic cars that pick new targets and drive themselves. Parked / mission cars you can take
- Pedestrians that walk, flee a scare, and fall when hit
- Wanted heat with five lamps, last-seen search, police cars, officers on foot, helicopter at four lamps
- Weapons from the web game: Hands, Bat, Kestrel 9, Stitch, Dockhand
- Day/night: movable sun, sky light, atmosphere, fog. Hour advances on the web clock rate
- Minimap HUD with player and job goal, cash, clock, lamps, radio name
- Radio and ambient **hooks** (`PlayHook`) ready for wavs under `/Game/Audio/`
- APU scalability defaults and F8 high settings

**Stubbed or placeholder**

- **Bodies and cars** are primitive meshes, not the web game's baked people and garage models
- **Chaos wheeled simulation** needs a skeletal mesh with wheel bones. The fallback drive is the playable path until that mesh exists
- **Traffic** follows chase-style steering toward waypoints. It does not yet keep the web lane graph, lights or gap logic
- **Crowds** wander and flee. They do not wait at crossings or use the pavement graph
- **Missions** keep the eight-job order and places. Cutscenes, spoken lines, the camera photo test, the ferry jump and Vale's fist fight are shortened to reach / hold / clear checks
- **Side work** (taxi fares, races, paper cranes, longboard, shops, respray) is not in this slice
- **Audio** logs hooks and plays a wave only if you import one. The web mp3 banks are not copied into Content
- **Lumen** stays off by default. High settings turn it on
- **Navmesh** should be built once (`Build > Build Paths`) if you later add Behaviour Trees. Current AI uses direct movement

## Source check (no Unreal needed)

```bash
python3 Scripts/check_sources.py
```

This only checks braces, `GENERATED_BODY`, the uproject plugins, the eight job names, and that the layout JSON is present. It does not compile.

Re-export the city JSON after a web-map change:

```bash
node Scripts/export_layout.mjs
```

## Layout

```
Ninth.uproject
AUDIT.md
Config/
Content/Python/build_city.py
Content/Data/city_layout.json
Content/Art/
Scripts/setup_and_build.ps1
Scripts/build_level.py
Scripts/check_sources.py
Scripts/export_layout.mjs
Source/Ninth/
```
