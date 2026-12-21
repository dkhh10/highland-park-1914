# Far-field content plan (D229 ruling 3a)

Machinery builder, branch `mach-farfield`, 2026-12-21. CPU only. Everything here was computed from the
layout files by `world/tools/farfield_inventory.ts`. It is not a render. "In view" means the item's
reference point is inside the camera's pinhole frustum, more than 15 m from the lens and inside the
south-east block. **Occlusion is not modelled**, so every count is an upper bound. That matters most for
R003, which looks NNW across hung sheets.

## 1. Inventory now (main + the audit's men removals; before the far-field layer)

Things beyond 15 m in each matched view. Shafting means shafts, pulleys and hangers; structure means
columns, pipes, girders and cords.

| Cam | st | men | machines | belts | shafting | lamps | WIP/stock | benches | structure |
|---|---|---|---|---|---|---|---|---|---|
| R001 | A | 19 | 61 | 145 | 307 | 54 | 49 | 0 | 278 |
| R002 | B | 20 | 53 | 68 | 200 | 41 | 110 | 5 | 232 |
| R003 | B | 14 | 32 | 268 | 489 | 80 | 18 | 0 | 418 |
| R004 | B | 22 | 18 | 26 | 113 | 21 | 160 | 15 | 99 |
| R108 | A | 18 | 61 | 148 | 315 | 56 | 39 | 0 | 314 |
| R110 | B | 19 | 59 | 78 | 248 | 55 | 48 | 0 | 290 |
| R111 | B | 18 | 61 | 147 | 306 | 57 | 37 | 0 | 292 |
| R112 | B | 19 | 62 | 324 | 585 | 100 | 43 | 0 | 543 |

**Reading.**
- The far field is overhead-heavy: belts, shafting, lamps and glazing are present in every view.
- The floor is sparse: 14-22 men and 18-62 machines against 68-324 belts.

**By department, whole block, State B (layout counts):**

| Department (S106 p.20) | sq ft | men | machines | belt drops | Sourced expectation |
|---|---|---|---|---|---|
| Cylinder Machining | 19,894 | 12 | 27 | 184 | close-grouped machine tools, each belted (S001 pp.405-406, 422-423; R039/R040) |
| Piston | 5,428 | 0 | 0 | 52 | banks of lathes, 1 man to 2-4 machines (S001 leaf 232) |
| Piston Ring | 5,096 | 0 | 1 | 62 | 2 machines per man (S001 leaf 237) |
| Differential Case / Gear / Gears | 10,770 | 1 | 12 | 84 | machine tools |
| Brake Band, Cylinder Head | 9,868 | 5 | 9 | 76 | machine tools |
| Tool Room | 7,800 | 0 | 0 | 81 | machine tools |
| Pressed Steel | 21,600 | 0 | 0 | 217 | "belt conveyor between 2 rows of light punch presses" (plan caption) |
| Motor Assembly | 10,153 | 22 | 32 | 34 | motor_B list: about 104 men on the lines and side benches + 14 piston bench; motor_A: 1,100 men on benches in Oct 1913 (S001 p.116) |
| Block Test | 6,272 | 11 | 19 blocks | 0 | one tester to every block (S001 p.132) |
| Transmission Cover | 5,460 | 24 | 36 | 36 | 23 men (S001 p.115, transmission_B) |

**Free drive ends.** The dressing's small belt drops and countershafts end at "placeholder machine
pulleys until the machinery builder places machines" (dressing_se.json beltSmall). In the machining
departments, 160 of 1,124 drive ends carry a machine. The rest are belts to nothing.

## 2. Proposals, each with its source and cost

Costs are per matched view and computed by `farFieldCost()`:
- draw calls by the background LOD rule;
- far men at 1.46-1.48k triangles each (`char.worker.*.far`).

| # | Proposal | Source | Cost | How it is instanced | Status |
|---|---|---|---|---|---|
| P1 | A machine tool on every free drive end of the machining departments (Pressed Steel excluded) | S001 pp.405-406, 422-423, p.39; unmatched R039 lower, R040; S106 plan; dressing beltSmall note | 402 machines; per view 0-12 draw calls (lathe, drill press and miller at levels 1/2), 1.7k-23k triangles | 3 culled sets (AB), no shadow, off on the low tier | **built** |
| P2 | Operators at 0.5 per machine per department, the existing men counted; their work piece in drill presses and millers | S001 leaf 232 (p.209), leaf 237 (p.214): 1 man per 1-4 machines | 210 men, 146 work pieces (73 mill_work, 73 drill_jig); up to +2 sets | crowd far LOD; no new draw call (the body sets exist) | **built** |
| P3 | A tester at every motor-test block | S001 p.132 "one tester to every test-block" | 11 men | crowd | **built** |
| P4 | One man per cylinder block on the existing motor benches | S147 p.21 ("one or two men"), S001 pp.116-118, S145 p.975 | 6 men | crowd | **built** |
| P5 | Motor-assembling lines (two lines of ways, about 104 men in State B; benches with up to 1,100 men per day in A) | S001 pp.113-124, 116; sim/params/motor_A/B | about 80-100 men + ways; places unknown (no source gives the layout) | new `prop.bg.motor_ways` asset (Blender) + this layer | **queued**: needs a layout source (historian) and an asset; until then the bench crews of P4 stand in |
| P6 | Punch presses on the Pressed Steel belt conveyor | S106 plan caption | about 185 drive ends; 1 new set | new press asset (Blender, not lightmapped) | **queued**: asset build |
| P7 | Finished-part stock at machines (totes of turned pieces, piles of blanks) | S001 p.276 "the piles of fly-wheels at each machine"; R040 upper; R109/R114 totes | 1-2 sets | extend this layer with a `stock` rule (prop.box.tote, prop.bg.flywheel_stock) | queued (CPU-only, next pass) |
| P8 | Belts and pulley faces as real leather and turned iron (polished pulley rims, light leather) | material physics; R039/R040 (pale belts) | 0 draw calls | material change of `mach.shafting.*`, which are in the bake | **queued** for the materials re-bake: no per-view value |

**Highlights come from what is placed, not from a per-view value:**
- shirt tones follow the costume census (S379, `decodeWorker`);
- machines and work pieces keep their library materials (cast iron, machined steel);
- no tone, exposure or brightness was changed.

## 3. After the far-field layer (P1-P4 built)

| Cam | men > 15 m before → after | machines before → after | layer cost: props / draw calls / triangles; men / man triangles; nearest prop |
|---|---|---|---|
| R001 | 19 → 48 | 61 → 108 | 66 / 5 / 6.0k; 29 / 42.7k; 49.1 m |
| R002 | 20 → 36 | 53 → 66 | 18 / 5 / 1.8k; 16 / 23.5k; 51.9 m |
| R003 | 14 → 68 | 32 → 136 | 142 / 14 / 17.6k; 54 / 79.4k; 35.7 m |
| R004 | 22 → 23 | 18 → 18 | 0 / 0 / 0; 1 / 1.5k; - |
| R108 | 18 → 51 | 61 → 111 | 69 / 5 / 6.3k; 33 / 48.5k; 45.5 m |
| R110 | 19 → 40 | 59 → 75 | 22 / 5 / 2.1k; 21 / 30.9k; 46.8 m |
| R111 | 18 → 54 | 61 → 115 | 76 / 9 / 8.4k; 36 / 53.0k; 40.6 m |
| R112 | 19 → 110 | 62 → 233 | 238 / 12 / 23.3k; 91 / 134.0k; 41.8 m |

**Performance risk:**
- Not measured: there was no GPU in this pass.
- R112 adds about 157k triangles and 12 draw calls; R003 about 97k and 14.
- The frame is 12.35 ms against 13.5 ms (D232), so **a D171 run is required before merge**.

**Fallbacks** if D171 fails, in order:
1. Draw the layer's sets at level 2 only. This cuts the 9-14 draw calls to 5. Every prop is at least
   35 m from every matched lens.
2. Leave the work pieces out (−2 sets).
3. Cut the men beyond 40 m from the line centre. This is a performance rule, not a source, and must be
   written as one.
