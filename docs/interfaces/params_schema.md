# Interface: parameter tables (`sim/params/*.json`)

Status: v0.2 (v0.1 was Phase 0). Owner: chief architect. These files are **data, not
code**. The simulation (Phase 1+) loads them unchanged; the sourcing check (checklist 7)
validates them. v0.2 adds kind `fitted` and the `CAL-NN` source (section "Fitted values"),
and records how the loader reads tables (section "How the loader reads a table"). Both
`"schema": "params/0.1"` and `"params/0.2"` are accepted; a table with a `fitted` entry
declares `params/0.2`.

## Hard rules

1. **Inputs only.** A parameter is an operation-level fact: an operation and its sequence,
   an operation time, men at a station, a line length, a conveyor speed, a work spacing, a
   buffer size, a walking distance, working hours. **Never** put an output of the line here
   (units per hour or day, labour minutes per unit, cars per shift, time "per car").
   Outputs found in sources go to `docs/research/kpi_evidence.md` with the same citation
   fields. If a source gives only an output and no inputs, record that as a gap.
2. **No back-solving.** Never derive an input from an output (for example "132 per hour with
   18 men, so each operation takes ..."). If no direct source exists, the value is an
   `estimate` with independent reasoning (comparable operations, physical limits, another
   source), and the reasoning must not use the KPI of the line being modelled.
3. **Every value is cited.** Source id resolves in `docs/sources.md`. Locator = printed page
   AND scan leaf (S001: leaf is roughly printed page + 23; verify per page). Quotes are
   checked against the page image when OCR is doubtful; mark `ocr_verified: true` only if
   you looked at the image.

## File shape

```json
{
  "schema": "params/0.1",
  "line": "magneto",
  "state": "A",
  "as_of": "1913-09",
  "summary": "one paragraph: what this line is, where in the plant, what flows in and out",
  "params": [
    {
      "id": "magneto.B.conveyor.speed",
      "value": 0,
      "unit": "in/min",
      "kind": "sourced",
      "source": "S001",
      "locator": "p.112 (leaf 135)",
      "quote": "exact words from the source, <= 40 words",
      "ocr_verified": true,
      "confidence": "high",
      "applies_from": "1913-05",
      "applies_to": null,
      "notes": "ambiguities, alternative readings, unit conversions"
    }
  ],
  "operations": [
    {
      "op_id": "magneto.op01",
      "seq": 1,
      "name": "short name",
      "description": "what the worker does, tools, parts added",
      "station": "position on the line or bench",
      "workers": {"value": 1, "kind": "sourced", "source": "S001", "locator": "", "quote": "", "confidence": "high"},
      "time_s": {"value": null, "kind": "gap", "source": null, "locator": "", "quote": "", "confidence": null},
      "parts_in": ["part names consumed"],
      "notes": ""
    }
  ],
  "gaps": ["inputs the sim will need that no source gives; say what was searched"]
}
```

- `kind` (v0.2 adds `fitted`, see D007 d and the section "Fitted values" below: only in
  `worker_performance.json`, set only by the calibration script, with `source: "CAL-NN"`
  and the targets named in `notes`). Otherwise: `sourced` (stated in the source), `derived` (arithmetic on sourced **inputs**
  only; show the formula in `notes`), `estimate` (reasoning in `notes`), `gap` (unknown).
- `confidence`: `high` (explicit, unambiguous, legible), `medium` (explicit but ambiguous
  date, scope or OCR), `low` (inferred from a figure, a photo or a secondary source).
- `state`: `A` (September 1913), `B` (April 1914), or `both`. S001 was written through 1914
  and published in 1915; **date every fact**. Many S001 numbers describe mid or late 1914.
  A value from a later date used for State B needs `notes` saying so.
- Ids: `<line>.<state>.<object>.<property>`, lower case, dots, stable once committed.
- Units: keep the source's unit in `value`/`unit`; the loader converts to SI.

## Fitted values (v0.2, D007 d, D008)

- Kind `fitted` is allowed only in `sim/params/worker_performance.json`, a table with
  `"line": "worker"`. The loader rejects a fitted entry in any other table; the leakage scan
  (check 7) also reports a fitted value outside that file or without a `CAL-NN` source.
- Only `scorer/calibrate.ts` writes fitted values, only on magneto (slice 1) targets.
- `source` is the calibration run, `"CAL-NN"`; `locator` is its report,
  `docs/qa/calibration-NN.md`. `CAL-NN` resolves in check 7 if and only if that report
  exists; it is not an entry in `docs/sources.md`.
- `notes` name the calibration commit, the targets used, seeds, search, bounds and, when a
  fitted value sits on a bound, the words `BOUND HIT: ...` (written by the script).
- A calibration run is treated as **not converged** when its notes say `BOUND HIT` or a
  D-entry in `docs/decisions.md` names the run with the words "not converged" (D008 does so
  for CAL-02). The round report then carries a warning in its header naming the fitted
  values and the scenarios that use them. This flag is information; it changes no score.

## How the loader reads a table (`sim/src/load/params.ts`, `scenario.ts`)

- All tables a scenario lists in `paramTables` are indexed together; an id defined twice
  is a load error.
- Operation fields are addressable as parameters: `<op_id>.time_s` (unit `s`) and
  `<op_id>.workers` (unit `men`). A scenario station that lists an operation id uses its
  `time_s` implicitly.
- A referenced parameter must have a finite numeric `value` and a kind other than `gap`;
  otherwise the scenario does not load and the error names the id. Unreferenced gaps are
  fine.
- Units the loader converts (the list is in `sim/src/load/units.ts`): length `in`, `ft`,
  `m`, `mm`; time `ms`, `s`, `min`, `h`; speed `in/min`, `ft/min`, `m/min`, `m/s`; mass
  `lb`, `kg`; ratio `factor`, `share`, `ratio`, `%`; counts `men`, `workers`, `lines`,
  `locations`, `operations`, `shifts`, `units`, `pieces`, `count`, `presses`, `braces`,
  `stations`, `flywheels`, and one descriptive unit used verbatim in the magneto tables,
  `flywheels between adjacent men`. A unit outside this list, or of the wrong dimension
  for where it is used, is a load error. (Recommendation, not yet enforced: keep count
  units to the short list and move descriptions to `notes`; see `sim_api.md` section 10.)
