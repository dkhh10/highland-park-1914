// How far a working man's hands are from the place where the choreography says the work is (ManPose.target), per clip,
// as he is drawn: with his own size, stance, lean and steps (world/stage/men/stance.ts).
//   npx tsx tools/men_contact.ts [seconds]
// The clip's work point (the nut under the wrench, the rail under the fingers) is CLIPS[clip].hand, seen from the man;
// in the clip itself the palms close on it to within 3 mm (crowdclips.py prints "miss").
import { run } from "../world/stage/core/test/helpers";
import { CLIPS } from "../world/stage/men/clipdata";
import { stance, stand, type Stance } from "../world/stage/men/stance";
import { numberOf, playOf, sizeOf, STILL, widthOf } from "../world/stage/men/timing";

const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
for (const year of ["1913", "1914"] as const) {
  const by = new Map<string, { flat: number[]; up: number[]; all: number[]; far: Map<string, number[]> }>(), men = new Map<string, Stance>(); let was = -1;
  run(year, Number(process.argv[2] ?? 300), (f, i) => {
    const dt = was < 0 ? 0 : (f.t - was) / 1000; was = f.t;
    for (const p of f.men) {
      const n = numberOf(p.id), k = sizeOf(n), { clip } = playOf(p, year, f.t); let s = men.get(p.id); if (!s) men.set(p.id, (s = stance())); stand(s, p, clip, n, dt, k, widthOf(n));
      const h = CLIPS[clip].hand; if (i % 15 || p.action !== "work" || p.speed > STILL || p.carrying || !p.target || !h) continue;
      const c = Math.cos(s.h), z = Math.sin(s.h), y = s.hand[1], wx = s.x + c * s.hand[0] + z * s.hand[2] + s.lx * y, wz = s.z + c * s.hand[2] - z * s.hand[0] + s.lz * y, flat = Math.hypot(wx - p.target[0], wz - p.target[2]), up = p.target[1] - p.y - y, all = Math.hypot(flat, up);
      const e = by.get(clip) ?? { flat: [], up: [], all: [], far: new Map<string, number[]>() }; by.set(clip, e); e.flat.push(flat); e.up.push(up); e.all.push(all); const o = `${(p.op ?? "-").replace(/chassis\./, "")}`; e.far.set(o, [...(e.far.get(o) ?? []), all]);
    }
  });
  console.log(`\n== ${year}  cm, p10/p50/p90; up = work above the hands\nclip         samples   on the floor     up               distance       share over 15 cm   worst operations`);
  for (const [k, e] of [...by].sort((a, b) => b[1].all.length - a[1].all.length)) console.log(k.padEnd(12), String(e.all.length).padStart(7), ...[e.flat, e.up, e.all].map((a) => "  " + [.1, .5, .9].map((p) => (q(a, p) * 100).toFixed(0).padStart(4)).join("/")), "  " + (100 * e.all.filter((x) => x > .15).length / e.all.length).toFixed(0).padStart(3) + " %  ", [...e.far].map(([o, a]) => [o, q(a, .5), a.length] as const).filter((x) => x[2] > 5).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => `${x[0]} ${(x[1] * 100).toFixed(0)}`).join(", "));
}
