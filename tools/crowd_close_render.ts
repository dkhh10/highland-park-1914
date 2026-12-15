// Close views of near workers, one capped and one bare-headed man per body (crowd r20, heads and hands).
// Picks the men at matched cameras (R108 and R001 in State A, R003 and R110 in State B; same seed and sim time) from the crowd's
// diagnosis record (?diag=who: world/src/crowd.ts __hpCrowdBones), then renders each man at 1.5, 3 and 8 m along
// the line from his head to the matched camera (a sightline known to be clear, the light and view angle of the
// plate), the frame centred between his head and hands so both are in view. Colour, high tier.
//
//   npx tsx tools/crowd_close_render.ts --out renders/dev/crowd/r20/before [--picks <picks.json>] [--skip-build]
//
// --picks: reuse the picks and camera poses of an earlier run (the "after" run takes the "before" run's file, so
// both use the same men and the same poses). Writes <out>/<state>_<body>_<cap|bare>_d<cm>.png and <out>/picks.json.
// --pair <before dir> <after dir> <out dir>: side-by-side images (left before, right after) of every shot in both.
// Uses the scorer's build/serve/Chrome harness (read only). A diagnostic, never part of a score.
declare const window: any;

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";

function arg(name: string, def: string | null = null): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}
type Pose = { position: [number, number, number]; yaw: number; pitch: number; hfovDeg: number };
interface Pick { state: string; body: string; kind: "cap" | "bare"; id: string; headwear: string; head: number[]; target: number[]; poses: { d: number; pose: Pose }[] }

const pairIdx = process.argv.indexOf("--pair");
if (pairIdx >= 0) {
  const [a, b, o] = process.argv.slice(pairIdx + 1, pairIdx + 4).map((p) => resolve(REPO, p));
  mkdirSync(o, { recursive: true });
  const picks = JSON.parse(readFileSync(resolve(a, "picks.json"), "utf8")) as Pick[];
  for (const p of picks)
    for (const { d } of p.poses) for (const sfx of ["", "_photo1914"]) {
      const name = `${p.state}_${p.body}_${p.kind}_d${Math.round(d * 100)}${sfx}`;
      const fa = resolve(a, `${name}.png`), fb = resolve(b, `${name}.png`);
      if (!existsSync(fa) || !existsSync(fb)) continue;
      const meta = await sharp(fa).metadata();
      // 1.5 m: the whole frame; 3 and 8 m: a box round the man (about 1.3 m across)
      const box = Math.min(meta.width!, meta.height!, d <= 2 ? 1e9 : Math.max(96, Math.round(1.3 * meta.width! / (2 * d * Math.tan((40 * Math.PI) / 360)))));
      const left = Math.round((meta.width! - box) / 2), top = Math.round((meta.height! - box) / 2);
      const H = 700;
      const crop = (f: string) => sharp(f).extract({ left, top, width: box, height: box }).resize({ width: H, height: H, kernel: d <= 2 ? "lanczos3" : "nearest" }).png().toBuffer();
      await sharp({ create: { width: 2 * H + 8, height: H, channels: 3, background: "#000" } })
        .composite([{ input: await crop(fa), left: 0, top: 0 }, { input: await crop(fb), left: H + 8, top: 0 }]).png().toFile(resolve(o, `pair_${name}.png`));
      console.log(`pair_${name}.png`);
    }
  process.exit(0);
}

const outDir = resolve(REPO, arg("out", "renders/dev/crowd/r20/before") as string);
const picksIn = arg("picks");
const tSec = Number(arg("t", "1800"));
const width = Number(arg("width", "1600"));
const hfov = 40;
const dists = (process.env.CLOSE_DISTS ?? "1.5,3,8").split(",").map(Number);
// crowd r21: --bodies b1 (only these bodies' men are picked); --photo (the 1914 photo mode, ?photo=1; file suffix _photo1914)
const onlyBodies = (arg("bodies", "b1,b2,b3,b4,b5") as string).split(",");
const photo = process.argv.includes("--photo");
// scanned in this order; a later camera only fills a (body, cap/bare) pair the earlier ones did not have
const faceFramed = process.argv.includes("--face");
const scans: { state: string; camera: string }[] = [{ state: "A", camera: "R108" }, { state: "B", camera: "R003" }, { state: "A", camera: "R001" }, { state: "B", camera: "R110" }];
const states = [{ state: "A" }, { state: "B" }];
mkdirSync(outDir, { recursive: true });

const lookAt = (p: number[], t: number[], h: number): Pose => {
  const dx = t[0] - p[0], dy = t[1] - p[1], dz = t[2] - p[2];
  return { position: [p[0], p[1], p[2]], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: h };
};

const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser, how } = await launchChrome();
const settle = async (page: any) => {
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
};
async function open(state: string, matched: string | null, height: number) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  page.on("console", (m: any) => { if (m.type() === "error") errors.push(m.text()); });
  if (process.argv.includes("--shaders")) {
    // crowd r20: keep every compiled shader source (WGSL or GLSL) for the sampler count of the near material
    await page.addInitScript(() => {
      const w = window as any;
      w.__hpShaders = [];
      const G = (globalThis as any).GPUDevice;
      if (G) {
        const orig = G.prototype.createShaderModule;
        G.prototype.createShaderModule = function (d: any) { w.__hpShaders.push(String(d.code)); return orig.call(this, d); };
      }
      const W2 = (globalThis as any).WebGL2RenderingContext;
      if (W2) {
        const o2 = W2.prototype.shaderSource;
        W2.prototype.shaderSource = function (sh: any, src: string) { w.__hpShaders.push(String(src)); return o2.call(this, sh, src); };
      }
    });
  }
  const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: String(tSec), tier: "high", render: "1", diag: "who" });
  if (matched) q.set("matched", matched);
  if (photo) q.set("photo", "1");
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction((t: number) => window.__hp.simNow() >= t, tSec * 1000, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await settle(page);
  return { page, errors };
}

const log: Record<string, unknown> = { tSec, width, hfov, browser: how, shots: {} };
let picks: Pick[] = picksIn ? (JSON.parse(readFileSync(resolve(REPO, picksIn), "utf8")) as Pick[]) : [];
try {
  if (!picksIn) {
    for (const { state, camera } of scans) {
      if (picks.length >= 2 * onlyBodies.length) break;
      const { page } = await open(state, camera, Math.round(width * 0.79));
      const cam = (await page.evaluate(() => window.__hp.cameraPose())).position as number[];
      const men = (await page.evaluate(() => window.__hpCrowdBones())) as { id: string; body: string; headwear: string; head: number[] | null; hands: (number[] | null)[]; fwd?: number[] }[];
      for (const body of onlyBodies)
        for (const kind of ["cap", "bare"] as const) {
          const cands = men.filter((m) => m.body === body && m.head && ((m.headwear === "none") === (kind === "bare")));
          if (picks.some((p) => p.body === body && p.kind === kind)) continue;
          // nearest to the camera first (best seen at the plate camera)
          cands.sort((a, b) => Math.hypot(...a.head!.map((v, k) => v - cam[k])) - Math.hypot(...b.head!.map((v, k) => v - cam[k])));
          const m = cands[0];
          if (!m) continue;
          const head = m.head!;
          const hands = m.hands.filter((h): h is number[] => !!h && Math.hypot(...h.map((v, k) => v - head[k])) < 0.9);
          const hm = hands.length ? [0, 1, 2].map((k) => hands.reduce((s, h) => s + h[k], 0) / hands.length) : head;
          // the face is about 0.10 m above and ahead of the head joint: aim between the face and the hands
          const target = [0, 1, 2].map((k) => 0.5 * (head[k] + hm[k]) + (k === 1 ? 0.05 : 0));
          const dir = [0, 1, 2].map((k) => cam[k] - head[k]);
          const n = Math.hypot(...dir);
          let poses = dists.map((d) => ({ d, pose: lookAt([0, 1, 2].map((k) => target[k] + (dir[k] / n) * d), target, hfov) }));
          let tgt = target;
          if (faceFramed) {
            // crowd r21 step (b): face-framed, from in front of the man (his facing: his root's +z, __hpCrowdBones fwd;
            // else the level direction from his head to his hands), 0.10 m ahead of and 0.05 m under the head joint,
            // the camera 22 deg under the face looking up at it (the men look down at the work), hfov 40
            let f = m.fwd ? [m.fwd[0], 0, m.fwd[2]] : [hm[0] - head[0], 0, hm[2] - head[2]];
            let fn = Math.hypot(f[0], f[2]);
            if (fn < 0.05) { f = [dir[0], 0, dir[2]]; fn = Math.hypot(f[0], f[2]); }
            f = [f[0] / fn, 0, f[2] / fn];
            tgt = [head[0] + 0.10 * f[0], head[1] - 0.05, head[2] + 0.10 * f[2]];
            const e = (-22 * Math.PI) / 180;
            poses = dists.map((d) => ({ d, pose: lookAt([tgt[0] + d * Math.cos(e) * f[0], tgt[1] + d * Math.sin(e), tgt[2] + d * Math.cos(e) * f[2]], tgt, 40) }));
          }
          picks.push({ state, body, kind, id: m.id, headwear: m.headwear, head, target: tgt, poses });
        }
      await page.close();
    }
    writeFileSync(resolve(outDir, "picks.json"), JSON.stringify(picks, null, 1) + "\n");
  }
  log.picks = picks.map((p) => ({ state: p.state, body: p.body, kind: p.kind, id: p.id, headwear: p.headwear }));
  for (const { state } of states) {
    const mine = picks.filter((p) => p.state === state);
    if (!mine.length) continue;
    const { page, errors } = await open(state, null, Math.round((width * 9) / 16));
    for (const p of mine)
      for (const { d, pose } of p.poses) {
        await page.evaluate((x: Pose) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
        await settle(page);
        const name = `${p.state}_${p.body}_${p.kind}_d${Math.round(d * 100)}${photo ? "_photo1914" : ""}`;
        writeFileSync(resolve(outDir, `${name}.png`), await page.locator("canvas#world").screenshot({ type: "png" }));
        const L = await page.evaluate(() => window.__hp.lighting());
        (log.shots as Record<string, unknown>)[name] = { id: p.id, exposure: L.exposure, errors: [...errors] };
        console.log(`${name}: ${p.id} ${p.headwear}, exposure ${L.exposure}${errors.length ? `, errors: ${errors.join(" | ")}` : ""}`);
      }
    if (process.argv.includes("--shaders")) {
      const sh = (await page.evaluate(() => (window as any).__hpShaders)) as string[];
      writeFileSync(resolve(outDir, `shaders_${state}${photo ? "_photo1914" : ""}.json`), JSON.stringify(sh));
      console.log(`shaders_${state}.json: ${sh.length} sources`);
    }
    await page.close();
  }
} finally {
  writeFileSync(resolve(outDir, `close_render${photo ? "_photo1914" : ""}.json`), JSON.stringify(log, null, 1) + "\n");
  await browser.close();
  await served.close();
}
