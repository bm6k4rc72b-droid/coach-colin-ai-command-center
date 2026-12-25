# Optional starting mesh from Meshy

Follow the [skill workflow](../SKILL.md) first. Show the three expression crops and obtain approval of the current review with the closed-mouth image as the default. An existing GLB or the local approximation does not need a Meshy account.

## Confirm the upload

Run from the skill directory with the absolute job path in place of `JOB`.

```sh
python scripts/meshy.py plan JOB
```

The plan is offline and needs no API key. Show the user the planned `JOB/references/closed.png`. Explain that Meshy will receive this image and may charge for generation. Check the [API pricing](https://docs.meshy.ai/api/pricing) before asking.

**Wait for separate, explicit consent to send that PNG to Meshy and incur charges.** Reference approval alone does not authorize an upload, nor does consent for another provider. Send only the reviewed closed-mouth PNG; keep the original portrait, sheet and other expressions local.

## Submit and fetch

Set your own `MESHY_API_KEY` in a private local environment. Keep it out of the repository, chat, command arguments and logs. After consent, use the token from the plan, including the `meshy:` prefix and the full image digest.

```sh
python scripts/meshy.py submit JOB --consent-upload-and-charge meshy:IMAGE_SHA256
python scripts/meshy.py fetch JOB --timeout 900
```

The script sends the PNG as a data URI to [Meshy Image to 3D v2](https://docs.meshy.ai/api/v2/image-to-3d). It requests a textured GLB with `latest` geometry and the `meshy-7` texture model. Meshy accepts images up to 20 MB and at least 32 pixels on each side. If the image needs changing, repeat the split and review and get consent for the new image.

## Resume and inspect

- Each job directory allows one API submission attempt across providers. Preserve `JOB/mesh-attempt` and `JOB/meshy.json`; they do not store the key, image bytes or download URL.
- If polling or download is interrupted, run `fetch` again to check the same task using [Meshy Tasks v2](https://docs.meshy.ai/api/v2/tasks). If the submit response was lost, confirm the matching image and task in Meshy task history before running `python scripts/meshy.py fetch JOB --task-id TASK_ID`. If uncertain, stop without resubmitting.
- If the task fails, is canceled or its URLs expire, preserve the record and explain what happened. Do not start a new paid task without asking.
- The downloader refuses redirects and checks for a complete, self-contained GLB before writing `JOB/initial.glb`. It never overwrites an existing file.

Run `python scripts/run.py inspect JOB --mesh JOB/initial.glb`, then continue with the [fitting guide](fitting.md).
