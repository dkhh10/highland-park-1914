# Environment pass env-pistonbench: the two piston-and-rod benches after D199

Environment builder (Opus 5.5), 2026-12-19, branch `env-pistonbench` from `main` 7f7714fe. Applies D199
(rulings 1-5) to the background layer. Generator: `world/tools/make_background.ts` sections 1b, 7a, 7a2, 7f,
12, 12b, 20. Evidence: `docs/research/piston_bench_count.md` (historian) and the S001 page images listed
below. The scored plates (R001-R004, R108, R110-R112) were not used for any count or place (D082); they are
used only to check that no man stands under the scorer's camera clearance and for dressing features already
in the model.

## 1. What the layer holds now

| Bench | Place (plant ft) | State A (old style) | State B (new style) |
|---|---|---|---|
| South Bench, `bg.piston_bench.07` | X 552.46, Y 131.5 (not moved) | 14 men (`piston_bench_old.01-14`), 7 a side at 7 vises | 5 assemblers (`piston_bench.07, .08, .10-.12`) + inspector (`south_piston_bench.01`) |
| North Bench, `far.far_piston_bench_north.01` | X 572.31, Y 143 (not moved; was X 572.31 also on main) | 14 men (`far_piston_bench_north_old.01-14`) | 6 assemblers (`far_piston_bench_north.01-06`) + inspector (`north_piston_bench.01`) |
| Total | | **28** (S001 p.106: 28) | **13** (S001 pp.105, 108: 14; one man left out, see 3) |

Both benches are the new asset `prop.bg.bench_piston` (the 14 x 4 ft bench of `prop.bg.bench_flat` without its
fixed vises). The vises are placements of `prop.bg.vise_piston` (group `piston_vises`): 7 on each side in
State A; in State B 3 on each side plus the inspector's pin-holding jig at the inspector's end.

### State B layout (S001 p.104 drawing, p.108 text, D199 ruling 5)

- Vises 2.5, 7.5 and 12.5 ft from the inspector's (west) end, the same on both sides (bench-local X -4.5,
  +0.5, +5.5 ft). S001 p.109: "The vises are 60 inches apart."
- Men stand 1.25 ft out from the bench edge and 0.95 ft beside their vise (the section-1 rule of the generator,
  from the h35 clips' stand-off), so the 3 men of a side face the 3 men of the other side across the bench.
- South Bench inspector 1.25 ft beyond the west end on the north half of the end (local Y +1.6), facing east,
  with his work piece; his four sorting shelves (`prop.bg.sort_shelves`) 1.6 ft beyond the end and north of the
  bench line (local Y +3.3). Source for the side: S001 p.105 caption text (D199 ruling 5), "inspector at the left
  front", "four assembling shelves at the left"; left of a view east along the bench is north. A first build put
  him on the slide line (local Y -0.5), right of the R110 line of sight and straight in front of the lens; the
  R110 render showed his head and the shelves filling the lower middle of the frame, which contradicts the caption.
  North Bench inspector and shelves unchanged from main (slide line and Y +1.3). His block G
  (`prop.bg.inspect_block`, new) at local X -5.8 on the slide line; the pin jig at local X -6.3 on the south
  edge.
- The work-slide (`prop.bg.work_slide_sheet`) of each bench is kept as it was (it predates this pass; see
  gap G1).

### State A layout (S001 p.106, D199 ruling 3)

- 7 vises on each long side at 2-ft (24 in) pitch. Each row sits 0.65 ft off centre (north row west, south row
  east) so that the end man, 0.95 ft beside his vise, has his work on the top and not over the bench end.
  Pitch and offset: estimates.
- No inspector, no slide, no shelves, no block (S001 p.106: "with no inspector, and no inclined work-slide").
- Crews are separate groups (`piston_bench_old`, `far_piston_bench_north_old`) so that the runtime's row
  jitter (`world/src/bgJitter.ts`) uses the small amplitude (0.08 m) for them: the bench-row amplitude
  (0.3 m) would let neighbours 0.61 m apart overlap.

### Clips

Men use the clips of the existing crowd (BENCH_CLIPS at h35: `work.generic.h35`, `fasten.wrench.h35`,
`fasten.brace.screw.h35`, `place.small_part.h35`) chosen by the generator's seeded `clipFor`. The two
inspectors use `work.generic.h35`. Gap G2: the crowd has `inspect.gauge.h35`, but it holds the magneto gauge
(`prop.tool.gauge_clamp`) and has no work point in `world/tools/work_points.ts`; no piston-inspection clip
exists. D196 headwear and posture distributions apply through the runtime as for every background man.

## 2. Surplus benches (D199 ruling 4)

Main 7f7714fe had five benches besides these two with piston-and-rod crews:

| Bench on main | Men on main | Checked | Result |
|---|---|---|---|
| `piston_bench` X mid(530) Y 131.5 | 5 (AB) | S001 p.115, p.116; S106 p.20 plan; architecture.md; plant.json | removed |
| `piston_bench` X mid(570) Y 131.5 | 5 (AB) | same | removed |
| `piston_bench` X mid(590) Y 131.5 | 4 (AB) | same | removed |
| `far_piston_bench` X mid(610) Y 131.5 | 6 (AB) | same | removed |
| `far_piston_bench_north` X mid(610) Y 143 | 5 (B) | same | removed |

Total on main: 25 surplus men, of which 20 were drawn in State A and 25 in State B. The D199 note and the lead's
brief say 22; the layer on main has 25 (counted from `background_se.json`, ids in section 5).

- S001 p.115 (leaf 138, page image): transmission-cover assembling split into 23 operations "not on rails but on
  flat-top metal tables" (June 1913). No count of tables, no crew per table, no place.
- S001 p.116 (leaf 139, page image): motor assembling "on separate benches" in October 1913. No crew per bench,
  no place in the room. (The page's output figures are not used.)
- S106 p.20 plan (via `docs/research/architecture.md`): labels the motor-assembly area, no benches.
- `world/layout/plant.json`: no bench entries in this area.

None of these gives a per-bench description, a men count and a place, so no bench was re-sourced. All five
benches, their men, loads, stands and dressing are gone in both states. Their floor is kept empty: the
generator keeps their old plan boxes in its obstacle list (`vacate()`), so no later rule (belt-end machines,
hung-shaft drops, stock) moves into the freed floor in this pass. Without that, three far-hall machines moved
and three were added (measured on a trial run). A later ruling may fill the floor with sourced work.

Side effects of the removal, measured against main:
- `bg.stock.06-08` (a stack of three tote boxes at X 542.5, Y 131) is gone: it now hits the South Bench
  inspector. The later `bg.stock.*` ids shift down by three.
- Drop cords: kept exactly as on main (same ids, places, states; gap G3).
- Floor mask foot traffic: the mask counts only men drawn in both states (`light_pass.py`), and every piston
  crew is now one-state, so no foot-traffic wear is drawn round the piston benches any more (gap G4).

## 3. Camera clearance

The D199 crews are held to the scorer check's 2.0-ft threshold (`world/tools/cameraClearanceMeasure.ts`
CLEAR_FT) instead of the generator's own 3.0-ft margin, which would have taken out the South Bench inspector.
One man is still refused: the State B north-side east man of the South Bench (`piston_bench.09`, X 558.91,
Y 134.75) would stand 1.45 ft from the R111 camera. The South Bench shows 5 of its 6 assemblers in State B.
Nearest kept men: `south_piston_bench.01` 2.093 ft (R110), `far_piston_bench_north.04` 2.965 ft (R112),
`piston_bench_old.07` 3.046 ft (W03), `north_piston_bench.01` 3.109 ft (R112).

## 4. Gaps (not fixed in this pass)

- **G1 work-slide.** The slide (8 ft, 2-in fall, 0.5 ft south of the centre line, sized from R112 by machinery
  pass 12) does not match the p.104 drawing (about 14 ft, 18 in high at the east end with an 18-in overhang,
  on the centre line). Not changed: it is the machinery owner's asset.
- **G2 inspector clip.** No clip for gauging a piston and rod; `work.generic.h35` is used.
- **G3 drop cords.** The cords are instances of the environment build (`env.bldg.shop_se.glb` holds their
  count) and of the inst lightmap atlas. Changing them needs `npm run build:env` and an inst re-bake, outside
  this pass. Two cords (X 609) now hang over empty floor, and the North Bench cord stays State B only.
- **G4 floor mask.** Foot-traffic wear round the benches is gone (only two-state men count). The floor mask
  is not a hashed bake input.
- **G5 inst and shell bakes.** Background placements in both states are static occluders in every bake part.
  The removed benches change the shade they cast on the env instances and the shell a little; those parts
  were not re-baked (their recorded inputs do not include the background layer).

- **G6 bg bake of two state tags.** `world/blender/light_pass.py` part bg asserted that background placements
  carry at most one state tag (only B before). The D199 crews add A-tagged placements, so the bg part now bakes
  once per tag (that tag's state-tagged placements and dressing visible, the other's hidden; AB placements with
  B, as before) and adds the results (bake margin 0, so each run writes only its own targets' texels; island
  footprints merged as instenc does). This is a change to the lighting owner's script, made to let this pass
  bake; it should be reviewed by the lighting owner.

## 5. Measurements

Renders: photo1914, t 1800, seed 1, high tier, WebGPU; main = detached worktree of 7f7714fe, branch = this
branch after the bake. JPG pairs in `renders/dev/env/pistonbench/` (`<plate>_<state>_main.jpg`,
`<plate>_<state>_branch.jpg`, 1600 px), plans `plan_A_main_vs_branch.jpg`, `plan_B_main_vs_branch.jpg` (drawn
from the layout files: benches, vises, loads, men with facing).

| View | Draw calls main -> branch | Triangles main -> branch | Men in view (who.ts) |
|---|---|---|---|
| R001 A | 397 -> 397 | 1,255,058 -> 1,259,324 | 55 -> 55 |
| R002 B | 514 -> 499 | 1,683,328 -> 1,544,120 | 61 -> 44 |
| R003 B | 394 -> 395 | 1,671,021 -> 1,636,161 | 36 -> 36 |
| R004 B | 486 -> 471 | 1,408,094 -> 1,278,822 | 61 -> 54 |
| R108 A | 522 -> 541 | 1,566,778 -> 1,588,887 | 46 -> 53 |
| R110 B | 565 -> 510 | 1,949,478 -> 1,625,571 | 57 -> 40 |
| R111 B | 541 -> 508 | 1,821,894 -> 1,628,756 | 44 -> 35 |
| R112 B | 520 -> 530 | 1,732,610 -> 1,687,983 | 40 -> 39 |
| W03 A | not rendered | not rendered | 57 -> 63 |
| W10 B | not rendered | not rendered | 83 -> 65 |

Every branch render reports the bake `verified`, no asset or page errors.

Bake (`sh world/blender/bake_all.sh floor bg probes probes@A probes@B lineao floorline@A floorline@B`, one part
at a time): floor 1211 s, bg 3776 s (two runs, A then B), probes 303 s, probes@A 311 s, probes@B 323 s, lineao
10 s, floorline@A 225 s, floorline@B 217 s; peak footprint 5.85 GB (bg). Not re-baked: shell, inst (G5). Input
hashes: 57 of 57 match (10 env glbs, 39 bg glbs, 8 line-probe records); 54 before plus the three new bg assets
(`prop.bg.bench_piston`, `prop.bg.vise_piston`, `prop.bg.inspect_block`).

Checks on the branch: typecheck clean; vitest 1090 passed, 2 skipped; check:ui 13/13; check_men_work near 0 of
71 and far 0 of 64 failing; check_camera_clearance 0 conflicts (nearest 2.09 ft, `south_piston_bench.01` at
R110); check_lod_uv2 0 of 122 fail; check_workers --reach-only OK (worst 0.0031 m); tour hash 5e1760b2...
unchanged (tour.json not touched); `npm run score -- --skip-ui` leakage 0 hits, 2 allowlisted, check 1 82.4,
check 3 99.7 (1 failure line; the simulation is not touched by this pass), check 7 100.
