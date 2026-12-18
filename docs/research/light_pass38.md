# Light pass 38: floor specular from the probes, column texels, W02 glazing

Branch `light-pass38` from main 946707c4. `env-sawtooth-lod` (45beb6a9, sawtooth tile lod1/lod2 glazing) was merged in
at dcc5cfbe at the lead's request, before any finalize. The reference is the path trace (PT) of pass 37:
`build/p38/pt_main`, R111, R004, R001 and W02 at 128 spp, 640 px, `P36_NOFLOW=1`, D185 haze box. The glass is rebuilt
from the 1/16 and 1/32 exposure captures (cmp37). Scripts are in `renders/dev/light/pass38/scripts/`. For most of
the pass two Cycles processes ran: the instance re-bake and the panorama renders.

## Summary

| item | cause | fix | before -> after |
|---|---|---|---|
| 1 mid and far floor specular | the SH L2 band limit with the zonal split-sum lobe at grazing view. At floor level the light a grazing reflection lobe sees is a bright band 10-40 deg above the horizon (the roof glazing) over an almost black horizon (0-6 deg). L2 cannot hold that profile: it spreads the band over the sphere. Ruled out: the probe bake (shipped faces / panorama E/pi 0.94-1.03, L2 coefficients within 5-10 %), probe spacing and parallax (the error at R001's cell is the error at the probe itself), haze, more SH bands (l = 4 still 0.8-0.9; l = 8 is needed) | a floor reflection table, a small reflection proxy: for each floor-level coarse probe (324), 32 reflection azimuths x 2 roughness x 4 N.V, the luminance correction D = T - M, where T is the exact GGX reflection from a path-traced panorama and M is the runtime's own SH specular there. The runtime adds D (x the probe's L00 chroma) to the floor's probe specular after the specular occlusion. It is packed into the existing probe texture (no new binding), 332 kB, streamed with the full atlases after the first view | day RT/PT, floor near / mid / far, main -> 38: R111 0.91 / 0.73 / 0.72 -> 0.93 / 0.85 / 0.93; R004 1.01 / 1.01 / 0.75 -> 1.01 / 1.01 / 0.87; R001 1.10 / 0.82 / 0.69 -> **1.19** / 1.06 / 0.92; W02 0.85 / 0.79 / 0.77 -> 0.87 / 0.92 / 0.95 |
| 2 column texel density | not enough texels: an 8-facet pipe (45 deg between facets, about 0.08 m each) at 5.1 px/m, so one texel spans 2-3 facets. The default normal test of the filter (cos 0.9) keeps each texel on its own facet's sample. More density does not fit: with column 192 / mark 64 the instance atlas packs to 4648 rows, with 160 / 64 to 4384 (limit 4096; now 3866) | per-asset normal threshold in the bake filter (`bakeSettings.denoiseFilter.inst.normalCosByAsset`: 0.65 for env.shop.column and column_mark; `light_pass.py asset_cos_map`). Instance atlas re-baked (inst@A, inst@B, inst at 1024 spp) and finalized | per texel against the PT (coltexpt38): R001 facet 0.50-0.51 -> 0.64-0.65; R004 facet geometric mean 1.49 -> 1.46. Texel-to-neighbour scatter on all column rects: p50 0.365 -> 0.354, p90 1.63 -> 1.61 (|ln|). A small gain |
| 3 W02 glazing 1.48 | broken panes (map alpha 0, map 1.0, about 2.5x a mean pane). The runtime sent all transmitted light through the diffuse E/pi term, so an open hole showed the sky's E/pi. In the PT the straight share (1 - alpha, Transparent) follows the line of sight: from the floor at 5-10 deg up through a sawtooth pane it meets the next tooth's roof (albedo 0.005), so the hole is dark. Ruled out: the LOD defect (envLod 0 gives the same 1.49), pixel placement (94 % of the PT share is in pixels both call glass) | `glassStraightNode` (glassViewNode.ts): for sawtooth panes seen from inside, the straight share (1 - map alpha) shows the next tooth's roof below that tooth's ridge (roof albedo x E/pi on its slope) and the overcast sky above it; `mat.env.glass_wired` only | W02 glass band RT/PT 1.47 -> 1.20; pixels both call glass 1.49 -> 1.21. R001 1.11 -> 1.06, R111 1.02 -> 1.02 |

## 1. Floor specular

### Diagnosis

Panoramas at 573,160,1 ft (A), 593,160,1 ft (B) and 573,140,1 ft (A), 512 x 256 px, 2048 spp (`pano38.py`), analysed
by `ana38.py`. Ratios to the exact GGX reflection (EX) at r 0.7, for the reflection directions the views use:

- RT/EX (the shipped SH, as lit.ts evaluates it): R001 0.64-0.78, W02 0.71-0.96, R111 0.86-1.01, R004 0.21-0.90.
- ZF/EX (zonal split sum on the exact radiance): R001 about 0.69. The zonal lobe on a grazing reflection is part of
  the error.
- XP/EX (the exact BRDF on the L2 radiance): R001 0.76-0.90, R004 0.19-0.42 (negative L2 ringing).
- Band study: l = 4 gives 0.8-0.9 for R001, l = 8 about 1.0. More bands are not a fix.
- R001's reflection azimuth, radiance by elevation: 0-6 deg 0.0002-0.0003 (L2 gives 0.006), 10-40 deg 0.011-0.021 (L2
  0.009-0.011).
- Bake check: shipped faces / panorama E/pi on the main axes 0.94-1.03; L2 coefficients agree within 5-10 %.
- At R001's 573,160 cell the measured runtime/PT glossy is 0.68 and the probe-level prediction is 0.64. The error is
  in the representation at the probe, not in spacing or parallax.

An azimuth ring emulation (point samples) did not work (0.4-1.6), because the lobe is wide in azimuth.

### Fix: the floor reflection table

`floorrefl38.py` renders a 128 x 64 panorama (256 spp) at every floor-level probe (Z 1 ft).
`frefl38.py` computes T and M per probe, azimuth, roughness (0.55, 0.80) and N.V (0.05, 0.1, 0.2, 0.4).
`frefl_hybrid38.py` writes the shipped table:

    D_state = (T_ps - M) x clip(T_state / T_ps, 0, 1)

- T_ps: panoramas in the coarse probe bake's scene (P38_PROBESCENE=1: no line, no state-tagged instances, the far
  field the SH holds).
- T_state: panoramas in the reference scene with the state's line.
- File: `assets/light/shop_se.floorRefl.bin`, float16, [state][y][x][azimuth][roughness][N.V], 331,776 B. The record is
  `floorRefl` in shop_se.lightmap.json (bytes, sha256).

Runtime (lit.ts):
- `SH_TEXELS` grows from 9 to 73 blocks, so the table lives in probeTex (level 0) with no new binding.
- `floorReflTerm` makes 4 fetches (2 azimuths x 2 roughness), mixes the 4 N.V nodes as an RGBA dot, and fades out
  over N.V 0.15-0.3 (FR_FADE).
- It applies to floor fragments only (`isFloorFrag`), with `uFloorRefl` 0 until the data has arrived and 0 in the
  baked-only test view. Diagnosis: `World.diag({floorRefl})`.

Variants measured (day RT/PT, floor near / mid / far):

| table | fade | R111 | R004 | R001 | W02 |
|---|---|---|---|---|---|
| main (none) | - | 0.91 / 0.73 / 0.72 | 1.01 / 1.01 / 0.75 | 1.10 / 0.82 / 0.69 | 0.85 / 0.79 / 0.77 |
| state scene A for both states (test) | 0.4-0.6 | 1.04 / 0.91 / 0.93 | 1.00 / 1.00 / 0.84 | 1.22 / 1.04 / 0.90 | 0.99 / 0.94 / 0.93 |
| state scene, per state, T - M | 0.4-0.6 | 0.84 / 0.82 / 0.89 | 0.99 / 0.93 / 0.81 | 1.22 / 1.04 / 0.90 | 0.99 / 0.94 / 0.93 |
| probe scene, one table | 0.4-0.6 | 1.06 / 0.93 / 0.95 | 1.01 / 1.01 / 0.88 | 1.43 / 1.09 / 0.93 | 1.01 / 0.96 / 0.95 |
| probe scene, one table | 0.2-0.4 | 0.95 / 0.91 / 0.95 | 1.01 / 1.00 / 0.88 | 1.31 / 1.09 / 0.93 | 0.90 / 0.96 / 0.95 |
| per state, T - M | 0.2-0.4 | 0.91 / 0.82 / 0.89 | 1.00 / 0.93 / 0.81 | 1.18 / 1.04 / 0.90 | 0.90 / 0.93 / 0.93 |
| hybrid (shipped formula) | 0.2-0.4 | 0.94 / 0.89 / 0.93 | 1.01 / 1.01 / 0.87 | 1.28 / 1.08 / 0.92 | 0.90 / 0.95 / 0.95 |
| **hybrid (shipped)** | **0.15-0.3** | **0.93 / 0.85 / 0.93** | **1.01 / 1.01 / 0.87** | **1.19 / 1.06 / 0.92** | **0.87 / 0.92 / 0.95** |

Why the hybrid: the runtime already multiplies the probe specular by a specular occlusion (baked L / probe E), so a
table from the state's scene counts the line twice (D = T_state - M is negative behind it). R111's mid floor fell to
0.82. A table from the probe scene leaves the line to that occlusion, but next to the magneto line it overshoots:
probes 513/533,160 have T_A / T_ps 0.55. The factor T_state / T_ps is the share of the reflection the state's line
leaves. Over all probes it is 0.97-1.00 (p10-p90), so it acts only next to the lines.

**Open:** R001 near floor is 1.19, above 1.15 (main 1.10). No variant brings it under 1.15 without losing the gains
elsewhere. Its near band (2-6 m, N.V 0.2-0.5) was already the highest before the table. The specular occlusion does
not remove the magneto line's reflection near the camera. This is a band pushed out of range, contrary to the target.
Mid and far floor are now 0.85-1.06 in all four views.

R111 flash bands are unchanged (near 0.94, mid 0.93 -> 0.94, far 0.55: the flash far-floor term is a separate issue).

## 2. Column texels

- `asset_cos_map` gives the 2,049,472 texels of the column and column_mark rects a normal threshold of 0.65; every
  other texel keeps 0.9.
- The re-bake without the setting reproduces the shipped atlas: mean |diff| 0.0016 (8-bit 0.4), range 0.854722 vs
  0.854721.
- Per texel against the region PT (`pt_col`, 1280 px, 4096 spp, P37_BORDER; `coltexpt38.py`), raw / before / after:
  - R001 facet row 279: texel 1868 0.87 / 0.51 / 0.65, texel 1869 0.21 / 0.50 / 0.64.
  - R004 facet row 2165: geometric mean 1.32 / 1.49 / 1.46.
- Neighbour scatter (`colscatter38.py`, all column rects, |ln(L / mean of 8 neighbours)|):
  - raw: p50 0.404, p90 1.33.
  - before: p50 0.365, p90 1.63.
  - after: p50 0.354, p90 1.61.

The range weight of pass 37 (ln sigma 0.5) still limits averaging between facets whose light differs by x3, so the
gain is small. The real fix is texel density, and the atlas has no room for it at 4096.

The col37 point comparison (runtime bakedL captures at the check:photo column points) was not finished. The full
rt37 capture took 37 min for R001 under load and stalled on R004, and I stopped it. The per-texel figures above
are for the texels those points read. check:photo after the reference re-render: R003 column_near 1.040, R004
column_near 1.013, R001 whitewash 1.028.

## 3. W02 glazing

`glass38.py` per pixel, and per pane cluster (`build/p38/glassimg.py`). Most panes are 1.06-1.13. Outliers in main at
(600,121,13) 2.25, (581,102,16) 4.02, (600,82,13) 3.35 and (581,82,13) 4.99 ft. In those, the RT is about 4x its
median and the PT is at or below its median with Environment share 0.

Two diagnostic captures confirm the mechanism (`diag glassStraight` 2 = every pane open, 3 = the on-mask):
- All panes open: glass 0.25 of the PT (the roof is dark).
- The mask covers the band.

After the fix the clusters at (600,121), (600,82) and (581,82) are 1.10, 1.08 and 1.12. (581,102,16) stays at 4.07.
This pane is 16 ft up; it is not explained. W02 band 1.20; without that cluster it is about 1.1.

The fix needed `Fn()` around the node: a TSL `toVar().assign()` outside a function stack compiled silently to a
constant (first capture: no effect at all).

## 4. Environment merge (env-sawtooth-lod)

Measured on the merged tree before any pass 38 change (`rt_env`) against main (`rt_main`), day RT/PT:

| view | far wall main -> merged | ceiling main -> merged | glass band |
|---|---|---|---|
| R111 | 1.05 -> 1.01 | 1.05 -> 1.03 | 1.03 -> 1.02 |
| R004 | 1.91 -> **0.74** | 1.71 -> 0.98 | 3.17 -> 2.15 (33 PT px) |
| R001 | 1.16 -> 0.99 | 1.14 -> 1.06 | 1.12 -> 1.11 |
| W02 | 1.28 -> 1.10 | 1.36 -> 1.32 | 1.48 -> 1.47 |

R004 far wall is now 0.71-0.74, below range. Its haze is RT 0.12 against PT 0.46 of the band: the glazing defect was
hiding a haze deficit on the far wall. Not addressed in this pass. W02 ceiling 1.32 -> 1.12 with the glass fix.

## 5. Views, day RT/PT (cmp37), main -> 38 (merged tree, all fixes)

| view | floor near | floor mid | floor far | far wall | ceiling |
|---|---|---|---|---|---|
| R111 day | 0.91 -> 0.93 | 0.73 -> 0.85 | 0.72 -> 0.93 | 1.05 -> 1.01 | 1.05 -> 1.03 |
| R111 flash | 0.94 -> 0.94 | 0.93 -> 0.94 | 0.55 -> 0.55 | 1.40 -> 1.39 | 2.44 -> 2.44 |
| R111 total | 0.93 -> 0.93 | 0.77 -> 0.86 | 0.71 -> 0.92 | 1.07 -> 1.04 | 1.10 -> 1.09 |
| R004 | 1.01 -> 1.01 | 1.01 -> 1.01 | 0.75 -> 0.87 | 1.91 -> 0.71 | 1.71 -> 0.96 |
| R001 | 1.10 -> 1.19 | 0.82 -> 1.06 | 0.69 -> 0.92 | 1.16 -> 0.99 | 1.14 -> 1.02 |
| W02 | 0.85 -> 0.87 | 0.79 -> 0.92 | 0.77 -> 0.95 | 1.28 -> 1.02 | 1.36 -> 1.12 |

## 6. Plates, checks

Plate pairs and crops in `build/p38/pairs/` (main | 38). What I saw:
- R001 shows the most change (5.9 % of pixels; nearfloor_R001 crop 10.8 %). The aisle floor right of the magneto
  line has a brighter, more even sheen. The bright streaks along the boards are kept but softened.
- R110 (3.1 %) has a slightly brighter sheen on the mid-distance floor at the left.
- The other plates change by 0.1-2.0 %: R004 far wall and ceiling come from the env merge, R001 ceiling from the
  glass.
- No artefact, seam or banding at the 20 ft probe spacing was visible in the plates.

Checks:
- First-view bytes (fv_bytes, 50 Mbit): main 4,507,599 B, 91 requests -> 38 4,522,269 B, 91 requests (+14,670). A
  first build that counted the table in the first view had 4,854,297; the table now streams with the full atlases.
- `npm run typecheck`: 0 errors.
- vitest: 99 files, 1066 passed, 5 skipped. New test `world/test/floorRefl.test.ts`.
- check:ui: 13/13, 0 console errors.
- check:photo: curve 20/20. Fixed points all pass except R108's stale camera reference (known).
- `scorer/tour_hash.ts`: 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged).
- `scorer/run.ts --skip-ui`: leakage 0 hits, 2 allowlisted. The new lightmap.json has "748" only inside lightmapST
  numbers, as main has; no scorer file was edited.
- D171 (`uncapped_abc.sh 4 M=946707c4 L=4be01471`, BASEPORT 5710, `renders/dev/fe/d171/results/p38_d171/`):
  - Median of run medians: M 12.45, L 12.45 ms.
  - Run means: M 12.91 / 13.11 / 13.30 / 13.15 (mean 13.12); L 13.43 / 13.74 / 13.60 / 13.61 (mean 13.60).
  - **L's mean of 13.60 ms is above the 13.5 ms limit** (+0.48 ms over M in the same interleaved run).
  - The machine was not quiet: free memory 70-290 MB at the start of the readings, load 4.7-7.4, thermal 1 at the
    end of three L readings, and another agent's processes were running.
  - R110: draws 566 -> 567 and triangles 1,859,030 -> 1,868,326 (the env merge).
  - The new shader cost is 4 probe-texture fetches plus an atan on floor fragments, and a 3-block loop on sawtooth
    glass fragments.

## Open

1. R001 near floor 1.19 (main 1.10): pushed out of range by the floor table.
2. D171 mean 13.60 ms > 13.5 on a loaded machine. Rerun on a quiet machine. If it holds, cut the table to one
   roughness (2 fetches) or skip the glass straight term on low tiers.
3. R004 far wall 0.71 after the env merge (haze RT 0.12 against PT 0.46 of the band).
4. W02 pane cluster (581,102,16) at 4.07.
5. R111 flash far floor 0.55 (unchanged).
6. The col37 point captures were not finished.
7. The column fix is small. The real limit is texel density, and the 4096 atlas has no room.

## 7. Cost cut (after the lead's review)

The lead reran D171 with the order reversed (`p38_d171_rev`): L 13.59 against M 13.10 ms, L higher in 9 of 9 paired
rounds. About +0.5 ms is real.

### Attribution

`uncapped_abc.sh 4`, 6 builds interleaved (`renders/dev/fe/d171/results/p38_attr/`). Mean of each run, ms, then the
delta to M per round:

| build | what | rounds 1-4 | delta to M, rounds 2-4 |
|---|---|---|---|
| M | main 946707c4 | 14.20 / 14.35 / 12.92 / 12.73 | - |
| E | env tile only (45beb6a9) | 15.60 / 13.81 / 12.99 / 12.78 | -0.54 / +0.07 / +0.05 |
| L | pass 38 (bbd89fe8) | 16.57 / 14.88 / 13.55 / 13.37 | +0.53 / +0.63 / +0.64 |
| A | no floorReflTerm, probeTex still 73 blocks (p38var-a) | 16.45 / 13.32 / 13.49 / 14.04 | -1.03 / +0.57 / +1.31 |
| B | no glassStraightNode (p38var-b) | 15.66 / 14.40 / 13.50 / 13.22 | +0.05 / +0.58 / +0.49 |
| C | no table, probeTex 9 blocks, glass term on (p38var-c) | 13.54 / 13.08 / 13.00 / 12.84 | -1.27 / +0.08 / +0.11 |

Round 1 ran hot for every build.
- C, the only build without the larger probeTex, is level with main.
- A, which drops the term but keeps the 73-block texture, still costs.
- B, which drops the glass term, still costs.

So the cost was the table packed into probeTex. Probe and haze fetches (the haze ray march reads probeTex several
times per pixel) run against a 757 kB texture instead of 93 kB. The glass term costs nothing measurable.

### Changes

1. 9f2f823b: the table moves into its own 3D texture (12 x 27 x 64, 166 kB), one new binding on floor materials. The
   binding works: no pipeline error, and the outputs are identical. probeTex is back to 9 blocks. The 4 fetches sit
   behind a dynamic branch: floor fragment, N.V < 0.3, data present. The fetches use an explicit level 0.
2. 1fb4da31: one fetch per azimuth. Roughness r0 and r1 are adjacent depth layers, so the hardware's depth filter does
   the roughness interpolation (2 fetches instead of 4, exact). The glass map and alpha come from one fetch.

### D171 after the cuts

| run | M mean | L mean | delta per round | L mean - M mean |
|---|---|---|---|---|
| p38_cut (M vs 9f2f823b, 5 rounds) | 12.90 | 13.28 | +0.50 / +0.56 / +0.18 / +0.32 / +0.33 | +0.38 |
| p38_cut2 (M vs 9f2f823b (K) vs 1fb4da31 (L), 5 rounds) | 13.03 | 14.05 (K 14.88) | L: +0.36 / +0.14 / +0.56 / +0.33 / +3.70 | +1.02 (rounds 1-4: +0.35) |

- Round 5 of p38_cut2 was disturbed for K and L: load 7.8, K 19.7 ms, L 17.1 ms.
- Without it: M 12.94, K 13.68, L 13.29 ms.
- Medians of run medians: M 12.1, K 13.1, L 11.9.
- Machine during the runs: thermal 0 at every start, load 2.6-7.8, free memory 64-3760 MB (106-331 MB at the start of
  three M or L readings), swap 2048 MB.

**Result:** the shipped head 1fb4da31 costs +0.35 ms mean against main (rounds 1-4 of p38_cut2; +0.38 in p38_cut for
the 4-fetch version). It was +0.49 ms before the cut. L's mean is 13.29 ms, at or under 13.5. **The ≤ 0.2 ms delta
target is not met.** What is left is the floor term itself on the mid and far floor (N.V < 0.3), which is a large
share of the screen in these views.

Outputs are unchanged: cmp37 bands identical to section 5, W02 glass 1.204, R001 1.061, R111 1.017. Pairs were
therefore not regenerated.

Checks on 1fb4da31:
- typecheck: 0 errors.
- vitest: 1066 passed, 5 skipped.
- check:ui: 13/13, 0 console errors.
- check:photo: everything passes except the known R108 stale reference.
- tour hash: 5e1760b2…7e04, unchanged.
- scorer `--skip-ui`: leakage 0 hits, 2 allowlisted.
- First-view bytes: 4,522,398 (main 4,507,599).
