// GPU check of the "1914 photo" pass (world/src/photo1914.ts) against the CPU reference
// world/src/lighting/photo1914ref.ts, which pins the maths of world/src/photo1914.params.json.
//
//   npm run check:photo [-- --renderer webgl2] [--skip-build]
//
// The page shows a uniform field of one scene-linear colour (every scene root hidden, the
// background set to it) through the real pass with a fixed exposure of 1. A uniform field is
// unchanged by the lens and halation blurs, so the expected printed value of a pixel at radius r
// is exactly
//     v = curve( y + strength * max(0, y - threshold_rel * midIn) ),  y = ortho(rgb) * vignette(r)
// times the print tone, with grain averaging out over a block of pixels (grain on: its mean
// is checked to be zero within the tolerance). Blocks: the centre (r about 0) and one near a
// corner (r about 0.9, vignette). Tolerance 0.012 in display value (8-bit step 0.004, grain
// mean over the block about 0.0005, sRGB 8-bit quantisation of the canvas).
//
// Second check (fixed points, scorer/ui/fixed_points.ts): for every camera of scorer/ui/fixed_points.json the runtime's
// baked-only view is compared with the Blender baked preview (renders/dev/light/<id>_baked_color.png)
// at fixed world points (scorer/ui/fixed_points.json), each image normalised by its own
// near-field median; a point passes when runtime/Blender is within 1 +- 0.2 (log-symmetric).
// Writes scorer/out/check_photo.json; exit 1 on a mismatch in either check.
//
// Set-up (2026-12-10): the field test starts only once the world's load stage is "complete". While
// the load-time warm-up is still drawing (stage "streaming"), World.drawWarm makes each warm-up
// object's hidden ancestors visible for that frame, scene roots included, so the roots that
// photoTest hides are drawn over the field on warm-up frames (since D021 the viewer opens on a
// warmed line, so the unit sets sit across the centre of the frame). That made the centre blocks
// fail with values that changed between runs. Waiting for "complete" removes the cause; the
// tolerance and the expected values are unchanged. The load stage at each capture is recorded.

declare const window: any;
declare const document: any;
declare const Image: any;

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { characteristicCurve, halationSource, orthoLuminance, PHOTO1914, vignette } from "../../world/src/lighting/photo1914ref";
import { buildAndServe, launchChrome, REPO } from "./harness";
import { compareFixedPoints } from "./fixed_points";

const args = process.argv.slice(2);
const renderer = args.includes("--renderer") ? args[args.indexOf("--renderer") + 1] : null;
const W = 640;
const H = 400;
const TOL = 0.012;

// Scene-linear test colours: dark to bright, red / green / blue heavy (orthochromatic weights),
// two above the halation threshold.
const COLOURS: [number, number, number][] = [
  [0.01, 0.01, 0.01], [0.05, 0.05, 0.05], [0.12, 0.12, 0.12], [0.18, 0.18, 0.18], [0.3, 0.3, 0.3],
  [0.6, 0.1, 0.05], [0.05, 0.4, 0.05], [0.05, 0.1, 0.5], [0.8, 0.8, 0.8], [1.5, 1.4, 1.3],
];

/** Expected display value for scene-linear rgb at radius r with exposure 1 (no grain). */
function expected(rgb: [number, number, number], r: number): [number, number, number] {
  const y = orthoLuminance(rgb) * vignette(r);
  const yh = y + PHOTO1914.halation.strength * halationSource(y);
  const v = characteristicCurve(yh);
  const t = PHOTO1914.printTone.rgb;
  return [v * t[0], v * t[1], v * t[2]];
}

/** Normalised radius of pixel centre (px, py) in a W x H frame (0 centre, 1 corner). */
function radius(px: number, py: number): number {
  const dx = px + 0.5 - W / 2;
  const dy = py + 0.5 - H / 2;
  return Math.hypot(dx, dy) / Math.hypot(W / 2, H / 2);
}

const blocks = [
  { id: "centre", x0: W / 2 - 20, y0: H / 2 - 20, w: 40, h: 40 },
  { id: "corner", x0: 12, y0: 12, w: 24, h: 24 },
];

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
const results: { colour: number[]; block: string; got: number[]; want: number[]; maxErr: number; pass: boolean; loadStage: string }[] = [];
let backend = "";
let fixed: Awaited<ReturnType<typeof compareFixedPoints>> | null = null;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", render: "1", photo: "1" });
  if (renderer) q.set("renderer", renderer);
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  // No warm-up frame may draw scene content over the test field (see the set-up note above).
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  backend = (await page.evaluate(() => window.__hp.render().backend)) as string;
  const decoder = await browser.newPage();
  for (const c of COLOURS) {
    await page.evaluate((col: number[]) => window.__hp.photoTest({ exposure: 1, grain: true, field: col }), c);
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    const png = (await page.locator("canvas#world").screenshot({ type: "png" })).toString("base64");
    const loadStage = (await page.evaluate(() => window.__hp.lighting().loadStage)) as string;
    for (const b of blocks) {
      const got = (await decoder.evaluate(
        async ([data, bx]: [string, { x0: number; y0: number; w: number; h: number }]) => {
          const img = new Image();
          img.src = `data:image/png;base64,${data}`;
          await img.decode();
          const cv = document.createElement("canvas");
          cv.width = img.width;
          cv.height = img.height;
          const ctx = cv.getContext("2d");
          ctx.drawImage(img, 0, 0);
          const d = ctx.getImageData(bx.x0, bx.y0, bx.w, bx.h).data;
          const s = [0, 0, 0];
          for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k];
          const n = d.length / 4;
          return s.map((v) => v / n / 255);
        },
        [png, b] as [string, typeof b],
      )) as number[];
      // Expected: average over the block's pixels of the per-pixel reference.
      const want = [0, 0, 0];
      for (let y = b.y0; y < b.y0 + b.h; y++)
        for (let x = b.x0; x < b.x0 + b.w; x++) {
          const e = expected(c, radius(x, y));
          for (let k = 0; k < 3; k++) want[k] += e[k] / (b.w * b.h);
        }
      const maxErr = Math.max(...want.map((w, k) => Math.abs(w - got[k])));
      results.push({ colour: c, block: b.id, got: got.map((v) => +v.toFixed(4)), want: want.map((v) => +v.toFixed(4)), maxErr: +maxErr.toFixed(4), pass: maxErr <= TOL, loadStage });
    }
  }
  await page.evaluate(() => window.__hp.photoTest({ exposure: 0, grain: true, field: null }));
  await page.close();
  if (!args.includes("--no-fixed-points")) {
    // The comparison writes its captures into scorer/out, which a fresh checkout does not have.
    mkdirSync(resolve(REPO, "scorer", "out"), { recursive: true });
    fixed = await compareFixedPoints(browser, served.url, resolve(REPO, "scorer", "out"));
  }
} finally {
  await browser.close();
  await served.close();
}
const curvePass = results.length > 0 && results.every((r) => r.pass);
const pass = curvePass && (fixed ? fixed.pass : true);
const out = { schema: "hp-check-photo/2", setup: "field test after world.loadStage === complete (no load-time warm-up frames)", measuredAt: new Date().toISOString(), browser: how, backend, tolerance: TOL, params: "world/src/photo1914.params.json", reference: "world/src/lighting/photo1914ref.ts", pass, curvePass, results, fixedPoints: fixed };
const f = resolve(REPO, "scorer", "out", `check_photo${renderer ? `_${renderer}` : ""}.json`);
mkdirSync(dirname(f), { recursive: true });
writeFileSync(f, JSON.stringify(out, null, 2) + "\n");
for (const r of results) console.log(`${r.pass ? "ok  " : "FAIL"} ${r.block.padEnd(6)} rgb ${JSON.stringify(r.colour).padEnd(18)} got ${r.got.join(" ")}  want ${r.want.join(" ")}  |err| ${r.maxErr}`);
console.log(`curve ${curvePass ? "PASS" : "FAIL"} (${results.filter((r) => r.pass).length}/${results.length}, backend ${backend})`);
if (fixed) {
  for (const [id, c] of Object.entries(fixed.cameras)) if (c.stale) console.log(`FAIL fixed ${id} ${c.stale.message}`);
  for (const [id, c] of Object.entries(fixed.cameras)) for (const p of c.baked) console.log(`${p.pass === null ? "n/a " : p.pass ? "ok  " : "FAIL"} fixed ${id} ${p.id.padEnd(16)} ratio ${p.ratio}${p.clipped ? " (clipped)" : ""}${p.visible ? "" : " (hidden)"}`);
  console.log(`fixed points ${fixed.pass ? "PASS" : "FAIL"} (tolerance ${fixed.tolerance})`);
}
console.log(`check:photo ${pass ? "PASS" : "FAIL"} -> ${f}`);
process.exit(pass ? 0 : 1);
