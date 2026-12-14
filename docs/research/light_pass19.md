# Light pass 19: the 1914 photo mode, same image, fewer passes

Run date 2026-12-14, branch `light-pass19` from `main` 1efe796. Ruling implemented: D093 item 3
(1914 mode's blur cheaper, pixel difference stated). No parameter, no value and no stage of the
optical model changed; this is an implementation change only. No bake, no Blender run, no
download. Not read: `eval_private/`, the July 1914 magneto photos. Cost is given as counts
(passes, pixels x taps), not timings: other agents ran Blender on this machine during the pass.
Scripts and raw captures: `build/pass19/` (git-ignored).

## 1. What changed

Up to pass 18 the 1914 chain used three of three.js's `GaussianBlurNode`s:

- the lens blur twice over the scene's RGB, once with the centre sigma and once with the edge
  sigma (each a horizontal and a vertical full-resolution pass, 17 fetches each);
- with GTAO on (high tier) each of those two blurs was fed by its own full-resolution copy of
  the AO-weighted scene (`convertToTexture` called twice on the same node gives two RTT passes,
  each evaluating the 9-fetch bilateral AO upsample);
- a full-resolution pass writing the halation source;
- the halation blur at half resolution (two passes, 29 fetches each);
- the final pass (3 fetches: two lens blurs and the halation).

Now (`world/src/photo1914Blur.ts`, `world/src/photo1914.kernels.ts`, `world/src/photo1914.ts`):

1. With GTAO, one full-resolution pass writes the orthochromatic luminance of the AO-weighted
   scene. The blur is linear, so blurring `dot(rgb, ortho)` equals the old `dot(blur(rgb), ortho)`.
   Without GTAO the lens pass reads the scene colour directly, as before.
2. Lens H (full resolution): both lens kernels in one pass, R = centre, G = edge.
3. Lens V (full resolution): both kernels on R and G; B = the halation source of the pixel,
   computed from the two blurred values with the same formula as the old source pass (this
   removes the separate source pass).
4. Halation H (half resolution): the old pass's own 29 fetches on B (the old pass read a
   full-resolution source at half-resolution pixel centres; the same reads are kept so the
   result is the same).
5. Halation V (half resolution).
6. Final pass: 2 fetches.

The kernels are the old ones exactly. With a fractional step every old bilinear fetch split its
weight between two texels; `texelWeights` computes the weight per whole texel that the old fetch
pattern applied, and `pairFetches` draws it with one bilinear fetch per pair of adjacent texels.
Where the step exceeds two texels (the edge lens kernel at 3840 px) the old pattern is already
cheaper and is kept (`blurFetches` takes the smaller). Steps follow the drawing-buffer width as
before (`blurSteps`: sigma_px / kernel sigma, the halation's in half-resolution texels), so the
blur in output pixels is unchanged at every size. Fetch positions and weights live in uniform
arrays; the four shaders are rebuilt only when a fetch count changes (a resize across a kernel
boundary), not on every resize.

Test `world/test/photo1914Kernels.test.ts`: on a 3000-sample signal with steps and spikes, at
widths 960 to 3840, the paired fetches give the old fetch pattern's result to 1e-11 for all three
kernels, never with more fetches. The pass sources carry no params literal (same scan as the
existing `photo1914.test.ts`, also applied to the new file).

One bug on the way, recorded for the next agent: a private method named `build` on a `Node`
subclass silently overrides `Node.build`; the node then never runs and the frame prints black.

## 2. Cost, load-independent (`build/pass19/cost.ts`)

Fetches = sum over passes of target pixels x texture fetches per pixel. GTAO source pass: 1
colour + 1 full depth + 4 half depth + 4 AO = 10 fetches. Pass lists after the change confirmed
by the pass profiler (`?diag=perf&passes=1`, `build/pass19/debug.ts`): `RTT`, `Photo1914_lensH`,
`Photo1914_lensV` (full res), `Photo1914_halH`, `Photo1914_halV` (half res), the final quad. The
before list is from reading `GaussianBlurNode` and `convertToTexture` (three r187).

| 2560 x 1440 | passes | Mpx written | M fetches | fetches per output pixel |
|---|---|---|---|---|
| high tier (GTAO), before | 10 | 31.3 | 396.3 | 107.5 |
| high tier (GTAO), after | 6 | 16.6 | 218.4 | 59.3 |
| GTAO off, before | 8 | 24.0 | 322.6 | 87.5 |
| GTAO off, after | 5 | 12.9 | 181.6 | 49.3 |

Per pass at 2560 x 1440, high tier, after: source 10, lens H 18 (6 centre + 12 edge), lens V 18,
halation H 29 (half), halation V 16 (half), final 2. Before: two sources 10 each, four lens passes
17 each, halation source 2, halation H and V 29 each (half), final 3. Ratio after / before: 0.55
(high), 0.56 (GTAO off). At 1600 x 1067 (the QA render size): 107.5 to 45.8 fetches per output
pixel (0.43). Bandwidth also drops: the intermediate targets hold one value (luminance) or two
instead of RGB, and four fewer full-screen targets are written per frame.

Not timed (machine shared). The 6.5 ms of D093 was itself a reading of the code.

## 3. Difference, before / after (1914 mode, frozen QA renders)

`npm run render` per camera, its own state, t 1800 s, seed 1, high tier, 1600 px wide
(`build/pass19/render_set.sh`); before = `main` 1efe796, after = this branch. Absolute difference
over all RGB samples, 8-bit levels (`build/pass19/diff.ts`). Noise floor: the old code rendered
twice gives max 1, mean 0.000 at every camera (the render script itself reports
`identical over 2 renders: false`).

| camera | size | max | mean | samples > 1 level |
|---|---|---|---|---|
| R001 | 1600x1154 | 1 | 0.014 | 0 |
| R002 | 1600x1978 | 1 | 0.004 | 0 |
| R003 | 1600x856 | 1 | 0.006 | 0 |
| R004 | 1600x845 | 1 | 0.008 | 0 |
| R108 | 1600x1270 | 1 | 0.005 | 0 |
| R110 | 1600x1057 | 1 | 0.007 | 0 |
| R111 | 1600x1104 | 1 | 0.005 | 0 |
| R112 | 1600x1074 | 1 | 0.005 | 0 |

At 2560 px (R001 and R112, where the kernels have more texels): max 1, mean 0.012 and 0.004.
Exposure, print fit and sim state hash identical in every sidecar. Worst case R001; its
difference image (x16, `renders/dev/light/pass19/diff/R001_A_t1800_photo1914_diff_x16.png`) is a
sparse speckle of single-level steps with no structure, as expected from half-float rounding of
luminance-before-blur against RGB-before-blur. Target (mean under 0.5, no visible change) met.

Images: `renders/dev/light/pass19/before/`, `after/`, `diff/` (all eight).

## 4. Checks

On this branch:

- `npm run typecheck`: exit 0.
- `npx vitest run`: `Test Files 68 passed (68)`, `Tests 697 passed | 4 skipped (701)` (5 new).
- `npm run score -- --skip-ui --no-write`: check 1 82.4 PASS, check 3 99.7 PASS, check 7 100.0
  PASS, leakage scan 0 hits (4, 5, 6 not run in a scratch run).
- `npm run check:photo`: curve 20 of 20 (`curvePass: true`); `fixed points FAIL` at R108 only
  (`stale reference: R108: camera file hash 40aaf32bd656 differs from 18e2228df035`), every
  R001, R003, R004 point ok. As on `main`. No tolerance touched.
- `npm run tour:hash`: `5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04`.
- `npm run check:warm-hidden`: `"pass": true`, `"failingSamples": 0`.

Colour view: the colour branch of `photo1914.ts` is untouched. tour:hash hashes the waypoint
file only, so I rendered colour mode with the old and the new build: R001 byte-identical (same
PNG sha1). R112 differs by at most 2 levels, mean 0.000; the old build alone does the same
(`--repeat 2` on the old build: `identical over 2 renders: false`, and a third hash), so that is
the renderer's run-to-run noise, not this change.

## 5. Not done

- No quarter-resolution halation and no half-resolution lens blur: both would change the image
  (the centre lens sigma is under 1 px at 1600 px wide). The exact form already meets the target;
  a further cut would be a trade for the chief architect to rule on. The largest remaining items
  are the two full-resolution lens passes (133 M of 218 M fetches at 2560 x 1440).
- No timing. To be measured alone.
