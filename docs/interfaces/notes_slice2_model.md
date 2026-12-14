# Design note: slice-2 model kinds (`stationary_gang`, `carrier`)

**Update (sim v0.6, branch sim-slice2):** `stationary_gang` is implemented, with a scenario
shape that differs from the Phase-1 design below (steps are stations with `crew` and
`carrierTrips`; carriers are a station with `"role": "carrier"` on the floor). The binding
description is docs/interfaces/sim_api.md, section "Proposed v0.6". The `carrier` transport
kind below is still design only.

Status: design only (Phase 1). Author: sim engineer. Not implemented in sim v0.1; the loader
rejects both kinds with "designed but not implemented". The scenario shapes are declared in
`sim/src/model/slice2.ts` so data can be prepared now. Nothing here is a parameter value.

## What the engine already gives slice 2

- Job holders with phases (`work`, `done` = blocked, `idle` = starved, `wait_part`, `rest`)
  and per-station worker-time accounting from change logs. Every KPI of D001 (labour per
  unit with idle time included, throughput, interval, lead time, WIP, Little's law,
  conservation ledgers) is computed from these logs and needs no change.
- Parts buffers with supply, consumption per station (`consumes`) and `wait_part`.
- `paced_chain` with work zones and line-stop / pass-on / follow policies, several
  transports per scenario (State B has three chassis lines: three `paced_chain` entries,
  `intervalPerLineS` reports each).
- Worker pools and `setWorkers`.

## `stationary_gang` (State A chassis, 1913)

Facts (chassis_A.json): 2 rows x 50 locations, 12 ft centres, 600 ft rows; 250 assemblers +
80 carriers (August 1913, scored, D001) or 500 + 100 (September preset); four-step sequence
(axles, frame on axles, wheels, remaining components). Gaps: how assemblers were organised,
the operation split, operation times, walking distances.

Model:
- `locations` fixed places, each holding at most one chassis from "frame laid" (D001
  boundary start) to "removed" (boundary end). A unit is created at a location when the
  location is free and the base parts are there.
- `gangs`: each gang (a team of men, `workers` param) owns an ordered list of operations.
  The unit's operations have a precedence order (the op `seq`). Route
  `sequential_locations`: a gang walks along the row and does its operations on the next
  chassis whose preceding operations are done; walking time = distance / `walkSpeed`
  (`worker.state` = `walk`). This is the "gangs move from chassis to chassis" reading,
  which S001 does NOT state (chassis_A.json gaps); the alternative, one gang building a
  whole chassis at a fixed location, is route `fixed_location` (a team bench). The
  organisation is a decision for a D-entry before the first chassis run (D003 d).
- Station rows in the KPI report: one row per gang (utilisation, walk share) and per
  location (occupancy), so the bottleneck rule applies to gangs.
- Release `on_completion`: the finished chassis is driven or pushed off (op 05), the
  location becomes free, the next frame is laid.

## `carrier` (component carriers, State A; stock delivery elsewhere)

- A pool of men (`workers` param) counted in the line's labour (D001 counts carriers).
- Each served parts buffer has a reorder point (param). When the level falls to it, a
  carrier request is queued (FIFO, deterministic). A free carrier walks from `from` to the
  buffer (`distance` / `walkSpeed`), delivers `loadPerTrip` (bounded by capacity), walks
  back. States: `walk`, `carry`, `idle`.
- Conservation: parts leave the stock buffer when picked up and arrive at the location
  buffer on delivery; parts "in transit" are a third ledger term
  (arrived = consumed + in buffers + in transit).

## Also needed in slice 2/3 (not in v0.1)

- **Line output into a buffer** (`exit: {buffer}`) so a sub-assembly line (frame side line,
  ops 1-2; motors; magnetos) feeds the main line's entry buffer; the unit becomes a part.
  Today a completed unit leaves the model.
- **Off-line operations after the chain** (John R street ops 101-107): a short `hand_slide`
  or driven track fed by the chain exit, same output mechanism.
- **Breaks inside a shift** (State B schedule has an unpaid stop mid-shift): today the time
  axis is continuous working time and breaks are not simulated.
- **Per-station parts presentation for the chassis** (parts per op are known from S001).
