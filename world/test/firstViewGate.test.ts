// fe-firstview-hold (D152 open item c): the `?fvgate=` diagnostic filter must accept every gate the
// World defines. The kinds live in one list (world/src/firstViewGate.ts); these tests fail when a
// gate is used in the world without being in that list, or when the UI filters against a list of
// its own again.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FIRST_VIEW_GATE_KINDS, parseFirstViewGate } from "../src/firstViewGate";

const SRC = resolve(__dirname, "..", "src");
const UI = resolve(__dirname, "..", "..", "ui", "src");

/** Gate names the world's code uses: afterFirstView("x", ...), firstViewGate.has("x"), FIRST_VIEW_GATE's literal. */
function usedKinds(): Set<string> {
  const out = new Set<string>();
  for (const f of ["world.ts", "crowd.ts", "background.ts"]) {
    const t = readFileSync(resolve(SRC, f), "utf8");
    for (const m of t.matchAll(/afterFirstView\(\s*"([a-z]+)"/g)) out.add(m[1]);
    for (const m of t.matchAll(/firstViewGate\.has\(\s*"([a-z]+)"\s*\)/g)) out.add(m[1]);
    const lit = /FIRST_VIEW_GATE\s*:[^=]*=\s*\[([^\]]*)\]/.exec(t);
    if (lit) for (const m of lit[1].matchAll(/"([a-z]+)"/g)) out.add(m[1]);
  }
  return out;
}

describe("first-view gate kinds", () => {
  it("every gate the world uses is in FIRST_VIEW_GATE_KINDS, and every listed kind is used", () => {
    const used = usedKinds();
    expect(used.size).toBeGreaterThan(0);
    for (const k of used) expect(FIRST_VIEW_GATE_KINDS as readonly string[]).toContain(k);
    for (const k of FIRST_VIEW_GATE_KINDS) expect([...used]).toContain(k);
  });

  it("the ?fvgate= parser accepts every kind, including bglate", () => {
    const { kinds, unknown } = parseFirstViewGate(FIRST_VIEW_GATE_KINDS.join(","));
    expect([...kinds].sort()).toEqual([...FIRST_VIEW_GATE_KINDS].sort());
    expect(unknown).toEqual([]);
    expect(parseFirstViewGate("bglate").kinds.has("bglate")).toBe(true);
  });

  it("'none' selects nothing; unknown names are reported, not kept", () => {
    expect(parseFirstViewGate("none").kinds.size).toBe(0);
    const r = parseFirstViewGate("bodies, nosuch,,stages");
    expect([...r.kinds]).toEqual(["bodies", "stages"]);
    expect(r.unknown).toEqual(["nosuch"]);
  });

  it("the UI's ?fvgate= filter uses the shared parser, not a list of its own", () => {
    const t = readFileSync(resolve(UI, "main.tsx"), "utf8");
    expect(t).toMatch(/parseFirstViewGate\(/);
    // A hand-written list of gate names anywhere in main.tsx would drift again.
    expect(t).not.toMatch(/\[\s*"crowd"\s*,\s*"bodies"/);
    expect(t).not.toMatch(/"bglate"/);
  });
});
