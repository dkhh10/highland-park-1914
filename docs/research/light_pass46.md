# Light pass 46: floor reflection table regenerated and hashed; layout digest per bake part; John R mask hashed

Branch `light-pass46` from main 8ca41658 (D204 queue: ruling 3 and open item 5). Reference: our own scene and the
Cycles panoramas of light pass 38's method (D165). Scripts: `renders/dev/light/pass46/scripts/`. Intermediate
outputs (panoramas, captures, plates) under the worktree's `build/p46/` (not committed).

## 1. The floor reflection table, regenerated and made a hashed derived output

### Why it was stale

`assets/light/shop_se.floorRefl.bin` was last written by light pass 38 (0adf54f3, 2026-12-18). Its M term is the
runtime's SH probe specular at each floor-level coarse probe, and its T terms are path-traced panoramas of the baked
scene. The coarse probes were re-baked since (env-pistonbench e7e0c72a, light pass 45 8de9ac7a), and the layout and
floor mask changed (D200, D202, D204). Nothing detected it: the record carried only its own file hash.

### Regeneration (pass 38's method, unchanged)

- `floorrefl46.py` (a copy of `floorrefl38.py`; same camera, 128 x 64, 256 samples, P36_NOFLOW, D185 haze box):
  324 panoramas at the floor-level coarse probes (Z 1 ft), three runs, one Cycles process at a time:
  - `build/p46/freflps`: the coarse probe bake's scene (P38_PROBESCENE=1), state A: 324 panoramas in 819 s, peak 3.06 GB;;
  - `build/p46/frefl` A and B: the reference scene with each state's line: A 1,441 s (peak 3.57 GB), B about 1,450 s (peak 3.24 GB); 0 invalid probes in every run. Each state run logs the floor mask it used (`floorMaskPixelSha256` 7896d789..., the shipped mask)..
- `frefl46.py` (= `frefl38.py`): T and M per probe, 32 azimuths x 2 roughness x 4 N.V; M from the shipped SH
  (`shop_se.probes.json`, sh.sha256 6eb9e8e3...).
- `frefl_hybrid46.py`: D = (T_ps - M) x clip(T_state / T_ps, 0, 1), written to the same file and layout (331,776 B).

Result (`table_diff46.py`, `build/p46/hybrid_stats.json`, copied to `renders/dev/light/pass46/hybrid_stats.json`):
- New file sha256 4c1305de...; old (pass 38) kept at `build/p46/floorRefl_main.bin`.
- State share T_state / T_ps p10 / p50 / p90: 0.93 / 0.95 / 0.98 in both states (pass 38's form).
- Model / exact per probe p50 0.90 (A and B); pass 38's table rests on the same check.
- Old against new, per N.V bin (state A; B within 0.00001): mean 0.00196 -> 0.00188 (N.V 0.05), 0.00190 -> 0.00182,
  0.00171 -> 0.00164, 0.00133 -> 0.00128 (N.V 0.4). Mean |diff| 0.00007-0.00011, p99 |diff| 0.0008-0.0011, max 0.0067
  (A) / 0.0068 (B); correlation 0.9995. Over the whole table the new values are 0.960 x the old.
- Per probe, the median relative change is 3.6 % (p90 4.3 %). The largest absolute changes are at probes (573, 140) in
  A and (613, 140), (573, 140) in B, near the line, where the re-baked probes and the line changed most; then the
  south-west corner (493, 540-560) where the old table was largest.

### The table as a hashed derived output

The record now names what the table was built from, `floorRefl.inputs`:

| input | what | current value |
|---|---|---|
| probesSH | SHA-256 of the SH half floats M used (= probes.json sh.sha256 = lightmap probesSH.sha256) | 6eb9e8e3... |
| specWindow | the SH specular window M used (probes.json sh.specWindow.sigma) | [1, 1, 1] |
| floorMask | mask pixels of the panorama scene (= floorMask.pixelSha256; the state runs also log it from Blender) | 7896d789... |
| layout | layout digest of the panorama scene (section 2) | 7554b741... |
| bakeAssets | SHA-256 of the bake record's env and background asset hashes (`bakeAssetsText`) | 55110435... |

Rule (`world/src/lit/bakeCheck.ts checkFloorReflInputs`, one rule for both sides): every recorded input must equal
the current one.
- Offline: `check_bake_inputs.ts` recomputes the SH hash from probes.json's data (and requires probes.json's own
  sh.sha256 and the record's probesSH to agree with it), the layout digest from the layout files, and the assets digest
  from the record; plus the file hash. 7 lines (`floorRefl`).
- Runtime: `Lighting.verifyFloorRefl(layout)` after the bake check (envBuild.ts). A stale table stays off
  (`uFloorRefl` 0: the floor keeps the plain SH probe specular), a console warning and a gap are written. Measured on
  the branch before the regeneration: every plate's sidecar reports the gap "floor reflection table not used ... records
  no probesSH, specWindow, floorMask, layout, bakeAssets input" and the bake itself `verified`.
- Generator side: `frefl_hybrid46.py` asserts that probes.json's SH, its sha256 and the record's probesSH agree, and
  that every panorama run that logged its mask (the two state runs) used the shipped mask.

Consequence: a probe re-bake, a mask change, a layout change or a new asset hash now needs a table regeneration
(about 62 min of Cycles for the three panorama runs, one process at a time, peak 3.6 GB).

### Effect

Plates (eight, photo1914, t 1800, high; main 8ca41658 against the branch after regeneration; `pairs46.py`,
`renders/dev/light/pass46/pairs/` and floor crops `renders/dev/light/pass46/floor/`, main above, branch below):

| plate | mean main / branch | max |diff| (codes) | px > 10 | floor crop mean main / branch |
|---|---|---|---|---|
| R001:A | 73.82 / 73.78 | 3 | 0 % | 80.91 / 80.85 |
| R002:B | 32.68 / 32.67 | 1 | 0 % | 28.68 / 28.67 |
| R003:B | 28.72 / 28.72 | 1 | 0 % | 22.58 / 22.58 |
| R004:B | 40.18 / 40.17 | 1 | 0 % | 31.45 / 31.43 |
| R108:A | 38.39 / 38.38 | 1 | 0 % | 32.24 / 32.22 |
| R110:B | 37.36 / 37.34 | 2 | 0 % | 48.24 / 48.24 |
| R111:B | 40.55 / 40.56 | 2 | 0 % | 52.07 / 52.08 |
| R112:B | 36.19 / 36.19 | 3 | 0 % | 41.72 / 41.72 |

Every branch sidecar: bake `verified`, layout digest `match` in all ten parts, `floorRefl` ok with all five inputs
`match` and on. For scale, the same plates with the table off (the branch before regeneration, when the record lacked
inputs; `renders/dev/light/pass46/table_off/`): R001 mean 73.82 -> 73.27, 3.17 % of pixels > 10 codes, floor crop
80.91 -> 79.73; the others at most 0.13 % > 10. So the table matters mostly in R001, and the regeneration changes it by
a few per cent of its own effect.

Floor bands (D165 rule: compare with a path trace if a band moves more than 0.02). Measured scene-linear in colour mode
at a held exposure (`rt46.ts` capture, high tier, crowd and flow off, flash off, haze and GTAO on, table on and off;
`band46.py` inverts the colour curve; bands near 2-6 m, mid 6-15 m, far 15-40 m on floor materials from a 160-column
ray-pick grid; exposure identical on both trees in every view). Branch / main, and the table's share of the band:

| view | near | mid | far |
|---|---|---|---|
| R111 | 0.9998 (share 0.017) | 1.0009 (0.110) | 1.0027 (0.167) |
| R004 | 0.9999 (0.004) | 0.9983 (0.002) | 0.9985 (0.077) |
| R001 | 0.9967 (0.064) | 0.9905 (0.210) | 0.9925 (0.188) |
| W02 | 1.0000 (0.022) | 1.0108 (0.103) | 0.9958 (0.134) |

Largest move 1.08 % (W02 mid), under the 2 % threshold, so no new Cycles path trace was run. With the table off both
trees give the same band values (ratio 1.0000 in every band): the move is the table alone. Data:
`renders/dev/light/pass46/bands.json`.

## 2. Layout digest per bake part (D204 ruling 3)

### Design

- **Canonical list** (`world/blender/layout_digest.py` for the bake, `world/src/lit/layoutDigest.ts` for the runtime
  and the offline check; same rule): one line per placement, `kind|id|asset|state|X|Y|Z|rotZ|sx|sy|sz[|lamp extras]`.
  - env: every instance of `build/assets/env/env_instances.json` (expandEnvInstances, lamp variation, draw
    exclusions), id `<asset>#<index>` (the order the instance rects use);
  - dressing: every instance of `dressing_instances.json`, id `<asset>#<tag><index>`;
  - bg: every placement of `world/layout/background_se.json`, its own id.
  - X, Y, Z in plant ft x 1000, rotZ in degrees x 100, scale x 1000, each `floor(v x k + 0.5)` (the same float steps in
    Python and JS); pendant lamps add `lit`, `dZ`, `tilt`, `tiltAz` where present (they move the lamp or its light).
  - Per kind the sorted lines are hashed; the digest is SHA-256 of `env <sha>\ndressing <sha>\nbg <sha>\n`. Composed
    because the runtime holds env and dressing in memory but not the background layer's late placements before the
    first view: it takes the background part from the build (`ui/build/background_split_plugin.ts` exports
    `bgLayoutSha`, computed over the whole layout file the split is made from).
  - Current layout: 8,335 placements (env 5,607, dressing 2,381, bg 347), digest 7554b741....
- **Bake side**: every part's fragment records `layoutInput` (light_pass.py `layout_input`, at the same two places as
  `floorMaskInput`); the inst@<state> crops record `layout_sha` and instenc refuses a crop baked with another layout.
  `light_finalize.py` keeps `layout.bakedWith[part]` per part across partial runs (as `floorMask.bakedWith`).
- **Parts**: every part whose scene held the placements = the mask-reading parts plus `lineao` (AO of the geometry:
  placements matter although the mask does not): floor, shell, inst, bg, floorline@A/B, probes, probes@A/B, lineao.
  Every part places all three lists in full (state-tagged ones in hidden collections each part shows or hides), so
  the digest is one value over the full list; it is recorded per part so a partial re-bake after a layout change leaves
  the parts not re-baked visibly stale. All or nothing.
- **Offline**: `check_bake_inputs.ts` recomputes the digest from `plant.json`, `dressing_se.json` and
  `background_se.json` (the same expansion `expand_instances.ts` uses: both now call `bakeLayoutSets`; the written
  instance files are byte-identical to the old script's) and checks every part (`checkLayoutInput`).
- **Runtime**: `envBuild.ts` computes the digest of what it places (`placedLayout.ts`: env and dressing expanded with
  `bakeLayoutSets`, WebCrypto SHA-256, the build's background part) and passes it to `verifyBake`, which passes it to
  `checkBake` as one more input. Measured on the branch's build: every plate sidecar reports `bake.layout.digest`
  `match` and all ten parts `match`. Cost: about 10-30 ms of main-thread work at load, before the first view (node,
  this Mac: expansion 5-22 ms, lines and three hashes 6-9 ms); no shader change, no new fetch, +1,137 B in the bundled
  lightmap.json.
- **Same digest in both languages**: `world/test/layoutDigest.test.ts` writes the instance files from
  `bakeLayoutSets`, runs `layout_digest.py` on them with python3 and requires the TS digest (skipped where no python3).

### Re-bake rule: recorded without a re-bake

The lead's rule allows recording the current digest into the existing bake record if the layout files are
byte-identical to the bake's tree. Measured (`git diff --stat`, empty in every case):
- `world/layout/` (plant.json, dressing_se.json, background_se.json, magneto_A/B and the rest), the expansion code
  (`world/src/instances.ts`, `dressing.ts`, `lampVariation.ts`, `world/tools/expand_instances.ts`, `dressing.ts`,
  `lamp_variation.ts`), `world/lighting/` and `world/blender/{build_env,light_pass,render_line}.py`:
  - 6b4318c0 (light-pass45 head) against 8ca41658: identical;
  - 73e8b3eb (join-47) against 8ca41658: identical;
  - 3eb9906a (the merge into main) against 8ca41658: identical;
  - acd01de5 (the tree the pass-45 bake ran on, crowd-r35b merged) against 6b4318c0: identical.
- So `record_layout.py` wrote `layout.bakedWith` (digest 7554b741...) for the ten parts into the pass-45 bake record,
  with `layout.recorded` saying so. The record is byte-identical to main's apart from the inserted `layout` block.
- check_bake_inputs: 91 of 91 (env 10, bg 42, lineProbes 8, floorMask 10, layout 10, floorRefl 6, johnrMask 5).

### Negative test

A temporary repository (scratchpad: links to every top-level entry and to `world/*`, `world/layout` copied):
- unchanged copy: 91 of 91 match, exit 0;
- `bg.north_bench.01` moved +0.01 ft in X (532.615 -> 532.625): layout 0 of 10, floorRefl 5 of 6 (its layout input),
  every other kind unchanged; 80 of 91, exit 1 ("STALE layout bakedWith floor (mismatch; layout now ce01d1e7b530)").
- `world/test/layoutDigest.test.ts` does the same in vitest (and `checkBake` refuses the bake for a moved placement).

## 3. The John R room's floor mask as a bake input

- The room bake (`light_johnr.py`) computes `floor_mask(SCENE)` in every part's process; its mean oil sets the floor's
  albedo in the bounce (FLOOR_FACTOR), so the mask is an input of floor, shell, inst and probes.
- **Bake side**: each part's fragment records `floorMaskInput` (SHA-256 of the mask pixels as the file holds them,
  `mask_pixels`); `--finalize` writes `floorMask.sha256`, `pixelSha256` and `bakedWith[part]`.
- **Rule**: `bakeCheck.ts checkMaskRecord` (the shop's rule, now shared) over `roomMaskReadingParts`. Runtime:
  `Lighting.addRoom` fetches and hashes the mask when the room is added (before, `loadRoomLightmaps` fetched it only
  after the check), `chassisArea.ts` passes the hash to `checkRoomBake`. Offline: 5 lines (`johnrMask`).
  Side effect: the 80 kB mask is now fetched even when the room bake is refused (it is grime, drawn either way).
- **Recorded without a re-bake**: the shipped webp is byte-identical since the first room bake 6cc7857f through the
  full re-bakes 4d5472bc and 4e2d0cd9 (git log: one commit only), and `johnr_mask_check.py` regenerates the mask from
  the current inputs (`prep_johnr_bake.ts`, light_johnr.py's own `floor_mask`): identical pixels, 0 texels differ,
  pixel digest c748935c.... `record_johnr_mask.py` wrote the hashes and `bakedWithRecorded`.

## 4. The six skipped vitest tests (proposal, not built)

`world/test/lightmapEncoding.test.ts` "shipped file against the bake's png (recomputed)" runs per atlas only when
`build/light/shop_se.<atlas>.lm.png` with the recorded `pngSha256` is on disk: floor, shell, inst, bg, floorLine_A,
floorLine_B. The recorded-error test beside it always runs.

Proposal, two cases:
1. **Lossless atlases (shell, inst, bg; recorded error 0)**: `light_finalize.py` records `encodingError.pngPixelSha256`
   (SHA-256 of the PNG's decoded RGBA). The test decodes the shipped webp (sharp) and requires the same digest. That is
   exactly "the shipped file equals the bake", runs in CI, and needs 64 hex characters per atlas.
2. **Lossy atlases (floor, floorLine_A/B)**: a hash cannot stand in for the recompute. `light_finalize.py` writes a
   block reference: the PNG's mean luminance per fully covered 4 x 4 block (the test's own block rule; NaN where not
   covered), float16, under a test-fixture path that is not served (for example
   `world/test/fixtures/lightmap_blocks/<atlas>.bin.gz`), and records its SHA-256 in `encodingError.blockRefSha256`.
   The test recomputes `block4P99` from the shipped webp against it. Raw sizes: floor 332k blocks (0.66 MB),
   floorLine_A and _B 25k blocks each (0.05 MB): about 0.76 MB before compression, committed once per bake.
- Neither touches `scorer/`. Not built: there are no bake PNGs on this machine to make the fixtures from (they need a
  bake or a finalize run with the PNGs present), and committing per-bake binary fixtures is the lead's call.

## 5. Checks (branch head)

- typecheck: 0 errors.
- vitest: 104 files, 1127 passed, 6 skipped (the six bake-PNG tests of section 4), 0 failed.
- check:ui: 13/13 capabilities, console errors 0, page errors 0.
- tour hash: 5e1760b2...7e04 (unchanged).
- `npm run score -- --skip-ui`: check 1 82.4 PASS, check 3 99.7 PASS, check 7 100.0 PASS; leakage 0 hits, 2
  allowlisted; overall 47.0 (checks 4-6 not run by design of the scratch run).
- check:photo: curve 20/20 PASS; fixed points (baked) R001 0.971-1.079, R003 0.993-1.056, R004 0.978-1.077, all
  pass, the same values as light pass 45; FAIL only on R108's stale reference (known, Dennis's to re-pick).
- check_bake_inputs: 91 of 91.
- `expand_instances.ts` rerun: env and dressing instance files byte-identical to before the refactor.

## 6. Open

- The background part of the runtime digest is computed at build time over the whole `background_se.json`
  (the late placements are not in memory before the first view). If a later change places background props from
  another source, the runtime digest would not see it; the offline check reads the same file, so both would agree.
- The John R room mask is now fetched even when the room bake is refused (80 kB; it is drawn either way).
- About 10-30 ms of main-thread work at load for the runtime digest (measured in node, not in the browser).
- The six skipped tests stay skipped until the lead chooses the proposal of section 4 and a finalize run makes the
  fixtures.
- The floorRefl table must now be regenerated after every probe re-bake (62 min of one Cycles process); a
  full bake script does not do it yet: it is a manual step (`frefl_run.sh`, `frefl46.py`, `frefl_hybrid46.py`).
