Crowd pass 9 handoff (in progress; updated 2026-12-11).

Render caveat: every pass-9 render made with `npm run render -- ... --skip-build` before 2026-12-11 shows the SHIPPED workers, because --skip-build serves dist/ui from its last vite build (2026-12-10 13:04, shipped glbs, b3 1,989,300 B). This includes the renders committed in aa82c7c. Renders from now on are made without --skip-build.

Face defects, by elimination (build/elim.sh + build/elim.mts: drop one layer from the packed glbs, render the same close view through the runtime):
- Lower-face sheets (close_A_w5) and the band across the eyes (close_B_w8): gone when the flat-cap peaks are removed. Not changed by removing the hair (region 7), cap band (15), region 6, or the whole cap_flat_back (piece 13). The temple triangle left after the peak cut is the peak's own side end: it goes when pieces 8 and 12 are removed.
- Cause: the peak's shape, not skinning. Peak vertices are 100% head-weighted and move rigidly with the head (posed minus rigid-head 0.0 mm, diag_peak.py). At rest the peaks reached 8.4-9.3 cm past the brow, with their edge 0.6-1.5 cm above the eyes. cap_flat_back's peak edge was 3.3 cm below the eyes. Any downward head pitch put the dark underside over the eyes and the lower face.
- Fix (cc2891a): CAP_VAR peaks 0.028-0.034 H, edge bend halved, cap_flat_back dz 0.026. Now reach 4.6-6.2 cm and edge 1.6-2.2 cm above the eyes (b2, b3). cap_flat_back measured 0.2-1.1 cm above at dz 0.016, and was raised again after that measurement. Its final value is not yet measured.

Other fixes in this pass:
- Collar: chin island and stand rings fixed.
- Crown end fans wound like their wall, on all 5 headwear pieces. All pieces have 0 orientation conflicts.
- Flywheel clip targets re-measured on the 14.63 in wheel: bolts r 3.705 in at 0.0507, screws 0.0508, magnets 0.0427, clamps 0.0462, rim grip r 7.2 in at 0.0269. The bolt clips aim at 273.4 and 250.9 deg.
- Heavy-load crouch 0.25.

Q(b), brace man (State B, h35 line): it is the pose. At h35 the tool head stands at shoulder height. With "look at the bit" the face (1.41-1.50 m) bowed down behind the hands. Before the change a hand was in front of the face in 92-100% of geared-driver frames and up to 100% of brace frames (diag_brace.py). Now the man looks past the bit, and the trunk leans sideways: geared driver -18 deg, brace +6 deg. The brace lean is limited by reach: +12 put the crank hand 2.8 cm off the crank. Geared driver now 0-35% of frames. Brace still 99% (b1 bolt), 0% (b3), 4-44% (b5): open. Proposed: a stance offset in the clip, with the feet to the man's right of the tool axis.

Q(a), dark triangles on shirts at middle distance (shipped build): these are the waistcoat piece. In shipped R003 they vanish when piece 5 is removed (build/shipped_nowaist). Near the camera the same waistcoats render whole, so it is the reduced LOD of the shipped waistcoat. My build-5 R003 shows none in that area (different outfit draw, see the final renders).

Measured on build 6 (before the brace change), default metric: hand-to-target 0.0281 m FAIL (brace crank, now fixed: reach-only 0.0040 m); penetration 132.7 per frame; workerMesh 6/6, npm test 478/478, typecheck pass. Shipped build under the same code: 422.5 (default), 430.2 (sleeves).
