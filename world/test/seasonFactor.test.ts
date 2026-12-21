// light-season54 (D236 ruling 1, D237 ruling 4): the season factor of T_day in the flash dose rule follows each
// view's date (S384 Table 4 overcast horizontal illuminance at 10:00 solar time against June midday), and the
// derived numbers written into shop_se.json flash.rule.season54 (read by light_pass.py) equal the computation.
import { describe, expect, it } from "vitest";
import lighting from "../lighting/shop_se.json";
import { doseK, overcastHorizontal, S384_OVERCAST, seasonFactorOn, seasonFactorRange, solarAltitude, tDay } from "../src/lit/seasonFactor";
import { flashConstants, seasonDose, type Season54Data } from "../src/lit/litConstants";

type Dated = { from: string; to: string; factor: number; range: [number, number]; tDay_s: number; dose_k_perM2: number };
const L = lighting as unknown as { flash: { rule: { charge: number; dose_k_perM2: number; season54: Season54Data }; perCamera: Record<string, { flash: boolean; subject_m?: number }> } };
const S = L.flash.rule.season54 as Omit<Season54Data, "perCamera" | "perState"> & { perCamera: Record<string, Dated>; perState: Record<"A" | "B", Dated> };
const spec = { solarTime: S.solarTime, reference: S.reference, table: S.table };

describe("overcast table (S384 Table 4 p.618)", () => {
  it("returns the table's rows at their altitudes and interpolates linearly between them", () => {
    expect({ altitude_deg: S.table.altitude_deg, horizontal_fc: S.table.horizontal_fc }).toEqual(S384_OVERCAST);
    S384_OVERCAST.altitude_deg.forEach((a, i) => expect(overcastHorizontal(a)).toBeCloseTo(S384_OVERCAST.horizontal_fc[i], 6));
    expect(overcastHorizontal((20.2 + 41.0) / 2)).toBeCloseTo((726 + 1505) / 2, 6);
    // extrapolated past the ends along the end segments, never negative
    expect(overcastHorizontal(18.6)).toBeCloseTo(726 - 1.6 * (1505 - 726) / 20.8, 6);
    expect(overcastHorizontal(-30)).toBe(0);
  });
  it("is monotonic in altitude over the range the dates reach (18 to 72 deg)", () => {
    let prev = -Infinity;
    for (let a = 18; a <= 72; a += 0.5) {
      const e = overcastHorizontal(a);
      expect(e).toBeGreaterThan(prev);
      prev = e;
    }
  });
});

describe("solar altitude at the site (42.41 N)", () => {
  it("mid-June noon about 70.9 deg, 15 January 10:00 about 20.6 deg (the bake sky's record)", () => {
    expect(solarAltitude("1914-06-15", "12:00")).toBeCloseTo(70.9, 0);
    expect(solarAltitude("1914-01-15", "10:00")).toBeCloseTo(20.6, 0);
    // June solstice noon is 90 - 42.41 + 23.44 = 71.0
    expect(solarAltitude("1914-06-21", "12:00")).toBeCloseTo(71.0, 0);
  });
});

describe("season factor", () => {
  it("is 1 at the reference itself and about 3.9 for the old January forenoon (D220's 2-4 band)", () => {
    expect(seasonFactorOn(S.reference.date, { ...spec, solarTime: S.reference.solarTime })).toBeCloseTo(1, 9);
    const jan = seasonFactorOn("1914-01-15", spec);
    expect(jan).toBeGreaterThan(3.8);
    expect(jan).toBeLessThan(4.1);
  });
  it("a range's value is the geometric middle of its smallest and largest daily factor", () => {
    const r = seasonFactorRange("1914-03-01", "1914-06-30", spec);
    expect(r.factor).toBeCloseTo(Math.sqrt(r.min * r.max), 12);
    expect(r.max).toBeCloseTo(seasonFactorOn("1914-03-01", spec), 12); // lowest sun of the range
    expect(r.minDate).toBe("1914-06-21"); // highest sun at 10:00 near the solstice
    expect(seasonFactorRange("1914-04-15", "1914-04-15", spec).min).toBe(seasonFactorRange("1914-04-15", "1914-04-15", spec).max);
    expect(() => seasonFactorRange("1914-05-01", "1914-04-01", spec)).toThrow();
  });
  it("per plate and per state, as recorded (D236 r1: spring 1913, March-June 1914, cold month, A Sept 1913, B April 1914)", () => {
    const f = (id: string) => seasonFactorRange(S.perCamera[id].from, S.perCamera[id].to, spec).factor;
    const st = (id: "A" | "B") => seasonFactorRange(S.perState[id].from, S.perState[id].to, spec).factor;
    expect(f("R001")).toBeCloseTo(1.63, 2);
    expect(f("R108")).toBeCloseTo(2.48, 2);
    for (const id of ["R002", "R003", "R004"]) expect(f(id)).toBeCloseTo(1.86, 2);
    for (const id of ["R110", "R111", "R112"]) expect(f(id)).toBeCloseTo(1.88, 2);
    expect(st("A")).toBeCloseTo(1.95, 2);
    expect(st("B")).toBeCloseTo(1.70, 2);
    // every dated view is below the January value the rule used before (2.83), R108's cold-month range reaches above it
    for (const id of Object.keys(S.perCamera)) expect(f(id)).toBeLessThan(2.83);
    expect(seasonFactorRange(S.perCamera.R108.from, S.perCamera.R108.to, spec).max).toBeGreaterThan(4);
  });
  it("the values written in shop_se.json (read by light_pass.py) equal the computation", () => {
    const all: Record<string, Dated> = { ...S.perCamera, ...Object.fromEntries(Object.entries(S.perState).map(([k, v]) => [`state ${k}`, v])) };
    for (const [id, d] of Object.entries(all)) {
      const r = seasonFactorRange(d.from, d.to, spec);
      expect(d.factor, id).toBeCloseTo(r.factor, 3);
      expect(d.range[0], id).toBeCloseTo(r.min, 3);
      expect(d.range[1], id).toBeCloseTo(r.max, 3);
      expect(d.tDay_s, id).toBeCloseTo(tDay(S.base, r.factor), 1);
      expect(d.dose_k_perM2, id).toBeCloseTo(doseK(S.base, r.factor), 3);
    }
  });
  it("covers every flash plate and both states; the dose chain base is D220's (15 s x (11/16)^2 x 200/146 H and D, t_open 1 s)", () => {
    for (const [id, v] of Object.entries(L.flash.perCamera)) if (v.flash) expect(S.perCamera[id], id).toBeTruthy();
    expect(Object.keys(S.perState).sort()).toEqual(["A", "B"]);
    expect(S.base.bennett_s).toBe(15);
    expect(S.base.stopFactor).toBeCloseTo((11 / 16) ** 2, 9);
    expect(S.base.plateFactor).toBeCloseTo(200 / (34 / 0.2324), 5);
    expect(S.base.tOpen_s).toBe(1);
    // with the old factor 2.83 the base gives D220's T_day 27 s and k 3.0
    expect(tDay(S.base, 2.83)).toBeCloseTo(27.4, 1);
    expect(Math.round(doseK(S.base, 2.83))).toBe(3);
  });
});

describe("runtime use (litConstants.seasonDose, flashConstants)", () => {
  it("a dated plate takes its own date; every other view its plant state's; without data the D220 rule", () => {
    const r = L.flash.rule;
    expect(seasonDose(r, "R002", "A").from).toBe("plate");
    expect(seasonDose(r, "R002", "A").k).toBeCloseTo(S.perCamera.R002.dose_k_perM2, 3);
    expect(seasonDose(r, null, "A").from).toBe("state");
    expect(seasonDose(r, null, "A").k).toBeCloseTo(S.perState.A.dose_k_perM2, 3);
    expect(seasonDose(r, null, "B").k).toBeCloseTo(S.perState.B.dose_k_perM2, 3);
    expect(seasonDose(r, "R006", "B").k).toBeCloseTo(S.perState.B.dose_k_perM2, 3); // undated camera: state date
    const { season54: _, ...noSeason } = r;
    expect(seasonDose(noSeason, "R002", "B")).toMatchObject({ k: r.dose_k_perM2, from: "rule" });
  });
  it("matched flash plates take k(own date) x subject_m^2; the photo-mode toggle the state's k at the median subject", () => {
    const f = flashConstants();
    for (const [id, v] of Object.entries(L.flash.perCamera)) {
      if (!v.flash) expect(f.perCamera[id]).toBe(0);
      else expect(f.perCamera[id]).toBeCloseTo(S.perCamera[id].dose_k_perM2 * (v.subject_m as number) ** 2, 1);
    }
    expect(f.doseKFor("R108", "B")).toBeCloseTo(S.perCamera.R108.dose_k_perM2, 3);
    expect(f.doseKFor(null, "A")).toBeCloseTo(S.perState.A.dose_k_perM2, 3);
    expect(f.photoModeStrengthFor("B")).toBeCloseTo(S.perState.B.dose_k_perM2 * 4.225 ** 2, 1);
    expect(f.photoModeStrengthFor("A")).toBeCloseTo(S.perState.A.dose_k_perM2 * 4.225 ** 2, 1);
  });
});
