// The sprite: one mp3 with every blow and loop, and the table that says where each lies.

import { hallImpulse } from "./acoustics";
import type { LoopId, ShotId } from "./sounds";

export interface Piece { at: number; len: number; /** Level inside the sprite, dBFS: loudest 10 ms of a blow, RMS of a loop. */ db: number }
export interface Manifest { rate: number; marker: number; shotsEnd: number; shots: Record<ShotId, Piece[]>; loops: Record<LoopId, Piece>; start: Piece & { catch: number } }
export interface Bank { buffer: AudioBuffer; shots: Record<ShotId, Piece[]>; loops: Record<LoopId, Piece>; /** Crank, then from `catch` seconds on the motor itself. */ start: Piece & { catch: number }; /** Blows only, for the far field. */ head: Float32Array; /** Impulse response of the hall, worked out while loading. */ hall: [Float32Array, Float32Array] }

/** mp3 decoders put a different amount of silence in front; the click at `marker` shows how much. */
export function shift(data: Float32Array, rate: number, marker: number): number {
  const n = Math.min(data.length, Math.round(rate * 0.35));
  for (let i = 0; i < n; i++) if (Math.abs(data[i]) > 0.3) return i / rate - marker;
  return 0;
}

export async function loadBank(ctx: BaseAudioContext, url: (path: string) => string): Promise<Bank> {
  const [man, raw] = await Promise.all([
    fetch(url("assets/stage/audio/sprite.json")).then((r) => { if (!r.ok) throw new Error(`sprite.json ${r.status}`); return r.json() as Promise<Manifest>; }),
    fetch(url("assets/stage/audio/sprite.mp3")).then((r) => { if (!r.ok) throw new Error(`sprite.mp3 ${r.status}`); return r.arrayBuffer(); }),
  ]);
  const buffer = await ctx.decodeAudioData(raw), data = buffer.getChannelData(0), d = shift(data, buffer.sampleRate, man.marker);
  const move = (p: Piece): Piece => ({ ...p, at: p.at + d });
  return {
    buffer, start: { ...man.start, ...move(man.start) }, hall: hallImpulse(ctx.sampleRate),
    shots: Object.fromEntries(Object.entries(man.shots).map(([k, v]) => [k, v.map(move)])) as Bank["shots"],
    loops: Object.fromEntries(Object.entries(man.loops).map(([k, v]) => [k, move(v)])) as Bank["loops"],
    head: data.slice(0, Math.ceil((man.shotsEnd + d) * buffer.sampleRate)),
  };
}
