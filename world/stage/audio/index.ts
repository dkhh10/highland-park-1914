// Sound of the stage. Loads with the other modules, stays silent until the visitor's first action
// (the core fires `stage:enter`), then follows StageFrames. M mutes. Everything it says about the
// plant comes from the simulation; levels and room are estimates (docs/showpiece/facts_audio.md).

import * as THREE from "three/webgpu";
import type { StageContext, StageFrame, StageModule, Year } from "../contract";
import { loadBank, type Bank } from "./bank";
import { Engine, type Pose } from "./engine";
import { Score, type ScoreOut } from "./score";
import { Beat, chosen, loadSong, type Song } from "./beat";
import { Directed, SEAT } from "./story";
import { Narrator, loadVoice } from "./voice";

/** One frame of a film's sound. */
export interface Taped { t: number; pose: Pose; out: ScoreOut | null; year?: Year; told?: StageFrame["told"] }
const dir = new THREE.Vector3(), pos = new THREE.Vector3();

export class StageAudio implements StageModule {
  readonly id = "audio" as const;
  private ctx: AudioContext | null = null;
  private stage: StageContext | null = null;
  private bank: Promise<Bank | null> | null = null;
  private engine: Engine | null = null;
  /** Another place than the hall adds its own sounds to the frame (magneto/index.ts). */
  extra: ((out: ScoreOut, ear: Pose) => void) | null = null;
  private heard(f: StageFrame, p: Pose): ScoreOut { const o = this.score.frame(f, p); this.extra?.(o, p); return o; }
  private directed: Directed | null = null;
  /** What is played: the hall as it is, or as the story has it heard. */
  private play(e: Engine, f: StageFrame, p: Pose, o: ScoreOut): void {
    if (!f.told) { this.directed = null; e.listener(p); e.frame(o); } else { this.directed ??= new Directed(); e.listener(SEAT); e.frame(this.directed.frame(o, p, f.told, f.dt, this.narrator?.over)); }
    this.narrator?.frame(f.told); const speaks = !!f.told && (this.narrator?.speaking ?? -1) >= 0; e.speaks(speaks); this.beat?.frame(f.told, speaks, this.narrator);
  }
  private voice: Promise<(AudioBuffer | null)[]> | null = null; private narrator: Narrator | null = null; private song: Promise<Song | null> | null = null; private beat: Beat | null = null;
  private score = new Score("1913");
  private year: Year = "1913";
  private paused = false;
  private muted = false;
  private sleep = 0;
  private readonly off = new AbortController();
  /** Main-thread cost of the last frames (ms), for measurements. */
  readonly cost: number[] = [];

  async init(ctx: StageContext): Promise<void> {
    this.stage = ctx;
    if (typeof AudioContext === "undefined" || !("audioWorklet" in AudioContext.prototype)) {
      ctx.gap("no sound: this browser has no AudioWorklet");
      return;
    }
    // a context may be made before the gesture as long as it does not start; it decodes the sprite
    this.ctx = new AudioContext({ latencyHint: "interactive" });
    // where a page may play without a gesture, a new context starts by itself, some a moment later
    this.ctx.addEventListener("statechange", () => this.nap(), { signal: this.off.signal });
    this.nap();
    this.bank = loadBank(this.ctx, (p) => ctx.assetUrl(p)).catch((e: Error) => { ctx.gap(`sound could not be loaded: ${e.message}`); return null; });
    if (new URLSearchParams(location.search).get("story") === "1") this.voice = loadVoice(this.ctx, (p) => ctx.assetUrl(p)).then((l) => { if (l.includes(null)) ctx.gap(`narrator: ${l.filter((q) => !q).length} lines could not be loaded`); return l; });
    if (this.voice) this.song = loadSong(this.ctx, (p) => ctx.assetUrl(p), chosen(location.search)).catch((e: Error) => { ctx.gap(`music could not be loaded: ${e.message}`); return null; });
    const o = { signal: this.off.signal };
    addEventListener("stage:enter", () => void this.begin(), { ...o, once: true });
    addEventListener("keydown", (e) => {
      if (e.code !== "KeyM" || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !this.engine) return;
      this.setMuted(!this.muted);
    }, o);
    document.addEventListener("visibilitychange", () => this.settle(), o);
    (window as unknown as Record<string, unknown>).__stageAudio = () => ({ state: this.ctx?.state, playing: !!this.engine, muted: this.muted, year: this.year, voice: this.narrator && { speaking: this.narrator.speaking, log: [...this.narrator.log] }, music: this.beat && { piece: this.beat.song?.piece ?? 0, ...this.beat.log }, cost: [...this.cost], stats: this.engine?.stats, db: this.loudness() }); // read-only, for tests
    ctx.gap("sound: loudness, room and tool noises are estimates (docs/showpiece/facts_audio.md)");
  }

  private async begin(): Promise<void> {
    const c = this.ctx!;
    // resume first, inside the gesture; the bank may still be on its way
    this.awake = true;
    const awake = c.resume();
    const bank = await this.bank;
    if (!bank || this.off.signal.aborted) return;
    await awake;
    try {
      this.engine = await Engine.create(c, bank, matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) {
      this.stage!.gap(`sound could not start: ${(e as Error).message}`);
      return;
    }
    const engine = this.engine; void this.voice?.then((l) => { if (this.engine === engine) { this.narrator = new Narrator(c, engine.speech, engine.duck.gain, l); this.narrator.pause(this.paused || document.hidden); } });
    if (this.song) { const beat = (this.beat = new Beat(c, engine, bank)); beat.pause(this.paused || document.hidden); void this.song.then((s) => { beat.song = s; }); }
    // opens softly instead of jumping at the visitor
    this.engine.out.gain.setValueAtTime(0, c.currentTime);
    this.engine.out.gain.setTargetAtTime(1, c.currentTime + 0.05, 0.5);
    this.score.reset();
  }

  /** Whether the context is meant to run. */
  private awake = false;
  /** Asks again until the context really sleeps: WebKit can lose a suspend() that follows close on a start. */
  private nap(): void {
    clearTimeout(this.sleep);
    if (this.awake || this.off.signal.aborted || this.ctx?.state !== "running") return;
    void this.ctx.suspend().catch(() => undefined);
    this.sleep = window.setTimeout(() => this.nap(), 400);
  }

  private meter: AnalyserNode | null = null;
  /** RMS of what leaves the module now, dBFS (tests only: the meter is made when first asked for). */
  private loudness(): number {
    if (!this.engine || !this.ctx) return -200;
    if (!this.meter) this.engine.out.connect((this.meter = new AnalyserNode(this.ctx, { fftSize: 8192 })));
    const x = new Float32Array(8192);
    this.meter.getFloatTimeDomainData(x);
    return 10 * Math.log10(x.reduce((p, v) => p + v * v, 0) / x.length + 1e-20);
  }

  setMuted(on: boolean): void {
    this.muted = on;
    this.engine?.mute(on);
    dispatchEvent(new CustomEvent("stage:mute", { detail: { muted: on } }));
  }

  /** Silent and asleep while the plant stands still or nobody looks; awake otherwise. */
  private settle(): void {
    const c = this.ctx, e = this.engine;
    if (!c || !e) return;
    const rest = this.paused || document.hidden;
    clearTimeout(this.sleep);
    this.narrator?.pause(rest); this.beat?.pause(rest);
    if (rest) {
      e.pause(true);
      this.sleep = window.setTimeout(() => { this.awake = false; this.nap(); }, 900); // after the fade, so nothing is cut
    } else { this.awake = true; void c.resume().then(() => e.pause(false)); }
  }

  setYear(year: Year): void {
    if (year === this.year) return;
    this.year = year;
    this.score = new Score(year);
    this.engine?.turn(year);
  }

  update(f: StageFrame): void {
    this.score.follow(f); // also unheard: steps must be counted from the first frame
    this.record(f);
    const e = this.engine;
    if (!e) return this.warm(f);
    if (f.paused !== this.paused) { this.paused = f.paused; this.settle(); }
    if (f.year !== this.year || document.hidden) return;
    const t0 = performance.now(), cam = this.stage!.camera;
    cam.getWorldPosition(pos);
    cam.getWorldDirection(dir);
    const p: Pose = { x: pos.x, y: pos.y, z: pos.z, fx: dir.x, fy: dir.y, fz: dir.z };
    try {
      this.play(e, f, p, this.heard(f, p));
    } catch (x) {
      e.pause(true); // rather silence than a hall that hangs on its last loops
      this.engine = null; this.beat?.pause(true); this.beat = null;
      throw x;
    }
    this.cost.push(performance.now() - t0);
    if (this.cost.length > 600) this.cost.shift();
  }

  private rehearsed: Year[] = [];
  /** The first frame of each year, while nothing is heard yet: what everybody's work sounds like is worked out then (some 40 ms), not in the first pictures of the walk. By a score of its own, so that the real one starts as it always does. */
  private warm(f: StageFrame): void { if (!this.ctx || this.rehearsed.includes(f.year) || !f.men.length) return; this.rehearsed.push(f.year); new Score(f.year).frame(f, { x: 0, y: 1.6, z: 0 }); }

  /**
   * For films (tools/stage_shot.ts): while the page holds a list `__stageTape`, every frame's score and place of
   * the ear go into it, and tools/stage_audio_render.ts makes the sound track from them. No sound is needed here.
   */
  private record(f: StageFrame): void {
    const tape = (window as unknown as { __stageTape?: Taped[] }).__stageTape;
    if (!tape) return;
    const cam = this.stage!.camera, last = tape[tape.length - 1];
    cam.updateMatrixWorld();
    cam.getWorldPosition(pos);
    cam.getWorldDirection(dir);
    const p: Pose = { x: pos.x, y: pos.y, z: pos.z, fx: dir.x, fy: dir.y, fz: dir.z };
    if (last) this.reel += f.dt; else this.reel = 0;
    tape.push({ t: this.reel, pose: p, out: f.year === this.year && !f.paused ? this.heard(f, p) : null, told: f.told, ...(last && this.year !== this.taped ? { year: this.year } : {}) });
    this.taped = this.year;
  }
  private reel = 0;
  private taped: Year = "1913";

  dispose(): void {
    this.off.abort();
    clearTimeout(this.sleep);
    void this.ctx?.close();
    this.engine = null;
  }
}
export function createModule(): StageModule { return new StageAudio(); }
