"""Optional Tripo V3 adapter. Plan offline, submit once with consent, resume by task ID."""
import argparse
from contextlib import closing
import http.client
import json
import os
from pathlib import Path
import secrets
import time

from head_mesh import MeshError as TripoError
from head_mesh import approved, download, reserve, save, task_id as checked_task_id


API = "openapi.tripo3d.ai"
MODEL = "v3.1-20260211"
MAX_REPLY = 1024**2


def _key():
    key = os.environ.get("TRIPO_API_KEY", "").strip()
    if not key or not key.isascii() or not key.isprintable():
        raise TripoError("Set TRIPO_API_KEY privately in the local environment.")
    return key


def _request(path, payload=None, content_type="application/json", timeout=60):
    headers = {"Authorization": "Bearer " + _key()}
    if payload is not None:
        headers["Content-Type"] = content_type
    # No redirects or transport-level POST retries. Never log the response body.
    with closing(http.client.HTTPSConnection(API, timeout=timeout)) as conn:
        conn.request("POST" if payload is not None else "GET", "/v3/" + path, payload, headers)
        response = conn.getresponse()
        if not 200 <= response.status < 300:
            raise TripoError(f"Tripo request failed (HTTP {response.status}).")
        reply = json.loads(response.read(MAX_REPLY + 1))
    if not isinstance(reply, dict) or reply.get("code") != 0 or not isinstance(reply.get("data"), dict):
        raise TripoError("Tripo did not return a successful API response.")
    return reply["data"]


def submit(job, consent):
    name, png, digest = approved(job)
    if consent != digest:
        raise TripoError("Consent does not match the current default image. Review plan again.")
    if (job / "initial.glb").exists():
        raise TripoError("A local initial.glb already exists.")
    _key()
    state = job / "tripo.json"
    record = {"image": name, "sha256": digest, "model": MODEL, "phase": "uploading"}
    reserve(state, record)

    boundary = secrets.token_hex(24)
    payload = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; '
               'filename="head.png"\r\nContent-Type: image/png\r\n\r\n').encode()
    payload += png + f"\r\n--{boundary}--\r\n".encode()
    uploaded = _request("files", payload, "multipart/form-data; boundary=" + boundary)
    token = uploaded.get("file_token")
    if not isinstance(token, str) or not token:
        raise TripoError("Upload returned no file token. Generation was not requested.")
    options = {"input": token, "model": MODEL, "texture": True, "pbr": True,
               "orientation": "align_image", "texture_alignment": "original_image",
               "enable_image_autofix": False}
    # If the connection drops after the server accepted our POST, never resubmit.
    record["phase"] = "submitting"
    save(state, record)
    created = _request("generation/image-to-model", json.dumps(options).encode())
    record.update(phase="submitted", task_id=checked_task_id(created.get("task_id"), "Tripo"))
    save(state, record)
    return record["task_id"]


def fetch(job, timeout=900, task_id=None):
    name, _, digest = approved(job)
    state = job / "tripo.json"
    if not state.is_file():
        raise TripoError("No Tripo submission record for this job.")
    record = json.loads(state.read_bytes())
    if record.get("image") != name or record.get("sha256") != digest:
        raise TripoError("The approved default differs from the submitted image.")
    if (job / "initial.glb").exists():
        raise TripoError("The existing initial.glb will not be overwritten.")
    if task_id and (record.get("phase") != "submitting" or record.get("task_id")):
        raise TripoError("Manual task ID recovery is only for a lost submit response.")
    current = checked_task_id(task_id or record.get("task_id"), "Tripo")
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        info = _request("tasks/" + current, timeout=min(30, max(1, end - time.monotonic())))
        if info.get("task_id") != current or info.get("type") != "image_to_model":
            raise TripoError("Mismatched task ID or type.")
        if task_id:
            record.update(task_id=current, phase="submitted")
            save(state, record)
            task_id = None
        status = info.get("status")
        if info.get("files_expired") or status in ("failed", "cancelled", "expired", "banned"):
            raise TripoError("Tripo task failed, was cancelled or expired. Check the existing task.")
        if status == "success":
            output = info.get("output") or {}
            return download(output.get("model_url"), job, lambda host: host.endswith(
                (".tripo3d.ai", ".amazonaws.com", ".cloudfront.net", ".aliyuncs.com")))
        time.sleep(max(0, min(5, end - time.monotonic())))
    raise TripoError("Polling timed out. Run fetch again to resume the same task.")


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    for name in ("plan", "submit", "fetch"):
        sub = commands.add_parser(name)
        sub.add_argument("job", type=Path)
        if name == "submit":
            sub.add_argument("--consent-upload-and-charge", required=True, metavar="IMAGE_SHA256")
        if name == "fetch":
            sub.add_argument("--timeout", default=900, type=int, help="Polling time in seconds")
            sub.add_argument("--task-id", help="Recover a lost submit response from verified task history")
    args = cli.parse_args(argv)
    try:
        if args.action == "plan":
            name, png, digest = approved(args.job)
            print(f"Tripo {MODEL} | {name} | {len(png)} bytes | SHA-256 {digest}")
            print("Offline plan only. Uploading this face to Tripo and creating a model may incur fees.")
        elif args.action == "submit":
            print("Task", submit(args.job, args.consent_upload_and_charge))
        else:
            if not 1 <= args.timeout <= 3600:
                raise TripoError("Choose a polling timeout between 1 and 3600 seconds.")
            print(fetch(args.job, args.timeout, args.task_id))
    except TripoError as error:
        cli.error(str(error))
    except (OSError, ValueError, TypeError, AttributeError, http.client.HTTPException):
        # Do not expose provider responses, signed URLs or request headers.
        cli.error("Check the approved image, job files and network. If a submit was interrupted, "
                  "consult Tripo history before doing anything else.")


if __name__ == "__main__":
    main()
