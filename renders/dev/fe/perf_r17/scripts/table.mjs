// Summarises check_perf results of a chain: one row per run. Usage: node table.mjs <tag> [md]
// 1 % low as the scorer: 1000 / mean of the slowest ceil(1 %) frame times; median as frameTimes median.
import { readFileSync, readdirSync, existsSync } from "node:fs";
const HERE = "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a53109bae242815f0/build/perf_r17/results";
const tag = process.argv[2];
const state = existsSync(`${HERE}/${tag}_state.jsonl`) ? readFileSync(`${HERE}/${tag}_state.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l.replace(/\t/g, " "))) : [];
const files = readdirSync(HERE).filter((f) => f.startsWith(tag + "_run") && f.endsWith(".json")).sort((a, b) => +a.match(/run(\d+)/)[1] - +b.match(/run(\d+)/)[1]);
const st = (t) => {
  const s = t.filter((x) => x > 0).sort((a, b) => a - b); const n = s.length; if (!n) return null;
  const k = Math.max(1, Math.ceil(n * 0.01)); const slow = s.slice(n - k);
  const med = s[Math.floor(n / 2)];
  return { n, medFps: 1000 / med, low1: 1000 / (slow.reduce((a, b) => a + b, 0) / k), over25: s.filter((x) => x > 25).length, max: s[n - 1], firstLong: t.findIndex((x) => x > 25) };
};
const rows = [];
for (const f of files) {
  const j = JSON.parse(readFileSync(`${HERE}/${f}`, "utf8"));
  const n = +f.match(/run(\d+)/)[1]; const b = f.match(/_([A-Z0-9a-z]+)\.json$/)[1];
  const s = state.find((x) => x.run === n) ?? {};
  const r = (i) => st(j.runs[i].frameTimesMs);
  const [h, m, l, g, k] = [0, 1, 2, 3, 4].map(r);
  rows.push({ run: n, build: b, at: j.measuredAt.slice(11, 16), freeMB: s.freeMB !== undefined ? Math.round(s.freeMB) : null, swapMB: s.swap ? +s.swap.match(/used = ([\d.]+)M/)[1] : null, load1: s.load ? +s.load.match(/[\d.]+/)[0] : null, therm: s.thermalPressure ?? null,
    high: h, medium: m, low: l, gl: g, k1000: k, readyMs: j.load[0].readyMs, ready50: j.load[1].readyMs, built50: j.load[1].worldBuiltMs, bytes50: j.load[1].transferredBytesAtBuilt, readyTier: ["high", "medium", "low"].map((t) => j.loadByTier[t].readyMs),
    peak: j.machineLoad.peakCompetingCores, mean: j.machineLoad.meanCompetingCores, busy: j.machineLoad.busy, bundle: j.bundleBytes, cpuHigh: j.runs[0].cpuMsPerFrameMedian, drawHigh: j.runs[0].drawCallsInfoMax, triHigh: j.runs[0].trianglesInfoMax, drawGl: j.runs[3].drawCallsInfoMax });
}
const f1 = (x) => x.toFixed(2);
const cell = (s) => `${f1(s.medFps)} / ${f1(s.low1)} (${s.over25})`;
if (process.argv[3] === "md") {
  console.log("| Run | Build | UTC | free MB / swap MB / load1 / thermal before | high 60x median / 1 % low (frames > 25 ms) [first long idx] | medium | low | WebGL2 medium: 1 % low / max ms (frames > 25 ms) | high 1000x | readyMs unthr / 50 Mbit (built) | competing peak / mean cores |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.run} | ${r.build} | ${r.at} | ${r.freeMB} / ${r.swapMB} / ${r.load1} / ${r.therm} | ${cell(r.high)} [${r.high.firstLong}] | ${cell(r.medium)} | ${cell(r.low)} | ${f1(r.gl.low1)} / ${r.gl.max.toFixed(0)} (${r.gl.over25}) | ${cell(r.k1000)} | ${r.readyMs} / ${r.ready50} (${r.built50}) | ${r.peak.toFixed(2)} / ${r.mean.toFixed(2)} |`);
} else console.log(JSON.stringify(rows.map((r) => ({ ...r, high: r.high && { ...r.high }, })), (k, v) => (typeof v === "number" ? +v.toFixed(2) : v), 1));
