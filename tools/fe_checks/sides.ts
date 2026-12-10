// Frontend check (defect pass 2026-12-10, item 5): State B men on both sides of the chain (D022).
// In the running viewer (State B, paused after the warm-up), for every simulated man:
//   facing   his forward (yaw as drawn) points at the chain centreline from his side;
//   side     his root is on his station's side (sceneInfo.placements side, lateral);
//   stock    the troughs bound to his station's stock buffers stand on his side (layout, reported);
//   pick     a click at his screen position (camera from above) selects him in the inspector;
//   station  a click on the station's KPI heat bar selects his station, and the inspector shows it.
// Renders from above, from the south side and from the north side, heatmap on, go to --out.
//
//   npx tsx tools/fe_checks/sides.ts [--skip-build] [--renderer webgl2] [--out renders/dev/fe/pass_defects/sides]
//
// Prints JSON; exit 1 on a runtime failure (facing, side, pick, station). Stock-side findings are
// layout facts for the layout owner and do not fail the run.

declare const window: any;

import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome } from "../../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const renderer = opt("--renderer");
const outDir = opt("--out");
const W = 1600;
/** Camera height for the view from above (m): under the roof trusses of the bay. */
const ABOVE_M = 4.5;
const H = 900;

interface Pl { id: string; station: string; stationAlong: number; along: number; side: 1 | -1; lateral: number; xz: [number, number]; yaw: number; state: string }
interface Tr { id: string; start: number[]; dir: number[]; side: number[]; lengthM: number }

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
let result: Record<string, unknown> = {};
let ok = true;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1" });
  if (renderer) q.set("renderer", renderer);
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  if (await page.evaluate(() => window.__hp.getState().time.running)) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => window.__hp.whenIdle());
  const sc = (await page.evaluate(() => {
    const s = window.__hp.scene();
    return { placements: s.placements, transports: s.transports, stocks: s.stocks };
  })) as { placements: Pl[]; transports: Tr[]; stocks: { troughs: { prop: string; buffers: string[]; xz: [number, number] | null }[] } | null };
  const t = sc.transports[0];
  const lateralOf = (x: number, z: number) => (x - t.start[0]) * t.side[0] + (z - t.start[2]) * t.side[2];
  const alongOf = (x: number, z: number) => (x - t.start[0]) * t.dir[0] + (z - t.start[2]) * t.dir[2];
  // Facing and side (runtime).
  const men = sc.placements.map((p) => {
    const lat = lateralOf(p.xz[0], p.xz[1]);
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    // Towards the centreline at his own along: minus his lateral offset along the side vector.
    const tx = -Math.sign(lat) * t.side[0];
    const tz = -Math.sign(lat) * t.side[2];
    const facingDot = +(fx * tx + fz * tz).toFixed(3);
    const sideOk = Math.sign(lat) === p.side && Math.abs(Math.abs(lat) - Math.abs(p.lateral)) < 0.05;
    // Troughs bound to a stock buffer of his station (buffer ids carry the station id).
    const st = p.station.split(".").pop()!;
    const troughs = (sc.stocks?.troughs ?? []).filter((x) => x.buffers.some((b) => b.split(".").includes(st)) && x.xz);
    const troughSides = troughs.map((x) => ({ prop: x.prop, side: Math.sign(lateralOf(x.xz![0], x.xz![1])), lateralM: +lateralOf(x.xz![0], x.xz![1]).toFixed(3), alongM: +alongOf(x.xz![0], x.xz![1]).toFixed(3) }));
    return { id: p.id, station: p.station, side: p.side, lateralM: +lat.toFixed(3), facingDot, facingOk: facingDot > 0.99, sideOk, troughs: troughSides, troughOnHisSide: troughSides.length ? troughSides.every((x) => x.side === p.side) : null };
  });
  // Pick from above: camera 4.5 m over the line's middle (below the roof trusses), looking straight
  // down, interface hidden (U) so no panel covers a man.
  const mid = [t.start[0] + t.dir[0] * t.lengthM / 2, t.start[2] + t.dir[2] * t.lengthM / 2];
  const yawAlong = Math.atan2(-t.side[0], -t.side[2]); // looking along -side: line runs left-right on screen
  await page.evaluate(([p, y]: [number[], number]) => window.__hp.teleport(p, y, -1.5533), [[mid[0], ABOVE_M, mid[1]], yawAlong] as [number[], number]);
  await page.keyboard.press("u");
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  const picks: { id: string; side: number; screen: [number, number] | null; selected: string | null; ok: boolean }[] = [];
  for (const m of men) {
    // Over the line centre at his along, so both sides of the line are in view around him.
    const pl = sc.placements.find((x) => x.id === m.id)!;
    const c = [t.start[0] + t.dir[0] * pl.along, t.start[2] + t.dir[2] * pl.along];
    await page.evaluate(([p, y]: [number[], number]) => window.__hp.teleport(p, y, -1.5533), [[c[0], ABOVE_M, c[1]], yawAlong] as [number[], number]);
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 3 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    const scr = (await page.evaluate((id: string) => window.__hp.screenOf("worker", id), m.id)) as [number, number] | null;
    let selected: string | null = null;
    if (scr && scr[0] > 0 && scr[0] < W && scr[1] > 0 && scr[1] < H) {
      await page.mouse.click(scr[0], scr[1]);
      await page.evaluate(() => window.__hp.whenIdle());
      const sel = await page.evaluate(() => window.__hp.getState().selection);
      selected = sel ? `${sel.kind}:${sel.id}` : null;
    }
    picks.push({ id: m.id, side: m.side, screen: scr, selected, ok: selected === `worker:${m.id}` });
  }
  await page.keyboard.press("u");
  // Station selection through the KPI heat bars; the inspector names the station.
  const stations = [...new Set(men.map((m) => m.station))];
  const stationPicks: { station: string; side: number; inspector: string | null; ok: boolean }[] = [];
  for (const s of stations) {
    const bar = page.locator(`[data-testid="kpi-station-${s}"]`);
    let insp: string | null = null;
    if (await bar.count()) {
      await bar.click();
      await page.evaluate(() => window.__hp.whenIdle());
      const sel = await page.evaluate(() => window.__hp.getState().selection);
      insp = sel ? `${sel.kind}:${sel.id}` : null;
    }
    stationPicks.push({ station: s, side: men.find((m) => m.station === s)!.side, inspector: insp, ok: insp === `station:${s}` });
  }
  // Renders: above, side +1 and side -1 (eye height 1.65 m, 7 m off the line), heatmap on.
  const shots: string[] = [];
  if (outDir) {
    mkdirSync(outDir, { recursive: true });
    await page.evaluate(() => window.__hp.pick("station", "none"));
    await page.keyboard.press("Escape");
    await page.selectOption('[data-testid="overlay-heatmap"]', "utilisation").catch(() => undefined);
    await page.keyboard.press("u");
    const views: [string, number[], number, number][] = [
      ["above", [mid[0], ABOVE_M, mid[1]], yawAlong, -1.5533],
      ["side_plus", [mid[0] + t.side[0] * 7, 1.65, mid[1] + t.side[2] * 7], Math.atan2(t.side[0], t.side[2]), -0.12],
      ["side_minus", [mid[0] - t.side[0] * 7, 1.65, mid[1] - t.side[2] * 7], Math.atan2(-t.side[0], -t.side[2]), -0.12],
    ];
    for (const [name, p, y, pi] of views) {
      await page.evaluate(([pp, yy, ppi]: [number[], number, number]) => window.__hp.teleport(pp, yy, ppi), [p, y, pi] as [number[], number, number]);
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const f = resolve(outDir, `stateB_sides_${name}.png`);
      writeFileSync(f, await page.screenshot({ type: "png" }));
      shots.push(f);
    }
  }
  const runtimeFail = men.filter((m) => !m.facingOk || !m.sideOk).length + picks.filter((p) => !p.ok).length + stationPicks.filter((p) => !p.ok).length;
  ok = runtimeFail === 0;
  const bySide = (s: number) => men.filter((m) => m.side === s).length;
  result = {
    check: "sides", browser: how, renderer: renderer ?? "default", transport: { id: t.id, side: t.side, dir: t.dir }, men: men.length, menSidePlus: bySide(1), menSideMinus: bySide(-1),
    facingFailures: men.filter((m) => !m.facingOk).map((m) => m.id), sideFailures: men.filter((m) => !m.sideOk).map((m) => m.id),
    pickFailures: picks.filter((p) => !p.ok), stationFailures: stationPicks.filter((p) => !p.ok),
    layoutFindings: men.filter((m) => m.troughOnHisSide === false).map((m) => ({ id: m.id, station: m.station, side: m.side, troughs: m.troughs })),
    menWithoutBoundTrough: men.filter((m) => m.troughOnHisSide === null).map((m) => m.station),
    pass: ok, perMan: men, picks, stationPicks, shots,
  };
} finally {
  await browser.close();
  await served.close();
}
console.log(JSON.stringify(result, null, 1));
process.exit(ok ? 0 : 1);
