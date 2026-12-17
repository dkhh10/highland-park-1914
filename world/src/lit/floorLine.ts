// Light pass 35e (D180 ruling 2): which per-state floor-line atlas the floor binds and which files to fetch.
// Pure, so a Node test pins it (world/test/floorLine.test.ts); lit.ts Lighting.applyFloorLine applies it.

export type FloorLineStage = "low" | "full";

/** What has arrived (decoded) and been requested, per state and stage. */
export interface FloorLineHave {
  [state: string]: { low?: "requested" | "ready"; full?: "requested" | "ready" } | undefined;
}

/**
 * The atlas to bind for the active state (full when it has arrived, else low, else none: the floor atlas alone is
 * drawn meanwhile) and the files to request now: the active state's low file at once (first view); once the full set
 * streams (`want` "full", never on a low-only tier) its full file and the other states' low files, so a state switch
 * finds one ready. Nothing is requested twice; in the baked-preview configuration nothing is bound.
 */
export function floorLinePlan(o: { state: string; states: readonly string[]; have: FloorLineHave; want: FloorLineStage; lowOnly: boolean; bakedOnly: boolean }): {
  bind: FloorLineStage | null;
  fetch: { state: string; stage: FloorLineStage }[];
} {
  const h = o.have[o.state] ?? {};
  const bind: FloorLineStage | null = o.bakedOnly ? null : h.full === "ready" ? "full" : h.low === "ready" ? "low" : null;
  const fetch: { state: string; stage: FloorLineStage }[] = [];
  const ask = (state: string, stage: FloorLineStage) => {
    const s = o.have[state] ?? {};
    if (s[stage] || (stage === "low" && s.full)) return;
    fetch.push({ state, stage });
  };
  if (o.states.includes(o.state)) ask(o.state, "low");
  if (o.want === "full") {
    if (!o.lowOnly && o.states.includes(o.state)) ask(o.state, "full");
    for (const st of o.states) if (st !== o.state) ask(st, "low");
  }
  return { bind, fetch };
}
