# Interface: simulation core (`sim/`)

Status: v0.4 (2026-12-09; v0.3 and v0.2 Phase 2, v0.1 Phase 1). Owner: chief architect.
Change it only through the lead. Consumers: scorer (Node), Web Worker host (browser), 3D
world, UI.

## Proposed v0.6: slice 2, chassis (implemented by the sim engineer; pending the lead's acceptance)

Implemented in `sim/src` on branch `sim-slice2` for `sim/scenarios/slice2/` (`chassis_A`,
`chassis_A_sep1913`, `chassis_B`); v0.6.1 (branch `sim-slice2-inputs`) replaces the floor's
one-man carrier trips by truck rounds and implements `setWorkers` on a floor. Every addition is optional: a scenario without it runs
exactly as before. Measured: magneto `stateHash()`, KPI report, event stream, `layout()`
and `view()` are hash-identical to `main` for `magneto_A`, `magneto_B_early`, `magneto_B`,
seeds 1 and 2, two shifts. `simstate/0.3`, `layout/0.2`, `view/0.2` keep their names: every
new field is optional and absent for v0.5 scenarios.

**Scenario additions.**
- `transport.kind: "stationary_gang"` (one per scenario): a floor of fixed locations.
  Fields (all `{"param"}`): `rows`, `locationsPerRow`, `locationSpacing` (length),
  `walkSpeed` (speed, unloaded), `source: {at, offset}` (lengths: where the truck rounds
  load, metres along every row, and the walk across from there to the row's aisle);
  `components: [{id, step, truckLoad, truckGang, load, drop, basis?}]` (v0.6.1: `step` = the
  id of the floor station that needs it, one unit per chassis; `truckLoad` units per round,
  `truckGang` carriers per round, `load` / `drop` elapsed times per unit); `entry` as for
  other lines; optional `basis`. Its work stations are the *steps* in the order a unit gets
  them; each has exactly one operation and `crew` (men per gang), `maxEffectiveMen`. Gangs =
  `workers / crew` (at least one), men left over join the first gangs. At most one station
  with `"role": "carrier"` (no `ops`; `loadedSpeed` = speed pushing a loaded truck); a
  component needs one, with at least `truckGang` men.
- Floor rules (the runtime, not data): a unit is created when its first step starts at a
  cleared location (D001 boundary start) and completed when its last step ends (boundary
  end); the location is then cleared. Components of step k+1 are called when step k starts
  at a location, those of step 0 when it is cleared; calls queue per component and row,
  first come, first served. Truck rounds (v0.6.1): while free carriers allow, the queue
  whose oldest call is oldest gets a round (ties: lower component, then lower row; if its
  gang cannot be manned nothing overtakes it); the round takes up to `truckLoad` of that
  queue's oldest calls, loads them (`load` each), walks `offset` across and down the aisle at
  `loadedSpeed` in one sweep (stands at or beyond `source.at` going away from it, then those
  before it coming back), drops one unit per stand (`drop` each), and returns at
  `walkSpeed` (pace x one triangular draw per round apply to the whole round). An idle gang
  goes to the nearest location where its step is due, locations whose components are all
  there first; it waits there for missing components (`wait_part`), takes allowance owed,
  then works (time = operation time x pace x triangular draw / min(men, maxEffectiveMen)).
  Gangs serve one row each when a step has at least as many gangs as rows, else every row
  (changing rows costs 2 x `source.offset`).
- WIP buffer `"transfer": true` (no `between`): between the exit of one or more hand_slide
  lines (`"exit": {"transfer": id}`) and the entry of one or more paced chains
  (`"entry": {"transfer": id}`). The unit keeps its id (lead time runs across it); it is not
  counted as completed at the side line. Full = the last position is blocked; empty = the
  chain slot passes empty (`line.slot_empty` reason `"transfer_empty"`).
- Top-level `milestones: [{id, op}]`: stages of completeness; a unit reaches stage `id` when
  operation `op` ends on it.
- Unit `"motors/truck"` (count) for the historian's chassis table.

**setWorkers on a floor (v0.6.1).** Carriers: men join free at once; men above the target
leave free ones at once and the others when their round ends. Gang steps: the step is
re-formed now and again at each moment one of its gangs comes free (idle, holding no
location) until the count is reached: free gangs are dissolved, men above the target leave
from them (never from a gang working, walking, resting or waiting at a stand), and the free
men form gangs by the load rule (`workers / crew`, leftovers join the first). A dissolved
gang's id is not reused for another station; its allowance owed is dropped. Rows: a step's
gangs are re-assigned one row each when it has at least as many gangs as rows.
`addSegment`/`removeSegment` refuse a floor (as before for kinds other than paced_chain and
hand_slide).

**Events added.**

| type | fields | meaning |
|---|---|---|
| `unit.stage` | unit, stage, index, of, op | the unit reached milestone `stage` (`index` of `of`) |
| `unit.place` | unit, transport, location, row, atM | floor: a unit was started at a location |
| `gang.move` | gang, station, location, fromRow, fromAtM, row, atM, startAt, arriveAt | a gang walks to a location (position linear in time) |
| `gang.arrive` | gang, station, location | |
| `kit.call` | transport, location, station, components | the components of step `station` are called to a location |
| `truck.round` | round, transport, component, station, row, workers, locations, dropAt, sourceAtM, startAt, backAt | v0.6.1: a truck gang loads at the source from `startAt`, drops one unit at `locations[j]` at `dropAt[j]`, is back at `backAt` (position linear in time between stops) |
| `kit.delivered` | transport, location, station, component, delivered, needed, round | one unit put down beside a stand |

`op.start` / `op.end` of a floor step also carry `gang` and `location`. `worker.state` now
emits `walking` (a gang walking, a carrier on a truck round); a gang waiting for components is
`waiting_part`, an idle gang or carrier `starved`.

**Line coordinate contract (world positions come from the environment's layout file).**
- Paced chain and hand slide: as v0.5. A station's work zone is `layout().stations[].zone`
  in metres along its transport from the entry; `side` (1, 2, or null = not stated) is the
  lateral slot. State B: side lines `chassis.B.side1/2` (hand_slide, ordinal positions),
  main lines `chassis.B.line1/2/3` (300 ft each, zones in metres along). The layout file
  maps each transport id to a world polyline (entry end first) and each side to an offset.
- Floor: a location's coordinate is (transport, row, atM), row 0..rows-1 and atM = metres
  along the row from its entry end; location i = row floor(i / locationsPerRow), atM =
  ((i mod locationsPerRow) + 0.5) x spacingM. Truck source: `layout().transports[].floor.source`
  (atM along every row, offsetM across to the aisle). The layout file maps (transport, row) to
  a world polyline and the aisle side.

**Layout additions.** `transports[].entryTransfer` / `exitTransfer` (buffer ids);
`transports[].floor` (`FloorLayout`: rows, locationsPerRow, spacingM, source {atM, offsetM},
steps, carrierStation, components [{id, step, truckLoad, truckGang}]); station `role` may be
`"carrier"`; buffer `role` may be `"transfer"`.

**View additions.** `ViewState.floor` (`FloorView`): every location (unit, next step, gang
assigned, kits delivered/needed per step), every gang (men, state, location, row, atM,
walking `from` with `startT`/`endT`, work or rest `startT`/`endT`, unit; dissolved gangs are
left out), every carrier (state, round), every truck round under way (component, step, row,
men, sourceAtM, locations with atM and dropT, startT, endT), and the calls not yet loaded.
A unit at a floor location has `place = {kind: "transport", transport: <floor>, distanceM:
atM, s: atM / row length}` (a v0.5 place, so v0.5 consumers still position it) and
`UnitView.location = {index, row, atM}`. With milestones declared, `UnitView.stage` = the
last stage reached (null before the first).

**KPI additions.** `StationKpi.walkShare` (floor steps only): share of the station's
worker-time spent walking. Walking is also counted in `utilisation` (it is paid work motion,
as in MTM); the bottleneck rule (v0.2) is unchanged. Floor units at locations are part of
the conservation ledger. A transfer buffer's units are WIP (scanned by the ledger).

**Inspector data.** Unchanged mechanism: every floor step and every State B station names
its operation ids; `<op_id>.time_s` resolves in `sim/params/chassis_estimates.json`
(estimate, source ids, range and composition in `notes`), `workers` in the historian's
`chassis_A.json` / `chassis_B.json` or the estimates table; live stats come from
`kpis().stations` (with `walkShare` on the floor). Note for the UI: the estimate operations
are `chassis.B.opNN.work`, `chassis.A.opNN.work`; their crew parameters are
`chassis.B.opNN.workers` (historian) and `chassis.A.gang.opNN.men_aug1913` (estimates).

## Proposed v0.5: line-side stocks (implemented by the sim engineer; pending the lead's acceptance)

Implemented in `sim/src` for `magneto_stocks.json` (accepted in D013); every addition is
optional in a scenario, so scenarios without stocks run exactly as before (magneto base KPIs
identical, seeds 1-10).

Scenario:
- Parts buffer `"fill": "line_exit"` (a finished rack): no `initial` (starts empty), filled only
  by the line exit. A transport's `"exit": {"buffer": id, "whenFull": {"param"}}` names it;
  `whenFull` must be a parameter valued `"yes"` (the line holds the unit: hand slide, the last
  man is blocked; paced chain, the chain stops). Not on a bench or a chain with a repair station.
- A buffer is counted in sets when its capacity parameter's unit names sets ("flywheel sets per
  compartment", new count unit) or it has `"setsPerItem": {"param"}`; a station's
  `consumes` entry may then say `"qty": "one set"` (what one unit takes from it).
- `supply[].kind`: `"periodic"` (default, as before), `"reorder"` (`lot`, `reorderPoint`,
  `deliveryDelay`; continuous review: when stock + on order <= reorder point a lot is ordered
  and arrives after the delay; in sets for a set-counted buffer) or `"removal"` (`interval`,
  `batch`; takes up to batch out of a line-exit buffer). One supply per buffer.
- `basis: [{"param"}]` on buffers, supplies, stations, consumes entries and exits: parameters
  (text included) that state the structural choice; resolved and counted in paramRefs.

Runtime: `setSupply` takes `batch` (the lot), `reorderPoint`, `deliveryDelayS` on a reorder
supply (and refuses `intervalS`); `intervalS`/`batch` on periodic and removal supplies.
`setBufferCapacity` below the stock of a parts buffer sends the surplus back (`part.return`,
ledger `returned`). Events: `part.order` (part, qty, at, supply, dueAt); `part.return` (part,
qty, at); `part.arrive` gains `unit` for a finished unit entering the rack; `part.consume` gains
`by` (supply id) for a removal. `transport.state` reasons include `"exit:<unit>"`.

KPI report: `conservation.parts[].returned`; `waitPartMin` (worker-minutes waiting for a part,
all stations); `stocks[]` per parts buffer (role, consuming stations, capacity, level, level
mean / min / max, empty and full shares, arrived and consumed in the window, `waitMin`
holder-minutes waiting on it, supply totals). `transports[].stoppedShare` includes stops for a
full exit; `stops` still counts line_stop holds only.

Views: `layout().buffers[]` gains `role` (`line_entry`, `station_stock`, `line_exit`, `parts`,
`wip`), `stations` (consumers) and `transport`; `view().buffers[]` gains `role`, `fill`
(level / capacity), `waiting` and `supply {id, kind, onOrder}`; `view().transports[].stoppedBy[]`
gains `reason` (`line_stop` | `exit_full`; `station` is null for `exit_full`). Snapshot state
schema `simstate/0.3` (a v0.4 snapshot is refused by restore()).

## Changes since v0.3 (read this first if you build against v0.3)

Breaking:

1. **Segments exist** (`addSegment`, `removeSegment`, section 3a). The geometry is now part of
   the state, so **`layout()` is a function of the state**: schema `layout/0.2`, with
   `geometryVersion` and `segments[]`. It changes only when `geometryVersion` changes;
   `view()` (schema `view/0.2`) reports `geometryVersion` and `segments[]` in every frame,
   and every change emits `segment.state`. A renderer re-reads `layout()` when the version
   it holds differs. Removed stations and buffers disappear from `layout()` and `view()`.
2. **Snapshots are `simstate/0.2` inside `snapshot/0.1`.** `restore()` refuses a snapshot
   taken by a v0.3 engine (clear error). State hashes differ from v0.3 for every run (the
   state holds the geometry, and the extra `worker.state` events at t = 0 advance the event
   sequence).
3. **`worker.state` for every worker at t = 0**, initial crews and the reserve pool alike
   (frontend request): the special case "initial crews get their first event at their first
   phase change" is gone. After every event the last `worker.state` of each worker equals his
   `view()` state, from the first event on (tested, also across segment commands).
4. **`KpiReport.stations[]` entries gain `active`** (false for a station removed with its
   segment; its worker-minutes before removal still count as the line's paid labour, D001
   def. 1) and the bottleneck is chosen among active stations only.
5. **`StationView.op` / `WorkerView.op` and the `op.start`/`op.end` operation ids follow the
   unit's routing** (the operations a unit gets at a station are fixed when it enters the
   line; section 3a). With no segment command this is the station's operation list as before.

Additive:

6. KPI per station: `unitsDone`, `cycleMeanS`, `cycleLastS` (section 5).
7. `layout().stations[]`: `side` (1 or 2, from the transport's `sides` list parameter; null
   if not stated), `sideParam`, `segment`; `layout().shiftStartClockMs` from the optional
   scenario field `shift.startClock` (a parameter reference; the value is a historian
   matter, null until stated).
8. `line.slot_empty` carries `reason`: `"no_stock"` (as before) or `"segment_closing"` with
   `segment` (the line entry is closed while a chain stretch closes; such slots are not
   counted as stock-outs).
9. `kpis({fromMs: 0, ...})` is always allowed, also under `logRetainMs` (the logs are
   cumulative, so a window from t = 0 is exact). With retention, a snapshot grows only by one
   unit record per unit made (section 10 item 1).
10. Scenario field `sensitivity` (optional) is read by the scorer only; the sim ignores it
    (`docs/interfaces/scorer.md`).

Unchanged: the command list of v0.3, the event types of v0.3 (plus `segment.state`), the
worker message protocol `simworker/0.1`.

## Changes from v0.2 to v0.3

Breaking:

1. **`worker.state` events use the `view()` vocabulary** (section 10 item 5 resolved).
   `state` is now one of `working`, `blocked`, `starved`, `waiting_part`, `resting`, `idle`,
   `walking` (reserved), `off`, exactly the `WorkerView.state` values. v0.2 mapping for
   consumers that stored old values: `work` -> `working`, `blocked` -> `blocked`, `idle`
   -> `starved` (no work) or `resting` (was `idle` with `reason: "allowance"`) or `idle`
   (present beyond `maxEffectiveMen`), `wait_part` -> `waiting_part`, `off` -> `off`.
   The `reason` field is gone (`resting` replaces `idle` + `reason: "allowance"`).
   Guarantee (tested): after every event, the last `worker.state` of each worker equals
   that worker's `view()` state. A man who joins a crew (`setWorkers`) gets one event with
   the state he has at once (`working` if he joins a working crew within
   `maxEffectiveMen`, `idle` beyond it, the crew's state otherwise; `starved` at a bench
   until his first unit). Initial crews still get their first event at their first phase
   change; read `view()` on load. *(Superseded in v0.4: every worker gets an event at t = 0.)*
2. **`KpiReport.bottleneck` is `{kind, stationId, transportId, rule}`** (section 10 item 3
   resolved). `stationId` only ever holds a station id; when every station is starved
   more than it works on a line with a paced chain, `kind` is `"transport"`,
   `transportId` names the chain and `stationId` is `null` (v0.2 put the chain id in
   `stationId`). `kind: "none"`: no station qualifies and there is no chain.

Additive:

3. **`command.applied` carries the arguments**: `{command, args}`, where `args` is the
   command without its `type`, as applied (section 10 item 10 resolved). `command` is
   still the type string.
4. Exported types `WorkerStateEvent` and `CommandAppliedEvent` (payloads of those events).

Unchanged: state hashes. The changes alter event content, not the state or the number of
events, so `stateHash()` at every checkpoint of the browser-parity plan is identical to
v0.2 (measured on magneto_A, magneto_B, magneto_B_early; event digests differ, as
expected). `addSegment` / `removeSegment` still threw in v0.3 (implemented in v0.4).

## Changes from v0.1 to v0.2

Changes from v0.1, all describing code that exists: scenario fields `transport.entry`,
`transport.push`, `transport.zones`, `transport.maxEffectiveMen` (also per station),
`incompletePolicy` (`line_stop`, `pass_on`, `follow`), `workerPerformance`, station
`role: "repair"` and `consumes`, WIP buffers `between`, `supply`, `workerPools`; option
`logRetainMs`; KPI report fields `transports[]`, `incomplete`, `allowanceShare`,
`workerMinutes`; event types `op.follow`, `op.incomplete`, `line.slot_empty`,
`command.applied`; new read-only `layout()` and `view()` (section 6); the Web Worker
message protocol (section 8). Section 10 lists what the code does that this interface
should NOT bless.

## 1. Principles

- One TypeScript code base, no Node-only or browser-only API inside `sim/src/` (checked by
  `sim/tsconfig.json`, which has no Node or DOM types, and by `sim/test/lint.test.ts`). The
  same module runs headless and in a Web Worker. Worker glue lives in `sim/worker/`, Node
  file reading in `sim/node/`.
- Deterministic for (scenario, parameter tables, seed, command list with times). Rules:
  - Own PRNG (sfc32, integer state), one named stream per random purpose
    (`hash(seed, streamName)`), so adding a consumer does not shift the others. Streams in
    use: `op:<stationId>` (team stations) and `op:<workerId>` (bench workers).
  - Simulation time is an integer number of milliseconds. Durations are rounded to whole ms
    when sampled; chain trigger times are rounded up (`ceil`).
  - Only `+ - * /`, `Math.sqrt/floor/ceil/round/abs/min/max/imul/trunc/sign` in `sim/src`.
    No `Math.log/exp/pow/sin/cos`, no `**`, no `Date`, no `Math.random`, no `Map`/`Set`, no
    `for...in`; events at equal time are ordered by (time, priority, insertion sequence).
  - Distributions: triangular (inverse CDF with sqrt) for operation times. Others only via
    precomputed quantile tables.
  - The state is plain JSON (`snapshot()` is a deep copy, `stateHash()` hashes its JSON).
  - Every emitted event advances the event sequence number whether or not anyone listens,
    so listeners, the worker's event stream and the read-only views never change the state.
- No KPI target value anywhere under `sim/` (guardrail 1). `sim/` never imports from
  `scorer/`.
- Every number the model uses comes from a parameter table (`sim/params/*.json`,
  `docs/interfaces/params_schema.md`) through its id. A scenario contains structure and
  parameter references, never a numeric literal (the loader rejects any number).

## 2. Scenario (`sim/scenarios/<line>_<state>.json`)

```json
{
  "schema": "scenario/0.1",
  "id": "magneto_B", "line": "magneto", "state": "B", "unit": "flywheel_magneto",
  "paramTables": ["magneto_B.json", "worker_performance.json"],
  "shift": {"hours": {"param": "magneto.B.shift.hours_per_day"},
            "startClock": {"param": "..."}},           // optional (v0.4): clock time of the shift start
  "workerPerformance": {"pace": {"param": "worker.both.pace.factor"},
                        "spread": {"param": "worker.both.variability.spread"},
                        "allowance": {"param": "worker.both.allowance.share"}},
  "transport": [
    {"id": "magneto.B.line", "kind": "paced_chain",
     "entry": {"buffer": "magneto.B.buf.flywheel"},
     "speed": {"param": "..."}, "pitch": {"param": "..."}, "length": {"param": "..."},
     "zones": {"start": {"param": "..."}, "length": {"param": "..."}, "pitch": {"param": "..."}},  // pitch optional (D018)
     "incompletePolicy": {"kind": "follow", "tolerance": {"param": "..."}, "fallback": "line_stop"},
     "maxEffectiveMen": {"param": "..."},
     "sides": {"param": "magneto.B.stations.side_14"}}  // optional (v0.4): list, one side per work station
  ],
  "stations": [
    {"id": "magneto.B.s01", "ops": ["magneto.B.st01"], "workers": {"param": "magneto.B.st01.workers"},
     "position": {"line": "magneto.B.line"},
     "consumes": [{"buffer": "...", "qty": {"param": "..."}}]}
  ],
  "buffers": [{"id": "...", "kind": "parts", "part": "flywheel T-701",
               "capacity": {"param": "..."}, "initial": {"param": "..."}},
              {"id": "...", "kind": "wip", "capacity": {"param": "..."}, "between": ["stA", "stB"]}],
  "supply": [{"id": "...", "buffer": "...", "interval": {"param": "..."}, "batch": {"param": "..."}}],
  "workerPools": [{"id": "...", "size": {"param": "..."}}],
  "boundary": {"start": "line.enter", "end": "line.exit"},
  "sensitivity": [{"id": "...", "basis": "...", "replace": {"magneto_B.json": "sensitivity/..."}}]  // scorer only
}
```

- A value is either `{"param": "<id>"}` or a structural literal (ids, enum strings). Any
  numeric literal is a load error. An operation id in `stations[].ops` implies the
  reference `<op_id>.time_s`.
- An unknown id, a `gap` parameter or a non-numeric value is a load error naming the id;
  all problems are reported together (`LoadError.errors`). No defaults, ever:
  `workerPerformance`, `entry`, `incompletePolicy` (paced_chain) and the team divisor cap
  are required.
- Transport kinds implemented: `bench` (exactly one station; each man builds a whole unit,
  "parallel" mode), `hand_slide` (serial stations; a unit moves when its station is done
  and the next place is free; optional `push`: a worked time appended as the operation
  `<transportId>.push` to every station but the last), `paced_chain` (units placed every
  `pitch` while the entry has stock; each station has a work zone; `zones` lays out
  zones of equal length in station order, zone k starting at `start` + k x `zones.pitch`
  (optional, >= `length`; without it the zones are contiguous, pitch = length; D018),
  otherwise each station gives `position.at` and `position.zone`).
- `incompletePolicy` (paced_chain): what happens when a unit leaves a zone with work
  pending. `line_stop`: the chain stops until the station finishes. `pass_on`: the rest of
  the work (worker-ms) is attached to the unit and done at the line's `role: "repair"`
  station after the exit (required with pass_on). `follow`: the man keeps working on the
  unit for `tolerance` past his zone (`op.follow`), then `fallback` (`line_stop` or
  `pass_on`) applies.
- `maxEffectiveMen` (transport, overridable per station; required for every team
  station): how many men can usefully share one unit. Operation time on a team station
  = time_s x op factor x pace x r / min(men, maxEffectiveMen); men beyond the cap are
  idle while the crew works.
- `workerPerformance`: pace multiplies every operation time; spread is the half-width of
  the triangular factor r (min 1 - spread, mode 1, max 1 + spread); allowance is the share
  of paid time owed as personal rest, taken from waiting time first.
- `sides` (v0.4, optional, not on a bench): a list parameter of integers >= 1, one per work
  station in line order; reported as `layout().stations[].side`. Display only: no model rule
  reads it.
- `shift.startClock` (v0.4, optional): a time parameter in [0, 24 h), the clock time at
  which each shift starts; reported as `layout().shiftStartClockMs` for the UI clock. No
  default: omitted means not stated (null).
- Designed, not implemented: `stationary_gang`, `carrier`
  (`docs/interfaces/notes_slice2_model.md`); the loader rejects them by name.

## 3. Runtime API

```ts
createSim(scenario: unknown, params: ParamTable[], opts: {seed: number; logRetainMs?: number}): Sim
// also: compileScenario(scenario, params): Model; createSimFromModel(model, opts): Sim

interface Sim {
  readonly now: number;                       // ms
  readonly shiftMs: number;                   // the state's sourced shift length
  step(untilMs: number): void;                // integer, >= now; processes events with t <= untilMs
  apply(cmd: Command): void;                  // what-if change at the current time
  snapshot(): Snapshot;                       // deep copy of the whole state (opaque)
  restore(s: Snapshot): void;                 // same scenario id required
  kpis(window?: {fromMs: number; toMs: number}): KpiReport;   // default [0, now]
  on(listener: (e: SimEvent) => void): () => void;            // returns unsubscribe
  stateHash(): string;                        // 64-bit hex of the state's JSON
  layout(): Layout;                           // section 6, read-only
  view(): ViewState;                          // section 6, read-only
}
```

- `logRetainMs` (for long live runs): the change logs behind `kpis()` keep at least this
  much history; a window starting earlier is refused. Omitted = keep everything (scorer).
- `kpis()` and `view()` never change the state (tested: same hash, same event stream).

Commands (capability 4 in CLAUDE.md); they are part of the determinism input:

| Command | Effect | Notes |
|---|---|---|
| `setWorkers {stationId, n}` | headcount now | team: men join or leave at once (a running operation keeps its duration); bench: busy men leave when their unit is done; men come from and go to the reserve pool, new men are created if it is empty |
| `setOpTimeFactor {opId, factor}` | factor > 0 on that operation | applies to operations started afterwards |
| `setSpeed {transportId, value, unit}` | paced_chain only | `unit` must be a speed unit of params_schema |
| `setBufferCapacity {bufferId, n}` | parts or WIP buffer | |
| `setSupply {supplyId, intervalS?, batch?}` | supply rate | `batch: 0` cuts supply |
| `addSegment {transport, after, length?, unit?, places?, stations?, id?}` | inserts a segment (section 3a) | paced_chain and hand_slide only |
| `removeSegment {id, takeOver?}` | closes a segment, then removes it once empty (section 3a) | an original segment needs `takeOver` if it carries operations |

Every applied command emits `command.applied {command, args}` (section 4); for `addSegment`
the args include the segment `id` (generated as `<transport>.seg<n>` when not given). An
explicit id of that form advances the generator as generating it would have, so replaying the
recorded args on a fresh sim reproduces the state hash and the layout (tested). A
refused command throws a readable error and changes nothing. `NOT_IMPLEMENTED_COMMANDS` is
empty.

## 3a. Segments (v0.4)

A **segment** is a contiguous stretch of one transport between two positions, with the work
positions it carries. Every segment has an id and appears in `layout().segments[]` and
`view().segments[]` as `{id, transport, kind, origin, status, startM, endM, places, buffer,
stations, between, addedT, closingT}`.

- Original segments (`origin: "original"`): on a paced chain, each work station's zone,
  id `<station>.seg` (`startM`/`endM` = the zone); on a hand slide, each WIP buffer between
  two positions, id `<buffer>.seg` (`places` = its capacity less places added by other
  segments). Bench lines have none.
- `addSegment` on a **paced_chain**: `length` with a length `unit` (params_schema units) is
  inserted at the end of the zone of station `after`, at the end of segment `after`, or at
  the entry (`after: null`); never inside a zone or a segment. Downstream zones, the line
  length and units not yet past the insertion point move by the length (their lead time rises
  by length / speed); units past it are unaffected. With `stations`, the new positions share
  the stretch in equal zones.
- `addSegment` on a **hand_slide**: `places` WIP places between station `after` and its
  successor (added to an existing WIP buffer there, or a new buffer `<id>.wip`), and/or new
  positions right after `after` (`after: null`: at the entry, positions only). With both,
  the places form a new buffer between `after` and the first new position, and a WIP
  buffer that followed `after` now follows the last new position. A hand-slide
  push operation is done after every position but the last, so a new position adds one push
  per unit (transport work, not station work).
- **New positions** `stations: [{id, ops, from, workers}]`: each takes over the named
  operations of station `from` on the same transport (whole operations; an operation is never
  split), so the line's work content is unchanged. `workers` men come from the reserve pool
  (new men are created when it is empty); `maxEffectiveMen` and `side` are those of `from`.
  Parts consumption moves with the operations only when `from` gives up all its work.
  Ids must be new (ids of removed stations stay reserved).
- **Routing.** The operations a unit gets at each station are fixed when it enters the line
  (its routing version). Units already on the line when a segment is added or begins
  closing finish under their old routing, so no operation is done twice or skipped (tested:
  every completed unit has each operation exactly once). Stations that have nothing to do on
  a unit let it pass.
- `removeSegment {id, takeOver?}`: the segment goes to `status: "closing"` at once; new units
  get its operations at the station they came from (or at `takeOver`); it is removed when
  empty and `segment.state` reports `removed`. Removal is never instantaneous with units on
  the stretch:
  - paced_chain: the line entry is closed (slots pass empty, `line.slot_empty` with
    `reason: "segment_closing"`) while the chain keeps moving; the stretch is removed when
    every unit on the line has passed its end. Downstream zones and the line length shrink by
    its length.
  - hand_slide: the segment still admits every unit created before it began closing (in
    line order) and no later one; later units wait upstream. It is removed when its positions
    and places are empty and no unit it admits is upstream. Its men go back to the reserve
    pool; its WIP buffer is removed (or its places are taken off a shared buffer).
  - An original segment that carries operations (a chain zone) is refused without
    `takeOver` (a work station of the same transport outside the segment). Also refused:
    a closing segment; any segment while another one of the same transport is closing
    (one closing per transport at a time; `addSegment` likewise waits); removing the last
    position; a removal that would leave a WIP buffer before the first or after the last
    position or two WIP stretches between the same positions (the error names the segment
    to remove first); an original WIP stretch while another segment holds places in it.
- Not in scope (ruling): converting a stretch from one transport kind to another (slide to
  chain). Segments on bench lines, `stationary_gang` and `carrier` do not exist.
- Conservation: no unit, part or worker appears or vanishes (tested at every step around
  add, closing and removal, with snapshot/restore across a geometry change).

## 4. Events

Every event: `{t: number, seq: number, type: string, ...}`; `seq` is strictly increasing
over the run (and restored by `restore()`). Types emitted by v0.3:

| type | fields | meaning |
|---|---|---|
| `shift.start` / `shift.end` | shift | shift boundaries on the continuous working-time axis |
| `unit.created` | unit, kind, at | a unit starts to exist (`at` = transport id) |
| `unit.boundary.start` / `unit.boundary.end` | unit | D001 lead-time boundary (v0.2: line entry and line exit) |
| `unit.move` | unit, from, to, arriveAt, odometer? | place change; see section 10 on `arriveAt` |
| `unit.completed` | unit, line | leaves the line (throughput count) |
| `op.start` | op, station, unit, workers[], endsAt | work on a unit starts; `endsAt` = scheduled end (ms); `op` = operation id or `"repair"` |
| `op.end` | op, station, unit | |
| `op.follow` | station, unit | paced_chain: unit left the zone, the man follows it |
| `op.incomplete` | station, unit, policy, op?, remainingWorkerMs? | unit left the zone (+ tolerance) unfinished; `line_stop` or `pass_on` |
| `worker.state` | worker, state, station | the `view()` vocabulary (section 6): `working`, `blocked`, `starved`, `waiting_part`, `resting`, `idle` (present beyond `maxEffectiveMen` while the crew works), `off` (reserve; `station` null); `walking` reserved (no kind emits it). The last event of a worker always equals his `view()` state |
| `part.arrive` | part, qty, at, refused? | delivery into a parts buffer (`refused` = did not fit) |
| `part.consume` | part, qty, at | |
| `buffer.level` | buffer, level | parts stock or WIP count |
| `transport.state` | transport, state, speed, reasons? | `running` / `stopped`; `reasons` = `"<stationIndex>:<unit>"` holds |
| `line.slot_empty` | transport, reason, segment? | a chain slot passed the entry without a unit: `reason` `"no_stock"` (counted as a stock-out) or `"segment_closing"` (v0.4; `segment` names it) |
| `segment.state` | segment, transport, status, geometryVersion | v0.4: a segment was added (`open`), began `closing`, or was `removed`; re-read `layout()` |
| `command.applied` | command, args | command type, and its arguments as applied (the command without `type`) |

The event stream plus `layout()` is sufficient to draw the world; `view()` (section 6)
gives the same information as a frame for a renderer that joins mid-run or skips events.
The 3D view never invents motion that has no event or view entry.

## 5. KPI report (D001 definitions)

```ts
interface KpiReport {
  windowMs: [number, number];
  line: string;
  throughput: {units: number; perHour: number; perShift: number};  // units with exit in [from, to); perShift = units x shiftMs / window
  labourMinPerUnit: number | null;   // all assigned worker-minutes in window (idle, blocked, rest included) / units
  intervalS: number | null;          // window / units, all lines
  intervalPerLineS: (number | null)[];
  leadTimeMin: {mean: number | null; p90: number | null; n: number};  // units whose boundary end is in the window; p90 nearest rank
  wip: {mean: number};               // time average in the window
  workersAssigned: number;           // at now; input echo, never a target
  stations: {id: string; active: boolean;                 // active: false = removed with its segment (v0.4)
             utilisation: number; blockedShare: number; starvedShare: number;
             waitPartShare: number; allowanceShare: number; workerMinutes: number;
             unitsDone: number;                        // v0.4: units whose work here ended in [from, to)
             cycleMeanS: number | null;                // v0.4: mean work time per unit here (s)
             cycleLastS: number | null}[];             // v0.4: that of the last unit done in the window; repair station included
  bottleneck: {kind: "station" | "transport" | "none"; stationId: string | null; transportId: string | null; rule: string;
               stations: string[];                     // rule v0.2: binding set (primary included); [] unless kind "station"
               nextCapacityPerShift: number | null};   // rule v0.2: tightest resource outside the set, units per shift
  conservation: {unitsCreated: number; unitsCompleted: number; unitsInProcess: number;   // at now
                 parts: {part: string; buffer: string; arrived: number; consumed: number; inBuffers: number}[];
                 workers: {created: number; assigned: number; reserve: number}};
  incomplete: {events: number; unitsRepaired: number};              // cumulative since t = 0
  transports: {id: string; kind: string; stops: number; stoppedShare: number;
               follows: number; incompletes: number}[];             // in the window
}
```

Station cycle (v0.4): the work time of one unit at a station, from the start of its first
operation to the end of its last (a hand-slide push included; rest and waiting for parts
before the first operation excluded); `unitsDone` counts units whose work there ended in
the window (work passed on as incomplete is not counted). Exact under `logRetainMs`.

Bottleneck rule v0.1 (unchanged; the field layout changed in v0.3; since v0.4 among active
stations only): the station with the highest utilisation among stations that are not
starved more than they work; ties to the
upstream station (`kind: "station"`, `stationId`). If no station qualifies, `kind:
"transport"` with `transportId` = the first paced chain's id ("the chain sets the rate"),
or `kind: "none"`; `stationId` is then null. The rule is part of the sim, the scorer only
tests it.

Bottleneck rule v0.2 (2026-12-11, additive; the primary `stationId` is chosen exactly as in
v0.1, so the checklist's bottleneck test reads the same detector). Reason: on the State B
magneto line three stations (s09, s10, s11) have work times within 0.3 % of each other; v0.1
named whichever had the highest utilisation in the window (s09, s10 or s11 by seed), and
relieving that one alone adds 0.4 to 0.6 % because the other two bind at almost the same
rate (QA round 07 N3). Definitions:
- *Capacity* of an active work station in the window = units it would complete if it never
  waited (starved, blocked, parts, allowance) = window × men working in parallel (bench
  stations: average crew; team stations: 1, their cycle already divides by the men sharing a
  unit) ÷ `cycleMeanS`. Its relative standard error is taken as at most
  spread ÷ √(6 n) (n = `unitsDone`; a symmetric triangular draw of half-width `spread` has
  CV spread ÷ √6; a cycle of several drawn operations varies less).
- *Binding set* `stations`: the primary plus every station that qualifies for the primary
  (not starved more than it works) whose capacity κ is within two standard errors of the
  smallest qualifying capacity κ_min: κ − κ_min ≤ 2 √((r κ)² + (r_min κ_min)²). In line
  (station) order. With `spread` 0 only exact ties join. A set of several stations are
  co-bottlenecks: relieving one alone cannot lift output beyond the others.
- `nextCapacityPerShift`: the smallest capacity, per shift of the state's length, of every
  active work station outside the set and of each paced chain's slot rate (shift × current
  speed ÷ pitch): relieving the whole set cannot lift output beyond it. For `kind:
  "transport"` it is the tightest station. null when nothing outside the set has a capacity.
- The `rule` string begins with "v0.2:".

## 6. Views for the 3D world and the UI (new in v0.2)

Both are pure functions of the state; types in `sim/src/types.ts`.

`layout(): Layout` (static, call once per load): scenario, line, state, unit kind,
shift length; per transport its kind, `lengthM`, `pitchM`, initial `speedMps` (paced_chain
only; bench and hand_slide have no along-line geometry in the sim), stations in line order,
repair station, entry buffer, incomplete policy, follow tolerance and fallback, push
operation id; per station its transport, ordinal in line order (-1 for repair), role, mode,
operations, initial workers, `maxEffectiveMen`, and the work zone `{startM, endM}` on a
paced chain; per buffer kind, part, initial capacity and the stations it lies between.

`view(): ViewState` (schema `view/0.2`, a frame at `t = now`; carries `geometryVersion` and
`segments[]`, and lists live stations and buffers only):

- `units[]`: every unit in process (exactly the units the conservation ledger counts),
  each with a stable `id` (creation order, the id used in every event), its transport,
  creation time, incomplete operations, and `place`:
  - `{kind: "transport", transport, distanceM, s}` on a paced chain: metres along that
    transport's own axis from its entry, and `s = distanceM / lengthM` in 0..1;
  - `{kind: "station", station, worker, state, motion}` at a station (hand slide, bench,
    repair): `state` is `queued`, `waiting`, `in_work` or `done` (blocked); `worker` is the
    bench man building it; `motion` = `{to, startT, endT, progress}` while the hand-slide
    push towards `to` (next station, WIP buffer or `"exit"`) is being worked;
  - `{kind: "buffer", buffer, index}` in a WIP buffer (index 0 leaves first).
- `workers[]`: every worker ever created, stable `id` (`w<n>`), `station` and `transport`
  (null = reserve pool), `state` (`working`, `blocked`, `starved`, `waiting_part`,
  `resting`, `idle` = present but beyond `maxEffectiveMen`, `walking` = reserved, `off`;
  the same vocabulary as the `worker.state` events),
  `unit`, `op = {id, startT, endT}` with the scheduled end, and `following` (working on a
  unit that has left his zone). The per-station counts of these states equal the
  worker-time accounting behind the KPIs (tested).
- `stations[]`: workers, target headcount, crew phase, unit, operation, zone queue,
  `holdingChain`.
- `transports[]`: `running`, live `speedMps`, `odometerM` (chain travel since t = 0),
  `stoppedBy[{station, unit}]`, units on the chain.
- `buffers[]`: level (parts stock or WIP count), live capacity, WIP unit ids.

Between frames a renderer may advance chain units by `speedMps x dt` while `running`; any
other motion waits for an event or the next frame.

## 7. Snapshot

`{schema: "snapshot/0.1", scenario, state}`. `state` is the internal state (`simstate/0.2`
since v0.4, including the live geometry and routing versions), opaque to every consumer
except `restore()`; its shape is not an interface (section 10). `restore()` refuses a state
of another schema with a clear error.

## 8. Web Worker host and message protocol (new in v0.2)

Files: `sim/worker/protocol.ts` (types), `host.ts` (platform-free handler, used by the
worker and by Node tests), `worker.ts` (worker entry, wiring only), `spawn.ts`
(browser: `new Worker(new URL("./worker.ts", import.meta.url), {type: "module"})`, the form
Vite bundles), `client.ts` (typed main-thread client `SimClient`), `loopback.ts` (in-process
async stand-in with structured clone, for Node tests; not a browser). Bundler: Vite 8.

Protocol `simworker/0.1`. Every request is `{id, op, ...}` and gets exactly one reply
`{kind: "reply", id, op, ok: true, result}` or `{kind: "reply", id, op, ok: false, error}`.
Errors are replies, never a dead worker.

| op | request fields | result |
|---|---|---|
| `load` | scenario, params (ParamTable[]), seed, logRetainMs?, events? | protocol, scenario, shiftMs, now, hash, layout |
| `step` | untilMs, view? | now, view? |
| `apply` | command | now |
| `snapshot` | | snapshot |
| `restore` | snapshot | now, hash |
| `kpis` | window? | report |
| `stateHash` | | now, hash |
| `view` | | view |
| `layout` | | layout |
| `events` | options `{enabled, types?, batchSize?}` | enabled |
| `dispose` | | {} |

Event stream: off by default. When enabled, events (optionally filtered by exact type) are
posted as `{kind: "events", events: SimEvent[]}` whenever `batchSize` (default 1000) are
pending, and all pending events are flushed before the reply of the request that produced
them. Batching depends only on counts and request boundaries, never on wall time, and the
stream does not change the state. `SimClient` exposes `load, step, apply, snapshot, restore,
kpis, stateHash, view, layout, setEvents, onEvents, dispose, terminate`.

Parity: the scorer's check 3 subtest `determinism_browser` runs the same plan in Node and
in this worker inside headless Chrome/Chromium (`scorer/lib/browser_parity.ts`): state
hashes at six checkpoints, the final KPI report, the event stream (count and digest) and a
snapshot/restore replay must be identical.

## 9. Layout of `sim/`

`sim/src/engine/` (queue, prng, distributions, hash), `sim/src/model/` (runtime, state,
views, slice-2 shapes), `sim/src/kpi/`, `sim/src/load/` (params, scenario, units),
`sim/worker/` (host, protocol, client), `sim/node/` (file reading), `sim/params/` (data),
`sim/scenarios/` (data), `sim/test/`.

## 10. In the code, but this interface should NOT bless (yet)

1. **The shape of `Snapshot.state`.** It is the engine's internal state (heap, trigger
   lists, change logs) and changes whenever the engine does. Consumers must use `view()`.
   Snapshot growth over a live session (frontend report, v0.4 measurement, magneto, seed 1,
   25 simulated hours): without `logRetainMs` a snapshot is 5.8 MB (magneto_B) and 14.8 MB
   (magneto_A) of JSON, over 90 % of it the per-station change logs; with `logRetainMs` =
   2 h it is 1.05 MB and 2.2 MB and stays there except for the unit records (about 13 to
   16 KB of JSON per simulated hour; one record per unit made, never trimmed, because the
   since-start KPIs need them). A live client should pass `logRetainMs` (at least its
   longest KPI window other than "since start", which is always available).
2. **`unit.move.arriveAt` has two meanings.** On hand slides and buffers it is the time of
   the move (instant); on chain entry it is the predicted exit time, which becomes wrong as
   soon as the chain stops. A renderer should use `view()` positions or `transport.state`,
   not this field. Proposed fix: drop `arriveAt` from chain entry or rename it.
3. *(Resolved in v0.3: `bottleneck` has `kind`, `stationId` and `transportId`.)*
4. **Mixed scopes in `KpiReport`.** `conservation`, `workersAssigned` and `incomplete` are
   at `now` or cumulative since t = 0, while every other field is windowed. Correct as
   used (the ledgers must be at `now`), but the report should separate the two.
5. *(Resolved in v0.3: one worker-state vocabulary for events and `view()`.)*
6. **The team speed-up law** (operation time / min(men, maxEffectiveMen)) is an engine
   rule, not a parameter; only the cap is data. A man added mid-operation counts as working
   in the accounting at once, but the running operation keeps its duration until the next
   one starts. Model behaviour, not API.
7. **Synthetic operation ids** `<transportId>.push` (hand_slide `push`) exist in no
   parameter table; `setOpTimeFactor` accepts them. Fine for now; the namespace should be
   stated if the UI lists operations.
8. *(Resolved in v0.4: `addSegment` / `removeSegment` are implemented, section 3a.)*
9. **Units vocabulary in code.** `sim/src/load/units.ts` accepts descriptive count units
   such as "flywheels between adjacent men"; the unit list belongs in `params_schema.md`
   as a closed list, with descriptions moved to `notes`.
10. *(Resolved in v0.3: `command.applied` carries `args`.)*
11. **`createSimFromModel` and the `Model` type are exported** and the scorer clones and
    edits compiled models for diagnostics (policy variants). `Model` is internal; only the
    scenario JSON is the interface.
12. **New positions copy `maxEffectiveMen` and `side` from the station they take operations
    from**, and a segment's positions on a chain share its length in equal zones. Engine
    rules, not data; a historian value per added position does not exist.
