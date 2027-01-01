import unreal
EAL = unreal.EditorAssetLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()
FX_DIR = "/Game/FX"
if not EAL.does_directory_exist(FX_DIR):
    EAL.make_directory(FX_DIR)

radial = unreal.load_asset("/Niagara/DefaultAssets/Templates/Systems/RadialBurst.RadialBurst")
expl = unreal.load_asset("/Niagara/DefaultAssets/Templates/Systems/SimpleExplosion.SimpleExplosion")
unreal.log(f"[ORFX] radial={radial is not None} expl={expl is not None}")

pairs = [
    ("NS_SaberHit", expl if expl else radial),
    ("NS_PerfectParry", radial if radial else expl),
    ("NS_PrismShockwave", radial if radial else expl),
    ("NS_RiftStrike", expl if expl else radial),
    ("NS_InkSlash", radial if radial else expl),
    ("NS_NoiseDissolve", radial if radial else expl),
]
for name, src in pairs:
    dst = f"{FX_DIR}/{name}"
    if EAL.does_asset_exist(dst):
        unreal.log(f"[ORFX] exists {dst}")
        continue
    if src:
        dup = AT.duplicate_asset(name, FX_DIR, src)
        if dup:
            EAL.save_asset(dst)
        unreal.log(f"[ORFX] created {dst} ok={dup is not None}")
