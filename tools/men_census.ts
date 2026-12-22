// What the men of both years do, as the choreography gives it: the list the clips are made for.
//   npx tsx tools/men_census.ts      (prints tables, writes build/men/census.json)
import { writeFileSync, mkdirSync } from "node:fs";
import { run } from "../world/stage/core/test/helpers";
import { parseView, viewToWorld } from "../world/stage/core/cameras";
{
  const out: Record<string, unknown> = {};
  for (const y of ["1913", "1914"] as const) {
    const n = new Map<string, { c: number; near: number; h: number[]; d: number[]; ex: Set<string> }>(); let frames = 0; const view: Record<string, number[][]> = {}; let men = 0;
    run(y, 480, (f, i) => {
      if (i % 60) return; frames++; men = f.men.length;
      for (const v of ["start", "along", "near", "between"]) { const [x, , z, yaw] = viewToWorld(parseView(v)); const dir = [-Math.sin(yaw), -Math.cos(yaw)]; const b = [0, 0, 0, 0, 0, 0]; for (const m of f.men) { const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz); if ((dx * dir[0] + dz * dir[1]) / Math.max(d, .01) < .62) continue; b[d < 2.6 ? 0 : d < 5 ? 1 : d < 10 ? 2 : d < 25 ? 3 : d < 50 ? 4 : 5]++; } (view[v] ??= []).push(b); }
      const [sx, , sz] = viewToWorld(parseView("start"));
      for (const m of f.men) {
        const k = `${m.action}|${m.action === "work" ? m.reach : "-"}|${m.carrying ?? "-"}|${m.speed > .22 ? "moving" : "still"}`, e = n.get(k) ?? { c: 0, near: 0, h: [], d: [], ex: new Set<string>() };
        e.c++; if (Math.hypot(m.x - sx, m.z - sz) < 25) e.near++;
        if (m.target) { e.h.push(m.target[1] - m.y); e.d.push(Math.hypot(m.target[0] - m.x, m.target[2] - m.z)); } if (m.op) e.ex.add(m.op.replace(/chassis\.[AB]\./, "")); n.set(k, e);
      }
    });
    const q = (a: number[], p: number) => { const s = [...a].sort((x, z) => x - z); return s.length ? s[Math.floor((s.length - 1) * p)].toFixed(2) : "-"; };
    console.log(`\n== ${y}: ${men} men, ${frames} samples\naction|reach|carrying|moves   men on average   within 25 m   hand height p5/50/95   hand distance p5/50/95   ops`);
    for (const [k, e] of [...n].sort((a, b) => b[1].c - a[1].c)) console.log(k.padEnd(44), (e.c / frames).toFixed(1).padStart(7), (e.near / frames).toFixed(1).padStart(7), `  ${q(e.h, .05)}/${q(e.h, .5)}/${q(e.h, .95)}  ${q(e.d, .05)}/${q(e.d, .5)}/${q(e.d, .95)}  `, [...e.ex].slice(0, 9).join(" "));
    for (const [v, l] of Object.entries(view)) console.log("in view", v, "bands <2.6 <5 <10 <25 <50 more; mean", [0, 1, 2, 3, 4, 5].map((b) => (l.reduce((a, r) => a + r[b], 0) / l.length).toFixed(1)).join(" "), "max", [0, 1, 2, 3, 4, 5].map((b) => Math.max(...l.map((r) => r[b]))).join(" "));
    out[y] = [...n].map(([k, e]) => [k, e.c / frames, e.near / frames]);
  }
  mkdirSync("build/men", { recursive: true }); writeFileSync("build/men/census.json", JSON.stringify(out));
}
