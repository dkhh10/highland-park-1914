// Determinism and portability lint for sim/src (sim_api.md section 1). Greps the source for
// calls that differ between runs or between JS engines, and for Node/DOM-only APIs.

import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(__dirname, "..", "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : n.endsWith(".ts") ? [p] : [];
  });
}

/** Strip comments so documentation may name forbidden things. */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

const ALLOWED_MATH = ["sqrt", "floor", "ceil", "round", "abs", "min", "max", "imul", "trunc", "sign"];

const FORBIDDEN: [RegExp, string][] = [
  [/\bMath\.random\b/, "Math.random (use the seeded PRNG)"],
  [/\bDate\b/, "Date (simulation time is the integer clock)"],
  [/\bperformance\b/, "performance.now (wall clock)"],
  [/\bnew\s+(Map|Set|WeakMap|WeakSet)\b/, "Map/Set (iteration order follows allocation; state must be plain JSON)"],
  [/\*\*/, "** operator (pow)"],
  [/\b(setTimeout|setInterval|setImmediate|queueMicrotask|requestAnimationFrame)\b/, "timers"],
  [/\b(process|require|module\.exports|__dirname|Buffer)\b/, "Node-only API"],
  [/from\s+["']node:/, "Node built-in import"],
  [/\b(window|document|navigator|localStorage|self|globalThis|postMessage)\b/, "DOM / worker global"],
  [/\b(localeCompare|toLocaleString|Intl)\b/, "locale-dependent API"],
  [/\bcrypto\b/, "crypto"],
  [/\bfetch\s*\(/, "fetch"],
  [/\bfor\s*\([^)]*\bin\b/, "for...in (use Object.keys on plain objects)"],
  [/from\s+["'][^"']*scorer/, "sim must never import scorer"],
];

describe("sim/src determinism lint", () => {
  const all = files(SRC);
  it("finds the source files", () => {
    expect(all.length).toBeGreaterThan(5);
  });
  for (const f of all) {
    it(relative(SRC, f), () => {
      const c = code(readFileSync(f, "utf8"));
      const problems: string[] = [];
      for (const [re, why] of FORBIDDEN) if (re.test(c)) problems.push(why);
      for (const m of c.matchAll(/\bMath\.(\w+)/g)) if (!ALLOWED_MATH.includes(m[1])) problems.push(`Math.${m[1]}`);
      expect(problems).toEqual([]);
    });
  }
});
