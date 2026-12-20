# Crowd r36: crowd weights applied (D203), skin palette from measured reflectance, played-clip-first variants, deep lean

Branch `crowd-r36` from `main` 8ca41658. Sources: `docs/sources.md`, "Added by crowd r36". No scored plate (R001-R004,
R108, R110-R112) was opened to choose any value (D082); the pairs below were looked at after the values were fixed.

## 1. D203 rulings 1-5 and 9 (`world/blender/char_style.py`, `world/src/workerVariant.ts`)

- **Outfits.** `OUTFIT_WEIGHTS_BY_STATE` A and B and the pooled `OUTFITS[*].weight` all take the non-scored S001 shares
  of `docs/research/crowd_weights_resource.md` 2.2 (`OUTFIT_D203`). State A is marked `estimate: no non-scored
  evidence`. `OUTFIT_SOURCE` carries the source per state.
- **Retired.** `PLATE_COUNT` and `OUTFIT_RANGES_B` are deleted: no code or test read them (grep of `world/`, `ui/`,
  `scorer/`, `tools/`), so nothing needed a renamed copy. The crowd r07 comment that listed the scored-plate counts
  is reduced to a one-line "retired" note; git history keeps it.
- **`MOUSTACHE_P`** 0.45 -> 0.30 (both states).
- **Skin weights per state** (`SKIN_WEIGHTS_BY_STATE`, new table field `skinWeightsByState`; the runtime reads it in
  `decodeWorker`, Python and TypeScript agree on 500 ids x pooled/A/B): A 0.2036 / 0.2714 / 0.2714 / 0.2036 / 0.05 /
  0; B 0.2025 / 0.27 / 0.27 / 0.2025 / 0.05 / 0.005. A tone of weight 0 is removed before the pick, so the State A
  crowd can never draw it through the pick's last-entry fallback.
- **Dark long apron** `#3e3630` (D203 ruling 9). The skin rule `COVER_SKIN` (a garment prints 1.8x lighter or 2.5x
  darker than the skin) removes the two mid canvases on all but the darkest skins: they print at 0.97-1.93x of the
  new skin tones. So the count's mid class (8 of 34) cannot be realised; it goes to light. The dark weight (1.2) was
  set on the realised share of 20,000 State B ids: 3.2 (the count's raw share as a weight) gave 0.54 dark, 1.2 gives
  0.32. Same method as crowd r34's shirt tones (a distribution over the population, never a man or a view).
- **Sleeves.** `SLEEVES_DOWN.p` 0.83 kept: with the new outfit shares the rolled share among the shirt-sleeved men is
  0.23 (population), inside D196's 0.20-0.25.

## 2. Skin palette from measured reflectance (D203 ruling 6; `world/tools/skin_palette.py`)

The light-pass-10 fit to the R001/R108 face greys is dropped. Every tone is now a face albedo computed from S326 and
S327; the derivation is a committed script (no Blender), output in `renders/dev/crowd/r36/skin_palette.{txt,json}`.

Steps:
1. **Spectrum per tone** from S326 (NIST, 100 subjects, inner forearm, 8 deg / hemispherical, as tabulated in
   `docs/research/hist_r12.md` 2.2): piecewise linear through 400, 451, 499 and 649 nm. Between 499 and 649 nm the
   data miss the haemoglobin band; **estimate**: r(550) = 1.03 r(499), r(577) = r(499), r(600) = r(499) + 0.55
   (r(649) - r(499)), flat beyond 649 nm (x 1.03 to 700 nm). For the group means, r(451) = blue/red x r(649) and
   r(400) = 0.87 x the 400-451 band mean (the group table gives band and ratio, not 451 nm alone).
2. **To linear sRGB**: CIE 1931 2-deg colour matching functions (multi-lobe fit of Wyman, Sloan and Shirley 2013),
   6504 K Planck illuminant, XYZ -> linear sRGB (IEC 61966-2-1), divided by the result for a perfect white. That is
   the material library's albedo convention: linear, white = 1. The runtime reads the palette hex as sRGB and stores
   it linear (`crowd.ts` `rowFor`), so the hex is the sRGB encoding of this albedo.
3. **Face factor** per channel: S327 Caucasian forehead / inner arm, both L*a*b* (D65) to linear sRGB: R 1.00,
   G 0.81, B 0.82 (hist_r12 found 0.78-0.82 in the blue across S327's four groups). Applied to every tone (estimate).
4. **Surface reflection**: both instruments include the specular part; the crowd material (MeshStandardNodeMaterial)
   adds its own specular (F0 0.04). 0.028 (Fresnel F0 of n = 1.4, estimate) is taken off every channel.
5. **Tones**: the six of the palette are kept (D203 ruling 6 keeps the count; the sources do not argue for another).

| Tone | S326 row | Forearm, linear RGB | Face albedo, linear RGB | Hex | Was (light pass 10) |
|---|---|---|---|---|---|
| 1 | 90th percentile | 0.556 0.405 0.304 | 0.527 0.300 0.221 | `#c09581` | `#c4a295` |
| 2 | light group mean (n 52) | 0.536 0.379 0.285 | 0.508 0.279 0.206 | `#bd907d` | `#bb9887` |
| 3 | median | 0.509 0.352 0.258 | 0.480 0.257 0.184 | `#b88b77` | `#ad8b79` |
| 4 | medium group mean (n 40) | 0.473 0.316 0.228 | 0.444 0.228 0.159 | `#b2836f` | `#9a7a67` |
| 5 | 10th percentile | 0.414 0.253 0.168 | 0.385 0.177 0.110 | `#a7755d` | `#7e6145` |
| 6 | dark group mean (n 8) | 0.298 0.152 0.105 | 0.269 0.095 0.058 | `#8e5744` | `#5a4537` |

Checks and sensitivity:
- The face albedo in the blue (tone 2 0.206, tone 4 0.159, tone 6 0.058) matches hist_r12 2.5's face band
  reflectance (light 0.20, medium 0.16, dark 0.07), which was computed independently from the same data.
- Without the haemoglobin-band estimate (plain linear interpolation 499-649 nm) the tones come out yellower
  (`#c79f80` ... `#976941`, printed by the script); green is the channel the estimate moves (about +0.03).
- **Conflict (logged here for the decision log): S326 against S327 level.** The S326 light-group forearm is 1.30 /
  1.28 / 1.32 times the S327 Caucasian inner arm (L* 63.0, a* 5.6, b* 14.0) in R / G / B. Both are forearm, both
  include the specular part, both D65-referred. The difference is about 6 L* units: different subjects (US
  volunteers against a UK Caucasian sample), instruments and calibration. Resolution: S326 sets the level (it is the
  primary measured set, has the distribution and the dark subjects); S327 is used only as a ratio within its own
  instrument (forehead / arm), where its level cancels. If S327's level were right, every tone would be about 23 %
  darker.
- The new tones span a narrower range than the old: the old tone 6 (`#5a4537`) was darker than any of the 100 S326
  subjects (historian, crowd_weights_resource.md 5.4); the new tone 6 is the dark group's mean.
- Under the plate response (S161 weights) the new tones print 0.22 to 0.06 (old 0.30 to 0.04): skin reflects little
  blue, and the old fit had raised blue x 1.5 to match plate faces. That fit is what D203 removes; how the faces now
  print against the plates is not a target of this pass (D082).

## 3. Variant selection: played clip first (D204 ruling 4; `world/src/clipPairing.ts`)

`playedBase` resolves the base clip a man plays from the exclusions and the substitute lists alone (any variant of
the clip clean on his body, or a unit carry; else the first substitute with a clean variant). It never looks at the
variant he will ask for. `resolvePosturePairing` then asks for the variant on that played clip
(`crowdPosture.ts postureVariant(id, body, played, dept, background)`) and applies the exclusions to it. `crowd.ts`
uses it for background men, line men and the stand-ins' clip (`lineClip`); `posture_shares.ts` and
`check_upright_clear.ts` follow the runtime.

Test `world/test/variantSelection.test.ts` (4 tests, all pass):
1. For every (clip, extra variant) pair in the shipped posture table (v5, v6), drop that variant from the posture
   table and from the catalogue: every background man whose played base clip is not that clip keeps exactly his clip.
2. Add an upright variant to `fasten.brace.screw.h35`, a clip no man plays on the 35 in line: no man changes. The
   same addition under the old rule (variant computed on the layout clip, carried to the substitute) moves men, and
   every one of them has that brace clip as his layout clip: the r35 finding, reproduced.
3. The played base does not depend on the variant asked for (v0, v1, v2, v5, v6).
4. Men who play their own layout clip get the same clip as before the fix.

Effect on main's assets (before v6): State B background upright share 0.596 -> 0.663, the value r35 predicted for the
7 substituted brace men.

## 4. Deep-lean variant v6 (`world/blender/char_rig.py`)

`VARIANTS["v6"]` (back 0.10, head tilt -10 deg) with the posture profile `deep35` (floor 26, nat 26, cap 32,
hard 40, plus half the body's habit lean), applied only to the three main h35 bench clips `work.generic.h35`,
`fasten.wrench.h35`, `place.small_part.h35`, and played only by background men in the deep class (D196). The value
is an estimate: D196 gives the class share, no source gives the angle beyond "deep, 35-45 deg".

Sweeps (chest lean measured from the bone textures, `posture_lean.ts`; reach by `diag_upright.py`):

| try | floor / back | chest lean range | worst reach | verdict |
|---|---|---|---|---|
| 1 | 38 / 0.16 | 46-52 deg | 0 | too deep |
| 2 | 29 / 0.16 | 42-46 deg | 0.041 m (b4 wrench) | reach fails |
| 3 | 26 / 0.10 | 35.0-43.9 deg | 0.0000 m | adopted |

Shipped v6 chest lean (deg):

| body | wrench | small_part | generic |
|---|---|---|---|
| b1 | 40.7 | 35.0 | 36.5 |
| b2 | 42.5 | 37.0 | 39.2 |
| b3 | 41.6 | 36.3 | 37.9 |
| b4 | 43.9 | 41.4 | 43.7 |
| b5 | 40.1 | 36.8 | 37.8 |

Front clearance at bench height 0.005-0.179 m (base 0.26-0.43 m); the body goes back by 0.23-0.26 m
(`deep_measure_v6.json`, `rear_m`). `check_upright_clear.ts` over v5 and v6 men: 87 men (81 v5, 6 v6), 0 new
contacts. Face cover on the 15 v6 clips: 0 % hand, head and tool, so no new exclusions.

Realised background posture shares (`posture_shares.ts --layer`, t 1800, upright / lean / deep):

| state | all | benches | machine shop |
|---|---|---|---|
| B (104 men) | 0.663 / 0.288 / 0.048 | 0.545 / 0.409 / 0.045 (44) | 0.75 / 0.20 / 0.05 (60) |
| A (115 men) | 0.635 / 0.296 / 0.070 | 0.509 / 0.400 / 0.091 (55) | 0.75 / 0.20 / 0.05 |
| B, main 8ca41658 | 0.596 / 0.404 / 0 | | |

The deep class targets are 0.08 (benches) and 0.02 (machine shop). At n = 44-60 one man is about 2 points, so the
bench deep share (0.045 B, 0.091 A) and the machine-shop share (0.05) are within two men of the class weights.
Deep men on clips without v6 keep their deepest lean variant.

## 5. Collar notch (task 5)

Not done. The R112 near man is `bg.man.north_piston_bench.01` (b4, `inspect.piston.h35`). A fix needs garment
work in `char_garments` and a second full worker build (about 36 min); it did not fit after the v6 build. Cuff and
collar penetration: not examined in this round.

## 6. Checks

- Parity `check_worker_variant.mjs`: OK (500 ids x pooled/A/B; bare scalp, shirt skin, cover skin OK).
- Reach `check_workers.py --reach-only`: worst 0.0199 m (limit 0.02).
- `check_men_work.ts`: near 0 of 71, far 0 of 64 failing; `--varied`: same, hand/prop displacement 0.00 mm.
- Face cover: 0 % on all v6 clips. Face registration: worst 3.49 mm (tolerance 4.0), 0 failures.
- Garment geometry `compare_glb_geometry` main vs branch: all 10 glbs geometry and UV0 identical.
- Who-check (D142) against main 8ca41658, 8 plates at t 1800: 0 who faults in every view (no man moved, turned or
  changed body). Counts per view and kind: `renders/dev/crowd/r36/who_main8ca41658_vs_branch.txt`. Totals in
  man-views: skin colour 356 (all men), garment colour (same pieces) 173, pieces 128, outfit 112, moustache 44,
  clip to v5 17, clip to v6 13, other clip change 17 (substitution follows the played clip: brace layout men now
  play wrench v0 base or v2 instead of the variant computed on the brace clip).
- Pairs: `renders/dev/crowd/r36/pair_<plate>_main_left_branch_right.jpg` (8), crops `crop_*.jpg` (7).
- typecheck 0 errors; vitest 1109 passed, 6 skipped; check:ui 13/13, 0 console errors; tour hash 5e1760b2...7e04; score `--skip-ui`: leakage 0 hits, 2 allowlisted.
- Asset size: +709,410 bytes (near glbs +42-46 kB each, bones.bin +96,624 each, far glbs within 16 B).
