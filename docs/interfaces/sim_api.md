# Interface: simulation core (`sim/`)

Status: v0.1 (Phase 1). Owner: chief architect. Change it only through the lead.
Consumers: scorer (Node), Web Worker host (browser), 3D world, UI.

## 1. Principles

- One TypeScript code base, no Node-only or browser-only API inside `sim/src/`. The same
  compiled module runs headless and in a Web Worker.
- Deterministic for (scenario, seed, command list). Rules:
  - Own PRNG (integer state, e.g. xoshiro128** or sfc32), one named stream per random
    purpose (`hash(seed, streamName)`), so adding a consumer does not shift the others.
  - Simulation time is an integer number of milliseconds. Durations are rounded to whole ms
    at the moment they are sampled.
  - Only `+ - * /`, `Math.sqrt`, `Math.floor/ceil/round/abs/min/max` in the model. No
    `Math.log/exp/pow/sin/cos`, no `Date`, no `Math.random`, no iteration over `Set`/`Map`
    of objects whose order depends on allocation; events at equal time are ordered by
    (time, priority, insertion sequence).
  - Distributions allowed: constant, uniform, triangular (inverse CDF with sqrt), discrete
    table. Others only via precomputed quantile tables.
- No KPI target value anywhere under `sim/` (guardrail 1). `sim/` never imports from
  `scorer/`.
- Every number the model uses comes from a parameter table (`sim/params/*.json`,
  `docs/interfaces/params_schema.md`) through its id. A scenario file contains structure
  and parameter references, not literal quantities.

## 2. Scenario (`sim/scenarios/<line>_<state>.json`)

```json
{
  "schema": "scenario/0.1",
  "id": "magneto_B",
  "line": "magneto",
  "state": "B",
  "paramTables": ["magneto_B.json"],
  "shift": {"hours": {"param": "magneto.B.shift.hours_per_day"}},
  "unit": "flywheel_magneto",
  "stations": [
    {"id": "magneto.B.st01", "ops": ["magneto.op01"], "workers": {"param": "..."},
     "position": {"line": "magneto.B.line1", "at": {"param": "..."}}}
  ],
  "transport": [
    {"id": "magneto.B.line1", "kind": "paced_chain",
     "speed": {"param": "magneto.B.conveyor.speed"},
     "pitch": {"param": "magneto.B.unit.pitch"},
     "length": {"param": "magneto.B.line.length"}}
  ],
  "buffers": [], "supply": [], "workerPools": [],
  "boundary": {"start": "event that starts labour and lead time", "end": "event that ends them"}
}
```

- A value is either `{"param": "<id>"}` or a structural literal (ids, enum strings, small
  integer indices). The loader rejects numeric literals with a unit meaning.
- Transport kinds needed by slice 1 and 2: `bench` (no transport), `hand_slide` (unit moves
  when the worker finishes and the next position is free), `paced_chain` (unit moves at
  line speed regardless of the worker; a worker who is not finished either walks with the
  unit inside a declared zone or the unit leaves unfinished and is counted as a defect to
  repair), `stationary_gang` (units stand still; workers and carriers move), `carrier`
  (men bringing parts).
- A parameter with `kind: "gap"` used by a scenario is a load error that names the id. The
  model never substitutes a default.

## 3. Runtime API

```ts
createSim(scenario: Scenario, params: ParamTable[], opts: {seed: number}): Sim

interface Sim {
  readonly now: number;                       // ms
  step(untilMs: number): void;                // advance; emits events
  apply(cmd: Command): void;                  // what-if change at the current time
  snapshot(): Snapshot;                       // full state for the 3D view and for scrub
  restore(s: Snapshot): void;
  kpis(window?: {fromMs: number; toMs: number}): KpiReport;
  on(listener: (e: SimEvent) => void): () => void;
  stateHash(): string;                        // for the determinism check
}
```

Commands (capability 4 in CLAUDE.md): `setWorkers(stationId, n)`,
`setOpTimeFactor(opId, factor)`, `setSpeed(transportId, value, unit)`,
`setBufferCapacity(bufferId, n)`, `setSupply(supplyId, {interval|batch})`,
`addSegment(spec)`, `removeSegment(id)`. Commands are part of the determinism input.

## 4. Events

Every event: `{t: number, seq: number, type: string, ...}`. Types (v0.1):

| type | fields | meaning |
|---|---|---|
| `unit.created` | unit, kind, at | a unit (magneto, chassis) starts to exist |
| `unit.boundary.start` / `unit.boundary.end` | unit | D001 lead-time and labour boundary |
| `unit.move` | unit, from, to, arriveAt | position change (transport id + offset or buffer) |
| `unit.completed` | unit, line | leaves the line (throughput count) |
| `op.start` / `op.end` | op, station, unit, workers[] | work on a unit |
| `worker.state` | worker, state, station?, target? | `work`, `idle`, `walk`, `carry`, `wait_part`, `blocked`, `off` |
| `part.arrive` / `part.consume` | part, qty, at | material conservation |
| `buffer.level` | buffer, level | |
| `transport.state` | transport, state, speed | running, stopped |
| `shift.start` / `shift.end` | | |

The event stream plus the scenario is sufficient to draw the world. The 3D view never
invents motion that has no event.

## 5. KPI report (D001 definitions)

```ts
interface KpiReport {
  windowMs: [number, number];
  line: string;
  throughput: {units: number; perHour: number; perShift: number};
  labourMinPerUnit: number;        // paid worker-minutes in window / units completed
  intervalS: number;               // window / units completed, all parallel lines
  intervalPerLineS: number[];
  leadTimeMin: {mean: number; p90: number; n: number};
  wip: {mean: number};
  workersAssigned: number;         // input echo, never a target
  stations: {id: string; utilisation: number; blockedShare: number; starvedShare: number;
             waitPartShare: number}[];
  bottleneck: {stationId: string; rule: string};
  conservation: {unitsCreated: number; unitsCompleted: number; unitsInProcess: number;
                 parts: {part: string; arrived: number; consumed: number; inBuffers: number}[];
                 workers: number};
}
```

Bottleneck rule v0.1: the station with the highest utilisation among stations that are
not starved more than they work; ties broken by upstream position. The rule is part of
the sim, the scorer only tests it.

## 6. Layout of `sim/`

`sim/src/engine/` (queue, clock, prng, distributions), `sim/src/model/` (stations,
transport kinds, workers, supply), `sim/src/kpi/`, `sim/src/load/` (params + scenario
loader and validation), `sim/params/` (data), `sim/scenarios/` (data), `sim/test/`.
