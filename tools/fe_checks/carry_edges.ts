// Frontend check (defect pass 2026-12-10, item 3): a carried flywheel (D021) is drawn exactly
// once in every frame across the pick and place boundaries of the four end stations (State A
// first and last, State B first and last), with the camera near (near rig, plain prop meshes) and
// far (far crowd, instanced prop at the prop joint). Each frame reads sceneInfo().carried, whose
// `drawn` counts the unit on the stock / line / rack plus in the hand as the crowd drew it.
//
//   npx tsx tools/fe_checks/carry_edges.ts [--skip-build] [--renderer webgl2] [--seconds 70] [--episodes 2] [--states A,B] [--cameras near,far]
//
// Prints JSON; exit 1 when a frame draws a carried unit zero or two times, or when a case saw no
// pick or no place (it would prove nothing).

declare const window: any;

import { buildAndServe, launchChrome } from "../../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const renderer = opt("--renderer");
const seconds = Number(opt("--seconds") ?? 70);
const episodes = Number(opt("--episodes") ?? 2);

interface Rec { sim: number; frame: number; c: { unit: number; where: string; hand: string | null; drawn: number; clip: string; t: number }[] }

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
const cases: Record<string, unknown>[] = [];
let ok = true;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  for (const state of (opt("--states") ?? "A,B").split(",")) {
    const q = new URLSearchParams({ state, slice: "magneto", seed: "1" });
    if (renderer) q.set("renderer", renderer);
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.selectOption('[data-testid="time-speed"]', "1");
    if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
    const geo = await page.evaluate(() => {
      const s = window.__hp.scene();
      return { transports: s.transports, stationAlong: s.stationAlong, placements: s.placements };
    });
    // End stations: first and last along each line.
    const st = Object.entries(geo.stationAlong as Record<string, number>).sort((a, b) => a[1] - b[1]);
    const ends = [st[0][0], st[st.length - 1][0]];
    for (const station of ends) {
      const pl = (geo.placements as { id: string; station: string }[]).find((p) => p.station === station);
      if (!pl) {
        cases.push({ state, station, error: "no man placed at this station" });
        ok = false;
        continue;
      }
      const t = geo.transports[0] as { start: number[]; dir: number[]; side: number[] };
      const along = (geo.stationAlong as Record<string, number>)[station];
      const p = [t.start[0] + t.dir[0] * along, 0, t.start[2] + t.dir[2] * along];
      for (const dist of (opt("--cameras") ?? "near,far").split(",") as ("near" | "far")[]) {
        const off = dist === "near" ? 3.0 : 26;
        // On the line's side 1, looking at the station across the line (yaw as World.defaultPose).
        const pos: [number, number, number] = [p[0] + t.side[0] * off, dist === "near" ? 1.7 : 5, p[2] + t.side[2] * off];
        const dx = p[0] - pos[0];
        const dz = p[2] - pos[2];
        await page.evaluate(([ps, y, pi]: [number[], number, number]) => window.__hp.teleport(ps, y, pi), [pos, Math.atan2(-dx, -dz), -Math.atan2(pos[1] - 0.9, Math.hypot(dx, dz))] as [number[], number, number]);
        // A string, not a function: tsx would wrap the named inner callback in __name, which the page lacks.
        const recs = (await page.evaluate(`new Promise((done) => {
          const worker = ${JSON.stringify(pl.id)}, ms = ${seconds * 1000}, want = ${episodes};
          const out = [];
          const t0 = performance.now();
          let places = 0;
          let last = "";
          const f = () => {
            const s = window.__hp.scene();
            const c = s.carried.filter((x) => x.worker === worker).map((x) => ({ unit: x.unit, where: x.where, hand: x.hand, drawn: x.drawn, clip: x.clip, t: x.t }));
            out.push({ sim: window.__hp.simNow(), frame: window.__hp.health().frames, c });
            const w = c.length ? c[0].where : "";
            if (last === "hands" && w !== "hands") places++;
            last = w;
            if (performance.now() - t0 > ms || places >= want) done(out);
            else requestAnimationFrame(f);
          };
          requestAnimationFrame(f);
        })`)) as Rec[];
        const bad = recs.filter((r) => r.c.some((x) => x.drawn !== 1));
        const seq = recs.map((r) => (r.c[0] ? r.c[0].where : "-"));
        const trans: Record<string, number> = {};
        for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1]) trans[`${seq[i - 1]}>${seq[i]}`] = (trans[`${seq[i - 1]}>${seq[i]}`] ?? 0) + 1;
        const picks = Object.entries(trans).filter(([k]) => k.endsWith(">hands")).reduce((a, [, n]) => a + n, 0);
        const places = Object.entries(trans).filter(([k]) => k.startsWith("hands>")).reduce((a, [, n]) => a + n, 0);
        const hands = new Set(recs.flatMap((r) => r.c.filter((x) => x.where === "hands").map((x) => x.hand)));
        const frames = recs.length ? recs[recs.length - 1].frame - recs[0].frame + 1 : 0;
        const pass = bad.length === 0 && picks > 0 && places > 0;
        if (!pass) ok = false;
        // Frames around each boundary (two before, two after), for the record.
        const edges: unknown[] = [];
        for (let i = 1; i < seq.length && edges.length < 24; i++) if (seq[i] !== seq[i - 1]) for (let k = Math.max(0, i - 2); k <= Math.min(seq.length - 1, i + 1); k++) edges.push({ i: k, sim: recs[k].sim, ...(recs[k].c[0] ?? { where: "-" }) });
        cases.push({ state, station, worker: pl.id, camera: dist, samples: recs.length, framesSpanned: frames, transitions: trans, picks, places, handDrawnAs: [...hands], badFrames: bad.length, firstBad: bad.slice(0, 6), edges, pass });
        console.error(`${state} ${station} ${dist}: ${recs.length} samples over ${frames} frames, picks ${picks}, places ${places}, hand ${[...hands].join("/")}, bad ${bad.length}`);
      }
    }
  }
} finally {
  await browser.close();
  await served.close();
}
console.log(JSON.stringify({ check: "carry_edges", browser: how, renderer: renderer ?? "default", pass: ok, cases }, null, 1));
process.exit(ok ? 0 : 1);
