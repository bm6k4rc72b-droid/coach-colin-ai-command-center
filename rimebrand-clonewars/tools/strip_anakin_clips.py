#!/usr/bin/env python3
"""Keep the Mesh2Motion clips the game plays and drop the rest, so the page stays smaller."""
import json, struct, sys
from pathlib import Path

KEEP = {
    "Idle", "IdleArmed", "Walk", "Run", "WalkArmed", "RunArmed",
    "Jump", "JumpAir", "Fall", "Land",
    "Dodge", "DodgeLeft", "DodgeRight", "SwordDash",
    "Light1", "Light2", "Light3", "Heavy",
    "Guard", "GuardHit", "Parry",
    "ForcePush", "ForcePushTwoHand", "ForcePushShove", "ForceHold",
    "HitReact", "Death",
}

def read_glb(path):
    data = Path(path).read_bytes()
    length = struct.unpack_from("<I", data, 8)[0]
    off, js, blob = 12, None, b""
    while off < length:
        clen, ctype = struct.unpack_from("<I4s", data, off)
        chunk = data[off + 8:off + 8 + clen]
        if ctype == b"JSON":
            js = json.loads(chunk)
        elif ctype == b"BIN\x00":
            blob = chunk
        off += 8 + clen
    return js, blob

def write_glb(path, js, blob):
    raw = json.dumps(js, separators=(",", ":")).encode()
    raw += b" " * ((4 - len(raw) % 4) % 4)
    blob = blob + b"\x00" * ((4 - len(blob) % 4) % 4)
    total = 12 + 8 + len(raw) + 8 + len(blob)
    out = bytearray()
    out += struct.pack("<4sII", b"glTF", 2, total)
    out += struct.pack("<I4s", len(raw), b"JSON") + raw
    out += struct.pack("<I4s", len(blob), b"BIN\x00") + blob
    Path(path).write_bytes(out)

def main():
    src, dst = sys.argv[1], sys.argv[2]
    js, blob = read_glb(src)
    kept = [a for a in js.get("animations", []) if a.get("name") in KEEP]
    missing = KEEP - {a.get("name") for a in kept}
    if missing:
        raise SystemExit("missing clips: " + ", ".join(sorted(missing)))
    used_acc = set()
    for anim in kept:
        for samp in anim["samplers"]:
            used_acc.add(samp["input"])
            used_acc.add(samp["output"])
    # mesh skin accessors stay
    for mesh in js.get("meshes", []):
        for prim in mesh["primitives"]:
            used_acc.update(prim["attributes"].values())
            if "indices" in prim:
                used_acc.add(prim["indices"])
    for skin in js.get("skins", []):
        if "inverseBindMatrices" in skin:
            used_acc.add(skin["inverseBindMatrices"])
    acc_map, new_acc = {}, []
    view_map, new_views, new_blob = {}, [], bytearray()
    for i, acc in enumerate(js["accessors"]):
        if i not in used_acc:
            continue
        bv = js["bufferViews"][acc["bufferView"]]
        key = acc["bufferView"]
        if key not in view_map:
            start = bv.get("byteOffset", 0)
            chunk = blob[start:start + bv["byteLength"]]
            pad = (4 - len(new_blob) % 4) % 4
            new_blob += b"\x00" * pad
            view_map[key] = len(new_views)
            nv = {"buffer": 0, "byteOffset": len(new_blob), "byteLength": len(chunk)}
            if "byteStride" in bv:
                nv["byteStride"] = bv["byteStride"]
            if "target" in bv:
                nv["target"] = bv["target"]
            new_views.append(nv)
            new_blob += chunk
        na = dict(acc)
        na["bufferView"] = view_map[key]
        acc_map[i] = len(new_acc)
        new_acc.append(na)
    for anim in kept:
        for samp in anim["samplers"]:
            samp["input"] = acc_map[samp["input"]]
            samp["output"] = acc_map[samp["output"]]
    for mesh in js.get("meshes", []):
        for prim in mesh["primitives"]:
            prim["attributes"] = {k: acc_map[v] for k, v in prim["attributes"].items()}
            if "indices" in prim:
                prim["indices"] = acc_map[prim["indices"]]
    for skin in js.get("skins", []):
        if "inverseBindMatrices" in skin:
            skin["inverseBindMatrices"] = acc_map[skin["inverseBindMatrices"]]
    js["animations"] = kept
    js["accessors"] = new_acc
    js["bufferViews"] = new_views
    js["buffers"] = [{"byteLength": len(new_blob)}]
    write_glb(dst, js, bytes(new_blob))
    print(dst, Path(dst).stat().st_size, "clips", len(kept))

if __name__ == "__main__":
    main()
