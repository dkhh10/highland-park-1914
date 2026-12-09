# Interface: simulation core (`sim/`)

Status: v0.3 (2026-12-09; v0.2 Phase 2, v0.1 Phase 1). Owner: chief architect. Change it
only through the lead. Consumers: scorer (Node), Web Worker host (browser), 3D world, UI.

## Changes since v0.2 (read this first if you build against v0.2)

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
   change; read `view()` on load.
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
expected). `addSegment` / `removeSegment` still throw; why, and a design, are in
`docs/interfaces/notes_segments.md`.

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
  "shift": {"hours": {"param": "magneto.B.shift.hours_per_day"}},
  "workerPerformance": {"pace": {"param": "worker.both.pace.factor"},
                        "spread": {"param": "worker.both.variability.spread"},
                        "allowance": {"param": "worker.both.allowance.share"}},
  "transport": [
    {"id": "magneto.B.line", "kind": "paced_chain",
     "entry": {"buffer": "magneto.B.buf.flywheel"},
     "speed": {"param": "..."}, "pitch": {"param": "..."}, "length": {"param": "..."},
     "zones": {"start": {"param": "..."}, "length": {"param": "..."}},
     "incompletePolicy": {"kind": "follow", "tolerance": {"param": "..."}, "fallback": "line_stop"},
     "maxEffectiveMen": {"param": "..."}}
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
  "boundary": {"start": "line.enter", "end": "line.exit"}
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
  contiguous zones of equal length from `start` in station order, otherwise each station
  gives `position.at` and `position.zone`).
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
| `addSegment`, `removeSegment` | not implemented: `apply()` throws | listed in `NOT_IMPLEMENTED_COMMANDS`; design and open decisions in `notes_segments.md` |

Every applied command emits `command.applied {command, args}` (section 4).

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
| `line.slot_empty` | transport | a chain slot passed the entry with no stock |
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
  stations: {id: string; utilisation: number; blockedShare: number; starvedShare: number;
             waitPartShare: number; allowanceShare: number; workerMinutes: number}[];  // repair station included
  bottleneck: {kind: "station" | "transport" | "none"; stationId: string | null; transportId: string | null; rule: string};
  conservation: {unitsCreated: number; unitsCompleted: number; unitsInProcess: number;   // at now
                 parts: {part: string; buffer: string; arrived: number; consumed: number; inBuffers: number}[];
                 workers: {created: number; assigned: number; reserve: number}};
  incomplete: {events: number; unitsRepaired: number};              // cumulative since t = 0
  transports: {id: string; kind: string; stops: number; stoppedShare: number;
               follows: number; incompletes: number}[];             // in the window
}
```

Bottleneck rule v0.1 (unchanged; the field layout changed in v0.3): the station with the
highest utilisation among stations that are not starved more than they work; ties to the
upstream station (`kind: "station"`, `stationId`). If no station qualifies, `kind:
"transport"` with `transportId` = the first paced chain's id ("the chain sets the rate"),
or `kind: "none"`; `stationId` is then null. The rule is part of the sim, the scorer only
tests it.

## 6. Views for the 3D world and the UI (new in v0.2)

Both are pure functions of the state; types in `sim/src/types.ts`.

`layout(): Layout` (static, call once per load): scenario, line, state, unit kind,
shift length; per transport its kind, `lengthM`, `pitchM`, initial `speedMps` (paced_chain
only; bench and hand_slide have no along-line geometry in the sim), stations in line order,
repair station, entry buffer, incomplete policy, follow tolerance and fallback, push
operation id; per station its transport, ordinal in line order (-1 for repair), role, mode,
operations, initial workers, `maxEffectiveMen`, and the work zone `{startM, endM}` on a
paced chain; per buffer kind, part, initial capacity and the stations it lies between.

`view(): ViewState` (a frame at `t = now`):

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

`{schema: "snapshot/0.1", scenario, state}`. `state` is the internal state, opaque to every
consumer except `restore()`; its shape is not an interface (section 10).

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
   It also keeps every unit ever created, so snapshots grow linearly over a live session
   (`logRetainMs` trims only the KPI logs).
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
8. **`addSegment` / `removeSegment`** are in the `Command` type but throw. The type should
   not advertise them until they exist. Design and the decisions they need:
   `notes_segments.md`.
9. **Units vocabulary in code.** `sim/src/load/units.ts` accepts descriptive count units
   such as "flywheels between adjacent men"; the unit list belongs in `params_schema.md`
   as a closed list, with descriptions moved to `notes`.
10. *(Resolved in v0.3: `command.applied` carries `args`.)*
11. **`createSimFromModel` and the `Model` type are exported** and the scorer clones and
    edits compiled models for diagnostics (policy variants). `Model` is internal; only the
    scenario JSON is the interface.
