// Frontend check (performance hunt after QA round 08; not scored): the warm-up node build cap
// (world/src/warmDefer.ts) must not change a pixel. Renders matched cameras as
// scorer/ui/render.ts does (render=1, paused, load stage complete, textures in, exposure settled)
// with the default build and with ?warmdefer=0 (no cap, as before), each twice,
// and compares the canvas PNGs: byte-identical, else the count and largest size of differing
// channel values (decoded in the page).
//
//   npx tsx tools/fe_checks/defer_pixels.ts [--skip-build] [--cameras R001,R108] [--renderers webgpu,webgl2] [--tier medium] [--off warmdefer=0]

declare const window: any;
declare const document: any;

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { buildAndServe, launchChrome } from "../../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const cameras = (opt("--cameras") ?? "R001,R108").split(",");
const saveDir = opt("--save");
const renderers = (opt("--renderers") ?? "webgpu,webgl2").split(",");
const tier = opt("--tier") ?? "medium";
// The "off" variant's URL parameter (default: the warm-up build cap off). `--off matshare=0`: one
// runtime material per glTF material, as before frontend r09 (shared materials, lit.ts bind).
const [offK, offV] = (opt("--off") ?? "warmdefer=0").split("=");

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const rows: unknown[] = [];
let allSame = true;
try {
  for (const cam of cameras) {
    for (const rend of renderers) {
      const shots: Record<string, Buffer[]> = { fix: [], off: [] };
      for (const variant of ["fix", "off", "fix", "off"] as const) {
        const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
        const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", t: "1800", tier, render: "1", matched: cam });
        if (rend === "webgl2") q.set("renderer", "webgl2");
        if (variant === "off") q.set(offK, offV);
        await page.goto(`${served.url}?${q}`);
        await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
        await page.waitForFunction(() => window.__hp.simNow() >= 1800 * 1000, null, { timeout: 180000 });
        await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
        await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
        await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
        await page.waitForTimeout(500);
        const warm = await page.evaluate(() => window.__hp.scene().warm);
        shots[variant].push(await page.locator("canvas#world").screenshot({ type: "png" }));
        if (variant === "fix" && shots.fix.length === 1) rows.push({ cam, rend, buildCap: warm.buildCap });
        await page.close();
      }
      const h = (b: Buffer) => createHash("sha256").update(b).digest("hex").slice(0, 16);
      // Pixel difference of two PNGs, decoded in a blank page.
      const diff = async (a: Buffer, b: Buffer) => {
        const p = await browser.newPage();
        // A plain string: tsx would wrap named inner functions in a helper the page does not have.
        const src = `(async () => {
          const load = async (s) => {
            const im = new Image();
            im.src = "data:image/png;base64," + s;
            await im.decode();
            const c = document.createElement("canvas");
            c.width = im.width; c.height = im.height;
            const g = c.getContext("2d");
            g.drawImage(im, 0, 0);
            return g.getImageData(0, 0, im.width, im.height).data;
          };
          const da = await load("${a.toString("base64")}"), db = await load("${b.toString("base64")}");
          let n = 0, max = 0;
          for (let i = 0; i < da.length; i++) { const d = Math.abs(da[i] - db[i]); if (d > 0) n++; if (d > max) max = d; }
          return { channelsDiffering: n, maxDiff: max, channels: da.length };
        })()`;
        const r = (await p.evaluate(src)) as { channelsDiffering: number; maxDiff: number; channels: number };
        await p.close();
        return r;
      };
      const res = {
        cam, rend,
        hashes: { fix: shots.fix.map(h), off: shots.off.map(h) },
        fixRepeat: await diff(shots.fix[0], shots.fix[1]),
        offRepeat: await diff(shots.off[0], shots.off[1]),
        fixVsOff: await diff(shots.fix[0], shots.off[0]),
      };
      // Within the noise of repeats of one build (WebGPU repeats differ in a few dozen channel values by up to 4): at most twice the repeat count, no larger step.
      const noiseN = Math.max(res.fixRepeat.channelsDiffering, res.offRepeat.channelsDiffering);
      const noiseMax = Math.max(res.fixRepeat.maxDiff, res.offRepeat.maxDiff);
      if (res.fixVsOff.channelsDiffering > 2 * noiseN || res.fixVsOff.maxDiff > noiseMax) allSame = false;
      if (saveDir) for (const v of ["fix", "off"] as const) writeFileSync(`${saveDir}/${cam}_${rend}_${v}.png`, shots[v][0]);
      rows.push(res);
      console.error(JSON.stringify(res));
    }
  }
} finally {
  await browser.close();
  await served.close();
}
console.log(JSON.stringify({ rows, verdict: allSame ? "fix vs off within the noise of repeats of one build" : "fix vs off differs beyond the repeat noise: inspect" }, null, 1));
