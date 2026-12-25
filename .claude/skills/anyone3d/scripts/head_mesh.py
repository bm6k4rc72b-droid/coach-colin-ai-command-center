"""Shared approval, attempt and GLB handling for optional cloud meshes."""
from contextlib import closing
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import struct
import tempfile
from urllib.parse import urlsplit

from sheet import require_approval


MAX_IMAGE = 20_000_000
MAX_GLB = 1024**3


class MeshError(Exception):
    """Messages safe to print without echoing credentials or signed URLs."""


def approved(job):
    try:
        path = require_approval(job)
    except ValueError as exc:
        raise MeshError("Missing or stale approval. Review the current three expressions first.") from exc
    if path.stat().st_size > MAX_IMAGE:
        raise MeshError("Default PNG exceeds 20 MB. Prepare a smaller version and request review.")
    data = path.read_bytes()
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise MeshError("Expected a PNG from the sheet workflow.")
    return path.name, data, hashlib.sha256(data).hexdigest()


def task_id(value, provider):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", value):
        raise MeshError(f"Missing or invalid {provider} task ID.")
    return value


def save(path, record):
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        staged = Path(tmp) / "state.json"
        staged.write_text(json.dumps(record) + "\n", encoding="utf-8")
        staged.replace(path)


def reserve(state, record):
    job = state.parent
    if any((job / name).exists() for name in ("tripo.json", "meshy.json")):
        raise MeshError("This job already has a cloud attempt. Use fetch or check provider history.")
    try:
        with (job / "mesh-attempt").open("x", encoding="utf-8") as stream:
            stream.write(state.stem + "\n")
        with state.open("x", encoding="utf-8") as stream:
            json.dump(record, stream)
    except FileExistsError:
        raise MeshError("This job already has a cloud attempt. Use fetch or check provider history.") from None


def _validate_glb(path):
    """Reject truncated responses, HTML and models with external file references."""
    size = path.stat().st_size
    with path.open("rb") as stream:
        if size < 28 or stream.read(12) != struct.pack("<4sII", b"glTF", 2, size):
            raise MeshError("Expected a complete GLB 2.0 file.")
        count, kind = struct.unpack("<I4s", stream.read(8))
        if kind != b"JSON" or count % 4 or count > min(size - 28, 32 * 1024**2):
            raise MeshError("Invalid GLB JSON chunk.")
        doc = json.loads(stream.read(count))
        if not isinstance(doc, dict) or not doc.get("meshes") or not doc.get("buffers"):
            raise MeshError("GLB has no mesh or buffers.")
        for key in ("buffers", "images"):
            for item in doc.get(key, []):
                if not isinstance(item, dict) or "uri" in item:
                    raise MeshError("Expected a self-contained GLB with embedded buffers and textures.")
        length, kind = struct.unpack("<I4s", stream.read(8))
        if kind != b"BIN\0" or length % 4 or not length or stream.tell() + length != size:
            raise MeshError("Invalid GLB binary chunk.")


def download(url, job, allowed_host, user_agent=None):
    if not isinstance(url, str):
        raise MeshError("The completed task returned no model URL.")
    link = urlsplit(url)
    host = link.hostname or ""
    if (link.scheme != "https" or link.username is not None or link.port not in (None, 443)
            or not re.fullmatch(r"[A-Za-z0-9.-]+", host)
            or not allowed_host(host)):
        raise MeshError("Unrecognized download host. Check the task and download manually.")
    dest = job / "initial.glb"
    with tempfile.TemporaryDirectory(dir=job) as tmp:
        staged = Path(tmp) / "download.glb"
        # A presigned download never receives the API credential, even on the same domain.
        with closing(http.client.HTTPSConnection(host, timeout=90)) as conn:
            path = link.path + ("?" + link.query if link.query else "")
            if user_agent:
                conn.request("GET", path, headers={"User-Agent": user_agent})
            else:
                conn.request("GET", path)
            response = conn.getresponse()
            if response.status != 200:
                raise MeshError(f"Download failed (HTTP {response.status}). Check the existing task.")
            with staged.open("xb") as out:
                while chunk := response.read(1024**2):
                    if out.tell() + len(chunk) > MAX_GLB:
                        raise MeshError("Download exceeds the 1 GiB local safety limit.")
                    out.write(chunk)
        _validate_glb(staged)
        # Both operations are atomic and refuse to overwrite a concurrent result.
        # Windows rename already has that behavior and works without hard-link rights.
        if os.name == "nt":
            staged.rename(dest)
        else:
            os.link(staged, dest)
    return dest
