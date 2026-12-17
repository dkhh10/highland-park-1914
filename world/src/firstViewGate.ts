// First-view gate kinds (World.FIRST_VIEW_GATE, world.ts afterFirstView): the one list every user
// of the kinds reads, so a new gate cannot be missing from the `?fvgate=` diagnostic filter
// (D152 open item c: "bglate" was). No three.js import: unit tests and the UI read it directly.

/** Second-stage downloads that can wait for the first view. A new gate is added here and only here. */
export const FIRST_VIEW_GATE_KINDS = ["crowd", "bodies", "stages", "fulllm", "dress", "bg", "bglate", "tex"] as const;

export type FirstViewGateKind = (typeof FIRST_VIEW_GATE_KINDS)[number];

export function isFirstViewGateKind(k: string): k is FirstViewGateKind {
  return (FIRST_VIEW_GATE_KINDS as readonly string[]).includes(k);
}

/**
 * `?fvgate=` (diagnosis A/B only): a comma list of kinds, or "none". Unknown names are dropped and
 * returned in `unknown` so the caller can report them.
 */
export function parseFirstViewGate(v: string): { kinds: Set<FirstViewGateKind>; unknown: string[] } {
  const kinds = new Set<FirstViewGateKind>();
  const unknown: string[] = [];
  if (v.trim() === "none") return { kinds, unknown };
  for (const raw of v.split(",")) {
    const k = raw.trim();
    if (!k) continue;
    if (isFirstViewGateKind(k)) kinds.add(k);
    else unknown.push(k);
  }
  return { kinds, unknown };
}
