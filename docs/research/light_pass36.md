# Light pass 36: the open items of D184

Branch `light-pass36` from main 981d5cbe. Lighting and materials agent (Opus 5.5). Scripts:
`renders/dev/light/pass36/scripts/`; data (not committed): `build/p36/`. The machine was loaded the whole pass
(load average 10 to 104, two to three other sessions); all figures here are images or path traces, none is a timing.

## 0. Summary

| item | cause | fix | before -> after |
|---|---|---|---|
| 1 near-floor probe specular | **the reference was wrong**: Cycles' AO node counts a volume-only box's faces as occluders. The path trace's haze boxes (floor box underside 1 cm above the floor, split at 8 ft, roof box top at 20 ft, sides at the walls) put every surface within aoDistance_m (0.6 m) of a face at AO about 0, so the AO grime darkened their albedo (x 0.55 at AO 0) and raised their roughness. The runtime reads the baked AO (no haze in any bake) and was right | `light_pass.py add_haze`: one box 2 m clear of the building on every side, extinction set per sample from the position (same layers, heights, extents and densities) | floor albedo runtime / path trace 1.27-1.51 -> 1.01-1.03; near floor colour R111 1.17 -> 0.93, R004 1.16 -> 1.11 (table 1). No runtime change |
| 2 R004 scene parity | `render_line.build` places one unit per station, the flywheels on the four skids and a full set of finished magnetos on the rack's pins; the runtime draws all of these under its `flow` root, which the bare captures hide | `render_line.FLOW_PARTS` (default True: bakes unchanged); the path trace sets it False (`P36_NOFLOW=1`) | R004 floor mid 1.337 -> 1.327 (the parts sat on the bench, not on the floor); R004 mid with both fixes 1.14 |
| 3 rack albedo +10 % | not a material change: at the visible rack pixels albedo / grime is identical (R111 0.2807 / 0.2802, R004 0.2826 / 0.2823); the re-bake under the new UV2 raised the baked AO there 0.43 -> 0.62, so the AO grime factor went 0.79 -> 0.89 | none (no bug) | - |
| 4 piers | measured on dedicated views (section 4). East pier above 3 m (1.47-1.86): the raw bake texels are right; the bake's denoising filter (`surface_weights_blur`, sigma 1.2 texels) spreads the bright top texel into texels 10-40x darker on a 2-texel-wide pier, plus bilinear interpolation of 0.33 m texels. East pier 1.25-2.75 m (0.73-0.89): texel noise averaged, and the haze's fill (render only, 30-40 % on this face) that no bake holds. South pier 0.74-1.34, not 4.3-5.0 (that was the 15 px measurement); raw and shipped agree there, cause not determined | proposed, not made: a range-aware or log-domain filter, needs an instance re-bake | - |
| 5 bg / inst noise | bg is sampled with LinearFilter and no mipmaps (lit.ts line 957), so its texel noise reaches the screen unaveraged at any distance; noise is spread over all assets (lathes 0.115, bench_flat 0.107, litter 0.100 on the shipped atlas) | proposal only (section 5) | - |

The runtime did not change: the branch's `vite build` differs from main's only in the build stamp (commit id and
dirty flag in the bundle). Plates, first-view bytes and frame time are therefore main's (section 6).

## 1. Item 1: the path-trace reference

### 1a. The split that pointed at the reference

`spec36.py` (per floor band: runtime probe specular against the path trace's Glossy pass; the BRDF factor FssEss from
three's DFG LUT against Cycles' Glossy Color; the radiance; albedo against Diffuse Color / (1 - Glossy Color), which a
Blender test shows is exact for the Principled BSDF) on the no-flow path trace with the old haze boxes:

- BRDF factor runtime / Cycles 1.00 to 1.11 on every band; N.V equal (0.46 / 0.45 at R111 near). The LUT and F0 are right.
- Floor albedo runtime / path trace 1.51 (R111), 1.27 (R004), 1.33 (R001), 1.28 (W02) over 2-15 m; 1.58-1.69 on the
  dark boards, 1.11-1.18 on the worn lanes. Textures, mask and macro equal on both sides; the runtime's AO grime factor
  on the floor 0.95-0.99.
- Test (`aotest.py`): a plane under a volume-only box 1 cm above it: AO node 0.002; box hidden 1.000; box with
  `visible_shadow` off 0.992, but that flag also changes the volume's shadow-ray transmittance (0.4495 visible, 0.5491
  invisible, 0.5593 hidden), so it is not a fix.
- Path trace with the AO node off (ptC, R111 and R001): floor albedo ratio 0.990 and 1.001. Confirmed.

### 1b. Fix

`add_haze` now makes one box from 2 m below the floor to 2 m above the highest mesh, 2 m beyond the shop blocks' plan
extents, with extinction = floor value for 0.01 m < z < layerSplit, roof value for layerSplit < z < top, 0 elsewhere
and outside the old plan extents (Separate XYZ of the sample position, Math nodes). `HP_DIAG_HAZE_LAYERS` still selects
layers. Not used in any bake (`bakeSettings.hazeInBake` is empty); it changes the path traces and the Cycles reference
renders (`--render`).

New path trace (ptD, `build/p36/pt_haze1`, no flow parts): floor albedo runtime / path trace R111 1.008, R004 1.027,
R001 1.013, W02 1.013. In Cycles the AO grime also adds roughness, so Glossy Color rose by x1.19-1.23 too. The band
masks grew (R111 floor near 35,292 -> 56,255 px, ceiling 7,359 -> 18,170): the old boxes' faces had also taken pixels out
of the Position / Material Index masks.

### 1c. A runtime change tried and rejected

Before the reference was found wrong, the specular occlusion of lightmapped surfaces was changed to use the far-field
irradiance (coarse grid only, the field the specular reads) in place of the line-blended probe
(`scripts/fix1.diff`). Against the corrected reference it lowers every floor band (R111 near spec / glossy 0.84 ->
0.55, R001 near 1.11 -> 0.59, W02 near 0.78 -> 0.63; R004 mid 1.37 -> 1.10), so it moves away from the path trace.
Reverted; lit.ts is main's.

### 1d. Where the floor stands (main's runtime against the corrected reference)

Table 1, cmp34 (photo-mode capture inverted through the colour curve, haze and GTAO on, band masks from the path trace),
RT / PT, linear:

"old" = main's runtime against the path trace with the old haze boxes (D184's reference, no flow parts); "new" = the
same runtime against the corrected reference (ptD). The runtime is identical on both sides of the arrow (main = this
branch, section 6), so this is also the main -> 36 table. R111 from a full rt35d capture of main's dist (day and
flash); R004, R001 and W02 from `rt36diag.ts` bare captures of the same dist (R004 gives the same figures from both
capture scripts to two decimals; the full R001 capture did not finish in 14 min under load and was stopped).

| view | measure | floor near | floor mid | floor far | far wall | ceiling |
|---|---|---|---|---|---|---|
| R111 | day | 1.26 -> **0.90** | 0.97 -> **0.73** | 0.93 -> **0.72** | 0.97 -> **0.96** | 0.65 -> **0.68** |
| R111 | flash | 1.14 -> **0.94** | 0.98 -> **0.94** | 0.95 -> **0.58** | 1.20 -> **1.18** | 1.95 -> **2.42** |
| R111 | total | 1.17 -> **0.93** | 0.97 -> **0.77** | 0.93 -> **0.72** | 0.99 -> **0.97** | 0.71 -> **0.75** |
| R004 | day | 1.16 -> **1.11** | 1.25 -> **1.14** | 1.00 -> **0.86** | 0.92 -> **0.97** | 1.12 -> **1.12** |
| R001 | day | 1.41 -> **1.09** | 1.07 -> **0.82** | 0.90 -> **0.70** | 0.90 -> **0.84** | 0.55 -> **0.55** |
| W02 | day | 1.09 -> **0.84** | 1.05 -> **0.80** | 1.02 -> **0.79** | 1.07 -> **1.00** | 0.62 -> **0.63** |

Pixels per band (old -> new reference): R111 35292->56255, 15889->25109, 5775->9030, 10413->18996, 7359->18170; R004 2839->4442, 20922->33122, 3689->5694, 11014->20463, 21315->53934; R001 19209->30736, 17550->27660, 5674->8777, 16247->31613, 11902->29316; W02 32322->51308, 24876->39383, 6311->9738, 11473->21111, 10762->26891.

Probe specular / path-trace glossy, per band (spec36, main runtime):

| view | near | mid | far |
|---|---|---|---|
| R111 | 0.84 | 0.66 | 0.64 |
| R004 | 1.28 | 1.37 | 0.72 |
| R001 | 1.11 | 0.76 | 0.63 |
| W02 | 0.78 | 0.74 | 0.71 |

The near-floor excess of D184 is gone; what is left is a probe specular that is low on most bands (0.63-0.84) and high
at R004 near and mid. The floor-bake-scene path trace (ptE, lines and state dressing hidden) did not separate the
probe radiance from the line's occlusion cleanly (its floor AO and roughness differ from the full scene); not used
for a ruling.

## 2. Item 2: R004 scene parity

`render_line.FLOW_PARTS` (module flag, default True). False drops the per-station units and the skid and rack fill.
Bakes (lineao, probes@S, floorline@S) still hold these parts with the default; that is unchanged and noted as a
design point (the live flow draws parts at changing places). Path traces with and without (old haze, R004, same
runtime): floor near 1.206 / 1.193, mid 1.337 / 1.327, far 1.069 / 1.072. Every path trace after ptA uses
`P36_NOFLOW=1`.

## 3. Item 3: rack albedo

`rackalb.py`, `rackao.py`: see the summary table. The atlas-level mean AO over the rack's rect barely changed
(0.504 -> 0.484); the visible faces' AO rose. No fix.

## 4. Item 4: piers

Dedicated views `cams/pier_s.json` (3.5 m from the south wall, hfov 18, portrait 0.3) and `cams/pier_e.json` (3 m from
the east wall, hfov 30, portrait 0.4), same poses in both renderers (runtime `pierset.sh`, lmdiag35d debug 2 decoded
baked L; path trace 128 spp, no flow parts). `pierprof.py`: per 0.25 m of height, pier columns only, path-trace
Diffuse Direct + Indirect against the runtime's baked L.

East pier (`pier_e`), E/pi in the bake's unit; RT = shipped atlas (main), PT = path trace without haze (ptPn; the bake
has no haze), "PT haze" = RT / path trace with haze (ptP):

| z (m) | PT | RT | RT / PT | RT / PT haze |
|---|---|---|---|---|
| 1.12 | 1.66e-4 | 2.02e-4 | 1.21 | 0.71 |
| 1.38 | 1.80e-4 | 1.46e-4 | 0.81 | 0.50 |
| 1.62 | 2.01e-4 | 1.46e-4 | 0.73 | 0.43 |
| 1.88 | 2.37e-4 | 2.11e-4 | 0.89 | 0.64 |
| 2.12 | 2.52e-4 | 2.07e-4 | 0.82 | 0.66 |
| 2.38 | 3.16e-4 | 2.75e-4 | 0.87 | 0.80 |
| 2.62 | 4.08e-4 | 3.50e-4 | 0.86 | 0.85 |
| 2.88 | 5.23e-4 | 5.48e-4 | 1.05 | 1.04 |
| 3.12 | 8.09e-4 | 1.19e-3 | 1.47 | 1.48 |
| 3.38 | 1.43e-3 | 2.66e-3 | 1.86 | 1.87 |
| 3.62 | 3.24e-3 | 6.03e-3 | 1.86 | 1.87 |
| 3.88 | 1.18e-2 | 1.20e-2 | 1.01 | 1.02 |

South pier (`pier_s`; the view sees the pier below 1.25 m and above 3.5 m, glass between): RT / PT 0.77 and 0.74 at
0.88 and 1.12 m, 1.14 and 1.34 at 3.62 and 3.88 m (with haze 0.79, 0.76, 1.16, 1.36). The 35e figure 4.3-5.0 was the
15 px measurement, not the light.

**Cause, east pier above 3 m: the bake's denoising filter on a steep gradient.** The light on this face rises 40x over
the top three texels (the pier is 2 texels wide and about 0.33 m per texel in height in the instance atlas;
`sashprof.py` texel steps). A diagnostic bake of the instance atlas (`diag_inst.sh`, same settings, raw DIFFUSE,
POSITION, NORMAL kept in `build/p36/raw_instdiag`) against the shipped atlas at the same texels:

| texel centre z | raw bake | path trace (no haze) | shipped (runtime) |
|---|---|---|---|
| 3.77 m | 8.0e-3 | about 6e-3 | 1.30e-2 (row 60) |
| 3.45 m | 1.52e-3 | about 1.8e-3 | 2.48e-3 |
| 3.12 m | 1.97e-4 | 8.1e-4 | 8.9e-4 |

The raw texels are not high (0.25 to 1.3 of the path trace; the low one is texel noise, below), so the excess enters
between the raw bake and the shipped atlas: `surface_weights_blur` (Gaussian sigma 1.2 texels, neighbours on the same
surface) averages the bright top texel into texels 10 to 40 times darker, and bilinear interpolation of 0.33 m texels
adds to it (a model with interpolation alone gives 1.03-1.14 below 3.5 m and 1.51 at 3.62 m; with a one-dimensional
sigma 1.2 Gaussian as well it gives 1.38-2.59 from 2.6 to 3.6 m, more than measured because the real filter's
position reach limits its neighbours).

**East pier 1.25-2.75 m (0.73-0.89) and the dado:** the raw texels there are noise (0, 2.0e-4, 0, 4.9e-4, 2.3e-4 on
consecutive texels at 256 samples); the filter returns their mean. The haze, which no bake holds, adds 30-40 % of the
light on this dark face in the path trace (RT / PT with haze 0.43-0.80 against 0.73-0.89 without).

**South pier:** raw texels and the shipped atlas agree there (3.3e-3 against 2.9-3.5e-3 at 3.3 m), so the filter is
not the cause; the bake's texels are 1.14-1.34 of the path trace at the top and 0.74-0.77 at the bottom. Not
determined; within the range of the other pier faces.

**Fix (not made in this pass):** the filter should not average across a light gradient it cannot see. Candidates: (a)
filter log L (an exponential profile keeps its centre value under a symmetric kernel), with the zero texels clamped to
a floor first; (b) a range weight on the filtered value (a joint bilateral against a pre-blurred guide); (c) twice the
texel density on the wall bays' piers. (a) or (b) changes only `light_pass.py` and needs a re-bake of the instance atlas
(about 13 min of Cycles here plus instenc) and new plates; the noise on dark faces (item 5) argues against a weaker
filter, so (b) with the range weight measured on this pier first.

## 5. Item 5: bg and instance atlas noise (proposal, nothing baked)

`noisemap.py` on the shipped bg atlas (neighbour residual, robust sigma; understates the raw noise after the filter):
whole atlas 0.088. By asset (texel share): drill press 0.072 (18 %), lathe 0.115 (17 %), miller 0.065 (10 %),
litter 0.100 (8 %), bench_flat 0.107 (7 %); the worst rects are small dark props (castings piles 0.29-0.32, totes
0.16-0.23, rack_stock 0.18-0.19), 4 % of the texels. So the noise is everywhere, not in a few placements.

The bg atlas is sampled with LinearFilter and no mipmaps (lit.ts line 957, `mipmaps: false`), so at 25 m and more,
where several texels fall on a pixel, the screen point-samples the texels: the noise is not averaged by distance.

Effective sample count of the surface-aware Gaussian (sum w)^2 / sum w^2: sigma 1.2 -> 18.1 (0.736 / sqrt 18.1 =
0.173, the 35e figure), 1.8 -> 40.6, 2.4 -> 72.2, 3.0 -> 112.4. Samples to reach 0.05 after the filter: 1152, 512,
288, 185.

Proposal, cheapest first:
1. bg only: denoiser sigma 2.4 texels and 288 samples (DIFFUSE about 3 x 2180 s = 1.8 h at 35e's rate, AO
   unchanged at 1249 s): predicted 0.050. Cost: lighting detail below about 2.5 texels on the bg placements (seen
   from 25 m and more). Or sigma 3.0 at 192 samples (1.2 h), 0.049, more blur.
2. Mipmaps for bg would average the remaining noise at distance but bleed across the 2 px padding of a packed atlas
   at the second level; not proposed without a padding change.
3. Instance atlas (raw 0.347 at 256, about 0.12 after): the same arithmetic gives sigma 2.4 at about 1250 samples
   (about 1 h of DIFFUSE at 35e's 692 s per 256); its faces are seen near, so the blur costs more there. Not proposed
   before item 4 is settled (the piers are in this atlas).

Any re-bake changes the lightmap checksums; if the two allowlisted leakage hits are in these files the allowlist goes
stale (scorer/ not edited here).

## 6. Checks

| check | result |
|---|---|
| `npm run typecheck` | rc 0 |
| vitest | 98 files passed, 1063 tests passed, 6 skipped |
| `npm run check:ui` | 13/13 capabilities, 0 console errors |
| `npm run check:photo` | FAIL on R108 only: "camera file hash 40aaf32bd656 differs from 18e2228df035" (stale fixed points since the R108 camera move of 2026-12-12, known, Dennis's re-pick; not touched by this branch); curve 20/20, all other fixed points within tolerance (R001, R003, R004 0.939-1.08) |
| `npx tsx scorer/tour_hash.ts` | 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged) |
| `npx tsx scorer/run.ts --skip-ui` | leakage 0 hits, 2 allowlisted; check 1 82.4, check 3 99.7, check 7 100 (4-6 not run in a scratch run) |
| first-view bytes (`bytes.sh`, scorer method, 50 Mbit, branch dist) | 4,507,873 B (main 4,507,872 B; the dists differ only in the build stamp). Load 5.3 at the time |
| D171 interleaved uncapped | not run: no shader or draw-count change (lit.ts is main's; dist identical but for the build stamp) |
| plate pairs (`build/p36/pairs/`) | not made: the runtime is byte-identical to main's but for the build stamp, so the eight pairs would compare a build with itself; no change to look at |

No lightmap, probe or asset file changed (no bake shipped; the diagnostic instance bake wrote to build/ only), so the
two allowlisted leakage entries stay current.

## 7. Open

1. Floor colour against the corrected reference (table 1): in the 0.85-1.15 band at R111 near (0.93 total), R004
   near and mid (1.11, 1.14), R001 near (1.09); below it at R111 mid (0.77 total, 0.73 day), R001 mid (0.82), W02 near
   and mid (0.84, 0.80). The probe specular is now the low side: 0.63-0.84 of the path trace's glossy on these bands
   (R004 near and mid 1.28 and 1.37 the exception). Not changed in this pass; the far-field occlusion trial moved the
   wrong way (section 1c). The ceilings (R001 0.55, W02 0.63, R111 day 0.68) are unchanged and remain the largest gap.
2. The east pier above 3 m: a filter that respects the light gradient (section 4), then an instance re-bake; to be
   measured on `pier_e` before and after with `pierprof.py` and the raw bake.
3. bg and instance atlas noise: proposal in section 5, nothing baked.
4. The new reference also changes the Cycles reference renders (`--render`), which the QA rounds and plate pairs
   compare against: any figure measured against a path trace or reference render made before this branch carries
   the haze-box AO error (surfaces within 0.6 m of the old boxes' faces, the floor above all).
5. The bakes still hold the flow parts (one unit per station, skid and rack fill) in lineao, probes@S and
   floorline@S; the live flow draws parts in other places. Not changed.

Token use: about 450k for this agent (estimate, both context windows).
