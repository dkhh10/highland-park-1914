// Runtime lighting constants (world/src/lit/litConstants.ts) equal the data files, and the
// runtime lighting sources carry no literal copies of the values the brief pins.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import lighting from "../lighting/shop_se.json";
import lightmap from "../../assets/light/shop_se.lightmap.json";
import library from "../materials/library.json";
import params from "../src/photo1914.params.json";
import { clothingAlbedoMax, edgeWearConstants, flashConstants, floorLineConstants, gtaoConstants, keyLightConstants, lampConstants, lineAOConstants, macroConstants } from "../src/lit/litConstants";
import { COLOUR_MAP, photoConstants } from "../src/photo1914.constants";

const L = lighting as any;
const LM = lightmap as any;
const LIB = library as any;
const P = params as any;

describe("litConstants equal the data", () => {
  it("key light: direction from keyLight (towards the light, elevation and azimuth), share, tiers", () => {
    const k = keyLightConstants();
    expect(k.share).toBe(L.keyLight.share);
    expect(k.elevation_deg).toBe(L.keyLight.elevation_deg);
    const el = (Math.asin(k.dirWorld[1]) * 180) / Math.PI;
    expect(el).toBeCloseTo(L.keyLight.elevation_deg, 0);
    // world x = plant X (east), world z = -plant Y; azimuth measured from plant east, + to the north
    const az = (Math.atan2(-k.dirWorld[2], k.dirWorld[0]) * 180) / Math.PI;
    expect(az).toBeCloseTo(L.keyLight.azimuthPlant_deg, 0);
    expect(Math.hypot(...k.dirWorld)).toBeCloseTo(1, 6);
    for (const t of ["high", "medium", "low"] as const) {
      const d = L.keyLight.tiers?.[t];
      if (d?.shadowMapPx !== undefined) expect(k.tiers[t].shadowMapPx).toBe(d.shadowMapPx);
      if (d?.on !== undefined) expect(k.tiers[t].on).toBe(d.on);
    }
  });
  it("GTAO from ambientOcclusion.high", () => {
    const g = gtaoConstants();
    const h = L.ambientOcclusion.high;
    expect(g.on).toBe(h.method === "GTAO");
    expect(g.radius_m).toBe(h.radius_m);
    expect(g.distanceExponent).toBe(h.distanceExponent);
    expect(g.thickness_m).toBe(h.thickness_m);
    expect(g.samples).toBe(h.samples);
    expect(g.intensity).toBe(h.intensity);
    expect(g.resolutionScale).toBe(h.resolution === "half" ? 0.5 : 1);
  });
  it("flash: per-camera strengths and the photo-mode default", () => {
    const f = flashConstants();
    // bake 16 (D067 item 3): a plate has flash or 0, by its recorded regime; light pass 14 (D073
    // item 6): a flash plate's charge is the one dose rule k d^2 at its main-subject distance; light-season54 (D236
    // r1): k is the plate's own, from its date (flash.rule.season54.perCamera; world/test/seasonFactor.test.ts)
    const kOf = (id: string) => (L.flash.rule.season54?.perCamera?.[id]?.dose_k_perM2 ?? L.flash.rule.dose_k_perM2) as number;
    for (const [id, v] of Object.entries(L.flash.perCamera as Record<string, { flash: boolean; subject_m?: number }>)) {
      if (!v.flash) expect(f.perCamera[id]).toBe(0);
      else expect(f.perCamera[id]).toBeCloseTo(kOf(id) * (v.subject_m as number) ** 2, 1);
    }
    for (const id of ["R001", "R004"]) expect(f.perCamera[id]).toBe(0);
    for (const id of ["R002", "R003", "R108", "R110", "R111", "R112"]) expect(f.perCamera[id]).toBeGreaterThan(0);
    expect(f.pan.cutoff_deg).toBeNull();
    expect(f.photoModeOn).toBe((L.flash.photoMode?.default ?? "off") === "on");
    expect(f.offset_m).toEqual(L.flash.offset_m);
  });
  // light-season54 (D236 r1): rule.dose_k_perM2 and rule.charge keep D220's January-forenoon values as the fallback for a
  // view with no date (none in the data); every plate and both states take k from their date (flash.rule.season54).
  it("flash dose rule (light pass 49, D220): k = T_day / (9 t_open) and charge = k x the 4.225 m median subject distance squared", () => {
    const r = L.flash.rule as { charge: number; dose_k_perM2: number; dose_src49?: { range_k_perM2: [number, number] } };
    // S320 p.231 (Bennett: workshops with skylights 10-20 s at f/16, 200 H and D, best light) converted
    // to the dose chain: f/11 (11/16)^2, plate 146 H and D (34 / inertia 0.2324), season and overcast x 2.83
    const tDay = 15 * (11 / 16) ** 2 * (200 / (34 / 0.2324)) * 2.83;
    expect(tDay).toBeGreaterThan(25);
    expect(tDay).toBeLessThan(29);
    const tOpen = 1; // open flash, charge_src
    expect(r.dose_k_perM2).toBeCloseTo(Math.round(tDay / (9 * tOpen)), 1);
    // light_pass.py reads rule.charge: it must equal the runtime's k d^2 at the median subject distance
    expect(r.charge).toBeCloseTo(r.dose_k_perM2 * 4.225 ** 2, 1);
    // the flash at the main subject over eDay is 9 k (lit.ts setFlash), i.e. T_day / t_open
    expect(9 * r.dose_k_perM2).toBeCloseTo(27, 0);
    if (r.dose_src49) {
      expect(r.dose_k_perM2).toBeGreaterThanOrEqual(r.dose_src49.range_k_perM2[0]);
      expect(r.dose_k_perM2).toBeLessThanOrEqual(r.dose_src49.range_k_perM2[1]);
    }
  });
  it("line AO rect and transform from lightmap.json lineAO", () => {
    const la = lineAOConstants()!;
    const p = LM.lineAO.planar;
    expect(la.rect_ft.X).toEqual([p.X0_ft, p.X0_ft + p.W_ft]);
    expect(la.rect_ft.Y).toEqual([p.Y0_ft, p.Y0_ft + p.H_ft]);
    // corner (X0, Y0) maps to uv (0, 0); world x = X ft, z = -Y ft
    const x = p.X0_ft * 0.3048, z = -p.Y0_ft * 0.3048;
    expect(la.uv.ax * x + la.uv.cx).toBeCloseTo(0, 9);
    expect(la.uv.az * z + la.uv.cz).toBeCloseTo(0, 9);
    expect(Object.keys(la.files).sort()).toEqual(Object.keys(LM.lineAO.states).sort());
  });
  it("floor-line atlases (light pass 35e): per state file, low file and range from lightmap.json; rect and transform from their planar spec", () => {
    const fl = floorLineConstants();
    if (!LM.floorLine) {
      expect(fl).toBeNull();
      return;
    }
    expect(fl).not.toBeNull();
    expect(Object.keys(fl!.states).sort()).toEqual(Object.keys(LM.floorLine.states).sort());
    for (const [st, key] of Object.entries(LM.floorLine.states as Record<string, string>)) {
      const a = LM.atlases[key];
      expect(fl!.states[st].file).toBe(a.file);
      expect(fl!.states[st].fileLow).toBe(a.fileLow ?? null);
      expect(fl!.states[st].range).toBe(a.range);
      const p = a.planar;
      expect(fl!.rect_ft.X).toEqual([p.X0_ft, p.X0_ft + p.W_ft]);
      expect(fl!.rect_ft.Y).toEqual([p.Y0_ft, p.Y0_ft + p.H_ft]);
    }
    // corner (X0, Y0) -> uv (0, 0) and (X1, Y1) -> (1, 1); world x = X ft, z = -Y ft
    const [X0, X1] = fl!.rect_ft.X, [Y0, Y1] = fl!.rect_ft.Y;
    expect(fl!.uv.ax * X0 * 0.3048 + fl!.uv.cx).toBeCloseTo(0, 9);
    expect(fl!.uv.az * -Y0 * 0.3048 + fl!.uv.cz).toBeCloseTo(0, 9);
    expect(fl!.uv.ax * X1 * 0.3048 + fl!.uv.cx).toBeCloseTo(1, 9);
    expect(fl!.uv.az * -Y1 * 0.3048 + fl!.uv.cz).toBeCloseTo(1, 9);
    expect(fl!.edgeBlend_ft).toBe(L.bakeSettings.atlases.floorLine?.edgeBlend_ft ?? 0);
    // the floor-line rect holds the line AO rect it replaces
    if (LM.lineAO) {
      const p = LM.lineAO.planar;
      expect(X0).toBeLessThanOrEqual(p.X0_ft);
      expect(Y0).toBeLessThanOrEqual(p.Y0_ft);
      expect(X1).toBeGreaterThanOrEqual(p.X0_ft + p.W_ft);
      expect(Y1).toBeGreaterThanOrEqual(p.Y0_ft + p.H_ft);
    }
  });
  it("macro octaves and edge wear from library.json grimeModel", () => {
    const m = macroConstants();
    expect(m.scale_m).toBe(LIB.grimeModel.macro.scale_m);
    expect(m.amplitude).toBe(LIB.grimeModel.macro.amplitude);
    expect(m.large!.scale_m).toBe(LIB.grimeModel.macro.large.scale_m);
    expect(m.large!.amplitude).toBe(LIB.grimeModel.macro.large.amplitude);
    expect(m.large!.channel).toBe(["R", "G", "B", "A"].indexOf(LIB.grimeModel.macro.large.channel));
    const e = edgeWearConstants();
    if (LIB.grimeModel.edgeWear) {
      expect(e!.bevelRadius_m).toBe(LIB.grimeModel.edgeWear.bevelRadius_m);
      expect(e!.edgeFrom).toBe(LIB.grimeModel.edgeWear.edgeFrom);
      expect(e!.edgeTo).toBe(LIB.grimeModel.edgeWear.edgeTo);
    }
  });
  it("lamp globe cap = globeCap_midIn x midIn (fallback 4 until the data carries it)", () => {
    expect(lampConstants().capExposed).toBeCloseTo((L.lamps.globeCap_midIn ?? 4) * P.negative.midIn, 9);
    expect(lampConstants().radiance).toBe(L.lamps.on ? L.lamps.bulbRadiance_rel : 0);
  });
  it("photo pass: halation cap and colour preview key from the params", () => {
    expect(photoConstants().halationCap).toBeCloseTo(P.halation.sourceCap_rel * P.negative.midIn, 12);
    expect(COLOUR_MAP.keyValue).toBe(P.colourPreview.keyValue);
  });
  it("clothing albedo ceiling is the whitewash luminance and below 0.7", () => {
    const a = clothingAlbedoMax();
    expect(a).toBeGreaterThan(0.3);
    expect(a).toBeLessThan(0.7);
  });
});

describe("lit.ts and photo1914.ts hold no literal copies", () => {
  // Code only (comments cite the values in prose). Generic numbers that occur in unrelated
  // pre-existing maths (0.25, 0.85 as grime factors) are pinned through their use sites instead.
  const code = (f: string) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const lit = code("../src/lit/lit.ts");
  const photo = code("../src/photo1914.ts");
  it("the GTAO and key light read litConstants", () => {
    expect(photo).toMatch(/gtaoConstants\(\)/);
    expect(lit).toMatch(/keyLightConstants\(\)/);
    expect(photo).not.toMatch(/thickness\.value\s*=\s*[\d.]/);
    expect(photo).not.toMatch(/radius\.value\s*=\s*[\d.]/);
  });
  const pinned: [string, number][] = [
    ["GTAO radius", L.ambientOcclusion.high.radius_m],
    ["key elevation", L.keyLight.elevation_deg],
    ["macro large scale", LIB.grimeModel.macro.large.scale_m],
    ["macro large amplitude", LIB.grimeModel.macro.large.amplitude],
    ["colour key", P.colourPreview.keyValue],
  ];
  // Light cleanse 50: a pinned value that is itself one of the generic numbers (0.25, 0.5, 0.85)
  // cannot be told from unrelated maths by a literal search; it is pinned through its use site
  // (macroConstants() in litConstants.ts) like the others named above.
  const GENERIC = new Set([0.25, 0.5, 0.85]);
  for (const [name, v] of pinned.filter(([, x]) => !GENERIC.has(x)))
    it(`no literal ${name} (${v})`, () => {
      const re = new RegExp(`(?<![\\w.])${String(v).replace(".", "\\.")}(?![\\d])`);
      expect(re.test(lit), "lit.ts").toBe(false);
      expect(re.test(photo), "photo1914.ts").toBe(false);
    });
});
