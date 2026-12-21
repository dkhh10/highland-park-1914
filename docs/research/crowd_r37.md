# Crowd r37: posture quota (D205 overshoot), the R112 collar notch, cuff penetration

Branch `crowd-r37` from `main` 9d44c2f4. No scored plate was opened to choose any value (D082); the plates were rendered
after the values were fixed, for the D137 pairs only.

## 1. Upright overshoot (D205)

**Cause: the draw, not the substitution.** For every State B background man, the class drawn
(`crowdPosture.postureClass`, an independent hash per man) was compared with the class his played clip realises
(`posture_shares.ts` lean classes, played clip from `resolvePosturePairing`). All 104 men realise exactly the class
drawn (benches 24 / 18 / 2, machine shop 45 / 12 / 3; no off-diagonal). So substitution, exclusions, missing variants
and group membership move no man in State B; the overshoot is the binomial noise of 104 independent draws: 24 of 44
bench men and 45 of 60 machine-shop men drew upright (expected 22 and 41). D205's "both groups overshoot, so it is not
group noise" does not hold: each group is about 0.6 and 1.2 standard deviations high.

**Fix** (`world/src/crowdPosture.ts quotaPostureClasses`, `backgroundPostureClasses`): the background men of one state
are ranked per department by the same hash value, and the man of rank i takes the class at position (i + 0.5) / n of
the department's cumulative shares. Each class then gets round(n x share) men. The men keep their order (a man drawn
upright before is never put below a man drawn deeper). The class is computed per state (`background.ts`, carried as
`fixed.posture` to `crowd.ts`), so a man in both states can play another variant in A than in B. Class weights are
unchanged (D196). The simulated line men keep the independent draw (their set changes with the run).

Realised background shares (`posture_shares.ts --layer`, upright / shallow / deep):

| State, group | n | main 9d44c2f4 | branch | class weights |
|---|---|---|---|---|
| B benches | 44 | 0.545 / 0.409 / 0.045 | 0.500 / 0.409 / 0.091 | 0.50 / 0.41 / 0.08 |
| B machine shop | 60 | 0.750 / 0.200 / 0.050 | 0.683 / 0.300 / 0.017 | 0.68 / 0.30 / 0.02 |
| B all | 104 | 0.663 / 0.288 / 0.048 | 0.606 / 0.346 / 0.048 | count 0.59 / 0.33 / 0.06 |
| A benches | 55 | 0.509 / 0.400 / 0.091 | 0.491 / 0.400 / 0.109 | 0.50 / 0.41 / 0.08 |
| A machine shop | 60 | 0.750 / 0.200 / 0.050 | 0.683 / 0.300 / 0.017 | 0.68 / 0.30 / 0.02 |
| A all | 115 | 0.635 / 0.296 / 0.070 | 0.591 / 0.348 / 0.061 | |

Every cell is within one man of n x weight, except State A benches deep (6 against 4.4): two `line2_men` on 27 in
clips realise a class other than the one drawn (`work.generic.h27`: no variant under 10 deg, so "upright" plays a
29 deg variant; `fasten.brace.screw.h27`: the middle rank leans 34 deg, deep). That is the clip gap noted in crowd r34
(no upright or shallow variant on those clips), not the draw. The overall State B upright share (0.606) is above the
count's 0.59 because the count's overall share includes the chassis line (0.57), which has no men drawn.

Tests (`world/test/crowdPosture.test.ts`): every class within one man of n x share per state and department, the
order by hash kept; in State B every background man's played clip realises his quota class.

## 2. The R112 near man's collar notch

He is `bg.man.north_piston_bench.01`, body b4, clip `inspect.piston.h35`, outfit `shirt_apron` (shirt_long with the
soft collar, braces, long apron). Close renders along the R112 sightline (0.7 m from his neck, colour and photo1914)
show the notch: on his right shoulder the long apron's neck strap rises out from under the collar's turned-down fall as
a pale flap, with a dark slot under the fall beside it; on his left shoulder the same where the strap and the brace
pass under the fall, with a thin sliver standing off.

**Cause: the strap paths, not the collar mesh, skinning, atlas or viewClamp.** The apron's neck strap and the braces
are laid on the dense draped shirts (`char_garment_lod.apron_straps`, `braces`), which have no collar: the soft
collar's stand and fall are built afterwards from the neck opening (`garment_lod`, `rings`; the fall stands 15-28 mm
off the body). Both paths crossed the shoulders inside the fall's footprint (neck strap at |x| 0.075 x s, braces at
0.0864 x s), so they ran under the fall, and from behind the fall bridged over them. The collar itself does not enter
the body in his frame (`diag_collar.py`: posed soft collar heights 0.9 mm and up over the body).

Measured at rest (`world/blender/diag_strap_collar.py`: strap vertices whose outward ray meets the collar within 4 cm;
`renders/dev/crowd/r37/strap_collar_rest_{main,branch}.json`):

| body | neck strap under soft collar, main | branch | braces under soft collar, main | branch |
|---|---|---|---|---|
| b1 | 6 of 36 (6.9 mm) | 0 (16.7 mm) | 4 of 90 (13.5 mm) | 0 (18.0 mm) |
| b2 | 4 (7.4) | 0 (18.8) | 0 (16.0) | 0 (26.9) |
| b3 | 6 (7.4) | 0 (15.2) | 8 (9.0) | 0 (14.0) |
| b4 | 5 (5.3) | 0 (18.6) | 6 (9.4) | 0 (16.5) |
| b5 | 4 (5.5) | 0 (19.2) | 1 (12.7) | 0 (20.4) |

(mm: smallest distance from the strap to the collar). Under the band collar (shirt_rolled) nothing was under, before or
after.

Posed, in the shipped (resolved) arrays, main clips (`--posed`; `strap_collar_posed_{main,branch}.json`, the most
strap vertices under a shirt_long collar in any frame): braces main b1 6, b2 0, b3 7, b4 6, b5 4; branch 1, 0, 1, 0, 1.
The apron strap counts 0 posed on main as well: `char_resolve` lifts it over the fall, which is the kinked flap seen at
R112, not a clean lie; on the branch it is clear before resolve.

Seen (pairs below): at R112 the flap on his right shoulder and the dark slot and sliver at the brace on his left are
gone at plate scale. Close up (0.7 m) the soft collar's fall still stands off the shirt and shows its shaded underside
from above and behind: the fall's own stand-off (`opening_spec` soft_collar, 15-28 mm off the body), not changed here.

**Fix:** `NECK_STRAP_X` 0.075 -> 0.105 and `BRACE_SHOULDER_X` 0.0864 -> 0.100 (m at H 1.7): both cross the shoulders
outside the fall. Estimates (a bib apron's neck strap and braces lie on the shoulders at the base of the neck; no
source gives the distance). The back and front of both paths are unchanged.

## 3. Cuff and collar penetration

**Measure:** `check_workers.py --measure` (the established measure: a garment vertex more than 2 mm inside the visible
skin, or under the garment it is worn over) over the main clips (`PEN_MATCH` = work.generic h35/h27,
place.small_part.h35, fasten.wrench h35/h27, fasten.brace.screw.h35, inspect.piston.h35, idle.stand, walk.loop,
carry.loop), five bodies, lod0. New: a breakdown by opening region (`opening_regions`: collar = within 6 cm of the neck
joint's height and 11 cm of its axis; cuff = a sleeved piece's arm vertex within 5 cm of that sleeve's end), per piece,
body and clip. The measure itself is unchanged.

Main 9d44c2f4 (389 posed frames; `renders/dev/crowd/r37/measure/measure_r37_before_*.json`):
- total 21,746 vertex-frames, 55.9 per frame;
- collar 334 (0.86 per frame): braces/shirt_long 130, shirt_rolled 110, jacket 48, shirt_long 46;
- cuff 3,759 (9.66 per frame): jacket/trousers 2,257, shirt_long 894, jacket 608.

**Cuff cause** (`world/blender/diag_cuff.py`, b3, `renders/dev/crowd/r37/diag_cuff_b3_main.txt`): geometry against
wrist flexion. The long-sleeve cuff ends 13-14 mm short of the wrist joint, weighted to the forearm (hand 0.03-0.05).
With the wrist bent 45-85 deg in the work clips the heel of the hand (skin weighted hand 0.3-0.5 where it enters)
turns up into the cuff: up to 16 cuff vertices per frame, 2-23 mm inside the visible skin.

**Two fixes tried, neither shipped:**
1. The cuff rings take the body's weights at the opening, blended back to the sleeve's over the 5 cm band. Built
   with the full worker build: the skin under the cuff itself carries hand 0.04-0.14, so the weights barely moved
   (cuff hand weight max 0.05 -> 0.14) and the cuff count did not change (3,759 -> 3,764; shirt_long 894 -> 912,
   jacket 608 -> 595). Reverted.
2. The cuff and the last 5 cm of the sleeve move 35 % of their forearm weight to the hand (the cuff pushed by the
   hand heel). diag_cuff on b3, work.generic h27/h35: worse, up to 39 cuff vertices per frame against 16, 26 mm
   deep (the cuff now swings into the back of the wrist). Reverted.

The remaining route is the cuff's opening against the hand at flexion (a looser cuff, or less wrist flexion in the
work clips); crowd r19's flare of the dense sleeve (`HP_CUFF_FLARE`) was within the re-drape scatter. Not attempted
in this round. The cuffs are as on main.

**jacket/trousers in the cuff region** (2,257, the largest cell) is mostly at the 27 in clips and idle, where the
hands hang by the thighs. The layering test compares heights along the normal of the nearest body point; for a sleeve
vertex beside the thigh that point is the forearm, and a trouser surface further out along that normal counts the
sleeve as "under" the trousers whether or not they touch. Not verified (see section 5); not changed.

**After** (branch, same measure, `measure/measure_r37_after.json`): total 21,617 (55.6 per frame, was 55.9).
- collar 158 (0.41 per frame, was 334): braces/shirt_long 130 -> 6, shirt_long 46 -> 2, shirt_rolled 110 -> 100,
  jacket 48 -> 50;
- cuff 3,765 (was 3,759): jacket/trousers 2,257 -> 2,257, shirt_long 894 -> 910, jacket 608 -> 598 (no cuff change
  ships; the small moves come through `char_resolve`, which sees every garment).

## 4. Checks

- Worker build (`build_workers.py`, `-t 4`) and `pack_char.ts`: 10 glbs. Geometry differs from main in every glb (by
  design: straps), triangle counts per LOD unchanged (`glb_geometry_main_vs_branch.txt`). `bones.bin` and every clip
  unchanged, so face cover is unchanged by construction (it depends on the skeleton and clips only; not re-run).
  `anim.json`: far vertex counts (one per body at most) and VAT widths. Skin atlas textures re-baked (albedo -80 B,
  packed +186 B; the bake samples the garments).
- Asset size: +759 bytes over the 15 changed tracked asset files against main.
- Reach `check_workers.py --reach-only`: worst 0.0199 m, OK.
- `check_men_work.ts`: near 0 of 71, far 0 of 64 failing; `--varied`: the same, hand/prop displacement 0.00 mm.
- Face registration: worst 3.49 mm (tolerance 4.0), 0 failures.
- `check_bake_inputs`: 91 of 91.
- Who-check (D142) against main 9d44c2f4, 8 plates at t 1800 (`who_main9d44c2f4_vs_branch.txt`): 0 who faults in
  every view (no man moved, turned or changed body); 25 clip changes over the man-views, all posture variants of the
  same base clip from the quota (section 1). Near men changed: `north_bench.07` (R001, R003) wrench v5 -> v0;
  `piston_bench.08` (R110) wrench v5 -> v2; `far_piston_bench_north.04` (R110, R111, R112) small_part v1 -> v6.
- D137 pairs: `pair_<plate>_main_left_branch_right.jpg` (8); crops of the changed near men (5) and of the R112 collar
  (plate crop, and close crops in colour and photo1914).

## 5. Not done / uncertain

- Cuffs: no fix ships (section 3). jacket/trousers in the cuff region (2,257) is not verified as real contact.
- The soft collar's fall stand-off (section 2, close view) is not changed.
- State A: two `line2_men` keep a class their 27 in clip cannot realise (section 1).
- The simulated line men keep the independent posture draw.

## 6. Run checks (branch)

typecheck 0 errors; `npx vitest run --maxWorkers=2` 1132 passed, 6 skipped, after re-recording
`renders/dev/crowd/r21/face_registration.json` for the rebuilt glbs (the one failure before was that hash pin);
`check:ui` 13/13; tour hash 5e1760b2...7e04; `score --skip-ui`: check 1 82.4, check 3 99.7, check 7 100, leakage 0 hits
(2 allowlisted).
