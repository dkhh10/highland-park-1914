# Historian r10: MakeHuman licences, iron reflectance, materials library audit (2026-12-12)

Branch `hist-r10`. Sources added: S312-S319 in `docs/sources.md`. Scripts:
`build/hist_r10/provenance.py` (hashes and licence lines), `build/hist_r10/audit_library.py`
(task 3). Nothing was downloaded; the packs under `build/vendor/mh_packs/` were read as text only.

## 1. MakeHuman licence of exports and of the community packs: verified, with one caveat

**(a) Exported characters.** MakeHuman's own `LICENSE.md` (S312): bundled assets (base mesh,
targets, skins, proxies; "any data contributing to the graphical output") are CC0 1.0 (sec. C);
output is the user's data and carries no program logic (sec. D). The 2020 FAQ (S313) says targets,
proxies and the base mesh became CC0 graphical assets in September 2020. The community licence page
(S314): core assets CC0, no attribution needed. This settles D055 item 4: an exported or
re-fitted MakeHuman body built from bundled assets is CC0.

**(b) Community packs and the per-file lines.** S312 sec. C does not cover packs: the user follows
each third-party asset's own licence. The official listing (S315) shows all five packs under
"Mesh assets shared under CC0", and the shoes01 page marks every item CC0, also items whose files
say AGPL3. The AGPL3 line is the header MakeClothes writes when the author sets nothing
(`# author Unknown`, `# license AGPL3 (see also ...external_tools_license.html)`; old documentation,
S316). The AGPL3 files in these packs carry exactly that header. A developer note in the official
organisation calls it tool boilerplate (S317, secondary). S313 asks users to report assets still
listed as AGPL. Reading: the AGPL3 lines are most likely leftovers of the pre-2020 default, and the
pack page means CC0. But no MakeHuman page says so for these files. **For items with an AGPL3 line
the licence is unclear**, because the official sources contradict each other and nobody resolves
the contradiction. D055's rule (use an item only if every licence line says CC0) is the safe
reading. I recommend keeping it.

**The four MRT items: may ship in a public website** (medium-high confidence). For each one, every
text file with a licence line says `# license CC0` with `# author MRT`. That is a named author,
not the tool default. The pack metadata says CC0, author MargaretToigo, and so does the official
pack page. The body they are fitted to is CC0. CC0 needs no attribution. The provenance table
(25 files, SHA-256, licence and author lines) is in S318. Caveats:
- PNG textures and `.thumb` files have no licence line of their own. Their CC0 rests on the pack
  metadata and the pack page only. The `.mhmat` files have no licence line either.
- CC0 is the uploader's declaration. The original upload pages (`node/1194`, `1203`, `1733`,
  `1743`) could not be checked: `node/1743` gave HTTP 404, and the others were not tried.
- "MRT" = MargaretToigo is my inference from the metadata and the `toigo_` prefix.
- This is a historian's reading, not legal advice.

**Count conflict with D055.** D055 item 1 reports "41 say CC0 and 7 files say AGPL3". I counted
the `.mhclo`, `.obj` and `.mhmat` files of all five packs. 99 files have a `# license` line:
- 71 CC0 (58 `CC0`, 10 `CC-0`, 3 `license: CC0`) and 28 `AGPL3 (see also ...)`.
- By item: 30 items are all CC0, 10 are mixed and 11 are all AGPL3.

The rule is the same, but the numbers in D055 do not match these files. The pilot (`pilot_lib.py`)
checks each item folder on its own, so its refusals are unaffected.

## 2. Iron reflectance: citation verified, value differs from the library

The citation exists: Johnson and Christy, Phys. Rev. B 9, 5056 (15 June 1974). I checked it on the
APS abstract page. I did not read the paper. I took the Fe n, k values from the refractiveindex.info
record that cites it. Normal-incidence reflectance computed from those values is 0.496 at 451 nm,
0.512 at 549 nm and 0.532 at 659 nm, so **linear F0 is about 0.50 / 0.51 / 0.53 (B / G / R)**.
Entry S319.

**Conflict:** `library.json` `mat.mach.cast_iron_machined` (light pass 11) uses about 0.56 / 0.57 /
0.58 and attributes it to a Real-Time Rendering table. I could not verify that table. One web
lesson quotes it as 0.562 / 0.565 / 0.578 and is not a reliable source. So the J&C data give about
0.05 less than the library. The two readings for the chief architect:
- (i) cite S319 and use about 0.51;
- (ii) keep 0.56 and have someone check RTR (4th ed.) in a library copy.

Both values are for clean metal. The slot's oxide and graphite terms bring the texture mean below
either one, so the visual effect is small.

## 3. `world/materials/library.json`: values without a source id or `estimate` mark

Method: every number in the file counts as covered if its own object, or a parent object, has a
`src` whose source is an S-id or `estimate`. Free-text `_why` notes do not count as a mark. All
slots and detail textures are covered. Not covered (22 values):

| path | value | note |
|---|---|---|
| `grimeModel.aoGrime.darken / roughnessAdd / power` | 0.45 / 0.1 / 1.5 | no src, no reasoning |
| `grimeModel.heightGrime.floorSplash_m / floorSplashDarken / splashJitter_m / splashJitterScale_m` | 0.9 / 0.4 / 0.25 / 0.8 | reasoning in `splash_why` ("Estimate by reasoning"), but no `src` mark |
| `grimeModel.heightGrime.sootFrom_m / sootTo_m / sootDarken` | 3.0 / 6.0 / 0.3 | no src, no reasoning |
| `grimeModel.floorMask.oilDarken` | 0.5 | reasoning in `oilDarken_why`, no mark |
| `grimeModel.floorMask.oilRoughness` | -0.3 | no src |
| `grimeModel.floorMask.wearLighten` | 0.08 | reasoning in `wearLighten_why`, no mark |
| `grimeModel.floorMask.wearRoughness` | -0.2 | no src |
| `aliases.mat.copper.tint` | [1.0, 0.72, 0.6] | no src |
| `aliases.mat.wood_raw.tint / roughnessAdd` | [1.45, 1.4, 1.35] / 0.15 | no src |
| `aliases.mat.env.steel_rail.tint` | [0.6, 0.58, 0.55] | no src |
| `aliases.mat.magnet_steel_bright.tint / roughnessAdd` | [1.55, 1.55, 1.5] / -0.08 | no src |
| `macroTextures[tex.macro.noise].px / shipPx` | 512 / 512 | texture resolution, not a physical value |

Also: `macroTextures[tex.macro.noise].bQuantileFit` has the source `derived`. That is not in the
S-id / `estimate` vocabulary, although the fit is explained. The file's top-level `notes` says
"Every colour below is therefore an estimate unless it cites a text". That blanket sentence covers
the alias tints only loosely and covers none of the grime numbers. I did not edit the file.

One more finding beyond the brief: the `pass11` note on `mat.mach.cast_iron_machined` says the iron
value is "not yet in docs/sources.md". S319 now is, with a different value (section 2).

## Not done / not reached

- I did not open the pack pages for pants01, shirts01, suits01 and hats01. Only the index and
  shoes01 were read.
- I did not reach the original per-item upload pages (404).
- I did not see the MakeClothes source code. Its default header is inferred from the
  documentation example.
- I did not read the Johnson and Christy paper itself. I did not check the Real-Time Rendering
  table.
- No permission refusals. No Firecrawl calls.
