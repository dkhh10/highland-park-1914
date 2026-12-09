# Design note: `addSegment` / `removeSegment`

Status: **implemented in sim v0.4 (2026-12-09)**; the interface is `sim_api.md` section 3a.
This note is kept as the design record. The chief architect's rulings that settled the open
points below: a segment is a contiguous stretch of one transport between two positions with
the work positions it carries (readings a and b together; c, kind conversion, out of scope);
geometry lives in the state and `layout()` is state-dependent with a geometry version;
removal goes through `closing` (option 3 below) and never removes units on the stretch; an
original segment is removed only with a named `takeOver` station. Implemented for
`paced_chain` and `hand_slide`. What the implementation added beyond this note: per-unit
routing versions (so operations moved between positions are done exactly once per unit), a
closing chain stretch closes the line entry until every unit has passed its end, a closing
hand-slide segment admits only units created before it began closing (so it empties in line
order without a deadlock on units that predate it), and one closing at a time per transport.

The text below is the pre-implementation note of the same day (sim v0.3).

## Why not in this block

1. **What a "segment" is has not been decided.** CLAUDE.md capability 4 says "conveyor
   segments", check 5 says "add and remove a conveyor segment" and the KPI panel must react
   within 2 simulated minutes. Three readings fit, with very different code:
   (a) *length*: a stretch of conveyor inserted into or taken out of a line, with no man
   (changes WIP and lead time, not throughput); (b) *position*: one more or one fewer work
   position with its man and a share of the operations (moves the bottleneck, but needs a
   rule to split operations, and State B station operations are aggregates with no atoms in
   the sim); (c) *kind*: a stretch converted from hand slide to chain (the 1913-14 story
   itself, but a new transport topology at run time).
2. **Geometry is in the immutable `Model`, not in the state.** Station zone positions
   (`StationDef.atM`) and line length (`TransportDef.lengthM`) are read from the model by the
   runtime, the views and the KPI code. Any segment command has to move them into `SimState`
   so that `snapshot()` / `restore()` and `stateHash()` cover them. That refactor touches every
   reader of `atM` / `lengthM` and the parity plan, and it should be made once, for the chosen
   reading.
3. **Removal on a running chain has no physical answer yet** (see below).

## What is solved (reading a, `paced_chain`)

Spec: `addSegment {transportId, afterStationId | null, lengthM}` inserts conveyor of
`lengthM` at the end of that station's zone (null = at the entry, before the first zone),
so no zone is cut. Effect, at time `now`, with `x` the insertion point in line coordinates
and `k` the station it follows:

- Model geometry in the state: `lengthM += L`; `atM += L` for every station after `k`.
- Units on the chain (entry odometer `e`, distance `d = odo - e`):
  - `d < x` (not yet at the insertion point): every pending trigger of a station after `k`
    (`zin`, `zend`, `zout`) and the `exit` trigger move by `+L` (re-inserted, sorted by
    `(o, q)` as now). Triggers of station `k` and earlier do not move: the follow tolerance
    of station `k` is measured from its own zone end, which did not move.
  - `d >= x`: no trigger moves (the new conveyor is behind the unit; its distance to every
    downstream station is unchanged). Its line position becomes `d + L`, which `view()`
    already derives from `exit.o - lengthM`.
- Future units get their triggers from the new geometry in the `slot` handler.
- Deterministic (no random draw, order of re-insertion by unit id), conservation-safe (no
  unit created, removed or moved between places), and line_stop holds are keyed by
  `(station, unit)` and are unaffected.

## What needs a decision

- **Removal on a chain with units on it.** The removed stretch always carries units (one per
  pitch). Options: (1) refuse unless the stretch is empty (it never is while the chain runs:
  useless); (2) the units on the stretch are set back to its start (they jump; conservation
  holds, but it is not physical, and trigger shifts then differ per unit, including
  upstream `zout` triggers that lie inside the stretch); (3) "closing": the stretch stops
  accepting units at its entry and is removed once it has emptied, while the chain keeps
  running (physical, but the closed stretch has to become a hand transfer or the units
  behind it wait: a new behaviour to model). Proposal: (3) for realism, or (2) if the UI only
  needs the inverse of an add; only segments added by `addSegment` can be removed in either
  case.
- **Hand slide.** The sim has no along-line geometry for `hand_slide`; one extra stretch of
  rail between two men is one more waiting place, i.e. +1 on the WIP buffer between them
  (`setBufferCapacity` already does that; a segment would add the drawn rail and an id).
  Where two men have no WIP buffer between them a buffer must be created at run time, which
  again needs model data in the state.
- **Interface.** `layout()` is documented as static. With segments it must either become a
  function of the state (with a `geometryVersion` in `view()` so a renderer knows to re-read
  it) or `view()` must carry the live `lengthM` and zones. Proposal: the former, plus
  `view().segments[] = {id, transport, afterStation, lengthM, addedT}`; `command.applied`
  already carries the arguments (v0.3).

## Estimate

Reading (a) for `paced_chain` add plus removal option (2), hand slide via the WIP place, the
geometry-in-state refactor, tests (conservation at every step around the command, Little's law
over a window containing it, determinism with snapshot/restore across it, browser parity with a
segment in the plan) and the interface update: about one focused work block for the sim engineer.
Runs that never add a segment can keep their state hashes if the geometry is stored in the
state only from the first segment on.
