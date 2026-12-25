"""Prepare, review and approve a local three-expression reference set.

Image creation belongs to the agent. This script never contacts a service.
Only preparation needs Pillow. Blender may import require_approval directly.
"""

import argparse
import hashlib
import json
from pathlib import Path
import secrets
import tempfile


POSES = ("smile", "closed", "open")
LABELS = ("Smile", "Closed mouth · default", "Open mouth")
IMAGES = ("input.png", "sheet.png", *(f"references/{key}.png" for key in POSES))
INPUTS = ("input.png", "prompt.txt")
PROMPT = Path(__file__).absolute().parents[1] / "references" / "prompt.md"


def _rgb(source):
    from PIL import Image, ImageOps

    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original).convert("RGBA")
    # Paste onto a fresh canvas to discard EXIF, comments and embedded metadata.
    canvas = Image.new("RGB", image.size, "white")
    canvas.paste(image, mask=image.getchannel("A"))
    return canvas


def _hash(path):
    result = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            result.update(block)
    return result.hexdigest()


def _write(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
        file.write((json.dumps(data, indent=2) + "\n").encode())
    Path(file.name).replace(path)


def init(job, image):
    """Start one identity per directory. Revisions use split on that same job."""
    job = Path(job).absolute()
    if any((job / name).exists() for name in (*IMAGES, "prompt.txt", "review.json", "approval.json")):
        raise ValueError("Job already exists. Use split for revisions or choose a new directory.")
    portrait = _rgb(image)
    prompt = PROMPT.read_text(encoding="utf-8").replace("{{String1}}", " input.png ")
    job.mkdir(parents=True, exist_ok=True)
    portrait.save(job / "input.png")
    (job / "prompt.txt").write_text(prompt, encoding="utf-8")
    return job / "prompt.txt"


def _prepare(sheet, cuts, portrait):
    from PIL import Image

    strip = _rgb(sheet)
    width, height = strip.size
    if width <= height:
        raise ValueError("Provide one horizontal sheet with a smile, a closed mouth and an open mouth.")
    with Image.open(portrait) as source:
        if source.size == strip.size and source.tobytes() == strip.tobytes():
            raise ValueError("Generate the expression sheet first. The source portrait cannot be the sheet.")
    left, right = cuts or (round(width / 3), round(2 * width / 3))
    if not (0 < left < right < width):
        raise ValueError(f"Invalid cuts. Require 0 < X1 < X2 < {width}.")
    edges = (0, left, right, width)
    panels = [strip.crop((a, 0, b, height)) for a, b in zip(edges, edges[1:])]
    if panels[0] == panels[1] or panels[1] == panels[2] or panels[0] == panels[2]:
        raise ValueError("Duplicate panels. Generate three distinct expressions before review.")
    return strip, panels


def _page(hashes, panels):
    def preview(name, label):
        url = f"{name}?v={hashes[name][:12]}"
        return f'<a href="{url}"><img src="{url}" alt="{label}"></a>'

    cards = "".join(
        f'<figure>{preview(name, label)}<figcaption>{label}<span>{image.width} × {image.height}</span></figcaption></figure>'
        for name, label, image in zip(IMAGES[2:], LABELS, panels)
    )
    return f"""<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Review the expression references</title>
<style>
body{{font:16px/1.6 system-ui,sans-serif;color:#172b31;background:#edf2f2;
      max-width:1280px;margin:auto;padding:3vw}}
header{{display:flex;align-items:center;gap:24px}}
header img{{width:120px;max-height:160px;object-fit:contain}}
h1,p,figure{{margin:0}}
h1{{font-size:clamp(21px,3vw,34px)}}
main{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:24px 0}}
figure{{background:#fff;border-radius:12px;overflow:hidden}}
main img{{aspect-ratio:1;object-fit:contain}}
main img,details img{{display:block;width:100%}}
figcaption{{font-weight:650;padding:10px 16px}}
span{{float:right;font-size:14px;font-weight:400;color:#485d61}}
summary{{cursor:pointer;margin:18px 0;color:#12645e}}
@media(max-width:700px){{main{{grid-template-columns:1fr}}header{{gap:10px}}header img{{width:72px}}}}
</style>
<header>{preview("input.png", "Source portrait")}<div>
<h1>Review the expression references</h1>
<p>Compare the face, hair and accessories with the portrait. Check that all three views face forward with matching eye levels and head sizes.</p>
</div></header>
<main>{cards}</main>
<p>Click an image to inspect it at full size. In chat, approve all three expressions together or describe which ones need changes.</p>
<p>The closed-mouth view is the starting reference. Uploading it to Tripo requires separate consent.</p>
<details><summary>View the full sheet</summary>{preview("sheet.png", "Expression sheet")}</details>
<small>Review ID {secrets.token_hex(8)}</small>
</html>"""


def split(job, *, sheet, cuts=None):
    job = Path(job).absolute()
    if not all((job / name).is_file() for name in INPUTS):
        raise ValueError("Run init first.")
    strip, panels = _prepare(sheet, cuts, job / "input.png")
    # Decode and stage the entire set before invalidating a previous approval.
    with tempfile.TemporaryDirectory(dir=job) as tmp:
        temp = Path(tmp)
        (temp / "references").mkdir()
        for name, image in zip(IMAGES[1:], (strip, *panels)):
            image.save(temp / name)
        hashes = {name: _hash(job / name) for name in INPUTS}
        hashes.update({name: _hash(temp / name) for name in IMAGES[1:]})
        (temp / "review.html").write_text(_page(hashes, panels), encoding="utf-8")
        hashes["review.html"] = _hash(temp / "review.html")
        _write(temp / "review.json", hashes)
        (job / "references").mkdir(exist_ok=True)
        (job / "approval.json").unlink(missing_ok=True)
        for name in (*IMAGES[1:], "review.html", "review.json"):
            (temp / name).replace(job / name)
    return _hash(job / "review.json")


def _revision(job):
    try:
        expected = (job / "review.json").read_bytes()
        actual = {name: _hash(job / name) for name in (*IMAGES, "prompt.txt", "review.html")}
        if actual == json.loads(expected):
            return hashlib.sha256(expected).hexdigest()
    except (OSError, ValueError):
        pass
    raise ValueError("Missing or edited references. Run split again and review the new images.")


def approve(job, default, revision):
    """Record an explicit user decision after showing all three images."""
    job = Path(job).absolute()
    current = _revision(job)
    if default != "closed":
        raise ValueError("Only the closed-mouth panel can be the default.")
    if current != revision:
        raise ValueError("Stale review. Show the current images and request approval again.")
    _write(job / "approval.json", {"default": default, "review_sha256": current,
                                  "image_sha256": _hash(job / "references" / f"{default}.png")})
    return require_approval(job)


def require_approval(job):
    """Return the absolute approved reference path, or raise ValueError."""
    job = Path(job).absolute()
    try:
        decision = json.loads((job / "approval.json").read_bytes())
        default = decision["default"]
        if default == "closed" and decision["review_sha256"] == _revision(job):
            path = job / "references" / f"{default}.png"
            if decision["image_sha256"] == _hash(path):
                return path
    except (OSError, KeyError, TypeError, ValueError):
        pass
    raise ValueError("No current user approval. Show review.html and confirm all three references.")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    for name in ("init", "split", "revision", "approve", "verify"):
        parser = commands.add_parser(name)
        parser.add_argument("job", type=Path)
        if name == "init":
            parser.add_argument("--image", required=True, type=Path)
        elif name == "split":
            parser.add_argument("--sheet", type=Path, required=True,
                                help="One horizontal expression sheet ordered smile, closed, open")
            parser.add_argument("--cuts", type=int, nargs=2, metavar=("X1", "X2"))
        elif name == "approve":
            parser.add_argument("--default", required=True, choices=("closed",))
            parser.add_argument("--revision", required=True, help="SHA-256 from split for the reviewed set")
    args = cli.parse_args()
    try:
        if args.action == "init":
            print(init(args.job, args.image))
        elif args.action == "split":
            revision = split(args.job, sheet=args.sheet, cuts=args.cuts)
            print((args.job / "review.html").absolute())
            print(f"Awaiting user review  {revision}")
        elif args.action == "revision":
            print(_revision(args.job))
        elif args.action == "approve":
            print(approve(args.job, args.default, args.revision))
        else:
            print(require_approval(args.job))
    except (OSError, ValueError, ImportError) as error:
        cli.error(str(error))


if __name__ == "__main__":
    main()
