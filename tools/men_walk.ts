// Who comes near the visitor on the guided walk, in which clothes and which clip: where a fault of one garment or one pose can show.
//   npx tsx tools/men_walk.ts <garment regex, e.g. apron> [metres, default 6] [clip regex, default: bent and kneeling]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ManPose } from "../world/stage/contract";
import { led } from "../world/stage/core/test/led";
import { castOf } from "../world/stage/men/cast";
import { wardrobeOf } from "../world/stage/men/index";
import { clipOf, numberOf, type TimedPose } from "../world/stage/men/timing";
const [garment, metres = "6", clips = "low|bend|kneel|frame_|wheel_|crew_|fetch_|dash_|push_car|sit|hoist"] = process.argv.slice(2), G = new RegExp(garment), C = new RegExp(clips), far = Number(metres);
const b = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")), h = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()), w = wardrobeOf({ parts: h.parts } as never), outs = h.parts.filter((p: { kind: string }) => p.kind === "outfit") as { name: string }[];
const by = new Map<string, { from: number; to: number; n: number; near: number; year: string; op: string }>();
led((l) => {
  const [ex, , ez, head] = l.at, lx = -Math.sin(head), lz = -Math.cos(head);
  for (const p of l.f.men as ManPose[]) {
    const dx = p.x - ex, dz = p.z - ez, d = Math.hypot(dx, dz); if (d > far || (dx * lx + dz * lz) / d < 0.68) continue;
    const o = outs[castOf(numberOf(p.id), w, l.f.year).outfit].name; if (!G.test(o)) continue; const c = clipOf(p as TimedPose, l.f.year, l.f.t); if (!C.test(c)) continue;
    const k = `${l.f.year} ${p.id} ${o} ${c}`, e = by.get(k) ?? { from: l.t, to: l.t, n: 0, near: 99, year: l.f.year, op: p.op ?? "" }; e.to = l.t; e.n++; e.near = Math.min(e.near, d); by.set(k, e);
  }
});
for (const [k, e] of [...by].sort((a, z) => a[1].from - z[1].from)) if (e.n >= 6) console.log(`${k.padEnd(44)} ${e.from.toFixed(1)}-${e.to.toFixed(1)} s  ${(e.n / 30).toFixed(1)} s seen  nearest ${e.near.toFixed(1)} m  ${e.op}`);
