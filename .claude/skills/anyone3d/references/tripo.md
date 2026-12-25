# Optional starting mesh from Tripo

Follow the [skill workflow](../SKILL.md) first. For each new portrait, use `JOB/prompt.txt` to generate one sheet. Split it from left to right into **smile, closed mouth, open mouth**. Show all three images and wait for explicit approval of the current revision with the closed mouth as the default.

After approval, use an existing GLB of the subject if available. If you only have a photo, **Tripo is optional, but we strongly recommend it for better results.** Tripo can supply the initial geometry and materials. Blender still handles [fitting, the lip seam and expressions](fitting.md).

## Confirm the upload

Run from the skill directory with the absolute job path in place of `JOB`.

```sh
python scripts/tripo.py plan JOB
```

The plan reads local files only. Show the user the planned `JOB/references/closed.png`. Check that the lips meet along a clear seam and that the full hairline, crown and chin are visible. Explain that Tripo will receive this face image and may charge for the job. Check the [API pricing](https://developers.tripo3d.ai/en/pricing) or the Studio checkout for the selected service.

**Wait for separate, explicit consent to send this image and incur any charges.** Reference approval alone does not authorize an upload. Without consent, keep the job offline and use an existing GLB or the local approximation. With consent, choose one of the following routes.

## Tripo Studio

Use single-image modeling in [Tripo Studio](https://studio.tripo3d.ai/). Send only the closed-mouth PNG from the plan. Keep the source portrait, full sheet and other expressions local. Retain textures and PBR materials, and align the model to the reference orientation. Export binary glTF with embedded textures to `JOB/initial.glb`. If the path is occupied, check the existing file’s origin and preserve it.

## Tripo API

Set `TRIPO_API_KEY` in a private local environment. Keep it out of the repository, chat, command arguments and logs. After consent, replace `IMAGE_SHA256` with the full 64-character digest from `plan`. This digest checks which image will be sent.

```sh
python scripts/tripo.py submit JOB --consent-upload-and-charge IMAGE_SHA256
python scripts/tripo.py fetch JOB --timeout 900
```

The script uses the Tripo V3 [file upload](https://developers.tripo3d.ai/en/docs/files) and [image-to-model](https://developers.tripo3d.ai/en/docs/generation-image-to-model/standard) endpoints. It requests `v3.1-20260211` with textures, PBR, the reference orientation and original image colors. Automatic image correction is disabled. The script limits uploads to 20 MB. If needed, prepare a smaller sheet, repeat the split and review, and obtain consent for the new image.

## Resume a task

- Each job directory allows one API submission attempt across providers. Preserve `JOB/mesh-attempt` and `JOB/tripo.json`. The latter records the image digest, phase and task ID without saving the upload token, API key or signed download URL.
- `fetch` uses GET to [check the same task](https://developers.tripo3d.ai/en/docs/task-query) and download the result. After a polling timeout or interrupted download, repeat `fetch`. Back up results promptly because download links can expire.
- If the submission response was lost and the phase is `submitting` without a task ID, match the image and task in Tripo history. Only after confirming the match, run `python scripts/tripo.py fetch JOB --task-id TASK_ID`. If the match is uncertain, stop without resubmitting.
- The `uploading` phase means the generation request has not yet been sent. If the task fails, expires or is canceled, preserve the record, explain what happened and ask before starting a new task.
- The downloader accepts HTTPS on supported storage hosts and refuses redirects. It checks the GLB container, embedded resources and a 1 GiB local size limit before creating `initial.glb`. It preserves existing files. For unsupported hosts or formats, export the GLB manually from the same task.

After either route, run `python scripts/run.py inspect JOB --mesh JOB/initial.glb` and continue with the [fitting guide](fitting.md).

Run `python tests/test_tripo.py -v` for an offline test. It simulates upload, task creation, polling and download in memory without making paid requests.
