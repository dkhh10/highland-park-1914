# Crowd r35: piston-bench inspector clip, upright bench variant v5

Branch crowd-r35. Sources and estimates: docs/sources.md, "Added by crowd r35".

## What was made

- `inspect.piston.h35` (North Bench inspector, b4) and `inspect.piston.right.h35` (South Bench inspector, b3),
  world/blender/char_clips.py `inspect_piston_clip`. The cycle is 12 s (S001 p.109). He takes the assembly off the
  slide's low end, stands it on the block, rocks the rod on its pin (R111/R112 caption text), turns it up to read the
  marks and sets it on the third shelf (S001 pp.106-110; p.104 drawing, not scored). Work point: the top centre of the
  block (world/tools/work_points.ts). Block G is placed per D202 on branch mach-blockg; there the inspector's stand
  position is set so that this work point lands on the block top.
- Upright variant v5 (world/blender/char_rig.py) for work.generic, fasten.wrench and place.small_part at h35. The
  upright class of background men plays it (world/src/crowdPosture.ts). fasten.brace.screw.h35 is not baked in v5,
  because no brace plays on the 35-in line (D046).
- Tools: world/blender/diag_upright.py (lean, reach, elbow and body-front measure), world/blender/render_inspector.py
  (workbench sheets), world/tools/check_upright_clear.ts (body front of upright men against placed objects),
  world/tools/posture_shares.ts (realised posture shares of the background layer or of who dumps).

## r35b: inspectors re-targeted to the D202 geometry (branch crowd-r35b, from mach-blockg)

mach-slide made the slide 14 ft on the centre line, with its low end flat on the bench top 1.5 ft inside the
inspector's end. mach-blockg moved block G to the p.104 place and re-stood both inspectors. After that, the r35
clips reached for a slide end that was no longer there: reach failed at 0.7585 m. Changes, with no man or prop moved:

- The take point is read from the layout: the slide's low end (slide X - 7 ft), 0.12 ft inside the end plate, on the
  trough floor at bench-top height (`INSPECT["slide_half_ft"]`, char_clips.py `inspector_geometry`). In each man's
  frame it is now 0.92 m straight ahead (South) and 0.90 m ahead, 0.14 m to his right (North, turned 110 deg).
- Both clips take the straight-ahead branch: a step in of up to 0.28 m (pelvis) and 0.8 x the take point's
  sideways offset. The step to the shelf grows by how far the shelf is beyond 0.45 m to his left. The South
  inspector, now on the centre line, has his shelf 0.87 m to his left, against 0.41 m for the North.
- The clip names are unchanged (`inspect.piston.right.h35` stays the South man's clip). Its geometry comes from the
  South Bench layout, so the "right" in the name no longer describes it. A rename would only touch the layout,
  IDLE_SAFE, work_points and exclusions; it was left for a later pass.
- Reach (diag_upright.py, all bodies, renders/dev/crowd/r35b/inspector_measure.json): worst 0.0089 m (b4 on the
  South clip). The played pairs, b4 North and b3 South, reach 0.0000 m. Body front: b3 South 0.393 m and b4 North
  0.385 m, against the bench end 0.386 m ahead. So b3's body reaches 7 mm past the end during the take.
- Face cover (diag_face_cover.py --match inspect.piston, renders/dev/crowd/r35b/face_cover_inspector_rows.json):
  0 % on every body and both clips. The hand-added r35 exclusion of `inspect.piston.h35` on b3 (2.5 %, from the old
  take at 1.14 m) was removed on this re-measure. The take is now at bench-top height, well below the face.

## Why dropping the brace v5 clip moved the State B upright share from 0.663 to 0.596

Variant selection does **not** depend on clip-list order:
- The posture class comes from a hash of the man's id against his department's shares (crowdPosture.ts
  `postureClass`).
- The ranked variants are sorted by measured lean, with the variant name as tie-break.
- `variantNames` tries the wanted variant first, then v0, v1, v2 in fixed order.

It depends on **which clip the wanted variant is computed for**. `postureVariant` is called with the man's layout
clip. `resolvePairing` then substitutes an excluded clip, but keeps that `want`. 7 of the 104 State B background
men have `fasten.brace.screw.h35` as their layout clip. That clip is excluded on the 35-in line (D046), so they are
substituted to `fasten.wrench.h35` (`backgroundSubstitutes`). All 7 are in the upright class:
- While `fasten.brace.screw.h35.v5` was baked, `hasUpright(body, brace)` was true. They asked for v5 and played
  `fasten.wrench.h35.v5`.
- With it dropped, they ask for the brace clip's least-bent rank (v2). They play `fasten.wrench.h35.v2`, a rank
  taken from another clip's lean table. On b3 it is excluded and falls back to the own variant.

7 / 104 = 0.067 = 0.663 - 0.596, checked man by man against the 0c56b937 and 539a5a97 tables. So adding or removing
a variant of any clip changes the variant of every man whose layout clip is that clip, including men who never play
it. Men who play their own layout clip are unaffected by changes to other clips.

**Proposed stable selection (not changed in this pass).** Resolve the played base clip first: run the exclusion and
substitute chain on the base clip, with no variant. Then compute the variant from the played clip's own posture row:
class from the id hash, rank or v5 from that row. Then apply the exclusions to that variant, as `firstClean` already
does. A man's variant then depends only on his id, his body and the clip he actually plays. A brace-only change
would leave the 7 substituted men on `fasten.wrench.h35.v5`, and the realised upright share would be 0.663 with or
without the brace v5 bake.

## Known debt

- **Exclusion generator drift.** world/layout/clip_exclusions.json carries 6 entries added by hand in r35:
  `fasten.brace.screw.h35.v5` on b1-b5, and `inspect.piston.h35` on b3, which was removed in r35b after a re-measure. They come from
  renders/dev/crowd/r35/face_cover_r35_rows.json. world/tools/make_clip_exclusions.mts would not reproduce the
  committed file: run on its default table (renders/dev/crowd/r10/face_cover.json) it drops these entries and
  changes about 90 older ones (forearm, chin, carry and brace reasons). So the committed file is ahead of its
  generator's inputs from before r35. A full face-cover re-measure, then a generator run checked against the
  committed file, would close this.
- "Elbows at the bench top" is not met by v5. With the hands at the work, 0.936 m, the elbows sit 0.12-0.30 m above
  a 35 in top.
- Realised State B background shares (world/tools/posture_shares.ts --layer B, 104 men): upright 0.596, shallow
  0.404, deep 0, against the count's 0.59 / 0.33 / 0.06. Before brace.screw.v5 was dropped they were
  0.663 / 0.337 / 0. No variant leans past 30 deg, so the deep share stays 0.
