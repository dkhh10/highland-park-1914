// fe-flash-clear (D178): where the runtime places the flash lamp at every scored plate and tour
// waypoint, and how far it is from the static scene before (nominal pan rule) and after the
// clearance constraint (world/src/lit/flashClear.ts).
//
//   npx tsx tools/flash_lamp.ts [--skip-build] [--out renders/dev/fe/flash_clear/lamp.json]   table only
//   npx tsx tools/flash_lamp.ts --write    also writes world/lighting/flash_lamp.json perCamera (flash plates)
//   npx tsx tools/flash_lamp.ts --check    exit 1 if perCamera differs from the runtime by more than 1 mm
//
// Plates: matched camera, 1914 photo mode, seed 1, t 1800 s, tier high (as the archived archive/plate_fits/tools/flash_fit.ts). The
// two daylight plates (R001, R004: no flash) are measured with the diagnosis charge override so the
// lamp is placed; their renders have no flash. Waypoints: world/cameras/tour.json pose, photo mode,
// the visitor's flash toggle on (off by default, so their renders have no flash either).
// Positions in flash_lamp.json are in the plant frame in metres with Z up (Blender's frame:
// X = x, Y = -z, Z = y), as world/blender/light_pass.py camera_setup uses them.
declare const window: any;
declare const document: any;

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { plantToWorld } from "../world/src/frame";

const REPO = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const opt = (k: string, d: string | null = null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LIGHT = JSON.parse(readFileSync(resolve(REPO, "world/lighting/shop_se.json"), "utf8"));
const LAMP_FILE = resolve(REPO, "world/lighting/flash_lamp.json");
const PLATES = ["R001", "R002", "R003", "R004", "R108", "R110", "R111", "R112"];
const TOUR = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")) as { waypoints: { id: string; state: "A" | "B"; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number }[] };

const toBlender = (w: number[]) => [w[0], -w[2], w[1]].map((v) => Math.round(v * 1000) / 1000);

async function settle(page: any) {
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 20 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
}

async function main() {
  const { buildAndServe, launchChrome } = await import("../scorer/ui/harness");
  const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
  const { browser } = await launchChrome();
  const rows: Record<string, any> = {};
  try {
    for (const cam of PLATES.filter((c) => !opt("--only") || opt("--only")!.split(",").includes(c))) {
      const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
      const width = 800, height = Math.round(width / (cf.sensorAspect ?? 1.5));
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      const qs = new URLSearchParams({ state: cf.state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: cam, photo: "1", diag: "perf" });
      await page.goto(`${served.url}?${qs}`);
      await settle(page);
      const flash = !!LIGHT.flash.perCamera[cam]?.flash;
      if (!flash) {
        await page.evaluate(() => window.__hpDiag({ flashCharge: 10 }));
        await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      }
      const lamp = (await page.evaluate(() => window.__hp.lighting().flashLamp)) as any;
      rows[cam] = { kind: "plate", state: cf.state, flashInPlate: flash, lamp };
      console.log(cam, flash ? "flash" : "no flash (diag charge)", JSON.stringify(lamp));
      await page.close();
    }
    for (const w of TOUR.waypoints.filter((x) => !opt("--only") || opt("--only")!.split(",").includes(x.id))) {
      const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
      const qs = new URLSearchParams({ state: w.state, slice: "magneto", seed: "1", t: "1800", tier: "high", photo: "1", paused: "1" }); // no render=1: the flash toggle is in the top bar
      await page.goto(`${served.url}?${qs}`);
      await settle(page);
      const p = plantToWorld(w.position), t = plantToWorld(w.target);
      const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
      await page.evaluate((o: any) => window.__hp.setPoseFov(o.pos, o.yaw, o.pitch, o.hfov), { pos: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfov: w.hfov_deg });
      // the flash toggle is drawn only while the 1914 photo overlay is on
      const photoOn = await page.evaluate(() => {
        const ph = document.querySelector("[data-testid=overlay-photo]");
        if (ph && !ph.checked) ph.click();
        return ph ? ph.checked : null;
      });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const toggled = await page.evaluate(() => {
        const el = document.querySelector("[data-testid=overlay-flash]");
        if (!el) return null;
        if (!el.checked) el.click();
        return el.checked;
      });
      if (!toggled) console.log(`${w.id}: photo overlay ${photoOn}, flash toggle ${toggled}`);
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const lamp = (await page.evaluate(() => window.__hp.lighting().flashLamp)) as any;
      rows[w.id] = { kind: "waypoint", state: w.state, flashToggle: toggled, lamp };
      console.log(w.id, JSON.stringify(lamp));
      await page.close();
    }
  } finally {
    await browser.close();
    await served.close();
  }
  const out = resolve(REPO, opt("--out", "renders/dev/fe/flash_clear/lamp.json")!);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(rows, null, 1));
  console.log("\nview   state  nominal clearance (m)  nearest                         placed clearance (m)  moved  side/fore/up nominal -> placed");
  for (const [k, r] of Object.entries(rows)) {
    const l = r.lamp;
    if (!l) { console.log(k.padEnd(6), "no lamp"); continue; }
    console.log(k.padEnd(6), r.state.padEnd(6), String(l.clearanceNominal.d).padEnd(22), `${l.clearanceNominal.name}#${l.clearanceNominal.instance}`.padEnd(32), String(l.clearancePlaced.d).padEnd(21), String(l.moved).padEnd(6), `${l.nominal.side}/${l.nominal.fore}/${l.nominal.up} -> ${l.placed.side}/${l.placed.fore}/${l.placed.up}`, l.blocked ? "BLOCKED" : "");
  }
  // The Cycles reference renders the flash plates only.
  const per: Record<string, unknown> = {};
  for (const cam of PLATES) {
    const r = rows[cam];
    if (!r?.flashInPlate || !r.lamp) continue;
    per[cam] = {
      lamp_m: toBlender(r.lamp.world), nominal_m: toBlender(r.lamp.nominalWorld), moved: r.lamp.moved, blocked: r.lamp.blocked,
      clearanceNominal_m: r.lamp.clearanceNominal.d, clearancePlaced_m: r.lamp.clearancePlaced.d, nearestNominal: r.lamp.clearanceNominal.name,
    };
  }
  const file = JSON.parse(readFileSync(LAMP_FILE, "utf8"));
  if (args.includes("--check")) {
    let bad = 0;
    for (const [cam, v] of Object.entries(per) as [string, any][]) {
      const f = file.perCamera?.[cam];
      const d = f ? Math.max(...v.lamp_m.map((x: number, i: number) => Math.abs(x - f.lamp_m[i]))) : Infinity;
      if (!(d <= 0.001)) { bad++; console.log(`check: ${cam} flash_lamp.json lamp_m ${JSON.stringify(f?.lamp_m)} vs runtime ${JSON.stringify(v.lamp_m)}`); }
    }
    for (const cam of Object.keys(file.perCamera ?? {})) if (!per[cam]) { bad++; console.log(`check: ${cam} in flash_lamp.json but not a flash plate in the runtime`); }
    console.log(bad ? `check: ${bad} mismatch(es)` : "check: flash_lamp.json matches the runtime");
    process.exitCode = bad ? 1 : 0;
  }
  if (args.includes("--write")) {
    file.perCamera = per;
    file.perCamera_written = "tools/flash_lamp.ts --write (runtime, seed 1, t 1800 s, tier high)";
    writeFileSync(LAMP_FILE, JSON.stringify(file, null, 2) + "\n");
    console.log(`wrote ${LAMP_FILE}`);
  }
}

await main();
