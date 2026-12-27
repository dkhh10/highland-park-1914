// npx tsx world/stage/cars/test/views.cli.ts [numbers of the views, e.g. 1,3]: what goes through something else in the five fixed views of the deliveries of 1913 (F140 to F142),
// with the parts and bodies as drawn (clash.ts). The same places, times and lengths as the films, so a line here can be looked at there.
import { Plant } from "../../core/test/helpers";
import { parseView, viewToWorld } from "../../core/cameras";
import { clash, type Clash } from "./clash";

export const VIEWS: readonly [name: string, cam: string, t: number, seconds: number][] = [["1", "806.3,497.0,5.4,18,-16", 68, 14], ["2", "772.5,297,5.4,40,-15", 32, 11.3], ["3", "806.3,480,5.4,15,-16", 84, 13.5], ["4", "806.3,400,5.4,15,-14", 210, 13], ["5", "772.5,400,5.4,40,-15", 260, 13]];
const only = process.argv[2]?.split(",");
for (const [name, cam, t, seconds] of VIEWS) {
  if (only && !only.includes(name)) continue; const at = viewToWorld(parseView(cam));
  const { rows } = await clash({ play: (each) => { const P = new Plant("1913"); P.seek(t); for (let i = 0; i < seconds * 30; i++) { const f = P.step(1 / 30); each({ t: i / 30, shot: 0, year: "1913", at, f, clock: 1, lines: false, plant: P.t }); } } });
  const l = rows.filter((e) => /^(man|men|held|part|leap|turn)$/.test(e.kind) && (/leap|turn/.test(e.kind) || e.to - e.from >= 0.15)).sort((a, b) => a.from - b.from), n = (k: Clash["kind"]): number => l.filter((e) => e.kind === k).length, s = (k: Clash["kind"]): string => l.filter((e) => e.kind === k).reduce((a, e) => a + e.to - e.from, 0).toFixed(1);
  console.log(`view ${name}: men in parts ${n("man")} (${s("man")} s), men in men ${n("men")} (${s("men")} s), held parts in parts ${n("held")} (${s("held")} s), leaps ${n("leap")}, turns ${n("turn")}`);
  for (const e of l) console.log(`  ${e.from.toFixed(1)}-${e.to.toFixed(1)} s ${e.kind} ${e.a}${e.walks ? " walks" : ""}${e.limbs ? ` (${Object.entries(e.limbs).sort((a, b) => b[1] - a[1]).map(([k, d]) => `${k} ${(d * 100).toFixed(0)}`).join(", ")})` : ""} | ${e.b} | ${(e.most * 100).toFixed(0)} cm, ${e.nearest.toFixed(1)} m away`);
}
