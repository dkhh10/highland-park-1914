// What stands in the visitor's way on the page: the hall, and what the cars module puts on the floor (cars, racks, tables, trucks). Without it a test finds places that are full of parts.
import { readFileSync } from "node:fs";
import type { StageFrame, WalkBlocker, Year } from "../../contract";
import { Show } from "../../cars/show";
import { parts } from "../../cars/test/parts";

export async function floor(year: Year): Promise<{ list: WalkBlocker[]; see(f: StageFrame, z: number): void }> {
  const hall = (JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<Year, number[][]> }).blockers[year].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ }));
  const show = new Show(parts as never, () => undefined), list: WalkBlocker[] = [...hall];
  return { list, see: (f, z) => { show.frame(f, z); list.length = hall.length; list.push(...show.blockers); } };
}
