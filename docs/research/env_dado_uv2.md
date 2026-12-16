# Environment pass dado-uv2: lightmap borrowers may not share texels across facings (D169 fault 1)

Branch `env-pass-dado-uv2`. Environment builder, 2026-12-16. Everything below is measured on
the files of this branch and on the files of `main` at c1bc4ca8 (extracted with `git archive`
into `build/dado/before/`). Nothing was re-baked; no Cycles, no browser run.

## 1. The borrowing rule on `main`, and who uses it

`world/blender/build_env.py` `lightmap_pack(ob, px)` lays out TEXCOORD_1 ("Lightmap") of one
mesh at `px x px` texels:

1. each welded part is cut into one disc (minimum spanning tree over dihedral angles, folds over
   91 deg cut) and unfolded angle-based; a part whose unfolding overlaps itself on more than 1 % of
   its 160 x 160 samples falls back to smart projection (66 deg);
2. islands are scaled to one density, rotated into their minimum box and shelf-packed with 8
   texels between islands (LM_GAP_PX) and 4 to the border;
3. the number of islands that get texels of their own is the one that maximises
   density x (share of the area on own texels), after adding every island that lies farther than
   LM_BORROW_M = 0.25 m from the kept surface. Every other island **borrows**: on `main`,

   > each of their corners takes the lightmap UV of the nearest point on a packed island
   > (they share its texels)

   implemented as: for every corner of every borrowing face, `BVHTree.find_nearest` over ALL
   packed faces, then the barycentric UV of that point. There is no test of facing, of side, or
   of whether the corners of one face land on the same island. One borrowing triangle can
   therefore have its three corners on three different islands and cover, in UV, everything that
   lies between them in the atlas.

The build's own check `lightmap_check(ob, px, skip=minor)` leaves the borrowing faces out, and
`world/tools/check_lod_uv2.ts` / `lod_uv2.ts` judge lower LODs only against lod0 faces "with texels
of their own" (density at least 10 % of the packing density), so neither could see the fault.

**Callers.** The same function lays out UV2 for every builder: `build_env.py` (31 assets with a
TEXCOORD_1), `build_johnr.py` (9), `build_background.py` (41), `build_chassis.py` (20) and
`build_magneto.py` (15): all 116 manifest entries with `lightmapUV2`.

**Measured on `main`** with the new check (section 3): lod0 rasterised at the manifest
`atlasPx`, texels claimed by two triangles whose normals differ by more than 30 deg.

| builder | assets | assets with shared texels at lod0 | borrowing faces (manifest `sharedTexelFaces`) | lod0 texels shared across facings |
|---|---|---|---|---|
| build_env.py | 31 | 25 | 2,201 | 29,330 |
| build_johnr.py | 9 | 6 | 362 | 82,233 |
| build_background.py | 41 | 30 | 10,974 | 40,858 |
| build_chassis.py | 20 | 17 | 6,673 | 43,818 |
| build_magneto.py | 15 | 15 | 6,521 | 24,533 |

The dado: `env.wall.bay_4storey` lod0 712 texels of 2,769 claimed at 128 px (light pass 33 step F
counted 681 of 2,549 at the 126-texel bake rect, with a slightly different raster). It is not the
largest case: `env.bldg.johnR_fa.shafts` 42,456 of 185,421, `env.johnR.bay.east` 18,060 of
30,658, `env.wall.sash.14x10` 1,904 of 1,904 (every texel of the sash), `env.craneway.bay`
5,615 of 6,247. Per asset (borrowing faces, lod0 shared texels), all 116 on `main`:

| asset | borrowing faces | lod0 texels shared across facings | (generator) |
|---|---|---|---|
| env.bldg.johnR.exterior | 0 | 0 | johnr |
| env.bldg.johnR_fa.shafts | 10 | 42456 | johnr |
| env.bldg.johnR_fa.shell | 0 | 11874 | johnr |
| env.bldg.shop_se.shell | 10 | 4230 | env |
| env.craneway.bay | 246 | 5615 | env |
| env.johnR.bay.east | 36 | 18060 | johnr |
| env.johnR.bay.east_closed | 96 | 6791 | johnr |
| env.johnR.bay.east_door | 0 | 0 | johnr |
| env.johnR.column | 3 | 1392 | johnr |
| env.johnR.platforms_B | 0 | 0 | johnr |
| env.johnR.sash.16x8_5_vent | 217 | 1683 | johnr |
| env.shop.column | 0 | 0 | env |
| env.shop.column_mark | 0 | 0 | env |
| env.shop.drop_cord | 0 | 0 | env |
| env.shop.girder.20ft | 18 | 726 | env |
| env.shop.hanging_dark | 24 | 45 | env |
| env.shop.lamp_pendant | 14 | 32 | env |
| env.shop.panel_pale.7ft | 24 | 945 | env |
| env.shop.pipe_hung.20ft | 78 | 18 | env |
| env.shop.pipe_run.20ft | 0 | 0 | env |
| env.shop.sawtooth_tile | 228 | 1528 | env |
| env.shop.screen_canvas.20ft | 24 | 367 | env |
| env.shop.tarpaulin | 24 | 79 | env |
| env.shop.tarpaulin_band | 0 | 2 | env |
| env.wall.bay_2storey | 23 | 477 | env |
| env.wall.bay_4storey | 71 | 700 | env |
| env.wall.sash.14x10 | 120 | 1904 | env |
| env.wall.sash.16x11_5 | 144 | 1848 | env |
| env.wall.sash.16x8_5 | 120 | 378 | env |
| mach.shafting.* (7 assets) | 0 to 280 | 0 to 2036 | env |
| prop.barrel.parts / crate.parts / line.pipe_bench_20ft / clothing.coats_on_hook | 224 / 36 / 227 / 0 | 251 / 1480 / 1520 / 0 | env |
| mach.bg.*, prop.bg.* (41) | 0 to 1,244 | 0 to 7,196 | background |
| mach.chassis.*, prop.chassis.*, prop.johnr.tank_stock (20) | 0 to 2,960 | 0 to 7,050 | chassis |
| mach.magneto.*, prop.bench/bin/board/box/rack/skid/truck (15) | 12 to 4,907 | 26 to 6,530 | magneto |

(The `env.wall.bay_4storey` figure in this table, 700, is the final checker version; an earlier
draft of the checker read 712 and 719. The full per-asset list of the other builders' assets
is in `build/dado/main_table.txt` of the branch's worktree and is reproduced by running the
check on `main`.)

## 2. The rule on this branch

A borrowing face shares texels with **one packed island**, and there only with the triangles
of that island that face the same way:

- facing: triangle normal within LM_BORROW_DEG = 15 deg of the face normal;
- reach: every corner of the face lies within LM_BORROW_M = 0.25 m (unchanged) of the point it
  reads (its nearest point on those triangles, after an optional common in-plane shift of
  0.05 to 0.2 m, LM_BORROW_SHIFT_M, tried when the spot right behind the face is hidden);
- same side of any wall: a ray from the face centre to the read point, both lifted 2 mm off
  their surfaces, hits no geometry of the asset;
- each read point is pulled up to one texel (LM_BORROW_INSET_PX) towards the UV centroid of its
  triangle, and then **every texel the face can read** (centres inside the hull of its corner UVs
  under any triangulation, the texel under each corner and under the centroid of each corner
  triple) must have its centre on a packed triangle facing within 15 deg. This is checked
  against a centre-sampled owner raster of the packed islands at `px`, the same sampling as the
  new check uses.

A face with no such island makes its whole island get texels of its own; the island choice
(step 3) is then re-run with those islands forced in, until it settles (at most 12 rounds).

Two further changes were needed for the check to pass on the environment assets:

- the unfold overlap tolerance (1 % of a part's samples) still applies, but not to overlaps
  between faces more than 30 deg apart (the canvas folds of `env.shop.tarpaulin`,
  `screen_canvas`, `hanging_dark` and `tarpaulin_band` shared 1 or 2 texels between faces 37 deg
  apart through that tolerance). If re-projecting such parts leaves more islands than `px` can
  hold, the old unfolding is kept (`env.shop.column_mark`, a 12-segment ring at 12 texels: with
  the strict test its layout collapsed to density 0, so it keeps its `main` layout unchanged);
- an asset that no bake uses (not in `world/lighting/shop_se.json` `texelsPerInstance`) and whose
  islands do not fit the nominal 64 texels is laid out at the next power of two:
  `mach.shafting.countershaft` 64 -> 128 (its 60 islands do not fit 64 at any density).

`lightmap_transfer` (lower LODs) maps a lower-LOD face whose lod0 counterpart is a borrower
onto that borrower's recorded island region with the same shift and inset (it used the old
nearest-on-any-packed-face rule).

### What it costs (per asset, `main` -> branch)

Lightmap resolution (`px`) is unchanged for every baked asset. Texels per metre fall where whole
parts that used to borrow now need islands of their own: on thin, many-part assets (sashes,
the sawtooth tile, pipe bench) almost no face has a same-facing surface of another island within
0.25 m that it can see, and every island is gated by its worst face. The 8-texel island gap then
dominates the atlas. "baked by": which committed bake gives the asset texels (`shop inst` / `shop
shell` / `shop bg` = `assets/light/shop_se.lightmap.json` instances / shell / background;
`John R` = `assets/light/johnr_fa.lightmap.json`; `none` = probe-lit, layout nominal).

| asset | baked by | borrowing faces | islands | texels/m | UV coverage | lod0 texels claimed | lod0 shared across facings | lower-LOD cross-facing texels (lod1/lod2) | glb bytes |
|---|---|---|---|---|---|---|---|---|---|
| env.bldg.johnR_fa.shafts (px 512) | John R | 10 -> 0 | 16 -> 22 | 25.45 -> 25.18 (-1 %) | 0.6639 -> 0.6548 | 185421 -> 171700 | 42456 -> 0 | - | 8956 -> 8900 (-56) |
| env.bldg.johnR_fa.shell (px 2048) | John R | 0 -> 0 | 14 -> 45 | 15.21 -> 15.21 (+0 %) | 0.4088 -> 0.4088 | 1699694 -> 1717266 | 11874 -> 0 | - | 22236 -> 21804 (-432) |
| env.bldg.shop_se.shell (px 2048) | shop shell | 10 -> 0 | 16 -> 18 | 28.86 -> 19.05 (-34 %) | 0.3408 -> 0.1544 | 1434596 -> 648144 | 4230 -> 0 | - | 36576 -> 36524 (-52) |
| env.craneway.bay (px 128) | shop inst | 246 -> 0 | 14 -> 55 | 2.4 -> 1.3 (-46 %) | 0.1421 -> 0.0467 | 6247 -> 1066 | 5615 -> 0 | 5556/5075 -> 0/0 | 46764 -> 46252 (-512) |
| env.johnR.bay.east (px 256) | John R | 36 -> 1 | 32 -> 45 | 4.37 -> 4.19 (-4 %) | 0.0976 -> 0.0963 | 30658 -> 6395 | 18056 -> 0 | 11639/11639 -> 0/0 | 41120 -> 41076 (-44) |
| env.johnR.bay.east_closed (px 128) | John R | 96 -> 0 | 18 -> 44 | 1.94 -> 1.25 (-36 %) | 0.0787 -> 0.0388 | 7955 -> 777 | 6788 -> 0 | 6778/6778 -> 0/0 | 34484 -> 35120 (+636) |
| env.johnR.column (px 128) | John R | 3 -> 0 | 3 -> 5 | 19.06 -> 17.52 (-8 %) | 0.268 -> 0.2303 | 7128 -> 3831 | 1392 -> 0 | 1255/1254 -> 0/0 | 13560 -> 13548 (-12) |
| env.johnR.sash.16x8_5_vent (px 64) | John R | 217 -> 0 | 4 -> 41 | 11.48 -> 0.66 (-94 %) | 0.3742 -> 0.0024 | 2431 -> 150 | 1667 -> 0 | 1667/1667 -> 0/0 | 25936 -> 26376 (+440) |
| env.shop.girder.20ft (px 40) | shop inst | 18 -> 0 | 6 -> 9 | 2.46 -> 1.75 (-29 %) | 0.0392 -> 0.0204 | 757 -> 62 | 726 -> 0 | 31/8 -> 0/0 | 11500 -> 11412 (-88) |
| env.shop.hanging_dark (px 64) | none | 24 -> 0 | 4 -> 8 | 12.1 -> 6.12 (-49 %) | 0.2278 -> 0.0642 | 978 -> 303 | 45 -> 0 | 43/23 -> 0/0 | 18304 -> 18228 (-76) |
| env.shop.lamp_pendant (px 64) | shop bg | 14 -> 0 | 3 -> 5 | 33.25 -> 25.56 (-23 %) | 0.1379 -> 0.0949 | 581 -> 418 | 32 -> 0 | 38/31 -> 1/5 | 28952 -> 28872 (-80) |
| env.shop.panel_pale.7ft (px 64) | none | 24 -> 0 | 4 -> 8 | 11.79 -> 7.94 (-33 %) | 0.0734 -> 0.0369 | 1350 -> 170 | 945 -> 0 | 941/2 -> 0/0 | 15584 -> 15556 (-28) |
| env.shop.pipe_hung.20ft (px 64) | none | 78 -> 0 | 8 -> 17 | 9.05 -> 7.51 (-17 %) | 0.0425 -> 0.0316 | 248 -> 185 | 18 -> 0 | 70/59 -> 46/0 | 21024 -> 21048 (+24) |
| env.shop.sawtooth_tile (px 80) | shop inst | 228 -> 0 | 8 -> 46 | 3.05 -> 0.55 (-82 %) | 0.15 -> 0.0064 | 2154 -> 271 | 1528 -> 0 | 739/341 -> 0/0 | 41072 -> 40732 (-340) |
| env.shop.screen_canvas.20ft (px 64) | none | 24 -> 0 | 4 -> 8 | 9.61 -> 4.86 (-49 %) | 0.1339 -> 0.0379 | 903 -> 182 | 367 -> 0 | 367/2 -> 0/0 | 20000 -> 19708 (-292) |
| env.shop.tarpaulin (px 128) | shop inst | 24 -> 0 | 4 -> 8 | 19.97 -> 10.09 (-49 %) | 0.1228 -> 0.0363 | 2032 -> 610 | 79 -> 0 | 79/43 -> 0/0 | 19908 -> 19444 (-464) |
| env.shop.tarpaulin_band (px 160) | shop inst | 0 -> 0 | 28 -> 26 | 24.99 -> 24.99 (+0 %) | 0.052 -> 0.052 | 1385 -> 1408 | 2 -> 0 | 36/0 -> 38/1 | 28924 -> 29096 (+172) |
| env.wall.bay_2storey (px 96) | shop inst | 23 -> 0 | 6 -> 10 | 2.22 -> 1.96 (-12 %) | 0.1287 -> 0.1082 | 2767 -> 930 | 477 -> 0 | 180/180 -> 0/0 | 16072 -> 16100 (+28) |
| env.wall.bay_4storey (px 128) | shop inst | 71 -> 0 | 4 -> 16 | 2.35 -> 1.64 (-30 %) | 0.1116 -> 0.0715 | 2769 -> 1263 | 700 -> 0 | 582/582 -> 0/0 | 19496 -> 18844 (-652) |
| env.wall.sash.14x10 (px 64) | none | 120 -> 0 | 2 -> 22 | 7.87 -> 1.14 (-86 %) | 0.3938 -> 0.0115 | 1904 -> 189 | 1904 -> 0 | 1904/1904 -> 0/0 | 17000 -> 17472 (+472) |
| env.wall.sash.16x11_5 (px 64) | none | 144 -> 0 | 2 -> 26 | 6.85 -> 0.88 (-87 %) | 0.3913 -> 0.0088 | 1860 -> 214 | 1848 -> 0 | 1848/1848 -> 0/0 | 18664 -> 19212 (+548) |
| env.wall.sash.16x8_5 (px 64) | John R | 120 -> 0 | 3 -> 23 | 11.2 -> 1.19 (-89 %) | 0.4531 -> 0.0077 | 2081 -> 196 | 378 -> 0 | 335/335 -> 0/0 | 18300 -> 18348 (+48) |
| mach.shafting.belt_drop (px 64) | none | 6 -> 0 | 8 -> 9 | 9.65 -> 8.94 (-7 %) | 0.0197 -> 0.0174 | 144 -> 97 | 37 -> 0 | 10/0 -> 7/0 | 17752 -> 17748 (-4) |
| mach.shafting.belt_drop.d14 (px 64) | none | 30 -> 0 | 3 -> 8 | 13.81 -> 10.76 (-22 %) | 0.0236 -> 0.0167 | 127 -> 100 | 23 -> 0 | 30/2 -> 4/0 | 17272 -> 17288 (+16) |
| mach.shafting.countershaft (px 64 -> 128) | none | 280 -> 0 | 13 -> 60 | 3.43 -> 7.94 (+131 %) | 0.011 -> 0.0188 | 1754 -> 521 | 1572 -> 0 | 1353/1389 -> 3/11 | 59100 -> 58444 (-656) |
| mach.shafting.pulley.d14 (px 64) | none | 63 -> 28 | 6 -> 15 | 87.57 -> 32.39 (-63 %) | 0.3065 -> 0.0739 | 2293 -> 313 | 1824 -> 0 | 1408/1473 -> 0/0 | 14300 -> 14876 (+576) |
| mach.shafting.pulley.d24 (px 64) | shop bg | 81 -> 0 | 8 -> 18 | 47.79 -> 15.85 (-67 %) | 0.2289 -> 0.0429 | 2280 -> 256 | 2036 -> 0 | 1961/1121 -> 8/0 | 19188 -> 18904 (-284) |
| mach.shafting.pulley.d36 (px 64) | shop bg | 86 -> 0 | 5 -> 16 | 36.76 -> 10.75 (-71 %) | 0.2136 -> 0.0343 | 1837 -> 201 | 1693 -> 0 | 1554/802 -> 3/0 | 19056 -> 18792 (-264) |
| prop.barrel.parts (px 64) | shop bg | 224 -> 0 | 2 -> 34 | 25.09 -> 1.98 (-92 %) | 0.3056 -> 0.016 | 1317 -> 219 | 251 -> 0 | 874/847 -> 7/7 | 32196 -> 31464 (-732) |
| prop.crate.parts (px 64) | shop bg | 36 -> 0 | 4 -> 10 | 14.46 -> 8.04 (-44 %) | 0.2679 -> 0.1081 | 1884 -> 473 | 1480 -> 0 | 1442/721 -> 0/2 | 13512 -> 13852 (+340) |
| prop.line.pipe_bench_20ft (px 64) | shop bg | 227 -> 0 | 10 -> 42 | 8.55 -> 1.14 (-87 %) | 0.1749 -> 0.0067 | 1897 -> 120 | 1520 -> 0 | 1270/1340 -> 0/1 | 46764 -> 46132 (-632) |

Unchanged files: `env.shop.column`, `env.shop.column_mark`, `env.shop.drop_cord`,
`env.shop.pipe_run.20ft`, `mach.shafting.line_shaft.20ft`, `prop.clothing.coats_on_hook`,
`env.johnR.bay.east_door`, `env.johnR.platforms_B`, `env.bldg.johnR.exterior` (no borrowers on
`main` and no fold overlap). The assembled preview `env.bldg.shop_se.glb` is rebuilt (it embeds
the components).

GLB bytes of the 32 changed files: 763,572 -> 760,500 (-3,072). Atlas file sizes cannot change
before a re-bake (atlas dimensions are fixed by the lighting definition); what the re-baked webp
files weigh is not known.

**The density loss is the open cost of this rule.** On the baked assets texels per metre fall
by 0 to 94 %: worst `env.johnR.sash.16x8_5_vent` -94 %, `prop.barrel.parts` -92 %,
`env.wall.sash.16x8_5` -89 %, `prop.line.pipe_bench_20ft` -87 %, `env.shop.sawtooth_tile` -82 %,
`mach.shafting.pulley.d36` -71 %, `.d24` -67 %, tarpaulin -49 %, craneway bay -46 %, shop shell
-34 %, east wall -30 %, girder -29 %. Of the faces of the sawtooth tile, 31 of 271 have no
triangle of another island facing within 15 deg in reach, 125 have none whose region covers all
their corners within 0.25 m, 199 have none they can see (build log `facesNo*`). Options I did not
take, for the lead and the lighting agent: raise `texelsPerInstance` for these assets (lighting's
file); a smaller island gap than 8 texels for small islands (affects bleeding; lighting's
judgement); or let the islands be cut per facing group rather than per welded part. I tried
in-plane shifts and multi-triangle regions to let more faces borrow; they gained little (pulley
d14 28 borrowers; everything else 0 or 1).

## 3. The check

`world/tools/uv2_facing.ts` (measurement) and `world/tools/check_uv2_facing.ts` (command):

    npx tsx world/tools/check_uv2_facing.ts [--all] [--strict] [--lods] [--json out.json] [assetId ...]

Per asset with a manifest `lightmapUV2`: lod0's TEXCOORD_1 rasterised at `atlasPx`; a triangle
claims the texels whose centres it covers (a centre exactly on a shared edge counts for neither),
or, if it covers none, the texel under its UV centroid. A texel fails when two claiming triangles
are more than 30 deg apart and both claims are "strong": covering the centre, or a degenerate UV
(density under 10 % of the packing density, the borrower class). **Borrowers are not skipped.**
Not gated, printed as `sliver-only`: full-density strips too thin to cover a texel centre whose
centroid texel belongs to the neighbour across a fold, including strips under half a texel
across that keep their length in UV but whose quantised UV area is 0 (`env.johnR.bay.east_closed`,
a 6.1 m x 3 cm strip); `--strict` gates them too. Triangles under 1 % of a texel are not strong
through a degenerate UV. Lower LODs are compared with the lod0 owners of the texels they read and
printed as `note`; `--lods` gates them. The shop shell's floor faces (planar floor atlas) are left
out.

- On `main`: exit 1, 93 asset LODs fail, all at lod0 (93 of 116 assets), including 25 of 31
  build_env.py assets and 6 of 9 build_johnr.py assets.
- On this branch: exit 1, 62 asset LODs fail, all lod0 of the other builders' assets
  (background 30, chassis 17, magneto 15, unchanged); 0 of the 40 environment builders' assets.
- Vitest `world/test/uv2Facing.test.ts`: two synthetic cases (a sill top squashed onto a wall
  fails, a same-facing one passes) and the gate over the 40 build_env/build_johnr assets; passes
  on the branch (43 tests).

Remaining lower-LOD cross-facing texels on the environment assets (not gated; older class, from
`lightmap_transfer`'s mapping of coarse LOD faces over several lod0 facets): `env.shop.column` 0/42
and `env.shop.pipe_run.20ft`, `mach.shafting.line_shaft.20ft` 0/108 (as on `main`),
`env.shop.pipe_hung.20ft` 46/0, `env.shop.tarpaulin_band` 38/1, `prop.barrel.parts` 7/7,
`mach.shafting.countershaft` 3/11, `.pulley.d24` 8/0, `.pulley.d36` 3/0, `.belt_drop` 7/0,
`.belt_drop.d14` 4/0, `env.shop.lamp_pendant` 1/5, `env.shop.drop_cord` 0/2, `prop.crate.parts`
0/2, `prop.line.pipe_bench_20ft` 0/1.

## 4. Geometry and UV0 unchanged

`world/tools/compare_glb_geometry.ts build/dado/before . <32 files>`: per mesh node, triangle
count, distinct positions, bounds, and order-free hashes of every triangle's corner positions
(with material and winding) and of every corner's (position, TEXCOORD_0). **All 32 changed files:
identical in all of these (exit 0).** glTF vertex counts change on 14 files (the exporter splits a
vertex wherever TEXCOORD_1 differs; borrowers now have UVs of their own region), e.g.
`env.wall.sash.14x10` 904 -> 952, `env.johnR.bay.east_closed` 1,809 -> 1,896,
`env.bldg.johnR_fa.shell` 955 -> 939. Per file (all LOD nodes summed; lod0 position hash before =
after):

| file | identical | tris | distinct positions | glTF vertices | lod0 position hash |
|---|---|---|---|---|---|
| env.bldg.johnR_fa.shafts | yes | 68 | 52 | 136 -> 136 | d8a6a10ce4e4b27a |
| env.bldg.johnR_fa.shell | yes | 1264 | 744 | 955 -> 939 | b274e45677b95ca2 |
| env.bldg.shop_se (preview) | yes | 15622 | 10095 | 26765 -> 27021 | 9add1764eafac0c3 |
| env.bldg.shop_se.shell | yes | 2012 | 1146 | 1362 -> 1362 | 524f2a7fbec6c023 |
| env.craneway.bay | yes | 1044 | 730 | 2088 -> 2088 | c5da21f4077ec017 |
| env.johnR.bay.east | yes | 954 | 462 | 1893 -> 1908 | d30710766189ec40 |
| env.johnR.bay.east_closed | yes | 948 | 444 | 1809 -> 1896 | 4b5e294b9536eeeb |
| env.johnR.column | yes | 130 | 76 | 256 -> 256 | a807166fca6ea4e9 |
| env.johnR.sash.16x8_5_vent | yes | 854 | 840 | 1660 -> 1708 | 37f77a5d0bcaac67 |
| env.shop.girder.20ft | yes | 156 | 104 | 312 -> 312 | 60b83893b2e6898e |
| env.shop.hanging_dark | yes | 344 | 221 | 676 -> 688 | 921271f6e2e372d6 |
| env.shop.lamp_pendant | yes | 468 | 252 | 900 -> 900 | 4bf8aef795927069 |
| env.shop.panel_pale.7ft | yes | 266 | 173 | 522 -> 532 | fa9e25e088bb087a |
| env.shop.pipe_hung.20ft | yes | 528 | 332 | 972 -> 972 | 51e6ba9dd8b898af |
| env.shop.sawtooth_tile | yes | 750 | 508 | 1500 -> 1500 | 2b7167c66e024ee3 |
| env.shop.screen_canvas.20ft | yes | 402 | 257 | 792 -> 804 | f817c45ab62c6d3d |
| env.shop.tarpaulin | yes | 402 | 257 | 792 -> 804 | 7e220a182c5dedfe |
| env.shop.tarpaulin_band | yes | 578 | 365 | 1148 -> 1150 | a86eb066ac04de8e |
| env.wall.bay_2storey | yes | 240 | 150 | 471 -> 480 | d48ac0cd9b97002a |
| env.wall.bay_4storey | yes | 360 | 230 | 720 -> 720 | 30fc79cd946d5714 |
| env.wall.sash.14x10 | yes | 476 | 480 | 904 -> 952 | 29100d6d235f1bcd |
| env.wall.sash.16x11_5 | yes | 556 | 576 | 1064 -> 1112 | 03e79601a8d0b237 |
| env.wall.sash.16x8_5 | yes | 510 | 516 | 996 -> 1020 | bced7c586e2d4220 |
| mach.shafting.belt_drop.d14 | yes | 224 | 144 | 432 -> 432 | f106acd972eecaeb |
| mach.shafting.belt_drop | yes | 236 | 152 | 456 -> 456 | 0e03603076ad90f3 |
| mach.shafting.countershaft | yes | 1404 | 848 | 2516 -> 2516 | 7d07334f227d9f73 |
| mach.shafting.pulley.d14 | yes | 284 | 156 | 468 -> 490 | 024f10cddf719d71 |
| mach.shafting.pulley.d24 | yes | 452 | 252 | 756 -> 756 | 4ce80554033f8e49 |
| mach.shafting.pulley.d36 | yes | 452 | 252 | 756 -> 756 | 22118c2aeede4d4a |
| prop.barrel.parts | yes | 696 | 354 | 1172 -> 1172 | 96f39b4fce86ab2a |
| prop.crate.parts | yes | 204 | 104 | 386 -> 408 | 031f6dfa3b8a6f88 |
| prop.line.pipe_bench_20ft | yes | 1140 | 676 | 2055 -> 2090 | 047b277d50484521 |

`assets/manifest.json`: `lightmapUV2` changed on 31 entries and `bytes` on 32; two other fields
changed, not from UV2 (see "Found on the way").

## 5. Stale lightmaps and what the runtime does until the re-bake

SHA-256 of the branch files against the hashes the committed bake records name:

- `assets/light/shop_se.lightmap.json`, bake `overcast_forenoon`, `assets` (instance + shell
  atlases): 8 of 10 stale: `env.shop.sawtooth_tile`, `env.shop.girder.20ft`,
  `env.shop.tarpaulin`, `env.shop.tarpaulin_band`, `env.craneway.bay`, `env.wall.bay_2storey`,
  `env.wall.bay_4storey`, `env.bldg.shop_se.shell` (`env.shop.column`, `column_mark` match).
- same file, `background.assets` (bg atlas): 6 of 34 stale: `env.shop.lamp_pendant`,
  `mach.shafting.pulley.d24`, `mach.shafting.pulley.d36`, `prop.barrel.parts`,
  `prop.crate.parts`, `prop.line.pipe_bench_20ft`.
- `assets/light/johnr_fa.lightmap.json`, bake `johnr_overcast_forenoon`: 7 of 10 stale:
  `env.johnR.column`, `env.johnR.bay.east_closed`, `env.johnR.sash.16x8_5_vent`,
  `env.wall.sash.16x8_5`, `env.johnR.bay.east`, `env.bldg.johnR_fa.shell`,
  `env.bldg.johnR_fa.shafts`.

What the runtime does (read from the code, not run in a browser):
`world/src/lit/lit.ts` `verifyBake` calls `checkBake` (`world/src/lit/bakeCheck.ts`), which is
all-or-nothing: any hash mismatch gives status `rejected`; then every shop atlas (instances,
shell, floor) is left off, everything is lit by the probes, and the console warns once
("lightmaps not used, probes only: ..."). `verifyBackground` requires the environment bake to be
usable and also rejects on its own 6 mismatches, so the background placements go to the probes
too. The John R room's `checkRoomBake` (`world/src/lit/roomLight.ts`) fails on "changed since the
bake" and its room bake is not used. So nothing draws with wrong texels: **the hash check rejects
the stale bakes and the whole plant draws probe-lit**. That is a large visible regression against
`main` (no baked light anywhere; check 4 renders and the photo-mode fixed points would move), so
I recommend holding the merge until the re-bake is ready. `world/test/johnRLight.test.ts`
("records the SHA-256 of every shipped fabric asset as it is now") fails on the branch for the
same reason and will pass after the John R re-bake.

The re-bake must re-run the shop instance + shell bake, the shop background bake, and the John R
room bake. The background bake's instance count for `mach.shafting.pulley.d24` should be
checked by the lighting agent (see below).

## Found on the way

- **Committed environment build was stale on `main`.** A fresh `npm run build:env` writes
  `mach.shafting.pulley.d24` instances 559 (committed 561) and the preview
  `env.bldg.shop_se` triangles [1776594, 851330, 250584] (committed [1777114, 851658, 250640]):
  `world/tools/expand_instances.ts` leaves out the runtime's draw exclusions since light pass 28a
  (37531995), and the environment was not rebuilt then. `world/test/envBuildDrift.test.ts` still
  counted without the exclusions (561) and so passed on the stale manifest; I changed it to apply
  the same exclusions as the build. Positions of the asset meshes are unaffected.
- Lower-LOD cross-facing texels (section 3) remain; they are `lightmap_transfer`'s older fault
  class and are not gated.

## Files

- `world/blender/build_env.py`: `lightmap_pack` (rule, owner raster, verification, fold-overlap
  test and fallback), `_region_uv`, `lightmap_transfer` (borrower branch), `build_assets`
  (nominal-size fallback), constants `LM_BORROW_DEG`, `LM_BORROW_EPS_M`, `LM_BORROW_INSET_PX`,
  `LM_BORROW_SHIFT_M`.
- `world/tools/uv2_facing.ts`, `world/tools/check_uv2_facing.ts`,
  `world/tools/compare_glb_geometry.ts`, `world/test/uv2Facing.test.ts`,
  `world/test/envBuildDrift.test.ts` (exclusions), `vitest.config.ts` (`build/**` excluded).
- Rebuilt: 23 files under `assets/env/`, 6 under `assets/mach/`, 3 under `assets/prop/`,
  `assets/manifest.json` (by `npm run build:env` and the John R chain, `expand_johnr.ts`,
  `build_johnr.py --no-render`, `pack_johnr.ts`).
