// Phone-layout screenshots and checks (dev aid, not a scorer check).
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const ROOT = process.argv[2];
const { buildAndServe, launchChrome } = await import(resolve(ROOT, "scorer/ui/harness.ts"));
const OUT = resolve(ROOT, "renders/dev/fe/phone_layout");
mkdirSync(OUT, { recursive: true });
const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();
const log: string[] = [];
const note = (s) => (console.log(s), log.push(s));

type Page = import("playwright-core").Page;
async function ready(page: Page) {
  await page.waitForFunction(() => (window as any).__hp && (window as any).__hp.getState().load.phase === "ready", null, { timeout: 180000 });
  await page.waitForTimeout(2500);
}
async function overlaps(page: Page) {
  return page.evaluate(`(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect() ?? null;
    const bar = r(".timebar"), sheet = r(".sheet"), top = r(".topbar");
    const small = [...document.querySelectorAll("#ui button, #ui select, #ui input:not([type=checkbox])")]
      .filter((e) => e.offsetParent !== null)
      .map((e) => ({ t: e.dataset.testid ?? e.textContent?.trim().slice(0, 12), r: e.getBoundingClientRect() }))
      .filter((x) => x.r.height < 43.5 || x.r.width < 43.5).map((x) => \`\${x.t} \${x.r.width.toFixed(0)}x\${x.r.height.toFixed(0)}\`);
    const sx = document.querySelector(".sheet-body");
    return {
      sheetOverBar: !!(bar && sheet && sheet.bottom > bar.top + 0.5),
      sheetUnderTop: !!(top && sheet && sheet.top < top.bottom - 0.5),
      topH: top?.height, barH: bar?.height, sheetH: sheet?.height,
      hOverflow: sx ? sx.scrollWidth > sx.clientWidth + 1 : false,
      pageScroll: document.scrollingElement.scrollHeight > innerHeight || document.scrollingElement.scrollWidth > innerWidth,
      small,
    };
})()`) as Promise<any>;
}
async function phone(name: string, w: number, h: number) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => note(`[${name}] pageerror ${e.message}`));
  await page.goto(`${served.url}?state=B&tier=low`);
  await ready(page);
  const st = await page.evaluate(() => ({ coarse: matchMedia("(pointer: coarse)").matches, body: document.body.className, help: !!document.querySelector('[data-testid="help"]'), hint: !!document.querySelector('[data-testid="touch-hint"]') }));
  note(`[${name}] ${JSON.stringify(st)}`);
  await page.screenshot({ path: `${OUT}/${name}_01_first_visit_touch_hint.png` });
  await page.tap('[data-testid="touch-hint-dismiss"]');
  await page.tap('[data-testid="time-play"]');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/${name}_02_clean_view.png` });
  note(`[${name}] clean ${JSON.stringify(await overlaps(page))}`);
  // Tap to inspect: a station's screen point, a real tap.
  const found = await page.evaluate(`(() => { const h = window.__hp; for (const s of h.kpis().report.stations) { const p = h.screenOf("station", s.id); if (p && p[0] > 40 && p[0] < innerWidth - 40 && p[1] > 80 && p[1] < innerHeight - 80) return [s.id, p]; } return [null, null]; })()`) as any;
  const id = found[0], xy = found[1];
  if (xy) {
    await page.touchscreen.tap(xy[0], xy[1]);
    await page.waitForTimeout(600);
  }
  const sel = await page.evaluate(() => (window as any).__hp.getState().selection);
  note(`[${name}] tap at ${xy} for ${id}: selection ${JSON.stringify(sel)}, sheet ${await page.$eval('[data-testid="sheet"]', (e) => e.getAttribute("data-sheet")).catch(() => "none")}`);
  await page.screenshot({ path: `${OUT}/${name}_09_sheet_inspector.png` });
  note(`[${name}] inspector ${JSON.stringify(await overlaps(page))}`);
  await page.tap('[data-testid="sheet-close"]');
  await page.waitForTimeout(300);
  // Thumb sticks: hold a left and a right touch through CDP and screenshot mid-drag.
  const cdp = await ctx.newCDPSession(page);
  const L = { x: w * 0.2, y: h * 0.7, id: 1 }, R = { x: w * 0.8, y: h * 0.6, id: 2 };
  const pose0 = await page.evaluate(() => (window as any).__hp.getState().camera);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [L, R] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...L, y: L.y - 50 }, { ...R, x: R.x - 40 }] });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}_03_thumb_sticks.png` });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(300);
  const pose1 = await page.evaluate(() => (window as any).__hp.getState().camera);
  note(`[${name}] sticks moved camera: pos ${pose0.position} -> ${pose1.position}, yaw ${pose0.yaw} -> ${pose1.yaw}`);
  // Two-finger height in fly mode.
  const P1 = { x: w * 0.75, y: h * 0.5, id: 3 }, P2 = { x: w * 0.75 + 50, y: h * 0.5 + 10, id: 4 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [P1, P2] });
  for (let k = 1; k <= 6; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...P1, y: P1.y - 20 * k }, { ...P2, y: P2.y - 20 * k }] });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}_04_two_finger_height.png` });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(300);
  const pose2 = await page.evaluate(() => (window as any).__hp.getState().camera);
  note(`[${name}] two-finger drag up: y ${pose1.position[1]} -> ${pose2.position[1]}, yaw ${pose1.yaw} -> ${pose2.yaw}`);
  await page.evaluate(`window.__hp.teleport(${JSON.stringify(pose0.position)}, ${pose0.yaw}, ${pose0.pitch})`);
  await page.waitForTimeout(500);
  // Sheets via the menu and tabs.
  await page.tap('[data-testid="ui-menu"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}_05_sheet_kpi.png` });
  note(`[${name}] kpi ${JSON.stringify(await overlaps(page))}`);
  const bn = await page.$eval('[data-testid="kpi-bottleneck"]', (e) => { const td = e.querySelectorAll("td"); return [...td].map((x) => ({ text: x.textContent, clipped: x.scrollWidth > x.clientWidth + 1 })); }).catch(() => "none");
  note(`[${name}] bottleneck row ${JSON.stringify(bn)}`);
  await page.$eval(".sheet-body", (e) => (e.scrollTop = e.scrollHeight));
  await page.screenshot({ path: `${OUT}/${name}_06_sheet_kpi_scrolled.png` });
  await page.tap('[data-testid="sheet-tab-whatif"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}_07_sheet_whatif.png` });
  note(`[${name}] whatif ${JSON.stringify(await overlaps(page))}`);
  await page.tap('[data-testid="sheet-tab-settings"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}_08_sheet_settings.png` });
  note(`[${name}] settings ${JSON.stringify(await overlaps(page))}`);
  await page.tap('[data-testid="sheet-close"]');
  await page.waitForTimeout(300);
  // Hide.
  const t0 = await page.evaluate(() => (window as any).__hp.getState().time);
  await page.tap('[data-testid="ui-hide"]');
  await page.waitForTimeout(1500);
  const t1 = await page.evaluate(() => (window as any).__hp.getState().time);
  note(`[${name}] hidden: running ${t0.running} -> ${t1.running}, speed ${t0.speed} -> ${t1.speed}, simMs ${t0.simMs} -> ${t1.simMs}, url ${page.url().split("?")[1]}`);
  await page.screenshot({ path: `${OUT}/${name}_10_interface_hidden.png` });
  await page.tap('[data-testid="ui-show"]');
  await page.waitForTimeout(300);
  note(`[${name}] restored: ${await page.isVisible('[data-testid="time-play"]')}`);
  await ctx.close();
}
await phone("portrait_390x844", 390, 844);
await phone("landscape_844x390", 844, 390);
// Desktop.
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(`${served.url}?state=B`);
  await ready(page);
  note(`[desktop] ${JSON.stringify(await page.evaluate(() => ({ body: document.body.className, help: document.querySelector('[data-testid="help"]')?.textContent, kpi: !!document.querySelector('[data-testid="kpi-panel"]'), whatif: !!document.querySelector('[data-testid="whatif-panel"]') })))}`);
  await page.screenshot({ path: `${OUT}/desktop_1600x900_01_default.png` });
  await page.keyboard.press("u");
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/desktop_1600x900_02_interface_hidden.png` });
  note(`[desktop] after U: show button ${await page.isVisible('[data-testid="ui-show"]')}, url ${page.url().split("?")[1]}`);
  await page.keyboard.press("u");
  await page.goto(`${served.url}?state=B&ui=0`);
  await ready(page);
  note(`[desktop] ?ui=0: kpi ${await page.isVisible('[data-testid="kpi-panel"]')}, show ${await page.isVisible('[data-testid="ui-show"]')}`);
  await page.close();
}
await browser.close();
await served.close?.();
const { writeFileSync } = await import("node:fs");
writeFileSync(`${OUT}/notes.txt`, log.join("\n") + "\n");
process.exit(0);
