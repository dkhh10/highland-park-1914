// Crowd r35 (D196 ruling 2, D198 "upright gap"): realised working-posture shares of the crowd, in the classes of the
// non-scored count (docs/research/caps_posture_count.md section 2: upright = trunk within about 10 deg of vertical,
// shallow lean 10 to 30 deg, deep lean over 30 deg; a man walking or carrying counts as upright).
//
//   npx tsx world/tools/posture_shares.ts <who.json> [<who.json> ...]          men in the given views (tools/who.ts)
//   npx tsx world/tools/posture_shares.ts --layer [A|B]                         every background man of the layer
//
// A man's trunk lean is the mean lean of the clip he plays (assets/char/char.worker.posture.json, measured on the
// shipped bone textures by world/tools/posture_lean.ts). A clip name ending in .v0-.v6 is that variant of its base
// clip; an unsuffixed at-line clip is his body's own variant (char.worker.anim.json bodies.<b>.postureVariant). Clips
// without a lean row (idle, walk, carry) count as upright, as the count does for walking and carrying men. Men seen in
// several views are counted once (by id, the first record). --layer resolves each background man's variant as the
// runtime does (crowd r36: clipPairing.ts resolvePosturePairing, the played clip first, then crowdPosture.ts
// postureVariant on that clip with the upright and deep variants; crowd r37: the class is the layer's quota class for the
// state, crowdPosture.ts backgroundPostureClasses), without a browser. Prints the shares per department and overall, and the target shares of D196.
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { backgroundPostureClasses, departmentOf, postureVariant, POSTURE_BY_DEPARTMENT, type Department } from "../src/crowdPosture";
import { resolvePosturePairing, type ClipExclusions, type PairingCatalogue } from "../src/clipPairing";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = (p: string) => JSON.parse(readFileSync(resolve(REPO, p), "utf8"));
const POSTURE = json("assets/char/char.worker.posture.json") as { bodies: Record<string, Record<string, Record<string, number>>> };
const ANIM = json("assets/char/char.worker.anim.json");
const EXCL = json("world/layout/clip_exclusions.json") as ClipExclusions;

type Cls = "upright" | "shallow" | "deep";
export function classOf(lean: number | null): Cls {
  if (lean === null || lean < 10) return "upright";
  return lean <= 30 ? "shallow" : "deep";
}

/** Mean trunk lean of a played clip on a body; null for a clip without a lean row (idle, walk, carry). */
export function leanOf(body: string, clip: string): number | null {
  const m = /^(.*)\.(v[0-9])$/.exec(clip);
  const base = m ? m[1] : clip;
  const row = POSTURE.bodies[body]?.[base];
  if (!row) return null;
  const v = m ? m[2] : (ANIM.bodies[body]?.postureVariant ?? "v0");
  return row[v] ?? null;
}

interface Man { id: string; body: string; clip: string; dept: Department; bg: boolean }

function tally(men: Man[]) {
  const by: Record<string, Record<Cls, number> & { n: number; lean: number }> = {};
  const add = (k: string, c: Cls, l: number) => {
    const r = (by[k] ??= { upright: 0, shallow: 0, deep: 0, n: 0, lean: 0 });
    r[c]++;
    r.n++;
    r.lean += l;
  };
  for (const m of men) {
    const l = leanOf(m.body, m.clip);
    const c = classOf(l);
    add(m.dept, c, l ?? 0);
    add("all", c, l ?? 0);
  }
  const out: Record<string, { n: number; upright: number; shallow: number; deep: number; meanLeanDeg: number }> = {};
  for (const [k, r] of Object.entries(by)) out[k] = { n: r.n, upright: +(r.upright / r.n).toFixed(3), shallow: +(r.shallow / r.n).toFixed(3), deep: +(r.deep / r.n).toFixed(3), meanLeanDeg: +(r.lean / r.n).toFixed(1) };
  return out;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const men: Man[] = [];
  const li = process.argv.indexOf("--layer");
  if (li >= 0) {
    const st = (process.argv[li + 1] ?? "B").toUpperCase();
    const bg = json("world/layout/background_se.json") as { men: { id: string; body: string; clip: string; state: string }[] };
    const CLASSES = backgroundPostureClasses(bg.men, st === "A" ? "A" : "B");
    for (const m of bg.men) {
      if (m.state !== "AB" && m.state !== st) continue;
      const pr = resolvePosturePairing(EXCL, ANIM as unknown as PairingCatalogue, m.body, m.clip, (c) => postureVariant(m.id, m.body, c, departmentOf(m.id), true, undefined, CLASSES.get(m.id)) ?? "v0", true);
      men.push({ id: m.id, body: m.body, clip: pr.clip, dept: departmentOf(m.id), bg: true });
    }
    console.log(`background layer, state ${st}: ${men.length} men`);
  } else {
    const seen = new Set<string>();
    for (const f of process.argv.slice(2)) {
      const w = JSON.parse(readFileSync(resolve(f), "utf8")) as { men: { id: string; bg: boolean; body: string; clip: string }[] };
      for (const m of w.men) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
        men.push({ id: m.id, body: m.body, clip: m.clip, dept: departmentOf(m.id, m.bg ? undefined : "magneto line"), bg: m.bg });
      }
    }
    console.log(`${men.length} unique men in ${process.argv.length - 2} views`);
  }
  const res = { all: tally(men), background: tally(men.filter((m) => m.bg)), simulated: tally(men.filter((m) => !m.bg)) };
  console.log(JSON.stringify({ realised: res, target: POSTURE_BY_DEPARTMENT, countAll: { upright: 0.59, shallow: 0.33, deep: 0.06 } }, null, 1));
}
