// The rooms the story is told in, so that a pause is a place and not a hole in the film (D559): the lamp on the supper table, the still air of an empty hall, wind at the gate, a yard, a crowd kept low.
// Lamp, air and wind are made here, from noise with a fixed seed: nothing is loaded. Yard and crowd are the loops the walk has already. All levels are choices.
import type { Bank } from "./bank";
import type { LoopId } from "./sounds";

export type RoomId = "lamp" | "air" | "wind" | "yard" | "crowd";
/** Lowest and highest (Hz), how much it comes and goes (0..1) and how fast (rate of the slow noise), a colour of its own (Hz, dB), and what brings it to its level in the mix (dB, set by measuring). */
interface Made { low: number; high: number; sway: number; pace: number; ring?: readonly [f: number, db: number]; level: number; rate: number }
const MADE: Record<"lamp" | "air" | "wind", Made> = {
  /** A round wick burning: a fine hiss, and the small flutter of the flame. */
  lamp: { low: 260, high: 4200, sway: 0.35, pace: 2.6, ring: [1900, 5], level: -30, rate: 1 },
  /** A hall of 640 ft with nobody in it. */
  air: { low: 70, high: 420, sway: 0.25, pace: 0.5, ring: [140, 4], level: -27, rate: 0.7 },
  wind: { low: 140, high: 900, sway: 0.75, pace: 0.8, ring: [480, 7], level: -20, rate: 0.85 },
};
const LOOPS: Record<"yard" | "crowd", readonly (readonly [id: LoopId, rate: number, pan: number, gain: number])[]> = {
  yard: [["street", 0.94, 0, 1]],
  crowd: [["murmurA", 0.82, -0.7, 0.8], ["murmurB", 0.88, 0.65, 1], ["murmurC", 0.79, -0.15, 1], ["murmurB", 0.74, -0.45, 0.8], ["murmurC", 0.93, 0.4, 0.8]],
};
function dice(seed: number): () => number { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2147483648 - 1); }
/** Pink noise that runs into itself: end and beginning are laid over each other. */
export function noise(rate: number, seconds: number, seed: number): Float32Array {
  const n = Math.round(rate * seconds), over = Math.round(rate * 0.5), r = dice(seed), x = new Float32Array(n + over); let a = 0, b = 0, c = 0;
  for (let i = -2000; i < x.length; i++) { const w = r(); a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; if (i >= 0) x[i] = (a + b + c + w * 0.1848) * 0.12; }
  for (let i = 0; i < over; i++) { const u = (i / over) * (Math.PI / 2); x[i] = x[i] * Math.sin(u) + x[n + i] * Math.cos(u); } return x.subarray(0, n);
}
/** Slow noise between -1 and 1, one new value a second at pace 1, without corners. */
function sway(rate: number, seconds: number, seed: number): Float32Array { const r = dice(seed), v = Array.from({ length: seconds }, () => r()), x = new Float32Array(rate * seconds); for (let i = 0; i < x.length; i++) { const k = Math.floor(i / rate), u = (1 - Math.cos((Math.PI * (i % rate)) / rate)) / 2; x[i] = v[k] * (1 - u) + v[(k + 1) % seconds] * u; } return x; }

export class Rooms {
  private readonly level = {} as Record<RoomId, GainNode>; private was: Partial<Record<RoomId, number>> = {};
  constructor(private readonly ctx: BaseAudioContext, bank: Bank, out: AudioNode) {
    const rate = ctx.sampleRate, S = 7, SLOW = 8000, buf = new AudioBuffer({ length: rate * S, numberOfChannels: 2, sampleRate: rate }), slow = new AudioBuffer({ length: SLOW * 23, numberOfChannels: 1, sampleRate: SLOW });
    buf.copyToChannel(noise(rate, S, 11) as Float32Array<ArrayBuffer>, 0); buf.copyToChannel(noise(rate, S, 77) as Float32Array<ArrayBuffer>, 1); slow.copyToChannel(sway(SLOW, 23, 5) as Float32Array<ArrayBuffer>, 0);
    (Object.keys(MADE) as (keyof typeof MADE)[]).forEach((id, i) => {
      const m = MADE[id], src = new AudioBufferSourceNode(ctx, { buffer: buf, loop: true, playbackRate: m.rate }), hp = new BiquadFilterNode(ctx, { type: "highpass", frequency: m.low, Q: 0.6 }), lp = new BiquadFilterNode(ctx, { type: "lowpass", frequency: m.high, Q: 0.5 }), ring = new BiquadFilterNode(ctx, { type: "peaking", frequency: m.ring?.[0] ?? 1000, Q: 0.8, gain: m.ring?.[1] ?? 0 });
      const breath = new GainNode(ctx, { gain: 1 - m.sway / 2 }), move = new AudioBufferSourceNode(ctx, { buffer: slow, loop: true, playbackRate: m.pace }), deep = new GainNode(ctx, { gain: m.sway / 2 }); move.connect(deep).connect(breath.gain); move.start(0, 3 * i);
      src.connect(hp).connect(lp).connect(ring).connect(breath).connect(this.gain(id, 10 ** (m.level / 20), out)); src.start(0, 1.7 * i);
    });
    (Object.keys(LOOPS) as (keyof typeof LOOPS)[]).forEach((id) => {
      const to = this.gain(id, 1, out), dull = new BiquadFilterNode(ctx, { type: "lowpass", frequency: id === "crowd" ? 1100 : 1500, Q: 0.5 }), thin = new BiquadFilterNode(ctx, { type: "highpass", frequency: 150, Q: 0.6 }); dull.connect(thin).connect(to);
      LOOPS[id].forEach(([l, pace, pan, g], i) => { const p = bank.loops[l], src = new AudioBufferSourceNode(ctx, { buffer: bank.buffer, loop: true, loopStart: p.at, loopEnd: p.at + p.len, playbackRate: pace }); src.connect(new GainNode(ctx, { gain: g * 10 ** ((-34 - p.db) / 20) })).connect(new StereoPannerNode(ctx, { pan })).connect(dull); src.start(0, p.at + p.len * ((0.31 * i + 0.1) % 1)); });
    });
  }
  private gain(id: RoomId, fixed: number, out: AudioNode): GainNode { const g = new GainNode(this.ctx, { gain: 0 }); g.connect(new GainNode(this.ctx, { gain: fixed })).connect(out); this.level[id] = g; return g; }
  /** Level of each room now (dB); one that is not named is not there. */
  frame(r: Partial<Record<RoomId, number>>, now: number, tau = 0.12): void { for (const id of Object.keys(this.level) as RoomId[]) { const v = r[id]; if (v === this.was[id]) continue; this.level[id].gain.setTargetAtTime(v === undefined ? 0 : 10 ** (v / 20), now, tau); } this.was = r; }
}
