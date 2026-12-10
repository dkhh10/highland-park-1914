// Layout state logic (ui/src/layout.ts): compact detection, one sheet at a time, selection
// opens and closes the inspector sheet, hiding the interface, the one-time touch hint; and the
// touch stick dead zone of the camera rig.

import { describe, expect, it } from "vitest";
import { initialLayout, isCompact, reduceLayout, type LayoutState } from "../src/layout";
import { readUrl } from "../src/url";
import { stickAxis } from "../../world/src/camera";

const phone = (o: Partial<Parameters<typeof initialLayout>[0]> = {}): LayoutState =>
  initialLayout({ width: 390, height: 844, coarse: true, touch: true, hidden: false, touchHintSeen: false, ...o });
const desktop = (): LayoutState => initialLayout({ width: 1600, height: 900, coarse: false, touch: false, hidden: false, touchHintSeen: false });

describe("compact detection", () => {
  it("phones in both orientations, coarse pointers and narrow windows are compact; a desktop window is not", () => {
    expect(isCompact(390, 844, true)).toBe(true);
    expect(isCompact(844, 390, true)).toBe(true);
    expect(isCompact(844, 390, false)).toBe(true); // short landscape window
    expect(isCompact(700, 900, false)).toBe(true);
    expect(isCompact(1024, 1366, true)).toBe(true); // tablet
    expect(isCompact(1600, 900, false)).toBe(false);
    expect(isCompact(1280, 720, false)).toBe(false);
  });
  it("a phone starts with the clean view: no sheet open", () => {
    const s = phone();
    expect(s.compact).toBe(true);
    expect(s.sheet).toBeNull();
    expect(s.hidden).toBe(false);
  });
});

describe("sheets", () => {
  it("one sheet at a time; opening another replaces it; close returns to the clean view", () => {
    let s = reduceLayout(phone(), { type: "open", sheet: "kpi" });
    expect(s.sheet).toBe("kpi");
    s = reduceLayout(s, { type: "open", sheet: "whatif" });
    expect(s.sheet).toBe("whatif");
    s = reduceLayout(s, { type: "close" });
    expect(s.sheet).toBeNull();
  });
  it("the menu button toggles and reopens the last sheet (KPIs first)", () => {
    let s = reduceLayout(phone(), { type: "toggleMenu" });
    expect(s.sheet).toBe("kpi");
    s = reduceLayout(s, { type: "open", sheet: "settings" });
    s = reduceLayout(s, { type: "toggleMenu" });
    expect(s.sheet).toBeNull();
    s = reduceLayout(s, { type: "toggleMenu" });
    expect(s.sheet).toBe("settings");
  });
  it("the desktop layout never opens a sheet (all panels are on screen)", () => {
    expect(reduceLayout(desktop(), { type: "open", sheet: "kpi" }).sheet).toBeNull();
    expect(reduceLayout(desktop(), { type: "toggleMenu" }).sheet).toBeNull();
    expect(reduceLayout(desktop(), { type: "selection", selected: true, changed: true }).sheet).toBeNull();
  });
  it("leaving the compact layout (rotation to a wide window) closes the sheet", () => {
    let s = reduceLayout(initialLayout({ width: 700, height: 900, coarse: false, touch: false, hidden: false, touchHintSeen: true }), { type: "open", sheet: "kpi" });
    s = reduceLayout(s, { type: "viewport", width: 1600, height: 900, coarse: false });
    expect(s.compact).toBe(false);
    expect(s.sheet).toBeNull();
    // A resize that keeps the layout keeps the sheet.
    let p = reduceLayout(phone(), { type: "open", sheet: "kpi" });
    p = reduceLayout(p, { type: "viewport", width: 844, height: 390, coarse: true });
    expect(p.sheet).toBe("kpi");
  });
});

describe("selection and the inspector sheet", () => {
  it("a new pick opens the inspector over any sheet; clearing it closes the inspector only", () => {
    let s = reduceLayout(phone(), { type: "open", sheet: "kpi" });
    s = reduceLayout(s, { type: "selection", selected: true, changed: true });
    expect(s.sheet).toBe("inspector");
    s = reduceLayout(s, { type: "selection", selected: false, changed: true });
    expect(s.sheet).toBeNull();
    expect(s.lastSheet).toBe("kpi");
    // Clearing a selection while another sheet is open leaves that sheet.
    s = reduceLayout(s, { type: "open", sheet: "whatif" });
    s = reduceLayout(s, { type: "selection", selected: false, changed: true });
    expect(s.sheet).toBe("whatif");
  });
  it("a pick while the interface is hidden does not bring a sheet up", () => {
    let s = reduceLayout(phone(), { type: "hide", hidden: true });
    s = reduceLayout(s, { type: "selection", selected: true, changed: true });
    expect(s.sheet).toBeNull();
    expect(s.hidden).toBe(true);
  });
});

describe("hidden interface", () => {
  it("hiding closes the sheet; showing returns to the clean view; ?ui=0 starts hidden", () => {
    let s = reduceLayout(phone(), { type: "open", sheet: "whatif" });
    s = reduceLayout(s, { type: "hide", hidden: true });
    expect(s).toMatchObject({ hidden: true, sheet: null });
    expect(reduceLayout(s, { type: "open", sheet: "kpi" }).sheet).toBeNull();
    s = reduceLayout(s, { type: "hide", hidden: false });
    expect(s).toMatchObject({ hidden: false, sheet: null });
    expect(readUrl("?state=A&ui=0").uiHidden).toBe(true);
    expect(readUrl("?state=A").uiHidden).toBe(false);
    expect(phone({ hidden: true }).hidden).toBe(true);
  });
  it("works on the desktop layout too", () => {
    const s = reduceLayout(desktop(), { type: "hide", hidden: true });
    expect(s.hidden).toBe(true);
  });
});

describe("touch hint", () => {
  it("shows once on a touch device until dismissed; never on a mouse-only desktop", () => {
    expect(phone().touchHint).toBe(true);
    expect(phone({ touchHintSeen: true }).touchHint).toBe(false);
    expect(desktop().touchHint).toBe(false);
    const d = reduceLayout(phone(), { type: "dismissHint" });
    expect(d).toMatchObject({ touchHint: false, touchHintSeen: true });
  });
  it("a first real touch on a non-coarse device switches to touch help", () => {
    const s = reduceLayout(desktop(), { type: "touch" });
    expect(s).toMatchObject({ touch: true, touchHint: true });
    const seen = initialLayout({ width: 1600, height: 900, coarse: false, touch: false, hidden: false, touchHintSeen: true });
    expect(reduceLayout(seen, { type: "touch" })).toMatchObject({ touch: true, touchHint: false });
  });
});

describe("touch stick axis", () => {
  it("has a dead zone so a tap never moves the camera, and saturates at full deflection", () => {
    expect(stickAxis(0)).toBe(0);
    expect(stickAxis(9)).toBe(0);
    expect(stickAxis(-10)).toBe(0);
    expect(stickAxis(40)).toBeCloseTo(0.5);
    expect(stickAxis(-40)).toBeCloseTo(-0.5);
    expect(stickAxis(500)).toBe(1);
  });
});
