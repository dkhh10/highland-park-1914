// Crowd r08: which clip plays at each operation (anim_map.json ops and segments) on each body, after
// the clip-body pairing of world/layout/clip_exclusions.json (world/src/clipPairing.ts), for the
// body's own posture variant and for each named variant. Prints a table; with --json writes it.
//
//   npx tsx world/tools/station_clips.mts [--json renders/dev/crowd/r08/station_clips.json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolvePairing, type ClipExclusions, type PairingCatalogue } from "../src/clipPairing";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(REPO, p), "utf8"));
const map = read("world/layout/anim_map.json") as { ops: Record<string, { clip: string; segments?: { op: string; clip: string }[] }> };
const cat = read("assets/char/char.worker.anim.json") as PairingCatalogue & { bodies: Record<string, { postureVariant?: string }> };
const ex = read("world/layout/clip_exclusions.json") as ClipExclusions;
const bodies = Object.keys(cat.bodies).sort();

const rows: { op: string; segment: string | null; base: string; own: Record<string, string>; variants: Record<string, Record<string, string>> }[] = [];
for (const [op, e] of Object.entries(map.ops)) {
  const segs = e.segments?.length ? e.segments.map((s) => ({ seg: s.op, clip: s.clip })) : [{ seg: null, clip: e.clip }];
  for (const s of segs) {
    const own: Record<string, string> = {};
    const variants: Record<string, Record<string, string>> = {};
    for (const b of bodies) {
      const p = resolvePairing(ex, cat, b, s.clip, cat.bodies[b].postureVariant ?? "v0");
      own[b] = p.clip + (p.substitutedFrom ? " (substitute)" : "");
      variants[b] = {};
      for (const v of ["v0", "v1", "v2"]) {
        const q = resolvePairing(ex, cat, b, s.clip, v);
        variants[b][v] = q.clip + (q.substitutedFrom ? " (substitute)" : "");
      }
    }
    rows.push({ op, segment: s.seg, base: s.clip, own, variants });
  }
}
let subs = 0;
for (const r of rows) {
  const tag = r.segment ? `${r.op} / ${r.segment}` : r.op;
  const s = bodies.map((b) => `${b}: ${r.own[b] === r.base ? "=" : r.own[b]}`).join("; ");
  if (Object.values(r.own).some((x) => x.includes("substitute"))) subs++;
  if (r.base.startsWith("fasten.")) console.log(`${tag.padEnd(44)} ${r.base.padEnd(30)} ${s}`);
}
console.log(`operation segments: ${rows.length}; with a substitute on some body (own variant): ${subs}`);
const i = process.argv.indexOf("--json");
if (i > 0) fs.writeFileSync(path.resolve(REPO, process.argv[i + 1]), JSON.stringify({ note: "= : the base clip plays on that body", rows }, null, 1) + "\n");
