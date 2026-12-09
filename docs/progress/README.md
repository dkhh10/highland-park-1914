# Progress record

Purpose: a comparable record of how the twin evolves, for the retrospective (CLAUDE.md
phase 6) and for later analysis.

- `timeline.jsonl`: one JSON record per milestone: date, commit, label, note, image paths,
  the latest scores file at that point. Records marked `backfilled` were reconstructed on
  2026-12-09 from git history; their images are the development renders of that commit,
  so views differ between them.
- `renders/progress/NN_<label>_<commit>/`: the images. From snapshot 07 on, every snapshot
  holds the same fixed views (matched cameras R001 and R108 in State A, R003 and R004 in
  State B, simulated time 1800 s, colour and 1914-photo mode), so they can be compared
  one to one.
- Take a snapshot with `tools/progress_snapshot.sh "<label>" "<note>"`. The lead takes one
  after every merge that changes what the visitor sees, and at every QA round.
- Other series for analysis: `docs/qa/round-NN.scores.json` (scores per round),
  `docs/qa/calibration-NN.md`, the agent run log in `docs/status.md` (model, effort,
  tokens, duration per run), `docs/decisions.md` (dated decisions), and git history.
