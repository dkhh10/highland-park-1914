# Environment pass sawtooth-lod: lod1/lod2 of `env.shop.sawtooth_tile`

Branch `env-sawtooth-lod` from main 946707c4. Defect from light pass 37 §1: at R004 the runtime drew glazing where
the path trace shows roof, in 332 PT-resolution pixels, 13 px with diag `envLod 0`.

## Cause

None of the four suspects. Glass, deck and roofing faces were identical in all three LODs (2 / 10 / 8 triangles,
same bounds; checked by decoding the shipped glb). What differed were the members in front of the glazing.

Seen along the ridge, the glazing is a strip at a grazing angle. In lod0 it is hidden behind:
- the 12 sash bars per tile, fins 0.15 ft deep every 20 in. A comb of fins hides min(1, d/s · cot ε) + w/s of the
  glass, where ε is the grazing angle. Below about 16° it hides all of it.
- the two transoms;
- the post, bottom chord and Warren web of the two roof frames per tile.

Main's lod1 kept every 4th bar, 1 transom and one frame without its web. Main's lod2 kept no member at all. A CPU ray
cast of the tile instances alone at R004 (320 px wide) put the extra glass where lod0 has its members. Where lod2 drew
glazing and lod0 did not, lod0 showed bars and transoms (`steel_dark`, 103 px) and frame posts, chords and webs
(`steel_roof_light`, 271 px).

## Fix (generator, `world/blender/build_env.py`)

- `MB.beam(..., caps=True)` (l. 359): `caps=False` leaves out the two end faces. The default is unchanged.
- `sawtooth_tile` (l. 1962-1965): lod0 keeps its own code path. Its face order and values are unchanged. lod1 and
  lod2 go to `sawtooth_tile_far`.
- `sawtooth_tile_far` (l. 2007-2068, `FAR_THIN` l. 2020):
  - **lod1** has lod0's members at lod0's positions and sections: 12 bars and 2 transoms (no end faces), and both
    frames' rafter, post, chord and web, as plain boxes. The purlins are left out because they hide only deck.
  - **lod2** thins every member by 2 and doubles its section in both directions: 6 bars, 1 transom (on a lod0 transom
    line), and one frame with post, chord and web. The glass-side faces stay where lod0 has them. Hidden fraction
    depends only on d/s and w/s, so the open fraction at every view angle stays lod0's. lod2 has no rafter.
- `world/tools/pack_env.ts`: the manifest notes and a per-asset `lodNote` (lod2 is 32 % of lod0) give the reason.

lod0 is identical to main: `compare_glb_geometry`, same position / UV0 / normal / UV2 hashes (`2b7167c6…`). The
materials JSON is identical. A full `build:env` changed only the tile, the assembled preview `env.bldg.shop_se.glb`
and the manifest. Blender: 318 s, max RSS 0.40 GB, one process.

## Bake record (separate commit)

`bakeCheck.ts` compares the sha256 of every loaded env glb with `assets/light/shop_se.lightmap.json`. With only
lod1/lod2 changed, it rejected the whole shop_se bake, and the first view went to the probes (`fv_bytes`: bgBake
"rejected"). The bake reads lod0 only (`light_pass.py` `lod0()`; it never references lod1 or lod2), and lod0 is
unchanged. So I replaced that one hash (`bdff9491…` → `23dc7284…`) and changed no atlas. No re-bake. The lead
decides whether this is acceptable. If the lighting agent's next finalize merges first, the hash has to be put on
top of it again: the file is a single line.

## Before → after

**Runtime, R004** (1280 px, high tier, crowd off, `lod_shots.ts`). A glazing pixel is one that changes by more than
6/255 between glassScale 1 and 1/32.

| | main | branch |
|---|---|---|
| tier LOD bands | 1952 | 372 |
| diag envLod 0 | 345 | 345 |

At envLod 0, main and branch are identical to the pixel (max difference 0). At PT resolution (640 px) the excess over
lod0 goes from about 400 px to about 7 px. Light pass 37 measured 332 against the path trace, so the two counts are
not the same metric.

**Ray cast** (tiles only, 320 px, glass px; `glazing_rays.ts` / `views.sh`). Columns: lod0 everywhere / branch at
the tier bands / main at the tier bands.

| view | lod0 | branch | main |
|---|---|---|---|
| R004 | 148 | 171 | 522 |
| R111 | 190 | 190 | 236 |
| R001 | 612 | 612 | 755 |
| R108 | 10127 | 10127 | 10256 |
| W02 | 1125 | 1125 | 1534 |
| across ridges (looking N) | 2409 | 2420 | 3745 |
| along ridges (looking W) | 97 | 104 | 287 |
| fly-over | 68 | 70 | 85 |

The branch rows above were cast before the lod2 transom was moved onto a lod0 transom line. After the move, R004 with
every tile at one LOD gives lod0 148, lod1 148 and lod2 172; main gave 148 / 392 / 522.

**Triangles per LOD:** 542 / 146 / 62 → 542 / 342 / 174 (lod1 63 %, lod2 32 % of lod0). The glb grows from 41,084 to
53,536 B.

**R004 camera pass, default bands:**
- draws 361 → 362: lod2 now has the `steel_dark` primitive.
- triangles 501,545 → 518,205 (+16,660):
  - tile lod1 3,066 → 7,182;
  - tile lod2 6,944 → 19,488;
  - lod0 unchanged at 6,504.

With every instance at one level (envLod 1 / 2): 21,170 → 49,590 and 8,990 → 25,230. If all 783 instances drew lod2,
the tile would cost 136k triangles instead of 49k.

## Checks (branch)

- **Code:** typecheck 0. vitest 98 files, 1063 passed, 6 skipped, the same before and after the hash commit.
  Tour hash 5e1760b2…7e04.
- **Scorer** `--skip-ui`: check 1 82.4, check 3 99.7, check 7 100. Leakage 0 hits, 2 allowlisted, the same
  before and after the hash commit.
- **Asset checks:**
  - `check_lod_uv2`: lod1 and lod2 ok. lod2 has 1 mismatch triangle (0.10 m², not gated).
  - A first lod2 placed the transom between two lod0 transoms. Its inner face got a line in UV, and the gate failed
    (100 % of the `steel_dark` z- group). Fixed by putting it on a lod0 transom line.
  - `check_uv2_facing --all --lods`: 0 shared across facings at any LOD.
  - UV2 build check: 31 of 31 pass. lod0 packing is untouched, so the D179 facing rule, `LM_MIN_THICK_PX` and the
    2-texel same-facing gap hold as on main.
- **First view, 50 Mbit** (`fv_bytes.ts`):
  - main 4,507,599 B, 91 requests (equal to the reference);
  - branch 4,520,307 B, 91 requests, +12,708 B (the tile glb);
  - bake "verified" on both.
- **Plates** in `renders/dev/env/sawtooth_lod/shots/`: `pair_tier_main_left.png`, `pair_envlod0_main_left.png`,
  `crop_tier_main_left_x3.png`, `crop_mainlod0_left_branchtier_right_x3.png`.
  - At the default bands, main shows a solid white glazing band at the far end of the hall, above the centre aisle
    and between the crate stacks. The branch shows only scattered small glints there, as main does at envLod 0.
  - The envLod 0 pair is identical.

## Not done / uncertain

- **Opaque surfaces:** the deck / roof-steel split of the opaque area is not matched (lod1/lod2 have no purlins). At
  R004 the deck shows 7,690 px at lod1 against 6,800 at lod0. It is opaque either way, but the two have different
  albedo.
- **Distance bands:** the ray cast uses the tile centre for the LOD distance. The runtime's exact rule may differ at
  the band edges.
- **Performance:** no D171 frame-time run.
- **Path trace:** I did not re-measure against the path trace: no Cycles run (the lighting agent's bakes were
  running).
