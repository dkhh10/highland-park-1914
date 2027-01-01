// The narrator of the story (D498): one line after the other, each at its second of its scene, over the bed, which goes down by itself while he speaks. The lines stand in
// story/narration.json, the files come from tools/voice.sh. He starts with the scene and then speaks on at his own pace; he waits while the story waits, and is gone when it is left.
import table from "../story/narration.json";
import type { Scene } from "../story/scene";
import { SCENES } from "../story/scenes";
import type { Told } from "./story";

function order(scene: string | null): number { return SCENES.findIndex((q) => q.id === scene); }
export interface Line { row: number; who: string; scene: string | null; at: number; hush?: number; text: string; file: string }
/** Those that have a scene, in the order in which they stand in the table, which need not be that of the scenes. */
export const LINES: readonly Line[] = (table.lines as Line[]).filter((l) => l.scene !== null).sort((a, b) => order(a.scene) - order(b.scene) || a.at - b.at);
/** Under speech everything else goes down by so much (dB), beginning so long before the first word (s), and comes back in about a second. */
export const DUCK = -10;
/** In a hush, so far: next to nothing. */
export const GONE = -30;
const AHEAD = 0.18, BREATH = 0.3;
/** After a pause he takes up the last half second again. */
const AGAIN = 0.4;

export async function loadVoice(ctx: BaseAudioContext, url: (path: string) => string): Promise<(AudioBuffer | null)[]> {
  return Promise.all(LINES.map((l) => fetch(url(`assets/stage/voice/${l.file}`)).then((r) => { if (!r.ok) throw new Error(`${l.file} ${r.status}`); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch(() => null)));
}

export class Narrator {
  private next = 0; private now: { line: number; src: AudioBufferSourceNode; gain: GainNode; from: number; till: number } | null = null; private free = 0; private held: { line: number; at: number } | null = null; private rest = false; private level = 0; private scene = -1;
  /** What was said and when, for tests and measurements. */
  readonly log: { row: number; who: string; t: number; from: number; seconds: number }[] = [];
  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode, private readonly duck: AudioParam, private readonly voice: readonly (AudioBuffer | null)[], private readonly lines: readonly Line[] = LINES) {}
  /** The last word of the story has been said. */
  get over(): boolean { return !this.now && !this.held && this.next >= this.lines.length; }
  /** All lines of `who` in this scene have been said. */
  done(scene: string, who: string): boolean { const l = this.lines, own = (i: number): boolean => l[i].scene === scene && l[i].who === who; return !(this.now && own(this.now.line)) && !(this.held && own(this.held.line)) && !l.some((_, i) => i >= this.next && own(i)); }
  /** When each line is spoken, if nobody interrupts (s from the beginning of the first scene): it waits for its moment and for the end of the one before. */
  times(scenes: readonly Scene[] = SCENES): { scene: string; from: number; till: number }[] {
    const start = new Map<string, number>(); let t = 0, free = 0; for (const q of scenes) { start.set(q.id, t); t += q.seconds; }
    return this.lines.flatMap((l, i) => { const a = start.get(l.scene ?? ""), b = this.voice[i]; if (a === undefined || !b) return []; const from = Math.max(a + l.at, free + AHEAD), till = from + b.duration; free = till + BREATH; return [{ scene: l.scene!, from, till }]; });
  }
  get speaking(): number { return this.now && !this.rest ? this.now.line : -1; }
  frame(t: Told | undefined, now = this.ctx.currentTime): void {
    if (!t) { if (this.scene >= 0) this.stop(now); return; }
    const k = order(t.scene); if (k < this.scene) this.stop(now); this.scene = k;
    if (this.rest) return;
    if (this.now && now >= this.now.till) { this.free = this.now.till + BREATH; this.now = null; }
    while (this.next < this.lines.length && order(this.lines[this.next].scene) < k) this.next++; // better left out than said to another picture
    const l = this.lines[this.next], here = l !== undefined && order(l.scene) === k, due = here && t.s >= l.at - AHEAD;
    if (here && l.hush && !this.now && t.s >= l.at - l.hush && this.level !== GONE) this.sink(GONE, now, l.hush * 0.3);
    if (!this.now && due && now >= this.free) { this.say(this.next++, 0, now); return; }
    if (!this.now && this.level < 0 && !(due && now < this.free) && !(here && l.hush && t.s >= l.at - l.hush)) this.sink(0, now + 0.1, 0.4);
  }
  private say(line: number, from: number, now: number): void {
    const buffer = this.voice[line]; if (!buffer) return;
    const gain = new GainNode(this.ctx), src = new AudioBufferSourceNode(this.ctx, { buffer }), at = now + AHEAD; src.connect(gain).connect(this.out); src.start(at, from); if (from) { gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(1, at + 0.08); }
    this.now = { line, src, gain, from: at - from, till: at - from + buffer.duration }; this.log.push({ row: this.lines[line].row, who: this.lines[line].who, t: at, from, seconds: buffer.duration }); if (this.level > DUCK) this.sink(DUCK, now, 0.09);
  }
  private sink(db: number, now: number, tau: number): void { this.level = db; this.duck.cancelScheduledValues(now); this.duck.setTargetAtTime(10 ** (db / 20), now, tau); }
  private hush(now: number): void { if (!this.now) return; this.now.gain.gain.cancelScheduledValues(now); this.now.gain.gain.setTargetAtTime(0, now, 0.03); try { this.now.src.stop(now + 0.2); } catch { /* it has ended already */ } }
  /** The story waits, and so does he. */
  pause(on: boolean, now = this.ctx.currentTime): void {
    if (on === this.rest) return; this.rest = on;
    if (on) { if (this.now && now < this.now.till) { this.held = { line: this.now.line, at: Math.max(0, now - this.now.from) }; this.hush(now); } this.now = null; }
    else if (this.held) { const h = this.held; this.held = null; this.say(h.line, Math.max(0, h.at - AGAIN), now); }
  }
  /** The visitor has left the story. */
  stop(now = this.ctx.currentTime): void { this.hush(now); this.now = this.held = null; this.next = 0; this.scene = -1; this.free = 0; this.sink(0, now, 0.4); }
}
