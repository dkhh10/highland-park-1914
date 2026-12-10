# ui/ and world/src: the visitor app (slice 1, magneto line)

- `npm run dev` starts Vite on 127.0.0.1 (root `ui/`); `npm run build:ui` writes `dist/ui/`.
- `npm run check:ui [-- --json out.json]`: check 5 script (`scorer/ui/check_ui.ts`), pass or
  fail per capability of CLAUDE.md §1, exit code 1 unless all pass.
- `npm run check:perf [-- --json out.json --seconds 20 --soak 90]`: check 6 measurement
  (`scorer/ui/check_perf.ts`): load time, median and 1 % low fps per tier and backend.
- Both use the system Chrome through `playwright-core` (`channel: "chrome"`); `--headed` or
  `HP_HEADED=1` shows the window, `HP_UI_CHANNEL` picks another channel.

Interfaces: `docs/interfaces/ui_state.md` (store, actions, test hooks, URL) and
`docs/interfaces/world_scene.md` (scene roots, binding, thinning rules). The sim runs in the Web
Worker through `SimClient`; the main thread imports only types and the scenario/parameter JSON
from `sim/`.

| path | what |
|---|---|
| `ui/src/store.ts`, `actions.ts` | UiState signals and the actions of ui_state §4 |
| `ui/src/simdriver.ts` | worker driver: time, snapshot ring (5 min for 1 h, 15 min for the hour before), KPI log retention 3 h, command replay, KPI polling |
| `ui/src/inspector.ts` | InspectorModel: operations, parameter kinds, citations, live stats |
| `ui/build/sources_plugin.ts` | `docs/sources.md` to JSON at build time (`virtual:hp-sources`) |
| `ui/src/hooks.ts` | `window.__hp` |
| `ui/src/layout.ts` | screen layout (view only): compact layout on coarse pointers or windows under 820 x 560 px (top bar, slim time bar, one bottom sheet / landscape drawer at a time: KPIs, what-if, inspector, settings), hidden interface (`U`, hide buttons, `?ui=0`), one-time touch hint; tests in `ui/test/layout.test.ts` |
| `ui/src/touchhints.ts` | faint thumb-stick rings where a thumb lands (move, look, two-finger height) |
| `world/src/world.ts` | scene roots, props, staged units, stock, chain and sprockets, worker proxies, picking, heatmap |
| `world/src/lineLayout.ts` | line geometry from the sim layout, params and `world/layout/<line>_<state>.json` |
| `world/src/assets.ts`, `instancing.ts` | manifest loading (LODs, sockets, spin/fill parts), GPU instancing per asset |
| `world/src/envBuild.ts` | building shell + `expandEnvInstances()` components (built once, both states) |
| `world/src/cameras.ts` | matched cameras from `world/cameras/R0xx.json` |
| `world/src/photo1914.ts` | "1914 photo" post-process (first version; lighting agent owns the look) |
| `world/src/camera.ts` | walk / fly / tour / matched rig, touch sticks (dead zone, tap = pick, two fingers on one side = height in fly) |
| `world/src/frame.ts`, `layout.ts`, `instances.ts` | environment agent's frame conversion, plant.json loader, instance expansion |

- `npm run render -- --camera R001 --state A --t 1800 --mode photo1914|colour --out renders/dev/ui/`
  (`scorer/ui/render.ts`): headless matched-camera render, canvas only, PNG + JSON sidecar;
  `--pose x,y,z,yaw,pitch` instead of a camera, `--repeat N` checks the PNG is identical.

Not bound yet: worker assets (`assets/char/*`, `anim_map.json`, `workerVariant.ts`): workers are
capsule proxies behind the same per-worker interface. Parts troughs are drawn full: the sim has
no small-parts buffers. Lightmaps and probes: a neutral room environment and one sun stand in.
