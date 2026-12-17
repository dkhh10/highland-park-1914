// Light pass 35a copy of renders/dev/light/pass34/scripts/fetch2.ts; only change: HP_URL instead of building; also dumps one program per stage that uses the haze.
// Light pass 32: texture fetches per compiled program (textureSample* and textureLoad calls in the
// WGSL of every fragment and vertex program, light_pass22.md section 2), after the first view at
// W04 and again after the sim has played at 1x with the camera moved through R004, R111, W02 and
// back (more programs compile). Also renderer.info draw calls at each pose with the sim playing.
//   npx tsx build/p33/fetch.ts <out.json> [--skip-build]       (run from the repo root to measure)
declare const window: any;
import { writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../../../../scorer/ui/harness";
import { plantToWorld } from "../../../../../world/src/frame";

const args = process.argv.slice(2);
const outFile = args[0];
const tour = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")).waypoints;
const poseOf = (id: string) => {
  const w = tour.find((x: any) => x.id === id);
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  return { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
};
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
const served = process.env.HP_URL ? { url: process.env.HP_URL, close: async () => {} } : await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: any = { repo: REPO };
const count = () => `(() => {
  const P = window.__hpDiagRenderer._pipelines.programs;
  const res = {};
  for (const st of ["fragment", "vertex"]) {
    const list = [];
    const m = P[st];
    const vals = m instanceof Map ? [...m.values()] : Object.values(m);
    for (const p of vals) {
      const code = p.code || "";
      const s = (code.match(/textureSample\\w*\\s*\\(/g) || []).length;
      const l = (code.match(/textureLoad\\s*\\(/g) || []).length;
      list.push({ samples: s, loads: l, len: code.length, name: p.name || "", exp: (code.match(/\\bexp\\s*\\(/g) || []).length, pow: (code.match(/\\bpow\\s*\\(/g) || []).length });
    }
    res[st] = list;
  }
  return res;
})()`;
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", t: "1800", tier: "high", diag: "perf" });
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), poseOf("W04"));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.evaluate(frames(30));
  out.firstView = await page.evaluate(count());
  out.playing = [];
  for (const id of ["W04", "W02", "W05", "W08", "W04"]) {
    await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), poseOf(id));
    await page.evaluate(frames(60));
    const info = await page.evaluate(() => { const r = window.__hpDiagRenderer; const i = r.info; return { calls: i.render.calls, triangles: i.render.triangles, frameCalls: i.render.frameCalls ?? null, memory: JSON.parse(JSON.stringify(i.memory ?? {})), compute: { calls: i.compute?.calls ?? null }, sim: window.__hp.simNow(), running: window.__hp.getState().running ?? null }; });
    out.playing.push({ id, ...info });
  }
  out.afterPlay = await page.evaluate(count());
  out.codes = await page.evaluate(`(() => { const P = window.__hpDiagRenderer._pipelines.programs.fragment; const vals = P instanceof Map ? [...P.values()] : Object.values(P); return vals.map((p) => p.code || ""); })()`);
} finally {
  await browser.close();
  await served.close();
}
const summ = (l: any[]) => ({ programs: l.length, samples: l.reduce((a, p) => a + p.samples, 0), loads: l.reduce((a, p) => a + p.loads, 0), maxSamples: Math.max(...l.map((p) => p.samples)), hist: l.map((p) => p.samples).sort((a, b) => a - b).join(",") });
out.summary = { firstView: { fragment: summ(out.firstView.fragment), vertex: summ(out.firstView.vertex) }, afterPlay: { fragment: summ(out.afterPlay.fragment), vertex: summ(out.afterPlay.vertex) } };
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ summary: out.summary, playing: out.playing }, null, 1));
process.exit(0);
