// Builds world/layout/anim_map.json: every magneto operation id -> clip set, clip, tool, hand.
//
//   node world/tools/make_anim_map.mjs        (then: node world/tools/check_anim_map.mjs)
//
// Data in, data out. The only hand-written table is FAMILY below: what kind of motion each of
// the 29 reconstructed magneto operations is (docs/research/magneto_estimates.md sec.2). State B
// stations are derived from the sim's grouping parameters (magneto.B.stations.grouping_14,
// magneto.B_early.stations.grouping_18); the run-down tool per state from magneto.<S>.tool.rundown.
// An operation id that is not covered makes this script fail, and the check fails on any id in
// sim/params or sim/scenarios without a mapping.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), "utf8"));

// kind: which motion; part: what is in the hand; per op of the 29-op reconstruction
const FAMILY = {
  op01: { kind: "load", note: "load bare flywheel onto the rails" },
  // magnets come from boards (State A: bench behind the men; State B: the worker-side ledge), not the trough
  op02: { kind: "magnet", part: "part.magnet.v" }, op03: { kind: "magnet", part: "part.magnet.v" },
  op04: { kind: "magnet", part: "part.magnet.v" }, op05: { kind: "magnet", part: "part.magnet.v" },
  op06: { kind: "hands", note: "align magnets and check polarity by hand" },
  op07: { kind: "rundown", bit: "bit_socket" }, op08: { kind: "rundown", bit: "bit_socket" },
  op09: { kind: "rundown", bit: "bit_socket" }, op10: { kind: "rundown", bit: "bit_socket" },
  // D009 e: State A splits the bolt run-downs op07-op09 into halves a/b (same motion)
  op07a: { kind: "rundown", bit: "bit_socket" }, op07b: { kind: "rundown", bit: "bit_socket" },
  op08a: { kind: "rundown", bit: "bit_socket" }, op08b: { kind: "rundown", bit: "bit_socket" },
  op09a: { kind: "rundown", bit: "bit_socket" }, op09b: { kind: "rundown", bit: "bit_socket" },
  op11: { kind: "small", part: "part.spool.support" }, op12: { kind: "small", part: "part.spool.support" },
  op13: { kind: "small", part: "part.clamp.magnet" }, op14: { kind: "small", part: "part.clamp.magnet" },
  op15: { kind: "small", part: "part.clamp.magnet" }, op16: { kind: "small", part: "part.clamp.magnet" },
  op17: { kind: "rundown", bit: "bit_screwdriver" }, op18: { kind: "rundown", bit: "bit_screwdriver" },
  op19: { kind: "rundown", bit: "bit_screwdriver" }, op20: { kind: "rundown", bit: "bit_screwdriver" },
  op21: { kind: "tighten_brace", bit: "bit_screwdriver" }, op22: { kind: "tighten_brace", bit: "bit_screwdriver" },
  op23: { kind: "wrench" }, op24: { kind: "wrench" },
  // op25-op27 (lock-wiring, clamp gauge) were dropped from the scored model (D009 a, b); kept so the
  // clips stay mapped if a sensitivity scenario restores them
  op25: { kind: "lockwire" }, op26: { kind: "lockwire" },
  op27: { kind: "gauge" },
  op28: { kind: "hands", note: "final visual and hand check" },
  op29: { kind: "unload", note: "lift the finished magneto into the rack" },
};

function clipFor(kind, line, rundownTool, extra = {}) {
  const t = (set, tool, more = {}) => ({ set, clip: `${set}.${more.action ? more.action + "." : ""}${line}`, tool, ...more });
  switch (kind) {
    case "load": return t("place.heavy_part", null, { action: "load", prop: "unit" });
    case "unload": return t("place.heavy_part", null, { action: "unload", prop: "unit" });
    case "small": return t("place.small_part", null, { prop: extra.part });
    case "magnet": return t("place.small_part", null, { action: "magnet", prop: extra.part });
    case "hands": return t("work.generic", null);
    // the clip names the fastener the tool works on: magnet bolts (socket bit) or clamp screws
    case "rundown": {
      const action = extra.bit === "bit_socket" ? "bolt" : "screw";
      return rundownTool === "geared"
        ? t("fasten.geared_driver", "prop.tool.geared_driver", { action })
        : t("fasten.brace", "prop.tool.brace", { toolPart: extra.bit, action });
    }
    case "tighten_brace": return t("fasten.brace", "prop.tool.brace", { toolPart: extra.bit, action: "screw" });
    case "wrench": return t("fasten.wrench", "prop.tool.wrench");
    case "lockwire": return t("fasten.lockwire", "prop.tool.pliers");
    case "gauge": return t("inspect.gauge", "prop.tool.gauge_clamp", { secondaryTool: "prop.tool.hammer_copper" });
    default: throw new Error(`unknown kind ${kind}`);
  }
}

function strip(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null) out[k] = v;
  return out;
}

const params = {};
const opTimes = {};
const opKinds = {};
for (const f of ["magneto_A.json", "magneto_B.json"]) {
  const t = read(`sim/params/${f}`);
  for (const p of t.params) params[p.id] = p;
  for (const o of t.operations || []) {
    const ts = o.time_s && typeof o.time_s === "object" ? o.time_s.value : o.time_s;
    opTimes[o.op_id] = ts;
    opKinds[o.op_id] = o.time_s && typeof o.time_s === "object" ? { kind: o.time_s.kind, source: o.time_s.source } : null;
  }
}
const rundown = (state) => (String(params[`magneto.${state}.tool.rundown`]?.value ?? "").startsWith("geared") ? "geared" : "brace");
const lineOf = { A: "h27", B: "h35", B_early: "h35" };   // rail height params magneto.A/B.line.height
const toolState = { A: "A", B: "B", B_early: "B" };

const ops = {};
const fail = [];
function base(opKey, state) {
  const fam = FAMILY[opKey];
  if (!fam) { fail.push(`no FAMILY entry for ${opKey}`); return null; }
  return strip({ ...clipFor(fam.kind, lineOf[state], rundown(toolState[state]), fam), hand: "right", note: fam.note });
}

// State A: one op per station, ids magneto.opNN
for (const o of read("sim/params/magneto_A.json").operations) {
  const key = o.op_id.split(".").pop();
  const m = base(key, "A");
  if (m) ops[o.op_id] = { ...m, line: "h27", state: "A" };
}
// hand-slide push operations (<transportId>.push) of every scenario
const scenarios = fs.readdirSync(path.join(REPO, "sim", "scenarios")).filter((f) => /^magneto_.*\.json$/.test(f));
for (const f of scenarios) {
  const sc = read(`sim/scenarios/${f}`);
  for (const t of sc.transport || []) {
    if (t.push) ops[`${t.id}.push`] = { set: "push.slide", clip: `push.slide.${lineOf[sc.state] || "h27"}`, hand: "both", line: lineOf[sc.state] || "h27", state: sc.state, note: "push the flywheel to the next man" };
  }
}
// State B and B_early: stations grouping several reconstructed ops
function grouped(state, groupingId, opIdOf) {
  const g = params[groupingId];
  if (!g) { fail.push(`missing grouping parameter ${groupingId}`); return; }
  g.value.forEach((members, i) => {
    const segs = members.map((k) => {
      const m = base(k, state);
      // a grouping may name an op that State A splits into halves (op07 -> op07a + op07b)
      const w = opTimes[`magneto.${k}`] ?? Object.entries(opTimes)
        .filter(([id]) => new RegExp(`^magneto\\.${k}[a-z]$`).test(id)).reduce((a, [, v]) => a + v, 0);
      return m && strip({ op: `magneto.${k}`, ...m, hand: undefined, weight: w || undefined });
    }).filter(Boolean);
    const tot = segs.reduce((a, s) => a + (s.weight || 1), 0);
    segs.forEach((s) => (s.weight = Math.round(((s.weight || 1) / tot) * 1000) / 1000));
    // every weight is derived from the operation times of the sim parameter tables; it inherits
    // their attribution (estimate when any member time is an estimate)
    const kinds = members.map((k) => opKinds[`magneto.${k}`] ?? Object.entries(opKinds)
      .filter(([id]) => new RegExp(`^magneto\\.${k}[a-z]$`).test(id)).map(([, v]) => v)[0]);
    const est = kinds.some((k) => !k || k.kind === "estimate");
    const srcs = [...new Set(kinds.filter(Boolean).map((k) => k.source))].join(", ");
    segs.forEach((s) => (s.weight_src = est
      ? { source: "estimate", reason: `display only: share of the station time, op time_s / sum over ${members.map((k) => "magneto." + k).join(", ")} (sim/params op times, at least one an estimate; sources ${srcs})` }
      : { source: srcs, reason: "display only: share of the station time from the sourced op times" }));
    const main = segs.reduce((a, s) => (s.weight > a.weight ? s : a), segs[0]);
    ops[opIdOf(i + 1)] = strip({ set: main.set, clip: main.clip, tool: main.tool, toolPart: main.toolPart, prop: main.prop,
      hand: "right", line: lineOf[state], state, groupingParam: groupingId, segments: segs });
  });
}
const pad = (n) => String(n).padStart(2, "0");
grouped("B", "magneto.B.stations.grouping_14", (n) => `magneto.B.st${pad(n)}`);
grouped("B_early", "magneto.B_early.stations.grouping_18", (n) => `magneto.B_early.station.s${pad(n)}`);
// aggregate op of the B table (not used by a scenario): generic
ops["magneto.B.op_all"] = { set: "work.generic", clip: "work.generic.h35", hand: "right", line: "h35", state: "B", note: "aggregate operation, not used by a scenario" };

// cross-check the tools against the layout tool hints (first hint per op)
const hintsAgree = [];
for (const f of ["magneto_A.json", "magneto_B.json", "magneto_B_early.json"]) {
  const lay = read(`world/layout/${f}`);
  for (const [op, hints] of Object.entries(lay.toolHints || {})) {
    const m = ops[op];
    if (!m) continue;
    const ours = new Set([m.tool, ...(m.segments || []).map((s) => s.tool)].filter(Boolean));
    for (const h of hints) if (!ours.has(h)) hintsAgree.push(`${op}: layout hint ${h} not among mapped tools [${[...ours].join(", ")}]`);
  }
}

if (fail.length) { console.error("make_anim_map: " + fail.join("; ")); process.exit(1); }
const out = {
  schema: "anim-map/0.1",
  generatedBy: "world/tools/make_anim_map.mjs",
  clipCatalogue: "assets/char/char.worker.anim.json",
  frame: "clips assume the line in front of the worker (glTF +Z) at the layout standOff, measured from the line centre to the midpoint of his ankle joints (= the asset root), and material flowing to his right (-X)",
  sides: "A worker may stand on either side of the line (State A one side, D015; State B both sides per magneto.B.stations.side_14 / side_18, D022). Place him facing the line centre at standOff. Clips with flowDependent = true in the clip catalogue (push.slide, place.heavy_part.*) need flow to his right: where it runs to his left, mirror the instance (scale x -1, flip triangle winding); all other clips are flow-independent and stay right-handed. Parts sources are the layout props: State A reaches across the line into the trough beyond it and turns to the magnet boards on the bench behind; State B takes parts from the trough and magnet board on the ledge on his own side (char.worker.anim.json lineHeights.*.partsSources).",
  stateClips: { working: "by operation (ops below)", blocked: "wait.<line>", starved: "wait.<line>", waiting_part: "wait.<line>",
    resting: "idle.stand", idle: "idle.stand", walking: "walk.loop", carrying: "carry.loop", off: null },
  timeWarp: { source: "estimate", reason: "design rule of docs/interfaces/world_scene.md sec.8: the range over which a work clip can be slowed or sped before the motion reads wrong; not a historical value", min: 0.6, max: 1.6, rule: "n = max(1, round(D / clip.nominal_s)); rate = n * nominal_s / D; if rate is outside [1/1.6, 1/0.6] clamp it and loop (loop clips) or hold the last frame (one-shot clips). Segments of a grouped station share D by weight." },
  fallback: "work.generic.<line>; list the op id as a gap in the QA round",
  lines: { h27: "magneto.A.line.height", h35: "magneto.B.line.height" },
  ops: Object.fromEntries(Object.entries(ops).sort(([a], [b]) => a.localeCompare(b))),
  toolHintMismatches: hintsAgree,
};
fs.writeFileSync(path.join(REPO, "world", "layout", "anim_map.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`anim_map.json: ${Object.keys(ops).length} operation ids; tool-hint mismatches: ${hintsAgree.length}`);
for (const m of hintsAgree) console.log("  " + m);
