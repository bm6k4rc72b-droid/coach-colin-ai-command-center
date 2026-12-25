"""Optional Meshy API v2 adapter. Plan offline, submit once with consent, resume by task ID."""
import argparse
import base64
from contextlib import closing
import http.client
import json
import os
from pathlib import Path
import time

from head_mesh import MeshError, approved, download, reserve, save, task_id as checked_task_id


API = "api.meshy.ai"
MODEL = "latest"
TEXTURE_MODEL = "meshy-7"
USER_AGENT = "Anyone3D/1.0"
TASK_TYPE = "image-to-3d"
MAX_REPLY = 32 * 1024**2


def _key():
    key = os.environ.get("MESHY_API_KEY", "").strip()
    if not key or not key.isascii() or not key.isprintable():
        raise MeshError("Set MESHY_API_KEY privately in the local environment.")
    return key


def _request(path, payload=None, timeout=60):
    headers = {"Authorization": "Bearer " + _key(), "User-Agent": USER_AGENT}
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload).encode()
    with closing(http.client.HTTPSConnection(API, timeout=timeout)) as conn:
        conn.request("POST" if payload is not None else "GET", "/openapi/v2/" + path, body, headers)
        response = conn.getresponse()
        if not 200 <= response.status < 300:
            raise MeshError(f"Meshy request failed (HTTP {response.status}).")
        retry = response.getheader("Retry-After") or ""
        raw = response.read(MAX_REPLY + 1)
    if len(raw) > MAX_REPLY:
        raise MeshError("Meshy response exceeds the local size limit.")
    info = json.loads(raw)
    if not isinstance(info, dict):
        raise MeshError("Meshy returned an invalid response.")
    return info, int(retry) if retry.isascii() and retry.isdigit() else 5


def _consent(digest):
    return "meshy:" + digest


def submit(job, consent):
    name, png, digest = approved(job)
    if consent != _consent(digest):
        raise MeshError("Consent does not match Meshy and the current default image. Review plan again.")
    if (job / "initial.glb").exists():
        raise MeshError("A local initial.glb already exists.")
    _key()
    state = job / "meshy.json"
    record = {"image": name, "sha256": digest, "model": MODEL, "phase": "submitting"}
    reserve(state, record)
    options = {"image_url": "data:image/png;base64," + base64.b64encode(png).decode("ascii"),
               "ai_model": MODEL, "should_texture": True, "texture_model": TEXTURE_MODEL,
               "target_formats": ["glb"]}
    created, _ = _request(TASK_TYPE, options)
    if created.get("type") != TASK_TYPE:
        raise MeshError("Meshy returned a mismatched task type. Check Meshy task history.")
    record.update(phase="submitted", task_id=checked_task_id(created.get("id"), "Meshy"))
    save(state, record)
    return record["task_id"]


def fetch(job, timeout=900, task_id=None):
    name, _, digest = approved(job)
    state = job / "meshy.json"
    if not state.is_file():
        raise MeshError("No Meshy submission record for this job.")
    record = json.loads(state.read_bytes())
    if record.get("image") != name or record.get("sha256") != digest:
        raise MeshError("The approved default differs from the submitted image.")
    if (job / "initial.glb").exists():
        raise MeshError("The existing initial.glb will not be overwritten.")
    if task_id and (record.get("phase") != "submitting" or record.get("task_id")):
        raise MeshError("Manual task ID recovery is only for a lost submit response.")
    current = checked_task_id(task_id or record.get("task_id"), "Meshy")
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        info, retry = _request("tasks/" + current, timeout=min(30, max(1, end - time.monotonic())))
        if info.get("id") != current or info.get("type") != TASK_TYPE:
            raise MeshError("Mismatched task ID or type.")
        if task_id:
            record.update(phase="submitted", task_id=current)
            save(state, record)
            task_id = None
        status = info.get("status")
        if status == "SUCCEEDED":
            expiry = info.get("expires_at")
            if isinstance(expiry, int) and expiry <= time.time() * 1000:
                raise MeshError("The Meshy task's files have expired.")
            urls = (info.get("output") or {}).get("model_urls") or {}
            return download(urls.get("glb"), job, lambda host: host == "assets.meshy.ai", USER_AGENT)
        if status in ("FAILED", "CANCELED"):
            raise MeshError(f"Meshy task ended with status {status}. Check the existing task.")
        if status not in ("PENDING", "IN_PROGRESS"):
            raise MeshError("Meshy returned an unknown task status. Check the existing task.")
        time.sleep(max(0, min(retry, end - time.monotonic())))
    raise MeshError("Polling timed out. Run fetch again to resume the same task.")


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    for name in ("plan", "submit", "fetch"):
        sub = commands.add_parser(name)
        sub.add_argument("job", type=Path)
        if name == "submit":
            sub.add_argument("--consent-upload-and-charge", required=True, metavar="MESHY:IMAGE_SHA256")
        if name == "fetch":
            sub.add_argument("--timeout", default=900, type=int, help="Polling time in seconds")
            sub.add_argument("--task-id", help="Recover a lost submit response from verified task history")
    args = cli.parse_args(argv)
    try:
        if args.action == "plan":
            name, png, digest = approved(args.job)
            print(f"Meshy {MODEL} | {name} | {len(png)} bytes | consent token {_consent(digest)}")
            print("Offline plan only. Uploading this face to Meshy and creating a model may incur fees.")
        elif args.action == "submit":
            print("Task", submit(args.job, args.consent_upload_and_charge))
        else:
            if not 1 <= args.timeout <= 3600:
                raise MeshError("Choose a polling timeout between 1 and 3600 seconds.")
            print(fetch(args.job, args.timeout, args.task_id))
    except MeshError as error:
        cli.error(str(error))
    except (OSError, ValueError, TypeError, AttributeError, http.client.HTTPException):
        cli.error("Check the approved image, job files and network. If a submit was interrupted, "
                  "consult Meshy task history before doing anything else.")


if __name__ == "__main__":
    main()
