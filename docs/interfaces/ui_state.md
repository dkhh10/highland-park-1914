# Interface: UI state and controls (`ui/`)

Status: v0.1 (2026-12-09). Owner: chief architect. Change it only through the lead.
Consumers: frontend, world, QA critic (check 5 script), sim worker client.

## 1. Stack

TypeScript, Vite, Three.js (WebGPU renderer with WebGL2 fallback). UI panels in Preact
with signals; no other runtime framework. The simulation runs in a Web Worker through the
typed client described in `sim_api.md`; the main thread never imports `sim/src` model code
directly.

## 2. Data flow

```
user input ─▶ actions ─▶ store ─▶ sim worker client ─▶ worker (sim)
                           ▲                               │ snapshots, events, KPIs
                           └───────────────────────────────┘
store ─▶ world (camera, selection, overlays, tier)      store ─▶ panels
```

- The store is the only place UI state lives. The world and the panels subscribe; neither
  talks to the worker directly.
- Everything a visitor can change in the model goes to the simulation as a `Command`
  (`sim_api.md` §3) and is kept in `whatIf.commands`, so a session can be reset, shared and
  replayed deterministically.

## 3. Store shape

```ts
interface UiState {
  scenario: {state: "A" | "B"; slice: string; scenarioIds: string[]; seed: number};
  time: {simMs: number; running: boolean; speed: number;      // 1 … 1000
         clock: string;                                        // derived shift clock time
         scrub: {minMs: number; maxMs: number}};               // range covered by snapshots
  camera: {mode: "walk" | "fly" | "matched" | "tour"; matchedId?: string;
           position: [number, number, number]; yaw: number; pitch: number};
  selection: null | {kind: "station" | "worker" | "unit" | "transport" | "buffer";
                     id: string};
  inspector: null | InspectorModel;                            // derived from selection
  whatIf: {commands: Command[]; dirty: boolean};
  kpi: {report: KpiReport | null; history: KpiSample[]; windowMin: number};
  overlays: {heatmap: "off" | "utilisation" | "blocked" | "starved";
             labels: boolean; photo1914: boolean};
  quality: {tier: "high" | "medium" | "low"; renderer: "webgpu" | "webgl2"};
  load: {phase: string; progress: number; errors: string[]};
}
```

`InspectorModel` for a station: station id, operations (id, name, description), for each
parameter used: value, unit, kind (`sourced`, `derived`, `estimate`, `fitted`), source id
resolved to the `docs/sources.md` entry (title, page, quote, confidence), and live stats
(utilisation, blocked, starved, waiting for parts, units done, mean and last cycle time).
For a worker: station, state, current operation with start and expected end. Estimated and
fitted values are visibly marked as such; the inspector never shows a number without its
kind and source.

## 4. Actions

`setState(A|B)`, `play()`, `pause()`, `setSpeed(x)`, `scrubTo(ms)`, `reset()`,
`setCamera(mode, id?)`, `select(kind, id)`, `clearSelection()`,
`setWorkers(stationId, n)`, `setOpTimeFactor(opId, f)`, `setLineSpeed(transportId, v)`,
`setBufferCapacity(bufferId, n)`, `setSupply(supplyId, spec)`, `addSegment(spec)`,
`removeSegment(id)`, `undoWhatIf()`, `clearWhatIf()`, `setOverlay(key, value)`,
`setTier(tier)`.

- `setState` loads the other scenario set and layout, clears the what-if list (after a
  visible notice) and keeps the camera where it is.
- `reset` restores the initial snapshot and replays nothing; `clearWhatIf` additionally
  drops the commands.
- Scrubbing backwards restores the nearest earlier snapshot and steps forward to the
  requested time with the recorded commands, so the result is identical to the first pass.
  Snapshots are kept every 5 simulated minutes inside a rolling 2-hour range.

## 5. KPI panel

Shows, per line and for the selected state: units per hour and per shift, labour minutes
per unit, interval, units in progress, lead time (mean and 90th percentile), utilisation
per station, current bottleneck. Definitions are those of D001 and each figure has a
tooltip with its definition. The panel shows simulated values only. Historical figures
may be shown for comparison, but they are loaded from a file under `docs/` or `scorer/`
through the UI's data layer at run time and never bundled into, or read by, anything
under `sim/`; the slice-2 holdout figures are not shown at all before the holdout
judgement (D003).

A change made through the what-if controls must be visible in the panel within 2
simulated minutes (check 5): the panel uses a short rolling window (default 10 simulated
minutes) next to the since-start figures.

## 6. Controls

- Walk: pointer lock, WASD and arrows, shift to run, collision with floors, walls,
  machines; eye height 1.65 m. Fly: free camera, Q/E for height, no collision. Touch:
  two virtual sticks. `F` toggles walk and fly, `Space` play and pause, `1…5` speed
  presets, `H` heatmap, `P` 1914 photo mode, `Esc` releases the pointer.
- Click or tap selects the nearest pickable under the pointer using the `_pick` proxies.

## 7. Test hooks (check 5)

- Every control has a stable `data-testid` (`state-switch`, `time-play`, `time-speed`,
  `time-scrub`, `time-reset`, `camera-mode`, `kpi-panel`, `kpi-<metric>`, `inspector`,
  `inspector-citation`, `whatif-workers`, `whatif-optime`, `whatif-speed`,
  `whatif-buffer`, `whatif-supply`, `whatif-add-segment`, `whatif-remove-segment`,
  `overlay-heatmap`, `quality-tier`).
- `window.__hp` exposes a read-only test API: `getState()`, `whenIdle()`,
  `simNow()`, `kpis()`, `pick(kind, id)` (selects without pointer aim),
  `teleport(position, yaw, pitch)`, `frameTimes()` (last 600 frame durations),
  `stateHash()`. It never bypasses the store: `pick` and `teleport` dispatch the same
  actions as the controls.
- The page reports console errors and long frames (> 100 ms) through `__hp.health()`.

## 8. URL

`?state=B&slice=magneto&seed=1&t=3600&cam=fly&tier=medium` restores a view. What-if
commands are not put in the URL in v0.1.
