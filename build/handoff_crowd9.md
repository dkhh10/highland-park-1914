Crowd pass 10 (2026-12-11). Status: SHIPPED. Build 9 (code after merging main b37ce5a) replaces the worker assets on this branch: assets/char/*.glb, anim, variants, atlas json, vat bones, tex.char.head.webp (new), assets/manifest.json. Size +0.68 MB glbs (10.02 -> 10.69 MB) + 0.21 MB head texture.

1. Cap peak. Cause: the peak was unrotated against a crown tilted 9 deg front-down and bent 1.9 cm at its edge; its tip sat 1.7-2.2 cm above the eyes while the band front was at 4.8-5.4 cm (hairline). Now the peak leaves the band's lower edge, follows the band's tilt, falls 14 deg below the head's horizontal (low cap 20, pushed-back 4), arc 115 deg, 4.4-4.9 cm long; the crown's lowest front rings are brought down onto the peak (char_rig.cap_flat). Camera-independent test world/blender/diag_eyes.py (every body, every clip, 3 fps, 587 frames per body; rays from each cornea, azimuth +-30, elevation +-20 deg of WORLD level, blocked = meets the cap before any head skin, within 30 cm):
   frames blocked, before -> after: b1 cap_flat 415 -> 0, cap_flat_low 457 -> 0; b2 549 -> 0, 553 -> 0; b3 267 -> 0, 251 -> 0; b4 75 -> 0, 77 -> 0; b5 470 -> 0, 470 -> 0; cap_flat_back, cap_knit, hat_bowler 0 before and after. Head pitch median -37 to -44 deg over all frames (most rays at +20 deg are stopped by the brow first and do not count). Logs renders/dev/crowd/pass9/eyes_before.txt, eyes_after.txt.
   Rest geometry after: band front 4.6-5.4 cm above the eyes, lowest front point 4.3-5.4 cm above. Workbench side views: world/blender/diag_capview.py.
2. Neck ring (R003 light-blue man from behind). Elimination render: it goes with piece shirt_long, not the buttons (region eyes) nor shirt_rolled. With back faces culled (diag_neckview.py, b2 shirt_long, rest and posed) only the top fold of the soft collar showed, a thin ring off the neck; without culling the collar was whole. Fix: soft and jacket collars two-sided (reversed copy on own vertices, char_garment_lod). Build-9 R003: the ring is gone, a turned-down collar shows.
3. Brace man (35 in line, brace only): feet and pelvis 0.10 m to his right (BRACE_STEP; the solver places the pelvis from 'pelvis', so moving the feet alone changed nothing) and trunk twist eased 20 deg (BRACE_TWIST). Hand in front of the face, diag_brace, bolt/screw %, before -> after: b1 99/54 -> 25/33, b2 77/55 -> 4/25, b3 0/0 -> 0/0, b4 91/55 -> 30/40, b5 44/4 -> 8/25. Geared driver unchanged (b1 0/30, b4 0/27, b5 0/35, b2 b3 0). Tried: step alone 0.10 gave b1 0/10 but the crank hand 5.7 cm off; 0.07 3.9 cm; 0.10 + twist 10 2.9 cm; 0.13 + 16 3.1 cm. Hand-to-target 0.0000 m.
4. Penetration breakdown (check_workers now prints the body part under each counted vertex). Build-7 code: apron_long over trousers 54.9k of 177.2k (thigh 34.9k, shin 18.4k; worst clips heavy_part load/unload, wait.h27), jacket over trousers 23.5k (thigh 17.6k), waistcoat over shirts 31.9k (spine1 15.5k, upperarm 9.4k). Fixes: long apron below the crotch hangs from hips 0.2 + each thigh 0.4 (was 0.5/0.25) with 8 mm more ease (char_garments._apron); jacket skirt below the hip line takes the trouser weights fully within 6.5 cm (char_resolve.SHARE_ALPHA/SHARE_REACH). apron_long/trousers 54.9k -> 16.5k, jacket/trousers 23.5k -> 12.4k. Logs renders/dev/crowd/pass10/penetration_p10*.txt.

Final build 9 checks: mesh check passed in build (lod2 edge max 0.519 m b4 overalls, under 0.70); glb joint deviation 0.0000 m; VAT decode 0.00002 m; hand-to-target 0.0000 m PASS; penetration default 128499/1339 = 96.0 per frame (was 132.7; shipped under pass-9 code 422.5) FAIL vs 32; PEN_LAYER_SLEEVES=1 186438/1339 = 139.2 (was 175.8; shipped 430.2); vitest 483/483 (46 files) and workerMesh 6/6 on build 9; typecheck pass; score --skip-ui: check 1 82.4, 3 99.7, 7 100.0, leakage 0 hits.
Note: variants.json outfit weights change with this ship (shirt_apron 0.3 -> 0.1 etc.): the code's weights (char_style, 02ed729 plate count) had never been packed.

Renders (build 9, no --skip-build) renders/dev/crowd/pass10: R003 colour/photo1914; close_A_w5, close_A_w16, close_B_w4, close_B_w6, close_B_w8, close_bg_nb04 (colour and photo1914). Seen: no black band over the eyes in R003 (the far-left two and right-edge men show brows and eyes); no peak sheets on lower faces; R003 neck ring gone; brace man in R003/close_B_w6 face visible beside his raised arm. Open: a dark wedge at the temple under the cap on several near men (close_B_w4, close_A_w16, close_B_w6) - hair or cap underside, not resolved; close_bg_nb04 frames the face out of view (camera from close_pose.mjs); shirt waist shows jagged dark patches on some men (close_bg_nb04 brace man, close_A_w5 white shirt) - trousers through the shirt at the waist; many background men hold a hand at the face (bg men, R003 left and close_B_w6 back) - which clip they run was not checked.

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

## Crowd pass 11 (branch crowd-pass11)

Shipped: worker glbs, far glbs, VAT bones, anim.json, manifest rebuilt and packed (renders without --skip-build in renders/dev/crowd/pass11/).

Changes: waistcoat takes the shirt's skin weights (char_resolve SHARE_ALL) and the shirt hem below the trouser top takes the trousers' (WAIST_SHARE); shirt tuck now ends at the trouser top over 2 cm instead of 3 cm below it (char_garments, the jagged waist band); long apron leans to its thigh (APRON_SIDE 0.20); long sleeve end 0.94; brace at the 35 in line: step -0.12, twist 24, look (-0.60, 0.25); geared driver at the 35 in line: side -22, look (0.30, 0.15); cap peak edge 0.30; hair over the ear (smooth ellipse round the ear, hairline 0.020); waistcoat lod0 budget +60 triangles (LOD_EXTRA in char_mh_build, 0.307 m edge on b3); TEXCOORD_2 left out of packed workers; diag_brace --variants and --box; diag_ear, diag_waist.

Measured (check_workers.py, final build): penetration 72.1 per frame default (96477/1339; pass 10 96.0), sleeves metric 132.2 (177070/1339; pass 10 139.2) - still FAIL against 32. Largest left: hidden pieces, apron_half over jacket/waistcoat, jacket/trousers, apron_long/trousers. Hand-to-target 0.0006 m; glb 0.0000 m; VAT 0.00002 m; eye rays 0 blocked on all 25 body x headwear sets.
diag_brace (9 cm box), brace and geared driver at h35, all bodies and all three posture variants: 0 %. Still open: with a 15 cm box, geared driver screw h35 39-46 % on b1 b2 b4 b5 and brace screw h35 57 % on b3 - the knob/tool head sits at face height ahead of the face, and the background men in R003 still read as "hand at the face". brace h27 named variants (v0-v2, with the D015 stagger) 85-100 % on b3 b5 and 51-95 % on b1 (which stations play them was not checked; not changed this pass).
Assets: workers -248,248 B against pass 10 (near glbs about -45 KB each, far glbs about -5 KB each).
Not found: the State A stagger "back_m 0.28" note (no match in docs, build or world/src); skipped.
