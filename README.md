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

## Licence and rights

- **Code** (`sim/`, `scorer/`, `world/`, `ui/`, scripts, configuration): MIT, see
  [`LICENSE`](LICENSE).
- **Text, research, data tables and original 3D assets** (`docs/`, `sim/params/`,
  `assets/`, `renders/`): Creative Commons Attribution 4.0 International, see
  [`LICENSE-CC-BY-4.0.txt`](LICENSE-CC-BY-4.0.txt).
- **Historical reference material** (`docs/reference/`: period photographs, plans and the
  OCR text of the 1915 book): public domain according to its holders, not relicensed here.
  Origin and status of each item are recorded in that folder. Images whose status is not
  confirmed are kept out of the repository.
- Quotations from copyrighted works in the research files are short and cited; they remain
  the property of their authors.
