# Light pass 18: flash lamp position and dose (estimates committed before any render)

This stub is committed before the first render of the pass; the full report replaces it.

```
Light pass 18: flash lamp position and dose. ESTIMATES written BEFORE any render or plate
comparison of this pass (no render of this branch exists at the time of writing).

1. Lamp height above the floor: 2.44 m (8 ft).
   Basis: S321 vol. VI par. 523-524 (groups, interiors: as high as possible, "not closer than two
   feet to the ceiling"), par. 536-538 ("the larger the interior the higher"), S320 p.258 (at
   least 1 ft above the heads, the higher the better), S320 p.256 (lamp raised on a jointed rod
   on a stand). Ceiling: the girder underside, 10 ft (world/layout/plant.json #magloc_heights,
   estimate 8-12 ft), the lowest structure near any camera in the 20 x 20 ft bays: 10 - 2 = 8 ft.
   Range: 2.06 m (standing man's cap 1.75 m + 1 ft, S320) to 2.44 m (girder rule). Between
   girders, under the 13 ft valley, the 2 ft rule alone would allow 3.35 m; a lamp on a period
   stand or held aloft at the camera is taken not to go above the girder line. Sensitivity point
   above the range: 3.05 m (10 ft), for information only.

2. Side: camera's LEFT at every flash plate. Left is the plate reading at R003, R108, R110, R112
   (shadow readings, low to medium) and the weak reading at R002 (hist_r17: right side darker);
   R111 has no reading: estimate left, the same operator, apparatus and campaign as R112 (same
   page, same bench).

3. Horizontal offset from the camera (no source gives it):
   lateral 0.6 m to the left, plausible range 0.3 to 1.2 m.
     Reasoning: S321 par. 523 "on one side of the camera, quite near it", par. 482 "only a trifle
     to the side". Two ways of getting a lamp 2.4 m up: (a) on its own stand with a jointed rod
     (S320 p.256): the stand's feet must clear the tripod's (tripod legs spread about 0.4-0.5 m
     from the centre at a 1.5-2 m lens height), so the rod stands about 0.6-1.0 m beside the
     camera; (b) held aloft by an assistant standing beside the camera: his shoulder 0.3-0.5 m
     from the camera's centre line, arm raised and a little out, 0.4-0.7 m. Lower end 0.3 m (the
     pass-14 value: held by the operator over the camera, "a trifle"); upper end 1.2 m (a stand
     set well clear of tripod and operator). Taken: 0.6 m, the geometric middle of 0.3 and 1.2.
   fore-aft 0.0 m (level with the lens), plausible range -0.5 m (behind: the lamp held up by a
     man standing behind the camera) to +0.3 m (S320 p.258, portraits: lamp "slightly nearer
     than the camera to the figure"). Taken 0: no source for groups or interiors; level with the
     lens is the plain reading of "beside the camera".

4. Charge reckoned from the LAMP: charge = k d_L^2, d_L = distance from the lamp to the main
   subject point. Physical meaning of Crabtree's "distance of main object" (S320 p.257): the
   table assumes the lamp at the camera, so camera and lamp distances coincide; the light that
   reaches the object falls with the lamp's distance, which is what the dose is for.
   Subject point: on the camera's horizontal forward line at perCamera.subject_m (unchanged,
   the working row, D092 item 1), 1.4 m above the floor (estimate: chest to face of a standing
   man 1.3-1.6 m; seated 1.0-1.2; range 1.0 to 1.6). The illuminance at the subject is then what
   it was before (9 k eDay); everything nearer the lens than the subject gets relatively less.

5. Dose to the straight line: a white (reflectance 1) Lambertian surface at the main subject,
   under the flash alone, is placed at the END of the straight line, x = L = log10(100) = 2.000
   (was 2.531 = Crabtree x S320 p.347 x f/11 x inertia). Basis: S332 pp.65-66 (correct exposure
   places the subject on the straight line); the white surface is the subject's highest tone, so
   "on the straight line" bounds it at x <= L; period practice errs on the side of full
   exposure (S335 p.49: under-exposure in interiors "absolutely hopeless"; S320 about p.329:
   latitude only in over-exposure), so the correct dose is the largest that keeps the subject's
   whites on the line: x = L. Range for sensitivity: 1.7 (S333 II worked example: a 1:32 subject
   with its shadows 4x over the threshold puts its highlight 0.3 log below the end of a 1:256
   line) to 2.0. Cross-check (not the basis): white shirt R 0.8 at x 1.90, dark cloth R 0.04 at
   x 0.60 = 4x the threshold, Mees's shadow placement (S333 II).
```
