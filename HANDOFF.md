# Handoff: performance block (check 6), suspended mid-task

Branch `worktree-agent-a033e99925a70868f`, fast-forwarded to main 6e98b3d. One WIP commit; nothing pushed.

## Done (measured)

- **Frame profiler.** `world/src/perf.ts` FrameProfiler (`prof`), exposed as `__hp.frameProfile()`.
  It records, per frame, the time in each section of the frame callback (sim.tick, rig, upd.units/workers/crowd/stock/chain/cull,
  lit, render, labels, warm). It also records the time in sim message handlers (msg.view, msg.time, msg.kpis), Preact panel renders
  (ui.render), counts of new pipelines and shader programs (from `renderer._pipelines`), JS heap and heap drops, exposure readbacks,
  and first-use counters (new.stageSet, new.nearMan, new.clipAction, new.toolSet, new.nearProp).
- **Diagnosis tool.** `scorer/ui/perf_profile.ts`. It flies the check_perf tour and reports the long frames with their breakdown.
  `--trace` adds Chrome trace attribution and a CPU profile. `HP_NO_MINIFY=1` (added in `ui/vite.config.ts`) gives readable function names.
- **Cause of the periodic hitch, measured before any fix.** On high, 11 of 15 long frames (26 to 43 ms) were the frame in which a
  unit reached a build stage not drawn before (`new.stageSet=1`). In those frames `render` took 23 to 41 ms against a typical 3.9 ms.
  The other long frames followed the first use of a tool or near prop (new.pipelines 2 to 3). The CPU profile shows the time is
  `NodeManager.getForRender`, that is, the NodeBuilder building a node material on the main thread. The 45-frame period is the
  pace at which units reach new stages at 60x. Medium, low and WebGL2 show the same pattern; on WebGL2 the new-pipeline frames
  take 73 to 78 ms. Message handling, KPI re-renders, GC, exposure readback and culling are all under 1 ms per frame and are not
  the cause.
- **The 800 ms stalls did not reproduce here** (GPU shader cache likely warm). They sit at the same frame indices (about 120 to 137)
  as the new-pipeline events, so my reading is that they are cold pipeline compiles of the same first-use objects. This is an
  inference, not verified.

## Half-done (written and type-checks, NOT yet measured)

Load-time warm-up:

- `PostPass.precompile()` (`world/src/photo1914.ts`) runs compileAsync into the scene pass's render target.
- `World.pumpWarm()` (`world/src/world.ts`) creates and warms every stage set and every LOD level through
  `CulledInstances.prepareLevels` (`world/src/instancing.ts`).
- `Crowd.takeWarm()` (`world/src/crowd.ts`) warms the far bodies, one near man per body, the tool sets and the near-tool templates.
- `loadStage` now waits for the warm-up to finish. `sceneInfo().warm` holds the warm-up stats.

## Next steps

1. Run `HP_NO_MINIFY=1 npx tsx scorer/ui/perf_profile.ts --tiers high,medium --seconds 20 --json <scratch>`. Check that the
   new.stageSet frames no longer spike, and that `__hp.scene().warm.errors` is empty. If they still spike, the cache keys may not
   match (render context or samples). Then try warming by drawing each set once during streaming instead.
2. Residual spikes with no counter: check the shadow-pass first use (castShadow toggling) and AssetInstances.grow.
3. Task 3, tiers: make medium cheaper (pixel ratio 1.0 to 1.25, no GTAO, shorter LOD bands, fewer near men). Add a low proxy run
   to `scorer/ui/check_perf.ts`: `--tier low`, DPR 2, viewport 390x844, CPU throttle 4x, labelled "informative desktop proxy,
   not a phone".
4. Task 4: add a `?perf=1` on-device tour with a result code, and write `docs/qa/phone_run.md`
   (`npm run build:ui` + `npx vite preview --config ui/vite.config.ts --host <LAN-IP>`).
5. Task 5: run check:perf, check:ui, check:photo, tests and typecheck, and report the trust flag.
6. Task 6: report W09 and W01/W06 coordinates only; change no waypoint data.
7. Logical commits, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Delete this file before merge.
