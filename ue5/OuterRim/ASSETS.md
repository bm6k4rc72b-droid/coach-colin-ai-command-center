# Free asset shopping list

Only free items. Do not buy anything. After each download, drop the Unreal project content into the folder named below, then run:

```powershell
# from ue5/OuterRim, with the editor closed or via:
# UnrealEditor-Cmd.exe OuterRim.uproject -run=pythonscript -script="Scripts/import_assets.py"
```

`Scripts/setup_and_build.ps1` already copies the engine Third Person mannequin if that template is installed, and runs the importer.

## Always available (no download)

| Item | Where it comes from | Place in |
| --- | --- | --- |
| UE5 Manny / Quinn | `C:\Program Files\Epic Games\UE_5.8\Templates\TP_ThirdPerson\Content\Characters` | `Content/Characters` |
| Engine BasicShapes | Unreal install | already referenced |

If the Third Person template is missing, install **Third Person** from the Epic Games Launcher under UE 5.8 > Options, or copy `Characters` from any 5.8 Third Person project.

## MetaHumans (free with an Epic account)

Create these in MetaHuman Creator ([https://metahuman.unrealengine.com](https://metahuman.unrealengine.com)). They are free. Do not buy MetaHuman plugins or paid likeness packs.

| Character | Creator notes | Folder |
| --- | --- | --- |
| Anakin Skywalker | Male, wavy brown hair, scar over the **right** eye, dark leather and steel over robes | `Content/MetaHumans/Anakin` |
| Obi-Wan Kenobi | Male, auburn hair, short beard, tan/brown Jedi robes | `Content/MetaHumans/ObiWan` |
| Asajj Ventress (optional) | Female, pale, bald or short, dark robes | `Content/MetaHumans/Ventress` |
| Count Dooku (optional) | Older male, silver hair and beard, dark cape | `Content/MetaHumans/Dooku` |

Enable the MetaHuman plugin in the editor if the imported folder asks for it. The IK Rig plugin is already on in `OuterRim.uproject`. Retarget mannequin animation to the MetaHuman with an IK Retargeter: source `IK_Mannequin`, target the MetaHuman IK Rig.

Search terms if a MetaHuman preset already exists in Bridge: `MetaHuman`, `mh_`, `BP_MetaHuman`.

## Fab: characters and droids

On [https://www.fab.com](https://www.fab.com) set **Price: Free**, then search:

| Slot | Search terms | Name hints | Folder |
| --- | --- | --- | --- |
| B1 | `battle droid`, `B1 droid`, `sci-fi robot soldier free` | B1, Battle Droid | `Content/Fab/B1` |
| B2 | `super battle droid`, `heavy robot free` | B2, Super Battle | `Content/Fab/B2` |
| Droideka | `droideka`, `destroyer droid`, `rolling robot free` | Droideka | `Content/Fab/Droideka` |
| Commando droid | `commando droid`, `black assassin robot free` | Commando | `Content/Fab/Commando` |
| Clones / Rex | `clone trooper`, `sci-fi soldier armor free`, `space marine free` | Clone, Rex, trooper | `Content/Fab/Clones` |
| Grievous | `four arm robot`, `general robot free`, `cyborg free` | Grievous, four arm | `Content/Fab/Grievous` |

Paid Fab listings such as Battle Droid-02 / Battle Droid-03 are **not** on this list.

If Fab has no free Star Wars-like mesh, a free robot on the UE5 mannequin skeleton is enough. The importer matches file names.

## Fab: animation packs (free)

These were free on Fab when this list was written. Confirm the price still says Free before downloading.

| Pack | Fab search | Why | Folder |
| --- | --- | --- | --- |
| MC Sample Animation Pack (MoCap Central) | `MC Sample Animation Pack` | 126 clips on the UE5 mannequin, retargets to MetaHuman | `Content/Fab/Anims/MCSample` |
| Motifect Combat Motion Pack | `Motifect Combat Motion Pack` | sword swings, blocks, dodges, hit reactions | `Content/Fab/Anims/MotifectCombat` |
| Free Sword Combat Animations - 10 Motions | `Free Sword Combat Animations` | strikes and hit reactions on SK_Mannequin | `Content/Fab/Anims/Sword` |
| FREE Sword & Shield Animation Pack — 20 Sample Animations | `FREE Sword & Shield Animation Pack` | combo, guard, evade, jump slash | `Content/Fab/Anims/SwordShield` |
| Locomotion | `UE5 mannequin locomotion free`, `third person locomotion` | walk / run / jump | `Content/Fab/Anims/Loco` |

Mixamo (free Adobe account) also works: download FBX **Without Skin**, UE5 skeleton if offered, otherwise retarget. Put files in `Content/Mixamo`.

## Fab: environment

Search Free:

| Need | Search terms | Folder |
| --- | --- | --- |
| Christophsis crystals | `crystal cave free`, `ice crystal environment free`, `sci-fi crystal` | `Content/Fab/Env/Crystal` |
| Command post | `sci-fi modular free`, `military outpost free`, `sci-fi corridor free` | `Content/Fab/Env/Outpost` |
| Ruins | `ruined city free`, `destroyed building free` | `Content/Fab/Env/Ruins` |
| Geonosis stub | `desert rock free`, `canyon free` | `Content/Fab/Env/Desert` |
| Felucia stub | `alien plant free`, `mushroom forest free` | `Content/Fab/Env/Felucia` |
| Kamino stub | `ocean platform free`, `sci-fi platform free` | `Content/Fab/Env/Kamino` |

Keep Nanite off unless a mesh is cheap. The APU budget is medium scalability.

## After import

1. Open `Content/Data/Slots/DA_Anakin` (and the other `DA_*` assets).
2. Confirm Body Mesh, Anim Class, and materials.
3. Empty slots keep Manny, Quinn, or the procedural fallback. The game stays playable.
4. Assign `ABP_Unarmed` or a retargeted combat AnimBP on the slot.

## What not to get

- Anything with a price
- Paid MetaHuman likeness or celebrity packs
- Marketplace saber sound libraries that are not free
