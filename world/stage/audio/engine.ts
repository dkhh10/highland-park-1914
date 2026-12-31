// The score played: a fixed set of Web Audio nodes, built once. Per blow only a buffer source and
// its envelope are created. Runs the same on a live and on an offline context.
//
//   blow, near   source > envelope > slot (low-pass, gain, panner; two mirror images; send)
//   blow, far    grain in the field worklet
//   steady       loop > low-pass > gain > panner, and a send
//   all sends    > the hall's impulse response > master limiter > out

import type { Year } from "../contract";
import { LINES, ROOM, db, directCutoff, firstReflections, focus, gains, heard } from "./acoustics";
export { focus, gains };
/** The story's bed: the shop next door and the murmur of the men, each twice, left and right, beside a hall's length of echo; level and corner (Hz) are choices of the mix. */
const BED = 0.13, BED_LOW = 2200, BED_HIGH = 170, BED_OF: [LoopId, number, number, number][] = [["shop", 1, -0.55, 0], ["shop", 0.96, 0.55, 0.43], ["murmurB", 0.94, -0.35, 0.2], ["murmurC", 0.9, 0.35, 0.6]];
import type { Bank, Piece } from "./bank";
import workletText from "./field.worklet.js?raw";
import { KeptPlaces, LIMITS, RateCap, VoicePool } from "./limiter";
import { Rooms } from "./rooms";
import type { Ear, ScoreOut, Sound, Steady, SteadyKind } from "./score";
import { LOOP_LEVEL, SHOTS, type LoopId, type ShotId } from "./sounds";

const CLEAR = -8;
const WHISTLES = [4800, 9600];
/** Seconds between deciding and hearing a blow: room for one late frame. */
const AHEAD = 0.05;
/**
 * The ear settles into a noise level within seconds: two fifths of the difference to EVEN dB is taken back,
 * slowly and by one law for both years, so a quieter year stays quieter but its small sounds come up.
 */
const EVEN = 82, SETTLE = 0.4, SETTLE_TIME = 2.6, SETTLE_MOST = 9;
export interface Pose extends Ear { /** Unit vector of the look, horizontal part used. */ fx: number; fy: number; fz: number }
export interface EngineStats { shots: Partial<Record<ShotId, number[]>>; hrtf: number; pan: number; field: number; drop: number; /** When motors were started. */ starts?: number[]; log?: { t: number; shot: string; x: number; z: number; level: number; place: string }[] }

interface Slot { input: GainNode; low: BiquadFilterNode; dry: GainNode; pan: PannerNode; up: DelayNode; upGain: GainNode; side: DelayNode; sideGain: GainNode; sidePan: StereoPannerNode; send: GainNode; playing: { src: AudioBufferSourceNode; env: GainNode; until: number } | null }

/** Corner below which distant feet, wheels and talk are left out, so that the bed has no floor of rumble (Hz). */
const lowCut = (r: number): number => 60 + 240 * Math.min(1, r / 14);
/** What a blow of the bed loses to its slow attack and dull tone, given back (measured, 1x against 60x). */
const SOFT_DB = 5;
/** Seconds after the turn at which the picture's new plant has reached places so far off (m); core/change.ts and reveal(), held together by a test. */
/** The ride: when after the slack has run out, how far up the line, how loud (dB) and how deep each of the three chains takes hold (estimates). */
const TAKES = [[-0.05, 2.5, 5, 0.86], [0.2, 9, 0, 0.95], [0.42, 18, -3, 1]] as const;
export const WAVE = { away: [2, 14, 34], full: [0.38, 0.85, 1.27], short: [0.3, 0.51, 0.71], skipped: [0.06, 0.14, 0.22] } as const;
/** The way in from the street: through the wall of glass, or round through door D, whichever is louder. */
export function fromOutside(x: number, z: number, ear: Ear): { x: number; z: number; r: number; loss: number; low: number } {
  const D = ROOM.door, wall = Math.hypot(x - ear.x, z - ear.z), door = Math.hypot(x - D.x, z - D.z) + Math.hypot(D.x - ear.x, D.z - ear.z);
  const a = { x: Math.min(x, ROOM.eastX + 1), z, r: Math.max(1.5, wall), loss: 17, low: 520 }, b = { x: D.x, z: D.z, r: door, loss: 5, low: 2600 };
  return heard(-a.loss, a.r) > heard(-b.loss, b.r) ? a : b;
}

class Loop {
  key: string | null = null;
  free = 0;
  readonly src: AudioBufferSourceNode[] = [];
  readonly mixers: GainNode[] = [];
  readonly low: BiquadFilterNode; readonly high: BiquadFilterNode; readonly dry: GainNode; readonly wet: GainNode; readonly pan: PannerNode;
  constructor(ctx: BaseAudioContext, bank: Bank, loops: LoopId[], out: AudioNode, room: AudioNode, hrtf = false) {
    this.low = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 8000, Q: 0.5 });
    this.high = new BiquadFilterNode(ctx, { type: "highpass", frequency: 20, Q: 0.6 });
    this.low.connect(this.high);
    this.dry = new GainNode(ctx, { gain: 0 }); this.wet = new GainNode(ctx, { gain: 0 });
    this.pan = new PannerNode(ctx, { panningModel: hrtf ? "HRTF" : "equalpower", rolloffFactor: 0 });
    loops.forEach((id, i) => {
      const p = bank.loops[id], s = new AudioBufferSourceNode(ctx, { buffer: bank.buffer, loop: true, loopStart: p.at, loopEnd: p.at + p.len });
      const g = new GainNode(ctx, { gain: i ? 0 : 1 });
      s.connect(g).connect(this.low);
      s.start(0, p.at + p.len * ((this.src.length * 0.37 + loops.length * 0.21 + id.length * 0.13) % 1));
      this.src.push(s); this.mixers.push(g);
    });
    this.high.connect(this.dry).connect(this.pan).connect(out);
    this.high.connect(this.wet).connect(room);
  }
  place(t: number, x: number, y: number, z: number): void {
    this.pan.positionX.setTargetAtTime(x, t, 0.04); this.pan.positionY.setTargetAtTime(y, t, 0.04); this.pan.positionZ.setTargetAtTime(z, t, 0.04);
  }
  jump(t: number, x: number, y: number, z: number): void {
    for (const [p, v] of [[this.pan.positionX, x], [this.pan.positionY, y], [this.pan.positionZ, z]] as const) { p.cancelScheduledValues(t); p.setValueAtTime(v, t); }
  }
  set(t: number, dry: number, wet: number, low: number, tau = 0.06): void {
    this.dry.gain.setTargetAtTime(dry, t, tau); this.wet.gain.setTargetAtTime(wet, t, tau); this.low.frequency.setTargetAtTime(low, t, tau);
  }
}

const KINDS: Record<Exclude<SteadyKind, "water">, { slots: LoopId[][]; rest: LoopId[]; hold: number }> = {
  engine: { slots: [["idleA", "drive"], ["idleC", "drive"], ["idleB", "drive"]], rest: ["idleB", "idleA", "idleC"], hold: 5 },
  truck: { slots: [["truckA"], ["truckB"], ["truckC"], ["truckA"], ["truckB"]], rest: ["truckC", "truckB"], hold: 5 },
  murmur: { slots: [["murmurA"], ["murmurB"], ["murmurC"]], rest: ["murmurB", "murmurC"], hold: 6 },
};

/** The story as a whole, voice, music and hall alike: to about -16 LUFS, the limiter holds the peaks (D572). */
const LOUD = 10 ** (4.6 / 20);

export class Engine {
  readonly stats: EngineStats = { shots: {}, hrtf: 0, pan: 0, field: 0, drop: 0 };
  readonly out: GainNode;
  readonly field: AudioWorkletNode;
  private readonly world: GainNode; // everything that stands still when the plant's clock does
  private readonly dry: GainNode; private readonly wet: GainNode; // the hands of the shown year
  readonly hall: ConvolverNode;
  private readonly hrtf: Slot[] = []; private readonly pans: Slot[] = [];
  private readonly pool = new VoicePool(LIMITS);
  private readonly cap = new RateCap(260, 90);
  private readonly last: Partial<Record<ShotId, number>> = {};
  private readonly groups: Record<Exclude<SteadyKind, "water">, { slots: Loop[]; rest: Loop; kept: KeptPlaces<string> }>;
  private readonly water: Loop; private readonly hum: Loop; private readonly shop: Loop; private readonly street: Loop;
  private readonly begun = new Set<string>();
  /** Motors about to be started that wait for their place, with the time after which it is too late. */
  private readonly due = new Map<string, number>();
  private seed = 41;
  private tick = 0;
  private quietUntil = 0;
  private reach = 8;
  private reopen = 0;
  /** Mean energy at the ear and when it was last brought up to date. */
  private noise = 10 ** (EVEN / 10);
  private noiseAt = -1;
  private readonly ear: GainNode;
  /** Everything but the narrator goes through the one, he through the other (audio/voice.ts). */
  readonly duck: GainNode; readonly speech: GainNode; /** The music goes past what makes the hall small under a voice: it makes room by itself (beat.ts). */ readonly music: GainNode; private readonly room: BiquadFilterNode; private spoke = false;
  /** While somebody speaks everything else also makes room in the middle, where words live: so the hall may be felt and every word stays clear (D559). */
  speaks(on: boolean, now = this.ctx.currentTime): void { if (on !== this.spoke) { this.spoke = on; this.room.gain.setTargetAtTime(on ? CLEAR : 0, now, on ? 0.07 : 0.3); } }
  private readonly bed: GainNode; private readonly talk: GainNode; private bedOn = false; private rooms: Rooms | null = null;
  /** The story directs the sound: neither a cut nor a change of year shuts the hall. */
  /** The whole mix before the limiter: a film is told louder than a hall is walked through (D572). */
  private readonly loud: GainNode;
  private get directed(): boolean { return this.bedOn; }
  private pose: Pose = { x: 0, y: 1.6, z: 0, fx: 0, fy: 0, fz: -1 };

  static async create(ctx: BaseAudioContext, bank: Bank, calm = false): Promise<Engine> {
    const url = URL.createObjectURL(new Blob([workletText], { type: "text/javascript" }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    return new Engine(ctx, bank, calm);
  }

  private constructor(readonly ctx: BaseAudioContext, readonly bank: Bank, private readonly calm: boolean) {
    this.out = new GainNode(ctx, { gain: 1 });
    this.world = new GainNode(ctx, { gain: 1 });
    // a slab and panes give way at low frequencies: the hall does not carry rumble (estimate)
    const lean = new BiquadFilterNode(ctx, { type: "highpass", frequency: 130, Q: 0.6 });
    const cut = new BiquadFilterNode(ctx, { type: "highpass", frequency: 32, Q: 0.6 });
    const master = new AudioWorkletNode(ctx, "hp-master", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: "explicit", processorOptions: { ceiling: calm ? 0.5 : 0.82 } });
    this.ear = new GainNode(ctx, { gain: 1 }); this.loud = new GainNode(ctx, { gain: 1 }); this.loud.connect(master);
    this.duck = new GainNode(ctx, { gain: 1 }); this.speech = new GainNode(ctx, { gain: 1 }); this.music = new GainNode(ctx, { gain: 1 }); this.music.connect(this.loud); this.room = new BiquadFilterNode(ctx, { type: "peaking", frequency: 1700, Q: 0.5, gain: 0 });
    // every line of the voices carries two steady whistles of the voice model, at a fifth and two fifths of its rate of 24 kHz, 10 to 14 dB over what is beside them (D560)
    WHISTLES.reduce<AudioNode>((a, frequency) => a.connect(new BiquadFilterNode(ctx, { type: "notch", frequency, Q: frequency / 70 })), this.speech).connect(this.loud);
    this.world.connect(cut).connect(this.ear).connect(this.duck).connect(this.room).connect(this.loud); master.connect(this.out).connect(ctx.destination);
    const ir = bank.hall, buf = new AudioBuffer({ length: ir[0].length, numberOfChannels: 2, sampleRate: ctx.sampleRate });
    buf.copyToChannel(ir[0] as Float32Array<ArrayBuffer>, 0); buf.copyToChannel(ir[1] as Float32Array<ArrayBuffer>, 1);
    const hall = this.hall = new ConvolverNode(ctx, { buffer: buf, disableNormalization: true });
    hall.connect(lean).connect(this.world);
    this.dry = new GainNode(ctx, { gain: 1 }); this.wet = new GainNode(ctx, { gain: 1, channelCount: 2, channelCountMode: "explicit" });
    this.dry.connect(this.world); this.wet.connect(hall);
    this.field = new AudioWorkletNode(ctx, "hp-field", { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 2] });
    this.field.port.postMessage({ data: bank.head }, [bank.head.buffer]);
    this.field.connect(this.world, 0); this.field.connect(hall, 1);
    // Chrome moves an HRTF source over 43 ms, and only while something sounds: a steady value far below
    // hearing (and cut by the high-pass) keeps the panners awake, so a voice is in place before its blow
    const awake = new ConstantSourceNode(ctx, { offset: 1e-5 });
    awake.start();
    for (let i = 0; i < LIMITS.hrtf; i++) { this.hrtf.push(this.slot("HRTF")); awake.connect(this.hrtf[i].pan); }
    for (let i = 0; i < LIMITS.pan; i++) this.pans.push(this.slot("equalpower"));
    this.groups = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, {
      slots: v.slots.map((l, i) => new Loop(ctx, bank, l, this.dry, this.wet, i === 0 && k !== "murmur")), rest: new Loop(ctx, bank, v.rest, this.dry, this.wet), kept: new KeptPlaces<string>(v.slots.length, v.hold),
    }])) as typeof this.groups;
    for (const g of Object.values(this.groups)) { const n = g.rest.mixers.length; g.rest.mixers.forEach((m, i) => { m.gain.value = 1 / Math.sqrt(n); g.rest.src[i].playbackRate.value = 0.86 + 0.13 * i; }); }
    this.water = new Loop(ctx, bank, ["water"], this.dry, this.wet);
    this.hum = new Loop(ctx, bank, ["hum"], this.world, hall);
    this.shop = new Loop(ctx, bank, ["shop"], this.world, hall);
    this.street = new Loop(ctx, bank, ["street"], this.world, hall);
    this.bed = new GainNode(ctx, { gain: 0 }); this.talk = new GainNode(ctx, { gain: 1 });
    const dull = new BiquadFilterNode(ctx, { type: "lowpass", frequency: BED_LOW, Q: 0.5 }), thin = new BiquadFilterNode(ctx, { type: "highpass", frequency: BED_HIGH, Q: 0.6 }); dull.connect(thin).connect(this.bed); this.talk.connect(dull); this.bed.connect(this.world); const far = new GainNode(ctx, { gain: 0.35 }); this.bed.connect(far).connect(hall);
    for (const [id, rate, side, begin] of BED_OF) { const p = bank.loops[id], src = new AudioBufferSourceNode(ctx, { buffer: bank.buffer, loop: true, loopStart: p.at, loopEnd: p.at + p.len, playbackRate: rate }), g = new GainNode(ctx, { gain: id === "shop" ? 1 : 0.6 }), pan = new StereoPannerNode(ctx, { pan: side }); src.connect(g).connect(pan).connect(id === "shop" ? dull : this.talk); src.start(0, p.at + p.len * begin); }
    this.hum.src[0].playbackRate.value = 0.3;
    this.hum.jump(0, (LINES.x[0] + LINES.x[2]) / 2, 2.2, LINES.driveZ);
  }

  private slot(model: PanningModelType): Slot {
    const c = this.ctx, input = new GainNode(c), low = new BiquadFilterNode(c, { type: "lowpass", Q: 0.5 }), dry = new GainNode(c), pan = new PannerNode(c, { panningModel: model, rolloffFactor: 0 });
    const up = new DelayNode(c, { maxDelayTime: 0.05 }), upGain = new GainNode(c), side = new DelayNode(c, { maxDelayTime: 0.2 }), sideGain = new GainNode(c), sidePan = new StereoPannerNode(c), send = new GainNode(c);
    input.connect(low);
    low.connect(dry).connect(pan).connect(this.dry);
    low.connect(up).connect(upGain).connect(pan);
    low.connect(side).connect(sideGain).connect(sidePan).connect(this.dry);
    input.connect(send).connect(this.wet);
    return { input, low, dry, pan, up, upGain, side, sideGain, sidePan, send, playing: null };
  }

  private rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  /** One man's tool sounds like itself: he keeps to three of the recordings, never the same twice running. */
  private piece(shot: ShotId, who?: number): Piece {
    const list = this.bank.shots[shot], n = list.length, few = who === undefined ? n : Math.min(3, n), from = who === undefined ? 0 : Math.floor(who * n);
    let j = Math.floor(this.rnd() * few), k = (from + j) % n;
    if (k === this.last[shot] && few > 1) { j = (j + 1 + Math.floor(this.rnd() * (few - 1))) % few; k = (from + j) % n; }
    this.last[shot] = k;
    const s = (this.stats.shots[shot] ??= list.map(() => 0));
    s[k]++;
    return list[k];
  }
  /** -1 left to +1 right of the listener. */
  private side(x: number, z: number): number {
    const dx = x - this.pose.x, dz = z - this.pose.z, r = Math.hypot(dx, dz), h = Math.hypot(this.pose.fx, this.pose.fz) || 1;
    return r < 0.3 ? 0 : (dz * this.pose.fx - dx * this.pose.fz) / (r * h);
  }

  listener(p: Pose): void {
    // a jump to another place (guided walk, a view chosen): the ear goes with the picture's dissolve, not with a crack
    if (this.tick && Math.hypot(p.x - this.pose.x, p.z - this.pose.z) > 3 && !this.turned) { const now = this.ctx.currentTime; this.silence(now); this.gate(now, 0.05, 0.12, 0.25); }
    this.pose = p;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = p.fx; l.forwardY.value = p.fy; l.forwardZ.value = p.fz;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(p.fx, p.fy, p.fz, 0, 1, 0);
    }
  }

  /** One frame of the score. `now` is the context's time. */
  frame(s: ScoreOut, now = this.ctx.currentTime): void {
    if (this.reopen && now >= this.reopen) {
      this.field.port.postMessage({ clear: true, fade: 1, tau: 0.1 });
      this.reopen = 0;
    }
    this.reach = s.reach;
    this.told(s, now); if (s.mixed) { this.turned = null; this.quietUntil = 0; } else this.change(s, now);
    if (now >= this.quietUntil) this.blows(s, now);
    if (this.tick++ % 3 === 0) { this.steady(s, now); if (!s.mixed) this.settle(now, s.pace); }
  }

  private told(s: ScoreOut, now: number): void {
    if (s.mixed) { (this.rooms ??= new Rooms(this.ctx, this.bank, this.world)).frame(s.mixed.rooms ?? {}, now); this.talk.gain.setTargetAtTime(10 ** ((s.mixed.talk ?? 0) / 20), now, 0.12); this.bed.gain.setTargetAtTime(BED * 10 ** (s.mixed.bed / 20), now, this.bedOn ? 0.12 : 0.6); if (!this.bedOn) this.ear.gain.setTargetAtTime(1, now, 0.3); }
    else if (this.bedOn) { this.bed.gain.setTargetAtTime(0, now, 0.5); this.rooms?.frame({}, now, 0.5); this.noiseAt = -1; }
    if (this.bedOn !== !!s.mixed) this.loud.gain.setTargetAtTime(s.mixed ? LOUD : 1, now, s.mixed ? 0.02 : 0.5);
    this.bedOn = !!s.mixed;
  }
  /** Energy a second of the blows at a pace the ear can follow, and lately. */
  private usual = 0;
  private lately = 0;
  private blowsAt = -1;
  /**
   * How much to turn the bed of a fast clock up or down. Men there jump from place to place, so what is near
   * is chance: the bed takes its loudness from the same plant at its real pace and rises with the clock.
   */
  private even(energy: number, s: ScoreOut, now: number): number {
    const dt = this.blowsAt < 0 ? 0 : Math.min(0.2, now - this.blowsAt);
    this.blowsAt = now;
    if (dt <= 0) return 1;
    const e = energy / dt;
    if (!s.bed) { this.usual = this.usual ? this.usual + (e - this.usual) * (1 - Math.exp(-dt / 6)) : e; this.lately = 0; return 1; }
    this.lately = this.lately ? this.lately + (e - this.lately) * (1 - Math.exp(-dt / 0.12)) : e;
    return this.usual && this.lately ? Math.max(0.2, Math.min(8, Math.sqrt((this.usual * 10 ** ((SOFT_DB + 1 + 4 * s.rush) / 10)) / this.lately))) : 1;
  }

  private blows(s0: ScoreOut, now: number): void {
    const list = s0.sounds;
    const grains: number[] = [], p = this.pose;
    // loudest first, so that a crowded frame gives the places to those who would be heard
    let heardNow = list.map((s) => { const r = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); return { s, r, g: gains(this.calm ? Math.min(s.level, 92) : s.level, r, this.reach) }; }).sort((a, b) => b.g.ear - a.g.ear);
    if (s0.bed) { const all = heardNow.length; heardNow = heardNow.filter(() => this.cap.take(now)); this.stats.drop += all - heardNow.length; }
    // a blow counts for about 60 ms; in the bed none may stand for more than a thirtieth of a usual second
    const energy = (ear: number) => 10 ** (ear / 10) * 0.06, most = s0.bed && this.usual ? this.usual / 30 : Infinity, one = energy(EVEN);
    let sum = 0;
    for (const { g } of heardNow) sum += Math.min(most, energy(g.ear));
    // one heavy part set down beside the visitor must not decide how loud the bed will be
    const lift = this.even(s0.bed ? sum : heardNow.reduce((a, { g }) => a + Math.min(one, energy(g.ear)), 0), s0, now);
    this.blowEnergy += sum * lift * lift;
    if (s0.bed) for (const { g } of heardNow) { const k = lift * Math.min(1, Math.sqrt(most / energy(g.ear))); g.dry *= k; g.wet *= k; }
    for (const { s, r, g } of heardNow) {
      const when = now + AHEAD + s.delay, e = this.bank.shots[s.shot] ? this.piece(s.shot, s.who) : null;
      if (!e) continue;
      const spread = 2 * SHOTS[s.shot].rate, rate = 1 + (s.who === undefined ? this.rnd() - 0.5 : ((s.who * 7.3) % 1) - 0.5 + 0.25 * (this.rnd() - 0.5)) * spread, len = e.len / rate, norm = 10 ** ((-12 - e.db) / 20);
      const at = this.pool.place(g.ear, r, when, len + 0.03, s.soft);
      if (at.place !== "field") this.stats[at.place]++;
      if (this.stats.log && at.place !== "drop") this.stats.log.push({ t: when, shot: s.shot, x: s.x, z: s.z, level: g.ear, place: at.place });
      if (at.place === "drop") continue;
      if (at.place === "field") {
        if (!s0.bed && !this.cap.take(now)) { this.stats.drop++; continue; }
        this.stats.field++;
        const q = this.side(s.x, s.z), a = ((q + 1) * Math.PI) / 4, b = ((q * 0.6 + 1) * Math.PI) / 4;
        grains.push(when, e.at, e.len, rate, g.dry * norm * Math.cos(a), g.dry * norm * Math.sin(a), g.wet * norm * Math.cos(b) * 1.41, g.wet * norm * Math.sin(b) * 1.41, directCutoff(r) * (s.soft ? 0.45 : 1), s.soft ? 0.018 : 0.0005, s.shot === "step" || s.shot === "knock" ? 300 : lowCut(r));
        continue;
      }
      this.voice(at.place === "hrtf" ? this.hrtf[at.slot] : this.pans[at.slot], e, s, r, rate, norm * g.dry, norm * g.wet, when, len);
    }
    if (grains.length) { const a = Float64Array.from(grains); this.field.port.postMessage({ grains: a }, [a.buffer]); }
  }

  private voice(v: Slot, e: Piece, s: Sound, r: number, rate: number, dry: number, wet: number, when: number, len: number): void {
    const old = v.playing;
    if (old && old.until > when) {
      old.env.gain.setTargetAtTime(0, this.ctx.currentTime, 0.006);
      old.src.stop(when);
    }
    const p = this.pose, [up, side] = firstReflections(s.x, s.y, s.z, p.x, p.y, p.z), set = (a: AudioParam, x: number) => a.setValueAtTime(x, when);
    set(v.low.frequency, directCutoff(r)); set(v.dry.gain, dry); set(v.send.gain, wet);
    const early = Math.max(this.ctx.currentTime, when - 0.05);
    v.pan.positionX.setValueAtTime(s.x, early); v.pan.positionY.setValueAtTime(s.y, early); v.pan.positionZ.setValueAtTime(s.z, early);
    set(v.up.delayTime, Math.min(0.049, up.delay)); set(v.upGain.gain, dry * up.gain * 0.7);
    set(v.side.delayTime, Math.min(0.19, side.delay)); set(v.sideGain.gain, dry * side.gain * 0.7); set(v.sidePan.pan, Math.max(-1, Math.min(1, this.side(side.x, side.z))));
    const src = new AudioBufferSourceNode(this.ctx, { buffer: this.bank.buffer, playbackRate: rate }), env = new GainNode(this.ctx);
    src.connect(env).connect(v.input);
    src.start(when, e.at, e.len);
    src.onended = () => { env.disconnect(); if (v.playing?.src === src) v.playing = null; };
    v.playing = { src, env, until: when + len };
  }

  private blowEnergy = 0;
  private steadyEnergy = 0;
  private settle(now: number, pace: number): void {
    const dt = this.noiseAt < 0 ? 0 : now - this.noiseAt;
    this.noiseAt = now;
    const e = this.steadyEnergy + (dt > 0 ? this.blowEnergy / dt : 0);
    this.blowEnergy = 0;
    // the pause of a change of year is not a quiet place to get used to: 1914 is to be heard against 1913
    if (pace < 1 || now < this.quietUntil) return;
    if (dt <= 0) this.noise = Math.max(this.steadyEnergy, 10 ** (EVEN / 10 - 1)); // enters already used to it
    else this.noise += (e - this.noise) * (1 - Math.exp(-Math.min(dt, 0.25) / SETTLE_TIME));
    const back = Math.max(-SETTLE_MOST, Math.min(SETTLE_MOST, SETTLE * (EVEN - db(this.noise))));
    this.ear.gain.setTargetAtTime(10 ** (back / 20), now, dt > 0 ? 0.25 : 0.001);
  }

  // ------------------------------------------------------------------ steady sounds

  private steady(s: ScoreOut, now: number): void {
    this.steadyEnergy = 0;
    const p = this.pose, by: Record<SteadyKind, Steady[]> = { truck: [], engine: [], murmur: [], water: [] };
    for (const q of s.steady) by[q.kind].push(q);
    const way = (q: Steady) => {
      if (q.outside) { const w = fromOutside(q.x, q.z, p), g = gains(q.level - w.loss, w.r, 1e3); return { x: w.x, y: 1.6, z: w.z, low: Math.min(w.low, directCutoff(w.r)), ...g }; }
      const r = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      return { x: q.x, y: q.y, z: q.z, low: directCutoff(r), ...gains(q.level, r, this.reach) };
    };
    for (const kind of ["engine", "truck", "murmur"] as const) {
      const g = this.groups[kind], list = by[kind].map((q) => ({ q, w: way(q) }));
      for (const { w } of list) this.steadyEnergy += 10 ** (w.ear / 10);
      const rest = g.kept.assign((s.bed ? [] : list).map(({ q, w }) => {
        if (q.mode === "start" && !this.begun.has(q.key) && !this.due.has(q.key)) this.due.set(q.key, now + 0.8);
        // a start goes before all motors that merely run
        return { key: q.key, level: w.ear + (now < (this.due.get(q.key) ?? 0) || this.begun.has(q.key) ? 20 : 0) };
      })), at = new Map(list.map((l) => [l.q.key, l]));
      g.kept.at.forEach((key, i) => {
        const v = g.slots[i];
        if (v.key !== key) {
          // another source takes the place: silent first, then moved
          v.set(now, 0, 0, 8000, 0.03);
          v.key = key; v.free = now + 0.14;
          return;
        }
        if (key === null || now < v.free) return;
        const { q, w } = at.get(key)!, norm = 10 ** ((-12 - this.bank.loops[KINDS[kind].slots[i][0]].db) / 20) * 0.5;
        if (v.free) { v.jump(now, w.x, w.y, w.z); v.free = 0; } else v.place(now, w.x, w.y, w.z);
        const starts = kind === "engine" && now < (this.due.get(key) ?? 0) && !this.begun.has(key);
        v.set(now, w.dry * norm, w.wet * norm, w.low, starts ? 0.01 : 0.06);
        if (kind !== "engine") v.high.frequency.setTargetAtTime(lowCut(Math.hypot(w.x - p.x, w.z - p.z)), now, 0.1);
        for (const src of v.src) src.playbackRate.setTargetAtTime(q.rate, now, 0.12);
        if (kind === "engine") {
          if (starts) this.start(v, now, key, q.crank ? 0 : this.bank.start.catch);
          else if (!this.begun.has(key) || q.mode === "drive") { v.mixers[0].gain.setTargetAtTime(q.mode === "drive" ? 0.25 : 1, now, 0.25); v.mixers[1].gain.setTargetAtTime(q.mode === "drive" ? 1 : 0, now, 0.25); }
        }
      });
      // those without a place of their own sound together from where most of them are
      let e = 0, d = 0, x = 0, z = 0, low = 0;
      for (const { q, w } of list) if (s.bed || rest.has(q.key)) { const k = w.wet * w.wet + w.dry * w.dry; e += w.wet * w.wet; d += w.dry * w.dry; x += w.x * k; z += w.z * k; low += w.low * k; }
      const sum = e + d, norm = 10 ** ((-12 + 21) / 20) * 0.5;
      if (sum > 1e-12) g.rest.place(now, x / sum, 1, z / sum);
      if (kind !== "engine") g.rest.high.frequency.value = 300;
      g.rest.set(now, Math.sqrt(d) * norm, Math.sqrt(e) * norm, sum > 1e-12 ? low / sum : 2000, 0.15);
    }
    const near = by.water.map(way).sort((a, b) => b.ear - a.ear)[0], n = 10 ** (9 / 20) * 0.5;
    if (near) this.water.place(now, near.x, near.y, near.z);
    this.water.set(now, (near?.dry ?? 0) * n, (near?.wet ?? 0) * n, near?.low ?? 6000, 0.12);
    this.fixed(this.hum, LOOP_LEVEL.hum + db(Math.max(1e-6, s.chains)), Math.abs(p.z - LINES.driveZ) + 1.5, 2500, now, s.chains > 0 ? 0.35 : 0.2);
    this.hum.src[0].playbackRate.setTargetAtTime(0.3 + 0.7 * Math.min(1, 3 * s.chains), now, 0.22); // the drive runs down and up with the clock
    if (s.mixed) { this.shop.set(now, 0, 0, 420, 0.3); this.street.set(now, 0, 0, 420, 0.3); return; }
    this.shop.place(now, ROOM.westX - 0.5, 1.8, p.z);
    this.fixed(this.shop, LOOP_LEVEL.shop - 12, Math.max(2, p.x - ROOM.westX) + 3, 420, now, 0.3);
    const st = fromOutside(ROOM.eastX + 7, p.z, p);
    this.street.place(now, st.x, 1.8, st.z);
    this.fixed(this.street, LOOP_LEVEL.street - st.loss, st.r, st.low, now, 0.3);
  }
  private fixed(v: Loop, level: number, r: number, low: number, now: number, tau: number): void {
    const g = gains(level, r, 1e3), n = 10 ** (9 / 20) * 0.5;
    this.steadyEnergy += 10 ** (g.ear / 10);
    v.set(now, g.dry * n, g.wet * n, Math.min(low, directCutoff(r)), tau);
  }

  /** Three pulls at the crank (left out by `skip` where a friction drive spins it), the motor catches, stumbles and settles: one recording, running over into the loop. */
  private start(v: Loop, now: number, key: string, skip: number): void {
    this.begun.add(key);
    (this.stats.starts ??= []).push(now);
    const s = this.bank.start, len = s.len - skip, src = new AudioBufferSourceNode(this.ctx, { buffer: this.bank.buffer }), env = new GainNode(this.ctx, { gain: 2.4 }), t = now + 0.02;
    src.connect(env).connect(v.low);
    v.mixers[1].gain.setTargetAtTime(0, now, 0.01);
    v.mixers[0].gain.cancelScheduledValues(now);
    v.mixers[0].gain.setTargetAtTime(0, now, 0.01);
    v.mixers[0].gain.setTargetAtTime(1, t + len - 0.9, 0.35);
    src.start(t, s.at + skip, len);
    src.onended = () => { env.disconnect(); this.begun.delete(key); this.due.delete(key); };
  }

  // ------------------------------------------------------------------ year, pause

  /**
   * The change of year (core/change.ts). In full the clock comes to rest first, so the old year has already
   * died away in the hall when the plant turns; in the short form and when the key skips it, it is cut here
   * and the hall rings out. The clanks follow with the first frame of the new year, which shows which it is.
   */
  turn(year: Year, now = this.ctx.currentTime): void {
    if (this.directed) { this.due.clear(); return; }
    this.silence(now);
    this.due.clear();
    this.quietUntil = now + 0.42;
    this.reopen = now + 0.4;
    this.field.port.postMessage({ fade: 0, tau: 0.045 });
    this.gate(now, 0.045, 0.4, 0.13);
    this.turned = { year, changing: this.changing };
  }
  /** Shuts the hands of the year shown and opens them again. */
  private gate(now: number, tau: number, open: number, rise: number): void {
    for (const g of [this.dry.gain, this.wet.gain]) {
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0, now, tau);
      g.setTargetAtTime(1, now + open, rise);
    }
  }
  private turned: { year: Year; changing: boolean } | null = null;
  private changing = false;
  private rested = false;
  private wave = false;
  private clanks: { src: AudioBufferSourceNode; when: number; line: number }[] = [];
  /** Clanks of the change: which, and when. */
  private change(s: ScoreOut, now: number): void {
    const t = this.turned;
    this.turned = null;
    if (t?.year === "1914") {
      // the new plant runs along the hall away from the visitor's feet: each chain a stretch further off, when
      // the wave of the picture is there (reveal(): the first time and later nearly alike); after a skip at once
      this.wave = s.empty && s.slack === undefined;
      if (s.slack !== undefined) {
        // the ride: the hall of 1913 has emptied and rings out, quiet while the line comes and the cars, the nearest chain takes up its slack, the others after it, and the line runs
        this.gate(now, 0.045, s.slack, 0.3); this.quietUntil = this.reopen = now + s.slack;
        TAKES.forEach(([d, away, gain, rate], i) => this.clank(i, now + s.slack! + d, away, gain, rate));
      } else (!s.empty && t.changing ? WAVE.skipped : s.empty ? WAVE.full : WAVE.short).forEach((d, i) => this.clank(i, now + d, WAVE.away[i], -3, 1 - 0.04 * i));
    } else if (t && !this.rested) this.clank(0, now + 0.03, 2, -9, 0.8); // cut short: one chain lets go
    if (this.wave && !s.empty && !s.changing) {
      // the key again: what has not sounded yet comes now
      const left = this.clanks.filter((c) => c.when > now + 0.05);
      left.forEach((c, i) => { c.src.stop(); this.clank(c.line, now + 0.04 + 0.08 * i, 2 + 6 * c.line, -3, 1 - 0.04 * c.line); });
    }
    if (!s.empty) this.wave = false;
    // 1914 comes to rest: the drive stops, the chains let go one after the other
    if (s.changing && s.pace < 0.06 && !this.rested && this.ran) for (const i of [0, 1, 2]) this.clank(i, now + 0.02 + 0.13 * i, 2 + 7 * i, -9, 0.82 - 0.03 * i);
    this.rested = s.changing && s.pace < 0.06 ? true : s.pace < 1 && this.rested;
    this.ran = s.chains > 0;
    this.changing = s.changing;
    this.clanks = this.clanks.filter((c) => c.when > now);
  }
  private ran = false;
  private clank(line: number, when: number, away: number, gain: number, rate: number): void {
    if (this.calm) return;
    const p = this.pose, x = LINES.x[line], z = Math.max(LINES.driveZ, Math.min(LINES.idlerZ, p.z - away)), list = this.bank.shots.slack;
    const r = Math.hypot(x - p.x, z - p.z), g = gains(SHOTS.slack.level + gain, Math.max(1.5, r), 1e3), e = list[line % list.length], norm = 10 ** ((-12 - e.db) / 20);
    const src = new AudioBufferSourceNode(this.ctx, { buffer: this.bank.buffer, playbackRate: rate }), dry = new GainNode(this.ctx, { gain: g.dry * norm }), wet = new GainNode(this.ctx, { gain: g.wet * norm });
    const pan = new StereoPannerNode(this.ctx, { pan: Math.max(-1, Math.min(1, this.side(x, z))) });
    // past the closed gate of the year: straight into the hall
    src.connect(dry).connect(pan).connect(this.world); src.connect(wet).connect(this.hall);
    src.start(when, e.at, e.len);
    src.onended = () => { pan.disconnect(); wet.disconnect(); };
    this.clanks.push({ src, when, line });
  }
  /** Ends everything that is scheduled. */
  silence(now = this.ctx.currentTime): void {
    for (const v of [...this.hrtf, ...this.pans]) if (v.playing) {
      v.playing.env.gain.setTargetAtTime(0, now, 0.04);
      try { v.playing.src.stop(now + 0.25); } catch { /* it has ended already */ }
    }
    this.pool.clear();
  }
  pause(on: boolean, now = this.ctx.currentTime): void {
    this.world.gain.cancelScheduledValues(now);
    this.world.gain.setTargetAtTime(on ? 0 : 1, now, on ? 0.11 : 0.08);
  }
  mute(on: boolean, now = this.ctx.currentTime): void {
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(on ? 0 : 1, now, 0.03);
  }
}
