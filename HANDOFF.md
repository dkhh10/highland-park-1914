# HANDOFF: slice 1 shop shell, second pass (environment builder)

Branch: worktree-agent-af127bf0f5fd64fa4. Latest local `main` is merged (c1bdbdd). This handoff was written at a checkpoint before suspension.

## Done
- Read everything the task names: world_scene.md §12, magneto_location.md, plant.json, instances.ts, build_env.py, pack_env.ts, expand_instances.ts, world.test.ts, layout.ts, render_line.py, the magneto_A/B layouts and the manifest.
- Inspected photos R001, R003, R004, R006, R108 and R109. R108, R109 and R006 were extracted from the S001 PDF page images 40, 307 and 308 with `pdfimages`, in the main checkout at `docs/reference/S001/raw/`, which is git-ignored.
- **No file in the repo has been changed yet.** The analysis and plan are below.

## Glazing side (south-east block, N-S ridges): judgement EAST, confidence low-medium
- R108 (1913, S001 p.19) shows work "moving toward the back of the picture", so the camera looks downstream, which is east (flow runs W to E, drive end east, S001 p.110). Roof glazing is visible at the top of the frame. Inside a sawtooth roof you see the glass when you look the way it faces, so the glass faces east.
- R004 looks west from the east end. Its overhead is dark and opaque, with a light beam grid. That is consistent with looking at the back slopes.
- R003 looks west from the operator (south) side, judged from the workers who face N and appear in profile facing right. Its overhead is dark, which is also consistent.
- R001 looks downstream (east): bare flywheels in front, magnets further on. Its distant top band is bright and hazy. That does not contradict east-facing glazing, which would only enter the frame beyond about 40-75 ft at a tilt of about 10° down. The research reads this band as an opaque plane; that is a weak conflict to record.
- R006 and R109 look upward, and their direction cannot be determined.

## Plan (next steps, in order)
1. **plant.json, `structure.bldg.shop`**
   - Add `blocks` with the extents and provenance of each block:
     - west: X 268-427, Y 30-850 (north wall at about 850, from Automatic Screw Machines Y 776-846). This fixes the department warning.
     - SE: X 483-741, Y 30-568, ridges N-S, glazing E (estimate, reasons above).
     - NE: X 483-741, Y 621-775, ridges E-W, glazing N.
   - Change the `bldg.shop` footprint Y to [30, 850] and note that the footprint is L-shaped.
   - Heights: girder underside 10 ft, girder depth 18 in, valley 13 ft, ridge 20 ft (rise 7 ft), glazing at 70°.
   - Columns: Ø8 in pipe, with knee braces having 3-ft legs.
   - Grid: valleys / X lines at 483 + 20n. In the SE block the Y rows are 41.5 + 20n (estimate), so that the magneto line at Y 151.5 runs mid-bay, with 10 ft of clearance (research §5 item 11).
   - Replace `valleyTruss` with `girder`.
   - Shafting at 9 ft. Lamps: 18-in domes with their bottom at 8 ft. Floor: planks in the transmission bay, wood blocks elsewhere.
   - Craneway No. 2 at X 483-734 and Y 568-621, not snapped. The strip X 734-741 gets a flat roof and an end wall in the shell.
   - Add gaps C1, C2 and C3 as open items.
2. **instances.ts**
   - Per-block tiles. The SE block uses rotZ -90, with the origin at (x0, y0 + 20·sx).
   - Columns with rotZ matching the girder direction. Girders run across the valleys, which is E-W in the SE block.
   - New ids:
     - `env.shop.girder.20ft`, which replaces `env.shop.valley_truss.20ft`; drop the old id from the manifest and delete its glb.
     - `env.shop.lamp_pendant`, `env.shop.tarpaulin` (north side of the line, Y about 158, X 530-590) and `env.shop.column_mark` (white band; the glyph texture is left to the materials agent).
     - `mach.shafting.line_shaft.20ft`, `mach.shafting.hanger.drop`, `mach.shafting.pulley.d24` / `.d36` and `mach.shafting.belt_drop` (belt drops only over the machine departments).
   - Craneway No. 1 runs to Y 850. North walls go at 775 (east half) and 850 (west half).
3. **build_env.py**
   - New and revised asset functions. Materials single-sided except glass and cloth.
   - Two floor materials.
   - Write the mach.* exports to `assets/mach`.
4. **pack_env.ts**
   - META entries for the new ids, routing by class prefix, and removal of the obsolete manifest id.
5. **Tests**
   - Update world.test.ts (column X set, area check, the 770 to 775/850 changes).
   - Run `npx vitest run world` and `npx tsc --noEmit`.
6. **Cameras**
   - Revise R001 (north side, west end, looking E) and R004 (east end, looking W).
   - Add:
     - R003: about X 575, Y 145, looking W.
     - R108: north side, west end, looking E, aspect about 1.26.
     - R006: SE block, looking E and up about 25°, position unknown (C1).
   - Render the side-by-sides in Cycles at about 32 samples. Load the line through `render_line.py`'s `build()`.
   - Commit a PD crop of R108 (p040 image, approx. x 72-848, y 612-1228) to `docs/reference/photos/`.
7. Run `npm run build:env` (one Blender process only), then commit in logical commits. Do not push.
