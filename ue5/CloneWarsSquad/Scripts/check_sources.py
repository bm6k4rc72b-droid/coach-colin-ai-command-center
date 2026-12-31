#!/usr/bin/env python3
"""Structural check for the Clone Wars Squad C++ sources. Does not compile Unreal."""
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
    uproject = ROOT / "CloneWarsSquad.uproject"
    if not uproject.exists():
        errors.append("missing CloneWarsSquad.uproject")
    else:
        data = uproject.read_text(encoding="utf-8")
        for needle in ("5.8", "PythonScriptPlugin", "EditorScriptingUtilities", "EnhancedInput"):
            if needle not in data:
                errors.append(f"uproject missing {needle}")
    if errors:
        print("\n".join(errors))
        return 1
    print(f"OK: {len(files)} source files, braces and generated headers look consistent")
    return 0


if __name__ == "__main__":
    sys.exit(main())
