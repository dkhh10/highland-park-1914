// Bake 17: positions of the men the runtime draws at the default staffing (seed 1, t = 1800 s) per
// state, for the proxy men of the per-state probe bake. Reads crowd.who (World debug list) on the DEV
// server. Writes world/lighting/probe_men.json (bake input; tool-written).
//   npx tsx build/bake17/men_dump.ts --url http://127.0.0.1:5495/
declare const window: any;
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launchChrome, REPO } from "../../scorer/ui/harness";

const arg = (n: string, d: string | null = null) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const url = arg("url", "http://127.0.0.1:5495/")!;
const T = 1800;
const out: Record<string, unknown> = {
  schema: "probe-men/0.1",
  how: `the men World draws at the default scenario of each state (slice magneto, seed 1, t = ${T} s, tier high), from crowd.who; plant feet (X east, Y north), yaw = runtime yaw (rad, world). Line men only (bg = false); men on walk or carry clips are excluded (not at a station). Written by build/bake17/men_dump.ts.`,
  t_s: T, seed: 1, states: {} as Record<string, unknown>,
};
const { browser } = await launchChrome();
try {
  for (const state of ["A", "B"]) {
    const page = await browser.newPage({ viewport: { width: 800, height: 533 }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => console.error("pageerror", e.message));
    await page.addInitScript("window.__name = (f) => f;");
    const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: String(T), tier: "high", render: "1", matched: state === "A" ? "R001" : "R004" });
    await page.goto(`${url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 300000 });
    await page.waitForFunction((tt: number) => window.__hp.simNow() >= tt, T * 1000, { timeout: 300000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    // every body loaded: no man held back (crowd.ts: held until his body is ready)
    await page.waitForFunction(() => { const s = window.__hpWorld.crowd.stats; return s && s.held === 0 && s.backgroundPending === 0; }, null, { timeout: 300000, polling: 250 });
    await page.evaluate(() => { window.__hpWorld.crowd.who = []; });
    await page.evaluate(`new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
    const who = await page.evaluate(() => window.__hpWorld.crowd.who);
    const all = who as { id: string; bg: boolean; clip: string; pos: number[]; yaw: number }[];
    const men = all.filter((w) => !w.bg && !/^(walk|carry)\./.test(w.clip)).map((w) => ({ id: w.id, clip: w.clip, X: +(w.pos[0] / 0.3048).toFixed(3), Y: +(-w.pos[2] / 0.3048).toFixed(3), Z: +(w.pos[1] / 0.3048).toFixed(3), yaw: w.yaw }));
    (out.states as Record<string, unknown>)[state] = { men, excluded: all.filter((w) => !w.bg && /^(walk|carry)\./.test(w.clip)).map((w) => ({ id: w.id, clip: w.clip })), background: all.filter((w) => w.bg).length };
    console.log(state, "men", men.length, "excluded", all.filter((w) => !w.bg).length - men.length, "bg", all.filter((w) => w.bg).length);
    await page.close();
  }
} finally {
  await browser.close();
}
writeFileSync(resolve(REPO, "world/lighting/probe_men.json"), JSON.stringify(out, null, 1) + "\n");
