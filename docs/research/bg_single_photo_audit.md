# G/A audit of the background groups that cite one matched photo (D230 ruling 4)

Machinery builder, branch `mach-farfield`, 2026-12-21. CPU only; no render, no GPU. Matched photos were
not opened for this audit; the classification rests on the generator's own plate readings
(`world/tools/make_background.ts` sections 1, 3, 13, 16, 18), on `docs/research/far_hall_evidence.md`
and on audit B1-B4 of `docs/qa/audit_matched_photo_citations.md`. Unmatched evidence used: S001
p.420 (R040 upper, leaf 445), S001 p.276 (leaf 299 text) and S001 p.108 (leaf 131 text).

**Rules (D217 r2, D223, D230 r4).**
- **G:** the photo shows an identifiable object at that place. Kept.
- **A:** the placement fills a "dark mass" or sets an amount or a tone, with no identifiable object.
  Removed, unless the layout or an unmatched source supports it ("kept by source", re-cited).
- Lightmap rule (D232): a placement in `assets/light/shop_se.lightmap.json` `background.placements` is
  lightmapped. Also, **every** background placement is in the bake's layout digest
  (`world/src/lit/layoutDigest.ts`), so removing any placement stales every bake part. Placement removals
  are therefore all queued in `world/lighting/rebake_queue/mach-farfield_bg_audit.patch`. Men are not
  hashed, and neither are `photo`, `why` and `note`, so those changes are made now.

## Summary

| Group | Items | G | A | A kept by source | Done now | Queued for the re-bake |
|---|---|---|---|---|---|---|
| r003_bench | 16 (4 benches, 6 flywheels, 6 men) | 0 | 16 | 0 | 6 men removed | 4 benches (lightmapped) and 6 flywheels removed |
| r001_pulleys | 8 pulleys (all lightmapped) | 1 | 7 | 0 | text only | 7 × 24-in idlers removed |
| r004_stacks | 39 loose flywheels (not lightmapped) | 0 | 39 | 39 | re-cited to R040 upper and S001 p.276 | none |
| r004_pipes | 6 (3 lattice segments, 2 drop pipes, 1 column pipe; 3 lightmapped) | 6 | 0 | 0 | none | none (lattice run count flagged) |
| north_bench | 27 (3 benches, 12 men, 12 work pieces; 15 lightmapped) | 3 | 24 (count) | 24 | re-cited to S001 p.108 | none |
| line2_men | 3 men | 2 | 1 | 0 | 1 man removed | none |
| **Total** | **99** | **12** | **87** | **63** | **7 men out; 2 groups re-cited** | **17 placements** |

The patch was checked by regenerating with it applied: exactly 17 placements go, 0 are added, 0 move,
and the men are unchanged. On the branch without the patch, the bake inputs are 91 of 91 (`check_bake_inputs.ts`).

## Per placement

### r003_bench (State B), all class A
The group's own reading: "a dark mass of men and benches with no open floor". The bench type was chosen as
"the only one that fits the 4.5-ft strip"; the places are estimates; the pieces are "not identified
(illustrative)". The plate's identifiable men behind the line (x 0.47-0.68, at the fixtures) are the
simulated line's north side, not this group. No unmatched source puts benches in the strip between the
State B line and its hung sheets. R028 (S001 p.111) shows benches in the same department, but not at this
place.

| Id | Asset | Class | Action |
|---|---|---|---|
| bg.r003_bench.01, .03, .06, .09 | prop.bench.work | A | queued (lightmapped) |
| bg.r003_bench.02, .04, .05, .07, .08, .10 | part.flywheel.lockwired16 | A | queued (in the layout digest) |
| bg.man.r003_bench.02-.07 | men | A | removed now |

### r001_pulleys (AB)
| Id | Asset | Class | Reason | Action |
|---|---|---|---|---|
| bg.r001_pulleys.01 | 36-in pulley, X 555.3 | G | the plate's large spoked pulley at top centre, placed through the R001 camera | kept |
| bg.r001_pulleys.02-.08 | 24-in idlers, about 5-ft pitch, X 560-598.5 | A | "a row of smaller spoked pulleys": the identity is G, but the count and pitch are read off R001. Idlers with no belt have no unmatched support (R039 and R040 show pulleys with belts). plant.json `lineShafting` already places 1-3 pulleys per segment | queued |

### r004_stacks (State B), A kept by source
Bg.r004_stacks.01-.67 (39 ids; the gaps are empty slots). The place is the flywheel racks of section 4
(group flywheel_racks, G, not in this audit). The amounts (6-9 wheels per stack, irregular lean) were read
off R004 W3, so they are A. They are kept because the same kind and arrangement are shown by unmatched
**R040 upper** (S001 p.420, leaf 445: flywheel discs in tall stacks of uneven height beside the machines)
and by S001 p.276: "the piles of fly-wheels at each machine". Group `photo` is now [R004, R040], with the
`why` extended. Not lightmapped; the photo field is not hashed.

### r004_pipes (AB), all G
| Id | Asset | Class | Note |
|---|---|---|---|
| bg.r004_pipes.01-.03 | mach.bg.pipe_lattice | G (presence) | Horizontal members over this bay are identifiable in R004 (W2). **Flag:** the number of runs and levels inside the lattice asset is a plate count (A-like, audit B4). It is in the mesh, so a change needs an asset rebuild. Next environment touch: re-source it from unmatched R039/R040 lower (dense overhead) or cut it to the dressing's pipe runs. |
| bg.r004_pipes.04, .05 | mach.bg.pipe_drop (lightmapped) | G | verticals at plate x 0.36 and 0.85 |
| bg.r004_pipes.06 | mach.bg.pipe_column (lightmapped) | G | collar and pipe on the left column |

### north_bench (AB)
| Ids | Class | Reason |
|---|---|---|
| bg.north_bench.01, .07, .12 (benches) | G | R001: men at benches beyond the line facing the camera |
| bg.man.north_bench.01-.12 | count is A-like (audit B3), **kept by source** | S001 p.108: a 14 × 4 ft bench of this form is worked by "3 men on each side of bench", so at most 18 on three benches; 12 are placed. Group `why` is re-cited. |
| the 12 work pieces | kept with the men | the clip's work piece of each man (D021 item 3); one man "holding two rods" is G |

**Conflict flagged, not changed:** the work pieces are piston-and-rod parts. D199 says S001 names two
piston-and-rod benches only, and this row would be a third set of rod work. The critic asked the same
about R001's "rods in a can" (dev_mach_clutter fix 5). The pieces are lightmapped. Proposal for the
re-bake: change their kind to transmission-department work (S001 p.111: transmission casings in this
department, R028).

### line2_men (State A)
| Id | Class | Reason | Action |
|---|---|---|---|
| bg.man.line2_men.01, .02 | G | R001: "a man in a jacket ... back to the camera, another beyond him" | kept |
| bg.man.line2_men.03 | A | a third man that no photo or text supports | removed now (his work piece in dressing_se.json stays on the deck: "work heaped on its top") |

Under the current R001 pose (`world/cameras/R001.json`), none of the three men is inside any matched
frame (computed with `clutter_report.ts inView`). The second line stands outside R001's 40° field to
the left. That is a G location question for the historian: the plate reading and the registered pose
disagree.
