// Plays a score that tools/stage_audio_render.ts worked out in Node through the real engine in an
// OfflineAudioContext, and hands the samples back. Not part of the built site.

import type { Year } from "../../contract";
import { loadBank } from "../bank";
import { Engine, type EngineStats, type Pose } from "../engine";
import type { ScoreOut } from "../score";
import { Beat, MUSIC, loadSong } from "../beat";
import { Directed, SEAT, type Told } from "../story";
import { Narrator, loadVoice } from "../voice";

/** One part of the sound alone, everything else worked out all the same: the voices, the music, the hall with the tick, or music and hall. */
export type Part = "voice" | "music" | "hall" | "rest";
export interface Step { t: number; pose: Pose; out: ScoreOut | null; year?: Year; pause?: boolean; told?: Told }
export interface Result { left: string; right: string; stats: EngineStats; frameMs: number[]; renderMs: number; dropped: number; beat?: Beat["log"]; spoken?: { row: number; who: string; t: number; seconds: number }[] }

const base64 = (x: Float32Array): string => {
  const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
  let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};

async function render(steps: Step[], seconds: number, calm: boolean, voice = true, music = MUSIC, only?: Part): Promise<Result> {
  const rate = 48000, ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(seconds * rate), sampleRate: rate });
  const engine = await Engine.create(ctx, await loadBank(ctx, (p) => p.replace(/^assets/, "/files")), calm), frameMs: number[] = [];
  engine.stats.log = [];
  // a tape of the story: directed here as in the page, and with its narrator unless told otherwise
  const story = steps.some((s) => s.told), directed = new Directed(), narrator = story && voice ? new Narrator(ctx, engine.speech, engine.duck.gain, await loadVoice(ctx, (p) => p.replace(/^assets/, "/files"))) : null; let was = 0;
  const beat = story ? new Beat(ctx, engine, engine.bank) : null; if (beat) beat.song = await loadSong(ctx, (p) => p.replace(/^assets/, "/files"), music);
  // to measure the one against the other: everything goes on as it does, but only this part is let through
  if (only) { if (only !== "voice") engine.speech.disconnect(); if (only !== "music" && only !== "rest") engine.music.disconnect(); if (only !== "hall" && only !== "rest") engine.duck.disconnect(); }
  let pong: ((d: number) => void) | null = null, dropped = 0;
  engine.field.port.onmessage = (e) => { dropped = e.data.dropped; pong?.(0); };
  // the audio thread runs ahead of messages here, so each frame waits until its grains have arrived
  const settled = () => new Promise<void>((ok) => { pong = () => ok(); engine.field.port.postMessage({ ping: 1 }); });
  const play = (s: Step, now: number) => {
    const t0 = performance.now();
    engine.listener(s.told ? SEAT : s.pose);
    if (s.year) engine.turn(s.year, now);
    if (s.pause !== undefined) engine.pause(s.pause, now);
    if (s.out) engine.frame(s.told ? directed.frame(s.out, s.pose, s.told, s.t - was, narrator?.over) : s.out, now); was = s.t;
    narrator?.frame(s.told, now); const speaks = (narrator?.speaking ?? -1) >= 0; engine.speaks(speaks, now); beat?.frame(s.told, speaks, narrator, now);
    frameMs.push(performance.now() - t0);
  };
  play(steps[0], 0);
  await settled();
  for (const s of steps.slice(1)) {
    if (s.t >= seconds - 0.01) break;
    void ctx.suspend(s.t).then(async () => { play(s, ctx.currentTime); await settled(); void ctx.resume(); });
  }
  const t0 = performance.now(), b = await ctx.startRendering();
  return { left: base64(b.getChannelData(0)), right: base64(b.getChannelData(1)), stats: engine.stats, spoken: narrator?.log, beat: beat?.log, frameMs, renderMs: performance.now() - t0, dropped };
}
(window as unknown as { __render: typeof render }).__render = render;
