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

## Known debt

- **Exclusion generator drift.** world/layout/clip_exclusions.json carries 6 entries added by hand in r35:
  `fasten.brace.screw.h35.v5` on b1-b5 and `inspect.piston.h35` on b3. They come from
  renders/dev/crowd/r35/face_cover_r35_rows.json. world/tools/make_clip_exclusions.mts would not reproduce the
  committed file: run on its default table (renders/dev/crowd/r10/face_cover.json) it drops these 6 entries and
  changes about 90 older ones (forearm, chin, carry and brace reasons). So the committed file is ahead of its
  generator's inputs from before r35. A full face-cover re-measure, then a generator run checked against the
  committed file, would close this.
- "Elbows at the bench top" is not met by v5. With the hands at the work, 0.936 m, the elbows sit 0.12-0.30 m above
  a 35 in top.
- Realised State B background shares (world/tools/posture_shares.ts --layer B, 104 men): upright 0.596, shallow
  0.404, deep 0, against the count's 0.59 / 0.33 / 0.06. Before brace.screw.v5 was dropped they were
  0.663 / 0.337 / 0. No variant leans past 30 deg, so the deep share stays 0.
