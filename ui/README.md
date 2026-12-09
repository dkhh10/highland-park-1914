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
| `ui/src/simdriver.ts` | worker driver: time, 5-min snapshots in a 2-h range, command replay, KPI polling |
| `ui/src/inspector.ts` | InspectorModel: operations, parameter kinds, citations, live stats |
| `ui/build/sources_plugin.ts` | `docs/sources.md` to JSON at build time (`virtual:hp-sources`) |
| `ui/src/hooks.ts` | `window.__hp` |
| `world/src/world.ts` | scene roots, proxies, instanced units/men/chain, picking, heatmap |
| `world/src/camera.ts` | walk / fly / tour rig, touch sticks |
| `world/src/binding/*` | local stand-ins owned elsewhere (see merge notes below) |

Merge notes (files other agents own on their branches):
- `world/src/binding/frame_local.ts` duplicates `plantToWorld()` of `world/src/frame.ts`.
- `world/src/binding/geometry.ts` reads `world/layout/<line>_<state>.json` itself; switch it to
  the environment agent's layout loader.
- `world/src/binding/photo_local.ts` is a CSS stand-in for `world/src/photo1914.ts`.
- `world/src/binding/assets_local.ts` loads `assets/manifest.json` entries by id
  (`part.flywheel.magnets16`, `part.flywheel.bare` so far) and falls back to proxies.
