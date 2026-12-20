/**
 * Crowd r35: the upright variant v5 steps a background man in towards his work (char_rig.py VARIANTS["v5"] back). This
 * checks, for every background man the runtime would put in v5, that his body below the 35 in top does not enter a
 * placed object it did not enter in his own variant.
 * Crowd r36: also the deep variant v6 (he stands back and leans over the bench): his front as for v5, and his back (a
 * box from his root back to rear_m, 0.25 to 1.40 m high, rows of diag_upright.py with rear_m) against the placements
 * and the men behind are not checked here (men: world/blender/check_workers.py). The variant comes from the clip he
 * plays (clipPairing.ts resolvePosturePairing).
 *
 *   npx tsx world/tools/check_upright_clear.ts <front.json> [<front.json> ...]
 *
 * <front.json>: world/blender/diag_upright.py output with rows for v5 and for "base" (front_low_m per body and clip:
 * how far forward of his root the bare body reaches between 0.25 and 0.88 m over the floor, arms left out). For each
 * man, a box in his frame (0.22 m either side, from his root to front_low_m forward, 0.25 to 0.88 m high, plus 0.03 m
 * of clothes) is tested against every placement of world/layout/background_se.json and world/layout/dressing_se.json
 * (assets/manifest.json bbox_m turned by rotZ), and against the bench edge he works at. A hit that his base-variant
 * box does not have is reported. Exit 1 on any new hit.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { backgroundPostureClasses, departmentOf, postureVariant } from "../src/crowdPosture";
import { resolvePosturePairing, type ClipExclusions, type PairingCatalogue } from "../src/clipPairing";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = (p: string) => JSON.parse(readFileSync(resolve(REPO, p), "utf8"));
const FT = 0.3048, HALF_W = 0.22, CLOTH = 0.03, Z0 = 0.25, Z1 = 0.88;
type Row = { body: string; clip: string; variant: string; front_low_m: number; rear_m?: number };
const rows: Row[] = process.argv.slice(2).flatMap((f) => {
  const j = JSON.parse(readFileSync(resolve(f), "utf8")) as { rows: Row[] }[] | { rows: Row[] };
  return Array.isArray(j) ? j.flatMap((x) => x.rows) : j.rows;
});
const fr = (b: string, c: string, v: string) => rows.find((r) => r.body === b && r.clip === c && r.variant === v)?.front_low_m;
const rr = (b: string, c: string, v: string) => rows.find((r) => r.body === b && r.clip === c && r.variant === v)?.rear_m;
const ANIM = json("assets/char/char.worker.anim.json");
const EXCL = json("world/layout/clip_exclusions.json") as ClipExclusions;
const bg = json("world/layout/background_se.json");
const dr = json("world/layout/dressing_se.json");
const man = json("assets/manifest.json");
const assets: Record<string, { bbox_m: { min: number[]; max: number[] } }> = {};
for (const a of man.assets) assets[a.id] = a;
type Pl = { id: string; asset: string; at: { X: number; Y: number; Z?: number }; rotZ?: number; state?: string };
const places: Pl[] = [...bg.placements, ...dr.placements].filter((p: Pl) => p?.asset && p?.at && assets[p.asset]?.bbox_m);

/** Does a placement's box meet the man's box (his frame: x left, f forward, z up; metres)? */
function hits(m: { at: { X: number; Y: number }; rotZ: number }, p: Pl, f1: number): boolean {
  const a = assets[p.asset].bbox_m;
  const z0 = (p.at.Z ?? 0) * FT + a.min[1], z1 = (p.at.Z ?? 0) * FT + a.max[1];
  if (z1 < Z0 || z0 > Z1) return false;
  const r = ((p.rotZ ?? 0) * Math.PI) / 180, rm = (m.rotZ * Math.PI) / 180;
  // the placement's footprint corners in plant metres, then in the man's frame
  const xs = [a.min[0], a.max[0]], ys = [-a.max[2], -a.min[2]];
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const x of xs) for (const y of ys) {
    const X = p.at.X * FT + x * Math.cos(r) - y * Math.sin(r) - m.at.X * FT;
    const Y = p.at.Y * FT + x * Math.sin(r) + y * Math.cos(r) - m.at.Y * FT;
    const fwd = X * Math.sin(rm) - Y * Math.cos(rm), left = X * Math.cos(rm) + Y * Math.sin(rm);
    lo = [Math.min(lo[0], left), Math.min(lo[1], fwd)];
    hi = [Math.max(hi[0], left), Math.max(hi[1], fwd)];
  }
  NEAR = lo[1];
  return lo[0] < HALF_W && hi[0] > -HALF_W && lo[1] < f1 + CLOTH && hi[1] > 0.05;
}
let NEAR = 0;

let checked = 0, fresh = 0;
const report: string[] = [];
/** Does a placement's box meet the man's rear box (from his root back to r1 m, 0.25 to 1.40 m high)? */
function hitsRear(m: { at: { X: number; Y: number }; rotZ: number }, p: Pl, r1: number): boolean {
  const a = assets[p.asset].bbox_m;
  const z0 = (p.at.Z ?? 0) * FT + a.min[1], z1 = (p.at.Z ?? 0) * FT + a.max[1];
  if (z1 < Z0 || z0 > 1.4) return false;
  const r = ((p.rotZ ?? 0) * Math.PI) / 180, rm = (m.rotZ * Math.PI) / 180;
  const xs = [a.min[0], a.max[0]], ys = [-a.max[2], -a.min[2]];
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const x of xs) for (const y of ys) {
    const X = p.at.X * FT + x * Math.cos(r) - y * Math.sin(r) - m.at.X * FT;
    const Y = p.at.Y * FT + x * Math.sin(r) + y * Math.cos(r) - m.at.Y * FT;
    const fwd = X * Math.sin(rm) - Y * Math.cos(rm), left = X * Math.cos(rm) + Y * Math.sin(rm);
    lo = [Math.min(lo[0], left), Math.min(lo[1], fwd)];
    hi = [Math.max(hi[0], left), Math.max(hi[1], fwd)];
  }
  return lo[0] < HALF_W && hi[0] > -HALF_W && hi[1] > -(r1 + CLOTH) && lo[1] < -0.05;
}

const counted: Record<string, number> = {};
// crowd r37 (D205): classes are a quota per state, so a man in both states may play another variant in each; every
// (man, played clip) pair of either state is checked once
const seenPair = new Set<string>();
for (const st of ["A", "B"] as const) {
const CLASSES = backgroundPostureClasses(bg.men as { id: string; state: string }[], st);
for (const m of bg.men as { id: string; body: string; clip: string; state: string; at: { X: number; Y: number }; rotZ: number }[]) {
  if (!CLASSES.has(m.id)) continue;
  const pr = resolvePosturePairing(EXCL, ANIM as unknown as PairingCatalogue, m.body, m.clip, (c) => postureVariant(m.id, m.body, c, departmentOf(m.id), true, undefined, CLASSES.get(m.id)) ?? "v0", true);
  const mm = /^(.*)\.(v5|v6)$/.exec(pr.clip);
  if (!mm) continue;
  if (seenPair.has(`${m.id} ${pr.clip}`)) continue;
  seenPair.add(`${m.id} ${pr.clip}`);
  const [, clip, v] = mm;
  const f5 = fr(m.body, clip, v), f0 = fr(m.body, clip, "base");
  if (f5 === undefined || f0 === undefined) { report.push(`${m.id}: no front row for ${m.body} ${clip} ${v}`); fresh++; continue; }
  checked++;
  counted[v] = (counted[v] ?? 0) + 1;
  const r5 = rr(m.body, clip, v), r0 = rr(m.body, clip, "base");
  for (const p of places) {
    if (m.state !== "AB" && p.state && p.state !== "AB" && p.state !== m.state) continue;
    if (hits(m, p, f5) && !hits(m, p, f0)) {
      report.push(`${m.id} (${m.body} ${clip}.${v}, front ${f5} m, own ${f0} m) meets ${p.id} ${p.asset} (its box starts ${NEAR.toFixed(3)} m ahead)`);
      fresh++;
    }
    if (v === "v6" && r5 !== undefined && r0 !== undefined && hitsRear(m, p, r5) && !hitsRear(m, p, r0)) {
      report.push(`${m.id} (${m.body} ${clip}.${v}, rear ${r5} m, own ${r0} m) meets ${p.id} ${p.asset} behind him`);
      fresh++;
    }
  }
}
}
console.log(report.join("\n"));
console.log(`men checked: ${checked} (${JSON.stringify(counted)}); new contacts: ${fresh}`);
process.exit(fresh ? 1 : 0);
