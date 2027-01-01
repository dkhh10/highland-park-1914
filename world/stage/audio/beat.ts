// The motif of the story (D557, D558): one tick of the chain, on an even grid from the jolt to the end of row 10, and the music that comes in on it, grows by a layer with every widening
// and is cut dead in the middle of a bar. Both hang on one clock, the audio context's, set by the scenes and never by a second of the film: a cut of another length only begins the piece at another bar.
import table from "../../../assets/stage/music/music.json";
import type { Scene } from "../story/scene";
import { SCENES } from "../story/scenes";
import { shift, type Bank, type Piece } from "./bank";
import type { Engine } from "./engine";
import { CHAIN_PITCH } from "./score";
import { mixOf, type Told } from "./story";
import type { Narrator } from "./voice";

/** Which piece plays: 1 ours, 2 Holst, 3 Bach, 0 none. The address may say otherwise, for trying out: &music=2. */
export const MUSIC = 1;
export function chosen(search: string): number { const q = new URLSearchParams(search).get("music"), n = Number(q); return q !== null && q !== "" && (n === 0 || String(n) in table.pieces) ? n : MUSIC; }

/** The chain of the assembling line, 72 inches a minute (S001 p. 142, chassis.B.chain.speed), as m/s; its pitch is an estimate (CHAIN_PITCH). */
export const CHAIN_SPEED = (72 * 0.0254) / 60;
/** One tick: a link of 4 inches runs onto its sprocket on one of the three lines, taken as evenly shared (s). It says how fast a chain creeps, not how often a car is finished. */
export const BEAT = CHAIN_PITCH / CHAIN_SPEED / 3;
/** Two ticks; the music is written, or moved, to this (s). */
export const BAR = table.bar;
const LAYERS = 4;

/** After a word the music waits so long at least (s). */
const AFTER = 0.12;
/** Where tick and music lie, in seconds since the jolt. */
export interface Plan { /** Seconds from the jolt to the beginning of each scene that has the tick. */ scenes: Map<string, number>; /** The tick ends. */ end: number; /** The music begins, on a tick; is cut. */ from: number; cut: number; /** When each layer comes in, on a bar of the music. */ layers: number[]; /** The last word before the cut is over: from here it swells. */ swell: number; /** With which bar of the recording it begins, so that it ends with the last. */ bar: number }
export function plan(scenes: readonly Scene[] = SCENES, cutAt = "caught", said: readonly { scene: string; from: number; till: number }[] = []): Plan | null {
  const j = scenes.findIndex((q) => q.jolt !== undefined); if (j < 0) return null;
  const to = scenes.findIndex((q, i) => i > j && (!!q.aside || mixOf(q.id, scenes).chain === undefined) /* a picture of 1913 between those of 1914 says for itself that the music goes on (D652) */), last = to < 0 ? scenes.length : to, found = scenes.findIndex((q) => q.id === cutAt), dead = found > j && found < last ? found : last;
  const map = new Map<string, number>(); let t = -scenes[j].jolt!; const start: number[] = []; for (let i = j; i < last; i++) { start.push(t); map.set(scenes[i].id, t); t += scenes[i].seconds; }
  // after a place of its own the tick comes back on the same grid; the music does not
  let stop = t, u = t; for (let i = last; i < scenes.length && scenes[i].year === scenes[j].year; i++) { if (!scenes[i].aside && mixOf(scenes[i].id, scenes).chain !== undefined) { map.set(scenes[i].id, u); stop = u + scenes[i].seconds; } u += scenes[i].seconds; }
  const cut = dead < last ? start[dead - j] : t, wide = start.slice(1, dead - j); if (!wide.length) return { scenes: map, end: stop, from: cut, cut, layers: [], swell: cut, bar: table.bars };
  // it answers the last word of its first scene and does not begin under it, if there is room for that
  const zero = scenes.slice(0, j).reduce((a, q) => a + q.seconds, scenes[j].jolt!), end0 = wide[1] ?? cut, quiet = Math.max(wide[0], ...said.map((l) => (l.from - zero < end0 ? l.till - zero + AFTER : 0))), begin = cut - quiet > 5 * BAR && quiet < end0 ? quiet : wide[0];
  let from = Math.ceil((begin - 0.05) / BEAT) * BEAT; const part = (x: number): number => { const v = (cut - x) / BAR; return v - Math.floor(v); };
  if (part(from) < 0.25 || part(from) >= 0.75) from += BEAT; // else it would end on a bar, as if it were meant to
  while (cut - from > (table.bars - 0.2) * BAR) from += BAR;
  const whole = Math.floor((cut - from) / BAR), into = wide.slice(1).slice(-(LAYERS - 1)).map((s) => Math.max(1, Math.ceil((s - from) / BAR - 0.1))), at = [0, ...into], more = LAYERS - at.length, a = at[at.length - 1], z = Math.max(a, whole - 2);
  for (let i = 1; i <= more; i++) at.push(a + Math.round(((z - a) * i) / more));
  // the last comes with the end of the last word, to the widest picture, and stands whole for one bar at least, without words for two; each of the others for one before the next
  const word = Math.max(-Infinity, ...said.map((l) => (l.from - zero < cut ? l.till - zero : -Infinity))), spoken = word > wide[wide.length - 1], z4 = spoken ? Math.max(whole - 4, Math.min(whole - 1, Math.ceil((word - from) / BAR - 0.15))) : whole - 2; if (spoken) at[LAYERS - 1] = z4;
  for (let i = LAYERS - 1; i > 0; i--) at[i] = Math.max(0, Math.min(at[i], i === LAYERS - 1 ? z4 : at[i + 1] - 1));
  return { scenes: map, end: stop, from, cut, layers: at.map((b) => from + b * BAR), swell: spoken ? Math.min(word, cut) : cut, bar: table.bars - 1 - whole };
}

export interface Song { buffer: AudioBuffer; /** What the decoder put before the beginning (s). */ late: number; piece: number }
export async function loadSong(ctx: BaseAudioContext, url: (path: string) => string, piece: number): Promise<Song | null> {
  const p = (table.pieces as Record<string, { file: string }>)[piece]; if (!p) return null;
  const r = await fetch(url(`assets/stage/music/${p.file}`)); if (!r.ok) throw new Error(`${p.file} ${r.status}`);
  const buffer = await ctx.decodeAudioData(await r.arrayBuffer()); return { buffer, late: shift(buffer.getChannelData(0), buffer.sampleRate, table.marker), piece };
}

/** The music against the hall (dB). Under a voice it goes down to this loudness (LUFS) whichever layer has come in: some 11 dB under the words, so that it stays plainly there. */
const LOUD = 0, UNDER = -34, SWELL = 2;
/** The bare phrase: it begins so long after her last word at the first table, and so long after the last word of all (s). That one true silence belongs to the word. */
const REPLY = 0.2, SILENCE = 2.4;
/** At the first table the tune is played to where it has come home, and its last note rings on over the cut to the factory (D691): so long until it has died away by 60 dB (s), and how loud the ring is against the horn (dB). Gone before the narrator speaks again. */
const RING = 4, WET = 1;
function ring(ctx: BaseAudioContext): AudioBuffer {
  const R = ctx.sampleRate, n = Math.round(RING * R), out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: R }); let a = 19140114;
  for (let c = 0; c < 2; c++) { const x = new Float32Array(n); let low = 0; for (let i = 0; i < n; i++) { a = (Math.imul(a, 1664525) + 1013904223) | 0; const t = i / R; low += 0.3 * (a / 2147483648 - low); x[i] = low * Math.min(1, t / 0.03) * 10 ** ((-3 * t) / RING); } out.copyToChannel(x, c); }
  return out;
}
/** A sound is decided so long before it is heard (s), as in the engine; ticks are given to the audio clock this far ahead. */
const AHEAD = 0.05, LOOK = 0.15;
/** Picture and sound may drift apart by so much before tick and music are set anew (s): they stay together with each other in any case. */
const SLIP = 0.25;

interface Part { at: number; len: number }
interface Piece1 { layers: (Part & { from: number })[]; /** Loudness once each layer has come in (LUFS). */ whole: number[]; lead: Part; /** The bare phrase, and after how long it has come home (s). */ bare: Part & { home: number; level: number } }

export class Beat {
  private origin: number | null = null; private n = 0; private rest = false;
  private readonly tick: GainNode; private readonly send: GainNode; private readonly bus: GainNode; private readonly under: GainNode; private readonly body: AudioBuffer;
  private playing: AudioBufferSourceNode[] = []; private gate: GainNode | null = null; private dip = 0; private bare: { scene: string; src: AudioBufferSourceNode; gain: GainNode; /** Until then it may ring on into the next scene (audio time). */ till: number } | null = null; private played = ""; private since: number | null = null; private last: number | null = null; private heard: Narrator | null = null;
  /** For tests and measurements: audio time of every tick, and of what the music did. */
  readonly log: { ticks: number[]; music: { what: string; t: number }[] } = { ticks: [], music: [] };
  song: Song | null = null;
  constructor(private readonly ctx: BaseAudioContext, private readonly engine: Engine, private readonly bank: Bank, private p: Plan | null = plan()) {
    this.tick = new GainNode(ctx); this.send = new GainNode(ctx, { channelCount: 2, channelCountMode: "explicit" }); this.tick.connect(new StereoPannerNode(ctx, { pan: -0.12 })).connect(engine.duck); this.send.connect(engine.hall);
    this.bus = new GainNode(ctx, { gain: 10 ** (LOUD / 20) }); this.under = new GainNode(ctx); this.bus.connect(this.under).connect(engine.music);
    // the weight of the line behind the click of the link: a short low knock
    const n = Math.round(0.22 * ctx.sampleRate), x = new Float32Array(n); let a = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; a += (2 * Math.PI * (62 + 60 * Math.exp(-t / 0.018))) / ctx.sampleRate; x[i] = Math.sin(a) * Math.min(1, t / 0.002) * Math.exp(-t / 0.045); } this.body = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: ctx.sampleRate }); this.body.copyToChannel(x, 0);
  }
  /** One picture of the story; `speaking`: somebody speaks. */
  frame(t: Told | undefined, speaking: boolean, voice: Narrator | null = null, now = this.ctx.currentTime): void {
    if (voice && voice !== this.heard && !this.gate) { this.heard = voice; this.p = plan(SCENES, "caught", voice.times()); }
    this.phrase(t, voice, now); this.room(t, speaking, now);
    const s0 = t && this.p?.scenes.get(t.scene); if (!t || s0 === undefined || !this.p) { if (this.origin !== null) this.end(now); return; }
    if (this.rest) return;
    const s = s0 + t.s, origin = now + AHEAD - s;
    if (this.origin === null || Math.abs(origin - this.origin) > SLIP) { this.hush(now); this.origin = origin; this.n = Math.max(1, Math.ceil((s - 0.02) / BEAT)); this.tick.gain.cancelScheduledValues(now); this.tick.gain.setValueAtTime(1, now); this.send.gain.cancelScheduledValues(now); this.send.gain.setValueAtTime(1, now); }
    for (; this.origin + this.n * BEAT < now + LOOK; this.n++) if (this.n * BEAT < this.p.end - 0.02) this.say(this.origin + this.n * BEAT, this.n);
    if (this.song && !this.gate && s < this.p.cut - 0.05 && this.p.layers.length) this.play(this.song, this.origin, now);
  }
  private get piece(): Piece1 | undefined { return this.song ? (table.pieces as Record<string, Piece1>)[this.song.piece] : undefined; }
  /** Room for the words: down to UNDER from what the layers that have come in amount to, and up again as soon as he is silent. */
  private room(t: Told | undefined, speaking: boolean, now: number): void {
    const q = this.piece; if (!q) return; let dip = 0;
    if (speaking && t) { const s0 = this.p?.scenes.get(t.scene), s = s0 === undefined ? 0 : s0 + t.s + 0.2, k = this.p && s0 !== undefined ? this.p.layers.filter((a) => a <= s).length : 0; dip = Math.min(0, UNDER - LOUD - (this.bare ? q.bare.level : q.whole[Math.max(0, k - 1)])); }
    if (dip === this.dip) return; this.under.gain.cancelScheduledValues(now); this.under.gain.setTargetAtTime(10 ** (dip / 20), now, dip < this.dip ? 0.08 : 0.16); this.dip = dip;
  }
  /** The tune once, by one instrument: after her words at the first table, to where it has come home, its last note ringing on over the cut to the factory; and at the very end, when the silence after the last word has been long enough. */
  private phrase(t: Told | undefined, voice: Narrator | null, now: number): void {
    if (!t || (this.bare && this.bare.scene !== t.scene && now > this.bare.till)) { this.drop(now, t ? 0.004 : 0.1); if (!t) { this.played = ""; this.since = null; } }
    if (!voice?.over) this.last = null; else this.last ??= now;
    const q = this.piece, i = t ? SCENES.findIndex((a) => a.id === t.scene) : -1, scene = SCENES[i]; if (!t || !q || !voice || this.rest || !scene || this.played === t.scene) return;
    const first = scene.aside === "table" && voice.done(t.scene, "W"), last = i === SCENES.length - 1 && voice.over; if (last || first) this.since ??= now; else { this.since = null; return; }
    if (last ? now - this.last! < SILENCE : now - this.since < REPLY) return;
    const left = scene.seconds - t.s, src = new AudioBufferSourceNode(this.ctx, { buffer: this.song!.buffer }), gain = new GainNode(this.ctx), at = now + 0.02, home = Math.min(q.bare.home, left - 0.1), long = home; if (long < 0.6) return;
    src.connect(gain).connect(this.bus); if (first) { const room = new ConvolverNode(this.ctx, { buffer: ring(this.ctx) }), last = new GainNode(this.ctx, { gain: 0 }); last.gain.setValueAtTime(0, at + long - 0.9); last.gain.linearRampToValueAtTime(1, at + long - 0.5); /* only its last note, or it would swell under the narrator */ gain.connect(last).connect(room).connect(new GainNode(this.ctx, { gain: 10 ** (WET / 20) })).connect(this.bus); } src.start(at, q.bare.at + this.song!.late, long + 0.1); this.bare = { scene: t.scene, src, gain, till: first ? at + long + RING : 0 }; this.played = t.scene; this.log.music.push({ what: first ? "phrase" : "phrase again", t: at });
    if (last) gain.gain.setTargetAtTime(0, at + long - 0.45, 0.13); else gain.gain.setTargetAtTime(0, at + long - 0.3, 0.1);
  }
  private drop(now: number, tau: number): void { const b = this.bare; if (!b) return; this.bare = null; b.gain.gain.cancelScheduledValues(now); b.gain.gain.setTargetAtTime(0, now, tau); try { b.src.stop(now + 6 * tau); } catch { /* it has ended already */ } }
  private say(when: number, n: number): void {
    const s = n * BEAT; let id = ""; for (const [k, a] of this.p!.scenes) if (a <= s + 0.001) id = k; const m = mixOf(id), level = m.chain ?? 0, wet = m.wet ?? 0.3; this.log.ticks.push(when);
    const one = (p: Piece, db: number, late: number): void => { const src = new AudioBufferSourceNode(this.ctx, { buffer: this.bank.buffer }), g = new GainNode(this.ctx, { gain: 10 ** ((-12 - p.db + db + level) / 20) }), w = new GainNode(this.ctx, { gain: wet }); src.connect(g).connect(this.tick); g.connect(w).connect(this.send); src.start(when + late, p.at, p.len); src.onended = () => { g.disconnect(); w.disconnect(); }; };
    const L = this.bank.shots.link, D = this.bank.shots.linkdrop, k = [0, 1, 0, 2][n % 4]; one(L[k % L.length], 0, 0); one(D[k % D.length], -7, 0.04);
    const src = new AudioBufferSourceNode(this.ctx, { buffer: this.body }), g = new GainNode(this.ctx, { gain: 10 ** ((-13 + level) / 20) }); src.connect(g).connect(this.tick); src.start(when); src.onended = () => g.disconnect();
  }
  private play(song: Song, origin: number, now: number): void {
    const p = this.p!, piece = this.piece!, gate = (this.gate = new GainNode(this.ctx)); gate.connect(this.bus);
    const start = (from: number, when: number, till: number, what: string): void => {
      if (till <= now + 0.03) return; const late = Math.max(0, now + 0.02 - when), t = when + late, src = new AudioBufferSourceNode(this.ctx, { buffer: song.buffer }), g = new GainNode(this.ctx, { gain: 0 });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (late ? 0.3 : 0.012)); src.connect(g).connect(gate); src.start(t, from + song.late + late, till - t); this.playing.push(src); this.log.music.push({ what, t });
    };
    const cut = origin + p.cut, rise = Math.max(now, origin + p.swell), swell = new GainNode(this.ctx); gate.disconnect(); gate.connect(swell).connect(this.bus);
    if (cut - rise > 1) { swell.gain.setValueAtTime(1, rise); swell.gain.linearRampToValueAtTime(10 ** (SWELL / 20), cut); }
    p.layers.forEach((s, i) => {
      const q = piece.layers[i]; if (!q) return; const bar = Math.max(q.from, p.bar + Math.round((s - p.from) / BAR)), when = origin + p.from + (bar - p.bar) * BAR; start(q.at + (bar - q.from) * BAR, when - table.early, cut, `layer ${i + 1}`);
      if (!i || s > p.layers[i - 1]) start(piece.lead.at, when - BAR / 2, when, "lead");
    });
    // cut dead: 6 ms, and nothing hangs on
    gate.gain.setValueAtTime(1, Math.max(now, cut - 0.006)); gate.gain.linearRampToValueAtTime(0, Math.max(now + 0.006, cut)); this.log.music.push({ what: "cut", t: cut });
  }
  private hush(now: number): void { const g = this.gate; if (!g) return; this.gate = null; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.012); for (const s of this.playing) try { s.stop(now + 0.1); } catch { /* it has ended already */ } this.playing = []; }
  /** The scenes of the tick are over, or the story was left: both end with the picture. */
  private end(now: number): void { this.hush(now); this.origin = null; while (this.log.ticks.at(-1)! > now) this.log.ticks.pop(); /* given to the clock already, but not heard */ for (const g of [this.tick.gain, this.send.gain]) { g.cancelScheduledValues(now); g.setTargetAtTime(0, now, 0.006); } }
  pause(on: boolean, now = this.ctx.currentTime): void { if (on === this.rest) return; this.rest = on; if (on) { this.end(now); this.drop(now, 0.05); } }
}
