# Interface: parameter tables (`sim/params/*.json`)

Status: v0.1, Phase 0. Owner: chief architect. These files are **data, not code**. The
simulation (Phase 1+) loads them unchanged; the sourcing check (checklist 7) validates them.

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

- `kind` (v0.2 adds `fitted`, see D007 d: only in `worker_performance.json`, set only by
  the calibration script, with `source: "CAL-<round>"` and the targets named in `notes`).
  Otherwise: `sourced` (stated in the source), `derived` (arithmetic on sourced **inputs**
  only; show the formula in `notes`), `estimate` (reasoning in `notes`), `gap` (unknown).
- `confidence`: `high` (explicit, unambiguous, legible), `medium` (explicit but ambiguous
  date, scope or OCR), `low` (inferred from a figure, a photo or a secondary source).
- `state`: `A` (September 1913), `B` (April 1914), or `both`. S001 was written through 1914
  and published in 1915; **date every fact**. Many S001 numbers describe mid or late 1914.
  A value from a later date used for State B needs `notes` saying so.
- Ids: `<line>.<state>.<object>.<property>`, lower case, dots, stable once committed.
- Units: keep the source's unit in `value`/`unit`; the loader converts to SI.
