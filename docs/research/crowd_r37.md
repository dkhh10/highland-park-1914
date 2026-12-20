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

**Cuff cause** (`world/blender/diag_cuff.py`, b3, `renders/dev/crowd/r37/diag_cuff_b3_main.txt`): the long sleeve's
cuff ends 13-14 mm short of the wrist joint and takes the weights of the dense sleeve's edge, hand 0.03-0.05; the
visible skin it lies over carries hand 0.31-0.45 (MakeHuman's wrist blend reaches 4-5 cm up the forearm). With the
wrist bent 45-85 deg in the work clips that skin follows the hand into the cuff: up to 16 cuff vertices per frame,
2-23 mm inside. **Fix** (`char_garment_lod.cuff_skin_weights`): the cuff rings (shirt_long `cuff`, jacket
`sleeve_hem`) take the body's weights at the opening, blended back to the sleeve's own weights over the 5 cm band.

**jacket/trousers in the cuff region** (2,257, the largest cell) is mostly at the 27 in clips and idle, where the
hands hang by the thighs. The layering test compares heights along the normal of the nearest body point; for a sleeve
vertex beside the thigh that point is the forearm, and a trouser surface further out along that normal counts the
sleeve as "under" the trousers whether or not they touch. Not verified (see section 5); not changed.

AFTER: (to be filled)

## 4. Checks

(to be filled)

## 5. Not done / uncertain

(to be filled)
