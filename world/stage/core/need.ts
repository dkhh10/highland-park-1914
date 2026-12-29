// What stands in front of one car: which part goes on it next, where that part is now, who brings it and who puts it on. Both choreographies answer
// it from what they already know (ChoreoA.about, ChoreoB.about); nothing here changes anything, and what is not decided yet is said to be so.
// The words are after S001 pp.135-136 and 142-150; every one of them has its row in docs/showpiece/facts_core.md section 3c.

import { hyp } from "./hyp";
import type { Year } from "../contract";
import { A, B, wx } from "./plan";
import type { Deed } from "./seen";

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
  /** And so many of its men stand at the car already, as drawn. */
  there?: number;
  /** Where that part (the missing one, if any) is now, and how. */
  at: [number, number, number]; place: "stock" | "called" | "loading" | "truck" | "floor" | "table" | "line" | "hands";
  /** Men who move it now, and men who will put it on or do so now; empty: not decided. */
  bring: string[]; fit: string[];
  going: boolean;
  /** 1914: the men of that part are still at another car. */
  busy?: boolean;
  /** The finished car. 1914: still on the chain; at its end, without a driver; he comes; he walks it down the rollers; he gets on; it drives; it stands outside. 1913: it waits; its two men come; they take hold; it rolls. */
  out?: "line" | "waits" | "comes" | "pushed" | "hands" | "rolls" | "parked";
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
export const label = (p: PartId): string => NAME[p][2];
/** What the men of 1914 visibly do at an operation (S001 pp.142-150), one man and several; only what hands are then seen at (seen.ts). `small`: a thing so small that it is named only when the place under his hands is clear to be seen as well, not when he
 * stoops behind the tank or the words. What has no row is done all the same: then they work on his car, and no more is said (D303, D305). */
export const LINE_DOES: Readonly<Record<number, readonly [one: string, more: string, rest: string, small?: true]>> = {
  3: ["fixes", "fix", "the axles"], 4: ["fixes", "fix", "the front axle"], 6: ["fixes", "fix", "the front spring"], 8: ["fixes", "fix", "the gasoline tank"], 10: ["fixes", "fix", "the motor"], 11: ["tightens", "tighten", "the rear spring", true], 12: ["puts in", "put in", "the spark plugs", true], 13: ["fixes", "fix", "the front of the motor"],
  14: ["bolts", "bolt", "the drive shaft housing on"], 16: ["bolts", "bolt", "the motor to the frame"], 18: ["bolts", "bolt", "on the dash"], 19: ["fixes", "fix", "the muffler"], 20: ["nails on", "nail on", "the name plate", true], 22: ["fixes", "fix", "the steering column", true], 23: ["fits", "fit", "the commutator", true], 24: ["fits", "fit", "the gas pipe for the lamps", true],
  26: ["fits", "fit", "the hood clips", true], 28: ["tightens", "tighten", "the muffler"], 29: ["connects", "connect", "the carburetor", true], 31: ["fastens", "fasten", "the pans under the motor", true], 33: ["fixes", "fix", "the wheels"], 36: ["connects", "connect", "the steering rod", true], 37: ["connects", "connect", "the magneto wire", true],
  38: ["fixes", "fix", "the radiator"], 39: ["connects", "connect", "the radiator to the motor"], 40: ["fixes", "fix", "the radiator"], 43: ["inspects", "inspect", "your car"], 44: ["starts", "start", "the motor"],
};
/** The part at which that work is: it is told only once the part is on. */
const AT: Readonly<Record<number, PartId>> = { 3: "axles", 8: "tank", 10: "motor", 18: "dash", 19: "muffler", 33: "wheels", 38: "radiator" };
/** What is taken from the rack beside the line and set on by one man. */
const RACK: ReadonlySet<PartId> = new Set(["tank", "dash", "radiator"]);
/** 1914: the driver goes beside the finished car from the end of the chain to the starting drive (F183). */
const OFF = "Its driver walks it off the chain.";
/** The whole wheel job in one sentence: wheel after wheel is fetched, set on and fastened, and a sentence for each of these changed thirteen times in fifteen seconds (D305). */
export const WHEELS = "Men bring the wheels and put them on.";
/** What the hands in the picture do at his car, everything that is true of them, what matters most first (D303, D305); [] when none are seen there. One man or several, as many as are seen at that very thing; the number itself is not said. A part that several carry together is told only when two
 *  of them are seen; the motor on its hoist one man leads. */
export function truths(n: Need, all: readonly Deed[]): string[] {
  if (n.out === "rolls" || n.out === "parked") return []; const deeds = all.filter((d) => d.seen), said: string[] = [], by = (many: boolean, one: string, more: string, rest: string): void => { said.push(many ? `Men ${more} ${rest}.` : `A man ${one} ${rest}.`); };
  const hoist = deeds.filter((d) => d.hoist), H = hoist.length > 1; if (hoist.length) { if (hoist.every((d) => d.does === "take")) said.push("The motor hangs on a hoist."); else if (hoist.every((d) => d.does === "set")) by(H, "lowers", "lower", "the motor into the frame"); else by(H, "brings", "bring", "the motor on a hoist"); }
  if (deeds.some((d) => d.part === "wheels")) said.push(WHEELS);
  for (const does of ["set", "bring", "take", "fix"] as const) for (const part of new Set(deeds.filter((d) => d.part && d.part !== "wheels" && !d.hoist && d.does === does).map((d) => d.part!))) {
    const M = deeds.filter((d) => d.part === part && d.does === does).length > 1, the = NAME[part][0]; if (HEAVY.has(part) && !M) continue;
    if (does === "take") { if (RACK.has(part) && n.year === "1914") by(M, "takes", "take", `${the} from the rack`); else by(M, "picks up", "pick up", the); }
    else if (does === "bring") by(M, "brings", "bring", the); else if (does === "fix") by(M, "fastens", "fasten", the);
    else if (part === "motor") by(M, "sets", "set", "the motor into the frame"); else if (part === "frame") by(M, "lays", "lay", "the frame on the axles"); else if (part === "front_axle" || part === "rear_axle") by(M, "sets down", "set down", the); else by(M, "puts on", "put on", the);
  }
  const out = deeds.filter((d) => d.does === "out").length; if (out && n.year === "1914") said.push(n.out === "pushed" ? OFF : "Its driver gets on."); else if (out) by(out > 1, "has", "have", "hold of your car");
  const at = deeds.filter((d) => d.does === "work"); if (n.year === "1914") for (const op of new Set(at.map((d) => d.op))) { const l = LINE_DOES[op], here = at.filter((d) => d.op === op); if (l && AT[op] !== n.part && (!l[3] || here.some((d) => d.clear))) by(here.length > 1, l[0], l[1], l[2]); }
  if (at.length || (!said.length && deeds.length)) by((at.length || deeds.length) > 1, "works", "work", "on your car"); /* also when only one of those who carry the frame is seen */ return said;
}
export const says = (n: Need, all: readonly Deed[]): string | null => truths(n, all)[0] ?? null;
/** Nobody carries these alone (crew.ts, hoist.ts). */
const HEAVY: ReadonlySet<PartId> = new Set(["rear_axle", "frame", "motor"]);
/** Parts whose coming the picture does not show: strewn irons, cans, water. They are not named (F171, D303). */
export const veiled = (p: PartId): boolean => p === "small_parts" || p === "fluids" || p === "water";
/** A part, or what is done instead of one, for the middle of a sentence. */
export const called = (p: PartId): string => (veiled(p) ? "the last work on the car" : NAME[p][0]);

/** What the clock runs to when the visitor lets it run: the part is on; the finished car is moved; it is outside. */
export type Goal = "on" | "away" | "outside";
/** Said of a finished car of 1914, S001 pp.139 and 156: the body is set on at the chute in the street. For 1913 no source says where it was done, so nothing is said (facts_core.md 3c). */
const BODY = { "1913": "", "1914": "The body goes on later, outside in the street." } as const;
export interface Told { now: string; next: string; /** Name at the part's mark; "" for no mark. */ part: string; /** And at the car's: whether it waits. */ car: string; /** What the key for running time on waits for; "" when there is nothing more to wait for. */ until: string; goal: Goal | null }
/** Whoever takes the finished car out is so near (s of his way) that time runs as in life again: he is to be seen getting on, or taking hold. Estimate. */
export const NEARLY = 3;
/** So long (s) until this man is at the car, at a walk; at its side he counts as there. For the clock only. Estimate. */
export const comesIn = (m: { x: number; z: number }, c: { x: number; z: number }): number => Math.max(0, hyp(m.x - c.x, m.z - c.z) - 2) / 1.2;
/** 1914: said of these two, that he hears it twice on his way and not at every part (D305): the men of the operation keep their place, and what they set on hangs on the rack beside them (S001 pp.147 and 150). */
const BEFORE: ReadonlySet<PartId> = new Set(["dash", "radiator"]), /** and only when his car is so near that he can look for them (s of the plant). Estimate. */ SOONER = 130;
/** 1913: why his car waits, by what the plant has decided at that moment and as far as it does not contradict the picture (D305): nobody has been sent to it, its next men are on their way, or they are there and the part has not come. Not where a part lies: on this floor it is drawn only when hands reach
 *  for it (D304). */
function why(n: Need, p: PartId, many: boolean): string {
  const they = many ? "They" : "It", are = many ? "are" : "is";
  if (n.missing) return veiled(p) ? "" : n.place === "truck" ? `${they} ${are} still on a truck.` : n.place === "loading" || n.place === "called" ? `A truck will bring ${many ? "them" : "it"}.` : n.place === "stock" ? `No truck has been sent for ${many ? "them" : "it"} yet.` : "";
  return n.crew === "none" ? "No men have been sent to it yet." : n.crew === "coming" ? "Its next men are on their way." : "";
}
/** Is that reached? `was`: what stood in front of the car when he let the clock run. */
export function reached(g: Goal, was: Need, n: Need | null): boolean {
  if (!n || n.unit !== was.unit) return true;
  const other = (spoken(n) !== spoken(was) && !(veiled(spoken(n)) && veiled(spoken(was)))) || !!n.finish !== !!was.finish;
  switch (g) {
    case "on": return other || (was.going && !n.going);
    case "away": return n.part === "out" && (n.going || n.out === "hands" || (n.out === "comes" && n.soon !== null && n.soon < NEARLY));
    case "outside": return n.out === "parked";
  }
}
/** The lines about the visitor's own car that are true whatever the picture shows; what hands do is told by says() in their place, and only while it is seen (D303). How many men there are is not said. `hands`: some are on it in the picture, so it does not wait. */
export function tell(n: Need, hands = false): Told {
  const p = spoken(n), [the, many, short] = NAME[p], on = { until: veiled(p) ? "until this work is done" : `until ${the} ${many ? "are" : "is"} on`, goal: "on" as Goal };
  if (n.part === "out") {
    const o = n.out ?? "waits", nearly = n.soon !== null && n.soon < NEARLY, B4 = n.year === "1914", away = B4 ? "until its driver gets on" : "until they push it out", outside = { until: "until it stands outside", goal: "outside" as Goal }, go = { until: away, goal: "away" as Goal };
    const base = { next: o === "hands" || o === "rolls" ? "" : BODY[n.year], part: "", car: o === "waits" || n.halts ? "your car waits" : "your car" };
    if (o === "parked") return { ...base, now: "Your car is outside, finished.", until: "", goal: null };
    if (o === "rolls") return { ...base, now: n.halts ? "Finished. It waits until the way is clear." : B4 ? "Finished. It drives out under its own power." : "Finished. It is pushed out.", ...outside };
    if (o === "pushed") return { ...base, next: "", now: OFF, ...go };
    if (o === "line") return { ...base, now: "All its parts are on. The chain carries it on.", ...go };
    return { ...base, now: B4 ? "Finished. It waits for its driver." : "Finished. It waits to be pushed out.", ...(o === "hands" || nearly && o === "comes" ? outside : go) };
  }
  if (n.year === "1914") return p === "water" ? { now: "All its parts are on. The chain carries it on.", next: "", part: "", car: "your car", until: "until its driver gets on", goal: "away" } : { now: "The chain carries your car on.", next: n.going ? "" : BEFORE.has(p) && n.soon !== null && n.soon < SOONER ? `Next: ${the}. Men and part are there before your car comes.` : `Next: ${the}.`, part: short, car: "your car", ...on };
  // 1913: it stands, whoever is at it; that alone is not worth a sentence (D340). It waits as long as its next men are not there, or a part is missing that they need
  const waits = !hands && !n.finish && (n.crew === "none" || n.crew === "coming"); if (n.finish || (p === "fluids" && !n.missing)) return { now: waits ? "All its parts are on. It waits." : "All its parts are on.", next: waits ? why(n, p, many) : "", part: "", car: waits ? "your car waits" : "your car", until: n.finish ? "until they are done with it" : "until this work is done", goal: "on" };
  // its men stand there and the simulation does not let them begin before all parts of their step lie beside the car (sim/src/model/sim.ts, gangTry): that is said, for it is what he sees (D340)
  if (n.missing) { const what = veiled(p) ? "parts" : the, them = veiled(p) || many ? "them" : "it", men = n.there ?? 0; return { now: men > 1 ? `The men wait for ${what}. They cannot begin without ${them}.` : men === 1 && n.size === 1 ? `A man waits for ${what}. He cannot begin without ${them}.` : `Your car waits for ${what}.`, next: why(n, p, many), part: short, car: "your car waits", ...on }; }
  return { now: waits ? "Your car waits." : p === "small_parts" ? "Its big parts are all on." : "", next: [waits ? why(n, p, many) : "", veiled(p) ? "" : n.going ? `T${the.slice(1)} ${many ? "go" : "goes"} on now.` : `Next: ${the}.`].filter(Boolean).join(" "), part: veiled(p) ? "" : short, car: waits ? "your car waits" : "your car", ...on };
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
  return i * 200 + Math.min(300, n.soon ?? 300) * 0.4 + hyp(n.x - x, n.z - z) + (unseen(n) ? 60 : 0) + (sunny(n.year, n.x) ? 0 : 1000);
}
