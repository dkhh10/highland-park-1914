# fe-crowd-gl2: WebGL2 photo1914 plates differ between runs (not a crowd defect)

**Cause.** On WebGL2 the exposure-key readback ran every 256th frame (D171 1b), also in frozen renders. The render
entry waits for `settled` (two readbacks in all, counted from page start) and then 40 + 4 frames. The last readback
before the screenshot could therefore have been taken before the load finished. That half-loaded frame has a
different 99th percentile, so the print fit differs and the whole frame shifts in tone. Which readback wins depends
on timing, so plates of **one build** differ between runs. On WebGPU the readback runs every 8th frame and converges.

**Evidence (main 7f7714fe, WebGL2, high, t 1800, same build):**
- R110:B run 1 against run 2: max 39, mean 9.76, 89.6 % of pixels > 2, 55.7 % > 8. This is the signature that was
  reported for main against fe-crowd.
- R001:A over three runs: fitHi 1.7057 / 1.7072 / 1.7057, exposure 407.5 / 502.8 / 407.5. A runtime probe on one
  static page (`results/probe_main_webgl2_R001_A.json`, readback every 8 frames) shows readback 3 at
  lumHi 0.286, then from readback 4 a constant 2.20e-3 (fitHi 1.5329, exposure 421.2). WebGPU gives fitHi 1.5310,
  exposure 422.2.
- The key grids hold no NaN or Inf (2,304 of 2,304 samples finite and in range) on every build.
- 85e5d582 and 1dfa5ddd each reverted alone show the same run-to-run scatter. With the fix, the branch and main+fix
  are pixel-identical on WebGL2, so the crowd commits change no pixel.

**Fix.** `world/src/photo1914.ts`: a frozen render reads the key every 8th frame on WebGL2 as well. The live view
keeps the 256 cadence, so there is no frame-time effect outside render=1. Robustness, separate: key samples must
be finite before they enter the percentiles. Before this, Inf passed `> 0`.

`results/plates_diff.jsonl`: eight plates, F = this branch, MF = main + the fix, M0 = main, on both backends, plus
WebGL2 repeat runs. Scripts: `scripts/render_url.ts` (render.ts against HP_URL, with the pre-screenshot fit, the key
grid when a build exposes it, and `--probe N`) and `scripts/diffstat.mjs`.
