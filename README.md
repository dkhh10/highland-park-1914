# Highland Park 1914: a living digital twin

A browser-based, walkable 3D twin of the Ford Highland Park plant in two historical states
(September 1913, stationary chassis assembly; April 1914, chain-driven moving lines), driven
by a discrete-event simulation whose production numbers must emerge from sourced
operation-level inputs, never from scripted animation.

The project is also a benchmark of how far AI agent teams get on a long, multi-disciplinary
build. It is planned, researched and built by Claude agents under the rules in
[`CLAUDE.md`](CLAUDE.md); a human sets the intent and judges the result.

## Status

January 2027. The plant can be walked in the browser in both years, and a guided story of a little
over two minutes runs in it: a letter from the wife of a Ford worker, the change from 1913 to 1914,
and what it did to the work. The story is also being released as a film.

What holds and what does not:

- Men, cars and parts move as the simulation has them. Some scenes are staged (the supper table, the
  rope trial, the gate) and the story's own notes say so.
- **The simulated chassis lines do not reproduce the historical jump in output.** The prediction for
  them, made without tuning, failed its test (2.9 of 100, 60 needed). The figures in the film are
  historical ones from sources, not results of the simulation.
- Next to period photographs the pictures are still easily told apart.

Scores, open points and next steps: [`docs/status.md`](docs/status.md).

## Run it

Node and a browser with WebGPU (built and tested with Chrome on an Apple-silicon Mac only):

```
npm install
npx tsx tools/stage_bake.ts
npx vite build -c world/stage/vite.config.ts
npx vite preview -c world/stage/vite.config.ts      # then open the address it prints, with ?story=1
```

## Where to look

- [`docs/decisions.md`](docs/decisions.md): decisions, including what the famous "93
  minutes" actually measures (D001).
- [`docs/sources.md`](docs/sources.md): the sources ledger. Every simulation input cites it.
- [`docs/research/`](docs/research/): research on the magneto line, chassis assembly,
  architecture and the metric evidence.
- [`sim/params/`](sim/params/): cited parameter tables (inputs only).
- [`docs/showpiece/script.md`](docs/showpiece/script.md): the story, row by row;
  [`docs/showpiece/credits.md`](docs/showpiece/credits.md): credits and licences of everything seen and heard.
- [`docs/quality_checklist.md`](docs/quality_checklist.md): how the result is scored.
- [`docs/reference/photo_index.md`](docs/reference/photo_index.md): public-domain period
  photographs with estimated camera positions.

## Licence and rights

- **Code** (`sim/`, `scorer/`, `world/`, `ui/`, scripts, configuration): MIT, see
  [`LICENSE`](LICENSE).
- **Third-party assets** of the walkthrough and the film: see
  [`docs/showpiece/credits.md`](docs/showpiece/credits.md).
- **Text, research, data tables and original 3D assets** (`docs/`, `sim/params/`,
  `assets/`, `renders/`): Creative Commons Attribution 4.0 International, see
  [`LICENSE-CC-BY-4.0.txt`](LICENSE-CC-BY-4.0.txt).
- **Historical reference material** (`docs/reference/`: period photographs, plans and the
  OCR text of the 1915 book): public domain according to its holders, not relicensed here.
  Origin and status of each item are recorded in that folder. Images whose status is not
  confirmed are kept out of the repository.
- Quotations from copyrighted works in the research files are short and cited; they remain
  the property of their authors.
