// Crowd r21 eye experiment (D117 ruling 1a): renders the b1 man the head prototype was approved on (w12, State A,
// seed 1, t 1800 s) at the prototype's own camera poses (head-proto renders/dev/crowd/head_proto/head_proto_render.json:
// along the line from his eyes to the R108 camera), at 0.5 and 1.5 m (and any --dists), once per variant of the
// near-crowd material's diagnosis switches (?eyeexp=..., world/src/crowd.ts). Writes the full frames and an eye crop
// (0.30 m of face across, nearest-neighbour) per variant and distance, and a strip of all crops per distance.
//
//   npx tsx tools/crowd_eye_render.ts --out renders/dev/crowd/r21/eye --variants "base:;wrap:wrap;rough35:erough=0.35"
//        [--dists 0.5,1.5] [--photo] [--skip-build] [--extra "face=0"]
//
// Uses the scorer's build/serve/Chrome harness (read only). A diagnostic, never part of a score.
declare const window: any;

import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";

function arg(name: string, def: string | null = null): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}
type Pose = { position: [number, number, number]; yaw: number; pitch: number; hfovDeg: number };
const outDir = resolve(REPO, arg("out", "renders/dev/crowd/r21/eye") as string);
const variants = (arg("variants", "base:") as string).split(";").map((v) => { const i = v.indexOf(":"); return { name: v.slice(0, i), q: v.slice(i + 1) }; });
const dists = (arg("dists", "0.5,1.5") as string).split(",").map(Number);
const photo = process.argv.includes("--photo");
const extra = new URLSearchParams(arg("extra", "") as string);
const width = 1600, height = 900, hfov = 40, tSec = 1800;
// head-proto renders/dev/crowd/head_proto/head_proto_render.json: target (w12's eye midpoint) and the R108 direction
const EYE = [168.75462104961946, 1.2941126815481512, -46.40829254893494];
const P150 = [167.4879016168197, 1.3033467878692884, -45.6049640919213];
const dir = [0, 1, 2].map((k) => (P150[k] - EYE[k]) / 1.5);
const lookAt = (p: number[], t: number[], h: number): Pose => {
  const dx = t[0] - p[0], dy = t[1] - p[1], dz = t[2] - p[2];
  return { position: [p[0], p[1], p[2]], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: h };
};
mkdirSync(outDir, { recursive: true });

const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser, how } = await launchChrome();
const settle = async (page: any) => {
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
};
const log: Record<string, unknown> = { tSec, width, hfov, photo, browser: how, eye: EYE, shots: {} };
const crops: Record<number, Buffer[]> = {};
try {
  for (const v of variants) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    page.on("console", (m: any) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
    const q = new URLSearchParams({ state: "A", slice: "magneto", seed: "1", t: String(tSec), tier: "high", render: "1" });
    if (photo) q.set("photo", "1");
    for (const [k, val] of extra) q.set(k, val);
    // "?a=1&b=2": raw query parameters; anything else: the eyeexp switches
    if (v.q.startsWith("?")) for (const [k, val] of new URLSearchParams(v.q.slice(1))) q.set(k, val);
    else if (v.q) q.set("eyeexp", v.q);
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
    await page.waitForFunction((t: number) => window.__hp.simNow() >= t, tSec * 1000, { timeout: 180000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    for (const d of dists) {
      const pose = lookAt([0, 1, 2].map((k) => EYE[k] + dir[k] * d), EYE, hfov);
      await page.evaluate((x: Pose) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
      await settle(page);
      const name = `${v.name}_d${Math.round(d * 100)}${photo ? "_photo1914" : ""}`;
      const png = await page.locator("canvas#world").screenshot({ type: "png" });
      writeFileSync(resolve(outDir, `${name}.png`), png);
      const L = await page.evaluate(() => window.__hp.lighting());
      (log.shots as Record<string, unknown>)[name] = { eyeexp: v.q, exposure: L.exposure, errors: [...errors] };
      console.log(`${name}: exposure ${L.exposure}${errors.length ? `, errors: ${errors.slice(0, 3).join(" | ")}` : ""}`);
      const pxPerM = width / (2 * d * Math.tan((hfov * Math.PI) / 360));
      const box = Math.min(height, Math.max(48, Math.round(0.30 * pxPerM)));
      const left = Math.round(width / 2 - box / 2), top = Math.round(height / 2 - box / 2);
      const crop = await sharp(png).extract({ left, top, width: box, height: box }).resize({ width: 480, height: 480, kernel: d < 1 ? "lanczos3" : "nearest" }).png().toBuffer();
      writeFileSync(resolve(outDir, `crop_${name}.png`), crop);
      (crops[d] ??= []).push(crop);
    }
    await page.close();
  }
  for (const [d, list] of Object.entries(crops)) {
    await sharp({ create: { width: list.length * 488 - 8, height: 480, channels: 3, background: "#000" } })
      .composite(list.map((input, i) => ({ input, left: i * 488, top: 0 }))).png()
      .toFile(resolve(outDir, `strip_d${Math.round(Number(d) * 100)}${photo ? "_photo1914" : ""}.png`));
  }
} finally {
  writeFileSync(resolve(outDir, `eye_render${photo ? "_photo1914" : ""}.json`), JSON.stringify(log, null, 1) + "\n");
  await browser.close();
  await served.close();
}
