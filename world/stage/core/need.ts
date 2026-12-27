// What stands in front of one car: which part goes on it next, where that part is now, who brings it and who puts it on. Both choreographies answer
// it from what they already know (ChoreoA.about, ChoreoB.about); nothing here changes anything, and what is not decided yet is said to be so.
// The words are after S001 pp.135-136 and 142-150; every one of them has its row in docs/showpiece/facts_core.md section 3c.

import type { Year } from "../contract";
import { B } from "./plan";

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
/** While it goes on, that is while hands have it (F125). */
const DOES: Record<PartId, (n: number) => string> = {
  front_axle: (n) => `${men(n)} bring${n === 1 ? "s" : ""} the front axle.`, rear_axle: (n) => `${men(n)} bring${n === 1 ? "s" : ""} the rear axle.`, axles: (n) => `${men(n)} put${n === 1 ? "s" : ""} on the axles.`, frame: (n) => `${men(n)} lay${n === 1 ? "s" : ""} the frame on the axles.`,
  wheels: (n) => `${men(n)} put${n === 1 ? "s" : ""} on the wheels.`, motor: (n) => `${men(n)} ${n === 1 ? "carries" : "carry"} the motor to your car.`, dash: () => "One man brings the dash with the steering wheel and sets it on.", tank: () => "One man brings the gasoline tank and sets it on.", muffler: () => "One man brings the muffler and puts it on.",
  radiator: () => "One man brings the radiator and sets it on.", small_parts: (n) => `${men(n)} ${n === 1 ? "fixes" : "fix"} the small parts.`, fluids: (n) => `${men(n)} ${n === 1 ? "finishes" : "finish"} your car.`, water: (n) => `${men(n)} start${n === 1 ? "s" : ""} the motor.`, out: () => "",
};
/** The men at work on his car just now: how many are in the picture, and how many there are. */
export interface Hands { seen: number; all: number }
/** A sentence that begins with a number of men, made true for the picture (F163): as many as are at work; whoever of them is beside or behind him and not in the picture is said to be so. */
export function counted(s: string, h: Hands | undefined): string {
  const q = h && h.all > 0 ? /^(The motor is in\. )?(One|Two|Three|Four) (man|men|checkers?) (\w+)( .*)$/.exec(s) : null; if (!q || !h) return s; if (/^One man (takes|brings|sets on) the /.test(s)) return s; /* he alone has it in his hands; the others wait to fix it */ const [, first = "", num, who, verb, rest] = q, one = num === "One", n = Math.min(6, h.all), gone = h.all - h.seen, k = who.startsWith("c") ? "checker" : "man", stem = one ? verb.replace(/xes$/, "x").replace(/ies$/, "y").replace(/([^s])s$/, "$1") : verb;
  const t = `${COUNT[n]} ${n === 1 ? k : k === "man" ? "men" : "checkers"} ${n === 1 ? (/(x|sh)$/.test(stem) ? `${stem}es` : /[^aeiou]y$/.test(stem) ? `${stem.slice(0, -1)}ies` : `${stem}s`) : stem}${h.seen && gone && !/sight/.test(rest) ? `${rest.replace(/\.$/, "")}, ${COUNT[Math.min(6, gone)].toLowerCase()} of them out of your view.` : rest}`; return first + (h.seen ? t : `Out of your view, ${t[0].toLowerCase()}${t.slice(1)}`);
}
/** What is taken from the rack beside the line and set on by one man; only then do others fix it, if there are any. */
const SETS: Partial<Record<PartId, string>> = { tank: "the gasoline tank", dash: "the dash with the steering wheel", radiator: "the radiator" };
/** Farther than this from the middle of the car (m) the part is still on its way to it. Estimate. */
const AT_CAR = 1.3;
/** What the men of the car's operation do just now, by what they have in their hands and not only by the name of the operation. */
function doing(n: Need): string {
  const set = SETS[n.part]; if (set && n.going && n.place === "hands" && n.bring.length) return `One man ${Math.abs(n.at[0] - n.x) > AT_CAR ? "brings" : "sets on"} ${set}.`;
  if (set && n.going && FITS.some((f) => f.op === n.op && f.part === n.part)) return `One man takes ${set} from the rack.`;
  return n.op === 10 && n.part !== "motor" ? "The motor is in. Two men free it from the hoist." : LINE_SAYS[n.op];
}
/** Said of a finished car of 1914, S001 pp.139 and 156: the body is set on at the chute in the street. For 1913 no source says where it was done, so nothing is said (facts_core.md 3c). */
const BODY = { "1913": "", "1914": "The body goes on later, outside in the street." } as const;
/** The simulation has it, the picture does not: said on the page. No man of either year is drawn with a can or a hose at this work. */
const UNSEEN = "They also fill it up; the picture does not show that.";
/** What the men of 1914 do at each operation, in a few words (S001 pp.142-150). */
export const LINE_SAYS: Readonly<Record<number, string>> = {
  3: "Three men fix the axles.", 4: "Two men fix the front axle and lamp brackets.", 5: "Two men tighten the truss rods.", 6: "One man fixes the front spring.", 7: "Two men fix the fender irons.", 8: "Two men fix the gasoline tank.", 9: "One man greases the rear axle.",
  10: "Two men lower the motor into the frame.", 11: "Two men tighten the rear spring.", 12: "One man puts in the spark plugs.", 13: "One man fixes the front of the motor.", 14: "Two men bolt the drive shaft housing on.", 15: "One man pins those bolts.", 16: "Two men bolt the motor to the frame.",
  17: "One man puts on grease cups.", 18: "Two men bolt on the dash.", 19: "One man puts on the muffler.", 20: "One man nails on the name plate.", 21: "One man sets the pedals.", 22: "One man fixes the steering column.", 23: "One man puts on the commutator.", 24: "One man fits the gas pipe for the lamps.",
  25: "Two men put in split pins.", 26: "Two men fit the hood clips.", 27: "One man sets the studs for the radiator.", 28: "One man tightens the muffler.", 29: "One man connects the carburetor.", 30: "Two men fix the pans under the motor, out of sight.", 31: "Four men tighten the pans under the motor, out of sight.", 32: "One man pins the steering gear.",
  33: "Two men put on the wheels.", 34: "One man turns on the gasoline.", 35: "Three checkers look it over.", 36: "One man connects the steering rod.", 37: "One man connects the magneto wire.", 38: "One man puts on the radiator.", 39: "One man connects the radiator to the motor.", 40: "One man pins the radiator.",
  41: "One man fixes a rod under the front axle.", 42: "One man paints the bolts.", 43: "One man inspects it.", 44: "Two men start the motor.", 45: "The chain carries it to its driver.",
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
/** The two lines about the visitor's own car. `soon`: hands are about to be on it, the clock then runs until it is on. */
export function tell(n: Need, soon = false, hands?: Hands): Told { const t = telling(n, soon, hands); return n.part === "out" ? t : { ...t, now: counted(t.now, hands) }; }
function telling(n: Need, soon: boolean, hands?: Hands): Told {
  const p = spoken(n), [the, many, short] = NAME[p], is = many ? "are" : "is", it = many ? "They" : "It", them = many ? "them" : "it", on = { until: `until ${many ? "they are" : "it is"} on`, goal: "on" as Goal };
  if (n.part === "out") {
    const o = n.out ?? "waits", nearly = n.soon !== null && n.soon < NEARLY, end = { next: o === "hands" || o === "rolls" ? "" : BODY[n.year], part: "", car: o === "waits" || o === "line" ? "your car waits" : "your car" };
    if (n.year === "1914") return { ...end, ...{
      line: { now: "Finished. The chain carries it on to its driver, at the end of the line.", car: "your car", until: "until its driver gets on", goal: "away" as Goal }, waits: { now: "Finished. It waits at the end of the line for its driver.", until: "until its driver gets on", goal: "away" as Goal },
      comes: { now: "Finished. Its driver comes.", ...(nearly ? { until: "until it stands outside", goal: "outside" as Goal } : { until: "until he gets on", goal: "away" as Goal }) }, hands: { now: "Finished. Its driver gets on.", until: "until it stands outside", goal: "outside" as Goal },
      rolls: { ...(n.halts ? { now: "Its driver waits until the way is clear.", car: "your car waits" } : { now: "It drives out under its own power." }), until: "until it stands outside", goal: "outside" as Goal }, parked: { now: "Your car is outside, finished.", until: "", goal: null } }[o] };
    return { ...end, ...{
      line: { now: "Finished.", until: "", goal: null }, parked: { now: "Your car is outside, finished. The men push it on down the street.", until: "", goal: null }, waits: { now: "Finished. It waits for two men to push it out.", until: "until they push it", goal: "away" as Goal },
      comes: { now: "Finished. Two men come to push it out.", ...(nearly ? { until: "until it is outside", goal: "outside" as Goal } : { until: "until they push it", goal: "away" as Goal }) }, hands: { now: "Finished. Two men take hold of it.", until: "until it is outside", goal: "outside" as Goal }, rolls: { ...(n.halts ? { now: "Finished. Two men wait with it until the way is clear.", car: "your car waits" } : { now: "Finished. Two men push it out." }), until: "until it is outside", goal: "outside" as Goal } }[o] };
  }
  if (n.year === "1914") {
    const now = n.op ? doing(n) : "The chain carries your car to the next men.", driver = { until: "until its driver gets on", goal: "away" as Goal };
    // the motor is started: no part comes, and little of it is to be seen. It is told while it goes on, but not announced and waited for (F137)
    if (p === "water") return { now: n.op ? now : "All its parts are on. The chain carries it past the last men.", next: n.going ? UNSEEN : "At the end of the line its driver gets on.", part: "", car: "your car", ...driver };
    if (n.going) return { now, next: "", part: short, car: "your car", ...on };
    if (n.soon === 0 && !n.busy) return { now: "Your car has reached the next men.", next: `Next: ${the}.`, part: short, car: "your car", ...on };
    return { now, next: `Next: ${the}. ${n.busy ? `${n.size === 1 ? "Its man is" : `Its ${COUNT[n.size]?.toLowerCase() ?? ""} men are`} still at another car.` : `${men(n.size)} wait${n.size === 1 ? "s" : ""} up the line.`}`, part: short, car: "your car", ...(soon || n.soon === 0 ? on : { until: "until your car gets there", goal: "hands" as Goal }) };
  }
  if (n.finish) return { now: DOES.fluids(n.size), next: UNSEEN, part: "", car: "your car", until: "until they are done", goal: "on" };
  if (n.going) return { now: DOES[p](n.fit.length), next: "", part: short, car: "your car", ...on };
  const where = { stock: `${it} ${is} still at the stock. Nobody has fetched ${them} yet.`, called: `${men(n.bring.length)} will put ${them} on a truck.`, loading: `${it} ${is} being put on a truck.`, truck: `${it} ${is} on a truck, on the way here.`, floor: `${it} ${n.part === "fluids" ? "stand" : `lie${many ? "" : "s"}`} ready beside the car.`, table: "", line: "", hands: "" }[n.place];
  // the last work: its men are what there is to see. Water and gasoline are not announced, for nobody is drawn with a can in his hands (F137)
  if (p === "fluids" && !n.missing) {
    const done = { until: "until the finishing crew is at work", goal: "on" as Goal }, last = "All its parts are on.";
    if (n.crew === "works" && n.soon !== null) return { now: DOES.fluids(n.size), next: UNSEEN, part: "", car: "your car", until: "until they are done", goal: "on" };
    if (n.crew === "works") return { now: hands?.all === 0 ? "The crew is at your car. Just now nobody has his hands on it." : `${men(n.size)} work${n.size === 1 ? "s" : ""} on your car.`, next: "Next: the finishing crew.", part: "", car: "your car", ...done };
    return { now: { none: `${last} Your car waits for the finishing crew. None has been sent yet.`, coming: "Your car waits. The finishing crew is on its way.", here: "The finishing crew is here.", works: "" }[n.crew], next: "", part: "", car: n.crew === "here" ? "your car" : "your car waits", ...(n.crew === "none" ? { until: "until a crew is sent", goal: "sent" as Goal } : n.crew === "coming" ? { until: "until the crew is here", goal: "crew" as Goal } : done) };
  }
  const far = n.place !== "floor", go: { until: string; goal: Goal } = far && (n.missing || n.crew === "works") ? { until: `until ${many ? "they are" : "it is"} here`, goal: "here" }
    : n.crew === "none" ? { until: "until a crew is sent", goal: "sent" } : n.crew === "coming" ? { until: "until the crew is here", goal: "crew" } : p === "small_parts" || p === "fluids" ? { until: `until ${many ? "they are" : "it is"} on`, goal: "on" } : soon ? on : { until: `until a man takes ${them}`, goal: "hands" };
  if (n.missing) return { now: `The ${crewOf(n.part)} is here. It begins when all its parts are; ${the} ${is} not here yet.`, next: where, part: `${short}: awaited`, car: "your car waits", ...go };
  if (n.crew === "works") return { now: hands?.all === 0 ? "The crew is at your car. Just now nobody has his hands on it." : `${men(n.size)} work${n.size === 1 ? "s" : ""} on your car.`, next: `Next: ${the}. ${where}`, part: short, car: "your car", ...go };
  const w = { none: `Your car waits for a ${crewOf(p)}. None has been sent yet.`, coming: `Your car waits. The ${crewOf(p)} is on its way.`, here: `The ${crewOf(p)} is here.`, works: "" }[n.crew];
  return { now: w, next: `Next: ${the}. ${where}`, part: short, car: n.crew === "here" ? "your car" : "your car waits", ...go };
}
/** At the end of a year: what the visitor has seen of the two, and no more: no number, and not which of them was the better way (D267, D270). */
export const SUM: Readonly<Record<Year | "both", string>> = {
  "1913": "It stood in one place, and men and parts came to it.", "1914": "The men and the parts kept their places, and the chain brought the car to them.",
  both: "In 1913 your car stood still, and men and parts came to it. In 1914 the men and the parts kept their places, and the chain brought your car to them.",
};
/** 1914, the line by the windows: its muffler is not seen in a man's hands (muffle.ts PILE_X). A car that is chosen for him is rather one of the other lines while that is still to come; he may take this one himself. */
export const unseen = (n: Need): boolean => n.year === "1914" && Math.abs(n.x - B.lineX[0]) < 0.5 && ["axles", "tank", "motor", "dash", "muffler"].includes(n.part);
