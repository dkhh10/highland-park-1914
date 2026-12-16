# fe-pass-d171: dev results and scripts

Frontend pass for D171 (rulings 1a to 1d) and D172. Everything here is dev output; nothing in this folder is shipped.

## The quiet-machine A/C check (D171 ruling 3, D172 "Order from here" item 1)

One command, from the repository root (or the worktree root while the branch is unmerged):

```sh
sh renders/dev/fe/d171/scripts/uncapped_abc.sh 3 A=main C=fe-pass-d171
```

Before it: stop every other agent, Blender, path traces and other Chrome windows; let the machine settle after a reboot until
Spotlight indexing is done (`load` in the log near 2 or below). The script does not wait for that; it only waits up to 60 s
per probe for thermal pressure 0.

What it does, in order:

1. Builds each ref from its committed tree (`build_ref.sh`, `git archive`; the working tree is not touched) into
   `build/d171/A` and `build/d171/C`. About a minute each. `SKIP_BUILD=1` reuses existing folders.
2. Serves them with `vite preview` on 127.0.0.1:5490 (A) and 5491 (C). `BASEPORT=` moves both. Ports 5391 and 7265 are
   never used.
3. Runs `uncapped.ts` (fresh headless Chrome without vsync or frame limit, 2560x1440, high tier, WebGPU, camera tour at 60x,
   2 s warm-up, 12 s measured; `SECS=` changes the 12) in the order A, C, A, C, A, C. The first argument is the number of
   rounds (3 or more). Before and after each probe the log gets thermal pressure, free memory, swap, load average and
   `pmset -g therm`; the probe JSON also holds them for the start and end of its reading.
4. Renders R110 once per build (frozen, photo1914, t 1800, high, 1600 px) for draw calls and triangles per frame.
5. Stops both servers (also on Ctrl-C or kill) and prints the table: per run, then per build the median of the per-run
   median frame ms, the run medians, and R110 draw calls and triangles (all passes, and the camera pass alone).

Duration: about 2 min of builds plus about 40 s per probe and 1 min per R110 render; 3 rounds is roughly 8 to 10 minutes.
Output: `renders/dev/fe/d171/results/abc_<date_time>/` (`run.log` is the whole terminal output, `summary.json` the per-build
figures, `a<round>_<build>.json` each probe with every frame interval). `RESNAME=name` sets the folder name. The last line is
`exit 0` when every probe and render succeeded.

To run it detached and come back later:

```sh
nohup sh renders/dev/fe/d171/scripts/uncapped_abc.sh 3 A=main C=fe-pass-d171 > build/abc.log 2>&1 & echo $! > build/abc.pid
tail -1 build/abc.log     # "exit N" when done
```

It does not keep running after the last line; nothing is left behind except the build folders under `build/d171/`.

The D171 limit is 13.5 ms for C on a quiet machine, interleaved against A. The 15.9 ms it was set against
(`docs/research/perf_r17.md` table 5) is a **mean** of frame intervals, so the table gives both: the median of the per-run
medians (asked for by the lead) and the median of the per-run means (comparable with 15.9 ms). Under load the mean carries
the stalls (A's p99 near 48 ms in the smoke run) and sits well above the median.

## Smoke run by the frontend agent (2026-12-16, not the measurement)

`results/abc_smoke/`: run once after the reboot while Spotlight indexing and other start-up work held the load average at
100 to 400. Its frame times are not a measurement; it proves the script runs end to end and gives the draw counts, which do
not depend on load. Its figures (busy machine, load 60 to 97, thermal pressure 1 at the end of each C probe):

| build | median of run medians | median of run means | R110 draw calls | R110 triangles | R110 camera pass |
|---|---|---|---|---|---|
| A = main 0cea5566 | 13.3 ms (13.7, 12.6, 13.3) | 16.14 ms | 572 | 1,850,176 | 374 / 1,030,628 |
| C = fe-pass-d171 c304f10b | 12.1 ms (11.9, 12.1, 12.5) | 12.64 ms | 566 | 1,859,576 | 382 / 1,065,996 |

## Other scripts

- `chain_f.sh`: checks after the merge of `main` (smoke run, the eight plates A vs C, first-view bytes, typecheck, vitest,
  check:ui, check:warm-hidden, tour:hash). Logs in `checks_f/`.
- `chain_plates.sh` + `plates.ts` + `pairdiff.mjs`: the eight scored plates before/after, with a second "before" render as the
  noise floor; pairs and `pixel_diff.json` in `pairs<suffix>/`.
- `chain_bytes.sh` + `fv_bytes.ts`: first-view bytes by the scorer's method (D151) at 50 Mbit/s.
- `https_preview.sh`, `vite.https.config.ts`, `secure_probe.ts`, `chain_secure.sh`: the HTTPS preview for a WebGPU phone run;
  the steps for the phone are in `docs/qa/phone_run.md`.

## Results after the merge of main (chain_f.sh, 2026-12-16, branch c304f10b against main 0cea5566)

- typecheck 0; vitest 906 passed, 4 skipped (92 files); check:ui 13/13; check:warm-hidden pass; tour hash
  5e1760b2...5d557e04 (unchanged).
- Plates (`pairs_f/pixel_diff.json`, A = main, C = branch, A twice for noise; noise max 1 level everywhere): R001, R003, R108
  at noise (max 1). R002 (0.034 % of pixels over 2 levels, max 22), R004 (0.23 %, max 40), R110 (4.48 %, max 90), R111
  (3.15 %, max 64), R112 (3.75 %, max 49) differ. R002 and R004 differences are far benches in their background that
  machinery pass 33 adds (its report, `docs/research/mach_pass33.md`, table rows R002/R004 and line 131); the frontend
  changes alone left R002 and R004 at noise (`pairs_scale`, `pairs_shadow`: max 1 and 2).
- First-view bytes at 50 Mbit/s (scorer method): main 7,661,828 (182 requests) -> branch 7,631,323 (180 requests).
- R110 high, frozen: main 572 draw calls / 1,850,176 triangles -> branch 566 / 1,859,576 (camera pass 374 / 1,030,628 ->
  382 / 1,065,996).
- HTTPS preview (`results/secure/`, re-run on the LAN address 192.168.178.179 with the branch build): http on the LAN address
  not secure, no navigator.gpu, webgl2; https on it secure, navigator.gpu, webgpu; http on 127.0.0.1 webgpu.
