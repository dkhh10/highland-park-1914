// D021 renders (dev aid, not a scorer check): the opening view of State A (tour W01) and State B
// (R003) at load, the four carry moments (A01, A29, B01, B14 with the flywheel in the hands) and
// a starved man with the inspector open. Run from the repo root:
//   npx tsx renders/dev/fe/d021/d021_shots.mts "$PWD" [--skip-build]
// Carry times: the first moment after the warm-up shift (seed 1) at which the man is in the
// middle of the clip's propVisible window (computed headless with the viewer's own chooseClip).

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import os from "node:os";

const ROOT = process.argv[2];
const { buildAndServe, launchChrome } = await import(resolve(ROOT, "scorer/ui/harness.ts"));
const { plantToWorld } = await import(resolve(ROOT, "world/src/frame.ts"));
const { createSim, warmupMs } = await import(resolve(ROOT, "sim/src/index.ts"));
const { loadScenarioFiles } = await import(resolve(ROOT, "sim/node/files.ts"));
const { chooseClip } = await import(resolve(ROOT, "world/src/workerAnim.ts"));
const { carryPhase } = await import(resolve(ROOT, "world/src/carry.ts"));
const OUT = resolve(ROOT, "renders/dev/fe/d021");
mkdirSync(OUT, { recursive: true });
const log: Record<string, unknown> = { machineLoad1Start: os.loadavg()[0] };
const note = (k: string, v: unknown) => {
  console.log(k, JSON.stringify(v));
  log[k] = v;
};

type Page = import("playwright-core").Page;
declare const window: any;

// ---- carry moments, headless
const ANIM = JSON.parse(readFileSync(resolve(ROOT, "world/layout/anim_map.json"), "utf8"));
const CAT = JSON.parse(readFileSync(resolve(ROOT, "assets/char/char.worker.anim.json"), "utf8"));
const moments: { state: "A" | "B"; worker: string; tMs: number; unit: number; clip: string; clipT: number }[] = [];
for (const [state, id, men] of [["A", "magneto_A", ["w1", "w29"]], ["B", "magneto_B", ["w1", "w14"]]] as const) {
  const f = loadScenarioFiles(id, resolve(ROOT, "sim/scenarios"), resolve(ROOT, "sim/params"));
  const sim = createSim(f.scenario, f.tables, { seed: 1 });
  const warm = warmupMs(sim.shiftMs);
  sim.step(warm);
  const want = new Set<string>(men);
  for (let T = warm; want.size && T < warm + 3600000; T += 100) {
    sim.step(T);
    for (const w of sim.view().workers) {
      if (!want.has(w.id) || w.state !== "working" || !w.op) continue;
      const c = chooseClip({ id: w.id, state: w.state, op: w.op, transport: w.transport }, T, "clip", 0, ANIM, CAT);
      const ph = carryPhase(c, CAT, "clip");
      if (!ph || ph.where !== "hands") continue;
      const win = CAT.clips[c.clip].propVisible[0];
      if (Math.abs(ph.t - (win[0] + win[1]) / 2) > 0.15) continue;
      moments.push({ state, worker: w.id, tMs: T, unit: w.unit!, clip: c.clip, clipT: ph.t });
      want.delete(w.id);
    }
  }
}
note("moments", moments);

const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();

async function settle(page: Page) {
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 300000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 }).catch(() => undefined);
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
}

function poseOf(c: { position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number }) {
  const p = plantToWorld(c.position);
  const t = plantToWorld(c.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  return { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: c.hfov_deg };
}

try {
  const only = process.argv.includes("--only-starved");
  // ---- 1. Opening views at load (no t: the default warm start)
  const tour = JSON.parse(readFileSync(resolve(ROOT, "world/cameras/tour.json"), "utf8"));
  if (!only) for (const [name, q, pose] of [
    ["open_A_W01", "state=A&slice=magneto&seed=1&tier=high&render=1", poseOf(tour.waypoints.find((w: { id: string }) => w.id === "W01"))],
    ["open_B_R003", "state=B&slice=magneto&seed=1&tier=high&render=1&matched=R003", null],
  ] as const) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    const t0 = Date.now();
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready", null, { timeout: 300000 });
    const wallToReady = Date.now() - t0;
    const st = await page.evaluate(() => ({ time: window.__hp.getState().time, timing: window.__hp.timing() }));
    if (pose) await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
    await settle(page);
    const scene = await page.evaluate(() => window.__hp.scene());
    const states = await page.evaluate(() => window.__hp.getState());
    writeFileSync(`${OUT}/${name}.png`, await page.locator("canvas#world").screenshot({ type: "png" }));
    note(name, { wallToReadyMs: wallToReady, start: st.time.start, clock: st.time.clock, simMs: st.time.simMs, timing: st.timing, units: scene.units, workers: scene.workers, crowd: { near: scene.crowd.near, far: scene.crowd.far, background: scene.crowd.background, backgroundNear: scene.crowd.backgroundNear }, kpiReport: states.kpi.report ? "present" : "none", load1: os.loadavg()[0] });
    await page.close();
  }

  // ---- 2. Carry moments
  if (!only) for (const m of moments) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(`${served.url}?state=${m.state}&slice=magneto&seed=1&tier=high&render=1&t=${(m.tMs / 1000).toFixed(3)}`);
    await page.waitForFunction((t: number) => window.__hp?.getState().load.phase === "ready" && window.__hp.simNow() >= t, m.tMs, { timeout: 300000 });
    const sc0 = await page.evaluate(() => window.__hp.scene());
    const st = sc0.stationAlong as Record<string, number>;
    const tr = sc0.transports[0];
    const pl = (sc0.placements as { id: string; station: string; along: number }[]).find((p) => p.id === m.worker)!;
    const along = pl.along;
    for (const side of [1, -1]) {
      // From his side of the line, 2.6 m off the axis and 1.4 m downstream, looking at his hands.
      const at = (a: number, lat: number, y: number) => [tr.start[0] + tr.dir[0] * a + tr.side[0] * lat, y, tr.start[2] + tr.dir[2] * a + tr.side[2] * lat];
      const cam = at(along + 1.4, side * 2.6, 1.75);
      const look = at(along, side * 0.45, 1.0);
      const dx = look[0] - cam[0], dy = look[1] - cam[1], dz = look[2] - cam[2];
      await page.evaluate((x: any) => window.__hp.setPoseFov(x.p, x.yaw, x.pitch, 55), { p: cam, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) });
      await settle(page);
      const sc = await page.evaluate(() => window.__hp.scene());
      const name = `carry_${m.state}_${m.worker}_side${side > 0 ? "P" : "N"}`;
      writeFileSync(`${OUT}/${name}.png`, await page.locator("canvas#world").screenshot({ type: "png" }));
      const levels = await page.evaluate(() => window.__hp.getState().kpi.report?.stocks?.map((s: any) => [s.buffer, s.level]) ?? null);
      note(name, { simMs: await page.evaluate(() => window.__hp.simNow()), carried: sc.carried, units: sc.units, unitStages: sc.unitStages, stockDrawn: sc.stock, stockLevels: levels, station: pl.station, along, stationAlong: st[pl.station] });
    }
    await page.close();
  }

  // ---- 3. A starved man with the inspector open (State B, warm start, UI on)
  {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(`${served.url}?state=B&slice=magneto&seed=1&tier=high`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready", null, { timeout: 300000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    // Ten simulated minutes past the warm-up first (so the shares since warm-up exist), then one
    // minute at a time until a man of stations 7, 8, 3 or 4 is starved.
    for (let k = 0; k < 10; k++) {
      await page.click('[data-testid="time-step"]');
      await page.evaluate(() => window.__hp.whenIdle(60000));
    }
    let chosen: string | null = null;
    for (let k = 0; k < 30 && !chosen; k++) {
      for (const w of ["w7", "w8", "w3", "w4"]) {
        await page.evaluate((id: string) => window.__hp.pick("worker", id), w);
        await page.waitForTimeout(150);
        if (await page.$('[data-testid="inspector-why"][data-state="starved"]')) {
          chosen = w;
          break;
        }
      }
      if (!chosen) await page.click('[data-testid="time-step"]');
      await page.evaluate(() => window.__hp.whenIdle(60000));
    }
    const sc = (await page.evaluate(() => window.__hp.scene())) as any;
    const pl = sc.placements.find((p: any) => p.id === chosen);
    if (pl) {
      // Frame him from his side of the line (as the carry shots), 3 m off the axis and 2.4 m downstream.
      const tr = sc.transports[0];
      const at = (a: number, lat: number, y: number) => [tr.start[0] + tr.dir[0] * a + tr.side[0] * lat, y, tr.start[2] + tr.dir[2] * a + tr.side[2] * lat];
      const cam = at(pl.along + 2.4, 3.0, 1.8);
      const look = at(pl.along, 0.4, 1.1);
      const dx = look[0] - cam[0], dy = look[1] - cam[1], dz = look[2] - cam[2];
      await page.evaluate((x: any) => window.__hp.setPoseFov(x.p, x.yaw, x.pitch, 60), { p: cam, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) });
    }
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.waitForTimeout(1500);
    note("starved", { worker: chosen, placement: pl, why: await page.$eval('[data-testid="inspector-why"]', (e: any) => e.innerText).catch(() => null), clock: await page.$eval('[data-testid="time-clock"]', (e: any) => e.innerText) });
    await page.screenshot({ path: `${OUT}/starved_B_${chosen}_inspector.png` });
    await page.close();
  }
} finally {
  log.machineLoad1End = os.loadavg()[0];
  if (!process.argv.includes("--only-starved")) writeFileSync(`${OUT}/d021_shots.json`, JSON.stringify(log, null, 1) + "\n");
  await browser.close();
  await served.close();
}
