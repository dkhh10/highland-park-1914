// Which clip a man plays and where in it he is: a pure function of his pose, the year and the time, with no state
// and no three.js, so that picture and sound can never disagree. The blows inside a clip are in
// assets/stage/men/hits.json (docs/showpiece/men_format.md, section 6).
import type { Handling, ManPose, Year } from "../contract";
import { CLIPS, type ClipName } from "./clipdata";

export type { ClipName };
export type TimedPose = Pick<ManPose, "id" | "y" | "action" | "reach" | "op" | "speed" | "target" | "carrying" | "handling" | "posture" | "heft">;

/** Slower than this (m/s) a man stands. */
export const STILL = 0.22;
/** Faster than this the hands would blur: the loop then runs at a whole fraction of the clock. */
export const MAX_RATE = 2.5;

/** Ways to wait, all estimates (D253: weight on one leg, the wrench hanging in the hand, a hand in the pocket, rag, looking up the line for the coming car). Arms folded and hands on hips stay rare: a hall full of them looks like a strike. A man owns one row and changes now and then; men whose numbers differ by 1 or 2 share no clip. Repeats weigh. */
export const WAITING = [["stand_tool", "stand_rest", "stand_tool", "stand_fold"], ["stand_look", "stand_wipe", "stand_look", "stand_hips"], ["stand_pocket", "stand_watch", "stand_pocket", "stand_pocket"]] as const satisfies readonly (readonly ClipName[])[];

/** Worker number from the simulation id; men who stand together carry following numbers. */
const numbers = new Map<string, number>();
export function numberOf(id: string): number { let n = numbers.get(id); if (n === undefined) numbers.set(id, (n = numbered(id))); return n; }
function numbered(id: string): number { const m = /(\d+)$/.exec(id); if (m) return Number(m[1]); let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 9973; }
const frac = (x: number): number => x - Math.floor(x);
/** Spread 0..1 with following numbers far apart. */
export const spread = (n: number, k: number): number => frac(n * [0.6180339887, 0.7548776662, 0.5698402910][k % 3] + k * 0.37);

function waiting(n: number, t: number): ClipName {
  const own = WAITING[n % 3], bout = 22 + 26 * spread(n, 1);
  return own[(Math.floor(t / 1000 / bout + spread(n, 2)) + Math.floor(n / 3)) % own.length];
}

/** What the hands do most in an operation besides pulling a wrench, from its list of movements (chassis_estimates.json: cotter and nail = taps, align = blows, start / light / connect without tightening = fingers). Which clip shows it: estimate. */
const only = (s: string): ReadonlySet<string> => new Set(s.split(" "));
export const TAPS = only("B.op06 B.op11 B.op15 B.op16 B.op20 B.op25 B.op27 B.op28 B.op31 B.op32 B.op36 B.op40 A.op02"), BLOWS = only("B.op11 B.op14 B.op18 B.op22 B.op23 B.op24 B.op33 B.op34 B.op38 A.op03"), FINGERS = only("B.op09 B.op21 B.op26 B.op30 B.op35 B.op37 B.op42 B.op43 A.op05");

/** A stretch of a man's work: one clip from phase `a` to `b` (may pass 1), evenly, in `s` seconds. */
interface Piece { clip: ClipName; a: number; b: number; s: number }
interface Program { pieces: Piece[]; ends: number[]; total: number }
type Kind = "high" | "line" | "frame" | "line_low" | "bend_low" | "kneel" | "low";
/** While a hand rests the clip creeps on at this share of its pace, so that the man still breathes. */
const CREEP = 0.07;

/** Pulls of a wrench clip in one round of the loop (crowdclips.py `wrench`); between two pulls the hand is still for a moment, and there a man may wait as long as he likes. */
const PULLS = 5;
/**
 * The round of work of one man, about a minute long: fingers start a nut, a few pulls, set again, look, feel the nut,
 * the next one; taps, blows or a crank brace where the operation has them. All rhythms are estimates.
 */
function compose(kind: Kind, op: string, n: number): Program {
  const pieces: Piece[] = [], seed = Math.imul(n + 1, 2654435761) ^ Math.imul(op.length * 31 + (Number(op.slice(-2)) || 0), 40503); let k = 0, total = 0;
  const r = (): number => { let h = Math.imul(seed + ++k * 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const pace = 0.84 + 0.16 * r(), at = new Map<ClipName, number>();
  const add = (clip: ClipName, a: number, b: number, s: number) => { pieces.push({ clip, a, b, s }); total += s; at.set(clip, b); };
  const done = (): Program => { let e = 0; return { pieces, total, ends: pieces.map((p) => (e += p.s)) }; };
  const run = (clip: ClipName, a: number, b: number) => add(clip, a, b, (b - a) * CLIPS[clip].seconds / pace);
  const rest = (clip: ClipName, s: number) => { const a = at.get(clip) ?? 0; add(clip, a, a + CREEP * s / CLIPS[clip].seconds, s); };
  /** Pulls from the start of one to the end of another, with short waits where the wrench is set again. */
  const pulls = (clip: ClipName, from: number, count: number) => {
    let a = from / PULLS - 0.03; for (let i = 0; i < count; i++) { const b = (from + i + 1) / PULLS - 0.03; run(clip, a, b); a = b; if (i < count - 1 && r() < 0.55) { const s = 0.2 + 0.7 * r() * r(); rest(clip, s); a = at.get(clip)!; } }
  };
  const fingers: ClipName | null = kind === "high" ? "line_fit" : kind === "line" ? "rail_fit" : kind === "frame" ? "frame_fit" : kind === "low" ? "low_fit" : null, taps: ClipName | null = kind === "line" ? "line_tap" : kind === "frame" ? "frame_tap" : null;
  const wrench: ClipName = kind === "line" ? "line_wrench" : kind === "frame" ? "frame_low" : kind === "low" ? "line_low" : kind === "high" ? "line_fit" : kind;
  const feel = (s: number) => { if (!fingers) return; const l = pieces[pieces.length - 1], a = l?.clip === fingers ? l.b : Math.floor(r() * 8) / 8; run(fingers, a, a + s * pace / CLIPS[fingers].seconds); };
  if (!fingers) {
    // one posture only: the loop goes on, with a long look now and then
    let a = -0.03; at.set(wrench, a); const rounds = 5 + Math.floor(r() * 3);
    for (let i = 0; i < rounds * PULLS; i++) { const b = (i + 1) / PULLS - 0.03; run(wrench, a, b); a = b; const q = r(), s = q < 0.22 ? 1.2 + 1.8 * r() : q < 0.6 ? 0.2 + 0.6 * r() : 0; if (s && i < rounds * PULLS - 1) { rest(wrench, s); a = at.get(wrench)!; } }
    return done();
  }
  const nuts = 5 + Math.floor(r() * 3), crank = kind === "line" && r() < 0.4;
  for (let i = 0; i < nuts; i++) {
    feel(2 + 2.8 * r());
    if (FINGERS.has(op) || kind === "high") { rest(fingers, 0.4 + 0.9 * r()); continue; }
    if (crank && r() < 0.6) { run("line_brace", 0, 0.98 + (r() < 0.4 ? 0.5 : 0)); feel(0.8 + 0.8 * r()); }
    // the third pull is the one that brings the nut home (mark "tighten"), so every bout runs past it
    const from = Math.floor(r() * 2), count = (wrench === "line_low" ? 2 : 3) - from + Math.floor(r() * 4);
    pulls(wrench, from, Math.max(2, count)); rest(wrench, 0.5 + 1.3 * r());
    if (taps && TAPS.has(op) && r() < 0.7) { feel(1 + r()); run(taps, 0, r() < 0.5 ? 0.98 : 0.52); }
    if (taps && BLOWS.has(op) && r() < 0.6) { feel(0.9 + r()); if (kind === "line") run("line_hammer", 0, r() < 0.6 ? 0.99 : 0.74); else run(taps, 0, 0.98); }
  }
  // a man who only uses his fingers comes round to the phase he began with
  const z = pieces[pieces.length - 1], o = pieces[0]; if (z.clip === o.clip) run(z.clip, z.b, z.b + frac(o.a - z.b));
  return done();
}
const programs = new Map<string, Program[]>();
/** Clip and phase of a man's hands at simulated time t; a pure function, the lists only spare the sums. */
function hands(kind: Kind, op: string, n: number, t: number): Playing {
  const key = kind + op; let l = programs.get(key); if (!l) programs.set(key, (l = [])); const g = (l[n] ??= compose(kind, op, n)), q = frac(t / 1000 / g.total + spread(n, 0)) * g.total;
  let a = 0, b = g.ends.length - 1; while (a < b) { const m = (a + b) >> 1; if (q < g.ends[m]) b = m; else a = m + 1; }
  const p = g.pieces[a]; return { clip: p.clip, phase: frac(p.b - (p.b - p.a) * Math.max(0, g.ends[a] - q) / p.s) };
}
const short = new Map<string, string>();
const shortOf = (op: string | null): string => { if (!op) return ""; let s = short.get(op); if (s === undefined) short.set(op, (s = /[AB]\.op\d+/.exec(op)?.[0] ?? "")); return s; };
export interface Playing { clip: ClipName; phase: number }

/** How a waiting man fills his time: long stillness, then he shifts his weight or looks up, never a loop in step with the man beside him (estimate). */
const IDLE = { still: [3, 9], share: 0.09, parts: 4 } as const;
/** In the middle of these recordings the man bends 42 degrees over; one who waits goes to and fro in the part where he stays under about 25. */
const BENDS: ReadonlySet<ClipName> = new Set<ClipName>(["stand_watch", "stand_look", "stand_hips"]), UPRIGHT = [-0.06, 0.4] as const;
const idles: { ends: number[]; from: number[]; to: number[]; move: number[]; total: number }[] = [];
function idle(clip: ClipName, n: number, t: number): Playing {
  let g = idles[n]; if (!g) {
    g = idles[n] = { ends: [], from: [], to: [], move: [], total: 0 }; let a = 0;
    for (let i = 0; i < IDLE.parts; i++) {
      // the parts add up to two whole rounds of the clip, so the end meets the beginning
      const still = IDLE.still[0] + (IDLE.still[1] - IDLE.still[0]) * frac(spread(n, i) * 7.3 + 0.29 * i), b = i === IDLE.parts - 1 ? 2 : (2 * (i + 1)) / IDLE.parts + 0.22 * (spread(n, i + 1) - 0.5), move = (b - a) * (6 + 3 * spread(n, i + 2));
      g.from.push(a); g.to.push(b); g.move.push(move); g.ends.push((g.total += still + move)); a = b;
    }
  }
  const q = frac(t / 1000 / g.total + spread(n, 0)) * g.total; let i = 0; while (q > g.ends[i]) i++;
  const len = g.ends[i] - (i ? g.ends[i - 1] : 0), at = q - (i ? g.ends[i - 1] : 0), rest = len - g.move[i], u = Math.max(0, (at - rest) / g.move[i]), way = g.to[i] - g.from[i], c = IDLE.share * at / len;
  const v = frac(g.from[i] + way * (c + (1 - IDLE.share) * u * u * (3 - 2 * u)));
  return { clip, phase: BENDS.has(clip) ? frac(UPRIGHT[0] + (UPRIGHT[1] - UPRIGHT[0]) * (0.5 - 0.5 * Math.cos(2 * Math.PI * v))) : v };
}
const steady = (clip: ClipName, n: number, t: number): Playing => ({ clip, phase: frac(t / 1000 / CLIPS[clip].seconds + spread(n, 0)) });
/** Above this pace (m/s, estimate) a man takes longer steps, not only quicker ones: `walk` would need more than 135 steps a minute, `walk_fast` begins with 110 and has 145 at 2.1 m/s. */
export const FAST = 1.6;
const afoot = (speed: number): ClipName => (speed > FAST ? "walk_fast" : "walk");
/** Big parts are held broadside with the hands where `carry` has them, small ones close to the belly. */
/** Parts that are really drawn in the hands of a man without a table of grips (world/stage/cars/carry.ts). With anything else he would hold air: he stands and walks as with free hands. */
export const SHOWN: ReadonlySet<string> = new Set(["frame", "front_axle", "rear_axle", "motor", "tank", "dash", "radiator", "muffler"]);
const held = (what: string | null): ClipName => (what && /small|bolt|nut|pin|tool/.test(what) ? "stand_hold" : "hold_load");
/** Height (m) above which a driver on his way into the car is drawn sitting. */
const SEAT = 0.45;
/**
 * A man with a part in his hands (world/stage/handling.ts). The clip runs along the phases of the table, so his body, the part and the
 * operation's time cannot come apart. `_r`: the part is at his right hand while he brings it, on the right side of the car.
 */
/** Parts of the tables world/stage/fetch.ts and crew.ts by name (this file imports nothing that needs three.js; timing.test.ts holds them against the tables). */
export const FETCHED: ReadonlySet<string> = new Set(["tank", "dash", "radiator"]), BORNE: ReadonlySet<string> = new Set(["front_axle", "rear_axle", "frame", "motor"]), GUIDES: ReadonlySet<string> = new Set(["motor 3"]), LOW_DOWN: ReadonlySet<string> = new Set(["front_axle 0", "rear_axle 0", "rear_axle 1", "frame 0"]);
/** Last frame of a clip that runs through once: its end never blends into its beginning. */
const END = (clip: ClipName): number => 1 - 1 / Math.round(CLIPS[clip].seconds * 30);
/** Seconds in which the empty hand goes to the pocket, and the wrench comes out of it or back into it; and in which the nut is brought from there to the axle (estimates). */
const POCKET = 0.5, NUT_OUT = 0.9;
/** Seconds of one round of `wheel_hold`: from one foot to the other, a look along the line. As `idle` he stood quite still for 3 to 9 s, bent and on one hand (F44). Estimate. */
const WAIT = 8;
/** In these clips the hips go all their way in the middle of a phase (from, to: shares of it, read off the clips) and the man is still before and after: with a part that rises all the time his hips went at 2.3 m/s and his palms came 10 to 17 cm off it. The men of the trucks bend all the time the phase lasts. */
const BEND: Partial<Record<ClipName, Partial<Record<string, readonly [number, number]>>>> = { kit_lift: { lift: [0.33, 0.86], reach: [0.08, 0.64] }, crew_floor: { lift: [0.42, 0.92], reach: [0.1, 0.72] } };
const bent = (clip: ClipName, h: Handling): number => { const u = Math.max(0, Math.min(1, h.u)), w = h.load ? BEND[clip]?.[h.phase] : undefined; if (!w) return u; const [p, q] = [0.08, 0.95], v = Math.max(0, Math.min(1, (u - p) / (q - p))), even = 0.5 * v + 0.5 * (0.5 - Math.sin(Math.asin(1 - 2 * v) / 3)) /* the clip's own way is slow, quick, slow: half of that is taken out */; return u < p ? (w[0] * u) / p : u > q ? w[1] + ((1 - w[1]) * (u - q)) / (1 - q) : w[0] + (w[1] - w[0]) * even; };
/** One pass through a clip that has the phases of the table in it. */
function once(clip: ClipName, h: Handling): Playing { const p = CLIPS[clip].phases?.[h.phase]; if (!p) return { clip, phase: 0 }; return { clip, phase: (p[0] + (p[1] - p[0]) * bent(clip, h)) * END(clip) }; }
/**
 * 1913: squatting at a hub 0.28 m lower he has his thigh where the pull of `wheel_wrench` ends (32 degrees below level), and hand and wrench went into it. He pulls short there: from the top to about 4 degrees
 * above level and back. In each of the five rounds of the clip the way down (0 to PULL) stops at 0.16, and the way up goes on from 0.775, where the wrench has the same angle (D488; estimate).
 */
const ROUNDS = 5, PULL = 0.42;
export function shortPull(phase: number): number { const k = Math.floor(phase * ROUNDS), c = phase * ROUNDS - k, w = c < PULL ? c / PULL : (c - PULL) / (1 - PULL); return (k + (c < PULL ? 0.16 * w * (2 - w) : 0.775 + 0.225 * w * w)) / ROUNDS; }
/** Seconds the hands' clock has lost against the plant's since this phase began (`calm`). Counted from the opening of the ride, the wrench began anywhere in its round, not at the nut (D488). */
const began = new Map<number, { of: string; behind: number; s: number }>();
function lost(n: number, h: Handling, s: number): number {
  if (calm.behind === null) return 0; const of = `${h.carId} ${h.at} ${h.phase}`; let g = began.get(n); if (!g || g.of !== of || s < g.s - 0.05) began.set(n, (g = { of, behind: calm.behind, s })); g.s = s; return (calm.behind - g.behind) / 1000;
}
function handles(h: Handling, n: number, t: number, moving: boolean): Playing | null {
  // the finished car of 1913: one at its left side, the others behind it; before it rolls they stand with their weight against it
  if (h.part === "car") { const who: ClipName = h.slot === 0 ? "push_car_side" : "push_car_rear"; return moving && h.phase === "move" ? steady(who, n, 0) : idle(`${who}_stand`, n, t); }
  // tank, dash and radiator of 1914, in the arms of one man (world/stage/fetch.ts)
  // the dash of 1913 from the floor (world/stage/kit.ts); on the way he goes like those of 1914, the left hand on top
  if (h.at === "kit") return h.phase === "move" ? (moving ? steady("fetch_carry_l", n, 0) : idle("fetch_hold_l", n, t)) : once(h.phase === "seat" || h.phase === "release" ? "kit_seat" : "kit_lift", h);
  if (FETCHED.has(h.part)) { const e = h.at[1] === "r" || h.at === "r" ? "r" : "l"; return h.phase === "move" ? (moving ? steady(`fetch_carry_${e}`, n, 0) : idle(`fetch_hold_${e}`, n, t)) : once(`${h.part === "radiator" ? "fetch" : (h.part as "dash" | "tank")}_${h.phase === "seat" || h.phase === "release" ? "seat" : "lift"}_${e}`, h); }
  // the heavy parts of 1913, carried by a group (world/stage/crew.ts); who only guides has his hands on top; axles and the front of the frame lie nearly on the floor
  const deep: ClipName = LOW_DOWN.has(`${h.part} ${h.slot}`) ? "crew_floor" : "crew_lift";
  if (BORNE.has(h.part)) return GUIDES.has(`${h.part} ${h.slot}`) ? once("crew_guide", h) : h.phase === "move" ? (moving ? steady("crew_walk", n, 0) : { clip: deep, phase: END(deep) }) : once(h.phase === "seat" || h.phase === "release" ? (/axle/.test(h.part) ? "crew_down" : "crew_seat") : deep, h);
  // the motor of 1914 on the hoist: one man leads it over by its front end and guides that down with a foot on the rail; the other is on the platform at the gear case. Both lower (world/stage/hoist.ts)
  if (h.part === "hoist_motor") return once(h.slot ? "hoist_gear" : "hoist_lead", h);
  // the driver gets on (world/stage/board.ts)
  if (h.part === "driver") return once(h.at === "r" ? "board_r" : "board_l", h);
  if (!/^wheel/.test(h.part)) return null;
  const side = (h.at[1] === "l") !== !!h.fore ? "l" : "r", lift: ClipName = h.both ? `wheel_lift_${side}13` : `wheel_lift_${side}` /* 1913 by the spokes, 1914 by the tyre (D487) */, u = Math.max(0, Math.min(1, h.u)), s = (u * h.ms) / 1000, left = h.ms / 1000 - s;
  /** A short stretch at the hip pocket, k = the share of it that is done; `back` runs it the other way. */
  const pocket = (clip: ClipName, k: number, back = false): Playing => { const c = Math.max(0, Math.min(1, k)); return { clip, phase: (back ? 1 - c : c) * END(clip) }; };
  /** The wrench goes round and round: while time runs fast they keep the pace of life, as all hands do (`calm`). */
  const pull = (phase: number): Playing => ({ clip: "wheel_wrench", phase: h.both ? shortPull(phase) : phase }), round = (from: number): Playing => pull(frac((s - from - lost(n, h, s)) / CLIPS.wheel_wrench.seconds));
  // 1913: the wheel in both hands from beside the car to the hub, which is as low as the wheel stood on the floor: he goes down to it as he came up with the wheel, and is down there when he lets go
  if (h.both) { const [a, b] = CLIPS[lift].phases!.lift, down = (k: number): Playing => ({ clip: lift, phase: (b - 0.53 * (b - a) * k) * END(lift) }); if (h.phase === "move") return moving ? steady("wheel_carry", n, 0) : down(0); if (h.phase === "seat") return down(Math.min(1, u / 0.7)); if (h.phase === "release") return down(1); }
  switch (h.phase) {
    case "reach": case "grip": return { clip: lift, phase: 0 };   // stands behind the wheel; the hand comes down on it
    case "roll": case "move": if (h.u >= 1) return { clip: `wheel_hold_${side}`, phase: frac(t / 1000 / WAIT + spread(n, 0)) };   // there already: he waits for the car, the hand on the tread, and shifts his weight
      return steady(`wheel_roll_${side}`, n, 0);   // the way moves his feet (`walk`)
    case "start": { const out = Math.min(NUT_OUT, 0.00045 * h.ms); return s < out ? pocket("wheel_fetch", (s / out - 0.35) / 0.65, true) /* a third of it his hand is in the pocket: else it turned back before it got there */ : pocket("wheel_nut", (s - out) / Math.max(0.1, h.ms / 1000 - out)); }   // the nut from the pocket, put on and started: once through, so that it begins with the nut before the axle (D488)
    case "rundown": return s < POCKET ? pocket("wheel_fetch", s / POCKET) : s < 2 * POCKET ? pocket("wheel_draw", s / POCKET - 1) : round(2 * POCKET);   // the empty hand to the pocket, back with the wrench
    case "tighten": return left < POCKET ? pocket("wheel_draw", 1 - left / POCKET, true) : pull(0.385 + 0.4 * u);   // two slow pulls, the first the strongest
    default: return once(lift, h);
  }
}
function play(p: TimedPose, year: Year, t: number): Playing {
  if (p.carrying && !SHOWN.has(p.carrying)) p = { ...p, carrying: null, action: p.action === "carry" ? "walk" : p.action };
  const own = p.handling && handles(p.handling, numberOf(p.id), t, p.speed > STILL); if (own) return own;
  if (p.heft && p.speed <= STILL) return { clip: "crew_lift", phase: p.heft.phase };
  const n = numberOf(p.id), moving = p.speed > STILL, calm = () => idle(waiting(n, t), n, t);
  switch (p.action) {
    case "push_truck": return moving ? steady("push", n, t) : n % 2 ? idle("push_stand", n, t) : calm();
    case "walk": return moving ? steady(afoot(p.speed), n, t) : calm();
    case "carry": return moving ? steady("carry", n, t) : idle(held(p.carrying), n, t);
    case "wait": case "rest": return p.op === "stage.drive" && p.action === "rest" && p.y > SEAT ? steady("sit", n, t) : moving ? steady(p.carrying ? "carry" : afoot(p.speed), n, t) : p.carrying ? idle(held(p.carrying), n, t) : calm();   // who has just arrived walks until he stands
    case "work": {
      if (moving) return steady(p.carrying ? "carry" : afoot(p.speed), n, t);
      if (p.carrying && held(p.carrying) === "hold_load") return idle("hold_load", n, t);
      const h = p.target ? p.target[1] - p.y : { over_frame: year === "1913" ? 0.68 : 0.95, waist: 1, low: 0.45, floor: 0.2, pit: 0.2, overhead: 1.5 }[p.reach], op = shortOf(p.op);
      if (p.posture && !p.carrying) return hands(p.posture, op, n, t); // place and posture were chosen together (core/places.ts)
      if (h >= 1.05) return p.carrying ? steady("line_fit", n, t) : hands("high", op, n, t);
      if (h >= 0.86) return p.carrying ? steady("rail_fit", n, t) : hands("line", op, n, t);
      if ((year === "1914" && h >= 0.6) || (h >= 0.58 && p.reach === "waist")) return hands("low", op, n, t);
      if (h >= 0.58) return hands("frame", op, n, t);
      return hands(n % 2 ? "kneel" : "bend_low", op, n, t);
    }
  }
}
/** On the ride (core/ride.ts) the hands keep the pace of life while time runs fast: ms by which their clock is behind the plant's; null: no ride. */
export const calm: { behind: number | null } = { behind: null };
/** At high playback speeds the clips run at a whole fraction of the clock. */
const clock = (t: number, speed: number): number => calm.behind !== null ? t - calm.behind : t / Math.max(1, Math.ceil(speed / MAX_RATE - 1e-9));

/** Clip and phase in one go, for whoever asks for hundreds of men in every frame. */
export const playOf = (p: TimedPose, year: Year, t: number, speed = 1): Playing => play(p, year, clock(t, speed));
export function clipOf(p: TimedPose, year: Year, t: number, speed = 1): ClipName { return play(p, year, clock(t, speed)).clip; }

/**
 * Phase 0..1 inside the clip at simulated time t (ms, StageFrame.t) and playback speed (give clipOf the same speed).
 * Walking clips follow the ground: their phase is `walk`'s.
 */
export function phaseOf(p: TimedPose, year: Year, t: number, speed = 1): number { return play(p, year, clock(t, speed)).phase; }

/** Height of man n against the figure he is made from. */
export const sizeOf = (n: number): number => 0.926 + 0.062 * (spread(n, 1) + spread(n, 3));
/** Breadth and depth of a man against his height, 0.93 slight to 1.09 heavy (estimate). */
export const widthOf = (n: number): number => 0.93 + 0.08 * (spread(n, 2) + spread(n, 4));
/** A man who carries his end of a long part faces it and steps sideways: how much of his way lies across his facing (-1 to his right, 1 to his left), eased so that he does not change feet at every turn. Nobody sidesteps faster than 0.9 m/s; the few steps of a crew in step at a heavy part may go at up to 1.7 (estimate). */
export interface Side { across: number; on: boolean; /** +1 ahead, -1 backwards: one end of a long load goes backwards */ along?: number }
export function aside(s: Side, clip: ClipName, dx: number, dz: number, heading: number, dt: number): ClipName {
  const way = Math.hypot(dx, dz); if (clip !== "carry" && clip !== "crew_walk") { s.across = s.along = 0; s.on = false; return clip; }
  if (way > 1e-4) s.across += ((dx * Math.cos(heading) - dz * Math.sin(heading)) / way - s.across) * Math.min(1, dt / 0.15);
  if (way > 1e-4) s.along = (s.along ?? 0) + ((dx * Math.sin(heading) + dz * Math.cos(heading)) / way - (s.along ?? 0)) * Math.min(1, dt / 0.15);
  const a = Math.abs(s.across); s.on = a > (s.on ? 0.65 : clip === "crew_walk" ? 0.92 : 0.8) && way < (clip === "crew_walk" ? 1.7 : 0.9) * Math.max(dt, 1e-3); return !s.on ? clip : clip === "crew_walk" ? "crew_side" : "carry_side";
}
/** Short steps back or to the side with empty hands while he waits or works (F53): he keeps his face to the work and moves his feet, he does not turn into the way and walk off. True while he does; the stance then makes the steps. Way and facing more than 0.7 rad apart, no faster than 0.6 m/s (core's rule), with a margin so that it does not flicker. */
export interface Shuffle { on: boolean; x: number; z: number }
export function shuffles(s: Shuffle, p: Pick<TimedPose, "action" | "carrying" | "speed" | "op"> & { handling?: unknown }, dx: number, dz: number, heading: number, dt: number): boolean {
  const way = Math.hypot(dx, dz); if (p.action !== "wait" && p.action !== "work" || p.carrying || p.handling || p.op === "stage.drive" || p.speed <= STILL || p.speed > (s.on ? 0.75 : 0.62) || way > 0.8 * Math.max(dt, 0.02)) { s.on = false; s.x = s.z = 0; return false; }
  if (way > 1e-4) { const k = s.x || s.z ? Math.min(1, dt / 0.1) : 1; s.x += (dx / way - s.x) * k; s.z += (dz / way - s.z) * k; }
  const l = Math.hypot(s.x, s.z); return (s.on = l > 0.2 && (s.x * Math.sin(heading) + s.z * Math.cos(heading)) / l < Math.cos(s.on ? 0.5 : 0.7));
}
/** Where a man is in his walking clip. Whoever wants to know (picture, footsteps) keeps one of these per man and calls `walk` on every frame for every man; equal frames give equal steps. `back` = -1 runs the clip backwards (sidestep to the right). */
export interface Gait { clip: ClipName | ""; phase: number; x: number; z: number; /** Facing in the last frame. */ h?: number; /** Share of a round of the legs, always going on: 0 = he stands on the left foot and the right one passes it (stride.ts); and the length of a step now (m). */ u?: number; step?: number; /** Quicker, shorter steps round a bend (stride.ts; 1: none). */ quick?: number }
/** Phase of every walking clip at which the man stands on his left foot and the right one passes it; half a round later the other way about (read off the bones; feet.test.ts checks it). Who sets off begins there, for his feet stood side by side; who changes from one walk to another keeps his step. */
export const PASS: Partial<Record<ClipName, number>> = { walk: 0.09, walk_fast: 0.533, carry: 0.09, push: 0.1, carry_side: 0.86, wheel_roll_r: 0.1, wheel_roll_l: 0.6, wheel_carry: 0.09, push_car_side: 0.07, push_car_rear: 0.09, fetch_carry_l: 0.09, fetch_carry_r: 0.61, crew_walk: 0.08, crew_side: 0.7 };
/** Who turns nearly on the spot also has to move his feet: metres of way that a turn by one radian counts for (estimate: a quarter turn takes one step). */
const PIVOT = 0.3;
/** Step length over cadence, m per step a minute: 0.0063 +- 0.0007 at the pace people choose, 0.0064 +- 0.0008 when they hurry (Murakami and Otaka 2017, J Phys Ther Sci 29, 722, table 1). Step length = root(60 x this x pace). */
export const WALK_RATIO = 0.0064;

/** How a clip's legs differ from a free walk; all estimates. `bend`: knees bent by so much more (degrees); `most`: longest step (m) as long as he need not go quicker; `ahead`: how far ahead of his middle the foot comes down, in steps; `wide`: half the width between his feet (m). */
interface Manner { bend: number; most: number; ahead: number; wide: number }
const FREE: Manner = { bend: 1, most: 0.8, ahead: 0.52, wide: 0.065 };
const MANNER: Record<string, Partial<Manner>> = {
  carry: { bend: 7, most: 0.66, wide: 0.08 }, carry_side: { bend: 9, most: 0.34, wide: 0.1 }, push: { bend: 8, most: 0.72, ahead: 0.44, wide: 0.08 }, push_car_side: { bend: 9, most: 0.66, ahead: 0.44, wide: 0.08 }, push_car_rear: { bend: 14, most: 0.62, ahead: 0.42, wide: 0.09 },
  wheel_roll_l: { bend: 12, most: 0.6 }, wheel_roll_r: { bend: 12, most: 0.6 }, wheel_carry: { bend: 4, most: 0.42, ahead: 0.36, wide: 0.12 }, fetch_carry_l: { bend: 8, most: 0.58, wide: 0.08 }, fetch_carry_r: { bend: 8, most: 0.58, wide: 0.08 }, crew_walk: { bend: 14, most: 0.42, wide: 0.1 }, crew_side: { bend: 14, most: 0.34, wide: 0.12 },
};
const made = new Map<string, Manner>();
export const manner = (clip: string): Manner => { let m = made.get(clip); if (!m) made.set(clip, (m = { ...FREE, ...MANNER[clip] })); return m; };
/** Quickest cadence before he takes longer steps than his load lets him (steps a minute, estimate). */
const QUICK = 150;
/** Length of one step (m) at pace v (m/s) of a man of this size; `across`: 0 ahead .. 1 sideways (steps to the side are short: half, estimate). */
export function stepOf(v: number, size: number, clip = "walk", across = 0): number {
  const l = Math.sqrt(60 * WALK_RATIO * Math.max(v, 0.15)) * size * (1 - 0.5 * across); return Math.max(Math.min(l, manner(clip).most * size), (v * 60) / (across > 0.5 ? 170 : QUICK));
}
/** Where in the round the left foot leaves the floor (the right one half a round later). */
const LIFTS = 0.375;
/** Most steps a second in a turn (estimate; people run with 3). */
const MOST_STEPS = 4.5;
/** Moves a gait on by the way really gone. `dt` = seconds of wall clock of the frame (StageFrame.dt), 0 when paused. Returns the clip of this frame. */
export function walk(g: Gait, p: TimedPose & { x: number; z: number; heading?: number }, clip: ClipName, dt: number, speed: number, back = 1): Gait {
  const n = numberOf(p.id), dx = p.x - g.x, dz = p.z - g.z, way = Math.hypot(dx, dz), h = p.heading ?? g.h ?? 0, to = PASS[clip], size = sizeOf(n) * widthOf(n);
  if (g.clip !== clip) {
    // who sets off lifts the foot on the side he goes to, or the one of his lot; who goes over into another gait keeps his step
    if (to === undefined) g.phase = frac(0.61 * n); else if (g.u === undefined || PASS[g.clip as ClipName] === undefined) { const s = way > 1e-4 ? (dx * Math.cos(h) - dz * Math.sin(h)) / way : 0; g.u = (Math.abs(s) > 0.35 ? s < 0 : (n & 1) === 1) ? LIFTS + 0.5 : LIFTS; }
    g.clip = clip;
  }
  const by = h - (g.h ?? h), turned = p.speed > STILL ? PIVOT * Math.abs(by - 2 * Math.PI * Math.round(by / (2 * Math.PI))) : 0; g.h = h;
  if (to !== undefined) {
    const across = way > 1e-5 ? Math.abs(dx * Math.cos(h) - dz * Math.sin(h)) / way : 0; const long = stepOf(p.speed, size, clip, across > 0.7 ? 1 : 0), took = Math.max(dt * Math.min(speed, MAX_RATE), 1e-3); g.step = long / (g.quick ?? 1);
    // turning and hurrying round a bend together never make more steps than feet can do
    g.u = frac((g.u ?? 0) + Math.min(Math.min(way + turned, 2.4 * took) / g.step, Math.max(MOST_STEPS * took, way / long)) / 2); g.phase = frac(to + back * g.u);
  }
  g.x = p.x; g.z = p.z; return g;
}
/** From one gait into another both go on in step while one fades: a leg that stood still in the old one would drag the foot along. */
export function keepStep(from: { clip: string; phase: number }[], clip: ClipName, phase: number): void {
  const to = PASS[clip]; if (to !== undefined) for (const q of from) { const own = PASS[q.clip as ClipName]; if (own !== undefined) q.phase = frac(own + phase - to); }
}
/** Seconds a new clip must be wanted before it shows (estimates): a man slows down, speeds up and turns round without standing for two pictures in between. */
const SETTLE = { stand: 0.15, leave: 0.45, pace: 0.4 } as const;
export interface Settle { clip: ClipName | ""; phase: number; next: ClipName | ""; t: number }
export const settle = (): Settle => ({ clip: "", phase: 0, next: "", t: 0 });
const gaits: ReadonlySet<string> = new Set(["walk", "walk_fast", "carry", "push"]), standing_ = (c: string): boolean => /^stand_|^wait_|^hold_load$|^push_stand$/.test(c);
/** What a man shows of what he is to play. A part in his hands and work at his place show at once; `cut`: he has just come into the picture, or the clock has jumped. */
export function settled(s: Settle, p: Pick<TimedPose, "action" | "handling">, want: Playing, dt: number, cut: boolean): Playing {
  const c = want.clip, was = s.clip, off = p.action === "walk" || p.action === "carry" || p.action === "push_truck";
  const wait = cut || was === "" || was === c || p.handling || p.action === "work" && !gaits.has(c) ? 0 : gaits.has(was) && gaits.has(c) && !/carry|push/.test(was + c) ? SETTLE.pace : standing_(c) && (off || !standing_(was)) ? (off ? SETTLE.leave : SETTLE.stand) : standing_(was) && gaits.has(c) && !off ? SETTLE.stand : 0;
  if (s.next !== c) { s.next = c; s.t = 0; } else s.t += dt;
  if (wait > 0 && s.t < wait) { if (!CLIPS[was as ClipName].phases) s.phase = frac(s.phase + dt / CLIPS[was as ClipName].seconds); return { clip: was as ClipName, phase: s.phase }; }
  s.clip = c; s.phase = want.phase; return want;
}
/** Which way his steps run: -1 when he goes to his right in carry_side, or backwards with a load. */
export const steps = (s: Side): number => (s.on ? (s.across < 0 ? -1 : 1) : (s.along ?? 0) < -0.4 ? -1 : 1);
