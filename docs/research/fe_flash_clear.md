# Flash lamp clearance: the pan rule may not put the lamp inside a pipe (frontend, fe-flash-clear)

Run date 2026-12-17. Branch `fe-flash-clear` from `main` e2acbaa6. Frontend agent (Opus).
Asked by the lead after lighting pass 35b (status, "midday"): at R111 the pan rule put the 0.15 m
radius flash lamp 6.3 cm from a hung pipe, and at R112 0.144 m from it. No Blender was run. No
frame-time figures were taken. "D178" in code comments is a placeholder id for the lead's
decision entry.

## 1. The rule as it was, and its sources

`lit.ts setFlash` (mirrored in `light_pass.py camera_setup`) places the lamp from the camera alone:
height `pan.height_m` 2.438 m above the floor; `side_m` -0.6 m (left of the camera, from the plate
readings); `fore_m` 0. Sources and estimate ranges (`shop_se.json flash.pan`,
`flash_practice_r18.md` L2, L3, L8):
- Height: "as high as possible" for groups and interiors (S321 par. 523-524, S364), at least 1 ft
  above the heads (S320 p.258), "not closer than two feet to the ceiling" (S321). 2.438 m = 2 ft
  under the 10 ft girder estimate; range 2.06 to 2.44 m. D155 and D173 K1 keep it.
- Side: no source for the distance ("on one side of the camera, quite near it", S321). Estimate
  0.3 to 1.2 m.
- Fore: no source. Estimate -0.5 to +0.3 m (-0.5 = a lamp held by a man behind the camera).
- Flame: `source_m` 0.3 m across (estimate 0.1 to 0.5). The powder flares 0.1 to 0.3 m above the
  trough (`pan.src`, bake 16).

Nothing in the rule looked at the scene.

## 2. Clearance at every scored view and tour waypoint (before)

How it is measured: the distance from the lamp point to the nearest triangle of the static scene
as drawn (the `env` and `mach` roots: shell, dressing, machines, background; not the men, not
the moving units), in the browser. Instanced meshes are taken instance by instance. Tool:
`tools/flash_lamp.ts`. Settings: seed 1, t 1800 s, tier high. Output:
`renders/dev/fe/flash_clear/lamp.json` and `lamp_write.log`. The runtime figures equal light
pass 35b's Blender figures (R111 0.063 m, R112 0.144 m) to the millimetre. The nominal positions
in the plant frame equal 35b's logged lamp position at R111 (170.791, 42.427, 2.438).

Distances above 1.0 m are shown as "> 1.0" (the search collects triangles only within 1 m of the
search volume). R001, R004 and the waypoints do not fire a flash. They were measured with the lamp
placed anyway: for the plates through the diagnosis charge, for the waypoints through the
visitor's flash toggle, which is off by default.

| view | flash in its render | nearest static object at nominal | clearance before (m) | clearance after (m) | lamp moved (side / fore, m) |
|---|---|---|---|---|---|
| R001 | no (daylight) | none within 1 m | > 1.0 | > 1.0 | no |
| R002 | yes | none within 1 m | > 1.0 | > 1.0 | no |
| R003 | yes | hung pipe | 0.495 | 0.495 | no |
| R004 | no (daylight) | background line shaft | 0.831 | 0.831 | no |
| R108 | yes | canvas screen (State A) | 0.533 | 0.533 | no |
| R110 | yes | hung pipe | > 1.0 | > 1.0 | no |
| **R111** | yes | hung pipe `env.shop.pipe_hung.20ft` | **0.063** | **0.316** | **-0.60 / 0 → -0.35 / -0.15** |
| **R112** | yes | same hung pipe | **0.144** | **0.313** | **-0.60 / 0 → -0.45 / -0.10** |
| W01 | toggle only | none within 1 m | > 1.0 | > 1.0 | no |
| **W02** | toggle only | line shaft `env.mach.shafting.line_shaft.20ft` | **0.049** | **0.312** | **-0.60 / 0 → -0.35 / +0.25** |
| W03 | toggle only | none within 1 m | > 1.0 | > 1.0 | no |
| W04 | toggle only | background pipe lattice | 0.853 | 0.853 | no |
| W05 | toggle only | background pipe lattice | > 1.0 | > 1.0 | no |
| W06 | toggle only | background pipe lattice | 0.916 | 0.916 | no |
| W07 | toggle only | background pipe lattice | 0.767 | 0.767 | no |
| W08 | toggle only | belt jack 8 ft | 0.322 | 0.322 | no |
| W09 | toggle only | column | 0.589 | 0.589 | no |
| W10 | toggle only | none within 1 m | > 1.0 | > 1.0 | no |

Geometry at R111 and R112 (probe `renders/dev/fe/flash_clear/scripts/flash_lamp_probe.mts`): the
pipe instance's world box is 2.329 to 2.395 m high and 0.31 m deep across the run. The nominal
lamp, 2.438 m up, sat 4.3 cm above the pipe's top and 1 cm beside its box edge. So the lamp was
resting on the pipe. W02 also failed: the lamp sat against the line shaft. W02 has no flash in
the tour, but a visitor who switched the flash on there got a lamp inside the shaft.

## 3. The rule change

**Constraint.** The lamp point must be at least **0.30 m** from every static surface
(`world/lighting/flash_lamp.json rule.clearance_m`). Reasons:
- 0.30 m is the flame's radius (0.15 m, from `source_m`) plus a margin of the same size. The
  flare rises 0.1 to 0.3 m above the trough, so a surface closer than the flame's own size is in
  or at the flare. A photographer cannot fire a pan in that place.
- It equals the runtime flash shadow map's near plane (0.3 m). Nothing near the lamp is then left
  out of the shadow, so the Cycles reference needs no exception.
- It was chosen before any render and not from a plate (D082).

**Direction and order** (`world/src/lit/flashClear.ts`; `rule.order` and `order_src` in the
data file):
1. If the nominal position is clear, keep it unchanged. This applies to every view in the table
   except R111, R112 and W02.
2. Otherwise, at the nominal height, try every (side, fore) on a 5 cm grid through the nominal,
   inside the rule's own estimate ranges: side 0.3 to 1.2 m on the plate-reading side, fore
   -0.5 to +0.3 m. Test them nearest first. Ties go further back, then nearer the camera.
3. If no position at that height is clear, go one step (5 cm) lower and repeat, down to the
   height range's lower bound of 2.06 m. The lamp never goes above the nominal height.
4. If nothing is clear, use the candidate with the most clearance and flag it `blocked`. No view
   in the table is blocked.

**Why height first.** Every manual we hold asks for the lamp as high as possible (S321, S364)
and a foot over the heads (S320). The side and fore distances have no source. So the unsourced
coordinates give way first, within their stated ranges.

At R111 and R112 the choice is also forced by the geometry. To clear the pipe going down, the
lamp would have to drop to 2.329 - 0.30 = 2.03 m, below the 2.06 m bound. Going up would put it
above the 2 ft ceiling cap. So within the rule's ranges, only a horizontal move can clear the
pipe.

Searching nearest first keeps the plate-reading side and the dose geometry as close to the
nominal as possible. I did not extend S321's 2 ft ceiling clearance to pipes: it would put the
lamp at about 1.72 m, below the men's heads.

**Unchanged:** `pan.height_m` and all of `shop_se.json` (nothing was edited there); the side
reading; the charge rule. The charge is still k d_L², with d_L measured from the lamp where it is
placed.

**Runtime.** In `lit.ts setFlash`, the triangles of the env and mach roots are collected once per
placement, within the search volume plus 1 m. The search then runs against that small set: 34 to
904 triangles at these views. One placement took 0.7 to 3.1 ms of CPU on this machine (from
`lamp.json`, field `ms`). This is a wall-clock figure from a single run, not a frame-time
measurement.

The placement is recomputed when the camera crosses a 5 cm cell while moving, and once more,
exactly, on the first frame the camera stands still. A matched render therefore always gets the
exact placement for its pose. It is also recomputed when the static scene's signature changes
(dressing, background, scenario).

The visitor's flash uses the same rule. The render sidecars now record
`lighting.flashLamp` (nominal, placed, both clearances, nearest object). Diagnosis flag:
`__hpDiag({ flashNoClear: true })` keeps the nominal position.

**Cycles reference.** `tools/flash_lamp.ts --write` writes the runtime's lamp positions at the
six flash plates into `world/lighting/flash_lamp.json perCamera`, in the plant frame in metres
with Z up. `light_pass.py camera_setup` uses the stored position when the file's nominal equals
its own computed nominal within 1 cm. Otherwise it logs a stale-file warning and keeps the
nominal position. `--check` exits 1 when the file no longer matches the runtime.

`flash_near_unblock` should now find no object at the eight plates, since the placed lamp is at
least 0.313 m from everything in the runtime's geometry. I kept it as the guard for a stale or
missing entry. **Not verified in Blender:** whether Cycles' own `closest_point_on_mesh` agrees,
and whether the new branch in `camera_setup` runs. I parsed the file only. Note for lighting: the
next bake should log "flash near-plane mirror: 0 object(s)" at R111 and R112, and "lamp moved by
the clearance rule" at both.

## 4. What changed in the plates (main against branch)

`renders/dev/fe/flash_clear/pairs/` (before | after, and the difference x8). Settings: 1600 px,
photo1914, t 1800, high. Main e2acbaa6 against branch 73a77c5c. Each build was made from its git
ref (`scripts/chain_plates.sh`). The main build was rendered a second time to get the noise
floor.

| plate | pixels > 0 levels | > 2 | > 10 | mean abs | max | noise (main vs main): max |
|---|---|---|---|---|---|---|
| R001 | 0.0001 % | 0 | 0 | 0 | 1 | 1 |
| R002 | 0.0002 % | 0 | 0 | 0 | 1 | 0 |
| R003 | 0.0008 % | 0 | 0 | 0 | 1 | 1 |
| R004 | 0.0002 % | 0 | 0 | 0 | 1 | 1 |
| R108 | 0.0029 % | 0 | 0 | 0 | 1 | 1 |
| R110 | 0.0012 % | 0 | 0 | 0 | 1 | 1 |
| **R111** | 60.2 % | 15.8 % | 4.07 % | 2.16 | 107 | 1 |
| **R112** | 48.5 % | 10.2 % | 2.42 % | 1.29 | 70 | 1 |

In the six views where the lamp did not move, the change is at the noise floor (at most 1 grey
level, the same as main against itself).

**R111.** The lamp is 0.29 m further right and back: 0.25 m toward the camera, 0.15 m behind the
lens. The height is the same.
- The flash's cast shadows shift. The edges move under the bench top and drawers, on the floor
  behind the right-hand men, and at the near man's arm and the bench parts. Those strips account
  for the values over 10 levels.
- Flash-lit surfaces get very slightly brighter (most differences are 1 to 2 levels). The flash
  intensity is 2.981 → 3.109 (+4.3 %): the lamp is now further from the subject point, so the
  dose rule's charge k d_L² goes up while the illuminance at the subject stays the same.
- The exposure is unchanged (68.309).
- No pipe shadow band is visible. The far field north of the lamp, where it would fall, is dark
  in this plate.

**R112.** The lamp is 0.18 m further right and back (0.15 m toward the camera, 0.10 m back). The
pattern is the same: shadow edges shift at the near man, the bench front and the right-hand man.
Flash intensity 1.475 → 1.529 (+3.7 %); exposure unchanged.

Both plates were opened and looked at by me. Nothing in this change was chosen by how a plate
looks.

## 5. Checks (branch)

- Typecheck: 0 errors.
- vitest: 915 passed, 4 skipped. Main had 909; the 6 new tests are in
  `world/test/flashClear.test.ts`. The leakage scan passed. Log:
  `renders/dev/fe/flash_clear/vitest.log`.
- Tour hash 5e1760b2…5d557e04, unchanged.
- check:ui: 13/13 capabilities pass, 0 console errors (`check_ui.log`).
- check:photo: the curve passes 20/20, and every fixed point is ok except **R108 "stale
  reference"**: the camera file hash 40aaf32bd656 differs from the 18e2228df035 recorded when the
  points were picked. Neither the camera files nor `scorer/ui/fixed_points.json` are touched by
  this branch. This is the open "R108 fixed-point re-pick" item with Dennis. I did not run main to
  show the same failure there (`check_photo.log`).
- `tools/flash_lamp.ts --check`: flash_lamp.json matches the runtime (`lamp_check.log`).

## 6. Open points and limits

- A lamp point inside a closed mesh that is more than 0.6 m thick reads as "clear": the distance
  is to the surface, and there is no inside test. No view comes near this case.
- The runtime shadow near plane is a depth along the spot's axis, not a radius. Parts of an
  object that is 0.30 to about 0.4 m away but off-axis can still be cut from the runtime shadow,
  while Cycles shadows them. This was true before this change and was not measured.
- The 0.30 m clearance is an estimate (flame size plus margin). Over the range 0.2 to 0.4 m the
  R111 and R112 lamps would move by roughly the same amounts. This was not scanned, on purpose:
  it was not to be picked by effect.
- WebGL2 and the medium and low tiers were not rendered. The rule is the same code on every tier.
