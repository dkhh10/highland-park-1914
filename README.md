# Highland Park 1914: a living digital twin

A browser-based, walkable 3D twin of the Ford Highland Park plant in two historical states
(September 1913, stationary chassis assembly; April 1914, chain-driven moving lines), driven
by a discrete-event simulation whose production numbers must emerge from sourced
operation-level inputs, never from scripted animation.

The project is also a benchmark of how far AI agent teams get on a long, multi-disciplinary
build. It is planned, researched and built by Claude agents under the rules in
[`CLAUDE.md`](CLAUDE.md); a human sets the intent and judges the result.

## Status

Early. Phase 0 (research) is done; Phase 1 (scorer first) is in progress. There is no 3D
world and no running simulation yet. The current state, measured scores and next steps are
always in [`docs/status.md`](docs/status.md).

## Where to look

- [`docs/decisions.md`](docs/decisions.md): decisions, including what the famous "93
  minutes" actually measures (D001).
- [`docs/sources.md`](docs/sources.md): the sources ledger. Every simulation input cites it.
- [`docs/research/`](docs/research/): research on the magneto line, chassis assembly,
  architecture and the metric evidence.
- [`sim/params/`](sim/params/): cited parameter tables (inputs only).
- [`docs/quality_checklist.md`](docs/quality_checklist.md): how the result is scored.
- [`docs/reference/photo_index.md`](docs/reference/photo_index.md): public-domain period
  photographs with estimated camera positions.

## Rights

Reference images in this repository are public domain according to their holders; each
one's origin and status is recorded in `docs/reference/`. Images whose status is not
confirmed are kept out of the repository. No licence has been chosen yet for the code and
text.
