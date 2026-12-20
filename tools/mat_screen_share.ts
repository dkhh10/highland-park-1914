// Materials diagnostic (mat-scanned, D208 ruling 4): share of the frame each material covers in the eight
// scored views and some tour waypoints. Opens each view exactly as scorer/ui/render.ts does (state, seed 1,
// t, tier high, matched camera or waypoint pose), casts a regular grid of rays (World.lightPoints pick:
// first opaque surface of env, machinery, units and men; dressing, background layer and transparent
// surfaces are not pickable and count as "none") and maps each glTF material name to its library slot
// (aliases resolved as world/src/materials/library.ts resolveMaterial does).
//
//   npx tsx tools/mat_screen_share.ts [--skip-build] [--grid 96x64] [--t 1800] [--json build/mat_share.json] [R001:A ... W04 ...]
//
// Diagnostic only; nothing reads its output.
declare const window: any;

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { plantToWorld } from "../world/src/frame";
import { loadLibrary, resolveMaterial } from "../world/src/materials/library";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const [GX, GY] = (opt("--grid", "96x64") as string).split("x").map(Number);
const tSec = Number(opt("--t", "1800"));
let views = args.filter((a, i) => /^(R\d+:[AB]|W\d+)$/.test(a) && !String(args[i - 1]).startsWith("--"));
if (!views.length) views = ["R001:A", "R002:B", "R003:B", "R004:B", "R108:A", "R110:B", "R111:B", "R112:B", "W04", "W06", "W08"];
const lib = loadLibrary(JSON.parse(readFileSync(resolve(REPO, "world/materials/library.json"), "utf8")));
const tour = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")).waypoints as { id: string; state: "A" | "B"; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number }[];

const slotOf = (m: string | null): string => {
  if (!m) return "none";
  const r = resolveMaterial(lib, m);
  if (!r) return `unbound:${m.replace(/\.\d{3}$/, "")}`;
  return r.kind === "slot" ? r.slot.id : `factor:${r.factor.id}`;
};

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: Record<string, { state: string; slots: Record<string, number>; names: Record<string, number>; medDist: Record<string, number> }> = {};
try {
  for (const v of views) {
    let state: "A" | "B", width: number, height: number, camera: string | null = null, pose: { position: number[]; yaw: number; pitch: number; hfovDeg: number } | null = null;
    if (v.startsWith("R")) {
      const [c, s] = v.split(":");
      camera = c; state = s as "A" | "B";
      const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${c}.json`), "utf8"));
      width = 960; height = Math.round(width / (cf.sensorAspect ?? 1.5));
    } else {
      const w = tour.find((x) => x.id === v)!;
      state = w.state; width = 960; height = 540;
      const p = plantToWorld(w.position), t = plantToWorld(w.target);
      const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
      pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
    }
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: String(tSec), tier: "high", render: "1" });
    if (camera) q.set("matched", camera);
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
    await page.waitForFunction((t: number) => window.__hp.simNow() >= t, tSec * 1000, { timeout: 180000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    if (pose) await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 10 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    const picks: [number, number][] = [];
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) picks.push([(i + 0.5) / GX, (j + 0.5) / GY]);
    const hits = (await page.evaluate((p: [number, number][]) => window.__hp.lightPoints({ pick: p }), picks)) as { material: string | null; distance: number | null }[];
    const slots: Record<string, number> = {}, names: Record<string, number> = {}, dists: Record<string, number[]> = {};
    for (const h of hits) {
      const s = slotOf(h.material);
      slots[s] = (slots[s] ?? 0) + 1 / hits.length;
      const n = h.material ?? "none";
      names[n] = (names[n] ?? 0) + 1 / hits.length;
      if (h.distance !== null) (dists[s] ??= []).push(h.distance);
    }
    const medDist: Record<string, number> = {};
    for (const [s, d] of Object.entries(dists)) { d.sort((a, b) => a - b); medDist[s] = d[Math.floor(d.length / 2)]; }
    out[v] = { state, slots, names, medDist };
    const jsNow = opt("--json", null);
    if (jsNow) { mkdirSync(dirname(resolve(REPO, jsNow)), { recursive: true }); writeFileSync(resolve(REPO, jsNow), JSON.stringify(out, null, 1) + "\n"); }
    console.log(`${v} (${state})`);
    for (const [s, f] of Object.entries(slots).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${(100 * f).toFixed(1).padStart(5)}%  ${medDist[s] !== undefined ? medDist[s].toFixed(1).padStart(5) + " m" : "     -"}  ${s}`);
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
const js = opt("--json", null);
if (js) { mkdirSync(dirname(resolve(REPO, js)), { recursive: true }); writeFileSync(resolve(REPO, js), JSON.stringify(out, null, 1) + "\n"); }
