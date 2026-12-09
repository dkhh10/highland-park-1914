# HANDOFF: sim v0.4 segments + scorer hygiene (WIP, sim engineer, Opus 5.5)

Branch contains f57490a (main merged). WIP commit: code NOT yet type-checked or tested.

## Done (written, untested)
- `sim/src/model/types.ts`: StationDef `side`, `sideParam`, `removed?`, `segment?`; TransportDef `sideParam`; BufferDef `removed?`.
- `sim/src/load/scenario.ts`: optional transport `sides: {"param": <list param>}` (one side per work station, line order).
- `sim/scenarios/magneto_B.json`, `magneto_B_early.json`: reference `magneto.B.stations.side_14` / `magneto.B_early.stations.side_18`.
- `sim/src/model/state.ts`: `simstate/0.2`, `GeoState` (live stations/transports/buffers, routing versions, segments), `UnitRt.rv`, `routeStep`, `currentStep`.
- `sim/src/model/geometry.ts` (new): initGeo (original segments: chain = each station zone `<station>.seg`; hand slide = each WIP buffer `<buffer>.seg`), liveModel, routeOf, opRanks, sortOps, segmentView.
- `sim/src/types.ts`: AddSegmentCommand / NewPosition / removeSegment{id, takeOver?}; NOT_IMPLEMENTED_COMMANDS now empty; Layout `layout/0.2` + geometryVersion + segments + station side/sideParam/segment; View `view/0.2` + geometryVersion + segments; StationKpi.active; SegmentStateEvent.
- `sim/src/model/sim.ts` rewritten: live model over state geometry; per-unit routing (ops moved between stations done exactly once per unit); addSegment/removeSegment for paced_chain (insert length at entry/after station/after segment; trigger shifting for units before the insertion point; closing pauses the line entry until all units passed the stretch end, then removes it) and hand_slide (places and/or new positions; closing gates entry to units that still need the segment's work, drains in order); worker.state for every worker at t=0; `line.slot_empty.reason`; `segment.state` events; checkClosing after every event/command.

## Half-done / not started
1. `sim/src/model/view.ts`: buildLayout(m, s) must take the state (signature changed in sim.ts), skip removed stations/buffers, add geometryVersion, segments (segmentView), station side/sideParam/segment; opOf must use routeStep(s, job.unit, d.idx); buildView: schema view/0.2, geometryVersion, segments, skip removed stations.
2. `sim/src/kpi/kpi.ts`: StationKpi.active = !d.removed; bottleneck only among active stations.
3. Run `npx tsc --noEmit -p tsconfig.json && npx tsc -p sim/tsconfig.json`, fix errors; `npx vitest run`.
4. Update `sim/test/model.test.ts` test "addSegment/removeSegment are declared not implemented" (now implemented); `sim/test/view.test.ts` line ~230 special case for initial crews can go.
5. New `sim/test/segments.test.ts`: conservation at every step around add/close/remove (chain + slide), each completed unit gets every op exactly once (op.end per unit), Little's law over a window containing the commands, determinism (same hash/event digest twice; snapshot during closing and before add, restore, replay), lead time rises by about L/speed after a chain add, more WIP places never lower slide throughput (mean over seeds), error cases (bench, inside a zone, original removal without takeOver, op not of `from`, duplicate ids, closing twice).
6. Parity plan `scorer/lib/browser_parity.ts` parityInput: add an addSegment (before snapshot at S) and removeSegment (after) for chain and slide scenarios; run `npm run parity`.
7. Scorer hygiene: `scorer/run.ts` default writes to a scratch dir (e.g. `scorer/out/`, gitignore it), only `--round` allocates `docs/qa/round-NN`; update `docs/interfaces/scorer.md`. `.claude/agents/qa-critic.md` does not name the command: NOT edited (agent config); tell the lead the critic must now pass `-- --round`.
8. Leakage: scanDirs + `assets` (GLB: scan only the JSON chunk); new `scorer/leakage_allow.json` (empty entries; each entry {file, jsonPath | linePattern, value, reason}); report "N allowlisted hits"; stale entry fails the check. Do not loosen patterns.
9. Round report: share of estimated values in `world/layout/*.json` (objects with `source`; numeric leaves by nearest `source`) next to the parameter share, information only.
10. `docs/interfaces/sim_api.md` -> v0.4 with "changes since v0.3" (breaking: layout/view schema, layout state-dependent, StationKpi.active, worker.state at t=0, simstate/0.2 snapshots, line.slot_empty.reason, segment.state); update notes_segments.md status.
11. Commit in logical commits (explicit paths; a `node_modules` symlink in the worktree root must NOT be committed), Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>.
