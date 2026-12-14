// Generator for the slice-2 (chassis) estimate table and scenarios. Run: npx tsx sim/node/gen_chassis.ts
// Writes sim/params/chassis_estimates.json and sim/scenarios/slice2/*.json.
//
// BLIND-ESTIMATE STATEMENT (guardrail 1, D003 d, D004 c). Every value below was chosen from
// operation-level evidence (the S001 operation wording and crews in sim/params/chassis_B.json and
// chassis_A.json, the MTM-1 element values the project already uses for the magneto line, S133 and
// S149, and physical size) before any chassis simulation was run, and none was chosen, adjusted or
// checked against a chassis output (units per hour, shift or day, labour minutes per car, interval).
// The author has read documents that state such outputs (docs/decisions.md D001, D003;
// docs/research/chassis.md section 1; docs/research/d001_evidence.md seen in a search) and did not
// use them; the chassis KPI evidence note in docs/research and the private evaluation folder were
// not opened. There is no
// reconciliation step: the numbers this script writes are the numbers the model runs on.
//
// Second pass (branch sim-slice2-inputs, after the lead's rulings): the chain pitch (150 in) is the
// historian's reading of photographs (docs/research/slice2_inputs.md sec.1), replacing this script's
// earlier 146 in construction; State A delivery is remodelled as truck rounds (S142 p.761, S143
// p.443). The author HAS seen his own model's sensitivity ratios from the first pass (State A output
// rose with more stock places and shorter carrier walks; State B followed the pitch) and his own
// model's raw completion counts in a smoke test. Those ratios did not steer any value below: each
// truck-round value is chosen from the size and weight of the unit, hand-truck capacity and the MTM
// element library, with the reasoning and a range in its entry. Where the physical reasoning left a
// choice open the midpoint of the defensible range is taken and said so. All values of this pass
// were committed before any run with them.
//
// Method in one paragraph. Work content of each 1914 operation (State B) = the element actions its
// S001 wording names (parts placed, nuts started, run down, tightened, split pins, wired heads,
// heavy lifts, tool pick-ups), each at an MTM-1 normal time from the magneto element library
// (docs/research/magneto_estimates.md sec.3.1-3.2, magneto_inputs_review.md sec.6), plus a return
// walk per man per chassis on the moving line. Elements with no MTM composition (hoisting the
// motor, greasing, painting, adjusting, inspecting, recording, filling and starting, driving off)
// are judgement values, marked as such with wide ranges. Counts the wording does not give (bolts
// per pan, nuts per bracket) are stated per operation. State A (1913, stationary) reuses the same
// element content grouped into S001's four-step sequence plus completion, without the chain's
// return walk, with an added stoop and rise per man per operation for work on a chassis standing
// on the floor, and with the walking between locations and the carriers' trips simulated, not
// estimated.

import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PARAM_DIR, SCENARIO_DIR } from "./files";

const TMU = 0.036; // s, MTM-1 time measurement unit
const r2 = (x: number) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------- element library (seconds)
// lo/hi: plausible range as factors of the value. src: source ids. how: composition.
interface Elem { s: number; lo: number; hi: number; src: string; how: string; judgement?: boolean }
const E: Record<string, Elem> = {
  part: { s: 23.3 * TMU, lo: 0.8, hi: 1.3, src: "S133; S149", how: "one small part from a bin: (R20C + G4C + M16B)/4 + 2 x G2 = 23.3 TMU (magneto_estimates.md 3.1)" },
  start: { s: 86.4 * TMU, lo: 0.8, hi: 1.3, src: "S133; S149", how: "start a bolt, nut or screw from a bin: part 23.3 + M8C 11.8 + P2SS 19.7 + 2 finger revolutions 29.6 + RL1 2.0 = 86.4 TMU (magneto_inputs_review.md sec.6: 3.1 s)" },
  rundown: { s: 170.2 * TMU, lo: 0.75, hi: 1.5, src: "S133; S149; S001", how: "run down with a brace: M8B 10.6 + P1NS 10.4 + 10 rev x 14.4 + 5.2 = 170.2 TMU (rundown_brace, magneto_estimates.md 3.2); S001 p.135 names a special nut brace of the chassis assemblers" },
  tighten: { s: 48.0 * TMU, lo: 0.8, hi: 1.4, src: "S133; S149", how: "tighten: M8B + P1NS + APB 16.2 + 2 x T90S = 48.0 TMU (magneto_estimates.md 3.2)" },
  cotter: { s: 101.1 * TMU, lo: 0.8, hi: 1.5, src: "S133; S149", how: "split pin: part 23.3 + M8C 11.8 + P2NS 21.0 + RL1 2.0; spread with pliers R8B 10.1 + G1A 2.0 + M4C 7.3 + APB 16.2 + T90S 5.4 + RL1 2.0 = 101.1 TMU" },
  wirehead: { s: (512.6 / 8) * TMU, lo: 0.5, hi: 2.0, src: "S133; S149", how: "wire one screw head: lockwire_8 512.6 TMU / 8 heads (magneto_estimates.md 3.2)" },
  tool: { s: 30.3 * TMU, lo: 0.8, hi: 1.3, src: "S133; S149", how: "tool pick-up and lay-down: R12B + G1A + M12B + RL1 = 30.3 TMU (magneto_estimates.md 3.2), once per tool kind per operation" },
  light: { s: 82.4 * TMU, lo: 0.8, hi: 1.4, src: "S133; S149", how: "part up to 5 lb from a pile beside the line, placed: 2 paces W-P 30.0 + R20C 19.8 + G1A 2.0 + M20B 18.2 + P1NS 10.4 + RL1 2.0 = 82.4 TMU" },
  medium: { s: 142.9 * TMU, lo: 0.8, hi: 1.5, src: "S133; S149", how: "part of 5 to 25 lb, one man, from a pile or platform: 4 paces 60.0 + R20C 19.8 + G1A 2.0 + G2 5.6 + M24B x1.22 + 7.4 = 32.5 + P2NS 21.0 + RL1 2.0 = 142.9 TMU (top weight row of the card used)" },
  heavy: { s: 203.8 * TMU, lo: 0.8, hi: 1.6, src: "S133; S149", how: "share of one man in a two-man lift (25 to 150 lb part from the floor): 4 paces 60.0 + B + AB 60.9 + R20C 19.8 + G1A 2.0 + G2 5.6 + M24B x1.22 + 7.4 = 32.5 + P2NS 21.0 + RL1 2.0 = 203.8 TMU; weights above the card's top row are not rated higher (a floor, not a ceiling)" },
  bend: { s: 60.9 * TMU, lo: 0.5, hi: 2.0, src: "S133; S149", how: "stoop and arise B 29.0 + AB 31.9 = 60.9 TMU" },
  return_walk: { s: 4 * 15.0 * TMU, lo: 0.5, hi: 2.0, src: "S133; S149", how: "back along the zone to meet the next chassis: 4 paces W-P 15.0 = 60 TMU (zone of about 6.7 ft plus following)" },
  plug: { s: (86.4 + 4 * 14.8 + 48.0) * TMU, lo: 0.8, hi: 1.4, src: "S133; S149", how: "spark plug or grease cup: start 86.4 + 4 finger revolutions 59.2 + tighten 48.0 = 193.6 TMU" },
  connect: { s: (86.4 + 170.2 + 48.0) * TMU, lo: 0.8, hi: 1.5, src: "S133; S149", how: "connect a rod, pipe or wire end with one nut: start + run down + tighten = 304.6 TMU" },
  terminal: { s: (23.3 + 11.8 + 21.0 + 2.0 + 86.4) * TMU, lo: 0.8, hi: 1.5, src: "S133; S149", how: "wire terminal on its post with a finger nut: part + M8C + P2NS + RL1 + start = 144.5 TMU" },
  clevis: { s: (23.3 + 21.0 + 101.1) * TMU, lo: 0.8, hi: 1.5, src: "S133; S149", how: "clevis pin with split pin: part 23.3 + P2NS 21.0 + split pin 101.1 = 145.4 TMU" },
  nail: { s: (23.3 + 9.1 + 2 * 21.2) * TMU, lo: 0.8, hi: 1.5, src: "S133; S149", how: "one nail: part 23.3 + P1SS 9.1 + 2 hammer blows 2 x (M8B + M8B) 42.4 = 74.8 TMU" },
  align: { s: (16.2 + 21.0 + 10.6) * TMU, lo: 0.7, hi: 2.0, src: "S133; S149", how: "line up or seat a part by hand: APB 16.2 + P2NS 21.0 + M8B 10.6 = 47.8 TMU" },
  hoist: { s: 26.0, lo: 0.7, hi: 1.7, src: "S001", judgement: true, how: "JUDGEMENT, share of one of two men lowering the motor by chain hoist (S001 p.144 photo, overhead chain-hoist rails): hook on, trolley about 3 m, lower about 0.6 m by hand chain, guide and seat, unhook and return the hook; no MTM composition" },
  grease: { s: 21.0, lo: 0.7, hi: 2.0, src: "S001", judgement: true, how: "JUDGEMENT: open two housings and put in 4 lb and 1 lb of heavy grease (S001 p.145, op 9) with a paddle, about five paddle loads of R + G + M + P + M back" },
  paint: { s: 21.6, lo: 0.5, hi: 2.0, src: "S133; S149; S001", judgement: true, how: "JUDGEMENT on count: about 12 bolt and nut heads on one side (count not in S001), each R12B + M12B + P1S + dab = 38 TMU, brush dipped every 4 heads, plus 4 paces along the chassis" },
  adjust: { s: 20.0, lo: 0.5, hi: 2.0, src: "S001", judgement: true, how: "JUDGEMENT: one adjustment (pedal travel, spark timing, carburettor; S001 ops 21, 32, 34), two trials of turning a nut or screw and checking" },
  inspect: { s: 19.0, lo: 0.7, hi: 3.0, src: "S133; S149; S001", judgement: true, how: "JUDGEMENT on count: about 40 eye focus checks EF 7.3 TMU, a walk around the chassis of 10 paces, tags now and then (S001 op 43, final inspector)" },
  record: { s: 20.0, lo: 0.6, hi: 2.0, src: "S001", judgement: true, how: "JUDGEMENT: read the chassis and car numbers and write them on the Form 14 record (S001 pp.149-150, 157), about 14 characters" },
  water: { s: 18.0, lo: 0.6, hi: 2.0, src: "S001", judgement: true, how: "JUDGEMENT: fill the radiator (S001 op 44), cap off, hose in, about 3 gal, cap on" },
  start_motor: { s: 15.0, lo: 0.6, hi: 2.0, src: "S001", judgement: true, how: "JUDGEMENT, per man: the lever man hooks the starting-weight lever over the rear axle and stands on it, the driver sets spark and throttle while the friction drive turns the motor over (S001 p.148 caption, op 44)" },
  exhaust_hose: { s: 2.0, lo: 0.6, hi: 2.0, src: "S133; S149; S001", judgement: true, how: "JUDGEMENT: put on and take off the exhaust hose (S001 p.147 caption), R + G + M + P twice" },
  drive_off: { s: 20.0, lo: 0.6, hi: 2.0, src: "S001", judgement: true, how: "JUDGEMENT: climb in, drive the chassis off the starting drive through door D (S001 p.140 plan caption, op 45), climb out, walk back" },
};

type Spec = [keyof typeof E, number][];
const sum = (spec: Spec, f: (e: Elem) => number) => spec.reduce((a, [k, n]) => a + n * f(E[k]), 0);
const describe = (spec: Spec) => spec.map(([k, n]) => `${n} x ${String(k)}`).join(" + ");

// ---------------------------------------------------------------- State B operations (one line)
// men: S001's crew (chassis_B.json); spec: element actions WITHOUT the return walk (added below for
// the moving line); counts: what the wording gives, else stated in `assume`.
interface OpB { op: string; spec: Spec; assume: string }
const B: OpB[] = [
  { op: "op01", spec: [["heavy", 4], ["light", 4], ["tighten", 4]], assume: "frame into and out of the press by two men (2 x 2 heavy shares); 4 brackets placed, one press stroke each counted as a tighten" },
  { op: "op02", spec: [["heavy", 2], ["light", 2], ["start", 4], ["rundown", 4], ["tighten", 4], ["tool", 1]], assume: "rear spring lifted by two men; 2 spring clips with 4 nuts (count assumed); S001's six men suggest more content than the wording names" },
  { op: "op03", spec: [["heavy", 3], ["light", 2], ["start", 2], ["rundown", 2], ["tighten", 2], ["tool", 1]], assume: "rear axle by two men, front axle by one (S001); 2 rear-spring shackles each with a bolt and nut" },
  { op: "op04", spec: [["start", 6], ["rundown", 2], ["light", 4], ["medium", 2], ["tool", 1]], assume: "front axle completed with 2 nuts started and run down; 2 lamp brackets and 2 truss-rod pieces light, 2 front mud-guards medium; 4 nuts caught on" },
  { op: "op05", spec: [["start", 6], ["rundown", 6], ["tighten", 2], ["light", 1], ["tool", 1]], assume: "4 truss-rod nuts started and run down; rock-shaft placed with 2 bolts started, run down and tightened" },
  { op: "op06", spec: [["start", 4], ["rundown", 4], ["tighten", 4], ["cotter", 4], ["tool", 2]], assume: "front spring fixed with 4 nuts (count assumed), 4 split pins (S001)" },
  { op: "op07", spec: [["rundown", 8], ["tighten", 8], ["tool", 1]], assume: "8 nuts of the fender irons and lamp brackets run down and tightened (count assumed)" },
  { op: "op08", spec: [["medium", 2], ["start", 4], ["rundown", 4], ["tighten", 4], ["light", 1], ["connect", 1], ["tool", 1]], assume: "tank lowered from the platform and set by two men; 2 straps with 4 nuts (count assumed); feed pipe placed, one union" },
  { op: "op09", spec: [["grease", 1], ["tool", 1]], assume: "S001 wording: 4 lb and 1 lb of heavy grease" },
  { op: "op10", spec: [["hoist", 2]], assume: "two men (S001) lower and seat the motor by chain hoist" },
  { op: "op11", spec: [["align", 4], ["rundown", 2], ["tighten", 2], ["cotter", 2], ["tool", 2]], assume: "4 mud-guard brackets lined up; 2 perch nuts run down, tightened and pinned" },
  { op: "op12", spec: [["plug", 4], ["tool", 1]], assume: "4 spark plugs (S001)" },
  { op: "op13", spec: [["align", 1], ["light", 1], ["start", 2], ["rundown", 2], ["tighten", 2], ["wirehead", 2], ["tool", 2]], assume: "support seated, cap placed, 2 cap screws (S001) wired" },
  { op: "op14", spec: [["align", 2], ["start", 6], ["rundown", 4], ["tighten", 4], ["tool", 1]], assume: "globe housing lined up by two men; 2 bolts with nuts (2 starts each) and 2 cap screws (S001)" },
  { op: "op15", spec: [["cotter", 2], ["wirehead", 2], ["tool", 2]], assume: "2 nuts pinned and 2 cap-screw heads wired (op 14's fasteners)" },
  { op: "op16", spec: [["start", 8], ["rundown", 4], ["tighten", 4], ["cotter", 2], ["tool", 2]], assume: "4 bolts with nuts (S001: 2 bracket bolts and 2 bolts), 2 split pins" },
  { op: "op17", spec: [["plug", 4], ["tool", 1], ["light", 2]], assume: "4 grease cups (S001) at two places; the walk between them counted as 2 light-part walks" },
  { op: "op18", spec: [["medium", 2], ["start", 8], ["rundown", 4], ["align", 1], ["tool", 1]], assume: "dash taken from the platform by two men; 4 bolts with nuts (S001 bolt x4); record envelope moved" },
  { op: "op19", spec: [["medium", 1], ["light", 1], ["start", 5], ["rundown", 2], ["connect", 1], ["tighten", 1], ["tool", 2]], assume: "muffler and exhaust pipe placed; 2 muffler bolts with nuts started and run down; pipe joint one nut; grease plug checked, started and tightened" },
  { op: "op20", spec: [["light", 1], ["nail", 4], ["tool", 1]], assume: "name plate with 4 nails (count assumed)" },
  { op: "op21", spec: [["adjust", 1], ["tool", 1]], assume: "pedal travel adjusted" },
  { op: "op22", spec: [["align", 1], ["start", 4], ["rundown", 2], ["tighten", 2], ["tool", 1]], assume: "steering-column end fixed with 2 bolts and nuts (count assumed)" },
  { op: "op23", spec: [["light", 1], ["align", 1], ["start", 1], ["rundown", 1], ["tighten", 1], ["tool", 1]], assume: "commutator placed and fixed with one nut (count assumed)" },
  { op: "op24", spec: [["light", 2], ["align", 1], ["start", 4], ["rundown", 2], ["tighten", 2], ["tool", 1]], assume: "pipe and bracket placed; 2 bolts with nuts (count assumed)" },
  { op: "op25", spec: [["cotter", 12], ["light", 1], ["tool", 1]], assume: "split pins in the 8 fender and lamp-bracket nuts (op 07 count) and the 4 dash nuts (S001); a walk to the other side counted as one light-part walk" },
  { op: "op26", spec: [["light", 6], ["start", 8], ["rundown", 8], ["terminal", 4], ["tool", 1]], assume: "4 hood clips and 2 hood blocks placed, 8 screws (2 per clip, 2 per block pair end; counts assumed); 4 plug wires on their terminals" },
  { op: "op27", spec: [["start", 4], ["rundown", 4], ["tighten", 2], ["cotter", 2], ["tool", 2]], assume: "2 studs and 2 nuts (counts assumed), 2 split pins" },
  { op: "op28", spec: [["tighten", 2], ["cotter", 2], ["tool", 2]], assume: "op 19's 2 muffler nuts tightened and pinned" },
  { op: "op29", spec: [["connect", 1], ["clevis", 1], ["tool", 1]], assume: "feed pipe to carburettor one nut; brake rod by clevis pin" },
  { op: "op30", spec: [["light", 2], ["start", 24]], assume: "2 pans held up and 12 bolts with nuts started by hand (6 per pan, count assumed)" },
  { op: "op31", spec: [["rundown", 12], ["tighten", 12], ["cotter", 12], ["tool", 2]], assume: "op 30's 12 nuts run down, tightened and pinned" },
  { op: "op32", spec: [["cotter", 1], ["adjust", 1], ["tool", 2]], assume: "one nut pinned; spark timing adjusted" },
  { op: "op33", spec: [["medium", 4], ["align", 4], ["start", 4], ["rundown", 4], ["tighten", 4], ["tool", 1]], assume: "4 wheels from the chute (about 25 lb each), slid on and fitted, 4 hub nuts" },
  { op: "op34", spec: [["connect", 1], ["adjust", 1], ["align", 1], ["tool", 1]], assume: "pull rod connected, carburettor adjusted, gasoline turned on" },
  { op: "op35", spec: [["record", 2], ["inspect", 0.5]], assume: "two checkers record (S001); the record inspector's check taken as half a final inspection" },
  { op: "op36", spec: [["light", 1], ["start", 4], ["rundown", 2], ["tighten", 2], ["cotter", 2], ["tool", 2]], assume: "globe cap, 2 cap bolts with nuts (S001), pinned" },
  { op: "op37", spec: [["terminal", 1], ["paint", 1], ["tool", 1]], assume: "magneto wire on its terminal; right-side bolts painted" },
  { op: "op38", spec: [["medium", 1], ["align", 1], ["light", 3], ["start", 4], ["rundown", 4], ["connect", 1], ["tool", 1]], assume: "radiator from the platform by one man (S001), seated; hose and 2 clamps, top stay-rod with 2 nuts, priming rod with one nut" },
  { op: "op39", spec: [["tighten", 2], ["tool", 1]], assume: "2 hose clamps tightened" },
  { op: "op40", spec: [["start", 2], ["rundown", 2], ["tighten", 2], ["cotter", 2], ["tool", 2]], assume: "2 nuts on the radiator-support studs, pinned" },
  { op: "op41", spec: [["light", 1], ["start", 2], ["rundown", 2], ["tighten", 2], ["wirehead", 2], ["tool", 2]], assume: "globe capped, 2 stud nuts (S001) wired, from the pit" },
  { op: "op42", spec: [["paint", 1], ["tool", 1]], assume: "left-side and radiator bolts painted" },
  { op: "op43", spec: [["inspect", 1]], assume: "final inspection" },
  { op: "op44", spec: [["water", 1], ["start_motor", 2], ["exhaust_hose", 1]], assume: "radiator filled; lever man and driver start the motor on the friction drive" },
  { op: "op45", spec: [["drive_off", 1]], assume: "driven off through door D" },
];

// S001 crews, read from the historian's table (not restated here).
const chassisB = JSON.parse(readFileSync(join(PARAM_DIR, "chassis_B.json"), "utf8")) as { operations: { op_id: string; workers: { value: number | null } }[] };
const menOf = (op: string): number => {
  const o = chassisB.operations.find((x) => x.op_id === `chassis.B.${op}`);
  if (!o || typeof o.workers.value !== "number") throw new Error(`no crew for ${op}`);
  return o.workers.value;
};
const MAIN = B.filter((o) => o.op !== "op01" && o.op !== "op02").map((o) => o.op);

// ---------------------------------------------------------------- State A stages (1913)
// S001 p.135: axles laid on the floor; frame with springs assembled with the axles; wheels; the
// remaining components; completion and removal (not described in S001). Content = the 1914
// element content of the same parts (no return walk; walking between locations is simulated),
// plus one stoop and rise per man per operation on a chassis standing on the floor, plus the
// lifting of the chassis to put the wheels on. The side-line work (ops 1-2, brackets and rear
// spring) is outside: S001 says the frame came "with springs in place"; where that was done is
// not stated.
const specB = (op: string) => B.find((o) => o.op === op)!.spec;
const without = (spec: Spec, k: keyof typeof E, n: number): Spec => spec.map(([e, c]) => [e, e === k ? c - n : c] as [keyof typeof E, number]).filter(([, c]) => c > 0);
interface StageA { op: string; ops: string[]; spec: Spec; crew: number; assume: string }
const stage4ops = MAIN.filter((o) => !["op03", "op06", "op33", "op44", "op45"].includes(o));
const bendsFor = (ops: string[]) => ops.reduce((a, o) => a + menOf(o), 0);
const STAGES: StageA[] = [
  { op: "op01", ops: ["op03 (axle lifts)"], spec: [["heavy", 3]], crew: 3,
    assume: "rear axle laid by two men, front axle by one (the 1914 op 03 lifts); crew 3 as S001's op 03 crew" },
  { op: "op02", ops: ["frame lift", "op03 (shackles)", "op06"], spec: [["heavy", 2], ...without(specB("op03"), "heavy", 3), ...specB("op06"), ["bend", 3 + 1]], crew: 3,
    assume: "frame with springs lifted onto the axles by two men; rear-spring shackles (op 03) and front spring (op 06); one stoop and rise per man per operation; crew 3" },
  { op: "op03", ops: ["op33", "chassis lift"], spec: [...specB("op33"), ["heavy", 4], ["bend", 2]], crew: 2,
    assume: "the four wheels as op 33; each axle end lifted by two men to put the wheels on (4 heavy shares); crew 2 as op 33" },
  { op: "op04", ops: stage4ops, spec: [...stage4ops.flatMap((o) => specB(o)), ["bend", bendsFor(stage4ops)]], crew: 4,
    assume: "ops 04, 05, 07-32, 34-43 of the 1914 list with the same element content (motor by a hoist as op 10); one stoop and rise per man per operation; crew 4 (the largest S001 crew on one operation, op 31)" },
  { op: "op05", ops: ["op44", "op45"], spec: [...specB("op44"), ...specB("op45")], crew: 2,
    assume: "S001 does not describe 1913 completion; the 1914 ops 44-45 content is used (filling, starting, driving off); crew 2" },
];

// Men per stage: total assemblers split in proportion to stage work content (largest remainder),
// the balanced-allocation rule also used for the magneto station grouping; not a fit.
function allocate(total: number): number[] {
  const w = STAGES.map((s) => sum(s.spec, (e) => e.s));
  const W = w.reduce((a, b) => a + b, 0);
  const raw = w.map((x) => (total * x) / W);
  const base = raw.map((x) => Math.floor(x));
  let left = total - base.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => ({ i, f: x - Math.floor(x) })).sort((a, b) => b.f - a.f || a.i - b.i);
  for (const o of order) if (left-- > 0) base[o.i]++;
  return base.map((m, i) => Math.max(m, STAGES[i].crew));
}

// ---------------------------------------------------------------- parameter table
type P = Record<string, unknown>;
const params: P[] = [];
const ops: P[] = [];
const est = (id: string, value: unknown, unit: string, source: string, locator: string, confidence: string, notes: string, kind = "estimate") =>
  params.push({ id, value, unit, kind, source, locator, quote: "", ocr_verified: false, confidence, applies_from: null, applies_to: null, notes });

for (const [k, e] of Object.entries(E)) {
  est(`chassis.both.element.${k}`, r2(e.s), "s", e.src, e.judgement ? "judgement (see notes)" : "MTM-1 card values as used for the magneto line (magneto_estimates.md 3.1-3.2)", e.judgement ? "low" : "medium",
    `${e.how}. Range x${e.lo}-x${e.hi}. Element of the chassis work-content estimate (sim/node/gen_chassis.ts); not referenced by a scenario directly.`);
}

const RET = "return_walk";
for (const o of B) {
  const men = menOf(o.op);
  const moving = o.op !== "op01" && o.op !== "op02"; // side-line positions are hand slides: no return walk
  const spec: Spec = moving ? [...o.spec, [RET, men]] : o.spec;
  const s = sum(spec, (e) => e.s), lo = sum(spec, (e) => e.s * e.lo), hi = sum(spec, (e) => e.s * e.hi);
  const judged = spec.filter(([k]) => E[k].judgement).map(([k]) => String(k));
  ops.push({
    op_id: `chassis.B.${o.op}.work`, seq: Number(o.op.slice(2)), name: `Work content of S001 operation ${Number(o.op.slice(2))} (estimate)`,
    description: `Worker-seconds of work per chassis for S001 chassis operation ${Number(o.op.slice(2))} (sim/params/chassis_B.json chassis.B.${o.op}), shared by its ${men} men on the station.`,
    station: moving ? "main line work zone" : "side line position",
    time_s: {
      value: r2(s), kind: "estimate", source: "S133; S149; S001", locator: `S001 op ${Number(o.op.slice(2))} wording (chassis_B.json); elements chassis.both.element.*`, quote: "",
      confidence: judged.length ? "low" : "low-medium",
      range: [r2(lo), r2(hi)],
      notes: `Man-seconds = ${describe(spec)}. Assumptions: ${o.assume}.${moving ? ` Includes a return walk for each of the ${men} men.` : ""}${judged.length ? ` Judgement elements: ${judged.join(", ")}.` : ""} Range ${r2(lo)}-${r2(hi)} s from the element ranges. MTM normal time: pace, spread and allowance are applied by the sim (worker_performance.json). Fixed before any chassis run (blind statement in sim/node/gen_chassis.ts).`,
    },
    parts_in: [],
    notes: "Estimate added by the simulation engineer for slice 2 (sim-slice2); S001 gives no chassis operation times.",
  });
}

const allocAug = allocate(250);
const allocSep = allocate(500);
STAGES.forEach((st, i) => {
  const s = sum(st.spec, (e) => e.s), lo = sum(st.spec, (e) => e.s * e.lo), hi = sum(st.spec, (e) => e.s * e.hi);
  ops.push({
    op_id: `chassis.A.${st.op}.work`, seq: i + 1, name: `Work content of 1913 step ${i + 1} (estimate)`,
    description: `Worker-seconds per chassis for chassis.A.${st.op} (S001's 1913 sequence), done by one gang at the chassis' fixed location.`,
    station: "fixed location (gang)",
    time_s: {
      value: r2(s), kind: "estimate", source: "S133; S149; S001", locator: "S001 p.135 (leaf 158) sequence; 1914 operation wording (chassis_B.json)", quote: "", confidence: "low",
      range: [r2(lo), r2(hi)],
      notes: `Man-seconds = ${describe(st.spec)}. Built from: ${st.ops.join(", ")}. Assumptions: ${st.assume}. Range ${r2(lo)}-${r2(hi)} s. Walking between locations is simulated, not included. Fixed before any chassis run.`,
    },
    parts_in: [], notes: "Estimate added by the simulation engineer for slice 2 (sim-slice2).",
  });
  est(`chassis.A.gang.${st.op}.crew`, st.crew, "men", "S001", "pp.144-150 (leaves 167-173), crews of the 1914 operations named in notes", "low", `Men per gang for step ${i + 1}: ${st.assume.split(";").slice(-2).join(";")}. Gangs that each do one allotted job and move from stand to stand: S142 pp.761-762 (early 1913; chassis.A.gang.organisation). Gang sizes are not stated in S142, S143 or S001: the crew is an estimate from the 1914 crews of the same operations.`);
  est(`chassis.A.gang.${st.op}.max_effective_men`, st.crew + 1, "men", "S001", "as chassis.A.gang crews", "low", "Crew + 1: a man left over when the stage's men do not divide into full gangs joins a gang and shares its work (team speed-up rule of the engine).");
  est(`chassis.A.gang.${st.op}.men_aug1913`, allocAug[i], "men", "S001", "p.136 (leaf 159): 250 assemblers, August 1913", "low", `Assemblers of step ${i + 1}: the 250 August 1913 assemblers (chassis.A.assemblers_aug1913) split over the five steps in proportion to their work content (largest remainder; at least one gang). Rule, not a fit: ${allocAug.join(" + ")} = 250.`);
  est(`chassis.A.gang.${st.op}.men_sep1913`, allocSep[i], "men", "S001", "p.136 (leaf 159): 500 assemblers, September 1913", "low", `As men_aug1913 for the September 1913 preset (chassis.A.assemblers, 500): ${allocSep.join(" + ")} = 500. Unscored preset (D001).`);
});

// layout and physical estimates (State B)
est("chassis.both.wheelbase", 100, "in", "S001", "leaf 41 (OCR only; printed page about 18)", "medium", "\"The 1914 'Model T' Ford car is 56-inch gauge, 100-inch wheel base\" (OCR, garbled: \"100-ineh wheel base\"). Physical size used for the chassis pitch on the chain (D004 a).", "sourced");
const PITCH_IN = 150;
est("chassis.B.chain.pitch", PITCH_IN, "in", "S303; S001", "R017 (S303, LoC print 755, Feb-June 1914), R012 (S001 leaf 169, p.146), R011 (S001 leaf 166, p.143); read in docs/research/slice2_inputs.md sec.1 (historian, branch hist-slice2-inputs)", "low-medium", "Chassis centre to centre on the chain, both stages (frame only and on wheels): 12.5 ft = 150 in, range 11-14 ft (132-168 in). Basis: photo readings against the wheelbase and wheel size, R017 12.4-13.3 ft (just off the chain, on the roller frames), R012 11.1-12.9 ft (on the chain, wheels just on), equal intervals on one line in R011 (spacing fixed by the chain, not by the men; S001 p.138 'pulled by the chain'). The historian was barred from this model's outputs and scenarios. Replaces the earlier independent estimate of this script, 146 in = wheelbase 100 in + overhangs about 28 in (radiator and crank ahead, frame end behind) + about 18 in free chain for a man to pass (range 120-188 in); the two agree within 3 %. The dominant input of State B: on a chain that does not stop, the slot rate is speed / pitch. Committed before any run with it (lead's ruling A).");
est("chassis.B.incomplete.follow_tolerance", PITCH_IN, "in", "S001", "p.95 (leaf 118) the chain hurries the slow men; D007 c (magneto rule)", "low", "A man follows an unfinished chassis for up to one pitch past his zone, then the chain stops (D007 c, the magneto rule, carried over by analogy; S001 names no repair man on the chassis line). Equal to chassis.B.chain.pitch (rule stated in the first pass, kept).");
est("chassis.B.line.zone_start", 0, "ft", "S001", "p.140 (leaf 163) plan caption: assemblies begin at the south end", "low", "First work zone starts at the south end of the rails, where the frame comes off the side line and the axles go under it (op 03).");
est("chassis.B.station.zone_length", Math.floor(((300 * 12 - PITCH_IN) / 43) * 100) / 100, "in", "S001", "p.103 (leaf 126) 300 ft; 43 operations 3-45 on one line", "low", "Equal contiguous zones: (line length 3600 in - follow tolerance 150 in) / 43 stations, rounded down to 0.01 in (ops 3-45; op 7 1/2 is done on the tank bridge and not simulated). S001 gives the order of supply points, not their positions. Range: any zone length that keeps the 43 zones on the line.");
est("chassis.B.station.max_effective_men", 4, "men", "S001", "p.149 (leaf 172), op 31: four men on one operation", "low", "How many men can usefully share one chassis operation in one zone: the largest crew S001 lists on one main-line operation (op 31). Only what-if changes beyond the S001 crews reach it.");
est("chassis.B.sideline.max_effective_men", 6, "men", "S001", "p.142 (leaf 165), op 2: six men", "low", "Largest side-line crew (op 2).");
est("chassis.B.xfer.frames.capacity", 6, "count", "S001", "p.141 caption (leaf 164): frames carried south on the side line", "low", "Frames with springs waiting between the two side lines and the three main lines: two per main line (judgement). How frames passed to the main lines is not described (chassis_B.json gaps).");
est("chassis.B.sidelines.feed", "two side lines (one per press), each S001's one-press crew, feeding all three main lines", "text", "S001", "p.144 (leaf 167): 'two presses and 18 men are worked in operations 1 and 2'", "medium", "Structure of the frame supply with three main lines worked. The side line is chain driven (caption p.141) at a speed S001 does not give: modelled as work-paced (hand slide), so its rate follows from its own work content. Frame stock before op 1 not modelled (unlimited).");
est("chassis.both.part.one_per_chassis", 1, "count", "S001", "pp.142-150 operation list (one tank, motor, dash, radiator, muffler, axle each)", "high", "One of each sub-assembly per chassis.", "derived");
est("chassis.B.wheels.per_chassis", 4, "count", "S001", "p.149 (leaf 172), op 33 'Put on wheels'; leaf 41 wood-spoke wheels", "high", "Four wheels per chassis.", "derived");
const STOCK_RULE = "Sizing rule stated before any run: a stock holds at least about 8 minutes of the three chains' slot rate at the estimated pitch (an input quantity: speed / pitch, not an output figure), and a lot ordered at the reorder point arrives before the stock is empty at that rate, so the base case never waits for parts (S001 says nothing of the lines waiting for components). Check-3-style tests cut the supply to show the line stopping.";
const stocks: [string, string, number, number, number, number, string][] = [
  // id suffix, part, capacity, initial, lot, rop, basis
  ["tanks", "gasoline tank", 24, 24, 12, 12, "S001 p.137 caption (leaf 160): tank platform crosswise over all lines, 'filled two-high'; tanks lowered by endless chain from the top floor (p.156)"],
  ["dashes", "dash assembly", 24, 24, 12, 12, "S001 plan p.140 (leaf 163): dash assembly platform crosswise over all lines"],
  ["radiators", "radiator", 24, 24, 12, 12, "S001 plan p.140 (leaf 163): radiator platform and radiator conveyor"],
  ["wheels", "wheel", 96, 96, 48, 48, "S001 plan p.140 (leaf 163): two wheel chutes between the lines"],
  ["motors", "motor with transmission", 10, 10, 5, 5, "S001 p.131 caption (leaf 154): motors from the test blocks in truck loads of 5 (lot = chassis.B.motor_delivery.truck_capacity); one hoist stock per line"],
  ["rear_axles", "rear axle assembly", 10, 10, 5, 5, "delivery of axles to op 03 not described (chassis_B.json gaps); one stock per line"],
  ["front_axles", "front axle assembly", 10, 10, 5, 5, "as rear axles"],
  ["mufflers", "muffler", 20, 20, 10, 10, "S001 p.138 photo (leaf 161): pile of mufflers beside the lines; one pile per line"],
];
for (const [k, part, cap, init, lot, rop, basis] of stocks) {
  est(`chassis.B.stock.${k}.capacity`, cap, "pieces", "S001", basis.split(":")[0], "low", `${part}: places in the stock. ${basis}. ${STOCK_RULE}`);
  est(`chassis.B.stock.${k}.initial`, init, "pieces", "S001", basis.split(":")[0], "low", `${part}: full at the start.`);
  if (k !== "motors") est(`chassis.B.stock.${k}.lot`, lot, "pieces", "S001", basis.split(":")[0], "low", `${part}: delivered per order. ${STOCK_RULE}`);
  est(`chassis.B.stock.${k}.reorder_point`, rop, "pieces", "S001", basis.split(":")[0], "low", `${part}: an order is placed when stock plus on order falls to this. ${STOCK_RULE}`);
}
est("chassis.B.stock.delivery_delay", 5, "min", "S001", "not stated", "low", `Time from an order to its arrival at the line, every stock. ${STOCK_RULE}`);

// State A layout and walking
est("chassis.both.walk.speed", r2(60 / (5.3 * TMU)), "ft/min", "S149; S133", "MTM-1 card, body motions, W-FT 5.3 TMU per foot", "medium", "Unloaded walking: 1 ft per 5.3 TMU = 314.5 ft/min (1.6 m/s). Gangs between locations; carriers on the way back.");
est("chassis.A.carrier.loaded_speed", r2(60 / ((17.0 / (15.0 / 5.3)) * TMU)), "ft/min", "S149; S133", "MTM-1 card, W-PO 17.0 TMU per pace (pace 15.0/5.3 = 2.83 ft)", "low", "Speed of a truck gang pushing a loaded hand truck down the aisle: the card's obstructed pace W-PO 17.0 TMU over its pace of 2.83 ft = 277.5 ft/min (1.41 m/s). MTM has no element for pushing a four-wheel truck; the obstructed walk is the closest. Range 200-300 ft/min (a heavy truck on a wood or brick floor is slower). The empty truck goes back at chassis.both.walk.speed.");

// State A parts delivery as truck rounds (lead's ruling B; S142 p.761, S143 p.443). A truck gang loads
// up to `load` units of ONE component at the source, goes down the row's aisle and drops one unit
// beside each stand that called it in one sweep down the aisle, then returns empty. A stand calls a
// step's components when the step before starts there (the first step's when it is cleared), so the
// trucks run ahead of the assembling gangs, "in proper sequence" (S142).
//   Weights: judgement from the size of the Model T units (no weighed figures in the repository);
//   the unit's weight only chooses the lift element and the gang, as stated per row.
//   Hand truck: the "big truck" of S143, taken as a four-wheel platform truck about 3 x 6 ft pushed
//   by two men; judgement: about 600-1000 lb per load on a shop floor, and bulk (stacking the units
//   two high at most, long units crosswise) limits most loads before weight does.
//   Truck gang: two men for every component ("gangs of truckers", S142: one pulls the tongue, one
//   pushes and steadies the load; a unit over about 40 lb is a two-man lift, element heavy); the motor
//   needs four (a 350-450 lb unit lifted off by hand). Range 1-3 (motor 3-4).
//   Loading and dropping, elapsed time per unit (the men lift together): a two-man unit = one heavy
//   share (203.8 TMU = 7.34 s); a one-man unit = medium (142.9 TMU = 5.14 s); a set of 4 wheels or a
//   kit of two packages = two such lifts per man... see each row. Loading at the source is taken equal
//   to dropping, except the motor, lifted onto the truck by the test department's hoist (element hoist).
interface Comp { id: string; step: string; part: string; weight: string; load: number; range: string; men: number; menRange: string; loadT: number; dropT: number; how: string; why: string }
const HEAVY = E.heavy.s, MEDIUM = E.medium.s;
const COMPS: Comp[] = [
  { id: "front_axle", step: "op01", part: "front axle assembly with spindles", weight: "about 60 lb (45-80), 56-in gauge: about 5 ft long", load: 8, range: "6-12", men: 2, menRange: "1-3", loadT: HEAVY, dropT: HEAVY, how: "two-man lift, one heavy share elapsed",
    why: "5-ft axles laid crosswise on a 3 x 6 ft platform, about 4 to a layer, two layers = 8 (480 lb); S142 p.761: 'A truck goes down the aisle and leaves a front axle assembly.'" },
  { id: "rear_axle", step: "op01", part: "rear axle assembly with the drive shaft (S142)", weight: "about 150 lb (120-200), about 5 ft across plus a 4-5 ft drive shaft", load: 4, range: "3-6", men: 2, menRange: "2-3", loadT: HEAVY, dropT: HEAVY, how: "two-man lift, one heavy share elapsed",
    why: "the T shape (housing across, drive shaft forward) does not stack well: one layer of 4 on the platform (600 lb); S142: 'The rear axles, which include the drive shaft, follow suit.'" },
  { id: "frame", step: "op02", part: "frame with springs in place (S001 p.135)", weight: "about 120 lb (90-160), about 10 ft long", load: 4, range: "3-6", men: 2, menRange: "2-3", loadT: HEAVY, dropT: HEAVY, how: "two-man lift, one heavy share elapsed",
    why: "10-ft frames lie lengthwise and overhang a 6-ft platform; nested, about 4 (480 lb) before the stack gets unstable. S142: 'Then a frame is placed in position by a third gang' (the step's gang lifts it onto the axles; that lift is in the step's work content)." },
  { id: "wheels", step: "op03", part: "a set of four tyred wheels (S142: 'already tired')", weight: "about 25 lb each (op 33, element medium), 30-in wheels: 100 lb a set", load: 4, range: "3-6", men: 2, menRange: "1-3", loadT: 2 * MEDIUM, dropT: 2 * MEDIUM, how: "four one-man lifts shared by two men: two medium lifts elapsed",
    why: "30-in wheels stacked flat, two stacks of 8 on the platform = 16 wheels = 4 sets (400 lb); higher stacks topple." },
  { id: "motor", step: "op04", part: "motor with transmission", weight: "about 400 lb (350-450)", load: 2, range: "1-3 (5 is the 1914 delivery truck of S001 p.131, an upper bound for a different truck)", men: 4, menRange: "3-4", loadT: E.hoist.s, dropT: 2 * HEAVY, how: "loaded by the test-department hoist (element hoist, 26 s); dropped by four men, two heavy shares elapsed (a 400 lb lift is slower than a 150 lb one)",
    why: "two motors = 800 lb, near the limit of a hand-pushed truck with four men; the 1914 'truck loads of 5' from the test blocks (S001 p.131, chassis.B.motor_delivery.truck_capacity) is taken as the upper bound, not the value, because the 1913 truck is not described." },
  { id: "tank", step: "op04", part: "gasoline tank", weight: "about 30 lb (20-40), a 10-gal cylinder about 4 ft long", load: 12, range: "8-16", men: 2, menRange: "1-2", loadT: MEDIUM, dropT: MEDIUM, how: "one-man unit, one medium lift elapsed",
    why: "cylinders crosswise, 6 to a layer, two layers = 12 (360 lb); S143 p.443: tanks 'beside the cars, and also on the truck'." },
  { id: "dash", step: "op04", part: "dash assembly", weight: "about 30 lb (20-40), about 3 ft wide", load: 12, range: "8-16", men: 2, menRange: "1-2", loadT: MEDIUM, dropT: MEDIUM, how: "one-man unit, one medium lift elapsed",
    why: "dashes standing on edge in a row along the platform, about 12 (360 lb); S143 p.443: 'brought down on the big truck ... one being left beside each assembly stand'." },
  { id: "radiator", step: "op04", part: "radiator", weight: "about 30 lb (25-40), honeycomb core easily damaged", load: 8, range: "6-12", men: 2, menRange: "1-2", loadT: MEDIUM, dropT: MEDIUM, how: "one-man unit, one medium lift elapsed",
    why: "upright, one layer only (the core must not carry another radiator): about 8 on the platform (240 lb)." },
  { id: "muffler", step: "op04", part: "muffler with exhaust pipe", weight: "about 20 lb (15-30)", load: 12, range: "8-16", men: 2, menRange: "1-2", loadT: MEDIUM, dropT: MEDIUM, how: "one-man unit, one medium lift elapsed",
    why: "mufflers 6 to a layer, two layers, with the pipes alongside: about 12 (240 lb), the bulk of the pipes limiting; S142 p.761: 'the exhaust pipes and mufflers have been placed on the floor in handy positions' (piles near the stands rather than one per stand cannot be ruled out)." },
  { id: "small_parts", step: "op04", part: "kit of the remaining parts for one chassis (guards, brackets, pans, hood parts, steering gear, bolts and nuts)", weight: "about 60 lb (40-80) in two packages", load: 8, range: "6-12", men: 2, menRange: "1-2", loadT: 2 * MEDIUM, dropT: 2 * MEDIUM, how: "two one-man packages: two medium lifts elapsed",
    why: "two bulky packages per chassis (sheet metal and a box of fittings), about 16 packages two high = 8 kits (480 lb). How small parts reached the 1913 stands is not stated (historian, slice2_inputs.md sec.2: 'small parts unknown'); S143 p.443: 'and so on with the various parts of the equipment'. The 50-car lots of S143 p.442 have an unclear scope (historian's K2) and are not used." },
  { id: "fluids", step: "op05", part: "cans of water and gasoline for one chassis", weight: "about 45 lb (3 gal water and 2 gal gasoline with cans)", load: 8, range: "6-12", men: 2, menRange: "1-2", loadT: MEDIUM, dropT: MEDIUM, how: "two cans, one each for two men: one medium lift elapsed",
    why: "16 cans standing on the platform (360 lb). How the 1913 cars were filled is not stated; the cans stand in for one delivery per car (the first pass had one carrier trip)." },
];
for (const c of COMPS) {
  const pre = `chassis.A.truck.${c.id}`;
  const src = "S142; S143; S001", loc = "S142 p.761 (AM38 leaf 888), S143 p.443 (AM39 leaf 460): parts delivered stand by stand in build order by gangs of truckers";
  est(`${pre}.load`, c.load, "units", src, loc, "low", `${c.part}, ${c.weight}: units per truck round. ${c.why} Range ${c.range}. Physical judgement, chosen before any run with truck rounds.`);
  est(`${pre}.gang`, c.men, "men", src, loc, "low", `Men per truck gang for the ${c.part}: ${c.men === 4 ? "four for a 350-450 lb unit lifted off by hand (about 100 lb a man)" : "two (one pulls, one pushes and steadies; two-man lift for units over about 40 lb)"}. Range ${c.menRange}. Gang sizes are not stated (S142 'gangs of truckers').`);
  est(`${pre}.load_time`, r2(c.loadT), "s", "S133; S149", "MTM-1 card (element library of this table)", "low", `Loading one ${c.part} at the source, elapsed: ${c.id === "motor" ? "element hoist (judgement 26 s)" : c.how}. Range x0.7-x1.6.`);
  est(`${pre}.drop_time`, r2(c.dropT), "s", "S133; S149", "MTM-1 card (element library of this table)", "low", `Putting one ${c.part} down beside a stand, elapsed: ${c.how}. Includes the 4 paces of the element from truck to stand. Range x0.7-x1.6.`);
}
est("chassis.A.truck.source.at", 0, "ft", "S142; S143", "not stated (historian, slice2_inputs.md sec.2.2: origin of the trucks and walking distances not found)", "low", "Where the trucks load: at the end of each row (0 ft along the row; the rows run 600 ft), the end taken as the one nearest the supplying departments. Assumption, not a source fact: the number and position of stock places are not stated. Range 0 ft (row end) to 300 ft (mid-row, a source between the two halves of a row); sensitivity at 300 ft reported.");
est("chassis.A.truck.source.offset", 20, "ft", "S001", "not stated", "low", "Walk across from the source to the row's aisle (also: a gang changing rows walks twice this). Range 5-40 ft. Carried over from the first pass (chassis.A.stock.lateral_offset).");
est("chassis.A.gang.organisation", "moving gangs: each 1913 step is done by a gang of its kind that walks along its row to the next location where that step is due (nearest first, locations whose components are there first); gangs serve one row each when a step has at least as many gangs as rows", "text", "S142", "pp.761-762 (AM38 leaves 888-889), early 1913", "medium", "S142 pp.761-762: the assemblers are 'divided into several gangs, each doing its allotted work, and no more, and then moving to the next frame or stand'; 'Each man or gang does his own part and goes to the next stand'; separate truck gangs deliver. Early 1913 (dating caveat C7/C8, D103); S001 (Sept 1913) does not describe the organisation. Gang sizes are not stated: chassis.A.gang.*.crew are estimates. Nearest-first and row assignment are modelling rules.");
est("chassis.A.carrier.call_rule", "a stand calls each component of a step when the step before it starts there (those of the first step when the stand is cleared); per component and row the calls queue first come, first served; a free truck gang takes up to a truck load of the oldest calls of the queue whose oldest call is oldest, loads at the source, drops one unit at each calling stand in one sweep down the aisle (away from the source, then back past it when the source is inside the row), and returns empty", "text", "S142; S143", "S142 p.761: 'delivered in proper sequence to the assembly floor by gangs of truckers'; S143 p.443: one left beside each stand", "low", "Truck rounds (lead's ruling B). When the trucks were sent is not stated: one step ahead of the gangs, so the gangs need not wait when the truckers are not short. A truck leaves with what has been called; it does not wait to fill.");

const table = {
  schema: "params/0.1", line: "chassis", state: "both", as_of: null,
  summary: "Estimates the chassis model needs and the sources do not give (slice 2, simulation engineer, branch sim-slice2): work content per operation (State B, S001 ops 1-45) and per 1913 step (State A), the chassis pitch on the chain, zone layout, follow rule, sub-assembly stocks, the 1913 gangs and truck rounds, walking speeds. All kind estimate except where marked; generated by sim/node/gen_chassis.ts, which carries the method and a blind-estimate statement. First pass fixed before the first chassis simulation run; second pass (pitch from photographs, truck rounds) committed before any run with it.",
  params, operations: ops,
  gaps: [
    "Every chassis operation time: S001 gives none; all are element estimates here.",
    "Zone positions, side-line speed, stock sizes, the 1913 gang crews, truck loads, truck gangs and the trucks' source: estimates here, ranges in notes. Chassis pitch: the historian's photo reading (estimate).",
    "Men for op 7 1/2 (gasoline on the tank bridge): not stated; the operation is not simulated.",
  ],
};
writeFileSync(join(PARAM_DIR, "chassis_estimates.json"), JSON.stringify(table, null, 2) + "\n");

// ---------------------------------------------------------------- scenarios
const ref = (param: string) => ({ param });
const WORKER = { pace: ref("worker.both.pace.factor"), spread: ref("worker.both.variability.spread"), allowance: ref("worker.both.allowance.share") };
const dir = join(SCENARIO_DIR, "slice2");
mkdirSync(dir, { recursive: true });

// State B
const SUBS: Record<string, { stock: string; qty: string; shared: boolean }[]> = {
  op03: [{ stock: "rear_axles", qty: "chassis.both.part.one_per_chassis", shared: false }, { stock: "front_axles", qty: "chassis.both.part.one_per_chassis", shared: false }],
  op08: [{ stock: "tanks", qty: "chassis.both.part.one_per_chassis", shared: true }],
  op10: [{ stock: "motors", qty: "chassis.both.part.one_per_chassis", shared: false }],
  op18: [{ stock: "dashes", qty: "chassis.both.part.one_per_chassis", shared: true }],
  op19: [{ stock: "mufflers", qty: "chassis.both.part.one_per_chassis", shared: false }],
  op33: [{ stock: "wheels", qty: "chassis.B.wheels.per_chassis", shared: true }],
  op38: [{ stock: "radiators", qty: "chassis.both.part.one_per_chassis", shared: true }],
};
const PARTS: Record<string, string> = Object.fromEntries(stocks.map((s) => [s[0], s[1]]));
const MILESTONES_B: [string, string][] = [
  ["brackets", "op01"], ["springs", "op02"], ["axles", "op03"], ["front_guards", "op04"], ["tank", "op08"], ["motor", "op10"], ["dash", "op18"],
  ["muffler", "op19"], ["pans", "op30"], ["wheels", "op33"], ["radiator", "op38"], ["started", "op44"], ["driven_off", "op45"],
];
const LINES = [1, 2, 3];
const buffersB: P[] = [{ id: "chassis.B.xfer.frames", kind: "wip", transfer: true, capacity: ref("chassis.B.xfer.frames.capacity"), basis: [ref("chassis.B.sidelines.feed")] }];
const supplyB: P[] = [];
const stockBuf = (k: string, line: number | null) => {
  const id = line === null ? `chassis.B.stock.${k}` : `chassis.B.L${line}.stock.${k}`;
  buffersB.push({ id, kind: "parts", part: PARTS[k], capacity: ref(`chassis.B.stock.${k}.capacity`), initial: ref(`chassis.B.stock.${k}.initial`) });
  supplyB.push({
    id: `${id}.supply`, kind: "reorder", buffer: id,
    lot: ref(k === "motors" ? "chassis.B.motor_delivery.truck_capacity" : `chassis.B.stock.${k}.lot`),
    reorderPoint: ref(`chassis.B.stock.${k}.reorder_point`), deliveryDelay: ref("chassis.B.stock.delivery_delay"),
  });
  return id;
};
const shared: Record<string, string> = {};
for (const s of Object.values(SUBS).flat()) if (s.shared && !shared[s.stock]) shared[s.stock] = stockBuf(s.stock, null);
const transportB: P[] = [];
const stationsB: P[] = [];
for (const k of [1, 2]) {
  transportB.push({ id: `chassis.B.side${k}`, kind: "hand_slide", entry: { source: "unlimited" }, exit: { transfer: "chassis.B.xfer.frames" }, maxEffectiveMen: ref("chassis.B.sideline.max_effective_men") });
  for (const op of ["op01", "op02"]) stationsB.push({ id: `chassis.B.side${k}.${op}`, ops: [`chassis.B.${op}.work`], workers: ref(`chassis.B.${op}.workers`), position: { line: `chassis.B.side${k}` } });
}
for (const L of LINES) {
  const own: Record<string, string> = {};
  for (const s of Object.values(SUBS).flat()) if (!s.shared && !own[s.stock]) own[s.stock] = stockBuf(s.stock, L);
  transportB.push({
    id: `chassis.B.line${L}`, kind: "paced_chain", entry: { transfer: "chassis.B.xfer.frames" },
    speed: ref("chassis.B.chain.speed"), pitch: ref("chassis.B.chain.pitch"), length: ref("chassis.B.line.length"),
    zones: { start: ref("chassis.B.line.zone_start"), length: ref("chassis.B.station.zone_length") },
    incompletePolicy: { kind: "follow", tolerance: ref("chassis.B.incomplete.follow_tolerance"), fallback: "line_stop" },
    maxEffectiveMen: ref("chassis.B.station.max_effective_men"),
  });
  for (const op of MAIN) {
    const st: P = { id: `chassis.B.L${L}.${op}`, ops: [`chassis.B.${op}.work`], workers: ref(`chassis.B.${op}.workers`), position: { line: `chassis.B.line${L}` } };
    if (SUBS[op]) st.consumes = SUBS[op].map((s) => ({ buffer: s.shared ? shared[s.stock] : own[s.stock], qty: ref(s.qty) }));
    stationsB.push(st);
  }
}
const scenarioB = {
  schema: "scenario/0.1", id: "chassis_B", line: "chassis", state: "B", unit: "chassis",
  notes: [
    "State B (D001): three chain-driven high lines as in April 1914, each staffed and paced as S001 documents (operation list, crews and chain speed written about June 1914; the date mismatch is declared in D001). Nothing is adjusted towards any output.",
    "Frames: two work-paced side lines (ops 1-2, S001's one-press crew each = 18 men with two presses) put frames with springs into a shared transfer place; each main line takes the next frame at every chain slot (the unit keeps its identity: lead time runs from op 1 to the exit after op 45, D001).",
    "Main lines: 43 stations (ops 3-45; op 7 1/2 on the tank bridge is not simulated, no men stated) in equal contiguous zones; a man follows an unfinished chassis for up to one pitch, then the chain stops (D007 c by analogy).",
    "Sub-assemblies from stocks with reorder deliveries (tanks, dashes, radiators, wheels shared by the three lines on the crosswise platforms and chutes; motors in truck lots of 5, axles and mufflers per line). Sized not to bind in the base case (rule in chassis_estimates.json); a station waiting for a part holds its chassis and the chain stops when the chassis leaves its zone.",
    "Work content per operation: estimates (chassis_estimates.json, method in sim/node/gen_chassis.ts).",
  ],
  paramTables: ["chassis_B.json", "chassis_estimates.json", "worker_performance.json"],
  shift: { hours: ref("chassis.B.hours.per_day") },
  workerPerformance: WORKER,
  transport: transportB, stations: stationsB, buffers: buffersB, supply: supplyB,
  milestones: MILESTONES_B.map(([id, op]) => ({ id, op: `chassis.B.${op}.work` })),
  boundary: { start: "line.enter", end: "line.exit" },
};
writeFileSync(join(dir, "chassis_B.json"), JSON.stringify(scenarioB, null, 2) + "\n");

// State A (August 1913 scored staffing; September 1913 preset)
const scenarioA = (id: string, menKey: "men_aug1913" | "men_sep1913", carriers: string, note: string) => ({
  schema: "scenario/0.1", id, line: "chassis", state: "A", unit: "chassis",
  notes: [
    note,
    "Stationary method (S001 p.135): each chassis is built at one of 2 x 50 fixed floor locations at 12 ft centres. Five steps in S001's order (axles laid, frame with springs on the axles, wheels, remaining components, completion and removal), each done by a gang of its kind that walks along its row to the next location where its step is due (S142 pp.761-762: gangs each doing their allotted work and moving to the next stand; gang sizes are estimates).",
    "Parts delivery by truck rounds (S142 p.761, S143 p.443): per component, a truck gang of the component carriers loads a truck load at the source at the end of the row, goes down the aisle and leaves one unit beside each stand that called it, then returns; a gang waits at a stand until its step's components are there. A chassis starts (D001 boundary) when the first gang starts laying its axles and ends when it is driven off its location.",
    "Work content per step: estimates (chassis_estimates.json, method in sim/node/gen_chassis.ts).",
  ],
  paramTables: ["chassis_A.json", "chassis_estimates.json", "worker_performance.json"],
  shift: { hours: ref("chassis.A.hours.per_day") },
  workerPerformance: WORKER,
  transport: [{
    id: "chassis.A.floor", kind: "stationary_gang", entry: { source: "unlimited" }, basis: [ref("chassis.A.gang.organisation")],
    rows: ref("chassis.A.lines.count"), locationsPerRow: ref("chassis.A.locations_per_line"), locationSpacing: ref("chassis.A.chassis.spacing"),
    walkSpeed: ref("chassis.both.walk.speed"),
    source: { at: ref("chassis.A.truck.source.at"), offset: ref("chassis.A.truck.source.offset") },
    components: COMPS.map((c) => ({
      id: c.id, step: `chassis.A.gang.${c.step}`, truckLoad: ref(`chassis.A.truck.${c.id}.load`), truckGang: ref(`chassis.A.truck.${c.id}.gang`),
      load: ref(`chassis.A.truck.${c.id}.load_time`), drop: ref(`chassis.A.truck.${c.id}.drop_time`), basis: [ref("chassis.A.carrier.call_rule")],
    })),
  }],
  stations: [
    ...STAGES.map((st) => ({
      id: `chassis.A.gang.${st.op}`, ops: [`chassis.A.${st.op}.work`], workers: ref(`chassis.A.gang.${st.op}.${menKey}`),
      position: { line: "chassis.A.floor" }, crew: ref(`chassis.A.gang.${st.op}.crew`), maxEffectiveMen: ref(`chassis.A.gang.${st.op}.max_effective_men`),
    })),
    {
      id: "chassis.A.carriers", role: "carrier", ops: [], workers: ref(carriers), position: { line: "chassis.A.floor" }, basis: [ref("chassis.A.carrier.call_rule")],
      loadedSpeed: ref("chassis.A.carrier.loaded_speed"),
    },
  ],
  buffers: [],
  milestones: [["axles", "op01"], ["frame", "op02"], ["wheels", "op03"], ["components", "op04"], ["driven_off", "op05"]].map(([m, op]) => ({ id: m, op: `chassis.A.${op}.work` })),
  boundary: { start: "line.enter", end: "line.exit" },
});
writeFileSync(join(dir, "chassis_A.json"), JSON.stringify(scenarioA("chassis_A", "men_aug1913", "chassis.A.component_carriers_aug1913", "State A (D001): the stationary method on the September 1913 layout, scored with the August 1913 staffing (250 assemblers, 80 carriers), 9-hour day."), null, 2) + "\n");
writeFileSync(join(dir, "chassis_A_sep1913.json"), JSON.stringify(scenarioA("chassis_A_sep1913", "men_sep1913", "chassis.A.component_carriers", "September 1913 preset (D001, unscored): the same method with S001's September staffing (500 assemblers, 100 carriers)."), null, 2) + "\n");

console.log(`wrote chassis_estimates.json (${params.length} params, ${ops.length} operations) and 3 scenarios in ${dir}`);
console.log(`State A men per step (Aug 1913): ${allocAug.join(", ")}; (Sep 1913): ${allocSep.join(", ")}`);
