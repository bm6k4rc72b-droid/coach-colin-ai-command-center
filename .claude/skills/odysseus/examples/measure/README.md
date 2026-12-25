# Sample numbers for measure.mjs

Made-up numbers for a made-up history channel, shaped like real YouTube Studio exports, so you can try the commands before you have your own. Don't read anything into the numbers themselves.

```sh
node scripts/measure.mjs --read examples/measure/table.csv
node scripts/measure.mjs --retention examples/measure/retention.csv --seconds 120
node scripts/measure.mjs --log examples/measure/experiments.csv
```

- `table.csv`: ten videos with the columns of Studio's Advanced mode export (`Table data.csv`), including its Total row.
- `retention.csv`: one video's audience retention by percent of the video.
- `experiments.csv`: a log of changes, one per video, made with `measure.mjs --log new`.
