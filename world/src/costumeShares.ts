// Crowd r38 (D217): the realised costume mix of the crowd's appearance rule against the census table
// (world/crowd/costume_mix.json, S379). Pure; decodes synthetic ids with decodeWorker and counts the census's classes.
// Used by world/tools/costume_shares.ts (report) and world/test/costumeShares.test.ts (tolerance check).
import { decodeWorker, plateTone, type VariantTables } from "./workerVariant";

export type Shares = Record<string, number>;
export interface CostumeMeasure { n: number; shares: Record<string, Shares> }

/** Printed class of a colour (variants toneClass: light >= light, dark < dark, else mid; plate tone). */
export function printClass(hex: string, t: VariantTables & { toneClass?: { light: number; dark: number; plateWeights: number[] } }): "light" | "mid" | "dark" {
  const tc = t.toneClass!;
  const v = plateTone(hex, tc.plateWeights);
  return v >= tc.light ? "light" : v < tc.dark ? "dark" : "mid";
}

/**
 * Realised shares over n ids `mix.<state>.<dept>.w<i>` in the census's vocabulary:
 *  headwear (all men), upperGarment (all men: shirt = shirt-sleeved without waistcoat; overalls; jacket incl. the long
 *  apron over it; waistcoat; new_light_coat), torsoPrintTone (outermost upper garment: overalls by their tone class,
 *  waistcoat dark, jacket or coat or shirt by plate tone), shirtTone (shirt-sleeved men without waistcoat or overalls),
 *  apron (none / long_light / long_mid / long_dark / waist; long includes the apron over the jacket),
 *  longOverJacketShareOfLong, trouserSupport (belt / braces among the men wearing either), overallsTone, sleeves (rolled
 *  among the men without jacket or coat), grooming (moustache, spectacles).
 */
export function measureCostume(t: VariantTables, state: string | undefined, dept: string | undefined, n = 20000): CostumeMeasure {
  const c: Record<string, Shares> = {};
  const inc = (g: string, k: string) => { (c[g] ??= {})[k] = (c[g][k] ?? 0) + 1; };
  const T = t as VariantTables & { overallPrint?: Record<string, string>; classPalettes?: Record<string, Record<string, [string, number][]>> };
  const overallClassOf = (hex: string): string => {
    for (const [cls, pal] of Object.entries(T.classPalettes?.overall ?? {})) if (pal.some(([e]) => e === hex)) return cls;
    return "dark";
  };
  for (let i = 0; i < n; i++) {
    const l = decodeWorker(`mix.${state ?? "pooled"}.${dept ?? "all"}.w${i}`, t, state, dept);
    const o = l.outfit, ps = l.pieces, col = l.colours;
    inc("headwear", l.headwear);
    const upper = o === "overalls" ? "overalls" : o.startsWith("waistcoat") ? "waistcoat" : o === "coat_light" ? "new_light_coat" : o.startsWith("jacket") ? "jacket" : "shirt";
    inc("upperGarment", upper);
    let tone: string;
    if (upper === "overalls") { const oc = overallClassOf(col.overall_bib); inc("overallsTone", oc); tone = T.overallPrint?.[oc] ?? printClass(col.overall_bib, t); }
    else if (upper === "waistcoat") tone = "dark";
    else tone = printClass(col.torso_upper, t);
    inc("torsoPrintTone", tone);
    if (upper === "shirt") inc("shirtTone", printClass(col.torso_upper, t));
    const long = ps.includes("apron_long") || ps.includes("apron_long_coat");
    inc("apron", long ? `long_${printClass(col.apron, t)}` : ps.includes("apron_half") ? "waist" : "none");
    if (long) inc("longOverJacket", ps.includes("apron_long_coat") ? "yes" : "no");
    if (ps.includes("belt")) inc("trouserSupport", "new_belt"); else if (ps.includes("braces")) inc("trouserSupport", "braces");
    if (upper !== "jacket" && upper !== "new_light_coat") inc("sleeves", col.forearm_lower === col.skin_head ? "rolled" : "down");
    inc("grooming", l.moustache ? "moustache" : "clean");
    inc("spectacles", ps.includes("spectacles") ? "yes" : "no");
  }
  const shares: Record<string, Shares> = {};
  for (const [g, m] of Object.entries(c)) {
    const tot = Object.values(m).reduce((a, b) => a + b, 0);
    shares[g] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / tot]));
  }
  return { n, shares };
}

/** The census targets of one department (or "all") in the same vocabulary (costume_mix.json; State A as State B). */
export function censusTargets(mix: Record<string, any>, dept: string | undefined): Record<string, Shares> {
  const D: Record<string, string> = { benches: "bench_sub", machineShop: "machine", chassisLine: "chassis" };
  const key = dept ? D[dept] : "all";
  const num = (o: Record<string, unknown>): Shares => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "number")) as Shares;
  const norm = (o: Shares): Shares => { const s = Object.values(o).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v / s])); };
  const hw = num(mix.headwear[key] ?? mix.headwear.all);
  const headwear = norm({ cap_flat: hw.cap_flat, cap_flat_low: hw.cap_flat_low, cap_flat_back: hw.cap_flat_back, none: hw.none, hat_felt: hw.new_hat_soft_felt, cap_knit: hw.cap_knit, hat_bowler: hw.hat_bowler });
  const up = num(mix.upperGarment[key] ?? mix.upperGarment.all);
  const upperGarment = norm({ shirt: up.shirt, jacket: up.jacket + (up.new_sweater ?? 0), waistcoat: up.waistcoat, overalls: up.overalls, new_light_coat: up.new_light_coat ?? 0 });
  const ap = num(mix.apron[key] ?? mix.apron.all);
  const apron = norm({ none: ap.none, long_light: ap.long_light, long_mid: ap.long_mid, long_dark: ap.long_dark, waist: ap.waist });
  const st = num(mix.shirtTone.all);
  const shirtTone = norm({ light: st.light + (st.nearWhite ?? 0), mid: st.mid + (st.new_check ?? 0), dark: st.dark });
  const ot = num(mix.lowerBody.overallsTone);
  const out: Record<string, Shares> = {
    headwear, upperGarment, apron, shirtTone,
    overallsTone: norm({ dark: ot.dark, mid: ot.mid, pale: ot.new_pale, hickory: ot.new_hickory_stripe }),
    trouserSupport: norm(num(mix.trouserSupport.all)),
    sleeves: num(mix.sleeves.all),
    grooming: { moustache: mix.grooming.moustache, clean: 1 - mix.grooming.moustache },
    spectacles: { yes: mix.grooming.spectacles, no: 1 - mix.grooming.spectacles },
    longOverJacket: { yes: mix.apron.all.longOverJacketShareOfLong, no: 1 - mix.apron.all.longOverJacketShareOfLong },
  };
  if (!dept) out.torsoPrintTone = num(mix.torsoPrintTone.all);
  return out;
}
