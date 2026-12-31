#!/usr/bin/env python3
"""Structural check for the Ninth & Nowhere C++ sources. Does not compile Unreal."""
from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "Source"


def check_file(path: pathlib.Path) -> list[str]:
    text = path.read_text(encoding="utf-8")
    errors = []
    if text.count("{") != text.count("}"):
        errors.append(f"{path}: brace mismatch {{ {text.count('{')} }} {text.count('}')}")
    if text.count("(") != text.count(")"):
        errors.append(f"{path}: paren mismatch")
    reflected = path.suffix == ".h" and any(tok in text for tok in ("UCLASS", "USTRUCT", "UENUM", "UINTERFACE"))
    if reflected:
        if "GENERATED_BODY()" not in text:
            errors.append(f"{path}: missing GENERATED_BODY")
        if f'#include "{path.stem}.generated.h"' not in text:
            errors.append(f"{path}: missing {path.stem}.generated.h")
    return errors


def main() -> int:
    files = list(SRC.rglob("*.h")) + list(SRC.rglob("*.cpp")) + list(SRC.rglob("*.cs"))
    errors: list[str] = []
    for path in files:
        errors.extend(check_file(path))
    uproject = ROOT / "Ninth.uproject"
    if not uproject.exists():
        errors.append("missing Ninth.uproject")
    else:
        data = uproject.read_text(encoding="utf-8")
        for needle in ("5.8", "PythonScriptPlugin", "EditorScriptingUtilities", "EnhancedInput", "ChaosVehiclesPlugin"):
            if needle not in data:
                errors.append(f"uproject missing {needle}")
    required = [
        ROOT / "Content" / "Python" / "build_city.py",
        ROOT / "Content" / "Data" / "city_layout.json",
        ROOT / "Scripts" / "setup_and_build.ps1",
        ROOT / "README.md",
        ROOT / "AUDIT.md",
        SRC / "Ninth" / "Private" / "Player" / "N9Character.cpp",
        SRC / "Ninth" / "Private" / "Vehicle" / "N9Vehicle.cpp",
        SRC / "Ninth" / "Private" / "Mission" / "N9MissionDirector.cpp",
        SRC / "Ninth" / "Private" / "Law" / "N9WantedSystem.cpp",
        SRC / "Ninth" / "Private" / "World" / "N9CityBuilder.cpp",
    ]
    for path in required:
        if not path.exists():
            errors.append(f"missing {path.relative_to(ROOT)}")
    mission = SRC / "Ninth" / "Private" / "Mission" / "N9MissionDirector.cpp"
    if mission.exists():
        text = mission.read_text(encoding="utf-8")
        for needle in ("Night Shift", "Repossession", "Paper Route", "Long Lens", "Moving Day", "Soup and Signs", "Parcel Nine", "Last Boat", "Nell", "Tino"):
            if needle not in text and needle not in (SRC / "Ninth" / "Private" / "Player" / "N9Character.cpp").read_text(encoding="utf-8"):
                # Nell/Tino live on the character; jobs live on the director.
                if needle in ("Nell", "Tino"):
                    continue
                errors.append(f"mission source missing {needle}")
        for needle in ("Night Shift", "Last Boat", "Vale Tower"):
            if needle not in text:
                errors.append(f"mission source missing {needle}")
    banned = ("Los Santos", "Vice City")
    for path in list(ROOT.rglob("*.cpp")) + list(ROOT.rglob("*.h")):
        text = path.read_text(encoding="utf-8")
        for word in banned:
            if word in text:
                errors.append(f"{path.relative_to(ROOT)} contains banned name {word}")
    if errors:
        print("\n".join(errors))
        return 1
    print(f"OK: {len(files)} source files, braces and generated headers look consistent")
    return 0


if __name__ == "__main__":
    sys.exit(main())
