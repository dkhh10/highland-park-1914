// fe-crowd: copy of tools/who.ts (D142) that serves nothing itself (HP_URL, a served build), so two builds can be
// compared. Unchanged otherwise.
// Which man is where in a matched view (crowd r12): renders a camera or waypoint like
// scorer/ui/render.ts (same seed, time and load waits) with ?diag=who, reads the crowd's per-man
// record (world/src/crowd.ts, window.__hpCrowdWho) and writes
//   <out>/<name>.who.json   every drawn man: id, background or simulated, body, clip, clip time,
//                           near or far, mirrored, screen position (0..1, y down) of feet, pelvis, head
//   <out>/<name>.who.png    the frame with each man's id and clip written at his head
//
//   npx tsx tools/who.ts --camera R001 --state A --t 1800 --out build/r12/who [--skip-build]
//   npx tsx tools/who.ts --waypoint W02 --t 1800 --out build/r12/who --skip-build
//   ... --pick 0.55,0.40   also prints the men whose head/pelvis lie nearest that screen point
// Colour mode, high tier. A diagnostic: never part of a score.

declare const window: any;
declare const document: any;

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { plantToWorld } from "../../../../../world/src/frame";
import { launchChrome, REPO } from "../../../../../scorer/ui/harness";

function arg(name: string, def: string | null = null): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}

interface PlantCam { id?: string; state: "A" | "B"; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number; sensorAspect?: number }

const tSec = Number(arg("t", "1800"));
const seed = Number(arg("seed", "1"));
const outDir = resolve(REPO, arg("out", "build/r12/who") as string);
const camera = arg("camera");
const wp = arg("waypoint");
let state = (arg("state", "A") as string).toUpperCase() as "A" | "B";
let width = Number(arg("width", "1600"));
let height = Math.round(width / 1.5);
let pose: { position: [number, number, number]; yaw: number; pitch: number; hfovDeg: number } | null = null;
let name = "";
if (wp) {
  const tour = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", "tour.json"), "utf8")) as { waypoints: PlantCam[] };
  const w = tour.waypoints.find((x) => x.id === wp);
  if (!w) throw new Error(`waypoint ${wp} not found`);
  state = w.state;
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
  height = Math.round((width * 9) / 16);
  name = `${wp}_${state}_t${tSec}`;
} else if (camera) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${camera}.json`), "utf8")) as { sensorAspect?: number };
  height = Math.round(width / (cf.sensorAspect ?? 1.5));
  name = `${camera}_${state}_t${tSec}`;
} else throw new Error("--camera or --waypoint required");

const served = { url: process.env.HP_URL as string, close: async () => undefined };
if (!served.url) throw new Error("HP_URL required");
const { browser } = await launchChrome();
mkdirSync(outDir, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state, slice: "magneto", seed: String(seed), t: String(tSec), tier: "high", render: "1", diag: "who" });
  if (camera) q.set("matched", camera);
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction((t: number) => window.__hp.simNow() >= t, tSec * 1000, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  if (pose) await page.evaluate((x: typeof pose) => window.__hp.setPoseFov(x!.position, x!.yaw, x!.pitch, x!.hfovDeg), pose);
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 30 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  const who = (await page.evaluate(() => window.__hpCrowdWho())) as { id: string; bg: boolean; body: string; clip: string; t: number; near: boolean; mirror: boolean; head: number[]; pelvis: number[]; feet: number[]; d: number }[];
  const inView = who.filter((m) => m.head[2] < 1 && m.head[0] > -0.05 && m.head[0] < 1.05 && m.head[1] > -0.2 && m.head[1] < 1.2).sort((a, b) => a.d - b.d);
  writeFileSync(resolve(outDir, `${name}.who.json`), JSON.stringify({ name, state, tSec, seed, men: inView }, null, 1) + "\n");
  // crowd r29: --bones also writes the near men's head and hand joints as drawn (world, crowd.ts whoBones), to check
  // the build's posing (check_workers.check_scene) against the runtime
  if (process.argv.includes("--bones")) writeFileSync(resolve(outDir, `${name}.bones.json`), JSON.stringify(await page.evaluate(() => window.__hpCrowdBones()), null, 1) + "\n");
  // labels over the canvas
  await page.evaluate((rows: typeof inView) => {
    const c = document.querySelector("canvas#world").getBoundingClientRect();
    for (const m of rows) {
      const d = document.createElement("div");
      d.textContent = `${m.id} ${m.body} ${m.clip.replace(/^(place|fasten)\./, "")} ${m.t.toFixed(1)}${m.mirror ? " M" : ""}`;
      d.style.cssText = `position:fixed;left:${c.left + m.head[0] * c.width}px;top:${c.top + m.head[1] * c.height - 14}px;font:11px monospace;color:#ff0;background:rgba(0,0,0,.55);padding:0 2px;z-index:99999;pointer-events:none;white-space:nowrap`;
      document.body.appendChild(d);
      const p = document.createElement("div");
      p.style.cssText = `position:fixed;left:${c.left + m.pelvis[0] * c.width - 3}px;top:${c.top + m.pelvis[1] * c.height - 3}px;width:6px;height:6px;background:#f0f;z-index:99999;pointer-events:none`;
      document.body.appendChild(p);
    }
  }, inView);
  await page.screenshot({ path: resolve(outDir, `${name}.who.png`) });
  const pick = arg("pick");
  if (pick) {
    const [px, py] = pick.split(",").map(Number);
    const near = inView.map((m) => ({ m, e: Math.min(Math.hypot(m.head[0] - px, m.head[1] - py), Math.hypot(m.pelvis[0] - px, m.pelvis[1] - py)) })).sort((a, b) => a.e - b.e).slice(0, 5);
    for (const { m, e } of near) console.log(`${e.toFixed(3)}  ${m.id} ${m.bg ? "bg" : "sim"} ${m.body} ${m.clip} t=${m.t} ${m.near ? "near" : "far"}${m.mirror ? " mirrored" : ""} d=${m.d} head ${m.head.slice(0, 2)} pelvis ${m.pelvis.slice(0, 2)}`);
  }
  console.log(resolve(outDir, `${name}.who.json`), inView.length, "men in view");
} finally {
  await browser.close();
  await served.close();
}
