// What stands in front of one car: which part goes on it next, where that part is now, who brings it and who puts it on. Both choreographies answer
// it from what they already know (ChoreoA.about, ChoreoB.about); nothing here changes anything, and what is not decided yet is said to be so.
// The words are after S001 pp.135-136 and 142-150; every one of them has its row in docs/showpiece/facts_core.md section 3c.

import type { Year } from "../contract";

/** A part as the visitor knows it. `out`: the finished car itself is taken away. */
export type PartId = "front_axle" | "rear_axle" | "axles" | "frame" | "wheels" | "motor" | "dash" | "tank" | "muffler" | "radiator" | "pans" | "small_parts" | "fluids" | "water" | "out";
/** The same step in both years. */
export type StepKey = "axles" | "wheels" | "motor" | "dash" | "tank" | "muffler" | "radiator" | "pans" | "water" | "out";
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
  /** Seconds of the plant until hands are on it, null when that is not decided. For the clock only, it is never shown. */
  soon: number | null;
}

const STEP: Record<PartId, StepKey> = { front_axle: "axles", rear_axle: "axles", axles: "axles", frame: "axles", wheels: "wheels", motor: "motor", dash: "dash", tank: "tank", muffler: "muffler", radiator: "radiator", pans: "pans", small_parts: "pans", fluids: "water", water: "water", out: "out" };
export const stepOf = (p: PartId): StepKey => STEP[p];
/** Operations of 1914 that visibly put a part on, in the order of the line (S001 pp.144-150). */
export const FITS: readonly { op: number; part: PartId; stage: string }[] = [
  { op: 3, part: "axles", stage: "axles" }, { op: 8, part: "tank", stage: "tank" }, { op: 10, part: "motor", stage: "motor" }, { op: 18, part: "dash", stage: "dash" }, { op: 19, part: "muffler", stage: "muffler" },
  { op: 30, part: "pans", stage: "pans" }, { op: 33, part: "wheels", stage: "wheels" }, { op: 38, part: "radiator", stage: "radiator" }, { op: 44, part: "water", stage: "started" }, { op: 45, part: "out", stage: "driven_off" },
];

/** Name with its article, for the middle of a sentence; whether it is more than one; and short, for a label. */
const NAME: Record<PartId, [the: string, many: boolean, label: string]> = {
  front_axle: ["the front axle", false, "front axle"], rear_axle: ["the rear axle", false, "rear axle"], axles: ["the axles", true, "axles"], frame: ["the frame", false, "frame"], wheels: ["the wheels", true, "wheels"], motor: ["the motor", false, "motor"],
  dash: ["the dash with the steering wheel", false, "dash"], tank: ["the gasoline tank", false, "tank"], muffler: ["the muffler", false, "muffler"], radiator: ["the radiator", false, "radiator"], pans: ["the pans under the motor", true, "motor pans"],
  small_parts: ["the small parts", true, "small parts"], fluids: ["water and gasoline", true, "water, gasoline"], water: ["water for the radiator", false, "water"], out: ["the car", false, "your car"],
};
export const named = (p: PartId): string => NAME[p][0];
export const label = (p: PartId): string => NAME[p][2];
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six"], men = (n: number): string => (n === 1 ? "One man" : `${COUNT[n] ?? "Some"} men`), cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** The gang of a step of 1913 by the work it does (names: ours). */
const CREW: Partial<Record<PartId, string>> = { front_axle: "axle", rear_axle: "axle", axles: "axle", frame: "frame", wheels: "wheel", fluids: "finishing" };
const crewOf = (p: PartId): string => `${CREW[p] ?? "motor"} crew`;
/** While it goes on: verb for so many men. */
const DOES: Record<PartId, (n: number) => string> = {
  front_axle: (n) => `${men(n)} bring${n === 1 ? "s" : ""} the front axle.`, rear_axle: (n) => `${men(n)} bring${n === 1 ? "s" : ""} the rear axle.`, axles: (n) => `${men(n)} put on the axles.`, frame: (n) => `${men(n)} lay${n === 1 ? "s" : ""} the frame on the axles.`,
  wheels: (n) => `${men(n)} put${n === 1 ? "s" : ""} on the wheels.`, motor: (n) => `${men(n)} carry the motor to your car.`, dash: () => "One man sets on the dash and steering wheel.", tank: () => "The gasoline tank goes on.", muffler: () => "The muffler goes on.",
  radiator: () => "The radiator goes on.", pans: (n) => `${men(n)} fix the pans under the motor.`, small_parts: () => "The small parts go on.", fluids: () => "Water and gasoline go in.", water: () => "Water goes in; the motor is started.", out: (n) => (n ? `Finished. ${men(n)} push it out.` : "Finished. It waits for two men to push it out."),
};
/** What the men of 1914 do at each operation, in a few words (S001 pp.142-150). */
export const LINE_SAYS: Readonly<Record<number, string>> = {
  3: "Three men fix the axles.", 4: "Two men fix the front axle and lamp brackets.", 5: "Two men tighten the truss rods.", 6: "One man fixes the front spring.", 7: "Two men fix the fender irons.", 8: "Two men fix the gasoline tank.", 9: "One man greases the rear axle.",
  10: "Two men lower the motor into the frame.", 11: "Two men tighten the rear spring.", 12: "One man puts in the spark plugs.", 13: "One man fixes the front of the motor.", 14: "Two men bolt the drive shaft housing on.", 15: "One man pins those bolts.", 16: "Two men bolt the motor to the frame.",
  17: "One man puts on grease cups.", 18: "Two men bolt on the dash.", 19: "One man puts on the muffler.", 20: "One man nails on the name plate.", 21: "One man sets the pedals.", 22: "One man fixes the steering column.", 23: "One man puts on the commutator.", 24: "One man fits the gas pipe for the lamps.",
  25: "Two men put in split pins.", 26: "Two men fit the hood clips.", 27: "One man sets the studs for the radiator.", 28: "One man tightens the muffler.", 29: "One man connects the carburetor.", 30: "Two men fix the pans under the motor.", 31: "Four men tighten the pans.", 32: "One man pins the steering gear.",
  33: "Two men put on the wheels.", 34: "One man turns on the gasoline.", 35: "Three checkers look it over.", 36: "One man connects the steering rod.", 37: "One man connects the magneto wire.", 38: "One man puts on the radiator.", 39: "One man connects the radiator to the motor.", 40: "One man pins the radiator.",
  41: "One man fixes a rod under the front axle.", 42: "One man paints the bolts.", 43: "One man inspects it.", 44: "Two men fill in water and start the motor.", 45: "The driver takes it out.",
};

export interface Told { now: string; next: string; /** Name at the part's mark; "" for no mark. */ part: string; /** What the key for running time on waits for; "" when there is nothing to wait for. */ until: string }
/** The two lines about the visitor's own car. */
export function tell(n: Need): Told {
  const p = n.missing ?? n.part, [the, many, short] = NAME[p], is = many ? "are" : "is", it = many ? "They" : "It";
  if (n.part === "out") {
    if (n.year === "1914") return n.going ? { now: "Finished. It drives out under its own power.", next: "", part: "", until: "" } : { now: "Finished. It waits for its driver.", next: "", part: "", until: "until the driver comes" };
    return { now: DOES.out(n.going ? n.fit.length : 0), next: "", part: "", until: n.going ? "" : "until they come" };
  }
  if (n.year === "1914") {
    const now = n.op ? LINE_SAYS[n.op] : "The chain carries your car to the next men.";
    if (n.going) return { now, next: "", part: short, until: "" };
    return { now, next: `Next: ${the}. ${n.busy ? `${n.size === 1 ? "Its man is" : `Its ${COUNT[n.size]?.toLowerCase() ?? ""} men are`} still at another car.` : `${men(n.size)} wait${n.size === 1 ? "s" : ""} up the line.`}`, part: short, until: "until your car gets there" };
  }
  if (n.going) return { now: DOES[p](n.fit.length), next: "", part: short, until: "" };
  const where = { stock: `${it} ${is} still at the stock. Nobody has fetched ${many ? "them" : "it"} yet.`, called: `${men(n.bring.length)} come${n.bring.length === 1 ? "s" : ""} to put ${many ? "them" : "it"} on a truck.`, loading: `${it} ${is} being put on a truck.`, truck: `${it} ${is} on a truck, on the way here.`, floor: `${it} ${n.part === "fluids" ? "stand" : `lie${many ? "" : "s"}`} ready beside the car.`, table: "", line: "", hands: "" }[n.place];
  const until = { stock: "until a truck takes it", called: "until a truck takes it", loading: "until a truck takes it", truck: "until it is here", floor: n.crew === "none" ? "until a crew comes" : n.crew === "coming" ? "until the crew is here" : `until ${many ? "they go" : "it goes"} on`, table: "", line: "", hands: "" }[n.place].replace(/it\b/, many ? "them" : "it").replace("until them is", "until they are");
  if (n.missing) return { now: `The ${crewOf(n.part)} is here and waits for ${the}.`, next: where, part: short, until };
  if (n.crew === "works") return { now: `${men(n.size)} work${n.size === 1 ? "s" : ""} on your car.`, next: `Next: ${the}. ${where}`, part: short, until };
  const w = { none: `Your car waits for a ${crewOf(p)}. None has been sent yet.`, coming: `The ${crewOf(p)} is on its way to your car.`, here: `The ${crewOf(p)} is here.`, works: "" }[n.crew];
  return { now: w, next: `Next: ${the}. ${where}`, part: short, until };
}
