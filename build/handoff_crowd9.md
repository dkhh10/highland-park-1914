Crowd pass 9 handoff (2026-12-11). Status: NOT SHIPPED. The shipped worker assets are unchanged (as on main). Code fixes are committed; build 7 (current code, after merging main b41c745) was measured and rendered, then its assets were restored to main's.

Render caveat: every pass-9 render made with `--skip-build` before 2026-12-11 (including aa82c7c) shows the SHIPPED workers. --skip-build serves dist/ui from its last vite build. renders/dev/crowd/pass9 now holds build-7 renders made without --skip-build.

Face defects, by elimination (build/elim.sh + build/elim.mts drop one layer from the packed glbs; the same close view is rendered through the runtime; evidence in renders/dev/crowd/pass9/elim):
- The lower-face sheets (close_A_w5) and the band across the eyes (close_B_w8) are the flat-cap PEAK. Removing the peaks clears both. Removing the hair, cap band, region 6 or cap_flat_back changes nothing. The temple triangle is the peak's side end: it goes with pieces 8 and 12.
- The cause is shape, not skinning: the peak vertices are 100% head-weighted and move rigidly with the head (0.0 mm, diag_peak.py). The old peaks reached 8.4-9.3 cm past the brow, with the edge 0.6-1.5 cm above the eyes. cap_flat_back sat 3.3 cm below the eyes. On a bowed head the dark underside lies over the face.
- Fix (cc2891a): peaks 0.028-0.034 H, half the edge bend, cap_flat_back dz 0.026. Now the reach is 4.6-6.2 cm and the edge is 1.6-2.2 cm above the eyes (b2, b3).
- NOT GONE: in the build-7 close views the peak still lies over the face on strongly bowed heads. close_A_w5 has two men (a black flap at one man's temple and cheek; a grey sheet over another man's mouth and chin). close_B_w4 has a black band over the eyes, and close_B_w8 has the peak edge across one eye. R003 has two men at the line with a band across the eyes. Next: tilt the peak up relative to the head (rot = tilt + 9 deg in cap_flat), and/or a lighter underside (a lined cloth underside, not near-black), and/or less neck flexion in the bench clips.

Other fixes:
- Collar: chin island and stand rings. No collar over the jaw was seen in the build-7 close views.
- Crown end fans wound like their wall (all 5 headwear pieces; 0 orientation conflicts in every piece).
- Flywheel clip targets re-measured on the 14.63 in wheel. Bolt circle radius 3.705 in, bolt heads 0.0507; screw heads 0.0508; magnets and spools 0.0427; clamps 0.0462; rim grip at r 7.2 in, height 0.0269. The bolt clips aim at 273.4 and 250.9 deg.
- Heavy-load crouch 0.25.
- Run-down tools at h35: the man looks past the bit, with a trunk side lean (geared driver -18 deg, brace +6 deg).

Measured on build 7 (current code), check_workers.py:
- glb joint deviation 0.0000 m, VAT decode error 0.00002 m.
- Hand-to-target 0.0040 m: PASS.
- Penetration, default metric: 132.7 per frame (177728 / 1339). FAIL against the budget of 32.
- Penetration, sleeves metric: 175.8 per frame (235449 / 1339). FAIL.
- Shipped build under the same code (measured earlier this pass): 422.5 default, 430.2 sleeves.
- Mesh check passed in the build; workerMesh 6/6 and npm test 478/478 on build 6 (the same meshes, before the clip-only brace change); typecheck passed.
- Score (--skip-ui): check 7 at 100.0, leakage 0 hits; check 1 82.4; check 3 99.7.

Q(a), dark triangles on shirts at middle distance: this is the shipped waistcoat piece on the lower LODs. They vanish when piece 5 is removed (elim/R003_shipped vs R003_shipped_waistcoat_removed). Near the camera the same waistcoats render whole. Build-7 R003 shows none at middle distance.

Q(b), the State B man whose raised arm covers his face: it is the POSE, not the camera. At h35 the tool head stands at about shoulder height, and "look at the bit" bowed the face (1.41-1.50 m) behind the hands. A hand was in front of the face in 92-100% of geared-driver frames and in up to 100% of brace frames (diag_brace.py, which does not depend on the camera). Now the geared driver is at 0-35%; the brace is at 99% (b1 bolt), 0% (b3), 4-44% (b5). A +12 deg lean cleared more but put the crank hand 2.8 cm off the crank (hand-to-target fail). In build-7 R003 the brace man's face is visible. Proposed for the brace: a stance offset in the clip, with the feet to the man's right of the tool axis.

Ship-rule items:
- No collar over the jaw: met in the views inspected.
- No skin through caps: the crown fans are fixed; no skin spot was seen in the inspected views.
- Face defects gone: NOT met. This blocks shipping.
- Penetration lower than shipped: met (132.7 vs 422.5).
- Hand-to-target: met.
