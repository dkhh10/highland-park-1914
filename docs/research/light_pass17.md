# Light pass 17: the 1914 mode's print stage and flash geometry, diagnosed by principle

Run date 2026-12-13, branch `light-pass17` from `main` dfa38a8. No bake, no Blender run, no web
request. Not read: `eval_private/`, the July 1914 magneto photos. Plates were used only after
the fact, for the comparison tables in section 6; no number below was chosen from a plate ratio
(D082). Scripts are in `build/pass17/` (git-ignored). Renders: `renders/dev/light/pass17/before/`
(main dfa38a8), `after/` (this branch), `sheet_<id>.jpg` (plate | before | after).

## 0. Method

- **Recovering each stage at the pixel.** For each of the eight matched cameras (1600 px, high
  tier, t 1800 s, seed 1, frozen render) `build/pass17/capture.ts` saves the live 1914 frame and
  the photo mode's state (`lighting().photo`: rule, exposure, print fit, frame percentiles,
  flash illuminance), then an exposure bracket (exposure x 10^-2 ... 10^+2) through the frozen
  chain with grain and print stage off (`photoTest`). Inverting the frozen curve on each pixel
  (`ymap.ts`, bracket nearest mid-scale) gives the exposed orthochromatic value at unit exposure:
  scene luminance on the plate's response, after GTAO, lens softness and vignette. A second
  bracket with the flash at zero (`World.diag flashScale 0`, `?diag=perf`) gives the flash share.
- **Check of the recovery.** The chain recomputed on the CPU from the recovered map with the
  render's own exposure and fit reproduces the live render to a mean absolute 0.007 to 0.014 in
  display value (grain is the difference); the 64 x 36 grid percentiles agree with the GPU's
  within the sampling offset (table headers in `build/pass17/stages_before*.txt`). The capture
  page and `npm run render` give the same image to 1 LSB on 9 to 17 values.
- **Regions.** Near faces and bodies were boxed by eye on the before renders
  (`build/pass17/regions.ts`). Medians over each box. Halation (backed plate, strength 0.025) is
  inside the recovered value and not split out.

## 1. Where the white comes from: stage table (before, main dfa38a8)

Columns: Y = exposed value at unit exposure (relative bake unit); flash = share of Y from the
flash; x = log10(exposure x Y / threshold) (straight line 0 to 2.0, the 1 : 100 plate); D =
negative density above fog (D at x = 2: 1.489; the model's maximum density 1.600); t = paper
exposure on the paper's scale (0 = threshold, paper white; 1 = maximum black); v = printed value
before the reproduction stage; p = after it (halftone page white 0.501, photographic print
0.918); last column the render's own median luma (check).

**R111** (flash; exposure 234.9; fit dHi 1.600, lp 1.580; halftone, page black 0.016)

| region | Y | flash | x | D | t | v | p | render |
|---|---|---|---|---|---|---|---|---|
| frame median | 1.09e-3 | 0.61 | 1.15 | 0.922 | 0.429 | 0.624 | 0.267 | 0.263 |
| frame 99th pct | 1.31e-1 | | 3.23 | 1.600 | 0.000 | 1.000 | 0.501 | |
| near face (1.65 m) | 5.61e-3 | 0.99 | 1.86 | 1.426 | 0.110 | 0.967 | 0.480 | 0.475 |
| near body (1.47 m) | 6.95e-2 | 0.99 | 2.96 | 1.599 | 0.001 | 1.000 | 0.501 | 0.491 |
| second man's face (3.3 m) | 1.55e-3 | 0.88 | 1.31 | 1.040 | 0.354 | 0.710 | 0.320 | 0.314 |

**R112** (flash; exposure 246.2; fit dHi 1.599, lp 1.582; halftone, black 0.016)

| region | Y | flash | x | D | t | v | p | render |
|---|---|---|---|---|---|---|---|---|
| frame median | 7.57e-4 | 0.48 | 1.02 | 0.812 | 0.498 | 0.555 | 0.224 | 0.220 |
| frame 99th pct | 9.85e-2 | | 3.13 | 1.599 | 0.000 | 1.000 | 0.501 | |
| near face (1.50 m) | 3.97e-3 | 0.98 | 1.74 | 1.350 | 0.157 | 0.933 | 0.460 | 0.455 |
| near body (1.31 m) | 5.66e-2 | 0.99 | 2.89 | 1.598 | 0.001 | 1.000 | 0.501 | 0.494 |
| far face (3.0 m) | 1.10e-3 | 0.90 | 1.18 | 0.941 | 0.416 | 0.638 | 0.276 | 0.275 |

**R110** (flash; exposure 220.6; fit dHi 1.505, lp 1.314; halftone, black 0.06)

| region | Y | flash | x | D | t | v | p | render |
|---|---|---|---|---|---|---|---|---|
| frame median | 9.45e-4 | 0.44 | 1.06 | 0.850 | 0.498 | 0.554 | 0.248 | 0.247 |
| frame 99th pct | 8.59e-3 | | 2.02 | 1.498 | 0.006 | 1.000 | 0.501 | |
| face A (3.9 m) | 1.22e-3 | 0.71 | 1.17 | 0.936 | 0.433 | 0.620 | 0.286 | 0.282 |
| face B (3.4 m) | 2.09e-3 | 0.85 | 1.41 | 1.118 | 0.295 | 0.785 | 0.379 | 0.376 |
| face C (2.1 m) | 1.83e-3 | 0.98 | 1.35 | 1.075 | 0.327 | 0.743 | 0.355 | 0.353 |
| near torso (2.5 m) | 1.96e-3 | 0.92 | 1.38 | 1.097 | 0.311 | 0.764 | 0.367 | 0.364 |

**R001** (daylight, shadow rule; exposure 416.5; fit dHi 1.449, lp 1.367; photographic print)

| region | Y | x | D | t | v | p | render |
|---|---|---|---|---|---|---|---|
| frame median | 3.40e-4 | 0.90 | 0.718 | 0.534 | 0.521 | 0.360 | 0.357 |
| frame 99th pct | 3.40e-3 | 1.90 | 1.442 | 0.005 | 1.000 | 0.918 | |
| face A | 1.51e-4 | 0.54 | 0.444 | 0.735 | 0.364 | 0.179 | 0.177 |
| face B | 1.35e-4 | 0.50 | 0.409 | 0.760 | 0.348 | 0.160 | 0.153 |
| white sleeve | 9.38e-4 | 1.34 | 1.064 | 0.281 | 0.802 | 0.688 | 0.678 |

(R108, R002, R003, R004: `build/pass17/stages_before.txt`, `stages_before_rest.txt`. R108 and
R002 behave like R111 and R112: frame 99th percentile at x 3.31 and 2.75, D 1.600 and 1.596.)

Distances in brackets are horizontal distances from the lens to the ray-picked point at the
region's centre (`build/pass17/flashgeo.txt`); the flash dose is computed for the camera file's
subject distance (R110 4.22 m, R111 5.88 m, R112 4.13 m).

### Diagnosis

1. **The near men in the flash plates are burnt on the negative, not on the paper.** At R111 and
   R112 the nearest man stands 1.3 to 1.65 m from the lens while the charge is dosed (Crabtree,
   charge = k d^2) for a subject at 5.88 and 4.13 m. Inverse square gives him (5.88 / 1.5)^2 =
   15 times (1.2 log) the subject's flash. The dose chain already places a white surface AT the
   subject 2.53 log above the threshold, 0.53 log past the end of the 1 : 100 straight line; the
   near man's clothing lands at x 2.9 to 3.0, a full log unit into the shoulder, where the model's
   density saturates at 1.600 (D max = gamma x L). Every tone on him collapses into 0.11 of
   density. No print exposure can give that back. The same holds for R108 (99th percentile x 3.31)
   and R002 (2.75). R110's near men are 2.1 to 3.9 m away and stay on the straight line (x 1.2 to
   1.4): R110 is not burnt, it is pale.
2. **The print fit then anchors on that blocked density.** The pass-15 fit puts the frame's
   99th-percentile density at the paper's threshold. In R108, R111, R112 and R002 that density is
   D max of the blocked clothing, so the faces just below it (D 1.35 to 1.43) land in the
   paper's toe (t 0.11 to 0.16) and print 0.93 to 0.97 of paper white. That is where the faces'
   white comes from: the print stage keys on a density that carries no detail, and the faces sit
   next to it.
3. **The frame as a whole is lifted by the print fit, not by any one stage clipping.** In every
   plate the frame median sits only 0.9 to 1.15 log above the shadow threshold, while the 99th
   percentile is 1.9 to 3.3 log above it. The fit spreads the 1st to 99th percentile over the
   whole paper with the top at paper white, so the median prints at t 0.43 to 0.53, a mid grey
   (0.36 of 0.918 at R001, 0.22 to 0.27 of 0.501 on the halftone pages). The plates' medians sit
   much nearer their blacks. The scene's own distribution (room light against the lit figures)
   is part of this: at R111 the flash is 61 % of the frame median's exposure, so the room is
   flash-lit, not dark.
4. **R001** (daylight) is different: its faces print dark (0.15 to 0.18) and the white sleeve
   0.68. Its brightness excess is in the bottom half (floor, 4.3x), the lighting conflict of D087,
   not the chain.

## 2. Print for the highlights: what the fit did, what the principle says, what changed

**What the pass-15 fit anchors on.** Highlights, already: the 99th-percentile density at the
paper's threshold (zero print density, paper white), and the 1st percentile at maximum black,
with the grade fitted between them (S333 V, S332 p.77). It is a both-ends fit with the top at the
paper's very first tint. Two faults against the period rule as the brief states it ("the densest
part of the negative that carries detail keeps tone in the print"):
- the key is not restricted to densities that carry detail (in four plates it is D max of a
  blocked shoulder);
- the key prints at zero density, i.e. paper white: an "empty highlight" (S332 p.77, S333 V:
  paper too hard gives "empty highlights", hist_r14 P8).

**Ledger search.** `docs/sources.md` and `docs/research/` contain no period statement of "print
for the highlights" or of how far into the paper the lightest important tone was printed.
Nearest statements: P5 (S332 pp.66-67: the paper lays the highlights on its toe), P7 (S333 V: the
paper's scale equals the negative's range), P8 (empty highlights are a fault), N8 (S337 pp.289-290:
Sheppard and Mees define the limit of detail at the over-exposure end where the slope falls to
1/2 the development factor), and S336 Watkins pp.98, 104 (an included window is greatly
over-exposed and ignored). **The historian should find a period source for the printing rule and
for the gradient of a gaslight paper's toe** (Mees, Fundamentals, Figs. 68-69, not yet read as
images).

**Change (light-pass17, `photo1914.params.json` paper.highlightKey):**
1. *Key = densest part that carries detail:* D_key = min(D at the 99th percentile, D(L)), D(L)
   the density at the end of the straight line, where the model's slope is exactly 1/2 gamma.
   Basis: S337 pp.289-290 (sourced criterion), S336 p.28 and pp.98, 104. `estimate: false` for the
   rule; it uses only chain parameters already in the file.
2. *The key prints with tone:* at t_k = 0.5 x toeFraction of the paper's scale, where the
   paper's gradient has risen to half its straight-line value (the same 1/2-slope criterion,
   applied to the paper's toe by me). `estimate`, range 0 (pass-15: paper white) to 1 (end of the
   toe); 0.5 is the middle. Written before any plate comparison.
3. *The grade still fits* (P7): lp = clamp((D_key - D_lo) / (1 - t_k), 0.7, 2.0), so the 1st
   percentile still reaches maximum black when the range fits; outside the bounds the print stays
   keyed on the highlight.

Implemented in `world/src/lighting/photo1914ref.ts printFit` (and `latitudeDensity`), the frozen
fit in `world/src/photo1914.constants.ts`, the numpy mirror in `world/blender/light_pass.py`. The
GPU pass is unchanged in its maths: it reads t_k only through `fitHi` (the density printed at the
paper threshold, dHi = D_key + t_k x lp).

**After (offline on the recovered maps, checked against the GPU after render within 0.01;
`build/pass17/stages_after.txt`):**

| plate / region | D | t before -> after | p before -> after (render) |
|---|---|---|---|
| R111 near face | 1.426 | 0.110 -> 0.187 | 0.475 -> 0.439 |
| R111 near body | 1.599 | 0.001 -> 0.087 | 0.491 -> 0.479 |
| R111 frame | 0.922 | 0.429 -> 0.479 | 0.263 -> 0.232 |
| R112 near face | 1.350 | 0.157 -> 0.230 | 0.455 -> 0.411 |
| R112 near body | 1.598 | 0.001 -> 0.087 | 0.494 -> 0.479 |
| R110 face B | 1.118 | 0.295 -> 0.401 | 0.376 -> 0.310 |
| R110 frame | 0.850 | 0.498 -> 0.582 | 0.247 -> 0.211 |
| R001 white sleeve | 1.064 | 0.281 -> 0.398 | 0.678 -> 0.526 |
| R001 frame | 0.718 | 0.534 -> 0.612 | 0.357 -> 0.287 |

Fit after: dKey 1.464 (R001), 1.489 elsewhere (the latitude cap is active at R108, R110, R111,
R112); lp 1.48 to 1.75.

## 3. Flash geometry

| Item | Model | Ledger | Status |
|---|---|---|---|
| Position | 0.5 m above the lens (`shop_se.json flash.pan.up_m`), 0.3 m to the camera's left (`side_m`, per-plate shadow readings) | S321 para. 482 (interiors): "one foot higher than the top of the camera", "only a trifle to the side"; S321 para. 523-524, 536-538 (groups and interiors): beside the camera, as high as possible, not closer than 2 ft to the ceiling, higher for larger interiors; S320 p.258: at least 1 ft above the sitter's head, the higher the better; portraits: to one side, slightly nearer the figure; groups: two or more lamps; S322 p.84: about 3 ft above the head at 6 ft | height and side `estimate` (bake 16, D067 / D073), side per plate from shadow readings (low to medium confidence) |
| Shape, spread | point source, inverse square, no lower cutoff; shadow spot on the lens axis, half-angle = half the view diagonal + 20 deg | S320 pp.256-257: long tray, powder in a thin line, muslin screen over it; S324: long narrow strip | `estimate`; no spread figure in the ledger |
| Source size | 0.3 m (shadow softness) | none | `estimate` (D073 item 7) |
| Dose | charge = k d^2, d = camera to the "main subject" = the man nearest the lens axis (build/pass14/subject.ts) | S320 p.257 Crabtree: "distance of main object" | form sourced; which man is the main object is a model choice |

**A better-founded height exists.** For a large interior with standing men, S320 p.258 and S321
para. 523-524, 536-538 ask for the lamp at least 1 ft above the heads and as high as the room
allows (2 ft under the ceiling). Under the 10 ft girders that is 2.06 to 2.44 m above the floor;
the lens-relative rule puts the lamp at 1.78 m (R002) and 1.81 m (R108), below the heads of
standing men, against S320 p.258.

**Not changed, and why.** I implemented it (lamp 2.44 m above the floor, commit 58d5546) and
withdrew it (d37dcea): the matched colour view carries the photograph's flash (`World.flashFor`
is set for matched renders in both modes), so the change altered the colour view at R110 (max 164
levels, mean 1.5), which the brief forbids. It stays a proposal for the chief architect: whether
the colour view of a flash plate should keep the flash, or the height change is accepted with its
colour-view change.

**What it would do** (analytic, inverse square x cosine on a vertical surface facing the camera,
ray-picked points; `build/pass17/flashgeo.txt`): near-man exposure relative to the subject
changes by -0.08 log (R108 near men), +0.01 to +0.04 (R110), -0.04 to -0.05 (R111), -0.10 to
-0.15 (R112). The near men at R111 and R112 are 1.2 log over the subject: height buys at most an
eighth of that. Its value is modelling (cap-brim and downward shadows), not exposure.

**The geometric cause** is distance: nearest men at 1.3 to 1.65 m against a dose computed for 4.1
to 5.9 m. Two readings, neither decided here: (a) the operator dosed for the bench row, and a man
passing 1.5 m from the lens burnt on the real plate too (the plates are compatible: R111's
near shirts are its brightest surfaces, though the faces are modelled); (b) the "main object" for
Crabtree's rule was the nearest figure, which would cut the charge by about 15x and leave the
room far darker. Choosing (b) because the plates are dark would be tuning; it needs a reading of
the plates' composition (who is the photograph's subject) by the historian. The frozen flash rule
(which plates have flash) is untouched.

## 4. The unsourced constants: how much they move the print

Offline on the recovered maps (grain off), the frozen render's exposure rule, each constant at
the ends of its stated range. Values: median printed value after the reproduction stage, and the
change against the set value. Full tables: `build/pass17/sens.txt`.

**Pass-15 rule (as built before this pass)**

| constant (range) | R001 frame | R001 face A | R001 sleeve | R111 frame | R111 near face | R111 clip |
|---|---|---|---|---|---|---|
| as set | 0.350 | 0.172 | 0.672 | 0.267 | 0.480 | 12.8 % |
| toe width 0.1 / 0.3 | +6 % / -4 % | +10 % / -5 % | +2 % / -2 % | +1 % / -2 % | 0 % / 0 % | 12.8 / 12.7 % |
| shoulder width 0.1 / 0.3 | -5 % / +5 % | -4 % / +4 % | -5 % / +3 % | 0 % / -1 % | +2 % / -3 % | 13.9 / 10.7 % |
| paper toe fraction 0.15 / 0.45 | **-11 % / +14 %** | -9 % / +11 % | -13 % / +9 % | **-11 % / +14 %** | -3 % / +1 % | 11.0 / 13.6 % |
| exposure dead band -/+0.03 log | -3 % / +3 % | -4 % / +4 % | -2 % / +2 % | -3 % / +4 % | -1 % / +1 % | 12.2 / 13.2 % |
| fit dead band dHi -/+0.03 D | +3 % / -3 % | +3 % / -2 % | +3 % / -3 % | +3 % / -3 % | +1 % / -1 % | 13.6 / 11.8 % |

**Pass-17 rule (after)**

| constant (range) | R001 frame | R001 face A | R001 sleeve | R111 frame | R111 near face | R111 clip |
|---|---|---|---|---|---|---|
| as set | 0.283 | 0.144 | 0.521 | 0.235 | 0.444 | 8.3 % |
| toe width 0.1 / 0.3 | +6 % / -4 % | +9 % / -5 % | +2 % / -2 % | +1 % / -2 % | 0 % / 0 % | 8.3 / 8.4 % |
| shoulder width 0.1 / 0.3 | -5 % / +4 % | -4 % / +4 % | -5 % / +3 % | -5 % / +4 % | 0 % / 0 % | 0.0 / 8.5 % |
| paper toe fraction 0.15 / 0.45 | 0 % / 0 % | 0 % / 0 % | 0 % / 0 % | 0 % / 0 % | +4 % / -5 % | 10.6 / 0.0 % |
| exposure dead band -/+0.03 log | -2 % / +2 % | -3 % / +3 % | -2 % / +2 % | -3 % / +3 % | -1 % / +1 % | 8.3 / 8.5 % |
| tKey (not unsourced-constant of pass 15; range 0 to 1 of the toe) | see section 2: 0 is the pass-15 print | | | | | |

Reading: under the pass-15 rule the paper toe fraction was the constant that mattered most
(about +-12 % on every tone). Under the pass-17 rule it moves only the tones above the key (the
near-white highlights and the clip share), because the key's place scales with it; the mid tones
no longer depend on it. Toe and shoulder widths move tones by 4 to 10 %. The adaptation
constants (time constant 1.5 s, dead bands) do not act on frozen QA renders at all (the render
sets exposure and fit directly from the readback); in the live view the dead bands bound the
error at about +-3 %. The clip share at R111 flips to 0 with a shoulder width of 0.1 because the
key then sits just above the near man's blocked clothing; it is a threshold effect, not a tone
change (near-body median 0.477 against 0.488).

## 5. Checks

- Colour view unchanged: `npm run render --mode colour` at R001 and R110, before (main) and
  after (branch head): R001 identical (0 of 5,539,200 values differ); R110 3 values differ by 1
  level. A repeat render of R110 on the same build differs from the first by 1 level on 4 values,
  so that is run-to-run noise. No file on the colour path differs from `main`.
- On the final code tree (d37dcea): `npm run typecheck` 0 errors; `npx vitest run` 690 passed,
  4 skipped (66 files); `npm run score -- --skip-ui --no-write` check 1 82.4, check 3 99.7, check
  7 100, leakage 0 hits (checks 4 to 6 not run in that mode); `npm run check:photo` curve PASS 20
  of 20 (webgpu), fixed points FAIL at R108 only (stale reference, as on `main` since D070/D089),
  R001, R003, R004 pass; `npm run check:ui` 13 of 13, 0 console errors, 9 of 3191 frames over
  100 ms including loads (4 excluding), max 183.3 ms (the machine was shared with other agents).
- Test expectations that moved with the chain (world/test and ui/test; nothing under `scorer/`):
  the frozen fit's straight-line end now prints at t_k, not paper white (`lighting.test.ts`,
  `photo1914.test.ts`); the print fit test now asks the key highlight to print at t_k and below
  paper white, adds the latitude cap, and tests the upper grade bound with the cap off
  (`exposurekey.test.ts`); 0.5 is added to the structural numbers of the "no literal params
  number in the GPU source" test (it is the screen centre there; the pass reads t_k only through
  `fitHi`). `check:photo`'s curve expectations are computed from `characteristicCurve`, so they
  move with the chain without an edit.

## 6. Plates afterwards (comparison only; nothing was set from these)

Median Rec. 709 luma, render / plate; clip = share of pixels within 0.02 of the image's white
(render: print stage paper white x tone; plate: its own 99.5th percentile).
`build/pass17/ratios_before.txt`, `ratios_after.txt`.

| plate | frame before | frame after | top before | top after | bottom before | bottom after | clip render before | after | clip plate |
|---|---|---|---|---|---|---|---|---|---|
| R001 | 1.78 | 1.43 | 0.85 | 0.69 | 4.29 | 3.42 | 2.1 % | 0.5 % | 1.3 % |
| R002 | 2.34 | 2.10 | 2.18 | 1.97 | 2.57 | 2.30 | 5.6 % | 2.5 % | 1.2 % |
| R003 | 2.40 | 2.06 | 2.14 | 1.82 | 2.44 | 2.09 | 4.0 % | 0.6 % | 0.9 % |
| R004 | 1.15 | 0.98 | 1.25 | 1.03 | 1.12 | 0.95 | 1.8 % | 0.9 % | 1.0 % |
| R108 | 1.50 | 1.35 | 1.35 | 1.24 | 1.57 | 1.42 | 14.5 % | 10.8 % | 1.2 % |
| R110 | 1.97 | 1.69 | 1.73 | 1.49 | 2.17 | 1.82 | 3.6 % | 0.6 % | 1.7 % |
| R111 | 5.83 | 5.14 | 4.76 | 4.18 | 7.18 | 6.30 | 12.8 % | 8.2 % | 1.3 % |
| R112 | 2.99 | 2.66 | 2.95 | 2.65 | 3.34 | 2.94 | 13.2 % | 10.4 % | 1.4 % |

Mean |log2(render / plate)| over the frame: 1.15 before, 0.95 after. R001's top half moved
further from its plate (0.85 to 0.69); every other figure moved toward it.

**What the after sheets show.** Every print is a little deeper and the white shirts and sleeves
now carry a light grey instead of paper white (R001 sleeve, R110 aprons, R003). What still reads
wrong:
- R111 and R112: the nearest man is still a flat light-grey mannequin (his clothing is blocked on
  the negative, section 1); the room around him is mid grey where the plates are near black with
  lit figures.
- R108: the near heap of men still prints white and flat; the roof band is pale.
- R110: closest in character of the flash plates; the room is still lighter and greyer than the
  plate's dark field.
- R001: faces dark against a light floor, the order of tones inverted as in D082; the print change
  cannot touch that.

## 7. Open items

1. Historian: a period source for "print for the highlights" (or how far into the paper the
   lightest important tone was printed), and the gradient of a gaslight paper's toe (Mees Figs.
   68-69). Until then t_k is `estimate`.
2. Chief architect: the flash height proposal (section 3) and its colour-view consequence; and
   which man is Crabtree's "main object" at R108, R111, R112 (section 3, readings a and b).
3. The negative's maximum density is gamma x L = 1.6 by the form of the curve, whatever the
   shoulder width; S332 p.43 gives "perhaps 2" for the densest part of a typical negative. The
   shoulder's form (not only its width) has no source; a long over-exposure period would keep
   some separation in the near men. Not changed (no source for a form).
