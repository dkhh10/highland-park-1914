// Frontend check (fe-slice2-b): slice 2's John R room in the browser.
//  A. default load: nothing of the room is requested; the magneto wording is unchanged;
//  B. clicking a bare-frame, a mid-stage and a late-stage chassis selects the unit aimed at (the
//     click point is the stage asset's 'pick' socket, screenOf), each with a screenshot;
//  C. walking: door D through to the apron and back, the wall beside the door holds, a column holds;
//  D. slice 1's west-face sash: rendered with and without hiding it, from inside the room and from
//     the apron, pixel differences counted (the check behind item 6);
//  E. wording in the room: what-if buffer title, KPI tooltips, the State A notice.
// KPI figures and inspector live values are hidden in every screenshot (no chassis output figure).
//
//   npx tsx tools/fe_checks/johnr_slice2b.ts [--skip-build] [--out renders/dev/fe/slice2b]
//
// Prints JSON; exit 1 when a pick, walk or wording assertion fails.

declare const window: any;
declare const document: any;
declare const Image: any;

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { loadPlant } from "../../world/src/layout";
import { johnRDerived } from "../../world/src/johnR";
import { FT } from "../../world/src/chassisLayout";

const args = process.argv.slice(2);
const skipBuild = args.includes("--skip-build");
const oi = args.indexOf("--out");
const outDir = resolve(REPO, oi >= 0 ? args[oi + 1] : "renders/dev/fe/slice2b");
const W = 1600;
const H = 900;

const plantRaw = JSON.parse(readFileSync(resolve(REPO, "world/layout/plant.json"), "utf8"));
const d = johnRDerived(loadPlant(plantRaw), [JSON.parse(readFileSync(resolve(REPO, "sim/params/chassis_B.json"), "utf8"))]);
const w = (X: number, Y: number, y = 1.65): [number, number, number] => [X * FT, y, -Y * FT];
/** Rig yaw that looks from a to b (forward = (-sin yaw, 0, -cos yaw)). */
const yawTo = (a: number[], b: number[]) => Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));
const MASK = `.panel.kpi td, .panel.kpi .measuring, [data-testid^="inspector-live"] td, [data-testid="inspector-why"] { visibility: hidden !important; }`;

const MAGNETO_BUFFER_TITLE = "Buffer capacity (flywheel stock, troughs, trays, finished rack)";
const results: { name: string; ok: boolean; detail: unknown }[] = [];
const check = (name: string, ok: boolean, detail: unknown) => results.push({ name, ok, detail });

const served = await buildAndServe({ skipBuild });
const { browser, how } = await launchChrome();
mkdirSync(outDir, { recursive: true });
try {
  // ---------------------------------------------------------------- A. default load
  {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const urls: string[] = [];
    page.on("request", (r) => urls.push(r.url()));
    await page.goto(`${served.url}?state=B&slice=magneto&seed=1`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready", null, { timeout: 240000, polling: 100 });
    await page.waitForTimeout(4000);
    const room = urls.filter((u) => /johnR|johnr|chassis|radiator_platform|sim-chassis/i.test(u));
    const st = await page.evaluate(() => window.__hpArea.stats());
    check("A: default load requests nothing of the room", room.length === 0 && !st.loaded, { requests: urls.length, roomRequests: room, areaLoaded: st.loaded });
    const title = await page.textContent('[data-testid="whatif-buffer"] .ctl-title');
    const tip = await page.getAttribute('[data-testid="kpi-throughput-hour"]', "title");
    check("A: magneto wording unchanged", title === MAGNETO_BUFFER_TITLE && !!tip && tip.includes("Units = flywheel magnetos on this slice."), { title, tip });
    await page.close();
  }

  // ---------------------------------------------------------------- B. picking
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto(`${served.url}?state=B&slice=magneto&seed=1&area=johnR`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready", null, { timeout: 240000, polling: 100 });
  await page.addStyleTag({ content: MASK });
  await page.waitForFunction(() => {
    const s = window.__hpArea.stats();
    return s.active === "johnR" && s.area?.loaded && s.area.units > 0 && s.area.assetsLoaded >= 40 && window.__hpArea.view();
  }, null, { timeout: 240000, polling: 250 });
  const stableAssets = async () => {
    let last = -1;
    for (let i = 0; i < 40; i++) {
      const n = (await page.evaluate(() => window.__hpArea.stats().area.assetsLoaded)) as number;
      if (n === last) return n;
      last = n;
      await page.waitForTimeout(500);
    }
    return last;
  };
  const assetsLoaded = await stableAssets();
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  const frames = (n: number) => page.evaluate(`new Promise((ok) => { let k = 0; const f = () => (++k >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  const GROUPS: Record<string, (string | null)[]> = { frame: [null], mid: ["axles", "front_guards", "tank", "motor", "dash"], late: ["wheels", "radiator", "started"] };
  // wait (sim running) until a unit of every group is in the view, then pause
  let picked: Record<string, any> = {};
  for (let i = 0; i < 240; i++) {
    const units = (await page.evaluate(() => window.__hpArea.view()?.units ?? [])) as any[];
    picked = {};
    for (const [g, st] of Object.entries(GROUPS)) {
      const u = units.find((x) => st.includes(x.stage) && (g !== "mid" || x.place.kind === "transport") && (g !== "late" || x.place.kind === "transport"));
      if (u) picked[g] = u;
    }
    if (Object.keys(picked).length === 3) break;
    await page.waitForTimeout(500);
  }
  if ((await page.evaluate(() => window.__hp.getState().time.running)) as boolean) await page.click('[data-testid="time-play"]');
  await page.waitForTimeout(400);
  const after = (await page.evaluate(() => window.__hpArea.view()?.units ?? [])) as any[];
  for (const g of Object.keys(GROUPS)) {
    const u0 = picked[g];
    if (!u0) {
      check(`B: pick ${g}-stage unit`, false, "no such unit in the view within 2 min");
      continue;
    }
    const u = after.find((x) => x.id === u0.id) ?? u0;
    const pos = (await page.evaluate((id: number) => window.__hpArea.unitPos(id), u.id)) as number[] | null;
    if (!pos) {
      check(`B: pick ${g}-stage unit`, false, { id: u.id, why: "not placed" });
      continue;
    }
    // stand 1.6 m east (+x) and 2.2 m south (+z) of it at walk eye height, looking at it
    const eye: [number, number, number] = [pos[0] + 1.6, 1.65, pos[2] + 2.2];
    const yaw = yawTo(eye, pos);
    const pitch = Math.atan2(pos[1] + 0.3 - eye[1], Math.hypot(pos[0] - eye[0], pos[2] - eye[2]));
    await page.evaluate((a: any) => window.__hp.teleport(a.eye, a.yaw, a.pitch), { eye, yaw, pitch });
    await frames(6);
    const sp = (await page.evaluate((id: number) => window.__hpArea.screenOf("unit", String(id)), u.id)) as [number, number] | null;
    if (!sp) {
      check(`B: pick ${g}-stage unit`, false, { id: u.id, why: "no screen point" });
      continue;
    }
    await page.mouse.click(sp[0], sp[1]);
    await page.waitForTimeout(300);
    const sel = (await page.evaluate(() => window.__hp.getState().selection)) as { kind: string; id: string } | null;
    const ok = sel?.kind === "unit" && sel.id === String(u.id);
    check(`B: pick ${g}-stage unit`, ok, { aimed: u.id, stage: u.stage, place: u.place.kind, screen: sp.map((x) => Math.round(x)), selected: sel });
    await frames(4);
    // lit and in the albedo diagnosis view (the room is near-black lit at this time, see the overview shots)
    await page.screenshot({ path: resolve(outDir, `pick_${g}_stage.png`) });
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, albedo: true }));
    await frames(6);
    await page.screenshot({ path: resolve(outDir, `pick_${g}_stage_albedo.png`) });
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, albedo: false }));
    await page.click('[data-testid="inspector-close"]').catch(() => undefined);
  }

  // ---------------------------------------------------------------- E. wording in the room, State A notice
  {
    const title = await page.textContent('[data-testid="whatif-buffer"] .ctl-title');
    const tip = await page.getAttribute('[data-testid="kpi-throughput-hour"]', "title");
    const panels = (await page.evaluate(() => [...document.querySelectorAll(".panel")].map((e: any) => e.innerText + " " + [...e.querySelectorAll("[title]")].map((t: any) => t.title).join(" ")).join("\n"))) as string;
    const hits = [...new Set(panels.match(/[^\n.]*(flywheel|magneto|trough|tray)[^\n.]*/gi) ?? [])];
    check("E: room wording names no magneto stock", !!title && !/flywheel|trough|tray/i.test(title) && !!tip && tip.includes("Units = chassis") && hits.length === 0, { title, tip, magnetoWordsInPanels: hits });
    await page.click('[data-testid="state-switch"]');
    await page.waitForTimeout(400);
    const notes = (await page.evaluate(() => [...document.querySelectorAll('[data-testid="notices"] .notice')].map((e: any) => e.textContent))) as string[];
    const stillB = (await page.evaluate(() => window.__hp.getState().scenario.state)) as string;
    check("E: State A in the room: notice says why", notes.some((n) => /not settled/.test(n)) && stillB === "B", { notes, state: stillB });
  }

  // ---------------------------------------------------------------- C. walking
  {
    await page.selectOption('[data-testid="camera-mode"]', "walk");
    await page.evaluate(() => (document.activeElement as any)?.blur?.());
    const pose = () => page.evaluate(() => window.__hpArea.pose()) as Promise<{ position: number[]; walkArea: boolean; mode: string }>;
    const hold = async (keys: string[], ms: number) => {
      for (const k of keys) await page.keyboard.down(k);
      await page.waitForTimeout(ms);
      for (const k of [...keys].reverse()) await page.keyboard.up(k);
      await page.waitForTimeout(200);
    };
    const doorMid = (d.door.Y[0] + d.door.Y[1]) / 2;
    const facade = d.eastWallInner + d.eastWallThickness;
    const east = -Math.PI / 2;
    const west = Math.PI / 2;
    // through door D onto the apron
    await page.evaluate((a: any) => window.__hp.teleport(a.p, a.yaw, 0), { p: w(d.eastWallInner - 12, doorMid), yaw: east });
    await page.waitForTimeout(200);
    await hold(["Shift", "w"], 5000);
    const out = await pose();
    const outX = out.position[0] / FT;
    const activeOut = (await page.evaluate(() => window.__hpArea.active())) as string;
    check("C: through door D onto the apron", outX > facade + 2 && out.walkArea && out.mode === "walk" && activeOut === "johnR", { X: +outX.toFixed(2), facade, mode: out.mode, active: activeOut });
    await page.evaluate((a: any) => window.__hp.teleport(a.p, a.yaw, 0.05), { p: w(facade + 14, doorMid), yaw: west });
    await frames(6);
    await page.screenshot({ path: resolve(outDir, "door_d_from_apron.png") });
    await hold(["Shift", "w"], 5000);
    const back = await pose();
    check("C: back in through door D", back.position[0] / FT < d.eastWallInner - 2, { X: +(back.position[0] / FT).toFixed(2) });
    // beside the door the wall holds
    await page.evaluate((a: any) => window.__hp.teleport(a.p, a.yaw, 0), { p: w(d.eastWallInner - 12, d.door.Y[0] - 12), yaw: east });
    await page.waitForTimeout(200);
    await hold(["Shift", "w"], 5000);
    const wall = await pose();
    check("C: the east wall beside the door holds", wall.position[0] / FT < d.eastWallInner, { X: +(wall.position[0] / FT).toFixed(2), wallInner: d.eastWallInner });
    // a column holds: start 3 m south of a middle-row column, walk north into it
    const cx = d.rowsX[0];
    const cy = d.rowsY[Math.floor(d.rowsY.length / 2)];
    await page.evaluate((a: any) => window.__hp.teleport(a.p, 0, 0), { p: w(cx, cy - 10) });
    await page.waitForTimeout(200);
    await hold(["w"], 4000);
    const col = await pose();
    const cw = w(cx, cy);
    const dist = Math.hypot(col.position[0] - cw[0], col.position[2] - cw[2]);
    check("C: a column stops the walker", dist >= 0.62 && col.position[2] > cw[2], { distanceM: +dist.toFixed(3), southOfColumn: col.position[2] > cw[2] });
    await page.selectOption('[data-testid="camera-mode"]', "fly");
  }

  // ---------------------------------------------------------------- D. slice 1 west-face sash
  {
    const pngDiff = (a: Buffer, b: Buffer) =>
      page.evaluate(
        async ([da, db]: [string, string]) => {
          const [pa, pb] = (await Promise.all(
            [da, db].map(async (s) => {
              const img = new Image();
              img.src = `data:image/png;base64,${s}`;
              await img.decode();
              const cv = document.createElement("canvas");
              cv.width = img.width;
              cv.height = img.height;
              const ctx = cv.getContext("2d");
              ctx.drawImage(img, 0, 0);
              return ctx.getImageData(0, 0, img.width, img.height).data;
            }),
          )) as Uint8ClampedArray[];
          let over = 0;
          let max = 0;
          for (let i = 0; i < pa.length; i += 4) {
            const dd = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2]));
            if (dd > max) max = dd;
            if (dd > 6) over++;
          }
          return { max, over };
        },
        [a.toString("base64"), b.toString("base64")] as [string, string],
      ) as Promise<{ max: number; over: number }>;
    await page.evaluate(() => document.body.classList.add("render-mode"));
    const poses: { name: string; p: [number, number, number]; yaw: number; pitch: number }[] = [
      { name: "inside, west lining", p: w(760, 420), yaw: Math.PI / 2, pitch: 0.1 },
      { name: "inside, west lining, up", p: w(770, 420, 2.5), yaw: Math.PI / 2, pitch: 0.35 },
      { name: "inside, south-west", p: w(800, 300), yaw: Math.PI / 2 + 0.6, pitch: 0.15 },
      { name: "apron, up through the east sash", p: w(d.eastWallInner + d.eastWallThickness + 15, 613), yaw: Math.PI / 2, pitch: 0.45 },
      { name: "street, far, up", p: w(860, 500), yaw: Math.PI / 2 + 0.3, pitch: 0.5 },
    ];
    const rows: unknown[] = [];
    let anyVisible = false;
    for (const q of poses) {
      await page.evaluate((a: any) => window.__hp.teleport(a.p, a.yaw, a.pitch), q);
      await page.evaluate(() => window.__hpArea.westSash(false));
      await frames(10);
      const shown = await page.locator("canvas#world").screenshot({ type: "png" });
      await frames(4);
      const shown2 = await page.locator("canvas#world").screenshot({ type: "png" });
      await page.evaluate(() => window.__hpArea.westSash(true));
      await frames(10);
      const hidden = await page.locator("canvas#world").screenshot({ type: "png" });
      const noise = await pngDiff(shown, shown2);
      const dd = await pngDiff(shown, hidden);
      const st = (await page.evaluate(() => window.__hpArea.stats())) as any;
      rows.push({ pose: q.name, noiseOver: noise.over, sashDiffOver: dd.over, sashDiffMax: dd.max, westFaceHidden: st.westFaceHidden, westSashHidden: st.westSashHidden });
      if (dd.over > noise.over + 50) anyVisible = true;
      if (dd.over > noise.over + 50) {
        writeFileSync(resolve(outDir, `sash_${q.name.replace(/[^a-z]+/g, "_")}_shown.png`), shown);
        writeFileSync(resolve(outDir, `sash_${q.name.replace(/[^a-z]+/g, "_")}_hidden.png`), hidden);
      }
    }
    results.push({ name: "D: slice 1 west-face sash visible from the room or the street (measurement)", ok: true, detail: { anyVisible, rows } });
    await page.evaluate(() => document.body.classList.remove("render-mode"));
  }

  // ---------------------------------------------------------------- overview shots
  // The room is near-black in the lit view on main at this time (no John R bake yet, light-johnr): each
  // overview is taken lit and again in the albedo diagnosis view (__hp.lightTest albedo), named *_albedo.
  {
    const tf = JSON.parse(readFileSync(resolve(REPO, "world/layout/chassis_B.json"), "utf8")).transports.find((t: any) => t.id === "chassis.B.side1");
    const units = (await page.evaluate(() => window.__hpArea.view()?.units ?? [])) as any[];
    const onSide = units.filter((u) => u.place.kind === "station");
    const springs = onSide.find((u) => u.stage === "springs") ?? onSide.find((u) => u.stage === "brackets") ?? onSide[0];
    const sPos = springs ? ((await page.evaluate((id: number) => window.__hpArea.unitPos(id), springs.id)) as number[] | null) : null;
    const landingS = (plantRaw.structure["bldg.johnR"].finalAssembly.platforms.radiator.landings[0].s as number[]).reduce((a, b) => a + b) / 2;
    const landing = w((d.lineX[0] + d.lineX[1]) / 2, d.southEndY + landingS, 1.3);
    const views: { name: string; p: [number, number, number]; look: number[] }[] = [
      // from the north-east, between Line 1 and the east wall, above the chassis
      { name: "radiator_landing_between_lines_1_2", p: w(d.lineX[0] + 4, d.southEndY + landingS + 22, 3.0), look: landing },
      { name: "door_d_from_inside", p: w(d.eastWallInner - 30, (d.door.Y[0] + d.door.Y[1]) / 2 - 12, 1.65), look: w(d.eastWallInner + 3, (d.door.Y[0] + d.door.Y[1]) / 2, 1.5) },
    ];
    if (sPos) views.push({ name: `side_line_${springs.stage ?? "frame"}_stage_on_track`, p: [sPos[0] + 1.3, 0.95, sPos[2] + 1.6], look: [sPos[0], 0.62, sPos[2]] });
    else views.push({ name: "side_line_stages_on_track", p: w(tf.path[0].X + 6, tf.path[0].Y - 30, 2.2), look: w(tf.path[0].X, tf.path[0].Y - 10, 0.6) });
    for (const albedo of [false, true]) {
      await page.evaluate((on: boolean) => window.__hp.lightTest({ bakedOnly: false, albedo: on }), albedo);
      for (const v of views) {
        const yaw = yawTo(v.p, v.look);
        const pitch = Math.atan2(v.look[1] - v.p[1], Math.hypot(v.look[0] - v.p[0], v.look[2] - v.p[2]));
        await page.evaluate((a: any) => window.__hp.teleport(a.p, a.yaw, a.pitch), { p: v.p, yaw, pitch });
        await frames(10);
        await page.screenshot({ path: resolve(outDir, `${v.name}${albedo ? "_albedo" : ""}.png`) });
      }
    }
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, albedo: false }));
  }

  const backend = (await page.evaluate(() => window.__hp.render().backend)) as string;
  const ok = results.every((r) => r.ok);
  console.log(JSON.stringify({ ok, how, backend, assetsLoaded, results }, null, 2));
  await page.close();
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
  await served.close();
}
