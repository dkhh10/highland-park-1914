# Phone run (check 6 phone budgets)

Check 6 has two phone budgets: the phone loads on a reduced tier, and the phone runs at 30 fps or more. The project cannot measure
either one by itself: an emulated device is not a phone measurement (D012). This page describes the run the owner makes on a real
phone. Everything stays on the local network, and nothing is uploaded.

## Two commands (on the Mac, from the repository root)

```sh
npm run build:ui
npx vite preview --config ui/vite.config.ts --host 0.0.0.0 --port 4173 --strictPort
```

The first command builds the production bundle into `dist/ui/`. The second serves that bundle to the local network, and keeps
serving it until you stop it with Ctrl-C.

To find the Mac's LAN address, run `ipconfig getifaddr en0` (Wi-Fi). The phone must be on the same network.

## URL to open on the phone

```
http://<mac-lan-ip>:4173/?perf=1
```

Example: `http://192.168.1.23:4173/?perf=1`.

The following query parameters are optional:

- `&perfSeconds=60`: length of the measured tour, from 5 to 300 s. The default is 60.
- `&tier=low`: forces a tier. Without it, a phone gets `low` (coarse pointer or small screen, `world/src/renderer.ts`).
- `&state=A`: the September 1913 state. The default is B, April 1914.
- `&t0=cold`: start from the empty line at t = 0 instead of after the warm-up shift (see below).

## What the run does

0. Since D021 (2026-12-10) the page opens on the running line: while the plant loads, the simulation worker runs the
   warm-up shift from the empty line (the same shift the scorer discards; 8 h of simulated work for State B, 9 h for A), and
   the tour starts from there. This was chosen for the phone run too, because it is what a visitor sees and it draws a full
   line (more men working, more units on the line) instead of the nearly empty line of t = 0. The warm-up runs in the worker,
   in parallel with the asset loading; on the Mac it took about 0.1 s (B) and 0.3 to 0.9 s (A) headless. Its cost is part
   of `ready`. `&t0=cold` restores the old start (the empty line at t = 0) if a comparison with earlier phone records is
   wanted; such a run is a different scene and must be labelled so.
1. It loads the plant. The site's own `?perf=1` mode then waits until the streaming load stage is `complete`: bodies,
   lightmaps, dressing and the load-time warm-up. It waits at most 120 s.
2. It switches to the camera tour at 60x with the simulation running and waits 2 s.
3. It records every animation-frame interval for `perfSeconds` seconds. Keep the screen on and do not touch it during this time.
4. It shows a box at the top of the screen with a result code (format `HP6/2`, scorer v0.5), for example:

   ```
   HP6/2 | c 1a2b3c4 | dur 60.0/60 | n 3580 | med 59.9 | low1 41.2 | p99 45.0 | max 83ms | long 0 | ready 1.2s | built 2.9s | complete 9.8s | low/webgl2 | 1170x2532 | d 0C1F5A2E | k 9B04D1E7
   ```

   Below the code it shows the device line, `<w>x<h>@<dpr>; <user agent>` (screen size in CSS pixels, pixel ratio, user
   agent). The code's `d` field is a checksum of exactly that line. The "Copy code and device line" button copies both, the
   code on the first line and the device line on the second. Read both back, or photograph the screen.

The fields in the code:

| Field | Meaning |
|---|---|
| `HP6/2` | Code version. |
| `c` | Build commit: 7 hex digits of `git rev-parse --short=7 HEAD` at build time. A trailing `+` means the bundle was built from a tree with modified tracked files; such a record is never counted. Commit before `npm run build:ui`. |
| `dur` | Measured tour seconds (sum of the frame intervals) / requested `perfSeconds`. |
| `n` | Frames measured. |
| `med` | Median fps over the measured frames (check 6 definition). |
| `low1` | 1 % low: 1000 / mean of the slowest 1 % of frames (check 6 definition). |
| `p99` | 99th-percentile figure. |
| `max` | Longest frame. |
| `long` | Frames over 100 ms. |
| `ready`, `built`, `complete` | Seconds from navigation to: UI interactive, first scenario built, streaming load complete (`-` if not reached). |
| tier/backend | The tier used, and the backend: `webgpu` or `webgl2`. |
| `WxH` | Drawing-buffer size in device pixels. |
| `d` | CRC-32 of the device line shown below the code. |
| `k` | CRC-32 of all fields before it: a misread digit or letter is caught when the code is recorded. |

## Recording the result (on the Mac)

```sh
npm run phone:record -- --code "<code>" --device "<device line>" --by "<who>" [--round NN] [--dry-run]
```

Paste the code and the device line exactly as the page shows them (the copy button gives both). The command checks the
code's checksum, the device line's checksum, the build commit (it must resolve in git) and the figures' consistency, then
writes `docs/qa/phone/round-NN.phone.json`; check 6 reads those records. `--dry-run` checks without writing. A record counts
only for the scored build or a build-identical one (docs/interfaces/scorer.md, "Changes in v0.5").

## Notes

- Safari exposes WebGPU only in a secure context (HTTPS or localhost). On a plain `http://<lan-ip>` page the app falls back to
  its WebGL2 backend, and the code then says `webgl2`. The checklist's "reduced tier" budget does not depend on the backend.
  A WebGPU phone figure would need HTTPS on the LAN (a local certificate), which is not set up here.
- Before the run, close other apps and keep the phone on power if possible. A warm phone throttles. Note the battery state if
  the figures look low.
- A desktop proxy of the same tier runs in `npm run check:perf` (`phoneProxy`: 390x844 @2x, CPU 4x throttled, desktop GPU). It
  is labelled informative and is not a phone measurement.
- `npx tsx scorer/ui/perf_run_smoke.ts` checks that the mode runs to the end on localhost (in a phone-sized headless Chrome). It
  is a smoke test, not a measurement.

## WebGPU on the phone: the HTTPS run (added 2026-12-16, D171 E)

The round 17 phone record (`docs/qa/phone/round-17.phone.json`) says `low/webgl2`. The page was served over plain
`http://<lan-ip>`, which is not a secure context, so the browser hides `navigator.gpu` and the app falls back to WebGL2. To
measure the WebGPU backend on the phone, serve the same bundle over HTTPS on the LAN. Nothing is downloaded or installed: the
certificate is made by macOS's own `/usr/bin/openssl`, and no Mac setting or keychain is changed.

Measured on the Mac (headless Chrome, `renders/dev/fe/d171/scripts/secure_probe.ts`, results in
`renders/dev/fe/d171/results/secure/`): `http://<lan-ip>` gives a page that is not a secure context, no `navigator.gpu`,
backend `webgl2`; `https://<lan-ip>` with this certificate gives a secure context, `navigator.gpu` present, backend `webgpu`.
This has **not** yet been tried on a phone.

### On the Mac (from the repository root)

```sh
git status --short              # must print nothing for tracked files, or the code's commit gets a trailing "+" and does not count
npm run build:ui
sh renders/dev/fe/d171/scripts/https_preview.sh
```

The last command finds the Wi-Fi address (`ipconfig getifaddr en0`), makes a self-signed certificate for that address the
first time (in `build/tls/<ip>/`, which git ignores), prints the URL, and serves `dist/ui/` over HTTPS on port 4443 until
Ctrl-C. To give the address or port yourself: `sh renders/dev/fe/d171/scripts/https_preview.sh 192.168.1.23 4443`.
If the Wi-Fi address changes, a new certificate is made for the new address.

### On the phone (Safari)

1. Join the same Wi-Fi as the Mac.
2. Open the printed URL, for example `https://192.168.1.23:4443/?perf=1`. Type `https://` in full.
3. Safari says "This Connection Is Not Private". This is expected: the certificate is self-signed. Tap **Show Details**, then
   **visit this website**, then **Visit Website** in the confirmation. The page loads.
4. The run is the same as above. When the box with the code appears, check that the code says `/webgpu` after the tier
   (for example `low/webgpu`). Copy the code and the device line as before and record them with `npm run phone:record`.
5. If the code still says `webgl2`: note it and send the code anyway. Possible causes, in order: the page was opened over
   `http://`; Safari did not treat the tapped-through page as a secure context; WebGPU is turned off in Settings > Apps >
   Safari > Advanced > Feature Flags. Do not change any phone setting to force it without asking; report what you saw.

Fallback, only if step 3 does not give `webgpu` and you decide it is worth a phone setting: the certificate file
`build/tls/<ip>/cert.cer` can be AirDropped to the phone and installed as a profile (Settings > Profile Downloaded > Install,
then Settings > General > About > Certificate Trust Settings > turn on full trust for "Highland Park preview <ip>"). This
changes a trust setting on the phone. Remove the profile after the run (Settings > General > VPN & Device Management).

### What the record means

A `low/webgpu` record and a `low/webgl2` record are different runs of the same build and tier; label which one a QA round uses.
Check 6's reduced-tier budget does not depend on the backend. Stop the server with Ctrl-C when done; it serves only while the
command runs.
