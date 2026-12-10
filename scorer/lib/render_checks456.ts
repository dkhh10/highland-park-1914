// Round-report sections for checks 4 (visual), 5 (interaction) and 6 (performance).

import type { CheckResult } from "./types";
import { TOUR_DUP_TOL } from "../checks/check4_visual";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const esc = (s: unknown) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const f2 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? "n/a" : x.toFixed(2));

export function renderCheck4(c: CheckResult): string[] {
  const L: string[] = [`## Check 4: ${c.name}`, "", c.reason ?? `score ${f2(c.score)}`, ""];
  const d = c.details as Any;
  if (!d) return L;
  L.push("Score = mean of R = 100 x (rubric average over all scored images - 1) / 4 and F = 100 x min(1, fool rate / 40 %). Pass needs every gate below (scorer.md, check 4).", "");
  if (d.gates) {
    L.push("| Gate | Met | Measured |", "|---|---|---|");
    for (const g of d.gates as Any[]) L.push(`| ${esc(g.name)} | ${g.ok ? "yes" : "NO"} | ${esc(g.detail)} |`);
    L.push("");
  }
  if ((d.photos ?? []).length) {
    L.push("| Photo | Render | Geometry | Materials | Lighting | People | Props | Period | Mean |", "|---|---|---|---|---|---|---|---|---|");
    for (const p of d.photos as Any[]) L.push(`| ${p.photo} | ${p.render} | ${p.rubric.geometry} | ${p.rubric.materials} | ${p.rubric.lighting} | ${p.rubric.people} | ${p.rubric.props} | ${p.rubric.period} | ${f2(p.mean)} |`);
    L.push("");
  }
  if ((d.tour ?? []).length) {
    L.push("| Waypoint | Render | Width | Mean |", "|---|---|---|---|");
    for (const w of d.tour as Any[]) L.push(`| ${w.waypoint} | ${w.render} | ${w.width ?? "?"} | ${f2(w.mean)} |`);
    L.push("");
  }
  const tr = d.tourReview as Any;
  if (tr) {
    const box = (b: Any) => (b ? `X ${b.X[0]}-${b.X[1]} ft, Y ${b.Y[0]}-${b.Y[1]} ft` : "n/a");
    L.push(`Tour waypoints (check 4c, world/cameras/tour.json): ${tr.status === "ok" ? "approved" : tr.status === "not_run" ? "**4c not run**" : "**4c invalid**"}${tr.reason ? `: ${esc(tr.reason)}` : ""}. Approved by: ${esc(tr.approvedBy ?? "nobody")}; approval hash ${tr.approvedSha256 ? `${String(tr.approvedSha256).slice(0, 16)}...` : "none"}, waypoints now ${tr.waypointsSha256 ? `${String(tr.waypointsSha256).slice(0, 16)}...` : "n/a"} (\`npm run tour:hash\`). ${tr.waypoints} waypoints, bounding box ${box(tr.waypointBox)}; built slice (${(tr.sliceDepartments ?? []).join(", ") || "none found"}) ${box(tr.sliceBox)}; share of the slice's floor box inside the waypoint box ${tr.sliceCoverage === null ? "n/a" : `${(100 * tr.sliceCoverage).toFixed(1)} %`}; waypoints inside the slice box ${tr.waypointsInsideSlice} of ${tr.waypoints}. Same-pose pairs (within ${TOUR_DUP_TOL.m} m and ${TOUR_DUP_TOL.deg} deg): ${(tr.duplicates ?? []).length ? (tr.duplicates as Any[]).map((x) => `${x.a} = ${x.b}`).join(", ") : "none"}.`, "");
  }
  if ((d.renderCommits ?? []).length) {
    L.push(`Build commits recorded by the scored renders: ${(d.renderCommits as Any[]).map((x) => `${x.commit === null ? "none recorded (rendered before scorer v0.4)" : x.commit.slice(0, 10) + (x.treeClean === false ? " (modified tracked files)" : "")}: ${x.renders}`).join("; ")}.`, "");
  }
  const tc = d.renderTierCheck as Any;
  if (tc) {
    const counts: Record<string, number> = {};
    for (const r of tc.renders as Any[]) counts[`${r.tier ?? "?"}/${r.backend ?? "?"}`] = (counts[`${r.tier ?? "?"}/${r.backend ?? "?"}`] ?? 0) + 1;
    L.push(`Render tier (v0.5, flag only, no score effect): scored renders by tier/backend from their sidecars: ${Object.entries(counts).map(([k, n]) => `${k}: ${n}`).join("; ") || "none"}; check 6 measured the desktop budgets at ${tc.measured ? `${tc.measured.tier}/${tc.measured.backend}` : "no desktop run"}. ${tc.flag ? `**FLAG: ${esc(tc.flag)}.**` : "Same tier and backend."}`, "");
  }
  if (d.blind && !d.blind.valid) L.push(`Blind test INVALID: ${esc(d.blind.invalidReason)}. No fool rate is computed from it.`, "");
  if (d.blind && d.blind.valid) {
    L.push(`Blind test: viewer ${esc(d.blind.viewer ?? "?")}, ${d.blind.blind ? "blind" : "NOT blind (had seen the images)"}; fooled ${d.blind.fooled} of ${d.blind.pairs}.`, "");
    L.push("| Pair | Photo | Pick | Confidence | Real | Fooled |", "|---|---|---|---|---|---|");
    for (const r of d.blind.rows as Any[]) L.push(`| ${r.pair} | ${r.photo} | ${r.pick} | ${r.confidence} | ${r.real} | ${r.fooled ? "yes" : "no"} |`);
    L.push("");
  }
  if (c.failures.length) {
    L.push(d.problems?.length ? "File refused:" : "Not met:", "");
    for (const f of c.failures) L.push(`- ${esc(f)}`);
    L.push("");
  }
  return L;
}

export function renderCheck5(c: CheckResult): string[] {
  const L: string[] = [`## Check 5: ${c.name}`, "", c.reason ?? `score ${f2(c.score)}`, ""];
  const d = c.details as Any;
  if (!d || !d.capabilities) {
    if (d?.stderrTail) L.push("```", String(d.stderrTail).trim().slice(-1200), "```", "");
    return L;
  }
  L.push(`Run \`${d.runId}\` in this invocation (commit ${String(d.commit).slice(0, 10)}, ${d.seconds} s; ${esc(d.browser)}, renderer ${d.backend}). Score = share of the ${d.capabilities.length} required capabilities passing, each recomputed from its checks; pass = 100 %; excellent = pass + no console or page error + no frame over 100 ms.`, "");
  L.push("| Capability | Pass | Evidence |", "|---|---|---|");
  for (const r of d.capabilities as Any[]) {
    const ev = r.pass ? (r.checks as Any[]).map((x) => `${x.name}: ${x.detail}`).join("; ") : r.reason;
    L.push(`| ${r.id} ${esc(r.capability)} | ${r.pass ? "PASS" : "FAIL"} | ${esc(String(ev).slice(0, 600))} |`);
  }
  L.push("");
  const changed = (d.capabilities as Any[]).filter((r) => Array.isArray(r.kpiRowsChanged));
  if (changed.length) {
    L.push("KPI panel rows that changed against the no-change run after 2 simulated minutes (what-if capabilities; C4d and C4e pass on these rows, QA round 04 C5):", "");
    for (const r of changed) L.push(`- ${r.id}: ${r.kpiRowsChanged.length ? r.kpiRowsChanged.join(", ") : "none"}`);
    L.push("");
  }
  const fl = d.flow as Record<string, Any> | undefined;
  if (fl && Object.keys(fl).length) {
    L.push("C4d and C4e, flow or supply effect (v0.5): flow = a throughput, WIP, lead-time, interval or labour-per-unit row moved by more than seed noise (sample SD of that panel figure over the scorer's seeds in the no-change run of the same protocol, headless); other rows alone are a supply effect only (the capability passes, excellent is withheld).", "");
    const g = (x: number | null | undefined, n = 3) => (x === null || x === undefined || !Number.isFinite(x) ? "n/a" : Number(x.toFixed(n)).toString());
    for (const [id, f] of Object.entries(fl)) {
      L.push(`**${id}: ${f.flow ? "flow" : "supply effect only"}.** Evidence: ${esc(f.evidence)} (${esc(f.evidenceNote)}); seeds ${(f.seeds as number[]).join(", ")}${id === "C4e" ? `, t0 per seed ${(f.t0s as number[]).map((t) => (t / 60000).toFixed(1)).join(", ")} min` : ""}. Supply rows that changed: ${(f.supplyRows as string[]).length ? (f.supplyRows as string[]).join(", ") : "none"}.`, "");
      const rows = (f.rows as Any[]).filter((r) => (r.delta !== null && r.delta !== 0) || (r.meanEffect !== null && Math.abs(r.meanEffect) > 1e-9));
      if (rows.length) {
        L.push("| Flow row | Before | After | Change | Seed noise (SD) | Beyond noise | Mean change over seeds |", "|---|---|---|---|---|---|---|");
        for (const r of rows) L.push(`| ${r.row} | ${g(r.before)} | ${g(r.after)} | ${g(r.delta)} | ${g(r.noise)} | ${r.beyondNoise ? "yes" : "no"} | ${g(r.meanEffect)} |`);
        L.push("");
      } else L.push("No flow row changed in the browser run or on average over the seeds.", "");
    }
  }
  for (const p of (d.flowProblems ?? []) as string[]) L.push(`- Flow evaluation: ${esc(p)}`);
  const e = d.excellentDetail ?? {};
  L.push(`Excellent: ${d.excellent ? "yes" : "no"}. Console errors ${e.consoleErrors === null ? "n/a" : e.consoleErrors.length}, page errors ${e.pageErrors === null ? "n/a" : e.pageErrors.length}, frames over 100 ms ${e.longFramesOver100ms ?? "n/a"} of ${e.framesSeen ?? "n/a"}, max frame ${f2(e.maxFrameMsLast600)} ms (last 600 frames per page load). Measurement note from the script: ${esc(e.measurementNote ?? "none")}.`, "");
  return L;
}

/** The phone records check 6 read (v0.5), always with the owner-reported note. */
export function renderPhone(p: Any): string[] {
  if (!p) return [];
  const L: string[] = [`Phone records (docs/qa/phone/, entered with \`npm run phone:record\`): **${esc(p.note)}.**`, ""];
  if (!(p.records ?? []).length) return [...L, "No phone record.", ""];
  L.push("| Record | Valid | Build | Counted | Device | Tier / backend | Viewport | Median fps | 1 % low fps | Frames | Tour | Load complete s | Qualifies for 'loads' | Entered by, at |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const e of p.records as Any[]) {
    const r = e.record;
    if (!r) {
      L.push(`| ${e.file} | NO: ${esc(e.problems.join("; "))} | | no | | | | | | | | | | |`);
      continue;
    }
    L.push(`| ${e.file} | yes | ${r.commit.slice(0, 10)}${r.code.dirtyBuild ? " (modified tree)" : ""}: ${esc(e.relation?.status)} | ${e.counted ? "yes" : "no"} | ${esc(r.browser)}; ${esc(r.device.screen ?? "?")} | ${r.tier} / ${r.backend} | ${r.viewport} | ${r.medianFps} | ${r.low1Fps} | ${r.frames} | ${r.code.durationS} of ${r.code.requestedS} s | ${r.code.completeS ?? "-"} | ${e.qualifies.loads ? "yes" : `no: ${esc(e.qualifies.why)}`} | ${esc(r.enteredBy)}, ${esc(r.enteredAt)} |`);
  }
  L.push("");
  for (const e of (p.records as Any[]).filter((x) => x.relation)) L.push(`- ${e.file}: ${esc(e.relation.detail)}`);
  L.push("");
  return L;
}

export function renderCheck6(c: CheckResult): string[] {
  const L: string[] = [`## Check 6: ${c.name}`, "", c.reason ?? `score ${f2(c.score)}`, ""];
  const d = c.details as Any;
  if (!d || !d.budgets) {
    if (d?.stderrTail) L.push("```", String(d.stderrTail).trim().slice(-1200), "```", "");
    L.push(...renderPhone(d?.phone));
    return L;
  }
  L.push(`Measured in this invocation (${(d.attempts as Any[]).map((a) => `run \`${a.runId}\`${a.busy ? `, ${a.busy.busy ? "BUSY" : "idle"}: ${a.busy.detail}` : ""}`).join("; ")})${d.waitedForIdle ? `; ${d.waitedForIdle}` : ""}. ${esc(d.browser)}; machine ${esc(d.machine?.cpu)} (${d.machine?.cores} cores); viewport ${d.viewport}; bundle ${d.bundleBytes} bytes.`, "");
  if (d.gpu) {
    const gp = d.gpu as Any;
    const cl = (gp.competingGpuClients as Any[]).slice(0, 6).map((c) => `${esc(c.comm)} (up to ${Number(c.maxCores).toFixed(2)} cores, ${c.intervals} interval(s))`).join(", ");
    L.push(`GPU (v0.5, information only, not the trust rule): whole-GPU device utilisation peak ${gp.peakDeviceUtilPct ?? "n/a"} %, mean ${gp.meanDeviceUtilPct ?? "n/a"} % over ${gp.samples} samples (own rendering included); GPU-holding processes outside the run's own tree that used CPU: ${cl || "none"}. ${esc(gp.note)}`, "");
  } else L.push("GPU (v0.5): no GPU figures in this result (recorded from scorer v0.5 on macOS only).", "");
  L.push("Budgets as written in checklist 6 (score = 100 x met / 6; pass = desktop median and 1 % low met and phone loads; excellent = all met). Readings in scorer.md, check 6.", "");
  L.push("| Budget | Met | Measured | Detail |", "|---|---|---|---|");
  for (const b of d.budgets as Any[]) L.push(`| ${esc(b.what)} | ${b.met ? "yes" : b.measured ? "NO" : "not measured"} | ${esc(b.value)} | ${esc(b.detail)} |`);
  L.push("");
  L.push(...renderPhone(d.phone));
  L.push("| Run | Speed | Frames | Median fps | 1 % low fps (mean slowest 1 %) | 99th pct fps | Max frame ms | Draw calls | Triangles (camera pass) |", "|---|---|---|---|---|---|---|---|---|");
  for (const r of d.runs as Any[]) L.push(`| ${r.backend} ${r.tier} | ${r.speed}x | ${r.rawFrames} | ${f2(r.scorer?.medianFps)} | ${f2(r.scorer?.low1Fps)} | ${f2(r.scorer?.p99Fps)} | ${f2(r.maxMs)} | ${r.drawCallsInfoMax} | ${r.trianglesCameraPassMax} |`);
  L.push("");
  const hs = (d.runs as Any[]).filter((r) => r.hitches);
  if (hs.length) {
    const t = hs[0].hitches.thresholdMs;
    const r3 = (x: Any, d = 1) => (x ? `${x.min.toFixed(d)} / ${x.median.toFixed(d)} / ${x.max.toFixed(d)}` : "n/a");
    L.push(`Hitches per run (raw report for the frontend, not a budget): frames over ${t} ms, their duration, the gap between consecutive hitches (min / median / max), and how many of the frames faster than 0.9 x the 60 Hz period come right after a hitch (catch-up frames).`, "");
    L.push(`| Run | Speed | Frames | Hitches (> ${t} ms) | Duration ms | Period, frames | Period, ms | Catch-up frames after a hitch | All frames < 0.9 x period | First hitch frames |`, "|---|---|---|---|---|---|---|---|---|---|");
    for (const r of hs) {
      const h = r.hitches;
      L.push(`| ${r.backend} ${r.tier} | ${r.speed}x | ${h.frames} | ${h.count} | ${r3(h.durationsMs)} | ${r3(h.periodFrames, 0)} | ${r3(h.periodMs, 0)} | ${h.catchUpAfterHitch} | ${h.fasterThanCapTotal} | ${(h.indices as number[]).slice(0, 12).join(", ")}${h.indices.length > 12 ? ", ..." : ""} |`);
    }
    L.push("");
  }
  return L;
}
