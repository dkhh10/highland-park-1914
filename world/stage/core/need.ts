// What stands in front of one car: which part goes on it next, where that part is now, who brings it and who puts it on. Both choreographies answer
// it from what they already know (ChoreoA.about, ChoreoB.about); nothing here changes anything, and what is not decided yet is said to be so.
// The words are after S001 pp.135-136 and 142-150; every one of them has its row in docs/showpiece/facts_core.md section 3c.

import type { ManPose, Year } from "../contract";
import { A, B, wx } from "./plan";

/** A part as the visitor knows it. `out`: the finished car itself is taken away. */
export type PartId = "front_axle" | "rear_axle" | "axles" | "frame" | "wheels" | "motor" | "dash" | "tank" | "muffler" | "radiator" | "small_parts" | "fluids" | "water" | "out";
/** The same step in both years. */
export type StepKey = "axles" | "wheels" | "motor" | "dash" | "tank" | "muffler" | "radiator" | "small" | "water" | "out";
export interface Need {
  unit: number; year: Year;
  /** The car. */
  x: number; y: number; z: number; heading: number;
  /** 1913: the gang whose step comes next. 1914 has no gangs: there the men of the place are always "here". */
  crew: "none" | "coming" | "here" | "works";
  /** How many men that gang has; 1914: the men of the next part's operation. */
  size: number;
  /** 1914: number of the operation that runs on it now, 0 for none. */
  op: number;
  /** What goes on it next, or is going on right now (`going`). */
  part: PartId;
  /** 1913: the gang is here and cannot begin; this has not come yet. */
  missing: PartId | null;
  /** Where that part (the missing one, if any) is now, and how. */
  at: [number, number, number]; place: "stock" | "called" | "loading" | "truck" | "floor" | "table" | "line" | "hands";
  /** Men who move it now, and men who will put it on or do so now; empty: not decided. */
  bring: string[]; fit: string[];
  going: boolean;
  /** 1914: the men of that part are still at another car. */
  busy?: boolean;
  /** The finished car. 1914: still on the chain; at its end, without a driver; he comes; he gets on; it drives; it stands outside. 1913: it waits; its two men come; they take hold; it rolls. */
  out?: "line" | "waits" | "comes" | "hands" | "rolls" | "parked";
  /** On its way out: another car or a truck has the way, and it stands. */
  halts?: true;
  /** 1913: everything is on it, and the men of the last operation go on to its end. */
  finish?: true;
  /** Seconds of the plant until hands are on it, null when that is not decided. For the clock only, it is never shown. */
  soon: number | null;
}

const STEP: Record<PartId, StepKey> = { front_axle: "axles", rear_axle: "axles", axles: "axles", frame: "axles", wheels: "wheels", motor: "motor", dash: "dash", tank: "tank", muffler: "muffler", radiator: "radiator", small_parts: "small", fluids: "water", water: "water", out: "out" };
export const stepOf = (p: PartId): StepKey => STEP[p];
/** The step under which it is looked for in that year: the small parts of 1913 have none in 1914, the radiator before them is the nearest. */
export const stepIn = (y: Year, k: StepKey): StepKey => (y === "1914" && k === "small" ? "radiator" : k);
/** Operations of 1914 that visibly put a part on, in the order of the line (S001 pp.144-150). Not the pans of operation 30: they go on under the motor, where nobody sees them, so they are told while the men are there but not announced (F136). */
export const FITS: readonly { op: number; part: PartId; stage: string }[] = [
  { op: 3, part: "axles", stage: "axles" }, { op: 8, part: "tank", stage: "tank" }, { op: 10, part: "motor", stage: "motor" }, { op: 18, part: "dash", stage: "dash" }, { op: 19, part: "muffler", stage: "muffler" },
  { op: 33, part: "wheels", stage: "wheels" }, { op: 38, part: "radiator", stage: "radiator" }, { op: 44, part: "water", stage: "started" }, { op: 45, part: "out", stage: "driven_off" },
];

/** Do both years have this step by the same name? The frame of 1913 comes on the line of 1914 with the axles, its small parts have no step of their own there; no operation is quite the same. */
export const same = (a: PartId, b: PartId): boolean => { const k = (p: PartId): string => (p === "fluids" ? "water" : /axle/.test(p) ? "axles" : p); return k(a) === k(b); };
/** What the page names now, and so the step that the other year keeps (F128: until 26 December it was the part after the one waited for). */
export const spoken = (n: Need): PartId => n.missing ?? n.part;

/** Name with its article, for the middle of a sentence; whether it is more than one; and short, for a label. */
const NAME: Record<PartId, [the: string, many: boolean, label: string]> = {
  front_axle: ["the front axle", false, "front axle"], rear_axle: ["the rear axle", false, "rear axle"], axles: ["the axles", true, "axles"], frame: ["the frame", false, "frame"], wheels: ["the wheels", true, "wheels"], motor: ["the motor", false, "motor"],
  dash: ["the dash with the steering wheel", false, "dash"], tank: ["the gasoline tank", false, "tank"], muffler: ["the muffler", false, "muffler"], radiator: ["the radiator", false, "radiator"], 
  small_parts: ["the small parts", true, "small parts"], fluids: ["water and gasoline", true, "water, gasoline"], water: ["water for the radiator", false, "water"], out: ["the car", false, "your car"],
};
export const named = (p: PartId): string => NAME[p][0];
export const label = (p: PartId): string => NAME[p][2];
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six"], men = (n: number): string => (n === 1 ? "One man" : `${COUNT[n] ?? "Some"} men`), cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** The gang of a step of 1913 by the work it does (names: ours). */
const CREW: Partial<Record<PartId, string>> = { front_axle: "axle", rear_axle: "axle", axles: "axle", frame: "frame", wheels: "wheel", fluids: "finishing" };
const crewOf = (p: PartId): string => `${CREW[p] ?? "motor"} crew`;
/** What one man visibly does at his car just now, read off the picture and not off the plan (F163, F168, D300): a part in his hands and how far he is with it, or an operation at which he works. */
export interface Act { part: PartId | null; does: "take" | "bring" | "set" | "fix" | "work"; op: number; /** How many carry it together. */ crew: number; hoist?: boolean }
const PARTS: Record<string, PartId> = { front_axle: "front_axle", rear_axle: "rear_axle", frame: "frame", wheel_f: "wheels", wheel_r: "wheels", motor: "motor", hoist_motor: "motor", dash: "dash", tank: "tank", radiator: "radiator", muffler: "muffler" };
/** Whoever stands so near to the middle of the car (m) with a part that he has walked with sets it on; it goes on as far out as the nose. Estimate. Until the last film of D300 the distance alone decided, and the radiator, which lies nearer than the nose, was "put on" from the floor and "picked up" at the car. */
const AT_CAR = 3;
/** Null: he does nothing yet that could be told. A hand that only reaches for the part, or lets go of it, sets nothing on. `far`: from him to the middle of the car (m). `walked`: he has gone with the part in his hands. */
export function actOf(m: Pick<ManPose, "handling" | "carrying" | "action" | "speed">, op: number, far: number, walked = false): Act | null {
  const h = m.handling, part = h ? PARTS[h.part] : m.carrying ? PARTS[m.carrying] : undefined;
  if (h) {
    if (!part || h.phase === "reach" || h.phase === "release") return null; const wheel = part === "wheels" && !h.both;
    return { part, op, crew: h.crew, hoist: h.part === "hoist_motor", does: h.phase === "grip" ? "take" : h.phase === "lift" ? (wheel ? "set" : "take") : h.phase === "seat" ? "set" : h.phase === "roll" || h.phase === "regrip" || h.phase === "move" ? "bring" : "fix" };
  }
  if (part) return { part, op, crew: 1, does: !walked ? "take" : m.speed >= 0.2 ? "bring" : far < AT_CAR ? "set" : "bring" };
  return m.action === "work" && far < 3 ? { part: null, does: "work", op, crew: 1 } : null;
}
/** One man or more than one: no exact number, for whoever stands behind another or bends down at that moment made it a wrong one (D300). */
const by = (many: boolean, one: string, more: string, rest: string): string => `${many ? `Men ${more}` : `A man ${one}`} ${rest}.`;
/** What the men in the picture do at his car; null: nobody in the picture has his hands on it, and nothing is said of hands. */
export function says(n: Need, acts: readonly Act[]): string | null {
  const best = (["set", "bring", "take", "fix"] as const).map((d) => acts.filter((a) => a.part && a.does === d)).find((l) => l.length > 0);
  if (best) {
    const a = best[0], many = a.crew > 1 || best.filter((b) => b.part === a.part).length > 1, the = a.part === "wheels" && a.does !== "fix" ? (many ? "wheels" : "a wheel") : NAME[a.part!][0];
    if (a.hoist) return a.does === "take" ? "The motor hangs on a hoist." : by(many, "lowers", "lower", "the motor into the frame");
    if (a.does === "take") return SETS.has(a.part!) && n.year === "1914" ? by(many, "takes", "take", `${the} from the rack`) : by(many, "picks up", "pick up", the);
    if (a.does === "bring") return by(many, "brings", "bring", the);
    if (a.does === "fix") return by(many, "fastens", "fasten", the);
    return a.part === "motor" ? by(many, "sets", "set", "the motor into the frame") : a.part === "frame" ? by(many, "lays", "lay", "the frame on the axles") : a.part === "front_axle" || a.part === "rear_axle" ? by(many, "sets down", "set down", the) : by(many, "puts on", "put on", the);
  }
  const at = acts.filter((a) => a.does === "work"); if (!at.length) return null;
  if (n.year === "1914" && FITS.some((f) => f.part === n.part && f.part !== "water" && f.part !== "axles" && f.op === n.op)) return null; /* the men of this operation are at the car, but the part is not on it yet: they fix nothing */
  if (n.year === "1913") return by(at.length > 1, "works", "work", "on your car");
  const q = at.filter((a) => a.op === n.op), l = q.length ? q : at, s = LINE_DOES[l[0].op]; return s ? by(l.length > 1, s[0], s[1], s[2]) : null;
}
/** What is taken from the rack beside the line and set on by one man; only then do others fix it, if there are any. */
const SETS: ReadonlySet<PartId> = new Set(["tank", "dash", "radiator"]);
/** Said of a finished car of 1914, S001 pp.139 and 156: the body is set on at the chute in the street. For 1913 no source says where it was done, so nothing is said (facts_core.md 3c). */
const BODY = { "1913": "", "1914": "The body goes on later, outside in the street." } as const;
/** The simulation has it, the picture does not: said on the page. No man of either year is drawn with a can or a hose at this work. */
const UNSEEN = "They also fill it up; the picture does not show that.";
/** What the men of 1914 do at each operation, in a few words (S001 pp.142-150): one man, several, and at what. Operation 45, the driver, is told by what he does. */
export const LINE_DOES: Readonly<Record<number, readonly [one: string, more: string, rest: string]>> = {
  3: ["fixes", "fix", "the axles"], 4: ["fixes", "fix", "the front axle and lamp brackets"], 5: ["tightens", "tighten", "the truss rods"], 6: ["fixes", "fix", "the front spring"], 7: ["fixes", "fix", "the fender irons"], 8: ["fixes", "fix", "the gasoline tank"],
  9: ["greases", "grease", "the rear axle"], 10: ["frees", "free", "the motor from the hoist"], 11: ["tightens", "tighten", "the rear spring"], 12: ["puts", "put", "in the spark plugs"], 13: ["fixes", "fix", "the front of the motor"], 14: ["bolts", "bolt", "the drive shaft housing on"],
  15: ["pins", "pin", "those bolts"], 16: ["bolts", "bolt", "the motor to the frame"], 17: ["puts", "put", "on grease cups"], 18: ["bolts", "bolt", "on the dash"], 19: ["fixes", "fix", "the muffler"], 20: ["nails", "nail", "on the name plate"],
  21: ["sets", "set", "the pedals"], 22: ["fixes", "fix", "the steering column"], 23: ["puts", "put", "on the commutator"], 24: ["fits", "fit", "the gas pipe for the lamps"], 25: ["puts", "put", "in split pins"], 26: ["fits", "fit", "the hood clips"],
  27: ["sets", "set", "the studs for the radiator"], 28: ["tightens", "tighten", "the muffler"], 29: ["connects", "connect", "the carburetor"], 30: ["fixes", "fix", "the pans under the motor, out of sight"], 31: ["tightens", "tighten", "the pans under the motor, out of sight"], 32: ["pins", "pin", "the steering gear"],
  33: ["fixes", "fix", "the wheels"], 34: ["turns", "turn", "on the gasoline"], 35: ["looks", "look", "it over"], 36: ["connects", "connect", "the steering rod"], 37: ["connects", "connect", "the magneto wire"], 38: ["fixes", "fix", "the radiator"],
  39: ["connects", "connect", "the radiator to the motor"], 40: ["pins", "pin", "the radiator"], 41: ["fixes", "fix", "a rod under the front axle"], 42: ["paints", "paint", "the bolts"], 43: ["inspects", "inspect", "it"], 44: ["starts", "start", "the motor"],
};

/** What the clock runs to when the visitor lets it run: the part is beside the car; a crew has set out, or is here; hands are on the part; it is on; the finished car is moved; it is outside. */
export type Goal = "here" | "sent" | "crew" | "hands" | "on" | "away" | "outside";
export interface Told { now: string; next: string; /** Name at the part's mark; "" for no mark. */ part: string; /** And at the car's: whether it waits. */ car: string; /** What the key for running time on waits for; "" when there is nothing more to wait for. */ until: string; goal: Goal | null }
/** Whoever takes the finished car out is so near (s of his way) that time runs as in life again: he is to be seen getting on, or taking hold. Estimate. */
export const NEARLY = 3;
/** So long (s) until this man is at the car, at a walk; at its side he counts as there. For the clock only. Estimate. */
export const comesIn = (m: { x: number; z: number }, c: { x: number; z: number }): number => Math.max(0, Math.hypot(m.x - c.x, m.z - c.z) - 2) / 1.2;
/** Is that reached? `was`: what stood in front of the car when he let the clock run. */
export function reached(g: Goal, was: Need, n: Need | null): boolean {
  if (!n || n.unit !== was.unit) return true;
  const other = spoken(n) !== spoken(was) || !!n.finish !== !!was.finish;
  switch (g) {
    case "here": return other || n.place === "floor" || n.going;
    case "sent": return other || n.crew !== "none";
    case "crew": return other || n.crew === "here" || n.crew === "works";
    case "hands": return other || n.going;
    case "on": return other || (was.going && !n.going);
    case "away": return n.part === "out" && (n.going || n.out === "hands" || (n.out === "comes" && n.soon !== null && n.soon < NEARLY));
    case "outside": return n.out === "parked";
  }
}
/** The two lines about the visitor's own car as long as nobody in the picture has his hands on it; whatever hands do is told by says(). `soon`: hands are about to be on it, the clock then runs until it is on. */
export function tell(n: Need, soon = false): Told {
  const p = spoken(n), [the, many, short] = NAME[p], is = many ? "are" : "is", it = many ? "They" : "It", them = many ? "them" : "it", on = { until: `until ${many ? "they are" : "it is"} on`, goal: "on" as Goal };
  if (n.part === "out") {
    const o = n.out ?? "waits", nearly = n.soon !== null && n.soon < NEARLY, end = { next: o === "hands" || o === "rolls" ? "" : BODY[n.year], part: "", car: o === "waits" || o === "line" ? "your car waits" : "your car" };
    if (n.year === "1914") return { ...end, ...{
      line: { now: "Finished. The chain carries it on to its driver, at the end of the line.", car: "your car", until: "until its driver gets on", goal: "away" as Goal }, waits: { now: "Finished. It waits at the end of the line for its driver.", until: "until its driver gets on", goal: "away" as Goal },
      comes: { now: "Finished. Its driver comes.", ...(nearly ? { until: "until it stands outside", goal: "outside" as Goal } : { until: "until he gets on", goal: "away" as Goal }) }, hands: { now: "Finished. Its driver gets on.", until: "until it stands outside", goal: "outside" as Goal },
      rolls: { ...(n.halts ? { now: "Its driver waits until the way is clear.", car: "your car waits" } : { now: "It drives out under its own power." }), until: "until it stands outside", goal: "outside" as Goal }, parked: { now: "Your car is outside, finished.", until: "", goal: null } }[o] };
    return { ...end, ...{
      line: { now: "Finished.", until: "", goal: null }, parked: { now: "Your car is outside, finished. The men push it on down the street.", until: "", goal: null }, waits: { now: "Finished. It waits for two men to push it out.", until: "until they push it", goal: "away" as Goal },
      comes: { now: "Finished. Two men come to push it out.", ...(nearly ? { until: "until it is outside", goal: "outside" as Goal } : { until: "until they push it", goal: "away" as Goal }) }, hands: { now: "Finished. Two men come to push it out.", until: "until it is outside", goal: "outside" as Goal }, rolls: { ...(n.halts ? { now: "Finished. Two men wait with it until the way is clear.", car: "your car waits" } : { now: "Finished. Two men push it out." }), until: "until it is outside", goal: "outside" as Goal } }[o] };
  }
  if (n.year === "1914") {
    const now = n.going || (n.soon === 0 && !n.busy) ? "Your car has reached the next men." : "The chain carries your car to the next men.", driver = { until: "until its driver gets on", goal: "away" as Goal };
    // the motor is started: no part comes, and little of it is to be seen. It is told while it goes on, but not announced and waited for (F137)
    if (p === "water") return { now: "All its parts are on. The chain carries it past the last men.", next: n.going ? UNSEEN : "At the end of the line its driver gets on.", part: "", car: "your car", ...driver };
    if (n.going) return { now, next: "", part: short, car: "your car", ...on };
    if (n.soon === 0 && !n.busy) return { now, next: `Next: ${the}.`, part: short, car: "your car", ...on };
    return { now, next: `Next: ${the}. ${n.busy ? `${n.size === 1 ? "Its man is" : `Its ${COUNT[n.size]?.toLowerCase() ?? ""} men are`} still at another car.` : `${men(n.size)} wait${n.size === 1 ? "s" : ""} up the line.`}`, part: short, car: "your car", ...(soon || n.soon === 0 ? on : { until: "until your car gets there", goal: "hands" as Goal }) };
  }
  if (n.finish) return { now: "The finishing crew is at your car.", next: UNSEEN, part: "", car: "your car", until: "until they are done", goal: "on" };
  if (n.going) return { now: `The ${crewOf(p)} is at your car.`, next: "", part: short, car: "your car", ...on };
  const where = { stock: `${it} ${is} still at the stock. Nobody has fetched ${them} yet.`, called: `${men(n.bring.length)} will put ${them} on a truck.`, loading: `${it} ${is} being put on a truck.`, truck: `${it} ${is} on a truck, on the way here.`, floor: `${it} ${n.part === "fluids" ? "stand" : `lie${many ? "" : "s"}`} ready beside the car.`, table: "", line: "", hands: "" }[n.place];
  // the last work: its men are what there is to see. Water and gasoline are not announced, for nobody is drawn with a can in his hands (F137)
  if (p === "fluids" && !n.missing) {
    const done = { until: "until the finishing crew is at work", goal: "on" as Goal }, last = "All its parts are on.";
    if (n.crew === "works" && n.soon !== null) return { now: "The finishing crew is at your car.", next: UNSEEN, part: "", car: "your car", until: "until they are done", goal: "on" };
    if (n.crew === "works") return { now: "The motor crew is at your car.", next: "Next: the finishing crew.", part: "", car: "your car", ...done };
    return { now: { none: `${last} Your car waits for the finishing crew. None has been sent yet.`, coming: "Your car waits. The finishing crew is on its way.", here: "The finishing crew is here.", works: "" }[n.crew], next: "", part: "", car: n.crew === "here" ? "your car" : "your car waits", ...(n.crew === "none" ? { until: "until a crew is sent", goal: "sent" as Goal } : n.crew === "coming" ? { until: "until the crew is here", goal: "crew" as Goal } : done) };
  }
  const far = n.place !== "floor", go: { until: string; goal: Goal } = far && (n.missing || n.crew === "works") ? { until: `until ${many ? "they are" : "it is"} here`, goal: "here" }
    : n.crew === "none" ? { until: "until a crew is sent", goal: "sent" } : n.crew === "coming" ? { until: "until the crew is here", goal: "crew" } : p === "small_parts" ? { until: "until this crew is done", goal: "on" } /* irons and pans, strewn about: neither their place nor their going on is to be seen, so it is not promised (F171) */ : p === "fluids" ? { until: "until they are on", goal: "on" } : soon ? on : { until: `until a man takes ${them}`, goal: "hands" };
  if (n.missing) return { now: `The ${crewOf(n.part)} is here. It begins when all its parts are; ${the} ${is} not here yet.`, next: where, part: `${short}: awaited`, car: "your car waits", ...go };
  if (n.crew === "works") return { now: `The ${crewOf(p)} is at your car.`, next: p === "small_parts" ? "" : `Next: ${the}. ${where}`, part: short, car: "your car", ...go };
  const w = { none: `Your car waits for a ${crewOf(p)}. None has been sent yet.`, coming: `Your car waits. The ${crewOf(p)} is on its way.`, here: `The ${crewOf(p)} is here.`, works: "" }[n.crew];
  return { now: w, next: `Next: ${the}. ${where}`, part: short, car: n.crew === "here" ? "your car" : "your car waits", ...go };
}
/** At the end of a year: what the visitor has seen of the two, and no more: no number, and not which of them was the better way (D267, D270). */
export const SUM: Readonly<Record<Year | "both", string>> = {
  "1913": "It stood in one place, and men and parts came to it.", "1914": "The men and the parts kept their places, and the chain brought the car to them.",
  both: "In 1913 your car stood still, and men and parts came to it. In 1914 the men and the parts kept their places, and the chain brought your car to them.",
};
/** 1914, the line by the windows: its muffler is not seen in a man's hands (muffle.ts PILE_X). A car that is chosen for him is rather one of the other lines while that is still to come; he may take this one himself. */
export const unseen = (n: Pick<Need, "year" | "x" | "part">): boolean => n.year === "1914" && Math.abs(n.x - B.lineX[0]) < 0.5 && ["axles", "tank", "motor", "dash", "muffler"].includes(n.part);
/** Where the sun lies on the work and the windows are in the picture (D301): 1914 the middle line beside the window aisle, 1913 the stands whose cars face the window wall. */
export const sunny = (year: Year, x: number): boolean => Math.abs(x - (year === "1914" ? B.lineX[1] : wx(A.rows[0].X))) < 0.5;
/** A car on the other side is chosen for him only when none in the light gets its part within so many seconds more. Estimate. */
export const SHADE = 240;
/** The steps at which a car is still at its beginning, the first of them the best. */
const BEGINS: readonly StepKey[] = ["axles", "wheels", "tank", "motor"];
/** What it costs to choose this car for him who has asked for any: its step, how long until its next part, how far it is, and the light. Null: too far on. */
export function price(n: Need, x: number, z: number): number | null {
  const i = BEGINS.indexOf(stepOf(n.part)); if (i < 0) return null;
  return i * 200 + Math.min(300, n.soon ?? 300) * 0.4 + Math.hypot(n.x - x, n.z - z) + (unseen(n) ? 60 : 0) + (sunny(n.year, n.x) ? 0 : 1000);
}
