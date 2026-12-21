// Generates slice 3's estimates table (sim/params/motor_estimates.json) and its scenarios
// (sim/scenarios/slice3/*.json, schema netscenario/0.1, run by sim/src/net).
//   npx tsx sim/node/gen_motor.ts
//
// Blind-estimate statement (sim engineer, 2026-12-20, branch sim-slice3): every value below was
// fixed from operation-level evidence, physical reasoning or the D211 rulings before the first
// slice-3 run. No slice-3 output figure was read: the slice-3 targets proposal, the holdout
// files, the predictions and the chassis KPI evidence were not opened (D211 holdout guard). No
// chassis table, scenario or code path is changed; the frozen chassis truck capacity is only
// referenced (D211 holdout guard). Motor output is not coupled into the chassis line here.
//
// Rulings applied (docs/decisions.md D211): C-M1 hand-pushed baseline, chain on rails as a
// sensitivity with estimated speed and spacing; C-M2 two complete parallel lines, op 70 shared;
// C-M3 one position per operation per line with the printed crew, staffing totals are not
// inputs; C-M4 State A October 1913, State B 500 men (472 alternative), both only compared;
// C-M6 no input changed for the work-content gap; C-M7 State A baseline includes the walking
// share 0.444, sensitivity 0; C-M10/C-M11 19 blocks with the elastic 1914 test in B, the 1913
// fixed-time test frame in A; C-M12 old-style piston time is a gap (not simulated); C-M13 op 19 1/2
// as printed.
// Transmission and cover operation times are gaps: neither job is simulated. Their products are
// treated as always available at ops 66 and 73-74 (no labour counted, no number invented).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PARAM_DIR, SCENARIO_DIR } from "./files";

type P = Record<string, unknown>;
const ref = (id: string) => ({ param: id });

// ------------------------------------------------------------------ estimates table
const est = (id: string, value: number | string, unit: string, source: string, locator: string, notes: string, extra: P = {}): P => ({
  id, value, unit, kind: "estimate", source, locator, quote: "", ocr_verified: false, confidence: "low", applies_from: null, applies_to: null, notes, ...extra,
});
const fact = (id: string, value: number, unit: string, kind: "sourced" | "derived", source: string, locator: string, quote: string, notes: string): P => ({
  id, value, unit, kind, source, locator, quote, ocr_verified: true, confidence: "high", applies_from: null, applies_to: null, notes,
});

const params: P[] = [
  // worker performance: D010 (d) / D105 / D013 F5: no fitted value carries to another line
  est("motor.est.worker.pace", 1, "factor", "S155", "chapter on rating (standard pace = 100)", "Neutral pace. D010 (d) and D105: no value fitted on the magneto line is carried to another line; pace is 1.0."),
  est("motor.est.worker.spread", 0.49, "factor", "S155", "docs/research/worker_variability_sources.md section 1; D013 F5", "Half-width of the triangular factor on manual operation times, CV 0.20 (spread = CV x sqrt(6)), the set fixed for the chassis line in D013 F5 before any chassis run and reused unchanged here. Low confidence; sensitivity range 0.24-0.73.", { range: [0.24, 0.73] }),
  est("motor.est.worker.allowance", 0.083, "share", "S155", "leaf 352 (allowances), as in D013 F5", "Personal and fatigue allowance 9 % of basic time = share 0.083 of paid time, the D013 F5 set reused unchanged.", { range: [0, 0.099] }),

  // structure statements (basis text; never read as numbers)
  est("motor.est.structure.positions", "one_position_per_operation_per_line", "text", "S001", "pp.118-127; D211 C-M3", "D211 C-M3: one work position per operation per line with the printed crew; the staffing totals (472, 500, 1,100 men) are not inputs to positions. Blocking between positions: a motor stays at its position until the next one is free (no buffer on the ways unless named)."),
  est("motor.est.structure.transmission", "transmission_and_cover_not_simulated", "text", "S001", "p.115, p.124 (op 66), pp.284-286", "Transmission-cover and gearset operation times are gaps (slice3_inputs.md section 6). Neither job is simulated: the transmission (op 66) and the cover (ops 73-74) are taken as always available at the line, with no labour counted. Their sourced headcounts (23 cover men) appear only in the headcount comparison."),
  est("motor.est.structure.rough_cylinders", "unlimited_at_op1", "text", "S147", "p.21 (assembly begins where the cylinder machine shop ends)", "Rough cylinders from cylinder machining are always available at op 1 (machining is outside slice 3)."),
  est("motor.est.B.structure.op59", "timing_bench_one_man_per_motor_parallel", "text", "S001", "p.124 op 59, p.122 caption", "Op 59 is a separate bench where each man times his own motor (caption: 'All men at this bench'); per C-M3 one place per line with the printed 1 man. A man added at op 59 adds a place."),
  est("motor.est.A.structure.cylinder_set", "one_set_of_cylinder_machines", "text", "S145", "AM 12 Jun 1913 pp.973-975, Figs. 18-24", "State A: ops 1-28 at the cylinder-preparation machines, one set (S145 describes one broaching press, one valve-seating machine, one steam box, one water test), one position per operation as in the 1914 list; the motor is then built by one man at a bench (S147 p.21, low)."),

  // State B line
  est("motor.est.B.op59.places_per_line_photo", 2, "men", "S001", "p.122 (leaf 145), photograph 'Operation 59-Ford Motor Assembly'; docs/research/slice3_inputs.md section 12.1; D214 ruling 2", "SENSITIVITY ONLY (D214 ruling 2, scenario motor_B_op59_photo). The undated photograph shows four men at the op 59 bench (the historian's count, low confidence); whether all four did op 59 and whether the bench served one line or both is not stated. Four places in total, entered as two one-man places per line so that everything else stays as the baseline (one op 59 station per line). The baseline keeps the printed 1 man per line (2 in total), which is the page's lower bound (D214 ruling 1)."),
  est("motor.est.B.push.time_s", 3, "s", "S133; S149", "MTM-1 walk and push elements as in the chassis estimates", "Pushing a motor on its stand along the ways to the next position: positions about 3 ft apart (motor.B.line.length 140 ft over about 47 positions of the second segment), two obstructed paces W-PO (34 TMU, 1.2 s) plus grasp, start and release (about 50 TMU) for a heavy unit. Elapsed, done by the station's crew after its work. Range 2-6 s.", { range: [2, 6] }),
  est("motor.est.B.slide27.capacity", 3, "units", "S001", "p.117 caption (gravity slide to op 28)", "Cylinders standing on the gravity slide between op 27 and op 28 (101-lb castings on a short slide). Range 1-6.", { range: [1, 6] }),
  est("motor.est.B.testq.capacity", 6, "units", "S001", "p.132 ('the floor must be kept clear of untested motors'), p.124 op 84 (small wooden stand on rollers)", "Motors on their small wooden stands waiting for a free block, both lines together. Kept small by the quoted rule. Range 2-19.", { range: [2, 19] }),
  est("motor.est.B.tested.capacity", 10, "units", "S001", "p.133 (truck loads)", "Tested motors waiting for the truck: two truck loads. Range 5-20.", { range: [5, 20] }),
  est("motor.est.B.cam_buffer.capacity", 2, "units", "S001", "p.121 (cam-shaft bench level with the line)", "Finished camshafts between the cam-shaft bench and op 46 (hand to hand at a bench beside the line). Range 1-5.", { range: [1, 5] }),
  est("motor.est.B.piston_shelf.capacity", 16, "units", "S001", "pp.108-109 (shelves by four weight classes)", "Piston-and-rod assemblies on the shelf rack beside op 49, all classes together: four motors' worth. Classes are not modelled. Range 8-64.", { range: [8, 64] }),
  fact("motor.est.B.pistons_per_motor", 4, "units", "derived", "S001", "p.123 ops 49, 55, 56", "Pull No. 1 and No. 4 rods ... assemble No. 2 and No. 3 rods", "Four piston-and-rod assemblies per motor."),
  fact("motor.est.B.camshafts_per_motor", 1, "units", "derived", "S001", "p.121 op 46", "Drive cam-shaft in cylinder", "One camshaft per motor."),
  fact("motor.est.B.op70.men", 1, "men", "derived", "S001", "p.124 (leaf 147) op 70", "Blow out motor. One man will take care of two lines ... 25", "One man shared by the two lines; he spends the printed 25 s on each motor (so the printed time is one man's time per motor)."),
  est("motor.est.B.op66.men", 1, "men", "S001", "p.124 op 66 ('Hand transmission', men '..', 235 s)", "Men not printed (C-M9). At least one man hands the 98-lb transmission onto the motor; the printed 235 s is kept as the elapsed time with that one man. Range 1-2.", { range: [1, 2] }),
  fact("motor.est.both.op27.crew_alt", 2, "men", "sourced", "S001", "p.119 (leaf 142) op 27", "27. Take cylinder from lime. In lathe, ream. Put on slide ... 1 ... 160, or 2 ... 98", "The printed two-man alternative of op 27."),
  fact("motor.est.both.op27.time_2men_s", 98, "s", "sourced", "S001", "p.119 (leaf 142) op 27", "27. Take cylinder from lime. In lathe, ream. Put on slide ... 1 ... 160, or 2 ... 98", "Elapsed time of op 27 with two men; used only when a second man is added (what-if). Carried back to State A like the other 1914 times."),
  fact("motor.est.both.op27.max_men", 2, "men", "derived", "S001", "p.119 (leaf 142) op 27", "or 2 ... 98", "Op 27 is the one operation for which the source shows two men sharing it."),
  est("motor.est.both.test.handling_s", 90, "s", "S001", "p.132 ('enough helpers to handle the motors on and off the test-blocks')", "Block occupied while a motor is lifted on, coupled to the drive, uncoupled and lifted off: hoist each way about 30 s, coupling and uncoupling about 15 s each. Paced manual time (pace x draw). Range 45-180 s.", { range: [45, 180] }),
  est("motor.est.B.test.fault_share", 0.1, "share", "S001", "pp.132-133 (50 listed faults; fault cards; repair and re-trial)", "No rate is printed. A share of trials found faulty, independent per trial; chosen low because a 4-man repair group serves 19 blocks. Range 0.02-0.30; it changes repair-group load and lead time, not the line's rate unless the test bay binds.", { range: [0.02, 0.3] }),
  est("motor.est.B.test.helpers", 4, "men", "S001", "p.132 ('enough helpers')", "Helpers lifting motors on and off 19 blocks: two pairs. Paid men with no modelled work (overhead). Range 2-8.", { range: [2, 8] }),
  est("motor.est.B.truck.trucks", 1, "count", "S001", "p.133 (truck loads of 5)", "One truck on the run from Block Test to the chassis lines. Range 1-2.", { range: [1, 2] }),
  est("motor.est.B.truck.crew", 2, "men", "S001", "p.133", "Two men push a loaded truck of five motors. Range 1-3.", { range: [1, 3] }),
  est("motor.est.B.truck.load_s", 45, "s", "S001", "p.133", "Hoisting one motor onto the truck. Range 30-120 s per motor.", { range: [30, 120] }),
  est("motor.est.B.truck.unload_s", 45, "s", "S001", "p.133", "Setting one motor down within reach of the chassis line's engine hoist. Range 30-120 s per motor.", { range: [30, 120] }),
  est("motor.est.both.walk.speed", 314.47, "ft/min", "S149; S133", "MTM-1 W-P: 1 ft per 5.3 TMU", "Unloaded walking (truck going back); the same MTM derivation as the chassis estimates' walking speed, recomputed, not referenced."),
  est("motor.est.both.truck.loaded_speed", 277.47, "ft/min", "S149; S133", "MTM-1 W-PO 17.0 TMU per 2.83-ft pace", "Pushing a loaded hand truck; the same MTM derivation as the chassis estimates' loaded-truck speed, recomputed, not referenced."),
  // State B chain-on-rails sensitivity (C-M1)
  est("motor.est.B.chain.speed", 44, "in/min", "S001", "p.103 ('chain-driven on rails', 4 May 1914); magneto chain speed as the nearest sourced light-line chain", "SENSITIVITY ONLY. No motor-line chain speed is printed. Taken equal to the 1914 magneto chain (the slowest chain S001 gives as in use). Range 18-72 in/min.", { range: [18, 72] }),
  est("motor.est.B.chain.spacing", 36, "in", "S106", "Feb 1914 plan (motor.B.line.length) over the positions of the second segment", "SENSITIVITY ONLY. Motor spacing on the chain: 140 ft over about 47 positions = 3 ft. Range 30-48 in.", { range: [30, 48] }),

  // State A
  est("motor.est.A.push.time_s", 10, "s", "S145; S133", "AM 12 Jun 1913 pp.973-975 (machines in sequence); MTM-1 walk", "Moving a 101-lb cylinder from one preparation machine to the next (hoist or roll about 10 ft): pick up and set down about 8 s, walk 10 ft at 277 ft/min about 2 s. Range 5-30 s.", { range: [5, 30] }),
  est("motor.est.A.bench_queue.capacity", 10, "units", "S145", "p.975 Fig. 23 (motors in all stages of completion on the benches)", "Prepared cylinders waiting for a bench man. Range 2-30.", { range: [2, 30] }),
  est("motor.est.A.bench.men", 48, "men", "S001; S145", "motor_A.json work content; balance rule", "Bench men building whole motors. No count is printed (gap) and the 1,100-man total is not an input (C-M3 by analogy). Sized from inputs only so the benches can take what one set of cylinder machines delivers: bench work per motor = sum over ops 29-84 except 35 of printed crew x time = 4,424 man-s, / (1 - walking share 0.444) = 7,957 s, + op 35 on a running-in stand 105 s = 8,062 s; cylinder-machine cycle = op 27 160 s + push 10 s = 170 s; 8,062 / 170 = 47.4, rounded up to 48. Fixed with the walking-share baseline; the walking-share sensitivity keeps 48."),
  est("motor.est.A.runin.stands", 5, "count", "S145", "p.975 Fig. 24 ('There are a number of these stands')", "Belt-driven crankshaft running-in stands, two motors each. 'A number' in the photograph background: 5. Range 3-10.", { range: [3, 10] }),
  est("motor.est.A.test.frames", 19, "count", "S001", "p.132 (19 blocks in June 1914)", "1913 test frames: not printed. The 1914 count carried back like the operation list (C-M7 method). Range 4-19.", { range: [4, 19] }),
  est("motor.est.A.test.testers_per_frame", 1, "men", "S001", "p.132 ('one tester to every test-block')", "Carried back from 1914."),
  est("motor.est.A.testq.capacity", 6, "units", "S001", "p.132", "Power-plant units waiting for a frame; as State B. Range 2-19.", { range: [2, 19] }),
  est("motor.est.A.op66.men", 1, "men", "S001", "p.124 op 66", "As motor.est.B.op66.men, at the one-man bench."),
  est("motor.est.A.walking_share_zero", 0, "share", "S001", "p.106; D211 C-M7", "SENSITIVITY ONLY (D211 C-M7): State A with no walking at the bench."),
];

const operations: P[] = [
  {
    op_id: "motor.est.B.repair", seq: 1, name: "Repair a motor that failed its block trial", station: "Motor-repairs department (4 men)",
    workers: { value: 1, kind: "estimate", source: "S001", locator: "p.132", quote: "", confidence: "low", notes: "One all-round machinist per motor." },
    time_s: { value: 900, kind: "estimate", source: "S001", locator: "pp.132-133", quote: "", confidence: "low", range: [300, 2700], notes: "Not printed. Faults on the card (50 listed: tight bearings, leaks, knocks, adjustments); 15 min per repair, range 5-45 min." },
    parts_in: [], notes: "Estimate; the motor then goes back to the block for another trial (p.132).",
  },
];

const table = {
  schema: "params/0.1", line: "motor", state: "both", as_of: "1913-09/1914-04",
  summary: "Estimates the slice-3 model needs that the historian's tables do not give: worker performance set (D010 d, D013 F5), push times, buffers, test handling, fault share, repair time, truck round, State A bench count and running-in stands, and the chain-on-rails sensitivity. Generated by sim/node/gen_motor.ts, which carries the method and the blind-estimate statement; fixed before the first slice-3 run.",
  params, operations,
  gaps: ["Transmission-cover and gearset operation times (not simulated).", "Old-style piston-and-rod time (State A, not simulated).", "Piston-and-rod reject rate (not modelled)."],
};

// ------------------------------------------------------------------ scenarios
const ops = (state: "A" | "B", nums: string[]) => nums.map((n) => `motor.${state}.op${n}`);
const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => pad(a + i));
const LINE1 = [...range(1, 19), "19h", ...range(20, 27)]; // first assembling line, then the slide
const LINE2 = [...range(28, 35), ...range(44, 58), "59", ...range(60, 84)]; // op 28, second line (cam bench 36-43 off the path)

function workerPerformance(): P {
  return { pace: ref("motor.est.worker.pace"), spread: ref("motor.est.worker.spread"), allowance: ref("motor.est.worker.allowance") };
}

function scenarioB(variant: "base" | "chain" | "op59_photo"): P {
  const chain = variant === "chain";
  const id = variant === "base" ? "motor_B" : `motor_B_${variant}`;
  const stations: P[] = [];
  const buffers: P[] = [];
  const flows: P[] = [];
  const sync: P[] = [];
  const lineFlows = ["motor.B.line1", "motor.B.line2"];
  buffers.push({ id: "motor.B.buf.testq", kind: "wip", capacity: ref("motor.est.B.testq.capacity") });
  buffers.push({ id: "motor.B.buf.repairq", kind: "wip", capacity: ref("motor.est.B.testq.capacity"), basis: [ref("motor.est.B.test.fault_share")] });
  buffers.push({ id: "motor.B.buf.tested", kind: "wip", capacity: ref("motor.est.B.tested.capacity") });
  // op 70: one man, two positions (one per line)
  stations.push({
    id: "motor.B.op70", kind: "team", group: "line", ops: ["motor.B.op70"], workers: ref("motor.est.B.op70.men"), maxMen: ref("motor.est.B.op70.men"),
    opCrew: { "motor.B.op70": ref("motor.est.B.op70.men") }, places: lineFlows, ...(chain ? {} : { push: ref("motor.est.B.push.time_s") }),
  });
  const onChain = (n: string) => chain && n !== "19h" && n !== "28" && n !== "59";
  for (const L of [1, 2]) {
    const fl = `motor.B.line${L}`;
    const sid = (n: string) => (n === "70" ? "motor.B.op70" : `motor.B.L${L}.op${n}`);
    const lineStation = (n: string): P => {
      const op = `motor.B.op${n}`;
      const st: P = { id: sid(n), group: "line", ops: [op] };
      if (n === "59") Object.assign(st, { kind: "parallel", workers: ref(variant === "op59_photo" ? "motor.est.B.op59.places_per_line_photo" : `${op}.workers`), basis: [ref("motor.est.B.structure.op59")] });
      else if (n === "66") Object.assign(st, { kind: "team", workers: ref("motor.est.B.op66.men"), maxMen: ref("motor.est.B.op66.men"), opCrew: { [op]: ref("motor.est.B.op66.men") } });
      else if (n === "27") Object.assign(st, { kind: "team", workers: ref(`${op}.workers`), maxMen: ref("motor.est.both.op27.max_men"), crewTimes: [{ men: ref("motor.est.both.op27.crew_alt"), time: ref("motor.est.both.op27.time_2men_s") }] });
      else Object.assign(st, { kind: "team", workers: ref(`${op}.workers`), maxMen: ref(`${op}.workers`) });
      if (!onChain(n)) st.push = ref("motor.est.B.push.time_s");
      if (n === "46") st.consumes = [{ buffer: `motor.B.buf.cam${L}`, qty: ref("motor.est.B.camshafts_per_motor") }];
      if (n === "49") st.consumes = [{ buffer: `motor.B.buf.pistons${L}`, qty: ref("motor.est.B.pistons_per_motor") }];
      return st;
    };
    for (const n of [...LINE1, ...LINE2]) if (n !== "70") stations.push(lineStation(n));
    buffers.push({ id: `motor.B.buf.slide${L}`, kind: "wip", capacity: ref("motor.est.B.slide27.capacity"), basis: [ref("motor.B.cylinder.slide_to_op28")] });
    buffers.push({ id: `motor.B.buf.cam${L}`, kind: "parts", part: "camshaft with gear and bearings", capacity: ref("motor.est.B.cam_buffer.capacity") });
    buffers.push({ id: `motor.B.buf.pistons${L}`, kind: "parts", part: "piston-and-rod assembly", capacity: ref("motor.est.B.piston_shelf.capacity") });
    flows.push({
      id: fl, main: true, entry: "unlimited",
      path: [...LINE1.map((n) => ({ station: sid(n) })), { buffer: `motor.B.buf.slide${L}` }, ...LINE2.map((n) => ({ station: sid(n) })),
        { buffer: "motor.B.buf.testq" }, { station: "motor.B.test" }, { buffer: "motor.B.buf.tested" }, { station: "motor.B.truck" }],
      end: { complete: true },
    });
    if (chain) {
      const grp = (gid: string, nums: string[]) => sync.push({ id: `motor.B.L${L}.chain.${gid}`, flow: fl, stations: nums.map(sid), spacing: ref("motor.est.B.chain.spacing"), speed: ref("motor.est.B.chain.speed") });
      grp("g1", range(1, 19));
      grp("g2", range(20, 27));
      grp("g3", [...range(29, 35), ...range(44, 58)]);
      grp("g4", range(60, 84));
    }
    // cam-shaft bench (ops 36-43), one man per operation, feeding op 46 of this line
    const cam = range(36, 43);
    for (const n of cam) stations.push({ id: `motor.B.L${L}.cam.op${n}`, kind: "team", group: "cam_bench", ops: [`motor.B.op${n}`], workers: ref(`motor.B.op${n}.workers`), maxMen: ref(`motor.B.op${n}.workers`) });
    flows.push({ id: `motor.B.cam${L}`, main: false, entry: "unlimited", path: cam.map((n) => ({ station: `motor.B.L${L}.cam.op${n}` })), end: { part: `motor.B.buf.cam${L}` } });
    // piston-and-rod bench (new style): 3 men a side doing ops 1-3, one inspector for both sides
    const ins = `motor.B.pbench${L}.insp`;
    for (const side of ["a", "b"]) {
      for (const k of ["1", "2", "3"]) stations.push({ id: `motor.B.pbench${L}.${side}.pb${k}`, kind: "team", group: "piston_bench", ops: [`motor.B.pb${k}`], workers: ref(`motor.B.pb${k}.workers`), maxMen: ref(`motor.B.pb${k}.workers`) });
      flows.push({ id: `motor.B.pbench${L}.${side}`, main: false, entry: "unlimited", path: [...["1", "2", "3"].map((k) => ({ station: `motor.B.pbench${L}.${side}.pb${k}` })), { station: ins }], end: { part: `motor.B.buf.pistons${L}` } });
    }
    stations.push({ id: ins, kind: "team", group: "piston_bench", ops: ["motor.B.pb4"], workers: ref("motor.B.pb4.workers"), maxMen: ref("motor.B.pb4.workers"), places: [`motor.B.pbench${L}.a`, `motor.B.pbench${L}.b`], basis: [ref("motor.B.pb.style")] });
  }
  stations.push({
    id: "motor.B.test", kind: "parallel", group: "test", ops: ["motor.B.test01"], workers: [ref("motor.B.test.blocks"), ref("motor.B.test.testers_per_block")],
    elastic: { min: ref("motor.B.test.run_time_min"), max: ref("motor.B.test.run_time_max"), queue: "motor.B.buf.testq" },
    handling: ref("motor.est.both.test.handling_s"), fail: { share: ref("motor.est.B.test.fault_share"), to: "motor.B.buf.repairq" }, basis: [ref("motor.B.test.block_drive")],
  });
  stations.push({ id: "motor.B.repair", kind: "parallel", group: "repair", ops: ["motor.est.B.repair"], workers: ref("motor.B.repair.men"), loop: { from: "motor.B.buf.repairq", to: "motor.B.buf.testq" } });
  stations.push({ id: "motor.B.test.head", kind: "overhead", group: "test", workers: ref("motor.B.test.head_tester_and_assistant") });
  stations.push({ id: "motor.B.test.helpers", kind: "overhead", group: "test", workers: ref("motor.est.B.test.helpers") });
  stations.push({
    id: "motor.B.truck", kind: "truck", group: "truck", trucks: ref("motor.est.B.truck.trucks"), crew: ref("motor.est.B.truck.crew"),
    batch: ref("chassis.B.motor_delivery.truck_capacity"), load: ref("motor.est.B.truck.load_s"), unload: ref("motor.est.B.truck.unload_s"),
    distance: ref("motor.B.link.chassis.distance"), loadedSpeed: ref("motor.est.both.truck.loaded_speed"), emptySpeed: ref("motor.est.both.walk.speed"),
  });
  return {
    schema: "netscenario/0.1", id, line: "motor", state: "B", unit: "motor",
    note: chain
      ? "SENSITIVITY (D211 C-M1), MODEL ARTEFACT (D213 ruling 2): State B with the four stretches of each line on a chain (speed and spacing are estimates). Every stretch advances all its motors at once, so a stretch stands while its tail waits for the off-chain op 59 bench; the result reflects that synchronous-advance rule, not the 1914 chain, and is not used as evidence. Not the baseline."
      : variant === "op59_photo"
      ? "SENSITIVITY (D214 ruling 2): the State B baseline with 4 places in total at the op 59 timing bench (two one-man places per line, from the men counted in the one undated photograph, low confidence). Everything else as motor_B. Reported beside the baseline; neither is preferred."
      : "State B baseline (D211): two complete hand-pushed lines, one position per operation per line, op 70 shared, cam-shaft and piston-and-rod benches, 19 test blocks with elastic run and repair loop, truck loads to the chassis lines (not coupled to the chassis model).",
    paramTables: ["motor_B.json", "motor_estimates.json", "chassis_B.json"],
    basis: [ref("motor.est.structure.positions"), ref("motor.est.structure.transmission"), ref("motor.est.structure.rough_cylinders"), ref("motor.B.lines.count"), ...(chain ? [ref("motor.B.line.drive_alt_chain")] : [ref("motor.B.line.drive")])],
    shift: { hours: ref("motor.B.shift.hours_per_day") },
    workerPerformance: workerPerformance(),
    pools: [], buffers, stations, flows, sync,
  };
}

function scenarioA(walkZero: boolean): P {
  const id = walkZero ? "motor_A_walk0" : "motor_A";
  const cp = [...range(1, 19), "19h", ...range(20, 28)];
  const benchOps = ops("A", [...range(29, 84)]);
  const stations: P[] = cp.map((n) => ({
    id: `motor.A.cyl.op${n}`, kind: "team", group: "cylinder_machines", ops: [`motor.A.op${n}`], workers: ref(`motor.A.op${n}.workers`), push: ref("motor.est.A.push.time_s"),
    // op 27: the printed two-man alternative is carried back like every State A time
    ...(n === "27" ? { maxMen: ref("motor.est.both.op27.max_men"), crewTimes: [{ men: ref("motor.est.both.op27.crew_alt"), time: ref("motor.est.both.op27.time_2men_s") }] } : { maxMen: ref(`motor.A.op${n}.workers`) }),
  }));
  stations.push({
    id: "motor.A.bench", kind: "parallel", group: "bench", ops: benchOps, workers: ref("motor.est.A.bench.men"),
    walkingShare: ref(walkZero ? "motor.est.A.walking_share_zero" : "motor.A.bench.walking_share"),
    machineOps: [{ op: "motor.A.op35", pool: "motor.A.runin" }], opCrew: { "motor.A.op66": ref("motor.est.A.op66.men") },
    basis: [ref("motor.A.method"), ref("motor.A.bench.layout"), ref("motor.A.men_per_motor"), ref("motor.A.work_content.basis")],
  });
  stations.push({
    id: "motor.A.test", kind: "parallel", group: "test", ops: ["motor.A.test01"], workers: [ref("motor.est.A.test.frames"), ref("motor.est.A.test.testers_per_frame")],
    machineOps: [{ op: "motor.A.test01" }], handling: ref("motor.est.both.test.handling_s"), basis: [ref("motor.A.test.method")],
  });
  return {
    schema: "netscenario/0.1", id, line: "motor", state: "A", unit: "motor",
    note: walkZero
      ? "SENSITIVITY (D211 C-M7): State A with walking share 0 at the bench; bench count unchanged."
      : "State A baseline (D211): one set of cylinder-preparation machines (ops 1-28, one position each), whole motors built by one man at a bench (1914 operations as a lower bound, walking share 0.444), crankshaft running-in on stands, power-plant unit test on frames for a fixed time.",
    paramTables: ["motor_A.json", "motor_estimates.json"],
    basis: [ref("motor.est.A.structure.cylinder_set"), ref("motor.est.structure.transmission"), ref("motor.est.structure.rough_cylinders")],
    shift: { hours: ref("motor.A.shift.hours_per_day") },
    workerPerformance: workerPerformance(),
    pools: [{ id: "motor.A.runin", capacity: [ref("motor.est.A.runin.stands"), ref("motor.A.crank_running_in.stand_capacity")] }],
    buffers: [
      { id: "motor.A.buf.benchq", kind: "wip", capacity: ref("motor.est.A.bench_queue.capacity") },
      { id: "motor.A.buf.testq", kind: "wip", capacity: ref("motor.est.A.testq.capacity") },
    ],
    stations,
    flows: [{
      id: "motor.A.line", main: true, entry: "unlimited",
      path: [...cp.map((n) => ({ station: `motor.A.cyl.op${n}` })), { buffer: "motor.A.buf.benchq" }, { station: "motor.A.bench" }, { buffer: "motor.A.buf.testq" }, { station: "motor.A.test" }],
      end: { complete: true },
    }],
    sync: [],
  };
}

const out = (path: string, v: unknown) => writeFileSync(path, JSON.stringify(v, null, 2) + "\n");
out(join(PARAM_DIR, "motor_estimates.json"), table);
const dir = join(SCENARIO_DIR, "slice3");
mkdirSync(dir, { recursive: true });
out(join(dir, "motor_B.json"), scenarioB("base"));
out(join(dir, "motor_B_chain.json"), scenarioB("chain"));
out(join(dir, "motor_B_op59_photo.json"), scenarioB("op59_photo"));
out(join(dir, "motor_A.json"), scenarioA(false));
out(join(dir, "motor_A_walk0.json"), scenarioA(true));
console.log("wrote motor_estimates.json and sim/scenarios/slice3/{motor_B,motor_B_chain,motor_B_op59_photo,motor_A,motor_A_walk0}.json");
