// Light pass 34: world position, yaw and body of the nearest drawn men of a matched view (crowd's
// __hpCrowdWho under ?diag=who), for the path trace's proxy man. Same seed, time and tier as rt34.ts.
//   npx tsx renders/dev/light/pass34/scripts/who34.ts --cam R111 --state B [--skip-build]
// Writes build/p34/rt/<cam>.who.json (the five nearest men in view).
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../../../../scorer/ui/harness";

const arg = (n: string, d: string | null = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const cam = arg("cam") as string;
const state = (arg("state", "B") as string).toUpperCase();
const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
const width = 1280, height = Math.round(width / (cf.sensorAspect ?? 1.5));
const outDir = resolve(REPO, "build/p34/rt");
mkdirSync(outDir, { recursive: true });
const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "who", matched: cam });
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 30 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  const who = (await page.evaluate(() => window.__hpCrowdWho())) as any[];
  const inView = who.filter((m) => m.pelvis[2] < 1 && m.pelvis[0] > -0.1 && m.pelvis[0] < 1.1 && m.pelvis[1] > -0.2 && m.pelvis[1] < 1.3).sort((a, b) => a.d - b.d).slice(0, 5);
  const pose = await page.evaluate(() => window.__hp.cameraPose());
  writeFileSync(resolve(outDir, `${cam}.who.json`), JSON.stringify({ cam, state, pose, men: inView }, null, 1) + "\n");
  console.log("who34", cam, JSON.stringify(inView.map((m) => ({ id: m.id, body: m.body, pos: m.pos, yaw: m.yaw, d: m.d, pelvis: m.pelvis }))));
} finally {
  await browser.close();
  await served.close();
}
