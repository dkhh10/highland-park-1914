// Plays a score that tools/stage_audio_render.ts worked out in Node through the real engine in an
// OfflineAudioContext, and hands the samples back. Not part of the built site.

import type { Year } from "../../contract";
import { loadBank } from "../bank";
import { Engine, type EngineStats, type Pose } from "../engine";
import type { ScoreOut } from "../score";

export interface Step { t: number; pose: Pose; out: ScoreOut | null; year?: Year; pause?: boolean }
export interface Result { left: string; right: string; stats: EngineStats; frameMs: number[]; renderMs: number; dropped: number }

const base64 = (x: Float32Array): string => {
  const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
  let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};

async function render(steps: Step[], seconds: number, calm: boolean): Promise<Result> {
  const rate = 48000, ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(seconds * rate), sampleRate: rate });
  const engine = await Engine.create(ctx, await loadBank(ctx, (p) => p.replace(/^assets/, "/files")), calm), frameMs: number[] = [];
  engine.stats.log = [];
  let pong: ((d: number) => void) | null = null, dropped = 0;
  engine.field.port.onmessage = (e) => { dropped = e.data.dropped; pong?.(0); };
  // the audio thread runs ahead of messages here, so each frame waits until its grains have arrived
  const settled = () => new Promise<void>((ok) => { pong = () => ok(); engine.field.port.postMessage({ ping: 1 }); });
  const play = (s: Step, now: number) => {
    const t0 = performance.now();
    engine.listener(s.pose);
    if (s.year) engine.turn(s.year, now);
    if (s.pause !== undefined) engine.pause(s.pause, now);
    if (s.out) engine.frame(s.out, now);
    frameMs.push(performance.now() - t0);
  };
  play(steps[0], 0);
  await settled();
  for (const s of steps.slice(1)) {
    if (s.t >= seconds - 0.01) break;
    void ctx.suspend(s.t).then(async () => { play(s, ctx.currentTime); await settled(); void ctx.resume(); });
  }
  const t0 = performance.now(), b = await ctx.startRendering();
  return { left: base64(b.getChannelData(0)), right: base64(b.getChannelData(1)), stats: engine.stats, frameMs, renderMs: performance.now() - t0, dropped };
}
(window as unknown as { __render: typeof render }).__render = render;
