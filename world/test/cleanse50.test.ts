// Light cleanse 50 (D223): appearance values of the 1914 print and the haze carry no basis in the
// eight matched check-4 photographs; per-view print entries are gone; the plate-fit instruments are
// archived and unreachable; the bake-side values wait as patches in world/lighting/rebake_queue.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import shop from "../lighting/shop_se.json";

const REPO = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const MATCHED = ["R001", "R002", "R003", "R004", "R108", "R110", "R111", "R112"];
const matchedFiles = MATCHED.map((id) => (JSON.parse(readFileSync(join(REPO, "world/cameras", `${id}.json`), "utf8")) as { photoFile: string }).photoFile.split("/").pop()!);
const stems = [...new Set(matchedFiles.map((f) => f.replace(/\.jpg$/, "")))];

describe("print stage and reproduction blur (audit P1-P6)", () => {
  it("measure no matched photograph", () => {
    for (const [m, e] of Object.entries(params.printStage.media)) {
      for (const s of e.scans) for (const f of stems) expect(s.includes(f), `${m} ${s}`).toBe(false);
      expect(e.src50.source, m).toMatch(/unmatched/i);
    }
    for (const [m, e] of Object.entries(params.reproductionBlur.byMedium)) {
      for (const f of stems) expect(e.src.source.includes(f), m).toBe(false);
      expect(e.src.source, m).toMatch(/UNMATCHED/);
    }
  });
  it("hold one value per medium, never per page or view; the old values are kept as withdrawn records", () => {
    expect(params.printStage).not.toHaveProperty("paperBlackByPage");
    expect(params.reproductionBlur).not.toHaveProperty("byPage");
    expect(params.printStage.media.photographicPrint.withdrawn50.paperWhite).toBe(0.918);
    expect(params.printStage.media.halftonePage.withdrawn50.paperWhite).toBe(0.501);
    expect(params.reproductionBlur.byMedium.halftonePage.sigma_w_withdrawn50.sigma_w).toBe(0.00075);
  });
});

describe("haze (audit L1-L3, L6)", () => {
  const h = shop.haze;
  it("has one extinction at every height, so the unsourced layer structure stays inert", () => {
    expect(h.extinction_per_m.floor).toBe(h.extinction_per_m.roof);
    expect(h.structure_src50.label).toMatch(/inert/);
  });
  it("takes its albedo from aerosol physics, not from plate zones", () => {
    expect(h.singleScatterAlbedo).toBe(0.6);
    expect(h.singleScatterAlbedo_withdrawn50).toBe(0.5);
    expect(h.singleScatterAlbedo_src50.range[0]).toBeLessThanOrEqual(h.singleScatterAlbedo);
    expect(h.singleScatterAlbedo_src50.range[1]).toBeGreaterThanOrEqual(h.singleScatterAlbedo);
    expect(h.src.reason).not.toMatch(/Matched to R001/);
    expect(h.src_withdrawn50.reason).toMatch(/Matched to R001/);
  });
});

describe("plate-fit instruments (D223 ruling 4)", () => {
  const moved = ["world/lighting/flash_fit_surfaces.json", "world/materials/tone_regions.json", "world/materials/tone_regions.ts", "tools/flash_fit.ts", "tools/flash_clip_fit.ts", "tools/haze_fit.ts", "tools/haze_fit12.ts", "tools/light_absolute.ts", "tools/light_zone_split.ts", "tools/light_zone_variants.ts", "tools/light_zone_materials.ts", "tools/light_surface_materials.ts"];
  it("are archived, not at their old paths", () => {
    for (const p of moved) {
      expect(existsSync(join(REPO, p)), p).toBe(false);
      expect(existsSync(join(REPO, "archive/plate_fits", p.startsWith("tools/") ? "tools" : "world", p.split("/").pop()!)), p).toBe(true);
    }
  });
  it("are imported or read by no live code", () => {
    const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/^\s*#.*$/gm, "");
    const bad = /plate_fits|tone_regions|flash_fit_surfaces|from\s+["'][^"']*(flash_fit|haze_fit|light_zone_|light_absolute)/;
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? (n === "node_modules" ? [] : walk(p)) : /\.(ts|mts|mjs|js|py|sh)$/.test(n) ? [p] : []; });
    for (const top of ["world/src", "world/tools", "world/blender", "scorer", "sim", "ui", "tools"]) {
      if (!existsSync(join(REPO, top))) continue;
      for (const f of walk(join(REPO, top))) expect(bad.test(code(readFileSync(f, "utf8"))), f).toBe(false);
    }
  });
});

describe("bake-side cleanse waits as patches (D212)", () => {
  it("the material and AO patches are queued, and applied for the combined re-bake (light-rebake53)", () => {
    const q = join(REPO, "world/lighting/rebake_queue");
    const m = readFileSync(join(q, "light-cleanse50_materials.patch"), "utf8");
    const a = readFileSync(join(q, "light-cleanse50_aodistance.patch"), "utf8");
    expect(m).toMatch(/"meanY": 0\.1, "meanY_withdrawn50": 0\.0594/);
    expect(a).toMatch(/"aoDistance_m": 1\.0, "aoDistance_m_withdrawn50": 0\.6/);
    const lib = JSON.parse(readFileSync(join(REPO, "world/materials/library.json"), "utf8"));
    expect(lib.slots.find((s: { id: string }) => s.id === "mat.env.wood_plank").meanY).toBe(0.1);
    expect(shop.bakeSettings.aoDistance_m).toBe(1.0);
  });
  // light-rebake53: the texture regenerated with meanY 0.1 is shipped and baked. The soak's flatten is a derived value
  // (mat-scanned formula: mean over the shipped albedo of linear RGB x (0.5 ORM.R + 0.5)); cleanse 50 wrote it ahead
  // of the texture, so it is re-measured here on the shipped files. Measured (rebake53): [0.13744, 0.08861, 0.04910],
  // shipped [0.13739, 0.08874, 0.04894]; the same formula gives the withdrawn value 0.08161 / 0.05271 / 0.02907 exactly
  // on main's previous texture. world/tools/floor_albedo.ts, se room (wood_plank) area-mean Y: 0.0459 (main
  // 33d2b0c2) -> 0.0721 (renders/dev/light/rebake53/floor/).
  it("the shipped wood_plank texture has meanY 0.1, and soak.flatten matches it (light-rebake53)", async () => {
    const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const a = await sharp(join(REPO, "assets/tex/mat.env.wood_plank.albedo.webp")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const o = await sharp(join(REPO, "assets/tex/mat.env.wood_plank.orm.webp")).removeAlpha().resize(a.info.width, a.info.height).raw().toBuffer({ resolveWithObject: true });
    const n = a.info.width * a.info.height, f = [0, 0, 0];
    let y = 0;
    for (let i = 0; i < n; i++) {
      const w = 0.5 * (o.data[3 * i] / 255) + 0.5, r = lin(a.data[3 * i]), g = lin(a.data[3 * i + 1]), b = lin(a.data[3 * i + 2]);
      f[0] += r * w; f[1] += g * w; f[2] += b * w; y += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    expect(y / n).toBeCloseTo(0.1, 3);
    const lib = JSON.parse(readFileSync(join(REPO, "world/materials/library.json"), "utf8"));
    const flat = lib.slots.find((s: { id: string }) => s.id === "mat.env.wood_plank").floorTerms.soak.flatten as number[];
    for (let c = 0; c < 3; c++) expect(Math.abs(flat[c] - f[c] / n), `channel ${c}`).toBeLessThan(5e-4);
  });
});
